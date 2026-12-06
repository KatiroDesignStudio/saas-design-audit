// saas-design-audit : contrôle de la collecte web avant l'agrégation. Chaque page retenue a-t-elle ses vues,
// au sceau valide ? Lesquelles sont instables, refusées ou en erreur ?
// node verifier.mjs --audit <.audit> [--vues desktop,mobile,reflow] [--pages P001,P004]
// Sortie 0 si complet ; 1 si une vue manque, a un sceau faux, ou est en erreur ou en session perdue (à relancer
// avec collecter.mjs --reprise) ; 2 pour une erreur d'usage.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dossierAudit, erreurUsage, lireArguments, lireJson, sceauValide, terminer, verifierNode } from '../lib/commun.mjs';
import { lireOptions, verifierFiltrePages } from './collecter.mjs';
import { lireAudit, pagesRetenues, vuesDeLAudit } from '../lib/audit.mjs';

/** Statuts qui rendent la collecte incomplète : la reprise les relance. */
export const STATUTS_INCOMPLETS = Object.freeze(['erreur', 'session-perdue']);

/** Lit un fichier de vue ; null s'il est illisible. */
function lireVue(fichier) {
  try {
    return JSON.parse(readFileSync(fichier, 'utf8'));
  } catch {
    return null;
  }
}

/** Classe une vue : manquant, invalide, nonCollectee (statut autre que ok) ou instable (lu dans le diagnostic). */
function classer(dossier, page, vue) {
  const fichier = join(dossier, 'web', 'pages', page.id, `${vue}.json`);
  if (!existsSync(fichier)) return { classe: 'manquants' };
  const bloc = lireVue(fichier);
  if (!bloc || !sceauValide(bloc)) return { classe: 'invalides' };
  if (bloc.etat?.statut !== 'ok') return { classe: 'nonCollectees', statut: bloc.etat?.statut ?? 'inconnu' };
  const diag = lireVue(join(dossier, 'web', 'pages', page.id, `${vue}.diag.json`));
  return { classe: diag?.instable ? 'instables' : null };
}

/**
 * État de la collecte : {pages, attendues, manquants, invalides, instables, nonCollectees: [{vue, statut}], complet}.
 * Une vue scellée dont l'état n'est pas « ok » (refusée, erreur, hors origine, session perdue) est listée à part ;
 * erreur et session perdue rendent la collecte incomplète.
 */
export function verifier(dossier, { vues: demandees = null, pages: filtre = null } = {}) {
  const vues = demandees ?? vuesDeLAudit(lireAudit(dossier));
  const fichierPages = join(dossier, 'web', 'pages.json');
  if (!existsSync(fichierPages)) throw erreurUsage('web/pages.json manque : rien à vérifier.');
  const contenu = lireJson(fichierPages);
  verifierFiltrePages(contenu.pages, filtre);
  const pages = pagesRetenues(contenu, filtre);
  const etat = { pages: pages.length, attendues: pages.length * vues.length, manquants: [], invalides: [], instables: [], nonCollectees: [] };
  for (const page of pages) {
    for (const vue of vues) {
      const cle = `${page.id}/${vue}`;
      const { classe, statut } = classer(dossier, page, vue);
      if (classe === 'nonCollectees') etat.nonCollectees.push({ vue: cle, statut });
      else if (classe) etat[classe].push(cle);
    }
  }
  const aRelancer = etat.nonCollectees.filter((x) => STATUTS_INCOMPLETS.includes(x.statut));
  return { ...etat, complet: etat.manquants.length === 0 && etat.invalides.length === 0 && aRelancer.length === 0 };
}

function principal() {
  verifierNode();
  const { options } = lireArguments();
  try {
    const { vues, pages } = lireOptions(options);
    const etat = verifier(dossierAudit(options), { vues, pages });
    process.stdout.write(`${JSON.stringify(etat, null, 2)}\n`);
    process.exit(etat.complet ? 0 : 1);
  } catch (erreur) {
    terminer(erreur);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal();
