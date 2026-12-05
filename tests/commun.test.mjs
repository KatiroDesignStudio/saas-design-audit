import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  arrondir, comparerOctets, couper, esc, fnv1a, jaccard, jsonCanonique, lireArguments, sceauValide, sceller, virgule,
} from '../plugins/saas-design-audit/scripts/lib/commun.mjs';

test('le JSON canonique ne dépend pas de l\'ordre des clés', () => {
  assert.equal(jsonCanonique({ b: 1, a: { d: 2, c: 3 } }), jsonCanonique({ a: { c: 3, d: 2 }, b: 1 }));
});

test('fnv1a rend 8 caractères hexadécimaux stables', () => {
  assert.equal(fnv1a(''), '811c9dc5');
  assert.equal(fnv1a('a'), 'e40c292c');
});

test('un bloc scellé est valide, un bloc modifié ne l\'est plus', () => {
  const bloc = sceller({ page: 'p1', couleurs: { '#000000': 3 } });
  assert.equal(sceauValide(bloc), true);
  assert.equal(sceauValide({ ...bloc, couleurs: { '#000000': 4 } }), false);
  assert.equal(sceauValide({ page: 'p1' }), false);
});

test('resceller un bloc déjà scellé ne change pas son sceau', () => {
  const bloc = sceller({ x: 1 });
  assert.equal(sceller(bloc).sceau, bloc.sceau);
});

test('arrondir évite -0 et les écarts de virgule flottante', () => {
  assert.equal(arrondir(-0.0001), 0);
  assert.equal(arrondir(1.005, 2), 1.01);
  assert.equal(Object.is(arrondir(-0.001, 2), -0), false);
});

test('les petites fonctions partagées : ordre d\'octets, virgule, échappement, coupe, Jaccard', () => {
  assert.deepEqual(['b', 'B', 'a', 'É'].sort(comparerOctets), ['B', 'a', 'b', 'É']);
  assert.equal(virgule(4.5), '4,5');
  assert.equal(esc('<a href="x">l\'outil & co</a>'), '&lt;a href=&quot;x&quot;&gt;l&#39;outil &amp; co&lt;/a&gt;');
  assert.equal(esc(null), '');
  assert.equal(couper('  un   texte  ', 120), 'un texte');
  assert.equal(couper('abcdef', 4), 'abc…');
  assert.equal(jaccard(new Set([1, 2, 3]), new Set([2, 3, 4])), 0.5);
});

test('lireArguments lit les options, les drapeaux et les positionnels', () => {
  const { options, positionnels } = lireArguments(['page', '--audit', '/tmp/a', '--vue=mobile', '--tout']);
  assert.deepEqual(options, { audit: '/tmp/a', tout: true, vue: 'mobile' });
  assert.deepEqual(positionnels, ['page']);
});
