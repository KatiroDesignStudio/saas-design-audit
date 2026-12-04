// saas-design-audit, mode code : blocs scellés de code/scan.json et mesures par règle.
// Aucun chemin absolu, aucune date, aucun nom de machine, aucune valeur de secret : chaque bloc passe
// par masquerProfond (tout texte relevé dans le JSX ou le CSS) avant d'être scellé.

import { sceller } from '../commun.mjs';
import { masquerProfond } from './alertes.mjs';
import { extraitLignes } from './analyse-depot.mjs';
import { composantEnglobant } from './englobant.mjs';
import { construireIndex } from './index-code.mjs';
import {
  alerteMesure, comptes, composantsDiversMesure, couleursEnDur, coutMesure, recopiesMesure, stylesInline,
  tauxRelie, themeSombre, tokenOrphelin, valeursReconnues,
} from './mesures.mjs';
import { comparerOctets, uniquesTries } from './outils.mjs';

export const SCRIPT = 'scanner.mjs v1';
const CATEGORIES_TOKENS = ['couleur', 'rayon', 'police', 'espacement', 'typo', 'ombre'];

/** Bloc scellé, tout texte masqué. */
const bloc = (donnees) => sceller(masquerProfond(donnees));

/** Définitions qui comptent comme tokens (hors correspondances @theme vers une variable). */
function definitionsTokens(e) {
  return e.inv.definitions.filter((d) => !(d.theme && /var\(/.test(d.valeur)));
}

function blocTokens(e) {
  const defs = definitionsTokens(e);
  const config = e.inv.config.colors.filter((c) => c.hex).map((c) => ({ nom: `colors.${c.nom}`, categorie: 'couleur', valeur: c.texte, fichier: c.fichier, ligne: c.ligne }));
  const tous = [...defs, ...config];
  const parCategorie = Object.fromEntries(CATEGORIES_TOKENS.map((c) => [c, uniquesTries(tous.filter((d) => d.categorie === c).map((d) => d.nom)).length]));
  const liste = tous.filter((d) => !d.sombre).map((d) => ({ nom: d.nom, valeur: d.hex ?? d.valeur, fichier: d.fichier, ligne: d.ligne }))
    .slice(0, 200);
  return bloc({ ...parCategorie, liste, configNonLue: e.inv.config.configNonLue });
}

function blocTheme(e) {
  const mesure = themeSombre(e.inv, { nextThemes: e.pile.nextThemes }, e.extrait);
  return bloc({ sombre: mesure.statut !== 'non-applicable', manquantsSombre: mesure.details?.manquants ?? [] });
}

function resumeCout(c) {
  return { reference: c.reference ?? null, tous: c.tous, atteints: c.atteints, topologie: c.topologie, liste: c.liste, ...(c.aCreer.length ? { aCreer: c.aCreer } : {}) };
}

/**
 * Mesures des alertes. CLE-API : seulement dans un fichier versionné ou sous src/ (sans git, tout fichier lu,
 * puisque le parcours écarte déjà ce que .gitignore exclut). ENV-COMMITE : niveau 2 si le .env porte un indice.
 */
function mesuresAlertes(e) {
  const { secrets, env, rls, suivis } = e.alertes;
  const role = secrets.filter((a) => a.id === 'ALERTE-SERVICE-ROLE');
  const versionne = (a) => e.git !== 'ok' || suivis.has(a.fichier) || /(^|\/)src\//.test(a.fichier);
  const cles = secrets.filter((a) => a.id === 'ALERTE-CLE-API' && versionne(a));
  const avecSecret = new Set(secrets.map((a) => a.fichier));
  return {
    'ALERTE-SERVICE-ROLE': alerteMesure(role, role.length),
    'ALERTE-CLE-API': alerteMesure(cles, cles.length),
    'ALERTE-ENV-COMMITE': alerteMesure(env, env.length === 0 ? 0 : env.some((a) => avecSecret.has(a.fichier)) ? 2 : 1),
    'ALERTE-RLS-ABSENTE': alerteMesure(rls, rls.length),
  };
}

/** Mesures de toutes les règles du mode code, par identifiant. */
export function mesuresRegles(e) {
  const nbCouleurs = uniquesTries(definitionsTokens(e).filter((d) => d.categorie === 'couleur').map((d) => d.nom)).length
    + e.inv.config.colors.filter((c) => c.hex).length;
  const ui = /(^|\/)components\/ui\//;
  return {
    'CODE-TAUX-RELIE': tauxRelie(e.inv, nbCouleurs, e.extrait),
    'CODE-COULEURS-EN-DUR': couleursEnDur(e.inv, e.extrait, ui),
    'CODE-VALEURS-RECONNUES': valeursReconnues(e.inv, e.extrait),
    'CODE-TOKEN-ORPHELIN': tokenOrphelin(e.inv, e.extrait),
    'CODE-THEME-SOMBRE': themeSombre(e.inv, { nextThemes: e.pile.nextThemes }, e.extrait),
    'CODE-COMPOSANTS-DIVERS': composantsDiversMesure(e.divers, e.extrait),
    'CODE-COMPOSANTS-RECOPIES': recopiesMesure(e.recopies, e.extrait),
    'CODE-STYLES-INLINE': stylesInline(e.inv, e.extrait),
    'CODE-COUT-COULEUR-PRINCIPALE': coutMesure(e.couts.couleurPrincipale, e.extrait),
    'CODE-COUT-POLICE': coutMesure(e.couts.police, e.extrait),
    'CODE-COUT-ARRONDI-BOUTONS': coutMesure(e.couts.arrondiBoutons, e.extrait),
    'CODE-COUT-MODE-SOMBRE': coutMesure(e.couts.modeSombre, e.extrait),
    'CODE-COUT-FOCUS': coutMesure(e.couts.focus, e.extrait),
    ...mesuresAlertes(e),
  };
}

/** Candidats recopiés avec leurs extraits et le composant qui les englobe (rangés dans index.json, lus par regles.mjs). */
function recopiesIndex(e) {
  return e.recopies.candidats.map((c, k) => ({
    id: `CODE-COMPOSANTS-RECOPIES:${k + 1}`,
    exacte: c.exacte, indice: c.indice, jetons: c.jetons,
    a: { ...extraitLignes(e.lus, c.a.fichier, c.a.ligneDebut, c.a.ligneFin), composant: composantEnglobant(e.lus, c.a.fichier, c.a.ligneDebut) },
    b: { ...extraitLignes(e.lus, c.b.fichier, c.b.ligneDebut, c.b.ligneFin), composant: composantEnglobant(e.lus, c.b.fichier, c.b.ligneDebut) },
    groupe: c.groupe.map((p) => ({ fichier: p.fichier, lignes: `${p.ligneDebut}-${p.ligneFin}` })),
  }));
}

/** Alertes du scan, triées, sans valeur (identifiant, fichier, ligne, type, longueur). */
function listeAlertes(e) {
  return [...e.alertes.secrets, ...e.alertes.env, ...e.alertes.rls]
    .sort((a, b) => comparerOctets(a.id, b.id) || comparerOctets(a.fichier, b.fichier) || a.ligne - b.ligne)
    .map((a) => ({ id: a.id, fichier: a.fichier, ligne: a.ligne, type: a.type, longueur: a.longueur }));
}

/**
 * code/scan.json complet, scellé par bloc. parametres : {front, baseRem, primaire}.
 * fichiers.git dit l'état de git ("ok", "absent", "indisponible") : il change l'alerte .env et la portée de CLE-API.
 */
export function construireScan(e, parametres) {
  const atteints = e.comptes.filter((f) => e.graphe.atteints.has(f.chemin)).length;
  const scan = {
    version: 1,
    script: SCRIPT,
    parametres: bloc(parametres),
    pile: bloc({ ...e.pile }),
    fichiers: bloc({
      empreinteDepot: e.empreinte, comptes: e.comptes.length, atteints, tests: e.tests, ignores: e.ignores,
      graphe: e.graphe.actif, entrees: e.graphe.entrees, nonAtteints: e.comptes.map((f) => f.chemin).filter((c) => !e.graphe.atteints.has(c)),
      git: e.git,
    }),
    tokens: blocTokens(e),
    theme: blocTheme(e),
    occurrences: bloc(comptes(e.inv.occurrences)),
    couts: bloc(Object.fromEntries(Object.entries(e.couts).map(([k, c]) => [k, resumeCout(c)]))),
    alertes: bloc({ liste: listeAlertes(e) }),
    mesures: bloc({ regles: mesuresRegles(e) }),
  };
  return sceller(scan);
}

/** code/index.json, scellé, tout texte masqué. */
export function construireIndexJson(e) {
  return bloc(construireIndex({ fichiers: e.lus, faits: e.faits, inv: e.inv, roles: e.roles, recopies: recopiesIndex(e) }));
}
