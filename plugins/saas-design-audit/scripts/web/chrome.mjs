// saas-design-audit : trouver, lancer et arrêter le navigateur (Chrome, Chromium, Edge, Brave).
// Commande : node chrome.mjs trouver [--audit <.audit>] : imprime le chemin et la version.

import { spawn, execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, mkdirSync, readlinkSync, lstatSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { join, delimiter } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ecrireJson, lireArguments, dossierAudit, pause, sortirEnUsage, verifierNode } from '../lib/commun.mjs';

export const VERSION_MIN = 120;
const DELAI_LANCEMENT = 20000;

const APPLIS_MAC = [
  'Google Chrome.app/Contents/MacOS/Google Chrome',
  'Chromium.app/Contents/MacOS/Chromium',
  'Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  'Brave Browser.app/Contents/MacOS/Brave Browser',
];
const APPLIS_WINDOWS = [
  'Google\\Chrome\\Application\\chrome.exe',
  'Microsoft\\Edge\\Application\\msedge.exe',
  'BraveSoftware\\Brave-Browser\\Application\\brave.exe',
  'Chromium\\Application\\chrome.exe',
];
const BINAIRES_LINUX = ['google-chrome-stable', 'google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser'];

/** Liste ordonnée des chemins candidats pour le système courant. */
export function cheminsCandidats(env = process.env, systeme = platform()) {
  if (systeme === 'darwin') {
    const dossiers = ['/Applications', join(homedir(), 'Applications')];
    return dossiers.flatMap((d) => APPLIS_MAC.map((a) => join(d, a)));
  }
  if (systeme === 'win32') {
    const racines = [env.ProgramFiles, env['ProgramFiles(x86)'], env.LocalAppData].filter(Boolean);
    return racines.flatMap((r) => APPLIS_WINDOWS.map((a) => `${r}\\${a}`));
  }
  const dossiers = (env.PATH ?? '').split(delimiter).filter(Boolean);
  return BINAIRES_LINUX.flatMap((b) => dossiers.map((d) => join(d, b)));
}

/** Premier navigateur trouvé : SDA_CHROME d'abord, puis les emplacements connus. */
export function trouverChrome(env = process.env) {
  if (env.SDA_CHROME) return existsSync(env.SDA_CHROME) ? env.SDA_CHROME : null;
  return cheminsCandidats(env).find((c) => existsSync(c)) ?? null;
}

/** Version lue par --version (macOS, Linux). Renvoie {complete, majeure} ou null. */
export function versionChrome(chemin) {
  try {
    const sortie = execFileSync(chemin, ['--version'], { encoding: 'utf8', timeout: 10000 });
    const trouve = /(\d+)\.(\d+)\.(\d+)\.(\d+)/.exec(sortie);
    return trouve ? { complete: trouve[0], majeure: Number(trouve[1]) } : null;
  } catch {
    return null;
  }
}

/** Lit le numéro de version d'une chaîne « HeadlessChrome/131.0.1.2 ». */
export function majeureDepuisProduit(produit) {
  const trouve = /\/(\d+)\./.exec(produit ?? '');
  return trouve ? Number(trouve[1]) : null;
}

function processusVivant(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Refuse si le profil est verrouillé par une instance vivante ; nettoie un verrou abandonné. */
export function verifierVerrou(profil) {
  const verrou = join(profil, 'SingletonLock');
  let cible = null;
  try {
    if (!lstatSync(verrou)) return;
    cible = readlinkSync(verrou);
  } catch {
    return;
  }
  const pid = Number(/-(\d+)$/.exec(cible ?? '')?.[1]);
  if (pid && processusVivant(pid)) {
    throw new Error(`Le profil ${profil} est déjà utilisé par un autre navigateur (processus ${pid}). Fermez-le puis relancez.`);
  }
  for (const f of ['SingletonLock', 'SingletonSocket', 'SingletonCookie']) rmSync(join(profil, f), { force: true });
}

/** Options de lancement, communes à la collecte et à la connexion. */
export function argumentsChrome({ profil, visible = false, langue = 'fr-FR', horsLigne = false, fenetre = [1280, 900] }) {
  const args = [
    `--user-data-dir=${profil}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check',
    '--disable-sync', '--disable-extensions', '--disable-background-networking', '--disable-component-update',
    '--disable-features=Translate,OptimizationHints,MediaRouter,DialMediaRouteProvider', '--force-color-profile=srgb',
    '--font-render-hinting=none', '--hide-scrollbars', '--mute-audio', '--autoplay-policy=user-gesture-required',
    `--lang=${langue}`, '--disable-default-apps', '--password-store=basic', '--use-mock-keychain',
    `--window-size=${fenetre[0]},${fenetre[1]}`,
  ];
  if (!visible) args.push('--headless=new');
  if (horsLigne) args.push('--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1');
  args.push('about:blank');
  return args;
}

/** Attend que Chrome écrive DevToolsActivePort dans le profil ; renvoie l'URL WebSocket du navigateur. */
async function lirePortActif(profil, processus) {
  const fichier = join(profil, 'DevToolsActivePort');
  const debut = Date.now();
  while (Date.now() - debut < DELAI_LANCEMENT) {
    if (processus.exitCode !== null) throw new Error(`Le navigateur s'est arrêté au lancement (code ${processus.exitCode}).`);
    if (existsSync(fichier)) {
      const [port, chemin] = readFileSync(fichier, 'utf8').split('\n');
      if (port && chemin) return `ws://127.0.0.1:${port.trim()}${chemin.trim()}`;
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`Le navigateur n'a pas ouvert son port de pilotage en ${DELAI_LANCEMENT / 1000} s.`);
}

/**
 * Lance le navigateur sur le profil donné.
 * Renvoie {processus, urlWs, chemin, arreter()}.
 */
export async function lancerChrome(options) {
  const chemin = options.chemin ?? trouverChrome();
  if (!chemin) throw new Error('Aucun navigateur Chrome, Chromium, Edge ou Brave trouvé. Indiquez son chemin dans la variable SDA_CHROME.');
  mkdirSync(options.profil, { recursive: true });
  verifierVerrou(options.profil);
  rmSync(join(options.profil, 'DevToolsActivePort'), { force: true });
  const processus = spawn(chemin, argumentsChrome(options), { stdio: 'ignore' });
  const urlWs = await lirePortActif(options.profil, processus).catch((erreur) => {
    processus.kill('SIGKILL');
    throw erreur;
  });
  return { processus, urlWs, chemin, arreter: () => arreterProcessus(processus) };
}

/** Arrête le processus : SIGTERM, puis SIGKILL après 5 s. */
export function arreterProcessus(processus) {
  if (processus.exitCode !== null || processus.signalCode !== null) return Promise.resolve();
  return new Promise((ok) => {
    const force = setTimeout(() => processus.kill('SIGKILL'), 5000);
    processus.once('exit', () => {
      clearTimeout(force);
      ok();
    });
    processus.kill('SIGTERM');
  });
}

/** Attente maximale pour supprimer un profil : sous Linux, des processus de Chrome y écrivent encore après la fermeture. */
const SUPPRESSION_MAX_MS = 15000;
const SUPPRESSION_PAS_MS = 500;
const ERREURS_PASSAGERES = new Set(['ENOTEMPTY', 'EBUSY', 'EPERM']);

/** Supprime un dossier où Chrome a écrit, en réessayant tant que l'erreur est passagère ; l'erreur finale remonte. */
export async function supprimerDossierChrome(chemin) {
  const fin = Date.now() + SUPPRESSION_MAX_MS;
  for (;;) {
    try {
      rmSync(chemin, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      return;
    } catch (erreur) {
      if (!ERREURS_PASSAGERES.has(erreur.code) || Date.now() >= fin) throw erreur;
      await pause(SUPPRESSION_PAS_MS);
    }
  }
}

/** Écrit web/navigateur.json (version, système) et le chemin dans navigateur.diag.json. */
export function consignerNavigateur(dossier, { chemin, produit, majeure }) {
  ecrireJson(join(dossier, 'web', 'navigateur.json'), {
    version: 1, produit: produit ?? null, chrome: majeure ? String(majeure) : null, systeme: platform(),
    minimum: VERSION_MIN, suffisant: (majeure ?? 0) >= VERSION_MIN,
  });
  ecrireJson(join(dossier, 'web', 'navigateur.diag.json'), { chemin });
}

function principal() {
  verifierNode();
  const { options, positionnels } = lireArguments();
  if (positionnels[0] !== 'trouver') sortirEnUsage('usage : node chrome.mjs trouver [--audit <dossier .audit>]');
  const chemin = trouverChrome();
  if (!chemin) {
    process.stdout.write(`${JSON.stringify({ trouve: false, motif: 'aucun navigateur trouvé, renseignez SDA_CHROME' })}\n`);
    process.exit(1);
  }
  const version = versionChrome(chemin);
  const suffisant = (version?.majeure ?? 0) >= VERSION_MIN;
  if (options.audit) consignerNavigateur(dossierAudit(options), { chemin, produit: version?.complete, majeure: version?.majeure });
  process.stdout.write(`${JSON.stringify({ trouve: true, chemin, version: version?.complete ?? null, suffisant }, null, 2)}\n`);
  process.exit(suffisant ? 0 : 1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal();
