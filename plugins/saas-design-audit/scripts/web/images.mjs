// saas-design-audit : PNG sans dépendance (node:zlib). Décoder, encoder, recadrer, réduire, agrandir,
// tester l'uniformité d'une zone. Image : {largeur, hauteur, donnees: Uint8Array RGBA}.

// Import par espace de noms : crc32 n'existe qu'à partir de Node 22.2. Un import nommé échouerait au chargement du
// module, avant que verifierNode() n'affiche son message clair ; ici, crc32 n'est cherché qu'à l'appel.
import * as zlib from 'node:zlib';

const { inflateSync, deflateSync } = zlib;

/** crc32 de node:zlib, ou une erreur claire si Node est trop ancien. */
function crc32(octets) {
  if (typeof zlib.crc32 !== 'function') throw new Error(`Node 22.2 ou plus est nécessaire (version trouvée : ${process.versions.node}).`);
  return zlib.crc32(octets);
}

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const CANAUX = Object.freeze({ 0: 1, 2: 3, 4: 2, 6: 4 });

function lireMorceaux(tampon) {
  if (!tampon.subarray(0, 8).equals(SIGNATURE)) throw new Error('Ce fichier n\'est pas une image PNG.');
  const morceaux = [];
  for (let p = 8; p < tampon.length;) {
    const longueur = tampon.readUInt32BE(p);
    morceaux.push({ type: tampon.toString('latin1', p + 4, p + 8), donnees: tampon.subarray(p + 8, p + 8 + longueur) });
    p += 12 + longueur;
  }
  return morceaux;
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

/** Retire les filtres PNG ligne par ligne (types 0 à 4). */
function defiltrer(brut, largeur, hauteur, bpp) {
  const ligne = largeur * bpp;
  const sortie = new Uint8Array(ligne * hauteur);
  for (let y = 0; y < hauteur; y += 1) {
    const filtre = brut[y * (ligne + 1)];
    const src = y * (ligne + 1) + 1;
    const dst = y * ligne;
    for (let x = 0; x < ligne; x += 1) {
      const a = x >= bpp ? sortie[dst + x - bpp] : 0;
      const b = y > 0 ? sortie[dst - ligne + x] : 0;
      const c = x >= bpp && y > 0 ? sortie[dst - ligne + x - bpp] : 0;
      const v = brut[src + x];
      const predit = [0, a, b, (a + b) >> 1, paeth(a, b, c)][filtre];
      if (predit === undefined) throw new Error(`Filtre PNG inconnu : ${filtre}.`);
      sortie[dst + x] = (v + predit) & 0xff;
    }
  }
  return sortie;
}

/** Ramène tout format 8 bits (gris, gris alpha, RGB, RGBA) en RGBA. */
function versRgba(pixels, largeur, hauteur, canaux) {
  if (canaux === 4) return pixels;
  const sortie = new Uint8Array(largeur * hauteur * 4);
  for (let i = 0; i < largeur * hauteur; i += 1) {
    const s = i * canaux;
    const [r, g, b, a] = canaux === 3 ? [pixels[s], pixels[s + 1], pixels[s + 2], 255]
      : canaux === 2 ? [pixels[s], pixels[s], pixels[s], pixels[s + 1]] : [pixels[s], pixels[s], pixels[s], 255];
    sortie.set([r, g, b, a], i * 4);
  }
  return sortie;
}

/** Décode un PNG 8 bits non entrelacé. */
export function decoderPng(tampon) {
  const morceaux = lireMorceaux(tampon);
  const entete = morceaux.find((m) => m.type === 'IHDR')?.donnees;
  if (!entete) throw new Error('PNG sans en-tête IHDR.');
  const largeur = entete.readUInt32BE(0);
  const hauteur = entete.readUInt32BE(4);
  const [profondeur, typeCouleur, , , entrelace] = [entete[8], entete[9], entete[10], entete[11], entete[12]];
  const canaux = CANAUX[typeCouleur];
  if (profondeur !== 8 || !canaux || entrelace !== 0) {
    throw new Error(`PNG non pris en charge (profondeur ${profondeur}, type ${typeCouleur}, entrelacement ${entrelace}).`);
  }
  const brut = inflateSync(Buffer.concat(morceaux.filter((m) => m.type === 'IDAT').map((m) => m.donnees)));
  const pixels = defiltrer(brut, largeur, hauteur, canaux);
  return { largeur, hauteur, donnees: versRgba(pixels, largeur, hauteur, canaux) };
}

function morceau(type, donnees) {
  const longueur = Buffer.alloc(4);
  longueur.writeUInt32BE(donnees.length);
  const corps = Buffer.concat([Buffer.from(type, 'latin1'), donnees]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(corps) >>> 0);
  return Buffer.concat([longueur, corps, crc]);
}

/** Encode une image RGBA en PNG (filtre « Sub » sur chaque ligne, sortie déterministe). */
export function encoderPng({ largeur, hauteur, donnees }) {
  const ligne = largeur * 4;
  const brut = Buffer.alloc((ligne + 1) * hauteur);
  for (let y = 0; y < hauteur; y += 1) {
    const dst = y * (ligne + 1);
    brut[dst] = 1;
    for (let x = 0; x < ligne; x += 1) {
      const gauche = x >= 4 ? donnees[y * ligne + x - 4] : 0;
      brut[dst + 1 + x] = (donnees[y * ligne + x] - gauche) & 0xff;
    }
  }
  const entete = Buffer.alloc(13);
  entete.writeUInt32BE(largeur, 0);
  entete.writeUInt32BE(hauteur, 4);
  entete.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([SIGNATURE, morceau('IHDR', entete), morceau('IDAT', deflateSync(brut, { level: 9 })), morceau('IEND', Buffer.alloc(0))]);
}

/** Recadre (rectangle borné à l'image). Renvoie null si le rectangle est vide. */
export function recadrer(image, x, y, l, h) {
  const x1 = Math.max(0, Math.floor(x));
  const y1 = Math.max(0, Math.floor(y));
  const x2 = Math.min(image.largeur, Math.ceil(x + l));
  const y2 = Math.min(image.hauteur, Math.ceil(y + h));
  if (x2 <= x1 || y2 <= y1) return null;
  const largeur = x2 - x1;
  const donnees = new Uint8Array(largeur * (y2 - y1) * 4);
  for (let ligne = y1; ligne < y2; ligne += 1) {
    donnees.set(image.donnees.subarray((ligne * image.largeur + x1) * 4, (ligne * image.largeur + x2) * 4), (ligne - y1) * largeur * 4);
  }
  return { largeur, hauteur: y2 - y1, donnees };
}

/** Réduit pour tenir dans maxL × maxH (moyenne de boîte) ; ne grandit jamais. */
export function reduire(image, maxL, maxH = Infinity) {
  const k = Math.min(1, maxL / image.largeur, maxH / image.hauteur);
  if (k >= 1) return image;
  const largeur = Math.max(1, Math.round(image.largeur * k));
  const hauteur = Math.max(1, Math.round(image.hauteur * k));
  const donnees = new Uint8Array(largeur * hauteur * 4);
  for (let y = 0; y < hauteur; y += 1) {
    const sy1 = Math.floor(y / k);
    const sy2 = Math.max(sy1 + 1, Math.min(image.hauteur, Math.floor((y + 1) / k)));
    for (let x = 0; x < largeur; x += 1) {
      const sx1 = Math.floor(x / k);
      const sx2 = Math.max(sx1 + 1, Math.min(image.largeur, Math.floor((x + 1) / k)));
      const somme = [0, 0, 0, 0];
      for (let j = sy1; j < sy2; j += 1) {
        for (let i = sx1; i < sx2; i += 1) for (let c = 0; c < 4; c += 1) somme[c] += image.donnees[(j * image.largeur + i) * 4 + c];
      }
      const n = (sy2 - sy1) * (sx2 - sx1);
      for (let c = 0; c < 4; c += 1) donnees[(y * largeur + x) * 4 + c] = Math.round(somme[c] / n);
    }
  }
  return { largeur, hauteur, donnees };
}

/** Agrandit d'un facteur entier (plus proche voisin). */
export function agrandir(image, facteur) {
  const largeur = image.largeur * facteur;
  const hauteur = image.hauteur * facteur;
  const donnees = new Uint8Array(largeur * hauteur * 4);
  for (let y = 0; y < hauteur; y += 1) {
    for (let x = 0; x < largeur; x += 1) {
      const s = (Math.floor(y / facteur) * image.largeur + Math.floor(x / facteur)) * 4;
      donnees.set(image.donnees.subarray(s, s + 4), (y * largeur + x) * 4);
    }
  }
  return { largeur, hauteur, donnees };
}

/**
 * Uniformité d'une zone : {uniforme, couleur [r,g,b] (premier pixel), ecartMax}.
 * Uniforme si chaque canal reste à ±tolerance du premier pixel.
 */
export function zoneUniforme(image, [x, y, l, h], tolerance = 1) {
  const zone = recadrer(image, x, y, l, h);
  if (!zone) return { uniforme: false, couleur: null, ecartMax: null };
  const d = zone.donnees;
  const ref = [d[0], d[1], d[2]];
  let ecartMax = 0;
  for (let i = 0; i < d.length; i += 4) {
    for (let c = 0; c < 3; c += 1) ecartMax = Math.max(ecartMax, Math.abs(d[i + c] - ref[c]));
  }
  return { uniforme: ecartMax <= tolerance, couleur: ref, ecartMax };
}

/** Vrai si deux images ont exactement les mêmes pixels. */
export function memesPixels(a, b) {
  return a.largeur === b.largeur && a.hauteur === b.hauteur && Buffer.from(a.donnees).equals(Buffer.from(b.donnees));
}
