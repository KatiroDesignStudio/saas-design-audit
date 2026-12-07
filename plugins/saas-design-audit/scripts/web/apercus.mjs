#!/usr/bin/env node
// saas-design-audit : aperçu des écrans audités en détail, à faire confirmer par l'utilisateur avant l'agrégation.
// Lit web/pages.json et les mesures de la collecte ; n'ouvre aucun navigateur et n'écrit rien.
//
// Usage : node apercus.mjs --audit .audit
// Sortie : résumé JSON {ecrans: [{id, url, gabarit, titre, capture}], coherence, manquants}. Codes : 0, 1, 2.

import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dossierAudit, erreurUsage, lireArguments, lireJson, terminer, verifierNode } from '../lib/commun.mjs';
import { estDetaillee, lireAudit, pagesRetenues, vueReference, vuesDeLAudit } from '../lib/audit.mjs';

/** Un écran détaillé : adresse, titre de la page et chemin absolu de la capture du premier écran (null si absente). */
function ecran(dossierWeb, page, vue) {
  const fichier = join(dossierWeb, 'pages', page.id, `${vue}.json`);
  const mesures = existsSync(fichier) ? lireJson(fichier) : null;
  const capture = mesures?.captures?.rapport ? join(dossierWeb, mesures.captures.rapport) : null;
  return {
    id: page.id, url: page.url, gabarit: page.gabarit, titre: mesures?.document?.titre ?? page.titre ?? null,
    capture: capture && existsSync(capture) ? resolve(capture) : null,
  };
}

/** Aperçu des écrans détaillés, sur la vue de référence de l'audit (bureau, sinon mobile). */
export function apercus(dossier) {
  const fichierPages = join(dossier, 'web', 'pages.json');
  if (!existsSync(fichierPages)) throw erreurUsage('web/pages.json manque : lancez choisir.mjs.');
  const retenues = pagesRetenues(lireJson(fichierPages));
  const vue = vueReference(vuesDeLAudit(lireAudit(dossier)));
  const ecrans = retenues.filter(estDetaillee).map((p) => ecran(join(dossier, 'web'), p, vue));
  return {
    vue, ecrans, coherence: retenues.length - ecrans.length,
    manquants: ecrans.filter((e) => !e.capture).map((e) => e.id),
  };
}

function principal() {
  verifierNode();
  const { options } = lireArguments();
  try {
    process.stdout.write(`${JSON.stringify(apercus(dossierAudit(options)), null, 1)}\n`);
  } catch (erreur) {
    terminer(erreur);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();
