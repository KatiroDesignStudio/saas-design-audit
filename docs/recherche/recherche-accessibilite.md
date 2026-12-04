# Recherche : auditer l'accessibilité d'un site en production (RGAA 4.1.2, DOM rendu)

Date de la recherche : 3 décembre 2026. Référentiel visé : RGAA 4.1.2 (106 critères, 13 thématiques), correspondance WCAG 2.1 AA, plus quelques règles WCAG 2.2.

## 0. Lecture du document, sources, niveau de confiance

Sources principales (toutes consultées pendant la recherche, sauf mention contraire) :
- Critères et tests RGAA 4.1.2 : https://accessibilite.numerique.gouv.fr/methode/criteres-et-tests/ (page très longue, seule la partie jusqu'au critère 3.2 a été lue dans le détail ; les intitulés des 106 critères viennent du fichier `references/rgaa.md` du plugin Figma, lui-même issu de cette page, et sont ici reformulés).
- Correspondance RGAA vers WCAG 2.1 (DINUM, tableau pour RGAA 4.0, texte extrait du PDF) : https://design.numerique.gouv.fr/assets/pdf/RGAA4_vs_WCAG2.1.pdf . Ce tableau date de la version 4.0 : le critère 11.13 (WCAG 1.3.5) y est vide, il a été ajouté depuis ; d'autres ajustements mineurs de 4.1 et 4.1.2 sont possibles (non vérifié).
- WCAG 2.2 : https://www.w3.org/TR/WCAG22/ ; Understanding 2.5.8 https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html ; 2.4.11 https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html ; 1.4.10 https://www.w3.org/WAI/WCAG22/Understanding/reflow.html ; 1.4.12 https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html ; calcul du nom accessible https://www.w3.org/TR/accname-1.2/ .
- Études et outils : voir section 4. Droit : voir section 5.

Légende des modes de vérification (sur une page rendue, avec scripts DOM, styles calculés, arbre d'accessibilité et captures jugées par un modèle) :
- **automatique** : le verdict se calcule par script, sans jugement. Les cas indéterminés sont rendus « indéterminé », pas devinés.
- **partiel** : le script trouve les candidats et mesure ce qui se mesure ; un humain ou un modèle tranche le reste (pertinence, nécessité, nature d'un contenu). Quand le jugement est confié à un modèle, il n'est pas reproductible à 100 % : le rapport doit le marquer « jugé par un modèle ».
- **manuel** : ni script ni capture ne suffisent (contenu d'un média temporel, comportement d'un lecteur d'écran, parcours transactionnel qu'on ne doit pas rejouer en production).

Réserve générale : le classement des 106 critères est mon analyse, pas une donnée officielle. Il a été fait à partir des intitulés et de ma connaissance des tests RGAA, sans relire les tests détaillés de chaque critère (voir incertitudes, section 6). Un critère sans aucun élément concerné sur la page est « non applicable », décision elle-même automatique.

Décompte : **13 automatiques, 84 partiels, 9 manuels** (total 106). Lecture utile : seuls 13 critères peuvent recevoir un verdict par script seul ; en revanche 97 sur 106 contiennent au moins un sous-test déterministe (c'est ce qui rapproche ce décompte des estimations « 62 % automatisable », voir section 4).

## 1. Les 106 critères

Colonnes : numéro, intitulé reformulé, critères WCAG 2.1 correspondants (d'après le tableau DINUM), mode, puis ce que le script mesure et ce qui reste à juger.

### 1. Images (9 critères : 0 automatique, 9 partiels)

| N° | Intitulé court | WCAG | Mode | Script / reste à juger |
|---|---|---|---|---|
| 1.1 | Image porteuse d'information : alternative textuelle présente | 1.1.1 | partiel | Script : lister `img`, `area`, `input[type=image]`, `svg`, `[role=img]`, `object`, `canvas`, `embed` ; relever l'alternative (`alt`, `aria-label`, `aria-labelledby`, `title`, `<title>` du SVG). Absence totale d'alternative = anomalie certaine pour une image non décorative. Reste à juger : l'image est-elle porteuse d'information (modèle sur capture et contexte). |
| 1.2 | Image décorative ignorée par les aides techniques | 1.1.1, 4.1.2 | partiel | Script : `alt=""`, `role=presentation/none`, `aria-hidden=true`, absence de nom ; détecter les contradictions (alt vide plus `aria-label`, image dans un lien sans autre texte). Reste à juger : l'image est-elle réellement décorative. Les images CSS (`background-image`) sont ignorées par défaut, sauf si elles portent une information (voir 10.2). |
| 1.3 | Alternative textuelle pertinente | 1.1.1, 4.1.2 | partiel | Script : extraire les paires (image, alternative) ; signaler les alternatives suspectes (nom de fichier, « image », « photo », longueur anormale, doublon avec le texte voisin). Pertinence : jugement modèle sur la paire. |
| 1.4 | CAPTCHA ou image-test : alternative identifie nature et fonction | 1.1.1 | partiel | Script : repérer les candidats (id, classe, `src`, `alt` contenant captcha ; iframes reCAPTCHA, hCaptcha, Turnstile). Jugement de l'alternative : modèle ou humain. Ne jamais tenter de résoudre un CAPTCHA. |
| 1.5 | CAPTCHA : solution d'accès alternatif | 1.1.1 | partiel | Script : détecter le CAPTCHA et la présence d'une autre modalité (bouton audio, lien d'aide). Que l'alternative fonctionne : humain. |
| 1.6 | Description détaillée si nécessaire | 1.1.1 | partiel | Script : candidats = graphiques, cartes, schémas (`canvas`, grand `svg`, `img` large dont le nom évoque chart, graph, schema), puis présence de `longdesc`, `aria-describedby`, `figcaption`, `details`, lien vers une description. « Si nécessaire » : jugement. |
| 1.7 | Description détaillée pertinente | 1.1.1 | partiel | Script : extraire la description reliée. Pertinence : jugement modèle. |
| 1.8 | Image-texte remplaçable par du texte stylé | 1.4.5 | partiel | Script : candidats = images contenant du texte (OCR local déterministe sur la capture de chaque `img`, `svg` sans `<text>`, `canvas`) ; détecter l'absence de mécanisme de remplacement. Exceptions (logo, texte essentiel) : jugement. |
| 1.9 | Légende d'image reliée à l'image | 1.1.1, 4.1.2 | partiel | Script : structure `figure`/`figcaption` (automatique) ; candidats = texte adjacent à une image sans `figure`. « Est-ce une légende ? » : jugement. |

### 2. Cadres (2 critères : 1 automatique, 1 partiel)

| N° | Intitulé court | WCAG | Mode | Script / reste à juger |
|---|---|---|---|---|
| 2.1 | Chaque cadre a un titre | 4.1.2 | automatique | `iframe`, `frame` visibles : `title` non vide (ou nom accessible équivalent). Cadres masqués (`display:none`, `aria-hidden`, taille nulle de suivi/pixel) : à écarter ou à lister. |
| 2.2 | Titre de cadre pertinent | 4.1.2 | partiel | Script : extraire `title` et `src` ; titres génériques (« iframe », « frame », « cadre », URL) = anomalie ; le reste : jugement. |

### 3. Couleurs (3 critères : 1 automatique, 2 partiels)

| N° | Intitulé court | WCAG | Mode | Script / reste à juger |
|---|---|---|---|---|
| 3.1 | Information jamais donnée par la couleur seule | 1.3.1, 1.4.1 | partiel | Script : liens dans un texte sans soulignement ni autre marque ; champs en erreur ou requis dont seule la couleur change (comparer styles de l'état normal et de l'état `:invalid`/`aria-invalid`) ; légendes de graphique. Reste à juger : la couleur porte-t-elle seule le sens (modèle sur capture, plus mode niveaux de gris comme aide). |
| 3.2 | Contraste du texte suffisant | 1.4.3 | automatique | Algorithme section 2. Les cas indéterminés (image de fond, dégradé, recouvrement, vidéo) sortent en « indéterminé ». Mode « automatique » au sens : verdict calculé pour tout texte à fond déterminé. |
| 3.3 | Contraste des composants d'interface et éléments graphiques | 1.4.11 | partiel | Script : bordures, fonds, états (coché, focus) des composants natifs et ARIA contre le fond adjacent ; icônes SVG sans texte (`fill`/`stroke`). Reste à juger : quelle partie du graphique est nécessaire à la compréhension (graphiques, cartes) et les exceptions. |

### 4. Multimédia (13 critères : 0 automatique, 8 partiels, 5 manuels)

| N° | Intitulé court | WCAG | Mode | Script / reste à juger |
|---|---|---|---|---|
| 4.1 | Média temporel : transcription ou audiodescription si nécessaire | 1.2.1, 1.2.3 | partiel | Script : lister `video`, `audio`, `object`, `embed`, iframes de lecteurs connus (YouTube, Vimeo, Dailymotion, Canal-U) ; chercher un lien ou bloc de transcription voisin. Nécessité et présence réelle : jugement. |
| 4.2 | Transcription ou audiodescription pertinente | 1.2.1, 1.2.3 | manuel | Exige de voir ou d'écouter le média et de le comparer au texte. Ni DOM ni capture ne le permettent de façon fiable. |
| 4.3 | Sous-titres synchronisés si nécessaire | 1.2.2 | partiel | Script : `<track kind=captions|subtitles>` pour les lecteurs natifs. Pour les iframes de tiers, le DOM interne est inaccessible : indéterminé, à vérifier. Nécessité : jugement. |
| 4.4 | Sous-titres pertinents | 1.2.2 | manuel | Il faut regarder la vidéo avec les sous-titres. |
| 4.5 | Audiodescription synchronisée si nécessaire | 1.2.5 | partiel | Script : `<track kind=descriptions>`, piste audio alternative, lien vers la version audiodécrite. Nécessité : jugement. |
| 4.6 | Audiodescription pertinente | 1.2.5 | manuel | Écoute nécessaire. |
| 4.7 | Média temporel identifiable | 1.1.1 | partiel | Script : titre, légende, `aria-label`, `title` rattachés au lecteur. Clarté de l'identification : jugement. |
| 4.8 | Média non temporel : alternative si nécessaire | 1.1.1 | partiel | Script : repérer `object`, `embed`, `canvas` interactif, `svg` animé, applets, contenus Flash résiduels ; présence d'une alternative. Nécessité : jugement. |
| 4.9 | Alternative du média non temporel pertinente | 1.1.1 | manuel | Il faut comprendre ce que fait le contenu interactif. |
| 4.10 | Son automatique contrôlable | 1.4.2 | partiel | Script : éléments média avec `autoplay` ou lecture en cours sans geste (`paused === false`, `muted === false`, volume > 0) ; présence de `controls` ou d'un bouton de coupure. Limite : la politique d'autoplay de Chrome bloque beaucoup de lectures en headless, et les iframes tiers sont opaques. |
| 4.11 | Média temporel contrôlable au clavier et au pointeur | 2.1.1, 2.1.2 | partiel | Script : commandes natives (`controls`) ou boutons personnalisés focalisables avec nom accessible ; simulation Tab, Entrée, Espace. Lecteur tiers en iframe : à vérifier à la main. |
| 4.12 | Média non temporel contrôlable au clavier et au pointeur | 2.1.1, 2.1.2 | partiel | Script : parcours Tab dans le contenu, détection de piège. Le contenu interne d'un `canvas` ou d'un plugin est invisible au script. |
| 4.13 | Média compatible avec les aides techniques | 4.1.2 | manuel | Se vérifie avec un lecteur d'écran réel. L'arbre d'accessibilité ne prouve pas l'usage effectif. |

### 5. Tableaux (8 critères : 1 automatique, 7 partiels)

| N° | Intitulé court | WCAG | Mode | Script / reste à juger |
|---|---|---|---|---|
| 5.1 | Tableau de données complexe : résumé | 1.3.1 | partiel | Script : tableaux candidats « complexes » (`colspan`/`rowspan`, plusieurs lignes d'en-têtes, en-têtes imbriqués) ; présence d'un résumé (`caption`, `aria-describedby`, bloc voisin, `details`). Complexité réelle et nécessité : jugement. |
| 5.2 | Résumé pertinent | 1.3.1 | partiel | Script : extraire le résumé. Pertinence : jugement modèle. |
| 5.3 | Tableau de mise en forme : contenu linéarisé compréhensible | 1.3.2, 4.1.2 | partiel | Script : repérer les tableaux de mise en forme (sans `th`, `caption`, `scope` ; `role=presentation`) ; produire le texte dans l'ordre du DOM. Jugement de la compréhension : modèle. |
| 5.4 | Titre du tableau relié au tableau | 1.3.1 | partiel | Script : `caption`, `aria-labelledby`, `figure/figcaption` ; candidats = texte au-dessus du tableau non relié. Décider qu'il s'agit d'un titre : jugement. |
| 5.5 | Titre du tableau pertinent | 1.3.1 | partiel | Titre extrait par script ; pertinence : jugement. |
| 5.6 | En-têtes de colonnes et de lignes correctement déclarés | 1.3.1 | partiel | Script : `th`, `scope`, `role=columnheader/rowheader`, cellules `td` qui ressemblent à des en-têtes (gras, première ligne). Savoir quelle cellule est un en-tête : jugement partiel. |
| 5.7 | Association cellules et en-têtes par la bonne technique | 1.3.1 | partiel | Script : cohérence `headers`/`id`, `scope` valides, `th` sans cellules de données (équivalent des règles axe `td-headers-attr`, `scope-attr-valid`, `th-has-data-cells`). Choix de la technique adaptée au tableau complexe : jugement. |
| 5.8 | Tableau de mise en forme sans éléments de tableau de données | 1.3.1 | automatique | Pour tout tableau `role=presentation` ou `none` : absence de `th`, `caption`, `thead`, `tfoot`, `colgroup`, `summary`, `headers`, `scope`, `axis`. Un tableau non déclaré mais utilisé pour la mise en forme relève de 5.3. |

### 6. Liens (2 critères : 1 automatique, 1 partiel)

| N° | Intitulé court | WCAG | Mode | Script / reste à juger |
|---|---|---|---|---|
| 6.1 | Lien explicite | 1.1.1, 2.4.4, 2.5.3 | partiel | Script : intitulé accessible de chaque lien ; liste de formules génériques (« cliquez ici », « en savoir plus », « lire la suite », « plus », « ici ») ; liens de même intitulé vers des cibles différentes ; intitulé visible absent du nom accessible (2.5.3, « label in name »). Intitulé suffisant dans son contexte (paragraphe, cellule, élément de liste, `aria-describedby`) : jugement modèle. |
| 6.2 | Lien avec intitulé | 1.1.1, 2.4.4 | automatique | `a[href]` et `[role=link]` visibles : nom accessible non vide (algorithme section 3.6, de préférence l'arbre d'accessibilité du navigateur). |

### 7. Scripts (5 critères : 0 automatique, 4 partiels, 1 manuel)

| N° | Intitulé court | WCAG | Mode | Script / reste à juger |
|---|---|---|---|---|
| 7.1 | Script compatible avec les aides techniques | 2.5.3, 4.1.2 | partiel | Script : composants riches repérés (rôles ARIA, `aria-expanded`, `aria-controls`, `tabindex`) ; validité ARIA (attributs et rôles valides, parents et enfants requis, nom présent) ; mise à jour des états après action simulée. Usage réel avec lecteur d'écran : manuel. |
| 7.2 | Alternative au script pertinente | 1.1.1, 4.1.2 | manuel | Il faut comparer le fonctionnement avec et sans script ; `<noscript>` peut être listé mais pas jugé. |
| 7.3 | Script contrôlable au clavier et au pointeur | 1.3.1, 2.1.1, 2.4.7 | partiel | Script : éléments avec écouteur de clic (via protocole DevTools `DOMDebugger.getEventListeners`) non focalisables ni dotés d'un rôle ; simulation Tab, Entrée, Espace, Échap, flèches sur composants identifiés. Couverture complète du motif attendu : jugement. |
| 7.4 | Changement de contexte annoncé ou contrôlé | 3.2.1, 3.2.2 | partiel | Script : écouter navigation, ouverture de fenêtre, déplacement du focus lors de `focus`/`input`/`change` simulés ; candidats : `select` avec `onchange` qui navigue, envoi automatique. Ne pas déclencher d'actions à effet de bord en production. |
| 7.5 | Messages de statut restitués | 4.1.3 | partiel | Script : régions `role=status/alert/log`, `aria-live` ; `MutationObserver` après une interaction sans conséquence (ouverture d'un filtre, saisie dans une recherche) pour repérer des messages insérés hors région live. Le déclenchement de la plupart des messages (envoi de formulaire) est interdit en production. |

### 8. Éléments obligatoires (10 critères : 4 automatiques, 6 partiels)

| N° | Intitulé court | WCAG | Mode | Script / reste à juger |
|---|---|---|---|---|
| 8.1 | Type de document défini | 4.1.1 | automatique | `document.doctype` présent et nom `html` (lecture de la source reçue, pas seulement du DOM). |
| 8.2 | Code généré valide | 4.1.1, 4.1.2 | automatique | Nécessite la source HTML brute et un validateur (Nu Html Checker) plus la vérification des `id` uniques dans le DOM. Le DOM est déjà normalisé par l'analyseur : les erreurs de balisage disparaissent. Le sous-ensemble exact de règles exigé par les tests RGAA 8.2 n'a pas été relu : à confirmer. |
| 8.3 | Langue par défaut présente | 3.1.1 | automatique | `html[lang]` ou `xml:lang` non vide. |
| 8.4 | Code de langue pertinent | 3.1.1 | partiel | Script : validité BCP 47 (`Intl.getCanonicalLocales` lève une erreur si invalide) ; détection de la langue du texte visible (bibliothèque figée, par exemple franc ou cld, sur au moins quelques dizaines de mots) comparée à `lang`. La détection est heuristique, d'où partiel. |
| 8.5 | Titre de page présent | 2.4.2 | automatique | `document.title` non vide après stabilisation (attendre le réseau inactif ; en application monopage, relever après chaque changement de route). |
| 8.6 | Titre de page pertinent | 2.4.2 | partiel | Script : titres génériques (« Document », « Accueil », « Untitled »), unicité sur l'ensemble des pages explorées, proximité avec le `h1`. Pertinence : jugement. |
| 8.7 | Changements de langue indiqués | 3.1.2 | partiel | Script : segmenter le texte visible, détecter la langue par bloc, comparer à la langue héritée et à `lang` local. Noms propres, citations, termes techniques : jugement. |
| 8.8 | Code de langue des changements valide et pertinent | 3.1.2 | partiel | Syntaxe automatique (comme 8.4) ; pertinence : détection heuristique. |
| 8.9 | Balises non utilisées pour la seule présentation | 1.3.1 | partiel | Script : tableaux de mise en forme, `h1` à `h6` vides ou stylés sans sens, chaînes de `<br>`, `blockquote` sans citation, `<p>` vides, éléments obsolètes. Intention de l'auteur : jugement. |
| 8.10 | Changements de sens de lecture signalés | 1.3.2 | partiel | Script : texte en écritures de droite à gauche (plages Unicode arabe, hébreu) sans `dir` ni `bdi`. Si aucun texte RTL : non applicable. |

### 9. Structuration de l'information (4 critères : 0 automatique, 4 partiels)

| N° | Intitulé court | WCAG | Mode | Script / reste à juger |
|---|---|---|---|---|
| 9.1 | Titres utilisés de façon appropriée | 1.3.1, 2.4.1, 2.4.6, 4.1.2 | partiel | Script : liste `h1` à `h6` et `[role=heading][aria-level]` ; `h1` unique, absence de saut de niveau, titres vides ; candidats « faux titres » = blocs courts, isolés, avec taille ou graisse supérieure au texte courant dans un `p`/`div`. Cohérence sémantique : jugement. |
| 9.2 | Structure du document cohérente | 1.3.1 | partiel | Script : repères (`header`, `nav`, `main`, `footer`, `aside`, `role=search`, `role=banner/contentinfo`), un seul `main`, repères dupliqués sans nom. Cohérence : jugement. |
| 9.3 | Listes correctement structurées | 1.3.1 | partiel | Script : validité de `ul`, `ol`, `dl` (enfants autorisés) ; candidats = suites de lignes commençant par un tiret, une puce, un numéro, suites de liens séparés par `<br>`. |
| 9.4 | Citations correctement indiquées | 1.3.1 | partiel | Script : `blockquote`, `q`, `cite` ; candidats = paragraphes entre guillemets. Qu'il s'agisse d'une citation : jugement. |

### 10. Présentation de l'information (14 critères : 2 automatiques, 12 partiels)

| N° | Intitulé court | WCAG | Mode | Script / reste à juger |
|---|---|---|---|---|
| 10.1 | Présentation par feuilles de style | 1.3.1, 1.3.2 | automatique | Absence de balises et attributs de présentation (`font`, `center`, `marquee`, `blink`, `big`, `strike`, `align`, `bgcolor`, etc.) dans la source. La liste exacte des tests 10.1.x n'a pas été relue : à confirmer. |
| 10.2 | Contenu visible porteur d'information présent sans CSS | 1.1.1, 1.3.1 | partiel | Script : désactiver toutes les feuilles de style et styles en ligne, comparer le texte et les images visibles ; contenus générés (`::before`, `::after`) et images de fond candidates. Qu'une image de fond soit porteuse d'information : jugement. |
| 10.3 | Information compréhensible sans CSS | 1.3.2, 2.4.3 | partiel | Script : ordre linéaire du DOM (texte et ordre de focus). Compréhension : jugement modèle sur le rendu sans CSS. |
| 10.4 | Texte lisible à 200 % | 1.4.4 | partiel | Script : agrandir le texte à 200 % (voir remarque ci-dessous), détecter textes tronqués (`overflow` caché avec `scrollHeight > clientHeight`, `text-overflow`), chevauchements ; présence de `user-scalable=no` ou `maximum-scale` inférieur à 2 dans la balise viewport. Perte d'information réelle : jugement. |
| 10.5 | Couleurs de fond et de police déclarées correctement | 1.4.3 | automatique | Analyse des règles CSS (via DevTools `CSS.getStyleSheetText`, car les feuilles de tiers sont illisibles via le CSSOM) : fond et couleur de police déclarés ensemble. La formulation exacte du test n'a pas été relue : à confirmer. |
| 10.6 | Lien visible par rapport au texte environnant | 1.4.1 | partiel | Script : liens inclus dans un bloc de texte (parent `p`, `li`, `td`) : soulignement, bordure, graisse, contraste de 3:1 entre la couleur du lien et celle du texte voisin (et 4,5:1 avec le fond), état au survol et au focus. « Lien dont la nature n'est pas évidente » : heuristique, donc partiel. |
| 10.7 | Prise de focus visible | 1.4.1, 2.4.7 | partiel | Script : parcours réel au clavier (touche Tab), comparaison avant et après focus des styles calculés et de la capture recadrée autour de l'élément ; aucune différence de pixels = anomalie. Quand il y a une différence, sa suffisance (visible, 3:1) : mesure partielle puis jugement. Voir section 3.2. |
| 10.8 | Contenus cachés ignorés par les aides techniques si voulu | 1.3.2, 4.1.2 | partiel | Script : éléments masqués (`display:none`, `visibility:hidden`, `hidden`, `aria-hidden`, techniques « sr-only »), éléments focalisables sous `aria-hidden`. L'intention de masquage : jugement. |
| 10.9 | Information jamais donnée uniquement par forme, taille ou position | 1.3.3, 1.4.1 | partiel | Script : consignes contenant des mots de position, forme, couleur (« à droite », « ci-dessous », « le bouton rond », « en rouge ») dans le texte visible. Jugement modèle. |
| 10.10 | Idem, de façon pertinente | 1.3.3, 1.4.1 | partiel | Dépend de 10.9 : l'alternative textuelle est-elle présente et suffisante. Jugement. |
| 10.11 | Contenu présentable à 320 px sans perte ni défilement horizontal | 1.4.10 | partiel | Script : voir section 3.3 (détection du défilement horizontal et de la perte de contenu). Exceptions (tableaux, cartes) : jugement. |
| 10.12 | Espacement du texte modifiable sans perte | 1.4.12 | partiel | Script : voir section 3.4 (feuille de style injectée, comparaison avant et après). Gravité des pertes : jugement. |
| 10.13 | Contenus additionnels au survol ou au focus contrôlables | 1.4.13 | partiel | Script : simuler survol et focus, détecter l'apparition de contenu ; tester la fermeture par Échap, le maintien du contenu quand le pointeur passe dessus, la persistance. Les infobulles natives `title` sont hors périmètre. |
| 10.14 | Contenus additionnels purement CSS accessibles au clavier et au pointeur | 2.1.1 | partiel | Script : règles CSS avec `:hover` qui révèlent un contenu sans règle `:focus` équivalente ; vérification en forçant l'état (DevTools `CSS.forcePseudoState`). |

Remarque sur 10.4 (200 %) : agrandir uniquement le texte (réglage de taille de police du navigateur) n'équivaut pas à un zoom de page. Deux approximations reproductibles : (a) réduire le viewport de moitié, 1280 vers 640 px CSS, ce qui équivaut au zoom de page à 200 % ; (b) imposer une taille de police racine supérieure et observer les textes en `px` qui ne suivent pas. La seconde est plus fidèle au critère « taille des caractères » mais ne couvre que les sites en unités relatives ; je n'ai pas vérifié si le protocole DevTools expose proprement un agrandissement de texte seul, donc le choix est à trancher à l'implémentation.

### 11. Formulaires (13 critères : 2 automatiques, 9 partiels, 2 manuels)

| N° | Intitulé court | WCAG | Mode | Script / reste à juger |
|---|---|---|---|---|
| 11.1 | Chaque champ a une étiquette | 1.3.1, 2.4.6, 3.3.2, 4.1.2 | automatique | `input` (hors `hidden`, `submit`, `button`, `image`, `reset`), `select`, `textarea`, `[role=textbox/combobox/...]` : nom accessible issu de `label`, `aria-labelledby`, `aria-label` ou `title`. `placeholder` seul ne doit pas compter (à confirmer dans le test 11.1 exact). |
| 11.2 | Étiquette pertinente | 2.4.6, 2.5.3, 3.3.2 | partiel | Script : extraire étiquette et nom accessible ; le nom accessible contient-il le texte visible (2.5.3) ; doublons d'étiquettes. Pertinence : jugement. |
| 11.3 | Étiquettes cohérentes pour une même fonction | 3.2.4 | partiel | Script : sur plusieurs pages ou plusieurs formulaires, comparer étiquettes des champs de même `autocomplete` ou même `name`. Demande une exploration multi-pages. |
| 11.4 | Étiquette et champ accolés | 3.3.2 | partiel | Script : distance et position relatives (`getBoundingClientRect`) entre l'étiquette et le champ ; case à cocher et radio : étiquette après le champ, les autres avant. Seuil de « accolé » à fixer. |
| 11.5 | Champs de même nature regroupés | 1.3.1, 3.3.2 | partiel | Script : cases et radios de même `name` hors `fieldset` ou `role=group/radiogroup` ; suites de champs d'adresse. « Même nature » : jugement. |
| 11.6 | Regroupement avec légende | 1.3.1, 3.3.2 | automatique | Chaque `fieldset` a une `legend` non vide ; chaque `role=group/radiogroup` a un nom accessible. |
| 11.7 | Légende pertinente | 3.3.2 | partiel | Légende extraite ; pertinence : jugement. |
| 11.8 | Listes de choix regroupées | 1.3.1 | partiel | Script : `select` avec de nombreuses options et sans `optgroup`. Seuil et pertinence du regroupement : jugement. |
| 11.9 | Intitulé de bouton pertinent | 2.5.3, 4.1.2 | partiel | Script : nom accessible de chaque bouton (texte, `value` des `input` de bouton, `aria-label`, `alt`) ; vide = anomalie ; génériques (« OK », « Envoyer », « Valider », « Go ») = candidats. Pertinence : jugement. |
| 11.10 | Contrôle de saisie utilisé de façon pertinente | 3.3.1, 3.3.2 | partiel | Script : champs requis (`required`, `aria-required`) et mention visible du caractère obligatoire ; format attendu indiqué (`pattern`, `inputmode`, `type`) ; messages d'erreur reliés (`aria-describedby`, `aria-errormessage`, `aria-invalid`) quand ils sont présents. On ne soumet pas un formulaire en production : les messages d'erreur issus d'un envoi restent hors du relevé. |
| 11.11 | Suggestions de correction des erreurs | 3.3.3 | manuel | Il faut provoquer des erreurs de saisie, donc envoyer un formulaire. Les messages de validation HTML (`validationMessage`) peuvent être listés à titre indicatif seulement. |
| 11.12 | Données modifiables, vérifiables ou récupérables avant validation à enjeu | 3.3.4 | manuel | Se juge sur un parcours complet (paiement, suppression, examen). Script : peut seulement repérer des formulaires candidats (champs `cc-*`, boutons « supprimer », « payer »). |
| 11.13 | Finalité des champs (autocomplete) | 1.3.5 (ajouté en RGAA 4.1) | partiel | Script : valeurs `autocomplete` valides (liste de la spécification HTML) : automatique ; candidats = champs de données personnelles (nom, courriel, téléphone, adresse, carte) dont l'étiquette, le nom ou le `type` indique la finalité mais sans `autocomplete` : heuristique. |

### 12. Navigation (11 critères : 1 automatique, 10 partiels)

| N° | Intitulé court | WCAG | Mode | Script / reste à juger |
|---|---|---|---|---|
| 12.1 | Au moins deux systèmes de navigation | 2.4.5 | partiel | Script : repères `nav`, `role=search`, lien « plan du site » sur chaque page de l'ensemble. Notion « d'ensemble de pages » et cas particuliers (processus, page unique) : jugement. |
| 12.2 | Menus et barres de navigation toujours à la même place | 3.2.3 | partiel | Script multi-pages : position (rectangle) et ordre DOM du `nav` principal comparés à même viewport. Identifier « le menu » : heuristique. |
| 12.3 | Page « plan du site » pertinente | 2.4.5 | partiel | Script : repérer le lien, ouvrir la page, compter les liens et les comparer au menu. Pertinence : jugement. |
| 12.4 | Plan du site atteignable de façon identique | 2.4.5, 3.2.3 | partiel | Script multi-pages : même intitulé, même zone, même ordre. |
| 12.5 | Moteur de recherche atteignable de façon identique | 3.2.3 | partiel | Script multi-pages : `role=search`, `input[type=search]`, positions. |
| 12.6 | Zones de contenu atteignables ou évitables | 1.3.1, 2.4.1, 4.1.2 | partiel | Script : repères d'en-tête, navigation, contenu, pied et recherche, ou liens d'évitement et titres équivalents. Présence d'une zone sur la page : jugement. |
| 12.7 | Lien d'évitement ou d'accès rapide au contenu | 2.4.1, 2.4.3, 3.2.3 | automatique | Premier Tab depuis le début de page : un lien `href="#id"` dont la cible existe, visible au focus (rectangle dans le viewport, non rogné), et l'activation déplace le focus ou le défilement vers la cible. Cas particuliers (page sans bloc à éviter) : indéterminé plutôt que deviné. |
| 12.8 | Ordre de tabulation cohérent | 2.4.3 | partiel | Script : séquence réelle des éléments focalisés (touche Tab) avec leurs rectangles ; `tabindex` supérieur à 0 = anomalie ; écart avec l'ordre visuel (haut vers bas, gauche vers droite) = candidat. Cohérence : jugement modèle. |
| 12.9 | Aucun piège au clavier | 2.1.1, 2.1.2 | partiel | Script : Tab jusqu'à épuisement ; détection d'un cycle sans sortie, Maj+Tab de secours. Faux positifs (boîtes de dialogue modales) à écarter. |
| 12.10 | Raccourcis à un seul caractère contrôlables | 2.1.4 | partiel | Script : `accesskey`, écouteurs `keydown`/`keypress` sur `document` ou `window` (DevTools) ; test par frappe d'une lettre hors champ. Existence d'un mécanisme de désactivation ou de remappage : jugement. |
| 12.11 | Contenus additionnels atteignables au clavier | 2.1.1 | partiel | Script : déclencher survol ou focus, vérifier qu'un Tab ou une flèche atteint le contenu apparu. |

### 13. Consultation (12 critères : 0 automatique, 11 partiels, 1 manuel)

| N° | Intitulé court | WCAG | Mode | Script / reste à juger |
|---|---|---|---|---|
| 13.1 | Limite de temps contrôlable | 2.2.1, 2.2.2 | partiel | Script : `<meta http-equiv=refresh>` (automatique), textes de compte à rebours ou « votre session expire ». Les minuteries JavaScript sont invisibles : jugement. |
| 13.2 | Pas d'ouverture de fenêtre sans action | 3.2.1 | partiel | Script : observer, sans interaction, les ouvertures de fenêtre (événements de cible DevTools, `window.open`) ; liens `target=_blank`. Le test officiel prévoit aussi, à ma connaissance, l'avertissement de l'utilisateur : à confirmer sur le texte du critère. |
| 13.3 | Document bureautique en téléchargement : version accessible | 1.1.1, 1.3.1, 2.4.x, 3.1.1, 4.1.2 | partiel | Script : liens vers `.pdf`, `.doc(x)`, `.xls(x)`, `.odt`, `.ppt(x)` (extension ou type MIME par requête `HEAD`) ; mention du format, du poids, d'une version accessible. Accessibilité du document lui-même : hors périmètre du relevé. |
| 13.4 | Version accessible du document : même information | idem 13.3 | manuel | Comparaison de deux documents. |
| 13.5 | Contenu cryptique avec alternative | 1.1.1 | partiel | Script : émoticônes, art ASCII, suites de symboles, caractères Unicode utilisés comme icônes ; présence d'un nom ou d'une alternative. Décider qu'un contenu est cryptique : jugement. |
| 13.6 | Alternative du contenu cryptique pertinente | 1.1.1 | partiel | Alternative extraite ; pertinence : jugement. |
| 13.7 | Flashs et clignotements maîtrisés | 2.3.1 | partiel | Script : animations CSS rapides sur `opacity`, `background-color`, `filter` ; GIF animés (décodage des images) ; différence entre captures successives à haute cadence. Mesure des seuils de flash (3 par seconde, surface) : calcul possible mais lourd ; jugement sur les cas limites. |
| 13.8 | Contenu en mouvement ou clignotant contrôlable | 2.2.1, 2.2.2 | partiel | Script : différence entre captures espacées (par exemple 0, 2, 6 secondes) pour détecter les zones qui bougent plus de 5 s ; animations CSS infinies, `marquee`, GIF, SMIL, vidéos en boucle ; présence d'un bouton pause. Jugement sur l'essentiel de l'animation. |
| 13.9 | Orientation non imposée | 1.3.4 | partiel | Script : rendre à 375 x 812 puis 812 x 375 ; comparer les contenus ; règles `@media (orientation)` qui masquent ou bloquent ; textes « tournez votre appareil ». Limite : les verrous d'orientation applicatifs (API Screen Orientation) sont invisibles. |
| 13.10 | Geste complexe : alternative simple | 2.5.1 | partiel | Script : écouteurs `touchmove`, `pointermove`, `draggable`, bibliothèques de cartes ou de curseurs ; présence de boutons alternatifs. Jugement. |
| 13.11 | Action au pointeur annulable | 2.5.2 | partiel | Script : écouteurs `mousedown`, `pointerdown`, `touchstart` portés par des éléments d'action (DevTools). Que l'action s'exécute bien à la pression et non au relâchement : jugement. |
| 13.12 | Fonction par mouvement de l'appareil : alternative | 2.5.4 | partiel | Script : écouteurs `devicemotion`, `deviceorientation`, `DeviceMotionEvent` dans les scripts. Jugement. |

Totaux par thématique : 1 (0/9/0), 2 (1/1/0), 3 (1/2/0), 4 (0/8/5), 5 (1/7/0), 6 (1/1/0), 7 (0/4/1), 8 (4/6/0), 9 (0/4/0), 10 (2/12/0), 11 (2/9/2), 12 (1/10/0), 13 (0/11/1) en automatique, partiel, manuel. Somme : 13, 84, 9.

## 2. Contraste

### 2.1 Formules (WCAG 2.x)

Source : https://www.w3.org/TR/WCAG22/ (définitions « relative luminance » et « contrast ratio »). La page n'a pas pu être lue jusqu'à la définition ; formules reprises de ma connaissance de la spécification, à vérifier dans le glossaire.

1. Chaque canal sRGB 8 bits devient c = valeur / 255.
2. Linéarisation : si c ≤ 0,04045 alors c / 12,92 sinon ((c + 0,055) / 1,055) élevé à 2,4. Les anciennes versions de WCAG écrivent 0,03928 ; aucune valeur à 8 bits ne tombe entre les deux seuils (10/255 = 0,0392, 11/255 = 0,0431), donc aucun résultat ne change.
3. Luminance relative L = 0,2126 R + 0,7152 G + 0,0722 B (R, G, B linéarisés).
4. Rapport de contraste = (L1 + 0,05) / (L2 + 0,05), L1 étant la plus claire. Plage de 1:1 à 21:1.

Règle de reproductibilité : ne jamais arrondir avant de comparer au seuil. Un 4,497 est un échec à 4,5:1. Pour l'affichage, tronquer à deux décimales (ne jamais arrondir vers le haut : 4,497 s'affiche 4,49).

### 2.2 Seuils

| Cas | Seuil | Source |
|---|---|---|
| Texte courant (1.4.3, RGAA 3.2) | 4,5:1 | WCAG 1.4.3 |
| Grand texte | 3:1 | WCAG 1.4.3 |
| Composants d'interface et éléments graphiques nécessaires (1.4.11, RGAA 3.3) | 3:1 contre les couleurs adjacentes | WCAG 1.4.11 |

Définition du grand texte. WCAG : 18 points, ou 14 points en gras. À 96 dpi CSS, 1 pt = 4/3 px, donc **24 px** et **18,666 px** (14 pt) en gras. « Gras » = graisse calculée ≥ 700. Écart avec le RGAA : les tests 3.2.1 à 3.2.4 du RGAA 4.1.2 (page officielle, lue) retiennent **24 px** pour le texte normal et **18,5 px** pour le texte gras. La tranche entre 18,5 px et 18,66 px diffère : pour un verdict « RGAA », utiliser 18,5 ; en plus, annoter le texte gras compris entre 18,5 et 18,67 px comme « grand selon le RGAA, courant selon le WCAG ». Prendre `getComputedStyle(el).fontSize` (px CSS, hors zoom du navigateur) et `fontWeight` (nombre, y compris pour une police variable). Une police dont la graisse 700 est synthétisée (faux gras) pose une ambiguïté que la spécification ne tranche pas : rester sur la valeur calculée.

Exceptions de 1.4.3 (rien à mesurer) : composants inactifs (`disabled`, `aria-disabled`), texte purement décoratif, texte invisible, logotypes, texte dans une image (relève de 1.8). Le texte en image est hors de portée du calcul DOM.

Contraste des éléments non textuels (1.4.11) : trois familles à mesurer.
1. Frontières identifiant un composant : champ de saisie, liste, bouton sans texte : couleur de la bordure (largeur ≥ 1 px, style visible), du contour ou du fond du composant contre la couleur effective du fond adjacent. Un bouton dont le texte suffit à l'identifier n'a pas besoin que sa bordure atteigne 3:1 (à confirmer dans la compréhension du critère). Les composants dont l'apparence est fixée par le navigateur sont exemptés.
2. États : case cochée, bouton radio, interrupteur, onglet actif, focus (se recoupe avec 2.4.7 et RGAA 10.7).
3. Graphismes nécessaires à la compréhension : icônes sans texte (`fill` et `stroke` calculés du SVG contre le fond), segments d'un graphique, curseurs. Pour les graphiques en `canvas` ou en image, impossible par DOM : jugement sur capture.

### 2.3 Algorithme : couleur de fond effective derrière un texte

Principe : calculer ce que le navigateur peindrait, par composition de couches de la racine vers la feuille, puis **vérifier par capture** et rendre « indéterminé » ce qui ne se calcule pas.

Étape 0. Rendre l'ensemble reproductible : viewport fixe, `deviceScaleFactor` 1, profil de couleur forcé sRGB (option de lancement `--force-color-profile=srgb`), animations et transitions désactivées par une feuille injectée (`*{animation:none!important;transition:none!important}`), attente du chargement des polices (`document.fonts.ready`) et du réseau inactif, version de navigateur figée et consignée.

Étape 1. Sélectionner les textes. Pour chaque nœud texte non vide dont l'élément parent est visible : récupérer ses rectangles (`Range.getClientRects`). Écarter : `display:none`, `visibility:hidden`, opacité effective 0, taille de police 0, rectangle nul, rognage « sr-only » (`clip`, `clip-path`), texte très décalé hors page (`text-indent` négatif), éléments `disabled` ou `aria-disabled` (exemptés, à lister à part).

Étape 2. Convertir toute couleur CSS en sRGB 8 bits avec alpha. `getComputedStyle` renvoie `rgb()` ou `rgba()` pour les couleurs classiques mais peut renvoyer `color(...)`, `lab()`, `oklch()` pour des couleurs modernes, et `color-mix()` résolu en `color(srgb ...)` (comportement à confirmer selon la version de Chrome). Méthode robuste : peindre la valeur dans un canvas 1 x 1 (`fillStyle`, `fillRect`, `getImageData`), ce qui donne l'octet sRGB ramené au gamut. `currentColor`, `transparent` et les couleurs système sont résolus par `getComputedStyle` avant la conversion. Si la conversion échoue : indéterminé.

Étape 3. Remonter la chaîne d'ancêtres de l'élément jusqu'à la racine, puis `html`. Pour chaque ancêtre, relever : `background-color` (avec alpha), `background-image`, `opacity`, `position`, `z-index`, `overflow`, `clip-path`, `mask`, `filter`, `backdrop-filter`, `mix-blend-mode`, `background-clip`, `background-blend-mode`, `background-attachment`, `border-radius` et le rectangle de bordure (`getBoundingClientRect`, qui tient compte des transformations).

Étape 4. Appliquer, dans cet ordre, les **règles d'arrêt** : si l'une est vraie sur un ancêtre dont le rectangle contient le texte, ou sur le texte lui-même, le verdict est **indéterminé** (voir 2.4). Sinon, un ancêtre ne contribue que si le rectangle du texte est entièrement dans son rectangle de bordure (sans tenir compte du débordement du texte) et que `background-clip` est `border-box` (ou que le texte est dans la zone de remplissage correspondante).

Étape 5. Composer, de la feuille vers la racine, **avec des groupes d'opacité isolés** (c'est la sémantique de `opacity` : l'élément et ses descendants sont composés ensemble, puis le résultat est mélangé avec l'arrière-plan à l'opacité de l'élément). Soit un contenu `(couleur, alpha)` sur fond transparent :
- Départ : pour le texte, contenu = (couleur du texte, son alpha).
- Pour k de l'élément jusqu'à la racine : contenu = contenu placé au-dessus de la couleur de fond de l'élément k (opérateur « over » ; les canaux se calculent en alpha prémultiplié) ; puis alpha du contenu multiplié par l'opacité de l'élément k.
- À la fin : contenu placé au-dessus de la couleur du canevas.
Appliquer la même procédure sans le texte pour obtenir la couleur du fond. Le contraste se calcule entre la couleur finale du texte et la couleur finale du fond (les deux sont opaques à ce stade). Attention : multiplier simplement les alphas de chaque couche par l'opacité de ses ancêtres n'est pas équivalent dès que plusieurs couches translucides sont emboîtées dans un groupe d'opacité inférieure à 1.

Couleur du canevas : si aucun ancêtre n'est opaque, le fond est celui du canevas du navigateur. Blanc seulement si `color-scheme` calculé de la racine est `normal` ou `light` et que la page n'est pas affichée sous un mode forcé. Si `color-scheme` contient `dark`, la couleur du canevas dépend du navigateur : indéterminé (ou lire le pixel capturé, étape 6).

Étape 6. **Contre-vérification par capture** (recommandée, déterministe sur un fond uni). Pour l'élément concerné, injecter `color: transparent !important; text-shadow: none !important; -webkit-text-fill-color: transparent !important` (et masquer ses enfants éventuels), capturer le rectangle du texte, restaurer. Si tous les pixels de la zone sont identiques à ±1 par canal, la couleur de fond mesurée est cette valeur : la comparer à la valeur calculée à l'étape 5. Concordance à ±2 par canal : verdict confirmé. Divergence : indéterminé (le DOM ment, par exemple un recouvrement invisible pour la remontée d'ancêtres). Si les pixels ne sont pas uniformes : le fond est un dégradé, une image ou une vidéo (voir 2.4) ; on peut alors donner un contraste « au pire », mais pas un verdict.

Étape 7. Évaluer. Taille de texte → seuil (section 2.2), contraste calculé, verdict : réussite, échec, ou indéterminé avec la raison codée (une des raisons de 2.4).

### 2.4 Cas à rendre « indéterminé » plutôt que devinés

| Cas | Pourquoi on ne devine pas | Détection |
|---|---|---|
| `background-image` (URL ou dégradé) sur le texte ou un ancêtre qui le contient | La couleur varie sous le texte ; un dégradé peut passer le seuil sur un bord et pas sur l'autre. | `backgroundImage !== 'none'` ; pixels non uniformes à l'étape 6 |
| Dégradé de texte (`background-clip: text`, contour `-webkit-text-stroke`, `text-shadow` fort) | La couleur du texte n'est pas `color`. | propriétés calculées |
| Élément positionné superposé (`position` absolu, fixe, collant, `z-index`, décalage négatif) couvrant le texte | Le fond peint est celui d'un autre élément que les ancêtres. | `document.elementsFromPoint` sur une grille de points du rectangle du texte : un élément hors chaîne d'ancêtres et de descendants, peint (fond, image, bordure, média), au-dessus du texte. Limite : `elementsFromPoint` ignore les éléments en `pointer-events:none`, d'où la contre-vérification par capture. |
| Pseudo-éléments `::before` ou `::after` avec fond, positionnés sur le texte | Invisibles à `elementsFromPoint`. | `getComputedStyle(el, '::before')` : `content` non vide avec fond non transparent ou image |
| Texte sur `video`, `canvas`, `img`, `svg`, `iframe` | Contenu variable, souvent animé. | élément média dans la pile ou sous le rectangle |
| `mix-blend-mode`, `background-blend-mode`, `filter`, `backdrop-filter`, `mask`, `clip-path` non nuls sur le texte ou un ancêtre | La couleur finale dépend de composition non linéaire. | propriétés calculées différentes de `none`/`normal` |
| `background-attachment: fixed`, parallaxe, éléments qui bougent au défilement | La couleur sous le texte change selon la position. | propriété calculée |
| Texte débordant du rectangle de l'ancêtre qui porte le fond | Une partie du texte n'est pas sur ce fond. | rectangle du texte hors de celui de l'ancêtre |
| Couleur système, mode forcé, `color-scheme` sombre sans fond explicite, thème sombre selon préférence | La couleur n'est pas dans le DOM. | `forced-colors`, `color-scheme` |
| Couleur non convertible (format inconnu) | Calcul impossible. | échec de l'étape 2 |
| Éléments dont le texte change d'état (survol, focus, animation, transition en cours) | L'état mesuré n'est pas l'état voulu. | désactiver les animations, mesurer chaque état à part ; sinon indéterminé |
| Texte de moins de quelques pixels de haut, polices à très faible épaisseur | Le lissage rend la couleur effective incertaine. | cas laissé à la charge du jugement |

Pour chaque indéterminé, le rapport donne : sélecteur stable, texte extrait, raison codée, contraste « au pire » si le fond est mesurable par pixels, capture recadrée. Ces cas rejoignent la liste « à vérifier » : ils ne doivent jamais compter comme réussite.

## 3. Règles WCAG 2.2 utiles et mesurables

Note : le RGAA 4.1.2 repose sur WCAG 2.1. Les critères 2.5.8 et 2.4.11 de WCAG 2.2 n'y figurent pas : les rapporter dans une section « hors RGAA 4.1.2 ». Le RGAA 5, annoncé sur WCAG 2.2 avant la fin de 2026 (sources secondaires, date non confirmée), changera probablement cela.

### 3.1 Taille des cibles, WCAG 2.5.8 (AA)

Source : https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html (lue). Règle : une cible de pointage mesure au moins 24 x 24 px CSS, sauf exceptions.

Exceptions : **espacement** (cible plus petite acceptable si un cercle de 24 px de diamètre centré sur son rectangle englobant ne coupe ni une autre cible, ni le cercle d'une autre cible sous-dimensionnée), **équivalent** (une autre commande de la même page fait la même chose et respecte le critère), **en ligne** (cible dans une phrase ou dimensionnée par l'interligne du texte non cible), **contrôle du navigateur** (taille fixée par le navigateur et non modifiée), **essentiel** (la présentation est requise, par exemple épingle sur une carte).

Mesure par script :
1. Cibles : `a[href]`, `button`, `input` (hors `hidden`), `select`, `textarea`, `summary`, `[role=button|link|checkbox|radio|tab|menuitem|switch|slider|option]`, éléments focalisables portant un écouteur de clic. Visibles uniquement.
2. Taille : `getBoundingClientRect()` du bord extérieur (bordure comprise). Si le rectangle est inférieur à 24 px, raffiner la zone cliquable réelle (une zone de clic étendue par un `::after` absolu n'est pas dans le rectangle) : balayer `document.elementFromPoint` sur une grille de 2 px autour du centre jusqu'à ± 28 px et garder les points dont la cible est l'élément ou un de ses descendants.
3. Cible sous-dimensionnée = largeur < 24 ou hauteur < 24.
4. Exception en ligne : `display` calculé `inline`, parent de bloc contenant du texte non cible hors de la cible.
5. Exception espacement, **calcul** : pour chaque cible sous-dimensionnée T de centre c (milieu du rectangle englobant) et de rayon r = 12 :
   - face à une autre cible V de taille suffisante : distance de c au rectangle de V = hypot(dx, dy) avec dx = max(V.gauche − cx, 0, cx − V.droite) et dy de même ; réussite si cette distance ≥ 12 ; si < 12, le cercle coupe V ;
   - face à une autre cible sous-dimensionnée U de centre c' : réussite si distance(c, c') ≥ 24 (deux cercles de rayon 12) ;
   - T réussit si toutes les conditions sont remplies.
   Exemples chiffrés : deux icônes de 16 px séparées de 8 px : centres à 24 px, cercles tangents, réussite ; séparées de 4 px : centres à 20 px, échec. Icône de 16 px à côté d'un bouton de 40 px : il faut au moins 4 px d'écart (demi-largeur 8 + 4 = 12).
   Point d'incertitude : le texte du critère dit « ne coupent pas » ; un contact tangentiel (distance exactement 12 ou 24) est traité ici comme réussite, convention à confirmer. Pour les formes non rectangulaires, la spécification utilise le rectangle englobant, dont le milieu peut tomber hors de la forme.
6. Exception équivalent : si l'étiquette d'une case à cocher mesure au moins 24 x 24 et déclenche la même action, c'est une autre cible conforme : l'exception « équivalent » s'applique (raisonnement personnel, à valider). Ne pas appliquer sans garde-fou aux cibles `disabled` : le texte lu ne dit pas qu'elles sont exemptées, les lister à part.
7. Sortie : échec seulement si aucune exception ne s'applique ; l'exception « essentiel » ne se calcule pas (cartes, graphiques) : indéterminé.

### 3.2 Focus visible, WCAG 2.4.7 (AA) et RGAA 10.7

1. Parcourir la page avec de vraies frappes Tab (modalité clavier, pour que `:focus-visible` s'applique), pas avec `element.focus()`. Arrêt : retour au corps de page, premier élément revenu, ou plafond (par exemple 500) signalé comme piège possible (12.9).
2. Pour chaque élément focalisé : relever les propriétés calculées avant et après (`outline-*`, `box-shadow`, `border-*`, `background-color`, `color`, `text-decoration`, `filter`, `transform`) et capturer le rectangle de l'élément agrandi de 8 px (décalage de contour) avant et après.
3. Aucune différence de pixels : échec certain de la visibilité (automatique). Différence : mesurer la surface modifiée et, pour un contour, la couleur contre le fond adjacent (3:1 lorsque l'on applique 1.4.11 à l'indicateur ; le RGAA 4.1.2 demande-t-il ce 3:1 pour 10.7 ? point à vérifier dans le test 10.7). Cas douteux : jugement modèle.
4. Éléments focalisés dont le focus tombe sur un autre élément (`outline: none` sur l'élément, indicateur porté par un parent) : suivre `:focus-within`.

### 3.3 Focus non masqué, WCAG 2.4.11 (AA, nouveau en 2.2)

Source : https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html (lue). Un composant qui reçoit le focus ne doit pas être **entièrement** masqué par du contenu créé par l'auteur (bandeaux fixes ou collants, fenêtres non modales, bandeau de cookies). Un masquage partiel passe. Exceptions : contenu non persistant ouvert par l'utilisateur (menus, infobulles), contenu persistant que l'utilisateur peut écarter sans bouger le focus, boîtes de dialogue modales correctes, panneaux déplaçables.
Mesure : après chaque Tab (laisser le défilement se terminer), échantillonner une grille de points (par exemple 5 x 5 plus les coins) dans le rectangle de l'élément focalisé ; `document.elementFromPoint` en chaque point ; point masqué si l'élément touché n'est ni l'élément, ni un descendant, ni un ancêtre, et s'il est en `position: fixed` ou `sticky`. Tous les points masqués : échec. Une partie des points : réussite avec avertissement. Exécuter deux fois si un bandeau de cookies est présent (avec le bandeau, puis sans, sans cliquer dessus à la place de l'utilisateur ; si on ne peut pas le faire disparaître, le signaler). Limite : `elementFromPoint` ne voit pas les calques en `pointer-events:none`.

### 3.4 Redimensionnement à 320 px, WCAG 1.4.10 (AA) et RGAA 10.11

Source : https://www.w3.org/WAI/WCAG22/Understanding/reflow.html (lue). 320 px CSS de large correspond à 1280 px à 400 % de zoom ; 256 px de haut pour un contenu défilant horizontalement (écritures verticales).
Test : lancer la page dans un viewport de 320 px de large, en mode bureau (pas d'émulation mobile pour garder le même agent utilisateur), par exemple `Emulation.setDeviceMetricsOverride({width: 320, height: 800, deviceScaleFactor: 1, mobile: false})` ou `page.setViewportSize`. Attendre la stabilisation de la mise en page.
Mesures :
- défilement horizontal de la page : `document.documentElement.scrollWidth > window.innerWidth` (tolérance 0 ; arrondis de 1 px à signaler à part) ;
- éléments responsables : tout élément dont `getBoundingClientRect().right > innerWidth + 0,5` ou `left < −0,5`, hors conteneurs défilants volontaires et hors éléments rognés par un ancêtre `overflow:hidden` ;
- perte d'information ou de fonctionnalité : comparer, entre 1280 px et 320 px, l'ensemble des textes visibles et des noms accessibles des éléments interactifs ; ce qui disparaît sans équivalent (menu sans bouton d'ouverture) est une perte ; texte rogné (`scrollWidth > clientWidth` avec `overflow` caché), chevauchements ;
- éléments fixes qui couvrent une grande part du viewport.
Exceptions à juger (tableaux de données, cartes, diagrammes, barres d'outils fixes en édition) : indéterminé ou à confirmer ; un tableau placé dans son propre conteneur défilant ne fait pas échouer le reste de la page. Le RGAA 10.11 mentionne aussi une fenêtre de 256 px de haut ; je ne l'applique que pour une écriture verticale détectée (`writing-mode`) : à confirmer sur le texte du critère.

### 3.5 Espacement du texte, WCAG 1.4.12 (AA) et RGAA 10.12

Source : https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html (lue). Valeurs minimales que l'utilisateur peut imposer sans perte : interligne 1,5 fois la taille de police, espacement entre paragraphes 2 fois, espacement des lettres 0,12 fois, espacement des mots 0,16 fois.
Test : mesurer le baseline, injecter `*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important} p{margin-bottom:2em!important}`, attendre la stabilisation, mesurer à nouveau. Perte : éléments avec `overflow` caché ou rogné dont `scrollHeight > clientHeight + 1` ou `scrollWidth > clientWidth + 1` apparus **seulement** après injection ; chevauchement de rectangles de texte entre frères ; texte tronqué par `line-clamp` ou hauteur fixe ; contrôles dont le libellé n'est plus visible entièrement. Capture avant/après pour revue modèle. Exceptions de la spécification : texte sans effet des propriétés (image, canvas, sous-titres incrustés), texte tronqué par points de suspension si le texte complet reste accessible.

### 3.6 Langue de la page, titre de page, noms accessibles

Langue (RGAA 8.3, 8.4, WCAG 3.1.1) : voir lignes 8.3, 8.4. `html[lang]` non vide, syntaxe BCP 47 valide (`Intl.getCanonicalLocales`), cohérente avec la langue détectée du contenu (détection heuristique : jamais de verdict automatique, seulement « incohérence probable »). Si la page est en français, `lang` commence par `fr`.

Titre de page (RGAA 8.5, 8.6, WCAG 2.4.2) : `document.title`, non vide, unique entre pages, distinct du nom de domaine seul, mis à jour à chaque changement de route d'une application monopage.

Noms accessibles : algorithme simplifié (spécification https://www.w3.org/TR/accname-1.2/, lue). Ordre des étapes de la spécification : 2A masqué non référencé ; 2B `aria-labelledby` ; 2C valeur d'un contrôle incorporé ; 2D `aria-label` ; 2E étiquette native du langage hôte (`alt`, `label`, `legend`, `caption`, `<title>` SVG) ; 2F nom tiré du contenu pour les rôles qui l'autorisent ; 2G nœud texte ; 2H parcours récursif sans boucle ; 2I infobulle (`title`) en dernier recours.
Ce qu'un script calcule **de façon fiable** : `aria-labelledby` (identifiants valides, concaténation par espace) ; `aria-label` ; `label[for]` et `label` englobant pour les champs ; `alt` des `img`, `area`, `input[type=image]` ; `value` des `input` de bouton ; `legend`, `caption`, `figcaption` ; `<title>` de SVG ; nom tiré du contenu (bouton, lien, onglet, en-tête, cellule, case, option) avec exclusion du contenu masqué (`display:none`, `visibility:hidden`, `aria-hidden`) sauf s'il est référencé ; texte des `::before` et `::after` quand `content` est une chaîne simple ; `title` en dernier recours.
Ce qu'il calcule **mal ou pas** : compteurs et `attr()` complexes dans `content`, éléments `display: contents` et arbre fragmenté, contenus en shadow DOM avec emplacements (`slot`), `aria-description`, `<desc>` SVG, différences entre navigateurs et lecteurs d'écran (Chrome retient le `placeholder` comme dernier recours, d'autres non), effet de `text-transform`. Le plus fiable est de demander au navigateur : arbre d'accessibilité via DevTools (`Accessibility.getFullAXTree`) ou capture d'accessibilité de Playwright, déterministe pour une version donnée de Chrome ; garder l'implémentation maison comme contrôle et rendre « indéterminé » tout écart entre les deux.
Contrôle du nom visible dans le nom accessible (2.5.3) : le texte visible, normalisé (casse, espaces), est inclus dans le nom accessible.

### 3.7 Rendre l'exécution reproductible (rappel)

Deux lancements doivent donner les mêmes sorties. Fixer et consigner : version de Chrome, système, viewports (par exemple 1280 x 800 et 320 x 800), langue et fuseau, `prefers-reduced-motion`, `prefers-color-scheme`, agent utilisateur, ordre d'exploration, attente de stabilisation (réseau inactif plus polices plus deux images d'animation sans changement), seed de toute heuristique, version des bibliothèques de détection de langue et d'OCR. Trier toutes les listes (ordre du DOM, puis sélecteur stable). Séparer les verdicts du script (reproductibles) de ceux du modèle (marqués, avec le texte exact de la consigne et la version du modèle, sans garantie de reproductibilité). Contenus dynamiques (publicité, carrousels, dates) : les consigner comme « variables » plutôt que de les mesurer. Pages derrière authentification, formulaires et parcours transactionnels : hors relevé en production sans autorisation explicite.

## 4. Ce que les outils automatiques couvrent réellement

### 4.1 Études et chiffres publics

| Source | Chiffre | Portée et réserves |
|---|---|---|
| Deque, rapport de couverture 2021 (axe-core) : https://www.deque.com/automated-accessibility-coverage-report/ et https://www.deque.com/blog/automated-testing-study-identifies-57-percent-of-digital-accessibility-issues | 57,38 % des problèmes identifiés (en volume) par les tests automatiques d'axe-core sur plus de 2 000 audits ; 80,39 % avec tests guidés en suivi 2022 | Étude de l'éditeur de l'outil. Mesure la part des problèmes **en nombre d'occurrences** détectés lors d'audits où Deque a trouvé des problèmes, pas la part des critères vérifiables. Un seul problème fréquent (contraste, alternative manquante) pèse beaucoup. Pas de vérification indépendante trouvée. |
| DINUM, page d'info.gouv.fr sur les tests et audits : https://www.info.gouv.fr/accessibilite/tests-et-audits | Reprend « 57 % » des problèmes identifiables par tests automatiques | Reprise du chiffre précédent ; page non relue en détail, chiffre issu d'un résultat de recherche. |
| Government Digital Service (Royaume-Uni), audit de 10 outils sur une page piégée, 2017 : https://accessibility.blog.gov.uk/2017/02/24/what-we-found-when-we-tested-tools-on-the-worlds-least-accessible-webpage/ | 142 ou 143 obstacles volontaires selon les écrits (19 catégories) ; le meilleur outil seul en trouve environ 41 % selon la façon de compter les invites de vérification manuelle (Asqatasun) et environ 37 % pour les seules erreurs et avertissements (Tenon) ; **71 % pour l'ensemble des outils combinés ; 29 % (42 obstacles) manqués par tous** | Page de test artificielle, outils de 2017 (anciennes versions), faux positifs non chiffrés dans l'article. Chiffres lus à travers un résumé automatique de la page, à vérifier sur la source. Une mise à jour existe : https://alphagov.github.io/accessibility-tool-audit/ (non lue). |
| WebAIM Million 2025 : https://webaim.org/projects/million/2025 | 94,8 % des 1 000 000 de pages d'accueil ont au moins une erreur WCAG 2 détectée par WAVE ; contraste insuffisant sur 79,1 % ; alternative manquante 55,5 % ; étiquette de champ manquante 48,2 % ; liens vides 45,4 % ; boutons vides 29,6 % ; langue absente 15,8 % | Mesure la **prévalence** des erreurs détectables, pas la couverture des outils. WebAIM précise que ce sont des erreurs détectées automatiquement, donc la non-conformité réelle est plus élevée. |
| Lighthouse (accessibilité) : https://developer.chrome.com/docs/lighthouse/accessibility/scoring et https://web.dev/learn/accessibility/test-automated | Utilise axe-core, un sous-ensemble de ses règles ; score = moyenne pondérée de règles réussies ou échouées ; les contrôles manuels sont listés hors score | Un score de 100 ne signifie pas conformité. Une comparaison (axe-core 4.9 : 56 règles distinctes déclenchées contre 27 pour Lighthouse, 50 sites) vient d'un acteur commercial : indicatif seulement. |
| Estimation « 66 critères sur 106 (62 %) testables automatiquement » : https://dev.to/chabane_lemared/how-i-automated-62-of-europes-rgaa-accessibility-criteria-3pc3 | 62 % | Billet de blog, fondé sur une correspondance axe-core vers RGAA, méthode non expliquée, aucune validation. À ne pas citer comme étude. |
| Estimation « 15 à 20 % des 106 critères automatisables entièrement » (Accessiway, éditeur) : https://www.accessiway.com/legal-guidance/rgaa-france | 15 à 20 % | Source commerciale, définition de « entièrement » inconnue. |
| Axe DevTools, jeu de règles RGAA : https://docs.deque.com/devtools-for-web/4/en/ar-rgaa-ruleset | Aucun chiffre de couverture publié | La documentation dit que l'automatique ne couvre que la partie testable par machine et qu'il faut des tests manuels, la méthode d'audit, la déclaration et le calcul du taux. |
| Asqatasun (RGAA 4 : https://GitHub.com/Asqatasun/Asqatasun) | Aucun chiffre de couverture RGAA trouvé | Outil libre qui applique des règles RGAA ; il émet aussi des invites de vérification manuelle. |
| WAVE | Pas d'étude propre trouvée ; WebAIM Million utilise WAVE | WAVE signale des erreurs, alertes et éléments à vérifier ; les alertes demandent un jugement. |

Comparaison avec le décompte de ce document (13 automatiques, 84 partiels, 9 manuels sur 106) : l'écart avec « 62 % » tient à la définition (« au moins un sous-test automatisable » contre « verdict de critère calculable »). Aucune source publique trouvée ne tranche ; les trois estimations ne sont pas comparables entre elles.

### 4.2 Ce que le rapport doit dire pour ne pas laisser croire à une conformité

1. Dire ce qui n'a pas été vérifié, au même niveau de visibilité que ce qui l'a été : critères non vérifiables, pages non explorées, états non testés (connecté, formulaire soumis, menus ouverts, contenus tiers).
2. Ne jamais produire de pourcentage, de score, de note ou de jauge de « conformité RGAA ». Compter des constats, par critère et par gravité.
3. Ne jamais écrire « conforme », « validé », « OK » pour un critère. Vocabulaire proposé : « anomalie détectée », « aucune anomalie détectée par le script (non concluant) », « à vérifier », « non vérifiable par ce relevé », « non applicable (aucun élément concerné) ».
4. Distinguer sans ambiguïté trois origines : **mesuré par script** (reproductible), **jugé par un modèle** (non reproductible à 100 %), **indéterminé**.
5. Rappeler que les outils manquent une partie des problèmes (voir 4.1) : même un site sans anomalie détectée peut avoir de graves obstacles.
6. Consigner le périmètre : URL, date, navigateur et version, viewports, pages explorées, version du plugin et des règles.

## 5. Formulation légale en France

Faits établis par les sources consultées :
- La déclaration d'accessibilité s'appuie sur l'article 47 de la loi n° 2005-102 du 11 février 2005, d'après la page officielle https://accessibilite.numerique.gouv.fr/obligations/declaration-accessibilite/ (lue). Le RGAA v4 a été arrêté le 20 septembre 2019 (même page).
- Trois mentions possibles dans la déclaration (même page) : totalement conforme (tous les critères respectés) ; partiellement conforme (au moins 50 % des critères de contrôle respectés) ; non conforme (aucun résultat d'audit valide, ou moins de 50 % des critères respectés). La page demande une « évaluation effective » de la conformité et la mention des outils utilisés ; elle ne mentionne pas les outils automatiques et ne donne pas de formule de taux.
- Les mises à jour exigées : refonte ou modification substantielle, 3 ans après la publication, 18 mois après une nouvelle version du RGAA (même page).
- La méthode de test officielle porte sur un échantillon de pages et sur les 106 critères : https://accessibilite.numerique.gouv.fr/ressources/methodologie-de-test/ (page non relue ici).
- Une charte d'engagement pour l'audit RGAA (CNCPH) recommande de faire toujours une évaluation humaine, seule ou en complément des tests automatiques : https://www.info.gouv.fr/actualite/audit-de-conformite-rgaa-charte-d-engagement-du-cncph .
- Sanctions : l'ordonnance n° 2023-859 du 6 septembre 2023 porte à 50 000 euros le plafond de sanction pour les services publics en ligne non accessibles : https://www.vie-publique.fr/loi/290899-ordonnance-6-septembre-2023-accessibilite-sites-web-publics-renforcee . Le régime exact applicable aujourd'hui (notamment pour les organismes privés) n'a pas été confirmé : consulter la version consolidée de l'article 47 sur Légifrance.

Point à bien énoncer : **je n'ai trouvé aucun texte officiel disant en toutes lettres qu'un outil automatique ne peut pas déclarer une conformité RGAA.** La position découle (a) de la nature de la déclaration, établie par l'organisme assujetti sur la base d'un audit des critères du RGAA, avec une évaluation effective, (b) de la méthode de test, qui exige des tests manuels que les outils ne font pas, (c) de la charte d'engagement du CNCPH et de la documentation des éditeurs eux-mêmes. Le plugin doit donc retenir cette ligne par prudence, et ne pas prétendre qu'elle est écrite dans la loi.

Formulation recommandée pour le rapport (à reprendre telle quelle, en tête et en pied) :

> Ce document est un relevé automatisé d'indices d'accessibilité. Il ne constitue pas un audit de conformité au RGAA et ne permet ni de déclarer ni de contester la conformité du site (totalement, partiellement ou non conforme). Seule une évaluation selon la méthode officielle du RGAA, menée sur un échantillon de pages et sur l'ensemble des critères, y compris par des tests manuels, peut fonder une déclaration d'accessibilité. Ce relevé examine tout ou partie de N critères sur 106 ; les autres ne sont pas vérifiables par script. L'absence d'anomalie détectée ne signifie pas que le critère est respecté.

Règles complémentaires : ne pas intituler le document « audit RGAA » ni « rapport de conformité » ; ne pas afficher de taux (un « 87 % » tiré de ce relevé serait lu comme un taux de conformité) ; ne pas utiliser un logo ou une mention imitant une déclaration officielle ; indiquer qui produit le relevé et avec quels outils (la déclaration officielle demande elle-même la liste des outils utilisés) ; renvoyer vers l'audit humain et vers la déclaration d'accessibilité que seul l'éditeur du site peut publier. Risque supplémentaire à évaluer par un juriste : un résultat « conforme » produit par un outil et diffusé à des tiers pourrait relever de la pratique commerciale trompeuse ; je n'ai pas vérifié ce point.

## 6. Incertitudes (par ordre d'importance)

1. **Classement automatique / partiel / manuel** : c'est mon analyse, faite sans relire les tests détaillés de chaque critère (seul le critère 3.2 a été lu dans le texte officiel). Plusieurs détails sont à confirmer sur la page officielle : 8.2 (sous-ensemble de règles de validité), 10.1, 10.5, 10.7 (le contraste 3:1 du focus est-il exigé ?), 11.1 (statut du `placeholder`), 13.2 (avertissement des liens `target=_blank`). La correspondance WCAG vient du tableau DINUM pour le RGAA 4.0.
2. **Chiffres des études** : le chiffre de Deque est celui d'un éditeur ; les chiffres du GDS ont été lus par l'intermédiaire d'un résumé automatique (142 ou 143 obstacles, meilleur outil autour de 41 %) ; aucun chiffre de couverture RGAA propre à Asqatasun ou à WAVE n'a été trouvé ; les estimations « 62 % » et « 15 à 20 % » sont inconciliables et non validées.
3. **Cadre juridique et version du référentiel** : aucun texte officiel explicite sur l'interdiction de déclarer une conformité par outil ; régime de sanctions applicable aux organismes privés non confirmé ; RGAA 5 (WCAG 2.2) annoncé pour la fin de 2026 par des sources secondaires, sans date confirmée, ce qui peut rendre le 4.1.2 obsolète et fait entrer 2.5.8 et 2.4.11 dans le référentiel.
4. Points techniques mineurs : seuil de grand texte gras (18,5 px RGAA contre 18,666 px WCAG) ; traitement du contact tangentiel dans l'exception d'espacement de 2.5.8 ; sérialisation des couleurs modernes par `getComputedStyle` selon la version de Chrome ; agrandissement du texte seul à 200 % via DevTools ; test de 256 px de hauteur du RGAA 10.11.
