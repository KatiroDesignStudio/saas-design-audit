// saas-design-audit : preuves d'une règle (20 au plus) avec ancres pour le mode code, et extraits recadrés
// dans la capture brute prise au moment de la mesure (élément plus 8 px, réduit pour tenir dans 600 × 400).

import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { agrandir, decoderPng, encoderPng, recadrer, reduire } from '../images.mjs';
import { comparerOccurrences } from './contexte.mjs';

export const PREUVES_MAX = 20;
const MARGE = 8;

/** Ancres du mode code : balise, classes, data-*, texte, déclaration qui l'emporte pour la propriété en cause. */
function ancres(element, propriete) {
  if (!element) return null;
  const declaration = propriete && element.decl?.[propriete] ? element.decl[propriete] : null;
  return {
    balise: element.a?.balise ?? null, classes: element.a?.classes ?? '', data: element.a?.data ?? {},
    texte: element.texte ?? '', declaration,
  };
}

/** Chemin de l'extrait d'une preuve (relatif à web/). */
export const cheminExtrait = (page, vue, e) => `captures/${page}-${vue}-${e}.png`;

/**
 * Transforme des occurrences en preuves triées ; note les extraits à produire dans ctx.extraits.
 * Renvoie {preuves, total}.
 */
export function preuvesDe(ctx, occurrences) {
  const triees = [...occurrences].sort(comparerOccurrences);
  const preuves = triees.slice(0, PREUVES_MAX).map((o) => {
    const vue = ctx.parPage.get(o.page)?.[o.vue];
    const element = vue && o.e ? ctx.element(vue, o.e) : null;
    const capture = element?.rect ? cheminExtrait(o.page, o.vue, o.e) : null;
    if (capture) ctx.extraits.set(capture, { page: o.page, vue: o.vue, rect: element.rect, brute: vue.captures?.brute });
    return {
      page: o.page, vue: o.vue, e: o.e ?? null, selecteur: element?.sel ?? null, valeur: o.valeur, capture,
      ancres: ancres(element, o.propriete),
    };
  });
  return { preuves, total: triees.length };
}

/** Portée d'une règle : pages touchées, pages auditées, occurrences. */
export function porteeDe(ctx, occurrences) {
  return { pages: new Set(occurrences.map((o) => o.page)).size, pagesTotal: ctx.pagesTotal, occurrences: occurrences.length };
}

/** Recadre un rectangle (plus marge) dans une image brute décodée. */
export function extraire(image, [x, y, l, h], maxL = 600, maxH = 400, marge = MARGE) {
  const zone = recadrer(image, x - marge, y - marge, l + 2 * marge, h + 2 * marge);
  return zone ? reduire(zone, maxL, maxH) : null;
}

/** Produit les extraits notés, une capture brute décodée à la fois. Renvoie le nombre d'extraits écrits. */
export function ecrireExtraits(dossierWeb, extraits) {
  const parBrute = new Map();
  for (const [chemin, x] of extraits) {
    if (!x.brute) continue;
    parBrute.set(x.brute, [...(parBrute.get(x.brute) ?? []), [chemin, x]]);
  }
  let ecrits = 0;
  for (const [brute, liste] of [...parBrute.entries()].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const fichier = join(dossierWeb, brute);
    if (!existsSync(fichier)) continue;
    const image = decoderPng(readFileSync(fichier));
    for (const [chemin, x] of liste) {
      const extrait = extraire(image, x.rect, x.maxL ?? 600, x.maxH ?? 400, x.marge ?? MARGE);
      if (!extrait) continue;
      mkdirSync(dirname(join(dossierWeb, chemin)), { recursive: true });
      writeFileSync(join(dossierWeb, chemin), encoderPng(x.agrandir ? agrandir(extrait, x.agrandir) : extrait));
      ecrits += 1;
    }
  }
  return ecrits;
}
