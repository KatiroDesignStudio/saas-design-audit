// saas-design-audit : couleurs, partagé par le mode web et le mode code.
// Lecture des couleurs CSS, composition, Lab D65, ΔE 2000 (CIEDE2000), contraste WCAG.
// Une seule implémentation : une couleur « proche » l'est pareil dans les deux modes.

/** Couleurs nommées CSS les plus courantes dans une interface (les autres sont rares). */
const NOMMEES = Object.freeze({
  black: '000000', white: 'FFFFFF', red: 'FF0000', green: '008000', blue: '0000FF', gray: '808080',
  grey: '808080', silver: 'C0C0C0', yellow: 'FFFF00', orange: 'FFA500', purple: '800080', navy: '000080',
  teal: '008080', maroon: '800000', olive: '808000', lime: '00FF00', aqua: '00FFFF', fuchsia: 'FF00FF',
  whitesmoke: 'F5F5F5', gainsboro: 'DCDCDC', lightgray: 'D3D3D3', lightgrey: 'D3D3D3', darkgray: 'A9A9A9',
  darkgrey: 'A9A9A9', dimgray: '696969', dimgrey: '696969', tomato: 'FF6347', crimson: 'DC143C',
  coral: 'FF7F50', gold: 'FFD700', indigo: '4B0082', violet: 'EE82EE', pink: 'FFC0CB', salmon: 'FA8072',
  skyblue: '87CEEB', steelblue: '4682B4', royalblue: '4169E1', dodgerblue: '1E90FF', slategray: '708090',
  slategrey: '708090', darkblue: '00008B', darkgreen: '006400', darkred: '8B0000', beige: 'F5F5DC',
  ivory: 'FFFFF0', linen: 'FAF0E6', snow: 'FFFAFA', ghostwhite: 'F8F8FF', aliceblue: 'F0F8FF',
});

const borne = (v, min, max) => Math.min(max, Math.max(min, v));
const octet = (v) => borne(Math.round(v), 0, 255);

/** {r, g, b, a} (r, g, b de 0 à 255, a de 0 à 1) vers 'RRGGBB' en majuscules (alpha ignoré). */
export function versHex({ r, g, b }) {
  return [r, g, b].map((v) => octet(v).toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** 'RRGGBB' ou '#RGB', '#RRGGBBAA'… vers {r, g, b, a}. Renvoie null si illisible. */
export function depuisHex(texte) {
  const h = String(texte).trim().replace(/^#/, '');
  if (!/^[0-9a-f]+$/i.test(h) || ![3, 4, 6, 8].includes(h.length)) return null;
  const long = h.length <= 4 ? [...h].map((c) => c + c).join('') : h;
  const lire = (i) => Number.parseInt(long.slice(i, i + 2), 16);
  return { r: lire(0), g: lire(2), b: lire(4), a: long.length === 8 ? lire(6) / 255 : 1 };
}

function lireNombre(texte, max) {
  const t = texte.trim();
  if (t.endsWith('%')) return (Number.parseFloat(t) / 100) * max;
  return Number.parseFloat(t);
}

function lireAlpha(texte) {
  if (texte === undefined) return 1;
  const t = texte.trim();
  return borne(t.endsWith('%') ? Number.parseFloat(t) / 100 : Number.parseFloat(t), 0, 1);
}

/** Composante absente (`none`, CSS Color 4) : vaut 0. */
const composante = (texte) => (texte?.trim() === 'none' ? '0' : texte);

/** Découpe les arguments d'une fonction couleur : virgules ou espaces, avec « / alpha ». */
function arguments_(interieur) {
  const [principal, alpha] = interieur.split('/');
  const morceaux = principal.includes(',') ? principal.split(',') : principal.trim().split(/\s+/);
  const valeurs = morceaux.map((m) => composante(m.trim())).filter(Boolean);
  return { valeurs: valeurs.slice(0, 3), alpha: composante(alpha ?? valeurs[3]) };
}

function hslVersRgb(h, s, l) {
  const hh = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = hh < 60 ? [c, x, 0] : hh < 120 ? [x, c, 0] : hh < 180 ? [0, c, x]
    : hh < 240 ? [0, x, c] : hh < 300 ? [x, 0, c] : [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}

function oklchVersRgb(L, C, h) {
  const rad = (h * Math.PI) / 180;
  const a = C * Math.cos(rad);
  const b = C * Math.sin(rad);
  const l_ = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  const [r, g, bb] = lin.map((v) => 255 * linVersSrgb(borne(v, 0, 1)));
  return { r, g, b: bb };
}

/**
 * Lit une couleur CSS : hex, rgb(), rgba(), hsl(), hsla(), oklch(), nom courant,
 * et le triplet nu de shadcn « 222 47% 11% » (hsl sans fonction).
 * Renvoie {r, g, b, a} ou null (transparent, currentColor, var(), couleur non lue).
 */
export function lireCouleur(texte) {
  if (texte === null || texte === undefined) return null;
  const t = String(texte).trim().toLowerCase();
  if (!t || t === 'transparent' || t === 'currentcolor' || t.includes('var(')) return null;
  if (t.startsWith('#')) return depuisHex(t);
  if (NOMMEES[t]) return depuisHex(NOMMEES[t]);
  const fonction = /^(rgba?|hsla?|oklch)\((.*)\)$/.exec(t);
  if (fonction) {
    const [, nom, interieur] = fonction;
    const { valeurs, alpha } = arguments_(interieur);
    if (valeurs.length < 3) return null;
    const a = lireAlpha(alpha);
    if (nom.startsWith('rgb')) {
      const [r, g, b] = valeurs.map((v) => lireNombre(v, 255));
      return [r, g, b].some(Number.isNaN) ? null : { r, g, b, a };
    }
    if (nom.startsWith('hsl')) {
      const h = Number.parseFloat(valeurs[0]);
      const s = Number.parseFloat(valeurs[1]) / 100;
      const l = Number.parseFloat(valeurs[2]) / 100;
      return [h, s, l].some(Number.isNaN) ? null : { ...hslVersRgb(h, s, l), a };
    }
    const L = valeurs[0].endsWith('%') ? Number.parseFloat(valeurs[0]) / 100 : Number.parseFloat(valeurs[0]);
    const C = valeurs[1].endsWith('%') ? (Number.parseFloat(valeurs[1]) / 100) * 0.4 : Number.parseFloat(valeurs[1]);
    const h = Number.parseFloat(valeurs[2]);
    return [L, C, h].some(Number.isNaN) ? null : { ...oklchVersRgb(L, C, h), a };
  }
  const shadcn = /^(-?[\d.]+)(?:deg)?\s+([\d.]+)%\s+([\d.]+)%$/.exec(t);
  if (shadcn) {
    const [, h, s, l] = shadcn.map(Number.parseFloat);
    return { ...hslVersRgb(h, s / 100, l / 100), a: 1 };
  }
  return null;
}

/** Composition « source par-dessus fond » (alpha non prémultiplié en entrée et en sortie). */
export function composer(source, fond) {
  const a = source.a + fond.a * (1 - source.a);
  if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
  const canal = (cs, cf) => (cs * source.a + cf * fond.a * (1 - source.a)) / a;
  return { r: canal(source.r, fond.r), g: canal(source.g, fond.g), b: canal(source.b, fond.b), a };
}

function srgbVersLin(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function linVersSrgb(v) {
  return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
}

/** Luminance relative WCAG d'une couleur opaque. */
export function luminance({ r, g, b }) {
  return 0.2126 * srgbVersLin(r) + 0.7152 * srgbVersLin(g) + 0.0722 * srgbVersLin(b);
}

/** Rapport de contraste WCAG entre deux couleurs opaques (non arrondi). */
export function contraste(c1, c2) {
  const [clair, sombre] = [luminance(c1), luminance(c2)].sort((x, y) => y - x);
  return (clair + 0.05) / (sombre + 0.05);
}

/** Grand texte au sens du RGAA et des WCAG : 24 px, ou 18,5 px en gras (700 et plus). */
export function estGrandTexte(taillePx, graisse) {
  return taillePx >= 24 || (taillePx >= 18.5 && graisse >= 700);
}

/** sRGB (0 à 255) vers CIE Lab, illuminant D65. */
export function versLab({ r, g, b }) {
  const [lr, lg, lb] = [r, g, b].map(srgbVersLin);
  const x = (0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb) / 0.95047;
  const y = 0.2126729 * lr + 0.7151522 * lg + 0.072175 * lb;
  const z = (0.0193339 * lr + 0.119192 * lg + 0.9503041 * lb) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  return { L: 116 * f(y) - 16, a: 500 * (f(x) - f(y)), b: 200 * (f(y) - f(z)) };
}

const deg = (rad) => (rad * 180) / Math.PI;
const rad = (d) => (d * Math.PI) / 180;

/** ΔE 2000 entre deux couleurs Lab (formule de Sharma, Wu et Dalal, 2005). */
export function deltaE2000(lab1, lab2) {
  const { L: L1, a: a1, b: b1 } = lab1;
  const { L: L2, a: a2, b: b2 } = lab2;
  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cm = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);
  const teinte = (b, ap) => (b === 0 && ap === 0 ? 0 : (deg(Math.atan2(b, ap)) + 360) % 360);
  const h1p = teinte(b1, a1p);
  const h2p = teinte(b2, a2p);
  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(rad(dhp / 2));
  const Lpm = (L1 + L2) / 2;
  const Cpm = (C1p + C2p) / 2;
  let hpm = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) hpm = (h1p + h2p) / 2;
    else hpm = h1p + h2p < 360 ? (h1p + h2p + 360) / 2 : (h1p + h2p - 360) / 2;
  }
  const T = 1 - 0.17 * Math.cos(rad(hpm - 30)) + 0.24 * Math.cos(rad(2 * hpm))
    + 0.32 * Math.cos(rad(3 * hpm + 6)) - 0.2 * Math.cos(rad(4 * hpm - 63));
  const dTheta = 30 * Math.exp(-(((hpm - 275) / 25) ** 2));
  const Rc = 2 * Math.sqrt(Cpm ** 7 / (Cpm ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (Lpm - 50) ** 2) / Math.sqrt(20 + (Lpm - 50) ** 2);
  const Sc = 1 + 0.045 * Cpm;
  const Sh = 1 + 0.015 * Cpm * T;
  const Rt = -Math.sin(rad(2 * dTheta)) * Rc;
  return Math.sqrt((dLp / Sl) ** 2 + (dCp / Sc) ** 2 + (dHp / Sh) ** 2 + Rt * (dCp / Sc) * (dHp / Sh));
}

/** ΔE 2000 entre deux couleurs données en hexadécimal ('RRGGBB'). */
export function deltaEHex(hex1, hex2) {
  return deltaE2000(versLab(depuisHex(hex1)), versLab(depuisHex(hex2)));
}

/** Chroma Lab : sert à séparer les neutres (C* < 5) des teintes. */
export function chroma(hex) {
  const { a, b } = versLab(depuisHex(hex));
  return Math.hypot(a, b);
}

/**
 * Regroupe des couleurs proches (ΔE 2000 <= seuil), de façon stable.
 * entrees : [{hex, occurrences}] ; tri par occurrences décroissantes puis hex croissant ;
 * chaque couleur rejoint le premier groupe dont le représentant est assez proche.
 * Renvoie [{representant, membres: [hex…], deMax}] dans l'ordre de création.
 */
export function regrouperCouleurs(entrees, seuil = 2) {
  const triees = [...entrees].sort((x, y) => y.occurrences - x.occurrences || (x.hex < y.hex ? -1 : x.hex > y.hex ? 1 : 0));
  const labs = new Map(triees.map((e) => [e.hex, versLab(depuisHex(e.hex))]));
  const groupes = [];
  for (const { hex } of triees) {
    const cible = groupes.find((g) => deltaE2000(labs.get(g.representant), labs.get(hex)) <= seuil);
    if (cible) {
      cible.membres = [...cible.membres, hex];
      cible.deMax = Math.max(cible.deMax, deltaE2000(labs.get(cible.representant), labs.get(hex)));
    } else {
      groupes.push({ representant: hex, membres: [hex], deMax: 0 });
    }
  }
  return groupes.map((g) => ({ ...g, deMax: Math.round(g.deMax * 100) / 100 }));
}
