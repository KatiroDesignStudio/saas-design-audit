# Après la v1

Réunion des listes « après la v1 » des trois positions de la table ronde (`table-ronde/designer.md` 1.7, `table-ronde/dev-code.md` 1.3, `table-ronde/dev-web.md` 1) et des retraits décidés dans `table-ronde.md` (D5, D12). Une ligne par sujet, avec sa raison. Rien ici n'est actif dans le référentiel.

## Retirées de la liste v1 (D12)

- `ERG-COH-ACTIONS-POSITION` : impossible de façon fiable sans parcourir l'outil.
- `ERG-ETAT-STABILITE` : le décalage de mise en page (CLS) varie d'un lancement à l'autre.

## Fonctions reportées

- Envoi des formulaires vides sur compte de test (D5) : rendrait observables `TXT-ERREUR-*` et `ERG-FRM-ERREUR-STRUCTURE`, reporté pour garder la v1 sans aucune action.
- Floutage automatique des données dans les captures : en v1, le compte réel est refusé à la place.

## Web : états qui demandent d'agir

- `ERG-ETAT-DESTRUCTIF-CONFIRM` : le test détruit précisément quand le défaut existe (pas de confirmation).
- `ERG-ETAT-SUCCES`, `TXT-BOUTON-CONFIRMATION-REPETE-VERBE` : exigent une action réelle ou une boîte ouverte.
- `ERG-ETAT-CHARGEMENT` : réseau bridé et actions scénarisées, à traiter dans un module de parcours.
- `ERG-NAV-PROFONDEUR` : exige un parcours complet, que le plafond de pages fausse.
- RGAA 11.11 et 11.12 (version complète) : exigent d'envoyer un formulaire.

## Web : géométrie fine et seuils sans source

- `ERG-ALIGN-PRESQUE`, `ERG-GRILLE-REGULARITE`, `ERG-PROX-TITRE` : fort taux de faux positifs (alignement optique, maçonnerie, filets).
- `ERG-TITRES-ECHELLE`, `ERG-ACTION-PLI` : conseils sans seuil normatif, bruit sur les outils denses.
- `ERG-NAV-FIL-ARIANE`, `ERG-NAV-NB-ENTREES`, `ERG-NAV-RECHERCHE` : seuils sans source, mal adaptés aux applications à identifiants.
- `ERG-FRM-NB-CHAMPS`, `ERG-FRM-LIBELLE-POSITION` (en absolu) : formulaires métier longs ou à libellé à gauche légitimes ; la cohérence (`ERG-COH-FRM`) suffit.
- Cartes et blocs répétés comme composants : signature trop instable en v1.

## Web : règles rares ou peu utiles au lecteur visé

- `ERG-LISIBILITE-IMAGE` : rare dans un outil en ligne ; les cas sortent déjà en « à vérifier » par `RGAA-3.2`.
- `ERG-TEXTE-JUSTIFIE`, `ERG-CTRL-AUTOPLAY` (RGAA 13.8) : rares dans un outil en ligne.
- `ERG-ETAT-404` : peu de valeur pour un responsable produit, laisse une trace chez le propriétaire du site.
- `COH-OPACITES`, `COH-Z-INDEX` : invisibles au lecteur, utiles seulement côté code.

## Rédaction

- `TXT-BOUTON-RESULTAT` : la question « peut-on prédire l'effet ? » n'a pas de grille fermée.
- `TXT-BOUTON-FORME-NOMINALE`, `TXT-BOUTON-LONGUEUR`, `TXT-CASSE-TOUT-MAJUSCULES` : faux positifs (navigation, bascules) ou seuil arbitraire.
- `TXT-REGISTRE-NOUS-ON`, `TXT-ERREUR-REPROCHE-LEXIQUE`, `TXT-ERREUR-TON` : lexiques trop ambigus (« on », « invalide », marques au ton joueur).
- `TXT-TYPO-GUILLEMETS`, `TXT-TYPO-GUILLEMETS-ESPACES`, `TXT-TYPO-UNITES-POURCENT`, `TXT-TYPO-ESPACES-PARASITES` : valeur faible face au bruit ; à rendre activables.
- `TXT-LANGUE-BALISAGE`, `TXT-SIGLE-NON-EXPLIQUE`, `TXT-ABREVIATION` : rappel limité aux listes.
- `TXT-TERME-RACINE` : racinisation sans dépendance trop coûteuse ; elle servirait à enrichir le lexique, pas à signaler.
- `TXT-LIEN-DESTINATION-TITRE` : demande une lemmatisation ; source non lue.
- `TXT-CHAMP-PLACEHOLDER-CONSIGNE`, `TXT-CHAMP-LIBELLE-LONG`, `TXT-TITRE-PONCTUATION-FINALE`, `TXT-TITRE-FORME`, `TXT-TITRE-PAGE-FORMAT`, `TXT-LIEN-URL-NU`, `TXT-ACTION-ELLIPSE-ETAPE` : conseils de finition, sources non lues.

## Accessibilité

- `WCAG-2.4.11`, RGAA 10.12, 10.13, 10.14, 12.11 : reposent sur le même parcours clavier ou survol ; deuxième lot une fois `RGAA-10.7` fiable.
- Critères de pertinence (RGAA 1.3 jugé, 2.2, 5.x, 8.6, 11.2, 11.7) et autres critères partiels ou manuels : un jugement de pertinence par un modèle n'est pas reproductible et risque de passer pour un audit.
- RGAA 8.2 : pas de validateur de code sans dépendance ni réseau.
- RGAA 8.4 et 8.7 : détection de langue au delà de listes de mots.
- RGAA 1.8 : demande une reconnaissance de texte dans les images.
- RGAA 4.x, 13.7, 13.8 : contenu des médias, flashs et mouvement hors de portée d'une capture.
- RGAA 7.5 : messages de statut, qui demandent d'agir.
- RGAA 10.4 (volet texte seul), 10.5, 13.9 : sans équivalent propre dans le navigateur piloté, ou coût élevé pour un gain faible.

## Code

- `COH-*` côté code (couleurs distinctes, échelles, rayons, ombres) : doublon avec le mode web, qui mesure ce qui s'affiche ; le scan garde l'inventaire pour relier les constats.
- `CODE-IMPORTANT` : peu parlant pour le lecteur visé, bruit des surcharges de bibliothèques ; compté dans `scan.json` sans règle.
- `CODE-SHADCN` comme règle : « modifié » sans référence amont est une heuristique faible ; ses parties utiles sont réparties dans d'autres règles.
- `ALERTE-CLE-DANS-BUNDLE` : dossier de build souvent absent, et lecture coûteuse de gros fichiers minifiés.
- Composants autres que bouton et champ texte dans `CODE-COMPOSANTS-DIVERS` (`Select`, `Modal`, `Card`) : une fois bouton et champ calibrés.
