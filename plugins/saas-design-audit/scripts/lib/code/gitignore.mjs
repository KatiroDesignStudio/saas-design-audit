// saas-design-audit, mode code : lecteur de .gitignore maison.
// Pas `git ls-files` pour le parcours : il dépend du core.excludesFile de chaque machine.
// Gère `*`, `**`, `?`, `[…]`, `/` initial et final, `!`, commentaires et échappements.

/** Motif glob vers expression régulière (sans les ancres). */
function globVersRegex(motif) {
  let sortie = '';
  for (let i = 0; i < motif.length; i += 1) {
    const c = motif[i];
    if (c === '*' && motif[i + 1] === '*') {
      const suivi = motif[i + 2] === '/';
      sortie += suivi ? '(?:.*/)?' : '.*';
      i += suivi ? 2 : 1;
    } else if (c === '*') sortie += '[^/]*';
    else if (c === '?') sortie += '[^/]';
    else if (c === '[') {
      const fin = motif.indexOf(']', i + 1);
      if (fin < 0) sortie += '\\[';
      else {
        sortie += `[${motif.slice(i + 1, fin).replace(/^!/, '^').replace(/\\/g, '\\\\')}]`;
        i = fin;
      }
    } else if (c === '\\' && i + 1 < motif.length) {
      sortie += motif[i + 1].replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
      i += 1;
    } else sortie += c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  }
  return sortie;
}

/** Une ligne de .gitignore vers une règle, ou null (vide, commentaire). */
function lireLigne(ligneBrute) {
  let ligne = ligneBrute.replace(/\r$/, '');
  if (!ligne.trim() || ligne.startsWith('#')) return null;
  ligne = ligne.replace(/(?<!\\)\s+$/, '');
  const negation = ligne.startsWith('!');
  if (negation) ligne = ligne.slice(1);
  if (ligne.startsWith('\\#') || ligne.startsWith('\\!')) ligne = ligne.slice(1);
  const dossierSeul = ligne.endsWith('/');
  if (dossierSeul) ligne = ligne.slice(0, -1);
  const ancre = ligne.includes('/');
  if (ligne.startsWith('/')) ligne = ligne.slice(1);
  if (!ligne) return null;
  const corps = globVersRegex(ligne);
  return { negation, dossierSeul, ancre, regex: new RegExp(ancre ? `^${corps}$` : `^${corps}$`) };
}

/**
 * Règles d'un fichier .gitignore situé dans `dossier` (chemin relatif au dépôt, '' pour la racine).
 */
export function lireGitignore(contenu, dossier = '') {
  const regles = contenu.split('\n').map(lireLigne).filter(Boolean);
  return { dossier, regles };
}

/** Chemin relatif au dossier du .gitignore, ou null s'il n'est pas dessous. */
function relatifA(dossier, chemin) {
  if (!dossier) return chemin;
  return chemin.startsWith(`${dossier}/`) ? chemin.slice(dossier.length + 1) : null;
}

/**
 * Vrai si le chemin est ignoré par la pile de .gitignore (de la racine vers le plus profond).
 * La dernière règle qui correspond l'emporte ; `!` réinclut.
 */
export function estIgnore(chemin, estDossier, piles) {
  let ignore = false;
  for (const { dossier, regles } of piles) {
    const relatif = relatifA(dossier, chemin);
    if (relatif === null) continue;
    const nom = relatif.slice(relatif.lastIndexOf('/') + 1);
    for (const regle of regles) {
      if (regle.dossierSeul && !estDossier) continue;
      if (regle.regex.test(regle.ancre ? relatif : nom)) ignore = !regle.negation;
    }
  }
  return ignore;
}

/** Vrai si un .gitignore contient une règle qui exclut un fichier `.env` à la racine. */
export function ignoreLesEnv(piles) {
  return estIgnore('.env', false, piles) || estIgnore('.env.local', false, piles);
}
