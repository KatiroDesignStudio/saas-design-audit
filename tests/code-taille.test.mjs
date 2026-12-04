// Mode code : un dépôt de 3 000 fichiers fabriqué au lancement. Scan en moins de 15 s, regles.json sous 30 Ko,
// 20 preuves au plus par règle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { auditer, lireJson, temporaire } from './code-outils.mjs';

const FICHIERS = 3000;
const COULEURS = ['#2563eb', '#1d4ed8', '#64748b', '#ef4444', '#22c55e'];

function composant(k) {
  const couleur = COULEURS[k % COULEURS.length];
  return [
    `import { Button } from "@/components/ui/button";`,
    `import { Carte${(k + 1) % FICHIERS} } from "./Carte${(k + 1) % FICHIERS}";`,
    '',
    `export function Carte${k}({ titre }: { titre: string }) {`,
    '  return (',
    `    <div className="rounded-lg border p-${(k % 8) + 1} text-[${12 + (k % 5)}px]" style={{ color: "${couleur}" }}>`,
    `      <h2 className="text-lg font-semibold bg-[${couleur}]">{titre} ${k}</h2>`,
    '      <Button size="sm">Ouvrir</Button>',
    '      <button className="rounded px-2">Fermer</button>',
    '    </div>',
    '  );',
    '}',
    '',
  ].join('\n');
}

function fabriquer(depot) {
  mkdirSync(join(depot, 'src', 'components', 'ui'), { recursive: true });
  writeFileSync(join(depot, 'package.json'), JSON.stringify({ name: 'gros', dependencies: { react: '18.0.0', tailwindcss: '3.4.0' } }));
  writeFileSync(join(depot, 'index.html'), '<div id="root"></div><script type="module" src="/src/main.tsx"></script>\n');
  writeFileSync(join(depot, 'src', 'main.tsx'), 'import "./index.css";\nimport { Carte0 } from "./components/Carte0";\n');
  writeFileSync(join(depot, 'src', 'index.css'), ':root {\n  --primary: 221 83% 53%;\n}\n.dark {\n  --primary: 217 91% 60%;\n}\n');
  writeFileSync(join(depot, 'src', 'components', 'ui', 'button.tsx'), 'export function Button(props) {\n  return <button className="rounded-md bg-primary" {...props} />;\n}\n');
  for (let k = 0; k < FICHIERS - 4; k += 1) writeFileSync(join(depot, 'src', 'components', `Carte${k}.tsx`), composant(k));
}

test(`${FICHIERS} fichiers : moins de 15 s, regles.json sous 30 Ko, 20 preuves au plus`, () => {
  const depot = join(temporaire(), 'depot');
  fabriquer(depot);
  const debut = Date.now();
  const sortie = auditer(depot);
  const duree = Date.now() - debut;
  assert.equal(sortie.scan.code, 0, sortie.scan.erreurs);
  assert.equal(sortie.regles.code, 0, sortie.regles.erreurs);
  const scan = lireJson(join(sortie.audit, 'code', 'scan.json'));
  assert.equal(scan.fichiers.comptes, FICHIERS);
  const diag = lireJson(join(sortie.audit, 'code', 'scan.diag.json'));
  assert.ok(diag.dureeMs < 15000, `scan en ${diag.dureeMs} ms`);
  const chemin = join(sortie.audit, 'code', 'regles.json');
  assert.ok(statSync(chemin).size < 30 * 1024, `regles.json : ${statSync(chemin).size} octets`);
  for (const r of lireJson(chemin).regles) assert.ok(r.preuves.length <= 20, r.id);
  process.stderr.write(`# taille : scan ${diag.dureeMs} ms, chaîne ${duree} ms, regles.json ${statSync(chemin).size} octets\n`);
});
