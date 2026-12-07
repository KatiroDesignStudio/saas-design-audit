// saas-design-audit : collecte de chaque page retenue et de chaque vue.
// node collecter.mjs --audit <.audit> [--pages P001,P004] [--vues desktop,mobile,reflow] [--reprise] [--hors-ligne]
// Sorties : web/pages/{P}/{vue}.json (scellé), {vue}.diag.json, web/brut/, web/captures/, et web/progression.json
// (vues faites sur le total, réécrit après chaque vue) que suivi.mjs relaie à l'utilisateur.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dossierAudit, ecrireJson, erreurUsage, lireArguments, lireJson, pause, RACINE_PLUGIN, sceauValide, terminer, verifierNode } from '../lib/commun.mjs';
import { chargerLexiques, listeNoire, motsAide, selecteursBandeaux } from './lexiques.mjs';
import { lireAudit, pagesRetenues, VUES_AUDIT, vueReference, vuesDeLAudit } from '../lib/audit.mjs';
import { VUES, ouvrirNavigateur, ouvrirOnglet } from './navigation.mjs';
import { consignerNavigateur } from './chrome.mjs';
import { collecterVue } from './collecte/vue.mjs';

const ECART_NAVIGATIONS = 1000;

/** Lit et vérifie les options ; lève une erreur d'usage (code 2). vues vaut null sans --vues : celles d'audit.json. */
export function lireOptions(options) {
  const demandees = options.vues === undefined ? null : String(options.vues).split(',').filter(Boolean);
  const inconnues = (demandees ?? []).filter((v) => !VUES[v]);
  if (inconnues.length) throw erreurUsage(`Vue inconnue : ${inconnues.join(', ')} (${VUES_AUDIT.join(', ')}).`);
  const pages = options.pages ? String(options.pages).split(',').filter(Boolean) : null;
  const vues = demandees ? VUES_AUDIT.filter((v) => demandees.includes(v)) : null;
  return { vues, pages, reprise: Boolean(options.reprise), horsLigne: Boolean(options['hors-ligne']) };
}

/** Erreur d'usage si --pages cite un identifiant absent de web/pages.json. */
export function verifierFiltrePages(pages, filtre) {
  if (!filtre) return;
  const connus = new Set(pages.map((p) => p.id));
  const absents = filtre.filter((id) => !connus.has(id));
  if (absents.length) throw erreurUsage(`--pages : identifiant absent de web/pages.json : ${absents.join(', ')}.`);
}

/** Pages retenues de web/pages.json (filtrées par --pages), triées par identifiant. */
export function lirePages(dossier, filtre) {
  const fichier = join(dossier, 'web', 'pages.json');
  if (!existsSync(fichier)) throw erreurUsage('web/pages.json manque : lancez decouvrir.mjs puis validez les pages.');
  const pages = lireJson(fichier);
  verifierFiltrePages(pages.pages, filtre);
  return { origine: pages.origine, retenues: pagesRetenues(pages, filtre) };
}

/** Statuts d'une vue faite : la reprise relance les autres (erreur, session perdue, hors origine). */
export const STATUTS_FAITS = Object.freeze(['ok', 'refusee']);

/** Vrai si la vue est scellée, valide, et dans un statut fait. */
export function dejaFaite(dossierWeb, page, vue) {
  const fichier = join(dossierWeb, 'pages', page.id, `${vue}.json`);
  if (!existsSync(fichier)) return false;
  try {
    const bloc = JSON.parse(readFileSync(fichier, 'utf8'));
    return sceauValide(bloc) && STATUTS_FAITS.includes(bloc.etat?.statut);
  } catch {
    return false;
  }
}

/** Avancement de la collecte, lu par suivi.mjs : etat en_cours, puis fait, incomplet ou interrompu. */
export function ecrireProgression(dossierWeb, avancement) {
  ecrireJson(join(dossierWeb, 'progression.json'), avancement);
}

/** Contexte commun à toutes les vues. */
function contexte(dossier, audit, navigateur, origine, lexiques) {
  return {
    vueReference: vueReference(vuesDeLAudit(audit)),
    dossierWeb: join(dossier, 'web'), majeure: navigateur.majeure, produit: navigateur.produit, userAgent: navigateur.userAgent,
    langue: audit.langue ?? 'fr-FR', fuseau: audit.fuseau ?? 'Europe/Paris', bandeaux: selecteursBandeaux(lexiques),
    motsAide: motsAide(lexiques), origine, connexion: audit.connexion ?? 'aucune',
  };
}

/** Collecte toutes les vues demandées ; s'arrête si la session est perdue. */
async function boucle(onglet, pages, opts, ctx) {
  const bilan = { faites: 0, reprises: 0, refusees: [], erreurs: [], instables: [], sessionPerdue: false, durees: [] };
  const total = pages.length * opts.vues.length;
  let vues = 0;
  for (const page of pages) {
    for (const vue of opts.vues) {
      vues += 1;
      if (opts.reprise && dejaFaite(ctx.dossierWeb, page, vue)) {
        bilan.reprises += 1;
        continue;
      }
      ecrireProgression(ctx.dossierWeb, { etat: 'en_cours', faites: vues - 1, total, enCours: `${page.id} ${vue}` });
      const debut = Date.now();
      const r = await collecterVue(onglet, page, vue, ctx).catch((erreur) => ({ erreur }));
      if (r.erreur) {
        bilan.erreurs.push(`${page.id}/${vue} : ${r.erreur.message}`);
        continue;
      }
      ecrireJson(join(ctx.dossierWeb, 'pages', page.id, `${vue}.json`), r.mesures);
      ecrireJson(join(ctx.dossierWeb, 'pages', page.id, `${vue}.diag.json`), r.diag);
      bilan.faites += 1;
      bilan.durees.push(Date.now() - debut);
      if (r.mesures.etat.statut === 'refusee') bilan.refusees.push(`${page.id}/${vue}`);
      if (r.mesures.etat.statut === 'erreur') bilan.erreurs.push(`${page.id}/${vue} : ${r.mesures.etat.motif ?? 'page inaccessible'}`);
      if (r.diag.instable) bilan.instables.push(`${page.id}/${vue}`);
      if (r.sessionPerdue) return { ...bilan, sessionPerdue: true };
      await pause(ECART_NAVIGATIONS);
    }
  }
  return bilan;
}

/** Collecte complète ; utilisable depuis les tests. */
export async function collecter(dossier, opts, { referentiel = join(RACINE_PLUGIN, 'referentiel') } = {}) {
  const audit = lireAudit(dossier);
  opts = { ...opts, vues: opts.vues ?? vuesDeLAudit(audit) };
  const { origine, retenues } = lirePages(dossier, opts.pages);
  const { lexiques } = chargerLexiques(referentiel);
  const dossierWeb = join(dossier, 'web');
  const total = retenues.length * opts.vues.length;
  ecrireProgression(dossierWeb, { etat: 'en_cours', faites: 0, total, enCours: null });
  const navigateur = await ouvrirNavigateur({ profil: join(dossier, 'navigateur'), langue: audit.langue ?? 'fr-FR', horsLigne: opts.horsLigne })
    .catch((erreur) => {
      ecrireProgression(dossierWeb, { etat: 'interrompu', faites: 0, total, enCours: null });
      throw erreur;
    });
  try {
    consignerNavigateur(dossier, { chemin: navigateur.chrome.chemin, produit: navigateur.produit, majeure: navigateur.majeure });
    const onglet = await ouvrirOnglet(navigateur, { listeNoire: listeNoire(lexiques), origine });
    const bilan = await boucle(onglet, retenues, opts, contexte(dossier, audit, navigateur, origine, lexiques));
    const faites = bilan.faites + bilan.reprises;
    ecrireProgression(dossierWeb, { etat: bilan.erreurs.length || bilan.sessionPerdue ? 'incomplet' : 'fait', faites, total, enCours: null });
    return { ...bilan, pages: retenues.length, vues: opts.vues, bloquees: [...new Set(onglet.bloquees)].length };
  } catch (erreur) {
    ecrireProgression(dossierWeb, { etat: 'interrompu', faites: null, total, enCours: null });
    throw erreur;
  } finally {
    await navigateur.fermer();
  }
}

async function principal() {
  verifierNode();
  const { options } = lireArguments();
  try {
    const opts = lireOptions(options);
    const bilan = await collecter(dossierAudit(options), opts, options.referentiel ? { referentiel: options.referentiel } : {});
    const { durees, ...resume } = bilan;
    const total = durees.reduce((a, b) => a + b, 0);
    process.stdout.write(`${JSON.stringify({ ...resume, erreurs: resume.erreurs.slice(0, 10), dureeMoyenneMs: durees.length ? Math.round(total / durees.length) : 0 }, null, 2)}\n`);
    process.exit(bilan.erreurs.length || bilan.sessionPerdue ? 1 : 0);
  } catch (erreur) {
    terminer(erreur);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal();
