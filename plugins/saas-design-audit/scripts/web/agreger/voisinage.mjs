// saas-design-audit : voisinage d'un élément dans une vue, pour les candidats à juger. Bloc entier d'un état vide
// (zones voisines réunies, recadrage qui ne coupe aucun texte) et texte voisin d'un libellé (titre de section ou de
// carte, libellé du champ le plus proche), pris dans les éléments déjà collectés.

import { chevauche } from './regard.mjs';

const ECART_ZONES = 24;
const DISTANCE_CHAMP = 120;
const DISTANCE_TITRE = 160;

export const union = (a, b) => {
  const x = Math.min(a[0], b[0]);
  const y = Math.min(a[1], b[1]);
  return [x, y, Math.max(a[0] + a[2], b[0] + b[2]) - x, Math.max(a[1] + a[3], b[1] + b[3]) - y];
};
const agrandi = (r, m) => [r[0] - m, r[1] - m, r[2] + 2 * m, r[3] + 2 * m];

/** Rectangles des textes collectés d'une vue (titres, liens, boutons, cellules, paragraphes). */
function rectsTextes(ctx, v) {
  return (v.textes ?? []).map((t) => ctx.element(v, t.e)?.rect).filter((r) => r && r[2] > 0 && r[3] > 0);
}

/** Zones d'état vide réunies quand elles se touchent (tableau vide et message juste dessous, par exemple). */
export function blocsEtatsVides(ctx, v) {
  const zones = (v.etatsVides ?? []).map((z) => ({ ...z, rect: ctx.element(v, z.e)?.rect })).filter((z) => z.rect)
    .sort((a, b) => a.rect[1] - b.rect[1] || a.rect[0] - b.rect[0]);
  return zones.reduce((blocs, z) => {
    const voisin = blocs.find((b) => chevauche(agrandi(b.rect, ECART_ZONES), z.rect));
    if (!voisin) return [...blocs, { e: z.e, motif: z.motif, zones: [z.e], rect: z.rect }];
    return blocs.map((b) => (b === voisin ? { ...b, zones: [...b.zones, z.e], rect: union(b.rect, z.rect) } : b));
  }, []);
}

/** Étend un bloc à tout texte qu'il coupe, jusqu'à stabilité. */
function sansTexteCoupe(bloc, textes) {
  const touches = textes.filter((t) => chevauche(t, bloc));
  const etendu = touches.reduce(union, bloc);
  return etendu.every((x, i) => x === bloc[i]) ? bloc : sansTexteCoupe(etendu, textes);
}

/** Marge de chaque côté, réduite pour ne montrer aucun texte voisin en partie. */
function marges(bloc, textes, marge) {
  const [x, y, l, h] = bloc;
  const dehors = textes.filter((t) => !chevauche(t, bloc) && chevauche(t, agrandi(bloc, marge)));
  const ecart = (filtre, mesure) => Math.max(0, Math.min(marge, ...dehors.filter(filtre).map(mesure)));
  return {
    haut: ecart((t) => t[1] + t[3] <= y, (t) => y - (t[1] + t[3])),
    bas: ecart((t) => t[1] >= y + h, (t) => t[1] - (y + h)),
    gauche: ecart((t) => t[0] + t[2] <= x && t[1] < y + h && t[1] + t[3] > y, (t) => x - (t[0] + t[2])),
    droite: ecart((t) => t[0] >= x + l && t[1] < y + h && t[1] + t[3] > y, (t) => t[0] - (x + l)),
  };
}

/** Recadrage d'un bloc : bloc étendu aux textes qu'il coupe, plus une marge qui ne coupe aucun texte voisin. */
export function cadreSansCoupure(ctx, v, rect, marge = 16) {
  const textes = rectsTextes(ctx, v);
  const bloc = sansTexteCoupe(rect, textes);
  const m = marges(bloc, textes, marge);
  return [bloc[0] - m.gauche, bloc[1] - m.haut, bloc[2] + m.gauche + m.droite, bloc[3] + m.haut + m.bas];
}

const parent = (sel) => String(sel ?? '').split('>').slice(0, -1).join('>');
const profondeurCommune = (a, b) => {
  const [x, y] = [a.split('>'), b.split('>')];
  let n = 0;
  while (n < x.length && n < y.length && x[n] === y[n]) n += 1;
  return n;
};

/** Titres placés au-dessus d'un élément, du conteneur le plus proche, puis du plus proche : {texte, rect, rang, distance}. */
function titresAuDessus(ctx, v, e) {
  const el = ctx.element(v, e);
  if (!el?.rect) return [];
  return (v.titres ?? []).filter((t) => !t.masque && t.e !== e).map((t) => ({ t, x: ctx.element(v, t.e) }))
    .filter(({ x }) => x?.rect && x.rect[1] <= el.rect[1])
    .map(({ t, x }) => {
      const conteneur = parent(x.sel);
      const englobe = conteneur && String(el.sel ?? '').startsWith(`${conteneur}>`);
      return { texte: t.texte, rect: x.rect, rang: englobe ? profondeurCommune(conteneur, el.sel) : -1, distance: el.rect[1] - x.rect[1] };
    })
    .sort((a, b) => b.rang - a.rang || a.distance - b.distance);
}

/** Titre de section ou de carte d'un élément : titre placé au-dessus, du conteneur le plus proche, puis le plus proche. */
export function titreVoisin(ctx, v, e) {
  return titresAuDessus(ctx, v, e)[0]?.texte ?? null;
}

/**
 * Rectangle du titre de la section d'un élément, au plus 160 px au-dessus : celui du même conteneur, sinon (titre
 * repéré par son seul identifiant, conteneur inconnu) le plus proche qui le surplombe ; null s'il n'y en a pas.
 */
export function rectTitreSection(ctx, v, e) {
  const el = ctx.element(v, e);
  const proches = titresAuDessus(ctx, v, e).filter((t) => t.distance <= DISTANCE_TITRE);
  const surplombe = (r) => r[0] < el.rect[0] + el.rect[2] && el.rect[0] < r[0] + r[2];
  const titre = proches.find((t) => t.rang >= 0)
    ?? [...proches].sort((a, b) => a.distance - b.distance).find((t) => surplombe(t.rect));
  return titre?.rect ?? null;
}

/** Libellé du champ le plus proche (120 px au plus entre les deux rectangles), ou null. */
export function champVoisin(ctx, v, e) {
  const r = ctx.element(v, e)?.rect;
  if (!r) return null;
  const ecart = (c) => {
    const dx = Math.max(0, c[0] - (r[0] + r[2]), r[0] - (c[0] + c[2]));
    const dy = Math.max(0, c[1] - (r[1] + r[3]), r[1] - (c[1] + c[3]));
    return Math.hypot(dx, dy);
  };
  const proches = (v.champs ?? []).map((c) => ({ c, rc: ctx.element(v, c.e)?.rect ?? c.rect }))
    .filter(({ c, rc }) => c.e !== e && rc).map(({ c, rc }) => ({ c, d: ecart(rc) }))
    .filter(({ d }) => d <= DISTANCE_CHAMP).sort((a, b) => a.d - b.d);
  const c = proches[0]?.c;
  return c ? c.libelle || c.nomMaison || c.placeholder || null : null;
}
