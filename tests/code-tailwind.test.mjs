// Mode code : classes Tailwind v3 et v4, configuration lue comme du texte (jamais importée).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyserClasse, contexteTailwind, palette } from '../plugins/saas-design-audit/scripts/lib/code/tailwind.mjs';
import { lireConfigTailwind, rolesDepuisConfig } from '../plugins/saas-design-audit/scripts/lib/code/config-tailwind.mjs';

const CONFIG = `import animate from "tailwindcss-animate";
// colors: { faux: "#000000" }
export default {
  darkMode: ["class"],
  theme: { extend: {
    colors: { primary: { DEFAULT: "hsl(var(--primary))", foreground: "hsl(var(--primary-foreground))" }, marque: "#123456" },
    borderRadius: { lg: "var(--radius)" },
  } },
  plugins: [animate],
};`;

const roles = rolesDepuisConfig(lireConfigTailwind(CONFIG));

const CAS = [
  ['bg-blue-600', 'couleur', 'echelle'],
  ['bg-primary', 'couleur', 'role'],
  ['hover:bg-primary/90', 'couleur', 'role'],
  ['bg-marque', 'couleur', 'role'],
  ['bg-[#2563eb]', 'couleur', 'enDur'],
  ['p-4', 'espacement', 'echelle'],
  ['p-[13px]', 'espacement', 'enDur'],
  ['rounded-lg', 'rayon', 'role'],
  ['text-sm', 'typo', 'echelle'],
  ['text-[13px]', 'typo', 'enDur'],
  ['flex', null, null],
];

for (const version of [3, 4]) {
  test(`Tailwind v${version} : catégorie et classement des classes`, () => {
    const ctx = contexteTailwind(version, roles, 16);
    for (const [classe, categorie, classement] of CAS) {
      const r = analyserClasse(classe, ctx);
      assert.deepEqual([r.categorie, r.classement], [categorie, classement], classe);
    }
    assert.deepEqual(analyserClasse('dark:hover:bg-slate-900', ctx).variantes, ['dark', 'hover']);
  });
}

test('palettes : blue-600 diffère entre v3 et v4', () => {
  const ctx3 = contexteTailwind(3, roles, 16);
  const ctx4 = contexteTailwind(4, roles, 16);
  assert.equal(analyserClasse('bg-blue-600', ctx3).hex, '2563EB');
  assert.equal(analyserClasse('bg-blue-600', ctx4).hex, '155DFC');
  assert.equal(analyserClasse('p-[13px]', ctx3).px, 13);
  assert.ok(palette(3).couleursMap.size > 200 && palette(4).couleursMap.size > 200);
});

test('configuration : rôles, rayon relié à --radius, mode sombre, commentaire ignoré', () => {
  const config = lireConfigTailwind(CONFIG);
  assert.equal(config.lue, true);
  assert.equal(config.darkMode, true);
  const couleurs = config.entrees.colors.map((c) => c.nom).sort();
  assert.deepEqual(couleurs, ['marque', 'primary', 'primary-foreground']);
  assert.deepEqual(config.entrees.borderRadius.map((r) => [r.nom, r.varNom]), [['lg', '--radius']]);
  assert.equal(roles.couleurs.get('primary'), '--primary');
});

test('configuration illisible : signalée, jamais exécutée', () => {
  const config = lireConfigTailwind('module.exports = require("./theme")(process.env.MARQUE);');
  assert.equal(config.entrees.colors.length, 0);
  assert.ok(config.configNonLue || !config.lue);
});
