// saas-design-audit : résultat d'une règle (docs/contrats.md, section 5), à partir de sa mesure et du référentiel.

import { sceller } from '../../lib/commun.mjs';
import { evaluer } from '../../lib/regles.mjs';
import { porteeDe, preuvesDe } from './preuves.mjs';

/**
 * Résultat scellé d'une règle.
 * mesure : {valeur, valeurSeuil?, statut?, details?, occurrences: [{page, vue, e, valeur, propriete}], candidats?}
 */
export function resultatRegle(ctx, regle, mesure) {
  const occurrences = mesure.occurrences ?? [];
  const { statut, gravite, seuilApplique } = evaluer(regle, mesure, ctx.audit);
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
