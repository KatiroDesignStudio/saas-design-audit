// saas-design-audit : lectures partagées des fichiers d'entrée de .audit/ (audit.json, web/pages.json,
// web/portrait.json, fichiers à juger). Une seule façon de lire, de filtrer et de trier, pour tous les scripts et le filtre.

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { lireJson, sceauValide } from './commun.mjs';

/** audit.json du dossier, ou {} s'il n'existe pas encore. */
export function lireAudit(dossier) {
  const chemin = join(dossier, 'audit.json');
  return existsSync(chemin) ? lireJson(chemin) : {};
}

/** Pages retenues d'un contenu de pages.json (filtrées par identifiants si demandé), triées par identifiant. */
export function pagesRetenues(pagesJson, filtre = null) {
  return (pagesJson?.pages ?? []).filter((p) => p.retenue !== false && (!filtre || filtre.includes(p.id)))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Fond de l'action principale relevé par l'audit web (web/portrait.json scellé), en RRGGBB, ou null. */
export function primaireDuPortrait(dossier) {
  const chemin = join(dossier, 'web', 'portrait.json');
  if (!existsSync(chemin)) return null;
  const portrait = lireJson(chemin);
  const fond = sceauValide(portrait) ? portrait.actionPrincipale?.fond : null;
  return typeof fond === 'string' && /^#[0-9A-F]{6}$/i.test(fond) ? fond.slice(1).toUpperCase() : null;
}

/** Fichiers à juger des deux modes, dans l'ordre (web puis code, noms triés) : [{nom, chemin, relatif, donnees}]. */
export function lireAJuger(dossier) {
  return ['web', 'code'].flatMap((mode) => {
    const sous = join(dossier, mode, 'a-juger');
    if (!existsSync(sous)) return [];
    return readdirSync(sous).filter((f) => f.endsWith('.json') && !f.endsWith('.diag.json')).sort()
      .map((nom) => ({ nom, chemin: join(sous, nom), relatif: `${mode}/a-juger/${nom}`, donnees: lireJson(join(sous, nom)) }));
  });
}
