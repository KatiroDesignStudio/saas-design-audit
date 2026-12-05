#!/usr/bin/env node
// saas-design-audit : verdicts.mjs transforme les réponses fermées des agents en verdicts
// (docs/contrats.md, sections 7, 8 et 9 ; docs/table-ronde.md, D2 et D4).
// Les agents ne rendent jamais de verdict ni de chiffre : ce script les calcule.
//
// Usage : node verdicts.mjs --audit <chemin de .audit> [--referentiel <dossier>]
// Sortie : .audit/verdicts.json scellé, et un résumé JSON sur la sortie standard.
// Codes : 0 fait, 1 refus (fichier altéré ou réponses mal formées), 2 erreur d'usage.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  RACINE_PLUGIN, comparerOctets, ecrireJson, lireArguments, lireJson, sceauValide, sceller, verifierNode,
} from './lib/commun.mjs';
import { lireAJuger } from './lib/audit.mjs';
import { chargerReferentiel, graviteDesSeuils, graviteMax, plafonner } from './lib/regles.mjs';

export const AGENTS = Object.freeze(['mura', 'muri', 'muda', 'jidoka']);
/** Analystes que Jidoka relit : un fichier reponses/jidoka-{analyste}.json par analyste, lancés en parallèle. */
export const ANALYSTES = Object.freeze(['mura', 'muri', 'muda']);
const CLES_FICHIER = new Set(['version', 'agent', 'relit', 'reponses']);

/** Nom du fichier de réponses d'un agent : {agent}.json, ou jidoka-{analyste}.json pour Jidoka. */
export const fichierReponses = (agent, relit = null) => (agent === 'jidoka' ? `jidoka-${relit}.json` : `${agent}.json`);
const CLES_ENTREE = new Set(['candidat', 'regle', 'reponses', 'note']);
const NOTE_MAX = 120;
/**
 * Mots de verdict interdits dans une note, au masculin, au féminin et au pluriel. Les bornes sont des lettres
 * Unicode (\b ne voit pas « é » comme une lettre) : « gravité » et « majeure » sont trouvés, « majeurement » non.
 */
const MOTS_DE_VERDICT = /(?<![\p{L}\p{N}_])(?:verdicts?|gravit[eé]s?|majeur(?:e|es|s)?|mineur(?:e|es|s)?|bloquant(?:e|es|s)?|sans[- ][eé]carts?)(?![\p{L}\p{N}_])/iu;
/** Règle inconnue du référentiel : traitée comme non calibrée (plafond mineur). */
const REGLE_PAR_DEFAUT = Object.freeze({ domaine: null, calibre: false, graviteMax: 'mineur' });

// ---------------------------------------------------------------------------
// Index des candidats
// ---------------------------------------------------------------------------

/** Accepte un fichier à juger, une liste, ou un objet {nom: fichier}. */
function listeAJuger(aJuger) {
  if (!aJuger) return [];
  if (Array.isArray(aJuger)) return aJuger;
  if (Array.isArray(aJuger.candidats)) return [aJuger];
  return Object.values(aJuger);
}

/** Map id du candidat -> {id, regle, agent, grille, page, vue, images}. */
export function indexerCandidats(aJuger) {
  const index = new Map();
  for (const fichier of listeAJuger(aJuger)) {
    const agent = fichier.agent ?? fichier.grille?.agent ?? null;
    for (const c of fichier.candidats ?? []) {
      index.set(c.id, {
        id: c.id, regle: fichier.regle, agent, grille: fichier.grille ?? null,
        page: c.page ?? null, vue: c.vue ?? null, images: c.images ?? [],
      });
    }
  }
  return index;
}

// ---------------------------------------------------------------------------
// Validation d'un fichier de réponses (réutilisable par un filtre d'écriture)
// ---------------------------------------------------------------------------

/** Contenu lu : {donnees} (quelle qu'en soit la valeur, null compris), ou null si le JSON est invalide. */
function lireContenu(contenu, erreurs) {
  if (typeof contenu !== 'string') return { donnees: contenu };
  try {
    return { donnees: JSON.parse(contenu) };
  } catch (erreur) {
    erreurs.push(`JSON invalide : ${erreur.message}`);
    return null;
  }
}

const estObjet = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/** Nom lisible d'une valeur qui n'est pas un objet (null, 0, false, texte vide, liste). */
function decrireValeur(v) {
  if (v === undefined) return 'rien';
  if (v === '') return 'un texte vide';
  if (Array.isArray(v)) return 'une liste';
  return `« ${JSON.stringify(v)} »`;
}

function controlerEnTete(donnees) {
  const erreurs = [];
  if (!estObjet(donnees)) return [`Le fichier doit être un objet JSON avec version, agent et reponses ; reçu : ${decrireValeur(donnees)}.`];
  if (donnees.version !== 1) erreurs.push('Champ « version » attendu : 1.');
  if (!AGENTS.includes(donnees.agent)) erreurs.push(`Agent inconnu : « ${donnees.agent} » (attendu : ${AGENTS.join(', ')}).`);
  if (!Array.isArray(donnees.reponses)) erreurs.push('Champ « reponses » attendu : une liste.');
  if (donnees.agent === 'jidoka' && !ANALYSTES.includes(donnees.relit)) {
    erreurs.push(`Champ « relit » attendu pour Jidoka : l'analyste dont il refait les jugements (${ANALYSTES.join(', ')}).`);
  }
  if (donnees.agent !== 'jidoka' && donnees.relit !== undefined) erreurs.push('Champ « relit » réservé à Jidoka.');
  for (const cle of Object.keys(donnees)) {
    if (!CLES_FICHIER.has(cle)) erreurs.push(`Clé non admise en tête de fichier : « ${cle} ».`);
  }
  return erreurs;
}

/** Un agent n'écrit aucun chiffre : tout nombre JSON (hors « version ») est refusé. */
function chercherNombres(valeur, chemin = '') {
  if (typeof valeur === 'number') return chemin === 'version' ? [] : [`Chiffre écrit par l'agent en « ${chemin} » : refusé.`];
  if (Array.isArray(valeur)) return valeur.flatMap((v, i) => chercherNombres(v, `${chemin}[${i}]`));
  if (valeur && typeof valeur === 'object') {
    return Object.entries(valeur).flatMap(([k, v]) => chercherNombres(v, chemin ? `${chemin}.${k}` : k));
  }
  return [];
}

function controlerNote(note, ou) {
  if (note === undefined) return [];
  if (typeof note !== 'string') return [`${ou} : la note doit être un texte.`];
  const erreurs = [];
  if (note.length > NOTE_MAX) erreurs.push(`${ou} : note de plus de ${NOTE_MAX} caractères.`);
  if (MOTS_DE_VERDICT.test(note)) erreurs.push(`${ou} : la note ne doit porter ni verdict ni gravité.`);
  return erreurs;
}

function controlerValeurs(reponses, grille, ou) {
  if (!reponses || typeof reponses !== 'object' || Array.isArray(reponses)) return [`${ou} : « reponses » doit être un objet.`];
  const questions = new Map((grille?.questions ?? []).map((q) => [q.id, q.reponses ?? []]));
  const erreurs = [];
  for (const [question, valeur] of Object.entries(reponses)) {
    if (!questions.has(question)) erreurs.push(`${ou} : question inconnue « ${question} ».`);
    else if (valeur === null || valeur === '' || valeur === false) {
      erreurs.push(`${ou} : réponse vide pour ${question} (${decrireValeur(valeur)}) ; choisir parmi ${questions.get(question).join(', ')}.`);
    } else if (!questions.get(question).includes(valeur)) {
      erreurs.push(`${ou} : réponse « ${valeur} » hors liste pour ${question} (admises : ${questions.get(question).join(', ')}).`);
    }
  }
  return erreurs;
}

function controlerEntree(entree, i, { agent, relit }, index, vus) {
  const ou = `Réponse ${i + 1}`;
  if (!entree || typeof entree !== 'object' || Array.isArray(entree)) return [`${ou} : objet attendu.`];
  const erreurs = Object.keys(entree).filter((cle) => !CLES_ENTREE.has(cle))
    .map((cle) => `${ou} : clé non admise « ${cle} » (un agent ne rend ni verdict, ni gravité, ni chiffre).`);
  const candidat = index.get(entree.candidat);
  if (!candidat) return [...erreurs, `${ou} : candidat inconnu « ${entree.candidat} ».`];
  if (vus.has(entree.candidat)) erreurs.push(`${ou} : candidat « ${entree.candidat} » déjà répondu.`);
  vus.add(entree.candidat);
  if (entree.regle !== candidat.regle) erreurs.push(`${ou} : règle « ${entree.regle} » au lieu de « ${candidat.regle} ».`);
  const attendu = agent === 'jidoka' ? relit : agent;
  if (candidat.agent !== attendu) {
    erreurs.push(agent === 'jidoka'
      ? `${ou} : le candidat est confié à ${candidat.agent} ; ce fichier relit ${relit}.`
      : `${ou} : le candidat est confié à ${candidat.agent}, pas à ${agent}.`);
  }
  return [...erreurs, ...controlerValeurs(entree.reponses, candidat.grille, ou), ...controlerNote(entree.note, ou)];
}

/**
 * Contrôle un fichier de réponses d'agent (texte JSON ou objet déjà lu) contre les fichiers à juger.
 * Renvoie la liste des erreurs, en français ; liste vide si le fichier est bien formé.
 * Ne lève jamais d'exception. Les candidats manquants ne sont pas une erreur (ils sortiront
 * « non-repondu ») : voir candidatsManquants.
 */
export function validerReponses(contenu, aJuger) {
  const erreurs = [];
  const lu = lireContenu(contenu, erreurs);
  if (!lu) return erreurs;
  const donnees = lu.donnees;
  if (!estObjet(donnees)) return controlerEnTete(donnees);
  erreurs.push(...controlerEnTete(donnees), ...chercherNombres(donnees));
  const index = indexerCandidats(aJuger);
  const vus = new Set();
  (Array.isArray(donnees.reponses) ? donnees.reponses : [])
    .forEach((entree, i) => erreurs.push(...controlerEntree(entree, i, donnees, index, vus)));
  return erreurs;
}

/** Candidats confiés à l'agent du fichier et absents de ses réponses (triés). */
export function candidatsManquants(contenu, aJuger) {
  const donnees = lireContenu(contenu, [])?.donnees;
  if (!estObjet(donnees) || !Array.isArray(donnees.reponses)) return [];
  const vus = new Set(donnees.reponses.map((r) => r?.candidat));
  return [...indexerCandidats(aJuger).values()]
    .filter((c) => c.agent === (donnees.agent === 'jidoka' ? donnees.relit : donnees.agent))
    .map((c) => c.id).filter((id) => !vus.has(id)).sort();
}

// ---------------------------------------------------------------------------
// Calcul des verdicts
// ---------------------------------------------------------------------------

const correspond = (valeur, attendu) => (Array.isArray(attendu) ? attendu.includes(valeur) : valeur === attendu);

/** Condition de compte : {reponse | reponses, min, max?, questions?}, ou une liste de telles conditions. */
function compteRempli(condition, reponses) {
  return [].concat(condition).every((c) => {
    const attendues = [].concat(c.reponses ?? c.reponse);
    const questions = c.questions ?? Object.keys(reponses);
    const n = questions.filter((q) => attendues.includes(reponses[q])).length;
    return n >= (c.min ?? 1) && (c.max === undefined || n <= c.max);
  });
}

/** Vrai si toutes les parties de la condition `si` correspondent aux réponses. */
export function conditionRemplie(si, reponses) {
  return Object.entries(si ?? {}).every(([cle, attendu]) => (
    cle === 'compte' ? compteRempli(attendu, reponses) : correspond(reponses[cle], attendu)));
}

/** Applique la liste `verdict` du référentiel, dans l'ordre : {verdict, gravite}. */
export function appliquerGrille(lignes, reponses) {
  const ligne = (lignes ?? []).find((l) => conditionRemplie(l.si, reponses));
  return ligne ? { verdict: 'ecart', gravite: ligne.gravite ?? null } : { verdict: 'sans-ecart', gravite: null };
}

/** Questions décisives (comparées entre l'analyste et Jidoka) : les décisives de la grille, sinon toutes. */
function questionsDecisives(juge) {
  if (Array.isArray(juge?.decisives) && juge.decisives.length) return juge.decisives;
  return (juge?.questions ?? []).map((q) => q.id);
}

/** Questions citées par les lignes `verdict` (une condition de compte sans liste cite toutes les questions). */
function questionsCitees(juge) {
  const toutes = (juge?.questions ?? []).map((q) => q.id);
  return (juge?.verdict ?? []).flatMap((ligne) => Object.entries(ligne.si ?? {}).flatMap(([cle, attendu]) => (
    cle === 'compte' ? [].concat(attendu).flatMap((c) => c.questions ?? toutes) : [cle])));
}

/**
 * Questions qui doivent être répondues pour décider : les décisives et toutes celles que citent les lignes
 * `verdict`. Sans ces dernières, une grille à comptes (ERG-HIER-REGARD) rendrait « sans écart » sans jugement.
 * Chaque question citée admet une réponse neutre (SANS_OBJET) : l'exiger ne fait pas tomber en « à vérifier ».
 */
export function questionsRequises(juge) {
  return [...new Set([...questionsDecisives(juge), ...questionsCitees(juge)])];
}

function complet(juge, reponses) {
  if (!reponses || !Object.keys(reponses).length) return false;
  return questionsRequises(juge).every((q) => reponses[q] !== undefined);
}

/**
 * Verdict d'un candidat à partir des réponses de l'analyste et de Jidoka.
 * Renvoie {verdict: ecart | sans-ecart | a-verifier | non-repondu, gravite, desaccords}.
 */
export function verdictCandidat(juge, analyste, jidoka) {
  if (!complet(juge, analyste) || !complet(juge, jidoka)) return { verdict: 'non-repondu', gravite: null, desaccords: [] };
  const desaccords = questionsDecisives(juge).filter((q) => analyste[q] !== jidoka[q]);
  if (desaccords.length) return { verdict: 'a-verifier', gravite: null, desaccords };
  const a = appliquerGrille(juge.verdict, analyste);
  const b = appliquerGrille(juge.verdict, jidoka);
  if (a.verdict !== b.verdict || a.gravite !== b.gravite) {
    const toutes = [...new Set([...Object.keys(analyste), ...Object.keys(jidoka)])].sort();
    return { verdict: 'a-verifier', gravite: null, desaccords: toutes.filter((q) => analyste[q] !== jidoka[q]) };
  }
  return { ...a, desaccords: [] };
}

/** Verdicts où l'analyste et Jidoka sont d'accord sur les questions décisives. */
const VERDICTS_D_ACCORD = new Set(['ecart', 'sans-ecart']);

/** Réponses de l'analyste aux questions décisives, en objet trié par question ; null sans accord. */
export function accordDe(juge, verdict, analyste) {
  if (!VERDICTS_D_ACCORD.has(verdict)) return null;
  const questions = [...questionsDecisives(juge)].sort();
  return Object.fromEntries(questions.map((q) => [q, analyste[q]]));
}

/** Statut et gravité d'une règle jugée, d'après les verdicts de ses candidats (plafond appliqué). */
export function statutRegle(regle, verdicts) {
  const ecarts = verdicts.filter((v) => v.verdict === 'ecart');
  const aVerifier = verdicts.filter((v) => v.verdict === 'a-verifier').length;
  const nonRepondus = verdicts.filter((v) => v.verdict === 'non-repondu').length;
  // Gravité d'une règle confirmée : la plus forte entre la grille (pire candidat) et les seuils
  // appliqués au nombre de candidats confirmés (un candidat = un groupe), puis plafonnée.
  const parGrille = ecarts.reduce((g, v) => graviteMax(g, v.gravite), null);
  const parNombre = regle.seuils?.unite === 'niveau' ? null : graviteDesSeuils(regle.seuils, ecarts.length);
  const brute = ecarts.length ? graviteMax(parGrille, parNombre) : null;
  let statut = 'sans-ecart';
  if (!verdicts.length) statut = 'non-applicable';
  else if (ecarts.length) statut = 'ecart';
  else if (aVerifier) statut = 'a-verifier';
  else if (nonRepondus) statut = 'non-repondu';
  return {
    statut, gravite: statut === 'ecart' ? plafonner(regle, brute) : null,
    ecarts: ecarts.length, aVerifier, candidats: verdicts.length,
  };
}

/** Index des réponses : Map agent -> Map candidat -> réponses (les fichiers de Jidoka, un par analyste, réunis). */
function indexerReponses(fichiers) {
  const index = new Map();
  for (const f of fichiers) {
    const deja = index.get(f.agent) ?? new Map();
    index.set(f.agent, new Map([...deja, ...f.reponses.map((r) => [r.candidat, r.reponses ?? {}])]));
  }
  return index;
}

function jugeDe(candidat, regles) {
  const juge = regles.get(candidat.regle)?.juge;
  return juge?.verdict ? juge : candidat.grille;
}

/**
 * Calcule tout verdicts.json (non scellé) à partir des fichiers à juger, des réponses et des règles.
 * regles : Map id -> règle du référentiel (peut être vide).
 */
export function calculerVerdicts(aJuger, fichiersReponses, regles = new Map()) {
  const candidats = [...indexerCandidats(aJuger).values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const reponses = indexerReponses(fichiersReponses);
  const verdicts = candidats.map((c) => {
    const juge = jugeDe(c, regles);
    const regle = regles.get(c.regle) ?? REGLE_PAR_DEFAUT;
    const analyste = reponses.get(c.agent)?.get(c.id);
    const v = verdictCandidat(juge, analyste, reponses.get('jidoka')?.get(c.id));
    const accord = accordDe(juge, v.verdict, analyste);
    return {
      candidat: c.id, regle: c.regle, verdict: v.verdict, gravite: plafonner(regle, v.gravite), desaccords: v.desaccords,
      ...(accord ? { accord } : {}),
    };
  });
  const ids = [...new Set(candidats.map((c) => c.regle))].sort();
  const reglesJugees = ids.map((id) => ({
    id, ...statutRegle(regles.get(id) ?? REGLE_PAR_DEFAUT, verdicts.filter((v) => v.regle === id)),
  }));
  return { version: 1, verdicts, regles: reglesJugees };
}

// ---------------------------------------------------------------------------
// Ligne de commande
// ---------------------------------------------------------------------------

class Refus extends Error {
  constructor(message, details = []) {
    super(message);
    this.details = details;
  }
}

/**
 * Sceaux des fichiers à juger : objet {chemin relatif à .audit/ (`web/a-juger/R.json`): sceau}, clés triées.
 * Inscrits dans verdicts.json (champ aJuger) : Andon refuse des verdicts calculés sur d'autres candidats.
 */
export function sceauxAJuger(fichiers) {
  const tries = [...fichiers].sort((a, b) => comparerOctets(a.relatif, b.relatif));
  return Object.fromEntries(tries.map((f) => [f.relatif, f.donnees?.sceau ?? null]));
}

/** Fichiers à juger lus : [{relatif, donnees}]. Refus si un sceau est faux. */
export function lireFichiersAJuger(audit) {
  const fichiers = lireAJuger(audit);
  const invalides = fichiers.filter((f) => !sceauValide(f.donnees)).map((f) => f.chemin);
  if (invalides.length) throw new Refus('Fichier à juger altéré (sceau faux) : verdicts refusés.', invalides);
  return fichiers;
}

/** Refus lisible pour des réponses qui citent des candidats absents (agrégation ou règles relancées depuis). */
function refusCandidatsInconnus(nom, erreurs) {
  const inconnus = erreurs.filter((e) => /candidat inconnu/.test(e));
  if (!inconnus.length) return null;
  const analyste = nom.replace(/\.json$/, '').replace(/^jidoka-/, '');
  return new Refus(
    `reponses/${nom} cite des candidats qui ne sont plus dans les fichiers à juger : l'agrégation ou les règles ont été relancées depuis. Relancez l'agent ${analyste} et Jidoka (relit : ${analyste}) sur les fichiers à juger actuels, puis verdicts.mjs.`,
    inconnus.slice(0, 12),
  );
}

function lireReponses(audit, aJuger) {
  const dossier = join(audit, 'reponses');
  const fichiers = existsSync(dossier)
    ? readdirSync(dossier).filter((nom) => nom.endsWith('.json')).sort().map((nom) => ({ nom, chemin: join(dossier, nom) }))
    : [];
  return fichiers.map((f) => {
    const erreurs = validerReponses(readFileSync(f.chemin, 'utf8'), aJuger);
    const inconnus = refusCandidatsInconnus(f.nom, erreurs);
    if (inconnus) throw inconnus;
    if (erreurs.length) throw new Refus(`Réponses mal formées dans reponses/${f.nom}.`, erreurs.slice(0, 12));
    const donnees = lireJson(f.chemin);
    if (fichierReponses(donnees.agent, donnees.relit) !== f.nom) {
      throw new Refus(`reponses/${f.nom} porte l'agent « ${donnees.agent} »${donnees.relit ? ` qui relit ${donnees.relit}` : ''} : attendu reponses/${fichierReponses(donnees.agent, donnees.relit)}.`);
    }
    return donnees;
  });
}

function chargerRegles(dossier) {
  if (!existsSync(dossier)) return { regles: new Map(), absent: true };
  return { regles: chargerReferentiel(dossier).regles, absent: false };
}

/** Exécute le calcul complet sur un dossier .audit ; renvoie le résumé. Lève Refus en cas de refus. */
export function executerVerdicts(audit, dossierReferentiel) {
  const fichiers = lireFichiersAJuger(audit);
  const aJuger = fichiers.map((f) => f.donnees);
  const reponses = lireReponses(audit, aJuger);
  const { regles, absent } = chargerRegles(dossierReferentiel);
  const { version, ...calcul } = calculerVerdicts(aJuger, reponses, regles);
  const resultat = sceller({ version, aJuger: sceauxAJuger(fichiers), ...calcul });
  ecrireJson(join(audit, 'verdicts.json'), resultat);
  const compter = (v) => resultat.verdicts.filter((x) => x.verdict === v).length;
  return {
    fichier: 'verdicts.json', candidats: resultat.verdicts.length,
    ecarts: compter('ecart'), sansEcart: compter('sans-ecart'), aVerifier: compter('a-verifier'), nonRepondus: compter('non-repondu'),
    agents: reponses.map((r) => (r.agent === 'jidoka' ? `jidoka-${r.relit}` : r.agent)).sort(), referentielAbsent: absent,
    regles: resultat.regles.map((r) => `${r.id} : ${r.statut}${r.gravite ? ` (${r.gravite})` : ''}`).slice(0, 20),
  };
}

function principal() {
  verifierNode();
  const { options } = lireArguments();
  if (typeof options.audit !== 'string') {
    process.stderr.write('Usage : node verdicts.mjs --audit <chemin de .audit> [--referentiel <dossier>]\n');
    process.exit(2);
  }
  const audit = resolve(options.audit);
  if (!existsSync(audit)) {
    process.stderr.write(`Erreur : dossier d'audit introuvable : ${options.audit}\n`);
    process.exit(2);
  }
  const referentiel = resolve(typeof options.referentiel === 'string' ? options.referentiel : join(RACINE_PLUGIN, 'referentiel'));
  try {
    process.stdout.write(`${JSON.stringify(executerVerdicts(audit, referentiel), null, 1)}\n`);
  } catch (erreur) {
    const details = erreur.details?.length ? `\n- ${erreur.details.join('\n- ')}` : '';
    process.stderr.write(`Erreur : ${erreur.message}${details}\n`);
    process.stdout.write(`${JSON.stringify({ refus: erreur.message, details: (erreur.details ?? []).slice(0, 12) }, null, 1)}\n`);
    process.exit(1);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();
