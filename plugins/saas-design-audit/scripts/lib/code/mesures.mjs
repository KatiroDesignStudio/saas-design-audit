// saas-design-audit, mode code : mesure de chaque règle (valeur, valeurSeuil, preuves).
// La gravité n'est pas calculée ici : code/regles.mjs applique les seuils du référentiel (lib/regles.mjs).
// valeurSeuil est le nombre comparé aux seuils ; pour les règles à deux niveaux, il vaut le niveau atteint.

import { deltaEHex, regrouperCouleurs } from '../couleurs.mjs';
import { chargerReferentiel, parametre } from '../regles.mjs';
import { comparerOctets, uniquesTries } from './outils.mjs';

export const PREUVES_MAX = 20;
/** Fichiers nommés dans la valeur d'un coût (les preuves donnent déjà 20 sites). */
const LISTE_MAX = 10;
const CATEGORIES = ['couleur', 'typo', 'espacement', 'rayon', 'ombre'];
const VARS_EXCLUES = /^--(tw-|radix-|vaul-|sonner-|embla-|cmdk-|headlessui-|framer-|swiper-|toastify-|rdp-|reach-|mantine-|chakra-|mui-)/;

/** Preuves triées par fichier puis ligne, 20 au plus, avec extrait. */
export function preuves(sites, extrait, valeur = null) {
  const tries = [...sites].sort((a, b) => comparerOctets(a.fichier, b.fichier) || a.ligne - b.ligne
    || comparerOctets(String(a.valeur ?? ''), String(b.valeur ?? '')));
  return {
    preuves: tries.slice(0, PREUVES_MAX).map((s) => ({
      fichier: s.fichier, ligne: s.ligne, extrait: extrait(s.fichier, s.ligne),
      ...(valeur ? { valeur: valeur(s) } : s.valeur !== undefined && s.valeur !== null ? { valeur: String(s.valeur) } : {}),
    })),
    preuvesTotal: tries.length,
    portee: { fichiers: new Set(tries.map((s) => s.fichier)).size, occurrences: tries.length },
  };
}

/** Comptes par catégorie et classement. */
export function comptes(occurrences) {
  const sortie = Object.fromEntries(CATEGORIES.map((c) => [c, { role: 0, echelle: 0, enDur: 0, ...(c === 'couleur' ? { graphiques: 0 } : {}) }]));
  for (const o of occurrences) {
    if (!sortie[o.categorie]) continue;
    const cle = o.classement === 'graphique' ? 'graphiques' : o.classement;
    if (o.categorie === 'couleur' || cle !== 'graphiques') sortie[o.categorie][cle] += 1;
  }
  return sortie;
}

/** Pourcentage à deux décimales, ou null si rien n'est compté. */
const pourcent = (n, total) => (total > 0 ? Math.round((n / total) * 10000) / 100 : null);

/** Taux relié par catégorie, en pourcentage ; valeurSeuil = taux couleur (seuils.categories pour les autres). */
export function tauxRelie(inv, nombreTokensCouleur, extrait) {
  const c = comptes(inv.occurrences);
  const taux = Object.fromEntries(CATEGORIES.map((k) => {
    const { role, echelle, enDur } = c[k];
    return [k, pourcent(k === 'couleur' ? role : role + echelle, role + echelle + enDur)];
  }));
  const sansToken = nombreTokensCouleur === 0 && c.couleur.role === 0;
  const enDur = inv.occurrences.filter((o) => o.categorie === 'couleur' && o.classement === 'enDur');
  const mesure = { valeur: { ...taux, architecture: sansToken ? 'sans-token' : null }, details: { comptes: c }, ...preuves(enDur, extrait) };
  if (taux.couleur === null) return { ...mesure, statut: 'non-mesurable' };
  return { ...mesure, valeurSeuil: taux.couleur };
}

export function couleursEnDur(inv, extrait, dossierUi) {
  const liste = inv.occurrences.filter((o) => o.categorie === 'couleur' && o.classement === 'enDur');
  const parHex = new Map();
  for (const o of liste) parHex.set(o.hex, (parHex.get(o.hex) ?? 0) + 1);
  const distinctes = [...parHex].map(([hex, occurrences]) => ({ hex, occurrences }))
    .sort((a, b) => b.occurrences - a.occurrences || comparerOctets(a.hex, b.hex));
  const groupes = regrouperCouleurs(distinctes, 2);
  const ui = liste.filter((o) => dossierUi.test(o.fichier)).length;
  const graphiques = inv.occurrences.filter((o) => o.categorie === 'couleur' && o.classement === 'graphique').length;
  return {
    valeur: { total: liste.length, ui, distinctes: distinctes.length, groupes: groupes.length, graphiques },
    details: { distinctes },
    valeurSeuil: liste.length,
    ...preuves(liste.map((o) => ({ ...o, valeur: o.valeur })), extrait),
  };
}

/** Token clair dont la valeur égale celle du littéral (couleur à ΔE00 < 0,5, longueur au px près). */
function tokenEgal(o, tokens) {
  if (o.hex) return tokens.find((t) => t.hex && deltaEHex(t.hex, o.hex) < 0.5) ?? null;
  if (o.px !== undefined && o.categorie !== 'couleur') return tokens.find((t) => t.px !== undefined && t.categorie !== 'couleur' && t.px === o.px) ?? null;
  return null;
}

export function valeursReconnues(inv, extrait) {
  const tokens = inv.definitions.filter((d) => !d.sombre && !d.theme && (d.hex || d.px !== undefined))
    .sort((a, b) => comparerOctets(a.nom, b.nom) || comparerOctets(a.fichier, b.fichier) || a.ligne - b.ligne);
  const trouves = inv.occurrences.filter((o) => o.classement === 'enDur')
    .map((o) => ({ o, t: tokenEgal(o, tokens) })).filter((x) => x.t)
    .map(({ o, t }) => ({ fichier: o.fichier, ligne: o.ligne, valeur: `${o.hex ? `#${o.hex}` : `${o.px}px`} vaut ${t.nom}`, token: t.nom }));
  return { valeur: { occurrences: trouves.length, tokens: uniquesTries(trouves.map((x) => x.token)).slice(0, PREUVES_MAX) }, valeurSeuil: trouves.length, ...preuves(trouves, extrait) };
}

export function tokenOrphelin(inv, extrait) {
  const definis = new Set([...inv.definitions.map((d) => d.nom), ...inv.varsJs]);
  const orphelins = inv.usagesVar.filter((u) => !u.repli && !definis.has(u.nom) && !VARS_EXCLUES.test(u.nom));
  const couleur = orphelins.some((u) => u.couleur);
  const noms = uniquesTries(orphelins.map((u) => u.nom)).slice(0, PREUVES_MAX);
  return {
    valeur: { occurrences: orphelins.length, noms, couleur },
    valeurSeuil: orphelins.length === 0 ? 0 : couleur ? 2 : 1,
    ...preuves(orphelins.map((u) => ({ fichier: u.fichier, ligne: u.ligne, valeur: u.nom })), extrait),
  };
}

export function themeSombre(inv, contexte, extrait) {
  const existe = contexte.nextThemes || inv.config.darkMode || inv.sombre.selecteur || inv.sombre.variante;
  if (!existe) return { statut: 'non-applicable', valeur: null, details: null, ...preuves([], extrait) };
  const clairs = inv.definitions.filter((d) => !d.sombre && !d.theme && d.nom.startsWith('--') && d.categorie === 'couleur');
  const sombres = new Set(inv.definitions.filter((d) => d.sombre && d.nom.startsWith('--')).map((d) => d.nom));
  const nomsClairs = uniquesTries(clairs.map((d) => d.nom));
  if (nomsClairs.length === 0) return { statut: 'non-mesurable', valeur: null, details: { variablesClair: 0 }, ...preuves([], extrait) };
  const manquants = nomsClairs.filter((n) => !sombres.has(n));
  const sites = clairs.filter((d) => manquants.includes(d.nom)).map((d) => ({ fichier: d.fichier, ligne: d.ligne, valeur: d.nom }));
  const couverture = pourcent(nomsClairs.length - manquants.length, nomsClairs.length);
  return {
    valeur: couverture,
    details: { variablesClair: nomsClairs.length, redefinies: nomsClairs.length - manquants.length, manquants },
    valeurSeuil: couverture,
    ...preuves(sites, extrait),
  };
}

/** Taux d'usage du composant de base qui bornent les niveaux de CODE-COMPOSANTS-DIVERS : bloc `parametres` du référentiel. */
function tauxNiveaux() {
  const regle = chargerReferentiel().regles.get('CODE-COMPOSANTS-DIVERS');
  return { niveau1: parametre(regle, 'tauxNiveau1Pourcent') / 100, niveau2: parametre(regle, 'tauxNiveau2Pourcent') / 100 };
}

/** Niveau d'un type : 2 si 3 implémentations ou plus, ou taux sous le niveau 2 ; 1 si 2 implémentations, ou taux sous le niveau 1. */
function niveauComposant(t, taux) {
  const parNombre = t.implementations.length >= 3 ? 2 : t.implementations.length === 2 ? 1 : 0;
  const parTaux = t.taux === null ? 0 : t.taux < taux.niveau2 ? 2 : t.taux < taux.niveau1 ? 1 : 0;
  return Math.max(parNombre, parTaux);
}

export function composantsDiversMesure(divers, extrait) {
  const resume = (t) => ({ base: t.base, implementations: t.implementations, enveloppes: t.enveloppes, usagesBase: t.usagesBase, natives: t.natives, taux: t.taux });
  const types = [divers.bouton, divers.champ];
  const sites = types.flatMap((t) => t.sitesImplementations);
  const taux = types.map((t) => t.taux).filter((x) => x !== null);
  const seuilsTaux = tauxNiveaux();
  return {
    valeur: { implementations: Math.max(...types.map((t) => t.implementations.length)), taux: taux.length ? Math.round(Math.min(...taux) * 100) : null },
    details: { bouton: resume(divers.bouton), champ: resume(divers.champ) },
    valeurSeuil: Math.max(...types.map((t) => niveauComposant(t, seuilsTaux))),
    ...preuves([...sites, ...types.flatMap((t) => t.sitesNatifs)], extrait),
  };
}

export function recopiesMesure(recopies, extrait) {
  const sites = recopies.candidats.flatMap((c) => [c.a, c.b]).map((p) => ({ fichier: p.fichier, ligne: p.ligneDebut }));
  const base = { valeur: recopies.candidats.length, details: { exactes: recopies.exactes, proches: recopies.proches, total: recopies.total }, ...preuves(sites, extrait) };
  return recopies.candidats.length > 0 ? { ...base, statut: 'a-juger' } : { ...base, statut: 'sans-ecart', valeurSeuil: 0 };
}

export function stylesInline(inv, extrait) {
  const statiques = inv.styles.filter((s) => s.statique);
  return {
    valeur: statiques.length,
    details: { statiques: statiques.length, dynamiques: inv.styles.length - statiques.length },
    valeurSeuil: statiques.length,
    ...preuves(statiques, extrait),
  };
}

/** Positions {fichier, ligne}, 20 au plus (regles.json reste sous 30 Ko). */
const positions = (liste) => liste.slice(0, PREUVES_MAX).map((a) => ({ fichier: a.fichier, ligne: a.ligne }));

/** Mesure d'un coût : valeurSeuil = fichiers atteints ; référence introuvable = indéterminé. */
export function coutMesure(cout, extrait) {
  const valeur = {
    fichiers: cout.atteints.fichiers, sites: cout.atteints.sites, topologie: cout.topologie,
    tousFichiers: cout.tous.fichiers, tousSites: cout.tous.sites, liste: cout.liste.slice(0, LISTE_MAX),
    ...(cout.aCreer.length > 0 ? { aCreer: cout.aCreer } : {}),
    ...(cout.reference !== undefined ? { reference: cout.reference } : {}),
    ...(cout.aPart ? { aPart: positions(cout.aPart) } : {}),
    ...(cout.outlineSansRemplacant ? { outlineSansRemplacant: positions(cout.outlineSansRemplacant) } : {}),
  };
  const base = { valeur, ...preuves(cout.sites, extrait) };
  return cout.trouve ? { ...base, valeurSeuil: cout.atteints.fichiers } : { ...base, statut: 'indetermine' };
}

/** Mesure d'une alerte : niveau (valeurSeuil) et preuves sans aucune valeur. */
export function alerteMesure(alertes, niveau) {
  return {
    valeur: { occurrences: alertes.length, types: uniquesTries(alertes.map((a) => a.type)) },
    valeurSeuil: niveau,
    preuves: [...alertes].sort((a, b) => comparerOctets(a.fichier, b.fichier) || a.ligne - b.ligne).slice(0, PREUVES_MAX)
      .map((a) => ({ fichier: a.fichier, ligne: a.ligne, extrait: a.type, ...(a.longueur ? { valeur: `longueur ${a.longueur}` } : {}) })),
    preuvesTotal: alertes.length,
    portee: { fichiers: new Set(alertes.map((a) => a.fichier)).size, occurrences: alertes.length },
  };
}
