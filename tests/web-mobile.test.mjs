// Application mobile à routage par fragment (tests/pages/ecrans.html) : écrans donnés en liste (« #/ecran »),
// téléphone seulement (--vues mobile,reflow). Chaque écran est une page, rechargée avant sa mesure ; la route
// interdite est écartée ; les règles mesurées sur une seule vue le sont sur le mobile. Sauté si Chrome est absent.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { demarrerServeur } from './aide/serveur.mjs';
import { supprimerDossierChrome as supprimerDossier, trouverChrome } from '../plugins/saas-design-audit/scripts/web/chrome.mjs';
import { preparer } from '../plugins/saas-design-audit/scripts/preparer.mjs';
import { choisir } from '../plugins/saas-design-audit/scripts/web/choisir.mjs';
import { collecter } from '../plugins/saas-design-audit/scripts/web/collecter.mjs';
import { verifier } from '../plugins/saas-design-audit/scripts/web/verifier.mjs';
import { agreger } from '../plugins/saas-design-audit/scripts/web/agreger.mjs';

const sauter = trouverChrome() ? false : 'Chrome introuvable : application mobile non testée';
const CONTEXTE = { date: '2026-12-06', plugin: '9.9.9' };

let serveur;
let racine;
let dossier;
let choix;
let collecte;
let agregation;

const lire = (relatif) => JSON.parse(readFileSync(join(dossier, 'web', relatif), 'utf8'));

before(async () => {
  if (sauter) return;
  racine = mkdtempSync(join(tmpdir(), 'sda-mobile-'));
  dossier = join(racine, '.audit');
  serveur = await demarrerServeur();
  preparer(dossier, { url: `${serveur.url}/ecrans`, nom: 'Prototype', pages: 'liste', vues: 'mobile,reflow' }, CONTEXTE);
  choix = choisir(dossier, { liste: ['/ecrans#/accueil', '/ecrans#/entreprise', '/ecrans#/deconnexion'].map((c) => `${serveur.url}${c}`).join(',') });
  collecte = await collecter(dossier, { vues: null, pages: null, reprise: false, horsLigne: true }, {});
  agregation = await agreger(dossier, { planches: true });
}, { timeout: 300000 });

after(async () => {
  if (serveur) await serveur.fermer();
  if (racine) await supprimerDossier(racine);
});

test('chaque écran en #/ est une page ; la route de déconnexion est écartée et jamais ouverte', { skip: sauter }, () => {
  const pages = lire('pages.json').pages;
  assert.deepEqual(pages.map((p) => [p.id, p.gabarit]), [['P001', '/ecrans#/accueil'], ['P002', '/ecrans#/entreprise']]);
  assert.deepEqual(choix.ecartees.map((e) => e.motif), ['liste-interdite']);
  assert.ok(!serveur.requetes.some((r) => /deconnexion/.test(r)));
});

test('téléphone seulement : vues mobile et reflow, rien en bureau, collecte complète', { skip: sauter }, () => {
  assert.deepEqual(collecte.vues, ['mobile', 'reflow']);
  assert.deepEqual(collecte.erreurs, []);
  assert.equal(collecte.faites, 4);
  for (const id of ['P001', 'P002']) assert.ok(!existsSync(join(dossier, 'web', 'pages', id, 'desktop.json')), `${id} : pas de vue bureau`);
  assert.equal(verifier(dossier).complet, true);
  assert.deepEqual(lire('progression.json'), { etat: 'fait', faites: 4, total: 4, enCours: null }, 'avancement final, relayé par suivi.mjs');
  assert.equal(agregation.manquantes.length, 0, 'les vues non demandées ne sont pas « manquantes »');
});

test('chaque écran est rechargé avant sa mesure : le bon titre, et aucun état de l\'écran précédent', { skip: sauter }, () => {
  const titres = { P001: 'Bienvenue dans Prototype', P002: 'Votre entreprise' };
  for (const [id, titre] of Object.entries(titres)) {
    for (const vue of ['mobile', 'reflow']) {
      const textes = lire(`pages/${id}/${vue}.json`).textes.map((t) => t.texte);
      assert.ok(textes.includes(titre), `${id}/${vue} : titre « ${titre} » absent`);
      assert.ok(textes.includes('Écrans vus : un'), `${id}/${vue} : document non rechargé`);
    }
  }
  assert.equal(serveur.requetes.filter((r) => r === '/ecrans').length, 4, 'un chargement du document par écran et par vue');
});

test('les règles d\'une seule vue sont mesurées sur le mobile, clavier et hiérarchie du regard compris', { skip: sauter }, () => {
  assert.ok(lire('pages/P001/mobile.json').focus, 'parcours clavier fait sur la vue de référence');
  assert.equal(lire('pages/P001/reflow.json').focus, null);
  const statut = (id) => lire('regles.json').regles.find((r) => r.id === id)?.statut;
  for (const id of ['RGAA-10.7', 'ERG-FRM-LIBELLE-VISIBLE']) assert.notEqual(statut(id), 'non-mesurable', id);
  const candidats = lire('a-juger/ERG-HIER-REGARD.json').candidats;
  assert.ok(candidats.length > 0);
  for (const c of candidats) {
    assert.equal(c.vue, 'mobile');
    assert.ok(existsSync(join(dossier, 'web', c.images[0])), c.images[0]);
  }
  assert.deepEqual(agregation.planches.echecs, []);
});
