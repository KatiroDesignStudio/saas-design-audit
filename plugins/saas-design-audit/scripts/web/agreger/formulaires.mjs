// saas-design-audit : formulaires mesurés. Libellé visible, champs obligatoires signalés, type et autocomplete des
// données personnelles, taille du texte des champs sur mobile, proximité libellé-champ, bouton d'envoi.

import { virgule } from '../../lib/commun.mjs';
import { parametre } from '../../lib/regles.mjs';
import { occurrence } from './contexte.mjs';

const CASES = new Set(['radio', 'checkbox']);
const saisies = (v) => (v.champs ?? []).filter((c) => !CASES.has(c.type) && !c.desactive);
const NON_OBSERVE = (details) => ({ statut: 'non-observe', valeur: null, occurrences: [], details });

/** Données personnelles reconnues par les indices du champ : [nom, motif, autocomplete attendus, types acceptés]. */
export const DONNEES = Object.freeze([
  ['courriel', /\b(e[ -]?mail|courriel|mail)\b/, /^(email|username)$/, new Set(['email'])],
  ['téléphone', /\b(tel|telephone|téléphone|phone|mobile|portable)\b/, /^tel(-|$)/, new Set(['tel'])],
  ['code postal', /\b(code postal|postal|zip|cp|postcode)\b/, /^postal-code$/, null],
  ['adresse', /\b(adresse|address|rue|street)\b/, /^(street-address|address-line\d|address-level\d)$/, null],
  ['nom', /\b(nom|prenom|prénom|name|firstname|lastname|fullname)\b/, /^(name|given-name|family-name|additional-name|nickname|username|honorific-prefix)$/, null],
]);
const EXCLUS_NOM = /\b(projet|project|entreprise|societe|société|company|fichier|file|equipe|équipe|team|dossier|produit|product|domaine|domain)\b/;

/** Donnée personnelle désignée par un champ, ou null. */
export function donneePersonnelle(champ) {
  if (champ.recherche) return null;
  const indices = champ.indices ?? '';
  return DONNEES.find(([nom, motif]) => motif.test(indices) && !(nom === 'nom' && EXCLUS_NOM.test(indices))) ?? null;
}

/** ERG-FRM-LIBELLE-VISIBLE : champ sans libellé visible ; niveau 1 si seuls des champs de recherche sont touchés. */
export function libelleVisible(ctx) {
  const touches = ctx.vuesOk('desktop').flatMap((v) => saisies(v).filter((c) => !c.libelle).map((c) => ({ v, c })));
  const occurrences = touches.map(({ v, c }) => occurrence(v, c.e, c.placeholder ? `seul le texte indicatif « ${c.placeholder} »` : 'aucun libellé visible'));
  const niveau = touches.length === 0 ? 0 : touches.every(({ c }) => c.recherche) ? 1 : 2;
  return { valeur: occurrences.length, valeurSeuil: niveau, occurrences };
}

/** Le formulaire signale-t-il ses champs obligatoires ? */
function obligatoiresSignales(form, champs) {
  if (form.facultatif) return true;
  return champs.filter((c) => c.requis).every((c) => /obligatoire|requis|required/i.test(c.libelle ?? '') || (/\*/.test(c.libelle ?? '') && form.asterisqueExplique));
}

/** ERG-FRM-OBLIGATOIRE : formulaire dont un champ obligatoire n'a pas de marque visible expliquée. */
export function obligatoires(ctx) {
  const occurrences = [];
  let formulairesAvecRequis = 0;
  for (const v of ctx.vuesOk('desktop')) {
    for (const f of v.formulaires ?? []) {
      const champs = (v.champs ?? []).filter((c) => c.form === f.e);
      if (!champs.some((c) => c.requis)) continue;
      formulairesAvecRequis += 1;
      if (!obligatoiresSignales(f, champs)) occurrences.push(occurrence(v, champs.find((c) => c.requis).e, 'champ obligatoire sans marque visible expliquée'));
    }
  }
  if (formulairesAvecRequis === 0) return NON_OBSERVE('aucun champ obligatoire déclaré');
  return { valeur: occurrences.length, occurrences };
}

/** ERG-FRM-TYPE-AUTOCOMPLETE : donnée personnelle sans autocomplete pertinent, ou au type de champ inadapté. */
export function typeAutocomplete(ctx) {
  const occurrences = ctx.vuesOk('desktop').flatMap((v) => saisies(v).flatMap((c) => {
    const d = donneePersonnelle(c);
    if (!d) return [];
    const [nom, , attendus, types] = d;
    const jetons = String(c.autocomplete ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    const autoOk = jetons.some((j) => attendus.test(j));
    const typeOk = !types || types.has(c.type);
    if (autoOk && typeOk) return [];
    const quoi = [autoOk ? null : `autocomplete ${c.autocomplete ? `« ${c.autocomplete} »` : 'absent'}`, typeOk ? null : `type ${c.type}`].filter(Boolean).join(', ');
    return [occurrence(v, c.e, `${nom} : ${quoi}`)];
  }));
  return { valeur: occurrences.length, occurrences };
}

/** ERG-FRM-MOBILE-16 : en vue mobile, champ dont le texte est sous parametres.taillePx (zoom forcé sur iOS). */
export function mobile16(ctx, regle) {
  const vues = ctx.vuesOk('mobile');
  if (vues.length === 0) return { statut: 'non-mesurable', valeur: null, occurrences: [], details: 'vue mobile non collectée' };
  const plancher = parametre(regle, 'taillePx');
  const occurrences = vues.flatMap((v) => saisies(v).filter((c) => c.taille && c.taille < plancher).map((c) => occurrence(v, c.e, `${virgule(c.taille)} px`, 'font-size')));
  return { valeur: occurrences.length, occurrences };
}

/** Écart vertical entre le bas d'un rectangle et le haut d'un autre. */
const ecart = (haut, bas) => bas[1] - (haut[1] + haut[3]);
const chevauchentX = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2];

/** ERG-FRM-PROXIMITE : libellé au-dessus de son champ, au moins aussi proche du champ précédent. */
export function proximite(ctx) {
  const occurrences = ctx.vuesOk('desktop').flatMap((v) => {
    const champs = saisies(v).filter((c) => c.rect && c.rect[3] > 0);
    return champs.filter((c) => c.position === 'dessus' && c.rectLibelle).flatMap((c) => {
      const precedents = champs.filter((p) => p !== c && p.form === c.form && chevauchentX(p.rect, c.rect) && p.rect[1] + p.rect[3] <= c.rectLibelle[1] + 1);
      const precedent = precedents.sort((a, b) => b.rect[1] - a.rect[1])[0];
      if (!precedent) return [];
      const versSien = ecart(c.rectLibelle, c.rect);
      const versPrecedent = ecart(precedent.rect, c.rectLibelle);
      return versPrecedent <= versSien ? [occurrence(v, c.e, `libellé à ${versSien} px de son champ et ${versPrecedent} px du précédent`, 'margin-top')] : [];
    });
  });
  return { valeur: occurrences.length, occurrences };
}

/** ERG-FRM-SOUMISSION : formulaire de plus d'un champ sans bouton d'envoi visible. */
export function soumission(ctx) {
  const formulaires = ctx.vuesOk('desktop').flatMap((v) => (v.formulaires ?? []).filter((f) => f.champs > 1).map((f) => ({ v, f })));
  if (formulaires.length === 0) return NON_OBSERVE('aucun formulaire de plusieurs champs');
  const occurrences = formulaires.filter(({ f }) => !f.soumission).map(({ v, f }) => occurrence(v, f.e, `${f.champs} champs sans bouton d'envoi`));
  return { valeur: occurrences.length, occurrences };
}
