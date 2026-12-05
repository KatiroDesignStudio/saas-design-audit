// Andon : petites fonctions de mise en forme, sans dépendance à la locale de la machine
// (le même rapport doit sortir à l'octet près sur tous les ordinateurs).

import { arrondir, comparerOctets, couper, esc } from '../lib/commun.mjs';

export { couper, esc };

/** Espace fine insécable, séparateur de milliers en français. */
const ESPACE_FINE = ' ';

/** Nombre à la française : virgule décimale, espace fine pour les milliers. */
export function nombre(valeur, decimales = 2) {
  if (typeof valeur !== 'number' || !Number.isFinite(valeur)) return '?';
  const r = arrondir(valeur, decimales);
  const [entier, fraction] = String(Math.abs(r)).split('.');
  const groupe = entier.replace(/\B(?=(\d{3})+(?!\d))/g, ESPACE_FINE);
  return `${r < 0 ? '-' : ''}${groupe}${fraction ? `,${fraction}` : ''}`;
}

const MOIS = Object.freeze([
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
]);

/** '2026-12-03' vers '3 décembre 2026' ; texte rendu tel quel s'il n'a pas cette forme. */
export function dateFr(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ''));
  if (!m) return String(iso ?? '');
  const jour = Number(m[3]);
  const mois = MOIS[Number(m[2]) - 1];
  return mois ? `${jour === 1 ? '1er' : jour} ${mois} ${m[1]}` : String(iso);
}

/** Vrai pour une couleur des données (6 caractères hexadécimaux, sans #). */
export function hexValide(hex) {
  return typeof hex === 'string' && /^[0-9A-F]{6}$/i.test(hex);
}

/** URL de lien sûre (http ou https seulement), échappée ; null sinon. */
export function urlSure(url) {
  if (typeof url !== 'string' || !/^https?:\/\/[^\s"'<>]+$/i.test(url)) return null;
  return esc(url);
}

/** Comparaison octet de deux textes (indépendante de la locale). */
export function comparerTexte(a, b) {
  return comparerOctets(String(a ?? ''), String(b ?? ''));
}

/** Ancre HTML stable à partir d'un identifiant de règle. */
export function ancre(id) {
  return `c-${String(id).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
}

/** Retire les accents et met en minuscules (normalise « mesuré » en « mesure »). */
export function sansAccent(texte) {
  return String(texte ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Pluriel simple d'une étiquette de structure : « 1 page », « 3 pages ». */
export function compte(n, singulier, pluriel = `${singulier}s`) {
  return `${nombre(n, 0)} ${n === 1 ? singulier : pluriel}`;
}
