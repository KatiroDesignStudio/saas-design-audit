// Scripts qui font ce que le modèle faisait à la main : preparer (audit.json), choisir (pages.json),
// nettoyer (ménage), primaire du produit relevée par le web, Jidoka par analyste. Aucun navigateur.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { composerAudit, completerGitignore, dateDuJour, preparer } from '../plugins/saas-design-audit/scripts/preparer.mjs';
import { choisir, depuisListe, detailler, dureeEstimee } from '../plugins/saas-design-audit/scripts/web/choisir.mjs';
import { apercus } from '../plugins/saas-design-audit/scripts/web/apercus.mjs';
import { nettoyer } from '../plugins/saas-design-audit/scripts/nettoyer.mjs';
import { estDetaillee, primaireDuPortrait, vueReference, vuesDeLAudit } from '../plugins/saas-design-audit/scripts/lib/audit.mjs';
import { controlerAudit, controlerPages } from '../plugins/saas-design-audit/scripts/lib/formats.mjs';
import { ecrireJson, sceller } from '../plugins/saas-design-audit/scripts/lib/commun.mjs';
import { creerContexte } from '../plugins/saas-design-audit/scripts/web/agreger/contexte.mjs';
import { actionPrincipaleProduit } from '../plugins/saas-design-audit/scripts/web/agreger/portrait.mjs';
import { chargerLexiques, listeNoire } from '../plugins/saas-design-audit/scripts/web/lexiques.mjs';
import { candidatsManquants, fichierReponses, validerReponses } from '../plugins/saas-design-audit/scripts/verdicts.mjs';

const ICI = fileURLToPath(new URL('.', import.meta.url));
const { lexiques } = chargerLexiques(join(ICI, '..', 'plugins', 'saas-design-audit', 'referentiel'));
const CONTEXTE = { date: '2026-12-04', plugin: '9.9.9' };

function projet({ git = false } = {}) {
  const racine = mkdtempSync(join(tmpdir(), 'sda-preparer-'));
  if (git) mkdirSync(join(racine, '.git'));
  return { racine, audit: join(racine, '.audit') };
}

test('preparer écrit un audit.json valide, daté et versionné par le script', () => {
  const { racine, audit } = projet({ git: true });
  const resume = preparer(audit, { url: 'https://app.exemple.test/', nom: 'Exemple' }, CONTEXTE);
  const ecrit = JSON.parse(readFileSync(join(audit, 'audit.json'), 'utf8'));
  assert.equal(controlerAudit(JSON.stringify(ecrit)), null);
  assert.equal(ecrit.date, '2026-12-04');
  assert.equal(ecrit.plugin, '9.9.9');
  assert.deepEqual(ecrit.nomsPropres, ['Exemple']);
  assert.equal(resume.gitignore, 'complete');
  assert.match(readFileSync(join(racine, '.gitignore'), 'utf8'), /^\.audit\/\nrapport-audit-\*\.html\n$/);
  assert.equal(completerGitignore(racine), 'deja');
  assert.match(resume.rapport, /^rapport-audit-.+\.html$/);
});

test('preparer complète un audit existant sans changer sa date ni ce qui n\'est pas donné', () => {
  const existant = composerAudit({ url: 'https://app.exemple.test/', nom: 'Exemple', connexion: 'compte-test', compte: 'donnees' }, {}, CONTEXTE);
  const suite = composerAudit({ depot: '../depot' }, existant, { date: '2027-01-01', plugin: '9.9.9' });
  assert.equal(suite.date, '2026-12-04');
  assert.equal(suite.connexion, 'compte-test');
  assert.equal(suite.compteTest, 'donnees');
  assert.equal(suite.site.url, 'https://app.exemple.test/');
  assert.ok(suite.depot.chemin.endsWith('depot'));
  const codeSeul = composerAudit({ 'sans-site': true, nom: 'Exemple', depot: '.' }, {}, CONTEXTE);
  assert.equal(codeSeul.pages.mode, 'aucune');
  assert.equal(composerAudit({ url: 'https://app.exemple.test/' }, codeSeul, CONTEXTE).pages.mode, 'choisir', 'un site ajouté après le code reprend le choix des pages');
});

test('preparer : audit du code seul, et refus clair sans adresse', () => {
  const { audit } = projet();
  const resume = preparer(audit, { 'sans-site': true, nom: 'Exemple', depot: '.' }, CONTEXTE);
  assert.equal(resume.pages, 'aucune');
  assert.equal(resume.gitignore, 'sans-depot');
  assert.throws(() => preparer(projet().audit, { nom: 'X' }, CONTEXTE), /--url <adresse> attendu/);
  assert.throws(() => preparer(projet().audit, { url: 'https://x.test/', nom: 'X', produit: 'saas' }, CONTEXTE), /typeProduit/);
  assert.match(dateDuJour(new Date(2026, 0, 5)), /^2026-01-05$/);
});

test('preparer --vues : téléphone seulement, vue de référence mobile, vues refusées sans bureau ni mobile', () => {
  const { audit } = projet();
  const resume = preparer(audit, { url: 'https://app.exemple.test/', nom: 'Exemple', vues: 'reflow,mobile' }, CONTEXTE);
  assert.deepEqual(resume.vues, ['mobile', 'reflow']);
  const ecrit = JSON.parse(readFileSync(join(audit, 'audit.json'), 'utf8'));
  assert.equal(vueReference(vuesDeLAudit(ecrit)), 'mobile');
  assert.deepEqual(preparer(audit, { langue: 'fr-CA' }, CONTEXTE).vues, ['mobile', 'reflow'], 'les vues restent quand une autre option change');
  assert.deepEqual(vuesDeLAudit({}), ['desktop', 'mobile', 'reflow']);
  assert.equal(vueReference(vuesDeLAudit({})), 'desktop');
  assert.throws(() => preparer(projet().audit, { url: 'https://x.test/', nom: 'X', vues: 'reflow' }, CONTEXTE), /avec desktop ou mobile/);
  assert.throws(() => preparer(projet().audit, { url: 'https://x.test/', nom: 'X', vues: 'tablette' }, CONTEXTE), /vues/);
});

test('choisir --liste : les écrans en #/ sont des pages distinctes, la route interdite est écartée', () => {
  const noire = listeNoire(lexiques);
  const { pages, ecartees } = depuisListe(['/ecrans#/accueil', '/ecrans#/entreprise', '/ecrans#/deconnexion', '/ecrans#/accueil/'], 'https://app.exemple.test', noire);
  assert.deepEqual(pages.map((p) => p.gabarit), ['/ecrans#/accueil', '/ecrans#/entreprise']);
  assert.deepEqual(ecartees.map((e) => e.motif), ['liste-interdite']);
});

const PROPOSITION = {
  version: 1, origine: 'https://app.exemple.test',
  pages: ['/', '/factures', '/reglages'].map((chemin, i) => ({
    id: `P00${i + 1}`, url: `https://app.exemple.test${chemin}`, gabarit: chemin, titre: null, retenue: true,
  })),
};

function avecProposition() {
  const { audit } = projet();
  preparer(audit, { url: 'https://app.exemple.test/', nom: 'Exemple' }, CONTEXTE);
  ecrireJson(join(audit, 'web', 'pages-proposees.json'), PROPOSITION);
  return audit;
}

test('choisir retire les pages nommées de la proposition et estime la durée', () => {
  const audit = avecProposition();
  const resume = choisir(audit, { retirer: 'P003' });
  assert.deepEqual(resume, { ecrit: 'web/pages.json', retenues: 2, retirees: 1, detaillees: ['P001', 'P002'], coherence: 0, dureeMinutes: 1 });
  const pages = JSON.parse(readFileSync(join(audit, 'web', 'pages.json'), 'utf8')).pages;
  assert.deepEqual(pages.map((p) => p.retenue), [true, true, false]);
  assert.throws(() => choisir(audit, { retirer: 'P009' }), /P009/);
  assert.equal(dureeEstimee(0), 1);
  assert.equal(dureeEstimee(13), 3);
});

test('choisir --detail : les écrans détaillés parmi les retenus, les autres pour la cohérence', () => {
  const audit = avecProposition();
  const resume = choisir(audit, { retirer: 'P003', detail: 'P002' });
  assert.deepEqual(resume.detaillees, ['P002']);
  assert.equal(resume.coherence, 1);
  assert.equal(resume.dureeMinutes, 1, 'toutes les pages retenues sont collectées');
  const pages = JSON.parse(readFileSync(join(audit, 'web', 'pages.json'), 'utf8')).pages;
  assert.deepEqual(pages.map((p) => [p.id, p.retenue, p.detail]), [['P001', true, false], ['P002', true, true], ['P003', false, undefined]]);
  assert.deepEqual(pages.filter(estDetaillee).map((p) => p.id), ['P002']);
  assert.throws(() => choisir(audit, { retirer: 'P003', detail: 'P003' }), /absent ou retiré : P003/);
  assert.throws(() => detailler(PROPOSITION, []), /de 1 à 5/);
  assert.throws(() => detailler(PROPOSITION, ['P001', 'P002', 'P003', 'P004', 'P005', 'P006']), /de 1 à 5/);
});

test('pages.json : detail est un booléen, et une page détaillée est retenue', () => {
  const avec = (page) => JSON.stringify({ ...PROPOSITION, pages: [PROPOSITION.pages[0], { ...PROPOSITION.pages[1], ...page }] });
  assert.equal(controlerPages(avec({ detail: true })), null);
  assert.match(controlerPages(avec({ detail: 'oui' })), /detail vaut true ou false/);
  assert.match(controlerPages(avec({ detail: true, retenue: false })), /une page détaillée est retenue/);
  assert.equal(estDetaillee({ retenue: true }), true, 'sans détail marqué, toute page retenue est détaillée');
  assert.equal(estDetaillee({ retenue: true, detail: false }), false);
});

test('apercus : les écrans détaillés et leur capture, sans rien écrire', () => {
  const audit = avecProposition();
  choisir(audit, { detail: 'P001,P003' });
  mkdirSync(join(audit, 'web', 'pages', 'P001'), { recursive: true });
  mkdirSync(join(audit, 'web', 'captures', 'ecrans'), { recursive: true });
  writeFileSync(join(audit, 'web', 'captures', 'ecrans', 'P001-desktop.webp'), 'image');
  ecrireJson(join(audit, 'web', 'pages', 'P001', 'desktop.json'), sceller({ version: 1, document: { titre: 'Accueil' }, captures: { rapport: 'captures/ecrans/P001-desktop.webp' } }));
  const r = apercus(audit);
  assert.equal(r.vue, 'desktop');
  assert.equal(r.coherence, 1);
  assert.deepEqual(r.ecrans.map((e) => [e.id, e.titre, e.capture?.endsWith('P001-desktop.webp') ?? null]), [['P001', 'Accueil', true], ['P003', null, null]]);
  assert.deepEqual(r.manquants, ['P003']);
});

test('choisir --liste : même origine, hors liste interdite, identifiants dans l\'ordre octet', () => {
  const noire = listeNoire(lexiques);
  const { pages, ecartees } = depuisListe(['/factures/12', 'https://ailleurs.test/', '/logout', '/factures', '/factures'], 'https://app.exemple.test', noire);
  assert.deepEqual(pages.map((p) => [p.id, p.url, p.gabarit]), [
    ['P001', 'https://app.exemple.test/factures', '/factures'],
    ['P002', 'https://app.exemple.test/factures/12', '/factures/:id'],
  ]);
  assert.deepEqual(ecartees.map((e) => e.motif), ['hors-origine', 'liste-interdite']);
  const audit = avecProposition();
  assert.throws(() => choisir(audit, { liste: '/logout' }), /au moins une page retenue|pages doit être une liste non vide/);
});

test('nettoyer ne supprime que le profil du navigateur et les captures brutes', () => {
  const { audit } = projet();
  preparer(audit, { url: 'https://app.exemple.test/', nom: 'Exemple' }, CONTEXTE);
  mkdirSync(join(audit, 'navigateur', 'Default'), { recursive: true });
  mkdirSync(join(audit, 'web', 'brut'), { recursive: true });
  writeFileSync(join(audit, 'web', 'portrait.json'), '{}');
  assert.deepEqual(nettoyer(audit), { supprimes: ['navigateur', 'web/brut'], absents: [] });
  assert.ok(existsSync(join(audit, 'web', 'portrait.json')));
  assert.ok(existsSync(join(audit, 'audit.json')));
  assert.deepEqual(nettoyer(audit).absents, ['navigateur', 'web/brut']);
  assert.throws(() => nettoyer(join(tmpdir(), 'pas-un-audit')), /audit\.json absent/);
});

test('la primaire du produit vient du portrait scellé, la plus fréquente entre les pages', () => {
  const bouton = (bg, texte = 'Créer') => ({ e: 'e1', type: 'bouton', texte, v: { bg, bga: 1, c: 'FFFFFF', w: 120, h: 40 } });
  const vue = (page, bg) => ({ page, vue: 'desktop', etat: { statut: 'ok' }, composants: [bouton(bg)] });
  const pages = ['P001', 'P002', 'P003'].map((id) => ({ id, url: `http://x.test/${id}`, retenue: true }));
  const ctx = creerContexte({ dossierWeb: '/inexistant', pages, vues: [vue('P001', '2563EB'), vue('P002', '2563EB'), vue('P003', 'DC2626')], audit: {}, lexiques });
  assert.deepEqual(actionPrincipaleProduit(ctx), { fond: '#2563EB', pages: 2 });

  const { audit } = projet();
  mkdirSync(join(audit, 'web'), { recursive: true });
  assert.equal(primaireDuPortrait(audit), null);
  ecrireJson(join(audit, 'web', 'portrait.json'), sceller({ version: 1, actionPrincipale: { fond: '#2563eb', pages: 2 } }));
  assert.equal(primaireDuPortrait(audit), '2563EB');
  ecrireJson(join(audit, 'web', 'portrait.json'), { version: 1, actionPrincipale: { fond: '#2563EB', pages: 2 } });
  assert.equal(primaireDuPortrait(audit), null, 'portrait sans sceau : ignoré');
});

test('Jidoka : un fichier par analyste relu, limité aux candidats de cet analyste', () => {
  const aJuger = [{
    version: 1, regle: 'R', agent: 'muri', grille: { questions: [{ id: 'Q1', reponses: ['OUI', 'NON'] }] },
    candidats: [{ id: 'R:P001:desktop:1', agent: 'muri' }, { id: 'R:P002:desktop:1', agent: 'muri' }],
  }];
  assert.equal(fichierReponses('jidoka', 'muri'), 'jidoka-muri.json');
  assert.equal(fichierReponses('mura'), 'mura.json');
  const fichier = { version: 1, agent: 'jidoka', relit: 'muri', reponses: [{ candidat: 'R:P001:desktop:1', regle: 'R', reponses: { Q1: 'OUI' } }] };
  assert.deepEqual(validerReponses(fichier, aJuger), []);
  assert.deepEqual(candidatsManquants(fichier, aJuger), ['R:P002:desktop:1']);
  assert.match(validerReponses({ ...fichier, relit: 'mura' }, aJuger).join(), /ce fichier relit mura/);
  assert.match(validerReponses({ ...fichier, relit: undefined }, aJuger).join(), /Champ « relit » attendu/);
  assert.match(validerReponses({ ...fichier, agent: 'muri' }, aJuger).join(), /réservé à Jidoka/);
  assert.deepEqual(candidatsManquants({ ...fichier, relit: 'mura', reponses: [] }, aJuger), []);
});
