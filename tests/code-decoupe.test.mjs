// Mode code : découpe des sources (JS et JSX, CSS, HTML) sans exécuter ni importer le code audité.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decouperJs } from '../plugins/saas-design-audit/scripts/lib/code/decoupe-js.mjs';
import { decouperCss } from '../plugins/saas-design-audit/scripts/lib/code/decoupe-css.mjs';
import { decouperHtml } from '../plugins/saas-design-audit/scripts/lib/code/decoupe-html.mjs';
import { extraire } from '../plugins/saas-design-audit/scripts/lib/code/extraction.mjs';

const JS = [
  'const a = "x // pas un commentaire";',
  '// "dans un commentaire"',
  'const r = /"[a-z]+"/g;',
  'const t = `bg-${c} p-2`;',
  'export function B() { return (<div className="p-4 text-sm" data-testid="t">Salut {nom} <span>!</span></div>); }',
  'const cmp = a < b && c > d;',
  '',
].join('\n');

test('JS : chaînes, gabarits, commentaires et expressions régulières', () => {
  const { chaines } = decouperJs(JS, { jsx: true });
  assert.deepEqual(chaines.map((c) => [c.valeur, c.gabarit, c.attribut]), [
    ['x // pas un commentaire', false, null],
    ['bg-', true, null],
    [' p-2', true, null],
    ['p-4 text-sm', false, 'className'],
    ['t', false, 'data-testid'],
  ]);
});

test('JSX : balises, textes et une racine ; une comparaison n\'est pas une balise', () => {
  const { evenements, racines } = decouperJs(JS, { jsx: true });
  assert.deepEqual(evenements.map((e) => [e.type ?? e.sorte, e.nom ?? e.texte ?? '']), [
    ['ouverture', 'div'], ['texte', 'Salut'], ['expr', ''], ['ouverture', 'span'], ['texte', '!'], ['fermeture', 'span'], ['fermeture', 'div'],
  ]);
  assert.equal(racines.length, 1);
});

test('CSS : déclarations, blocs sombres, commentaires et url() avec point-virgule', () => {
  const css = ':root{--primary: 221 83% 53%;}\n.dark .x{color:#fff}\n@media (prefers-color-scheme: dark){a{color:red}}\n/* b{color:blue} */\n.b{background:url("a;b.png");color:var(--primary)}';
  const { declarations, blocs } = decouperCss(css, {});
  assert.deepEqual(declarations.map((d) => [d.propriete, d.valeur]), [
    ['--primary', '221 83% 53%'], ['color', '#fff'], ['color', 'red'], ['background', 'url("a;b.png")'], ['color', 'var(--primary)'],
  ]);
  assert.deepEqual(blocs.map((b) => [b.prelude, b.sombre]), [
    [':root', false], ['.dark .x', true], ['@media (prefers-color-scheme: dark)', true], ['a', true], ['.b', false],
  ]);
});

test('HTML : attributs, commentaires ignorés, script à part', () => {
  const html = decouperHtml('<div class="a b" id="x"><!-- <p class="c"> --><script>const s="<p>";</script><img alt="z"/>texte</div>', {});
  assert.deepEqual(html.balises.map((b) => [b.nom, b.attributs.map((a) => [a.nom, a.valeur])]), [
    ['div', [['class', 'a b'], ['id', 'x']]], ['script', []], ['img', [['alt', 'z']]],
  ]);
  assert.deepEqual(html.textes.map((t) => t.texte), ['texte']);
  assert.equal(html.scripts.length, 1);
});

test('Vue : classes statiques et liées, style statique et calculé', () => {
  const vue = [
    '<template>',
    '  <button class="bouton" :class="{ \'bouton--actif\': actif }" :style="{ color: couleur }">Ok</button>',
    '  <p style="margin-top: 12px">Bienvenue</p>',
    '</template>',
    '<style scoped>',
    '.bouton { color: #92400e; }',
    '</style>',
    '',
  ].join('\n');
  const brut = extraire({ chemin: 'src/A.vue', sorte: 'source', contenu: vue });
  assert.deepEqual(brut.styles.map((s) => s.statique), [false, true]);
  assert.ok(brut.declarations.some((d) => d.propriete === 'color' && d.valeur === '#92400e'));
});
