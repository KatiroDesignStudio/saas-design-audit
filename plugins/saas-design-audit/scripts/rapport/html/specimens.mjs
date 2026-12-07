// Andon : planche de spécimens des composants (designer.md, section 3, « compris en 5 secondes »).
// Vrais recadrages à l'échelle 1:1, alignés sur une même ligne de base, triés par fréquence,
// la référence à gauche ; sous chaque spécimen, seulement ce qui diffère de la référence.

import { comparerTexte, compte, esc, nombre } from '../format.mjs';
import { titre } from './commun.mjs';

const VOULUES = new Set(['reference', 'taille', 'variante']);

function trier(classes) {
  return [...classes].sort((a, b) => (a.categorie === 'reference' ? -1 : 0) - (b.categorie === 'reference' ? -1 : 0)
    || (b.occurrences ?? 0) - (a.occurrences ?? 0) || comparerTexte(a.id, b.id));
}

function differences(classe, m) {
  const liste = classe.differences ?? [];
  if (!liste.length) return '';
  const items = liste.map((d) => `<li><span class="propriete">${esc(d.propriete)}</span> <strong>${esc(d.valeur)}</strong> ${esc(m.textes.lib('auLieuDe'))} ${esc(d.reference)}</li>`);
  return `<ul class="differences">${items.join('')}</ul>`;
}

function specimen(classe, groupe, m, img) {
  const alt = `${groupe.type ?? ''} ${classe.id}`.trim();
  const image = img(classe.extrait, alt, { classe: 'capture specimen-image', echelle: true })
    || `<span class="specimen-absent">${esc(m.textes.lib('captureAbsente'))}</span>`;
  const reference = classe.categorie === 'reference' ? `<span class="tag tag-reference">${esc(m.textes.lib('reference'))}</span>` : '';
  return `<figure class="specimen${classe.categorie === 'presque-pareil' ? ' a-fusionner' : ''}"><div class="specimen-cadre">${image}</div>
<figcaption><span class="specimen-id"><code>${esc(classe.id)}</code>${reference}</span>${differences(classe, m)}
<span class="usage">${compte(classe.occurrences ?? 0, 'occurrence')}, ${compte(classe.pages ?? 0, 'page')}</span></figcaption></figure>`;
}

function rangee(libelle, classes, groupe, m, img) {
  if (!classes.length) return '';
  return `<div class="rangee"><p class="sous-etiquette">${esc(m.textes.lib(libelle))} <span class="compte">${nombre(classes.length, 0)}</span></p>
<div class="planche">${classes.map((c) => specimen(c, groupe, m, img)).join('\n')}</div></div>`;
}

function groupe(g, m, img) {
  const classes = trier(g.classes ?? []);
  const nom = String(g.type ?? g.groupe ?? '');
  const entete = `${esc(nom.charAt(0).toUpperCase() + nom.slice(1))} : ${compte(classes.length, 'style')}`;
  const contenu = rangee('variantesVoulues', classes.filter((c) => VOULUES.has(c.categorie)), g, m, img)
    + rangee('aFusionner', classes.filter((c) => c.categorie === 'presque-pareil'), g, m, img);
  const planche = !contenu.includes('<img') && g.planche ? img(g.planche, nom, { classe: 'capture planche-image' }) : '';
  return `<div class="groupe-composant">${titre(4, entete)}${contenu}${planche}</div>`;
}

/** Bloc « Composants » du portrait. */
export function rendreSpecimens(m, img, conclusion = '') {
  const groupes = [...(m.portrait?.composants ?? [])].sort((a, b) => comparerTexte(a.groupe, b.groupe));
  if (!groupes.length && !conclusion) return '';
  return `<div class="bloc-portrait">${titre(3, esc(m.textes.lib('composants')))}${conclusion}${groupes.map((g) => groupe(g, m, img)).join('\n')}</div>`;
}
