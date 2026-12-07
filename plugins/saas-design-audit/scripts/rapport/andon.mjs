#!/usr/bin/env node
// saas-design-audit : Andon (行灯), le rapport HTML (docs/table-ronde.md, D2, D3, D4, D9).
// Lit les fichiers de .audit/, vérifie les sceaux, écrit un seul fichier HTML autonome
// rapport-audit-{hôte}.html dans le dossier qui contient .audit/, et imprime un résumé JSON.
//
// Usage : node andon.mjs --audit <chemin de .audit> [--referentiel <dossier>]
// Codes : 0 fait, 1 refus ou erreur (résumé {"erreur": …} sur la sortie standard, sans trace de pile),
// 2 erreur d'usage (dossier ou audit.json introuvable).

import { existsSync, writeFileSync, renameSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RACINE_PLUGIN, lireArguments, verifierNode } from '../lib/commun.mjs';
import { RefusRapport, chargerAudit } from './charger.mjs';
import { BUDGET } from './images.mjs';
import { construireModele } from './modele.mjs';
import { rendreRapport } from './rendu.mjs';
import { chargerTextesEtRegles } from './textes.mjs';

const LIGNES_MAX = 40;

/** Nom du fichier du rapport, à partir de l'identifiant du site (hôte, ou nom du produit sans site). */
export function nomRapport(identifiant) {
  return `rapport-audit-${identifiant}.html`;
}

/**
 * Résumé pour Genchi et Kaizen, 40 lignes au plus : chemin, chiffres de la présentation (presentation.mjs),
 * comptes par gravité, 3 constats à traiter en premier. Les skills reprennent ces champs tels quels.
 */
export function resumer(m, rendu, chemin) {
  const premiers = m.premiers3.map((c) => ({
    id: c.id, gravite: c.gravite, titre: c.titre, pages: c.portee.pages, occurrences: c.portee.occurrences,
  }));
  const p = m.presentation;
  const champs = {
    rapport: chemin, octets: Buffer.byteLength(rendu.html), images: rendu.images.emises, imagesLimitees: rendu.limite,
    perimetre: p.perimetre, portrait: p.portrait, vuesInstables: p.vuesInstables, ecrituresBloquees: p.ecrituresBloquees,
    comptes: m.comptes, premiers, sansCode: Boolean(p.perimetre && !m.code),
    comptesCode: m.code ? m.comptesCode : null, pile: p.pile, couts: p.couts, partReliee: p.partReliee,
    recopiesConfirmees: p.recopiesConfirmees, causesRetrouvees: p.causesRetrouvees, alertes: p.alertes,
    manquants: m.nonVerifie.manquants, reglesInconnues: m.inconnues.slice(0, 10),
    textesAbsents: m.textes.absents().slice(0, 10),
    signature: m.textes.t(m.code ? 'signature.code' : 'signature.web'),
  };
  const lignes = Object.entries(champs).map(([cle, valeur]) => (cle === 'premiers'
    ? ` "premiers": [\n${valeur.map((p) => `  ${JSON.stringify(p)}`).join(',\n')}\n ]`
    : ` ${JSON.stringify(cle)}: ${JSON.stringify(valeur)}`));
  return `{\n${lignes.join(',\n')}\n}`.split('\n').slice(0, LIGNES_MAX).join('\n');
}

/**
 * Produit le rapport : renvoie {chemin, html, modele, rendu, resume}. N'écrit le fichier que si ecrire vaut vrai.
 * Lève RefusRapport si audit.json manque ou si un sceau est faux.
 */
export function produireRapport({ audit, referentiel = join(RACINE_PLUGIN, 'referentiel'), budget = BUDGET, ecrire = true }) {
  const dossierAudit = resolve(audit);
  const donnees = chargerAudit(dossierAudit);
  const m = construireModele(donnees, chargerTextesEtRegles(resolve(referentiel)));
  const rendu = rendreRapport(m, dossierAudit, budget);
  const chemin = join(dirname(dossierAudit), nomRapport(m.site.hote));
  if (ecrire) {
    const temporaire = `${chemin}.tmp-${process.pid}`;
    writeFileSync(temporaire, rendu.html, 'utf8');
    renameSync(temporaire, chemin);
  }
  return { chemin, html: rendu.html, modele: m, rendu, resume: resumer(m, rendu, chemin) };
}

function principal() {
  verifierNode();
  const { options } = lireArguments();
  if (typeof options.audit !== 'string') {
    process.stderr.write('Usage : node andon.mjs --audit <chemin de .audit> [--referentiel <dossier>]\n');
    process.exit(2);
  }
  if (!existsSync(resolve(options.audit, 'audit.json'))) {
    process.stderr.write(`Erreur : audit.json introuvable dans ${options.audit}.\n`);
    process.exit(2);
  }
  try {
    const referentiel = typeof options.referentiel === 'string' ? options.referentiel : undefined;
    process.stdout.write(`${produireRapport({ audit: options.audit, referentiel }).resume}\n`);
  } catch (erreur) {
    sortirEnErreur(erreur);
  }
}

/**
 * Toute erreur sort en JSON lisible sur la sortie standard, code 1, sans trace de pile : {"erreur": …}, et
 * pour un refus la liste des fichiers en cause.
 */
function sortirEnErreur(erreur) {
  const refus = erreur instanceof RefusRapport;
  const message = refus ? erreur.message : `le rapport n'a pas pu être produit (${erreur?.message ?? String(erreur)}).`;
  const fichiers = refus ? erreur.details.slice(0, 20) : [];
  const details = fichiers.length ? `\n- ${fichiers.join('\n- ')}` : '';
  process.stderr.write(`Erreur : ${message}${details}\n`);
  process.stdout.write(`${JSON.stringify({ erreur: message, ...(fichiers.length ? { fichiers } : {}) }, null, 1)}\n`);
  process.exit(1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();
