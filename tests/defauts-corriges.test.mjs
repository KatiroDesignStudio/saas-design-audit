// Défauts relevés par l'audit du plugin (décembre 2026), chacun verrouillé par un test.
// Aucun navigateur : contextes d'agrégation construits à la main.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { creerContexte } from '../plugins/saas-design-audit/scripts/web/agreger/contexte.mjs';
import { PROPRIETES_CSS, estDestructeur, estPrimaire } from '../plugins/saas-design-audit/scripts/web/agreger/composants.mjs';
import { champsSansNom, focusInvisible, langue } from '../plugins/saas-design-audit/scripts/web/agreger/accessibilite.mjs';
import { texteCorps } from '../plugins/saas-design-audit/scripts/web/agreger/ergonomie.mjs';
import { plafonnerImages } from '../plugins/saas-design-audit/scripts/web/agreger/ajuger.mjs';
import { aJugerParAgent } from '../plugins/saas-design-audit/scripts/web/agreger.mjs';
import { chargerLexiques, motsDestructeurs } from '../plugins/saas-design-audit/scripts/web/lexiques.mjs';
import { chargerReferentiel, evaluer, graviteDesSeuils, parametre } from '../plugins/saas-design-audit/scripts/lib/regles.mjs';
import { extensionDe } from '../plugins/saas-design-audit/scripts/lib/code/outils.mjs';

const ICI = fileURLToPath(new URL('.', import.meta.url));
const { lexiques } = chargerLexiques(join(ICI, '..', 'plugins', 'saas-design-audit', 'referentiel'));
const PAGES = [{ id: 'P001', url: 'http://x.test/', retenue: true }];
const { regles: REGLES } = chargerReferentiel(join(ICI, '..', 'plugins', 'saas-design-audit', 'referentiel'));
const vue = (extra) => ({ page: 'P001', vue: 'desktop', etat: { statut: 'ok' }, ...extra });
const contexte = (v, audit = {}) => creerContexte({ dossierWeb: '/inexistant', pages: PAGES, vues: [v], audit, lexiques });

test('une différence d\'épaisseur de bordure pointe border-width, pas border-color', () => {
  assert.equal(PROPRIETES_CSS.bw, 'border-width');
  assert.equal(PROPRIETES_CSS.bc, 'border-color');
});

test('RGAA-11.1 : un champ nommé par son seul placeholder est relevé, un champ étiqueté ne l\'est pas', () => {
  const v = vue({
    elements: [{ e: 'e1', r: 'textbox', nom: 'Rechercher', nomSource: 'placeholder' }, { e: 'e2', r: 'textbox', nom: 'Courriel', nomSource: 'label' }],
    champs: [{ e: 'e1', nomMaison: '' }, { e: 'e2', nomMaison: 'Courriel' }],
  });
  const r = champsSansNom(contexte(v));
  assert.equal(r.valeur, 1);
  assert.equal(r.occurrences[0].e, 'e1');
  assert.match(r.occurrences[0].valeur, /seul placeholder/);
  assert.equal(r.details, undefined, 'Chrome et le contrôle maison sont d\'accord');
});

test('un parcours clavier arrêté au plafond est dit, jamais tu', () => {
  const v = vue({ focus: { elements: [{ e: 'e1', indicateur: true }], plafondAtteint: true } });
  assert.match(focusInvisible(contexte(v)).details, /plafond de tabulations sur 1 page\(s\) \(P001\)/);
  const complet = vue({ focus: { elements: [{ e: 'e1', indicateur: true }], plafondAtteint: false } });
  assert.equal(focusInvisible(contexte(complet)).details, undefined);
});

test('un seul lexique des actions destructrices : « Éliminer » et « Delete » ne sont jamais l\'action principale', () => {
  const mots = motsDestructeurs(lexiques);
  assert.ok(estDestructeur('Éliminer le doublon', mots));
  assert.ok(estDestructeur('Delete', mots));
  assert.ok(estDestructeur('Se désabonner', mots));
  assert.ok(!estDestructeur('Enregistrer', mots));
  assert.ok(!estDestructeur('Supprimeriez', mots), 'mot entier seulement');
  const bouton = (texte) => ({ type: 'bouton', texte, v: { bg: '2563EB', bga: 1, c: 'FFFFFF' } });
  assert.ok(estPrimaire(bouton('Créer le projet'), mots));
  assert.ok(!estPrimaire(bouton('Éliminer'), mots));
  assert.throws(() => motsDestructeurs({}), /actions-destructrices absent ou vide/);
});

test('un statut forcé donne le même résultat en web et en code : aucun seuil appliqué', () => {
  const regle = { id: 'X', mode: 'mesure', seuils: { sens: 'plus-est-pire', mineur: 1 } };
  assert.deepEqual(evaluer(regle, { statut: 'non-mesurable' }), { statut: 'non-mesurable', gravite: null, seuilApplique: null });
  const jugee = { id: 'J', mode: 'juge', juge: { agent: 'muri' } };
  assert.equal(evaluer(jugee, { candidats: [] }).statut, 'sans-ecart');
  assert.equal(evaluer(jugee, { candidats: [{}] }).statut, 'a-juger');
  assert.equal(evaluer(jugee, { statut: 'sans-ecart' }).statut, 'sans-ecart', 'forme du mode code');
  assert.equal(evaluer({ ...regle, juge: { agent: 'mura' } }, { valeur: 0, candidats: [{}] }).statut, 'a-juger');
  assert.throws(() => evaluer(regle, { statut: 'sain' }), /statut inconnu/);
});

test('aucun candidat ne part sans image : il est retiré et compté', () => {
  const c = (id, images) => ({ id, images });
  const { candidats, retires } = plafonnerImages([c('a', ['1', '2']), c('b', ['3']), c('c', ['4', '5']), c('d', []), c('e', ['1'])], 3);
  assert.deepEqual(candidats.map((x) => x.id), ['a', 'b', 'd', 'e'], 'e réutilise une image déjà envoyée');
  assert.equal(retires, 1);
});

test('le résumé de l\'agrégation donne les fichiers à juger par agent', () => {
  const r = aJugerParAgent({ 'TXT-TERME-SYNONYMES': { agent: 'mura', candidats: 3, retires: 0 }, 'ERG-ETAT-VIDE': { agent: 'muri', candidats: 2, retires: 1 } });
  assert.deepEqual(r.parAgent, { muri: ['web/a-juger/ERG-ETAT-VIDE.json'], mura: ['web/a-juger/TXT-TERME-SYNONYMES.json'] });
  assert.deepEqual(r.retires, { 'ERG-ETAT-VIDE': 1 });
});

test('extension d\'un fichier : lue sur le seul nom', () => {
  assert.equal(extensionDe('src/Bouton.tsx'), '.tsx');
  assert.equal(extensionDe('Makefile'), '');
  assert.equal(extensionDe('dossier.v2/Makefile'), '');
  assert.equal(extensionDe('.env'), '');
});

test('RGAA-8.3 et 8.4 : une page en lang="en" sur un outil en français est relevée', () => {
  const page = (lang) => vue({ document: { lang } });
  assert.match(langue(contexte(page('en'), { langue: 'fr-FR' })).occurrences[0].valeur, /alors que l'outil est en fr-FR/);
  assert.equal(langue(contexte(page('fr'), { langue: 'fr-FR' })).valeur, 0);
  assert.equal(langue(contexte(page(''), { langue: 'fr-FR' })).occurrences[0].valeur, 'attribut lang absent');
});

test('ERG-TEXTE-CORPS : une médiane à peine sous le plancher compte 0,1, jamais 0', () => {
  const v = vue({ textes: [{ e: 'e1', role: 'texte', taille: 15.99, longueur: 100 }] });
  const regle = REGLES.get('ERG-TEXTE-CORPS');
  const r = texteCorps(contexte(v, { typeProduit: 'grand-public' }), regle);
  assert.equal(r.valeurSeuil, 0.1);
  assert.equal(r.occurrences.length, 1);
  assert.equal(graviteDesSeuils(regle.seuils, r.valeurSeuil), 'mineur');
  assert.equal(graviteDesSeuils(regle.seuils, 0), null, 'seuil strict : 0 n\'est pas un écart');
});

test('seuils stricts et paramètres : le référentiel dit « plus de 5 % », jamais 5,1, et le script lit ses paramètres', () => {
  const espacement = REGLES.get('COH-ECHELLE-ESPACEMENT').seuils;
  assert.equal(espacement.mineur, 5);
  assert.equal(graviteDesSeuils(espacement, 5), null);
  assert.equal(graviteDesSeuils(espacement, 5.01), 'mineur');
  assert.equal(graviteDesSeuils(espacement, 15.5), 'majeur');
  const interligne = REGLES.get('ERG-TEXTE-INTERLIGNE').seuils;
  assert.equal(graviteDesSeuils(interligne, 1.3), null);
  assert.equal(graviteDesSeuils(interligne, 1.29), 'mineur');
  for (const regle of REGLES.values()) {
    for (const [gravite, seuil] of Object.entries(regle.seuils ?? {})) {
      if (typeof seuil !== 'number' || !['conseil', 'mineur', 'majeur', 'bloquant'].includes(gravite)) continue;
      assert.ok(Number.isInteger(seuil * 10) || regle.seuils.unite === 'rapport', `${regle.id} : seuil ${seuil} (un seuil « plus de » s'écrit avec strict)`);
      assert.ok(!/\.(01|1|29|9)$/.test(String(seuil)) || regle.seuils.strict, `${regle.id} : seuil ${seuil} décalé pour dire « plus de »`);
    }
  }
  assert.equal(parametre(REGLES.get('ERG-TEXTE-MIN'), 'taillePx'), 12);
  assert.throws(() => parametre({ id: 'X', parametres: {} }, 'taillePx'), /X : paramètre « taillePx » absent du référentiel/);
});
