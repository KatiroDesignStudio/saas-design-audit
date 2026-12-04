// Tests de verdicts.mjs : calcul des verdicts, plafond, refus des réponses mal formées et des sceaux faux.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sceauValide } from '../plugins/saas-design-audit/scripts/lib/commun.mjs';
import {
  accordDe, calculerVerdicts, candidatsManquants, conditionRemplie, validerReponses, verdictCandidat,
} from '../plugins/saas-design-audit/scripts/verdicts.mjs';

const RACINE = new URL('..', import.meta.url).pathname;
const SCRIPT = join(RACINE, 'plugins/saas-design-audit/scripts/verdicts.mjs');
const EXEMPLE = join(RACINE, 'tests/fixtures/audit-exemple/.audit');
const REFERENTIEL = join(RACINE, 'tests/aide/referentiel-rapport');

const juge = {
  questions: [{ id: 'Q1', reponses: ['OUI', 'NON'] }, { id: 'Q2', reponses: ['OUI', 'NON'] }, { id: 'Q3', reponses: ['OUI', 'NON'] }],
  decisives: ['Q1', 'Q2'],
  verdict: [{ si: { Q1: 'NON', Q2: 'NON' }, gravite: 'majeur' }, { si: { Q1: 'NON' }, gravite: 'mineur' }],
};

const aJuger = {
  version: 1, regle: 'R-JUGEE', agent: 'muri', grille: juge,
  candidats: [{ id: 'R-JUGEE:P001:desktop:1', page: 'P001', vue: 'desktop', images: [] },
    { id: 'R-JUGEE:P002:desktop:1', page: 'P002', vue: 'desktop', images: [] }],
};

function copierExemple() {
  const dossier = mkdtempSync(join(tmpdir(), 'verdicts-'));
  cpSync(EXEMPLE, join(dossier, '.audit'), { recursive: true });
  return join(dossier, '.audit');
}

function lancer(audit) {
  return spawnSync(process.execPath, [SCRIPT, '--audit', audit, '--referentiel', REFERENTIEL], { encoding: 'utf8' });
}

test('verdict écart, sans écart, à vérifier et non répondu', () => {
  assert.deepEqual(verdictCandidat(juge, { Q1: 'NON', Q2: 'NON' }, { Q1: 'NON', Q2: 'NON' }), { verdict: 'ecart', gravite: 'majeur', desaccords: [] });
  assert.equal(verdictCandidat(juge, { Q1: 'NON', Q2: 'OUI' }, { Q1: 'NON', Q2: 'OUI', Q3: 'NON' }).gravite, 'mineur');
  assert.equal(verdictCandidat(juge, { Q1: 'OUI', Q2: 'OUI' }, { Q1: 'OUI', Q2: 'OUI' }).verdict, 'sans-ecart');
  assert.deepEqual(verdictCandidat(juge, { Q1: 'OUI', Q2: 'NON' }, { Q1: 'NON', Q2: 'NON' }), { verdict: 'a-verifier', gravite: null, desaccords: ['Q1'] });
  assert.equal(verdictCandidat(juge, {}, { Q1: 'OUI', Q2: 'OUI' }).verdict, 'non-repondu');
  assert.equal(verdictCandidat(juge, { Q1: 'OUI', Q2: 'OUI' }, undefined).verdict, 'non-repondu');
});

test('une réponse non décisive différente ne crée pas de désaccord', () => {
  const v = verdictCandidat(juge, { Q1: 'NON', Q2: 'NON', Q3: 'OUI' }, { Q1: 'NON', Q2: 'NON', Q3: 'NON' });
  assert.equal(v.verdict, 'ecart');
});

test('conditions de compte et listes de valeurs', () => {
  const reponses = { Q1: 'B', Q2: 'B', Q3: 'EGAL', Q4: 'A' };
  assert.equal(conditionRemplie({ compte: { reponses: ['B', 'EGAL'], min: 3 } }, reponses), true);
  assert.equal(conditionRemplie({ compte: { reponse: 'B', min: 3 } }, reponses), false);
  assert.equal(conditionRemplie({ compte: { reponse: 'B', min: 1, questions: ['Q4'] } }, reponses), false);
  assert.equal(conditionRemplie({ Q4: ['A', 'B'] }, reponses), true);
});

test('la gravité d\'une règle non calibrée est plafonnée à mineur', () => {
  const regles = new Map([['R-JUGEE', { id: 'R-JUGEE', domaine: 'ergonomie', calibre: false, graviteMax: 'majeur', juge }]]);
  const reponses = [
    { version: 1, agent: 'muri', reponses: [{ candidat: 'R-JUGEE:P001:desktop:1', regle: 'R-JUGEE', reponses: { Q1: 'NON', Q2: 'NON' } }] },
    { version: 1, agent: 'jidoka', reponses: [{ candidat: 'R-JUGEE:P001:desktop:1', regle: 'R-JUGEE', reponses: { Q1: 'NON', Q2: 'NON' } }] },
  ];
  const resultat = calculerVerdicts([aJuger], reponses, regles);
  assert.equal(resultat.verdicts[0].gravite, 'mineur');
  assert.equal(resultat.verdicts[1].verdict, 'non-repondu');
  assert.deepEqual(resultat.regles[0], { id: 'R-JUGEE', statut: 'ecart', gravite: 'mineur', ecarts: 1, aVerifier: 0, candidats: 2 });
});

test('un accord porte les réponses décisives de l\'analyste, triées ; un désaccord ou un manque n\'en porte pas', () => {
  const entree = (candidat, valeurs) => ({ candidat, regle: 'R-JUGEE', reponses: valeurs });
  const reponses = [
    { version: 1, agent: 'muri', reponses: [entree('R-JUGEE:P001:desktop:1', { Q3: 'OUI', Q2: 'NON', Q1: 'NON' }), entree('R-JUGEE:P002:desktop:1', { Q1: 'OUI', Q2: 'OUI' })] },
    { version: 1, agent: 'jidoka', reponses: [entree('R-JUGEE:P001:desktop:1', { Q1: 'NON', Q2: 'NON', Q3: 'NON' }), entree('R-JUGEE:P002:desktop:1', { Q1: 'NON', Q2: 'OUI' })] },
  ];
  const [accord, desaccord] = calculerVerdicts([aJuger], reponses).verdicts;
  assert.equal(accord.verdict, 'ecart');
  assert.equal(JSON.stringify(accord.accord), '{"Q1":"NON","Q2":"NON"}');
  assert.equal(desaccord.verdict, 'a-verifier');
  assert.equal('accord' in desaccord, false);
  assert.deepEqual(accordDe(juge, 'sans-ecart', { Q2: 'OUI', Q1: 'OUI' }), { Q1: 'OUI', Q2: 'OUI' });
  assert.equal(accordDe(juge, 'non-repondu', {}), null);
});

test('validerReponses accepte un fichier bien formé et liste les manquants à part', () => {
  const fichier = { version: 1, agent: 'muri', reponses: [{ candidat: 'R-JUGEE:P001:desktop:1', regle: 'R-JUGEE', reponses: { Q1: 'OUI' }, note: 'cadre B peu net' }] };
  assert.deepEqual(validerReponses(JSON.stringify(fichier), [aJuger]), []);
  assert.deepEqual(candidatsManquants(fichier, [aJuger]), ['R-JUGEE:P002:desktop:1']);
  assert.deepEqual(validerReponses({ ...fichier, reponses: [{ ...fichier.reponses[0], reponses: {}, note: 'image absente' }] }, [aJuger]), []);
});

test('validerReponses refuse réponse hors liste, candidat inconnu, chiffre et verdict', () => {
  const base = { candidat: 'R-JUGEE:P001:desktop:1', regle: 'R-JUGEE', reponses: { Q1: 'OUI' } };
  const essai = (entree, agent = 'muri') => validerReponses({ version: 1, agent, reponses: [entree] }, [aJuger]);
  assert.match(essai({ ...base, reponses: { Q1: 'PEUT-ETRE' } }).join(), /hors liste/);
  assert.match(essai({ ...base, candidat: 'R-JUGEE:P009:desktop:1' }).join(), /candidat inconnu/);
  assert.match(essai({ ...base, reponses: { Q1: 3 } }).join(), /Chiffre/);
  assert.match(essai({ ...base, verdict: 'ecart' }).join(), /clé non admise « verdict »/);
  assert.match(essai({ ...base, gravite: 'majeur' }).join(), /clé non admise « gravite »/);
  assert.match(essai({ ...base, note: 'écart majeur à mon avis' }).join(), /ni verdict ni gravité/);
  assert.match(essai(base, 'mura').join(), /confié à muri/);
  assert.match(essai({ ...base, reponses: { Q9: 'OUI' } }).join(), /question inconnue/);
  assert.match(validerReponses('{pas du json', [aJuger]).join(), /JSON invalide/);
  assert.match(validerReponses({ version: 1, agent: 'muri', reponses: [base, base] }, [aJuger]).join(), /déjà répondu/);
});

test('la ligne de commande reproduit verdicts.json de l\'exemple à l\'octet', () => {
  const audit = copierExemple();
  const sortie = lancer(audit);
  assert.equal(sortie.status, 0, sortie.stderr);
  assert.ok(sortie.stdout.split('\n').length <= 40);
  const produit = readFileSync(join(audit, 'verdicts.json'), 'utf8');
  assert.equal(produit, readFileSync(join(EXEMPLE, 'verdicts.json'), 'utf8'));
  const verdicts = JSON.parse(produit);
  assert.ok(sceauValide(verdicts));
  const parRegle = Object.fromEntries(verdicts.regles.map((r) => [r.id, r]));
  assert.equal(parRegle['ERG-HIER-REGARD'].gravite, 'mineur');
  assert.equal(parRegle['ERG-HIER-REGARD'].aVerifier, 1);
  assert.equal(parRegle['ERG-SIGN-ICONE-CONVENTION'].statut, 'a-verifier');
  assert.ok(verdicts.verdicts.some((v) => v.verdict === 'non-repondu'));
});

test('la ligne de commande refuse des réponses mal formées (code 1)', () => {
  const audit = copierExemple();
  const chemin = join(audit, 'reponses/muri.json');
  const muri = JSON.parse(readFileSync(chemin, 'utf8'));
  muri.reponses[0].reponses.Q1 = 'SANS DOUTE';
  writeFileSync(chemin, JSON.stringify(muri));
  const sortie = lancer(audit);
  assert.equal(sortie.status, 1);
  assert.match(sortie.stderr, /Réponses mal formées dans reponses\/muri\.json/);
});

test('la ligne de commande refuse un fichier à juger dont le sceau est faux (code 1)', () => {
  const audit = copierExemple();
  const chemin = join(audit, 'web/a-juger/ERG-HIER-REGARD.json');
  const fichier = JSON.parse(readFileSync(chemin, 'utf8'));
  fichier.candidats[0].page = 'P004';
  writeFileSync(chemin, JSON.stringify(fichier));
  const sortie = lancer(audit);
  assert.equal(sortie.status, 1);
  assert.match(sortie.stderr, /sceau faux/);
});

test('la ligne de commande signale un usage incorrect (code 2)', () => {
  const sortie = spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8' });
  assert.equal(sortie.status, 2);
});

test('une règle confirmée prend la plus forte gravité entre la grille et le nombre de groupes confirmés', async () => {
  const { statutRegle } = await import('../plugins/saas-design-audit/scripts/verdicts.mjs');
  const regle = { domaine: 'code', calibre: true, graviteMax: 'majeur',
    seuils: { unite: 'groupes', sens: 'plus-est-pire', mineur: 1, majeur: 4 } };
  const ecart = { verdict: 'ecart', gravite: 'mineur' };
  assert.equal(statutRegle(regle, [ecart, ecart]).gravite, 'mineur');
  assert.equal(statutRegle(regle, [ecart, ecart, ecart, ecart]).gravite, 'majeur');
  assert.equal(statutRegle({ ...regle, calibre: false }, [ecart, ecart, ecart, ecart]).gravite, 'mineur');
  assert.equal(statutRegle(regle, [{ verdict: 'sans-ecart', gravite: null }]).gravite, null);
});

const REGARD = JSON.parse(readFileSync(join(RACINE, 'plugins/saas-design-audit/referentiel/ergonomie.json'), 'utf8'))
  .regles.find((r) => r.id === 'ERG-HIER-REGARD').juge;

test('grille à comptes : les questions citées par le verdict sont requises, seules les décisives sont comparées', async () => {
  const { questionsRequises } = await import('../plugins/saas-design-audit/scripts/verdicts.mjs');
  assert.deepEqual([...questionsRequises(REGARD)].sort(), ['QP0', 'QP1', 'QP2', 'QP3', 'QP4', 'QT0', 'QT1', 'QT2', 'QT3', 'QT4']);
  const decisives = { QT0: 'OUI', QP0: 'OUI' };
  assert.equal(verdictCandidat(REGARD, decisives, decisives).verdict, 'non-repondu', 'sans les comptes, pas de « sans écart »');
  const plat = { ...decisives, QT1: 'AUTRE', QT2: 'EGAL', QT3: 'AUTRE', QT4: 'T', QP1: 'AUTRE', QP2: 'AUTRE', QP3: 'EGAL', QP4: 'SANS_OBJET' };
  const jidoka = { ...plat, QT2: 'AUTRE', QP4: 'P' };
  assert.deepEqual(verdictCandidat(REGARD, plat, jidoka), { verdict: 'ecart', gravite: 'mineur', desaccords: [] });
  const net = { ...decisives, QT1: 'T', QT2: 'T', QT3: 'SANS_OBJET', QT4: 'SANS_OBJET', QP1: 'P', QP2: 'P', QP3: 'SANS_OBJET', QP4: 'SANS_OBJET' };
  assert.equal(verdictCandidat(REGARD, net, net).verdict, 'sans-ecart');
  assert.deepEqual(accordDe(REGARD, 'sans-ecart', net), { QP0: 'OUI', QT0: 'OUI' });
});

test('validerReponses refuse un fichier null, 0, false ou vide, et une réponse vide, avec un message lisible', () => {
  for (const contenu of [null, 0, false, 'null', '0', 'false', '""', '[]']) {
    const erreurs = validerReponses(contenu, [aJuger]);
    assert.equal(erreurs.length, 1, JSON.stringify(contenu));
    assert.match(erreurs[0], /doit être un objet JSON avec version, agent et reponses ; reçu : /);
  }
  assert.match(validerReponses('', [aJuger]).join(), /JSON invalide/);
  const entree = (valeur) => ({ version: 1, agent: 'muri', reponses: [{ candidat: 'R-JUGEE:P001:desktop:1', regle: 'R-JUGEE', reponses: { Q1: valeur } }] });
  for (const valeur of [null, '', false]) assert.match(validerReponses(entree(valeur), [aJuger]).join(), /réponse vide pour Q1/);
  assert.match(validerReponses(entree(0), [aJuger]).join(), /Chiffre/);
  assert.deepEqual(candidatsManquants('null', [aJuger]), []);
});

test('une note ne porte aucun mot de verdict, accents, féminin et pluriel compris', () => {
  const note = (texte) => validerReponses({ version: 1, agent: 'muri', reponses: [{ candidat: 'R-JUGEE:P001:desktop:1', regle: 'R-JUGEE', reponses: { Q1: 'OUI' }, note: texte }] }, [aJuger]);
  for (const texte of ['Gravité forte', 'GRAVITÉ', 'une gêne majeure', 'défauts mineurs', 'deux erreurs bloquantes', 'mes verdicts', 'sans écart', 'sans-ecart']) {
    assert.match(note(texte).join(), /ni verdict ni gravité/, texte);
  }
  for (const texte of ['majeurement lisible', 'le gravier du fond', 'cadre B peu net']) assert.deepEqual(note(texte), [], texte);
});

test('verdicts.json inscrit le sceau de chaque fichier à juger ; des réponses périmées demandent de relancer l\'agent', () => {
  const audit = copierExemple();
  assert.equal(lancer(audit).status, 0);
  const verdicts = JSON.parse(readFileSync(join(audit, 'verdicts.json'), 'utf8'));
  const regard = JSON.parse(readFileSync(join(audit, 'web/a-juger/ERG-HIER-REGARD.json'), 'utf8'));
  assert.equal(verdicts.aJuger['web/a-juger/ERG-HIER-REGARD.json'], regard.sceau);
  assert.deepEqual(Object.keys(verdicts.aJuger), [...Object.keys(verdicts.aJuger)].sort());
  const chemin = join(audit, 'reponses/muri.json');
  const muri = JSON.parse(readFileSync(chemin, 'utf8'));
  writeFileSync(chemin, JSON.stringify({ ...muri, reponses: [{ ...muri.reponses[0], candidat: 'ERG-HIER-REGARD:P009:desktop:1' }, ...muri.reponses.slice(1)] }));
  const sortie = lancer(audit);
  assert.equal(sortie.status, 1);
  assert.match(sortie.stderr, /ne sont plus dans les fichiers à juger.*Relancez l'agent muri/s);
  assert.doesNotMatch(sortie.stderr, /\n\s+at /);
});
