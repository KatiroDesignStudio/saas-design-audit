// saas-design-audit : ergonomie mesurée. Titres, lisibilité du texte, actions (principale, occultée, dominante,
// destructrice), recouvrement du premier écran.

import { virgule } from '../../lib/commun.mjs';
import { parametre, seuilDeGravite } from '../../lib/regles.mjs';
import { occurrence } from './contexte.mjs';
import { accent, actionPrincipale, destructeurs, estDestructeur, estPrimaire } from './composants.mjs';

const arrondi1 = (n) => Math.round(n * 10) / 10;
const NON_OBSERVE = (details) => ({ statut: 'non-observe', valeur: null, occurrences: [], details });
const NON_MESURABLE = (details) => ({ statut: 'non-mesurable', valeur: null, occurrences: [], details });

/** Médiane pondérée : [{x, poids}]. */
export function medianePonderee(liste) {
  const tries = [...liste].filter((p) => p.poids > 0).sort((a, b) => a.x - b.x);
  const total = tries.reduce((a, p) => a + p.poids, 0);
  let cumul = 0;
  for (const p of tries) {
    cumul += p.poids;
    if (cumul >= total / 2) return p.x;
  }
  return null;
}

// ---------- titres ----------

/** ERG-H1-PRESENT : pages sans titre de niveau 1 visible, ou avec plusieurs. */
export function h1Present(ctx) {
  const occurrences = ctx.vuesReference().flatMap((v) => {
    const h1 = (v.titres ?? []).filter((t) => t.niveau === 1 && !t.masque);
    if (h1.length === 1) return [];
    return [occurrence(v, h1[1]?.e ?? null, h1.length === 0 ? 'aucun titre de niveau 1' : `${h1.length} titres de niveau 1`)];
  });
  return { valeur: occurrences.length, occurrences };
}

/** ERG-TITRES-ORDRE : saut de plus d'un niveau par rapport au titre précédent. */
export function titresOrdre(ctx) {
  const occurrences = ctx.vuesReference().flatMap((v) => {
    const titres = (v.titres ?? []).filter((t) => !t.masque);
    return titres.slice(1).filter((t, i) => t.niveau > titres[i].niveau + 1)
      .map((t) => occurrence(v, t.e, `niveau ${t.niveau} après un niveau ${titres[titres.indexOf(t) - 1].niveau}`));
  });
  return { valeur: occurrences.length, occurrences };
}

/** Taille de corps d'une vue : médiane des caractères des textes courants. */
const corpsDe = (v) => medianePonderee((v.textes ?? []).filter((t) => t.role === 'texte' && t.taille).map((t) => ({ x: t.taille, poids: t.longueur ?? 0 })));

/** ERG-TITRES-TAILLE : titre plus petit (ou pareil) qu'un titre de niveau inférieur, ou plus petit que le texte courant. */
export function titresTaille(ctx) {
  const occurrences = ctx.vuesReference().flatMap((v) => {
    const titres = (v.titres ?? []).filter((t) => !t.masque);
    const corps = corpsDe(v);
    return titres.flatMap((t) => {
      const plusFort = titres.find((u) => u.niveau > t.niveau && (u.taille > t.taille || (u.taille === t.taille && u.graisse === t.graisse)));
      if (plusFort) return [occurrence(v, t.e, `niveau ${t.niveau} en ${virgule(t.taille)} px, niveau ${plusFort.niveau} en ${virgule(plusFort.taille)} px`, 'font-size')];
      return corps && t.taille < corps ? [occurrence(v, t.e, `niveau ${t.niveau} en ${virgule(t.taille)} px, texte courant en ${virgule(corps)} px`, 'font-size')] : [];
    });
  });
  return { valeur: occurrences.length, occurrences };
}

// ---------- lisibilité ----------

/** ERG-TEXTE-CORPS : médiane pondérée du texte courant (vue de référence) face au plancher du type de produit. */
export function texteCorps(ctx, regle) {
  const textes = ctx.vuesReference().flatMap((v) => (v.textes ?? []).filter((t) => t.role === 'texte' && t.taille && t.zone !== 'pied').map((t) => ({ v, t })));
  if (textes.length === 0) return NON_OBSERVE('aucun texte courant');
  const mediane = medianePonderee(textes.map(({ t }) => ({ x: t.taille, poids: t.longueur ?? 0 })));
  const plancher = ['grand-public', 'site-et-app'].includes(ctx.audit?.typeProduit)
    ? parametre(regle, 'plancherGrandPublicPx') : parametre(regle, 'plancherPx');
  const exemple = textes.find(({ t }) => t.taille === mediane);
  const occurrences = mediane < plancher && exemple ? [occurrence(exemple.v, exemple.t.e, `texte courant en ${virgule(mediane)} px pour ${plancher}`, 'font-size')] : [];
  // Écart arrondi au dixième supérieur : une médiane de 15,99 px pour 16 compte 0,1, jamais 0 (preuve sans écart).
  const ecart = mediane < plancher ? Math.ceil((plancher - mediane) * 10) / 10 : 0;
  return { valeur: { mediane, plancher }, valeurSeuil: ecart, occurrences };
}

/** ERG-TEXTE-MIN : part des caractères sous taillePx (mobile, hors pied) et contrôles au texte sous taillePx. */
export function texteMin(ctx, regle) {
  const taille = parametre(regle, 'taillePx');
  const partMax = parametre(regle, 'partPourcent');
  const vues = ctx.vuesOk('mobile');
  if (vues.length === 0) return NON_MESURABLE('vue mobile non collectée');
  const textes = vues.flatMap((v) => (v.textes ?? []).filter((t) => t.taille && t.zone !== 'pied').map((t) => ({ v, t })));
  const total = textes.reduce((a, { t }) => a + (t.longueur ?? 0), 0);
  const petits = textes.filter(({ t }) => t.taille < taille);
  const part = total ? arrondi1((petits.reduce((a, { t }) => a + (t.longueur ?? 0), 0) / total) * 100) : 0;
  const controles = petits.filter(({ t }) => ['bouton', 'lien', 'onglet'].includes(t.role));
  const occurrences = (part > partMax ? petits : controles).map(({ v, t }) => occurrence(v, t.e, `${virgule(t.taille)} px`, 'font-size'));
  return { valeur: { part, controles: controles.length }, valeurSeuil: part > partMax || controles.length > 0 ? 1 : 0, occurrences };
}

/** Blocs de texte courant d'au moins n lignes (vue de référence). */
const blocs = (ctx, minLignes) => ctx.vuesReference().flatMap((v) => (v.textes ?? [])
  .filter((t) => t.role === 'texte' && (t.lignes ?? 0) >= minLignes && t.zone !== 'pied').map((t) => ({ v, t })));

/** ERG-TEXTE-LIGNE-LONGUEUR : caractères par ligne des blocs de 3 lignes et plus ; valeur = le plus grand. */
export function longueurLigne(ctx, regle) {
  const max = seuilDeGravite(regle, 'mineur');
  const liste = blocs(ctx, 3).map(({ v, t }) => ({ v, t, n: Math.round(t.longueur / t.lignes) }));
  if (liste.length === 0) return NON_OBSERVE('aucun bloc de texte de 3 lignes ou plus');
  const occurrences = liste.filter((x) => x.n > max).map(({ v, t, n }) => occurrence(v, t.e, `${n} caractères par ligne`, 'max-width'));
  return { valeur: Math.max(...liste.map((x) => x.n)), occurrences };
}

/** ERG-TEXTE-INTERLIGNE : hauteur de ligne sur taille des blocs de plus de 2 lignes ; valeur = le plus petit rapport. */
export function interligne(ctx, regle) {
  const min = seuilDeGravite(regle, 'mineur');
  const liste = blocs(ctx, 3).filter(({ t }) => t.interligne && t.taille).map(({ v, t }) => ({ v, t, r: Math.round((t.interligne / t.taille) * 100) / 100 }));
  if (liste.length === 0) return NON_OBSERVE('aucun bloc de texte de plus de 2 lignes');
  const occurrences = liste.filter((x) => x.r < min).map(({ v, t, r }) => occurrence(v, t.e, `interligne ${virgule(r)}`, 'line-height'));
  return { valeur: Math.min(...liste.map((x) => x.r)), occurrences };
}

// ---------- actions ----------

const VUES_ACTION = ['desktop', 'mobile'];
const vuesAction = (ctx) => VUES_ACTION.flatMap((n) => ctx.vuesOk(n)).map((v) => ctx.atteignable(v));

/** ERG-ACTION-OCCULTEE : contrôle du premier écran couvert par un élément fixe ; 2 si c'est l'action principale. */
export function actionOccultee(ctx) {
  let niveau = 0;
  const occurrences = vuesAction(ctx).flatMap((v) => {
    const principale = actionPrincipale(v, destructeurs(ctx))?.e;
    return (v.recouvrements?.occultees ?? []).map((o) => {
      niveau = Math.max(niveau, o.e === principale ? 2 : 1);
      return occurrence(v, o.e, o.e === principale ? 'action principale couverte' : 'contrôle couvert par un élément fixe');
    });
  });
  return { valeur: occurrences.length, valeurSeuil: niveau, occurrences };
}

/** Groupes d'actions principales d'une vue : les boutons répétés dans une liste comptent pour un. */
function primaires(v, mots) {
  const liste = (v.composants ?? []).filter((c) => estPrimaire(c, mots));
  const repetes = liste.filter((c) => c.repete);
  return [...liste.filter((c) => !c.repete), ...(repetes.length ? [repetes[0]] : [])];
}

/** ERG-ACTION-PRIMAIRE-UNIQUE : plus grand nombre de boutons au style d'action principale sur une vue. */
export function primaireUnique(ctx) {
  const comptes = vuesAction(ctx).map((v) => ({ v, liste: primaires(v, destructeurs(ctx)) }));
  if (comptes.length === 0) return NON_OBSERVE('aucune vue');
  const max = Math.max(...comptes.map((x) => x.liste.length));
  const pire = comptes.find((x) => x.liste.length === max);
  const occurrences = max > 1 ? pire.liste.map((c) => occurrence(pire.v, c.e, `« ${c.texte} »`, 'background-color')) : [];
  return { valeur: max, occurrences };
}

const poids = (c) => (c.v?.w ?? 0) * (c.v?.h ?? 0) * accent(c);

/** ERG-ACTION-DOMINANCE : vues où une action secondaire pèse plus (surface × contraste) que l'action principale. */
export function dominance(ctx) {
  const occurrences = vuesAction(ctx).flatMap((v) => {
    const p = actionPrincipale(v, destructeurs(ctx));
    if (!p) return [];
    const rivale = (v.composants ?? []).filter((c) => c.e !== p.e && ['bouton', 'lien-bouton'].includes(c.type) && c.zone !== 'pied')
      .find((c) => poids(c) > poids(p) * 1.05);
    return rivale ? [occurrence(v, rivale.e, `« ${rivale.texte} » plus visible que « ${p.texte} »`, 'background-color')] : [];
  });
  return { valeur: occurrences.length, occurrences };
}

const bordsDistance = (a, b) => {
  const [ax, ay, al, ah] = a;
  const [bx, by, bl, bh] = b;
  return Math.hypot(Math.max(0, bx - (ax + al), ax - (bx + bl)), Math.max(0, by - (ay + ah), ay - (by + bh)));
};

/** ERG-ETAT-DESTRUCTIF-IDENT : bouton destructeur au style primaire, ou collé (moins de distancePx) à l'action principale. */
export function destructifIdentifiable(ctx, regle) {
  const mots = destructeurs(ctx);
  const distance = parametre(regle, 'distancePx');
  const occurrences = vuesAction(ctx).flatMap((v) => {
    const rect = (e) => ctx.element(v, e)?.rect;
    const principales = (v.composants ?? []).filter((c) => estPrimaire(c, mots));
    return (v.composants ?? []).filter((c) => ['bouton', 'lien-bouton'].includes(c.type) && estDestructeur(c.texte, mots)).flatMap((c) => {
      const stylePrimaire = c.v?.bg && principales.some((p) => p.v.bg === c.v.bg && p.v.c === c.v.c);
      const colle = principales.some((p) => rect(p.e) && rect(c.e) && bordsDistance(rect(p.e), rect(c.e)) < distance);
      if (!stylePrimaire && !colle) return [];
      return [occurrence(v, c.e, `« ${c.texte} » ${stylePrimaire ? 'au style de l\'action principale' : `à moins de ${distance} px de l'action principale`}`, 'background-color')];
    });
  });
  return { valeur: occurrences.length, occurrences };
}

/** ERG-CTRL-OVERLAY : plus grande part du premier écran couverte à l'arrivée par des éléments fixes (bandeaux compris). */
export function recouvrement(ctx) {
  const vues = vuesAction(ctx).filter((v) => v.recouvrements);
  if (vues.length === 0) return NON_MESURABLE('aucune vue mesurée');
  const pire = vues.reduce((a, v) => (v.recouvrements.part > a.recouvrements.part ? v : a));
  const occurrences = pire.recouvrements.part > 0 ? pire.recouvrements.couvrants.map((e) => occurrence(pire, e, `${virgule(pire.recouvrements.part)} % du premier écran couvert`)) : [];
  return { valeur: pire.recouvrements.part, occurrences };
}

