// Andon : modèle complet du rapport, calculé une fois puis rendu en HTML.
// Tout ce qui est choisi ici l'est par script, de façon stable (D4) : même entrée, même modèle.

import { GRAVITES } from '../lib/regles.mjs';
import { comparerConstats, construireConstats, creerContexte } from './constats.mjs';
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

function pagesRetenues(pages) {
  return (pages?.pages ?? []).filter((p) => p.retenue !== false);
}

function perimetre(donnees, textes) {
  if (!avecAuditWeb(donnees)) return null;
  const vues = donnees.portrait?.pages?.vues ?? ['desktop'];
  return textes.t('rapport.perimetre', {
    pages: donnees.portrait?.pages?.auditees ?? pagesRetenues(donnees.pages).length,
    vues: listeFrancaise(vues.map((v) => textes.voc('vues', v))),
    connexion: textes.t(`connexion.${donnees.audit.connexion ?? 'aucune'}`) ?? '',
  });
}

function comptes(ecarts, constats) {
  const parGravite = Object.fromEntries(GRAVITES.map((g) => [g, ecarts.filter((c) => c.gravite === g).length]));
  return { ...parGravite, aVerifier: constats.filter((c) => c.statut === 'a-verifier').length };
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
    premiers3: ecarts.slice(0, 3), premiers10: ecarts.slice(0, 10),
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
