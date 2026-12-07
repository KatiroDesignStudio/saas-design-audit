#!/usr/bin/env node
// saas-design-audit : écrit web/pages.json à partir de la proposition de la découverte (web/pages-proposees.json),
// sans relancer le navigateur. Le modèle ne recopie plus la liste : il donne les numéros à retirer.
//
// Usage : node choisir.mjs --audit .audit [--retirer P003,P007] [--detail P004,P009,P013]
//           (proposition, moins les pages retirées ; --detail : les 1 à 5 écrans audités en détail, les autres
//           retenus servent seulement à la cohérence entre écrans)
//         node choisir.mjs --audit .audit --liste <url1>,<url2>     (liste donnée par l'utilisateur, toute détaillée)
// Une adresse de la liste hors de l'origine, ou de la liste interdite, est écartée et nommée dans le résumé.
// Sortie : résumé JSON (pages retenues, retirées, écartées, durée estimée de la collecte). Codes : 0, 1, 2.

import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RACINE_PLUGIN, dossierAudit, ecrireJson, erreurUsage, lireArguments, lireJson, terminer, verifierNode } from '../lib/commun.mjs';
import { lireAudit } from '../lib/audit.mjs';
import { controlerPages } from '../lib/formats.mjs';
import { attribuerIds, gabaritDe, normaliserUrl } from './gabarits.mjs';
import { estInterdite } from './garde.mjs';
import { chargerLexiques, listeNoire } from './lexiques.mjs';

/** Secondes de collecte par page retenue, sur un site rapide (trois vues). */
export const SECONDES_PAR_PAGE = 10;

const separer = (texte) => String(texte).split(',').map((x) => x.trim()).filter(Boolean);

/** Écrans audités en détail : 5 au plus (3 recommandés). */
export const DETAIL_MAX = 5;

/** Marque les pages détaillées parmi les retenues ; erreur d'usage si la liste est vide, trop longue ou fausse. */
export function detailler(contenu, ids) {
  if (ids.length === 0 || ids.length > DETAIL_MAX) throw erreurUsage(`--detail : de 1 à ${DETAIL_MAX} identifiants.`);
  const retenues = new Set(contenu.pages.filter((p) => p.retenue).map((p) => p.id));
  const horsListe = ids.filter((id) => !retenues.has(id));
  if (horsListe.length) throw erreurUsage(`--detail : identifiant absent ou retiré : ${horsListe.join(', ')}.`);
  const detail = new Set(ids);
  return { ...contenu, pages: contenu.pages.map((p) => (p.retenue ? { ...p, detail: detail.has(p.id) } : p)) };
}

/** Durée estimée de la collecte : pages × 10 s, arrondie à la minute supérieure (1 au moins). */
export const dureeEstimee = (pages) => Math.max(1, Math.ceil((pages * SECONDES_PAR_PAGE) / 60));

/** Proposition moins les identifiants retirés (inconnus : erreur d'usage). */
export function retirer(proposition, ids) {
  const connus = new Set(proposition.pages.map((p) => p.id));
  const inconnus = ids.filter((id) => !connus.has(id));
  if (inconnus.length) throw erreurUsage(`--retirer : identifiant absent de la proposition : ${inconnus.join(', ')}.`);
  const retires = new Set(ids);
  return { ...proposition, pages: proposition.pages.map((p) => ({ ...p, retenue: !retires.has(p.id) })) };
}

/** Pages d'une liste d'adresses : même origine, hors liste interdite ; les autres sont écartées avec leur motif. */
export function depuisListe(adresses, origine, noire) {
  const ecartees = [];
  const gardees = [];
  for (const brute of adresses) {
    const url = normaliserUrl(brute, origine);
    if (!url || new URL(url).origin !== origine) ecartees.push({ url: brute, motif: 'hors-origine' });
    else if (estInterdite(url, noire)) ecartees.push({ url: brute, motif: 'liste-interdite' });
    else if (!gardees.includes(url)) gardees.push(url);
  }
  const pages = attribuerIds(gardees).map(({ id, url }) => ({ id, url, gabarit: gabaritDe(url), titre: null, retenue: true }));
  return { pages, ecartees };
}

/** Écrit web/pages.json ; renvoie le résumé. */
export function choisir(dossier, options, { referentiel = join(RACINE_PLUGIN, 'referentiel') } = {}) {
  const fichierProposition = join(dossier, 'web', 'pages-proposees.json');
  let contenu;
  let ecartees = [];
  if (typeof options.liste === 'string') {
    const proposition = existsSync(fichierProposition) ? lireJson(fichierProposition) : null;
    const url = proposition?.origine ?? lireAudit(dossier).site?.url;
    if (!url) throw erreurUsage('Origine inconnue : lancez decouvrir.mjs, ou preparer.mjs avec --url.');
    const origine = new URL(url).origin;
    const lu = depuisListe(separer(options.liste), origine, listeNoire(chargerLexiques(referentiel).lexiques));
    contenu = { version: 1, origine, pages: lu.pages };
    ecartees = lu.ecartees;
  } else {
    if (!existsSync(fichierProposition)) throw erreurUsage('web/pages-proposees.json manque : lancez d\'abord decouvrir.mjs.');
    const ids = typeof options.retirer === 'string' ? separer(options.retirer) : [];
    contenu = retirer(lireJson(fichierProposition), ids);
  }
  if (typeof options.detail === 'string') contenu = detailler(contenu, separer(options.detail));
  const erreur = controlerPages(JSON.stringify(contenu));
  if (erreur) throw Object.assign(new Error(erreur), { ecartees });
  ecrireJson(join(dossier, 'web', 'pages.json'), contenu);
  const retenues = contenu.pages.filter((p) => p.retenue).length;
  const detaillees = contenu.pages.filter((p) => p.retenue && p.detail !== false).map((p) => p.id);
  return {
    ecrit: 'web/pages.json', retenues, retirees: contenu.pages.length - retenues, detaillees, coherence: retenues - detaillees.length,
    ...(ecartees.length ? { ecartees } : {}), dureeMinutes: dureeEstimee(retenues),
  };
}

function principal() {
  verifierNode();
  const { options } = lireArguments();
  try {
    process.stdout.write(`${JSON.stringify(choisir(dossierAudit(options), options), null, 1)}\n`);
  } catch (erreur) {
    if (erreur.ecartees?.length) process.stdout.write(`${JSON.stringify({ ecartees: erreur.ecartees }, null, 1)}\n`);
    terminer(erreur);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();
