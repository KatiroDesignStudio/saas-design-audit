// Fabrique l'audit d'exemple de tests/fixtures/audit-exemple/.audit/ (docs/contrats.md, sections 3 à 9).
// Relancer : node tests/fixtures/audit-exemple/fabriquer.mjs
// Les fichiers scellés le sont avec sceller() ; verdicts.json est calculé par verdicts.mjs.
// Données fictives : aucun site réel, aucune valeur de secret (l'alerte porte un faux texte
// « EYJFAUXSECRETNEPASAFFICHER » pour vérifier qu'il n'apparaît jamais dans le rapport).

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { ecrireJson, sceller } from '../../../plugins/saas-design-audit/scripts/lib/commun.mjs';
import { executerVerdicts, fichierReponses } from '../../../plugins/saas-design-audit/scripts/verdicts.mjs';
import { fichierLiens, GRILLE_LIENS, ID_LIENS } from '../../../plugins/saas-design-audit/scripts/lib/code/liens-a-juger.mjs';
import { aJuger, audit, liens, pages, portrait, portraitDiag, reglesCode, reglesWeb, reponses } from './donnees.mjs';

const ICI = dirname(fileURLToPath(import.meta.url));
const AUDIT = join(ICI, '.audit');
const REFERENTIEL = join(ICI, '..', '..', 'aide', 'referentiel-rapport');

// --- PNG minimal (RGB 8 bits, sans dépendance) -------------------------------------------

const TABLE_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(octets) {
  let c = 0xffffffff;
  for (const o of octets) c = TABLE_CRC[(c ^ o) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function bloc(type, donnees) {
  const longueur = Buffer.alloc(4);
  longueur.writeUInt32BE(donnees.length);
  const corps = Buffer.concat([Buffer.from(type, 'ascii'), donnees]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(corps));
  return Buffer.concat([longueur, corps, crc]);
}

/** PNG de largeur × hauteur ; pixel(x, y) rend [r, g, b]. */
function png(largeur, hauteur, pixel) {
  const lignes = Buffer.alloc((largeur * 3 + 1) * hauteur);
  for (let y = 0; y < hauteur; y += 1) {
    const debut = y * (largeur * 3 + 1);
    for (let x = 0; x < largeur; x += 1) {
      const [r, g, b] = pixel(x, y);
      lignes[debut + 1 + x * 3] = r;
      lignes[debut + 2 + x * 3] = g;
      lignes[debut + 3 + x * 3] = b;
    }
  }
  const entete = Buffer.alloc(13);
  entete.writeUInt32BE(largeur, 0);
  entete.writeUInt32BE(hauteur, 4);
  entete.set([8, 2, 0, 0, 0], 8);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([signature, bloc('IHDR', entete), bloc('IDAT', deflateSync(lignes)), bloc('IEND', Buffer.alloc(0))]);
}

// --- Dessins -------------------------------------------------------------------------------

const rgb = (hex) => [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

function dansArrondi(x, y, [x0, y0, l, h], r) {
  if (x < x0 || y < y0 || x >= x0 + l || y >= y0 + h) return false;
  const cx = Math.min(Math.max(x, x0 + r), x0 + l - 1 - r);
  const cy = Math.min(Math.max(y, y0 + r), y0 + h - 1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

/** Spécimen de bouton : fond, bordure facultative, barre de libellé. */
function bouton({ l, h, r, fond, bord = null, texte }) {
  const marge = 8;
  return png(l + 2 * marge, h + 2 * marge, (x, y) => {
    const cadre = [marge, marge, l, h];
    if (!dansArrondi(x, y, cadre, r)) return rgb('FFFFFF');
    if (bord && !dansArrondi(x, y, [marge + 1, marge + 1, l - 2, h - 2], Math.max(0, r - 1))) return rgb(bord);
    const barre = x > marge + l * 0.25 && x < marge + l * 0.75 && Math.abs(y - (marge + h / 2)) < 3;
    return barre ? rgb(texte) : rgb(fond);
  });
}

/** Extrait d'un constat : lignes de « texte » dans une couleur, élément entouré. */
function extrait({ l = 360, h = 96, couleur = '9AA0A6', fond = 'FFFFFF' }) {
  return png(l, h, (x, y) => {
    const contour = (x >= 6 && x <= l - 7 && (y === 6 || y === 7 || y === h - 7 || y === h - 8))
      || (y >= 6 && y <= h - 7 && (x === 6 || x === 7 || x === l - 7 || x === l - 8));
    if (contour) return rgb('C62828');
    const ligne = [30, 48, 66].some((ly) => y >= ly && y < ly + 8) && x > 24 && x < l - 24 - ((y * 7) % 60);
    return ligne ? rgb(couleur) : rgb(fond);
  });
}

/** Premier écran flou pour une règle jugée : blocs pâles, titre et bouton estompés. */
function ecranFlou(accent) {
  return png(360, 225, (x, y) => {
    if (y < 28) return rgb('F3F4F6');
    if (x < 70) return rgb('F9FAFB');
    if (y > 50 && y < 66 && x > 90 && x < 230) return rgb('C9CDD3');
    if (y > 80 && y < 100 && x > 90 && x < 170) return rgb(accent);
    return (x + y) % 37 === 0 ? rgb('EEEEEE') : rgb('FFFFFF');
  });
}

function ecrireImage(relatif, octets) {
  const chemin = join(AUDIT, 'web', relatif);
  mkdirSync(dirname(chemin), { recursive: true });
  writeFileSync(chemin, octets);
}

function images() {
  ecrireImage('captures/composants/T1.png', bouton({ l: 120, h: 40, r: 8, fond: '2563EB', texte: 'FFFFFF' }));
  ecrireImage('captures/composants/T2.png', bouton({ l: 120, h: 40, r: 8, fond: 'FFFFFF', bord: '2563EB', texte: '2563EB' }));
  ecrireImage('captures/composants/T3.png', bouton({ l: 120, h: 40, r: 6, fond: '2563EB', texte: 'FFFFFF' }));
  ecrireImage('captures/composants/T4.png', bouton({ l: 112, h: 38, r: 8, fond: '2463EA', texte: 'FFFFFF' }));
  ecrireImage('captures/composants/T5.png', bouton({ l: 220, h: 40, r: 6, fond: 'FFFFFF', bord: 'D1D5DB', texte: '9CA3AF' }));
  ecrireImage('captures/composants/T6.png', bouton({ l: 220, h: 36, r: 4, fond: 'FFFFFF', bord: 'E4E7EB', texte: '9CA3AF' }));
  for (let i = 1; i <= 8; i += 1) ecrireImage(`captures/P00${((i - 1) % 4) + 1}-desktop-e${80 + i}.png`, extrait({ couleur: i % 2 ? '9AA0A6' : 'A3A8AE' }));
  for (let i = 1; i <= 3; i += 1) ecrireImage(`captures/P00${i}-desktop-t${i}.png`, extrait({ couleur: '374151', l: 300, h: 80 }));
  ecrireImage('captures/P001-desktop-c1.png', extrait({ couleur: '2563EB', fond: 'F9FAFB' }));
  ecrireImage('captures/P003-desktop-c2.png', extrait({ couleur: '2463EA', fond: 'F9FAFB' }));
  ecrireImage('captures/P002-mobile-e7.png', extrait({ couleur: '6B7280', l: 300, h: 80 }));
  for (const p of ['P001', 'P002', 'P003']) ecrireImage(`captures/a-juger/ERG-HIER-REGARD-${p}-desktop.png`, ecranFlou(p === 'P002' ? '2563EB' : 'BFD0F5'));
  ecrireImage('captures/a-juger/ERG-SIGN-ICONE-P004-desktop.png', bouton({ l: 48, h: 48, r: 24, fond: 'F3F4F6', texte: '6B7280' }));
  ecrireImage('captures/a-juger/COH-VARIANTES-1.png', bouton({ l: 120, h: 40, r: 6, fond: '2563EB', texte: 'FFFFFF' }));
  ecrireImage('captures/a-juger/COH-VARIANTES-2.png', bouton({ l: 112, h: 38, r: 8, fond: '2463EA', texte: 'FFFFFF' }));
}

// --- Fichiers JSON -------------------------------------------------------------------------

function ecrire(relatif, valeur, scelle = true) {
  ecrireJson(join(AUDIT, relatif), scelle ? sceller(valeur) : valeur);
}

function scellerRegles(fichier) {
  return { ...fichier, regles: fichier.regles.map((r) => sceller(r)) };
}

function principal() {
  rmSync(AUDIT, { recursive: true, force: true });
  images();
  ecrire('audit.json', audit, false);
  ecrire('web/pages.json', pages, false);
  ecrire('web/portrait.json', portrait);
  ecrire('web/portrait.diag.json', portraitDiag, false);
  ecrire('web/regles.json', scellerRegles(reglesWeb));
  ecrire('code/regles.json', scellerRegles(reglesCode));
  ecrire('code/liens.json', liens);
  for (const fichier of aJuger) ecrire(`${fichier.mode}/a-juger/${fichier.contenu.regle}.json`, fichier.contenu);
  // Liens candidats : fabriqués comme par relier.mjs (sans dépôt, donc extraits b vides), déjà scellés.
  const preuveDe = (l) => reglesWeb.regles.find((r) => r.id === l.constat).preuves[l.exemple - 1];
  const aJugerLiens = fichierLiens(liens.liens, preuveDe, { depot: null, grille: GRILLE_LIENS });
  ecrireJson(join(AUDIT, 'code', 'a-juger', `${ID_LIENS}.json`), aJugerLiens);
  for (const fichier of reponses) ecrire(`reponses/${fichierReponses(fichier.agent, fichier.relit)}`, fichier, false);
  process.stdout.write(`${JSON.stringify(executerVerdicts(AUDIT, REFERENTIEL))}\n`);
}

principal();
