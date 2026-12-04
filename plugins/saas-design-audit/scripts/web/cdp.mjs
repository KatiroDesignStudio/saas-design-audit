// saas-design-audit : client Chrome DevTools Protocol sur le WebSocket natif de Node 22.
// Envoi numéroté, attente de réponse avec délai, abonnement aux événements, sessions de cible (flatten).

const DELAI_DEFAUT = 30000;

/** Attend l'ouverture du WebSocket, ou échoue avec un message clair. */
function attendreOuverture(ws, url) {
  return new Promise((ok, ko) => {
    ws.addEventListener('open', () => ok(), { once: true });
    ws.addEventListener('error', () => ko(new Error(`Connexion au navigateur impossible (${url}).`)), { once: true });
  });
}

/** Clé d'abonnement : méthode, et session si l'événement vient d'une cible attachée. */
const cleEvenement = (methode, session) => `${session ?? ''}|${methode}`;

/** Message JSON lu, ou null s'il est illisible. */
export function lireMessage(donnees) {
  try {
    const texte = typeof donnees === 'string' ? donnees : Buffer.from(donnees).toString('utf8');
    const message = JSON.parse(texte);
    return message && typeof message === 'object' ? message : null;
  } catch {
    return null;
  }
}

/** Réponse à une commande : résout ou rejette l'attente correspondante. */
function repondre(etat, message) {
  const attente = etat.enAttente.get(message.id);
  if (!attente) return;
  etat.enAttente.delete(message.id);
  clearTimeout(attente.minuterie);
  if (message.error) attente.ko(new Error(`${attente.methode} : ${message.error.message}`));
  else attente.ok(message.result ?? {});
}

/** Événement : appelle les écouteurs de sa session et ceux de toutes les sessions ('*'). */
function diffuser(etat, message) {
  const cles = [cleEvenement(message.method, message.sessionId), cleEvenement(message.method, '*')];
  for (const cle of cles) {
    for (const fn of etat.ecouteurs.get(cle) ?? []) fn(message.params ?? {}, message.sessionId);
  }
}

/** Branche la réception : un message illisible est ignoré et compté, jamais fatal. */
function ecouterMessages(ws, etat) {
  ws.addEventListener('message', (evenement) => {
    const message = lireMessage(evenement.data);
    if (!message) {
      etat.illisibles += 1;
      return;
    }
    if (message.id !== undefined) repondre(etat, message);
    else if (message.method) diffuser(etat, message);
  });
  ws.addEventListener('close', () => {
    etat.ferme = true;
    for (const attente of etat.enAttente.values()) {
      clearTimeout(attente.minuterie);
      attente.ko(new Error(`${attente.methode} : connexion au navigateur fermée.`));
    }
    etat.enAttente.clear();
  });
}

/** Fonction d'envoi d'une commande, avec délai de réponse. */
function creerEnvoi(ws, etat) {
  return function envoyer(methode, params = {}, session = undefined, delai = DELAI_DEFAUT) {
    if (etat.ferme) return Promise.reject(new Error(`${methode} : connexion au navigateur fermée.`));
    const id = etat.suivant;
    etat.suivant += 1;
    return new Promise((ok, ko) => {
      const minuterie = setTimeout(() => {
        etat.enAttente.delete(id);
        ko(new Error(`${methode} : pas de réponse du navigateur en ${delai} ms.`));
      }, delai);
      etat.enAttente.set(id, { ok, ko, methode, minuterie });
      ws.send(JSON.stringify(session ? { id, method: methode, params, sessionId: session } : { id, method: methode, params }));
    });
  };
}

/** Abonnements : sur(methode, fn, session) et attendre(methode, predicat, delai, session). */
function creerAbonnements(etat) {
  /** Abonne fn à un événement ; session '*' : toutes les sessions. Renvoie la fonction de désabonnement. */
  function sur(methode, fn, session = undefined) {
    const cle = cleEvenement(methode, session);
    const liste = etat.ecouteurs.get(cle) ?? new Set();
    liste.add(fn);
    etat.ecouteurs.set(cle, liste);
    return () => liste.delete(fn);
  }
  /** Attend le premier événement qui satisfait le prédicat. */
  function attendre(methode, predicat = () => true, delai = DELAI_DEFAUT, session = undefined) {
    return new Promise((ok, ko) => {
      const minuterie = setTimeout(() => {
        retirer();
        ko(new Error(`${methode} : événement attendu en vain pendant ${delai} ms.`));
      }, delai);
      const retirer = sur(methode, (params) => {
        if (!predicat(params)) return;
        clearTimeout(minuterie);
        retirer();
        ok(params);
      }, session);
    });
  }
  return { sur, attendre };
}

/**
 * Ouvre une connexion CDP.
 * Renvoie {envoyer(methode, params, session), sur(methode, fn, session), attendre(methode, predicat, delai, session),
 * fermer(), estFerme(), illisibles()} ; illisibles() : nombre de messages du navigateur qui n'étaient pas du JSON.
 */
export async function connecterCdp(urlWs) {
  const ws = new WebSocket(urlWs);
  await attendreOuverture(ws, urlWs);
  const etat = { suivant: 1, enAttente: new Map(), ecouteurs: new Map(), ferme: false, illisibles: 0 };
  ecouterMessages(ws, etat);
  const fermer = () => {
    if (!etat.ferme) ws.close();
  };
  return {
    envoyer: creerEnvoi(ws, etat), ...creerAbonnements(etat), fermer,
    estFerme: () => etat.ferme, illisibles: () => etat.illisibles,
  };
}
