// Chaîne web de bout en bout sur les pages de test locales : découverte, collecte (Chrome, CDP), agrégation,
// puis reproductibilité : une seconde collecte donne des fichiers scellés identiques à l'octet.
// Sautée proprement si Chrome est absent. Aucun accès réseau : serveur 127.0.0.1 et Chrome hors ligne.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { demarrerServeur } from './aide/serveur.mjs';
import { supprimerDossierChrome as supprimerDossier } from '../plugins/saas-design-audit/scripts/web/chrome.mjs';
import { trouverChrome } from '../plugins/saas-design-audit/scripts/web/chrome.mjs';
import { decouvrir } from '../plugins/saas-design-audit/scripts/web/decouvrir.mjs';
import { collecter } from '../plugins/saas-design-audit/scripts/web/collecter.mjs';
import { agreger } from '../plugins/saas-design-audit/scripts/web/agreger.mjs';
import { verifier } from '../plugins/saas-design-audit/scripts/web/verifier.mjs';
import { verifierSession } from '../plugins/saas-design-audit/scripts/web/connexion.mjs';
import { sceauValide } from '../plugins/saas-design-audit/scripts/lib/commun.mjs';

const REFERENTIEL = join(fileURLToPath(new URL('.', import.meta.url)), 'aide', 'referentiel-web');
const CHROME = trouverChrome();
const sauter = CHROME ? false : 'Chrome introuvable : chaîne web non testée';
const PAGES = ['P001', 'P004', 'P005', 'P007', 'P010'];
const VUES = ['desktop', 'mobile'];

let serveur;
let racine;
const audits = [];

/** Fichiers scellés d'un audit (chemins relatifs au dossier web), hors fichiers de diagnostic et images. */
function scelles(dossierWeb) {
  const sortie = [];
  const parcourir = (d) => {
    for (const nom of readdirSync(d).sort()) {
      const chemin = join(d, nom);
      if (statSync(chemin).isDirectory()) parcourir(chemin);
      else if (nom.endsWith('.json') && !nom.endsWith('.diag.json')) sortie.push(relative(dossierWeb, chemin));
    }
  };
  parcourir(dossierWeb);
  return sortie;
}

/** Ce que fait le skill après validation : seules les pages choisies restent retenues dans web/pages.json. */
function retenirSeulement(dossier, ids) {
  const fichier = join(dossier, 'web', 'pages.json');
  const pages = JSON.parse(readFileSync(fichier, 'utf8'));
  const retenues = { ...pages, pages: pages.pages.map((p) => ({ ...p, retenue: ids.includes(p.id) })) };
  writeFileSync(fichier, `${JSON.stringify(retenues, null, 2)}\n`);
}

async function auditComplet(nom) {
  const dossier = join(racine, nom, '.audit');
  await decouvrir(dossier, { url: `${serveur.url}/`, tout: true, 'hors-ligne': true }, { referentiel: REFERENTIEL });
  retenirSeulement(dossier, PAGES);
  const bilan = await collecter(dossier, { vues: VUES, pages: null, reprise: false, horsLigne: true }, { referentiel: REFERENTIEL });
  const resultat = await agreger(dossier, { referentiel: REFERENTIEL, planches: false });
  return { dossier, bilan, resultat };
}

before(async () => {
  if (sauter) return;
  racine = mkdtempSync(join(tmpdir(), 'sda-chaine-'));
  serveur = await demarrerServeur();
  audits.push(await auditComplet('a'));
  audits.push(await auditComplet('b'));
}, { timeout: 300000 });

after(async () => {
  if (serveur) await serveur.fermer();
  if (racine) await supprimerDossier(racine);
});

test('la collecte produit chaque vue demandée, sans erreur ni vue instable', { skip: sauter }, () => {
  const { bilan, dossier } = audits[0];
  assert.equal(bilan.faites, PAGES.length * VUES.length);
  assert.deepEqual(bilan.erreurs, []);
  assert.deepEqual(bilan.instables, []);
  const etat = verifier(dossier, { vues: VUES });
  assert.deepEqual(etat.manquants, []);
  assert.deepEqual(etat.invalides, []);
});

/** Fichiers JSON non scellés par contrat (docs/contrats.md, section 2). */
const NON_SCELLES = new Set(['pages.json', 'pages-proposees.json', 'navigateur.json', 'progression.json']);

test('regles.json, portrait.json et les vues sont scellés, sans chemin absolu', { skip: sauter }, () => {
  const web = join(audits[0].dossier, 'web');
  const fautifs = [];
  for (const f of scelles(web).filter((x) => !NON_SCELLES.has(x))) {
    const texte = readFileSync(join(web, f), 'utf8');
    if (!sceauValide(JSON.parse(texte))) fautifs.push(`sceau invalide : ${f}`);
    if (texte.includes(racine) || texte.includes(tmpdir())) fautifs.push(`chemin absolu dans ${f}`);
  }
  assert.deepEqual(fautifs, []);
});

test('rien de propre à la machine dans les blocs scellés : navigateur, système, instabilité, polices', { skip: sauter }, () => {
  const web = join(audits[0].dossier, 'web');
  const bloc = JSON.parse(readFileSync(join(web, 'pages', 'P001', 'desktop.json'), 'utf8'));
  assert.equal(bloc.chrome, undefined);
  assert.equal(bloc.etat.instable, undefined);
  assert.equal(bloc.etat.polices, undefined);
  const diag = JSON.parse(readFileSync(join(web, 'pages', 'P001', 'desktop.diag.json'), 'utf8'));
  assert.equal(typeof diag.chrome, 'string');
  assert.equal(diag.instable, false);
  assert.deepEqual(diag.motifsInstable, []);
  const portrait = JSON.parse(readFileSync(join(web, 'portrait.json'), 'utf8'));
  assert.equal(portrait.fiabilite.systeme, undefined);
  assert.equal(portrait.fiabilite.chrome, undefined);
  const machine = JSON.parse(readFileSync(join(web, 'portrait.diag.json'), 'utf8'));
  assert.equal(machine.chrome, diag.chrome);
  assert.deepEqual(machine.vuesInstables, []);
});

test('les règles réelles sortent avec un statut et des preuves ancrées', { skip: sauter }, () => {
  const regles = JSON.parse(readFileSync(join(audits[0].dossier, 'web', 'regles.json'), 'utf8')).regles;
  const statut = (id) => regles.find((r) => r.id === id)?.statut;
  assert.equal(statut('RGAA-3.2'), 'ecart');
  assert.equal(statut('RGAA-8.3'), 'ecart');
  assert.deepEqual(regles.find((r) => r.id === 'RGAA-8.3').preuves.map((p) => p.page), ['P005']);
  assert.equal(statut('RGAA-1.1'), 'ecart');
  assert.equal(statut('COH-COULEURS-DISTINCTES'), 'sans-ecart');
  assert.equal(statut('ERG-TEST-INCONNUE'), 'non-mesurable');
  assert.equal(regles.find((r) => r.id === 'ERG-TEST-INCONNUE').details, 'non implémentée');
  const contraste = regles.find((r) => r.id === 'RGAA-3.2').preuves[0];
  assert.equal(contraste.ancres.declaration.valeur, '#9AA0A6');
  assert.ok(existsSync(join(audits[0].dossier, 'web', contraste.capture)), 'extrait de la preuve absent');
});

test('portrait.json porte les couleurs, la typographie et les composants', { skip: sauter }, () => {
  const portrait = JSON.parse(readFileSync(join(audits[0].dossier, 'web', 'portrait.json'), 'utf8'));
  assert.ok(portrait.couleurs.texte.some((c) => c.hex === '1A1A1A'));
  assert.ok(portrait.couleurs.distinctes > 3);
  assert.ok(portrait.composants.length > 0);
});

test('les zones mouvantes (horloge) sont comptées et écartées de la mesure', { skip: sauter }, () => {
  for (const vue of VUES) {
    const bloc = JSON.parse(readFileSync(join(audits[0].dossier, 'web', 'pages', 'P001', `${vue}.json`), 'utf8'));
    assert.ok(bloc.etat.zonesMouvantes.includes('#horloge'), `horloge non repérée en ${vue}`);
    assert.ok(bloc.etat.zonesMouvantesTotal >= 1);
    assert.ok(!bloc.elements.some((x) => x.sel === '#horloge'), `horloge mesurée en ${vue}`);
  }
});

test('deux collectes donnent des fichiers scellés identiques à l\'octet', { skip: sauter }, () => {
  const [a, b] = audits.map((x) => join(x.dossier, 'web'));
  const fichiers = scelles(a);
  assert.deepEqual(scelles(b), fichiers);
  for (const f of fichiers) {
    assert.equal(readFileSync(join(b, f), 'utf8'), readFileSync(join(a, f), 'utf8'), `fichier différent : ${f}`);
  }
});

test('aucune URL de la liste noire n\'est jamais demandée au serveur', { skip: sauter }, () => {
  const interdites = serveur.requetes.filter((r) => /logout|deconnexion|supprimer|delete/i.test(r));
  assert.deepEqual(interdites, []);
  const decouverte = JSON.parse(readFileSync(join(audits[0].dossier, 'web', 'decouverte.json'), 'utf8'));
  const refusees = decouverte.pages.filter((p) => p.statut === 'refusee').map((p) => new URL(p.url).pathname);
  assert.ok(refusees.includes('/redirection'), 'la redirection vers /logout doit être refusée');
  assert.ok(refusees.includes('/deconnexion'));
});

test('contrôle de session : une page protégée qui renvoie vers la connexion est signalée', { skip: sauter }, async () => {
  const r = await verifierSession(audits[0].dossier, `${serveur.url}/prive`);
  assert.equal(r.connecte, false);
  assert.match(r.motif, /connexion|mot de passe/);
});
