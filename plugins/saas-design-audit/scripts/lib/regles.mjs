// saas-design-audit : évaluation commune d'une règle contre ses seuils (docs/contrats.md, section 4).
// Partagé par le mode web, le mode code et verdicts.mjs : une gravité se calcule partout de la même façon.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RACINE_PLUGIN, fnv1a } from './commun.mjs';

export const GRAVITES = Object.freeze(['conseil', 'mineur', 'majeur', 'bloquant']);
export const STATUTS = Object.freeze([
  'ecart', 'sans-ecart', 'non-applicable', 'non-observe', 'non-mesurable', 'indetermine', 'a-juger',
]);
export const DOMAINES = Object.freeze([
  'coherence', 'composants', 'redaction', 'ergonomie', 'accessibilite', 'code', 'alertes',
]);

const rang = (gravite) => GRAVITES.indexOf(gravite);

/** La plus haute de deux gravités (null compte pour rien). */
export function graviteMax(a, b) {
  if (!a) return b ?? null;
  if (!b) return a;
  return rang(a) >= rang(b) ? a : b;
}

/** Plafond effectif d'une règle : graviteMax, ramené à mineur si la règle n'est pas calibrée (sauf alertes). */
export function plafond(regle) {
  const declare = regle.graviteMax ?? 'bloquant';
  if (regle.calibre === false && regle.domaine !== 'alertes') {
    return rang(declare) < rang('mineur') ? declare : 'mineur';
  }
  return declare;
}

/** Ramène une gravité sous le plafond de la règle. */
export function plafonner(regle, gravite) {
  if (!gravite) return null;
  const max = plafond(regle);
  return rang(gravite) > rang(max) ? max : gravite;
}

/** Vrai si les conditions de la règle sont remplies par audit.json (ou si elle n'en a pas). */
export function conditionsRemplies(regle, audit = {}) {
  if (!regle.conditions) return true;
  return Object.entries(regle.conditions).every(([cle, valeurs]) => valeurs.includes(audit[cle]));
}

/**
 * Gravité atteinte par une valeur numérique, d'après regle.seuils, avant plafond.
 * Renvoie null si aucun niveau n'est atteint.
 */
export function graviteDesSeuils(seuils, valeur) {
  if (!seuils || typeof valeur !== 'number' || Number.isNaN(valeur)) return null;
  const atteint = (seuil) => (seuils.sens === 'moins-est-pire' ? valeur <= seuil : valeur >= seuil);
  return [...GRAVITES].reverse().find((g) => typeof seuils[g] === 'number' && atteint(seuils[g])) ?? null;
}

/** Seuils réellement appliqués (niveaux non nuls), pour les recopier dans le résultat. */
export function seuilsAppliques(seuils) {
  if (!seuils) return null;
  return Object.fromEntries(GRAVITES.filter((g) => typeof seuils[g] === 'number').map((g) => [g, seuils[g]]));
}

/**
 * Évalue une règle mesurée ou déduite.
 * mesure : {valeur (nombre ou objet), valeurSeuil (nombre comparé aux seuils, par défaut valeur), statut forcé facultatif}
 * Renvoie {statut, gravite, seuilApplique}.
 */
export function evaluer(regle, mesure, audit = {}) {
  if (regle.actif === false || !conditionsRemplies(regle, audit)) {
    return { statut: 'non-applicable', gravite: null, seuilApplique: null };
  }
  if (regle.mode === 'juge') {
    return { statut: 'a-juger', gravite: null, seuilApplique: null };
  }
  if (mesure?.statut && mesure.statut !== 'ecart' && mesure.statut !== 'sans-ecart') {
    return { statut: mesure.statut, gravite: null, seuilApplique: null };
  }
  const nombre = typeof mesure?.valeurSeuil === 'number' ? mesure.valeurSeuil : mesure?.valeur;
  const brute = graviteDesSeuils(regle.seuils, nombre);
  const gravite = plafonner(regle, brute);
  return {
    statut: gravite ? 'ecart' : 'sans-ecart',
    gravite,
    seuilApplique: seuilsAppliques(regle.seuils),
  };
}

/** Lit tout le référentiel : {regles: Map id -> règle, empreinte}. */
export function chargerReferentiel(dossier = join(RACINE_PLUGIN, 'referentiel')) {
  const fichiers = readdirSync(dossier).filter((f) => f.endsWith('.json') && f !== 'textes.json').sort();
  const contenus = fichiers.map((f) => readFileSync(join(dossier, f), 'utf8'));
  const regles = new Map();
  for (const contenu of contenus) {
    for (const regle of JSON.parse(contenu).regles ?? []) regles.set(regle.id, regle);
  }
  return { regles, empreinte: fnv1a(contenus.join('\n')) };
}
