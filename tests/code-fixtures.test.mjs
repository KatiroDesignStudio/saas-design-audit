// Mode code : chaque fixture contre son attendu.json, compté à la main avant le code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { analyserDepot } from '../plugins/saas-design-audit/scripts/lib/code/analyse-depot.mjs';
import { auditer, FIXTURES, lancer, lireJson, positions, regle, temporaire } from './code-outils.mjs';

/** Sous-ensemble : chaque clé de attendu doit valoir la même chose dans obtenu. */
function contient(obtenu, attendu, message) {
  for (const [cle, valeur] of Object.entries(attendu)) assert.deepEqual(obtenu?.[cle], valeur, `${message} : ${cle}`);
}

const POSITIONS = new Set(['aPart', 'outlineSansRemplacant']);
const VALEUR = new Set(['reference', 'liste', 'architecture', 'noms', 'topologie']);
const DETAILS = new Set(['manquants', 'variablesClair', 'statiques', 'dynamiques']);

/** Vérifie une règle : mesure de scan.json, résultat de regles.json, fichier à juger. */
function verifierRegle(id, attendu, { scan, regles, audit }) {
  const mesure = scan.mesures.regles[id];
  const resultat = regle(regles, id);
  for (const [cle, valeur] of Object.entries(attendu)) {
    const message = `${id} ${cle}`;
    if (cle === 'valeurSeuil') assert.equal(mesure.valeurSeuil, valeur, message);
    else if (cle === 'statut' || cle === 'gravite') assert.equal(resultat[cle], valeur, message);
    else if (cle === 'preuves') assert.deepEqual(positions(resultat.preuves), valeur, message);
    else if (cle === 'distinctes') assert.deepEqual(mesure.details.distinctes.map((d) => d.hex).sort(), [...valeur].sort(), message);
    else if (cle === 'sousCompteUi') assert.equal(resultat.valeur.ui, valeur, message);
    else if (cle === 'groupes') assert.equal(resultat.valeur.groupes, valeur, message);
    else if (cle === 'candidats') assert.equal(resultat.valeur, valeur, message);
    else if (cle === 'valeur') contient(resultat.valeur, valeur, message);
    else if (POSITIONS.has(cle)) assert.deepEqual(positions(resultat.valeur[cle]), valeur, message);
    else if (VALEUR.has(cle)) assert.deepEqual(resultat.valeur[cle], valeur, message);
    else if (DETAILS.has(cle)) assert.deepEqual(mesure.details[cle], valeur, message);
    else if (cle === 'bouton' || cle === 'champ') contient(mesure.details[cle], valeur, message);
    else if (cle === 'tokens') verifierTokens(resultat, valeur);
    else if (cle === 'paire') verifierPaire(audit, valeur);
    else if (cle === 'aCreer') assert.deepEqual(resultat.valeur.aCreer, valeur, message);
    else throw new Error(`Clé d'attendu non prise en charge : ${message}`);
  }
}

function verifierTokens(resultat, attendu) {
  const obtenu = Object.fromEntries(resultat.preuves.map((p) => [`${p.fichier}:${p.ligne}`, /vaut (--[\w-]+)/.exec(p.valeur)?.[1]]));
  assert.deepEqual(obtenu, attendu);
}

function verifierPaire(audit, attendu) {
  const fichier = lireJson(join(audit, 'code', 'a-juger', 'CODE-COMPOSANTS-RECOPIES.json'));
  const { a, b } = fichier.candidats[0].contexte;
  // Muda reçoit le nom du composant ou de la fonction qui englobe chaque fragment JSX.
  assert.deepEqual([a, b].map((x) => ({ fichier: x.fichier, composant: x.composant, lignes: x.lignes })), attendu);
  assert.deepEqual(fichier.candidats[0].images, []);
  assert.ok(a.extrait.split('\n').length <= 60 && a.extrait.includes('rounded-lg'));
}

/** Vérifications communes : pile, fichiers, jetons, occurrences, règles. */
function verifierFixture(nom, attendu, sortie) {
  const scan = lireJson(join(sortie.audit, 'code', 'scan.json'));
  const regles = lireJson(join(sortie.audit, 'code', 'regles.json'));
  const index = lireJson(join(sortie.audit, 'code', 'index.json'));
  if (attendu.pile) contient(scan.pile, attendu.pile, `${nom} pile`);
  if (attendu.fichiers) contient(scan.fichiers, attendu.fichiers, `${nom} fichiers`);
  if (attendu.nonAtteints) assert.deepEqual(scan.fichiers.nonAtteints, attendu.nonAtteints);
  for (const f of attendu.jamaisLus ?? []) assert.ok(!index.fichiers.includes(f) && !JSON.stringify(scan).includes(f), `${f} lu`);
  if (attendu.tokens) contient(scan.tokens, attendu.tokens, `${nom} tokens`);
  const { sceau: _s, ...occurrences } = scan.occurrences;
  if (attendu.occurrences) contient(occurrences, attendu.occurrences, `${nom} occurrences`);
  for (const [id, a] of Object.entries(attendu.regles ?? {})) verifierRegle(id, a, { scan, regles, audit: sortie.audit });
  return { scan, regles, index };
}

test('react-tailwind-shadcn : tous les chiffres de attendu.json', () => {
  const depot = join(FIXTURES, 'react-tailwind-shadcn');
  const attendu = lireJson(join(depot, 'attendu.json'));
  const sortie = auditer(depot);
  assert.equal(sortie.scan.code, 0, sortie.scan.erreurs);
  assert.equal(sortie.regles.code, 0, sortie.regles.erreurs);
  verifierFixture('react', attendu, sortie);
});

test('vue-css : chiffres et lignes de attendu.json', () => {
  const depot = join(FIXTURES, 'vue-css');
  const attendu = lireJson(join(depot, 'attendu.json'));
  verifierFixture('vue', attendu, auditer(depot));
  const { etat } = analyserDepot(depot, {});
  const lignes = (categorie) => etat.inv.occurrences.filter((o) => o.categorie === categorie && o.classement === 'enDur')
    .map((o) => [o.fichier, o.ligne]).sort();
  assert.deepEqual(lignes('couleur'), attendu.lignes.couleurEnDur);
  assert.deepEqual(lignes('espacement'), attendu.lignes.espacementEnDur);
});

test('css-pur : sans token, puis avec --primaire', () => {
  const depot = join(FIXTURES, 'css-pur');
  const attendu = lireJson(join(depot, 'attendu.json'));
  verifierFixture('css-pur', attendu, auditer(depot));
  const { primaire, ...regles } = attendu.avecPrimaire;
  const avec = auditer(depot, ['--primaire', primaire]);
  verifierFixture('css-pur primaire', { regles }, avec);
});

test('monorepo : refus sans --front, paquets du front inclus avec --front', () => {
  const depot = join(FIXTURES, 'monorepo');
  const attendu = lireJson(join(depot, 'attendu.json'));
  const audit = join(temporaire(), '.audit');
  const refus = lancer('scanner.mjs', ['--depot', depot, '--audit', audit]);
  assert.equal(refus.code, attendu.sansFront.code);
  const resume = JSON.parse(refus.sortie);
  assert.equal(resume.refus, attendu.sansFront.refus);
  assert.deepEqual(resume.candidats, attendu.sansFront.candidats);
  assert.deepEqual(lireJson(join(audit, 'code', 'front-candidats.json')).candidats, attendu.sansFront.candidats);
  assert.ok(!existsSync(join(audit, 'code', 'scan.json')));
  const avec = auditer(depot, ['--front', attendu.avecFront.front], audit);
  const { index } = verifierFixture('monorepo', attendu.avecFront, avec);
  assert.deepEqual(index.fichiers, attendu.avecFront.lus);
  assert.ok(!existsSync(join(audit, 'code', 'front-candidats.json')));
});

test('erreurs d\'usage : code 2', () => {
  assert.equal(lancer('scanner.mjs', []).code, 2);
  assert.equal(lancer('scanner.mjs', ['--depot', join(FIXTURES, 'absent'), '--audit', temporaire()]).code, 2);
  assert.equal(lancer('scanner.mjs', ['--depot', join(FIXTURES, 'css-pur'), '--audit', temporaire(), '--primaire', 'bleu']).code, 2);
  assert.equal(lancer('scanner.mjs', ['--depot', join(FIXTURES, 'monorepo'), '--audit', temporaire(), '--front', '../x']).code, 2);
  assert.equal(lancer('regles.mjs', ['--audit', join(temporaire(), 'absent')]).code, 2);
});

test('composant englobant : la déclaration la moins indentée au-dessus, pas une fonction interne ni voisine', async () => {
  const { composantEnglobant } = await import('../plugins/saas-design-audit/scripts/lib/code/englobant.mjs');
  const contenu = ['function Avant() {', '  return null;', '}', 'export const Carte = memo(({ titre }) => {',
    '  const ouvrir = () => {', '    aller();', '  };', '  return (', '    <div>', '      {titre}'].join('\n');
  const fichiers = [{ chemin: 'src/Carte.tsx', contenu }];
  assert.equal(composantEnglobant(fichiers, 'src/Carte.tsx', 9), 'Carte');
  assert.equal(composantEnglobant(fichiers, 'src/Carte.tsx', 2), 'Avant');
  assert.equal(composantEnglobant(fichiers, 'src/carte-projet.vue', 3), 'CarteProjet');
  assert.equal(composantEnglobant(fichiers, 'src/absent.tsx', 3), null);
});

test('CODE-COMPOSANTS-RECOPIES : une seule question, sans ambiguïté sur les textes et libellés', () => {
  const ref = lireJson(join(FIXTURES, '..', '..', 'plugins', 'saas-design-audit', 'referentiel', 'code.json'));
  const juge = ref.regles.find((r) => r.id === 'CODE-COMPOSANTS-RECOPIES').juge;
  assert.deepEqual(juge.questions.map((q) => q.id), ['Q1'], 'Q2 retirée : elle n\'entrait dans aucun verdict');
  assert.match(juge.questions[0].texte, /libellés/);
  assert.match(juge.entree, /composant ou de la fonction qui l'englobe/);
});
