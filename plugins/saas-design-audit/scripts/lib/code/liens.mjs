// saas-design-audit, mode code : relier chaque exemple d'un constat du mode web à ses sites dans le dépôt
// (docs/table-ronde/dev-code.md, section 3). Les ancres sont essayées de la plus sûre à la plus faible ;
// la première qui trouve un site donne le niveau. Un lien « candidat » n'est jamais une cause.

import { deltaEHex } from '../couleurs.mjs';
import { comparerOctets, hexDe, normaliserTexte } from './outils.mjs';

export const SITES_MAX = 5;
const ATTRIBUTS_SOURCE = /^data-(lov-id|component-path)$/;
const DATA_INSTABLES = /^data-(v-|lov-|radix-|state$|orientation$|side$|align$|disabled$|highlighted$|headlessui-|inspector-|component-)/;
const CLASSE_MODULE = /^([A-Za-z][\w-]*?)_([A-Za-z][\w-]*?)__[\w-]{5}$/;
const CLASSE_HACHEE = /^(sc-[\w-]+|css-[a-z0-9]+(-[\w-]+)?|svelte-[a-z0-9]+|c-[A-Za-z0-9]{5,}|_[a-z0-9]{5,})$/;

const site = (x) => ({ fichier: x.fichier, ligne: x.ligne });
const trierSites = (sites) => {
  const uniques = new Map(sites.map((s) => [`${s.fichier}\u0000${s.ligne}`, site(s)]));
  return [...uniques.values()].sort((a, b) => comparerOctets(a.fichier, b.fichier) || a.ligne - b.ligne);
};

/** Attribut de source (data-lov-id, data-component-path, data-inspector-*) : lecture directe. */
function parSource(ancres, index) {
  const data = ancres.data ?? {};
  const valeurs = Object.entries(data).filter(([nom]) => ATTRIBUTS_SOURCE.test(nom)).map(([, v]) => String(v));
  if (data['data-inspector-relative-path'] && data['data-inspector-line']) valeurs.push(`${data['data-inspector-relative-path']}:${data['data-inspector-line']}`);
  const connus = new Set(index.fichiers);
  const sites = valeurs.map((v) => /^\/?(.+?):(\d+)(?::\d+)?$/.exec(v)).filter(Boolean)
    .map((m) => ({ fichier: m[1], ligne: Number(m[2]) }))
    .map((s) => ({ ...s, fichier: connus.has(s.fichier) ? s.fichier : index.fichiers.find((f) => s.fichier.endsWith(`/${f}`)) }))
    .filter((s) => s.fichier);
  return sites.length ? { niveau: 'certain', ancre: 'source', sites } : null;
}

/** Classe de CSS Modules (Bouton_primaire__x7Ab2) : fichier Bouton.module.*, classe .primaire. */
function parModuleCss(ancres, index) {
  const sites = classesDe(ancres).map((c) => CLASSE_MODULE.exec(c)).filter(Boolean).flatMap(([, composant, locale]) => index.modulesCss
    .filter((m) => m.classe === locale && m.fichier.slice(m.fichier.lastIndexOf('/') + 1).startsWith(`${composant}.module.`)));
  return sites.length ? { niveau: 'certain', ancre: 'module-css', sites } : null;
}

/** data-testid, id, aria-label, autre data-* stable : littéral exact dans une balise. */
function parAttribut(ancres, index) {
  const paires = Object.entries(ancres.data ?? {}).filter(([nom]) => !DATA_INSTABLES.test(nom));
  if (ancres.id) paires.push(['id', ancres.id]);
  const aria = ancres.ariaLabel ?? ancres['aria-label'];
  if (aria) paires.push(['aria-label', aria]);
  for (const [nom, valeur] of paires.sort((a, b) => Number(b[0] === 'data-testid') - Number(a[0] === 'data-testid'))) {
    const sites = index.attributs.filter((a) => a.nom === nom && a.valeur === String(valeur));
    if (sites.length) return { niveau: sites.length === 1 ? 'certain' : 'probable', ancre: nom, sites };
  }
  return null;
}

const classesDe = (ancres) => String(ancres.classes ?? '').split(/\s+/).filter(Boolean);

/** Texte de l'élément : texte exact du dépôt, sinon clé de traduction puis ses appels. */
function parTexte(ancres, index) {
  const texte = normaliserTexte(ancres.texte ?? '');
  if (texte.length < 2) return null;
  const directs = index.textes.filter((t) => t.texte === texte);
  const cles = new Set(index.traductions.filter((t) => t.texte === texte).map((t) => t.cle));
  const appels = index.appelsTraduction.filter((a) => cles.has(a.cle));
  const sites = directs.length ? directs : appels;
  if (!sites.length) return null;
  const classes = new Set(classesDe(ancres));
  const croise = sites.length === 1 && index.classes.some((c) => c.fichier === sites[0].fichier
    && Math.abs(c.ligne - sites[0].ligne) <= 3 && c.texte.split(' ').some((x) => classes.has(x)));
  const cle = directs.length ? null : [...cles].sort(comparerOctets)[0];
  return { niveau: croise ? 'certain' : 'probable', ancre: 'texte', sites, ...(cle ? { cle } : {}) };
}

/** Fréquence de chaque classe dans les chaînes de classes du dépôt. */
export function frequencesClasses(index) {
  const frequence = new Map();
  for (const c of index.classes) for (const x of new Set(c.texte.split(' '))) frequence.set(x, (frequence.get(x) ?? 0) + 1);
  return frequence;
}

function jaccard(a, b) {
  const commun = [...a].filter((x) => b.has(x)).length;
  return commun / (a.size + b.size - commun);
}

/** Classes de l'élément : les 3 plus rares du dépôt ; chaînes qui les contiennent toutes, par score de Jaccard. */
function parClasses(ancres, index, frequence) {
  const connues = [...new Set(classesDe(ancres))].filter((c) => frequence.has(c))
    .sort((a, b) => frequence.get(a) - frequence.get(b) || comparerOctets(a, b));
  if (connues.length < 2 && !(connues.length === 1 && frequence.get(connues[0]) === 1)) return null;
  const rares = connues.slice(0, 3);
  const element = new Set(classesDe(ancres));
  const sites = index.classes.map((c) => ({ c, jetons: new Set(c.texte.split(' ')) }))
    .filter(({ jetons }) => rares.every((r) => jetons.has(r)))
    .map(({ c, jetons }) => ({ ...site(c), score: jaccard(element, jetons) }))
    .sort((a, b) => b.score - a.score || comparerOctets(a.fichier, b.fichier) || a.ligne - b.ligne);
  return sites.length ? { niveau: 'probable', ancre: 'classes', sites } : null;
}

/** Déclaration d'auteur : définition du token cité, ou littéral de la feuille nommée. */
function parDeclaration(ancres, index) {
  const valeur = String(ancres.declaration?.valeur ?? '');
  const noms = [...valeur.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]);
  const definitions = index.tokens.filter((t) => noms.includes(t.nom)).sort((a, b) => Number(a.sombre) - Number(b.sombre));
  if (definitions.length) return { niveau: 'probable', ancre: 'declaration', sites: definitions };
  const hex = hexDe(valeur);
  const feuille = String(ancres.declaration?.feuille ?? '').split(/[/?#]/).filter(Boolean).pop() ?? '';
  const sites = hex && feuille ? index.couleurs.filter((c) => c.hex === hex && (c.fichier === feuille || c.fichier.endsWith(`/${feuille}`))) : [];
  return sites.length ? { niveau: 'probable', ancre: 'declaration', sites } : null;
}

/** Valeur seule (couleur) : littéraux et classes de même valeur (ΔE00 < 0,5). Jamais une preuve à elle seule. */
function parValeur(preuve, index) {
  const hex = hexDe(String(preuve.ancres?.declaration?.valeur ?? '')) ?? (/\b#?([0-9A-Fa-f]{6})\b/.exec(String(preuve.valeur ?? '')) ?? [])[1]?.toUpperCase();
  if (!hex) return null;
  const sites = [...index.couleurs, ...index.tokens.filter((t) => t.hex && !t.sombre)].filter((c) => deltaEHex(c.hex, hex) < 0.5);
  return sites.length ? { niveau: 'candidat', ancre: 'valeur', sites } : null;
}

/** Raison d'un « non retrouvé », quand on la connaît. */
function raisonNonRetrouve(ancres) {
  if (classesDe(ancres).some((c) => CLASSE_HACHEE.test(c))) return 'classes hachées (CSS-in-JS compilé)';
  return null;
}

/** Lien d'un exemple : meilleur niveau, 5 sites au plus. contexte : {index, frequence}. */
export function lierExemple(preuve, { index, frequence }) {
  const ancres = preuve.ancres ?? {};
  const essais = [
    () => parSource(ancres, index), () => parModuleCss(ancres, index), () => parAttribut(ancres, index),
    () => parTexte(ancres, index), () => parClasses(ancres, index, frequence), () => parDeclaration(ancres, index),
    () => parValeur(preuve, index),
  ];
  for (const essai of essais) {
    const trouve = essai();
    if (trouve) {
      const sites = trouve.ancre === 'classes' ? trouve.sites.slice(0, SITES_MAX).map(site) : trierSites(trouve.sites).slice(0, SITES_MAX);
      return { niveau: trouve.niveau, ancre: trouve.ancre, ...(trouve.cle ? { cle: trouve.cle } : {}), sites, sitesTotal: trierSites(trouve.sites).length };
    }
  }
  const raison = raisonNonRetrouve(ancres);
  return { niveau: 'non-retrouve', ancre: null, sites: [], sitesTotal: 0, ...(raison ? { raison } : {}) };
}

/** Tous les liens d'un web/regles.json, triés par constat puis numéro d'exemple (à partir de 1). */
export function lierTout(webRegles, index) {
  const contexte = { index, frequence: frequencesClasses(index) };
  const liens = [];
  for (const regle of [...(webRegles.regles ?? [])].sort((a, b) => comparerOctets(a.id, b.id))) {
    (regle.preuves ?? []).forEach((preuve, k) => {
      if (!preuve?.ancres) return;
      liens.push({ constat: regle.id, exemple: k + 1, page: preuve.page ?? null, vue: preuve.vue ?? null, ...lierExemple(preuve, contexte) });
    });
  }
  return liens;
}
