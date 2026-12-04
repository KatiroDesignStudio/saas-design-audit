# Recherche : métriques de cohérence visuelle et de maintenabilité de l'UI

Périmètre : mode web (DOM rendu, styles calculés) et mode code (scripts Node 20+, sans dépendance). Objectif : deux lancements donnent les mêmes chiffres.

Honnêteté sur les sources. Ce que j'ai vérifié dans cette session : seuils CIEDE2000 (sources en 2.1), règles stylelint, CVE-2025-48757 (Lovable/Supabase). Le reste vient de ma connaissance des outils et des design systems : les chiffres de la section 2.3 sont des **ordres de grandeur non remesurés ici**, à revérifier sur les URL citées avant de les figer dans le plugin. Quand un seuil n'a pas de source, c'est écrit « sans source solide » : il est alors un choix de calibrage, à confirmer par le chantier réel.

Échelle de gravité : bloquant, majeur, mineur, conseil.

---

## 0. Règles de reproductibilité (valables pour toutes les métriques)

1. Tri déterministe : fichiers triés par chemin relatif en ordre octet (pas de `localeCompare`), valeurs triées par (compte décroissant, valeur croissante).
2. Pas d'horodatage ni de chemin absolu dans les chiffres ; le hash du contenu (sha1) sert de signature de run.
3. Arrondis fixes : ΔE à 2 décimales, rem convertis en px avec une base explicite (16 px par défaut, lue dans `html { font-size }` si présent), pourcentages à 1 décimale.
4. Mode web : mêmes viewports (ex. 1440 et 390), animations coupées (`prefers-reduced-motion`, `animation: none`), polices chargées (`document.fonts.ready`), états seulement par défaut sauf mesure explicite des états. Un compte sur DOM rendu varie avec les données : le dire dans le rapport (la mesure porte sur l'état capturé).
5. Mode code : exclure `node_modules`, `dist`, `build`, `.next`, `coverage`, fichiers `*.min.*`, `*.d.ts`, fichiers générés (en-tête `@generated`), `src/components/ui/` compté à part (voir CODE-SHADCN).
6. Chaque constat porte `fichier:ligne` ou sélecteur, pour pouvoir être revérifié.

---

## 1. Outils existants : ce qu'ils mesurent et ce qu'on reprend

| Outil | Mesure | Méthode | À reprendre comme règle |
|---|---|---|---|
| Project Wallace, analyseur CSS (https://github.com/projectwallace/css-analyzer ; https://www.projectwallace.com) | Compte de couleurs, tailles de police, familles, z-index, rayons, ombres, spécificité, `!important`, déclarations, sélecteurs, taille de fichier ; et, côté couleurs, groupes de couleurs proches | Parse CSS (css-tree), agrège chaque propriété en liste de valeurs uniques avec comptes ; rapport « unique » vs « total » | Le couple (valeurs uniques, total) par catégorie ; le taux d'unicité ; le compte d'`!important` ; la distribution de spécificité. Réécrire en Node avec un tokenizer maison (regex sur déclarations `prop: valeur;`) |
| CSS Stats (https://github.com/cssstats/cssstats ; https://cssstats.com) | Mêmes catégories, plus visualisation de la cascade de spécificité et des tailles de police triées | parse via postcss | Liste ordonnée des tailles de police et son « escalier » ; l'idée que « beaucoup de valeurs uniques pour peu de total » signale la dérive |
| stylelint, règles cœur (https://stylelint.io/user-guide/rules/color-no-hex ; `color-named`, `function-disallowed-list`, `declaration-no-important`, `font-weight-notation`) | Interdit des formes (hex, couleurs nommées, `!important`) | Parse CSS, tests par déclaration ; `color-no-hex` accepte `ignoreFunctions` pour ne pas signaler les repli de `var(--x, #fff)` | Définition de « valeur en dur » = toute valeur de couleur littérale hors définition de variable et hors fallback de `var()` |
| `stylelint-declaration-strict-value` (plugin tiers, https://github.com/AndyOGo/stylelint-declaration-strict-value) | Force `var()`, fonction ou mot-clé sur une liste de propriétés (`color`, `background-color`, `font-size`, `z-index`...) | Test par propriété ciblée ; `ignoreValues` exclut `currentColor`, `transparent`, `inherit`, `0`, `auto` | La liste de propriétés « doivent être reliées » et la liste d'exceptions ci-dessous (2.4, 5.1). C'est la meilleure base pour le taux de valeurs reliées |
| Linters de tokens (stylelint-config-design-tokens, `@lapidist/design-lint`, Style Dictionary lint, tokens-studio) | Écart entre valeurs utilisées et tokens existants | Comparaison valeur littérale à valeur d'un token | La notion de « valeur égale à un token mais écrite en dur » (CODE-VALEURS-RECONNUES, plus sévère que « en dur sans token ») |
| eslint-plugin-tailwindcss (https://github.com/francoismassart/eslint-plugin-tailwindcss : `no-arbitrary-value`, `no-custom-classname`, `classnames-order`) | Classes Tailwind à valeur arbitraire `bg-[#123456]`, `w-[37px]`, classes inconnues | Tokenise `className`, `cn()`, `clsx()`, `cva()` ; teste les crochets | Regex `\b[\w:-]+-\[[^\]]+\]` sur les chaînes de classes, et variantes `[&>...]` exclues du compte (ce sont des sélecteurs, pas des valeurs) |
| jscpd (https://github.com/kucherenko/jscpd) | Taux de duplication de code (lignes et tokens) | Tokenise, fenêtre glissante `min-tokens` (défaut 50) et `min-lines` (défaut 5), hash de blocs (Rabin-Karp) | Méthode : hash de séquences de tokens normalisés. À réutiliser pour CODE-COMPOSANTS-RECOPIES avec une normalisation JSX (voir 5.4). Seuils jscpd : défaut 50 tokens ; pas de seuil de gravité officiel |
| knip (https://knip.dev) | Fichiers, exports, dépendances, composants inutilisés | Construit le graphe de modules depuis les points d'entrée | Idée à reprendre : « composant exporté jamais importé ». Pour nous : composants shadcn installés mais non importés (CODE-SHADCN) ; le graphe d'imports se fait avec une regex `import ... from '...'` et `import('...')` |

À ne pas reprendre : tout seuil « officiel » d'un de ces outils. Aucun ne publie de seuil de dérive ; les seuils sont ceux du projet qui les configure.

---

## 2. Couleurs

### 2.1 ΔE 2000 : seuils perceptifs

Formule : Sharma, Wu, Dalal 2005, avec jeu de données de test (https://hajim.rochester.edu/ece/sites/gsharma/ciede2000/). À implémenter en Node (environ 60 lignes), avec le jeu de 34 paires de Sharma comme test unitaire de non-régression. Conversion sRGB vers Lab D65 avec constantes fixes (documenter lesquelles : `0.04045`, `2.4`, blanc D65 `95.047, 100, 108.883`).

Seuils, avec la réserve que les valeurs dépendent du protocole :
- ΔE00 ≈ 1 : seuil de perceptibilité à 50 % dans des études en dentisterie (Tejada et al. 2024, ΔE00 ≈ 1,01 pour KL=1, 0,71 pour KL=2) ; acceptabilité à 50 % ≈ 2,66 (KL=1) ou 1,78 (KL=2). Source : https://digibug.ugr.es/bibtex/handle/10481/109570 . Étude sur dents simulées, donc extrapolation à l'écran à nuancer.
- Convention répandue : « 1 = à peine perceptible, 2 = perceptible à l'examen de près, 5 et plus = deux couleurs différentes à première vue ». Rappel et réserves : https://en.wikipedia.org/wiki/Color_difference (l'échelle 1 = JND y est un héritage de ΔE*ab, remis en cause pour CIEDE2000 ; certains auteurs proposent 0,5).
- Conséquence pour le plugin : le seuil 2 est un choix de calibrage cohérent avec ces études, pas une norme. Le rendre configurable (défaut 2) et l'écrire dans le rapport.

### 2.2 COH-COULEURS-PROCHES

- Définition : nombre de paires (ou de groupes) de couleurs distinctes en valeur mais indistinguables ou presque (ΔE00 ≤ seuil), c'est-à-dire des couleurs « qui devraient être la même ».
- Calcul : (1) collecter les couleurs utilisées, par rôle (2.3) ; (2) convertir en sRGB 8 bits opaque (transparence : voir ci-dessous) ; (3) trier par (compte décroissant, hex croissant) ; (4) regroupement glouton : chaque couleur rejoint le premier groupe existant dont le **représentant** (la couleur la plus fréquente du groupe, pas un centroïde, pour la stabilité) est à ΔE00 ≤ 2, sinon crée un groupe ; (5) métrique = (couleurs uniques) moins (groupes), et liste des groupes de taille 2 ou plus avec leurs comptes.
- Seuils proposés : ΔE00 ≤ 1 : identique à l'œil, fusion sans risque ; 1 à 2 : quasi-doublon (« même couleur, écart accidentel ») ; 2 à 5 : couleurs voisines mais distinguables (à signaler seulement si elles jouent le même rôle, par exemple deux gris de bordure).
- Gravité : un groupe à ΔE ≤ 1 = mineur ; ≥ 5 groupes de quasi-doublons ou plus de 20 % des couleurs uniques en quasi-doublon = majeur (sans source solide). Aucun bloquant.
- Faux positifs : dégradés (stops proches voulus), états hover/active très proches par conception, thèmes clair et sombre mélangés (ne regrouper qu'à l'intérieur d'un thème), couleurs de marque tierces (logos, OAuth), images de fond. Le greedy dépend de l'ordre : l'ordre imposé (fréquence puis hex) rend le résultat stable mais pas optimal ; l'écrire.
- Alternative plus stable : composantes connexes à seuil (single-link). Plus sévère (chaînage de gris proches fusionne tout). Recommandation : greedy avec représentant.

### 2.3 COH-COULEURS-DISTINCTES

- Définition : nombre de couleurs distinctes après regroupement (2.2), en trois comptes : total, et par rôle texte (`color`), fond (`background-color`, `background` couleur unie, `fill`), bordure (`border-*-color`, `outline-color`, `stroke`, `box-shadow` : couleur). Séparer car une même teinte joue souvent plusieurs rôles ; le total d'une UI mêle rôles et reste le chiffre « parlant », le détail par rôle est celui qui guide l'action.
- Mode web : lire `getComputedStyle` de chaque élément visible (`offsetParent !== null`, taille > 0, `visibility` et `opacity` non nuls). Le texte compte seulement si l'élément a du texte direct (un nœud texte non vide). Fond compté seulement si alpha > 0 ; un fond compte une fois par élément (pas par pixel).
- Transparences : ne pas compter `rgba(0,0,0,0.5)` et `rgba(0,0,0,0.6)` comme deux couleurs. Deux méthodes : (a) composer sur le fond effectif (remonter les ancêtres jusqu'à un fond opaque, repli blanc) et regrouper la couleur obtenue : exact et reproductible en mode web ; (b) en mode code, regrouper par (teinte opaque, alpha), puis compter les paliers d'alpha séparément (COH-OPACITES : nombre de valeurs d'alpha distinctes ; conseil si > 6, sans source solide).
- Neutres : compter à part les gris (chroma Lab C* < 5, sans source solide) : une UI peut avoir une rampe de neutres légitime de 9 à 12 pas.
- Ordres de grandeur dans des systèmes publics (à revérifier ; ce sont des décomptes de documentation, pas de mesures sur produits) :
  - Material 3 : palettes tonales de 13 tons par couleur clé (https://m3.material.io/styles/color/system/overview), environ 25 rôles de couleur par thème (primary, secondary, tertiary, error, surface, outline...).
  - Polaris : jetons de couleur sémantiques en dizaines (bg, text, border, icon par intensité) plus une palette de base à 16 pas par famille (https://polaris.shopify.com/design/colors).
  - Carbon : 10 familles × 10 pas (10 à 100) plus gris à 10 (https://carbondesignsystem.com/elements/color/overview/).
  - Primer : échelle 0 à 9 par famille, environ 10 familles, jetons fonctionnels par rôle (https://primer.style/product/primitives/color/).
  - DSFR : palette réduite autour du bleu France et du rouge Marianne, plus gris, plus 4 couleurs système et palette illustrative (https://www.systeme-de-design.gouv.fr/fondamentaux/couleurs-palette).
  - Untitled UI : 10 familles environ × 11 pas (25 à 950) (https://www.untitledui.com/).
  - Lecture : une **UI en production** utilise rarement plus de 12 à 20 teintes de base si elle est disciplinée (1 primaire, 1 secondaire éventuel, 4 sémantiques, 9 à 12 neutres), la palette complète du design system étant bien plus large mais non intégralement affichée. Sans source solide pour un seuil unique.
- Seuils proposés (mode web, couleurs distinctes affichées après regroupement ΔE 2, neutres inclus) : ≤ 25 sain ; 26 à 40 conseil ; 41 à 60 mineur ; > 60 majeur. Sans source solide. Un dépassement sans quasi-doublons indique une UI riche (illustrations, charts) : à croiser avec COH-COULEURS-PROCHES avant de conclure.
- Faux positifs : photos et SVG (exclure `img`, `canvas`, `video`, SVG décoratif ou le lister à part), graphiques (palette de données voulue), éditeurs de contenu, thèmes multiples dans le DOM, couleurs de navigateur par défaut (`rgb(0,0,0)` du texte non stylé, lien `#0000ee`) : à signaler comme « valeur par défaut navigateur » plutôt que comme couleur du produit.

### 2.4 Autres ordres de grandeur dans les design systems (à revérifier)

| Système | Tailles de texte | Graisses | Rayons | Ombres | Pas d'espacement |
|---|---|---|---|---|---|
| Material 3 | 15 styles (5 rôles × 3 tailles), https://m3.material.io/styles/typography/type-scale-tokens | 3 à 4 (regular, medium, bold) | 7 niveaux de forme (0, 4, 8, 12, 16, 28, full) | 6 niveaux d'élévation (0 à 5) | grille 4 dp, pas de 4 à 8 dp usuels |
| Polaris | échelle de tailles en jetons (environ 8 variantes de texte) | 4 (regular, medium, semibold, bold) | environ 10 jetons (0, 050 à 500, 750, full) | environ 7 niveaux (bevel, inset, card, popover, modal...) | ~14 jetons `space-0` à `space-3200` (https://polaris.shopify.com/tokens/space) |
| Carbon | ~ 15 à 20 styles de type (productive et expressive) | 3 (light, regular, semibold) | quasi aucun (angles droits, rayon 2 px rare) | 2 à 4 niveaux | 13 pas : 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96, 160 (https://carbondesignsystem.com/elements/spacing/overview/) |
| Primer | ~ 10 tailles, titres 1 à 6 | 3 à 4 | 4 à 5 (small 3, medium 6, large 12, full) | ~ 5 niveaux | échelle 0 à 12 : 0, 4, 8, 16, 24, 32, 40, 48, 64, 80, 96, 112, 128 |
| DSFR | ~ 10 niveaux de texte (xs à xl + titres), https://www.systeme-de-design.gouv.fr/fondamentaux/typographie | 3 | très peu (rayon quasi nul) | ~ 3 niveaux | multiples de 8 px (unité `v` = 0,25 rem : 1v, 2v, 3v, 4v, 5v, 6v, 8v...) |
| Untitled UI | ~ 8 tailles de texte (xs à 7xl en jetons) | 4 (regular, medium, semibold, bold) | ~ 8 (none, xxs, xs, sm, md, lg, xl, 2xl, full) | ~ 8 (xs à 3xl) | base 4 px, échelle Tailwind-like |

Lecture et seuils indicatifs pour l'app auditée (valeurs **distinctes affichées**, sans source solide, déduits de la plage 5 à 15 ci-dessus) : tailles de texte ≤ 10 sain, 11 à 14 conseil, > 14 mineur ; graisses ≤ 4 sain, 5 à 6 mineur, > 6 majeur ; rayons ≤ 6 sain, 7 à 10 conseil, > 10 mineur ; ombres ≤ 5 sain, 6 à 8 conseil, > 8 mineur ; pas d'espacement distincts : voir 3.3.

---

## 3. Typographie et espacements

### 3.1 COH-ECHELLE-ESPACEMENT

- Définition : part des valeurs d'espacement (margin, padding, gap, top/left utilisés comme décalage) qui sont des multiples de la base détectée, et liste des valeurs hors échelle.
- Collecte : mode web, `margin-*`, `padding-*`, `gap`, `row-gap`, `column-gap` calculés en px ; mode code, valeurs `px`, `rem`, `em` (rem × 16 par défaut) et classes Tailwind (`p-4` = 16 px, base 0,25 rem par unité ; `p-[13px]` arbitraire).
- Détection de la base : tester les bases candidates {4, 8} (et 6 sur demande) ; pour chaque base b, part pondérée (par occurrence) des valeurs non nulles qui sont multiples de b ; base retenue = la plus grande b dont la part ≥ 80 % ; sinon 4 si part ≥ 80 %, sinon « aucune échelle détectée ». Sans source solide pour 80 % ; la base 4 ou 8 comme convention est documentée par Material (grille 4/8 dp) et Carbon (échelle 2 à 160 ci-dessus).
- Valeur hors échelle : valeur non nulle qui n'est pas un multiple de la base, et qui n'est pas dans la liste d'exceptions (1 et 2 px pour bordures et ajustements optiques ; 0 ; valeurs auto, négatives symétriques comptées en valeur absolue).
- Seuils (sans source solide) : part hors échelle ≤ 5 % sain ; 5 à 15 % mineur ; 15 à 30 % majeur ; > 30 % ou aucune base détectable = majeur (pas bloquant : un défaut de cohérence ne casse rien). Nombre de valeurs d'espacement distinctes : ≤ 12 sain, 13 à 18 conseil, > 18 mineur ; > 25 majeur (Carbon : 13, Primer : 13, Polaris : 14, donc 12 à 14 pas est le haut de la fourchette des systèmes mûrs).
- Faux positifs : espacements générés par une bibliothèque tierce, `calc()` et `%` (exclure), padding calculé par l'agencement (flex `gap` en `%`), tailles fixes de composants (hauteur de bouton 36 px = multiple de 4 : bien, mais 38 px = hors échelle voulue pour aligner une icône), valeurs de safe-area.

### 3.2 COH-ECHELLE-TYPO

- Définition : (a) nombre de tailles de police distinctes ; (b) détection d'une échelle modulaire sur les tailles distinctes ; (c) tailles hors échelle.
- Calcul : liste des tailles distinctes triées croissantes s1 < s2 < ... ; ratios r_i = s_{i+1}/s_i. Échelle modulaire détectée si la médiane des r_i est dans [1,067 ; 1,618] (ratios de référence usuels : 1,067 seconde mineure, 1,125 seconde majeure, 1,2 tierce mineure, 1,25 tierce majeure, 1,333 quarte, 1,414, 1,5 quinte, 1,618 or ; voir https://www.modularscale.com et https://type-scale.com) et si au moins 70 % des r_i sont à ± 0,04 du ratio le plus proche de la médiane. Sinon : échelle par pas fixes (différences s_{i+1} − s_i multiples de 2 px) : cas fréquent (12, 14, 16, 18, 20, 24, 30, 36, 48) : accepté comme « échelle manuelle » et non comme dérive. 70 % et ± 0,04 : sans source solide.
- Hors échelle : taille dont l'écart au pas le plus proche de l'échelle détectée dépasse 0,5 px (ou une taille non entière après arrondi, comme 13,33 px issu d'un `em` imbriqué).
- Seuils : voir 2.4 pour le nombre de tailles ; part de texte (comptée en nombre d'éléments texte) hors échelle ≤ 5 % sain, 5 à 15 % mineur, > 15 % majeur (sans source solide). Interlignes : nombre de `line-height` distincts ≤ 6 sain (sans source solide). Familles : > 3 familles distinctes (hors monospace de code et polices d'icônes) = majeur ; 3 = conseil ; ≤ 2 sain (convention de pratique, sans source solide).
- Faux positifs : titres fluides `clamp()` (comparer les bornes, pas la valeur calculée au viewport mesuré), tailles issues du zoom navigateur, `font-size: 0` d'astuces de mise en page, texte d'iframes tiers, polices d'icônes (Material Icons) comptées comme famille.

### 3.3 Autres échelles

- COH-RAYONS : nombre de `border-radius` distincts (hors `0`, `50%`, `9999px` et `full`, regroupés comme « pilule/cercle ») ; seuils en 2.4. Hors échelle = valeur absente d'un jeu à 4 à 6 pas (4, 6, 8, 12, 16). Mineur au-delà de 7 valeurs distinctes (sans source solide).
- COH-OMBRES : nombre de `box-shadow` distincts après normalisation (arrondi des px à l'entier, couleur regroupée ΔE 2) ; mineur au-delà de 6 (sans source solide).
- COH-Z-INDEX : valeurs distinctes de `z-index` ; mineur si > 8 ou si une valeur ≥ 1000 est répétée (indice de guerre de z-index ; Project Wallace expose cette liste).

---

## 4. Quasi-doublons de composants dans le DOM rendu

### 4.1 Signature structurelle

- Pour chaque candidat (éléments `button`, `a[role=button]`, `[role=button]`, `input`, `select`, `textarea`, `[role=tab]`, `[role=switch]`, `[role=checkbox]`, et blocs « carte » : éléments dont le sous-arbre a ≥ 3 enfants directs répétés comme frère), construire la chaîne : `balise[role]` en préordre, profondeur max 3, en retirant le texte, les classes et les attributs de contenu. Exemple : `button>(svg,span)`. Hasher (sha1) la chaîne : signature structurelle S.
- Pour des structures presque identiques (un enfant en plus), comparer par distance d'édition d'arbres (Zhang et Shasha 1989, « Simple fast algorithms for the editing distance between trees », SIAM J. Comput.) : le plugin peut se limiter à l'égalité de S et à la distance d'édition de chaînes sur la liste préordre pour rester sans dépendance et sous O(n²).
- Travaux voisins : détection de pages quasi-doublons par shingling et SimHash (Broder 1997 ; Charikar 2002) ; fouille de motifs d'UI (outils de type « UI clone detection », DOM-based) : référence utile mais sans seuil transposable. Je n'ai pas trouvé d'outil public qui chiffre « n variantes d'un même bouton » directement ; Project Wallace et CSS Stats comptent des valeurs, pas des composants.

### 4.2 Signature de style

- Vecteur des propriétés calculées : `font-size`, `font-weight`, `font-family`, `line-height`, `color`, `background-color` (composé), `border-top-width`, `border-top-color`, `border-radius`, `padding-top/right/bottom/left`, `box-shadow`, `height`, `text-transform`. Valeurs normalisées : px arrondis à l'entier, couleurs regroupées ΔE 2 (2.2), famille en première police. Signature de style T = hash du vecteur.
- Distance de style entre deux éléments : nombre de propriétés qui diffèrent (distance de Hamming sur le vecteur), avec pondération 1 sauf couleurs (ΔE00 ≥ 2 compte 1, sinon 0) et tailles (écart ≤ 1 px compte 0).

### 4.3 COH-VARIANTES-INCOHERENTES

- Définition : pour un même S (même structure et rôle), nombre de classes de style T distinctes parmi les éléments visibles. Une classe d'états (hover, disabled) n'est pas comptée : on mesure l'état par défaut, et on exclut `[disabled]` et `aria-disabled`.
- Regroupement : à l'intérieur d'un groupe S, fusionner deux T si leur distance de style ≤ 1 (même composant, écart accidentel) ; compter les composantes obtenues. Variante « légitime » (primaire, secondaire, danger) : écart à 3 propriétés ou plus (couleur de fond, couleur de texte, bordure) ; « incohérente » : écart de 1 à 2 propriétés de géométrie ou de typographie (rayon 6 contre 8, padding 10 contre 12, graisse 500 contre 600).
- Seuils proposés (sans source solide, calibrage heuristique) :
  - groupe de boutons : ≥ 7 classes de style distinctes avec ≥ 3 sans différence de couleur = majeur ; 4 à 6 = mineur ; ≤ 3 variantes (primaire, secondaire, ghost) = sain ;
  - champs de formulaire : > 2 classes de style = mineur ; ≥ 4 = majeur ;
  - paire de variantes à distance 1 ou 2 sur la géométrie ou la typographie = « incohérence » (mineur chacune, majeur si ≥ 5 paires).
- Exemple : « 7 boutons presque pareils » : même `button>(span)`, hauteurs 36, 38, 40, rayons 6 et 8, deux graisses ; après fusion des T à distance ≤ 1, il en reste 4 composantes dont 3 différant seulement par géométrie : majeur.
- Faux positifs : composants de bibliothèques tierces (widgets de paiement, éditeurs), tailles de bouton volontaires (sm, md, lg : à distance 3 ou plus par `height`, `padding`, `font-size` ensemble : ne pas confondre, une taille = un triplet cohérent), éléments à style hérité d'un parent contextuel (bouton dans un en-tête sombre), contenu injecté par CMS.
- Reproductibilité : l'ordre de parcours DOM est déterministe ; l'état dépend des données chargées, d'où l'obligation de figer viewport et attente de chargement (règle 0.4).

---

## 5. Mode code : détection par analyse de texte

Principe : une analyse légère (tokenizer par fichier, pas d'AST complet) suffit si on retire d'abord les commentaires et on masque les chaînes qui ne sont pas des styles. Ordre : (1) lire le fichier, (2) retirer commentaires `//`, `/* */`, `<!-- -->`, `{/* */}`, (3) appliquer les extracteurs par type.

### 5.1 CODE-VALEURS-EN-DUR

- Définition : nombre d'occurrences de valeurs littérales de couleur (hex, `rgb()`, `rgba()`, `hsl()`, `hsla()`, `oklch()`, couleurs nommées de la liste CSS sauf `transparent`, `currentColor`, `inherit`) et de longueurs `px` sur les propriétés de mise en forme, hors définition de token.
- Extracteurs :
  - hex : `#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b` ; exclure les fragments de lien `href="#abc"` et les ancres (`#section`) en exigeant un contexte : dans `.css/.scss/.less/.vue style/.svelte style`, après `:` d'une déclaration ; dans JSX/TSX, dans une valeur de `style={{ ... }}`, une chaîne d'un objet de style, une chaîne de `className` Tailwind arbitraire, ou une chaîne de template CSS-in-JS ; jamais dans un `href`, un `id`, un `url(#...)`.
  - fonctions de couleur : `\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color)\(`.
  - px : `\b\d+(?:\.\d+)?px\b` sur les propriétés d'espacement, de taille, de rayon, de police ; exclure `0px`, `1px` de bordure et les `@media (min-width: 768px)` (breakpoints).
  - Tailwind arbitraire (eslint-plugin-tailwindcss `no-arbitrary-value`) : `(?:^|[\s"'`:])(?:[a-z-]+:)*-?[a-z-]+-\[[^\]\s]+\]`, avec sous-comptes : couleurs (`bg-[#...]`, `text-[rgb(...)]`), longueurs (`w-[37px]`, `mt-[13px]`, `text-[15px]`), autres (`grid-cols-[...]`, `[&>*]` : exclus, ce sont des sélecteurs, pas des valeurs).
- Exclusions : fichiers de définition de tokens (`:root`, `@theme`, `tailwind.config.*`, `tokens.*.json`, `theme.ts`), SVG inline (`fill="#..."` : les compter à part), fichiers de test et de stories, `index.html` (`<meta name="theme-color">`).
- Seuil : sans source solide. Proposition : ratio pour 1 000 lignes de style, et compte absolu. 0 à 5 occurrences hors tokens = sain ; 6 à 30 = mineur ; 31 à 100 = majeur ; > 100 = majeur et signal de non-maîtrise. Jamais bloquant (aucun risque fonctionnel).
- Faux positifs : couleurs de marques tierces (logo Google), dégradés décoratifs, valeurs en commentaires déjà retirées, chaînes de données (`"#FF0000"` dans un jeu de données de graphique), classes utilitaires qui ressemblent à un hex (`text-#...` non valide). Les couleurs de graphique voulues relèvent d'un jeu séparé.

### 5.2 CODE-TAUX-RELIE

- Définition : taux de valeurs de style reliées à un token = (déclarations utilisant `var(--...)`, une classe Tailwind issue du thème, ou un token JS importé) ÷ (déclarations de couleur, taille de police, espacement, rayon, ombre).
- Calcul : numérateur = déclarations dont la valeur contient `var(--` ou une classe Tailwind non arbitraire (`bg-primary`, `p-4`) ; dénominateur = numérateur + valeurs en dur de 5.1 (même propriété). Séparer par catégorie : couleur, typographie, espacement, rayon. Les classes Tailwind par défaut (`bg-blue-500`, `p-4`) sont reliées à l'échelle Tailwind mais pas à un token **sémantique** : calculer deux taux : « relié à l'échelle » et « relié à un rôle » (`bg-primary`, `text-foreground`, `var(--primary)`). Une appli shadcn/ui saine a un taux « rôle » élevé pour les couleurs.
- Seuils (sans source solide) : taux couleurs relié à un rôle ≥ 90 % sain ; 70 à 90 % conseil ; 40 à 70 % mineur ; < 40 % majeur. Pour Tailwind pur sans variables (`bg-blue-500` partout) : taux « rôle » ≈ 0 : le dire sans le qualifier d'erreur, c'est un choix d'architecture à expliquer ; gravité mineur.
- CODE-VALEURS-RECONNUES : valeurs en dur **égales** à un token défini (même hex, même px) : « devrait utiliser `--primary` ». Plus actionnable ; mineur chacune, majeur au-delà de 10.
- Faux positifs : tokens définis à plusieurs endroits, variables locales de composant (`--radix-...`, `--tw-...`) à exclure du dénominateur, valeurs `var()` dont le token n'est pas défini (compte à part : CODE-TOKEN-ORPHELIN, défini comme `var(--x)` sans `--x:` trouvé dans le dépôt ; majeur, car le style casse silencieusement).

### 5.3 CODE-STYLES-INLINE et CODE-IMPORTANT

- CODE-STYLES-INLINE : `style={{` en JSX/TSX, `style="..."` en HTML/Vue, `:style=` en Vue, `style={...}` Svelte. Compter l'occurrence, et séparer « style statique » (valeurs littérales) de « style dynamique » (valeur calculée : légitime pour une largeur de barre de progression, une position de popover). Seuil : statique > 10 = mineur ; > 50 = majeur (sans source solide). Faux positifs : bibliothèques de positionnement, styles d'e-mails HTML (inline obligatoire), animations pilotées par JS, composants de graphiques.
- CODE-IMPORTANT : `!important` en CSS (`!important`), et préfixe `!` Tailwind (`!p-0`, `p-0!`) et variantes `important:` : compter par fichier. Reprend `declaration-no-important` (stylelint) et le compteur Project Wallace. Seuil : 0 sain ; 1 à 5 conseil ; 6 à 20 mineur ; > 20 majeur (sans source solide). Faux positifs : CSS de surcharge de bibliothèque tierce (`!important` pour battre sa spécificité), utilitaires `.sr-only`, `@media print`, `prefers-reduced-motion` (`animation: none !important` est un motif reconnu).

### 5.4 CODE-COMPOSANTS-RECOPIES

- Définition : groupes de fichiers ou de blocs JSX dont la structure normalisée est identique ou presque.
- Calcul (reprend l'idée de jscpd) : pour chaque composant (fonction ou classe qui retourne du JSX, ou `.vue` template, ou `.svelte`), produire la suite de tokens de structure : noms de balises et de composants en préordre, noms de props (pas leurs valeurs), noms de classes **triés** non comptés, textes remplacés par `T`, expressions `{...}` remplacées par `E`. Hasher (sha1). Groupe = ≥ 2 composants de même hash dans des fichiers différents ; quasi-doublon : similarité Jaccard sur les 3-grammes de tokens ≥ 0,8 (sans source solide ; jscpd publie `min-tokens` 50 et ne fixe pas de seuil de similarité).
- Ignorer les blocs < 15 tokens de structure (sinon chaque `<div><span/></div>` est un doublon), et exclure `src/components/ui/` (shadcn) de la comparaison avec le reste, car une copie de shadcn est attendue (voir 5.6).
- Seuil : 0 groupe sain ; 1 à 3 groupes mineur ; ≥ 4 groupes ou un groupe de ≥ 4 copies majeur (sans source solide).
- Faux positifs : composants de pages liées (cartes de liste), tests et stories qui répètent l'arbre, composants internes volontairement similaires (SignIn et SignUp : un formulaire proche), blocs Lovable répétés par génération (cartes de tarifs).

### 5.5 CODE-COMPOSANTS-DIVERS (boutons et champs)

- Définition : nombre d'implémentations distinctes d'un même rôle d'interface dans le code.
- Calcul : (a) définitions : composants nommés `*Button*`, `*Btn*`, `*Input*`, `*Field*`, `*Select*`, `*TextField*`, `*Textarea*`, `*Checkbox*`, `*Modal*`, `*Dialog*`, `*Card*` (nom de fichier ou d'export) ; (b) balises natives utilisées directement hors composant : `<button` et `<input` nus dans les fichiers qui ne sont pas la définition du composant de base ; (c) taux d'usage du composant de base = occurrences de `<Button` ÷ (occurrences de `<Button` + occurrences de `<button` nu).
- Seuils (sans source solide) : > 1 définition de bouton (hors variantes par `cva`) = mineur ; ≥ 3 = majeur ; taux d'usage du composant de base < 90 % = mineur, < 60 % = majeur. Pour les champs : même logique.
- Faux positifs : `<button>` nu dans des composants de bibliothèque (Radix primitives wrappées), boutons d'icône internes à un composant composé, fichiers de démonstration.

### 5.6 CODE-SHADCN : composants shadcn/ui modifiés ou dupliqués

- Détection de la présence : `components.json` à la racine (clé `style`, `tailwind.cssVariables`, `aliases.ui`), dossier `src/components/ui/` (ou la valeur de `aliases.ui`) ; imports `@/components/ui/...`. Doc : https://ui.shadcn.com/docs/components-json.
- Modifié : sans référence amont embarquée, comparer à une empreinte de référence est impossible hors ligne en pur Node ; deux approches reproductibles : (a) le plugin embarque les hash de la version de référence des ~ 50 composants (par version du CLI) : coûteux à maintenir, dire « sans source solide » sur la dérive ; (b) heuristique locale : un composant `ui/*` est « modifié » si son fichier contient une couleur littérale, un `style={{`, une valeur Tailwind arbitraire, ou un import hors liste attendue (Radix, `class-variance-authority`, `lib/utils`, `lucide-react`). Recommandation : (b) seule, puis proposer (a) en option.
- Dupliqué : composants installés qui ont le même nom de rôle que d'autres composants maison (`ui/button.tsx` et `components/CustomButton.tsx`) ; composants `ui/*` jamais importés (idée de knip : installés mais morts) ; plusieurs fichiers `ui/` quasi identiques (Jaccard 5.4).
- Taux de variables : un thème shadcn sain définit dans `:root` et `.dark` le même jeu de variables (`--background`, `--foreground`, `--primary`, `--primary-foreground`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`, `--radius`, `--card`, `--popover`, plus `--chart-1..5`, `--sidebar-*`). Vérifier que toutes les variables de `:root` existent dans `.dark` (et inversement).
- Gravité : composant `ui/*` modifié avec couleur en dur = mineur ; variables de `:root` absentes de `.dark` = majeur (mode sombre cassé) si une classe `dark` ou `prefers-color-scheme` est utilisée, sinon conseil.

### 5.7 CODE-THEME : présence d'un thème, mode sombre

- Variables : nombre de variables `--*` définies dans `:root`, `:host`, `@theme`, `html`, `[data-theme]`. Fichiers de config : `tailwind.config.{js,ts,cjs,mjs}` (`theme.extend.colors`, `darkMode`), `@theme` (Tailwind 4), `theme.ts`, `tokens.json`.
- Mode sombre : `darkMode: 'class'` ou `'media'`, `@custom-variant dark`, sélecteur `.dark`, `[data-theme=dark]`, `@media (prefers-color-scheme: dark)`, usages `dark:` (compter) ; paquet `next-themes` ou équivalent dans `package.json`.
- Mesures : présence (oui/non), nombre de variables, nombre de variables redéfinies dans le sombre, nombre de classes `dark:` ; **couverture** du sombre = variables redéfinies en sombre ÷ variables de couleur du clair.
- Gravité : conseil si pas de thème du tout (informatif, pas un défaut) ; mineur si thème sans mode sombre alors que des `dark:` existent (état intermédiaire) ; majeur si couverture < 100 % alors que le mode sombre est activé.

### 5.8 Coût d'un changement (CODE-COUT-CHANGEMENT)

Définition générale reproductible : pour un changement type, l'ensemble des **sites d'édition** minimal à modifier, c'est-à-dire fichiers et lignes où la valeur concernée est définie ou écrite ; le coût = (nombre de fichiers, nombre d'occurrences) et un tag de topologie : « 1 point d'édition » (jeton unique relié partout), « peu de points » (≤ 3 fichiers), « dispersé » (> 3 fichiers), « inconnu ». Définition d'un site d'édition : une occurrence littérale de la valeur cible, ou une définition de token qui la porte (une définition de token compte 1, ses usages via `var()` comptent 0 : c'est tout l'intérêt).

Seuils proposés (nombre de fichiers touchés ; sans source solide ; calibrés pour qu'un token unique ressorte à 1) : 1 à 3 fichiers sain ; 4 à 10 mineur ; 11 à 30 majeur ; > 30 majeur (jamais bloquant). Exemple chiffré : « changer la couleur principale = toucher 43 fichiers ».

| Changement | Sites d'édition à compter | Calcul |
|---|---|---|
| Couleur principale | (1) définition du token primaire (`--primary`, `theme.extend.colors.primary`) ; (2) toute occurrence littérale de la couleur primaire détectée (hex ou rgb égal ou à ΔE00 ≤ 2 de la valeur du token) ; (3) classes Tailwind de palette brute qui la portent (`bg-blue-600` si blue-600 = primaire) ; (4) `fill`/`stroke` SVG inline de cette couleur ; (5) `theme-color`, manifest, favicon : comptés à part | Si le token primaire est introuvable : choisir la couleur de fond du composant bouton principal comme proxy (la plus fréquente sur `bg-*` des boutons) et le dire. Coût = fichiers distincts de (1) + (2) + (3) + (4) |
| Police | (1) déclaration `font-family` (token ou `@font-face`, `next/font`, `<link>` Google Fonts) ; (2) `font-family` littérales dans le CSS ; (3) classes `font-sans`/`font-[...]` arbitraires ; (4) `style fontFamily` | Coût = fichiers distincts des familles littérales ≠ token ; sain si 1 déclaration et 0 littérale |
| Rayon des boutons | (1) token `--radius` (shadcn : tout dérive de `calc(var(--radius) - 2px)`) ; (2) `border-radius` littéral et `rounded-*` dans le composant bouton ; (3) `rounded-*` appliqué à des boutons à l'extérieur du composant (instances qui surchargent) | Coût = fichiers qui définissent le rayon du bouton + fichiers où un `<Button className="rounded-...">` ou un `<button class="rounded-...">` le surcharge |
| Ajout d'un mode sombre | Pour chaque occurrence de couleur : si reliée à une variable ou à une classe sémantique : 0 ; si littérale (hex, `bg-white`, `text-black`, `bg-gray-100`) : 1 site ; + 1 pour la définition du jeu de variables sombre ; + 1 par fichier de config (`darkMode`) | Coût = nombre de fichiers avec couleur littérale ou classe de palette brute sans variante `dark:` ; sain si ≈ 1 à 2 (le jeu de variables) |
| État de focus | (1) règles `:focus`, `:focus-visible`, `focus:`, `focus-visible:`, `ring-*` ; (2) `outline: none` / `outline-none` / `focus:outline-none` sans remplaçant (`ring`, `focus-visible:`) ; (3) composants interactifs (`button`, `a`, `input`, `select`, `[tabindex]`) sans aucun état de focus défini | Coût = nombre de fichiers où l'état de focus est (ré)écrit ; sain si défini 1 fois globalement (ex. `:focus-visible` dans un CSS de base ou le composant de base) et 0 fois ailleurs. Lien avec l'accessibilité : WCAG 2.2, critères 2.4.7 et 2.4.11 (https://www.w3.org/WAI/WCAG22/Understanding/focus-visible) : un `outline-none` sans substitut est un défaut d'accessibilité (majeur) mais **hors périmètre** de cet audit : le renvoyer vers un audit a11y |

Reproductibilité : le coût se calcule sur le jeu de fichiers trié, sans exécution ; le dire dans le rapport (c'est une estimation par analyse de texte, pas un build). Faux positifs : valeurs égales par hasard (le même hex pour une illustration), fichiers générés, composants morts (non importés) qui gonflent le nombre : proposer le compte avec et sans fichiers non atteignables depuis un point d'entrée (idée knip, graphe d'imports par regex).

---

## 6. Alertes hors périmètre (applications générées)

Cadrage : ces alertes sont des **signaux à confirmer par le propriétaire**, pas un audit de sécurité. Formule type à reprendre dans le rapport : « Hors périmètre de cet audit design. Un script a repéré un indice à vérifier ; ce n'est pas une analyse de sécurité. Faites relire par une personne compétente avant mise en ligne. » Ne jamais afficher la valeur trouvée : n'écrire que le type, le fichier et la ligne, et un extrait masqué (4 premiers caractères).

Contexte public : la faille CVE-2025-48757 (Lovable, RLS insuffisante sur des projets Supabase générés, donnant un accès non authentifié à des tables via l'API publique) : https://nvd.nist.gov/vuln/detail/CVE-2025-48757 . Les sources que j'ai vues décrivent un problème de RLS avec la clé publique (`anon`), pas une fuite de `service_role` : ne pas présenter la fuite de `service_role` comme le cas Lovable, c'est un autre risque, plus grave.

| Identifiant | Ce qui est repéré | Méthode | Gravité par défaut | Faux positifs / limites |
|---|---|---|---|---|
| ALERTE-SERVICE-ROLE | Clé `service_role` Supabase dans un fichier du front | Cherche un JWT `eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}` ; décoder la partie centrale en base64url, lire `role`. `role == "service_role"` : alerte certaine. Aussi variable `SUPABASE_SERVICE_ROLE_KEY` ou `service_role` référencée dans un fichier sous `src/` ou préfixée `VITE_`, `NEXT_PUBLIC_`, `PUBLIC_` (exposée au navigateur par le bundler). Nouvelles clés : `sb_secret_...` (format récent) dans `src/` | bloquant (hors périmètre, mais à signaler en premier) | Très peu de faux positifs si décodage du rôle ; la clé `anon` est publique par conception (https://supabase.com/docs/guides/api/api-keys) : ne **pas** alerter sur `anon` ni `sb_publishable_`. Un JWT d'exemple dans la doc ou un test peut déclencher : exclure `*.md`, `*.test.*`, `.env.example` |
| ALERTE-RLS-ABSENTE | Tables sans RLS | Dans `supabase/migrations/*.sql` : pour chaque `create table (public.)?x`, chercher `alter table (public.)?x enable row level security` ; absent : indice. Aussi `create policy ... using (true)` (politique ouverte) | majeur (hors périmètre) | Les migrations peuvent être incomplètes (tables créées depuis le tableau de bord, RLS activée ailleurs) ; une table volontairement publique ; tables du schéma `auth` ou `storage`. Dire « à vérifier dans le tableau de bord Supabase » : le script ne voit que le dépôt. Doc : https://supabase.com/docs/guides/database/postgres/row-level-security |
| ALERTE-ENV-COMMITE | Fichier `.env` versionné | `git ls-files` donne `.env`, `.env.local`, `.env.production`, `.env.*` (hors `.env.example`, `.env.sample`, `.env.template`) ; ou fichier `.env*` présent et `.gitignore` sans règle `.env` ; si pas de git, présence + `.gitignore` | majeur ; bloquant si le fichier contient une clé secrète reconnue (ALERTE-CLE-API ou service_role) | `.env` ne contenant que des valeurs publiques (URL et clé `anon` Supabase, `VITE_*` publics) : risque faible, le dire ; dépôt privé |
| ALERTE-CLE-API | Clés d'API en clair | Motifs à préfixe connu et longueur fixe : `sk-[A-Za-z0-9]{20,}` (OpenAI et proches), `sk-ant-`, `sk_live_[A-Za-z0-9]{16,}` (Stripe secret), `AKIA[0-9A-Z]{16}` (AWS), `ghp_[A-Za-z0-9]{36}`, `xox[baprs]-`, `AIza[0-9A-Za-z_-]{35}` (clé Google : souvent publique, à signaler en conseil), `-----BEGIN (RSA |EC )?PRIVATE KEY-----`. Ne pas utiliser de détection par entropie seule (trop de bruit) | bloquant pour clé secrète à préfixe connu dans `src/` ou un fichier versionné ; mineur pour clé réputée publique | `pk_live_` (Stripe publiable) et `anon` : publics ; exemples dans la doc ; valeurs de remplacement (`sk-xxxx`, `your-key-here`) : exclure motifs avec `x{4,}`, `your`, `example`, `placeholder`. Historique git non examiné : le dire |
| ALERTE-CLE-DANS-BUNDLE | Secret dans le build | Même détection sur `dist/` ou `build/` s'ils sont présents ; signaler la présence d'un `.map` publié | majeur | Dossier de build souvent ignoré ; n'examiner que s'il existe |

Règles pour éviter les faux positifs graves : (1) décoder et nommer le type avant d'alerter ; (2) liste blanche pour valeurs publiques par conception ; (3) toujours « indice à vérifier », jamais « vulnérabilité confirmée » ; (4) ne jamais écrire la valeur dans le rapport ni dans les logs ; (5) ne rien envoyer en réseau ; (6) mentionner que le script ne voit ni l'historique git, ni la configuration Supabase réelle, ni les secrets d'hébergement.

---

## 7. Récapitulatif des métriques

| Identifiant | Mode | Seuil central (source) | Gravité par défaut |
|---|---|---|---|
| COH-COULEURS-PROCHES | web, code | ΔE00 ≤ 2 (études perceptives, 2.1) ; nombre de groupes : sans source solide | mineur, majeur si ≥ 5 groupes |
| COH-COULEURS-DISTINCTES | web, code | ≤ 25 sain, > 60 majeur (sans source solide) | conseil à majeur |
| COH-OPACITES | web, code | > 6 paliers (sans source solide) | conseil |
| COH-ECHELLE-ESPACEMENT | web, code | hors échelle ≤ 5 % ; ≤ 12 valeurs distinctes (sans source solide ; ordres de grandeur DS) | mineur à majeur |
| COH-ECHELLE-TYPO | web, code | ≤ 10 tailles, ≤ 2 familles (sans source solide) | mineur, majeur > 3 familles |
| COH-RAYONS, COH-OMBRES, COH-Z-INDEX | web, code | voir 2.4, 3.3 (sans source solide) | conseil à mineur |
| COH-VARIANTES-INCOHERENTES | web | ≥ 7 variantes de boutons majeur (sans source solide) | mineur à majeur |
| CODE-VALEURS-EN-DUR | code | 0 à 5 sain, > 30 majeur (sans source solide) | mineur à majeur |
| CODE-TAUX-RELIE (+ CODE-VALEURS-RECONNUES, CODE-TOKEN-ORPHELIN) | code | ≥ 90 % sain (sans source solide) | mineur à majeur |
| CODE-STYLES-INLINE, CODE-IMPORTANT | code | 0 à 10, 0 à 5 (sans source solide) | mineur |
| CODE-COMPOSANTS-RECOPIES | code | Jaccard ≥ 0,8 (sans source solide ; méthode jscpd) | mineur à majeur |
| CODE-COMPOSANTS-DIVERS | code | > 1 définition de bouton (sans source solide) | mineur à majeur |
| CODE-SHADCN | code | variables de `:root` toutes présentes en `.dark` | mineur à majeur |
| CODE-THEME | code | couverture sombre 100 % | conseil à majeur |
| CODE-COUT-CHANGEMENT (5 changements) | code | 1 à 3 fichiers sain, > 10 majeur (sans source solide) | mineur à majeur |
| ALERTE-SERVICE-ROLE, ALERTE-RLS-ABSENTE, ALERTE-ENV-COMMITE, ALERTE-CLE-API | code | présence | bloquant à majeur, étiquetées hors périmètre |

Aucune métrique de cohérence visuelle n'est « bloquante » par défaut : seuls les signaux de secrets le sont, et ils sont hors périmètre.

## 8. Points d'incertitude principaux

1. Presque tous les seuils de nombre (couleurs, variantes, hors échelle, coût de changement) sont des calibrages sans source solide ; seuls ΔE00 ≈ 1 à 2 et les ordres de grandeur des design systems ont une base, et cette dernière n'a pas été remesurée ici.
2. Le seuil ΔE00 est contesté (JND entre 0,5 et 1, acceptabilité entre 1,8 et 2,7 selon le protocole) et le regroupement glouton dépend de l'ordre : choisir greedy par fréquence avec représentant, configurable.
3. La détection « shadcn modifié » sans référence amont embarquée et le « coût de changement » par texte (sans graphe de build) sont des estimations ; les chiffres de comptes de couleurs en mode web dépendent de l'état de l'application au moment de la capture.
