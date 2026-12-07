// Formats d'audit.json et de web/pages.json (docs/contrats.md, sections 3 et 6), contrôlés par les scripts
// qui les écrivent (preparer.mjs, web/choisir.mjs). Chaque contrôle rend `null` si le contenu est valide,
// sinon la liste des écarts en une phrase.

import { PLATEFORMES, VUES_AUDIT } from './audit.mjs';

const VALEURS_AUDIT = Object.freeze({
  connexion: ['aucune', 'compte-test'],
  compteTest: ['neuf', 'donnees', 'inconnu', null],
  typeProduit: ['b2b', 'grand-public', 'interne', 'site-et-app'],
  publicDeveloppeur: ['non', 'oui', 'en-partie'],
});
/** `aucune` : audit du code seul, sans audit web (site.url peut alors valoir null). */
const MODES_PAGES = ['choisir', 'tout', 'liste', 'aucune'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const LANGUE = /^[a-z]{2}(-[A-Z]{2})?$/;
const ID_PAGE = /^P\d{3}$/;

function lire(contenu) {
  try {
    return { donnees: JSON.parse(contenu) };
  } catch (erreur) {
    return { erreur: `JSON invalide : ${erreur.message}` };
  }
}

const estTexte = (v) => typeof v === 'string' && v.trim() !== '';
const estListeDeTextes = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');
/** vues (facultatif) : vues connues, sans doublon, avec au moins le bureau ou le mobile (vue de référence). */
const vuesValides = (v) => Array.isArray(v) && v.length > 0 && new Set(v).size === v.length
  && v.every((x) => VUES_AUDIT.includes(x)) && (v.includes('desktop') || v.includes('mobile'));

export function urlValide(texte) {
  try {
    const url = new URL(texte);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

/** site.url : adresse http(s), ou null pour un audit du code seul (pages.mode « aucune ») ; site.nom toujours requis. */
function ecartsSite(site, modePages) {
  const ecarts = [];
  const sansSite = modePages === 'aucune' && site?.url === null;
  if (!sansSite && !urlValide(site?.url)) {
    ecarts.push(modePages === 'aucune'
      ? 'site.url doit être une adresse http ou https, ou null pour un audit du code seul'
      : 'site.url doit être une adresse http ou https (null seulement avec pages.mode « aucune »)');
  }
  if (!estTexte(site?.nom)) ecarts.push('site.nom manquant (nom du produit)');
  return ecarts;
}

function ecartsAudit(d) {
  const ecarts = [];
  if (d.version !== 1) ecarts.push('version doit valoir 1');
  if (!estTexte(d.plugin)) ecarts.push('plugin (version du plugin) manquant');
  if (!DATE.test(d.date ?? '')) ecarts.push('date au format AAAA-MM-JJ');
  ecarts.push(...ecartsSite(d.site, d.pages?.mode));
  for (const [cle, valeurs] of Object.entries(VALEURS_AUDIT)) {
    if (!valeurs.includes(d[cle] ?? null)) ecarts.push(`${cle} doit valoir ${valeurs.map(String).join(', ')}`);
  }
  if (d.connexion === 'compte-test' && d.compteTest === null) ecarts.push('compteTest requis avec un compte de test');
  if (!LANGUE.test(d.langue ?? '')) ecarts.push('langue au format fr-FR');
  if (!MODES_PAGES.includes(d.pages?.mode)) ecarts.push(`pages.mode doit valoir ${MODES_PAGES.join(', ')}`);
  if (!estListeDeTextes(d.pages?.liste) || !estListeDeTextes(d.pages?.exclusions)) {
    ecarts.push('pages.liste et pages.exclusions sont des listes de textes');
  }
  if (!estListeDeTextes(d.nomsPropres)) ecarts.push('nomsPropres est une liste de textes');
  if (typeof d.rapide !== 'boolean') ecarts.push('rapide vaut true ou false');
  if (!d.depot || !('chemin' in d.depot) || !('front' in d.depot)) ecarts.push('depot doit avoir chemin et front (null permis)');
  if (d.plateforme !== undefined && !PLATEFORMES.includes(d.plateforme)) ecarts.push(`plateforme doit valoir ${PLATEFORMES.join(', ')}`);
  if (d.vues !== undefined && !vuesValides(d.vues)) ecarts.push(`vues : liste parmi ${VUES_AUDIT.join(', ')}, avec desktop ou mobile`);
  return ecarts;
}

/** Contrôle de `.audit/audit.json`. */
export function controlerAudit(contenu) {
  const { donnees, erreur } = lire(contenu);
  if (erreur) return erreur;
  const ecarts = ecartsAudit(donnees ?? {});
  return ecarts.length ? `Écarts au format d'audit.json (options de preparer.mjs) : ${ecarts.join(' ; ')}.` : null;
}

function ecartsPage(page, origine, vus) {
  const ecarts = [];
  if (!ID_PAGE.test(page.id ?? '')) ecarts.push(`identifiant ${page.id} au format P001`);
  if (vus.has(page.id)) ecarts.push(`identifiant ${page.id} en double`);
  if (!urlValide(page.url)) ecarts.push(`${page.id} : url invalide`);
  else if (origine && new URL(page.url).origin !== origine) ecarts.push(`${page.id} : url hors de l'origine ${origine}`);
  if (!estTexte(page.gabarit)) ecarts.push(`${page.id} : gabarit manquant`);
  if (typeof page.retenue !== 'boolean') ecarts.push(`${page.id} : retenue vaut true ou false`);
  if (page.detail !== undefined && typeof page.detail !== 'boolean') ecarts.push(`${page.id} : detail vaut true ou false`);
  if (page.detail === true && page.retenue === false) ecarts.push(`${page.id} : une page détaillée est retenue`);
  return ecarts;
}

/** Contrôle de `.audit/web/pages.json`. */
export function controlerPages(contenu) {
  const { donnees, erreur } = lire(contenu);
  if (erreur) return erreur;
  const d = donnees ?? {};
  const ecarts = [];
  if (d.version !== 1) ecarts.push('version doit valoir 1');
  if (!urlValide(d.origine)) ecarts.push('origine doit être une adresse http ou https');
  if (!Array.isArray(d.pages) || d.pages.length === 0) ecarts.push('pages doit être une liste non vide');
  const origine = urlValide(d.origine) ? new URL(d.origine).origin : null;
  const vus = new Set();
  for (const page of Array.isArray(d.pages) ? d.pages : []) {
    ecarts.push(...ecartsPage(page ?? {}, origine, vus));
    vus.add(page?.id);
  }
  if (Array.isArray(d.pages) && !d.pages.some((p) => p?.retenue === true)) ecarts.push('au moins une page retenue');
  return ecarts.length ? `Écarts au format de web/pages.json : ${ecarts.join(' ; ')}.` : null;
}
