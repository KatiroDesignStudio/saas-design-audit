// saas-design-audit, mode code : interprétation des déclarations CSS et des objets de style.
// Catégorie (couleur, typo, espacement, rayon, ombre) et classement (rôle, en dur) d'une valeur ;
// définitions de tokens ; règles de focus, de police et de bouton.

import { join } from 'node:path';
import { RACINE_PLUGIN } from '../commun.mjs';
import { lexiquesDuPlugin, motifPolicesExclues } from '../../web/lexiques.mjs';
import { hexDe, longueurPx } from './outils.mjs';

const PROP_COULEUR = /^(color|background-color|border(-(top|right|bottom|left|block|inline)(-(start|end))?)?-color|outline-color|fill|stroke|caret-color|accent-color|text-decoration-color|column-rule-color|stop-color|flood-color)$/;
const PROP_COULEUR_RACCOURCI = /^(background|border|border-(top|right|bottom|left|block|inline)|outline|text-decoration|column-rule)$/;
const PROP_TYPO = /^(font-size|line-height|letter-spacing|font-family|font)$/;
const PROP_ESPACEMENT = /^((margin|padding)(-(top|right|bottom|left|block|inline)(-(start|end))?)?|gap|row-gap|column-gap)$/;
const PROP_RAYON = /^border(-(top|bottom)-(left|right)|-(start|end)-(start|end))?-radius$/;
const PROP_OMBRE = /^(box-shadow|text-shadow)$/;
const NEUTRE = /^\s*(inherit|initial|unset|revert|revert-layer|none|auto|0|transparent|currentcolor|normal)\s*$/i;
const JETONS_COULEUR = /#[0-9a-fA-F]{3,8}\b|(?:rgba?|hsla?|oklch|oklab|hwb)\([^)]*\)|\b[a-zA-Z]+\b/g;
/** Polices à chasse fixe et d'icônes (lexique polices-exclues, le même que pour l'inventaire du mode web). */
export const POLICE_EXCLUE = motifPolicesExclues(lexiquesDuPlugin(join(RACINE_PLUGIN, 'referentiel')));
const SELECTEUR_BOUTON = /(^|[\s,>+~(])button\b|\[class\*=["']?btn|\.btn\b|\.button\b/;

/** Catégorie d'une propriété CSS (en kebab-case). */
export function categorieDe(propriete) {
  const p = propriete.toLowerCase();
  if (PROP_COULEUR.test(p) || PROP_COULEUR_RACCOURCI.test(p)) return 'couleur';
  if (PROP_TYPO.test(p)) return 'typo';
  if (PROP_ESPACEMENT.test(p)) return 'espacement';
  if (PROP_RAYON.test(p)) return 'rayon';
  if (PROP_OMBRE.test(p)) return 'ombre';
  return null;
}

/** Première couleur littérale d'une valeur (hex, fonction, nom), ou null. */
export function premiereCouleur(valeur) {
  for (const m of valeur.matchAll(JETONS_COULEUR)) {
    const hex = hexDe(m[0]);
    if (hex) return hex;
  }
  return null;
}

export const varsDe = (texte) => [...String(texte).matchAll(/var\(\s*(--[\w-]+)\s*(,)?/g)].map((m) => ({ nom: m[1], repli: Boolean(m[2]) }));

/**
 * Classe une valeur littérale d'une propriété : {categorie, classement, hex?, px?, varNom?} ou null.
 * nombre : valeur numérique d'un objet de style (React ajoute « px »).
 */
export function classerValeur(propriete, valeur, baseRem = 16, nombre = false) {
  const categorie = categorieDe(propriete);
  const texte = String(valeur ?? '').trim();
  if (!categorie || !texte || /@@/.test(texte)) return null;
  const vars = varsDe(texte);
  if (vars.length > 0) return { categorie, classement: 'role', varNom: vars[0].nom };
  if (NEUTRE.test(texte)) return null;
  if (categorie === 'couleur') {
    const hex = premiereCouleur(texte);
    return hex ? { categorie, classement: 'enDur', hex } : null;
  }
  const police = propriete === 'font-family' || propriete === 'font';
  if (categorie === 'typo' && police) return { categorie, classement: 'enDur', police: true };
  const premier = texte.split(/\s+/)[0];
  const px = nombre ? Number.parseFloat(premier) : longueurPx(premier, baseRem);
  if (categorie !== 'ombre' && texte.split(/\s+/).every((m) => m === '0' || m === 'auto')) return null;
  if (categorie === 'typo' && !/\d/.test(texte)) return null;
  return { categorie, classement: 'enDur', ...(px !== null && !Number.isNaN(px) ? { px } : {}) };
}

/** Catégorie d'un token d'après sa valeur et son nom. */
export function categorieToken(nom, valeur) {
  if (hexDe(valeur)) return 'couleur';
  if (/radius|rounded|rayon|arrondi/i.test(nom)) return 'rayon';
  if (/font|police|family/i.test(nom) && !/size|weight|taille|graisse/i.test(nom)) return 'police';
  if (/spac|gap|espace|marge|margin|padding/i.test(nom)) return 'espacement';
  if (/shadow|ombre/i.test(nom)) return 'ombre';
  if (/text|size|taille|leading|line-height/i.test(nom)) return 'typo';
  return 'autre';
}

/** Vrai si la déclaration définit un token (`--x`, `$x` Sass, `@x` Less). */
export const estDefinition = (propriete) => /^(--|\$|@)/.test(propriete);

/** Sites de focus et `outline: none` sans remplaçant, par bloc CSS. */
export function focusCss(declarations, blocs, ligneDe) {
  const parBloc = new Map();
  for (const d of declarations) {
    if (!parBloc.has(d.bloc)) parBloc.set(d.bloc, []);
    parBloc.get(d.bloc).push(d);
  }
  const sites = [];
  const sansRemplacant = [];
  for (const bloc of blocs) {
    const decls = parBloc.get(bloc) ?? [];
    if (/:focus(-visible)?\b/.test(bloc.prelude)) sites.push({ ligne: ligneDe(bloc.debut) });
    const nul = decls.find((d) => d.propriete === 'outline' && /^(none|0)$/.test(d.valeur));
    const remplacant = decls.some((d) => /^(box-shadow|border|border-color|outline-color|outline-style|outline-width)$/.test(d.propriete)
      || (d.propriete === 'outline' && !/^(none|0)$/.test(d.valeur)));
    if (nul && !remplacant) sansRemplacant.push({ ligne: ligneDe(nul.debut) });
  }
  return { sites, sansRemplacant };
}

/** Sites de police : déclarations littérales, tokens de police, @font-face. */
export function policesCss(declarations, blocs, ligneDe) {
  const sites = [];
  for (const d of declarations) {
    const definitionPolice = estDefinition(d.propriete) && /font|police/i.test(d.propriete) && !/size|weight|taille/i.test(d.propriete);
    if (definitionPolice && !POLICE_EXCLUE.test(`${d.propriete} ${d.valeur}`)) sites.push({ ligne: ligneDe(d.debut), sorte: 'token' });
    else if (d.propriete === 'font-family' && !/var\(/.test(d.valeur) && !POLICE_EXCLUE.test(d.valeur) && !/^(inherit|initial|unset)$/.test(d.valeur)) {
      if (!d.bloc || !/^@font-face/.test(d.bloc.prelude)) sites.push({ ligne: ligneDe(d.debut), sorte: 'declaration' });
    }
  }
  for (const b of blocs) if (/^@font-face/.test(b.prelude)) sites.push({ ligne: ligneDe(b.debut), sorte: 'font-face' });
  return sites;
}

/** Règles CSS sur un bouton qui fixent un arrondi. */
export function reglesBouton(declarations, ligneDe) {
  return declarations
    .filter((d) => d.bloc && SELECTEUR_BOUTON.test(d.bloc.prelude) && PROP_RAYON.test(d.propriete))
    .map((d) => ({ ligne: ligneDe(d.debut) }));
}
