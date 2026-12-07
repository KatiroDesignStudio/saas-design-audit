// Fichiers à juger préparés sur les pages de test (référentiel réel, planches rendues par Chrome) : ce que reçoivent
// Muri et Mura doit suffire à répondre à chaque question de leur grille. Un test par défaut relevé lors d'un essai
// de bout en bout. Sauté proprement si Chrome est absent. Aucun accès réseau : serveur 127.0.0.1 et Chrome hors ligne.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { demarrerServeur } from './aide/serveur.mjs';
import { supprimerDossierChrome as supprimerDossier } from '../plugins/saas-design-audit/scripts/web/chrome.mjs';
import { trouverChrome } from '../plugins/saas-design-audit/scripts/web/chrome.mjs';
import { decouvrir } from '../plugins/saas-design-audit/scripts/web/decouvrir.mjs';
import { collecter } from '../plugins/saas-design-audit/scripts/web/collecter.mjs';
import { agreger } from '../plugins/saas-design-audit/scripts/web/agreger.mjs';
import { placerEtiquettes } from '../plugins/saas-design-audit/scripts/web/planches.mjs';
import { decoderPng } from '../plugins/saas-design-audit/scripts/web/images.mjs';
import { creerContexte } from '../plugins/saas-design-audit/scripts/web/agreger/contexte.mjs';
import { chevauche } from '../plugins/saas-design-audit/scripts/web/agreger/regard.mjs';
import { blocsEtatsVides, cadreSansCoupure, rectTitreSection, union } from '../plugins/saas-design-audit/scripts/web/agreger/voisinage.mjs';

const RACINE = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const AGENTS = join(RACINE, 'plugins', 'saas-design-audit', 'agents');
const CHROME = trouverChrome();
const sauter = CHROME ? false : 'Chrome introuvable : fichiers à juger non testés';
const PAGES = ['P001', 'P004', 'P007', 'P010'];

let serveur;
let racine;
let dossier;
let resultat;

const lire = (f) => JSON.parse(readFileSync(join(dossier, 'web', f), 'utf8'));
const aJuger = (regle) => lire(`a-juger/${regle}.json`);

before(async () => {
  if (sauter) return;
  racine = mkdtempSync(join(tmpdir(), 'sda-a-juger-'));
  dossier = join(racine, '.audit');
  serveur = await demarrerServeur();
  await decouvrir(dossier, { url: `${serveur.url}/`, tout: true, 'hors-ligne': true }, {});
  const fichier = join(dossier, 'web', 'pages.json');
  const pages = JSON.parse(readFileSync(fichier, 'utf8'));
  writeFileSync(fichier, `${JSON.stringify({ ...pages, pages: pages.pages.map((p) => ({ ...p, retenue: PAGES.includes(p.id) })) }, null, 2)}\n`);
  await collecter(dossier, { vues: ['desktop'], pages: null, reprise: false, horsLigne: true }, {});
  resultat = await agreger(dossier, { planches: true });
}, { timeout: 300000 });

after(async () => {
  if (serveur) await serveur.fermer();
  if (racine) await supprimerDossier(racine);
});

test('ERG-HIER-REGARD : la planche numérote 1 à 4 les éléments que la grille compare à T et à P', { skip: sauter }, () => {
  assert.deepEqual(resultat.planches.echecs, []);
  const fichier = aJuger('ERG-HIER-REGARD');
  const candidat = fichier.candidats.find((c) => c.page === 'P001');
  assert.deepEqual(Object.keys(candidat.contexte.cadres).sort(), ['1', '2', '3', '4', 'P', 'T']);
  assert.match(candidat.contexte.cadres['1'], /« Vos projets »/);
  const planche = resultat.planchesDemandees.find((p) => p.chemin === candidat.images[0]);
  assert.deepEqual(planche.cadres.map((c) => c.lettre), ['T', 'P', '1', '2', '3', '4']);
  planche.cadres.forEach((a, i) => planche.cadres.slice(i + 1).forEach((b) => assert.ok(!chevauche(a.rect, b.rect), `${a.lettre} chevauche ${b.lettre}`)));
  const poses = placerEtiquettes(planche.cadres, planche.fenetre);
  poses.forEach((a, i) => {
    assert.ok(a.etiquette[0] >= 0 && a.etiquette[1] >= 0, `étiquette ${a.lettre} hors de l'écran`);
    poses.slice(i + 1).forEach((b) => assert.ok(!chevauche(a.etiquette, b.etiquette), `étiquettes ${a.lettre} et ${b.lettre}`));
  });
  assert.ok(existsSync(join(dossier, 'web', candidat.images[0])));
  assert.match(fichier.grille.entree, /T \(titre principal\), P \(action principale\) et 1 à 4/);
  for (const n of [1, 2, 3, 4]) {
    assert.match(fichier.grille.questions.find((q) => q.id === `QT${n}`).texte, new RegExp(`cadre T .* cadre ${n} `));
    assert.match(fichier.grille.questions.find((q) => q.id === `QP${n}`).texte, new RegExp(`cadre P .* cadre ${n} `));
  }
});

test('COH-VARIANTES-INCOHERENTES : le contexte reprend les étiquettes écrites sur la planche', { skip: sauter }, () => {
  const { candidats } = aJuger('COH-VARIANTES-INCOHERENTES');
  assert.ok(candidats.length > 0);
  for (const c of candidats) {
    const planche = resultat.planchesDemandees.find((p) => p.chemin === c.images[0]);
    const titres = planche.cases.map((x) => x.titre);
    assert.ok(titres.includes(c.contexte.classe), `${c.contexte.classe} absent de la planche`);
    assert.ok(titres.includes(c.contexte.compareeA), `${c.contexte.compareeA} absent de la planche`);
    assert.match(c.contexte.classe, /^T\d+ · presque pareille à T\d+$/);
    assert.ok(c.contexte.classe.endsWith(c.contexte.compareeA.split(' · ')[0]), 'la classe comparée est celle que nomme l\'étiquette');
  }
  const portrait = lire('portrait.json').composants.find((g) => g.groupe === 'S1');
  assert.equal(portrait.classes.find((x) => x.id === 'T1').categorie, 'reference');
  assert.ok(resultat.planchesDemandees.find((p) => p.chemin === 'captures/planches/S1.webp').cases.some((x) => x.titre === 'T1 · référence'));
});

test('TXT-TERME-SYNONYMES : chaque terme a son recadrage et son texte voisin', { skip: sauter }, () => {
  const candidat = aJuger('TXT-TERME-SYNONYMES').candidats.find((c) => c.contexte.a.texte.startsWith('Supprimer le projet'));
  const { a, b } = candidat.contexte;
  assert.equal(b.texte, 'Effacer');
  assert.deepEqual(a.voisin, { titre: 'Raccourcis', champ: null });
  assert.equal(b.voisin.titre, 'Mes Commandes');
  assert.deepEqual(candidat.images, [a.image, b.image]);
  for (const image of candidat.images) assert.ok(existsSync(join(dossier, 'web', image)), image);
});

test('TXT-ERREUR-CAUSE-SOLUTION : seuls les textes affichés comme messages sont candidats', { skip: sauter }, () => {
  const fichier = aJuger('TXT-ERREUR-CAUSE-SOLUTION');
  assert.ok(!fichier.candidats.some((c) => c.page === 'P004'), 'le bouton « Supprimer » n\'est pas un message');
  assert.deepEqual(fichier.candidats.map((c) => [c.page, c.contexte.message, c.contexte.champ]), [
    ['P007', 'Erreur', 'Nom :'],
    ['P007', 'Adresse incomplète : saisissez une adresse au format nom@exemple.fr.', 'Votre e-mail'],
  ]);
  assert.deepEqual(fichier.grille.questions.find((q) => q.id === 'Q3').reponses, ['OUI', 'NON', 'SANS_OBJET']);
  assert.ok(fichier.grille.consignes.some((c) => /Q3 vaut SANS_OBJET/.test(c)), 'la consigne voyage dans la grille, pour Muri comme pour Jidoka');
});

test('ERG-ETAT-VIDE : un candidat par bloc entier, titre de sa section compris, recadré sans couper de texte', { skip: sauter }, () => {
  const candidats = aJuger('ERG-ETAT-VIDE').candidats.filter((c) => c.page === 'P010');
  assert.deepEqual(candidats.map((c) => [c.contexte.motif, c.contexte.Q3]), [['tableau', 'NON'], ['texte', 'OUI']]);
  const vue = lire('pages/P010/desktop.json');
  const ctx = creerContexte({ dossierWeb: join(dossier, 'web'), pages: [{ id: 'P010' }], vues: [vue] });
  const rect = (e) => ctx.element(vue, e).rect;
  const blocs = blocsEtatsVides(ctx, vue);
  assert.equal(blocs.length, 2);
  const cadreDe = (bloc) => {
    const titre = rectTitreSection(ctx, vue, bloc.e);
    return cadreSansCoupure(ctx, vue, titre ? union(bloc.rect, titre) : bloc.rect);
  };
  for (const [i, bloc] of blocs.entries()) {
    const cadre = cadreDe(bloc);
    for (const t of vue.textes) {
      const r = rect(t.e);
      const dedans = r[0] >= cadre[0] && r[1] >= cadre[1] && r[0] + r[2] <= cadre[0] + cadre[2] && r[1] + r[3] <= cadre[1] + cadre[3];
      assert.ok(dedans || !chevauche(r, cadre), `« ${t.texte} » coupé par le recadrage`);
    }
    const image = decoderPng(readFileSync(join(dossier, 'web', candidats[i].images[0])));
    assert.ok(Math.abs(image.largeur / image.hauteur - cadre[2] / cadre[3]) < 0.1, 'image du cadre entier');
  }
  const message = vue.textes.find((t) => t.texte === 'Aucun projet pour le moment.');
  const cadreTableau = cadreDe(blocs[0]);
  assert.ok(chevauche(rect(message.e), cadreTableau), 'le message de l\'état vide est dans le cadre du tableau');
  const dans = (r) => r[0] >= cadreTableau[0] && r[1] >= cadreTableau[1] && r[0] + r[2] <= cadreTableau[0] + cadreTableau[2] && r[1] + r[3] <= cadreTableau[1] + cadreTableau[3];
  const texte = (x) => vue.textes.find((t) => t.texte === x);
  assert.ok(dans(rect(texte('Sous-titre plus grand').e)), 'le titre de la section, juste au-dessus du tableau, est dans le cadre');
  assert.ok(!chevauche(rect(texte('Petit titre').e), cadreTableau), 'le titre d\'avant reste hors du cadre');
});

test('fiches des agents : candidat sans réponse possible et question qui dépend d\'une autre', () => {
  for (const agent of ['muri', 'mura', 'muda', 'jidoka']) {
    const fiche = readFileSync(join(AGENTS, `${agent}.md`), 'utf8');
    assert.ok(fiche.includes('`"reponses": {}` et une `note`'), `${agent} : candidat sans réponse`);
    assert.match(fiche, /dépend d'une autre restée sans réponse reste elle aussi sans réponse/, agent);
    assert.ok(!/[–—]/.test(fiche), `${agent} : tiret interdit`);
  }
});
