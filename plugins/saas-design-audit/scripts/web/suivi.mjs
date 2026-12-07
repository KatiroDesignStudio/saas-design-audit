#!/usr/bin/env node
// saas-design-audit : suivi de la collecte pour l'outil Monitor de Claude Code.
// node suivi.mjs --audit <.audit> --etiquette "<étiquette>"
// Lit web/progression.json, que collecter.mjs réécrit après chaque vue, et imprime une ligne d'avancement
// toutes les 3 minutes au plus. Chaque ligne devient une notification que Genchi affiche telle quelle.
// Lignes émises :
//   "{étiquette} · {n} min : {faites} vues sur {total}, en cours : {page} {vue}"
//   "{étiquette} · {n} min : toujours au travail, sans nouvelle vue depuis {m} min"
//   "FIN {etat} · {étiquette} : {faites} vues sur {total}"     (etat : fait, incomplet ou interrompu)
// Un progression.json plus ancien que le suivi (collecte précédente) est ignoré.

import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dossierAudit, lireArguments, sortirEnUsage, verifierNode } from '../lib/commun.mjs';

const INTERVALLE_MS = 10_000;
export const ENTRE_DEUX_LIGNES_MS = 180_000;
export const SILENCE_MS = 360_000;
const MARGE_ANCIEN_MS = 10_000;

const minutes = (ms) => Math.max(1, Math.round(ms / 60_000));
const vuesSur = (p) => `${p.faites ?? '?'} vues sur ${p.total ?? '?'}`;

/**
 * Décide de la ligne à imprimer à un tour du suivi (fonction pure).
 * etat : {debut, derniereLigne, dernierResume} ; lu : {p, modifie} ou null. Renvoie {ligne, fin, etat}.
 */
export function tourDeSuivi(etat, lu, maintenant, etiquette) {
  const recent = lu && lu.modifie >= etat.debut - MARGE_ANCIEN_MS ? lu : null;
  if (recent && recent.p.etat && recent.p.etat !== 'en_cours') {
    return { ligne: `FIN ${recent.p.etat} · ${etiquette} : ${vuesSur(recent.p)}`, fin: true, etat };
  }
  if (maintenant - etat.derniereLigne < ENTRE_DEUX_LIGNES_MS) return { ligne: null, fin: false, etat };
  const ecoule = minutes(maintenant - etat.debut);
  const resume = recent ? `${vuesSur(recent.p)}${recent.p.enCours ? `, en cours : ${recent.p.enCours}` : ''}` : null;
  if (resume && resume !== etat.dernierResume) {
    return { ligne: `${etiquette} · ${ecoule} min : ${resume}`, fin: false, etat: { ...etat, derniereLigne: maintenant, dernierResume: resume } };
  }
  const silence = maintenant - (recent ? recent.modifie : etat.debut);
  if (silence >= SILENCE_MS) {
    return { ligne: `${etiquette} · ${ecoule} min : toujours au travail, sans nouvelle vue depuis ${minutes(silence)} min`, fin: false, etat: { ...etat, derniereLigne: maintenant } };
  }
  return { ligne: null, fin: false, etat };
}

function lire(fichier) {
  try {
    return { p: JSON.parse(readFileSync(fichier, 'utf8')), modifie: statSync(fichier).mtimeMs };
  } catch {
    return null; // pas encore écrit : on réessaie au tour suivant
  }
}

function principal() {
  verifierNode();
  const { options } = lireArguments();
  if (!options.etiquette || options.etiquette === true) sortirEnUsage('usage : node suivi.mjs --audit <.audit> --etiquette "<étiquette>"');
  const fichier = join(dossierAudit(options), 'web', 'progression.json');
  const debut = Date.now();
  let etat = { debut, derniereLigne: debut, dernierResume: null };
  setInterval(() => {
    const r = tourDeSuivi(etat, lire(fichier), Date.now(), options.etiquette);
    etat = r.etat;
    if (r.ligne) console.log(r.ligne);
    if (r.fin) process.exit(0);
  }, INTERVALLE_MS);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal();
