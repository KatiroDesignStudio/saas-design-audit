// saas-design-audit : captures d'une vue (pleine page brute, sans texte, premier écran en WebP produit par Chrome).

import { decoderPng } from '../images.mjs';
import { evaluer } from '../navigation.mjs';

export const HAUTEUR_MAX = 10000;

/** Capture PNG d'un rectangle en coordonnées du document. */
export async function capturerZone(onglet, [x, y, l, h]) {
  const { data } = await onglet.envoyer('Page.captureScreenshot', {
    format: 'png', captureBeyondViewport: true, clip: { x, y, width: Math.max(1, l), height: Math.max(1, h), scale: 1 },
  }, 60000);
  return Buffer.from(data, 'base64');
}

/** Capture brute pleine page (plafonnée à 10 000 px) : PNG et image décodée. */
export async function capturerPleinePage(onglet, vue, hauteurDoc) {
  const hauteur = Math.min(Math.max(hauteurDoc, vue.hauteur), HAUTEUR_MAX);
  const png = await capturerZone(onglet, [0, 0, vue.largeur, hauteur]);
  return { png, image: decoderPng(png), tronque: hauteurDoc > HAUTEUR_MAX };
}

/** Même capture, couleur des textes rendue transparente : le fond de chaque texte se lit d'un coup. */
export async function capturerSansTexte(onglet, vue, hauteurDoc) {
  await evaluer(onglet, '__sda.texteTransparent(true)');
  try {
    return await capturerPleinePage(onglet, vue, hauteurDoc);
  } finally {
    await evaluer(onglet, '__sda.texteTransparent(false)');
  }
}

/**
 * Premier écran réduit à la largeur cible, en WebP qualité 80 ; PNG si le WebP échoue (repli vrai : compté dans le
 * diagnostic de la vue, car l'extension entre dans le chemin scellé de la capture).
 */
export async function capturerPremierEcran(onglet, vue, largeurCible) {
  const clip = { x: 0, y: 0, width: vue.largeur, height: vue.hauteur, scale: Math.min(1, largeurCible / vue.largeur) };
  try {
    const { data } = await onglet.envoyer('Page.captureScreenshot', { format: 'webp', quality: 80, clip });
    return { tampon: Buffer.from(data, 'base64'), extension: 'webp', repli: false };
  } catch {
    const { data } = await onglet.envoyer('Page.captureScreenshot', { format: 'png', clip });
    return { tampon: Buffer.from(data, 'base64'), extension: 'png', repli: true };
  }
}
