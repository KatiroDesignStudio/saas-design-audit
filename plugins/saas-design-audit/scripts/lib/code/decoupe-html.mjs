// saas-design-audit, mode code : découpage léger du balisage (HTML, gabarits Vue, Svelte, Astro).
// Balises ouvrantes avec attributs, textes, blocs <script> et <style>, interpolations {{ }} et { }.

const NOM_BALISE = /[A-Za-z][\w:.-]*/y;
const NOM_ATTRIBUT = /[^\s=>/"']+/y;

function lire(regex, s, i) {
  regex.lastIndex = i;
  const m = regex.exec(s);
  return m && m.index === i ? m[0] : null;
}

/** Fin d'une valeur entre accolades équilibrées (Svelte, Astro), chaînes comprises. */
function finAccolades(s, i, fin) {
  let profondeur = 0;
  for (let j = i; j < fin; j += 1) {
    const c = s[j];
    if (c === '"' || c === "'" || c === '`') {
      const k = s.indexOf(c, j + 1);
      j = k < 0 ? fin : k;
    } else if (c === '{') profondeur += 1;
    else if (c === '}') {
      profondeur -= 1;
      if (profondeur === 0) return j + 1;
    }
  }
  return fin;
}

/** Lit la valeur d'un attribut à la position i (après « = »). */
function lireValeur(s, i, fin) {
  const c = s[i];
  if (c === '"' || c === "'") {
    const f = s.indexOf(c, i + 1);
    const finVal = f < 0 ? fin : f;
    return { valeur: s.slice(i + 1, finVal), debutValeur: i + 1, finValeur: finVal, suite: finVal + 1, sorte: 'chaine' };
  }
  if (c === '{') {
    const f = finAccolades(s, i, fin);
    return { valeur: s.slice(i + 1, f - 1), debutValeur: i + 1, finValeur: f - 1, suite: f, sorte: 'expr' };
  }
  let j = i;
  while (j < fin && !/[\s>]/.test(s[j])) j += 1;
  return { valeur: s.slice(i, j), debutValeur: i, finValeur: j, suite: j, sorte: 'chaine' };
}

/** Lit les attributs d'une balise ouvrante ; renvoie {attributs, suite, autoFermee}. */
function lireAttributs(s, i, fin) {
  const attributs = [];
  let j = i;
  while (j < fin) {
    while (j < fin && /\s/.test(s[j])) j += 1;
    if (s[j] === '>') return { attributs, suite: j + 1, autoFermee: false };
    if (s.startsWith('/>', j)) return { attributs, suite: j + 2, autoFermee: true };
    if (s[j] === '{') { j = finAccolades(s, j, fin); continue; }
    const nom = lire(NOM_ATTRIBUT, s, j);
    if (!nom) { j += 1; continue; }
    const attribut = { nom, debut: j, valeur: null, sorte: 'bool' };
    j += nom.length;
    let k = j;
    while (k < fin && /\s/.test(s[k])) k += 1;
    if (s[k] === '=') {
      k += 1;
      while (k < fin && /\s/.test(s[k])) k += 1;
      const lu = lireValeur(s, k, fin);
      Object.assign(attribut, { valeur: lu.valeur, debutValeur: lu.debutValeur, finValeur: lu.finValeur, sorte: lu.sorte });
      j = lu.suite;
    }
    attributs.push(attribut);
  }
  return { attributs, suite: fin, autoFermee: false };
}

/** Texte entre deux balises : morceaux statiques et interpolations ({{ }} de Vue, { } de Svelte). */
function lireTexte(s, debut, fin, sortie, accolades) {
  const zone = s.slice(debut, fin);
  const motif = accolades ? /\{\{[\s\S]*?\}\}|\{[\s\S]*?\}/g : /\{\{[\s\S]*?\}\}/g;
  let curseur = 0;
  const statiques = [];
  for (const m of zone.matchAll(motif)) {
    statiques.push([curseur, m.index]);
    const double = m[0].startsWith('{{');
    sortie.expressions.push({ debut: debut + m.index + (double ? 2 : 1), fin: debut + m.index + m[0].length - (double ? 2 : 1) });
    curseur = m.index + m[0].length;
  }
  statiques.push([curseur, zone.length]);
  for (const [a, b] of statiques) {
    const morceau = zone.slice(a, b);
    if (morceau.trim()) sortie.textes.push({ texte: morceau.trim(), debut: debut + a + morceau.search(/\S/) });
  }
}

/** Saute le contenu brut d'un <script> ou <style> ; enregistre la plage. */
function blocBrut(s, nom, attributs, suite, fin, sortie) {
  const fermeture = s.toLowerCase().indexOf(`</${nom}`, suite);
  const finContenu = fermeture < 0 || fermeture > fin ? fin : fermeture;
  sortie[nom === 'script' ? 'scripts' : 'styles'].push({ debut: suite, fin: finContenu, attributs });
  const apres = s.indexOf('>', finContenu);
  return apres < 0 ? fin : apres + 1;
}

/**
 * Découpe du balisage entre debut et fin.
 * Renvoie {balises: [{nom, debut, attributs}], textes, expressions, scripts, styles}.
 * accolades : interpolations `{ }` (Svelte, Astro) en plus de `{{ }}` (Vue).
 */
export function decouperHtml(source, { debut = 0, fin = source.length, accolades = false } = {}) {
  const s = source;
  const sortie = { balises: [], textes: [], expressions: [], scripts: [], styles: [] };
  let i = debut;
  while (i < fin) {
    const lt = s.indexOf('<', i);
    const prochain = lt < 0 || lt >= fin ? fin : lt;
    if (prochain > i) lireTexte(s, i, prochain, sortie, accolades);
    if (prochain >= fin) break;
    i = prochain;
    if (s.startsWith('<!--', i)) { const f = s.indexOf('-->', i); i = f < 0 ? fin : f + 3; continue; }
    if (s[i + 1] === '/' || s[i + 1] === '!' || s[i + 1] === '?') { const f = s.indexOf('>', i); i = f < 0 ? fin : f + 1; continue; }
    const nom = lire(NOM_BALISE, s, i + 1);
    if (!nom) { lireTexte(s, i, i + 1, sortie, accolades); i += 1; continue; }
    const { attributs, suite, autoFermee } = lireAttributs(s, i + 1 + nom.length, fin);
    sortie.balises.push({ nom, debut: i, attributs });
    const bas = nom.toLowerCase();
    i = !autoFermee && (bas === 'script' || bas === 'style') ? blocBrut(s, bas, attributs, suite, fin, sortie) : suite;
  }
  return sortie;
}

/** Valeur d'un attribut statique d'une balise, ou null. */
export function attribut(balise, nom) {
  const a = balise.attributs.find((x) => x.nom === nom);
  return a ? a.valeur : null;
}
