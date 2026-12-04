import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  arrondir, comparerCles, fnv1a, histogramme, jsonCanonique, lireArguments, sceauValide, sceller,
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

test('l\'histogramme compte et trie les valeurs numériquement', () => {
  assert.deepEqual(Object.entries(histogramme(['16px', '8px', '16px', '24px'])), [['8px', 1], ['16px', 2], ['24px', 1]]);
});

test('comparerCles trie les nombres comme des nombres et le reste par ordre alphabétique', () => {
  assert.deepEqual(['10', '9', 'b', 'a'].sort(comparerCles), ['9', '10', 'a', 'b']);
});

test('lireArguments lit les options, les drapeaux et les positionnels', () => {
  const { options, positionnels } = lireArguments(['page', '--audit', '/tmp/a', '--vue=mobile', '--tout']);
  assert.deepEqual(options, { audit: '/tmp/a', tout: true, vue: 'mobile' });
  assert.deepEqual(positionnels, ['page']);
});
