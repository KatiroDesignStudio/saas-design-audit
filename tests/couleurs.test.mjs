import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  composer, contraste, deltaE2000, deltaEHex, estGrandTexte, lireCouleur, regrouperCouleurs, versHex,
} from '../plugins/saas-design-audit/scripts/lib/couleurs.mjs';

// Paires de référence de Sharma, Wu et Dalal (2005), tableau 1.
const SHARMA = [
  [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
  [[50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615],
  [[50, 2.8361, -74.02], [50, 0, -82.7485], 3.4412],
  [[50, -1.3802, -84.2814], [50, 0, -82.7485], 1.0],
  [[50, 0, 0], [50, -1, 2], 2.3669],
  [[50, 2.49, -0.001], [50, -2.49, 0.0009], 7.1792],
  [[50, 2.5, 0], [73, 25, -18], 27.1492],
  [[50, 2.5, 0], [61, -5, 29], 22.8977],
  [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
  [[22.7233, 20.0904, -46.694], [23.0331, 14.973, -42.5619], 2.0373],
  [[90.8027, -2.0831, 1.441], [91.1528, -1.6435, 0.0447], 1.4441],
  [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082],
];

test('ΔE 2000 retrouve les paires de référence de Sharma à 1e-4 près', () => {
  for (const [[L1, a1, b1], [L2, a2, b2], attendu] of SHARMA) {
    const de = deltaE2000({ L: L1, a: a1, b: b1 }, { L: L2, a: a2, b: b2 });
    assert.ok(Math.abs(de - attendu) < 1e-4, `${L1},${a1},${b1} / ${L2},${a2},${b2} : ${de} au lieu de ${attendu}`);
  }
});

test('ΔE 2000 est symétrique et nul pour deux couleurs égales', () => {
  assert.equal(deltaEHex('2563EB', '2563EB'), 0);
  assert.ok(Math.abs(deltaEHex('2563EB', '2463EA') - deltaEHex('2463EA', '2563EB')) < 1e-9);
});

test('lireCouleur lit les formats CSS courants et le triplet de shadcn', () => {
  assert.equal(versHex(lireCouleur('#2563eb')), '2563EB');
  assert.equal(versHex(lireCouleur('#fff')), 'FFFFFF');
  assert.equal(versHex(lireCouleur('rgb(37, 99, 235)')), '2563EB');
  assert.equal(versHex(lireCouleur('rgb(37 99 235 / 50%)')), '2563EB');
  assert.equal(lireCouleur('rgba(0, 0, 0, 0.5)').a, 0.5);
  assert.equal(versHex(lireCouleur('hsl(0, 0%, 100%)')), 'FFFFFF');
  assert.equal(versHex(lireCouleur('222.2 47.4% 11.2%')), '0F172A');
  assert.equal(versHex(lireCouleur('white')), 'FFFFFF');
  assert.equal(versHex(lireCouleur('oklch(1 0 0)')), 'FFFFFF');
  assert.equal(lireCouleur('transparent'), null);
  assert.equal(lireCouleur('var(--primary)'), null);
  assert.equal(lireCouleur('pas une couleur'), null);
});

test('lireCouleur lit une composante none comme 0 (CSS Color 4)', () => {
  assert.equal(versHex(lireCouleur('oklch(0.985 0 none)')), versHex(lireCouleur('oklch(0.985 0 0)')));
  assert.equal(versHex(lireCouleur('oklch(1 none none)')), 'FFFFFF');
  assert.equal(versHex(lireCouleur('rgb(none 99 235)')), '0063EB');
  assert.equal(versHex(lireCouleur('hsl(none 0% 100%)')), 'FFFFFF');
  assert.equal(lireCouleur('rgb(37 99 235 / none)').a, 0);
});

test('composer pose une couleur translucide sur son fond', () => {
  const noirMoitie = { r: 0, g: 0, b: 0, a: 0.5 };
  assert.equal(versHex(composer(noirMoitie, { r: 255, g: 255, b: 255, a: 1 })), '808080');
});

test('contraste WCAG : noir sur blanc vaut 21, et le seuil de 4,5 n\'est pas arrondi', () => {
  const noir = lireCouleur('#000');
  const blanc = lireCouleur('#fff');
  assert.equal(contraste(noir, blanc), 21);
  const gris = lireCouleur('#777777');
  assert.ok(contraste(gris, blanc) < 4.5, '#777 sur blanc reste sous 4,5');
});

test('grand texte : 24 px, ou 18,5 px en gras', () => {
  assert.equal(estGrandTexte(24, 400), true);
  assert.equal(estGrandTexte(18.5, 700), true);
  assert.equal(estGrandTexte(18.5, 600), false);
  assert.equal(estGrandTexte(18.4, 700), false);
});

test('regrouperCouleurs est stable et range les quasi-doublons ensemble', () => {
  const entrees = [
    { hex: '2463EA', occurrences: 3 },
    { hex: '2563EB', occurrences: 40 },
    { hex: 'FF0000', occurrences: 5 },
  ];
  const groupes = regrouperCouleurs(entrees);
  assert.deepEqual(groupes.map((g) => g.representant), ['2563EB', 'FF0000']);
  assert.deepEqual(groupes[0].membres, ['2563EB', '2463EA']);
  assert.deepEqual(regrouperCouleurs([...entrees].reverse()), groupes);
});
