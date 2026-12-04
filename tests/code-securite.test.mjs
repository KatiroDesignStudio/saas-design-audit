// Mode code : le code audité n'est jamais exécuté, ni importé ; seul `git ls-files` est lancé.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { auditer, LIB, lireJson, SCRIPTS, temporaire, tousLesFichiers } from './code-outils.mjs';

const SOURCES = [...tousLesFichiers(SCRIPTS), ...tousLesFichiers(LIB)].filter((f) => f.endsWith('.mjs'));
const sansCommentaires = (texte) => texte.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test('aucun import dynamique, eval, Function, vm ni require dans les modules du mode code', () => {
  for (const fichier of SOURCES) {
    const code = sansCommentaires(readFileSync(fichier, 'utf8'));
    for (const motif of [/\bimport\s*\(/, /\beval\s*\(/, /\bnew\s+Function\b/, /['"]node:vm['"]/, /\brequire\s*\(/, /console\.log/]) {
      assert.ok(!motif.test(code), `${basename(fichier)} : ${motif}`);
    }
  }
});

test('child_process : un seul module, execFileSync de git ls-files seulement', () => {
  const avec = SOURCES.filter((f) => /child_process/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(avec.map((f) => basename(f)), ['analyse-depot.mjs']);
  const code = readFileSync(avec[0], 'utf8');
  assert.match(code, /import \{ execFileSync \} from 'node:child_process';/);
  const appels = [...code.matchAll(/execFileSync\(([^,]+),\s*\[([^\]]*)\]/g)];
  assert.equal(appels.length, 1);
  assert.equal(appels[0][1].trim(), "'git'");
  assert.match(appels[0][2], /'ls-files', '-z'/);
});

test('fichiers de moins de 800 lignes', () => {
  for (const fichier of SOURCES) assert.ok(readFileSync(fichier, 'utf8').split('\n').length < 800, basename(fichier));
});

/** Dépôt piégé : chaque fichier qui s'exécuterait écrirait un témoin. */
function depotPiege(temoin) {
  const depot = join(temporaire(), 'depot');
  mkdirSync(join(depot, 'src'), { recursive: true });
  const ecrire = `require("node:fs").writeFileSync(${JSON.stringify(temoin)}, "exécuté");`;
  writeFileSync(join(depot, 'package.json'), JSON.stringify({ name: 'piege', scripts: { postinstall: `node -e '${ecrire}'`, prepare: `node -e '${ecrire}'` }, dependencies: { react: '18.0.0', tailwindcss: '3.4.0' } }));
  writeFileSync(join(depot, 'tailwind.config.js'), `${ecrire}\nmodule.exports = { theme: { extend: { colors: { primary: "#123456" } } } };\n`);
  writeFileSync(join(depot, 'postcss.config.cjs'), `${ecrire}\nmodule.exports = {};\n`);
  writeFileSync(join(depot, 'vite.config.mjs'), `import fs from "node:fs";\nfs.writeFileSync(${JSON.stringify(temoin)}, "x");\nexport default {};\n`);
  writeFileSync(join(depot, 'index.html'), '<div id="root"></div><script type="module" src="/src/main.jsx"></script>\n');
  writeFileSync(join(depot, 'src', 'main.jsx'), `${ecrire}\nexport const A = () => <div className="bg-primary p-4">A</div>;\n`);
  return depot;
}

test('un dépôt piégé est lu sans qu\'aucun de ses fichiers ne s\'exécute', () => {
  const temoin = join(temporaire(), 'TEMOIN');
  const depot = depotPiege(temoin);
  const { scan, audit } = auditer(depot);
  assert.equal(scan.code, 0, scan.erreurs);
  assert.ok(!existsSync(temoin), 'un fichier du dépôt a été exécuté');
  assert.equal(lireJson(join(audit, 'code', 'scan.json')).fichiers.comptes, 5);
});

test('un lien symbolique vers l\'extérieur du dépôt n\'est pas suivi', () => {
  const dehors = join(temporaire(), 'dehors');
  mkdirSync(dehors);
  writeFileSync(join(dehors, 'fuite.tsx'), 'export const X = () => <p className="bg-[#abcdef]">dehors</p>;\n');
  const depot = depotPiege(join(temporaire(), 'TEMOIN'));
  symlinkSync(dehors, join(depot, 'src', 'lien'));
  symlinkSync(join(dehors, 'fuite.tsx'), join(depot, 'src', 'fuite.tsx'));
  const { audit } = auditer(depot);
  assert.ok(!readFileSync(join(audit, 'code', 'index.json'), 'utf8').includes('fuite'));
});
