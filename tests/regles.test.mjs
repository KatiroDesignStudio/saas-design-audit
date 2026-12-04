import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  conditionsRemplies, evaluer, graviteDesSeuils, graviteMax, plafond,
} from '../plugins/saas-design-audit/scripts/lib/regles.mjs';

const base = {
  id: 'TEST', domaine: 'coherence', mode: 'deduit', actif: true, calibre: true, conditions: null,
  seuils: { unite: 'groupes', sens: 'plus-est-pire', conseil: null, mineur: 1, majeur: 5, bloquant: null },
  graviteMax: 'majeur',
};

test('la gravité est le plus haut niveau atteint', () => {
  assert.equal(graviteDesSeuils(base.seuils, 0), null);
  assert.equal(graviteDesSeuils(base.seuils, 1), 'mineur');
  assert.equal(graviteDesSeuils(base.seuils, 7), 'majeur');
  assert.equal(graviteDesSeuils({ sens: 'moins-est-pire', mineur: 90, majeur: 50 }, 40), 'majeur');
});

test('une règle non calibrée ne dépasse pas mineur, sauf une alerte', () => {
  assert.equal(plafond({ ...base, calibre: false }), 'mineur');
  assert.equal(plafond({ ...base, calibre: false, graviteMax: 'conseil' }), 'conseil');
  assert.equal(plafond({ ...base, domaine: 'alertes', calibre: false, graviteMax: 'bloquant' }), 'bloquant');
  assert.deepEqual(evaluer({ ...base, calibre: false }, { valeur: 9 }).gravite, 'mineur');
});

test('evaluer rend écart, sans écart, non applicable et à juger', () => {
  assert.deepEqual(evaluer(base, { valeur: 7 }), { statut: 'ecart', gravite: 'majeur', seuilApplique: { mineur: 1, majeur: 5 } });
  assert.equal(evaluer(base, { valeur: 0 }).statut, 'sans-ecart');
  assert.equal(evaluer({ ...base, actif: false }, { valeur: 7 }).statut, 'non-applicable');
  assert.equal(evaluer({ ...base, mode: 'juge' }, {}).statut, 'a-juger');
  assert.equal(evaluer(base, { statut: 'non-observe' }).statut, 'non-observe');
  assert.equal(evaluer(base, { valeur: { fichiers: 14 }, valeurSeuil: 14 }).gravite, 'majeur');
});

test('les conditions se lisent dans audit.json', () => {
  const regle = { ...base, conditions: { typeProduit: ['b2b', 'interne'] } };
  assert.equal(conditionsRemplies(regle, { typeProduit: 'b2b' }), true);
  assert.equal(conditionsRemplies(regle, { typeProduit: 'grand-public' }), false);
  assert.equal(evaluer(regle, { valeur: 9 }, { typeProduit: 'grand-public' }).statut, 'non-applicable');
});

test('graviteMax compare deux gravités', () => {
  assert.equal(graviteMax('mineur', 'majeur'), 'majeur');
  assert.equal(graviteMax(null, 'conseil'), 'conseil');
});
