// Andon : construction des constats à partir des résultats de règles, du référentiel et des verdicts.
// Aucun texte n'est rédigé ici : on rassemble des chiffres et les textes « lecteur » du référentiel.

import { GRAVITES } from '../lib/regles.mjs';
import { comparerTexte, sansAccent } from './format.mjs';
import { ID_LIENS } from './liens.mjs';
import { remplir } from './textes.mjs';

/** Vrai si le constat a au moins un point à vérifier : tout le constat, ou un candidat sur lequel les deux passes divergent. */
export const aPointsAVerifier = (constat) => constat.statut === 'a-verifier'
  || (constat.candidats ?? []).some((c) => c.verdict === 'a-verifier');

const STATUTS_CONNUS = new Set([
  'ecart', 'sans-ecart', 'non-applicable', 'non-observe', 'non-mesurable', 'indetermine', 'a-juger',
  'a-verifier', 'non-repondu',
]);
const PREFIXES_DOMAINE = Object.freeze([
  ['ALERTE-', 'alertes'], ['CODE-', 'code'], ['COH-', 'coherence'], ['TXT-', 'redaction'],
  ['ERG-', 'ergonomie'], ['RGAA-', 'accessibilite'], ['WCAG-', 'accessibilite'],
]);

/** Statut et gravité communs, quel que soit le format reçu (contrat commun ou ancien format du code). */
export function normaliserStatut(resultat) {
  const statut = sansAccent(resultat?.statut);
  if (GRAVITES.includes(statut)) return { statut: 'ecart', gravite: statut };
  if (statut === 'sain' || statut === 'conforme') return { statut: 'sans-ecart', gravite: null };
  if (!STATUTS_CONNUS.has(statut)) return { statut: 'indetermine', gravite: null };
  const gravite = statut === 'ecart' && GRAVITES.includes(resultat.gravite) ? resultat.gravite : null;
  return { statut, gravite };
}

/** Mode normalisé : mesure | deduit | juge. */
export function normaliserMode(mode) {
  const m = sansAccent(mode);
  return ['mesure', 'deduit', 'juge'].includes(m) ? m : null;
}

function domaineDe(id, regle, resultat) {
  if (regle?.domaine) return regle.domaine;
  if (resultat?.domaine) return resultat.domaine;
  return PREFIXES_DOMAINE.find(([p]) => String(id).startsWith(p))?.[1] ?? 'coherence';
}

/** Seuil affiché dans {seuil} : celui de la gravité atteinte, sinon le plus bas appliqué. */
function seuilDe(seuils, gravite) {
  if (!seuils || typeof seuils !== 'object') return null;
  if (typeof seuils[gravite] === 'number') return seuils[gravite];
  const valeurs = Object.values(seuils).filter((v) => typeof v === 'number');
  return valeurs.length ? Math.min(...valeurs) : null;
}

/** Contexte des accolades d'un texte « lecteur ». */
export function contexteLecteur(constat, regle = null) {
  const valeur = constat.valeur;
  return {
    parametres: regle?.parametres ?? {}, seuils: constat.seuils ?? {},
    valeur: valeur && typeof valeur === 'object' ? (valeur.fichiers ?? null) : valeur,
    ...(valeur && typeof valeur === 'object' ? { valeur } : {}),
    seuil: seuilDe(constat.seuils, constat.gravite),
    pages: constat.portee.pages, pagesTotal: constat.portee.pagesTotal, occurrences: constat.portee.occurrences,
  };
}

function textesLecteur(regle, constat) {
  const lecteur = regle?.lecteur ?? {};
  const contexte = contexteLecteur(constat, regle);
  return {
    titre: remplir(lecteur.titre, contexte) ?? constat.id,
    valeurTexte: remplir(lecteur.valeur, contexte),
    pourquoi: remplir(lecteur.pourquoi, contexte),
    queFaire: remplir(lecteur.queFaire, contexte),
  };
}

function portee(resultat, pagesTotal) {
  const p = resultat?.portee ?? {};
  const preuves = resultat?.preuves ?? [];
  return {
    pages: typeof p.pages === 'number' ? p.pages : new Set(preuves.map((x) => x.page).filter(Boolean)).size,
    pagesTotal: typeof p.pagesTotal === 'number' ? p.pagesTotal : pagesTotal,
    occurrences: typeof p.occurrences === 'number' ? p.occurrences : (resultat?.preuvesTotal ?? preuves.length),
  };
}

/** Identifiant de candidat du mode web : {REGLE}:{page}:{vue}:{n} (contrats, section 1). */
const ID_CANDIDAT_WEB = /^[^:]+:(P\d+):([^:]+):\d+$/;

/**
 * Page et vue d'un candidat : celles du fichier à juger, sinon tirées de l'identifiant s'il est au format web.
 * Un candidat du code ({REGLE}:{n}) n'a ni page ni vue.
 */
function pageEtVue(id, info) {
  const m = ID_CANDIDAT_WEB.exec(String(id));
  return { page: info.page ?? m?.[1] ?? null, vue: info.vue ?? m?.[2] ?? null };
}

/** Candidats d'une règle jugée : verdicts joints aux informations du fichier à juger. */
function candidatsJuges(id, ctx) {
  return ctx.verdictsParCandidat.filter((v) => v.regle === id).map((v) => {
    const info = ctx.candidats.get(v.candidat) ?? {};
    return { ...v, ...pageEtVue(v.candidat, info), images: info.images ?? [] };
  });
}

/** Applique le résultat de verdicts.json à une règle jugée ou confirmée par un agent. */
function appliquerVerdict(base, verdictRegle, ctx) {
  if (!verdictRegle) return base;
  const candidats = candidatsJuges(base.id, ctx);
  const ecarts = candidats.filter((c) => c.verdict === 'ecart');
  const pagesEcart = new Set(ecarts.map((c) => c.page).filter(Boolean)).size;
  return {
    ...base, candidats,
    statut: normaliserStatut(verdictRegle).statut, gravite: normaliserStatut(verdictRegle).gravite,
    valeur: verdictRegle.ecarts ?? ecarts.length,
    portee: { ...base.portee, pages: pagesEcart, occurrences: verdictRegle.ecarts ?? ecarts.length },
  };
}

/** Un constat complet à partir d'un résultat de règle (ou d'une règle jugée seule). */
export function construireConstat(resultat, origine, ctx) {
  const regle = ctx.regles.get(resultat.id);
  const { statut, gravite } = normaliserStatut(resultat);
  const base = {
    id: resultat.id, origine, connue: Boolean(regle), domaine: domaineDe(resultat.id, regle, resultat),
    mode: normaliserMode(regle?.mode ?? resultat.mode), stabilite: regle?.stabilite ?? resultat.stabilite ?? null,
    statut, gravite, valeur: resultat.valeur ?? null, seuils: resultat.seuilApplique ?? resultat.seuil ?? null,
    portee: portee(resultat, ctx.pagesTotal), preuves: resultat.preuves ?? [],
    preuvesTotal: resultat.preuvesTotal ?? resultat.total ?? (resultat.preuves ?? []).length,
    sources: regle?.sources ?? [], rgaa: regle?.rgaa ?? null, wcag: regle?.wcag ?? null, candidats: [],
    lecteur: regle?.lecteur ?? {},
  };
  const avecVerdict = appliquerVerdict(base, ctx.verdictsParRegle.get(resultat.id), ctx);
  return { ...avecVerdict, ...textesLecteur(regle, avecVerdict) };
}

const rangGravite = (g) => (g ? GRAVITES.indexOf(g) : -1);

/** Tri des constats (D4) : gravité, puis pages touchées, puis occurrences, puis identifiant. */
export function comparerConstats(a, b) {
  return rangGravite(b.gravite) - rangGravite(a.gravite)
    || (b.portee.pages ?? 0) - (a.portee.pages ?? 0)
    || (b.portee.occurrences ?? 0) - (a.portee.occurrences ?? 0)
    || comparerTexte(a.id, b.id);
}

/** Contexte partagé de construction : règles, verdicts, candidats à juger, total de pages. */
export function creerContexte({ regles, verdicts, aJuger, pagesTotal }) {
  const candidats = new Map();
  for (const { donnees } of aJuger ?? []) {
    for (const c of donnees.candidats ?? []) candidats.set(c.id, c);
  }
  return {
    regles, candidats, pagesTotal,
    verdictsParRegle: new Map((verdicts?.regles ?? []).map((r) => [r.id, r])),
    verdictsParCandidat: verdicts?.verdicts ?? [],
  };
}

/**
 * Tous les constats : règles du web, du code, et règles jugées absentes des résultats.
 * La règle pseudo LIENS (liens candidats vers le code) n'est jamais un constat : ses jugements vont aux liens.
 */
export function construireConstats(donnees, ctx) {
  const web = (donnees.reglesWeb?.regles ?? []).map((r) => construireConstat(r, 'web', ctx));
  const code = (donnees.reglesCode?.regles ?? []).map((r) => construireConstat(r, 'code', ctx));
  const connus = new Set([...web, ...code].map((c) => c.id));
  const seuls = [...ctx.verdictsParRegle.values()].filter((v) => !connus.has(v.id) && v.id !== ID_LIENS).map((v) => {
    const origine = String(v.id).startsWith('CODE-') ? 'code' : 'web';
    return construireConstat({ id: v.id, statut: 'a-juger', preuves: [] }, origine, ctx);
  });
  return [...web, ...code, ...seuls].sort(comparerConstats);
}
