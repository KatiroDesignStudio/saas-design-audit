// saas-design-audit : navigation persistante. En-tête, barre latérale et pied identiques d'une page à l'autre,
// entrée active signalée, logo menant à l'accueil, accès à l'aide, un libellé par destination.

import { normaliserTexte } from '../lexiques.mjs';
import { occurrence } from './contexte.mjs';

const cleEntrees = (bloc) => (bloc?.entrees ?? []).map((x) => `${normaliserTexte(x.texte)}>${x.chemin ?? ''}`).join('|');
/** Barre latérale : première navigation dont les entrées ne sont pas toutes dans l'en-tête. */
function barreLaterale(nav) {
  const entete = new Set((nav.entete?.entrees ?? []).map((x) => `${x.texte}>${x.chemin}`));
  return (nav.navs ?? []).find((n) => n?.entrees?.length && n.entrees.some((x) => !entete.has(`${x.texte}>${x.chemin}`))) ?? null;
}

/** Signatures de navigation d'une vue : entrées (niveau 2) et forme (niveau 1). */
function signatures(v) {
  const nav = v.navigation ?? {};
  const laterale = barreLaterale(nav);
  return {
    entrees: `${cleEntrees(nav.entete)}#${cleEntrees(laterale)}`,
    forme: `${nav.entete?.style ?? '-'}#${nav.pied?.style ?? '-'}#${cleEntrees(nav.pied)}`,
    e: nav.entete?.e ?? laterale?.e ?? nav.pied?.e ?? null,
  };
}

const majoritaire = (valeurs) => {
  const n = new Map();
  for (const x of valeurs) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0];
};

/** ERG-COH-ENTETE : pages dont la navigation persistante diffère de la majorité ; niveau 2 si les entrées changent. */
export function entetes(ctx) {
  const vues = ctx.vuesOk('desktop').filter((v) => v.navigation?.entete || v.navigation?.pied);
  if (vues.length < 2) return { statut: 'non-observe', valeur: null, occurrences: [], details: 'moins de deux pages avec une navigation persistante' };
  const sig = vues.map((v) => ({ v, s: signatures(v) }));
  const ref = { entrees: majoritaire(sig.map((x) => x.s.entrees)), forme: majoritaire(sig.map((x) => x.s.forme)) };
  const touchees = sig.map(({ v, s }) => ({ v, s, niveau: s.entrees !== ref.entrees ? 2 : s.forme !== ref.forme ? 1 : 0 })).filter((x) => x.niveau > 0);
  const occurrences = touchees.map(({ v, s, niveau }) => occurrence(v, s.e, niveau === 2 ? 'entrées ou ordre de la navigation différents' : 'forme de l\'en-tête ou du pied différente'));
  return { valeur: { pagesDifferentes: touchees.length }, valeurSeuil: Math.max(0, ...touchees.map((x) => x.niveau)), occurrences };
}

/** ERG-NAV-ACTIF : entrée de la page courante non distinguée (2) ou distinguée sans aria-current (1). */
export function navigationActive(ctx) {
  const vues = ctx.vuesOk('desktop').filter((v) => v.navigation?.actif?.trouve);
  if (vues.length === 0) return { statut: 'non-observe', valeur: null, occurrences: [], details: 'aucune page atteinte par sa propre navigation' };
  const touchees = vues.map((v) => {
    const a = v.navigation.actif;
    const entrees = Math.max(0, ...(v.navigation.navs ?? []).map((n) => n?.entrees?.length ?? 0), v.navigation.entete?.entrees?.length ?? 0);
    const niveau = !a.style ? (entrees >= 4 ? 2 : 1) : a.aria ? 0 : 1;
    return { v, a, niveau };
  }).filter((x) => x.niveau > 0);
  const occurrences = touchees.map(({ v, a, niveau }) => occurrence(v, a.e, niveau === 2 ? 'entrée de la page courante identique aux autres' : 'entrée active sans aria-current'));
  return { valeur: { pages: touchees.length }, valeurSeuil: Math.max(0, ...touchees.map((x) => x.niveau)), occurrences };
}

/** ERG-NAV-ACCUEIL : logo de l'en-tête qui ne mène pas à l'accueil (racine ou page de départ de l'audit). */
export function logoAccueil(ctx) {
  const vues = ctx.vuesOk('desktop').filter((v) => v.navigation?.logo);
  if (vues.length === 0) return { statut: 'non-observe', valeur: null, occurrences: [], details: 'aucun logo repéré dans l\'en-tête' };
  const depart = ctx.pages[0] ? new URL(ctx.pages[0].url).pathname.replace(/\/$/, '') || '/' : '/';
  const accueil = new Set(['/', depart]);
  const occurrences = vues.filter((v) => !v.navigation.logo.lien || !accueil.has((v.navigation.logo.chemin ?? '').split('?')[0]))
    .map((v) => occurrence(v, v.navigation.logo.e, v.navigation.logo.lien ? `le logo mène à ${v.navigation.logo.chemin}` : 'le logo n\'est pas un lien'));
  return { valeur: occurrences.length, occurrences };
}

/** ERG-NAV-AIDE : pages sans accès à l'aide ou au contact ; niveau 2 dans un espace connecté. */
export function accesAide(ctx) {
  const vues = ctx.vuesOk('desktop');
  const occurrences = vues.filter((v) => v.navigation && !v.navigation.aide).map((v) => occurrence(v, null, 'aucun lien vers l\'aide, le contact ou le support'));
  const niveau = occurrences.length === 0 ? 0 : ctx.audit?.connexion === 'compte-test' ? 2 : 1;
  return { valeur: occurrences.length, valeurSeuil: niveau, occurrences };
}

/** ERG-COH-LIBELLES : destinations de navigation atteintes par plusieurs libellés. */
export function libellesParDestination(ctx) {
  const parChemin = new Map();
  for (const v of ctx.vuesOk('desktop')) {
    const logo = v.navigation?.logo?.e;
    for (const l of v.liens ?? []) {
      const texte = normaliserTexte(l.texte);
      if (!['nav', 'entete'].includes(l.zone) || !texte || !l.chemin || l.e === logo) continue;
      const d = parChemin.get(l.chemin) ?? new Map();
      if (!d.has(texte)) d.set(texte, occurrence(v, l.e, `« ${l.texte} » vers ${l.chemin}`));
      parChemin.set(l.chemin, d);
    }
  }
  const multiples = [...parChemin.entries()].filter(([, d]) => d.size > 1).sort(([a], [b]) => (a < b ? -1 : 1));
  return { valeur: multiples.length, occurrences: multiples.flatMap(([, d]) => [...d.values()]) };
}
