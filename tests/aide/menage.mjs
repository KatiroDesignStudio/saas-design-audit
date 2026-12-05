// Suppression d'un dossier temporaire de test où Chrome a écrit. Sous Linux, des processus de Chrome
// écrivent encore dans le profil quelques secondes après la fermeture : on réessaie jusqu'à ATTENTE_MAX_MS,
// puis l'erreur remonte (elle n'est jamais avalée).

import { rmSync } from 'node:fs';
import { setTimeout as pause } from 'node:timers/promises';

const ATTENTE_MAX_MS = 15000;
const PAS_MS = 500;
const PASSAGERES = new Set(['ENOTEMPTY', 'EBUSY', 'EPERM']);

export async function supprimerDossier(chemin) {
  const fin = Date.now() + ATTENTE_MAX_MS;
  for (;;) {
    try {
      rmSync(chemin, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      return;
    } catch (erreur) {
      if (!PASSAGERES.has(erreur.code) || Date.now() >= fin) throw erreur;
      await pause(PAS_MS);
    }
  }
}
