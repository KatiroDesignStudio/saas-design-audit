// saas-design-audit : lecture des lexiques du référentiel (referentiel/lexiques/*.json, forme {version, source,
// entrees}). Le référentiel est la seule source : un lexique de sécurité (liste interdite, bandeaux) absent ou vide
// arrête le script. L'empreinte des lexiques lus entre dans celle du référentiel de regles.json.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fnv1a } from '../lib/commun.mjs';
import { entreeListe } from './garde.mjs';

/** Normalisation de comparaison : minuscules, sans accents, apostrophes et ponctuation remplacées par une espace. */
export const normaliserTexte = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[’'`´]/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Lit tous les lexiques d'un dossier : {nom: contenu}, et leur empreinte. */
export function chargerLexiques(dossierReferentiel) {
  const dossier = join(dossierReferentiel, 'lexiques');
  if (!existsSync(dossier)) return { lexiques: {}, empreinte: fnv1a('') };
  const fichiers = readdirSync(dossier).filter((f) => f.endsWith('.json')).sort();
  const textes = fichiers.map((f) => readFileSync(join(dossier, f), 'utf8'));
  const lexiques = Object.fromEntries(fichiers.map((f, i) => {
    try {
      return [f.replace(/\.json$/, ''), JSON.parse(textes[i])];
    } catch (erreur) {
      throw new Error(`Lexique illisible ${f} : ${erreur.message}`);
    }
  }));
  return { lexiques, empreinte: fnv1a(textes.join('\n')) };
}

/** Entrées d'un lexique (tableau vide s'il manque ou s'il n'a pas la forme attendue). */
export function entrees(lexiques, nom) {
  const brut = lexiques?.[nom];
  if (Array.isArray(brut)) return brut;
  return Array.isArray(brut?.entrees) ? brut.entrees : [];
}

/** Entrées d'une liste dont un script dépend : jamais vide, sinon le script s'arrête (aucune liste de secours). */
function entreesRequises(lexiques, nom, filtre) {
  const lues = entrees(lexiques, nom).filter(filtre);
  if (lues.length === 0) throw new Error(`Lexique ${nom} absent ou vide (referentiel/lexiques/${nom}.json) : le script ne travaille pas sans lui`);
  return lues;
}

const memoire = new Map();

/** Lexiques du référentiel du plugin, lus une fois par processus (scripts sans contexte de lexiques : mode code). */
export function lexiquesDuPlugin(dossierReferentiel) {
  if (!memoire.has(dossierReferentiel)) memoire.set(dossierReferentiel, chargerLexiques(dossierReferentiel).lexiques);
  return memoire.get(dossierReferentiel);
}

/** Polices à chasse fixe et polices d'icônes, hors inventaire typographique : une expression, insensible à la casse. */
export function motifPolicesExclues(lexiques) {
  const motifs = entreesRequises(lexiques, 'polices-exclues', (e) => e.motif).map((e) => String(e.motif).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(motifs.join('|'), 'i');
}

/** Mots d'un lien vers l'aide ou le contact, normalisés (ERG-NAV-AIDE, recours de TXT-ERREUR-GENERIQUE). */
export function motsAide(lexiques) {
  return [...new Set(entreesRequises(lexiques, 'liens-aide', (e) => e.terme).map((e) => normaliserTexte(e.terme)).filter(Boolean))];
}

/**
 * Liste noire d'URL : motifs « interdite » du référentiel.
 * Entrées normalisées {motif, mot, portee} (garde.mjs), sans doublon, dans l'ordre de lecture.
 */
export function listeNoire(lexiques) {
  const lus = entreesRequises(lexiques, 'urls-interdites', (e) => e.type !== 'creation' && e.motif)
    .map((e) => ({ motif: String(e.motif), mot: e.mot === true, portee: e.portee }));
  const parCle = new Map();
  for (const e of lus.map(entreeListe)) {
    const cle = `${e.motif}|${e.mot}|${e.portee}`;
    if (!parCle.has(cle)) parCle.set(cle, Object.freeze(e));
  }
  return [...parCle.values()];
}

/** Motifs d'URL de création (découvertes mais décochées). */
export function motifsCreation(lexiques) {
  const lus = entreesRequises(lexiques, 'urls-interdites', (e) => e.type === 'creation' && e.motif).map((e) => String(e.motif).toLowerCase());
  return [...new Set(lus)];
}

/** Sélecteurs de bandeaux de cookies : [nom, sélecteur], dans l'ordre du référentiel, le générique toujours en dernier. */
export function selecteursBandeaux(lexiques) {
  const lus = entreesRequises(lexiques, 'bandeaux-cookies', (e) => Array.isArray(e.selecteurs) && e.selecteurs.length > 0);
  const paire = (e) => [String(e.outil ?? 'bandeau').toLowerCase(), e.selecteurs.join(', ')];
  return [...lus.filter((e) => !e.generique).map(paire), ...lus.filter((e) => e.generique).map(paire)];
}

/** Textes génériques d'un rôle (bouton, lien, erreur), normalisés : Map texte -> entrée. */
export function generiques(lexiques, role) {
  return new Map(entrees(lexiques, 'generiques').filter((e) => e.role === role && e.texte).map((e) => [normaliserTexte(e.texte), e]));
}

/** Termes d'un lexique de mots ({terme, type}), normalisés, filtrés par type si demandé. */
export function termes(lexiques, nom, type = null) {
  return entrees(lexiques, nom).filter((e) => e.terme && (!type || e.type === type)).map((e) => normaliserTexte(e.terme)).filter(Boolean);
}

/** Groupes de synonymes (français et anglais) : [{id, membres normalisés, theme, distinctPossible}]. */
export function synonymes(lexiques) {
  return ['synonymes-fr', 'synonymes-en'].flatMap((nom) => entrees(lexiques, nom))
    .filter((e) => Array.isArray(e.membres) && e.membres.length > 1)
    .map((e) => ({ id: e.id ?? e.membres[0], membres: e.membres.map(normaliserTexte), theme: e.theme ?? null, distinctPossible: Boolean(e.distinctPossible) }));
}


/** Mots d'une action destructrice (supprimer, résilier, delete…), normalisés : la seule définition du plugin. */
export function motsDestructeurs(lexiques) {
  return [...new Set(entreesRequises(lexiques, 'actions-destructrices', (e) => e.terme).map((e) => normaliserTexte(e.terme)).filter(Boolean))];
}

/** Lexique des verbes : infinitifs, impératifs (2p, 2s) et exceptions par terminaison. */
export function verbes(lexiques) {
  const liste = entrees(lexiques, 'verbes-fr');
  const ensemble = (f) => new Set(liste.map(f).filter(Boolean).map(normaliserTexte));
  return {
    infinitifs: ensemble((e) => (['verbe', 'pronominal'].includes(e.type) ? e.infinitif : null)),
    imp2p: ensemble((e) => e.imp2p), imp2s: ensemble((e) => e.imp2s),
    exceptions: ensemble((e) => (String(e.type).startsWith('exception') ? e.mot : null)),
  };
}

/** Icônes conventionnelles : réponses possibles de la grille (dans l'ordre du lexique). */
export function icones(lexiques) {
  return entrees(lexiques, 'icones-conventionnelles').filter((e) => e.reponse);
}
