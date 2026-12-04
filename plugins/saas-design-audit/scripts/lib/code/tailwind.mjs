// saas-design-audit, mode code : analyse d'une classe Tailwind (3 et 4).
// Variantes retirées (`hover:`, `dark:`, `md:`, `data-[…]:`, `[&>svg]:`), `!` retiré, `-` négatif,
// modificateur `/50` ; puis préfixe et valeur classés en rôle, échelle, en dur ou inconnue.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hexDe, longueurPx } from './outils.mjs';

const DONNEES = join(dirname(fileURLToPath(import.meta.url)), 'donnees');
const palettes = new Map();

/** Palette et échelles par défaut de Tailwind (3 ou 4), lues une fois. */
export function palette(version) {
  const v = version === 4 ? 4 : 3;
  if (!palettes.has(v)) {
    const donnees = JSON.parse(readFileSync(join(DONNEES, `tailwind-v${v}.json`), 'utf8'));
    palettes.set(v, { ...donnees, couleursMap: new Map(Object.entries(donnees.couleurs)) });
  }
  return palettes.get(v);
}

const NEUTRES = new Set(['transparent', 'current', 'inherit', 'none', 'auto']);
const POIDS = new Set(['thin', 'extralight', 'light', 'normal', 'medium', 'semibold', 'bold', 'extrabold', 'black']);
const PREFIXES_COULEUR = /^(border-[xytrblse]|ring-offset|divide|placeholder|decoration|outline|accent|caret|stroke|border|fill|from|via|to|ring|bg)-(.+)$/;
const PREFIXES_ESPACEMENT = /^(space-[xy]|gap-[xy]|gap|p[xytrblse]?|m[xytrblse]?)-(.+)$/;
const RAYON = /^rounded(?:-(?:tl|tr|br|bl|ss|se|es|ee|t|r|b|l|s|e|x|y))?(?:-(.+))?$/;
const OMBRE = /^shadow(?:-(.+))?$/;
const SEULS = /^(flex|grid|block|inline|inline-block|inline-flex|inline-grid|hidden|contents|table|relative|absolute|fixed|sticky|static|truncate|italic|underline|uppercase|lowercase|capitalize|container|sr-only|not-sr-only|grow|shrink|border|rounded|shadow|ring|outline|transition|antialiased|group|peer|isolate|visible|invisible|collapse|resize|transform|filter|blur|ordinal|lining-nums|tabular-nums|line-through|no-underline|overline)$/;
const PREFIXES_CONNUS = /^(w|h|min-w|min-h|max-w|max-h|size|inset|inset-x|inset-y|top|right|bottom|left|start|end|z|order|col|row|basis|flex|grid-cols|grid-rows|grid-flow|col-span|row-span|col-start|col-end|items|justify|justify-items|justify-self|content|self|place-items|place-content|place-self|overflow|overflow-x|overflow-y|overscroll|object|opacity|cursor|select|pointer-events|whitespace|break|transition|duration|ease|delay|animate|translate-x|translate-y|rotate|scale|scale-x|scale-y|skew-x|skew-y|origin|font|text|leading|tracking|bg|border|ring|outline|divide|space-x|space-y|gap|gap-x|gap-y|p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|rounded|shadow|fill|stroke|from|via|to|line-clamp|aspect|list|align|underline-offset|decoration|backdrop|blur|columns|accent|caret|placeholder|scroll|snap|touch|will-change|appearance|indent|hyphens|mix-blend|bg-blend|drop-shadow|brightness|contrast|grayscale|invert|saturate|sepia|hue-rotate|table|border-collapse|border-spacing|box|float|clear|sr|visible|stroke-dasharray|data|aria|group|peer|outline-offset|ring-offset)-.+$/;

/** Découpe une classe en variantes et utilitaire (séparateur « : » hors crochets et parenthèses). */
export function separerVariantes(classe) {
  const morceaux = [];
  let profondeur = 0;
  let debut = 0;
  for (let i = 0; i < classe.length; i += 1) {
    const c = classe[i];
    if (c === '[' || c === '(') profondeur += 1;
    else if (c === ']' || c === ')') profondeur -= 1;
    else if (c === ':' && profondeur === 0) {
      morceaux.push(classe.slice(debut, i));
      debut = i + 1;
    }
  }
  morceaux.push(classe.slice(debut));
  return { variantes: morceaux.slice(0, -1), utilitaire: morceaux[morceaux.length - 1] };
}

/** Retire `/50` ou `/[0.5]` en fin de valeur (hors crochets). */
function sansModificateur(valeur) {
  const m = /^(.*?)\/(\d+|\[[^\]]+\])$/.exec(valeur);
  return m && !m[1].endsWith('[') ? m[1] : valeur;
}

const arbitraire = (valeur) => (/^\[(.+)\]$/.exec(valeur) ?? [])[1] ?? null;
const varDe = (texte) => (/var\(\s*(--[\w-]+)/.exec(texte) ?? [])[1] ?? null;

function resultat(categorie, classement, extra = {}) {
  return { categorie, classement, connue: true, ...extra };
}

/** Valeur arbitraire : rôle (var), couleur en dur, longueur en dur, ou rien. */
function classerArbitraire(contenu, categorieLongueur, ctx) {
  const sansIndice = contenu.replace(/^(color|length|family-name|number|percentage):/, '');
  const nomVar = varDe(sansIndice);
  if (nomVar) return resultat(contenu.startsWith('length:') ? categorieLongueur : 'couleur', 'role', { varNom: nomVar });
  const hex = hexDe(sansIndice);
  if (hex) return resultat('couleur', 'enDur', { hex, valeur: sansIndice });
  const px = longueurPx(sansIndice, ctx.baseRem);
  if (px !== null && categorieLongueur) return resultat(categorieLongueur, 'enDur', { px, valeur: sansIndice });
  if (categorieLongueur === 'typo' && /^[\d.]+$/.test(sansIndice)) return resultat('typo', 'enDur', { valeur: sansIndice });
  return { categorie: null, classement: null, connue: true };
}

/** Nom de couleur (après le préfixe) : palette, rôle, neutre, ou inconnu. */
function classerNomCouleur(valeur, ctx) {
  const nom = sansModificateur(valeur);
  const contenu = arbitraire(nom);
  if (contenu !== null) return classerArbitraire(contenu, null, ctx);
  if (NEUTRES.has(nom)) return { categorie: null, classement: null, connue: true };
  if (ctx.couleursRole.has(nom)) return resultat('couleur', 'role', { varNom: ctx.couleursRole.get(nom) ?? null, nom });
  const hex = ctx.palette.couleursMap.get(nom);
  if (hex) return resultat('couleur', 'echelle', { hex, nom });
  return null;
}

function analyserRayon(m, ctx) {
  const taille = m[1] ?? '';
  const contenu = arbitraire(taille);
  if (contenu !== null) return classerArbitraire(contenu, 'rayon', ctx);
  if (ctx.rayonsRole.has(taille)) return resultat('rayon', 'role', { cle: taille, varNom: ctx.rayonsRole.get(taille) ?? null });
  if (ctx.palette.rayons.includes(taille)) return resultat('rayon', 'echelle', { cle: taille });
  return { categorie: null, classement: null, connue: false };
}

function analyserOmbre(m, ctx) {
  const valeur = m[1] ?? '';
  const contenu = arbitraire(valeur);
  if (contenu !== null) {
    const hex = hexDe(contenu);
    if (hex) return resultat('couleur', 'enDur', { hex, valeur: contenu });
    return varDe(contenu) ? resultat('ombre', 'role') : resultat('ombre', 'enDur', { valeur: contenu });
  }
  if (ctx.ombresRole.has(valeur)) return resultat('ombre', 'role');
  if (ctx.palette.ombres.includes(valeur)) return valeur === 'none' ? { categorie: null, classement: null, connue: true } : resultat('ombre', 'echelle');
  return classerNomCouleur(valeur, ctx) ?? { categorie: null, classement: null, connue: false };
}

function analyserTexte(valeur, ctx) {
  const contenu = arbitraire(valeur);
  if (contenu !== null) return classerArbitraire(contenu, 'typo', ctx);
  if (ctx.taillesRole.has(valeur)) return resultat('typo', 'role');
  if (ctx.palette.tailles.includes(valeur)) return resultat('typo', 'echelle');
  return classerNomCouleur(valeur, ctx) ?? { categorie: null, classement: null, connue: true };
}

function analyserTypo(prefixe, valeur, ctx) {
  const contenu = arbitraire(valeur);
  if (prefixe === 'font') {
    if (contenu !== null) return /^\d+$/.test(contenu) ? { categorie: null, classement: null, connue: true } : resultat('typo', 'enDur', { police: true, valeur: contenu });
    if (POIDS.has(valeur)) return { categorie: null, classement: null, connue: true };
    if (ctx.policesRole.has(valeur)) return resultat('typo', 'role', { police: true });
    if (ctx.palette.polices.includes(valeur)) return resultat('typo', 'echelle', { police: true });
    return { categorie: null, classement: null, connue: false };
  }
  if (contenu !== null) return classerArbitraire(contenu, 'typo', ctx);
  const liste = prefixe === 'leading' ? ctx.palette.interlignes : ctx.palette.approches;
  return liste.includes(valeur) ? resultat('typo', 'echelle') : { categorie: null, classement: null, connue: false };
}

function analyserEspacement(valeur, ctx) {
  const contenu = arbitraire(valeur);
  if (contenu !== null) return classerArbitraire(contenu, 'espacement', ctx);
  if (valeur === 'auto' || /^(reverse|x-reverse|y-reverse)$/.test(valeur)) return { categorie: null, classement: null, connue: true };
  if (ctx.espacementsRole.has(valeur)) return resultat('espacement', 'role');
  const libre = ctx.palette.espacementLibre && /^\d+(\.\d+)?$/.test(valeur) && (Number(valeur) * 4) % 1 === 0;
  if (ctx.palette.espacements.includes(valeur) || libre) return resultat('espacement', 'echelle');
  return { categorie: null, classement: null, connue: false };
}

/** Classe un utilitaire (sans variantes, `!` ni signe). */
function analyserUtilitaire(u, ctx) {
  const rayon = RAYON.exec(u);
  if (rayon) return analyserRayon(rayon, ctx);
  const ombre = OMBRE.exec(u);
  if (ombre) return analyserOmbre(ombre, ctx);
  if (u.startsWith('text-')) return analyserTexte(u.slice(5), ctx);
  const typo = /^(font|leading|tracking)-(.+)$/.exec(u);
  if (typo) return analyserTypo(typo[1], typo[2], ctx);
  const esp = PREFIXES_ESPACEMENT.exec(u);
  if (esp) return analyserEspacement(esp[2], ctx);
  const coul = PREFIXES_COULEUR.exec(u);
  if (coul) return classerNomCouleur(coul[2], ctx) ?? { categorie: null, classement: null, connue: true };
  return { categorie: null, classement: null, connue: SEULS.test(u) || PREFIXES_CONNUS.test(u) };
}

/** Préfixe d'utilitaire (`bg`, `text`, `rounded`…), pour comparer avec une variante `dark:`. */
export function prefixeDe(utilitaire) {
  const m = PREFIXES_COULEUR.exec(utilitaire) ?? PREFIXES_ESPACEMENT.exec(utilitaire);
  if (m) return m[1];
  return utilitaire.split('-')[0];
}

/**
 * Analyse une classe. ctx : contexteTailwind().
 * Renvoie {classe, variantes, utilitaire, prefixe, categorie, classement, connue, hex?, px?, varNom?}.
 */
export function analyserClasse(classe, ctx) {
  const { variantes, utilitaire: brut } = separerVariantes(classe);
  const utilitaire = brut.replace(/^!|!$/g, '').replace(/^-(?=[a-z])/, '');
  const analyse = utilitaire ? analyserUtilitaire(utilitaire, ctx) : { categorie: null, classement: null, connue: false };
  return { classe, variantes, utilitaire, prefixe: prefixeDe(utilitaire), ...analyse };
}

/**
 * Contexte d'analyse : version, palette, noms définis par le projet (config ou @theme).
 * roles : {couleurs: Map nom -> var|null, rayons: Map, polices: Set, tailles: Set, espacements: Set, ombres: Set}
 */
export function contexteTailwind(version, roles = {}, baseRem = 16) {
  return {
    version,
    baseRem,
    palette: palette(version),
    couleursRole: roles.couleurs ?? new Map(),
    rayonsRole: roles.rayons ?? new Map(),
    policesRole: roles.polices ?? new Set(),
    taillesRole: roles.tailles ?? new Set(),
    espacementsRole: roles.espacements ?? new Set(),
    ombresRole: roles.ombres ?? new Set(),
  };
}

/** Vrai si chaque mot du texte (2 au moins) se lit comme une classe Tailwind connue. */
export function ressembleAClasses(texte, ctx) {
  const mots = texte.trim().split(/\s+/);
  if (mots.length < 2 || mots.some((m) => !/^[!-]?[\w[\]:/.#%&>*=()'",-]+$/.test(m))) return false;
  return mots.every((m) => analyserClasse(m, ctx).connue);
}
