// saas-design-audit : découverte des pages, sans clic. Parcours en largeur par les URL, robots.txt et sitemap.xml,
// regroupement en gabarits. node decouvrir.mjs --audit <.audit> [--url <départ>] [--plafond 60] [--profondeur 3]
// [--inclure /prefixe] [--exclure motif1,motif2] [--tout] [--rapide] [--hors-ligne]
// Sortie : web/decouverte.json et web/pages-proposees.json ; avec --tout (ou pages.mode « tout » dans audit.json),
// aussi web/pages.json (toutes les pages retenues).

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { comparerOctets, dossierAudit, ecrireJson, erreurUsage, lireArguments, lireJson, pause, RACINE_PLUGIN, sceller, terminer, verifierNode } from '../lib/commun.mjs';
import { attribuerIds, choisirVaries, dansPerimetre, familleUrl, indiceSuivant, normaliserUrl, regrouper } from './gabarits.mjs';
import { chargerLexiques, listeNoire, motifsCreation } from './lexiques.mjs';
import { lireAudit } from '../lib/audit.mjs';
import { aller, estCreation, estInterdite, evaluer, ouvrirNavigateur, ouvrirOnglet, preparerVue, stabiliser, VUES } from './navigation.mjs';

export const PLAFOND_VISITES = 60;
export const PROFONDEUR = 3;
export const GABARITS_MAX = 25;
export const GABARITS_RAPIDE = 8;
const SITEMAP_MAX = 500;
/** Sitemaps : 10 fichiers lus au plus (index compris), 2 Mo lus au plus par fichier, 3 redirections au plus. */
export const SITEMAP_FICHIERS_MAX = 10;
export const SITEMAP_OCTETS_MAX = 2 * 1024 * 1024;
export const REDIRECTIONS_MAX = 3;
const ECART_VISITES = 1000;

/** Vrai si l'URL est de l'origine de l'audit et hors de la liste interdite. */
function permise(url, origine, listeNoireUrl) {
  try {
    return new URL(url).origin === origine && !estInterdite(url, listeNoireUrl);
  } catch {
    return false;
  }
}

/** Corps de la réponse, tronqué à SITEMAP_OCTETS_MAX octets (la lecture s'arrête là). */
async function lireBorne(reponse) {
  if (!reponse.body) return '';
  const morceaux = [];
  let total = 0;
  for await (const morceau of reponse.body) {
    const reste = SITEMAP_OCTETS_MAX - total;
    morceaux.push(Buffer.from(morceau).subarray(0, reste));
    total += Math.min(morceau.length, reste);
    if (total >= SITEMAP_OCTETS_MAX) break;
  }
  return Buffer.concat(morceaux).toString('utf8');
}

/**
 * Texte d'une adresse de l'origine de l'audit ; chaque redirection est suivie à la main (3 au plus) et doit rester
 * dans l'origine, hors de la liste interdite. Chaîne vide sinon.
 */
export async function lireTexte(url, origine, listeNoireUrl) {
  let courante = url;
  for (let saut = 0; saut <= REDIRECTIONS_MAX; saut += 1) {
    if (!permise(courante, origine, listeNoireUrl)) return '';
    try {
      const r = await fetch(courante, { signal: AbortSignal.timeout(5000), redirect: 'manual' });
      if (r.status >= 300 && r.status < 400) {
        await r.body?.cancel();
        courante = new URL(r.headers.get('location') ?? '', courante).href;
        continue;
      }
      if (!r.ok) {
        await r.body?.cancel();
        return '';
      }
      return await lireBorne(r);
    } catch {
      return '';
    }
  }
  return '';
}

const locsDe = (xml) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1].replace(/&amp;/g, '&'));

const memeOrigine = (url, origine) => {
  try {
    return new URL(url).origin === origine;
  } catch {
    return false;
  }
};

/**
 * URL de pages du sitemap (index compris), 500 au plus, toutes de l'origine de l'audit. Un fichier de sitemap
 * (déclaré dans robots.txt ou cité par un index) n'est lu que s'il est de l'origine et hors de la liste interdite ;
 * une page de la liste interdite est rendue pour être notée « refusee » par le parcours, jamais ouverte.
 */
export async function lireSitemaps(origine, listeNoireUrl) {
  const robots = await lireTexte(`${origine}/robots.txt`, origine, listeNoireUrl);
  const declares = [...robots.matchAll(/^\s*sitemap:\s*(\S+)/gim)].map((m) => m[1]);
  const aLire = [...new Set([...declares, `${origine}/sitemap.xml`])].filter((u) => permise(u, origine, listeNoireUrl));
  const trouvees = [];
  for (let i = 0; i < aLire.length && i < SITEMAP_FICHIERS_MAX && trouvees.length < SITEMAP_MAX; i += 1) {
    const xml = await lireTexte(aLire[i], origine, listeNoireUrl);
    const locs = locsDe(xml);
    if (/<sitemapindex/i.test(xml)) aLire.push(...locs.filter((u) => permise(u, origine, listeNoireUrl) && !aLire.includes(u)));
    else trouvees.push(...locs.filter((u) => memeOrigine(u, origine)));
  }
  return trouvees.slice(0, SITEMAP_MAX);
}

/** Entier positif d'une option, ou erreur d'usage. */
function entierOption(brutes, nom, defaut) {
  const valeur = brutes[nom] ?? defaut;
  const n = Number(valeur);
  if (!Number.isInteger(n) || n < 0) throw erreurUsage(`--${nom} attend un entier positif (lu : ${valeur}).`);
  return n;
}

function options(brutes, audit) {
  const url = brutes.url ?? audit.site?.url;
  if (!url) throw erreurUsage('Adresse de départ manquante : --url ou site.url dans audit.json.');
  const depart = normaliserUrl(url);
  if (!depart) throw erreurUsage(`Adresse de départ illisible : ${url}`);
  const rapide = Boolean(brutes.rapide ?? audit.rapide);
  return {
    depart, origine: new URL(depart).origin, prefixe: brutes.inclure ?? '/', rapide,
    plafond: entierOption(brutes, 'plafond', PLAFOND_VISITES), profondeur: entierOption(brutes, 'profondeur', PROFONDEUR),
    exclure: brutes.exclure ? String(brutes.exclure).split(',').filter(Boolean) : (audit.pages?.exclusions ?? []),
    tout: Boolean(brutes.tout ?? audit.pages?.mode === 'tout'), horsLigne: Boolean(brutes['hors-ligne']), gabaritsMax: rapide ? GABARITS_RAPIDE : GABARITS_MAX,
  };
}

/**
 * Visite une URL de l'origine de l'audit et lit ses liens ; jamais de clic. Une autre origine est refusée avant
 * d'être ouverte, redirections comprises (garde de l'onglet, garde.mjs).
 */
async function visiter(onglet, url, origine) {
  if (new URL(url).origin !== origine) return { statut: 'refusee', http: null };
  const nav = await aller(onglet, url);
  if (nav.bloquee || nav.erreur) return { statut: nav.bloquee ? 'refusee' : 'erreur', http: nav.http };
  const finale = normaliserUrl(nav.urlFinale);
  if (!finale || new URL(finale).origin !== origine) return { statut: 'refusee', http: nav.http };
  await stabiliser(onglet, 5000);
  const lu = await evaluer(onglet, '__sda.liensDecouverte()');
  return { statut: 'visitee', http: nav.http, ...lu, redirigee: finale !== url ? finale : null };
}

/**
 * Parcours en largeur, même origine, profondeur et nombre de visites plafonnés. Tant que le plafond n'est pas
 * atteint, les familles d'URL sont visitées à tour de rôle (indiceSuivant).
 */
async function parcourir(onglet, opts, regles, sitemap) {
  const fiches = new Map();
  const file = [{ url: opts.depart, profondeur: 0 }];
  for (const u of sitemap) file.push({ url: u, profondeur: 1 });
  const parFamille = new Map();
  let visites = 0;
  while (file.length) {
    const [{ url, profondeur }] = file.splice(visites < opts.plafond ? indiceSuivant(file, parFamille) : 0, 1);
    const n = normaliserUrl(url);
    if (!n || fiches.has(n) || !dansPerimetre(n, opts.origine, opts.prefixe)) continue;
    if (opts.exclure.some((m) => n.includes(m))) continue;
    if (estInterdite(n, regles.noire)) { fiches.set(n, { url: n, profondeur, statut: 'refusee' }); continue; }
    if (estCreation(n, regles.creation) || visites >= opts.plafond) { fiches.set(n, { url: n, profondeur, statut: estCreation(n, regles.creation) ? 'creation' : 'trouvee' }); continue; }
    visites += 1;
    parFamille.set(familleUrl(n), (parFamille.get(familleUrl(n)) ?? 0) + 1);
    const r = await visiter(onglet, n, opts.origine);
    fiches.set(n, { url: n, profondeur, statut: r.statut, http: r.http ?? null, titre: r.titre ?? null, structure: r.structure ?? null, redirigee: r.redirigee ?? null });
    if (profondeur < opts.profondeur) for (const lien of r.liens ?? []) file.push({ url: lien, profondeur: profondeur + 1 });
    await pause(ECART_VISITES);
  }
  return [...fiches.values()].sort((a, b) => comparerOctets(a.url, b.url));
}

/**
 * Gabarits et représentants (premier en ordre octet, hors création et refus). Au-delà de max gabarits, la sélection
 * varie les familles (choisirVaries) plutôt que de prendre les premiers par ordre alphabétique.
 */
function gabarits(fiches, max) {
  const utiles = fiches.filter((f) => f.statut === 'visitee' || f.statut === 'trouvee' || f.statut === 'creation');
  const groupes = regrouper(utiles.map((f) => ({ url: f.url, structure: f.structure })));
  const parUrl = new Map(fiches.map((f) => [f.url, f]));
  const avecRepresentant = [...groupes.entries()].map(([gabarit, urls]) => {
    const candidats = urls.filter((u) => parUrl.get(u).statut === 'visitee' && !parUrl.get(u).redirigee);
    return { gabarit, urls, representant: candidats[0] ?? null };
  });
  const choisis = choisirVaries(avecRepresentant.filter((g) => g.representant).map((g) => g.gabarit), max);
  return avecRepresentant.map(({ gabarit, urls, representant }) => ({
    gabarit, urls: urls.length, representant, retenu: choisis.has(gabarit), exemples: urls.slice(0, 5),
  }));
}

function pagesRetenues(origine, groupes, fiches) {
  const parUrl = new Map(fiches.map((f) => [f.url, f]));
  const parRepr = new Map(groupes.filter((g) => g.retenu).map((g) => [g.representant, g.gabarit]));
  return attribuerIds([...parRepr.keys()]).map(({ id, url }) => ({
    id, url, gabarit: parRepr.get(url), titre: parUrl.get(url)?.titre ?? null, retenue: true,
  }));
}

/** Découverte complète ; utilisable depuis les tests. */
export async function decouvrir(dossier, brutes, { referentiel = join(RACINE_PLUGIN, 'referentiel') } = {}) {
  const audit = lireAudit(dossier);
  const opts = options(brutes, audit);
  const { lexiques } = chargerLexiques(referentiel);
  const regles = { noire: listeNoire(lexiques), creation: motifsCreation(lexiques) };
  const sitemap = (await lireSitemaps(opts.origine, regles.noire)).filter((u) => dansPerimetre(normaliserUrl(u) ?? '', opts.origine, opts.prefixe));
  const navigateur = await ouvrirNavigateur({ profil: join(dossier, 'navigateur'), langue: audit.langue ?? 'fr-FR', horsLigne: opts.horsLigne });
  let fiches;
  let bloquees;
  try {
    const onglet = await ouvrirOnglet(navigateur, { listeNoire: regles.noire, origine: opts.origine });
    await preparerVue(onglet, VUES.desktop, { langue: audit.langue ?? 'fr-FR', userAgent: navigateur.userAgent });
    fiches = await parcourir(onglet, opts, regles, sitemap);
    bloquees = [...new Set(onglet.bloquees)].length;
  } finally {
    await navigateur.fermer();
  }
  const groupes = gabarits(fiches, opts.gabaritsMax);
  const decouverte = sceller({ version: 1, origine: opts.origine, depart: opts.depart, sitemap: sitemap.length, pages: fiches, gabarits: groupes });
  ecrireJson(join(dossier, 'web', 'decouverte.json'), decouverte);
  const pages = pagesRetenues(opts.origine, groupes, fiches);
  // Proposition toujours écrite (à montrer à l'utilisateur) ; pages.json seulement avec --tout.
  ecrireJson(join(dossier, 'web', 'pages-proposees.json'), { version: 1, origine: opts.origine, pages });
  if (opts.tout) ecrireJson(join(dossier, 'web', 'pages.json'), { version: 1, origine: opts.origine, pages });
  return { fiches, groupes, pages, bloquees };
}

async function principal() {
  verifierNode();
  const { options: brutes } = lireArguments();
  try {
    const r = await decouvrir(dossierAudit(brutes), brutes, brutes.referentiel ? { referentiel: brutes.referentiel } : {});
    const compter = (s) => r.fiches.filter((f) => f.statut === s).length;
    process.stdout.write(`${JSON.stringify({
      visitees: compter('visitee'), trouvees: compter('trouvee'), refusees: compter('refusee'), creation: compter('creation'),
      gabarits: r.groupes.length, retenus: r.pages.length, pagesJson: Boolean(brutes.tout), proposition: 'web/pages-proposees.json',
      exemplesGabarits: r.groupes.slice(0, 20).map((g) => `${g.gabarit} (${g.urls})`),
    }, null, 2)}\n`);
    process.exit(0);
  } catch (erreur) {
    terminer(erreur);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal();
