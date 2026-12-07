// Lisibilité du rapport pour une personne qui n'est pas designer (premier test, décembre 2026) : plan d'action en
// trois listes, inventaire UI qui conclut, valeurs lisibles, démonstration rapide variée. Aucun navigateur.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planAction } from '../plugins/saas-design-audit/scripts/rapport/modele.mjs';
import { conclusions, exempleLisible, regle } from '../plugins/saas-design-audit/scripts/rapport/html/portrait.mjs';
import { creerTextes } from '../plugins/saas-design-audit/scripts/rapport/textes.mjs';
import { valeurLisible } from '../plugins/saas-design-audit/scripts/web/agreger/composants.mjs';
import { choisirVaries, familleDe, regrouper } from '../plugins/saas-design-audit/scripts/web/gabarits.mjs';

const constat = (id, statut, gravite = null, extra = {}) => ({
  id, statut, gravite, origine: 'web', domaine: 'coherence', titre: id, portee: { pages: 1, occurrences: 1 }, candidats: [], lecteur: {}, ...extra,
});

// ---------- plan d'action ----------

test('le plan d\'action range les écarts à corriger, les conseils à faire, et le reste à vérifier', () => {
  const plan = planAction([
    constat('A-MINEUR', 'ecart', 'mineur'), constat('A-MAJEUR', 'ecart', 'majeur'), constat('A-CONSEIL', 'ecart', 'conseil'),
    constat('A-DESACCORD', 'ecart', 'mineur', { candidats: [{ verdict: 'ecart' }, { verdict: 'a-verifier' }] }),
    constat('A-NON-MESURE', 'non-mesurable'), constat('A-SANS', 'sans-ecart'), constat('A-NA', 'non-applicable'),
    constat('A-NON-OBSERVE', 'non-observe'), constat('CODE-COUT-POLICE', 'ecart', 'majeur', { origine: 'code', domaine: 'code' }),
    constat('ALERTE-CLE-API', 'ecart', 'bloquant', { origine: 'code', domaine: 'alertes' }),
  ]);
  assert.deepEqual(plan.aCorriger.map((c) => c.id), ['A-MAJEUR', 'A-DESACCORD', 'A-MINEUR']);
  assert.deepEqual(plan.aFaire.map((c) => c.id), ['A-CONSEIL']);
  assert.deepEqual(plan.aVerifier.map((c) => c.id), ['A-DESACCORD', 'A-NON-MESURE']);
});

// ---------- inventaire UI ----------

const textes = creerTextes({ gravites: { mineur: 'Mineur' }, statuts: { 'a-juger': 'En attente de jugement' } });

test('chaque famille de l\'inventaire conclut : en ordre, ou l\'écart et ce qu\'il faut faire', () => {
  const m = { textes, constats: [
    constat('COH-COULEURS-DISTINCTES', 'sans-ecart', null, { lecteur: { enOrdre: 'Le nombre de couleurs reste raisonnable.' } }),
    constat('COH-COULEURS-PROCHES', 'ecart', 'mineur', { titre: 'Des couleurs presque identiques coexistent', valeurTexte: '2 groupes', queFaire: 'Gardez une seule valeur.' }),
    constat('COH-VARIANTES-INCOHERENTES', 'a-juger'), constat('ERG-COH-STYLE-BOUTON', 'non-applicable'),
  ] };
  const couleurs = conclusions('couleurs', m);
  assert.match(couleurs, /En ordre<\/span><p>Le nombre de couleurs reste raisonnable\.<\/p>/);
  assert.match(couleurs, /Mineur<\/span> <a href="#[^"]+">Des couleurs presque identiques coexistent<\/a>/);
  assert.match(couleurs, /Que faire :<\/strong> Gardez une seule valeur\./);
  const composants = conclusions('composants', m);
  assert.match(composants, /En attente de jugement/);
  assert.doesNotMatch(composants, /ERG-COH-STYLE-BOUTON/, 'une règle non applicable ne conclut rien');
  assert.equal(conclusions('typographie', m), '', 'sans règle mesurée, pas de conclusion');
});

test('un spécimen de texte n\'affiche pas les chiffres masqués (« Aa # $ »)', () => {
  assert.equal(exempleLisible('# $'), '');
  assert.equal(exempleLisible('Total du mois # $'), 'Total du mois');
});

test('la graisse s\'écrit sans unité et les couleurs en #RRGGBB, les tailles restent en px', () => {
  assert.equal(valeurLisible('fw', 500), '500');
  assert.equal(valeurLisible('bg', '0e6b50'), '#0E6B50');
  assert.equal(valeurLisible('fs', 14), '14px');
  assert.equal(valeurLisible('pad', [8, 16]), '8px 16px');
});

test('la règle des espacements ne marque que les valeurs utilisées', () => {
  const svg = regle([{ px: 4, occurrences: 10 }, { px: 16, occurrences: 3 }, { px: 640, occurrences: 1, horsEchelle: true }], { textes });
  assert.deepEqual([...svg.matchAll(/<text[^>]*>([^<]+)<\/text>/g)].map((x) => x[1]), ['4', '16', '640']);
});

// ---------- démonstration rapide ----------

test('un écran d\'application en #/ reste un gabarit à lui seul, jamais un « :slug »', () => {
  const urls = ['sv-01-que', 'sv-02-lecture', 'sv-04-enregistree', 'sv-09-vente-vide'].map((e) => ({ url: `https://app.test/ecrans#/${e}`, structure: 's1' }));
  assert.equal(regrouper(urls).size, 4);
});

test('la démonstration rapide varie les familles d\'écrans au lieu de prendre les premiers par ordre alphabétique', () => {
  assert.equal(familleDe('/ecrans#/tr-00-decouverte-1'), '#/tr');
  assert.equal(familleDe('/blog/:slug'), '/blog');
  const gabarits = ['ce-02', 'ce-03', 'ce-04', 'ce-05', 'sv-01', 'sv-02', 'tr-00', 'tr-01'].map((e) => `/ecrans#/${e}`);
  assert.deepEqual([...choisirVaries(gabarits, 4)], ['/ecrans#/ce-02', '/ecrans#/sv-01', '/ecrans#/tr-00', '/ecrans#/ce-03']);
  assert.equal(choisirVaries(gabarits, 20).size, 8);
});
