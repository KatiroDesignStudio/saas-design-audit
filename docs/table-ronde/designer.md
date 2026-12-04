# Table ronde : position du designer UX/UI

Position, pas panorama. Lu : cadrage, recherches ergonomie, rédaction (0 à 2.12), cohérence et code (0 à 4, 7), accessibilité (0, 1, 4, 5).

## 1. Les règles de la v1

### 1.1 Critères de choix (appliqués à chaque règle)

1. **Le lecteur voit le problème** sur une capture ou dans une phrase, sans culture design system.
2. **Verdict stable** : mesuré ou comparé avec un seuil sourcé ou logique (présence, égalité, inversion), ou jugé avec une grille fermée (section 2).
3. **Faux positifs tenables sur un SaaS** (tableaux denses, barres latérales, icônes, applications monopage).
4. **Aucune action à effet de bord** : sauf l'option explicite de la section 4 (Q6).
5. **Plafond de gravité** : une règle dont le seuil est marqué « sans source solide » ne dépasse pas **mineur** tant que les essais ne l'ont pas calibrée (`calibre: false` dans le référentiel). Une règle de rédaction dont la source est NON LU ou EXTRAIT reste **conseil** si son seuil n'est pas logique.

Propriétaires : cohérence visuelle, composants, rédaction : Mura. Ergonomie : Muri. Accessibilité : Pokayoke. Mode : m = mesuré, d = déduit (comparé), j = jugé. Gravités : B bloquant, Ma majeur, Mi mineur, C conseil.

### 1.2 Cohérence visuelle (6)

| Identifiant (ce qu'il absorbe) | Mode | Pourquoi ça compte pour le lecteur | Gravité |
|---|---|---|---|
| COH-COULEURS-PROCHES | d | Des couleurs « presque pareilles » (ΔE00 ≤ 2) : même intention, valeurs différentes, l'interface paraît bricolée | Mi |
| COH-COULEURS-DISTINCTES | m | Le nombre réel de couleurs affichées, par rôle (texte, fond, bordure), neutres à part | C, Mi au-delà de 60 |
| COH-ECHELLE-TYPO (familles, tailles, hors échelle) | m | Trop de tailles ou de polices : la hiérarchie se brouille et chaque écran se refait à la main | Mi |
| COH-ECHELLE-ESPACEMENT (ERG-GRILLE-ESPACEMENT) | m | Espacements hors de toute base (4 ou 8 px) : rythme irrégulier, écrans qui « flottent » | Mi |
| COH-RAYONS | m | Coins arrondis différents d'un composant à l'autre : signe visible de dérive | Mi |
| COH-OMBRES | m | Élévations multiples sans logique : profondeur incohérente | C |

### 1.3 Composants (5)

| Identifiant (ce qu'il absorbe) | Mode | Pourquoi ça compte | Gravité |
|---|---|---|---|
| COH-VARIANTES-INCOHERENTES (boutons, champs, cases et interrupteurs) | d | « 7 boutons presque pareils » : écart de 1 ou 2 propriétés de géométrie ou de typo, à fusionner | Mi |
| ERG-COH-STYLE-BOUTON (volet signature primaire unique) | d | Deux styles d'action principale : l'utilisateur ne sait plus lequel compte | Mi |
| ERG-COH-FRM (TXT-CHAMP-PONCTUATION-LIBELLE, TXT-CHAMP-OBLIGATOIRE-MARQUE, ERG-FRM-LIBELLE-POSITION en relatif) | d | Chaque formulaire a ses conventions : position du libellé, « : », astérisque | Mi |
| ERG-COH-ACTIONS-POSITION | d | « Enregistrer » change de place d'un écran à l'autre du même type | Mi |
| ERG-COH-ENTETE (ERG-COH-PIED, barre latérale, RGAA 12.2) | d | La navigation persistante change d'une page à l'autre : on se perd | Ma si entrées ou ordre changent, Mi sinon |

### 1.4 Rédaction (19)

| Identifiant (ce qu'il absorbe) | Mode | Pourquoi ça compte | Gravité |
|---|---|---|---|
| TXT-REGISTRE-TU-VOUS | m | Tu et vous dans le même produit : la voix de la marque se contredit | Ma |
| TXT-BOUTON-MODE | d | « Enregistrer » et « Créez » côte à côte : produit écrit par plusieurs mains | Mi |
| TXT-BOUTON-PERSONNE | d | « Mon compte » et « Vos factures » mélangés | Mi |
| TXT-BOUTON-GENERIQUE (ERG-FRM-SOUMISSION volet libellé, RGAA 11.9 volet générique) | m | « OK », « Valider » : on ne sait pas ce qui va se passer | Mi |
| TXT-CASSE-MIXTE | d | Majuscules à chaque mot ici, pas là : finition inégale | Mi |
| TXT-CASSE-FR-PHRASE | m | « Mes Commandes » : calque de l'anglais, se voit tout de suite en français | Mi |
| TXT-TYPO-ESPACE-PONCT | m | Ponctuation française sans espace : signe de traduction ou de négligence | C |
| TXT-TYPO-APOSTROPHE (TXT-TYPO-POINTS-SUSPENSION, volets mélange seulement) | d | Deux apostrophes, deux « … » : seul le mélange est relevé | C |
| TXT-TERME-SYNONYMES | d | « Supprimer » ici, « Effacer » là : l'utilisateur croit à deux actions | Ma si connexion, achat ou suppression, Mi sinon |
| TXT-TERME-VARIANTE-ORTHO | m | « e-mail », « email », « Email » | Mi |
| ERG-COH-LIBELLES (TXT-LIEN-NOMS-DIFFERENTS) | d | Même destination, libellés différents dans la navigation | Mi |
| TXT-LANGUE-MELANGE (ERG-SIGN-LANG volet 20 %) | m | Boutons restés en anglais dans une interface française | Ma sur une action, Mi ailleurs |
| TXT-JARGON-TECHNIQUE | m | « Token », « payload » face à un public non technique (actif selon Nemawashi) | Mi |
| TXT-LIEN-GENERIQUE (ERG-SIGN-LIEN-INTITULE, RGAA 6.1 volet générique) | m | « En savoir plus » : on ne sait pas où l'on va | Mi |
| TXT-LIEN-DOUBLON (TXT-ACTION-DOUBLON, ERG-SIGN-LIEN-INTITULE volet doublon) | d | Même libellé, deux destinations | Mi |
| TXT-TITRE-PAGE-UNIQUE (RGAA 8.5, 8.6 volet unicité) | d | Tous les onglets du navigateur portent le même nom | Ma |
| TXT-ERREUR-CODE-TECHNIQUE | m | « Error 500 », « undefined » montrés à l'utilisateur | Ma |
| TXT-ERREUR-GENERIQUE | m | « Une erreur est survenue » : impasse | Ma, Mi si un bouton « Réessayer » est présent |
| TXT-ERREUR-CAUSE-SOLUTION (ERG-FRM-ERREUR-TEXTE, RGAA 11.11 indicatif) | j | Le message ne dit ni quoi ni comment corriger. Conditionnel (erreur observée) | Ma si cause et solution manquent, Mi sinon |

### 1.5 Ergonomie (25)

| Identifiant (ce qu'il absorbe) | Mode | Pourquoi ça compte | Gravité |
|---|---|---|---|
| ERG-ACTION-OCCULTEE | m | Un bandeau ou un widget couvre l'action principale : on ne peut pas cliquer | B si action primaire, Ma sinon |
| ERG-ACTION-PRIMAIRE-UNIQUE | m | Trop d'actions accentuées dans une vue : rien ne ressort | Mi |
| ERG-ACTION-DOMINANCE | m | L'action secondaire se voit plus que la principale | Mi |
| ERG-ETAT-DESTRUCTIF-IDENT | m | « Supprimer » stylé comme l'action principale ou collé à elle | Mi |
| ERG-HIER-REGARD | j | Au premier regard, ni le titre ni l'action principale ne ressortent | Mi |
| ERG-H1-PRESENT (ERG-H1-UNIQUE, RGAA 9.1 volet h1) | m | Pas de titre principal (ou plusieurs) : écran sans repère | Mi |
| ERG-TITRES-ORDRE (RGAA 9.1 volet sauts) | m | Niveaux de titres sautés : structure confuse pour les aides techniques | Mi |
| ERG-TITRES-TAILLE (ERG-TITRES-POIDS) | m | Un titre de section plus petit que son sous-titre, ou pareil que le texte | Mi |
| ERG-TEXTE-CORPS | m | Texte courant trop petit. Seuil 14 px pour outil métier, 16 px grand public | Mi |
| ERG-TEXTE-MIN | m | Trop de texte sous 12 px, ou un contrôle sous 12 px | Mi |
| ERG-TEXTE-LIGNE-LONGUEUR | m | Lignes de plus de 80 caractères : lecture fatigante | Mi |
| ERG-TEXTE-INTERLIGNE | m | Lignes serrées (moins de 1,3) | Mi |
| ERG-FRM-LIBELLE-VISIBLE (ERG-FRM-PLACEHOLDER, TXT-CHAMP-PLACEHOLDER-SEUL) | m | Le placeholder sert de libellé : il disparaît dès qu'on tape | Ma, Mi pour une recherche seule |
| ERG-FRM-OBLIGATOIRE | m | Champs obligatoires non signalés : on le découvre à l'envoi | Mi |
| ERG-FRM-TYPE-AUTOCOMPLETE (RGAA 11.13) | m | Le navigateur ne peut pas préremplir, le clavier mobile est le mauvais | Mi |
| ERG-FRM-MOBILE-16 | m | Sur iPhone, l'écran zoome à chaque champ | Mi |
| ERG-FRM-PROXIMITE | m | Le libellé est plus près du champ d'avant que du sien | Mi |
| ERG-FRM-SOUMISSION (volet présence) | m | Formulaire sans bouton d'envoi visible | Mi |
| ERG-NAV-ACTIF | m | On ne voit pas où l'on est dans la navigation | Ma si aucun repère, Mi sinon |
| ERG-NAV-ACCUEIL | m | Le logo ne ramène pas à l'accueil | Mi |
| ERG-NAV-AIDE (WCAG 3.2.6) | m | Aucun accès à l'aide ou au contact | C, Mi sur outil transactionnel |
| ERG-ETAT-STABILITE | m | La page saute pendant le chargement (CLS, seuils web.dev) | Mi au-delà de 0,1, Ma au-delà de 0,25 |
| ERG-CTRL-OVERLAY | m | Bandeaux et widgets couvrent une grande part de l'écran à l'arrivée | Mi |
| ERG-ETAT-VIDE | j | Liste vide sans explication ni suite. Conditionnel (état vide observé) | Ma si zone muette, Mi sinon |
| ERG-SIGN-ICONE-CONVENTION | j | Icône seule hors des conventions, sans libellé ni infobulle | Mi |

### 1.6 Accessibilité (17, script seul)

| Identifiant (ce qu'il absorbe) | Mode | Pourquoi ça compte | Gravité |
|---|---|---|---|
| RGAA-3.2 | m | Texte trop pâle sur son fond (4,5:1 ; 3:1 grand texte). Fonds non calculables : « à vérifier » | Ma |
| RGAA-6.2 (ERG-SIGN-ICONE-NOM, RGAA 11.9 volet vide) | m | Bouton ou lien muet pour un lecteur d'écran | Ma |
| RGAA-11.1 (ERG-FRM-NOM-ACCESSIBLE) | m | Champ sans nom accessible | Ma |
| RGAA-11.5 (RGAA 11.6, ERG-FRM-GROUPES) | m | Groupe de choix sans question annoncée | Ma radios, Mi cases |
| RGAA-1.1 (volet absence) | m | Image d'information sans alternative | Ma |
| RGAA-1.3 (volet mesuré : nom de fichier, « image », doublon du texte voisin) | m | Alternative inutile | Mi |
| RGAA-8.3 (ERG-SIGN-LANG volet `lang`) | m | Langue absente : lecture avec le mauvais accent | Ma |
| RGAA-2.1 | m | Cadre sans titre | Mi |
| RGAA-10.7 | m | Au clavier, on ne voit pas où est le focus (différence de pixels nulle) | Ma |
| RGAA-12.8 (volet `tabindex` > 0) | m | Ordre de tabulation forcé et déroutant | Mi |
| RGAA-12.9 | m | Piège clavier probable (cycle sans sortie, modales exclues) | Ma, « à vérifier » |
| RGAA-12.7 | m | Pas de lien d'évitement vers le contenu | Mi |
| RGAA-10.11 (ERG-REFLOW) | m | À 320 px, défilement horizontal ou perte de contenu | Ma |
| RGAA-10.4 (ERG-ZOOM-BLOQUE, volet balise viewport) | m | Zoom bloqué sur mobile | Ma |
| RGAA-10.6 (ERG-NAV-LIEN-DISTINCT, RGAA 3.1 volet liens) | m | Lien dans un texte reconnaissable à la couleur seule | Mi |
| WCAG-2.5.8 (ERG-CIBLE-TAILLE), hors RGAA 4.1.2 | m | Cibles sous 24 px, exceptions calculées | Ma |
| ERG-FRM-ERREUR-STRUCTURE (RGAA 11.10, WCAG 4.1.3) | m | Erreur non liée au champ ni annoncée. Conditionnel | Ma |

**Total v1 : 72 règles** (6 + 5 + 19 + 25 + 17), dont 4 jugées et 4 conditionnelles ; une trentaine de doublons entre fichiers de recherche y sont fusionnés.

Mode code (hors de mon décompte, côté Muda) : pour le lecteur, la vedette est CODE-COUT-CHANGEMENT (« changer la couleur principale : 43 fichiers »), puis CODE-TAUX-RELIE et CODE-COMPOSANTS-DIVERS. Les alertes vont dans un encadré à part, jamais mêlées aux constats.

### 1.7 Après la v1

| Règles | Raison |
|---|---|
| ERG-ETAT-DESTRUCTIF-CONFIRM | Le test détruit précisément quand le défaut existe (pas de confirmation) |
| ERG-ETAT-SUCCES, TXT-BOUTON-CONFIRMATION-REPETE-VERBE | Exigent une action réelle ou une boîte ouverte |
| ERG-ETAT-CHARGEMENT | Réseau bridé et actions scénarisées : module de parcours |
| ERG-LISIBILITE-IMAGE | Rare dans un SaaS ; les cas sortent déjà en « à vérifier » via RGAA-3.2 |
| ERG-TITRES-ECHELLE, ERG-ACTION-PLI | Conseils sans seuil normatif, bruit sur les outils denses |
| ERG-ALIGN-PRESQUE, ERG-GRILLE-REGULARITE, ERG-PROX-TITRE | Fort taux de faux positifs (alignement optique, maçonnerie, filets) |
| ERG-TEXTE-JUSTIFIE, ERG-CTRL-AUTOPLAY (RGAA 13.8) | Rares dans un outil SaaS |
| ERG-NAV-FIL-ARIANE, -NB-ENTREES, -RECHERCHE, -PROFONDEUR | Seuils sans source, mal adaptés aux applications à identifiants |
| ERG-FRM-NB-CHAMPS, ERG-FRM-LIBELLE-POSITION (absolu) | Formulaires métier longs ou à libellé à gauche légitimes ; la cohérence suffit |
| ERG-ETAT-404 | Peu de valeur pour un PO, laisse une trace chez le propriétaire |
| COH-OPACITES, COH-Z-INDEX | Invisibles au lecteur ; utiles côté code |
| TXT-BOUTON-RESULTAT | Question C3 (« prédire l'effet ») non fermée |
| TXT-BOUTON-FORME-NOMINALE, TXT-BOUTON-LONGUEUR, TXT-CASSE-TOUT-MAJUSCULES | Faux positifs (navigation, bascules) ou seuil arbitraire |
| TXT-REGISTRE-NOUS-ON, TXT-ERREUR-REPROCHE-LEXIQUE, TXT-ERREUR-TON | Lexiques trop ambigus (« on », « invalide », marques joueuses) |
| TXT-TYPO-GUILLEMETS(-ESPACES), UNITES-POURCENT, ESPACES-PARASITES | Valeur faible face au bruit ; à rendre activables |
| TXT-LANGUE-BALISAGE, TXT-SIGLE-NON-EXPLIQUE, TXT-ABREVIATION, TXT-TERME-RACINE | Rappel limité aux listes ; RACINE sert à enrichir le lexique, pas à signaler |
| TXT-CHAMP-PLACEHOLDER-CONSIGNE, CHAMP-LIBELLE-LONG, TITRE-PONCTUATION-FINALE, TITRE-FORME, TITRE-PAGE-FORMAT, LIEN-URL-NU, LIEN-DESTINATION-TITRE, ACTION-ELLIPSE-ETAPE | Conseils de finition, sources NON LU |
| WCAG-2.4.11, RGAA 10.12, 10.13, 10.14, 12.11 | Reposent sur le même parcours clavier ou survol : deuxième lot une fois RGAA-10.7 fiable |
| RGAA « pertinence » (1.3 jugé, 2.2, 5.x, 8.6, 11.2, 11.7) et les autres critères partiels ou manuels | Jugement de pertinence par modèle : non reproductible, risque de passer pour un audit |

## 2. Les règles jugées : grilles fermées

Protocole commun. Le script fournit les entrées (captures à `scrollY = 0`, cadres numérotés dans l'ordre du DOM). Le juge répond par OUI, NON ou une valeur d'une liste fermée, jamais en texte libre. Deux passes séparées ; tout désaccord sur une réponse décisive donne « à vérifier », jamais un constat. La grille remplie est gardée dans le constat.

**ERG-HIER-REGARD**. Entrée : premier écran 1440 × 900 flouté par script (rayon 8 px), réduit à 720 px de large, avec au plus 6 cadres : H1, action primaire détectée, images de plus de 10 % de l'écran, blocs de fond contrasté de plus de 5 %. Questions, pour chaque paire (H1, X) puis (primaire, X) : « Sur l'image floue, lequel des deux cadres se détache le plus du fond : A, B ou ÉGAL ? ». Écart : le H1 perd ou fait ÉGAL contre 3 cadres ou plus, ET l'action primaire aussi (ou elle est absente). Non applicable : page sans H1 ni action primaire.

**ERG-ETAT-VIDE**. Déclenché par le script (tableau sans ligne, liste sans élément, texte « aucun, vide, no results »). Entrée : recadrage de la zone. Q1 : la zone contient-elle un texte autre que des en-têtes de colonnes ? Q2 : un texte nomme-t-il ce qui manque (« Aucun projet ») ? Q3 : un bouton ou un lien est-il visible dans le cadre ? Écart : Q1 NON = majeur ; Q2 NON ou Q3 NON = mineur. Q3 est aussi vérifiée par script ; en cas de divergence, « à vérifier ».

**ERG-SIGN-ICONE-CONVENTION**. Entrée : chaque contrôle sans texte visible, recadré à 48 × 48 px agrandi deux fois, sans infobulle détectée au survol par le script. Question : « Cette icône est-elle : loupe, croix, trois traits horizontaux, panier, maison, flèche gauche, engrenage, cloche, crayon, corbeille, plus, trois points, AUTRE ? ». Écart : AUTRE. Les cinq dernières entrées sont une extension SaaS à confirmer aux essais.

**TXT-ERREUR-CAUSE-SOLUTION**. Entrée : texte exact du message (fourni par le script, pas lu sur l'image), nom du champ, recadrage champ plus message. Q1 : le message dit-il ce qui ne va pas, au-delà de « erreur », « invalide » ou « incorrect » seuls ? Q2 : contient-il un verbe de correction (saisir, choisir, vérifier, réessayer), un exemple, un format ou une plage ? Q3 (consignée, hors verdict) : nomme-t-il le champ ? Cas fixés : « Ce champ est obligatoire » : Q1 OUI, Q2 réputée OUI ; « Identifiant ou mot de passe incorrect » : Q1 OUI. Écart : Q1 NON ou Q2 NON ; majeur si les deux.

## 3. Le rapport (Andon)

**Ce qu'on voit en premier** (un écran, sans défiler) : le titre « Relevé de l'interface de {site} », la date, le périmètre en une ligne (18 pages, desktop et mobile, sans connexion), puis **les 3 constats à traiter en premier**, chacun en carte avec sa capture. Ils sont choisis par script : gravité, puis nombre de pages touchées, puis occurrences, puis identifiant. Dessous, le **portrait de l'interface** en chiffres bruts : 34 couleurs dont 9 presque pareilles, 11 tailles de texte, 7 variantes de bouton, et le décompte des constats par gravité.

**Ordre des sections**
1. L'essentiel (ci-dessus).
2. Le portrait : couleurs, typographie, espacements, rayons et ombres, composants. C'est l'inventaire, sans verdict, la partie qu'un fondateur montre à son équipe.
3. À traiter en premier : les 10 premiers constats, tous domaines confondus, même tri.
4. Les constats par domaine : cohérence visuelle, composants, rédaction, ergonomie.
5. Accessibilité, à part, avec l'avertissement légal de la recherche (section 5) en tête et en pied.
6. Partie code (si le mode code a tourné) : cause de chaque constat, coût des 4 changements types.
7. Ce qui n'a pas été vérifié, au même niveau visuel que le reste : états non observés, pages non atteintes, règles hors v1, et comment les activer.
8. Méthode : pages et gabarits (vignettes), viewports, version du plugin et du référentiel, sens de « mesuré, comparé, jugé ».

**Anatomie d'un constat** (toujours dans cet ordre) : un titre qui dit ce que subit l'utilisateur (« Le bouton principal change de forme d'un écran à l'autre »), pas le nom de la règle ; trois étiquettes (gravité, mode, portée : « 12 pages sur 18, 47 occurrences ») ; la preuve : capture recadrée, élément entouré et numéroté, chiffre mesuré contre le seuil (« 3,2:1 pour 4,5:1 attendu ») ; « Pourquoi ça compte » en une phrase ; « Que faire » en une phrase concrète ; 5 exemples visibles, 20 au plus repliés ; source en lien ; identifiant en petit. Avec le mode code : « D'où ça vient » (fichier:ligne) et « Coût ».

**Composants presque pareils, compris en 5 secondes** : une **planche de spécimens**. Les vrais recadrages de chaque variante, à la même échelle (jamais redimensionnés un par un), alignés sur une même ligne de base, triés par fréquence : la plus utilisée à gauche, étiquetée « référence ». Titre-phrase : « 7 boutons principaux différents ; 2 suffiraient ». Sous chaque spécimen, seulement les propriétés qui diffèrent de la référence, en couleur (rayon 6 au lieu de 8, hauteur 38 au lieu de 40) ; les propriétés égales sont cachées. Deux rangées : « variantes voulues » (couleur ou rôle différents) et « presque pareilles, à fusionner ». Sous chaque spécimen : nombre d'occurrences et de pages, lien vers un exemple en contexte.

**Couleurs** : un nuancier par rôle (texte, fond, bordure). Les neutres en rampe triée par luminance, puis les teintes triées par teinte. Chaque pastille porte le code hexadécimal, une barre proportionnelle à l'usage et le nombre de pages. Les quasi-doublons sont montrés en paires collées avec leur ΔE et la phrase « à l'œil, la même couleur ». Les couleurs par défaut du navigateur sont signalées comme telles.

**Typographie** : l'échelle réelle, chaque taille distincte rendue en vrai (« Aa Votre interface ») avec px, graisses et nombre d'usages ; les tailles hors échelle marquées ; familles et graisses listées à côté. **Espacements** : une règle horizontale graduée, une marque par valeur distincte, en gris si elle est sur la base, en couleur si elle est hors échelle, avec sa fréquence.

**Ton et vocabulaire** : vouvoiement, phrases courtes, aucun sigle non expliqué. On dit « écart », « constat », « à vérifier », « non observé », « aucun écart relevé par le script ». On n'écrit jamais « conforme », « conformité », « score », « note », « violation », « critique ». Pour le lecteur, les modes s'affichent « Mesuré », « Comparé entre pages », « Jugé sur capture » ; « déduit » reste le nom technique dans les données.

**Score global : contre.** Les seuils ne sont pas calibrés, un chiffre unique additionnerait des choses sans commune mesure (une couleur en double et un champ sans nom), deux sites ne se comparent pas (pages, états, données), et en accessibilité tout pourcentage serait lu comme un taux de conformité (recherche accessibilité, 4.2 et 5). À la place : le portrait en comptes bruts, stables d'un audit à l'autre du même site, ce qui permet un « avant, après » honnête.

## 4. Réponses aux questions ouvertes (section 10 du cadrage)

**Q2, score global** : non (section 3). Les comptes du portrait jouent ce rôle sans trahir.

**Q3, composants presque pareils** : la planche de spécimens (section 3). C'est la page de démonstration du webinaire.

**Q4, captures** : jamais de pleine page. Collecte à DPR 2 pour la netteté. Les agents reçoivent seulement des recadrages de 800 px de large au plus, avec cadres numérotés, au plus 6 par règle jugée et par page ; le premier écran entier sert seulement à ERG-HIER-REGARD, flouté et réduit à 720 px. Le rapport affiche les vignettes de pages à 480 px, les recadrages de constats à 600 px au plus, les spécimens à l'échelle 1:1 en px CSS. Les recadrages de composants viennent de toute la page (défilement jusqu'à l'élément), pas seulement du premier écran.

**Q6, états invisibles sans agir** : par défaut, on relève ce qui est visible et les interactions sans effet (survol pour les infobulles, touche Tab, ouverture d'un menu `aria-haspopup`), et tout le reste est « non observé », listé avec la façon de l'activer. Une seule option en v1, décidée à Nemawashi : sur un compte de test, envoyer **vides** les formulaires que l'utilisateur coche dans une liste, seulement s'ils ont au moins un champ obligatoire et si le bouton n'est ni destructeur ni un paiement. Cela active TXT-ERREUR-*, ERG-FRM-ERREUR-STRUCTURE. Jamais de confirmation de suppression en v1. Les états vides se voient gratuitement sur un compte neuf : Nemawashi le demande.

**Q7, un fichier ou un dossier** : **un seul fichier HTML**, images intégrées (WebP, qualité 80), aucune ressource externe (ni police en ligne, ni CDN), une feuille d'impression pour un PDF depuis le navigateur. Raison : il se partage tel quel par courriel ou messagerie. Budget : 15 Mo et 120 images au plus ; au-delà, le script garde les exemples 1 à 5 de chaque constat et le dit.

## 5. Questions de départ (Nemawashi)

Deux écrans au plus. D'abord ce qui peut arrêter l'audit, puis ce qui change les seuils, puis le périmètre, puis les options.

1. **Adresse de départ** : texte libre (prérempli si elle est dans la demande).
2. **Connexion** : [Pas besoin] [Oui, j'ai un compte de test] [Je n'ai qu'un compte réel]. La dernière réponse arrête avec un conseil : les captures montreraient des données de clients dans un rapport fait pour circuler.
3. **Ce compte de test** (si connexion) : [Neuf, sans données] [Avec des données d'exemple] [Je ne sais pas]. *Ajoutée* : détermine les états vides observables.
4. **Type de produit** : [Outil métier ou SaaS B2B] [Application grand public] [Outil interne] [Site et application]. Règle les seuils (ERG-TEXTE-CORPS, ERG-NAV-AIDE).
5. **Vos utilisateurs sont-ils des développeurs ?** [Non] [Oui] [En partie]. *Ajoutée* : active ou non TXT-JARGON-TECHNIQUE.
6. **Langue de l'interface** (déduite de `lang`, à confirmer) : [Français de France] [Français du Canada] [Anglais] [Autre].
7. **Pages** : [Les pages trouvées, puis je choisis] (défaut) [Tout ce qui est trouvé, 30 gabarits au plus] [Je donne une liste]. Puis exclusions, en texte libre.
8. **Noms propres** : liste proposée par le script (nom du produit, `title`, `alt` du logo, mots en capitale répétés) : [Valider] [Modifier]. *Ajoutée* : sans elle, TXT-CASSE-* et TXT-LANGUE-MELANGE se trompent.
9. **Formulaires** (si compte de test) : [Ne rien envoyer] (défaut) [Envoyer vides ceux que je coche]. *Ajoutée* (Q6).
10. **Dépôt** : [Non] [Oui, voici le chemin] [Plus tard]. **Dossier de l'audit** : [Dossier courant] [Autre].

## 6. Ce dont j'ai besoin des développeurs

Par page et par vue, scellé, trié de façon stable :
- **Éléments candidats** (boutons, liens, champs, cases, onglets, titres, contrôles sans texte) : sélecteur stable, rectangle, rôle, texte saisi (`textContent` normalisé), nom accessible (arbre d'accessibilité du navigateur), `lang` le plus proche, `disabled`, et le vecteur de style de la recherche cohérence (4.2).
- **Recadrages** : élément plus 8 px de marge, DPR 2, pris n'importe où sur la page ; 3 exemplaires au plus par variante de composant, pour la planche.
- **Écarts entre variantes** : pour chaque groupe de COH-VARIANTES-INCOHERENTES, la référence et, par variante, la liste des propriétés qui diffèrent avec les deux valeurs. Je ne veux pas que le rapport recalcule.
- **Couleurs** : par rôle, valeur composée sur le fond effectif, compte, pages, 3 sélecteurs d'exemple, groupe ΔE et représentant, drapeau « défaut du navigateur ».
- **Typographie et espacements** : tailles, graisses, familles, interlignes, valeurs d'espacement, avec comptes, pages et un court texte d'exemple par taille.
- **Textes par rôle** (bouton, lien, libellé, placeholder, titre, erreur, infobulle, `title`), avec page et sélecteur : c'est l'entrée de toute la rédaction.
- **Captures pour les règles jugées** : cadres numérotés posés par script ; premier écran flouté pour ERG-HIER-REGARD ; zones d'état vide ; icônes seules agrandies ; résultat du survol (infobulle oui ou non).
- **Parcours clavier** : pour chaque Tab, recadrage avant et après, surface modifiée.
- **Portée** : pour chaque règle, pages touchées sur pages auditées et gabarit de chaque page.
- **Mode code** : pour chaque constat web, fichier:ligne candidats et coût des 4 changements types (couleur principale, police, rayon des boutons, mode sombre).

## 7. Désaccords et risques

1. **Désaccord : gravités non calibrées.** La recherche propose « majeur » sur des seuils qu'elle dit elle-même sans source. Je demande le plafond de la section 1.1 (mineur tant que `calibre: false`). Un fondateur qui voit « majeur » sur 30 pages pour un écart arbitraire ferme le rapport.
2. **Désaccord : Pokayoke ne juge rien en v1.** Le cadrage lui confie « les critères à juger ». La pertinence jugée par un modèle (alternatives, titres, étiquettes) est la partie la moins reproductible et la plus proche d'un faux audit RGAA. V1 : script seul, verdicts « à vérifier » pour les cas limites.
3. **Désaccord de vocabulaire** : « les 3 constats qui coûtent le plus » (section 7, étape 9) suppose un coût qu'on ne mesure pas en mode web. Je propose « les 3 constats à traiter en premier », choisis par script.
4. **Risque : données réelles dans les captures.** Un rapport fait pour circuler montrera des noms et des courriels de clients si le compte n'est pas de test. V1 : refus du compte réel (Nemawashi, question 2) et mention en tête du rapport ; floutage automatique après la v1.
5. **Risque : couverture des applications monopage.** Beaucoup d'écrans d'un SaaS sont derrière un clic (onglet, panneau, modale), pas derrière un lien. La découverte par liens les manque : le rapport doit le dire en section 7, et Nemawashi propose la liste manuelle.
6. **Risque : une démo sans écart visible.** Sur un site propre, la cohérence (plafonnée à mineur) pèse peu. La valeur de démonstration tient au portrait et à la planche de spécimens, d'où leur place en tête du rapport.
7. **Risque : densité des outils métier.** Les seuils de la recherche viennent de sites de contenu (16 px, 44 px, 8 champs) ; appliqués tels quels à un SaaS, ils noient le rapport. D'où la question 4 de Nemawashi et la calibration sur au moins 3 vrais SaaS avant publication.
