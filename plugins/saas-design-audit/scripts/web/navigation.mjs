// saas-design-audit : onglet préparé, garde-fous et protocole de stabilité (docs/table-ronde/dev-web.md, section 3).
// Jamais de clic, jamais de saisie : seules les touches Tab et Maj+Tab sont émises (focus.mjs).

import { pause } from '../lib/commun.mjs';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { connecterCdp } from './cdp.mjs';
import { lancerChrome, majeureDepuisProduit } from './chrome.mjs';
import { routeDuFragment } from './gabarits.mjs';
import { attacherEnfants, attacherTravailleurs, garderSession, motifRefus } from './garde.mjs';

const ICI = dirname(fileURLToPath(import.meta.url));
export const MONDE = 'sda';

export const VUES = Object.freeze({
  desktop: Object.freeze({ nom: 'desktop', largeur: 1440, hauteur: 900, mobile: false }),
  mobile: Object.freeze({ nom: 'mobile', largeur: 390, hauteur: 844, mobile: true }),
  reflow: Object.freeze({ nom: 'reflow', largeur: 320, hauteur: 640, mobile: false }),
});

export { estCreation, estInterdite, motifRefus } from './garde.mjs';

export const PLAFOND_STABILITE = 15000;
const CALME_MS = 500;
const REQUETE_LONGUE_MS = 10000;
const UA_MOBILE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';


/** Lance Chrome et ouvre la connexion CDP au navigateur. */
export async function ouvrirNavigateur({ profil, langue = 'fr-FR', horsLigne = false, visible = false }) {
  const chrome = await lancerChrome({ profil, langue, horsLigne, visible });
  try {
    const cdp = await connecterCdp(chrome.urlWs);
    const version = await cdp.envoyer('Browser.getVersion');
    await cdp.envoyer('Browser.setDownloadBehavior', { behavior: 'deny' }).catch(() => {});
    await fermerFenetresOuvertes(cdp);
    const userAgent = version.userAgent.replace('HeadlessChrome', 'Chrome');
    const fermer = async () => {
      await cdp.envoyer('Browser.close', {}, undefined, 3000).catch(() => {});
      cdp.fermer();
      await chrome.arreter();
    };
    return { cdp, chrome, produit: version.product, majeure: majeureDepuisProduit(version.product), userAgent, fermer };
  } catch (erreur) {
    await chrome.arreter();
    throw erreur;
  }
}

/** Toute fenêtre ouverte par une page (window.open) est refermée aussitôt. */
async function fermerFenetresOuvertes(cdp) {
  cdp.sur('Target.targetCreated', ({ targetInfo }) => {
    if (targetInfo.type === 'page' && targetInfo.openerId) {
      cdp.envoyer('Target.closeTarget', { targetId: targetInfo.targetId }).catch(() => {});
    }
  }, '*');
  await cdp.envoyer('Target.setDiscoverTargets', { discover: true });
}

const SCRIPTS = Object.freeze(['preparation.js', 'collecteur.js', 'collecteur-styles.js', 'collecteur-structure.js', 'collecteur-mesure.js']);

/** Suivi du réseau : requêtes en cours et date du dernier mouvement. */
function suivreReseau(onglet) {
  const { cdp, session } = onglet;
  const enCours = new Map();
  const bouger = () => { onglet.reseau.dernierMouvement = Date.now(); };
  cdp.sur('Network.requestWillBeSent', (p) => {
    if (p.type === 'EventSource' || p.type === 'WebSocket') return;
    enCours.set(p.requestId, Date.now());
    bouger();
  }, session);
  const finir = (p) => { enCours.delete(p.requestId); bouger(); };
  cdp.sur('Network.loadingFinished', finir, session);
  cdp.sur('Network.loadingFailed', finir, session);
  cdp.sur('Network.responseReceived', (p) => {
    if (p.type === 'Document' && p.frameId === onglet.cadre) onglet.reponse = { http: p.response.status, url: p.response.url };
  }, session);
  onglet.reseau = { enCours, dernierMouvement: Date.now() };
}

/** Toute boîte de dialogue (alert, confirm, beforeunload) est refusée. */
function refuserDialogues(onglet) {
  const { cdp, session } = onglet;
  cdp.sur('Page.javascriptDialogOpening', () => {
    cdp.envoyer('Page.handleJavaScriptDialog', { accept: false }, session).catch(() => {});
  }, session);
}

/**
 * Garde-fous réseau (garde.mjs) : requêtes de la page, de ses cadres hors processus et de ses travailleurs.
 * Network.setBypassServiceWorker : les requêtes de la page ne passent pas par un travailleur de service,
 * qui les renverrait hors de l'interception.
 */
async function garderOnglet(onglet) {
  const { envoyer } = onglet;
  await garderSession(onglet, onglet.session);
  await envoyer('Network.setBypassServiceWorker', { bypass: true });
  await attacherEnfants(onglet, onglet.session);
  await attacherTravailleurs(onglet).catch(() => { onglet.echecsGarde += 1; });
}

/** Suit le contexte d'exécution du monde isolé dans le cadre principal. */
function suivreContextes(onglet) {
  const { cdp, session } = onglet;
  cdp.sur('Runtime.executionContextCreated', ({ context }) => {
    if (context.name === MONDE && context.auxData?.frameId === onglet.cadre) onglet.contexte = context.id;
  }, session);
  cdp.sur('Runtime.executionContextsCleared', () => { onglet.contexte = null; }, session);
  cdp.sur('Page.loadEventFired', () => { onglet.charge = true; }, session);
  cdp.sur('CSS.styleSheetAdded', ({ header }) => {
    onglet.feuilles.set(header.styleSheetId, { sourceURL: header.sourceURL, isInline: header.isInline });
  }, session);
}

/**
 * Ouvre un onglet préparé : garde-fous, monde isolé, suivi du réseau.
 * origine : seule origine dont les documents (page ou cadre) peuvent être chargés ; null : pas de contrôle d'origine.
 */
export async function ouvrirOnglet(navigateur, { listeNoire, origine = null } = {}) {
  if (!Array.isArray(listeNoire) || listeNoire.length === 0) throw new Error('ouvrirOnglet : liste interdite absente ou vide');
  const { cdp } = navigateur;
  const { targetId } = await cdp.envoyer('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.envoyer('Target.attachToTarget', { targetId, flatten: true });
  const onglet = {
    cdp, session: sessionId, cible: targetId, listeNoire, garde: { listeNoire, origine, contactees: new Set() }, bloquees: [], refus: [],
    refusPrincipal: null, echecsGarde: 0, contexte: null, reponse: null, feuilles: new Map(),
  };
  const envoyer = (methode, params = {}, delai) => cdp.envoyer(methode, params, sessionId, delai);
  onglet.envoyer = envoyer;
  const { frameTree } = await envoyer('Page.getFrameTree');
  onglet.cadre = frameTree.frame.id;
  suivreReseau(onglet);
  refuserDialogues(onglet);
  suivreContextes(onglet);
  await Promise.all(['Page.enable', 'Runtime.enable', 'Network.enable', 'DOM.enable'].map((m) => envoyer(m)));
  await envoyer('CSS.enable');
  await garderOnglet(onglet);
  await envoyer('Page.setBypassCSP', { enabled: true });
  for (const nom of SCRIPTS) {
    const source = readFileSync(join(ICI, nom), 'utf8');
    await envoyer('Page.addScriptToEvaluateOnNewDocument', { source, worldName: MONDE });
  }
  onglet.fermer = () => cdp.envoyer('Target.closeTarget', { targetId }).catch(() => {});
  return onglet;
}

/**
 * Émulation d'une vue et de l'environnement (langue, fuseau, préférences d'affichage).
 * Renvoie {nonFixes} : réglages refusés par le navigateur (« fuseau », « locale ») ; la vue est alors instable.
 */
export async function preparerVue(onglet, vue, { langue = 'fr-FR', fuseau = 'Europe/Paris', userAgent }) {
  const { envoyer } = onglet;
  await envoyer('Emulation.setDeviceMetricsOverride', {
    width: vue.largeur, height: vue.hauteur, deviceScaleFactor: 1, mobile: vue.mobile,
  });
  await envoyer('Emulation.setTouchEmulationEnabled', vue.mobile ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
  const ua = vue.mobile ? UA_MOBILE : userAgent;
  await envoyer('Emulation.setUserAgentOverride', { userAgent: ua, acceptLanguage: langue, platform: vue.mobile ? 'iPhone' : '' });
  const nonFixes = [];
  await envoyer('Emulation.setTimezoneOverride', { timezoneId: fuseau }).catch(() => nonFixes.push('fuseau'));
  await envoyer('Emulation.setLocaleOverride', { locale: langue }).catch(() => nonFixes.push('locale'));
  await envoyer('Emulation.setEmulatedMedia', {
    media: 'screen',
    features: [
      { name: 'prefers-reduced-motion', value: 'reduce' },
      { name: 'prefers-color-scheme', value: 'light' },
      { name: 'forced-colors', value: 'none' },
    ],
  });
  return { nonFixes };
}

/** Évalue une expression dans le monde isolé du cadre principal. */
export async function evaluer(onglet, expression, delai = 30000) {
  const debut = Date.now();
  while (!onglet.contexte && Date.now() - debut < 5000) await pause(20);
  if (!onglet.contexte) throw new Error('Le monde isolé de la page n\'est pas disponible.');
  const r = await onglet.envoyer('Runtime.evaluate', {
    expression, contextId: onglet.contexte, returnByValue: true, awaitPromise: true,
  }, delai);
  if (r.exceptionDetails) {
    const texte = r.exceptionDetails.exception?.description ?? r.exceptionDetails.text;
    throw new Error(`Erreur dans la page : ${texte}`);
  }
  return r.result.value;
}

/** Attente du document vide avant un écran en « #/ ». */
const PLAFOND_DOCUMENT_VIDE = 5000;

/**
 * Charge un document vide. Avant un écran d'une application à routage par fragment (« #/ecran ») : sans lui, aller
 * d'un écran à l'autre du même document ne recharge rien (pas d'événement load) et l'état de l'écran précédent reste.
 */
async function viderDocument(onglet) {
  onglet.charge = false;
  await onglet.envoyer('Page.navigate', { url: 'about:blank' });
  const debut = Date.now();
  while (!onglet.charge && Date.now() - debut < PLAFOND_DOCUMENT_VIDE) await pause(25);
}

const estRoute = (url) => {
  try {
    return routeDuFragment(new URL(url).hash) !== '';
  } catch {
    return false;
  }
};

/** Résultat d'une navigation refusée par les garde-fous. */
const refusee = (url, motif) => ({ http: null, urlFinale: url, bloquee: true, erreur: motif });

/**
 * Ouvre une URL (refusée si elle est interdite ou d'une autre origine, redirections comprises) et attend l'événement load.
 * Renvoie {http, urlFinale, bloquee, erreur, chargee} ; erreur vaut le motif du refus (liste-noire, hors-origine,
 * methode) quand bloquee est vrai.
 */
export async function aller(onglet, url) {
  const motif = motifRefus({ url, methode: 'GET', type: 'Document' }, onglet.garde);
  if (motif) {
    onglet.bloquees.push(url);
    onglet.refus.push({ url, motif, type: 'Document', methode: 'GET', principal: true });
    return refusee(url, motif);
  }
  if (estRoute(url)) await viderDocument(onglet);
  onglet.charge = false;
  onglet.reponse = null;
  onglet.contexte = null;
  onglet.refusPrincipal = null;
  const r = await onglet.envoyer('Page.navigate', { url });
  if (r.errorText) {
    const refus = onglet.refusPrincipal;
    return refus ? refusee(refus.url, refus.motif) : { http: null, urlFinale: url, bloquee: false, erreur: r.errorText };
  }
  const debut = Date.now();
  while (!onglet.charge && Date.now() - debut < PLAFOND_STABILITE) await pause(25);
  if (onglet.refusPrincipal) return refusee(onglet.refusPrincipal.url, onglet.refusPrincipal.motif);
  const urlFinale = await evaluer(onglet, 'location.href').catch(() => onglet.reponse?.url ?? url);
  return { http: onglet.reponse?.http ?? null, urlFinale, bloquee: false, erreur: null, chargee: onglet.charge };
}

function reseauCalme(onglet, maintenant) {
  const { enCours, dernierMouvement } = onglet.reseau;
  const actives = [...enCours.values()].filter((t) => maintenant - t < REQUETE_LONGUE_MS);
  return actives.length === 0 && maintenant - dernierMouvement >= CALME_MS;
}

/**
 * Attend le calme : réseau, puis DOM sans mutation depuis 500 ms, puis polices et deux images.
 * Renvoie {instable} : vrai si le plafond est atteint.
 */
export async function stabiliser(onglet, plafondMs = PLAFOND_STABILITE) {
  const debut = Date.now();
  let calme = false;
  while (Date.now() - debut < plafondMs) {
    const maintenant = Date.now();
    if (reseauCalme(onglet, maintenant)) {
      const silence = await evaluer(onglet, 'globalThis.__sda ? __sda.silenceDom() : 0').catch(() => 0);
      if (silence >= CALME_MS) {
        calme = true;
        break;
      }
    }
    await pause(100);
  }
  await evaluer(onglet, '__sda.attendrePolices()', 10000).catch(() => {});
  return { instable: !calme };
}
