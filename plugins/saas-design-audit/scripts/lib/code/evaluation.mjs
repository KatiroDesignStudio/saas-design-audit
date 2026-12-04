// saas-design-audit, mode code : des mesures de code/scan.json aux résultats de code/regles.json
// (contrats, section 5) et au fichier à juger des composants recopiés (contrats, section 7).
// Les gravités passent toutes par evaluer() de lib/regles.mjs ; ce module n'ajoute que deux cas propres au code.

import { sceller } from '../commun.mjs';
import { conditionsRemplies, evaluer, graviteDesSeuils, graviteMax, plafonner } from '../regles.mjs';
import { comparerOctets } from './outils.mjs';

export const ID_RECOPIES = 'CODE-COMPOSANTS-RECOPIES';
const ID_TAUX = 'CODE-TAUX-RELIE';

/** Ramène une gravité à mineur au plus (palette utilitaire seule : choix d'architecture). */
const auPlusMineur = (gravite) => (gravite && gravite !== 'conseil' ? 'mineur' : gravite);

/** TAUX-RELIE : la plus haute gravité entre couleur et les catégories de seuils.categories ; sans-token plafonné à mineur. */
function graviteTaux(regle, mesure, base) {
  if (base.statut !== 'ecart' && base.statut !== 'sans-ecart') return base;
  const categories = Object.entries(regle.seuils?.categories ?? {});
  const brute = categories.reduce((g, [cat, seuils]) => graviteMax(g, graviteDesSeuils(seuils, mesure.valeur?.[cat])), base.gravite);
  const plafonnee = plafonner(regle, brute);
  const gravite = mesure.valeur?.architecture === 'sans-token' ? auPlusMineur(plafonnee) : plafonnee;
  return { ...base, statut: gravite ? 'ecart' : 'sans-ecart', gravite };
}

/** Statut et gravité d'une règle. Une règle jugée sans aucun candidat est sans écart, pas « à juger ». */
export function evaluerMesure(regle, mesure, audit) {
  const applicable = regle.actif !== false && conditionsRemplies(regle, audit);
  if (applicable && regle.mode === 'juge' && mesure.statut === 'sans-ecart') {
    return { statut: 'sans-ecart', gravite: null, seuilApplique: null };
  }
  const base = evaluer(regle, mesure, audit);
  return regle.id === ID_TAUX ? graviteTaux(regle, mesure, base) : base;
}

/** Résultat scellé d'une règle, au format de la section 5 des contrats. */
export function resultatRegle(id, regle, mesure, audit) {
  const { statut, gravite, seuilApplique } = evaluerMesure(regle, mesure, audit);
  return sceller({
    id, statut, gravite: statut === 'ecart' ? gravite : null, valeur: mesure.valeur ?? null, seuilApplique,
    portee: mesure.portee ?? { fichiers: 0, occurrences: 0 },
    preuves: mesure.preuves ?? [], preuvesTotal: mesure.preuvesTotal ?? 0,
  });
}

/**
 * Tous les résultats, triés par identifiant. Une mesure sans règle dans le référentiel est mise de côté (sansRegle).
 * Renvoie {regles, sansRegle}.
 */
export function evaluerTout(mesures, referentiel, audit = {}) {
  const ids = Object.keys(mesures).sort(comparerOctets);
  const sansRegle = ids.filter((id) => !referentiel.regles.has(id));
  const regles = ids.filter((id) => referentiel.regles.has(id))
    .map((id) => resultatRegle(id, referentiel.regles.get(id), mesures[id], audit));
  return { regles, sansRegle };
}

/** Extrait confié à Muda : fichier, composant ou fonction qui l'englobe, lignes, texte. */
const extraitAJuger = (x) => ({ fichier: x.fichier, composant: x.composant ?? null, lignes: x.lignes, extrait: x.extrait });

/** Fichier à juger des composants recopiés (contrats, section 7), ou null s'il n'y a rien à juger. */
export function fichierRecopies(regle, resultat, recopies) {
  if (!resultat || resultat.statut !== 'a-juger' || recopies.length === 0) return null;
  const candidats = recopies.map((c) => ({
    id: c.id, images: [],
    contexte: { a: extraitAJuger(c.a), b: extraitAJuger(c.b) },
  }));
  return sceller({ version: 1, regle: ID_RECOPIES, agent: regle?.juge?.agent ?? 'muda', grille: regle?.juge ?? null, candidats });
}

/** Comptes par statut et liste des écarts, pour le résumé de la sortie standard. */
export function bilan(regles) {
  const parStatut = {};
  for (const r of regles) parStatut[r.statut] = (parStatut[r.statut] ?? 0) + 1;
  const ecarts = Object.fromEntries(regles.filter((r) => r.statut === 'ecart').map((r) => [r.id, r.gravite]));
  return { parStatut, ecarts };
}
