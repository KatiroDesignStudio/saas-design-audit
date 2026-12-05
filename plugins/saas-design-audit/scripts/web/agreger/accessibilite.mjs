// saas-design-audit : accessibilité, script seul (Pokayoke). Aucun jugement de pertinence en v1.

import { virgule } from '../../lib/commun.mjs';
import { contraste, depuisHex } from '../../lib/couleurs.mjs';
import { occurrence } from './contexte.mjs';

const VUES_MESURE = new Set(['desktop', 'mobile']);
const vuesMesure = (ctx) => ctx.vues.filter((v) => VUES_MESURE.has(v.vue));

/** RGAA-3.2 : textes sous le seuil de contraste ; indéterminé si aucun échec mais des fonds non calculables. */
export function contrastes(ctx) {
  const occurrences = [];
  let indetermines = 0;
  let wcagSeul = 0;
  for (const v of vuesMesure(ctx)) {
    for (const c of v.contrastes?.liste ?? []) {
      if (c.etat === 'indetermine') indetermines += 1;
      // Gras de 18,5 à 18,66 px : grand texte au RGAA (3:1), pas aux WCAG (4,5:1). Le plugin suit le RGAA et le dit.
      if (c.rgaaSeul && c.etat !== 'echec' && c.ratio < 4.5) wcagSeul += 1;
      if (c.etat !== 'echec') continue;
      occurrences.push(occurrence(v, c.e, `${c.couleur} sur ${c.fond} : ${virgule(c.ratio.toFixed(2))} pour ${virgule(c.seuil)}`, 'color'));
    }
  }
  const details = [
    indetermines ? `${indetermines} textes au fond non calculable, à vérifier` : null,
    wcagSeul ? `${wcagSeul} textes en gras de 18,5 à 18,66 px passent au RGAA (3:1) mais pas aux WCAG (4,5:1)` : null,
  ].filter(Boolean).join(' ; ') || undefined;
  if (occurrences.length === 0 && indetermines > 0) return { statut: 'indetermine', valeur: 0, occurrences: [], details };
  return { valeur: occurrences.length, occurrences, details };
}

const ROLES_ACTION = new Set(['button', 'link', 'tab', 'menuitem', 'switch']);
const ROLES_CHAMP = new Set(['textbox', 'combobox', 'searchbox', 'checkbox', 'radio', 'listbox', 'spinbutton', 'slider']);

/**
 * Éléments d'un rôle sans nom accessible (Chrome) ; désaccord avec le calcul maison : à vérifier.
 * sourcesExclues : sources de nom que la règle ne tient pas pour une étiquette (le placeholder d'un champ).
 */
function sansNom(ctx, roles, maison, sourcesExclues = new Set()) {
  const occurrences = [];
  let desaccords = 0;
  for (const v of vuesMesure(ctx)) {
    const nomsMaison = maison(v);
    for (const el of v.elements ?? []) {
      if (!roles.has(el.r) || el.nom === undefined) continue;
      const exclu = el.nom !== '' && sourcesExclues.has(el.nomSource);
      const vide = el.nom === '' || exclu;
      const videMaison = nomsMaison.has(el.e) ? nomsMaison.get(el.e) === '' : vide;
      if (vide !== videMaison) desaccords += 1;
      if (!vide || !videMaison) continue;
      const balise = el.a?.balise ?? el.r;
      occurrences.push(occurrence(v, el.e, exclu ? `${balise} nommé par son seul ${el.nomSource}` : `${balise} sans nom accessible`));
    }
  }
  return { valeur: occurrences.length, occurrences, details: desaccords ? `${desaccords} désaccords entre Chrome et le contrôle maison` : undefined };
}

/** RGAA-6.2 : bouton ou lien sans nom accessible. */
export const actionsSansNom = (ctx) => sansNom(ctx, ROLES_ACTION, (v) => new Map((v.icones ?? []).map((i) => [i.e, i.nom])));

/** RGAA-11.1 : champ sans nom accessible (le placeholder ne compte pas comme étiquette). */
export const champsSansNom = (ctx) => sansNom(ctx, ROLES_CHAMP, (v) => new Map((v.champs ?? []).map((c) => [c.e, c.nomMaison])), new Set(['placeholder']));

/** RGAA-11.5 : groupe de boutons radio ou de cases sans question annoncée ; niveau 2 si des boutons radio sont touchés. */
export function groupesSansQuestion(ctx) {
  const touches = ctx.vuesOk('desktop').flatMap((v) => (v.groupes ?? []).filter((g) => !g.regroupe).map((g) => ({ v, g })));
  const occurrences = touches.map(({ v, g }) => occurrence(v, g.membres[0], `${g.type === 'radio' ? 'boutons radio' : 'cases'} « ${g.nom} » (${g.membres.length}) sans légende`));
  const niveau = touches.length === 0 ? 0 : touches.some(({ g }) => g.type === 'radio') ? 2 : 1;
  return { valeur: occurrences.length, valeurSeuil: niveau, occurrences };
}

/** RGAA-1.1 : image porteuse d'information sans alternative (attribut alt absent, pas de nom). */
export function imagesSansAlternative(ctx) {
  const occurrences = ctx.vuesOk('desktop').flatMap((v) => (v.images ?? [])
    .filter((i) => !i.decoratif && i.alt === null && !i.nom && Math.max(...(i.taille ?? [17])) > 16).map((i) => occurrence(v, i.e, `${i.balise} ${i.fichier || ''} sans alt`.trim())));
  return { valeur: occurrences.length, occurrences };
}

const ALT_FICHIER = /\.(png|jpe?g|gif|svg|webp|avif|bmp)$/i;
const ALT_VIDE_DE_SENS = /^(image|img|photo|picture|icon|icône|icone|logo|graphique|illustration|visuel|#)$/i;
/** RGAA-1.3 (volet mesuré) : alternative qui est un nom de fichier, un mot vide de sens, ou un doublon du texte voisin. */
export function alternativesSuspectes(ctx) {
  const occurrences = [];
  for (const v of ctx.vuesOk('desktop')) {
    for (const i of v.images ?? []) {
      const alt = (i.alt ?? '').trim();
      if (!alt || i.decoratif) continue;
      const motif = ALT_FICHIER.test(alt) || /^(img|dsc|image|photo|screenshot)[-_ ]?#/i.test(alt) ? 'nom de fichier'
        : ALT_VIDE_DE_SENS.test(alt) ? 'mot vide de sens' : i.dansLien && i.texteVoisin && i.texteVoisin.trim() === alt ? 'doublon du texte voisin' : null;
      if (motif) occurrences.push(occurrence(v, i.e, `alt « ${alt} » : ${motif}`));
    }
  }
  return { valeur: occurrences.length, occurrences };
}

const LANGUE_VALIDE = /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i;
const languePrincipale = (code) => String(code ?? '').toLowerCase().split('-')[0];

/** RGAA-8.3 et 8.4 : langue de la page absente, invalide, ou autre que celle de l'outil (audit.json, langue). */
export function langue(ctx) {
  const attendue = languePrincipale(ctx.audit?.langue);
  const motif = (lang) => {
    if (!lang) return 'attribut lang absent';
    if (!LANGUE_VALIDE.test(lang)) return `lang="${lang}" invalide`;
    return attendue && languePrincipale(lang) !== attendue ? `lang="${lang}" alors que l'outil est en ${ctx.audit.langue}` : null;
  };
  const occurrences = ctx.principales().map((v) => ({ v, m: motif(v.document?.lang) })).filter((x) => x.m)
    .map(({ v, m }) => occurrence(v, null, m));
  return { valeur: occurrences.length, occurrences };
}

/** RGAA-2.1 : cadre sans titre. */
export function cadresSansTitre(ctx) {
  const occurrences = ctx.vuesOk('desktop').flatMap((v) => (v.cadres ?? []).filter((c) => !c.masque && !c.titre)
    .map((c) => occurrence(v, c.e, 'iframe sans attribut title')));
  return { valeur: occurrences.length, occurrences };
}

/** Pages dont le parcours clavier s'est arrêté au plafond : la suite de la page n'a pas été vérifiée. */
function plafondClavier(vues) {
  const pages = [...new Set(vues.filter((v) => v.focus.plafondAtteint).map((v) => v.page))];
  return pages.length ? `parcours clavier arrêté au plafond de tabulations sur ${pages.length} page(s) (${pages.join(', ')}) : la fin de ces pages n'a pas été vérifiée` : null;
}

const avecDetails = (resultat, ...details) => {
  const texte = details.filter(Boolean).join(' ; ');
  return texte ? { ...resultat, details: texte } : resultat;
};

/** RGAA-10.7 : au clavier, aucun changement visible quand l'élément prend le focus (pixels identiques). */
export function focusInvisible(ctx) {
  const vues = ctx.vuesOk('desktop').filter((v) => v.focus);
  if (vues.length === 0) return { statut: 'non-mesurable', valeur: null, occurrences: [], details: 'parcours clavier non fait (vue desktop absente)' };
  const occurrences = vues.flatMap((v) => v.focus.elements.filter((x) => x.indicateur === false).map((x) => occurrence(v, x.e, 'aucun indicateur de focus visible', 'outline')));
  return avecDetails({ valeur: occurrences.length, occurrences }, plafondClavier(vues));
}

/** RGAA-12.8 (volet tabindex positif). */
export function tabindexPositifs(ctx) {
  const occurrences = ctx.vuesOk('desktop').flatMap((v) => (v.document?.tabindexPositifs ?? []).map((e) => occurrence(v, e, 'tabindex supérieur à 0')));
  return { valeur: occurrences.length, occurrences };
}

/** RGAA-12.9 : piège clavier probable (cycle sans sortie, hors modales), signalé comme à vérifier à la main. */
export function piegeClavier(ctx) {
  const vues = ctx.vuesOk('desktop').filter((v) => v.focus);
  if (vues.length === 0) return { statut: 'non-mesurable', valeur: null, occurrences: [], details: 'parcours clavier non fait' };
  const occurrences = vues.filter((v) => v.focus.piege).map((v) => occurrence(v, v.focus.piege, 'la tabulation tourne en rond à partir de cet élément'));
  return avecDetails({ valeur: occurrences.length, occurrences }, occurrences.length ? 'piège probable, à vérifier à la main' : null, plafondClavier(vues));
}

/** RGAA-12.7 : pas de lien d'évitement en tête de page. */
export function lienEvitement(ctx) {
  const occurrences = ctx.vuesOk('desktop').filter((v) => !(v.focus?.evitement ?? v.document?.lienEvitement))
    .map((v) => occurrence(v, v.focus?.premier ?? null, 'aucun lien d\'évitement parmi les trois premiers éléments atteints au clavier'));
  return { valeur: occurrences.length, occurrences };
}

/** RGAA-10.11 : à 320 px, défilement horizontal. */
export function reflow(ctx) {
  const vues = ctx.vuesOk('reflow');
  if (vues.length === 0) return { statut: 'non-mesurable', valeur: null, occurrences: [], details: 'vue reflow (320 px) non collectée' };
  const occurrences = vues.filter((v) => v.document.largeurDefilement > v.document.largeur + 1).flatMap((v) => {
    const largeur = `largeur ${v.document.largeurDefilement} px pour ${v.document.largeur}`;
    return v.document.debordements.length ? v.document.debordements.map((e) => occurrence(v, e, largeur)) : [occurrence(v, null, largeur)];
  });
  return { valeur: new Set(occurrences.map((o) => o.page)).size, occurrences };
}

/** RGAA-10.4 (volet viewport) : zoom bloqué par la balise viewport. */
export function zoomBloque(ctx) {
  const occurrences = [];
  for (const v of ctx.principales()) {
    const contenu = (v.document?.viewport ?? '').toLowerCase();
    const bloque = /user-scalable\s*=\s*(no|0)\b/.test(contenu) || Number(/maximum-scale\s*=\s*([\d.]+)/.exec(contenu)?.[1] ?? 10) < 2;
    if (bloque) occurrences.push(occurrence(v, null, `viewport « ${v.document.viewport} »`));
  }
  return { valeur: occurrences.length, occurrences };
}

/** RGAA-10.6 : lien dans un texte repérable à la couleur seule (contraste avec le texte sous 3:1, sans autre indice). */
export function liensCouleurSeule(ctx) {
  const occurrences = [];
  for (const v of ctx.vuesOk('desktop')) {
    for (const l of v.liens ?? []) {
      if (!l.dansTexte || l.distinct !== false || !l.couleurs) continue;
      const ratio = contraste(depuisHex(l.couleurs[0]), depuisHex(l.couleurs[1]));
      if (ratio < 3) occurrences.push(occurrence(v, l.e, `lien ${l.couleurs[0]} dans un texte ${l.couleurs[1]} : ${virgule((Math.floor(ratio * 100) / 100).toFixed(2))} pour 3`, 'color'));
    }
  }
  return { valeur: occurrences.length, occurrences };
}

/** WCAG-2.5.8 : en vue mobile, cibles de moins de 24 px sans exception d'espacement. */
export function ciblesPetites(ctx) {
  const vues = ctx.vuesOk('mobile');
  if (vues.length === 0) return { statut: 'non-mesurable', valeur: null, occurrences: [], details: 'vue mobile non collectée' };
  const occurrences = vues.flatMap((v) => (v.cibles?.petites ?? []).filter((c) => c.verdict === 'echec')
    .map((c) => occurrence(v, c.e, `${virgule(c.w)} × ${virgule(c.h)} px`, 'height')));
  return { valeur: occurrences.length, occurrences };
}

/** ERG-FRM-ERREUR-STRUCTURE : message d'erreur ni lié au champ ni annoncé. Conditionnel : non observé sans erreur visible. */
export function erreursStructure(ctx) {
  const erreurs = ctx.vuesOk('desktop').flatMap((v) => (v.erreurs ?? []).map((x) => ({ v, x })));
  if (erreurs.length === 0) return { statut: 'non-observe', valeur: null, occurrences: [], details: 'aucun message d\'erreur visible sans agir' };
  const occurrences = erreurs.filter(({ x }) => x.champ && !x.lie && !x.annonce).map(({ v, x }) => occurrence(v, x.e, 'erreur ni liée au champ ni annoncée'));
  return { valeur: occurrences.length, occurrences };
}
