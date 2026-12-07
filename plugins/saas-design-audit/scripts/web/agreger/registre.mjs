// saas-design-audit : registre des règles web implémentées. Une règle du référentiel absente d'ici sort en
// « non-mesurable » avec details « non implémentée ». Chaque fonction reçoit (ctx, regle) et rend une mesure.

import * as coherence from './coherence.mjs';
import * as composants from './composants.mjs';
import * as a11y from './accessibilite.mjs';
import * as nav from './navigation.mjs';
import * as ergo from './ergonomie.mjs';
import * as frm from './formulaires.mjs';
import * as txt from './redaction.mjs';
import * as juges from './juges.mjs';

/**
 * Règles qui comparent les écrans entre eux : mesurées sur toutes les pages retenues. Les autres ne regardent
 * que les pages détaillées (les 3 à 5 écrans choisis).
 */
export const PORTEE_COHERENCE = Object.freeze(new Set([
  'COH-COULEURS-PROCHES', 'COH-COULEURS-DISTINCTES', 'COH-ECHELLE-TYPO', 'COH-ECHELLE-ESPACEMENT', 'COH-RAYONS', 'COH-OMBRES',
  'COH-VARIANTES-INCOHERENTES', 'ERG-COH-STYLE-BOUTON', 'ERG-COH-FRM', 'ERG-COH-ENTETE', 'ERG-COH-LIBELLES',
  'TXT-REGISTRE-TU-VOUS', 'TXT-BOUTON-MODE', 'TXT-BOUTON-PERSONNE', 'TXT-CASSE-MIXTE', 'TXT-TYPO-APOSTROPHE',
  'TXT-TERME-SYNONYMES', 'TXT-TERME-VARIANTE-ORTHO', 'TXT-TITRE-PAGE-UNIQUE',
]));

export const IMPLEMENTATIONS = Object.freeze({
  'COH-COULEURS-PROCHES': coherence.couleursProches,
  'COH-COULEURS-DISTINCTES': coherence.couleursDistinctes,
  'COH-ECHELLE-TYPO': coherence.echelleTypo,
  'COH-ECHELLE-ESPACEMENT': coherence.echelleEspacement,
  'COH-RAYONS': coherence.rayonsDistincts,
  'COH-OMBRES': coherence.ombresDistinctes,
  'COH-VARIANTES-INCOHERENTES': composants.variantesIncoherentes,
  'ERG-COH-STYLE-BOUTON': composants.styleBoutonPrimaire,
  'ERG-COH-FRM': composants.conventionsFormulaires,
  'ERG-COH-ENTETE': nav.entetes,
  'TXT-REGISTRE-TU-VOUS': txt.registre,
  'TXT-BOUTON-MODE': txt.boutonMode,
  'TXT-BOUTON-PERSONNE': txt.boutonPersonne,
  'TXT-BOUTON-GENERIQUE': txt.boutonGenerique,
  'TXT-CASSE-MIXTE': txt.casseMixte,
  'TXT-CASSE-FR-PHRASE': txt.casseFrancaise,
  'TXT-TYPO-ESPACE-PONCT': txt.espacePonctuation,
  'TXT-TYPO-APOSTROPHE': txt.apostrophes,
  'TXT-TERME-SYNONYMES': juges.termesSynonymes,
  'TXT-TERME-VARIANTE-ORTHO': txt.variantesOrtho,
  'ERG-COH-LIBELLES': nav.libellesParDestination,
  'TXT-LANGUE-MELANGE': txt.langueMelange,
  'TXT-JARGON-TECHNIQUE': txt.jargon,
  'TXT-LIEN-GENERIQUE': txt.lienGenerique,
  'TXT-LIEN-DOUBLON': txt.lienDoublon,
  'TXT-TITRE-PAGE-UNIQUE': txt.titresPages,
  'TXT-ERREUR-CODE-TECHNIQUE': txt.erreurCodeTechnique,
  'TXT-ERREUR-GENERIQUE': txt.erreurGenerique,
  'TXT-ERREUR-CAUSE-SOLUTION': juges.erreursCauseSolution,
  'ERG-ACTION-OCCULTEE': ergo.actionOccultee,
  'ERG-ACTION-PRIMAIRE-UNIQUE': ergo.primaireUnique,
  'ERG-ACTION-DOMINANCE': ergo.dominance,
  'ERG-ETAT-DESTRUCTIF-IDENT': ergo.destructifIdentifiable,
  'ERG-HIER-REGARD': juges.hierRegard,
  'ERG-H1-PRESENT': ergo.h1Present,
  'ERG-TITRES-ORDRE': ergo.titresOrdre,
  'ERG-TITRES-TAILLE': ergo.titresTaille,
  'ERG-TEXTE-CORPS': ergo.texteCorps,
  'ERG-TEXTE-MIN': ergo.texteMin,
  'ERG-TEXTE-LIGNE-LONGUEUR': ergo.longueurLigne,
  'ERG-TEXTE-INTERLIGNE': ergo.interligne,
  'ERG-FRM-LIBELLE-VISIBLE': frm.libelleVisible,
  'ERG-FRM-OBLIGATOIRE': frm.obligatoires,
  'ERG-FRM-TYPE-AUTOCOMPLETE': frm.typeAutocomplete,
  'ERG-FRM-MOBILE-16': frm.mobile16,
  'ERG-FRM-PROXIMITE': frm.proximite,
  'ERG-FRM-SOUMISSION': frm.soumission,
  'ERG-NAV-ACTIF': nav.navigationActive,
  'ERG-NAV-ACCUEIL': nav.logoAccueil,
  'ERG-NAV-AIDE': nav.accesAide,
  'ERG-CTRL-OVERLAY': ergo.recouvrement,
  'ERG-ETAT-VIDE': juges.etatsVides,
  'ERG-SIGN-ICONE-CONVENTION': juges.iconesSeules,
  'RGAA-3.2': a11y.contrastes,
  'RGAA-6.2': a11y.actionsSansNom,
  'RGAA-11.1': a11y.champsSansNom,
  'RGAA-11.5': a11y.groupesSansQuestion,
  'RGAA-1.1': a11y.imagesSansAlternative,
  'RGAA-1.3': a11y.alternativesSuspectes,
  'RGAA-8.3': a11y.langue,
  'RGAA-2.1': a11y.cadresSansTitre,
  'RGAA-10.7': a11y.focusInvisible,
  'RGAA-12.8': a11y.tabindexPositifs,
  'RGAA-12.9': a11y.piegeClavier,
  'RGAA-12.7': a11y.lienEvitement,
  'RGAA-10.11': a11y.reflow,
  'RGAA-10.4': a11y.zoomBloque,
  'RGAA-10.6': a11y.liensCouleurSeule,
  'WCAG-2.5.8': a11y.ciblesPetites,
  'ERG-FRM-ERREUR-STRUCTURE': a11y.erreursStructure,
});
