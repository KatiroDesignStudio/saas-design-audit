// saas-design-audit : agrégation des mesures web. Évalue chaque règle du référentiel contre ses seuils (lib/regles.mjs),
// écrit web/regles.json, web/portrait.json, web/a-juger/{REGLE}.json, les extraits et les planches.
// node agreger.mjs --audit <.audit> [--referentiel <dossier>] [--sans-planches]

import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dossierAudit, ecrireJson, erreurUsage, fnv1a, lireArguments, lireJson, RACINE_PLUGIN, sceller, terminer, verifierNode } from '../lib/commun.mjs';
import { chargerReferentiel } from '../lib/regles.mjs';
import { chargerLexiques } from './lexiques.mjs';
import { chargerVues, creerContexte } from './agreger/contexte.mjs';
import { NON_IMPLEMENTEE, resultatRegle } from './agreger/resultat.mjs';
import { IMPLEMENTATIONS, PORTEE_COHERENCE } from './agreger/registre.mjs';
import { fiabiliteMachine, portrait } from './agreger/portrait.mjs';
import { inventaireComposants } from './agreger/composants.mjs';
import { ecrireExtraits } from './agreger/preuves.mjs';
import { fichiersAJuger } from './agreger/ajuger.mjs';
import { estDetaillee, lireAudit, pagesRetenues, vuesDeLAudit } from '../lib/audit.mjs';
import { produirePlanches } from './planches.mjs';

const DOMAINES_WEB = new Set(['coherence', 'composants', 'redaction', 'ergonomie', 'accessibilite']);

/** Mesure d'une règle par son implémentation ; une erreur devient « non mesurable » avec sa cause. */
function mesurer(ctx, regle) {
  const impl = IMPLEMENTATIONS[regle.id];
  if (!impl) return NON_IMPLEMENTEE;
  try {
    return impl(ctx, regle);
  } catch (erreur) {
    ctx.erreurs.push(`${regle.id} : ${erreur.message}`);
    return { statut: 'non-mesurable', valeur: null, occurrences: [], details: `erreur de calcul : ${erreur.message}` };
  }
}

function lireEntrees(dossier) {
  const fichierPages = join(dossier, 'web', 'pages.json');
  if (!existsSync(fichierPages)) throw erreurUsage('web/pages.json manque : rien à agréger.');
  const audit = lireAudit(dossier);
  const pages = pagesRetenues(lireJson(fichierPages));
  const navigateur = existsSync(join(dossier, 'web', 'navigateur.json')) ? lireJson(join(dossier, 'web', 'navigateur.json')) : null;
  return { audit, pages, navigateur };
}

/** Agrégation complète ; utilisable depuis les tests. */
export async function agreger(dossier, { referentiel = join(RACINE_PLUGIN, 'referentiel'), planches = true } = {}) {
  const dossierWeb = join(dossier, 'web');
  const { audit, pages, navigateur } = lireEntrees(dossier);
  const { vues, invalides, manquantes } = chargerVues(dossierWeb, pages, vuesDeLAudit(audit));
  const ref = chargerReferentiel(referentiel);
  const lex = chargerLexiques(referentiel);
  // Deux portées, mêmes images et mêmes candidats : toutes les pages pour la cohérence, les pages détaillées pour le reste.
  const partage = { extraits: new Map(), planches: [], candidats: new Map(), erreurs: [] };
  const detaillees = pages.filter(estDetaillee);
  const ctx = { ...creerContexte({ dossierWeb, pages, vues, audit, lexiques: lex.lexiques }), ...partage };
  const ctxDetail = { ...creerContexte({ dossierWeb, pages: detaillees, vues: vues.filter((v) => detaillees.some((p) => p.id === v.page)), audit, lexiques: lex.lexiques }), ...partage };
  const portee = (r) => (PORTEE_COHERENCE.has(r.id) ? ctx : ctxDetail);
  const regles = [...ref.regles.values()].filter((r) => DOMAINES_WEB.has(r.domaine)).sort((a, b) => (a.id < b.id ? -1 : 1));
  const resultats = regles.map((r) => resultatRegle(portee(r), r, mesurer(portee(r), r)));
  const empreinte = fnv1a(`${ref.empreinte}|${lex.empreinte}`);
  ecrireJson(join(dossierWeb, 'regles.json'), sceller({ version: 1, mode: 'web', referentiel: empreinte, regles: resultats }));
  const composants = inventaireComposants(ctx);
  ecrireJson(join(dossierWeb, 'portrait.json'), portrait(ctx, { composants, detaillees: detaillees.length }));
  ecrireJson(join(dossierWeb, 'portrait.diag.json'), fiabiliteMachine(ctx, navigateur));
  mkdirSync(join(dossierWeb, 'captures'), { recursive: true });
  // Extraits d'abord : un candidat dont une image est vide n'est pas envoyé aux agents.
  const { ecrits: extraits, vides } = ecrireExtraits(dossierWeb, ctx.extraits);
  const aJuger = fichiersAJuger(ctx, regles, resultats, vides);
  const planchesFaites = planches && ctx.planches.length ? await produirePlanches(dossier, ctx.planches) : { faites: 0, echecs: [] };
  return { resultats, invalides, manquantes, aJuger, extraits, planches: planchesFaites, planchesDemandees: ctx.planches, erreurs: ctx.erreurs, pages: pages.length, detaillees: detaillees.length, vues: vues.length };
}

/** Fichiers à juger par agent (chemins relatifs à .audit/) : le skill lance les agents sans ouvrir un seul fichier. */
export function aJugerParAgent(bilan) {
  const parAgent = {};
  const candidats = {};
  const retires = {};
  const vides = {};
  for (const [regle, { agent, candidats: n, retires: r, vides: v }] of Object.entries(bilan).sort(([a], [b]) => (a < b ? -1 : 1))) {
    const chemin = `web/a-juger/${regle}.json`;
    // Un fichier sans candidat (tous écartés pour image vide) n'est confié à aucun agent.
    if (agent && n > 0) parAgent[agent] = [...(parAgent[agent] ?? []), chemin];
    candidats[regle] = n;
    if (r) retires[regle] = r;
    if (v) vides[regle] = v;
  }
  return { parAgent, candidats, ...(Object.keys(retires).length ? { retires } : {}), ...(Object.keys(vides).length ? { vides } : {}) };
}

function resume(r) {
  const compter = (f) => r.resultats.filter(f).length;
  const statuts = Object.fromEntries(['ecart', 'sans-ecart', 'a-juger', 'indetermine', 'non-observe', 'non-mesurable', 'non-applicable']
    .map((s) => [s, compter((x) => x.statut === s)]));
  const gravites = Object.fromEntries(['bloquant', 'majeur', 'mineur', 'conseil'].map((g) => [g, compter((x) => x.gravite === g)]));
  return {
    pages: r.pages, detaillees: r.detaillees, vues: r.vues, regles: r.resultats.length, statuts, gravites,
    nonImplementees: r.resultats.filter((x) => x.details === 'non implémentée').map((x) => x.id).slice(0, 20),
    aJuger: aJugerParAgent(r.aJuger), extraits: r.extraits, planches: r.planches.faites, planchesEchouees: r.planches.echecs.slice(0, 5),
    vuesInvalides: r.invalides, vuesManquantes: r.manquantes.length, erreurs: r.erreurs.slice(0, 10),
  };
}

/**
 * Code de sortie : 1 seulement si aucun résultat n'a pu être écrit. Une règle en erreur sort en « non-mesurable »,
 * listée dans erreurs ; une vue au sceau faux est listée dans vuesInvalides ; le code reste 0.
 */
export const codeSortie = (r) => (r.resultats.length ? 0 : 1);

async function principal() {
  verifierNode();
  const { options } = lireArguments();
  try {
    const r = await agreger(dossierAudit(options), {
      ...(options.referentiel ? { referentiel: options.referentiel } : {}),
      planches: !options['sans-planches'],
    });
    process.stdout.write(`${JSON.stringify(resume(r), null, 2)}\n`);
    process.exit(codeSortie(r));
  } catch (erreur) {
    terminer(erreur);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal();
