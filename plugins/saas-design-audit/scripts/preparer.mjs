#!/usr/bin/env node
// saas-design-audit : écrit .audit/audit.json à partir des réponses de l'utilisateur (docs/contrats.md, section 3).
// La date, la version du plugin et le format viennent du script, jamais du modèle. Un audit.json existant est
// complété : seules les options données changent (l'audit du code ajoute --depot à un audit web).
// Si le dossier de l'audit est un dépôt git, ajoute .audit/ et rapport-audit-*.html à son .gitignore.
//
// Usage : node preparer.mjs --audit .audit (--url <adresse> | --sans-site) --nom <produit>
//   [--connexion aucune|compte-test] [--compte neuf|donnees|inconnu] [--produit b2b|grand-public|interne|site-et-app]
//   [--public non|oui|en-partie] [--langue fr-FR] [--pages choisir|tout|liste] [--rapide]
//   [--noms-propres "Nom1,Nom2"] [--exclure "/chemin1,/chemin2"] [--depot <chemin>] [--front <dossier>]
//   [--vues desktop,mobile,reflow] (par défaut les trois ; mobile,reflow pour un site sur téléphone, mobile pour une
//   application native) [--plateforme web|native] (native : application mobile native ou sa maquette web)
// Sortie : résumé JSON (fichier écrit, nom du rapport, état du .gitignore). Codes : 0 fait, 2 erreur d'usage.

import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dossierAudit, ecrireJson, erreurUsage, lireArguments, terminer, verifierNode, versionPlugin } from './lib/commun.mjs';
import { PLATEFORME_PAR_DEFAUT, lireAudit, vuesDeLAudit } from './lib/audit.mjs';
import { controlerAudit } from './lib/formats.mjs';
import { identifiantSite } from './rapport/modele.mjs';
import { nomRapport } from './rapport/andon.mjs';

const LIGNES_GITIGNORE = Object.freeze(['.audit/', 'rapport-audit-*.html']);
const DEFAUTS = Object.freeze({
  connexion: 'aucune', compteTest: null, typeProduit: 'b2b', publicDeveloppeur: 'non', plateforme: PLATEFORME_PAR_DEFAUT, langue: 'fr-FR',
  pages: { mode: 'choisir', liste: [], exclusions: [] }, nomsPropres: [], rapide: false, depot: { chemin: null, front: null },
});

/** Date du jour, AAAA-MM-JJ, à l'heure locale. */
export function dateDuJour(maintenant = new Date()) {
  const deux = (n) => String(n).padStart(2, '0');
  return `${maintenant.getFullYear()}-${deux(maintenant.getMonth() + 1)}-${deux(maintenant.getDate())}`;
}

const liste = (texte) => String(texte).split(',').map((x) => x.trim()).filter(Boolean);

/** Site d'après les options : --sans-site pour le code seul, sinon --url ; le nom par défaut est l'hôte. */
function site(options, existant) {
  if (options['sans-site']) return { url: null, nom: options.nom ?? existant?.nom };
  const url = typeof options.url === 'string' ? options.url : existant?.url ?? null;
  const hote = url ? (() => { try { return new URL(url).hostname; } catch { return null; } })() : null;
  return { url, nom: options.nom ?? existant?.nom ?? hote };
}

/** audit.json complet : l'existant, puis les défauts manquants, puis les options données. */
export function composerAudit(options, existant = {}, { date = dateDuJour(), plugin = versionPlugin() } = {}) {
  const base = { ...DEFAUTS, ...existant };
  const ajouteSite = typeof options.url === 'string' && base.pages.mode === 'aucune';
  const pagesMode = options['sans-site'] ? 'aucune' : options.pages ?? (ajouteSite ? DEFAUTS.pages.mode : base.pages.mode);
  const connexion = options.connexion ?? base.connexion;
  const leSite = site(options, existant.site);
  const nomsPropres = options['noms-propres'] ? liste(options['noms-propres']) : base.nomsPropres;
  return {
    version: 1, plugin, date: existant.date ?? date,
    site: leSite,
    connexion,
    compteTest: connexion === 'compte-test' ? options.compte ?? base.compteTest ?? 'inconnu' : null,
    typeProduit: options.produit ?? base.typeProduit,
    publicDeveloppeur: options.public ?? base.publicDeveloppeur,
    plateforme: options.plateforme ?? base.plateforme,
    langue: options.langue ?? base.langue,
    pages: { ...base.pages, mode: pagesMode, ...(options.exclure ? { exclusions: liste(options.exclure) } : {}) },
    nomsPropres: nomsPropres.length || !leSite.nom ? nomsPropres : [leSite.nom],
    rapide: options.rapide === undefined ? base.rapide : options.rapide === true || options.rapide === 'true',
    depot: {
      chemin: typeof options.depot === 'string' ? resolve(options.depot) : base.depot.chemin,
      front: typeof options.front === 'string' ? options.front : base.depot.front,
    },
    ...(typeof options.vues === 'string' ? { vues: liste(options.vues) } : existant.vues ? { vues: existant.vues } : {}),
  };
}

/** Ajoute au .gitignore du dossier de l'audit les lignes manquantes, s'il est un dépôt git. */
export function completerGitignore(dossierProjet) {
  if (!existsSync(join(dossierProjet, '.git'))) return 'sans-depot';
  const chemin = join(dossierProjet, '.gitignore');
  const present = existsSync(chemin) ? readFileSync(chemin, 'utf8') : '';
  const lignes = new Set(present.split(/\r?\n/).map((l) => l.trim()));
  const manquantes = LIGNES_GITIGNORE.filter((l) => !lignes.has(l));
  if (manquantes.length === 0) return 'deja';
  const debut = present && !present.endsWith('\n') ? '\n' : '';
  appendFileSync(chemin, `${debut}${manquantes.join('\n')}\n`, 'utf8');
  return 'complete';
}

/** Prépare le dossier : écrit audit.json et complète le .gitignore. Renvoie le résumé. */
export function preparer(dossier, options, contexte = {}) {
  if (!options['sans-site'] && typeof options.url !== 'string' && !lireAudit(dossier).site?.url) {
    throw erreurUsage('--url <adresse> attendu (ou --sans-site pour un audit du code seul).');
  }
  const audit = composerAudit(options, lireAudit(dossier), contexte);
  const erreur = controlerAudit(JSON.stringify(audit));
  if (erreur) throw erreurUsage(erreur);
  mkdirSync(dossier, { recursive: true });
  ecrireJson(join(dossier, 'audit.json'), audit);
  return {
    ecrit: 'audit.json', site: audit.site, pages: audit.pages.mode, vues: vuesDeLAudit(audit), plateforme: audit.plateforme, connexion: audit.connexion,
    rapport: nomRapport(identifiantSite(audit.site)), gitignore: completerGitignore(dirname(dossier)),
  };
}

function principal() {
  verifierNode();
  const { options } = lireArguments();
  try {
    process.stdout.write(`${JSON.stringify(preparer(dossierAudit(options), options), null, 1)}\n`);
  } catch (erreur) {
    terminer(erreur);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();
