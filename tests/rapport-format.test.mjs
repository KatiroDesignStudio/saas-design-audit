// Tests des briques d'Andon : mise en forme, accolades, tri des constats, images, sceaux, ombres.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sceller } from '../plugins/saas-design-audit/scripts/lib/commun.mjs';
import { fichierIntegre } from '../plugins/saas-design-audit/scripts/rapport/charger.mjs';
import { comparerConstats, normaliserStatut } from '../plugins/saas-design-audit/scripts/rapport/constats.mjs';
import { dateFr, esc, nombre, urlSure } from '../plugins/saas-design-audit/scripts/rapport/format.mjs';
import { creerImages, dimensions } from '../plugins/saas-design-audit/scripts/rapport/images.mjs';
import { ombreCss } from '../plugins/saas-design-audit/scripts/rapport/html/portrait.mjs';
import { creerTextes, remplir } from '../plugins/saas-design-audit/scripts/rapport/textes.mjs';

const RACINE = new URL('..', import.meta.url).pathname;
const PNG = join(RACINE, 'tests/fixtures/audit-exemple/.audit/web/captures/composants/T1.png');

test('échappement, nombres et dates à la française, indépendants de la locale', () => {
  assert.equal(esc(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  assert.equal(nombre(12345.678), '12 345,68');
  assert.equal(nombre(0.41), '0,41');
  assert.equal(nombre(Number.NaN), '?');
  assert.equal(dateFr('2026-12-03'), '3 décembre 2026');
  assert.equal(dateFr('2026-01-01'), '1er janvier 2026');
  assert.equal(urlSure('javascript:alert(1)'), null);
  assert.equal(urlSure('https://exemple.test/a?b=1&c=2'), 'https://exemple.test/a?b=1&amp;c=2');
});

test('accolades remplies depuis le résultat, y compris les champs d\'un objet', () => {
  assert.equal(remplir('{valeur.fichiers} fichiers ({valeur.sites} endroits)', { valeur: { fichiers: 14, sites: 37 } }), '14 fichiers (37 endroits)');
  assert.equal(remplir('{pages} pages sur {pagesTotal}, ΔE {de}', { pages: 3, pagesTotal: 18, de: 0.41 }), '3 pages sur 18, ΔE 0,41');
  assert.equal(remplir('{inconnu}', {}), '?');
  const textes = creerTextes({ encarts: { tokenUnique: 'Avec un token unique, ce serait 1 fichier.' }, modes: { deduit: 'Comparé entre pages' } });
  assert.equal(textes.t('encarts.tokenUnique'), 'Avec un token unique, ce serait 1 fichier.');
  assert.equal(textes.t('encarts.absent'), null);
  assert.equal(textes.voc('modes', 'deduit'), 'Comparé entre pages');
  assert.equal(textes.voc('modes', 'inconnu'), 'inconnu', 'un mot absent de textes.json s\'affiche par sa clé');
  assert.deepEqual(textes.absents(), ['encarts.absent', 'modes.inconnu']);
});

test('tri des constats : gravité, pages, occurrences, identifiant', () => {
  const c = (id, gravite, pages, occurrences) => ({ id, gravite, portee: { pages, occurrences } });
  const liste = [c('B', 'mineur', 4, 1), c('A', 'majeur', 1, 1), c('D', 'mineur', 4, 9), c('C', 'mineur', 4, 9), c('E', 'bloquant', 0, 0)];
  assert.deepEqual(liste.sort(comparerConstats).map((x) => x.id), ['E', 'A', 'C', 'D', 'B']);
});

test('statuts du code (ancien format) ramenés au contrat commun', () => {
  assert.deepEqual(normaliserStatut({ statut: 'majeur' }), { statut: 'ecart', gravite: 'majeur' });
  assert.deepEqual(normaliserStatut({ statut: 'sain' }), { statut: 'sans-ecart', gravite: null });
  assert.deepEqual(normaliserStatut({ statut: 'ecart', gravite: 'mineur' }), { statut: 'ecart', gravite: 'mineur' });
  assert.equal(normaliserStatut({ statut: 'bizarre' }).statut, 'indetermine');
});

test('sceaux : fichier entier, blocs, et fichier sans sceau refusé', () => {
  const regles = { version: 1, regles: [sceller({ id: 'A', valeur: 1 })] };
  assert.equal(fichierIntegre(sceller(regles)), true);
  assert.equal(fichierIntegre(regles), true);
  assert.equal(fichierIntegre({ ...sceller(regles), version: 2 }), false);
  assert.equal(fichierIntegre({ version: 1, regles: [{ ...regles.regles[0], valeur: 2 }] }), false);
  assert.equal(fichierIntegre({ version: 1, regles: [] }), false);
});

test('images : dimensions lues, data: intégré, rien hors de web/captures/', () => {
  assert.deepEqual(dimensions(readFileSync(PNG)), { largeur: 136, hauteur: 56 });
  const audit = mkdtempSync(join(tmpdir(), 'images-'));
  mkdirSync(join(audit, 'web', 'captures'), { recursive: true });
  copyFileSync(PNG, join(audit, 'web', 'captures', 'a.png'));
  copyFileSync(PNG, join(audit, 'web', 'dehors.png'));
  writeFileSync(join(audit, 'web', 'captures', 'b.txt'), 'texte');
  const images = creerImages(audit);
  assert.match(images.img('captures/a.png', 'Capture'), /^<img class="capture" src="data:image\/png;base64,[^"]+" alt="Capture" width="136" height="56"/);
  assert.equal(images.img('../web/dehors.png', 'x'), '');
  assert.equal(images.img('captures/../dehors.png', 'x'), '');
  assert.equal(images.img('captures/b.txt', 'x'), '');
  assert.equal(images.img('/etc/hosts', 'x'), '');
  const limitees = creerImages(audit, { limiteExemples: 5 });
  assert.equal(limitees.img('captures/a.png', 'x', { rang: 5 }), '');
});

test('ombres : seules les valeurs reconnues deviennent du CSS', () => {
  assert.equal(ombreCss('0 1px 2px 000000 5%'), '0px 1px 2px #0000000d');
  assert.equal(ombreCss('0 4 12 0 0000001A'), '0px 4px 12px 0px #0000001A');
  assert.equal(ombreCss('0 0 0 red;background:url(x)'), null);
});
