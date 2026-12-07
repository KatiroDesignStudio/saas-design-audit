// Katiro Studio et ses agents mis en avant : signatures, pied du rapport, suivi de la collecte.
// Aucun navigateur : fonctions pures et référentiel du plugin.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tourDeSuivi, ENTRE_DEUX_LIGNES_MS, SILENCE_MS } from '../plugins/saas-design-audit/scripts/web/suivi.mjs';
import { cleSignatureRapport } from '../plugins/saas-design-audit/scripts/rapport/rendu.mjs';

const ICI = fileURLToPath(new URL('.', import.meta.url));
const PLUGIN = join(ICI, '..', 'plugins', 'saas-design-audit');
const TEXTES = JSON.parse(readFileSync(join(PLUGIN, 'referentiel', 'textes.json'), 'utf8'));
const LINKEDIN = '[Olivier de Katiro Studio](https://www.linkedin.com/in/olivierparant/)';

// ---------- signatures ----------

test('la signature de l\'audit web présente Kaizen et le contact de Katiro Studio', () => {
  assert.match(TEXTES.signature.web, /agent Kaizen \(Front-end Audit Lead\) de Katiro Studio/);
  assert.ok(TEXTES.signature.web.includes(LINKEDIN));
  assert.ok(TEXTES.signature.code.includes(LINKEDIN));
});

test('le pied du rapport nomme l\'équipe de l\'audit fait : web, web et code, ou code seul', () => {
  const web = { origine: 'web' };
  const code = { origine: 'code' };
  assert.equal(cleSignatureRapport({ constats: [web], code: null }), 'signature.rapport');
  assert.equal(cleSignatureRapport({ constats: [web, code], code: {} }), 'signature.rapportCode');
  assert.equal(cleSignatureRapport({ constats: [code], code: {} }), 'signature.rapportCodeSeul');
  for (const cle of ['rapport', 'rapportCode', 'rapportCodeSeul']) assert.match(TEXTES.signature[cle], /^Rapport produit par l'équipe d'agents de Katiro Studio : /, cle);
  assert.match(TEXTES.signature.rapportCodeSeul, /Kaizen/);
  assert.doesNotMatch(TEXTES.signature.rapportCodeSeul, /Genchi/);
});

test('Genchi et Kaizen se présentent avec leur étiquette en entier et annoncent chaque agent', () => {
  const web = readFileSync(join(PLUGIN, 'skills', 'web', 'SKILL.md'), 'utf8');
  const code = readFileSync(join(PLUGIN, 'skills', 'code', 'SKILL.md'), 'utf8');
  assert.ok(web.includes('« **L\'agent Genchi (UX/UI Audit Lead) de Katiro Studio** »'));
  assert.ok(code.includes('« **L\'agent Kaizen (Front-end Audit Lead) de Katiro Studio** »'));
  for (const etiquette of ['Agent Mura (Consistency Analyst)', 'Agent Muri (Ergonomics Analyst)', 'Agent Jidoka (Audit Reviewer)']) {
    assert.ok(web.includes(`« **${etiquette} de Katiro Studio** :`), etiquette);
  }
  assert.ok(code.includes('« **Agent Muda (Code Analyst) de Katiro Studio** :'));
  assert.match(web, /suivi\.mjs/);
});

test('l\'audit web se clôt par un message court : le lien du rapport, puis la signature en tout dernier', () => {
  const web = readFileSync(join(PLUGIN, 'skills', 'web', 'SKILL.md'), 'utf8');
  const question = web.indexOf('« Je lance l\'audit du code ? »');
  const cloture = web.indexOf('### 10. Clôture');
  assert.ok(question > 0 && cloture > question, 'la clôture vient après la question sur le code');
  const fin = web.slice(cloture, web.indexOf('## Erreurs'));
  assert.ok(fin.indexOf('« Le rapport : [') < fin.indexOf('champ `signature`'), 'le lien du rapport, puis la signature');
  assert.equal(web.slice(0, cloture).includes('champ `signature`'), false, 'pas de signature avant la clôture');
});

// ---------- suivi de la collecte ----------

const T0 = 1_000_000;
const depart = { debut: T0, derniereLigne: T0, dernierResume: null };
const lu = (p, modifie) => ({ p, modifie });

test('le suivi se tait avant 3 minutes, puis donne les vues faites sur le total', () => {
  const p = { etat: 'en_cours', faites: 12, total: 48, enCours: 'P007 mobile' };
  assert.equal(tourDeSuivi(depart, lu(p, T0 + 60_000), T0 + 60_000, 'Gemba · collecte').ligne, null);
  const r = tourDeSuivi(depart, lu(p, T0 + 170_000), T0 + ENTRE_DEUX_LIGNES_MS, 'Gemba · collecte');
  assert.equal(r.ligne, 'Gemba · collecte · 3 min : 12 vues sur 48, en cours : P007 mobile');
  assert.equal(r.etat.derniereLigne, T0 + ENTRE_DEUX_LIGNES_MS);
  // Même avancée trois minutes plus tard, fichier récent : rien de neuf, rien à dire.
  assert.equal(tourDeSuivi(r.etat, lu(p, T0 + 170_000), T0 + 2 * ENTRE_DEUX_LIGNES_MS, 'Gemba · collecte').ligne, null);
});

test('le suivi dit quand rien n\'avance depuis 6 minutes, et s\'arrête à la fin de la collecte', () => {
  const p = { etat: 'en_cours', faites: 3, total: 48, enCours: 'P002 mobile' };
  const avant = { ...depart, derniereLigne: T0 + 100_000, dernierResume: '3 vues sur 48, en cours : P002 mobile' };
  const silence = tourDeSuivi(avant, lu(p, T0), T0 + SILENCE_MS + 10_000, 'Gemba · collecte');
  assert.match(silence.ligne, /toujours au travail, sans nouvelle vue depuis 6 min$/);
  const fin = tourDeSuivi(depart, lu({ etat: 'fait', faites: 48, total: 48 }, T0 + 5_000), T0 + 10_000, 'Gemba · collecte');
  assert.equal(fin.ligne, 'FIN fait · Gemba · collecte : 48 vues sur 48');
  assert.equal(fin.fin, true);
});

test('un fichier d\'avancement d\'une collecte précédente est ignoré', () => {
  const ancien = lu({ etat: 'fait', faites: 48, total: 48 }, T0 - 3_600_000);
  const r = tourDeSuivi(depart, ancien, T0 + 10_000, 'Gemba · collecte');
  assert.equal(r.fin, false);
  assert.equal(r.ligne, null);
});
