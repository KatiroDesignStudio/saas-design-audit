// saas-design-audit : composants (boutons, liens-boutons, champs, cases, onglets). Signature de structure S,
// classes de style T (couleurs remplacées par leur représentant ΔE), catégories : référence, taille, variante,
// presque-pareil. Les « presque-pareil » sont confiés à Mura (COH-VARIANTES-INCOHERENTES).

import { fnv1a, jsonCanonique } from '../../lib/commun.mjs';
import { contraste, depuisHex } from '../../lib/couleurs.mjs';
import { comparerOccurrences, memoriser, occurrence, vuesInventaire } from './contexte.mjs';
import { motsDestructeurs, normaliserTexte } from '../lexiques.mjs';
import { couleurs, estNeutre } from './coherence.mjs';

export const CHAMPS = Object.freeze(['fs', 'fw', 'ff', 'lh', 'c', 'bg', 'bw', 'bc', 'rad', 'pad', 'sh', 'h', 'tt']);
const TAILLE = new Set(['fs', 'h', 'lh', 'pad']);
const COULEUR = new Set(['c', 'bg', 'bc']);
export const NOMS_PROPRIETES = Object.freeze({
  fs: 'taille du texte', fw: 'graisse', ff: 'police', lh: 'interligne', c: 'couleur du texte', bg: 'fond', bw: 'épaisseur de bordure',
  bc: 'couleur de bordure', rad: 'rayon', pad: 'marges intérieures', sh: 'ombre', h: 'hauteur', tt: 'casse',
});
export const PROPRIETES_CSS = Object.freeze({ fs: 'font-size', fw: 'font-weight', ff: 'font-family', lh: 'line-height', c: 'color', bg: 'background-color', bw: 'border-width', bc: 'border-color', rad: 'border-radius', pad: 'padding', sh: 'box-shadow', h: 'height', tt: null });

const enPx = (v) => (typeof v === 'number' ? `${v}px` : Array.isArray(v) ? v.map((x) => `${x}px`).join(' ') : String(v ?? 'aucun'));
const SANS_UNITE = new Set(['fw']);

/** Valeur lisible d'une propriété : la graisse sans unité (« 500 »), une couleur en « #0E6B50 », le reste en px. */
export function valeurLisible(champ, v) {
  if (SANS_UNITE.has(champ) && typeof v === 'number') return String(v);
  if (COULEUR.has(champ) && typeof v === 'string' && /^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(v)) return `#${v.toUpperCase()}`;
  return enPx(v);
}

/** Vecteur normalisé : couleurs remplacées par le représentant de leur groupe ΔE. */
function normaliser(v, representant) {
  const rep = (h) => (h ? representant.get(h) ?? h : null);
  return Object.fromEntries(CHAMPS.map((c) => [c, COULEUR.has(c) ? rep(v[c]) : v[c]]));
}

/** Différences entre deux vecteurs (la hauteur tolère 1 px d'arrondi). */
export function differences(a, b) {
  return CHAMPS.filter((c) => {
    if (c === 'h') return Math.abs(a.h - b.h) > 1;
    return jsonCanonique(a[c]) !== jsonCanonique(b[c]);
  }).map((c) => ({ propriete: c, valeur: valeurLisible(c, a[c]), reference: valeurLisible(c, b[c]) }));
}

/** Catégorie d'une classe face à une référence. */
export function categorie(diffs) {
  if (diffs.length === 0) return 'presque-pareil';
  const noms = diffs.map((d) => d.propriete);
  if (noms.some((n) => COULEUR.has(n))) return 'variante';
  if (noms.includes('fs') && noms.every((n) => TAILLE.has(n))) return 'taille';
  return noms.length <= 2 ? 'presque-pareil' : 'variante';
}

function classesParGroupe(ctx) {
  const { representant } = couleurs(ctx);
  const groupes = new Map();
  for (const v of vuesInventaire(ctx)) {
    for (const c of v.composants ?? []) {
      const vecteur = normaliser(c.v, representant);
      const t = fnv1a(jsonCanonique(vecteur));
      const cle = `${c.type}|${c.s}`;
      const groupe = groupes.get(cle) ?? new Map();
      const classe = groupe.get(t) ?? { t, vecteur, occurrences: 0, pages: new Set(), exemples: [], textes: [] };
      classe.occurrences += 1;
      classe.pages.add(v.page);
      if (classe.exemples.length < 3) classe.exemples.push({ vue: v, e: c.e });
      classe.textes.push(c.texte);
      groupe.set(t, classe);
      groupes.set(cle, groupe);
    }
  }
  return groupes;
}

/** Catégorise les classes d'un groupe, de la plus fréquente à la moins fréquente. */
function categoriser(classes) {
  const refs = [];
  return classes.map((cl) => {
    if (refs.length === 0) {
      refs.push(cl);
      return { ...cl, categorie: 'reference', reference: null, differences: [] };
    }
    const proche = refs.find((r) => categorie(differences(cl.vecteur, r.vecteur)) !== 'variante');
    if (proche) {
      const diffs = differences(cl.vecteur, proche.vecteur);
      return { ...cl, categorie: categorie(diffs), reference: proche.t, differences: diffs };
    }
    refs.push(cl);
    return { ...cl, categorie: 'variante', reference: refs[0].t, differences: differences(cl.vecteur, refs[0].vecteur) };
  });
}

const LIENS_CATEGORIE = Object.freeze({ reference: 'référence', variante: 'variante de', taille: 'taille de', 'presque-pareil': 'presque pareille à' });

/**
 * Étiquette d'une classe, seule source des noms écrits sur la planche et dans le contexte des candidats :
 * « T1 · référence », « T2 · variante de T1 », « T3 · presque pareille à T2 ». Les différences d'une classe sont
 * toujours mesurées contre la classe que nomme son étiquette.
 */
export function avecEtiquette(c) {
  const lien = LIENS_CATEGORIE[c.categorie] ?? c.categorie;
  return { ...c, etiquette: c.referenceId ? `${c.id} · ${lien} ${c.referenceId}` : `${c.id} · ${lien}` };
}

/** Groupes de composants S1…, classes T1… (identifiants stables : ordre de fréquence puis empreinte). */
export function groupesComposants(ctx) {
  return memoriser(ctx, 'composants', () => {
    const brut = [...classesParGroupe(ctx).entries()].map(([cle, g]) => {
      const classes = [...g.values()].sort((a, b) => b.occurrences - a.occurrences || (a.t < b.t ? -1 : 1));
      return { type: cle.split('|')[0], s: cle.split('|')[1], total: classes.reduce((n, c) => n + c.occurrences, 0), classes };
    }).sort((a, b) => b.total - a.total || (a.type < b.type ? -1 : a.type > b.type ? 1 : a.s < b.s ? -1 : 1));
    let n = 0;
    return brut.map((g, i) => {
      const classes = categoriser(g.classes).map((c) => { n += 1; return { ...c, id: `T${n}` }; });
      const parT = new Map(classes.map((c) => [c.t, c.id]));
      return { ...g, id: `S${i + 1}`, classes: classes.map((c) => avecEtiquette({ ...c, referenceId: c.reference ? parT.get(c.reference) : null })) };
    });
  });
}

const libelleDiff = (d) => `${NOMS_PROPRIETES[d.propriete]} ${d.valeur} au lieu de ${d.reference}`;

/** Prépare extraits et planches des groupes (au moins deux classes). */
function preparerImages(ctx, groupes) {
  for (const g of groupes) {
    for (const c of g.classes) {
      const ex = c.exemples[0];
      const el = ctx.element(ex.vue, ex.e);
      if (el?.rect) ctx.extraits.set(`captures/composants/${c.id}.png`, { rect: el.rect, brute: ex.vue.captures?.brute, maxL: 600, maxH: 400 });
    }
    if (g.classes.length < 2) continue;
    ctx.planches.push({
      chemin: `captures/planches/${g.id}.webp`, titre: `${g.classes.length} styles de ${g.type}`,
      cases: g.classes.slice(0, 12).map((c) => ({
        image: `captures/composants/${c.id}.png`, titre: c.etiquette,
        lignes: [`${c.occurrences} occurrences, ${c.pages.size} pages`, ...c.differences.slice(0, 3).map(libelleDiff)],
      })),
    });
  }
}

const ACTIONS = new Set(['bouton', 'lien-bouton']);
const LONGUEUR_EXEMPLE = 30;
const aBordure = (bw) => (Array.isArray(bw) ? bw.some((x) => x > 0) : bw > 0);

/**
 * Nature d'une famille d'actions, d'après le style de sa référence : plein (fond coloré), bordure, fond clair
 * (fond neutre sans bordure), texte (ni fond ni bordure), icone (aucun libellé). Null pour les autres composants.
 */
export function natureFamille(type, vecteur, textes) {
  if (!ACTIONS.has(type)) return null;
  if (!textes.some((t) => String(t ?? '').trim())) return 'icone';
  if (vecteur.bg && !estNeutre(vecteur.bg)) return 'plein';
  if (aBordure(vecteur.bw)) return 'bordure';
  return vecteur.bg ? 'fond-clair' : 'texte';
}

/** Libellé le plus fréquent d'une classe, coupé à 30 caractères ; null sans libellé. */
export function libelleFrequent(textes) {
  const comptes = new Map();
  for (const t of textes.map((x) => String(x ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean)) comptes.set(t, (comptes.get(t) ?? 0) + 1);
  const [texte] = [...comptes.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0] ?? [];
  if (!texte) return null;
  return texte.length > LONGUEUR_EXEMPLE ? `${texte.slice(0, LONGUEUR_EXEMPLE - 1).trimEnd()}…` : texte;
}

/** Inventaire du portrait. */
export function inventaireComposants(ctx) {
  const groupes = groupesComposants(ctx);
  preparerImages(ctx, groupes);
  return groupes.map((g) => ({
    type: g.type, groupe: g.id, planche: g.classes.length > 1 ? `captures/planches/${g.id}.webp` : null,
    nature: natureFamille(g.type, g.classes[0].vecteur, g.classes[0].textes),
    exemple: libelleFrequent(g.classes[0].textes),
    classes: g.classes.map((c) => ({
      id: c.id, occurrences: c.occurrences, pages: c.pages.size, categorie: c.categorie,
      differences: c.differences.map((d) => ({ propriete: NOMS_PROPRIETES[d.propriete], valeur: d.valeur, reference: d.reference })),
      extrait: `captures/composants/${c.id}.png`,
    })),
  }));
}

/** COH-VARIANTES-INCOHERENTES : classes « presque pareilles » à une référence ; candidats pour Mura. */
export function variantesIncoherentes(ctx) {
  const groupes = groupesComposants(ctx);
  const occurrences = [];
  const candidats = [];
  for (const g of groupes) {
    for (const c of g.classes.filter((x) => x.categorie === 'presque-pareil')) {
      const ex = c.exemples[0];
      const prop = c.differences[0] ? PROPRIETES_CSS[c.differences[0].propriete] : null;
      occurrences.push(occurrence(ex.vue, ex.e, `${g.type} ${c.id} : ${c.differences.map(libelleDiff).join(', ') || 'écart d\'arrondi'}`, prop));
      const comparee = g.classes.find((x) => x.id === c.referenceId);
      candidats.push({ page: ex.vue.page, vue: ex.vue.vue, images: [`captures/planches/${g.id}.webp`, `captures/composants/${c.id}.png`, ...(comparee ? [`captures/composants/${comparee.id}.png`] : [])],
        contexte: { groupe: g.id, type: g.type, classe: c.etiquette, compareeA: comparee?.etiquette ?? null, occurrences: c.occurrences, differences: c.differences.map(libelleDiff) } });
    }
  }
  ctx.candidats.set('COH-VARIANTES-INCOHERENTES', candidats);
  return { valeur: occurrences.length, occurrences, candidats };
}

/** Mots destructeurs du lexique (actions-destructrices.json), lus une fois par agrégation. */
export const destructeurs = (ctx) => memoriser(ctx, 'destructeurs', () => motsDestructeurs(ctx.lexiques));

/** Vrai si le libellé contient un mot destructeur entier (« Supprimer le projet », « Delete »). */
export function estDestructeur(texte, mots) {
  const t = ` ${normaliserTexte(texte)} `;
  return mots.some((m) => t.includes(` ${m} `));
}

/** Action primaire : fond plein, non neutre, texte lisible dessus, libellé non destructif. */
export function estPrimaire(c, mots) {
  if (!['bouton', 'lien-bouton'].includes(c.type) || !c.v?.bg || c.v.bga < 0.99 || estNeutre(c.v.bg)) return false;
  return contraste(depuisHex(c.v.bg), depuisHex(c.v.c)) >= 3 && !estDestructeur(c.texte, mots);
}

/** Accent d'un composant : contraste de son fond avec le fond qui l'entoure. */
export function accent(c) {
  if (!c.v?.bg) return 1;
  return contraste(depuisHex(c.v.bg), depuisHex(c.fp ?? 'FFFFFF'));
}

/**
 * Action principale d'une vue : le bouton de style primaire le plus accentué (puis le plus grand, puis le premier).
 * Seule définition, partagée par ERG-ACTION-*, ERG-COH-STYLE-BOUTON, ERG-HIER-REGARD et ERG-ETAT-DESTRUCTIF-IDENT.
 */
export function actionPrincipale(vue, mots) {
  const primaires = (vue.composants ?? []).filter((c) => estPrimaire(c, mots));
  return primaires.reduce((meilleur, c) => {
    if (!meilleur) return c;
    const d = accent(c) - accent(meilleur);
    if (Math.abs(d) > 0.05) return d > 0 ? c : meilleur;
    return c.v.w * c.v.h > meilleur.v.w * meilleur.v.h ? c : meilleur;
  }, null);
}

/** ERG-COH-STYLE-BOUTON : signatures (fond, texte, arrondi, bordure, graisse) de l'action principale, entre pages. */
export function styleBoutonPrimaire(ctx) {
  const { representant } = couleurs(ctx);
  const rep = (h) => (h ? representant.get(h) ?? h : null);
  const styles = new Map();
  for (const v of vuesInventaire(ctx).map((x) => ctx.atteignable(x))) {
    const c = actionPrincipale(v, destructeurs(ctx));
    if (!c) continue;
    const cle = jsonCanonique([rep(c.v.bg), rep(c.v.c), c.v.rad, c.v.bw, rep(c.v.bc), c.v.fw]);
    const s = styles.get(cle) ?? { pages: 0, exemple: occurrence(v, c.e, `fond ${c.v.bg}, texte ${c.v.c}, rayon ${enPx(c.v.rad)}, graisse ${c.v.fw}`, 'background-color') };
    styles.set(cle, { ...s, pages: s.pages + 1 });
  }
  if (styles.size === 0) return { statut: 'non-observe', valeur: null, occurrences: [], details: 'aucune action principale repérée' };
  const tries = [...styles.values()].sort((a, b) => b.pages - a.pages || comparerOccurrences(a.exemple, b.exemple));
  return { valeur: tries.length, occurrences: tries.length > 1 ? tries.map((s) => s.exemple) : [], details: `${tries.length} styles d'action principale` };
}

const marquage = (c) => (!c.libelle ? 'aucun' : /\*/.test(c.libelle) ? 'asterisque' : /obligatoire|requis|required/i.test(c.libelle) ? 'mention' : 'rien');

/** Conventions d'un formulaire : position du libellé, ponctuation finale, marquage des obligatoires (majoritaires). */
function conventions(vue, form) {
  const champs = (vue.champs ?? []).filter((c) => c.form === form.e && !['radio', 'checkbox'].includes(c.type) && c.libelle);
  const majorite = (xs) => {
    const n = new Map();
    for (const x of xs) n.set(x, (n.get(x) ?? 0) + 1);
    return [...n.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] ?? null;
  };
  const requis = champs.filter((c) => c.requis);
  return {
    position: majorite(champs.map((c) => c.position)), ponctuation: majorite(champs.map((c) => (c.ponctuation ? ':' : 'rien'))),
    obligatoire: requis.length ? majorite(requis.map(marquage)) : null,
  };
}

/** ERG-COH-FRM : conventions (position, ponctuation, marquage) qui varient entre formulaires. */
export function conventionsFormulaires(ctx) {
  const formulaires = vuesInventaire(ctx).flatMap((v) => (v.formulaires ?? []).filter((f) => f.champs > 1).map((f) => ({ v, f, c: conventions(v, f) })));
  if (formulaires.length < 2) return { statut: 'non-observe', valeur: null, occurrences: [], details: 'moins de deux formulaires de plusieurs champs' };
  const noms = { position: 'position du libellé', ponctuation: 'ponctuation du libellé', obligatoire: 'marquage des obligatoires' };
  const variables = Object.keys(noms).filter((k) => new Set(formulaires.map((x) => x.c[k]).filter((x) => x !== null)).size > 1);
  const occurrences = variables.flatMap((k) => {
    const vus = new Set();
    return formulaires.filter((x) => x.c[k] !== null && !vus.has(x.c[k]) && vus.add(x.c[k])).map((x) => occurrence(x.v, x.f.e, `${noms[k]} : ${x.c[k]}`));
  });
  return { valeur: variables.length, occurrences, details: variables.map((k) => noms[k]).join(', ') || undefined };
}
