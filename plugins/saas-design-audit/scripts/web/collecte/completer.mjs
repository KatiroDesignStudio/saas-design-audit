// saas-design-audit : complète les éléments cités d'une vue avec ce que seul CDP connaît :
// nom accessible de Chrome, déclarations d'auteur gagnantes (ancres du mode code), polices réellement rendues.

import { declarations, nomsAccessibles, objetsCites, policesRendues } from './elements-cdp.mjs';

const ROLES_NOMMES = new Set(['button', 'link', 'textbox', 'combobox', 'searchbox', 'checkbox', 'radio', 'img', 'tab',
  'switch', 'menuitem', 'iframe', 'option', 'listbox', 'spinbutton', 'slider']);
export const PROPRIETES_ANCRES = Object.freeze(['color', 'background-color', 'font-size', 'font-weight', 'font-family',
  'line-height', 'border-radius', 'padding', 'box-shadow', 'border-color', 'height']);
const PLAFONDS = Object.freeze({ contrastes: 40, composants: 60, tailles: 20, polices: 20 });

const indice = (e) => Number(e.slice(1));
const uniques = (liste) => [...new Set(liste)];

/** Éléments dont on veut les déclarations : candidats aux preuves (contrastes, composants, une par taille). */
function candidatsAncres(brut, contrastes) {
  const parTaille = new Map();
  const tailles = new Map(brut.contrastes.map((c) => [c.e, c.taille]));
  for (const t of brut.textes) {
    const taille = tailles.get(t.e);
    if (taille !== undefined && !parTaille.has(taille)) parTaille.set(taille, t.e);
  }
  return uniques([
    ...contrastes.liste.map((c) => c.e).slice(0, PLAFONDS.contrastes),
    ...brut.composants.map((c) => c.e).slice(0, PLAFONDS.composants),
    ...[...parTaille.values()].slice(0, PLAFONDS.tailles),
  ]).map(indice);
}

function fusionnerElements(brut, recouvrements) {
  const parE = new Map(brut.elements.map((x) => [x.e, x]));
  for (const x of [...recouvrements.couvrants, ...recouvrements.occultees]) {
    if (!parE.has(x.e)) parE.set(x.e, { e: x.e, r: x.r, sel: x.sel, rect: x.rect, texte: x.texte, a: x.a });
  }
  return [...parE.values()].sort((a, b) => indice(a.e) - indice(b.e));
}

/**
 * Renvoie {elements, polices, echecs} : éléments triés, avec nom accessible (nom, nomSource) et déclarations (decl) ;
 * echecs : appels CDP refusés, par nature (accessibilite, nomsAccessibles, declarations, polices).
 */
export async function completerElements(onglet, mesures, recouvrements) {
  const { brut, contrastes } = mesures;
  await onglet.envoyer('Runtime.evaluate', { expression: '__sda.preparerIndex()', contextId: onglet.contexte });
  const elements = fusionnerElements(brut, recouvrements);
  const aNommer = elements.filter((x) => ROLES_NOMMES.has(x.r)).map((x) => indice(x.e));
  const ancres = candidatsAncres(brut, contrastes);
  const representants = uniques(brut.textes.map((t) => t.e)).slice(0, PLAFONDS.polices).map(indice);
  const objets = await objetsCites(onglet, uniques([...aNommer, ...ancres, ...representants]));
  const choisir = (liste) => new Map(liste.filter((i) => objets.has(i)).map((i) => [i, objets.get(i)]));
  const accessibilite = await onglet.envoyer('Accessibility.enable').then(() => 0, () => 1);
  const { noms, echecs: echecsNoms } = await nomsAccessibles(onglet, choisir(aNommer));
  const { declarations: decl, echecs: echecsDecl } = await declarations(onglet, choisir(ancres), PROPRIETES_ANCRES);
  const { polices, echecs: echecsPolices } = await policesRendues(onglet, choisir(representants));
  const echecs = { accessibilite, nomsAccessibles: echecsNoms, declarations: echecsDecl, polices: echecsPolices };
  const completes = elements.map((x) => {
    const n = noms.get(indice(x.e));
    const d = decl.get(indice(x.e));
    const nom = !n ? {} : n.horsArbre ? { horsArbre: true } : { nom: n.nom, nomSource: n.source };
    return { ...x, ...nom, ...(d ? { decl: d } : {}) };
  });
  return { elements: completes, polices, echecs };
}
