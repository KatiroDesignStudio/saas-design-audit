// saas-design-audit : résultat d'une règle (docs/contrats.md, section 5), à partir de sa mesure et du référentiel.

import { sceller } from '../../lib/commun.mjs';
import { conditionsRemplies, evaluer, seuilsAppliques } from '../../lib/regles.mjs';
import { porteeDe, preuvesDe } from './preuves.mjs';

const STATUTS_FORCES = new Set(['non-applicable', 'non-observe', 'non-mesurable', 'indetermine']);

/** Statut, gravité et seuils d'une règle, d'après sa mesure. */
function statuer(regle, mesure, audit) {
  if (regle.actif === false || !conditionsRemplies(regle, audit)) return { statut: 'non-applicable', gravite: null, seuilApplique: null };
  if (STATUTS_FORCES.has(mesure.statut)) return { statut: mesure.statut, gravite: null, seuilApplique: seuilsAppliques(regle.seuils) };
  const candidats = mesure.candidats ?? [];
  if (regle.mode === 'juge' || (regle.juge && candidats.length > 0)) {
    return candidats.length > 0 || regle.mode !== 'juge'
      ? { statut: 'a-juger', gravite: null, seuilApplique: null }
      : { statut: 'sans-ecart', gravite: null, seuilApplique: null };
  }
  return evaluer(regle, mesure, audit);
}

/**
 * Résultat scellé d'une règle.
 * mesure : {valeur, valeurSeuil?, statut?, details?, occurrences: [{page, vue, e, valeur, propriete}], candidats?}
 */
export function resultatRegle(ctx, regle, mesure) {
  const occurrences = mesure.occurrences ?? [];
  const { statut, gravite, seuilApplique } = statuer(regle, mesure, ctx.audit);
  const nonApplicable = statut === 'non-applicable';
  const { preuves, total } = nonApplicable ? { preuves: [], total: 0 } : preuvesDe(ctx, occurrences);
  const valeur = mesure.valeur === undefined ? occurrences.length : mesure.valeur;
  return sceller({
    id: regle.id, statut, gravite, valeur: nonApplicable ? null : valeur, seuilApplique,
    portee: porteeDe(ctx, nonApplicable ? [] : occurrences), preuves, preuvesTotal: total,
    ...(mesure.details ? { details: mesure.details } : {}),
  });
}

/** Mesure d'une règle sans implémentation. */
export const NON_IMPLEMENTEE = Object.freeze({ statut: 'non-mesurable', valeur: null, details: 'non implémentée', occurrences: [] });
