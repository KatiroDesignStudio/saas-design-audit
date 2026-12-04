// saas-design-audit : parcours au clavier (desktop). Seules touches émises : Tab, qui n'active rien.
// Pour chaque élément atteint : capture avec et sans focus ; pixels identiques = aucun indicateur (RGAA 10.7).
// Lien d'évitement : parmi les trois premiers éléments atteints (RGAA 12.7).

import { capturerZone } from './captures.mjs';
import { evaluer } from '../navigation.mjs';

export const PLAFOND_TABULATIONS = 80;
const MARGE = 8;
const CADRES = new Set(['iframe', 'frame']);

async function tabulation(onglet) {
  const base = { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 };
  await onglet.envoyer('Input.dispatchKeyEvent', { ...base, type: 'rawKeyDown' });
  await onglet.envoyer('Input.dispatchKeyEvent', { ...base, type: 'keyUp' });
  await evaluer(onglet, 'new Promise((r) => { setTimeout(r, 100); requestAnimationFrame(() => requestAnimationFrame(r)); })');
}

const zone = ([x, y, l, h]) => [Math.max(0, x - MARGE), Math.max(0, y - MARGE), l + 2 * MARGE, h + 2 * MARGE];

/** Indicateur de focus : la capture change-t-elle quand l'élément perd le focus ? */
async function indicateur(onglet, actif) {
  if (actif.rect[2] === 0 || actif.rect[3] === 0) return null;
  const avec = await capturerZone(onglet, zone(actif.rect));
  await evaluer(onglet, '__sda.retirerFocus()');
  const sans = await capturerZone(onglet, zone(actif.rect));
  await evaluer(onglet, `__sda.focaliser(${actif.i})`);
  return !avec.equals(sans);
}

/**
 * Parcours Tab jusqu'au retour au début, au corps du document ou au plafond.
 * Renvoie {tabulations, elements: [{e, indicateur}], piege, evitement, plafondAtteint}.
 */
export async function parcoursClavier(onglet, plafond = PLAFOND_TABULATIONS) {
  await evaluer(onglet, '__sda.preparerIndex(), __sda.retirerFocus(), window.scrollTo(0, 0), true');
  const vus = new Set();
  const elements = [];
  let premier = null;
  let piege = null;
  let evitement = null;
  let n = 0;
  for (; n < plafond; n += 1) {
    await tabulation(onglet);
    const actif = await evaluer(onglet, '__sda.actif()');
    if (!actif || actif.i < 0) break;
    if (vus.has(actif.i)) {
      // Dans un cadre, le focus parcourt le document du cadre : l'iframe reste l'élément actif de la page.
      if (CADRES.has(actif.balise)) continue;
      if (actif.i !== premier?.i && !actif.dansModale) piege = `e${actif.i}`;
      break;
    }
    if (!premier) premier = actif;
    if (!evitement && elements.length < 3 && actif.evitement) evitement = `e${actif.i}`;
    vus.add(actif.i);
    elements.push({ e: `e${actif.i}`, indicateur: CADRES.has(actif.balise) ? null : await indicateur(onglet, actif) });
  }
  await evaluer(onglet, '__sda.retirerFocus(), window.scrollTo(0, 0), true');
  return {
    tabulations: elements.length, elements, piege,
    evitement, premier: premier ? `e${premier.i}` : null, plafondAtteint: n >= plafond,
  };
}
