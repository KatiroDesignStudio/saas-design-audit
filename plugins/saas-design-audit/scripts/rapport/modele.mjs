// Andon : modèle complet du rapport, calculé une fois puis rendu en HTML.
// Tout ce qui est choisi ici l'est par script, de façon stable (D4) : même entrée, même modèle.

import { pagesRetenues } from '../lib/audit.mjs';
import { GRAVITES } from '../lib/regles.mjs';
import { aPointsAVerifier, comparerConstats, construireConstats, creerContexte } from './constats.mjs';
import { comparerTexte, dateFr, sansAccent } from './format.mjs';
import { appliquerJugements } from './liens.mjs';
import { avecAuditWeb, chiffresPresentation } from './presentation.mjs';
import { compterCriteresRgaa } from './textes.mjs';

/** « a », « a et b », « a, b et c ». */
const listeFrancaise = (mots) => (mots.length < 2 ? mots.join('') : `${mots.slice(0, -1).join(', ')} et ${mots.at(-1)}`);

export const DOMAINES_WEB = Object.freeze(['coherence', 'composants', 'redaction', 'ergonomie']);
const ORDRE_COUTS = Object.freeze([
  'CODE-COUT-COULEUR-PRINCIPALE', 'CODE-COUT-POLICE', 'CODE-COUT-ARRONDI-BOUTONS', 'CODE-COUT-MODE-SOMBRE', 'CODE-COUT-FOCUS',
]);
const STATUTS_NON_VERIFIES = Object.freeze(['non-observe', 'non-mesurable', 'indetermine', 'a-juger', 'non-repondu', 'non-applicable']);
const VISIBLES = new Set(['ecart', 'a-verifier']);

/** Hôte du site, réduit à des caractères sûrs pour un nom de fichier. */
export function hoteDe(url) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/[^a-z0-9.-]/g, '-') || 'site';
  } catch {
    return 'site';
  }
}

/**
 * Identifiant du site pour le nom du rapport : l'hôte de site.url, sinon (audit du code seul, site.url null)
 * site.nom sans accents, en minuscules, mots reliés par des tirets.
 */
export function identifiantSite(site) {
  const hote = site?.url ? hoteDe(site.url) : 'site';
  if (hote !== 'site') return hote;
  return sansAccent(site?.nom).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'site';
}

/** Périmètre en une phrase ; avec des écrans détaillés parmi les pages relevées, la phrase le dit. */
function perimetre(donnees, textes) {
  if (!avecAuditWeb(donnees)) return null;
  const vues = donnees.portrait?.pages?.vues ?? ['desktop'];
  const pages = donnees.portrait?.pages?.auditees ?? pagesRetenues(donnees.pages).length;
  const detaillees = donnees.portrait?.pages?.detaillees ?? pages;
  return textes.t(detaillees < pages ? 'rapport.perimetreDetail' : 'rapport.perimetre', {
    pages, detaillees,
    vues: listeFrancaise(vues.map((v) => textes.voc('vues', v))),
    connexion: textes.t(`connexion.${donnees.audit.connexion ?? 'aucune'}`) ?? '',
  });
}

function comptes(ecarts, constats) {
  const parGravite = Object.fromEntries(GRAVITES.map((g) => [g, ecarts.filter((c) => c.gravite === g).length]));
  // Constats qui ont au moins un point à vérifier, qu'ils soient aussi des écarts ou non : le même compte que le filtre.
  return { ...parGravite, aVerifier: constats.filter(aPointsAVerifier).length };
}

function partieCode(constats) {
  const code = constats.filter((c) => c.origine === 'code' && c.domaine !== 'alertes');
  if (!code.length) return null;
  const rangCout = (id) => ORDRE_COUTS.indexOf(id) === -1 ? ORDRE_COUTS.length : ORDRE_COUTS.indexOf(id);
  const couts = code.filter((c) => c.id.startsWith('CODE-COUT-'))
    .sort((a, b) => rangCout(a.id) - rangCout(b.id) || comparerTexte(a.id, b.id));
  return {
    couts,
    autres: code.filter((c) => !c.id.startsWith('CODE-COUT-') && VISIBLES.has(c.statut)),
    sansEcart: code.filter((c) => !c.id.startsWith('CODE-COUT-') && c.statut === 'sans-ecart'),
  };
}

function nonVerifie(constats, donnees) {
  const parStatut = STATUTS_NON_VERIFIES.map((statut) => ({
    statut, constats: constats.filter((c) => c.statut === statut).sort((a, b) => comparerTexte(a.id, b.id)),
  })).filter((g) => g.constats.length);
  return {
    parStatut,
    pagesNonRetenues: (donnees.pages?.pages ?? []).filter((p) => p.retenue === false),
    manquants: donnees.manquants,
  };
}

function parDomaine(constats, domaines) {
  return domaines.map((domaine) => ({
    domaine,
    visibles: constats.filter((c) => c.domaine === domaine && VISIBLES.has(c.statut) && c.origine === 'web'),
    sansEcart: constats.filter((c) => c.domaine === domaine && c.statut === 'sans-ecart' && c.origine === 'web'),
  }));
}

/** Statuts qui demandent une vérification à la main : la mesure ou le jugement n'a pas abouti. */
export const STATUTS_A_REPRENDRE = Object.freeze(['non-mesurable', 'non-repondu', 'a-juger', 'indetermine']);

/** Constats qui entrent dans le plan d'action : l'interface et le code, sans les alertes ni les coûts du code. */
const dansLePlan = (c) => c.domaine !== 'alertes' && !String(c.id).startsWith('CODE-COUT-');

/**
 * Plan d'action, pour une personne qui n'est pas designer : à corriger (écarts bloquants, majeurs, mineurs),
 * à faire (conseils), à vérifier (désaccord entre les deux passes, mesure ou jugement qui n'a pas abouti).
 * Chaque liste est triée comme les constats (gravité, pages, occurrences, identifiant).
 */
export function planAction(constats) {
  const plan = constats.filter(dansLePlan);
  const ecarts = plan.filter((c) => c.statut === 'ecart').sort(comparerConstats);
  const aVerifier = [
    ...plan.filter(aPointsAVerifier).sort(comparerConstats),
    ...plan.filter((c) => STATUTS_A_REPRENDRE.includes(c.statut)).sort((a, b) => comparerTexte(a.id, b.id)),
  ];
  return {
    aCorriger: ecarts.filter((c) => c.gravite !== 'conseil'),
    aFaire: ecarts.filter((c) => c.gravite === 'conseil'),
    aVerifier,
  };
}

/** Liens vers le code (jugements des candidats déjà appliqués), indexés par constat puis par numéro d'exemple (1 pour le premier). */
function indexerLiens(liens) {
  const index = new Map();
  for (const lien of liens?.liens ?? []) {
    const cle = `${lien.constat}#${lien.exemple}`;
    index.set(cle, [...(index.get(cle) ?? []), lien]);
  }
  return index;
}

/** Construit le modèle du rapport à partir des données lues et du référentiel. */
export function construireModele(donnees, referentiel) {
  const { regles, textes } = referentiel;
  const pagesTotal = donnees.portrait?.pages?.auditees ?? pagesRetenues(donnees.pages).length;
  const ctx = creerContexte({ regles, verdicts: donnees.verdicts, aJuger: donnees.aJuger, pagesTotal });
  const constats = construireConstats(donnees, ctx);
  // Les constats de l'interface (mode web) ; la partie code a ses propres comptes.
  const ecarts = constats.filter((c) => c.statut === 'ecart' && c.origine === 'web').sort(comparerConstats);
  const ecartsCode = constats.filter((c) => c.statut === 'ecart' && c.origine === 'code' && c.domaine !== 'alertes');
  const site = donnees.audit.site ?? {};
  const liens = appliquerJugements(donnees.liens, donnees.verdicts, donnees.aJuger);
  const code = partieCode(constats);
  const alertes = constats.filter((c) => c.domaine === 'alertes' && c.statut === 'ecart');
  return {
    site: { nom: site.nom ?? hoteDe(site.url), url: site.url ?? '', hote: identifiantSite(site) },
    date: donnees.audit.date ?? '', dateTexte: dateFr(donnees.audit.date),
    perimetre: perimetre(donnees, textes), audit: donnees.audit, portrait: donnees.portrait,
    fiabiliteMachine: donnees.portraitDiag ?? null,
    pages: new Map((donnees.pages?.pages ?? []).map((p) => [p.id, p])), listePages: donnees.pages?.pages ?? [],
    constats, ecarts, comptes: comptes(ecarts, constats.filter((c) => c.origine === 'web')),
    comptesCode: comptes(ecartsCode, constats.filter((c) => c.origine === 'code')),
    premiers3: ecarts.slice(0, 3), plan: planAction(constats),
    domaines: parDomaine(constats, DOMAINES_WEB), accessibilite: parDomaine(constats, ['accessibilite'])[0],
    code, alertes, presentation: chiffresPresentation({ donnees, pagesTotal, constats, code, liens, alertes }),
    liens: indexerLiens(liens), listeLiens: liens?.liens ?? [],
    nonVerifie: nonVerifie(constats, donnees),
    inconnues: constats.filter((c) => !c.connue).map((c) => c.id).sort(),
    criteresRgaa: compterCriteresRgaa(regles),
    versions: {
      plugin: donnees.audit.plugin ?? null, referentiel: referentiel.empreinte,
      referentielWeb: donnees.reglesWeb?.referentiel ?? null, referentielCode: donnees.reglesCode?.referentiel ?? null,
    },
    textes,
  };
}
