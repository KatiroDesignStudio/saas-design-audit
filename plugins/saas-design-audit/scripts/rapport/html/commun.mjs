// Andon : petits éléments HTML partagés (étiquettes de gravité, de mode, de portée, libellés de page).

import { ancre, compte, esc, nombre, urlSure } from '../format.mjs';

/** Étiquette de gravité : forme et texte portent le sens, la couleur ne fait que l'appuyer. */
export function badgeGravite(gravite, textes) {
  if (!gravite) return '';
  return `<span class="badge g-${esc(gravite)}"><span class="forme" aria-hidden="true"></span>${esc(textes.voc('gravites', gravite))}</span>`;
}

/** Étiquette de statut hors gravité (à vérifier, non observé…). */
export function badgeStatut(statut, textes) {
  return `<span class="badge s-${esc(statut)}"><span class="forme" aria-hidden="true"></span>${esc(textes.voc('statuts', statut))}</span>`;
}

/** Étiquette principale d'un constat : sa gravité s'il y a un écart, sinon son statut. */
export function badgeConstat(constat, textes) {
  return constat.statut === 'ecart' ? badgeGravite(constat.gravite, textes) : badgeStatut(constat.statut, textes);
}

export function tagMode(mode, textes) {
  return mode ? `<span class="tag">${esc(textes.voc('modes', mode))}</span>` : '';
}

/** Portée : « 4 pages sur 18, 7 occurrences ». */
export function textePortee(portee, textes) {
  const occurrences = compte(portee.occurrences ?? 0, 'occurrence');
  if (!portee.pages) return occurrences;
  const total = portee.pagesTotal ? ` ${textes.lib('surPages')} ${nombre(portee.pagesTotal, 0)}` : '';
  return `${compte(portee.pages, 'page')}${total}, ${occurrences}`;
}

export function tagPortee(portee, textes) {
  return `<span class="tag">${esc(textePortee(portee, textes))}</span>`;
}

/** Libellé d'une page : « Accueil (P001) », ou l'identifiant seul. */
export function libellePage(id, modele) {
  if (!id) return '';
  const page = modele.pages.get(id);
  return page?.titre ? `${page.titre} (${id})` : String(id);
}

/** Lien interne vers un constat complet. */
export function lienConstat(constat) {
  return `#${ancre(constat.id)}`;
}

/** Sources d'une règle, en liens (http ou https seulement). */
export function sources(liste, textes) {
  const items = (liste ?? []).map((s) => {
    const url = urlSure(s.url);
    return url ? `<a href="${url}" rel="noreferrer">${esc(s.nom ?? s.url)}</a>` : esc(s.nom ?? '');
  }).filter(Boolean);
  if (!items.length) return '';
  return `<p class="sources"><span class="etiquette">${esc(textes.lib('source'))}</span> ${items.join(', ')}</p>`;
}

/** Paragraphe d'un texte du référentiel ; rien si le texte manque. */
export function paragraphe(texte, classe = '') {
  return texte ? `<p${classe ? ` class="${classe}"` : ''}>${esc(texte)}</p>` : '';
}

/** Titre de niveau n (borné de 2 à 6). */
export function titre(niveau, contenu, attributs = '') {
  const n = Math.min(6, Math.max(2, niveau));
  return `<h${n}${attributs ? ` ${attributs}` : ''}>${contenu}</h${n}>`;
}

/** Section numérotée du rapport, avec son titre h2. */
export function section(id, numero, libelle, contenu, classe = '') {
  return `<section id="${id}" class="section ${classe}" aria-labelledby="${id}-titre">
<p class="numero" aria-hidden="true">${String(numero).padStart(2, '0')}</p>
<h2 id="${id}-titre">${esc(libelle)}</h2>
${contenu}
</section>`;
}
