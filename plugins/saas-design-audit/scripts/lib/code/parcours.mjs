// saas-design-audit, mode code : parcours du dépôt (liste des fichiers lus, exclusions, tailles).
// Tout se lit comme du texte ; rien n'est exécuté. Liens symboliques non suivis.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { estIgnore, lireGitignore } from './gitignore.mjs';
import { comparerOctets } from './outils.mjs';

export const TOUJOURS_IGNORES = new Set([
  'node_modules', '.git', 'dist', 'build', 'out', '.next', '.nuxt', '.svelte-kit', '.output', '.vercel',
  '.netlify', '.turbo', '.cache', 'coverage', 'storybook-static', 'vendor', '.audit', 'essais',
]);
export const EXT_SOURCE = new Set([
  '.css', '.scss', '.sass', '.less', '.pcss', '.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.vue', '.svelte', '.astro', '.html',
]);
export const TAILLE_MAX = 512 * 1024;
export const FICHIERS_MAX = 20000;

const JSON_LUS = /^(package|components|tsconfig(\.[\w-]+)?|jsconfig)\.json$/;
const ENV_EXEMPLE = /\.(example|sample|template)$/;
const SEGMENTS_TESTS = new Set(['__tests__', 'e2e', 'cypress', 'playwright', 'demo', 'examples', '__mocks__']);

const extension = (nom) => (nom.includes('.') ? nom.slice(nom.lastIndexOf('.')) : '');

/** Sorte d'un fichier d'après son chemin, ou null s'il n'est pas lu du tout. */
export function sorteDe(chemin) {
  const nom = chemin.slice(chemin.lastIndexOf('/') + 1);
  if (nom.startsWith('.env')) return ENV_EXEMPLE.test(nom) ? null : 'env';
  if (/(^|\/)supabase\/migrations\/[^/]+\.sql$/.test(chemin)) return 'sql';
  if (JSON_LUS.test(nom)) return 'config-json';
  if (nom.endsWith('.json') && /(^|\/)(locales|i18n|lang|messages)\//.test(chemin)) return 'locale';
  if (!EXT_SOURCE.has(extension(nom))) return null;
  const segments = chemin.split('/');
  if (/\.(test|spec|stories|story)\.[^.]+$/.test(nom) || segments.some((s) => SEGMENTS_TESTS.has(s))) return 'test';
  return 'source';
}

/** Motif d'exclusion d'un fichier source lu, ou null s'il est retenu. */
function motifExclusion(chemin, contenu, octets) {
  if (octets.subarray(0, 8192).includes(0)) return 'binaire';
  if (chemin.endsWith('.d.ts')) return 'genere';
  const debut = contenu.split('\n', 5).join('\n');
  if (/@generated|auto-generated/i.test(debut)) return 'genere';
  if (/\.min\.[^.]+$/.test(chemin)) return 'minifie';
  const lignes = contenu.split('\n').length;
  if (contenu.length / lignes > 500) return 'minifie';
  return null;
}

/** Vrai si le dossier doit être parcouru : ancêtre d'une racine ou dans une racine. */
function dossierUtile(chemin, racines) {
  if (racines.includes('.')) return true;
  return racines.some((r) => r === chemin || r.startsWith(`${chemin}/`) || chemin.startsWith(`${r}/`));
}

function dansRacines(chemin, racines) {
  return racines.includes('.') || racines.some((r) => chemin.startsWith(`${r}/`));
}

/** Lit le .gitignore d'un dossier s'il existe et l'ajoute à la pile. */
function pileAvecGitignore(depot, dossier, pile) {
  const chemin = join(depot, dossier, '.gitignore');
  if (!existsSync(chemin)) return pile;
  return [...pile, lireGitignore(readFileSync(chemin, 'utf8'), dossier)];
}

/** Fins de ligne CRLF ramenées à LF, avant toute empreinte ou mesure de ligne. */
export function normaliserFinsDeLigne(texte) {
  return texte.replace(/\r\n/g, '\n');
}

/** Lit un fichier retenu ; renvoie l'entrée ou l'exclusion. */
function lireFichier(depot, chemin, sorte) {
  const absolu = join(depot, chemin);
  const taille = statSync(absolu).size;
  if (taille > TAILLE_MAX) return { exclusion: 'taille' };
  const octets = readFileSync(absolu);
  const contenu = normaliserFinsDeLigne(octets.toString('utf8'));
  if (sorte === 'source' || sorte === 'test') {
    const motif = motifExclusion(chemin, contenu, octets);
    if (motif) return { exclusion: motif };
  }
  return { fichier: { chemin, sorte, taille, contenu } };
}

/**
 * Parcourt le dépôt. racines : dossiers relatifs à lire ('.' pour tout).
 * Renvoie {fichiers: [{chemin, sorte, taille, contenu}], ignores: {taille, minifie, genere, binaire}, tropGros}.
 */
export function parcourir(depot, racines = ['.']) {
  const fichiers = [];
  const ignores = { taille: 0, minifie: 0, genere: 0, binaire: 0 };
  const aVisiter = [{ dossier: '', pile: [] }];
  while (aVisiter.length > 0) {
    const { dossier, pile: pileParent } = aVisiter.pop();
    const pile = pileAvecGitignore(depot, dossier, pileParent);
    const entrees = readdirSync(join(depot, dossier), { withFileTypes: true })
      .map((e) => ({ nom: e.name, dossier: e.isDirectory(), fichier: e.isFile() }))
      .sort((a, b) => comparerOctets(a.nom, b.nom));
    const sousDossiers = [];
    for (const entree of entrees) {
      const chemin = dossier ? `${dossier}/${entree.nom}` : entree.nom;
      if (entree.dossier) {
        if (!TOUJOURS_IGNORES.has(entree.nom) && dossierUtile(chemin, racines) && !estIgnore(chemin, true, pile)) {
          sousDossiers.push({ dossier: chemin, pile });
        }
        continue;
      }
      if (!entree.fichier || !dansRacines(chemin, racines) || estIgnore(chemin, false, pile)) continue;
      const sorte = sorteDe(chemin);
      if (!sorte) continue;
      const lu = lireFichier(depot, chemin, sorte);
      if (lu.exclusion) ignores[lu.exclusion] += 1;
      else fichiers.push(lu.fichier);
      if (fichiers.length > FICHIERS_MAX) return { fichiers: [], ignores, tropGros: true };
    }
    aVisiter.push(...sousDossiers.reverse());
  }
  return { fichiers: fichiers.sort((a, b) => comparerOctets(a.chemin, b.chemin)), ignores, tropGros: false };
}

/** Lit les .gitignore de la racine (pour l'alerte .env sans git). */
export function gitignoreRacine(depot) {
  return pileAvecGitignore(depot, '', []);
}
