// saas-design-audit : évaluation commune d'une règle contre ses seuils (docs/contrats.md, section 4).
// Partagé par le mode web, le mode code et verdicts.mjs : une gravité se calcule partout de la même façon.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RACINE_PLUGIN, fnv1a } from './commun.mjs';
import { PLATEFORME_PAR_DEFAUT } from './audit.mjs';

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

/** Valeur d'une clé absente d'un audit.json ancien, pour les conditions des règles. */
const DEFAUTS_CONDITIONS = Object.freeze({ plateforme: PLATEFORME_PAR_DEFAUT });

/** Vrai si les conditions de la règle sont remplies par audit.json (ou si elle n'en a pas). */
export function conditionsRemplies(regle, audit = {}) {
  if (!regle.conditions) return true;
  return Object.entries(regle.conditions).every(([cle, valeurs]) => valeurs.includes(audit?.[cle] ?? DEFAUTS_CONDITIONS[cle]));
}

/**
 * Gravité atteinte par une valeur numérique, d'après regle.seuils, avant plafond.
 * Renvoie null si aucun niveau n'est atteint.
 */
export function graviteDesSeuils(seuils, valeur) {
  if (!seuils || typeof valeur !== 'number' || Number.isNaN(valeur)) return null;
  // strict : le seuil est exclu (« plus de 5 % » s'écrit 5 avec strict, jamais 5,1).
  const atteint = seuils.strict
    ? (seuil) => (seuils.sens === 'moins-est-pire' ? valeur < seuil : valeur > seuil)
    : (seuil) => (seuils.sens === 'moins-est-pire' ? valeur <= seuil : valeur >= seuil);
  return [...GRAVITES].reverse().find((g) => typeof seuils[g] === 'number' && atteint(seuils[g])) ?? null;
}

/** Seuils réellement appliqués (niveaux non nuls), pour les recopier dans le résultat ; `strict` s'ils sont exclus. */
export function seuilsAppliques(seuils) {
  if (!seuils) return null;
  const appliques = Object.fromEntries(GRAVITES.filter((g) => typeof seuils[g] === 'number').map((g) => [g, seuils[g]]));
  return seuils.strict ? { ...appliques, strict: seuils.sens === 'moins-est-pire' ? 'moins' : 'plus' } : appliques;
}

/** Paramètre de détection d'une règle (bloc `parametres` du référentiel) ; erreur s'il manque : pas de valeur de secours. */
export function parametre(regle, cle) {
  const valeur = regle?.parametres?.[cle];
  if (typeof valeur !== 'number') throw new Error(`${regle?.id ?? 'règle'} : paramètre « ${cle} » absent du référentiel`);
  return valeur;
}

/** Seuil d'une gravité (bloc `seuils`) quand le script s'en sert aussi pour désigner les occurrences ; erreur s'il manque. */
export function seuilDeGravite(regle, gravite) {
  const valeur = regle?.seuils?.[gravite];
  if (typeof valeur !== 'number') throw new Error(`${regle?.id ?? 'règle'} : seuil « ${gravite} » absent du référentiel`);
  return valeur;
}

const AUCUNE = Object.freeze({ gravite: null, seuilApplique: null });

/** Statut d'une règle jugée : « à juger » s'il y a des candidats, « sans écart » s'il n'y en a aucun. */
function statutJuge(regle, mesure) {
  const nombre = Array.isArray(mesure.candidats) ? mesure.candidats.length : null;
  if (regle.mode === 'juge') {
    const aucun = nombre === 0 || (nombre === null && mesure.statut === 'sans-ecart');
    return { statut: aucun ? 'sans-ecart' : 'a-juger', ...AUCUNE };
  }
  return regle.juge && nombre > 0 ? { statut: 'a-juger', ...AUCUNE } : null;
}

/**
 * Seule fonction qui statue sur une règle, pour le mode web, le mode code et verdicts.mjs.
 * mesure : {valeur (nombre ou objet), valeurSeuil (nombre comparé aux seuils, par défaut valeur),
 * statut forcé facultatif (non-observe, non-mesurable, indetermine…), candidats facultatifs (règle jugée)}.
 * Renvoie {statut, gravite, seuilApplique} ; seuilApplique n'est rempli que si les seuils ont servi.
 */
export function evaluer(regle, mesure = {}, audit = {}) {
  if (regle.actif === false || !conditionsRemplies(regle, audit)) return { statut: 'non-applicable', ...AUCUNE };
  const force = mesure?.statut;
  if (force && force !== 'ecart' && force !== 'sans-ecart') {
    if (!STATUTS.includes(force)) throw new Error(`${regle.id} : statut inconnu « ${force} »`);
    return { statut: force, ...AUCUNE };
  }
  const juge = statutJuge(regle, mesure ?? {});
  if (juge) return juge;
  const nombre = typeof mesure?.valeurSeuil === 'number' ? mesure.valeurSeuil : mesure?.valeur;
  const gravite = plafonner(regle, graviteDesSeuils(regle.seuils, nombre));
  return { statut: gravite ? 'ecart' : 'sans-ecart', gravite, seuilApplique: seuilsAppliques(regle.seuils) };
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
