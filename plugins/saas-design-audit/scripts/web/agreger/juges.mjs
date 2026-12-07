// saas-design-audit : candidats des règles jugées (Muri, Mura). Le script prépare images et contexte ; il ne
// rend aucun verdict. Chaque mesure range ses candidats dans ctx.candidats et ses images dans ctx.extraits
// (recadrages) ou ctx.planches (premier écran flou à cadres).

import { normaliserTexte, synonymes } from '../lexiques.mjs';
import { blocsEtatsVides, cadreSansCoupure, champVoisin, rectTitreSection, titreVoisin, union } from './voisinage.mjs';

export { hierRegard } from './regard.mjs';

const MAX_CANDIDATS = 30;
const MARGE_TERME = 48;
const resultat = (ctx, regle, candidats, vide) => {
  ctx.candidats.set(regle, candidats);
  if (candidats.length === 0) return vide;
  return { valeur: candidats.length, occurrences: [], candidats };
};
const contenu = (a, b) => b[0] >= a[0] - 1 && b[1] >= a[1] - 1 && b[0] + b[2] <= a[0] + a[2] + 1 && b[1] + b[3] <= a[1] + a[3] + 1;

// ---------- ERG-ETAT-VIDE ----------

/**
 * ERG-ETAT-VIDE : un candidat par bloc d'état vide (zones qui se touchent réunies : tableau vide et message dessous),
 * recadré sur le bloc entier et le titre de sa section, marge comprise, sans couper un texte ; Q3 (bouton ou lien
 * atteignable dans le cadre) vérifiée par le script.
 */
export function etatsVides(ctx) {
  const candidats = [];
  for (const v of ctx.principales().map((x) => ctx.atteignable(x))) {
    for (const bloc of blocsEtatsVides(ctx, v)) {
      if (!v.captures?.brute || candidats.length >= MAX_CANDIDATS) continue;
      const titre = rectTitreSection(ctx, v, bloc.e);
      const cadre = cadreSansCoupure(ctx, v, titre ? union(bloc.rect, titre) : bloc.rect);
      const actions = [...v.composants.map((c) => c.e), ...v.liens.map((l) => l.e)];
      const q3 = actions.some((e) => { const r = ctx.element(v, e)?.rect; return r && contenu(cadre, r); });
      const image = `captures/a-juger/ERG-ETAT-VIDE-${v.page}-${v.vue}-${bloc.e}.png`;
      ctx.extraits.set(image, { rect: cadre, brute: v.captures.brute, maxL: 800, maxH: 600, marge: 0 });
      candidats.push({ page: v.page, vue: v.vue, images: [image], contexte: { motif: bloc.motif, Q3: q3 ? 'OUI' : 'NON' } });
    }
  }
  return resultat(ctx, 'ERG-ETAT-VIDE', candidats, { statut: 'non-observe', valeur: null, occurrences: [], details: 'aucun état vide visible' });
}

// ---------- ERG-SIGN-ICONE-CONVENTION ----------

/** ERG-SIGN-ICONE-CONVENTION : contrôle sans texte ni infobulle, recadré à 48 × 48 et agrandi deux fois. */
export function iconesSeules(ctx) {
  const candidats = [];
  const vues = new Set();
  for (const v of ctx.vuesReference()) {
    for (const i of (v.icones ?? []).filter((x) => !x.infobulle)) {
      const r = (i.icone && ctx.element(v, i.icone)?.rect) || ctx.element(v, i.e)?.rect;
      const cle = `${i.nom}|${r?.[2]}x${r?.[3]}`;
      if (!r || !v.captures?.brute || vues.has(cle) || candidats.length >= MAX_CANDIDATS) continue;
      vues.add(cle);
      const [cx, cy] = [r[0] + r[2] / 2, r[1] + r[3] / 2];
      const image = `captures/a-juger/ERG-SIGN-ICONE-CONVENTION-${v.page}-${v.vue}-${i.e}.png`;
      ctx.extraits.set(image, { rect: [Math.round(cx - 24), Math.round(cy - 24), 48, 48], brute: v.captures.brute, marge: 0, maxL: 48, maxH: 48, agrandir: 2 });
      candidats.push({ page: v.page, vue: v.vue, images: [image], contexte: { nomAccessible: i.nom || null } });
    }
  }
  return resultat(ctx, 'ERG-SIGN-ICONE-CONVENTION', candidats, { statut: 'non-observe', valeur: null, occurrences: [], details: 'aucun contrôle à icône seule sans infobulle' });
}

// ---------- TXT-ERREUR-CAUSE-SOLUTION ----------

/** TXT-ERREUR-CAUSE-SOLUTION : texte exact du message, champ concerné, recadrage du champ et du message. */
export function erreursCauseSolution(ctx) {
  const candidats = [];
  for (const v of ctx.principales()) {
    for (const x of v.erreurs ?? []) {
      const champ = (v.champs ?? []).find((c) => c.e === x.champ);
      const rMessage = ctx.element(v, x.e)?.rect;
      const rChamp = champ ? ctx.element(v, champ.e)?.rect ?? champ.rect : null;
      const image = `captures/a-juger/TXT-ERREUR-CAUSE-SOLUTION-${v.page}-${v.vue}-${x.e}.png`;
      if (rMessage && v.captures?.brute) ctx.extraits.set(image, { rect: rChamp ? union(rMessage, rChamp) : rMessage, brute: v.captures.brute, maxL: 800, maxH: 400 });
      candidats.push({ page: v.page, vue: v.vue, images: rMessage ? [image] : [], contexte: { message: x.texte, champ: champ?.libelle || champ?.nomMaison || champ?.placeholder || null } });
    }
  }
  return resultat(ctx, 'TXT-ERREUR-CAUSE-SOLUTION', candidats.slice(0, MAX_CANDIDATS), { statut: 'non-observe', valeur: null, occurrences: [], details: 'aucun message d\'erreur visible sans agir' });
}

// ---------- TXT-TERME-SYNONYMES ----------

const TYPES = Object.freeze({ bouton: 'bouton', lien: 'lien', onglet: 'onglet', titre: 'titre' });

/** Premier libellé d'action ou de navigation contenant chaque membre d'un groupe de synonymes. */
function membresTrouves(ctx, groupe) {
  const trouves = new Map();
  for (const v of ctx.principales()) {
    for (const t of (v.textes ?? []).filter((x) => TYPES[x.role] && x.role !== 'titre')) {
      const texte = ` ${normaliserTexte(t.texte)} `;
      for (const m of groupe.membres) {
        if (!trouves.has(m) && texte.includes(` ${m} `)) trouves.set(m, { v, page: v.page, vue: v.vue, e: t.e, type: TYPES[t.role], texte: t.texte });
      }
    }
  }
  return trouves;
}

/** Un terme pour le juge : où il est, son texte, son voisinage (titre de section ou de carte, champ) et son recadrage. */
function terme(ctx, { v, ...t }) {
  const rect = ctx.element(v, t.e)?.rect;
  const image = rect && v.captures?.brute ? `captures/a-juger/TXT-TERME-SYNONYMES-${t.page}-${t.vue}-${t.e}.png` : null;
  if (image) ctx.extraits.set(image, { rect, brute: v.captures.brute, maxL: 600, maxH: 300, marge: MARGE_TERME });
  return { ...t, voisin: { titre: titreVoisin(ctx, v, t.e), champ: champVoisin(ctx, v, t.e) }, image };
}

/** TXT-TERME-SYNONYMES : paires de membres différents d'un même groupe trouvées dans le produit. */
export function termesSynonymes(ctx) {
  const candidats = [];
  for (const g of synonymes(ctx.lexiques)) {
    const trouves = [...membresTrouves(ctx, g).entries()].filter(([, a], i, tous) => tous.findIndex(([, b]) => b.e === a.e && b.page === a.page) === i);
    for (let i = 0; i < trouves.length; i += 1) {
      for (let j = i + 1; j < trouves.length && candidats.length < MAX_CANDIDATS; j += 1) {
        const [a, b] = [terme(ctx, trouves[i][1]), terme(ctx, trouves[j][1])];
        candidats.push({ page: a.page, vue: a.vue, images: [a.image, b.image].filter(Boolean), contexte: { groupe: g.id, distinctPossible: g.distinctPossible, a, b } });
      }
    }
  }
  return resultat(ctx, 'TXT-TERME-SYNONYMES', candidats, { valeur: 0, occurrences: [] });
}
