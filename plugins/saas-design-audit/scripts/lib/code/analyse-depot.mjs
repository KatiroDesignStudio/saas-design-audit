// saas-design-audit, mode code : analyse complète d'un dépôt, sans rien écrire.
// Parcours, pile, extraction, faits, graphe, inventaire, composants, coûts, alertes, mesures.
// Le code du dépôt n'est jamais exécuté ; seul `git ls-files` est lancé, pour l'alerte .env.

import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fnv1a } from '../commun.mjs';
import { alertesEnv, alertesRls, alertesSecrets, masquerSecrets } from './alertes.mjs';
import { composantsDivers, composantsRecopies } from './composants.mjs';
import { fusionnerRoles, lireConfigTailwind, rolesDepuisConfig, rolesDepuisTheme } from './config-tailwind.mjs';
import { coutArrondiBoutons, coutCouleurPrincipale, coutFocus, coutModeSombre, coutPolice } from './couts.mjs';
import { choisirRacines, lireEspaces, lirePaquet, tablePaquets } from './espaces.mjs';
import { extraire } from './extraction.mjs';
import { faitsDuFichier } from './faits.mjs';
import { gitignoreRacine, normaliserFinsDeLigne, parcourir, TAILLE_MAX } from './parcours.mjs';
import { ignoreLesEnv } from './gitignore.mjs';
import { construireGraphe, lireAlias } from './graphe.mjs';
import { inventaire } from './inventaire.mjs';
import { detecterPile } from './pile.mjs';
import { debutsDeLigne, raccourcir, texteLigne } from './outils.mjs';
import { contexteTailwind, palette } from './tailwind.mjs';

const LIGNES_EXTRAIT_MAX = 60;

/**
 * État de git et fichiers suivis. etat : "ok" (liste lue), "absent" (pas de dossier .git à la racine),
 * "indisponible" (git non installé ou en échec ; la raison va dans scan.diag.json, jamais dans un fichier scellé).
 */
export function fichiersGit(depot) {
  if (!existsSync(join(depot, '.git'))) return { etat: 'absent', fichiers: null, raison: null };
  try {
    const sortie = execFileSync('git', ['-c', 'core.fsmonitor=false', '-C', depot, 'ls-files', '-z'], {
      encoding: 'utf8', timeout: 20000, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
    });
    return { etat: 'ok', fichiers: sortie.split('\0').filter(Boolean).sort(), raison: null };
  } catch (erreur) {
    const raison = erreur.code === 'ENOENT' ? 'git non installé' : `git ls-files en échec (${erreur.status ?? erreur.code ?? 'inconnu'})`;
    return { etat: 'indisponible', fichiers: null, raison };
  }
}

/** Vrai si le chemin est un fichier régulier (pas un lien symbolique) qui reste dans le dépôt. */
function fichierRegulierDans(depot, relatif) {
  const absolu = join(depot, relatif);
  try {
    const infos = lstatSync(absolu);
    if (!infos.isFile() || infos.size > TAILLE_MAX) return false;
    const racine = realpathSync(depot);
    return realpathSync(absolu).startsWith(`${racine}${sep}`);
  } catch {
    return false;
  }
}

/**
 * Ajoute les .env suivis par git que le parcours n'a pas lus (exclus par .gitignore après coup).
 * Fichiers réguliers seulement : un lien symbolique n'est jamais suivi.
 */
function envSuivis(depot, git, lus) {
  if (!git) return [];
  const dejaLus = new Set(lus.map((f) => f.chemin));
  return git.filter((c) => /(^|\/)\.env[^/]*$/.test(c) && !/\.(example|sample|template)$/.test(c) && !dejaLus.has(c) && fichierRegulierDans(depot, c))
    .map((c) => ({ chemin: c, sorte: 'env', taille: 0, contenu: normaliserFinsDeLigne(readFileSync(join(depot, c), 'utf8')) }));
}

function lirePaquets(depot, racines, front) {
  const dossiers = [...new Set(['.', front, ...racines])];
  return dossiers.map((d) => ({ chemin: d === '.' ? 'package.json' : `${d}/package.json`, contenu: lirePaquet(depot, d) }))
    .filter((p) => p.contenu);
}

function configTailwind(fichiers, front) {
  const configs = fichiers.filter((f) => /(^|\/)tailwind\.config\.[mc]?[jt]s$/.test(f.chemin));
  const choisie = configs.find((f) => f.chemin.startsWith(front === '.' ? '' : `${front}/`)) ?? configs[0];
  return choisie ? { chemin: choisie.chemin, contenu: choisie.contenu, lu: lireConfigTailwind(choisie.contenu) } : null;
}

/** Contexte Tailwind : rôles de la config (v3) et des blocs @theme (v4). */
function preparerTailwind(pile, config, extractions, baseRem) {
  if (!pile.tailwind) return { tw: null, roles: rolesDepuisTheme([], new Map()) };
  const theme = extractions.flatMap((e) => e.brut.declarations.filter((d) => d.bloc?.theme && d.propriete.startsWith('--'))
    .map((d) => ({ nom: d.propriete, valeur: d.valeur, theme: true })));
  const roles = fusionnerRoles(config ? rolesDepuisConfig(config.lu) : rolesDepuisTheme([], new Map()), rolesDepuisTheme(theme, palette(pile.tailwind).couleursMap));
  return { tw: contexteTailwind(pile.tailwind, roles, baseRem), roles };
}

/**
 * Fonction d'extrait (ligne d'un fichier, 80 caractères, secrets masqués). Le fichier est masqué en entier
 * avant d'en couper une ligne : le corps d'une clé PEM n'est reconnaissable qu'avec son en-tête.
 */
function fabriquerExtrait(fichiers) {
  const parChemin = new Map(fichiers.map((f) => [f.chemin, f]));
  const masques = new Map();
  return (chemin, ligne) => {
    const f = parChemin.get(chemin);
    if (!f) return '';
    if (!masques.has(chemin)) {
      const contenu = masquerSecrets(f.contenu);
      masques.set(chemin, { contenu, debuts: debutsDeLigne(contenu) });
    }
    const m = masques.get(chemin);
    return raccourcir(texteLigne(m.contenu, m.debuts, ligne));
  };
}

/** Extrait de 60 lignes au plus pour un candidat à juger, secrets masqués (fichier masqué en entier). */
export function extraitLignes(fichiers, chemin, debut, fin) {
  const f = fichiers.find((x) => x.chemin === chemin);
  if (!f) return { fichier: chemin, lignes: `${debut}-${fin}`, extrait: '' };
  const derniere = Math.min(fin, debut + LIGNES_EXTRAIT_MAX - 1);
  const lignes = masquerSecrets(f.contenu).split('\n').slice(debut - 1, derniere);
  return { fichier: chemin, lignes: `${debut}-${derniere}`, extrait: lignes.join('\n') };
}

/** Empreinte du dépôt : liste triée (chemin, taille, empreinte du contenu). */
function empreinteDepot(fichiers) {
  return fnv1a(fichiers.map((f) => `${f.chemin}\u0000${Buffer.byteLength(f.contenu)}\u0000${fnv1a(f.contenu)}`).join('\n'));
}

function alertes(lus, git, depot) {
  const secrets = alertesSecrets(lus);
  const env = alertesEnv(lus, git, ignoreLesEnv(gitignoreRacine(depot)));
  const suivis = new Set(git ?? []);
  return { secrets, env, rls: alertesRls(lus), suivis };
}

/**
 * Analyse un dépôt. options : {front, primaire ('RRGGBB' ou null), baseRem}.
 * Renvoie {refus, candidats} ou {etat} (toutes les données utiles aux blocs de scan.json et à index.json).
 */
export function analyserDepot(depot, options = {}) {
  const baseRem = options.baseRem ?? 16;
  const espaces = lireEspaces(depot);
  const choix = choisirRacines(espaces, options.front);
  if (choix.refus) return { refus: choix.refus, candidats: choix.candidats };
  const parcours = parcourir(depot, choix.racines);
  if (parcours.tropGros) return { refus: 'trop-gros', candidats: [] };
  const etatGit = fichiersGit(depot);
  const git = etatGit.fichiers;
  const lus = [...parcours.fichiers, ...envSuivis(depot, git, parcours.fichiers)];
  const comptes = lus.filter((f) => f.sorte === 'source');
  const pile = detecterPile(lirePaquets(depot, choix.racines, choix.front), lus, depot);
  const extractions = comptes.map((f) => ({ fichier: f, brut: extraire(f) }));
  const config = configTailwind(comptes, choix.front);
  const { tw, roles } = preparerTailwind(pile, config, extractions, baseRem);
  const faits = extractions.map(({ fichier, brut }) => faitsDuFichier(fichier, brut, { tw, baseRem }));
  const graphe = construireGraphe(faits, {
    connus: new Set(comptes.map((f) => f.chemin)), alias: lireAlias(lus, choix.front),
    paquets: tablePaquets(depot, espaces), front: choix.front, cadriciel: pile.cadriciel,
  });
  const inv = inventaire(faits, config);
  const divers = composantsDivers(faits, graphe);
  const contexteSombre = { tailwind: pile.tailwind, configSombre: inv.config.darkMode || inv.sombre.variante };
  const couts = {
    couleurPrincipale: coutCouleurPrincipale(inv, graphe.atteints, options.primaire ?? null),
    police: coutPolice(inv, graphe.atteints),
    arrondiBoutons: coutArrondiBoutons(inv, graphe.atteints, divers.bouton),
    modeSombre: coutModeSombre(inv, graphe.atteints, contexteSombre),
    focus: coutFocus(inv, graphe.atteints),
  };
  return {
    etat: {
      depot, choix, lus, comptes, pile, faits, graphe, inv, divers, couts, roles, config,
      tests: lus.filter((f) => f.sorte === 'test').length, ignores: parcours.ignores,
      recopies: composantsRecopies(faits), alertes: alertes(lus, git, depot), git: etatGit.etat, raisonGit: etatGit.raison,
      empreinte: empreinteDepot(lus), extrait: fabriquerExtrait(lus),
    },
  };
}
