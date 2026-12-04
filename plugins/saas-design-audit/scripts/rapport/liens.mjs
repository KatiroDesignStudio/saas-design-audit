// Andon : jugements des liens « candidat » (code/a-juger/LIENS.json, Muda puis Jidoka à l'aveugle) appliqués
// à code/liens.json avant l'index des liens. Seul l'accord des deux passes compte (verdicts.json, champ accord) :
// Q1 = OUI, le site est gardé et le lien passe « probable » (ses sites non confirmés sont retirés) ;
// Q1 = NON, le site est retiré ; sinon (à vérifier, incertain, pas de réponse) le lien reste « candidat ».

import { ID_LIENS } from '../lib/code/liens-a-juger.mjs';

export { ID_LIENS };

const cleSite = (constat, exemple, site) => `${constat}#${exemple}#${site.fichier}:${site.ligne}`;

/** Cible de chaque candidat LIENS jugé : Map id du candidat -> {constat, exemple, fichier, ligne}. */
function ciblesLiens(aJuger) {
  const cibles = new Map();
  for (const { donnees } of aJuger ?? []) {
    if (donnees?.regle !== ID_LIENS) continue;
    for (const c of donnees.candidats ?? []) if (c?.cible) cibles.set(c.id, c.cible);
  }
  return cibles;
}

/** Décisions d'accord par site : Map clé du site -> 'OUI' | 'NON'. Les autres sites n'y figurent pas. */
export function decisionsLiens(verdicts, aJuger) {
  const cibles = ciblesLiens(aJuger);
  const decisions = new Map();
  for (const v of verdicts?.verdicts ?? []) {
    const cible = v.regle === ID_LIENS ? cibles.get(v.candidat) : null;
    const q1 = v.accord?.Q1;
    if (cible && (q1 === 'OUI' || q1 === 'NON')) decisions.set(cleSite(cible.constat, cible.exemple, cible), q1);
  }
  return decisions;
}

/** Un lien après jugement ; un lien qui n'est pas « candidat » ou qui n'a aucun site tranché est rendu tel quel. */
function jugerLien(lien, decisions) {
  if (lien.niveau !== 'candidat') return lien;
  const sites = lien.sites ?? [];
  const decision = (s) => decisions.get(cleSite(lien.constat, lien.exemple, s));
  const confirmes = sites.filter((s) => decision(s) === 'OUI');
  if (confirmes.length) return { ...lien, niveau: 'probable', sites: confirmes, sitesTotal: confirmes.length };
  const restants = sites.filter((s) => decision(s) !== 'NON');
  if (restants.length === sites.length) return lien;
  if (restants.length) return { ...lien, sites: restants, sitesTotal: (lien.sitesTotal ?? sites.length) - (sites.length - restants.length) };
  return { ...lien, niveau: 'non-retrouve', ancre: null, sites: [], sitesTotal: 0 };
}

/** code/liens.json avec les jugements appliqués (nouvel objet ; l'entrée n'est jamais modifiée). */
export function appliquerJugements(liens, verdicts, aJuger) {
  if (!liens) return liens;
  const decisions = decisionsLiens(verdicts, aJuger);
  if (!decisions.size) return liens;
  return { ...liens, liens: (liens.liens ?? []).map((l) => jugerLien(l, decisions)) };
}
