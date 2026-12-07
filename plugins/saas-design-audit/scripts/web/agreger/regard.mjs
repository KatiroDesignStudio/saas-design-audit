// saas-design-audit : ERG-HIER-REGARD. Cadres posés sur le premier écran flouté : T (titre principal),
// P (action principale), puis 1 à 4, les quatre autres éléments les plus saillants que la grille compare à T et à P.
// Ordre des concurrents : images et blocs de fond contrasté (part de l'écran), boutons à fond plein (accent, puis
// surface), puis textes visibles (titres, liens, boutons sans fond, textes) par poids typographique. Aucun cadre
// ne chevauche un autre : un concurrent qui touche un cadre déjà posé est sauté.

import { VUES } from '../navigation.mjs';
import { accent, actionPrincipale, destructeurs } from './composants.mjs';

/** Premier écran du bureau (1440 × 900) ; celui d'une vue se lit dans VUES. */
export const PREMIER_ECRAN = Object.freeze([VUES.desktop.largeur, VUES.desktop.hauteur]);
/** Largeur de la planche floue, au plus celle de l'écran mesuré. */
const LARGEUR_PLANCHE = 720;

/** Premier écran [largeur, hauteur] de la vue mesurée. */
export const premierEcran = (v) => (VUES[v?.vue] ? [VUES[v.vue].largeur, VUES[v.vue].hauteur] : [...PREMIER_ECRAN]);
const CONCURRENTS_MAX = 4;
const GRAS = 600;
const TEXTE_MAX = 40;
const ACCENT_MIN = 1.5;

/** Rectangle visible (au moins en partie) dans le premier écran. */
export const dansEcran = (r, ecran = PREMIER_ECRAN) => Boolean(r) && r[2] > 0 && r[3] > 0 && r[0] < ecran[0] && r[1] < ecran[1]
  && r[0] + r[2] > 0 && r[1] + r[3] > 0;

/** Vrai si deux rectangles [x, y, l, h] ont une surface commune. */
export const chevauche = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

const court = (t) => {
  const s = String(t ?? '').replace(/\s+/g, ' ').trim();
  return s.length > TEXTE_MAX ? `${s.slice(0, TEXTE_MAX - 1)}…` : s;
};
const NATURE = Object.freeze({ titre: 'titre', lien: 'lien', bouton: 'bouton', onglet: 'onglet', libelle: 'libellé', erreur: 'message' });
const indice = (e) => Number(String(e).slice(1));

/** Images et blocs de fond contrasté relevés par le collecteur (déjà filtrés par part de l'écran). */
function blocsConcurrents(v) {
  return (v.blocs ?? []).filter((b) => b.type === 'image' || b.fond !== b.fondParent)
    .sort((a, b) => b.part - a.part || indice(a.e) - indice(b.e))
    .map((b) => ({ e: b.e, sens: b.type === 'image' ? 'image' : 'bloc de fond contrasté' }));
}

/** Boutons et liens-boutons à fond plein qui tranche sur le fond voisin (contraste d'au moins 1,5). */
function boutonsPleins(v) {
  const plein = (c) => ['bouton', 'lien-bouton'].includes(c.type) && c.v?.bg && c.v.bga >= 0.99 && accent(c) >= ACCENT_MIN;
  return (v.composants ?? []).filter(plein)
    .sort((a, b) => accent(b) - accent(a) || b.v.w * b.v.h - a.v.w * a.v.h || indice(a.e) - indice(b.e))
    .map((c) => ({ e: c.e, sens: `bouton à fond plein « ${court(c.texte)} »` }));
}

/** Textes visibles, du plus lourd au plus léger : taille, multipliée par 1,5 en gras. */
function textesConcurrents(v) {
  const poids = (t) => (t.taille ?? 0) * ((t.graisse ?? 400) >= GRAS ? 1.5 : 1);
  return (v.textes ?? []).filter((t) => t.texte && t.taille)
    .sort((a, b) => poids(b) - poids(a) || indice(a.e) - indice(b.e))
    .map((t) => ({ e: t.e, sens: `${NATURE[t.role] ?? 'texte'} « ${court(t.texte)} »` }));
}

/** Titre principal et action principale visibles au premier écran. */
function cadresFixes(ctx, v) {
  const rect = (e) => ctx.element(v, e)?.rect;
  const ecran = premierEcran(v);
  const h1 = (v.titres ?? []).find((t) => t.niveau === 1 && !t.masque && dansEcran(rect(t.e), ecran));
  const p = actionPrincipale(v, destructeurs(ctx));
  return [
    ...(h1 ? [{ lettre: 'T', e: h1.e, rect: rect(h1.e), sens: `titre principal « ${court(h1.texte)} »` }] : []),
    ...(p && dansEcran(rect(p.e), ecran) ? [{ lettre: 'P', e: p.e, rect: rect(p.e), sens: `action principale « ${court(p.texte)} »` }] : []),
  ];
}

/** Cadres T, P, 1 à 4 du premier écran d'une vue, sans chevauchement. */
export function cadresRegard(ctx, v) {
  const rect = (e) => ctx.element(v, e)?.rect;
  const pris = cadresFixes(ctx, v);
  const vus = new Set(pris.map((c) => c.e));
  const file = [...blocsConcurrents(v), ...boutonsPleins(v), ...textesConcurrents(v)];
  const autres = file.reduce((choisis, x) => {
    const r = rect(x.e);
    const poses = [...pris, ...choisis];
    if (choisis.length >= CONCURRENTS_MAX || vus.has(x.e) || !dansEcran(r, premierEcran(v)) || poses.some((c) => c.e === x.e || chevauche(c.rect, r))) return choisis;
    return [...choisis, { lettre: String(choisis.length + 1), e: x.e, rect: r, sens: x.sens }];
  }, []);
  return [...pris, ...autres];
}

/** ERG-HIER-REGARD : premier écran de la vue de référence flouté (8 px), réduit à 720 px au plus, cadres T, P, 1 à 4. */
export function hierRegard(ctx) {
  const candidats = [];
  for (const v of ctx.vuesReference().map((x) => ctx.atteignable(x))) {
    const cadres = cadresRegard(ctx, v);
    if (!cadres.some((c) => c.lettre === 'T' || c.lettre === 'P') || !v.captures?.brute) continue;
    const chemin = `captures/a-juger/ERG-HIER-REGARD-${v.page}-${v.vue}.webp`;
    const fenetre = premierEcran(v);
    ctx.planches.push({ chemin, sorte: 'regard', brute: v.captures.brute, fenetre, flou: 8, largeur: Math.min(LARGEUR_PLANCHE, fenetre[0]), cadres: cadres.map(({ lettre, rect }) => ({ lettre, rect })) });
    candidats.push({ page: v.page, vue: v.vue, images: [chemin], contexte: { cadres: Object.fromEntries(cadres.map((c) => [c.lettre, c.sens])) } });
  }
  ctx.candidats.set('ERG-HIER-REGARD', candidats);
  if (candidats.length === 0) return { statut: 'non-applicable', valeur: null, occurrences: [], details: 'aucune page avec un titre principal ou une action principale au premier écran' };
  return { valeur: candidats.length, occurrences: [], candidats };
}
