// saas-design-audit : garde-fous réseau (garantie « aucune action sur l'outil audité »).
// Toute requête de l'onglet, de ses cadres et de ses travailleurs passe par Fetch.requestPaused :
// méthode autre que GET ou HEAD (hors pré-vol CORS), adresse de la liste interdite, document d'une autre origine :
// refusée avant l'envoi (Fetch.failRequest, BlockedByClient). Tout le reste repart aussitôt (Fetch.continueRequest).
// Seules exceptions d'écriture : les POST de lecture reconnus par lectures-post.mjs.

import { corpsRequete, postPermis } from './lectures-post.mjs';

/**
 * Liste interdite par défaut (docs/table-ronde/dev-web.md, section 7), complétée par referentiel/lexiques/urls-interdites.json.
 * motif : comparé au chemin et aux paramètres normalisés (minuscules, sans accents, après décodage).
 * mot : vrai si le motif doit former un mot entier (« pay » refuse /pay et /pay-now, pas /pays ni /payroll ;
 * « order » refuse /order, pas /orders, liste de commandes).
 * portee : « toutes » (par défaut) ou « navigation » (documents seulement : /api/ en lecture sert à afficher la page).
 */
export const LISTE_NOIRE_DEFAUT = Object.freeze([
  ...['logout', 'log-out', 'log_out', 'logoff', 'log-off', 'signout', 'sign-out', 'sign_out', 'signoff', 'sign-off',
    'disconnect', 'deconnexion', 'se-deconnecter', 'abmelden', 'cerrar-sesion', 'cerrar_sesion',
    'delete', 'supprimer', 'remove', 'destroy', 'unsubscribe', 'desabonner', 'desinscrire', 'cancel', 'annuler',
    'resilier', 'revoke', 'reset', 'archive', 'action=', 'confirm',
    'checkout', 'billing', 'facturation', 'upgrade', 'acheter'].map((motif) => ({ motif })),
  ...['pay', 'payment', 'paiement', 'purchase', 'buy', 'subscribe', 'abonnement', 'order', 'commande']
    .map((motif) => ({ motif, mot: true })),
  ...['/api/', 'token='].map((motif) => ({ motif, portee: 'navigation' })),
].map(Object.freeze));

/** URL qui pourraient créer quelque chose dès l'ouverture : découvertes mais décochées. */
export const MOTIFS_CREATION = Object.freeze(['/new', '/nouveau', '/nouvelle', '/create', '/creer', '/invite']);

const METHODES_PERMISES = new Set(['GET', 'HEAD']);
/** Fichiers statiques : jamais une action, même si leur nom contient un motif (reset.css, delete-icon.svg). */
const STATIQUE = /\.(?:css|js|mjs|png|jpe?g|gif|svg|webp|avif|ico|bmp|woff2?|ttf|otf|eot|map|mp4|webm|mp3|ogg|wav)$/;

/** Normalisation de comparaison : minuscules, décomposition NFD sans diacritiques. */
export const normaliserAdresse = (texte) => String(texte).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function decoder(texte) {
  try {
    return decodeURIComponent(texte);
  } catch {
    return texte;
  }
}

/** Partie de l'URL comparée à la liste : chemin et paramètres, sans l'hôte, décodés puis normalisés. */
export function partieTestee(url) {
  try {
    const u = new URL(url);
    return normaliserAdresse(decoder(`${u.pathname}${u.search}`));
  } catch {
    return normaliserAdresse(decoder(String(url)));
  }
}

const echapper = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const motsCompiles = new Map();

/** Entrée de liste normalisée : {motif, mot, portee}. Accepte une chaîne (ancien format). */
export function entreeListe(e) {
  const brute = typeof e === 'string' ? { motif: e } : e;
  return { motif: normaliserAdresse(brute.motif), mot: brute.mot === true, portee: brute.portee === 'navigation' ? 'navigation' : 'toutes' };
}

function correspond(partie, { motif, mot }) {
  if (!mot) return partie.includes(motif);
  if (!motsCompiles.has(motif)) motsCompiles.set(motif, new RegExp(`(?:^|[^\\p{L}\\p{N}])${echapper(motif)}(?:$|[^\\p{L}\\p{N}])`, 'u'));
  return motsCompiles.get(motif).test(partie);
}

/** Vrai si l'URL correspond à un motif de la liste ; navigation faux : sous-ressource (motifs « navigation » ignorés). */
export function estInterdite(url, motifs = LISTE_NOIRE_DEFAUT, { navigation = true } = {}) {
  if (/^(about:|data:|blob:)/.test(url)) return false;
  const partie = partieTestee(url);
  return motifs.map(entreeListe).some((e) => (navigation || e.portee === 'toutes') && correspond(partie, e));
}

/** Vrai si l'URL ressemble à une page de création (décochée par défaut). */
export function estCreation(url, motifs = MOTIFS_CREATION) {
  const chemin = partieTestee(url).split('?')[0];
  return motifs.some((m) => chemin === m || chemin.endsWith(m) || chemin.includes(`${m}/`));
}

function origineDe(url) {
  try {
    const u = new URL(url);
    return /^https?:$/.test(u.protocol) ? u.origin : null;
  } catch {
    return null;
  }
}

const enTete = (entetes, nom) => Object.entries(entetes ?? {}).find(([k]) => k.toLowerCase() === nom)?.[1];

/**
 * Motif de refus d'une requête, ou null si elle passe.
 * requete : {url, methode, type (resourceType CDP), entetes, corps} ; regles : {listeNoire, origine, contactees}.
 * Un POST passe seulement s'il est une lecture reconnue (lectures-post.mjs : renouvellement de jeton, query GraphQL).
 */
export function motifRefus({ url, methode = 'GET', type = 'Document', entetes = {}, corps = '' }, regles = {}) {
  const { listeNoire = LISTE_NOIRE_DEFAUT, origine = null } = regles;
  const preVol = methode === 'OPTIONS' && Boolean(enTete(entetes, 'access-control-request-method'));
  const lecture = postPermis({ url, methode, type, corps }, regles);
  if (!METHODES_PERMISES.has(methode) && !preVol && !lecture) return 'methode';
  const navigation = type === 'Document';
  const origineUrl = origineDe(url);
  if (navigation && origine && origineUrl && origineUrl !== origine) return 'hors-origine';
  if (!navigation && STATIQUE.test(partieTestee(url).split('?')[0])) return null;
  return estInterdite(url, listeNoire, { navigation }) ? 'liste-noire' : null;
}

const MOTIFS_FETCH = Object.freeze([{ urlPattern: '*', requestStage: 'Request' }]);
const TYPES_ENFANTS = new Set(['iframe', 'worker']);
const TYPES_TRAVAILLEURS = new Set(['service_worker', 'shared_worker']);

/** Consigne un refus dans l'onglet (état propre à l'onglet, créé par ouvrirOnglet). */
function consignerRefus(onglet, refus) {
  onglet.bloquees.push(refus.url);
  onglet.refus.push(refus);
  if (refus.principal) onglet.refusPrincipal = refus;
}

/** Origines contactées par la page en lecture (XHR, fetch) : un POST de lecture n'est permis que vers elles. */
function noterContact(onglet, { url, type }) {
  if (type !== 'XHR' && type !== 'Fetch') return;
  try {
    onglet.garde.contactees.add(new URL(url).origin);
  } catch {
    // adresse illisible : rien à noter
  }
}

/** Intercepte toutes les requêtes d'une session (page, cadre, travailleur). */
export async function garderSession(onglet, session) {
  const { cdp } = onglet;
  const compter = () => { onglet.echecsGarde += 1; };
  cdp.sur('Fetch.requestPaused', (p) => {
    const requete = { url: p.request.url, methode: p.request.method, type: p.resourceType, entetes: p.request.headers, corps: corpsRequete(p.request) };
    const motif = motifRefus(requete, onglet.garde);
    if (!motif) {
      noterContact(onglet, requete);
      cdp.envoyer('Fetch.continueRequest', { requestId: p.requestId }, session).catch(() => {});
      return;
    }
    const principal = session === onglet.session && p.resourceType === 'Document' && p.frameId === onglet.cadre;
    consignerRefus(onglet, { url: p.request.url, motif, type: p.resourceType, methode: p.request.method, principal });
    cdp.envoyer('Fetch.failRequest', { requestId: p.requestId, errorReason: 'BlockedByClient' }, session).catch(compter);
  }, session);
  await cdp.envoyer('Fetch.enable', { patterns: MOTIFS_FETCH }, session);
}

/** Cible attachée automatiquement (cadre hors processus, travailleur) : gardée avant de démarrer. */
async function preparerEnfant(onglet, sessionId, type) {
  const { cdp } = onglet;
  const compter = () => { onglet.echecsGarde += 1; };
  await garderSession(onglet, sessionId).catch(compter);
  if (type === 'iframe') await attacherEnfants(onglet, sessionId).catch(compter);
  await cdp.envoyer('Runtime.runIfWaitingForDebugger', {}, sessionId).catch(() => {});
}

/**
 * Attache automatiquement les cadres hors processus et les travailleurs d'une session, en pause au démarrage
 * (waitForDebuggerOnStart) : leurs requêtes sont gardées dès la première.
 */
export async function attacherEnfants(onglet, session) {
  const { cdp } = onglet;
  cdp.sur('Target.attachedToTarget', ({ sessionId, targetInfo }) => {
    if (TYPES_ENFANTS.has(targetInfo.type)) preparerEnfant(onglet, sessionId, targetInfo.type);
  }, session);
  await cdp.envoyer('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true }, session);
}

/** Travailleurs de service et partagés : cibles du navigateur, attachées et gardées comme les cadres. */
export async function attacherTravailleurs(onglet) {
  const { cdp } = onglet;
  // Le navigateur signale aussi l'attachement de l'onglet lui-même : seuls les travailleurs sont pris ici.
  cdp.sur('Target.attachedToTarget', ({ sessionId, targetInfo }) => {
    if (TYPES_TRAVAILLEURS.has(targetInfo.type)) preparerEnfant(onglet, sessionId, targetInfo.type);
  });
  await cdp.envoyer('Target.setAutoAttach', {
    autoAttach: true, waitForDebuggerOnStart: true, flatten: true,
    filter: [{ type: 'service_worker', exclude: false }, { type: 'shared_worker', exclude: false }, { exclude: true }],
  });
}
