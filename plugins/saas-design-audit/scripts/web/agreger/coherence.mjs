// saas-design-audit : cohérence visuelle. Couleurs (groupes ΔE 2000), échelles typographique et d'espacement,
// rayons, ombres. Inventaires faits sur la vue desktop de chaque page (mobile si la page n'a pas de desktop).

import { virgule } from '../../lib/commun.mjs';
import { chroma, regrouperCouleurs } from '../../lib/couleurs.mjs';
import { cumuler, memoriser, occurrence, vuesInventaire } from './contexte.mjs';
import { motifPolicesExclues } from '../lexiques.mjs';

export const ROLES_COULEUR = Object.freeze(['texte', 'fond', 'bordure']);
export const PROPRIETE_ROLE = Object.freeze({ texte: 'color', fond: 'background-color', bordure: 'border-color' });
export const SEUIL_DE = 2;
export const SEUIL_NEUTRE = 5;
const DEFAUTS_NAVIGATEUR = new Set(['000000', '0000EE', '551A8B', 'EE0000']);
const RATIOS_USUELS = Object.freeze([1.067, 1.125, 1.2, 1.25, 1.333, 1.414, 1.5, 1.618]);

/** Couleurs par rôle (cumul des vues d'inventaire) et groupes ΔE ; identifiants de groupe g1… globaux. */
export function couleurs(ctx) {
  return memoriser(ctx, 'couleurs', () => {
    let n = 0;
    const parRole = {};
    for (const role of ROLES_COULEUR) {
      const liste = cumuler(vuesInventaire(ctx), (v) => ({ histo: v.styles?.couleurs?.[role], ex: v.styles?.exemples?.[role] }));
      const groupes = regrouperCouleurs(liste.map((c) => ({ hex: c.cle, occurrences: c.occurrences })), SEUIL_DE)
        .map((g) => { n += 1; return { ...g, id: `g${n}` }; });
      const groupeDe = new Map(groupes.flatMap((g) => g.membres.map((m) => [m, g])));
      parRole[role] = { liste: liste.map((c) => ({ ...c, groupe: groupeDe.get(c.cle) })), groupes };
    }
    const representant = new Map();
    for (const role of ROLES_COULEUR) for (const g of parRole[role].groupes) for (const m of g.membres) if (!representant.has(m)) representant.set(m, g.representant);
    return { parRole, representant };
  });
}

/** COH-COULEURS-PROCHES : groupes (par rôle) d'au moins deux couleurs différentes à ΔE 2000 de 2 ou moins. */
export function couleursProches(ctx) {
  const { parRole } = couleurs(ctx);
  const occurrences = [];
  for (const role of ROLES_COULEUR) {
    for (const g of parRole[role].groupes) {
      const membres = g.membres.filter((m) => !estDefautNavigateur(m, role));
      const autre = parRole[role].liste.find((c) => membres.includes(c.cle) && c.cle !== g.representant && c.exemple);
      if (membres.length < 2 || !autre) continue;
      occurrences.push(occurrence(autre.exemple.vue, autre.exemple.e, `${membres.join(', ')} (${role}, écart ${virgule(g.deMax)})`, PROPRIETE_ROLE[role]));
    }
  }
  return { valeur: occurrences.length, occurrences };
}

/** COH-COULEURS-DISTINCTES : couleurs distinctes après regroupement ΔE, tous rôles réunis ; le seuil porte sur total. */
export function couleursDistinctes(ctx) {
  const { parRole } = couleurs(ctx);
  const utiles = (role) => parRole[role].liste.filter((c) => !estDefautNavigateur(c.cle, role));
  const cumul = new Map();
  for (const role of ROLES_COULEUR) for (const c of utiles(role)) cumul.set(c.cle, { ...c, role, occurrences: (cumul.get(c.cle)?.occurrences ?? 0) + c.occurrences });
  const groupes = regrouperCouleurs([...cumul.values()].map((c) => ({ hex: c.cle, occurrences: c.occurrences })), SEUIL_DE);
  const parRoleCompte = Object.fromEntries(ROLES_COULEUR.map((r) => [r, regrouperCouleurs(utiles(r).map((c) => ({ hex: c.cle, occurrences: c.occurrences })), SEUIL_DE).length]));
  const valeur = { total: groupes.length, ...parRoleCompte, neutres: groupes.filter((g) => estNeutre(g.representant)).length };
  const occurrences = groupes.map((g) => cumul.get(g.representant)).filter((c) => c?.exemple)
    .map((c) => occurrence(c.exemple.vue, c.exemple.e, `${c.cle} (${c.role}, ${c.occurrences} éléments)`, PROPRIETE_ROLE[c.role]));
  return { valeur, valeurSeuil: valeur.total, occurrences, details: `${valeur.neutres} neutres, ${valeur.total - valeur.neutres} teintes` };
}

export const estNeutre = (hex) => chroma(hex) < SEUIL_NEUTRE;
export const estDefautNavigateur = (hex, role) => role === 'texte' && DEFAUTS_NAVIGATEUR.has(hex);

const mediane = (xs) => {
  const t = [...xs].sort((a, b) => a - b);
  return t.length % 2 ? t[(t.length - 1) / 2] : (t[t.length / 2 - 1] + t[t.length / 2]) / 2;
};

/** Échelle typographique : modulaire, manuelle (pas de 2 px), aucune, ou indéterminée (moins de 4 tailles). */
export function detecterEchelleTypo(tailles, base = 16) {
  const s = [...new Set(tailles)].sort((a, b) => a - b);
  if (s.length < 4) return { type: 'indeterminee', ratio: null, horsEchelle: [] };
  const ratios = s.slice(1).map((x, i) => x / s[i]);
  const m = mediane(ratios);
  const usuel = RATIOS_USUELS.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a));
  const proches = ratios.filter((r) => Math.abs(r - usuel) <= 0.04).length / ratios.length;
  if (m >= 1.067 && m <= 1.618 && proches >= 0.7) {
    const pas = Array.from({ length: 14 }, (_, k) => base * usuel ** (k - 4));
    const hors = s.filter((x) => Math.min(...pas.map((p) => Math.abs(p - x))) > 0.5 || !Number.isInteger(x));
    return { type: 'modulaire', ratio: usuel, horsEchelle: hors };
  }
  const ecarts = s.slice(1).map((x, i) => x - s[i]);
  const manuelle = ecarts.every((e) => Math.abs(e / 2 - Math.round(e / 2)) < 0.25);
  const hors = s.filter((x) => !Number.isInteger(x) || x % 2 !== 0);
  return { type: manuelle ? 'manuelle' : 'aucune', ratio: null, horsEchelle: manuelle ? s.filter((x) => !Number.isInteger(x)) : hors };
}

/** Base d'espacement : 8 si 80 % des occurrences en sont multiples, sinon 4, sinon aucune (null). */
export function detecterBaseEspacement(valeurs) {
  const utiles = valeurs.filter((v) => Math.abs(v.px) > 2);
  const total = utiles.reduce((a, v) => a + v.occurrences, 0);
  const part = (b) => (total ? utiles.filter((v) => Math.abs(v.px / b - Math.round(v.px / b)) * b <= 0.5).reduce((a, v) => a + v.occurrences, 0) / total : 0);
  const base = part(8) >= 0.8 ? 8 : part(4) >= 0.8 ? 4 : null;
  const reference = base ?? 4;
  const horsEchelle = (px) => Math.abs(px) > 2 && Math.abs(px / reference - Math.round(px / reference)) * reference > 0.5;
  return { base, horsEchelle };
}

const demiPixel = (px) => Math.round(px * 2) / 2;

/** Caractères par taille (pondération des textes visibles, vues d'inventaire). */
function caracteresParTaille(ctx) {
  const parTaille = new Map();
  for (const v of vuesInventaire(ctx)) {
    for (const t of v.textes ?? []) {
      if (typeof t.taille !== 'number' || !t.longueur) continue;
      const cle = demiPixel(t.taille);
      const x = parTaille.get(cle) ?? { caracteres: 0, exemple: { vue: v, e: t.e } };
      parTaille.set(cle, { ...x, caracteres: x.caracteres + t.longueur });
    }
  }
  return parTaille;
}

/** Inventaire typographique cumulé : tailles (au demi-pixel), familles hors monospace et icônes, échelle. */
export function typo(ctx) {
  return memoriser(ctx, 'typo', () => {
    const vues = vuesInventaire(ctx);
    const tailles = cumuler(vues, (v) => ({ histo: v.styles?.taillesTexte, ex: v.styles?.exemples?.taillesTexte }));
    const exclues = motifPolicesExclues(ctx.lexiques);
    const familles = cumuler(vues, (v) => ({ histo: v.styles?.familles })).filter((f) => !exclues.test(f.cle));
    const caracteres = caracteresParTaille(ctx);
    const distinctes = [...new Set(tailles.map((t) => demiPixel(Number(t.cle))))];
    const corps = [...caracteres.entries()].sort((a, b) => b[1].caracteres - a[1].caracteres)[0]?.[0] ?? 16;
    const echelle = detecterEchelleTypo(distinctes, corps);
    return { tailles, distinctes, familles, caracteres, echelle, graisses: cumuler(vues, (v) => ({ histo: v.styles?.graisses })), interlignes: cumuler(vues, (v) => ({ histo: v.styles?.interlignes })) };
  });
}

/** Niveau de COH-ECHELLE-TYPO d'après seuils.niveaux du référentiel. */
export function niveauTypo({ tailles, familles, horsEchelle }) {
  if (tailles >= 15 || familles >= 4 || horsEchelle > 5) return 2;
  return tailles >= 11 || familles === 3 ? 1 : 0;
}

/** COH-ECHELLE-TYPO : {tailles, familles, horsEchelle (% des caractères)} ; valeurSeuil = niveau. */
export function echelleTypo(ctx) {
  const t = typo(ctx);
  const hors = new Set(t.echelle.horsEchelle);
  const total = [...t.caracteres.values()].reduce((a, x) => a + x.caracteres, 0);
  const horsCar = [...t.caracteres.entries()].filter(([px]) => hors.has(px)).reduce((a, [, x]) => a + x.caracteres, 0);
  const valeur = { tailles: t.distinctes.length, familles: t.familles.length, horsEchelle: total ? Math.round((horsCar / total) * 1000) / 10 : 0 };
  const occurrences = [...t.caracteres.entries()].filter(([px]) => hors.has(px)).sort((a, b) => a[0] - b[0])
    .map(([px, x]) => occurrence(x.exemple.vue, x.exemple.e, `${virgule(px)} px hors échelle (${x.caracteres} caractères)`, 'font-size'));
  return { valeur, valeurSeuil: niveauTypo(valeur), occurrences, details: `échelle ${t.echelle.type}${t.echelle.ratio ? ` ${t.echelle.ratio}` : ''}` };
}

/** Inventaire des espacements, avec la base détectée. */
export function espacements(ctx) {
  return memoriser(ctx, 'espacements', () => {
    const liste = cumuler(vuesInventaire(ctx), (v) => ({ histo: v.styles?.espacements, ex: v.styles?.exemples?.espacements }))
      .map((x) => ({ ...x, px: Number(x.cle) }));
    const { base, horsEchelle } = detecterBaseEspacement(liste);
    return { base, valeurs: liste.map((x) => ({ ...x, horsEchelle: horsEchelle(x.px) })) };
  });
}

/** COH-ECHELLE-ESPACEMENT : part (%) des valeurs d'espacement hors de la base ; 100 sans base repérée. */
export function echelleEspacement(ctx) {
  const e = espacements(ctx);
  const utiles = e.valeurs.filter((x) => Math.abs(x.px) > 2);
  const total = utiles.reduce((a, x) => a + x.occurrences, 0);
  const hors = utiles.filter((x) => x.horsEchelle);
  const part = e.base ? (total ? Math.round((hors.reduce((a, x) => a + x.occurrences, 0) / total) * 1000) / 10 : 0) : 100;
  const occurrences = hors.filter((x) => x.exemple).map((x) => occurrence(x.exemple.vue, x.exemple.e, `${x.cle} px (${x.occurrences} fois)`, 'padding'));
  return { valeur: total ? part : 0, occurrences, details: e.base ? `base ${e.base} px` : 'aucune base de 4 ou 8 px' };
}

/** Rayons cumulés ; les ronds (%) et pilules (999 px et plus) sont comptés comme une seule forme « rond ». */
export function rayons(ctx) {
  return memoriser(ctx, 'rayons', () => cumuler(vuesInventaire(ctx), (v) => {
    const histo = {};
    const ex = {};
    for (const [cle, n] of Object.entries(v.styles?.rayons ?? {})) {
      const forme = cle.endsWith('%') || Number(cle) >= 999 ? 'rond' : cle;
      histo[forme] = (histo[forme] ?? 0) + n;
      if (!ex[forme] && v.styles?.exemples?.rayons?.[cle]) ex[forme] = v.styles.exemples.rayons[cle];
    }
    return { histo, ex };
  }));
}

/** COH-RAYONS : nombre de rayons distincts (hors 0, 50 % et formes pleines). */
export function rayonsDistincts(ctx) {
  const liste = rayons(ctx).filter((r) => r.cle !== 'rond' && Number(r.cle) !== 0);
  return { valeur: liste.length, occurrences: liste.filter((r) => r.exemple).map((r) => occurrence(r.exemple.vue, r.exemple.e, `${r.cle} px (${r.occurrences} éléments)`, 'border-radius')) };
}

/** Ombres cumulées. */
export const ombres = (ctx) => memoriser(ctx, 'ombres', () => cumuler(vuesInventaire(ctx), (v) => ({ histo: v.styles?.ombres, ex: v.styles?.exemples?.ombres })));

/** COH-OMBRES : nombre d'ombres distinctes. */
export function ombresDistinctes(ctx) {
  const liste = ombres(ctx);
  return { valeur: liste.length, occurrences: liste.filter((o) => o.exemple).map((o) => occurrence(o.exemple.vue, o.exemple.e, `${o.cle} (${o.occurrences} éléments)`, 'box-shadow')) };
}

