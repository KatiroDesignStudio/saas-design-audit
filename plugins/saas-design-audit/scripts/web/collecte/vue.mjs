// saas-design-audit : collecte d'une vue d'une page, dans l'ordre du protocole de stabilité (dev-web.md, section 3).

import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { sceller } from '../../lib/commun.mjs';
import { VUES, aller, evaluer, preparerVue, stabiliser } from '../navigation.mjs';
import { capturerPleinePage, capturerPremierEcran, capturerSansTexte, HAUTEUR_MAX } from './captures.mjs';
import { resumerContrastes } from './contrastes.mjs';
import { parcoursClavier } from './focus.mjs';
import { completerElements } from './completer.mjs';
import { ecrituresBloquees } from '../lectures-post.mjs';

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const ECART_RELEVES = 1500;
const PLAFOND_PAS = 2000;

/** Défile par pas d'une hauteur de fenêtre (images différées), puis revient en haut. */
async function defiler(onglet, vue) {
  let hauteur = await evaluer(onglet, '__sda.hauteurDoc()');
  for (let y = vue.hauteur; y < Math.min(hauteur, HAUTEUR_MAX); y += vue.hauteur) {
    hauteur = await evaluer(onglet, `__sda.defilerA(${y})`);
    await stabiliser(onglet, PLAFOND_PAS);
  }
  await evaluer(onglet, '__sda.defilerA(0)');
  return stabiliser(onglet);
}

/** Zones qui changent seules : deux relevés à 1,5 s d'écart. Renvoie les indices des éléments qui ont changé. */
async function zonesMouvantes(onglet) {
  const a = await evaluer(onglet, '__sda.instantaneTextes()');
  await pause(ECART_RELEVES);
  const b = await evaluer(onglet, '__sda.instantaneTextes()');
  return Object.keys({ ...a, ...b }).filter((i) => a[i] !== b[i]).map(Number).sort((x, y) => x - y);
}

/** Bandeau : capture du premier écran avec lui, part couverte à l'arrivée, masquage, puis actions occultées. */
async function traiterBandeau(onglet, vue, ctx, prefixe) {
  const selecteurs = JSON.stringify(ctx.bandeaux);
  const bandeau = await evaluer(onglet, `__sda.bandeau(${selecteurs})`);
  const recouvrements = await evaluer(onglet, '__sda.recouvrements()');
  let capture = null;
  let repli = false;
  if (bandeau) {
    const premier = await capturerPremierEcran(onglet, vue, vue.mobile ? vue.largeur : 960);
    capture = `captures/ecrans/${prefixe}-bandeau.${premier.extension}`;
    repli = premier.repli;
    writeFileSync(join(ctx.dossierWeb, capture), premier.tampon);
    await evaluer(onglet, `__sda.masquerBandeau(${selecteurs})`);
  }
  // Actions occultées : relevées après masquage du bandeau reconnu (ERG-ACTION-OCCULTEE).
  const apres = bandeau ? await evaluer(onglet, '__sda.recouvrements()') : recouvrements;
  return { bandeau, recouvrements: { ...recouvrements, occultees: apres.occultees }, capture, replis: repli ? 1 : 0 };
}

/** Premiers écrans (rapport, agent). Renvoie {chemins, replis} ; replis : captures en PNG faute de WebP. */
async function capturesEcran(onglet, vue, ctx, prefixe) {
  const chemins = {};
  let replis = 0;
  const cibles = vue.mobile ? { rapport: vue.largeur, agent: vue.largeur } : { rapport: 960, agent: 720 };
  for (const [nom, largeur] of Object.entries(cibles)) {
    const { tampon, extension, repli } = await capturerPremierEcran(onglet, vue, largeur);
    chemins[nom] = `captures/ecrans/${prefixe}-${largeur}.${extension}`;
    if (repli) replis += 1;
    writeFileSync(join(ctx.dossierWeb, chemins[nom]), tampon);
  }
  return { chemins, replis };
}

/** Mesures, captures brutes, contrastes et focus. */
async function mesurer(onglet, vue, ctx, prefixe, exclus) {
  const brut = await evaluer(onglet, `__sda.mesurer(${JSON.stringify({ exclus })})`, 120000);
  const pleine = await capturerPleinePage(onglet, vue, brut.hauteurDoc);
  const sansTexte = await capturerSansTexte(onglet, vue, brut.hauteurDoc);
  writeFileSync(join(ctx.dossierWeb, 'brut', `${prefixe}.png`), pleine.png);
  writeFileSync(join(ctx.dossierWeb, 'brut', `${prefixe}-sans-texte.png`), sansTexte.png);
  const contrastes = resumerContrastes(brut.contrastes, sansTexte.image);
  const ecrans = await capturesEcran(onglet, vue, ctx, prefixe);
  const focus = vue.nom === 'desktop' ? await parcoursClavier(onglet) : null;
  return { brut, contrastes, ecrans: ecrans.chemins, replis: ecrans.replis, focus, tronque: pleine.tronque };
}

/**
 * État scellé de la vue : rien qui dépende de la machine. L'instabilité (délai), la version du navigateur et les
 * noms des polices du système vont dans le diagnostic (diagnostic()).
 */
function etatVue(bandeau, exclus, mesures, polices, nav) {
  return {
    statut: 'ok', http: nav.http, bandeau: bandeau.bandeau, policesSysteme: polices.some((p) => p.systeme),
    zonesMouvantes: (mesures.brut.mouvantes ?? []).slice(0, 5), zonesMouvantesTotal: exclus.length,
    hauteurDoc: mesures.brut.hauteurDoc, tronque: mesures.tronque,
  };
}

/** Assemble le fichier scellé d'une vue. */
function assembler(page, vue, parties) {
  const { nav, bandeau, exclus, mesures, completes } = parties;
  const { brut } = mesures;
  const { elements, polices } = completes;
  return sceller({
    version: 1, script: 'collecteur v1', page: page.id, gabarit: page.gabarit, url: page.url, vue: vue.nom,
    fenetre: [vue.largeur, vue.hauteur, 1],
    etat: etatVue(bandeau, exclus, mesures, polices, nav),
    empreintes: brut.empreintes, document: brut.document, styles: brut.styles,
    captures: { brute: `brut/${page.id}-${vue.nom}.png`, ...mesures.ecrans, bandeau: bandeau.capture },
    contrastes: mesures.contrastes, composants: brut.composants, titres: brut.titres, champs: brut.champs,
    formulaires: brut.formulaires, groupes: brut.groupes, liens: brut.liens, images: brut.images, cadres: brut.cadres,
    cibles: brut.cibles, navigation: brut.navigation, erreurs: brut.erreurs, etatsVides: brut.etatsVides,
    icones: brut.icones, blocs: brut.blocs, textes: brut.textes, focus: mesures.focus,
    recouvrements: { part: bandeau.recouvrements.part, couvrants: bandeau.recouvrements.couvrants.map((x) => x.e),
      occultees: bandeau.recouvrements.occultees.map(({ e, type, v }) => ({ e, type, v })) },
    elements,
  });
}

/** Vue refusée ou en erreur : fichier minimal scellé. */
function vueVide(page, vue, nav, statut) {
  return sceller({
    version: 1, script: 'collecteur v1', page: page.id, gabarit: page.gabarit, url: page.url, vue: vue.nom,
    fenetre: [vue.largeur, vue.hauteur, 1],
    etat: { statut, http: nav.http ?? null, motif: nav.erreur ?? null },
  });
}

/** Statut d'une navigation refusée : hors-origine (redirection vers une autre origine) ou refusee. */
const statutRefus = (nav) => (nav.erreur === 'hors-origine' ? 'hors-origine' : 'refusee');

/**
 * Diagnostic d'une vue (non scellé) : ce qui dépend de la machine ou du moment. instable : plafond de stabilité
 * atteint ou environnement non fixé (motifsInstable) ; echecsCdp : appels refusés qui ont pu changer les mesures.
 */
function diagnostic(onglet, ctx, { debut, depuis, nav, preparation, stab = null, completes = null, replis = 0 }) {
  const motifsInstable = [...(stab?.instable ? ['plafond-stabilite'] : []), ...preparation.nonFixes];
  return {
    duree: Date.now() - debut, nav, chrome: ctx.majeure ? String(ctx.majeure) : null, produit: ctx.produit ?? null,
    instable: motifsInstable.length > 0, motifsInstable, polices: completes?.polices ?? [],
    echecsCdp: { ...(completes?.echecs ?? {}), capturesPng: replis, garde: onglet.echecsGarde ?? 0, messagesIllisibles: onglet.cdp.illisibles?.() ?? 0 },
    bloquees: onglet.bloquees.slice(depuis.bloquees), refus: onglet.refus.slice(depuis.refus),
    ecrituresBloquees: ecrituresBloquees(onglet.refus.slice(depuis.refus)),
  };
}

/**
 * Collecte une vue. Renvoie {mesures (bloc scellé), diag (non scellé, avec instable), sessionPerdue?}.
 * ctx : {dossierWeb, majeure, produit, userAgent, langue, fuseau, bandeaux, origine, connexion}.
 */
export async function collecterVue(onglet, page, nomVue, ctx) {
  const vue = VUES[nomVue];
  const debut = Date.now();
  mkdirSync(join(ctx.dossierWeb, 'brut'), { recursive: true });
  mkdirSync(join(ctx.dossierWeb, 'captures', 'ecrans'), { recursive: true });
  const depuis = { bloquees: onglet.bloquees.length, refus: onglet.refus.length };
  const preparation = await preparerVue(onglet, vue, ctx);
  const nav = await aller(onglet, page.url);
  const vide = (statut) => ({ mesures: vueVide(page, vue, nav, statut), diag: diagnostic(onglet, ctx, { debut, depuis, nav, preparation }) });
  if (nav.bloquee) return vide(statutRefus(nav));
  if (nav.erreur) return vide('erreur');
  if (new URL(nav.urlFinale).origin !== ctx.origine) return vide('hors-origine');
  if (ctx.connexion === 'compte-test' && await evaluer(onglet, '[...document.querySelectorAll("input[type=password]")].some((e) => e.checkVisibility())')) {
    return { ...vide('session-perdue'), sessionPerdue: true };
  }
  await stabiliser(onglet);
  const stab = await defiler(onglet, vue);
  await evaluer(onglet, '__sda.figerAnimations()');
  const prefixe = `${page.id}-${vue.nom}`;
  const bandeau = await traiterBandeau(onglet, vue, ctx, prefixe);
  const exclus = await zonesMouvantes(onglet);
  const mesures = await mesurer(onglet, vue, ctx, prefixe, exclus);
  const completes = await completerElements(onglet, mesures, bandeau.recouvrements);
  const bloc = assembler(page, vue, { nav, bandeau, exclus, mesures, completes });
  const replis = bandeau.replis + mesures.replis;
  return { mesures: bloc, diag: diagnostic(onglet, ctx, { debut, depuis, nav, preparation, stab, completes, replis }) };
}
