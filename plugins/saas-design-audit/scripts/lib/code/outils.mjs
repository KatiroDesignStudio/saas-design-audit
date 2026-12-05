// saas-design-audit, mode code : petits outils partagés par les modules de lib/code/.
// Tri en ordre d'octets (jamais localeCompare : le résultat ne doit pas dépendre de LANG).

import { comparerOctets, couper } from '../commun.mjs';
import { depuisHex, lireCouleur, versHex } from '../couleurs.mjs';

export { comparerOctets };

/** Trie une liste de chaînes en ordre d'octets, sans doublons. */
export function uniquesTries(liste) {
  return [...new Set(liste)].sort(comparerOctets);
}

/** Débuts de ligne d'un texte, pour retrouver un numéro de ligne à partir d'un décalage. */
export function debutsDeLigne(texte) {
  const debuts = [0];
  for (let i = 0; i < texte.length; i += 1) if (texte.charCodeAt(i) === 10) debuts.push(i + 1);
  return debuts;
}

/** Numéro de ligne (à partir de 1) d'un décalage, par recherche dichotomique. */
export function ligneDe(debuts, decalage) {
  let bas = 0;
  let haut = debuts.length - 1;
  while (bas < haut) {
    const milieu = (bas + haut + 1) >> 1;
    if (debuts[milieu] <= decalage) bas = milieu;
    else haut = milieu - 1;
  }
  return bas + 1;
}

/** Texte d'une ligne (numérotée à partir de 1). */
export function texteLigne(texte, debuts, ligne) {
  const debut = debuts[ligne - 1] ?? 0;
  const fin = debuts[ligne] ?? texte.length;
  return texte.slice(debut, fin).replace(/\r?\n$/, '');
}

/** NomEnPascal à partir d'un nom à tirets ou soulignés (« carte-projet » vers « CarteProjet »). */
export const pascal = (nom) => nom.replace(/(^|[-_])(\w)/g, (_, __, l) => l.toUpperCase());

/** Nom de composant d'un fichier (.vue, .svelte…), d'après son nom sans extension. */
export const nomDuFichier = (chemin) => pascal(chemin.slice(chemin.lastIndexOf('/') + 1).replace(/\.[^.]+$/, ''));

/** Extrait d'une ligne, espaces réduits, 80 caractères au plus. */
export const raccourcir = (texte, max = 80) => couper(texte, max);

/** Réduit les espaces d'un texte (comparaison de textes d'interface). */
export function reduireEspaces(texte) {
  return String(texte).replace(/\s+/g, ' ').trim();
}

/**
 * Couleur littérale vers 'RRGGBB', ou null. Accepte la syntaxe des classes arbitraires
 * (`_` pour l'espace) ; une composante `none` est lue comme 0 par lireCouleur.
 */
export function hexDe(texte) {
  if (!texte) return null;
  const net = String(texte).trim().replace(/_/g, ' ');
  if (/^#/.test(net) && !depuisHex(net)) return null;
  const couleur = lireCouleur(net);
  return couleur ? versHex(couleur) : null;
}

/** Longueur CSS en px (px, rem, em ramenés à la base), ou null. */
export function longueurPx(texte, baseRem = 16) {
  const m = /^(-?\d*\.?\d+)(px|rem|em)$/.exec(String(texte).trim());
  if (!m) return null;
  const n = Number.parseFloat(m[1]);
  return m[2] === 'px' ? n : n * baseRem;
}

/** Topologie d'un coût à partir du nombre de fichiers. */
export function topologie(fichiers, referenceTrouvee = true) {
  if (!referenceTrouvee) return 'inconnu';
  if (fichiers <= 1) return 'un-point';
  if (fichiers <= 3) return 'peu-de-points';
  return 'disperse';
}

/** Résumé JSON pour la sortie standard : une ligne par clé de premier niveau (40 lignes au plus). */
export function jsonResume(objet) {
  const lignes = Object.entries(objet).map(([cle, valeur]) => `  ${JSON.stringify(cle)}: ${JSON.stringify(valeur)}`);
  return `{\n${lignes.join(',\n')}\n}\n`;
}

/** Extension d'un chemin, point compris (« .tsx »), lue sur le seul nom du fichier ; chaîne vide s'il n'en a pas. */
export function extensionDe(chemin) {
  const nom = String(chemin).slice(String(chemin).lastIndexOf('/') + 1);
  const point = nom.lastIndexOf('.');
  return point > 0 ? nom.slice(point) : '';
}
