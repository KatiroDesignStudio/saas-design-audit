// Andon : textes du rapport. Toute phrase vient du référentiel (lecteur de chaque règle, textes.json) ;
// le script ne fournit que des étiquettes de structure (titres de sections, « Que faire », unités).
//
// Clés de referentiel/textes.json lues par Andon (toutes facultatives : une clé absente est omise
// et listée dans la section Méthode) :
//   rapport.titre ({site}), rapport.perimetre ({pages}, {vues}, {connexion}),
//   rapport.perimetreDetail ({detaillees}, {pages}, {vues}, {connexion}), avertissements.sansCode
//   connexion.aucune, connexion.compte-test
//   avertissements.accessibilite ({criteres}), avertissements.couts, avertissements.budgetImages ({images}),
//   avertissements.fichierManquant ({fichier}), avertissements.regleInconnue ({id}), avertissements.aVerifier
//   encarts.portrait, encarts.composants, encarts.quasiDoublon, encarts.defautNavigateur, encarts.tokenUnique, encarts.alertes,
//   encarts.fiabilite, encarts.ecrituresBloquees ({n}), encarts.nonVerifie, encarts.horsV1, encarts.aucunEcart, encarts.causeNonRetrouvee,
//   plan.{chapeau,aucun,a-verifier,non-mesurable,indetermine,a-juger,non-repondu} (plan d'action)
//   encarts.methode.{mesure,deduit,juge}, encarts.liens.{certain,probable,candidat}
//   stabilites.{styles,geometrie,pixels,texte}
//   vocabulaire (fixé par la table ronde, D9) : modes, gravites, verdicts, statuts, domaines, vues, liens,
//   classesStabilite, topologies ; un mot absent s'affiche par sa clé et est listé comme les autres textes absents
//   signature.rapport, signature.rapportCode et signature.rapportCodeSeul (pied du rapport : l'équipe de l'audit
//   web, web et code, ou code seul), signature.web et signature.code (fin de la présentation, par le résumé)
//   libelles.* : remplace une étiquette de structure (mêmes clés que LIBELLES ci-dessous)

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chargerReferentiel } from '../lib/regles.mjs';
import { nombre } from './format.mjs';

/** Étiquettes de structure (pas des phrases) ; textes.json peut les remplacer par « libelles ». */
export const LIBELLES = Object.freeze({
  sommaire: 'Sommaire', allerContenu: 'Aller au contenu', lienGithub: 'Le plugin sur GitHub',
  essentiel: "L'essentiel", portrait: 'Inventaire UI', plan: "Plan d'action",
  aCorriger: 'À corriger', aFaire: 'À faire', aVerifier: 'À vérifier', enOrdre: 'En ordre', queFaireCourt: 'Que faire :',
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
  variantesBouton: 'styles de bouton', pagesAuditees: 'pages auditées', ecransDetailles: 'écrans audités en détail',
  pagesRelevees: 'pages relevées pour la cohérence',
  naturePlein: 'plein', natureBordure: 'à bordure', natureFondClair: 'sur fond clair', natureTexte: 'texte', natureIcone: 'à icône seule', comme: 'comme',
  filtrer: 'Filtrer les constats', gravite: 'Gravité', domaine: 'Domaine', toutes: 'Toutes', tous: 'Tous',
  constatsAffiches: 'constats affichés', couts: "Coût d'un changement", fichiers: 'Fichiers concernés',
  autresCode: 'Autres constats du code', liens: 'Liens vers le code', alertes: 'Alertes',
  niveau: 'Niveau de confiance', topologie: 'Répartition', sansEcart: 'Règles sans écart relevé',
  pagesNonRetenues: 'Pages non retenues', fichiersAbsents: 'Fichiers absents', reglesInconnues: 'Règles absentes du référentiel',
  textesAbsents: 'Textes absents du référentiel', pages: 'Pages et gabarits', vues: 'Vues',
  versions: 'Versions', modes: 'Modes de vérification', capturesLimitees: 'Images limitées',
  chrome: 'Chrome', systeme: 'Système', vuesInstables: 'Vues instables', policesSysteme: 'Vues en police de repli',
  bandeaux: 'Bandeaux masqués', clavierTronque: 'Parcours au clavier arrêté au plafond (fin de page non vérifiée)', zonesMouvantes: 'Zones mouvantes exclues', stabilite: 'Classe de stabilité',
  aucun: 'aucun', aucune: 'aucune', plugin: 'Plugin', referentiel: 'Référentiel', site: 'Site',
  captureAbsente: 'Capture absente',
  nonApplicable: 'Non applicable à ce produit', portraitChiffres: "L'inventaire UI en chiffres",
  constatsParGravite: 'Constats par gravité', premiersTrois: 'Les 3 constats à traiter en premier',
  occurrences: 'occurrences', surPages: 'sur', fichiersAtteints: 'Fichiers atteints', tousFichiers: 'Tous les fichiers',
  endroits: 'endroits', exemple: 'Exemple', sites: 'Emplacements', constat: 'Constat', auLieuDe: 'au lieu de',
  ligne: 'ligne', echelle: 'Échelle', ratio: 'ratio', deltaE: 'ΔE', styles: 'styles', page: 'Page', vue: 'Vue',
  plusDe: 'plus de', moinsDe: 'moins de',
  adresse: 'Adresse', gabarit: 'Gabarit', titrePage: 'Titre', reglesConcernees: 'règles', candidatsAutres: 'Autres candidats',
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
    voc(famille, cle) {
      const mot = lire(textesJson, `${famille}.${cle}`);
      if (typeof mot === 'string') return mot;
      absents.add(`${famille}.${cle}`);
      return cle;
    },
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
