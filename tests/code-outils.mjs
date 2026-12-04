// Aide commune aux tests du mode code : chemins, lancement des trois scripts, lecture des sorties.
// Pas un fichier de test (il ne finit pas par .test.mjs).

import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SCRIPTS = join(RACINE, 'plugins', 'saas-design-audit', 'scripts', 'code');
export const LIB = join(RACINE, 'plugins', 'saas-design-audit', 'scripts', 'lib', 'code');
export const FIXTURES = join(RACINE, 'tests', 'fixtures');
export const REFERENTIEL = join(RACINE, 'tests', 'aide', 'referentiel-code');

/** Dossier temporaire propre à un test. */
export const temporaire = (prefixe = 'sda-code-') => mkdtempSync(join(tmpdir(), prefixe));

/** Lance un script du mode code ; renvoie {code, sortie, erreurs}. env : variables ajoutées. */
export function lancer(script, args, env = {}) {
  const r = spawnSync(process.execPath, [join(SCRIPTS, script), ...args], { encoding: 'utf8', env: { ...process.env, ...env }, timeout: 120000 });
  return { code: r.status, sortie: r.stdout, erreurs: r.stderr };
}

/** Scan puis règles (référentiel de test) d'un dépôt dans un nouveau dossier d'audit. Renvoie {audit, scan, regles}. */
export function auditer(depot, options = [], audit = join(temporaire(), '.audit')) {
  const scan = lancer('scanner.mjs', ['--depot', depot, '--audit', audit, ...options]);
  if (scan.code !== 0) return { audit, scan, regles: null };
  const regles = lancer('regles.mjs', ['--audit', audit, '--referentiel', REFERENTIEL]);
  return { audit, scan, regles };
}

export const lireJson = (chemin) => JSON.parse(readFileSync(chemin, 'utf8'));

/** Tous les fichiers d'un dossier, récursivement. */
export function tousLesFichiers(dossier) {
  return readdirSync(dossier).sort().flatMap((nom) => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory() ? tousLesFichiers(chemin) : [chemin];
  });
}

/** Résultat d'une règle dans code/regles.json. */
export const regle = (regles, id) => regles.regles.find((r) => r.id === id);

/** [fichier, ligne] des preuves. */
export const positions = (preuves) => preuves.map((p) => [p.fichier, p.ligne]);

/** Preuve du mode web avec ses ancres (contrats, section 5). */
export function preuveWeb(n, ancres, valeur = null) {
  return {
    page: 'P001', vue: 'desktop', e: `e${n}`, selecteur: null, valeur, capture: null,
    ancres: { balise: 'div', classes: '', data: {}, texte: '', declaration: null, ...ancres },
  };
}

/** web/regles.json simulé et scellé, une règle par liste de preuves. */
export function webRegles(sceller, parRegle) {
  const regles = Object.entries(parRegle).map(([id, preuves]) => sceller({
    id, statut: 'ecart', gravite: 'mineur', valeur: preuves.length, seuilApplique: null,
    portee: { pages: 1, pagesTotal: 1, occurrences: preuves.length }, preuves, preuvesTotal: preuves.length,
  }));
  return sceller({ version: 1, mode: 'web', referentiel: '00000000', regles });
}
