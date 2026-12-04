// saas-design-audit, mode code : lecture de tailwind.config.* sans l'exécuter.
// Le fichier est lu comme du texte : seuls les objets littéraux sont compris. Un thème calculé
// par une fonction est marqué `configNonLue` et les valeurs par défaut de Tailwind s'appliquent.

import { decouperJs } from './decoupe-js.mjs';
import { lireObjet } from './objet-js.mjs';
import { comparerOctets } from './outils.mjs';

const CLES_THEME = ['colors', 'borderRadius', 'fontFamily', 'fontSize', 'spacing', 'boxShadow'];

/** Aplatis un objet de couleurs : primary.DEFAULT -> primary, primary.foreground -> primary-foreground. */
function aplatir(entrees, prefixe = []) {
  return entrees.flatMap((e) => {
    const chemin = e.cle === 'DEFAULT' ? prefixe : [...prefixe, e.cle];
    if (e.valeur.type === 'objet') return aplatir(e.valeur.entrees, chemin);
    return [{ nom: chemin.join('-'), debut: e.debut, texte: e.valeur.texte ?? null }];
  });
}

const varDe = (texte) => (/var\(\s*(--[\w-]+)/.exec(texte ?? '') ?? [])[1] ?? null;

/** Entrées d'une clé du thème, dans `theme` et `theme.extend`. */
function entreesTheme(theme, cle) {
  const directes = theme.entrees.filter((e) => e.cle === cle && e.valeur.type === 'objet');
  const extend = theme.entrees.find((e) => e.cle === 'extend' && e.valeur.type === 'objet');
  const etendues = extend ? extend.valeur.entrees.filter((e) => e.cle === cle && e.valeur.type === 'objet') : [];
  return [...directes, ...etendues].flatMap((e) => aplatir(e.valeur.entrees));
}

/** Config produite par du code (fonction, require, preset) : ses valeurs ne se lisent pas comme du texte. */
const CONFIG_CALCULEE = /\bmodule\.exports\s*=\s*(\(|require\b)|export\s+default\s+(async\s+)?function|\bpresets\s*:/;

/**
 * Lit une config Tailwind. Renvoie {lue, darkMode, entrees: {colors: [{nom, debut, texte, varNom}], …}, configNonLue}.
 */
export function lireConfigTailwind(source) {
  const decoupe = decouperJs(source, { jsx: false });
  const chaines = new Map(decoupe.chaines.map((c) => [c.debut, c]));
  const structure = decoupe.structure;
  const darkMode = /\bdarkMode\s*:/.test(structure);
  const m = /\btheme\s*:\s*/.exec(structure);
  const vide = Object.fromEntries(CLES_THEME.map((k) => [k, []]));
  if (!m) return { lue: true, darkMode, entrees: vide, configNonLue: CONFIG_CALCULEE.test(structure) };
  const debutObjet = m.index + m[0].length;
  if (structure[debutObjet] !== '{') return { lue: false, darkMode, entrees: vide, configNonLue: true };
  const theme = lireObjet(structure, chaines, debutObjet);
  const entrees = Object.fromEntries(CLES_THEME.map((cle) => [cle, entreesTheme(theme, cle)
    .map((e) => ({ ...e, varNom: varDe(e.texte) }))
    .sort((a, b) => comparerOctets(a.nom, b.nom))]));
  return { lue: true, darkMode, entrees, configNonLue: false };
}

/** Noms définis par le projet dans un bloc @theme (Tailwind 4) : `--color-primary` -> couleur `primary`. */
export function rolesDepuisTheme(definitions, couleursPalette) {
  const roles = { couleurs: new Map(), rayons: new Map(), polices: new Set(), tailles: new Set(), espacements: new Set(), ombres: new Set() };
  for (const d of definitions.filter((x) => x.theme)) {
    const m = /^--(color|radius|font|text|spacing|shadow)-([\w-]+)$/.exec(d.nom);
    if (!m || m[2].includes('--')) continue;
    const [, sorte, nom] = m;
    if (sorte === 'color' && !couleursPalette.has(nom)) roles.couleurs.set(nom, varDe(d.valeur) ?? d.nom);
    else if (sorte === 'radius') roles.rayons.set(nom, varDe(d.valeur) ?? d.nom);
    else if (sorte === 'font') roles.polices.add(nom);
    else if (sorte === 'text') roles.tailles.add(nom);
    else if (sorte === 'spacing') roles.espacements.add(nom);
    else if (sorte === 'shadow') roles.ombres.add(nom);
  }
  return roles;
}

/** Rôles venant de la config (v3) : noms de couleurs, clés de rayon, de police, etc. */
export function rolesDepuisConfig(config) {
  const e = config.entrees;
  return {
    couleurs: new Map(e.colors.map((x) => [x.nom, x.varNom])),
    rayons: new Map(e.borderRadius.map((x) => [x.nom, x.varNom])),
    polices: new Set(e.fontFamily.map((x) => x.nom)),
    tailles: new Set(e.fontSize.map((x) => x.nom)),
    espacements: new Set(e.spacing.map((x) => x.nom)),
    ombres: new Set(e.boxShadow.map((x) => x.nom)),
  };
}

/** Fusionne deux jeux de rôles (config et @theme). */
export function fusionnerRoles(a, b) {
  return {
    couleurs: new Map([...a.couleurs, ...b.couleurs]),
    rayons: new Map([...a.rayons, ...b.rayons]),
    polices: new Set([...a.polices, ...b.polices]),
    tailles: new Set([...a.tailles, ...b.tailles]),
    espacements: new Set([...a.espacements, ...b.espacements]),
    ombres: new Set([...a.ombres, ...b.ombres]),
  };
}
