// Lisibilité du rapport pour une personne qui n'est pas designer (premier test, décembre 2026) : plan d'action en
// trois listes, inventaire UI qui conclut, valeurs lisibles, démonstration rapide variée. Aucun navigateur.

import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { planAction } from '../plugins/saas-design-audit/scripts/rapport/modele.mjs';
import { conclusions, exempleLisible, regle } from '../plugins/saas-design-audit/scripts/rapport/html/portrait.mjs';
import { creerTextes } from '../plugins/saas-design-audit/scripts/rapport/textes.mjs';
import { libelleFrequent, natureFamille, valeurLisible } from '../plugins/saas-design-audit/scripts/web/agreger/composants.mjs';
import { nomFamille } from '../plugins/saas-design-audit/scripts/rapport/html/specimens.mjs';
import { STYLE as CSS } from '../plugins/saas-design-audit/scripts/rapport/html/style.mjs';
import { choisirVaries, familleDe, familleUrl, indiceSuivant, regrouper } from '../plugins/saas-design-audit/scripts/web/gabarits.mjs';
import { rendrePage, URL_KATIRO, URL_PLUGIN } from '../plugins/saas-design-audit/scripts/rapport/html/page.mjs';

const TEXTES_RAPPORT = JSON.parse(readFileSync(new URL('../plugins/saas-design-audit/referentiel/textes.json', import.meta.url), 'utf8'));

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

// ---------- test 2 : découverte qui épuise ses visites sur les premières familles ----------

test('la découverte visite les familles à tour de rôle, au même niveau de profondeur', () => {
  const base = 'https://x.test/ecrans#/';
  const file = [
    ...['ce-01', 'ce-02', 'ce-03', 'dt-01', 'dt-02', 'sv-01', 'tr-01', 'tr-02'].map((r) => ({ url: base + r, profondeur: 1 })),
    { url: base + 'zz-01', profondeur: 2 },
  ];
  const visites = new Map();
  const ordre = [];
  const reste = [...file];
  for (let i = 0; i < 8; i += 1) {
    const [suivante] = reste.splice(indiceSuivant(reste, visites), 1);
    const f = familleUrl(suivante.url);
    visites.set(f, (visites.get(f) ?? 0) + 1);
    ordre.push(suivante.url.split('#/')[1]);
  }
  assert.deepEqual(ordre, ['ce-01', 'dt-01', 'sv-01', 'tr-01', 'ce-02', 'dt-02', 'tr-02', 'ce-03']);
  assert.equal(reste[0].url, base + 'zz-01', 'le niveau 2 attend la fin du niveau 1');
  assert.equal(indiceSuivant([], visites), -1);
});

// ---------- test 2 : le plugin nommé sous le sommaire ----------

test('le sommaire porte un encart qui nomme le plugin, avec le lien GitHub et le site de Katiro Studio', () => {
  const html = rendrePage({ titreDocument: 't', titreH1: 't', meta: '', sections: [{ id: 'essentiel', libelle: "L'essentiel", html: '' }], textes: creerTextes(TEXTES_RAPPORT) });
  const sommaire = html.slice(html.indexOf('class="sommaire"'), html.indexOf('<main'));
  assert.match(sommaire, /class="outil">Audit réalisé avec saas-design-audit, le plugin d(&#39;|')audit UX\/UI de Katiro Studio pour Claude Code\./);
  assert.ok(sommaire.includes(`href="${URL_PLUGIN}"`));
  assert.ok(sommaire.includes(`href="${URL_KATIRO}"`));
});

// ---------- test 3 : plan d'action, planches, familles de boutons ----------

test('un constat ouvert depuis le plan d\'action n\'arrive pas sous la barre de filtres', () => {
  assert.match(CSS, /\.constat\{[^}]*scroll-margin-top:var\(--hauteur-filtres/);
  assert.match(CSS, /\.filtres\{[^}]*background:#fff/, 'barre opaque : le texte dessous ne transparaît pas');
  const html = rendrePage({ titreDocument: 't', titreH1: 't', meta: '', sections: [], textes: creerTextes(TEXTES_RAPPORT) });
  assert.match(html, /--hauteur-filtres/, 'le script donne la hauteur réelle de la barre');
});

test('les planches de spécimens passent à la ligne au lieu de cacher des styles hors de l\'écran', () => {
  const regle = CSS.match(/\.planche\{[^}]*\}/)[0];
  assert.match(regle, /flex-wrap:wrap/);
  assert.doesNotMatch(regle, /overflow-x/);
});

test('une famille de boutons se nomme par sa forme et son libellé le plus fréquent', () => {
  const plein = { bg: '0E6B50', bw: 0 };
  assert.equal(natureFamille('bouton', plein, ['Continuer']), 'plein');
  assert.equal(natureFamille('bouton', { bg: 'FFFFFF', bw: 1 }, ['Importer un fichier']), 'bordure');
  assert.equal(natureFamille('bouton', { bg: 'F3F1E9', bw: 0 }, ['Filtres']), 'fond-clair');
  assert.equal(natureFamille('bouton', { bg: null, bw: 0 }, ['Annuler']), 'texte');
  assert.equal(natureFamille('bouton', plein, ['', '  ']), 'icone');
  assert.equal(natureFamille('champ', plein, ['x']), null);
  assert.equal(libelleFrequent(['Continuer', 'Valider', 'Continuer']), 'Continuer');
  assert.equal(libelleFrequent(['']), null);
  assert.ok(libelleFrequent(['Un libellé bien trop long pour tenir dans un titre']).length <= 30);
  const m = { textes: creerTextes(TEXTES_RAPPORT) };
  assert.equal(nomFamille({ type: 'bouton', nature: 'plein', exemple: 'Continuer' }, m), 'Bouton plein, comme « Continuer »');
  assert.equal(nomFamille({ type: 'champ', nature: null, exemple: null }, m), 'Champ');
  assert.match(m.textes.t('encarts.portrait'), /état des lieux/);
  assert.ok(m.textes.t('encarts.composants'), 'le bloc Composants dit comment les familles sont rangées');
});
