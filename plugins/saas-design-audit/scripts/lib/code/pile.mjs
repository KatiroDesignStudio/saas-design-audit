// saas-design-audit, mode code : détection de la pile technique, chaque élément avec sa preuve.
// À partir des package.json (racine et front fusionnés) et de fichiers témoins.

import { existsSync } from 'node:fs';
import { join } from 'node:path';

const CADRICIELS = [
  ['next', 'next'], ['nuxt', 'nuxt'], ['@sveltejs/kit', 'sveltekit'], ['astro', 'astro'], ['@remix-run/react', 'remix'],
  ['@angular/core', 'angular'], ['react', 'react'], ['vue', 'vue'], ['svelte', 'svelte'],
];
const CSS_IN_JS = ['styled-components', '@emotion/react', '@emotion/styled', '@stitches/react', '@vanilla-extract/css'];
const BIBLIOTHEQUES = ['@mui/material', '@chakra-ui/react', 'antd', 'bootstrap', '@mantine/core'];
const COMPLETS = new Set(['react', 'next', 'remix', 'vue', 'nuxt', 'svelte', 'sveltekit', 'html-css']);
const PARTIELS = new Set(['angular', 'astro']);

const sections = ['dependencies', 'devDependencies', 'peerDependencies'];

/** Cherche un paquet dans les package.json ; renvoie la preuve {fichier, cle, version} ou null. */
function trouver(paquets, nom) {
  for (const { chemin, contenu } of paquets) {
    for (const section of sections) {
      if (contenu?.[section]?.[nom] !== undefined) return { fichier: chemin, cle: `${section}.${nom}`, version: String(contenu[section][nom]) };
    }
  }
  return null;
}

const majeure = (version) => Number((/(\d+)/.exec(version ?? '') ?? [])[1] ?? Number.NaN);

function versionTailwind(paquets, fichiers) {
  const dep = trouver(paquets, 'tailwindcss');
  if (dep && !Number.isNaN(majeure(dep.version))) return { version: majeure(dep.version) >= 4 ? 4 : 3, preuve: dep };
  const css = fichiers.find((f) => /\.(css|scss|pcss)$/.test(f.chemin) && /@import\s+["']tailwindcss["']|@theme\b/.test(f.contenu));
  if (css) return { version: 4, preuve: { fichier: css.chemin, cle: '@import "tailwindcss"' } };
  const v3 = fichiers.find((f) => /\.(css|scss|pcss)$/.test(f.chemin) && /@tailwind\s+(base|utilities)/.test(f.contenu));
  if (v3 || dep) return { version: 3, preuve: dep ?? { fichier: v3.chemin, cle: '@tailwind' } };
  return null;
}

function shadcn(fichiers) {
  const config = fichiers.find((f) => /(^|\/)components\.json$/.test(f.chemin));
  if (!config) return null;
  try {
    const ui = JSON.parse(config.contenu)?.aliases?.ui ?? null;
    return { fichier: config.chemin, ui };
  } catch {
    return { fichier: config.chemin, ui: null };
  }
}

function generateur(paquets, depot) {
  const lovable = trouver(paquets, 'lovable-tagger');
  if (lovable) return { nom: 'lovable', preuve: lovable };
  if (existsSync(join(depot, '.bolt'))) return { nom: 'bolt', preuve: { fichier: '.bolt/', cle: 'dossier' } };
  return { nom: 'indetermine', preuve: null };
}

function cadriciel(paquets, fichiers) {
  for (const [paquet, nom] of CADRICIELS) {
    const preuve = trouver(paquets, paquet);
    if (preuve) return { nom, preuve };
  }
  const html = fichiers.find((f) => f.chemin.endsWith('.html'));
  return html ? { nom: 'html-css', preuve: { fichier: html.chemin, cle: 'html' } } : { nom: 'inconnu', preuve: null };
}

/**
 * Pile technique. paquets : [{chemin, contenu (objet package.json)}] ; fichiers : fichiers lus.
 */
export function detecterPile(paquets, fichiers, depot) {
  const cad = cadriciel(paquets, fichiers);
  const tw = versionTailwind(paquets, fichiers);
  const ui = shadcn(fichiers);
  const gen = generateur(paquets, depot);
  const cssInJs = CSS_IN_JS.map((n) => trouver(paquets, n)).filter(Boolean);
  const bibliotheques = BIBLIOTHEQUES.map((n) => trouver(paquets, n)).filter(Boolean);
  const supabase = trouver(paquets, '@supabase/supabase-js');
  const nextThemes = trouver(paquets, 'next-themes');
  const preuves = [cad.preuve, tw?.preuve, ui ? { fichier: ui.fichier, cle: 'aliases.ui' } : null, gen.preuve, ...cssInJs, ...bibliotheques, supabase]
    .filter(Boolean).map(({ fichier, cle }) => ({ fichier, cle }));
  const partiel = PARTIELS.has(cad.nom) || cssInJs.length > 0 || bibliotheques.length > 0;
  return {
    cadriciel: cad.nom,
    tailwind: tw?.version ?? null,
    shadcn: Boolean(ui),
    uiAlias: ui?.ui ?? null,
    cssInJs: cssInJs.map((p) => p.cle.split('.').slice(1).join('.')),
    bibliotheques: bibliotheques.map((p) => p.cle.split('.').slice(1).join('.')),
    cssModules: fichiers.some((f) => /\.module\.(css|scss|sass|less)$/.test(f.chemin)),
    sass: fichiers.some((f) => /\.(scss|sass)$/.test(f.chemin)),
    supabase: Boolean(supabase) || fichiers.some((f) => f.sorte === 'sql'),
    nextThemes: Boolean(nextThemes),
    generateur: gen.nom,
    couverture: !COMPLETS.has(cad.nom) && !PARTIELS.has(cad.nom) ? 'non-pris-en-charge' : partiel ? 'partiel' : 'complet',
    preuves,
  };
}
