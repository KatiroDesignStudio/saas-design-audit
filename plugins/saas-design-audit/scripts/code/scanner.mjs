#!/usr/bin/env node
// saas-design-audit, mode code (Kaizen) : scan du dépôt.
// node scanner.mjs --depot <chemin> --audit <.audit> [--front apps/web] [--primaire #2563EB] [--base-rem 16]
// Sans --primaire, la couleur de l'action principale vient de web/portrait.json (actionPrincipale.fond) s'il existe.
// Écrit code/scan.json et code/index.json (scellés), code/scan.diag.json (durée, non scellé).
// Codes de sortie : 0 fait ; 1 refus relançable (front à choisir, dépôt trop gros) ou erreur ; 2 erreur d'usage.
// Le code du dépôt audité n'est jamais exécuté : tout se lit comme du texte.

import { existsSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { dossierAudit, ecrireJson, lireArguments, verifierNode } from '../lib/commun.mjs';
import { primaireDuPortrait } from '../lib/audit.mjs';
import { analyserDepot } from '../lib/code/analyse-depot.mjs';
import { construireIndexJson, construireScan } from '../lib/code/scan-json.mjs';
import { jsonResume } from '../lib/code/outils.mjs';

function usage(message) {
  process.stderr.write(`Erreur d'usage : ${message}\n`);
  process.stderr.write('Usage : node scanner.mjs --depot <chemin> --audit <.audit> [--front <dossier>] [--primaire #RRGGBB] [--base-rem 16]\n');
  process.exit(2);
}

/** Lit et vérifie les options ; sort en code 2 si elles sont fausses. */
function lireOptions() {
  const { options } = lireArguments();
  if (typeof options.depot !== 'string') usage('--depot est obligatoire.');
  const depot = resolve(options.depot);
  if (!existsSync(depot) || !statSync(depot).isDirectory()) usage(`le dépôt est introuvable : ${options.depot}`);
  const primaire = options.primaire === undefined ? null : String(options.primaire).replace(/^#/, '').toUpperCase();
  if (primaire !== null && !/^[0-9A-F]{6}$/.test(primaire)) usage('--primaire attend une couleur #RRGGBB.');
  const baseRem = options['base-rem'] === undefined ? 16 : Number(options['base-rem']);
  if (!Number.isFinite(baseRem) || baseRem <= 0) usage('--base-rem attend un nombre positif.');
  const front = typeof options.front === 'string' ? options.front.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '') || '.' : null;
  if (front && (front.startsWith('/') || front.split('/').includes('..'))) usage('--front attend un dossier relatif au dépôt.');
  if (front && front !== '.' && !existsSync(join(depot, front))) usage(`le dossier du front est introuvable : ${front}`);
  const audit = dossierAudit(options);
  const duPortrait = primaire ? null : primaireDuPortrait(audit);
  return { depot, audit, front, primaire: primaire ?? duPortrait, sourcePrimaire: primaire ? 'option' : duPortrait ? 'portrait' : null, baseRem };
}

function ecrireRefus(dossierCode, analyse) {
  if (analyse.refus === 'front-requis') ecrireJson(join(dossierCode, 'front-candidats.json'), { version: 1, candidats: analyse.candidats });
  const raison = analyse.refus === 'front-requis'
    ? 'Plusieurs fronts possibles : relancer avec --front <dossier>.'
    : 'Plus de 20 000 fichiers retenus : relancer avec --front <dossier> pour viser le front.';
  process.stdout.write(jsonResume({ statut: 'refus', refus: analyse.refus, raison, candidats: analyse.candidats.slice(0, 20) }));
  process.exit(1);
}

function resume(scan, duree, options) {
  const m = scan.mesures.regles;
  const principale = m['CODE-COUT-COULEUR-PRINCIPALE'].valeur;
  return {
    statut: 'fait',
    pile: { cadriciel: scan.pile.cadriciel, tailwind: scan.pile.tailwind, shadcn: scan.pile.shadcn, generateur: scan.pile.generateur, couverture: scan.pile.couverture },
    fichiers: { comptes: scan.fichiers.comptes, atteints: scan.fichiers.atteints, tests: scan.fichiers.tests },
    couleurPrincipale: { fichiers: principale.fichiers, sites: principale.sites, topologie: principale.topologie },
    primaire: options.primaire ? { couleur: `#${options.primaire}`, source: options.sourcePrimaire } : null,
    alertes: scan.alertes.liste.length,
    git: scan.fichiers.git,
    recopies: m['CODE-COMPOSANTS-RECOPIES'].valeur,
    ecrits: ['code/scan.json', 'code/index.json'],
    dureeMs: duree,
  };
}

function principal() {
  verifierNode();
  const debut = process.hrtime.bigint();
  const options = lireOptions();
  const dossierCode = join(options.audit, 'code');
  const analyse = analyserDepot(options.depot, options);
  if (analyse.refus) ecrireRefus(dossierCode, analyse);
  const parametres = { front: analyse.etat.choix.front, baseRem: options.baseRem, primaire: options.primaire };
  const scan = construireScan(analyse.etat, parametres);
  const index = construireIndexJson(analyse.etat);
  ecrireJson(join(dossierCode, 'scan.json'), scan);
  ecrireJson(join(dossierCode, 'index.json'), index);
  rmSync(join(dossierCode, 'front-candidats.json'), { force: true });
  const duree = Number((process.hrtime.bigint() - debut) / 1000000n);
  ecrireJson(join(dossierCode, 'scan.diag.json'), {
    version: 1, dureeMs: duree, node: process.versions.node, plateforme: process.platform, raisonGit: analyse.etat.raisonGit,
  });
  process.stdout.write(jsonResume(resume(scan, duree, options)));
}

try {
  principal();
} catch (erreur) {
  process.stderr.write(`Erreur : le scan a échoué (${erreur.message}).\n`);
  process.exit(1);
}
