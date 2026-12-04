// Mode code : sceaux des sorties, et refus de calculer sur un scan altéré.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sceauValide } from '../plugins/saas-design-audit/scripts/lib/commun.mjs';
import { blocsInvalides } from '../plugins/saas-design-audit/scripts/lib/code/scelles.mjs';
import { auditer, FIXTURES, lancer, lireJson, REFERENTIEL } from './code-outils.mjs';

const BLOCS_SCAN = ['parametres', 'pile', 'fichiers', 'tokens', 'theme', 'occurrences', 'couts', 'alertes', 'mesures'];

test('scan.json, index.json, regles.json et le fichier à juger sont scellés, bloc par bloc', () => {
  const { audit } = auditer(join(FIXTURES, 'react-tailwind-shadcn'));
  const scan = lireJson(join(audit, 'code', 'scan.json'));
  assert.ok(sceauValide(scan));
  for (const bloc of BLOCS_SCAN) assert.ok(sceauValide(scan[bloc]), bloc);
  assert.ok(sceauValide(lireJson(join(audit, 'code', 'index.json'))));
  const regles = lireJson(join(audit, 'code', 'regles.json'));
  assert.deepEqual(blocsInvalides(regles), []);
  assert.ok(regles.regles.every((r) => typeof r.sceau === 'string'));
  assert.deepEqual(blocsInvalides(lireJson(join(audit, 'code', 'a-juger', 'CODE-COMPOSANTS-RECOPIES.json'))), []);
});

test('un bloc de scan.json modifié : regles.mjs refuse (code 1) et nomme le bloc', () => {
  const { audit } = auditer(join(FIXTURES, 'react-tailwind-shadcn'));
  const chemin = join(audit, 'code', 'scan.json');
  const scan = lireJson(chemin);
  scan.mesures.regles['CODE-COULEURS-EN-DUR'].valeurSeuil = 0;
  writeFileSync(chemin, JSON.stringify(scan));
  const r = lancer('regles.mjs', ['--audit', audit, '--referentiel', REFERENTIEL]);
  assert.equal(r.code, 1);
  assert.deepEqual(JSON.parse(r.sortie).invalides, ['.', 'mesures']);
});

test('index.json modifié : regles.mjs refuse', () => {
  const { audit } = auditer(join(FIXTURES, 'css-pur'));
  const chemin = join(audit, 'code', 'index.json');
  writeFileSync(chemin, JSON.stringify({ ...lireJson(chemin), fichiers: [] }));
  const r = lancer('regles.mjs', ['--audit', audit, '--referentiel', REFERENTIEL]);
  assert.equal(r.code, 1);
  assert.equal(JSON.parse(r.sortie).fichier, 'code/index.json');
});

test('sans candidat recopié, le fichier à juger est retiré et la règle est sans écart', () => {
  const { audit } = auditer(join(FIXTURES, 'css-pur'));
  const regles = lireJson(join(audit, 'code', 'regles.json'));
  const recopies = regles.regles.find((x) => x.id === 'CODE-COMPOSANTS-RECOPIES');
  assert.equal(recopies.statut, 'sans-ecart');
  assert.equal(recopies.gravite, null);
  assert.ok(regles.regles.every((x) => ['ecart', 'sans-ecart', 'non-applicable', 'non-mesurable', 'indetermine', 'a-juger'].includes(x.statut)));
  assert.ok(regles.regles.every((x) => (x.statut === 'ecart') === (x.gravite !== null)));
});
