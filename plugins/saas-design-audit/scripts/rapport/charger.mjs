// Andon : lecture des fichiers de l'audit et contrôle des sceaux (docs/contrats.md, sections 1 à 9).
// Tous les fichiers sont facultatifs sauf audit.json ; un fichier scellé altéré est refusé.

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { lireJson, sceauValide } from '../lib/commun.mjs';

/** Erreur de refus : le rapport n'est pas produit (code 1). */
export class RefusRapport extends Error {
  constructor(message, details = []) {
    super(message);
    this.details = details;
  }
}

/** Fichiers lus par Andon : clé, chemin relatif à .audit/, scellé ou non. */
export const FICHIERS = Object.freeze([
  { cle: 'pages', chemin: 'web/pages.json', scelle: false },
  { cle: 'portrait', chemin: 'web/portrait.json', scelle: true },
  // Fiabilité propre à la machine (navigateur, système, vues instables, écritures bloquées) : non scellée.
  { cle: 'portraitDiag', chemin: 'web/portrait.diag.json', scelle: false },
  { cle: 'reglesWeb', chemin: 'web/regles.json', scelle: true },
  { cle: 'reglesCode', chemin: 'code/regles.json', scelle: true },
  { cle: 'liens', chemin: 'code/liens.json', scelle: true },
  { cle: 'verdicts', chemin: 'verdicts.json', scelle: true },
]);

/** Blocs scellés d'un fichier : le fichier lui-même et chaque entrée de ses listes de premier niveau. */
function blocsScelles(donnees) {
  const blocs = [];
  if (typeof donnees.sceau === 'string') blocs.push(donnees);
  for (const valeur of Object.values(donnees)) {
    if (Array.isArray(valeur)) blocs.push(...valeur.filter((b) => b && typeof b.sceau === 'string'));
    else if (valeur && typeof valeur === 'object' && typeof valeur.sceau === 'string') blocs.push(valeur);
  }
  return blocs;
}

/**
 * Vrai si le fichier porte au moins un sceau et si tous ses sceaux sont justes.
 * Un sceau de premier niveau couvre tout le fichier ; sinon chaque bloc scellé est vérifié.
 */
export function fichierIntegre(donnees) {
  if (!donnees || typeof donnees !== 'object') return false;
  const blocs = blocsScelles(donnees);
  return blocs.length > 0 && blocs.every(sceauValide);
}

function lireFichier(audit, { chemin, scelle }) {
  const complet = join(audit, chemin);
  if (!existsSync(complet)) return { absent: true };
  const donnees = lireJson(complet);
  if (scelle && !fichierIntegre(donnees)) return { altere: true };
  return { donnees };
}

function lireAJuger(audit) {
  const resultat = { fichiers: [], alteres: [] };
  for (const mode of ['web', 'code']) {
    const dossier = join(audit, mode, 'a-juger');
    if (!existsSync(dossier)) continue;
    for (const nom of readdirSync(dossier).filter((f) => f.endsWith('.json') && !f.endsWith('.diag.json')).sort()) {
      const donnees = lireJson(join(dossier, nom));
      if (sceauValide(donnees)) resultat.fichiers.push({ mode, relatif: `${mode}/a-juger/${nom}`, donnees });
      else resultat.alteres.push(`${mode}/a-juger/${nom}`);
    }
  }
  return resultat;
}

/**
 * Refus si verdicts.json n'a pas été calculé sur les fichiers à juger présents (champ aJuger, {chemin: sceau},
 * inscrit par verdicts.mjs) : une agrégation relancée sans rejuger donnerait des verdicts appliqués à d'autres candidats.
 */
function controlerSceauxVerdicts(verdicts, fichiers) {
  if (!verdicts) return;
  const inscrits = verdicts.aJuger;
  if (!inscrits || typeof inscrits !== 'object' || Array.isArray(inscrits)) {
    throw new RefusRapport('verdicts.json ne dit pas sur quels fichiers à juger il a été calculé : relancez verdicts.mjs, puis Andon.');
  }
  const presents = Object.fromEntries(fichiers.map((f) => [f.relatif, f.donnees.sceau]));
  const chemins = [...new Set([...Object.keys(inscrits), ...Object.keys(presents)])].sort();
  const differents = chemins.filter((c) => inscrits[c] !== presents[c]);
  if (!differents.length) return;
  throw new RefusRapport(
    'Les fichiers à juger ont changé depuis verdicts.json (agrégation ou règles relancées sans rejuger) : relancez les agents sur les fichiers à juger actuels, puis verdicts.mjs, puis Andon.',
    differents,
  );
}

/**
 * Lit tout ce qu'Andon peut utiliser dans un dossier .audit.
 * Renvoie {audit, pages, portrait, portraitDiag, reglesWeb, reglesCode, liens, verdicts, aJuger, manquants}.
 * Lève RefusRapport si audit.json manque ou si un fichier scellé est altéré.
 */
export function chargerAudit(dossierAudit) {
  const cheminAudit = join(dossierAudit, 'audit.json');
  if (!existsSync(cheminAudit)) throw new RefusRapport(`audit.json introuvable dans ${dossierAudit}.`);
  const donnees = { audit: lireJson(cheminAudit), manquants: [] };
  const alteres = [];
  for (const fichier of FICHIERS) {
    const lu = lireFichier(dossierAudit, fichier);
    if (lu.absent) donnees.manquants.push(fichier.chemin);
    if (lu.altere) alteres.push(fichier.chemin);
    donnees[fichier.cle] = lu.donnees ?? null;
  }
  const aJuger = lireAJuger(dossierAudit);
  alteres.push(...aJuger.alteres);
  if (alteres.length) throw new RefusRapport('Fichier altéré (sceau faux) : rapport refusé.', alteres);
  controlerSceauxVerdicts(donnees.verdicts, aJuger.fichiers);
  return { ...donnees, aJuger: aJuger.fichiers };
}
