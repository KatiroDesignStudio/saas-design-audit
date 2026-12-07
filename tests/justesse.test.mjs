// Justesse des constats : faux constats relevés au premier test sur une maquette web d'application mobile
// (décembre 2026), chacun verrouillé par un test. Aucun navigateur : contextes construits à la main.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
import { lireNoeud } from '../plugins/saas-design-audit/scripts/web/collecte/elements-cdp.mjs';
import { actionsSansNom, champsSansNom } from '../plugins/saas-design-audit/scripts/web/agreger/accessibilite.mjs';
import { verdictCandidat } from '../plugins/saas-design-audit/scripts/verdicts.mjs';
import { composerAudit } from '../plugins/saas-design-audit/scripts/preparer.mjs';
import { primaireUnique } from '../plugins/saas-design-audit/scripts/web/agreger/ergonomie.mjs';
import { rectTitreSection } from '../plugins/saas-design-audit/scripts/web/agreger/voisinage.mjs';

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

const REGLES_WEB = ['TXT-TITRE-PAGE-UNIQUE', 'RGAA-10.7', 'RGAA-12.7', 'RGAA-10.11', 'ERG-H1-PRESENT', 'ERG-FRM-SOUMISSION', 'ERG-TITRES-TAILLE'];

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

// ---------- test 2 : éléments hors de l'arbre d'accessibilité ----------

test('un élément que Chrome ignore (aria-hidden, inert derrière une feuille ouverte) est hors de l\'arbre, pas « sans nom »', () => {
  assert.deepEqual(lireNoeud([{ ignored: true, name: { value: '' } }]), { horsArbre: true });
  assert.deepEqual(lireNoeud([]), { horsArbre: true });
  assert.equal(lireNoeud([{ ignored: false, name: { value: 'Voir mes  commandes' } }]).nom, 'Voir mes commandes');
  assert.equal(lireNoeud([{ ignored: false }]).nom, '');
  const v = (el) => ({ page: 'P001', vue: 'mobile', etat: { statut: 'ok' }, document: { lang: 'fr-CA' }, elements: [el], icones: [], champs: [] });
  const ctx = (el) => creerContexte({ dossierWeb: '/inexistant', pages: PAGES, vues: [v(el)], audit: { vues: ['mobile'] }, lexiques });
  assert.equal(actionsSansNom(ctx({ e: 'e1', r: 'button', horsArbre: true, a: { balise: 'button' } })).valeur, 0);
  assert.equal(champsSansNom(ctx({ e: 'e1', r: 'textbox', horsArbre: true, a: { balise: 'input' } })).valeur, 0);
  assert.equal(actionsSansNom(ctx({ e: 'e1', r: 'button', nom: '', a: { balise: 'button' } })).valeur, 1, 'un vrai bouton sans nom reste relevé');
});

// ---------- test 2 : messages d'état pris pour des erreurs ----------

test('un message d\'état (« Enregistrement en cours ») n\'est pas une erreur : Q0 à NON écarte le candidat', () => {
  const juge = REGLES.get('TXT-ERREUR-CAUSE-SOLUTION').juge;
  assert.equal(juge.questions[0].id, 'Q0');
  const etat = { Q0: 'NON', Q1: 'SANS_OBJET', Q2: 'SANS_OBJET', Q3: 'SANS_OBJET' };
  assert.equal(verdictCandidat(juge, etat, etat).verdict, 'sans-ecart');
  const erreur = { Q0: 'OUI', Q1: 'NON', Q2: 'NON', Q3: 'SANS_OBJET' };
  assert.deepEqual([verdictCandidat(juge, erreur, erreur).verdict, verdictCandidat(juge, erreur, erreur).gravite], ['ecart', 'majeur']);
  assert.equal(verdictCandidat(juge, etat, erreur).verdict, 'a-verifier', 'un désaccord sur Q0 est à vérifier');
});

test('le collecteur ne prend plus un rôle status ou une zone aria-live seuls pour un message d\'erreur', () => {
  const source = readFileSync(join(ICI, '..', 'plugins', 'saas-design-audit', 'scripts', 'web', 'collecteur-mesure.js'), 'utf8');
  const ligne = source.slice(source.indexOf('const estMessage'), source.indexOf('O.erreurs ='));
  assert.doesNotMatch(ligne, /status|aria-live/);
  assert.match(ligne, /alert/);
});

// ---------- test 2 : icônes connues de tous ----------

test('le point d\'interrogation, le flash et le déclencheur d\'un appareil photo sont des icônes conventionnelles', () => {
  const juge = REGLES.get('ERG-SIGN-ICONE-CONVENTION').juge;
  for (const icone of ['AIDE', 'FLASH', 'DECLENCHEUR', 'CHEVRON', 'INFORMATION']) {
    assert.ok(juge.questions[0].reponses.includes(icone), icone);
    assert.equal(verdictCandidat(juge, { Q1: icone }, { Q1: icone }).verdict, 'sans-ecart', icone);
  }
  assert.equal(verdictCandidat(juge, { Q1: 'AUTRE' }, { Q1: 'AUTRE' }).verdict, 'ecart');
});

test('la taille des titres, mesurée sur les niveaux HTML, ne s\'applique pas à une application native et se dit clairement', () => {
  const regle = REGLES.get('ERG-TITRES-TAILLE');
  assert.equal(conditionsRemplies(regle, { plateforme: 'native' }), false);
  assert.equal(regle.lecteur.titre, 'Des titres sont aussi petits que leurs sous-titres ou que le texte');
});

// ---------- test 3 : bouton derrière une feuille ouverte, choix pris pour une liste vide ----------

test('un bouton qu\'une feuille ouverte rend inactif ne compte pas comme action principale', () => {
  const bouton = (e, texte) => ({ e, type: 'bouton', texte, v: { bg: '0E6B50', bga: 1, c: 'FFFFFF', w: 326, h: 48 } });
  const v = {
    page: 'P001', vue: 'mobile', etat: { statut: 'ok' },
    composants: [bouton('e1', 'Publier le projet'), bouton('e2', 'Confirmer')],
    elements: [{ e: 'e1', r: 'button', horsArbre: true, rect: [32, 402, 326, 48] }, { e: 'e2', r: 'button', nom: 'Confirmer', rect: [16, 764, 358, 48] }],
  };
  const ctx = creerContexte({ dossierWeb: '/inexistant', pages: PAGES, vues: [v], audit: { vues: ['mobile'] }, lexiques });
  assert.equal(primaireUnique(ctx).valeur, 1);
  assert.deepEqual(ctx.atteignable(v).composants.map((c) => c.e), ['e2']);
  assert.equal(v.composants.length, 2, 'la vue d\'origine reste intacte');
});

test('un choix à faire n\'est pas une liste vide : Q0 à NON écarte le candidat d\'état vide', () => {
  const juge = REGLES.get('ERG-ETAT-VIDE').juge;
  assert.equal(juge.questions[0].id, 'Q0');
  const choix = { Q0: 'NON', Q1: 'SANS_OBJET', Q2: 'SANS_OBJET', Q3: 'OUI' };
  assert.equal(verdictCandidat(juge, choix, choix).verdict, 'sans-ecart');
  const vide = { Q0: 'OUI', Q1: 'OUI', Q2: 'OUI', Q3: 'NON' };
  assert.deepEqual([verdictCandidat(juge, vide, vide).verdict, verdictCandidat(juge, vide, vide).gravite], ['ecart', 'mineur']);
  assert.equal(verdictCandidat(juge, choix, { ...vide, Q3: 'OUI', Q2: 'NON' }).verdict, 'a-verifier', 'un désaccord sur Q0 est à vérifier');
});

test('un état vide est recadré avec le titre de sa section, même quand ce titre n\'est repéré que par son identifiant', () => {
  const v = {
    page: 'P001', vue: 'mobile', etat: { statut: 'ok' },
    titres: [{ e: 'e1', niveau: 2, texte: 'Résumé' }, { e: 'e2', niveau: 2, texte: 'Historique des commandes' }],
    elements: [
      { e: 'e1', sel: '#resume', rect: [32, 469, 326, 24] },
      { e: 'e2', sel: '#historique', rect: [32, 605, 326, 24] },
      { e: 'e3', sel: '#screen>main>section:nth-of-type(3)>div', rect: [32, 629, 326, 20] },
    ],
  };
  const ctx = creerContexte({ dossierWeb: '/inexistant', pages: PAGES, vues: [v], audit: { vues: ['mobile'] }, lexiques });
  assert.deepEqual(rectTitreSection(ctx, v, 'e3'), [32, 605, 326, 24]);
  const loin = { ...v, elements: v.elements.map((x) => (x.e === 'e3' ? { ...x, rect: [32, 900, 326, 20] } : x)) };
  const ctxLoin = creerContexte({ dossierWeb: '/inexistant', pages: PAGES, vues: [loin], audit: { vues: ['mobile'] }, lexiques });
  assert.equal(rectTitreSection(ctxLoin, loin, 'e3'), null, 'un titre à plus de 160 px n\'est pas celui de la section');
});
