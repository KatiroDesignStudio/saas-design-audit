// Mode code : mêmes octets d'un lancement à l'autre, et pour une copie du dépôt créée dans l'ordre inverse,
// sous un autre chemin, avec un autre fuseau horaire et une autre langue.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { sceller } from '../plugins/saas-design-audit/scripts/lib/commun.mjs';
import { FIXTURES, lancer, preuveWeb, REFERENTIEL, temporaire, tousLesFichiers, webRegles } from './code-outils.mjs';

const SORTIES = ['code/scan.json', 'code/index.json', 'code/regles.json', 'code/liens.json', 'code/a-juger/CODE-COMPOSANTS-RECOPIES.json', 'code/a-juger/LIENS.json'];
const WEB = webRegles(sceller, {
  'COH-TEST': [
    preuveWeb(1, { balise: 'span', classes: 'rounded-full bg-blue-600 px-2 py-1 text-xs text-white' }),
    preuveWeb(2, { declaration: { propriete: 'color', valeur: 'hsl(var(--primary))', feuille: 'index.css' } }),
    preuveWeb(3, { balise: 'button' }, '2563EB sur FFFFFF'),
  ],
});

/** Copie fichier par fichier, dans l'ordre inverse de l'ordre alphabétique. */
function copieInverse(source, cible) {
  for (const fichier of tousLesFichiers(source).reverse()) {
    const destination = join(cible, relative(source, fichier));
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(fichier, destination);
  }
}

/** Scan, règles et liens ; renvoie le dossier .audit. */
function chaine(depot, env = {}) {
  const audit = join(temporaire(), '.audit');
  for (const [script, args] of [['scanner.mjs', ['--depot', depot]], ['regles.mjs', ['--referentiel', REFERENTIEL]]]) {
    const r = lancer(script, ['--audit', audit, ...args], env);
    assert.equal(r.code, 0, r.erreurs);
  }
  mkdirSync(join(audit, 'web'), { recursive: true });
  writeFileSync(join(audit, 'web', 'regles.json'), JSON.stringify(WEB));
  assert.equal(lancer('relier.mjs', ['--audit', audit, '--depot', depot], env).code, 0);
  return audit;
}

const octets = (audit) => SORTIES.map((s) => readFileSync(join(audit, s), 'utf8'));

test('deux lancements, puis copie inverse avec TZ et LANG changés : sorties identiques à l\'octet', () => {
  const depot = join(FIXTURES, 'react-tailwind-shadcn');
  const reference = octets(chaine(depot));
  assert.deepEqual(octets(chaine(depot)), reference);
  const copie = join(temporaire('sda-autre-chemin-'), 'ailleurs', 'depot');
  copieInverse(depot, copie);
  const autre = chaine(copie, { TZ: 'Pacific/Kiritimati', LANG: 'tr_TR.UTF-8', LC_ALL: 'tr_TR.UTF-8' });
  octets(autre).forEach((contenu, k) => assert.equal(contenu, reference[k], SORTIES[k]));
});

test('aucun chemin absolu ni date dans les fichiers scellés', () => {
  const depot = join(temporaire('sda-chemin-'), 'depot');
  copieInverse(join(FIXTURES, 'react-tailwind-shadcn'), depot);
  const audit = chaine(depot);
  for (const contenu of octets(audit)) {
    assert.ok(!contenu.includes(depot) && !contenu.includes(audit), 'chemin absolu');
    assert.ok(!/\b20\d\d-\d\d-\d\dT\d\d:/.test(contenu), 'date');
  }
});
