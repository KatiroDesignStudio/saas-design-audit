// saas-design-audit, mode code : petits outils partagés par les modules de lib/code/.
// Tri en ordre d'octets (jamais localeCompare : le résultat ne doit pas dépendre de LANG).

import { depuisHex, lireCouleur, versHex } from '../couleurs.mjs';

/** Comparaison en ordre de code (indépendante de la langue du système). */
export function comparerOctets(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Tri stable par fichier, puis ligne, puis valeur textuelle facultative. */
export function trierParFichierLigne(liste, cleTexte = null) {
  return [...liste].sort((x, y) => comparerOctets(x.fichier, y.fichier)
    || x.ligne - y.ligne
    || (cleTexte ? comparerOctets(String(x[cleTexte] ?? ''), String(y[cleTexte] ?? '')) : 0));
}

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

/** Extrait d'une ligne, espaces réduits, 80 caractères au plus. */
export function raccourcir(texte, max = 80) {
  const net = String(texte).replace(/\s+/g, ' ').trim();
  return net.length > max ? `${net.slice(0, max - 1)}…` : net;
}

/** Réduit les espaces d'un texte (comparaison de textes d'interface). */
export function normaliserTexte(texte) {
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

/** Regroupe une liste d'objets par la valeur d'une clé (Map, ordre d'insertion). */
export function grouperPar(liste, cle) {
  const groupes = new Map();
  for (const element of liste) {
    const k = typeof cle === 'function' ? cle(element) : element[cle];
    if (!groupes.has(k)) groupes.set(k, []);
    groupes.get(k).push(element);
  }
  return groupes;
}

/** Résumé JSON pour la sortie standard : une ligne par clé de premier niveau (40 lignes au plus). */
export function jsonResume(objet) {
  const lignes = Object.entries(objet).map(([cle, valeur]) => `  ${JSON.stringify(cle)}: ${JSON.stringify(valeur)}`);
  return `{\n${lignes.join(',\n')}\n}\n`;
}
