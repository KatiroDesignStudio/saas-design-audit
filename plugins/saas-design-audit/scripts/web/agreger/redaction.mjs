// saas-design-audit : rédaction mesurée. Registre, forme des boutons, casse, typographie française, termes,
// langue, jargon, liens, titres de page, messages d'erreur. Textes déjà masqués (chiffres en #) à la collecte.

import { generiques, motsAide, normaliserTexte, termes, verbes } from '../lexiques.mjs';
import { occurrence } from './contexte.mjs';

const NON_APPLICABLE_FR = { statut: 'non-applicable', valeur: null, occurrences: [], details: 'aucune page déclarée en français' };
const NON_OBSERVE_ERREUR = { statut: 'non-observe', valeur: null, occurrences: [], details: 'aucun message d\'erreur visible sans agir' };
const ROLES_ACTION = new Set(['bouton', 'lien', 'onglet']);
const MOTS_OUTILS = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'et', 'ou', 'a', 'à', 'au', 'aux', 'en', 'pour', 'sur', 'avec', 'par', 'un', 'une',
  'the', 'of', 'and', 'to', 'for', 'in', 'on', 'an', 'or', 'by', 'with', 'vs']);

export const estFrancais = (lang) => /^fr\b/i.test(lang ?? '');
const mots = (t) => normaliserTexte(t).split(' ').filter(Boolean);
const contient = (texte, terme) => ` ${normaliserTexte(texte)} `.includes(` ${terme} `);
/** Recours d'un message d'erreur : réessayer, ou un lien vers l'aide (lexique liens-aide). */
const RECOURS_REESSAI = Object.freeze(['reessayer', 'recommencer', 'retry']);

/** Textes des vues bureau (ou mobile à défaut), avec leur vue. */
const textes = (ctx, filtre = () => true) => ctx.principales().flatMap((v) => (v.textes ?? []).filter(filtre).map((t) => ({ v, t })));
const textesFr = (ctx, filtre = () => true) => textes(ctx, (t) => estFrancais(t.lang) && filtre(t));
const aucunFr = (ctx) => !ctx.principales().some((v) => estFrancais(v.document?.lang));

/** Garde la première occurrence de chaque clé. */
function uniques(liste, cle) {
  const vus = new Set();
  return liste.filter((x) => {
    const k = cle(x);
    if (vus.has(k)) return false;
    vus.add(k);
    return true;
  });
}
const parLibelle = (liste) => uniques(liste, ({ t }) => normaliserTexte(t.texte));

// ---------- registre et forme des boutons ----------

// Bornes de mot Unicode : \b ne connaît que l'ASCII et trouverait « tes » dans « Êtes-vous ».
const TU = /(?<![\p{L}\p{N}])(tu|te|toi|ton|ta|tes)(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])t[’'](?=\p{L})/iu;
const VOUS = /(?<![\p{L}\p{N}])(vous|votre|vos)(?![\p{L}\p{N}])/iu;
/** Premier mot terminé par « é » (participe : « Terminé ») : jamais un impératif, même si, sans accent, il en a la forme. */
const PARTICIPE = /^[^\p{L}]*\p{L}*?(é|ée|és|ées)(?![\p{L}])/iu;

/** TXT-REGISTRE-TU-VOUS : {tu, vous} textes ; valeurSeuil = le plus petit des deux. */
export function registre(ctx) {
  if (aucunFr(ctx)) return NON_APPLICABLE_FR;
  const v = verbes(ctx.lexiques);
  const premier = (t) => mots(t.texte)[0] ?? '';
  const liste = parLibelle(textesFr(ctx));
  const imperatifTu = (t) => ROLES_ACTION.has(t.role) && !PARTICIPE.test(t.texte) && v.imp2s.has(premier(t)) && !v.infinitifs.has(premier(t));
  const tu = liste.filter(({ t }) => TU.test(t.texte) || imperatifTu(t));
  const vous = liste.filter(({ t }) => VOUS.test(t.texte) || (ROLES_ACTION.has(t.role) && v.imp2p.has(premier(t))));
  const minoritaire = tu.length <= vous.length ? tu : vous;
  const occurrences = minoritaire.length && tu.length && vous.length
    ? minoritaire.map(({ v: vue, t }) => occurrence(vue, t.e, `« ${t.texte} » (${minoritaire === tu ? 'tutoiement' : 'vouvoiement'})`)) : [];
  return { valeur: { tu: tu.length, vous: vous.length }, valeurSeuil: Math.min(tu.length, vous.length), occurrences };
}

/** Forme du premier mot d'un bouton : infinitif, impératif, ou null (pas un verbe). */
export function formeVerbe(texte, lex) {
  const m = mots(texte);
  if (m.length === 0) return null;
  const deux = m.slice(0, 2).join(' ');
  if (lex.infinitifs.has(deux) || lex.infinitifs.has(m[0])) return 'infinitif';
  if (lex.imp2p.has(deux) || lex.imp2p.has(m[0])) return 'imperatif';
  if (lex.exceptions.has(m[0]) || m[0].length < 4) return null;
  if (/(er|ir|re|oir)$/.test(m[0])) return 'infinitif';
  return /ez$/.test(m[0]) ? 'imperatif' : null;
}

/** TXT-BOUTON-MODE : {infinitif, imperatif} libellés distincts ; niveau 1 si les deux formes coexistent nettement. */
export function boutonMode(ctx) {
  if (aucunFr(ctx)) return NON_APPLICABLE_FR;
  const lex = verbes(ctx.lexiques);
  const boutons = parLibelle(textesFr(ctx, (t) => t.role === 'bouton')).map((x) => ({ ...x, forme: formeVerbe(x.t.texte, lex) }));
  const inf = boutons.filter((b) => b.forme === 'infinitif');
  const imp = boutons.filter((b) => b.forme === 'imperatif');
  const minoritaire = inf.length <= imp.length ? inf : imp;
  const niveau = inf.length > 2 && imp.length > 2 && minoritaire.length / (inf.length + imp.length) >= 0.1 ? 1 : 0;
  const occurrences = niveau ? minoritaire.map(({ v, t }) => occurrence(v, t.e, `« ${t.texte} »`)) : [];
  return { valeur: { infinitif: inf.length, imperatif: imp.length }, valeurSeuil: niveau, occurrences };
}

/** TXT-BOUTON-PERSONNE : libellés à « mon, ma, mes » et à « votre, vos » ; niveau 1 si chacun sur plus de 2 libellés. */
export function boutonPersonne(ctx) {
  if (aucunFr(ctx)) return NON_APPLICABLE_FR;
  const libelles = parLibelle(textesFr(ctx, (t) => ROLES_ACTION.has(t.role)));
  const premiere = libelles.filter(({ t }) => /\b(mon|ma|mes)\b/.test(normaliserTexte(t.texte)));
  const deuxieme = libelles.filter(({ t }) => /\b(votre|vos)\b/.test(normaliserTexte(t.texte)));
  const niveau = premiere.length > 2 && deuxieme.length > 2 ? 1 : 0;
  const minoritaire = premiere.length <= deuxieme.length ? premiere : deuxieme;
  const occurrences = niveau ? minoritaire.map(({ v, t }) => occurrence(v, t.e, `« ${t.texte} »`)) : [];
  return { valeur: { premiere: premiere.length, deuxieme: deuxieme.length }, valeurSeuil: niveau, occurrences };
}

/** TXT-BOUTON-GENERIQUE : bouton au libellé générique (« Envoyer » toléré avec une zone de texte libre). */
export function boutonGenerique(ctx) {
  const liste = generiques(ctx.lexiques, 'bouton');
  const occurrences = textes(ctx, (t) => t.role === 'bouton').filter(({ t }) => {
    const entree = liste.get(normaliserTexte(t.texte));
    return entree && !(entree.toleranceZoneTexte && t.zoneTexte);
  }).map(({ v, t }) => occurrence(v, t.e, `« ${t.texte} »`));
  return { valeur: occurrences.length, occurrences };
}

// ---------- casse ----------

const CIVILITE = /^(M|MM|Mme|Mmes|Mlle|Mlles|Me|Dr|Pr)\.?$/;

/** Style de casse d'un libellé de deux mots ou plus : phrase, chaqueMot, ou null (indécidable). */
export function styleCasse(texte, nomsPropres = []) {
  const propres = new Set(nomsPropres.map((n) => n.toLowerCase()));
  const brut = String(texte).split(/[\s/·|–—-]+/).filter((m) => /\p{L}/u.test(m));
  // Un mot qui suit une civilité (« M. Martin ») est un nom propre.
  const apresCivilite = new Set(brut.map((m, i) => (i > 0 && CIVILITE.test(brut[i - 1]) ? i : -1)).filter((i) => i > 0));
  const significatifs = brut.slice(1).filter((m, i) => !apresCivilite.has(i + 1) && m.length >= 3 && !MOTS_OUTILS.has(m.toLowerCase())
    && !propres.has(m.toLowerCase().replace(/[^\p{L}]/gu, '')) && !(m === m.toUpperCase() && m.length <= 6));
  if (brut.length < 2 || significatifs.length === 0 || !/^\p{Lu}/u.test(brut[0])) return null;
  const majuscules = significatifs.filter((m) => /^\p{Lu}/u.test(m)).length;
  if (majuscules === significatifs.length) return 'chaqueMot';
  return majuscules === 0 ? 'phrase' : null;
}

const ROLES_CASSE = new Set(['bouton', 'lien', 'titre', 'onglet']);
/**
 * Un bouton fait de plusieurs textes empilés (« Langue » puis « Français », « Épicerie Martin » puis le montant) est
 * une ligne de données (nom, valeur), pas un libellé : sa casse ne se juge pas.
 */
const estLigneDeDonnees = (t) => Array.isArray(t.parties) && t.parties.length > 1;
const libellesCasse = (ctx, fr) => parLibelle((fr ? textesFr : textes)(ctx, (t) => ROLES_CASSE.has(t.role) && !estLigneDeDonnees(t)))
  .map((x) => ({ ...x, style: styleCasse(x.t.texte, ctx.audit?.nomsPropres ?? []) })).filter((x) => x.style);

/** TXT-CASSE-MIXTE : {phrase, chaqueMot} ; niveau 1 si chacun sur au moins 3 libellés. */
export function casseMixte(ctx) {
  const liste = libellesCasse(ctx, false);
  const phrase = liste.filter((x) => x.style === 'phrase');
  const chaque = liste.filter((x) => x.style === 'chaqueMot');
  const niveau = phrase.length >= 3 && chaque.length >= 3 ? 1 : 0;
  const minoritaire = phrase.length < chaque.length ? phrase : chaque;
  const occurrences = niveau ? minoritaire.map(({ v, t }) => occurrence(v, t.e, `« ${t.texte} »`, 'text-transform')) : [];
  return { valeur: { phrase: phrase.length, chaqueMot: chaque.length }, valeurSeuil: niveau, occurrences };
}

/** TXT-CASSE-FR-PHRASE : libellés français à majuscule à chaque mot ; niveau 2 si des noms propres sont déclarés. */
export function casseFrancaise(ctx) {
  if (aucunFr(ctx)) return NON_APPLICABLE_FR;
  const liste = libellesCasse(ctx, true).filter((x) => x.style === 'chaqueMot');
  const niveau = liste.length === 0 ? 0 : (ctx.audit?.nomsPropres ?? []).length ? 2 : 1;
  return { valeur: liste.length, valeurSeuil: niveau, occurrences: liste.map(({ v, t }) => occurrence(v, t.e, `« ${t.texte} »`, 'text-transform')) };
}

// ---------- typographie ----------

const BLANC = /[\s\u00a0\u202f]/;
const PONCTUATION_HAUTE = /([;!?:])(?=[\s\u00a0\u202f]|$)/g;

/** Espace manquante devant la ponctuation haute ou dans les guillemets (fr-CA : seulement les deux-points). */
export function espaceManquante(texte, lang = 'fr') {
  const t = String(texte);
  if (/https?:\/\/|`|[{}]/.test(t)) return false;
  const canadien = /^fr-ca$/i.test(lang);
  for (const m of t.matchAll(PONCTUATION_HAUTE)) {
    const avant = t[m.index - 1];
    if (m.index === 0 || BLANC.test(avant) || /[;!?:#\d]/.test(avant)) continue;
    if (!canadien || m[1] === ':') return true;
  }
  return !canadien && (/«[^\s\u00a0\u202f]/.test(t) || /[^\s\u00a0\u202f]»/.test(t));
}

/** TXT-TYPO-ESPACE-PONCT : textes français sans espace devant « : ; ! ? » ou dans les guillemets. */
export function espacePonctuation(ctx) {
  if (aucunFr(ctx)) return NON_APPLICABLE_FR;
  const occurrences = parLibelle(textesFr(ctx, (t) => t.role !== 'placeholder')).filter(({ t }) => espaceManquante(t.texte, t.lang))
    .map(({ v, t }) => occurrence(v, t.e, `« ${t.texte.slice(0, 60)} »`));
  return { valeur: occurrences.length, occurrences };
}

/** TXT-TYPO-APOSTROPHE : mélange d'apostrophes droites et courbes, ou de « ... » et « … ». */
export function apostrophes(ctx) {
  const liste = parLibelle(textes(ctx));
  const avec = (re) => liste.filter(({ t }) => re.test(t.texte));
  const droites = avec(/\p{L}'\p{L}/u);
  const courbes = avec(/\p{L}’\p{L}/u);
  const troisPoints = avec(/\.\.\./);
  const unique = liste.filter(({ t }) => /…/.test(t.texte.length >= 299 ? t.texte.slice(0, -1) : t.texte));
  const melange = (droites.length && courbes.length) || (troisPoints.length && unique.length);
  const cites = [...(droites.length && courbes.length ? (droites.length <= courbes.length ? droites : courbes) : []),
    ...(troisPoints.length && unique.length ? (troisPoints.length <= unique.length ? troisPoints : unique) : [])];
  return { valeur: { droites: droites.length, courbes: courbes.length }, valeurSeuil: melange ? 1 : 0, occurrences: cites.map(({ v, t }) => occurrence(v, t.e, `« ${t.texte.slice(0, 60)} »`)) };
}

// ---------- termes ----------

/** TXT-TERME-VARIANTE-ORTHO : mots écrits de plusieurs façons (trait d'union, espace) dans le produit. */
export function variantesOrtho(ctx) {
  const formes = new Map();
  const noter = (cle, forme, v, t) => {
    const f = formes.get(cle) ?? new Map();
    if (!f.has(forme)) f.set(forme, occurrence(v, t.e, `« ${forme} »`));
    formes.set(cle, f);
  };
  const liste = textes(ctx);
  for (const { v, t } of liste) {
    for (const mot of String(t.texte).toLowerCase().match(/[\p{L}]+(?:-[\p{L}]+)*/gu) ?? []) if (mot.length > 2) noter(mot.replace(/-/g, ''), mot, v, t);
  }
  for (const { v, t } of liste) {
    // Paires de mots séparés par une espace seulement (« en ligne » face à « enligne »), jamais par un trait d'union.
    const m = String(t.texte).toLowerCase().split(/\s+/).map((x) => x.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''));
    for (let i = 0; i + 1 < m.length; i += 1) {
      if (/^\p{L}+$/u.test(m[i]) && /^\p{L}+$/u.test(m[i + 1]) && formes.has(m[i] + m[i + 1])) noter(m[i] + m[i + 1], `${m[i]} ${m[i + 1]}`, v, t);
    }
  }
  const multiples = [...formes.entries()].filter(([, f]) => f.size > 1).sort(([a], [b]) => (a < b ? -1 : 1));
  return { valeur: multiples.length, occurrences: multiples.flatMap(([, f]) => [...f.values()]) };
}

/** TXT-LANGUE-MELANGE : textes français contenant des mots anglais d'interface ; 2 si un bouton ou un lien. */
export function langueMelange(ctx) {
  if (aucunFr(ctx)) return NON_APPLICABLE_FR;
  const anglais = [...termes(ctx.lexiques, 'anglais-interface', 'interface'), ...termes(ctx.lexiques, 'anglais-interface', 'mot-vide')];
  const touches = parLibelle(textesFr(ctx)).filter(({ t }) => anglais.some((m) => contient(t.texte, m)));
  const actions = touches.filter(({ t }) => ROLES_ACTION.has(t.role));
  const niveau = actions.length ? 2 : touches.length ? 1 : 0;
  return {
    valeur: { actions: actions.length, autres: touches.length - actions.length }, valeurSeuil: niveau,
    occurrences: touches.map(({ v, t }) => occurrence(v, t.e, `« ${t.texte.slice(0, 60)} »`)),
  };
}

/**
 * Texte sans ses mots qui contiennent un chiffre masqué (« ID-#-# », numéro de facture) : la collecte remplace les
 * chiffres par #, et ce qui reste d'un numéro n'est pas un terme technique.
 */
export const sansCodesMasques = (texte) => String(texte).split(/\s+/).filter((m) => !m.includes('#')).join(' ');

/** TXT-JARGON-TECHNIQUE : textes visibles contenant un terme technique ; niveau selon le public déclaré. */
export function jargon(ctx) {
  const liste = termes(ctx.lexiques, 'jargon');
  const occurrences = parLibelle(textes(ctx, (t) => t.role !== 'placeholder')).filter(({ t }) => liste.some((m) => contient(sansCodesMasques(t.texte), m)))
    .map(({ v, t }) => occurrence(v, t.e, `« ${t.texte.slice(0, 60)} »`));
  const niveau = occurrences.length === 0 ? 0 : ctx.audit?.publicDeveloppeur === 'en-partie' ? 1 : 2;
  return { valeur: occurrences.length, valeurSeuil: niveau, occurrences };
}

// ---------- liens et titres ----------

/** TXT-LIEN-GENERIQUE : lien à l'intitulé générique, sans nom accessible qui le complète. */
export function lienGenerique(ctx) {
  const liste = generiques(ctx.lexiques, 'lien');
  const occurrences = textes(ctx, (t) => t.role === 'lien' && liste.has(normaliserTexte(t.texte)))
    .filter(({ t }) => !t.nom || normaliserTexte(t.nom) === normaliserTexte(t.texte)).map(({ v, t }) => occurrence(v, t.e, `« ${t.texte} »`));
  return { valeur: occurrences.length, occurrences };
}

/** TXT-LIEN-DOUBLON : même intitulé vers des destinations différentes sur une page. */
export function lienDoublon(ctx) {
  const occurrences = ctx.principales().flatMap((v) => {
    const parTexte = new Map();
    for (const l of v.liens ?? []) {
      const cle = normaliserTexte(l.texte);
      if (!cle || !l.chemin) continue;
      parTexte.set(cle, [...(parTexte.get(cle) ?? []), l]);
    }
    return [...parTexte.values()].filter((ls) => new Set(ls.map((l) => l.chemin)).size > 1)
      .map((ls) => occurrence(v, ls[0].e, `« ${ls[0].texte} » vers ${[...new Set(ls.map((l) => l.chemin))].join(', ')}`));
  });
  return { valeur: occurrences.length, occurrences };
}

/** TXT-TITRE-PAGE-UNIQUE : pages au titre vide ou partagé avec une autre page. */
export function titresPages(ctx) {
  const vues = ctx.principales();
  const compte = new Map();
  for (const v of vues) compte.set(normaliserTexte(v.document?.titre), (compte.get(normaliserTexte(v.document?.titre)) ?? 0) + 1);
  const occurrences = vues.filter((v) => !normaliserTexte(v.document?.titre) || compte.get(normaliserTexte(v.document?.titre)) > 1)
    .map((v) => occurrence(v, null, v.document?.titre ? `titre « ${v.document.titre} » partagé` : 'titre vide'));
  return { valeur: occurrences.length, occurrences };
}

// ---------- messages d'erreur ----------

export const CODE_TECHNIQUE = /\b(undefined|null|nan)\b|\[object object\]|\b[a-z]+(exception|error)\b|\berr_[a-z_]+|\{\s*"|\b0x[0-9a-f]+|\b(erreur|error|code)\s*:?\s*#/i;
const erreurs = (ctx) => ctx.principales().flatMap((v) => (v.erreurs ?? []).map((x) => ({ v, x })));

/** TXT-ERREUR-CODE-TECHNIQUE : message d'erreur qui montre un code ou un terme technique. */
export function erreurCodeTechnique(ctx) {
  const liste = erreurs(ctx);
  if (liste.length === 0) return NON_OBSERVE_ERREUR;
  const occurrences = liste.filter(({ x }) => CODE_TECHNIQUE.test(x.texte)).map(({ v, x }) => occurrence(v, x.e, `« ${x.texte.slice(0, 80)} »`));
  return { valeur: occurrences.length, occurrences };
}

/** TXT-ERREUR-GENERIQUE : message d'erreur générique de 6 mots au plus ; niveau 1 si « Réessayer » ou contact visible. */
export function erreurGenerique(ctx) {
  const liste = erreurs(ctx);
  if (liste.length === 0) return NON_OBSERVE_ERREUR;
  const phrases = [...generiques(ctx.lexiques, 'erreur').keys()];
  const touchees = liste.filter(({ x }) => mots(x.texte).length <= 6 && phrases.some((p) => contient(x.texte, p)));
  const motsRecours = [...RECOURS_REESSAI, ...motsAide(ctx.lexiques)];
  const recours = (v) => (v.textes ?? []).some((t) => ROLES_ACTION.has(t.role) && motsRecours.some((m) => contient(t.texte, m)));
  const niveau = touchees.length === 0 ? 0 : touchees.every(({ v }) => recours(v)) ? 1 : 2;
  return { valeur: touchees.length, valeurSeuil: niveau, occurrences: touchees.map(({ v, x }) => occurrence(v, x.e, `« ${x.texte} »`)) };
}
