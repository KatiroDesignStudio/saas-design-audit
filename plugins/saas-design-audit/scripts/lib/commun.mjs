// saas-design-audit : fonctions partagées par tous les scripts Node du plugin.
// Aucune dépendance : Node 22.2 et plus (crc32 de node:zlib).

import { mkdirSync, readFileSync, renameSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Version minimale de Node : 22.2, première à fournir crc32 dans node:zlib. */
export const VERSION_NODE_MIN = '22.2';

/** Dossier racine du plugin (celui qui contient scripts/, referentiel/, skills/). */
export const RACINE_PLUGIN = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Vrai si la version (« 22.11.0 ») atteint le minimum (« 22.2 »), en comparant majeure puis mineure. */
export function versionSuffisante(version, minimum = VERSION_NODE_MIN) {
  const [majeure, mineure] = String(version).split('.').map((x) => Number.parseInt(x, 10) || 0);
  const [majMin, minMin] = String(minimum).split('.').map((x) => Number.parseInt(x, 10) || 0);
  return majeure > majMin || (majeure === majMin && mineure >= minMin);
}

/** Arrête le script avec un message clair si Node est trop ancien. */
export function verifierNode() {
  if (!versionSuffisante(process.versions.node)) {
    sortirEnErreur(`Node ${VERSION_NODE_MIN} ou plus est nécessaire (version trouvée : ${process.versions.node}).`);
  }
}

/** JSON canonique : clés triées à tous les niveaux, sans espace. Sert au sceau. */
export function jsonCanonique(valeur) {
  return JSON.stringify(trierCles(valeur));
}

function trierCles(valeur) {
  if (Array.isArray(valeur)) return valeur.map(trierCles);
  if (valeur && typeof valeur === 'object') {
    return Object.fromEntries(Object.keys(valeur).sort().map((cle) => [cle, trierCles(valeur[cle])]));
  }
  return valeur;
}

/** Empreinte FNV-1a 32 bits, en hexadécimal sur 8 caractères. */
export function fnv1a(texte) {
  let h = 0x811c9dc5;
  for (let i = 0; i < texte.length; i += 1) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** Sceau d'un bloc de mesures : empreinte de son JSON canonique, sans le champ sceau. */
export function sceller(bloc) {
  const { sceau: _ancien, ...reste } = bloc;
  return { ...reste, sceau: fnv1a(jsonCanonique(reste)) };
}

/** Vrai si le sceau du bloc correspond à son contenu. */
export function sceauValide(bloc) {
  if (!bloc || typeof bloc.sceau !== 'string') return false;
  return sceller(bloc).sceau === bloc.sceau;
}

/** Arrondi stable (évite -0 et les écarts de virgule flottante dans les sorties). */
export function arrondir(nombre, decimales = 2) {
  const facteur = 10 ** decimales;
  const r = Math.round((nombre + Number.EPSILON) * facteur) / facteur;
  return Object.is(r, -0) ? 0 : r;
}

/** Histogramme trié par clé : {valeur: occurrences}. */
export function histogramme(valeurs) {
  const compte = new Map();
  for (const v of valeurs) compte.set(String(v), (compte.get(String(v)) ?? 0) + 1);
  return Object.fromEntries([...compte.keys()].sort(comparerCles).map((cle) => [cle, compte.get(cle)]));
}

/** Tri des clés : numérique si les deux le sont, sinon alphabétique stable. */
export function comparerCles(a, b) {
  const na = Number.parseFloat(a);
  const nb = Number.parseFloat(b);
  const deuxNombres = String(na) === String(a).replace(/px$/, '') && String(nb) === String(b).replace(/px$/, '');
  if (deuxNombres && na !== nb) return na - nb;
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Lit un fichier JSON ; message clair s'il manque ou s'il est invalide. */
export function lireJson(chemin) {
  if (!existsSync(chemin)) throw new Error(`Fichier introuvable : ${chemin}`);
  try {
    return JSON.parse(readFileSync(chemin, 'utf8'));
  } catch (erreur) {
    throw new Error(`JSON invalide dans ${chemin} : ${erreur.message}`);
  }
}

/** Écrit un JSON lisible, de façon atomique (fichier temporaire puis renommage). */
export function ecrireJson(chemin, valeur) {
  mkdirSync(dirname(chemin), { recursive: true });
  const temporaire = `${chemin}.tmp-${process.pid}`;
  writeFileSync(temporaire, `${JSON.stringify(valeur, null, 2)}\n`, 'utf8');
  renameSync(temporaire, chemin);
}

/** Lit un fichier du référentiel du plugin (referentiel/{nom}.json). */
export function lireReferentiel(nom) {
  return lireJson(join(RACINE_PLUGIN, 'referentiel', `${nom}.json`));
}

/** Version du plugin, lue dans plugin.json. */
export function versionPlugin() {
  return lireJson(join(RACINE_PLUGIN, '.claude-plugin', 'plugin.json')).version;
}

/**
 * Arguments de ligne de commande : `--cle valeur`, `--drapeau`, et le reste en positionnel.
 * Renvoie {options, positionnels}.
 */
export function lireArguments(argv = process.argv.slice(2)) {
  const options = {};
  const positionnels = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) {
      positionnels.push(arg);
      continue;
    }
    const [cle, valeurEgal] = arg.slice(2).split(/=(.*)/s);
    if (valeurEgal !== undefined) {
      options[cle] = valeurEgal;
    } else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) {
      options[cle] = argv[i + 1];
      i += 1;
    } else {
      options[cle] = true;
    }
  }
  return { options, positionnels };
}

/** Écrit un message d'erreur lisible et arrête le script (code 1). */
export function sortirEnErreur(message) {
  process.stderr.write(`Erreur : ${message}\n`);
  process.exit(1);
}

/** Écrit un message d'erreur d'usage (option absente ou invalide) et arrête le script (code 2). */
export function sortirEnUsage(message) {
  process.stderr.write(`Erreur : ${message}\n`);
  process.exit(2);
}

/** Erreur d'usage à lever : le script qui l'attrape sort en code 2 (voir terminer). */
export function erreurUsage(message) {
  return Object.assign(new Error(message), { usage: true });
}

/** Arrête le script sur une erreur attrapée : code 2 si c'est une erreur d'usage, 1 sinon. */
export function terminer(erreur) {
  if (erreur?.usage) sortirEnUsage(erreur.message);
  sortirEnErreur(erreur?.message ?? String(erreur));
}

/** Dossier .audit/ du dossier de l'audit (par défaut, le dossier courant). */
export function dossierAudit(options = {}) {
  return resolve(options.audit ?? '.audit');
}
