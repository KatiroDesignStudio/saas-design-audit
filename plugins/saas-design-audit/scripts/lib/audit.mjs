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

/**
 * Plateforme du produit audité : `web` (site ou application web, sur ordinateur ou téléphone), ou `native`
 * (application mobile native, ou sa maquette web). Absente d'un audit.json ancien : `web`.
 */
export const PLATEFORMES = Object.freeze(['web', 'native']);
export const PLATEFORME_PAR_DEFAUT = 'web';

/** Vues que l'audit sait collecter, dans l'ordre des mesures : bureau 1440 px, mobile 390 px, reflow 320 px. */
export const VUES_AUDIT = Object.freeze(['desktop', 'mobile', 'reflow']);

/** Vues demandées par audit.json (`vues`, option --vues de preparer.mjs), dans l'ordre de VUES_AUDIT ; toutes par défaut. */
export function vuesDeLAudit(audit) {
  const demandees = Array.isArray(audit?.vues) ? audit.vues : [];
  return demandees.length ? VUES_AUDIT.filter((v) => demandees.includes(v)) : [...VUES_AUDIT];
}

/**
 * Vue de référence des règles mesurées sur une seule vue (formulaires, navigation, clavier, hiérarchie du regard…) :
 * le bureau s'il est collecté, sinon le mobile (audit d'une application mobile).
 */
export function vueReference(vues) {
  return vues.includes('desktop') ? 'desktop' : 'mobile';
}

/** Pages retenues d'un contenu de pages.json (filtrées par identifiants si demandé), triées par identifiant. */
export function pagesRetenues(pagesJson, filtre = null) {
  return (pagesJson?.pages ?? []).filter((p) => p.retenue !== false && (!filtre || filtre.includes(p.id)))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/**
 * Page détaillée : auditée règle par règle. Une page retenue avec detail à false sert seulement aux règles de
 * cohérence entre écrans. Sans drapeau (pages.json d'avant la v0.5), toute page retenue est détaillée.
 */
export const estDetaillee = (p) => p.retenue !== false && p.detail !== false;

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
