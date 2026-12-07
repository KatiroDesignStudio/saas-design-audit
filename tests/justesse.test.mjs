// Justesse des constats : faux constats relevés au premier test sur une maquette web d'application mobile
// (décembre 2026), chacun verrouillé par un test. Aucun navigateur : contextes construits à la main.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { creerContexte } from '../plugins/saas-design-audit/scripts/web/agreger/contexte.mjs';
import { casseFrancaise, jargon, langueMelange, registre, sansCodesMasques } from '../plugins/saas-design-audit/scripts/web/agreger/redaction.mjs';
import { sansImagesVides } from '../plugins/saas-design-audit/scripts/web/agreger/ajuger.mjs';
import { extraitVide } from '../plugins/saas-design-audit/scripts/web/agreger/preuves.mjs';
import { aJugerParAgent } from '../plugins/saas-design-audit/scripts/web/agreger.mjs';
import { aPointsAVerifier } from '../plugins/saas-design-audit/scripts/rapport/constats.mjs';
import { chargerLexiques } from '../plugins/saas-design-audit/scripts/web/lexiques.mjs';
import { chargerReferentiel, conditionsRemplies, evaluer } from '../plugins/saas-design-audit/scripts/lib/regles.mjs';
import { controlerAudit } from '../plugins/saas-design-audit/scripts/lib/formats.mjs';
import { composerAudit } from '../plugins/saas-design-audit/scripts/preparer.mjs';

const ICI = fileURLToPath(new URL('.', import.meta.url));
const REFERENTIEL = join(ICI, '..', 'plugins', 'saas-design-audit', 'referentiel');
const { lexiques } = chargerLexiques(REFERENTIEL);
const { regles: REGLES } = chargerReferentiel(REFERENTIEL);
const PAGES = [{ id: 'P001', url: 'http://x.test/', retenue: true }];

/** Contexte d'une seule vue mobile en français du Canada, avec ces textes. */
function contexte(textes, audit = {}) {
  const v = { page: 'P001', vue: 'mobile', etat: { statut: 'ok' }, document: { lang: 'fr-CA' }, textes: textes.map((t, i) => ({ e: `e${i + 1}`, lang: 'fr-CA', role: 'texte', ...t })) };
  return creerContexte({ dossierWeb: '/inexistant', pages: PAGES, vues: [v], audit: { vues: ['mobile'], ...audit }, lexiques });
}

// ---------- application native ----------

const REGLES_WEB = ['TXT-TITRE-PAGE-UNIQUE', 'RGAA-10.7', 'RGAA-12.7', 'RGAA-10.11', 'ERG-H1-PRESENT', 'ERG-FRM-SOUMISSION'];

test('application native : les règles propres au web sortent en non-applicable', () => {
  for (const id of REGLES_WEB) {
    const regle = REGLES.get(id);
    assert.ok(regle, id);
    assert.equal(evaluer(regle, { valeur: 24 }, { plateforme: 'native' }).statut, 'non-applicable', id);
    assert.equal(evaluer(regle, { valeur: 0 }, { plateforme: 'web' }).statut, 'sans-ecart', `${id} reste mesurée sur le web`);
  }
});

test('un audit.json sans plateforme est un audit web : les règles du web restent mesurées', () => {
  const regle = REGLES.get('TXT-TITRE-PAGE-UNIQUE');
  assert.equal(conditionsRemplies(regle, {}), true);
  assert.equal(conditionsRemplies(regle, { typeProduit: 'b2b' }), true);
});

test('les règles qui portent sur ce qu\'on voit restent mesurées sur une application native', () => {
  for (const id of ['RGAA-3.2', 'WCAG-2.5.8', 'TXT-REGISTRE-TU-VOUS', 'ERG-COH-STYLE-BOUTON']) {
    assert.equal(conditionsRemplies(REGLES.get(id), { plateforme: 'native' }), true, id);
  }
});

test('preparer.mjs écrit la plateforme, web par défaut, et refuse une valeur inconnue', () => {
  const contexteDate = { date: '2026-12-07', plugin: '9.9.9' };
  const web = composerAudit({ url: 'https://app.exemple.test/' }, {}, contexteDate);
  assert.equal(web.plateforme, 'web');
  const native = composerAudit({ plateforme: 'native', vues: 'mobile' }, web, contexteDate);
  assert.equal(native.plateforme, 'native');
  assert.deepEqual(native.vues, ['mobile']);
  assert.equal(controlerAudit(JSON.stringify(native)), null);
  assert.equal(composerAudit({ langue: 'fr-CA' }, native, contexteDate).plateforme, 'native', 'une option absente garde la plateforme');
  assert.match(controlerAudit(JSON.stringify({ ...native, plateforme: 'ios' })), /plateforme/);
});

// ---------- tutoiement et vouvoiement ----------

test('« Êtes-vous » est du vouvoiement : le « tes » de « Êtes » n\'est pas un tutoiement', () => {
  const r = registre(contexte([{ role: 'titre', texte: 'Êtes-vous inscrit à la TPS et à la TVQ?' }, { texte: 'Votre entreprise est prête.' }]));
  assert.deepEqual(r.valeur, { tu: 0, vous: 2 });
  assert.equal(r.occurrences.length, 0);
});

test('un bouton « Terminé » est un participe, pas un impératif au tutoiement', () => {
  const r = registre(contexte([{ role: 'bouton', texte: 'Terminé' }, { texte: 'Vos ventes du jour.' }]));
  assert.equal(r.valeur.tu, 0);
});

test('le vrai tutoiement est toujours relevé', () => {
  const r = registre(contexte([
    { texte: 'Veux-tu enregistrer ta vente ?' }, { role: 'bouton', texte: 'Termine ta saisie' }, { texte: 'T’as tout rempli.' },
    { texte: 'Votre facture' }, { texte: 'Vos pièces' }, { texte: 'Vous êtes prêt' }, { texte: 'Votre compte' },
  ]));
  assert.equal(r.valeur.tu, 3);
  assert.equal(r.occurrences.length, 3);
});

// ---------- mots anglais ----------

test('« Pause », « Contact » ou « Import » sont du français : pas de texte resté en anglais', () => {
  const r = langueMelange(contexte([
    { role: 'bouton', texte: 'Pause' }, { role: 'titre', texte: 'Micro en pause' }, { role: 'lien', texte: 'Contact' },
    { role: 'bouton', texte: 'Import des pièces' }, { texte: 'Un sort heureux' }, { role: 'bouton', texte: 'Stop' },
  ]));
  assert.equal(r.occurrences.length, 0, JSON.stringify(r.occurrences));
});

test('un vrai mot anglais d\'interface reste relevé', () => {
  const r = langueMelange(contexte([{ role: 'bouton', texte: 'Save' }]));
  assert.equal(r.occurrences.length, 1);
});

// ---------- chiffres masqués ----------

test('un numéro masqué (« ID-#-# ») n\'est pas un terme technique', () => {
  assert.equal(sansCodesMasques('Imprimerie Dupont · facture ID-#-#'), 'Imprimerie Dupont · facture');
  const r = jargon(contexte([{ texte: 'ID-#-#' }, { role: 'bouton', texte: 'Imprimerie Dupont · facture ID-#-#' }], { publicDeveloppeur: 'non' }));
  assert.equal(r.occurrences.length, 0);
  const vrai = jargon(contexte([{ texte: 'Votre token a expiré' }, { texte: 'Copiez votre ID utilisateur' }], { publicDeveloppeur: 'non' }));
  assert.equal(vrai.occurrences.length, 2);
});

// ---------- textes empilés ----------

test('un bouton à textes empilés (« Langue », puis « Français ») est une ligne de données : sa casse ne se juge pas', () => {
  const r = casseFrancaise(contexte([
    { role: 'bouton', texte: 'Langue Français', parties: ['Langue', 'Français'] },
    { role: 'bouton', texte: 'Client M. Martin', parties: ['Client', 'M. Martin'] },
    { role: 'bouton', texte: 'Épicerie Martin # $', parties: ['Épicerie Martin', '# $'] },
  ], { nomsPropres: ['Prototype'] }));
  assert.equal(r.occurrences.length, 0);
  const vrai = casseFrancaise(contexte([{ role: 'bouton', texte: 'Mes Commandes Récentes' }], { nomsPropres: ['Prototype'] }));
  assert.equal(vrai.occurrences.length, 1);
});

test('un nom après une civilité (« M. Martin ») est un nom propre', () => {
  const r = casseFrancaise(contexte([{ role: 'titre', texte: 'Vente à M. Martin' }], { nomsPropres: ['Prototype'] }));
  assert.equal(r.occurrences.length, 0);
});

// ---------- à vérifier ----------

test('un écart qui a un point à vérifier compte aussi parmi les constats à vérifier', () => {
  assert.equal(aPointsAVerifier({ statut: 'ecart', candidats: [{ verdict: 'ecart' }, { verdict: 'a-verifier' }] }), true);
  assert.equal(aPointsAVerifier({ statut: 'a-verifier', candidats: [] }), true);
  assert.equal(aPointsAVerifier({ statut: 'ecart', candidats: [{ verdict: 'ecart' }] }), false);
  assert.equal(aPointsAVerifier({ statut: 'ecart' }), false);
});

// ---------- recadrages vides ----------

const image = (largeur, hauteur, pixel) => {
  const donnees = new Uint8Array(largeur * hauteur * 4);
  for (let i = 0; i < largeur * hauteur; i += 1) donnees.set(pixel(i), i * 4);
  return { largeur, hauteur, donnees };
};

test('un extrait d\'une seule couleur est vide ; un extrait qui montre quelque chose ne l\'est pas', () => {
  assert.equal(extraitVide(image(48, 48, () => [14, 107, 80, 255])), true, 'aplat vert');
  assert.equal(extraitVide(image(48, 48, (i) => (i % 48 < 2 ? [250, 250, 250, 255] : [255, 255, 255, 255]))), true, 'bande presque blanche');
  assert.equal(extraitVide(image(48, 48, (i) => (i % 7 === 0 ? [20, 35, 28, 255] : [255, 255, 255, 255]))), false, 'pictogramme');
});

test('un candidat dont une image est vide n\'est pas envoyé aux agents, et un fichier vide n\'est confié à personne', () => {
  const candidats = [{ page: 'P007', images: ['captures/a-juger/a.png'] }, { page: 'P013', images: ['captures/a-juger/b.png'] }];
  const { candidats: gardes, vides } = sansImagesVides(candidats, new Set(['captures/a-juger/b.png']));
  assert.deepEqual(gardes.map((c) => c.page), ['P007']);
  assert.equal(vides, 1);
  const bilan = aJugerParAgent({
    'ERG-SIGN-ICONE-CONVENTION': { agent: 'muri', candidats: 0, retires: 0, vides: 3 },
    'ERG-ETAT-VIDE': { agent: 'muri', candidats: 2, retires: 0, vides: 0 },
  });
  assert.deepEqual(bilan.parAgent, { muri: ['web/a-juger/ERG-ETAT-VIDE.json'] });
  assert.deepEqual(bilan.vides, { 'ERG-SIGN-ICONE-CONVENTION': 3 });
});
