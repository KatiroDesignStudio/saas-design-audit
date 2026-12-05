// Définitions des agents : un seul tronc commun, recopié à l'identique, et des descriptions qui disent vrai.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AGENTS, ANALYSTES } from '../plugins/saas-design-audit/scripts/verdicts.mjs';

const DOSSIER = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'plugins', 'saas-design-audit', 'agents');
const lire = (agent) => readFileSync(join(DOSSIER, `${agent}.md`), 'utf8');
const TRONC = /<!-- tronc commun[^>]*-->[\s\S]*?<!-- fin du tronc commun -->/;

test('le tronc commun est identique dans les quatre agents', () => {
  const troncs = AGENTS.map((agent) => lire(agent).match(TRONC)?.[0]);
  troncs.forEach((t, i) => assert.ok(t, `${AGENTS[i]} : tronc commun absent`));
  for (const t of troncs.slice(1)) assert.equal(t, troncs[0]);
  assert.match(troncs[0], /Ne recopie jamais une clé, un mot de passe ou un jeton/);
});

test('chaque description nomme le seul skill qui lance l\'agent', () => {
  const skills = { mura: /skill saas-design-audit:web,/, muri: /skill saas-design-audit:web,/, muda: /skill saas-design-audit:code,/, jidoka: /skills saas-design-audit:web ou saas-design-audit:code/ };
  for (const agent of AGENTS) assert.match(lire(agent).split('\n')[2], skills[agent], agent);
});

test('Jidoka écrit un fichier par analyste relu, avec le champ relit', () => {
  const jidoka = lire('jidoka');
  assert.match(jidoka, /reponses\/jidoka-\{analyste relu\}\.json/);
  assert.match(jidoka, /"relit":"muri"/);
  for (const analyste of ANALYSTES) assert.match(jidoka, new RegExp(`relit : ${analyste}`));
});
