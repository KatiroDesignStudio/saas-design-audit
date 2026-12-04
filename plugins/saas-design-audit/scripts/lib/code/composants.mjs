// saas-design-audit, mode code : composants bouton et champ (implémentations, taux d'usage)
// et composants recopiés (signatures de structure, doublons exacts et candidats par Jaccard).

import { comparerOctets } from './outils.mjs';

const TYPES = {
  bouton: { suffixe: /(Button|Btn)$/, natif: 'button', base: /(^|\/)ui\/button\.(tsx|jsx|ts|js|vue|svelte)$/ },
  champ: { suffixe: /(Input|Field)$/, natif: 'input', base: /(^|\/)ui\/input\.(tsx|jsx|ts|js|vue|svelte)$/ },
};
const TYPES_TEXTE = new Set(['text', 'email', 'password', 'search', 'tel', 'url', 'number']);

const pascal = (nom) => nom.replace(/(^|[-_])(\w)/g, (_, __, l) => l.toUpperCase());
const nomFichier = (chemin) => pascal(chemin.slice(chemin.lastIndexOf('/') + 1).replace(/\.[^.]+$/, ''));
const estComposantFichier = (chemin) => /\.(vue|svelte)$/.test(chemin);

/** Noms exportés d'un fichier qui correspondent au type (ou nom du fichier pour Vue et Svelte). */
function nomsExportes(f, suffixe) {
  const noms = estComposantFichier(f.chemin) ? [nomFichier(f.chemin)] : f.exports;
  return noms.filter((n) => /^[A-Z]/.test(n) && suffixe.test(n));
}

/** Nom de composant d'une balise (`Button`, `my-button`), ou null pour une balise native (`button`). */
const nomComposant = (nom) => (/^[A-Z]/.test(nom) || nom.includes('-') ? pascal(nom) : null);
const rend = (f, noms) => f.balises.some((b) => noms.has(nomComposant(b.nom)));

function estNatif(balise, natif) {
  if (balise.nom !== natif) return false;
  if (natif !== 'input') return true;
  const type = balise.attrs.find((a) => a.nom === 'type');
  return !type || type.valeur === null || TYPES_TEXTE.has(type.valeur);
}

function choisirBase(faits, type, graphe) {
  const parChemin = faits.find((f) => type.base.test(f.chemin));
  if (parChemin) return parChemin;
  const candidats = faits.filter((f) => nomsExportes(f, type.suffixe).length > 0);
  return [...candidats].sort((a, b) => (graphe.importeurs.get(b.chemin) ?? 0) - (graphe.importeurs.get(a.chemin) ?? 0)
    || comparerOctets(a.chemin, b.chemin))[0] ?? null;
}

/** Mesure d'un type de composant (bouton ou champ). */
function mesurerType(faits, type, graphe) {
  const base = choisirBase(faits, type, graphe);
  const nomsBase = new Set(base ? (nomsExportes(base, type.suffixe).length > 0 ? nomsExportes(base, type.suffixe) : [nomFichier(base.chemin)]) : []);
  const autres = faits.filter((f) => f !== base && nomsExportes(f, type.suffixe).length > 0);
  const enveloppes = autres.filter((f) => rend(f, nomsBase));
  const implementations = autres.filter((f) => !rend(f, nomsBase) && f.balises.some((b) => estNatif(b, type.natif)));
  const nomsUsage = new Set([...nomsBase, ...enveloppes.flatMap((f) => nomsExportes(f, type.suffixe))]);
  const exclus = new Set([base, ...enveloppes].filter(Boolean).map((f) => f.chemin));
  const horsNatifs = new Set([...exclus, ...implementations.map((f) => f.chemin)]);
  const usages = faits.filter((f) => !exclus.has(f.chemin)).flatMap((f) => f.balises.filter((b) => nomsUsage.has(nomComposant(b.nom))).map((b) => ({ fichier: f.chemin, ligne: b.ligne })));
  const natives = faits.filter((f) => !horsNatifs.has(f.chemin)).flatMap((f) => f.balises.filter((b) => estNatif(b, type.natif)).map((b) => ({ fichier: f.chemin, ligne: b.ligne })));
  const liste = [...(base ? [base.chemin] : []), ...implementations.map((f) => f.chemin)].sort(comparerOctets);
  const total = usages.length + natives.length;
  return {
    base: base?.chemin ?? null,
    nomsBase: [...nomsBase].sort(comparerOctets),
    enveloppes: enveloppes.map((f) => f.chemin),
    implementations: liste,
    usagesBase: usages.length,
    natives: natives.length,
    taux: base && total > 0 ? Math.round((usages.length / total) * 100) / 100 : null,
    sitesNatifs: natives,
    sitesImplementations: [...(base ? [base] : []), ...implementations].map((f) => ({ fichier: f.chemin, ligne: f.balises.find((b) => estNatif(b, type.natif))?.ligne ?? 1 })),
  };
}

/** Bouton et champ texte : implémentations et taux d'usage de la base. */
export function composantsDivers(faits, graphe) {
  return { bouton: mesurerType(faits, TYPES.bouton, graphe), champ: mesurerType(faits, TYPES.champ, graphe) };
}

const trigrammes = (jetons) => {
  const t = new Set();
  for (let i = 0; i + 2 < jetons.length; i += 1) t.add(`${jetons[i]}\u0001${jetons[i + 1]}\u0001${jetons[i + 2]}`);
  return t;
};

function jaccard(a, b) {
  let commun = 0;
  for (const x of a) if (b.has(x)) commun += 1;
  return commun / (a.size + b.size - commun);
}

/** Unités comparables : racines JSX de 40 jetons au moins, hors dossier ui/. */
function unites(faits, exclusion, min) {
  return faits.filter((f) => !exclusion.test(f.chemin)).flatMap((f) => f.racines
    .filter((r) => r.jetons.length >= min)
    .map((r) => ({ fichier: f.chemin, ligneDebut: r.ligneDebut, ligneFin: r.ligneFin, jetons: r.jetons, cle: r.jetons.join(' ') })));
}

function groupesExacts(liste) {
  const parCle = new Map();
  for (const u of liste) {
    if (!parCle.has(u.cle)) parCle.set(u.cle, []);
    parCle.get(u.cle).push(u);
  }
  return [...parCle.values()].filter((g) => new Set(g.map((u) => u.fichier)).size >= 2);
}

/** Paires proches (Jaccard des trigrammes >= seuil), par filtrage sur préfixe des trigrammes rares. */
function pairesProches(liste, seuil) {
  const ensembles = liste.map((u) => trigrammes(u.jetons));
  const frequence = new Map();
  for (const e of ensembles) for (const t of e) frequence.set(t, (frequence.get(t) ?? 0) + 1);
  const index = new Map();
  const paires = [];
  ensembles.forEach((e, k) => {
    const ordonnes = [...e].sort((a, b) => frequence.get(a) - frequence.get(b) || comparerOctets(a, b));
    const prefixe = ordonnes.slice(0, ordonnes.length - Math.ceil(seuil * ordonnes.length) + 1);
    const vus = new Set();
    for (const t of prefixe) for (const j of index.get(t) ?? []) vus.add(j);
    for (const j of [...vus].sort((a, b) => a - b)) {
      if (liste[j].fichier === liste[k].fichier) continue;
      const petit = Math.min(e.size, ensembles[j].size);
      if (petit < seuil * Math.max(e.size, ensembles[j].size)) continue;
      const indice = jaccard(e, ensembles[j]);
      if (indice >= seuil) paires.push({ a: liste[j], b: liste[k], indice });
    }
    for (const t of prefixe) {
      if (!index.has(t)) index.set(t, []);
      index.get(t).push(k);
    }
  });
  return paires;
}

const position = (u) => ({ fichier: u.fichier, ligneDebut: u.ligneDebut, ligneFin: u.ligneFin });
const comparerUnites = (x, y) => comparerOctets(x.fichier, y.fichier) || x.ligneDebut - y.ligneDebut;

/**
 * Composants recopiés. Renvoie {candidats: [{a, b, exacte, jetons, indice, groupe}], exactes, proches}.
 */
export function composantsRecopies(faits, { exclusion = /(^|\/)components\/ui\//, min = 40, seuil = 0.8, max = 10 } = {}) {
  const liste = unites(faits, exclusion, min).sort(comparerUnites);
  const exacts = groupesExacts(liste).map((g) => g.sort(comparerUnites));
  const dansExact = new Set(exacts.flatMap((g) => g.slice(1)));
  const proches = pairesProches(liste.filter((u) => !dansExact.has(u)), seuil)
    .filter((p) => p.a.cle !== p.b.cle);
  const candidats = [
    ...exacts.map((g) => ({ a: position(g[0]), b: position(g[1]), exacte: true, jetons: g[0].jetons.length, indice: 1, groupe: g.map(position) })),
    ...proches.map((p) => ({ a: position(p.a), b: position(p.b), exacte: false, jetons: Math.max(p.a.jetons.length, p.b.jetons.length), indice: Math.round(p.indice * 100) / 100, groupe: [position(p.a), position(p.b)] })),
  ].sort((x, y) => Number(y.exacte) - Number(x.exacte) || y.jetons - x.jetons || y.indice - x.indice
    || comparerUnites(x.a, y.a) || comparerUnites(x.b, y.b));
  return { candidats: candidats.slice(0, max), exactes: exacts.length, proches: proches.length, total: candidats.length };
}
