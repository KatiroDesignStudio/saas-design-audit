// saas-design-audit, mode code : découpage léger de CSS, SCSS et Less.
// Pile de blocs (sélecteur ou règle @), déclarations `propriété: valeur`, instructions @ (dont @apply).
// Les décalages sont ceux du fichier entier.

import { masquer } from './decoupe-js.mjs';

const SOMBRE = /\.dark\b|\[data-theme=["']?dark|\[data-mode=["']?dark|prefers-color-scheme:\s*dark|\.theme-dark\b/;

/** Efface les commentaires CSS (et `//` en début de ligne pour SCSS et Less). */
function commentaires(source, debut, fin, lignes) {
  const plages = [];
  const zone = source.slice(debut, fin);
  for (const m of zone.matchAll(/\/\*[\s\S]*?(?:\*\/|$)/g)) plages.push([debut + m.index, debut + m.index + m[0].length]);
  if (lignes) for (const m of zone.matchAll(/^[ \t]*\/\/[^\n]*/gm)) plages.push([debut + m.index, debut + m.index + m[0].length]);
  return plages;
}

/** Saute une chaîne CSS ; renvoie la position après la quote fermante. */
function sauterChaine(s, i, fin) {
  const quote = s[i];
  let j = i + 1;
  while (j < fin && s[j] !== quote && s[j] !== '\n') j += s[j] === '\\' ? 2 : 1;
  return j + 1;
}

/** Traite un segment terminé par « ; » ou « } » : déclaration ou instruction @. */
function traiterSegment(texte, debutSegment, bloc, sortie) {
  const decalage = texte.search(/\S/);
  if (decalage < 0) return;
  const brut = texte.trim();
  const debut = debutSegment + decalage;
  const at = /^@([\w-]+)/.exec(brut);
  if (at && !/^@[\w-]+\s*:/.test(brut)) {
    sortie.instructions.push({ nom: at[1], params: brut.slice(at[0].length).trim(), debut, bloc });
    return;
  }
  const deuxPoints = brut.indexOf(':');
  if (deuxPoints <= 0) return;
  const propriete = brut.slice(0, deuxPoints).trim();
  if (!/^(--[\w-]+|\$[\w-]+|@[\w-]+|-?[a-zA-Z][\w-]*)$/.test(propriete)) return;
  const valeur = brut.slice(deuxPoints + 1).replace(/\s*!important\s*$/i, '').replace(/\s*!default\s*$/i, '').trim();
  sortie.declarations.push({ propriete, valeur, debut, bloc });
}

function ouvrirBloc(prelude, debut, parent, sortie) {
  const bloc = {
    prelude, debut, parent,
    sombre: SOMBRE.test(prelude) || Boolean(parent?.sombre),
    theme: /^@theme\b/.test(prelude) || Boolean(parent?.theme),
  };
  sortie.blocs.push(bloc);
  return bloc;
}

/**
 * Découpe une feuille entre debut et fin.
 * Renvoie {declarations: [{propriete, valeur, debut, bloc}], instructions: [{nom, params, debut, bloc}],
 * blocs: [{prelude, debut, parent, sombre, theme}]}.
 */
export function decouperCss(source, { debut = 0, fin = source.length, scss = false, racine = null } = {}) {
  const s = masquer(source, commentaires(source, debut, fin, scss));
  const sortie = { declarations: [], instructions: [], blocs: [] };
  let bloc = racine;
  let segment = debut;
  let parentheses = 0;
  for (let i = debut; i < fin; i += 1) {
    const c = s[i];
    if (c === '"' || c === "'") { i = sauterChaine(s, i, fin) - 1; continue; }
    if (c === '#' && s[i + 1] === '{') { const f = s.indexOf('}', i); i = f < 0 ? fin : f; continue; }
    if (c === '(') parentheses += 1;
    else if (c === ')') parentheses = Math.max(0, parentheses - 1);
    if (parentheses > 0) continue;
    if (c === '{') {
      const prelude = s.slice(segment, i).trim();
      bloc = ouvrirBloc(prelude, segment + s.slice(segment, i).search(/\S|$/), bloc, sortie);
      segment = i + 1;
    } else if (c === ';' || c === '}') {
      traiterSegment(s.slice(segment, i), segment, bloc, sortie);
      if (c === '}') bloc = bloc?.parent ?? racine;
      segment = i + 1;
    }
  }
  traiterSegment(s.slice(segment, fin), segment, bloc, sortie);
  return sortie;
}

/** Déclarations d'un attribut style="…" (liste séparée par des « ; »). */
export function declarationsEnLigne(source, debut, fin) {
  return decouperCss(source, { debut, fin, racine: { prelude: '[style]', debut, parent: null, sombre: false, theme: false } });
}

/** Préludes du bloc et de ses parents, du plus proche au plus loin. */
export function preludes(bloc) {
  const liste = [];
  for (let b = bloc; b; b = b.parent) liste.push(b.prelude);
  return liste;
}
