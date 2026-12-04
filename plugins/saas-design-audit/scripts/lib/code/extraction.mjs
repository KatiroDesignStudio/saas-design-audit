// saas-design-audit, mode code : extraction brute d'un fichier (avant interprétation).
// Selon le type : JS/TS/JSX, CSS/SCSS/Less, balisage (HTML, Vue, Svelte, Astro).
// Rend des morceaux typés avec leur décalage ; les numéros de ligne viennent ensuite.

import { decouperCss, declarationsEnLigne } from './decoupe-css.mjs';
import { decouperHtml } from './decoupe-html.mjs';
import { decouperJs } from './decoupe-js.mjs';
import { lireObjet } from './objet-js.mjs';

const ATTRIBUTS_CLASSE = new Set(['className', 'class', 'tw', 'classes', 'containerClassName', 'wrapperClassName']);
const FONCTIONS_CLASSE = new Set(['cn', 'clsx', 'classnames', 'classNames', 'twMerge', 'twJoin', 'cva', 'tv', 'cx']);
const ATTRIBUTS_STYLE = new Set(['style', 'sx']);
const ETIQUETTES_CSS = /^(styled|css|createGlobalStyle|keyframes|injectGlobal|global)\b/;
const IMPORTS = [
  /\b(?:import|export)\s[^;'"`]*?\bfrom\s*(['"])([^'"\n]+)\1/g,
  /\bimport\s*(['"])([^'"\n]+)\1/g,
  /\bimport\s*\(\s*(['"])([^'"\n]+)\1\s*\)/g,
  /\brequire\s*\(\s*(['"])([^'"\n]+)\1\s*\)/g,
];
const EXPORTS = [
  /\bexport\s+(?:default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/g,
  /\bexport\s+(?:const|let|var|class)\s+([A-Za-z_$][\w$]*)/g,
  /\bexport\s+default\s+([A-Za-z_$][\w$]*)\s*;?\s*$/gm,
];

const extension = (chemin) => chemin.slice(chemin.lastIndexOf('.'));

function nouvelleSortie() {
  return {
    classes: [], candidats: [], declarations: [], instructions: [], blocs: [], styles: [], balises: [],
    textes: [], chainesJs: [], imports: [], racines: [], exports: [],
  };
}

/** Intervalles des attributs de classe des balises JSX, pour rattacher une chaîne à sa balise. */
function intervallesClasse(evenements) {
  const liste = [];
  for (const e of evenements) {
    if (e.type !== 'ouverture') continue;
    for (const a of e.attributs) {
      if (!ATTRIBUTS_CLASSE.has(a.nom) || a.type === 'bool') continue;
      liste.push({ debut: a.debutValeur ?? a.debut, fin: a.finValeur ?? (a.debutValeur ?? a.debut) + 1, balise: e.nom });
    }
  }
  return liste.sort((x, y) => x.debut - y.debut);
}

function baliseDe(intervalles, position) {
  let bas = 0;
  let haut = intervalles.length - 1;
  let trouve = null;
  while (bas <= haut) {
    const milieu = (bas + haut) >> 1;
    if (intervalles[milieu].debut <= position) { trouve = intervalles[milieu]; bas = milieu + 1; } else haut = milieu - 1;
  }
  return trouve && position <= trouve.fin ? trouve.balise : null;
}

/** Objet de style (`{ color: '#fff' }`) à partir d'une plage d'expression. */
function objetStyle(source, d, debut, fin) {
  const ouvrante = d.structure.indexOf('{', debut);
  if (ouvrante < 0 || ouvrante >= fin || d.structure.slice(debut, ouvrante).trim()) return { debut, statique: false, paires: [] };
  const chaines = new Map(d.chaines.map((c) => [c.debut, c]));
  const { entrees } = lireObjet(d.structure, chaines, ouvrante, source);
  const paires = entrees.filter((e) => e.valeur.type !== 'objet').map((e) => {
    const literal = e.valeur.type === 'chaine' || /^-?\d+(\.\d+)?$/.test(e.valeur.texte ?? '');
    const propriete = e.cle.startsWith('--') ? e.cle : e.cle.replace(/[A-Z]/g, (l) => `-${l.toLowerCase()}`);
    return { propriete, valeur: e.valeur.texte, literal, debut: e.debut, nombre: e.valeur.type !== 'chaine' };
  });
  return { debut, statique: paires.length > 0 && paires.every((p) => p.literal), paires };
}

/** CSS d'un gabarit étiqueté (styled-components, emotion) : interpolations remplacées par « @ ». */
function cssDeGabarit(source, gabarit, sortie) {
  let copie = source;
  for (const [a, b] of gabarit.interpolations) {
    copie = copie.slice(0, a) + copie.slice(a, b).replace(/[^\n]/g, '@') + copie.slice(b);
  }
  const css = decouperCss(copie, { debut: gabarit.debut + 1, fin: gabarit.fin - 1 });
  sortie.declarations.push(...css.declarations.map((x) => ({ ...x, origine: 'gabarit' })));
  sortie.blocs.push(...css.blocs);
}

function signature(evenements, racine) {
  const jetons = [];
  for (const e of evenements.slice(racine.premier, racine.dernier)) {
    if (e.type === 'ouverture') jetons.push(`<${e.nom}`, ...e.attributs.map((a) => `@${a.nom}`));
    else if (e.type === 'fermeture') jetons.push(`/${e.nom}`);
    else jetons.push(e.type === 'texte' ? 'T' : 'E');
  }
  return jetons;
}

function balisesJsx(source, d, sortie) {
  for (const e of d.evenements) {
    if (e.type === 'texte') sortie.textes.push({ texte: e.texte, debut: e.debut });
    if (e.type !== 'ouverture') continue;
    const attrs = e.attributs.map((a) => ({ nom: a.nom, valeur: a.type === 'chaine' ? a.valeur : null, debutValeur: a.debutValeur ?? a.debut }));
    sortie.balises.push({ nom: e.nom, debut: e.debut, attrs, origine: 'jsx' });
    for (const a of e.attributs) {
      if (ATTRIBUTS_STYLE.has(a.nom) && a.type === 'expr') sortie.styles.push(objetStyle(source, d, a.debutValeur, a.finValeur));
    }
  }
}

/** Extrait un morceau de JS, TS ou JSX. */
function extraireJs(source, debut, fin, jsx, sortie, contexteClasse = null) {
  const d = decouperJs(source, { debut, fin, jsx });
  const zone = d.masque.slice(debut, fin);
  for (const motif of IMPORTS) {
    for (const m of zone.matchAll(motif)) sortie.imports.push({ specifier: m[2], debut: debut + m.index });
  }
  const intervalles = intervallesClasse(d.evenements);
  for (const c of d.chaines) {
    sortie.chainesJs.push({ valeur: c.valeur, debut: c.debut, appels: c.appels });
    const balise = contexteClasse ?? baliseDe(intervalles, c.debut);
    const deClasse = contexteClasse !== null || ATTRIBUTS_CLASSE.has(c.attribut) || c.appels.some((n) => FONCTIONS_CLASSE.has(n));
    const morceau = { texte: c.valeur, debut: c.gabarit ? c.debut : c.debut + 1, coupeAvant: Boolean(c.coupeAvant), coupeApres: Boolean(c.coupeApres) };
    if (deClasse) sortie.classes.push({ ...morceau, balise, attribut: c.attribut });
    else if (!c.gabarit && /\S\s+\S/.test(c.valeur)) sortie.candidats.push(morceau);
  }
  for (const g of d.gabarits) if (g.etiquette && ETIQUETTES_CSS.test(g.etiquette)) cssDeGabarit(source, g, sortie);
  balisesJsx(source, d, sortie);
  sortie.racines.push(...d.racines.map((r) => ({ debut: r.debut, fin: r.fin, jetons: signature(d.evenements, r) })));
  const structure = d.structure.slice(debut, fin);
  for (const motif of EXPORTS) for (const m of structure.matchAll(motif)) sortie.exports.push(m[1]);
  for (const m of structure.matchAll(/\bexport\s*\{([^}]*)\}/g)) {
    sortie.exports.push(...m[1].split(',').map((x) => x.trim().split(/\s+as\s+/)[0]).filter(Boolean));
  }
  return d;
}

function extraireCss(source, debut, fin, scss, sortie) {
  const css = decouperCss(source, { debut, fin, scss });
  sortie.declarations.push(...css.declarations.map((x) => ({ ...x, origine: 'css' })));
  sortie.instructions.push(...css.instructions);
  sortie.blocs.push(...css.blocs);
  for (const i of css.instructions) {
    const m = i.nom === 'import' || i.nom === 'use' ? /url\(\s*['"]?([^'")]+)|['"]([^'"]+)['"]/.exec(i.params) : null;
    if (m) sortie.imports.push({ specifier: m[1] ?? m[2], debut: i.debut });
  }
}

const estExpressionVue = (nom) => nom.startsWith(':') || nom.startsWith('v-') || nom.startsWith('@');

/** Attributs d'une balise de gabarit : classes, styles, expressions. */
function attributsBalisage(source, balise, sortie, accolades) {
  for (const a of balise.attributs) {
    const nomSans = a.nom.replace(/^(:|v-bind:)/, '');
    const expression = a.sorte === 'expr' || (estExpressionVue(a.nom) && a.valeur !== null);
    if (a.nom.startsWith('class:') && a.nom !== 'class:list') {
      sortie.classes.push({ texte: a.nom.slice(6), debut: a.debut + 6, balise: balise.nom, attribut: 'class' });
    } else if ((nomSans === 'class' || nomSans === 'className' || a.nom === 'class:list') && a.valeur !== null) {
      if (expression) extraireJs(source, a.debutValeur, a.finValeur, false, sortie, balise.nom);
      else sortie.classes.push({ texte: a.valeur, debut: a.debutValeur, balise: balise.nom, attribut: 'class' });
    } else if (nomSans === 'style' && a.valeur !== null) {
      if (expression) {
        const d = decouperJs(source, { debut: a.debutValeur, fin: a.finValeur, jsx: false });
        sortie.styles.push(objetStyle(source, d, a.debutValeur, a.finValeur));
      } else {
        const decls = declarationsEnLigne(source, a.debutValeur, a.finValeur).declarations;
        sortie.styles.push({ debut: a.debutValeur, statique: true, paires: decls.map((x) => ({ propriete: x.propriete, valeur: x.valeur, literal: true, debut: x.debut })) });
      }
    } else if (expression && a.valeur) extraireJs(source, a.debutValeur, a.finValeur, accolades, sortie);
  }
}

function extraireBalisage(source, ext, sortie) {
  const accolades = ext === '.svelte' || ext === '.astro';
  let debut = 0;
  const frontmatter = ext === '.astro' ? /^---\r?\n([\s\S]*?)\r?\n---/.exec(source) : null;
  if (frontmatter) {
    extraireJs(source, 4, 4 + frontmatter[1].length, false, sortie);
    debut = frontmatter[0].length;
  }
  const h = decouperHtml(source, { debut, accolades });
  for (const s of h.scripts) {
    const src = s.attributs.find((a) => a.nom === 'src');
    const lang = s.attributs.find((a) => a.nom === 'lang')?.valeur ?? '';
    if (src?.valeur) sortie.imports.push({ specifier: src.valeur, debut: src.debutValeur });
    else extraireJs(source, s.debut, s.fin, /jsx|tsx/.test(lang), sortie);
  }
  for (const s of h.styles) {
    const lang = s.attributs.find((a) => a.nom === 'lang')?.valeur ?? '';
    extraireCss(source, s.debut, s.fin, /scss|less|sass/.test(lang), sortie);
  }
  for (const b of h.balises) {
    const href = b.attributs.find((a) => a.nom === 'href');
    const rel = b.attributs.find((a) => a.nom === 'rel')?.valeur ?? '';
    if (b.nom === 'link' && href?.valeur && /stylesheet/.test(rel)) sortie.imports.push({ specifier: href.valeur, debut: href.debutValeur });
    sortie.balises.push({ nom: b.nom, debut: b.debut, attrs: b.attributs.map((a) => ({ nom: a.nom, valeur: a.sorte === 'chaine' ? a.valeur : null, debutValeur: a.debutValeur ?? a.debut })), origine: 'html' });
    attributsBalisage(source, b, sortie, accolades);
  }
  sortie.textes.push(...h.textes);
  for (const e of h.expressions) extraireJs(source, e.debut, e.fin, false, sortie);
}

/** Extraction brute d'un fichier lu par le parcours. */
export function extraire(fichier) {
  const ext = extension(fichier.chemin);
  const sortie = nouvelleSortie();
  const source = fichier.contenu;
  if (['.css', '.scss', '.sass', '.less', '.pcss'].includes(ext)) extraireCss(source, 0, source.length, ext !== '.css' && ext !== '.pcss', sortie);
  else if (['.vue', '.svelte', '.astro', '.html'].includes(ext)) extraireBalisage(source, ext, sortie);
  else if (['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs'].includes(ext)) extraireJs(source, 0, source.length, ext !== '.ts', sortie);
  return sortie;
}
