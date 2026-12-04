// saas-design-audit, mode code : découpage léger de JS, TS et JSX, sans parseur externe.
// Automate à états : code, chaînes, gabarits avec `${}` imbriqués, commentaires, expressions
// régulières littérales, éléments JSX (attributs, enfants, textes). Rien n'est exécuté.
// Les décalages sont ceux du fichier entier : les numéros de ligne restent justes.

const MOTS_OPERATEURS = new Set([
  'return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else',
  'yield', 'await', 'default',
]);
const MOTS_CLES = new Set([...MOTS_OPERATEURS, 'if', 'for', 'while', 'switch', 'catch', 'function', 'with']);
const DEBUT_MOT = /[A-Za-z_$À-￿]/;
const MOT = /[A-Za-z_$À-￿][\w$À-￿]*/y;
const NOMBRE = /(?:0[xXbBoO][\da-fA-F_]+|\d[\d_]*\.?[\d_]*(?:[eE][+-]?\d+)?|\.\d[\d_]*(?:[eE][+-]?\d+)?)n?/y;
const NOM_JSX = /[A-Za-z_$][\w$.:-]*/y;
const NOM_ATTRIBUT = /[^\s=/>{}"'<]+/y;
const ETIQUETTE = /([\w$]+(?:\.[\w$]+)*(?:\([^()]*\))?(?:\.attrs\([^()]*\))?)\s*$/;

class ErreurJsx extends Error {}

function lecteur(source, debut, fin, jsx) {
  return {
    s: source, i: debut, fin, jsx, prec: 'operateur', dernierMot: null,
    pile: [], attributs: [], profondeurJsx: 0,
    commentaires: [], contenus: [], chaines: [], gabarits: [], evenements: [], racines: [],
  };
}

const estEspace = (c) => c === ' ' || c === '\n' || c === '\t' || c === '\r' || c === '\f' || c === '\v';

function lireMotif(L, regex) {
  regex.lastIndex = L.i;
  const m = regex.exec(L.s);
  if (!m || m.index !== L.i) return null;
  L.i += m[0].length;
  return m[0];
}

function lireCommentaire(L) {
  const debut = L.i;
  if (L.s[L.i + 1] === '/') {
    const nl = L.s.indexOf('\n', L.i);
    L.i = nl < 0 || nl > L.fin ? L.fin : nl;
  } else {
    const fin = L.s.indexOf('*/', L.i + 2);
    L.i = fin < 0 || fin + 2 > L.fin ? L.fin : fin + 2;
  }
  L.commentaires.push([debut, L.i]);
}

/** Contexte d'une chaîne : appels englobants (du plus proche au plus loin) et attribut JSX. */
function contexte(L) {
  const appels = [];
  for (let k = L.pile.length - 1; k >= 0; k -= 1) if (L.pile[k].nom) appels.push(L.pile[k].nom);
  return { appels, attribut: L.attributs.length > 0 ? L.attributs[L.attributs.length - 1] : null };
}

function lireChaine(L, quote, echappements = true) {
  const debut = L.i;
  L.i += 1;
  while (L.i < L.fin) {
    const c = L.s[L.i];
    if (c === '\\' && echappements) L.i += 2;
    else if (c === quote) { L.i += 1; break; } else if (c === '\n' && echappements) break;
    else L.i += 1;
  }
  const brut = L.s.slice(debut + 1, Math.max(debut + 1, L.i - 1));
  L.contenus.push([debut + 1, Math.max(debut + 1, L.i - 1)]);
  const valeur = echappements ? brut.replace(/\\(.)/g, '$1') : brut;
  L.chaines.push({ debut, fin: L.i, valeur, gabarit: false, ...contexte(L) });
}

function lireGabarit(L) {
  const debut = L.i;
  const avant = L.prec === 'valeur' ? ETIQUETTE.exec(L.s.slice(Math.max(0, debut - 120), debut)) : null;
  const gabarit = { debut, fin: debut, etiquette: avant ? avant[1] : null, quasis: [], interpolations: [] };
  L.i += 1;
  let segment = L.i;
  const ctx = contexte(L);
  const finSegment = (coupeApres) => {
    const quasi = { debut: segment, fin: L.i, texte: L.s.slice(segment, L.i), coupeAvant: gabarit.quasis.length > 0, coupeApres };
    gabarit.quasis.push(quasi);
    L.contenus.push([segment, L.i]);
    L.chaines.push({ debut: segment, fin: L.i, valeur: quasi.texte, gabarit: true, coupeAvant: quasi.coupeAvant, coupeApres, ...ctx });
  };
  while (L.i < L.fin) {
    const c = L.s[L.i];
    if (c === '\\') L.i += 2;
    else if (c === '`') { finSegment(false); L.i += 1; break; } else if (c === '$' && L.s[L.i + 1] === '{') {
      finSegment(true);
      const d = L.i;
      L.i += 2;
      lireCode(L, true);
      L.i += 1;
      gabarit.interpolations.push([d, L.i]);
      segment = L.i;
    } else L.i += 1;
  }
  gabarit.fin = L.i;
  L.gabarits.push(gabarit);
}

function lireRegex(L) {
  const debut = L.i;
  L.i += 1;
  let classe = false;
  while (L.i < L.fin) {
    const c = L.s[L.i];
    if (c === '\\') { L.i += 2; continue; }
    if (c === '\n') { L.i = debut + 1; return; }
    if (c === '[') classe = true;
    else if (c === ']') classe = false;
    else if (c === '/' && !classe) { L.i += 1; break; }
    L.i += 1;
  }
  while (L.i < L.fin && /[a-z]/i.test(L.s[L.i])) L.i += 1;
}

function sauterEspaces(L) {
  while (L.i < L.fin && estEspace(L.s[L.i])) L.i += 1;
}

function attendre(L, car) {
  if (L.s[L.i] !== car) throw new ErreurJsx(`« ${car} » attendu`);
  L.i += 1;
}

function lireValeurAttribut(L, attribut) {
  const c = L.s[L.i];
  L.attributs.push(attribut.nom);
  if (c === '"' || c === "'") {
    lireChaine(L, c, false);
    const chaine = L.chaines[L.chaines.length - 1];
    Object.assign(attribut, { type: 'chaine', valeur: chaine.valeur, debutValeur: chaine.debut });
  } else if (c === '{') {
    L.i += 1;
    const d = L.i;
    lireCode(L, true);
    Object.assign(attribut, { type: 'expr', debutValeur: d, finValeur: L.i });
    attendre(L, '}');
  } else if (c === '<') {
    lireElementJsx(L);
    attribut.type = 'jsx';
  } else {
    L.attributs.pop();
    throw new ErreurJsx('valeur d’attribut illisible');
  }
  L.attributs.pop();
}

/** Lit les attributs d'une balise ouvrante. Renvoie vrai si la balise est auto-fermante. */
function lireAttributsJsx(L, evenement) {
  for (;;) {
    sauterEspaces(L);
    if (L.i >= L.fin) throw new ErreurJsx('balise non fermée');
    if (L.s.startsWith('/>', L.i)) { L.i += 2; return true; }
    if (L.s[L.i] === '>') { L.i += 1; return false; }
    if (L.s[L.i] === '{') {
      L.i += 1;
      lireCode(L, true);
      attendre(L, '}');
      continue;
    }
    const debut = L.i;
    const nom = lireMotif(L, NOM_ATTRIBUT);
    if (!nom) throw new ErreurJsx('attribut illisible');
    const attribut = { nom, type: 'bool', debut };
    sauterEspaces(L);
    if (L.s[L.i] === '=') {
      L.i += 1;
      sauterEspaces(L);
      lireValeurAttribut(L, attribut);
    }
    evenement.attributs.push(attribut);
  }
}

function lireEnfantExpression(L) {
  const debut = L.i;
  const position = L.evenements.length;
  L.i += 1;
  lireCode(L, true);
  attendre(L, '}');
  const interieur = L.s.slice(debut + 1, L.i - 1).replace(/\/\*[\s\S]*?\*\//g, '').trim();
  if (interieur) L.evenements.splice(position, 0, { type: 'expr', debut });
}

function lireEnfantsJsx(L, nom) {
  for (;;) {
    if (L.i >= L.fin) throw new ErreurJsx(`élément « ${nom} » non fermé`);
    if (L.s.startsWith('</', L.i)) {
      L.i += 2;
      sauterEspaces(L);
      const fermant = lireMotif(L, NOM_JSX) ?? '';
      sauterEspaces(L);
      attendre(L, '>');
      if (fermant !== nom) throw new ErreurJsx(`« ${fermant} » ferme « ${nom} »`);
      return;
    }
    if (L.s[L.i] === '<') { lireElementJsx(L); continue; }
    if (L.s[L.i] === '{') { lireEnfantExpression(L); continue; }
    const debut = L.i;
    while (L.i < L.fin && L.s[L.i] !== '<' && L.s[L.i] !== '{') L.i += 1;
    const texte = L.s.slice(debut, L.i);
    if (texte.trim()) L.evenements.push({ type: 'texte', debut: debut + texte.search(/\S/), texte: texte.trim() });
  }
}

function lireElementJsx(L) {
  const debut = L.i;
  const racine = L.profondeurJsx === 0;
  const premier = L.evenements.length;
  L.i += 1;
  const nom = L.s[L.i] === '>' ? '' : lireMotif(L, NOM_JSX);
  if (nom === null) throw new ErreurJsx('nom de balise illisible');
  const evenement = { type: 'ouverture', nom, debut, attributs: [] };
  L.evenements.push(evenement);
  L.profondeurJsx += 1;
  const autoFermee = lireAttributsJsx(L, evenement);
  if (!autoFermee) lireEnfantsJsx(L, nom);
  L.profondeurJsx -= 1;
  L.evenements.push({ type: 'fermeture', nom, debut: L.i });
  if (racine) L.racines.push({ debut, fin: L.i, premier, dernier: L.evenements.length });
}

/** Essaie de lire un élément JSX ; en cas d'échec, revient en arrière (c'était un « < »). */
function essayerJsx(L) {
  const sauvegarde = {
    i: L.i, pile: L.pile.length, attributs: L.attributs.length, profondeurJsx: L.profondeurJsx,
    longueurs: ['commentaires', 'contenus', 'chaines', 'gabarits', 'evenements', 'racines'].map((k) => [k, L[k].length]),
  };
  try {
    lireElementJsx(L);
    return true;
  } catch (erreur) {
    if (!(erreur instanceof ErreurJsx)) throw erreur;
    L.i = sauvegarde.i;
    L.pile.length = sauvegarde.pile;
    L.attributs.length = sauvegarde.attributs;
    L.profondeurJsx = sauvegarde.profondeurJsx;
    for (const [k, n] of sauvegarde.longueurs) L[k].length = n;
    return false;
  }
}

function lireOuvrant(L, c) {
  const nom = c === '(' && L.dernierMot && !MOTS_CLES.has(L.dernierMot) ? L.dernierMot : null;
  L.pile.push({ car: c, nom });
  L.i += 1;
  L.prec = 'operateur';
}

/** Un pas de l'automate sur un caractère de code. Renvoie 'stop' à l'accolade fermante attendue. */
function pas(L, arretAccolade, etat) {
  const c = L.s[L.i];
  const suivant = L.s[L.i + 1];
  if (c === '/' && (suivant === '/' || suivant === '*')) { lireCommentaire(L); return null; }
  const mot = L.dernierMot;
  L.dernierMot = null;
  if (c === '"' || c === "'") { lireChaine(L, c); L.prec = 'valeur'; return null; }
  if (c === '`') { lireGabarit(L); L.prec = 'valeur'; return null; }
  if (c === '/') {
    if (L.prec === 'operateur') lireRegex(L);
    else L.i += 1;
    L.prec = L.prec === 'operateur' ? 'valeur' : 'operateur';
    return null;
  }
  if (c === '<' && L.jsx && L.prec === 'operateur' && (suivant === '>' || DEBUT_MOT.test(suivant ?? '')) && essayerJsx(L)) {
    L.prec = 'valeur';
    return null;
  }
  if (DEBUT_MOT.test(c)) {
    const lu = lireMotif(L, MOT);
    L.prec = MOTS_OPERATEURS.has(lu) ? 'operateur' : 'valeur';
    L.dernierMot = lu;
    return null;
  }
  if (/\d/.test(c) || (c === '.' && /\d/.test(suivant ?? ''))) { lireMotif(L, NOMBRE) ?? (L.i += 1); L.prec = 'valeur'; return null; }
  if (c === '(' ) { L.dernierMot = mot; lireOuvrant(L, c); L.dernierMot = null; return null; }
  if (c === '{' || c === '[') { lireOuvrant(L, c); if (c === '{') etat.profondeur += 1; return null; }
  if (c === '}') {
    if (etat.profondeur === 0 && arretAccolade) return 'stop';
    if (etat.profondeur > 0) etat.profondeur -= 1;
    L.pile.pop();
    L.i += 1;
    L.prec = 'operateur';
    return null;
  }
  if (c === ')' || c === ']') { L.pile.pop(); L.i += 1; L.prec = 'valeur'; return null; }
  L.i += 1;
  L.prec = (c === '+' || c === '-') && (suivant === c) ? L.prec : 'operateur';
  return null;
}

/** Lit du code jusqu'à la fin de la plage, ou jusqu'à l'accolade fermante non appariée. */
function lireCode(L, arretAccolade) {
  const etat = { profondeur: 0 };
  L.prec = 'operateur';
  L.dernierMot = null;
  while (L.i < L.fin) {
    if (estEspace(L.s[L.i])) { L.i += 1; continue; }
    if (pas(L, arretAccolade, etat) === 'stop') return;
  }
}

/** Remplace des plages par des espaces, en gardant les retours à la ligne. */
export function masquer(source, plages) {
  if (plages.length === 0) return source;
  const triees = [...plages].sort((a, b) => a[0] - b[0]);
  const morceaux = [];
  let curseur = 0;
  for (const [debut, fin] of triees) {
    if (fin <= curseur) continue;
    const d = Math.max(debut, curseur);
    morceaux.push(source.slice(curseur, d), source.slice(d, fin).replace(/[^\n]/g, ' '));
    curseur = fin;
  }
  morceaux.push(source.slice(curseur));
  return morceaux.join('');
}

/**
 * Découpe du JS, TS ou JSX entre debut et fin.
 * Renvoie {chaines, gabarits, evenements, racines, masque (commentaires effacés),
 * structure (commentaires et contenus de chaînes effacés)}.
 */
export function decouperJs(source, { debut = 0, fin = source.length, jsx = true } = {}) {
  const L = lecteur(source, debut, fin, jsx);
  while (L.i < L.fin) {
    lireCode(L, false);
    if (L.i < L.fin) { L.i += 1; L.pile.pop(); }
  }
  return {
    chaines: L.chaines,
    gabarits: L.gabarits,
    evenements: L.evenements,
    racines: L.racines,
    masque: masquer(source, L.commentaires),
    structure: masquer(source, [...L.commentaires, ...L.contenus]),
  };
}
