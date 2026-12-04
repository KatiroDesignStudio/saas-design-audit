// Andon : images intégrées en data: (D9). Lues seulement sous .audit/web/captures/, jamais ailleurs.
// Budget : 15 Mo et 120 images ; au-delà, 5 exemples par constat, puis arrêt net, et le rapport le dit.

import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { esc } from './format.mjs';

export const BUDGET = Object.freeze({ images: 120, octets: 15 * 1024 * 1024, exemplesReduits: 5 });
const TYPES = Object.freeze({ '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' });

/** Dimensions d'un PNG (bloc IHDR) ; null si l'en-tête est illisible. */
function dimensionsPng(o) {
  if (o.length < 24 || o.toString('ascii', 1, 4) !== 'PNG') return null;
  return { largeur: o.readUInt32BE(16), hauteur: o.readUInt32BE(20) };
}

/** Dimensions d'un WebP (VP8, VP8L ou VP8X) ; null si l'en-tête est illisible. */
function dimensionsWebp(o) {
  if (o.length < 30 || o.toString('ascii', 0, 4) !== 'RIFF' || o.toString('ascii', 8, 12) !== 'WEBP') return null;
  const bloc = o.toString('ascii', 12, 16);
  if (bloc === 'VP8X') return { largeur: 1 + o.readUIntLE(24, 3), hauteur: 1 + o.readUIntLE(27, 3) };
  if (bloc === 'VP8L') {
    const b = o.readUInt32LE(21);
    return { largeur: 1 + (b & 0x3fff), hauteur: 1 + ((b >> 14) & 0x3fff) };
  }
  if (bloc === 'VP8 ') return { largeur: o.readUInt16LE(26) & 0x3fff, hauteur: o.readUInt16LE(28) & 0x3fff };
  return null;
}

/** Dimensions d'une image PNG ou WebP. */
export function dimensions(octets) {
  return dimensionsPng(octets) ?? dimensionsWebp(octets);
}

/** Chemin réel d'une capture, seulement s'il reste sous web/captures/ ; null sinon. */
function cheminSur(dossierWeb, relatif) {
  if (typeof relatif !== 'string' || !TYPES[extname(relatif).toLowerCase()]) return null;
  const captures = resolve(dossierWeb, 'captures');
  const complet = resolve(dossierWeb, relatif);
  if (!complet.startsWith(captures + sep) || !existsSync(complet)) return null;
  const reel = realpathSync(complet);
  return reel.startsWith(realpathSync(captures) + sep) ? reel : null;
}

/**
 * Crée le distributeur d'images d'un rendu. limiteExemples : rang au-delà duquel un exemple n'a plus
 * d'image ; plafonds : nombre et octets maximum. Le distributeur compte ce qu'il émet.
 */
export function creerImages(dossierAudit, { limiteExemples = Infinity, plafonds = null } = {}) {
  const dossierWeb = join(dossierAudit, 'web');
  const cache = new Map();
  const etat = { emises: 0, octets: 0, omises: 0, absentes: 0 };

  function charger(relatif) {
    if (!cache.has(relatif)) {
      const chemin = cheminSur(dossierWeb, relatif);
      if (!chemin) cache.set(relatif, null);
      else {
        const octets = readFileSync(chemin);
        const uri = `data:${TYPES[extname(chemin).toLowerCase()]};base64,${octets.toString('base64')}`;
        cache.set(relatif, { uri, ...(dimensions(octets) ?? { largeur: null, hauteur: null }) });
      }
    }
    return cache.get(relatif);
  }

  /** Balise <img> d'une capture, ou '' (rang trop loin, budget épuisé, fichier absent). */
  function img(relatif, alt, { rang = 0, classe = 'capture', echelle = false } = {}) {
    if (!relatif || rang >= limiteExemples) return '';
    const image = charger(relatif);
    if (!image) {
      etat.absentes += 1;
      return '';
    }
    if (plafonds && (etat.emises + 1 > plafonds.images || etat.octets + image.uri.length > plafonds.octets)) {
      etat.omises += 1;
      return '';
    }
    etat.emises += 1;
    etat.octets += image.uri.length;
    const taille = image.largeur ? ` width="${image.largeur}" height="${image.hauteur}"` : '';
    const style = echelle && image.largeur ? ` style="width:${image.largeur}px"` : '';
    return `<img class="${classe}" src="${image.uri}" alt="${esc(alt)}"${taille}${style} decoding="async">`;
  }

  return { img, etat: () => ({ ...etat }), existe: (relatif) => Boolean(relatif && charger(relatif)) };
}
