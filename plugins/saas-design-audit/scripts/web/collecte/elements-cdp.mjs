// saas-design-audit : ce que seul CDP sait dire d'un élément : nom accessible (arbre d'accessibilité de Chrome),
// déclaration d'auteur qui l'emporte (CSS.getMatchedStylesForNode, ancre pour le mode code), police rendue.

import { MONDE } from '../navigation.mjs';

/** Objets distants des éléments cités, par indice de préordre. */
export async function objetsCites(onglet, indices) {
  if (indices.length === 0) return new Map();
  const r = await onglet.envoyer('Runtime.evaluate', {
    expression: `__sda.citesParIndice(${JSON.stringify(indices)})`, contextId: onglet.contexte, returnByValue: false,
  });
  if (r.exceptionDetails || !r.result.objectId) throw new Error(`Éléments introuvables dans le monde ${MONDE}.`);
  const { result } = await onglet.envoyer('Runtime.getProperties', { objectId: r.result.objectId, ownProperties: true });
  const objets = new Map();
  for (const p of result) {
    if (/^\d+$/.test(p.name) && p.value?.objectId) objets.set(indices[Number(p.name)], p.value.objectId);
  }
  return objets;
}

const SOURCES = Object.freeze({
  'aria-labelledby': 'aria-labelledby', 'aria-label': 'aria-label', alt: 'alt', title: 'title', placeholder: 'placeholder',
  'aria-placeholder': 'placeholder', value: 'valeur',
});

function sourceDuNom(nom) {
  const utilisee = (nom.sources ?? []).find((s) => (s.value || s.attributeValue) && !s.superseded);
  if (!utilisee) return null;
  if (utilisee.type === 'contents') return 'contenu';
  if (utilisee.type === 'relatedElement') return utilisee.nativeSource === 'label' || utilisee.nativeSource === 'labelfor' || utilisee.nativeSource === 'labelwrapped' ? 'label' : 'element-lie';
  return SOURCES[utilisee.attribute] ?? utilisee.attribute ?? utilisee.type;
}

/**
 * Nom d'un élément d'après ses nœuds d'accessibilité : {nom, source}, ou {horsArbre: true} quand Chrome l'ignore
 * (aria-hidden, inert derrière une fenêtre ouverte, caché) : un lecteur d'écran ne l'atteint pas, il n'a pas à être nommé.
 */
export function lireNoeud(nodes) {
  const noeud = (nodes ?? []).find((n) => !n.ignored);
  if (!noeud) return { horsArbre: true };
  const nom = noeud.name;
  return { nom: nom?.value ? String(nom.value).normalize('NFC').replace(/\s+/g, ' ').trim() : '', source: nom ? sourceDuNom(nom) : null };
}

/**
 * Nom accessible calculé par Chrome : {noms: Map indice -> {nom, source} ou {horsArbre}, echecs}.
 * Un échec de CDP laisse l'élément sans nom de Chrome ; il est compté (diagnostic de la vue).
 */
export async function nomsAccessibles(onglet, objets) {
  const noms = new Map();
  let echecs = 0;
  for (const [indice, objectId] of objets) {
    try {
      const { nodes } = await onglet.envoyer('Accessibility.getPartialAXTree', { objectId, fetchRelatives: false });
      noms.set(indice, lireNoeud(nodes));
    } catch {
      echecs += 1;
    }
  }
  return { noms, echecs };
}

/** Noms de propriétés qui peuvent porter la valeur d'une propriété demandée. */
const PORTEUSES = Object.freeze({
  color: ['color'], 'background-color': ['background-color', 'background'], 'font-size': ['font-size', 'font'],
  'font-weight': ['font-weight', 'font'], 'font-family': ['font-family', 'font'], 'line-height': ['line-height', 'font'],
  'border-radius': ['border-radius', 'border-top-left-radius'], padding: ['padding', 'padding-top', 'padding-block', 'padding-block-start'],
  'box-shadow': ['box-shadow'], 'border-color': ['border-color', 'border', 'border-top', 'border-top-color'], height: ['height', 'min-height'],
});
const HERITEES = new Set(['color', 'font-size', 'font-weight', 'font-family', 'line-height']);

const nomFeuille = (onglet, id) => {
  const f = onglet.feuilles?.get(id);
  if (!f) return 'feuille inconnue';
  const nom = (f.sourceURL || '').split(/[?#]/)[0].split('/').pop() || 'page';
  return f.isInline ? `${nom} (bloc style)` : nom;
};

/** Propriétés écrites par l'auteur (avec leur position dans la source), sans les longhands implicites. */
function ecrites(proprietes) {
  const explicites = proprietes.filter((p) => !p.implicit);
  const situees = explicites.filter((p) => p.range || p.text);
  return situees.length ? situees : explicites;
}

/** Dernière déclaration d'auteur qui l'emporte (les !important d'abord) dans une liste de règles. */
function gagnanteDans(onglet, regles, inline, noms) {
  const candidates = [];
  for (const { rule } of regles) {
    if (rule.origin !== 'regular') continue;
    for (const p of ecrites(rule.style.cssProperties)) {
      if (noms.includes(p.name) && !p.disabled && p.parsedOk !== false && p.value) {
        candidates.push({ propriete: p.name, valeur: p.value.replace(/\s*!important/, ''), important: Boolean(p.important), feuille: nomFeuille(onglet, rule.styleSheetId) });
      }
    }
  }
  for (const p of ecrites(inline?.cssProperties ?? [])) {
    if (noms.includes(p.name) && !p.disabled && p.value) candidates.push({ propriete: p.name, valeur: p.value, important: Boolean(p.important), feuille: 'attribut style' });
  }
  const importantes = candidates.filter((c) => c.important);
  const choisie = (importantes.length ? importantes : candidates).at(-1);
  return choisie ? { propriete: choisie.propriete, valeur: choisie.valeur, feuille: choisie.feuille } : null;
}

/** Déclarations gagnantes d'un élément pour les propriétés demandées. */
async function declarationsDe(onglet, objectId, proprietes) {
  const { nodeId } = await onglet.envoyer('DOM.requestNode', { objectId });
  if (!nodeId) return null;
  const s = await onglet.envoyer('CSS.getMatchedStylesForNode', { nodeId });
  const sortie = {};
  for (const prop of proprietes) {
    const noms = PORTEUSES[prop] ?? [prop];
    let d = gagnanteDans(onglet, s.matchedCSSRules ?? [], s.inlineStyle, noms);
    for (const h of HERITEES.has(prop) && !d ? s.inherited ?? [] : []) {
      d = gagnanteDans(onglet, h.matchedCSSRules ?? [], h.inlineStyle, noms);
      if (d) break;
    }
    if (d) sortie[prop] = d;
  }
  return sortie;
}

/**
 * Déclarations pour une liste d'éléments : {declarations: Map indice -> {propriete: {propriete, valeur, feuille}}, echecs}.
 * Un échec de CDP laisse l'élément sans ancre ; il est compté.
 */
export async function declarations(onglet, objets, proprietes) {
  await onglet.envoyer('DOM.getDocument', { depth: 0 });
  const sortie = new Map();
  let echecs = 0;
  for (const [indice, objectId] of objets) {
    const d = await declarationsDe(onglet, objectId, proprietes).catch(() => {
      echecs += 1;
      return null;
    });
    if (d && Object.keys(d).length) sortie.set(indice, d);
  }
  return { declarations: sortie, echecs };
}

/**
 * Polices réellement rendues : {polices: [{famille, systeme}], echecs}. systeme vrai : police système ou de repli.
 * Un nœud sans texte rendu répond une liste vide ; seule une erreur de CDP est comptée.
 */
export async function policesRendues(onglet, objets) {
  const familles = new Map();
  let echecs = 0;
  for (const objectId of objets.values()) {
    try {
      const { nodeId } = await onglet.envoyer('DOM.requestNode', { objectId });
      const { fonts } = await onglet.envoyer('CSS.getPlatformFontsForNode', { nodeId });
      for (const f of fonts ?? []) familles.set(f.familyName, f.isCustomFont === true);
    } catch {
      echecs += 1;
    }
  }
  const polices = [...familles.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([famille, web]) => ({ famille, systeme: !web }));
  return { polices, echecs };
}
