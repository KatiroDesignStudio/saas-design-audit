// saas-design-audit, mode code : nom du composant ou de la fonction qui englobe une ligne, pour que Muda sache
// ce que rend un extrait JSX. Lecture du texte seulement, rien n'est exécuté.

import { nomDuFichier } from './outils.mjs';

const DECLARATIONS = Object.freeze([
  /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*[(<]/,
  /^\s*(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]*)?=\s*(?:[\w$.]+\s*(?:<[^>]*>)?\s*\(\s*)?(?:async\s+)?(?:function\b|\([^)]*\)?\s*(?::[^=]*)?=>|[A-Za-z_$][\w$]*\s*=>|\()/,
  /^\s*(?:export\s+)?(?:default\s+)?class\s+([A-Za-z_$][\w$]*)/,
]);
const FICHIER_COMPOSANT = /\.(vue|svelte)$/;

const retrait = (ligne) => ligne.length - ligne.trimStart().length;

/**
 * Nom du composant ou de la fonction qui englobe la ligne : en remontant, seule compte une déclaration moins
 * indentée que tout ce qui la sépare de la ligne (une fonction voisine ou interne au composant est sautée).
 * Pour un composant Vue ou Svelte, le nom du fichier. null si rien n'est trouvé.
 */
export function composantEnglobant(fichiers, chemin, ligne) {
  if (FICHIER_COMPOSANT.test(chemin)) return nomDuFichier(chemin);
  const f = fichiers.find((x) => x.chemin === chemin);
  if (!f) return null;
  const lignes = f.contenu.split('\n').slice(0, Math.max(0, ligne));
  let seuil = lignes.length ? retrait(lignes[lignes.length - 1]) + 1 : 0;
  for (let i = lignes.length - 1; i >= 0; i -= 1) {
    if (lignes[i].trim() === '' || retrait(lignes[i]) >= seuil) continue;
    seuil = retrait(lignes[i]);
    const nom = DECLARATIONS.map((motif) => motif.exec(lignes[i])?.[1]).find(Boolean);
    if (nom) return nom;
  }
  return null;
}
