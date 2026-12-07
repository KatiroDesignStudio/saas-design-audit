// Agrégation web sur des vues synthétiques (sans navigateur) : statuts, conditions, règle non implémentée,
// sceaux, candidats à juger, robustesse face à des vues presque vides.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sceauValide, sceller } from '../plugins/saas-design-audit/scripts/lib/commun.mjs';
import { spawnSync } from 'node:child_process';
import { agreger, codeSortie } from '../plugins/saas-design-audit/scripts/web/agreger.mjs';
import { encoderPng } from '../plugins/saas-design-audit/scripts/web/images.mjs';

const REFERENTIEL = join(fileURLToPath(new URL('.', import.meta.url)), 'aide', 'referentiel-web');
const ecrire = (f, x) => { mkdirSync(join(f, '..'), { recursive: true }); writeFileSync(f, `${JSON.stringify(x)}\n`); };

function vue(page, nom, extra = {}) {
  return sceller({
    version: 1, page, vue: nom, url: `http://x.test/${page}`, etat: { statut: 'ok', instable: false },
    document: { lang: 'fr', titre: `Page ${page}`, viewport: 'width=device-width', largeurDefilement: 390, largeur: 390, debordements: [], tabindexPositifs: [] },
    styles: { couleurs: { texte: { '1A1A1A': 10 }, fond: { FFFFFF: 5 }, bordure: {} }, taillesTexte: { 16: 10 }, familles: { Inter: 10 }, exemples: {} },
    contrastes: { liste: [] }, composants: [], titres: [{ e: 'e2', niveau: 1, texte: 'Titre', taille: 32, graisse: 700, masque: false }],
    champs: [], formulaires: [], groupes: [], liens: [], images: [], cadres: [], cibles: { total: 0, petites: [] },
    navigation: { entete: null, pied: null, navs: [], actif: { trouve: false }, logo: null, aide: null }, erreurs: [], etatsVides: [],
    icones: [], blocs: [], textes: [{ e: 'e3', role: 'texte', texte: 'Un texte de jargon avec un token.', lang: 'fr', taille: 16, longueur: 33, lignes: 1, zone: 'main' }],
    focus: { tabulations: 0, elements: [], piege: null, evitement: null, premier: null }, recouvrements: { part: 0, couvrants: [], occultees: [] },
    elements: [{ e: 'e2', r: 'heading', sel: 'h1', rect: [0, 0, 100, 40], a: { balise: 'h1', classes: '', data: {} } }, { e: 'e9', r: 'table', sel: 'table', rect: [0, 100, 300, 80], a: { balise: 'table', classes: '', data: {} } }],
    captures: { brute: null }, ...extra,
  });
}

function auditSynthetique(audit = {}) {
  const dossier = mkdtempSync(join(tmpdir(), 'sda-agreger-'));
  ecrire(join(dossier, 'audit.json'), audit);
  ecrire(join(dossier, 'web', 'pages.json'), { version: 1, origine: 'http://x.test', pages: [
    { id: 'P001', url: 'http://x.test/', gabarit: '/', retenue: true }, { id: 'P002', url: 'http://x.test/b', gabarit: '/b', retenue: true },
    { id: 'P003', url: 'http://x.test/c', gabarit: '/c', retenue: false },
  ] });
  mkdirSync(join(dossier, 'web', 'brut'), { recursive: true });
  // Capture blanche, avec l'en-tête du tableau vide (lignes 104 à 111) : un recadrage d'une seule couleur serait écarté.
  const capture = Buffer.alloc(400 * 300 * 4, 255);
  for (let y = 104; y < 112; y += 1) capture.fill(40, (y * 400) * 4, (y * 400 + 300) * 4);
  writeFileSync(join(dossier, 'web', 'brut', 'P001-desktop.png'), encoderPng({ largeur: 400, hauteur: 300, donnees: capture }));
  ecrire(join(dossier, 'web', 'pages', 'P001', 'desktop.json'), vue('P001', 'desktop', { etatsVides: [{ e: 'e9', motif: 'tableau' }], captures: { brute: 'brut/P001-desktop.png' } }));
  ecrire(join(dossier, 'web', 'pages', 'P001', 'mobile.json'), vue('P001', 'mobile'));
  ecrire(join(dossier, 'web', 'pages', 'P002', 'desktop.json'), vue('P002', 'desktop', { document: { lang: '', titre: 'Page P001' } }));
  return dossier;
}

const lire = (dossier, f) => JSON.parse(readFileSync(join(dossier, 'web', f), 'utf8'));

test('agrégation synthétique : statuts, sceaux, règle non implémentée, aucune erreur de calcul', async () => {
  const dossier = auditSynthetique();
  try {
    const r = await agreger(dossier, { referentiel: REFERENTIEL, planches: false });
    assert.deepEqual(r.erreurs, []);
    assert.deepEqual(r.manquantes, ['P001/reflow', 'P002/mobile', 'P002/reflow']);
    const regles = lire(dossier, 'regles.json');
    assert.ok(sceauValide(regles));
    assert.equal(regles.regles.length, 71);
    const parId = Object.fromEntries(regles.regles.map((x) => [x.id, x]));
    assert.equal(parId['ERG-TEST-INCONNUE'].statut, 'non-mesurable');
    assert.equal(parId['RGAA-8.3'].statut, 'ecart');
    assert.equal(parId['RGAA-8.3'].portee.pages, 1);
    assert.equal(parId['TXT-TITRE-PAGE-UNIQUE'].statut, 'ecart');
    assert.equal(parId['RGAA-10.11'].statut, 'non-mesurable');
    assert.equal(parId['ERG-FRM-ERREUR-STRUCTURE'].statut, 'non-observe');
    assert.equal(parId['TXT-JARGON-TECHNIQUE'].statut, 'non-applicable', 'public non déclaré : condition non remplie');
    assert.ok(sceauValide(lire(dossier, 'portrait.json')));
  } finally {
    rmSync(dossier, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('deux portées : la cohérence sur toutes les pages retenues, le reste sur les écrans détaillés', async () => {
  const dossier = auditSynthetique();
  try {
    const fichier = join(dossier, 'web', 'pages.json');
    const pages = JSON.parse(readFileSync(fichier, 'utf8'));
    ecrire(fichier, { ...pages, pages: pages.pages.map((p) => (p.retenue ? { ...p, detail: p.id === 'P001' } : p)) });
    const r = await agreger(dossier, { referentiel: REFERENTIEL, planches: false });
    assert.equal(r.pages, 2);
    assert.equal(r.detaillees, 1);
    const parId = Object.fromEntries(lire(dossier, 'regles.json').regles.map((x) => [x.id, x]));
    assert.equal(parId['TXT-TITRE-PAGE-UNIQUE'].statut, 'ecart', 'cohérence : le titre en double de P002 compte');
    assert.notEqual(parId['RGAA-8.3'].statut, 'ecart', 'P002, relevée pour la cohérence seulement, n\'est pas auditée en détail');
    assert.deepEqual(lire(dossier, 'portrait.json').pages.detaillees, 1);
    assert.equal(lire(dossier, 'portrait.json').pages.auditees, 2);
  } finally {
    rmSync(dossier, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('conditions de l\'audit et candidats à juger', async () => {
  const dossier = auditSynthetique({ publicDeveloppeur: 'non', typeProduit: 'grand-public' });
  try {
    await agreger(dossier, { referentiel: REFERENTIEL, planches: false });
    const parId = Object.fromEntries(lire(dossier, 'regles.json').regles.map((x) => [x.id, x]));
    assert.equal(parId['TXT-JARGON-TECHNIQUE'].statut, 'ecart');
    assert.deepEqual(parId['ERG-TEXTE-CORPS'].valeur, { mediane: 16, plancher: 16 });
    assert.equal(parId['ERG-ETAT-VIDE'].statut, 'a-juger');
    const aJuger = lire(dossier, 'a-juger/ERG-ETAT-VIDE.json');
    assert.ok(sceauValide(aJuger));
    assert.equal(aJuger.agent, 'muri');
    assert.equal(aJuger.candidats[0].id, 'ERG-ETAT-VIDE:P001:desktop:1');
    assert.equal(aJuger.candidats[0].contexte.Q3, 'NON');
    assert.ok(existsSync(join(dossier, 'web', aJuger.candidats[0].images[0])), 'recadrage de la zone vide absent');
    assert.equal(parId['ERG-HIER-REGARD'].statut, 'a-juger', 'titre principal au premier écran : planche de regard demandée');
  } finally {
    rmSync(dossier, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('une agrégation relancée retire les fichiers à juger d\'une règle qui ne l\'est plus', async () => {
  const dossier = auditSynthetique({ publicDeveloppeur: 'non', typeProduit: 'grand-public' });
  try {
    await agreger(dossier, { referentiel: REFERENTIEL, planches: false });
    const ancien = join(dossier, 'web', 'a-juger', 'REGLE-RETIREE.json');
    writeFileSync(ancien, '{}\n');
    const r = await agreger(dossier, { referentiel: REFERENTIEL, planches: false });
    assert.ok(!existsSync(ancien), 'fichier à juger périmé encore présent');
    for (const regle of Object.keys(r.aJuger)) assert.ok(existsSync(join(dossier, 'web', 'a-juger', `${regle}.json`)), regle);
  } finally {
    rmSync(dossier, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('une règle en erreur sort en non-mesurable, listée dans erreurs, et le code reste 0', async () => {
  const dossier = auditSynthetique();
  ecrire(join(dossier, 'web', 'pages', 'P002', 'desktop.json'), vue('P002', 'desktop', { erreurs: [{}] }));
  try {
    const r = await agreger(dossier, { referentiel: REFERENTIEL, planches: false });
    assert.ok(r.erreurs.some((e) => e.startsWith('TXT-ERREUR-CODE-TECHNIQUE')), r.erreurs.join(' | '));
    assert.equal(r.resultats.find((x) => x.id === 'TXT-ERREUR-CODE-TECHNIQUE').statut, 'non-mesurable');
    assert.equal(codeSortie(r), 0);
    assert.equal(codeSortie({ resultats: [] }), 1);
    const script = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'plugins', 'saas-design-audit', 'scripts', 'web', 'agreger.mjs');
    const sortie = spawnSync(process.execPath, [script, '--audit', dossier, '--referentiel', REFERENTIEL, '--sans-planches'], { encoding: 'utf8' });
    assert.equal(sortie.status, 0, sortie.stderr);
    assert.ok(JSON.parse(sortie.stdout).erreurs.some((e) => e.startsWith('TXT-ERREUR-CODE-TECHNIQUE')));
  } finally {
    rmSync(dossier, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('portrait.json scellé sans rien de la machine ; navigateur et système dans portrait.diag.json', async () => {
  const dossier = auditSynthetique();
  ecrire(join(dossier, 'web', 'navigateur.json'), { version: 1, chrome: '131', systeme: 'darwin' });
  ecrire(join(dossier, 'web', 'pages', 'P001', 'desktop.diag.json'), { instable: true, motifsInstable: ['locale'], polices: [{ famille: 'Helvetica', systeme: true }], ecrituresBloquees: { DELETE: 1, POST: 3 } });
  try {
    await agreger(dossier, { referentiel: REFERENTIEL, planches: false });
    const portrait = lire(dossier, 'portrait.json');
    assert.ok(sceauValide(portrait));
    for (const cle of ['chrome', 'systeme', 'vuesInstables']) assert.equal(portrait.fiabilite[cle], undefined, cle);
    const diag = lire(dossier, 'portrait.diag.json');
    assert.equal(diag.chrome, '131');
    assert.equal(diag.systeme, 'darwin');
    assert.deepEqual(diag.vuesInstables, ['P001/desktop']);
    assert.deepEqual(diag.motifsInstables, { 'P001/desktop': ['locale'] });
    assert.deepEqual(diag.famillesSysteme, ['Helvetica']);
    assert.equal(diag.ecrituresBloquees, 4);
  } finally {
    rmSync(dossier, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
