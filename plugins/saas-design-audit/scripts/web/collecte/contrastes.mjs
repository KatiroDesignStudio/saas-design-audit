// saas-design-audit : verdict de contraste (Node seulement) et contre-vérification par la capture sans texte.
// Le collecteur rend les couleurs composées sur 8 bits ; le ratio et le verdict se calculent ici, une seule fois.

import { contraste, depuisHex, estGrandTexte } from '../../lib/couleurs.mjs';
import { zoneUniforme } from '../images.mjs';

const TOLERANCE_UNIFORME = 1;
const TOLERANCE_FOND = 2;

/** Tronque à 2 décimales pour l'affichage (la comparaison au seuil se fait sur la valeur non arrondie). */
export const tronquer = (n) => Math.floor(n * 100) / 100;

/** Ratio, seuil et état d'un texte d'après ses couleurs composées. */
export function verdictContraste({ texte, fond, taille, graisse }) {
  const ratio = contraste(depuisHex(texte), depuisHex(fond));
  const grand = estGrandTexte(taille, graisse);
  const seuil = grand ? 3 : 4.5;
  const rgaaSeul = graisse >= 700 && taille >= 18.5 && taille < 18.67;
  return { ratio, seuil, echec: ratio < seuil, rgaaSeul };
}

/** Compare la zone du texte, dans la capture sans texte, au fond calculé. */
export function verifierPixels(rect, fondHex, image) {
  if (!image) return null;
  const [x, y, l, h] = rect;
  if (y + h > image.hauteur || x + l > image.largeur) return null;
  const zone = zoneUniforme(image, rect, TOLERANCE_UNIFORME);
  if (!zone.couleur) return null;
  if (!zone.uniforme) return 'fond-variable';
  const attendu = depuisHex(fondHex);
  const ecart = Math.max(...[attendu.r, attendu.g, attendu.b].map((v, i) => Math.abs(v - zone.couleur[i])));
  return ecart <= TOLERANCE_FOND ? 'confirme' : 'pixels';
}

/** Classe une entrée : echec, ok ou indetermine (avec sa raison). */
function classer(entree, image) {
  const v = verdictContraste(entree);
  const pixels = verifierPixels(entree.rect, entree.fond, image);
  const raison = entree.raison ?? (pixels === 'fond-variable' || pixels === 'pixels' ? pixels : null);
  const etat = raison ? 'indetermine' : v.echec ? 'echec' : 'ok';
  return {
    e: entree.e, couleur: entree.texte, fond: entree.fond, taille: entree.taille, graisse: entree.graisse,
    ratio: tronquer(v.ratio), seuil: v.seuil, etat, raison, pixels, rgaaSeul: v.rgaaSeul || undefined,
  };
}

/**
 * Résumé des contrastes d'une vue : comptes et liste complète des échecs et indéterminés.
 * Les textes désactivés sont exemptés (comptés à part).
 */
export function resumerContrastes(entrees, imageSansTexte) {
  const actifs = entrees.filter((x) => !x.desactive);
  const classes = actifs.map((x) => classer(x, imageSansTexte));
  const liste = classes.filter((c) => c.etat !== 'ok').map((c) => Object.fromEntries(Object.entries(c).filter(([, v]) => v !== undefined)));
  return {
    textes: classes.length,
    echecs: classes.filter((c) => c.etat === 'echec').length,
    indetermines: classes.filter((c) => c.etat === 'indetermine').length,
    exemptes: entrees.length - actifs.length,
    liste,
  };
}
