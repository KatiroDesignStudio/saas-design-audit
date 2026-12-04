// saas-design-audit : lecture des lexiques du référentiel (referentiel/lexiques/*.json, forme {version, source,
// entrees}), avec repli sur des listes par défaut quand un lexique manque. L'empreinte des lexiques lus entre dans
// celle du référentiel de regles.json.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fnv1a } from '../lib/commun.mjs';
import { LISTE_NOIRE_DEFAUT, MOTIFS_CREATION, entreeListe } from './garde.mjs';

/** Sélecteurs de bandeaux de cookies : [nom, sélecteur], dans l'ordre de recherche ; le générique toujours en dernier. */
export const BANDEAU_GENERIQUE = Object.freeze(['generique', '[aria-label*="cookie" i], [id*="cookie-banner" i], [class*="cookie-banner" i], [id*="cookie-consent" i], [class*="cookie-consent" i]']);
export const BANDEAUX_DEFAUT = Object.freeze([
  ['onetrust', '#onetrust-banner-sdk, #onetrust-consent-sdk'], ['didomi', '#didomi-host, #didomi-popup'],
  ['axeptio', '#axeptio_overlay, #axeptio_main_button'], ['cookiebot', '#CybotCookiebotDialog'],
  ['tarteaucitron', '#tarteaucitronRoot, #tarteaucitronAlertBig'], ['usercentrics', '#usercentrics-root'],
]);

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

/**
 * Liste noire d'URL : motifs « interdite » du référentiel ajoutés à la liste par défaut.
 * Entrées normalisées {motif, mot, portee} (garde.mjs), sans doublon, dans l'ordre de lecture.
 */
export function listeNoire(lexiques) {
  const lus = entrees(lexiques, 'urls-interdites').filter((e) => e.type !== 'creation' && e.motif)
    .map((e) => ({ motif: String(e.motif), mot: e.mot === true, portee: e.portee }));
  const parCle = new Map();
  for (const e of [...LISTE_NOIRE_DEFAUT, ...lus].map(entreeListe)) {
    const cle = `${e.motif}|${e.mot}|${e.portee}`;
    if (!parCle.has(cle)) parCle.set(cle, Object.freeze(e));
  }
  return [...parCle.values()];
}

/** Motifs d'URL de création (découvertes mais décochées). */
export function motifsCreation(lexiques) {
  const lus = entrees(lexiques, 'urls-interdites').filter((e) => e.type === 'creation' && e.motif).map((e) => String(e.motif).toLowerCase());
  return [...new Set([...MOTIFS_CREATION, ...lus])];
}

/** Sélecteurs de bandeaux : ceux du référentiel (ou la liste par défaut), puis le générique. */
export function selecteursBandeaux(lexiques) {
  const lus = entrees(lexiques, 'bandeaux-cookies').filter((e) => Array.isArray(e.selecteurs) && e.selecteurs.length)
    .map((e) => [String(e.outil ?? 'bandeau').toLowerCase(), e.selecteurs.join(', ')]);
  return [...(lus.length ? lus : BANDEAUX_DEFAUT.map((p) => [...p])), [...BANDEAU_GENERIQUE]];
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

/** Membres d'un thème du lexique des synonymes (« suppression »…), normalisés. */
export function themeSynonymes(lexiques, theme) {
  return [...new Set(synonymes(lexiques).filter((g) => g.theme === theme).flatMap((g) => g.membres))];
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
