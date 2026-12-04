// Mode code : relier.mjs sur un web/regles.json simulé, une ancre par ligne du tableau de la section 3 de dev-code.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sceller } from '../plugins/saas-design-audit/scripts/lib/commun.mjs';
import { decider } from '../plugins/saas-design-audit/hooks/filtre.mjs';
import { validerReponses } from '../plugins/saas-design-audit/scripts/verdicts.mjs';
import { auditer, FIXTURES, lancer, lireJson, preuveWeb, temporaire, webRegles } from './code-outils.mjs';

/** Copie scannée d'une fixture (la fixture React reçoit en plus un module CSS). */
function preparer(fixture = 'react-tailwind-shadcn') {
  const dossier = temporaire();
  const depot = join(dossier, 'depot');
  cpSync(join(FIXTURES, fixture), depot, { recursive: true });
  if (fixture === 'react-tailwind-shadcn') writeFileSync(join(depot, 'src', 'components', 'Carte.module.css'), '.cadre {\n  padding: 8px;\n}\n.primaire {\n  color: red;\n}\n');
  const audit = join(dossier, '.audit');
  auditer(depot, [], audit);
  return { audit, depot };
}

function ecrireWeb(audit, parRegle) {
  mkdirSync(join(audit, 'web'), { recursive: true });
  writeFileSync(join(audit, 'web', 'regles.json'), `${JSON.stringify(webRegles(sceller, parRegle), null, 2)}\n`);
}

const EXEMPLES = [
  preuveWeb(1, { balise: 'h1', classes: 'titre-marque', data: { 'data-lov-id': 'src/pages/Index.tsx:28:6' } }),
  preuveWeb(2, { classes: 'Carte_primaire__x7Ab2' }),
  preuveWeb(3, { balise: 'section', classes: 'p-8', data: { 'data-testid': 'reglages' } }),
  preuveWeb(4, { balise: 'input', id: 'nom' }),
  preuveWeb(5, { balise: 'h1', classes: 'titre-marque', texte: 'Tableau de bord' }),
  preuveWeb(6, { balise: 'p', texte: 'Les modifications sont enregistrées.' }),
  preuveWeb(7, { balise: 'span', classes: 'rounded-full bg-blue-600 px-2 py-1 text-xs text-white' }),
  preuveWeb(8, { declaration: { propriete: 'background-color', valeur: 'hsl(var(--primary))', feuille: 'assets/index-Bx1.css' } }),
  preuveWeb(9, { balise: 'button', classes: 'sc-bdfBwQ kGtYbN' }),
  preuveWeb(10, { balise: 'button' }, '1D4ED8 sur FFFFFF : 6,7 pour 4,5'),
];

const ATTENDUS = [
  ['certain', 'source', [['src/pages/Index.tsx', 28]]],
  ['certain', 'module-css', [['src/components/Carte.module.css', 4]]],
  ['certain', 'data-testid', [['src/pages/Settings.tsx', 27]]],
  ['certain', 'id', [['src/pages/Settings.tsx', 30]]],
  ['certain', 'texte', [['src/pages/Index.tsx', 29]]],
  ['probable', 'texte', [['src/pages/Settings.tsx', 32]]],
  ['probable', 'classes', [['src/pages/Index.tsx', 9], ['src/pages/Settings.tsx', 9]]],
  ['probable', 'declaration', [['src/index.css', 9], ['src/index.css', 20]]],
  ['non-retrouve', null, []],
  ['candidat', 'valeur', [['src/components/CustomButton.tsx', 8]]],
];

test('une ancre par ligne du tableau : niveau, ancre et sites', () => {
  const { audit, depot } = preparer();
  ecrireWeb(audit, { 'COH-TEST': EXEMPLES });
  const r = lancer('relier.mjs', ['--audit', audit, '--depot', depot]);
  assert.equal(r.code, 0, r.erreurs);
  const { liens, niveaux } = lireJson(join(audit, 'code', 'liens.json'));
  assert.equal(liens.length, EXEMPLES.length);
  liens.forEach((l, k) => {
    const [niveau, ancre, sites] = ATTENDUS[k];
    assert.deepEqual([l.niveau, l.ancre, l.sites.map((s) => [s.fichier, s.ligne])], [niveau, ancre, sites], `exemple ${k + 1}`);
  });
  assert.equal(liens[8].raison, 'classes hachées (CSS-in-JS compilé)');
  assert.deepEqual(niveaux, { certain: 5, probable: 3, candidat: 1, 'non-retrouve': 1 });
});

test('les liens « candidat » vont à Muda avec deux extraits', () => {
  const { audit, depot } = preparer();
  ecrireWeb(audit, { 'COH-TEST': EXEMPLES });
  lancer('relier.mjs', ['--audit', audit, '--depot', depot]);
  const aJuger = lireJson(join(audit, 'code', 'a-juger', 'LIENS.json'));
  assert.equal(aJuger.regle, 'LIENS');
  assert.equal(aJuger.agent, 'muda');
  assert.equal(aJuger.candidats.length, 1);
  const [c] = aJuger.candidats;
  assert.equal(c.id, 'LIENS:1');
  assert.deepEqual(c.images, []);
  assert.match(c.contexte.a.extrait, /1D4ED8/);
  assert.equal(c.contexte.b.lignes, '3-12');
  assert.match(c.contexte.b.extrait, /bg-\[#1d4ed8\]/);
});

test('chaque lien candidat porte sa cible, et les réponses de Muda passent validerReponses et le filtre', async () => {
  const { audit, depot } = preparer();
  ecrireWeb(audit, { 'COH-TEST': EXEMPLES });
  lancer('relier.mjs', ['--audit', audit, '--depot', depot]);
  const aJuger = lireJson(join(audit, 'code', 'a-juger', 'LIENS.json'));
  assert.deepEqual(aJuger.candidats.map((c) => c.cible), [{ constat: 'COH-TEST', exemple: 10, fichier: 'src/components/CustomButton.tsx', ligne: 8 }]);
  const muda = { version: 1, agent: 'muda', reponses: [{ candidat: 'LIENS:1', regle: 'LIENS', reponses: { Q1: 'OUI' } }] };
  assert.deepEqual(validerReponses(JSON.stringify(muda), [aJuger]), []);
  const ecriture = { file_path: join(audit, 'reponses', 'muda.json'), content: JSON.stringify(muda) };
  assert.equal(await decider({ agent_type: 'saas-design-audit:muda', tool_name: 'Write', tool_input: ecriture }), null);
});

test('traduction : texte retrouvé par sa clé, puis l\'appel t()', () => {
  const dossier = temporaire();
  const audit = join(dossier, '.audit');
  const attendu = lireJson(join(FIXTURES, 'vue-css', 'attendu.json')).lienTraduction;
  auditer(join(FIXTURES, 'vue-css'), [], audit);
  ecrireWeb(audit, { 'RED-TEST': [preuveWeb(1, { balise: 'p', texte: attendu.texte })] });
  assert.equal(lancer('relier.mjs', ['--audit', audit]).code, 0);
  const [lien] = lireJson(join(audit, 'code', 'liens.json')).liens;
  assert.deepEqual([lien.niveau, lien.ancre, lien.cle, lien.sites.map((s) => [s.fichier, s.ligne])[0]], [attendu.niveau, attendu.ancre, 'alerte.titre', attendu.site]);
  assert.ok(!existsSync(join(audit, 'code', 'a-juger', 'LIENS.json')));
});

test('refus : web/regles.json absent ou altéré', () => {
  const { audit } = preparer();
  const absent = lancer('relier.mjs', ['--audit', audit]);
  assert.equal(absent.code, 1);
  assert.match(JSON.parse(absent.sortie).raison, /web\/regles\.json est absent/);
  ecrireWeb(audit, { 'COH-TEST': EXEMPLES });
  const web = lireJson(join(audit, 'web', 'regles.json'));
  web.regles[0].preuves[0].ancres.texte = 'modifié';
  writeFileSync(join(audit, 'web', 'regles.json'), JSON.stringify(web));
  const altere = lancer('relier.mjs', ['--audit', audit]);
  assert.equal(altere.code, 1);
  assert.deepEqual(JSON.parse(altere.sortie).invalides, ['.', 'regles[0]']);
});
