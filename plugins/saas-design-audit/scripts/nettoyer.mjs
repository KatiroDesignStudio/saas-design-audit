#!/usr/bin/env node
// saas-design-audit : ménage de fin d'audit, sur accord de l'utilisateur. Supprime le profil du navigateur
// (.audit/navigateur/, cookies de la session de test compris) et les captures brutes (.audit/web/brut/),
// rien d'autre : le rapport et les fichiers scellés restent.
//
// Usage : node nettoyer.mjs --audit .audit
// Sortie : résumé JSON {supprimes, absents}. Codes : 0 fait, 1 erreur, 2 erreur d'usage.

import { existsSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dossierAudit, erreurUsage, lireArguments, terminer, verifierNode } from './lib/commun.mjs';

export const A_SUPPRIMER = Object.freeze(['navigateur', 'web/brut']);

/** Supprime le profil du navigateur et les captures brutes d'un dossier .audit/. */
export function nettoyer(dossier) {
  if (!existsSync(join(dossier, 'audit.json'))) throw erreurUsage(`${dossier} n'est pas un dossier d'audit (audit.json absent).`);
  const supprimes = [];
  const absents = [];
  for (const relatif of A_SUPPRIMER) {
    const chemin = join(dossier, relatif);
    if (!existsSync(chemin)) {
      absents.push(relatif);
      continue;
    }
    rmSync(chemin, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    supprimes.push(relatif);
  }
  return { supprimes, absents };
}

function principal() {
  verifierNode();
  const { options } = lireArguments();
  try {
    process.stdout.write(`${JSON.stringify(nettoyer(dossierAudit(options)), null, 1)}\n`);
  } catch (erreur) {
    terminer(erreur);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();
