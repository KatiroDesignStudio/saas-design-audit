// saas-design-audit, mode code : lecture d'un objet littéral JS (config Tailwind, objets de style).
// Rien n'est évalué : seules les chaînes et les objets imbriqués sont compris.

/** Avance jusqu'à la virgule ou l'accolade fermante de même niveau. */
export function finExpression(structure, i) {
  let profondeur = 0;
  for (let j = i; j < structure.length; j += 1) {
    const c = structure[j];
    if (c === '{' || c === '(' || c === '[') profondeur += 1;
    else if (c === '}' || c === ')' || c === ']') {
      if (profondeur === 0) return j;
      profondeur -= 1;
    } else if (c === ',' && profondeur === 0) return j;
  }
  return structure.length;
}

function lireCle(structure, chaines, i) {
  const c = structure[i];
  if (c === '"' || c === "'") {
    const chaine = chaines.get(i);
    return chaine ? { cle: chaine.valeur, suite: chaine.fin } : null;
  }
  const m = /^[\w$-]+/.exec(structure.slice(i, i + 200));
  return m ? { cle: m[0], suite: i + m[0].length } : null;
}

/**
 * Lit un objet littéral à partir de l'accolade ouvrante.
 * structure : texte sans commentaires ni contenus de chaînes ; chaines : Map début -> chaîne.
 * Renvoie {entrees: [{cle, debut, valeur: {type: objet|chaine|autre, …}}], fin}.
 */
export function lireObjet(structure, chaines, debut, source = null) {
  const entrees = [];
  let i = debut + 1;
  for (;;) {
    while (i < structure.length && /[\s,]/.test(structure[i])) i += 1;
    if (i >= structure.length || structure[i] === '}') return { entrees, fin: i + 1 };
    const lu = lireCle(structure, chaines, i);
    if (!lu) { i = finExpression(structure, i + 1); continue; }
    let j = lu.suite;
    while (/\s/.test(structure[j] ?? '')) j += 1;
    if (structure[j] !== ':') { i = finExpression(structure, j); continue; }
    j += 1;
    while (/\s/.test(structure[j] ?? '')) j += 1;
    if (structure[j] === '{') {
      const objet = lireObjet(structure, chaines, j, source);
      entrees.push({ cle: lu.cle, debut: i, valeur: { type: 'objet', entrees: objet.entrees } });
      i = objet.fin;
      continue;
    }
    const chaine = chaines.get(j);
    const fin = finExpression(structure, j);
    const seule = chaine && structure.slice(chaine.fin, fin).trim() === '';
    const valeur = seule ? { type: 'chaine', texte: chaine.valeur, debut: j }
      : { type: 'autre', debut: j, texte: (source ?? structure).slice(j, fin).trim() };
    entrees.push({ cle: lu.cle, debut: i, valeur });
    i = fin;
  }
}

