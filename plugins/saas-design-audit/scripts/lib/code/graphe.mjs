// saas-design-audit, mode code : graphe d'imports et fichiers atteints depuis un point d'entrée.
// Imports lus comme du texte ; résolution par chemins relatifs, alias de tsconfig et de vite.config,
// `@/` vers `src/` par défaut, paquets du dépôt. Import non résolu : paquet externe, ignoré.

import { posix } from 'node:path';
import { decouperJs } from './decoupe-js.mjs';
import { comparerOctets } from './outils.mjs';

const EXTENSIONS = ['', '.tsx', '.ts', '.jsx', '.js', '.mjs', '.cjs', '.vue', '.svelte', '.astro', '.css', '.scss', '.sass', '.less', '.pcss'];
const ROUTAGE_PAR_FICHIER = new Set(['next', 'nuxt', 'sveltekit', 'astro', 'remix']);
const DOSSIERS_ROUTES = ['app/', 'pages/', 'src/app/', 'src/pages/', 'src/routes/', 'layouts/', 'components/'];

const joindre = (...morceaux) => posix.normalize(posix.join(...morceaux)).replace(/^\.\//, '');
const dansFront = (front, chemin) => (front === '.' ? chemin : `${front}/${chemin}`);

/** JSON avec commentaires et virgules finales (tsconfig). */
function lireJsonSouple(texte) {
  const decoupe = decouperJs(texte, { jsx: false });
  const sansCommentaires = decoupe.masque.replace(/,(\s*[}\]])/g, '$1');
  try {
    return JSON.parse(sansCommentaires);
  } catch {
    return null;
  }
}

/** Alias déclarés : tsconfig (paths), vite.config (`'@': resolve(…, './src')`), `@/` par défaut. */
export function lireAlias(fichiers, front) {
  const alias = [];
  for (const f of fichiers) {
    const dossier = posix.dirname(f.chemin);
    if (/(^|\/)(tsconfig(\.[\w-]+)?|jsconfig)\.json$/.test(f.chemin)) {
      const options = lireJsonSouple(f.contenu)?.compilerOptions ?? {};
      const base = joindre(dossier, options.baseUrl ?? '.');
      for (const [motif, cibles] of Object.entries(options.paths ?? {})) {
        if (Array.isArray(cibles) && cibles[0]) alias.push({ motif: motif.replace(/\*$/, ''), cible: joindre(base, cibles[0].replace(/\*$/, '')) });
      }
    }
    if (/(^|\/)vite\.config\.[mc]?[jt]s$/.test(f.chemin)) {
      for (const m of f.contenu.matchAll(/['"]?(@[\w/-]*|~)['"]?\s*:\s*(?:path\.)?(?:resolve|join)\([^)]*?['"]\.?\/?([\w./-]+)['"]\s*\)/g)) {
        alias.push({ motif: m[1].endsWith('/') ? m[1] : `${m[1]}/`, cible: joindre(dossier, m[2]) });
      }
    }
  }
  alias.push({ motif: '@/', cible: dansFront(front, 'src') }, { motif: '~/', cible: dansFront(front, 'src') });
  return alias;
}

function essayer(base, connus) {
  for (const ext of EXTENSIONS) if (connus.has(base + ext)) return base + ext;
  for (const ext of EXTENSIONS.slice(1)) if (connus.has(`${base}/index${ext}`)) return `${base}/index${ext}`;
  return null;
}

/** Résout un import vers un fichier lu, ou null (paquet externe). */
export function resoudre(specifier, depuis, contexte) {
  const spec = specifier.split(/[?#]/)[0];
  if (!spec || /^(https?:|data:|\/\/)/.test(spec)) return null;
  const dossier = posix.dirname(depuis);
  if (spec.startsWith('./') || spec.startsWith('../')) return essayer(joindre(dossier, spec), contexte.connus);
  if (spec.startsWith('/')) return essayer(joindre(dossier, spec.slice(1)), contexte.connus) ?? essayer(joindre(contexte.front, spec.slice(1)), contexte.connus);
  // En HTML et en CSS, un chemin nu (`css/base.css`) est relatif au fichier, pas un paquet.
  const implicite = /\.(html?|css|scss|sass|less)$/.test(depuis) ? essayer(joindre(dossier, spec), contexte.connus) : null;
  if (implicite) return implicite;
  for (const a of contexte.alias) {
    if (spec === a.motif.replace(/\/$/, '') || spec.startsWith(a.motif)) {
      const trouve = essayer(joindre(a.cible, spec.slice(a.motif.length)), contexte.connus);
      if (trouve) return trouve;
    }
  }
  return resoudrePaquet(spec, contexte);
}

function resoudrePaquet(spec, contexte) {
  for (const [nom, paquet] of contexte.paquets) {
    if (spec !== nom && !spec.startsWith(`${nom}/`)) continue;
    const reste = spec.slice(nom.length + 1);
    if (reste) return essayer(joindre(paquet.dossier, reste), contexte.connus) ?? essayer(joindre(paquet.dossier, 'src', reste), contexte.connus);
    const principal = paquet.principal ? essayer(joindre(paquet.dossier, paquet.principal).replace(/\.(m?js|cjs)$/, ''), contexte.connus) : null;
    return principal ?? essayer(joindre(paquet.dossier, 'src/index'), contexte.connus) ?? essayer(joindre(paquet.dossier, 'index'), contexte.connus);
  }
  return null;
}

/** Points d'entrée du front. */
export function pointsEntree(chemins, front, cadriciel) {
  const relatif = (c) => (front === '.' ? c : c.startsWith(`${front}/`) ? c.slice(front.length + 1) : null);
  return chemins.filter((c) => {
    const r = relatif(c);
    if (r === null) return false;
    if (/^[^/]+\.html$/.test(r) || /^(src\/)?(main|index)\.[mc]?[jt]sx?$/.test(r)) return true;
    return ROUTAGE_PAR_FICHIER.has(cadriciel) && DOSSIERS_ROUTES.some((d) => r.startsWith(d));
  });
}

/**
 * Graphe d'imports. faits : [{chemin, imports: [{specifier}]}].
 * Renvoie {actif, entrees, atteints: Set, aretes: Map chemin -> [chemins], importeurs: Map chemin -> nombre}.
 */
export function construireGraphe(faits, contexte) {
  const aretes = new Map();
  const importeurs = new Map();
  for (const f of faits) {
    const cibles = [...new Set(f.imports.map((i) => resoudre(i.specifier, f.chemin, contexte)).filter(Boolean))].sort(comparerOctets);
    aretes.set(f.chemin, cibles);
    for (const c of cibles) importeurs.set(c, (importeurs.get(c) ?? 0) + 1);
  }
  const chemins = faits.map((f) => f.chemin);
  const entrees = pointsEntree(chemins, contexte.front, contexte.cadriciel);
  if (entrees.length === 0) return { actif: false, entrees, atteints: new Set(chemins), aretes, importeurs };
  const atteints = new Set(chemins.filter((c) => /(^|\/)tailwind\.config\.[mc]?[jt]s$/.test(c)));
  const aVoir = [...entrees];
  while (aVoir.length > 0) {
    const c = aVoir.pop();
    if (atteints.has(c) && !entrees.includes(c)) continue;
    atteints.add(c);
    for (const cible of aretes.get(c) ?? []) if (!atteints.has(cible)) aVoir.push(cible);
  }
  return { actif: true, entrees, atteints, aretes, importeurs };
}
