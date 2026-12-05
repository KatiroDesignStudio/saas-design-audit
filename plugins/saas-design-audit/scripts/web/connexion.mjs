// saas-design-audit : connexion par l'utilisateur, dans une fenêtre Chrome visible sur le profil de l'audit
// (.audit/navigateur/). Le script ouvre la page de connexion et attend que l'utilisateur ferme la fenêtre :
// il ne tape rien, ne clique rien, ne lit aucun mot de passe. Chrome écrit alors les cookies dans le profil.
// node connexion.mjs --audit <.audit> --url <page de connexion>
// node connexion.mjs --audit <.audit> --verifier <page protégée>   (sans fenêtre)
// Sortie de --verifier : {connecte: true, urlFinale} ou {connecte: false, motif} ; de --url : {ouverte: true, url}.

import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RACINE_PLUGIN, dossierAudit, lireArguments, sortirEnUsage, terminer, verifierNode } from '../lib/commun.mjs';
import { urlValide } from '../lib/formats.mjs';
import { chargerLexiques, listeNoire } from './lexiques.mjs';
import { lancerChrome } from './chrome.mjs';
import { connecterCdp } from './cdp.mjs';
import { aller, evaluer, ouvrirNavigateur, ouvrirOnglet, stabiliser } from './navigation.mjs';

const PAGE_CONNEXION = /\/(login|signin|sign-in|connexion|se-connecter|auth|sso)(\/|\?|$)/i;
const CHAMP_MOT_DE_PASSE = '[...document.querySelectorAll("input[type=password]")].some((e) => e.checkVisibility())';

/** Ouvre la page de connexion dans une fenêtre visible et attend sa fermeture par l'utilisateur. */
export async function ouvrirConnexion(dossier, url) {
  const chrome = await lancerChrome({ profil: join(dossier, 'navigateur'), visible: true });
  const cdp = await connecterCdp(chrome.urlWs);
  await cdp.envoyer('Target.createTarget', { url });
  await new Promise((ok) => {
    if (chrome.processus.exitCode !== null) ok();
    else chrome.processus.once('exit', ok);
  });
  cdp.fermer();
  return { ouverte: true, url };
}

const MOTIFS_REFUS = Object.freeze({
  'liste-noire': 'adresse de la liste noire', methode: 'requête refusée',
  'hors-origine': 'redirection vers une autre origine (page de connexion probable)',
});

/**
 * Recharge une page protégée sans fenêtre : connecté si ni page de connexion ni champ de mot de passe visible.
 * Aucun document d'une autre origine n'est ouvert : une redirection vers un fournisseur d'identité est refusée.
 */
export async function verifierSession(dossier, url) {
  const navigateur = await ouvrirNavigateur({ profil: join(dossier, 'navigateur') });
  try {
    const noire = listeNoire(chargerLexiques(join(RACINE_PLUGIN, 'referentiel')).lexiques);
    const onglet = await ouvrirOnglet(navigateur, { listeNoire: noire, origine: new URL(url).origin });
    const nav = await aller(onglet, url);
    if (nav.bloquee) return { connecte: false, motif: MOTIFS_REFUS[nav.erreur] ?? MOTIFS_REFUS['liste-noire'] };
    if (nav.erreur) return { connecte: false, motif: `page inaccessible (${nav.erreur})` };
    await stabiliser(onglet);
    if (PAGE_CONNEXION.test(new URL(nav.urlFinale).pathname)) return { connecte: false, motif: 'redirection vers la page de connexion' };
    if (await evaluer(onglet, CHAMP_MOT_DE_PASSE)) return { connecte: false, motif: 'champ de mot de passe visible' };
    return { connecte: true, urlFinale: nav.urlFinale };
  } finally {
    await navigateur.fermer();
  }
}

async function principal() {
  verifierNode();
  const { options } = lireArguments();
  const dossier = dossierAudit(options);
  const cible = options.verifier ?? options.url;
  if (!urlValide(cible)) sortirEnUsage('Indiquez --url <page de connexion> ou --verifier <page protégée> (adresse http ou https).');
  try {
    const r = options.verifier ? await verifierSession(dossier, options.verifier) : await ouvrirConnexion(dossier, options.url);
    process.stdout.write(`${JSON.stringify(r)}\n`);
    process.exit(r.connecte === false ? 1 : 0);
  } catch (erreur) {
    terminer(erreur);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal();
