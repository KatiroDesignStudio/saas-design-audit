// saas-design-audit, mode code : liens « candidat » confiés à Muda (code/a-juger/LIENS.json, contrats section 7).
// a décrit l'élément de la page (pas de fichier), b est l'extrait de code autour du site (11 lignes au plus).
// La grille vient du référentiel (règle LIENS) si elle existe ; sinon la grille par défaut ci-dessous, sans verdict
// d'écart : un lien confirmé n'est pas un constat, Andon lit l'accord sur Q1 (verdicts.json) et la cible
// de chaque candidat pour présenter le lien.

import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { sceller } from '../commun.mjs';
import { masquerSecrets } from './alertes.mjs';
import { normaliserFinsDeLigne } from './parcours.mjs';

export const ID_LIENS = 'LIENS';
export const CANDIDATS_MAX = 30;
const LIGNES_AUTOUR = 5;

export const GRILLE_LIENS = Object.freeze({
  agent: 'muda',
  entree: "Un élément de la page (a : balise, classes, texte, valeur) et un extrait de code de 11 lignes au plus (b).",
  consignes: [
    "Un fichier est la cause d'un écart s'il produit l'élément montré (même texte, mêmes classes, même valeur) à l'endroit indiqué. Une simple valeur égale ailleurs dans le dépôt ne suffit pas.",
  ],
  questions: [{ id: 'Q1', texte: "L'extrait b écrit-il le style ou le contenu de l'élément décrit en a ?", reponses: ['OUI', 'NON', 'INCERTAIN'] }],
  decisives: ['Q1'],
  verdict: [],
});

/** Description texte de l'élément de la page (jamais de secret : tout passe par masquerSecrets). */
function decrireElement(lien, preuve) {
  const a = preuve.ancres ?? {};
  const morceaux = [
    `${lien.constat}, exemple ${lien.exemple}${lien.page ? ` (${lien.page}${lien.vue ? `, ${lien.vue}` : ''})` : ''}`,
    `<${a.balise ?? '?'}${a.classes ? ` class="${a.classes}"` : ''}>`,
    a.texte ? `texte : ${a.texte}` : null,
    preuve.valeur ? `valeur : ${preuve.valeur}` : null,
    a.declaration ? `déclaration : ${a.declaration.propriete}: ${a.declaration.valeur}` : null,
  ];
  return masquerSecrets(morceaux.filter(Boolean).join('\n'));
}

/** Extrait de code autour d'une ligne, lu dans le dépôt ; vide si le dépôt n'est pas accessible. */
export function extraitAutour(depot, fichier, ligne) {
  const sur = normalize(fichier);
  const vide = { fichier, lignes: `${ligne}-${ligne}`, extrait: '' };
  if (!depot || sur.startsWith('..') || sur.startsWith('/') || !existsSync(join(depot, sur))) return vide;
  if (!lstatSync(join(depot, sur)).isFile()) return vide;
  // Fichier masqué en entier avant la coupe : le corps d'une clé PEM n'est reconnaissable qu'avec son en-tête.
  const contenu = masquerSecrets(normaliserFinsDeLigne(readFileSync(join(depot, sur), 'utf8')));
  const lignes = contenu.replace(/\n$/, '').split('\n');
  const debut = Math.max(1, ligne - LIGNES_AUTOUR);
  const fin = Math.min(lignes.length, ligne + LIGNES_AUTOUR);
  const extrait = lignes.slice(debut - 1, fin).join('\n');
  return { fichier, lignes: `${debut}-${fin}`, extrait };
}

/** Site jugé : Andon le retrouve dans code/liens.json par ces quatre champs, sans dépendre de l'ordre. */
export function cibleDe(lien, site) {
  return { constat: lien.constat, exemple: lien.exemple, fichier: site.fichier, ligne: site.ligne };
}

/** Fichier à juger des liens candidats, ou null s'il n'y en a pas. preuveDe(lien) rend la preuve web d'origine. */
export function fichierLiens(liens, preuveDe, { depot, grille }) {
  const candidats = liens.filter((l) => l.niveau === 'candidat').flatMap((l) => l.sites.map((s) => ({ l, s })))
    .slice(0, CANDIDATS_MAX)
    .map(({ l, s }, k) => ({
      id: `${ID_LIENS}:${k + 1}`, images: [], cible: cibleDe(l, s),
      contexte: { a: { fichier: null, lignes: null, extrait: decrireElement(l, preuveDe(l)) }, b: extraitAutour(depot, s.fichier, s.ligne) },
    }));
  if (candidats.length === 0) return null;
  return sceller({ version: 1, regle: ID_LIENS, agent: grille.agent ?? 'muda', grille, candidats });
}
