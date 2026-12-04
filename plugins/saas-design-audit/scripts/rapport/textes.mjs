// Andon : textes du rapport. Toute phrase vient du référentiel (lecteur de chaque règle, textes.json) ;
// le script ne fournit que des étiquettes de structure (titres de sections, « Que faire », unités).
//
// Clés de referentiel/textes.json lues par Andon (toutes facultatives : une clé absente est omise
// et listée dans la section Méthode) :
//   rapport.titre ({site}), rapport.perimetre ({pages}, {vues}, {connexion})
//   connexion.aucune, connexion.compte-test
//   avertissements.accessibilite ({criteres}), avertissements.couts, avertissements.budgetImages ({images}),
//   avertissements.fichierManquant ({fichier}), avertissements.regleInconnue ({id}), avertissements.aVerifier
//   encarts.portrait, encarts.quasiDoublon, encarts.defautNavigateur, encarts.tokenUnique, encarts.alertes,
//   encarts.fiabilite, encarts.ecrituresBloquees ({n}), encarts.nonVerifie, encarts.horsV1, encarts.aucunEcart, encarts.causeNonRetrouvee,
//   encarts.methode.{mesure,deduit,juge}, encarts.liens.{certain,probable,candidat}
//   stabilites.{styles,geometrie,pixels,texte}
//   libelles.* : remplace une étiquette de structure (mêmes clés que LIBELLES ci-dessous)

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chargerReferentiel } from '../lib/regles.mjs';
import { nombre } from './format.mjs';

/** Étiquettes de structure (pas des phrases) ; textes.json peut les remplacer par « libelles ». */
export const LIBELLES = Object.freeze({
  sommaire: 'Sommaire', allerContenu: 'Aller au contenu',
  essentiel: "L'essentiel", portrait: 'Le portrait', premiers: 'À traiter en premier',
  parDomaine: 'Les constats par domaine', accessibilite: 'Accessibilité', code: 'Le code',
  nonVerifie: "Ce qui n'a pas été vérifié", methode: 'Méthode', fiabilite: 'Fiabilité de la mesure',
  pourquoi: 'Pourquoi ça compte', queFaire: 'Que faire', preuve: 'Preuve', exemples: 'Exemples',
  autresExemples: 'Voir les autres exemples', source: 'Source', identifiant: 'Identifiant',
  origine: "D'où ça vient", seuils: 'Seuils appliqués', portee: 'Portée', candidats: 'Candidats jugés',
  desaccord: 'Désaccord sur', voirConstat: 'Voir le constat',
  couleurs: 'Couleurs', texte: 'Texte', fond: 'Fond', bordure: 'Bordure', typographie: 'Typographie',
  espacements: 'Espacements', rayonsOmbres: 'Rayons et ombres', rayons: 'Rayons', ombres: 'Ombres',
  composants: 'Composants', reference: 'référence', variantesVoulues: 'Variantes voulues',
  aFusionner: 'Presque pareilles, à fusionner', familles: 'Familles', graisses: 'Graisses',
  horsEchelle: 'hors échelle', surBase: 'sur la base', base: 'Base', specimen: 'Aa',
  quasiDoublons: 'Couleurs presque pareilles', neutres: 'Neutres', teintes: 'Teintes',
  couleursDistinctes: 'couleurs', presquePareilles: 'presque pareilles', taillesTexte: 'tailles de texte',
  variantesBouton: 'variantes de bouton', pagesAuditees: 'pages auditées',
  filtrer: 'Filtrer les constats', gravite: 'Gravité', domaine: 'Domaine', toutes: 'Toutes', tous: 'Tous',
  constatsAffiches: 'constats affichés', couts: "Coût d'un changement", fichiers: 'Fichiers concernés',
  autresCode: 'Autres constats du code', liens: 'Liens vers le code', alertes: 'Alertes',
  niveau: 'Niveau de confiance', topologie: 'Répartition', sansEcart: 'Règles sans écart relevé',
  pagesNonRetenues: 'Pages non retenues', fichiersAbsents: 'Fichiers absents', reglesInconnues: 'Règles absentes du référentiel',
  textesAbsents: 'Textes absents du référentiel', pages: 'Pages et gabarits', vues: 'Vues',
  versions: 'Versions', modes: 'Modes de vérification', capturesLimitees: 'Images limitées',
  chrome: 'Chrome', systeme: 'Système', vuesInstables: 'Vues instables', policesSysteme: 'Vues en police de repli',
  bandeaux: 'Bandeaux masqués', zonesMouvantes: 'Zones mouvantes exclues', stabilite: 'Classe de stabilité',
  aucun: 'aucun', aucune: 'aucune', plugin: 'Plugin', referentiel: 'Référentiel', site: 'Site',
  captureAbsente: 'Capture absente', signature: 'Rapport produit par saas-design-audit, de Katiro Studio',
  nonApplicable: 'Non applicable à ce produit', portraitChiffres: 'Le portrait en chiffres',
  constatsParGravite: 'Constats par gravité', premiersTrois: 'Les 3 constats à traiter en premier',
  occurrences: 'occurrences', surPages: 'sur', fichiersAtteints: 'Fichiers atteints', tousFichiers: 'Tous les fichiers',
  endroits: 'endroits', exemple: 'Exemple', sites: 'Emplacements', constat: 'Constat', auLieuDe: 'au lieu de',
  ligne: 'ligne', echelle: 'Échelle', ratio: 'ratio', deltaE: 'ΔE', styles: 'styles', page: 'Page', vue: 'Vue',
  adresse: 'Adresse', gabarit: 'Gabarit', titrePage: 'Titre', reglesConcernees: 'règles', candidatsAutres: 'Autres candidats',
});

/** Libellés par défaut du vocabulaire fixé par la table ronde (D9). */
const VOCABULAIRE = Object.freeze({
  gravites: { bloquant: 'Bloquant', majeur: 'Majeur', mineur: 'Mineur', conseil: 'Conseil' },
  modes: { mesure: 'Mesuré', deduit: 'Comparé entre pages', juge: 'Jugé sur capture' },
  verdicts: { ecart: 'Écart', 'sans-ecart': 'Aucun écart', 'a-verifier': 'À vérifier', 'non-repondu': 'Non répondu' },
  statuts: {
    'non-observe': 'Non observé', 'non-mesurable': 'Non mesurable', indetermine: 'Indéterminé',
    'a-juger': 'En attente de jugement', 'non-repondu': 'Non répondu', 'non-applicable': 'Non applicable',
    'a-verifier': 'À vérifier', 'sans-ecart': 'Aucun écart relevé', ecart: 'Écart',
  },
  domaines: {
    coherence: 'Cohérence visuelle', composants: 'Composants', redaction: 'Rédaction', ergonomie: 'Ergonomie',
    accessibilite: 'Accessibilité', code: 'Code', alertes: 'Alertes',
  },
  vues: { desktop: 'bureau', mobile: 'mobile', reflow: 'zoom à 320 px' },
  liens: { certain: 'Certain', probable: 'Probable', candidat: 'Candidat', 'non-retrouve': 'Non retrouvé' },
  classesStabilite: { styles: 'styles', geometrie: 'géométrie', pixels: 'pixels', texte: 'texte' },
  topologies: { 'un point': 'un point', 'peu de points': 'peu de points', disperse: 'dispersé', inconnu: 'inconnu' },
});

function lire(objet, chemin) {
  return chemin.split('.').reduce((o, cle) => (o && typeof o === 'object' ? o[cle] : undefined), objet);
}

/** Valeur affichable d'une accolade : nombres à la française, objets ignorés. */
function versTexte(valeur) {
  if (typeof valeur === 'number') return nombre(valeur);
  if (typeof valeur === 'string') return valeur;
  return null;
}

/** Remplit les accolades {cle} et {a.b} d'un modèle de texte ; une accolade sans valeur devient « ? ». */
export function remplir(modele, contexte = {}) {
  if (typeof modele !== 'string') return null;
  return modele.replace(/\{([a-zA-Z0-9_.]+)\}/g, (_, chemin) => versTexte(lire(contexte, chemin)) ?? '?');
}

/**
 * Crée l'accès aux textes : t(cle, contexte) rend une phrase de textes.json (ou null, et la clé est notée
 * comme absente) ; lib(cle) rend une étiquette de structure ; voc(famille, cle) un mot du vocabulaire.
 */
export function creerTextes(textesJson = {}) {
  const absents = new Set();
  const libelles = { ...LIBELLES, ...(textesJson.libelles ?? {}) };
  return {
    t(cle, contexte) {
      const modele = lire(textesJson, cle);
      if (typeof modele !== 'string') {
        absents.add(cle);
        return null;
      }
      return remplir(modele, contexte);
    },
    lib: (cle) => libelles[cle] ?? cle,
    voc: (famille, cle) => lire(textesJson, `${famille}.${cle}`) ?? VOCABULAIRE[famille]?.[cle] ?? cle,
    absents: () => [...absents].sort(),
  };
}

/** Charge les règles et textes.json du référentiel ; tolère un dossier absent ou incomplet. */
export function chargerTextesEtRegles(dossier) {
  if (!existsSync(dossier)) return { regles: new Map(), empreinte: null, textes: creerTextes({}), absent: true };
  const { regles, empreinte } = chargerReferentiel(dossier);
  const chemin = join(dossier, 'textes.json');
  const textesJson = existsSync(chemin) ? JSON.parse(readFileSync(chemin, 'utf8')) : {};
  return { regles, empreinte, textes: creerTextes(textesJson), absent: false };
}

/** Nombre de critères RGAA distincts portés par les règles du référentiel (pour l'avertissement légal). */
export function compterCriteresRgaa(regles) {
  const criteres = new Set();
  for (const regle of regles.values()) {
    for (const c of [].concat(regle.rgaa ?? [])) if (c) criteres.add(String(c));
  }
  return criteres.size;
}
