# Recherche : règles d'ergonomie et de hiérarchie d'écran (audit UX/UI en production)

## 0. Statut de vérification (à lire d'abord)

- Cette recherche a été rédigée sans accès web dans la session : les sources, URL, critères et valeurs (WCAG, GOV.UK, DSFR, Material, HIG) viennent de ma connaissance des documents, **aucune URL n'a été rechargée**. Les URL sont les adresses canoniques connues ; avant d'écrire un seuil dans le plugin, ouvrir la source et confirmer. Les valeurs de GOV.UK, DSFR et Material citées de mémoire sont marquées « (mémoire) ».
- Quand un seuil n'a pas de source solide, la fiche écrit « **sans source solide** » : c'est une proposition de calibrage, pas une norme.
- Aucune citation longue n'est reproduite.

## 1. Sources (clés utilisées dans les fiches)

| Clé | Source | URL |
|---|---|---|
| BS93 | Bastien et Scapin, Ergonomic criteria for the evaluation of human-computer interfaces, rapport technique INRIA n°156, 1993 | https://inria.hal.science/inria-00070012 |
| BS97 | Scapin et Bastien, Ergonomic criteria for evaluating the ergonomic quality of interactive systems, Behaviour & Information Technology, 1997 | https://doi.org/10.1080/014492997119806 |
| NH | Nielsen, 10 Usability Heuristics (NN/g) | https://www.nngroup.com/articles/ten-usability-heuristics/ |
| LUX | Laws of UX (synthèse des lois, avec références) | https://lawsofux.com/ (pages fittss-law, hicks-law, millers-law, jakobs-law, law-of-proximity, law-of-similarity, von-restorff-effect) |
| WCAG | WCAG 2.2 + pages Understanding | https://www.w3.org/TR/WCAG22/ ; https://www.w3.org/WAI/WCAG22/Understanding/ (+ slug du critère) |
| WAIH | W3C WAI, tutoriel Headings | https://www.w3.org/WAI/tutorials/page-structure/headings/ |
| GOVUK | GOV.UK Design System | https://design-system.service.gov.uk/ (components/button, text-input, error-message, breadcrumbs ; styles/typography ; patterns/question-pages) |
| DSFR | Système de design de l'État | https://www.systeme-de-design.gouv.fr/ (fondamentaux/typographie, espacement ; composants fil d'Ariane, champ de saisie) |
| MAT | Material Design 3 | https://m3.material.io/ (styles/typography, foundations/layout, components/buttons, accessibility/designing/target-size) |
| HIG | Apple Human Interface Guidelines | https://developer.apple.com/design/human-interface-guidelines/ (layout, typography, buttons) |
| NN-PH | NN/g, Placeholders in Form Fields Are Harmful | https://www.nngroup.com/articles/form-design-placeholders/ |
| NN-FORM | NN/g, Web Form Design Guidelines | https://www.nngroup.com/articles/web-form-design/ |
| NN-ERR | NN/g, Error-Message Guidelines | https://www.nngroup.com/articles/error-message-guidelines/ |
| NN-RT | NN/g, Response Times: The 3 Important Limits | https://www.nngroup.com/articles/response-times-3-important-limits/ |
| NN-BC | NN/g, Breadcrumbs | https://www.nngroup.com/articles/breadcrumbs/ |
| NN-EMPTY | NN/g, Designing Empty States | https://www.nngroup.com/articles/empty-state-interface-design/ |
| NN-CONF | NN/g, Confirmation Dialogs Can Prevent User Errors (Sparingly) | https://www.nngroup.com/articles/confirmation-dialog/ |
| NN-ICON | NN/g, Icon Usability | https://www.nngroup.com/articles/icon-usability/ |
| NN-VH | NN/g, Visual Hierarchy | https://www.nngroup.com/articles/visual-hierarchy-ux-definition/ |
| NN-404 | NN/g, Improving Dead-End 404 Error Pages | https://www.nngroup.com/articles/improving-dead-end-404-error-pages/ |
| NN-FOLD | NN/g, Scrolling and Attention | https://www.nngroup.com/articles/scrolling-and-attention/ |
| CLS | web.dev, Cumulative Layout Shift | https://web.dev/articles/cls |
| BAY-FIELDS | Baymard, nombre de champs en checkout | https://baymard.com/blog/checkout-flow-average-form-fields |
| BAY-LINE | Baymard, longueur de ligne | https://baymard.com/blog/line-length-readability |
| GOOG-INT | Google Search Central, interstitiels intrusifs | https://developers.google.com/search/docs/appearance/avoid-intrusive-interstitials |
| UIE-3CLICK | Porter, test de la règle des 3 clics (UIE, 2003) | https://articles.uie.com/three_mystery_myth/ (URL à reconfirmer) |

## 2. Conventions de mesure communes (condition de reproductibilité)

Toutes les règles `mesuré` et `déduit` supposent ce protocole. Sans lui, deux lancements divergent.

- **Viewports fixes** : desktop 1440x900 ; mobile 390x844 (DPR 2) ; reflow 320x640. Une règle précise le(s) viewport(s) où elle s'applique.
- **Attente** : `load`, puis `await document.fonts.ready`, puis 500 ms sans mutation DOM ni changement de `scrollHeight` (plafond 8 s, sinon noter « page instable »).
- **Animations** : émuler `prefers-reduced-motion: reduce` et injecter `*{animation:none!important;transition:none!important}` AVANT toute mesure géométrique (sauf ERG-ETAT-CHARGEMENT, ERG-CTRL-AUTOPLAY).
- **Défilement** : mesurer à `scrollY = 0`. En-têtes sticky mesurés dans cet état.
- **Visible** : `getComputedStyle` `display != none`, `visibility = visible`, `opacity > 0` (cumulée sur les ancêtres), `getBoundingClientRect()` largeur et hauteur >= 1 px, hors motif « sr-only » (`clip: rect(0,0,0,0)`, ou largeur/hauteur <= 1 px avec `overflow:hidden`), aucun ancêtre `hidden` ou `aria-hidden=true` (sauf pour les règles d'accessibilité du nom).
- **Portée** : parcourir aussi les shadow roots ouverts ; iframes même origine seulement (les autres : noter « non mesurable », ne jamais conclure OK).
- **Arrondi** : rects arrondis au pixel entier ; tolérance d'égalité 1 px.
- **Texte courant** : `TreeWalker` sur les nœuds texte non vides des éléments `p, li, dd, td, th, blockquote, figcaption, label, span, div` dans `main` (sinon `body` privé de `header, nav, footer, aside`), hors `script, style, noscript, pre, code`, pondéré par le nombre de caractères.
- **Aucune action à effet de bord** : pas de soumission de formulaire, pas de clic sur un contrôle destructif, pas de création de compte. Les états qui exigent une action (erreur, succès, confirmation) sont notés `non observé`, jamais `conforme`, sauf autorisation explicite de l'utilisateur sur un compte de test.
- **Statut de verdict** par règle : `écart`, `conforme`, `non applicable`, `non observé`, `non mesurable`.
- **Gravités** : bloquant = empêche d'accomplir la tâche ; majeur = gêne forte ou exclusion d'un groupe d'utilisateurs ; mineur = friction ou incohérence ; conseil = amélioration sans seuil normatif.

## 3. Correspondance des cadres théoriques avec les règles

### 3.1 Critères ergonomiques de Bastien et Scapin (BS93, 8 critères, 18 sous-critères en comptant les 2 niveaux de Guidage)

| Critère | Sous-critères | Règles couvrantes | Remarque |
|---|---|---|---|
| 1 Guidage | 1.1 Incitation ; 1.2 Groupement et distinction entre items (1.2.1 par la localisation, 1.2.2 par le format) ; 1.3 Retour d'information immédiat ; 1.4 Lisibilité | FRM-LIBELLE-VISIBLE, FRM-PLACEHOLDER, FRM-GROUPES, FRM-PROXIMITE, PROX-TITRE, ACTION-DOMINANCE, TEXTE-*, TITRES-*, ETAT-CHARGEMENT, HIER-REGARD, LISIBILITE-IMAGE | 1.3 mesurable seulement sur les actions en lecture |
| 2 Charge de travail | 2.1 Brièveté (2.1.1 concision, 2.1.2 actions minimales) ; 2.2 Densité informationnelle | FRM-NB-CHAMPS, FRM-TYPE-AUTOCOMPLETE, NAV-PROFONDEUR, NAV-NB-ENTREES, ACTION-PRIMAIRE-UNIQUE | 2.1.2 « actions minimales » non reproductible sans tâche définie (voir §8) |
| 3 Contrôle explicite | 3.1 Actions explicites ; 3.2 Contrôle utilisateur | CTRL-AUTOPLAY, CTRL-OVERLAY, FRM-SOUMISSION, ETAT-DESTRUCTIF-* | |
| 4 Adaptabilité | 4.1 Flexibilité ; 4.2 Prise en compte de l'expérience de l'utilisateur | ZOOM-BLOQUE, REFLOW, FRM-TYPE-AUTOCOMPLETE, NAV-RECHERCHE | 4.2 non mesurable (§8) |
| 5 Gestion des erreurs | 5.1 Protection contre les erreurs ; 5.2 Qualité des messages d'erreur ; 5.3 Correction des erreurs | FRM-TYPE-AUTOCOMPLETE (contraintes), FRM-ERREUR-STRUCTURE, FRM-ERREUR-TEXTE, ETAT-DESTRUCTIF-*, ETAT-404 | |
| 6 Homogénéité et cohérence | (pas de sous-critère) | COH-*, NAV-ACCUEIL | |
| 7 Signifiance des codes et dénominations | (pas de sous-critère) | SIGN-ICONE-*, SIGN-LIEN-INTITULE, COH-LIBELLES | |
| 8 Compatibilité | (pas de sous-critère) | SIGN-LANG | le reste exige un profil d'utilisateur (§8) |

Les trois sous-critères de Guidage ci-dessus sont ceux du rapport de 1993 : Incitation, Groupement/Distinction (deux niveaux), Retour d'information immédiat, Lisibilité. Confirmer le découpage exact dans BS93 avant de figer des libellés dans le plugin (mémoire).

### 3.2 Les 10 heuristiques de Nielsen (NH)

| Heuristique | Règles |
|---|---|
| H1 Visibilité de l'état du système | ETAT-CHARGEMENT, ETAT-SUCCES, NAV-ACTIF |
| H2 Correspondance avec le monde réel | SIGN-LANG, SIGN-LIEN-INTITULE, SIGN-ICONE-* |
| H3 Contrôle et liberté de l'utilisateur | CTRL-AUTOPLAY, CTRL-OVERLAY, ETAT-DESTRUCTIF-CONFIRM |
| H4 Cohérence et standards | COH-*, NAV-ACCUEIL, NAV-LIEN-DISTINCT |
| H5 Prévention des erreurs | FRM-TYPE-AUTOCOMPLETE, ETAT-DESTRUCTIF-* |
| H6 Reconnaître plutôt que se rappeler | FRM-LIBELLE-VISIBLE, FRM-PLACEHOLDER, NAV-FIL-ARIANE, NAV-ACTIF |
| H7 Flexibilité et efficacité | NAV-RECHERCHE, FRM-TYPE-AUTOCOMPLETE |
| H8 Design esthétique et minimaliste | ACTION-PRIMAIRE-UNIQUE, HIER-REGARD ; le reste écarté (§8) |
| H9 Aider à reconnaître, diagnostiquer, corriger les erreurs | FRM-ERREUR-STRUCTURE, FRM-ERREUR-TEXTE, ETAT-404 |
| H10 Aide et documentation | NAV-AIDE |

### 3.3 Lois UX (LUX) et traduction mesurable

| Loi | Énoncé court | Traduction retenue |
|---|---|---|
| Fitts | Temps d'atteinte fonction de la distance et de la taille de la cible | CIBLE-TAILLE, ACTION-DOMINANCE, ETAT-DESTRUCTIF-IDENT (écart entre destructif et primaire) |
| Hick | Le temps de décision croît avec le nombre de choix | NAV-NB-ENTREES, FRM-NB-CHAMPS, ACTION-PRIMAIRE-UNIQUE |
| Miller | Mémoire de travail limitée (7 plus ou moins 2) | Utilisée seulement comme appui du chunking (FRM-GROUPES). Le « 7 » n'est pas un plafond de navigation : mésusage connu, voir §8 |
| Jakob | Les utilisateurs préfèrent que le site fonctionne comme les autres | NAV-ACCUEIL, NAV-LIEN-DISTINCT, FRM-LIBELLE-POSITION, COH-* |
| Proximité (Gestalt) | Ce qui est proche est perçu comme groupé | FRM-PROXIMITE, PROX-TITRE, GRILLE-REGULARITE |
| Similarité (Gestalt) | Ce qui se ressemble est perçu comme de même fonction | COH-STYLE-BOUTON, NAV-LIEN-DISTINCT |
| Von Restorff | L'élément distinct est mémorisé | ACTION-PRIMAIRE-UNIQUE (une seule action accentuée), ACTION-DOMINANCE |

---

## 4. Hiérarchie visuelle et typographie

### ERG-H1-PRESENT
- **Règle** : chaque page a au moins un H1 visible.
- **Source** : WAIH ; GOVUK (styles/typography, un titre de page) ; WCAG 2.4.6 `headings-and-labels`.
- **Mode** : mesuré. `[...document.querySelectorAll('h1,[role=heading][aria-level="1"]')]` filtré par « visible » ; compter.
- **Seuil** : 0 visible = écart. Aucune source normative ne rend le H1 obligatoire (HTML ne l'impose pas) : c'est une bonne pratique documentée par WAIH, non une exigence WCAG.
- **Gravité** : majeur (repère principal de la page pour lecteurs d'écran et pour l'orientation).
- **Faux positifs** : H1 présent mais image ou logo seul (`<h1><img alt>`) ; applications où le titre est dans un `[role=heading]` mal étiqueté ; H1 masqué en sr-only volontairement (compter comme présent mais noter).

### ERG-H1-UNIQUE
- **Règle** : un seul H1 visible par page.
- **Source** : WAIH, GOVUK. HTML5 autorise plusieurs H1 mais l'algorithme d'outline n'a jamais été implémenté par les navigateurs.
- **Mode** : mesuré (même requête).
- **Seuil** : > 1 H1 visible = écart. Source de la bonne pratique : conseil de WAIH, pas une norme.
- **Gravité** : mineur.
- **Faux positifs** : H1 de composant intégré (widget, modale ouverte), H1 dans `<article>` d'une liste d'articles complets.

### ERG-TITRES-ORDRE
- **Règle** : les niveaux de titres ne sautent pas de niveau vers le bas (h2 puis h4) et la page commence par h1 (ou h2 si h1 déjà hors flux).
- **Source** : WAIH ; WCAG technique G141 https://www.w3.org/WAI/WCAG22/Techniques/general/G141 ; WCAG 1.3.1 `info-and-relationships`.
- **Mode** : mesuré. Liste ordonnée des titres visibles dans l'ordre du DOM (`h1..h6`, `[role=heading]` + `aria-level`) ; pour chaque paire consécutive, `niveau(i+1) - niveau(i) <= 1`. Remonter de plusieurs niveaux est permis.
- **Seuil** : saut > 1 vers le bas = 1 écart par occurrence.
- **Gravité** : mineur.
- **Faux positifs** : composants réutilisés avec niveau figé (cartes en h3 dans une page sans h2) ; titres de pied de page (h4 « Liens utiles ») après un h2.

### ERG-TITRES-TAILLE
- **Règle** : la taille de police calculée des titres décroît avec le niveau (h1 > h2 > h3...) et le h1 est plus grand que le texte courant.
- **Source** : NN-VH (taille comme signal de hiérarchie) ; BS93 critère Guidage/Lisibilité.
- **Mode** : mesuré. Médiane de `getComputedStyle(h).fontSize` par niveau présent dans `main` ; vérifier médiane(h_n) > médiane(h_n+1) strictement, et médiane(h1) > taille de corps (ERG-TEXTE-CORPS).
- **Seuil** : égalité ou inversion = écart. Seuil logique, pas de valeur à sourcer.
- **Gravité** : mineur.
- **Faux positifs** : titres de carte stylés volontairement plus petits que le corps (rare) ; titres h1 d'un hero très stylisé en capitales/graisse plutôt qu'en taille (voir ERG-TITRES-POIDS) ; titres de niveau utilisés pour le style seul.

### ERG-TITRES-ECHELLE
- **Règle** : le rapport de taille entre niveaux successifs est suffisant pour être perçu (échelle modulaire minimale) et le h1 vaut au moins 1,5 fois le texte courant.
- **Source** : pas de norme. Observations : échelles modulaires usuelles de 1,125 (seconde majeure) à 1,618 (nombre d'or) ; MAT styles/typography et GOVUK styles/typography donnent des rapports titre/corps de l'ordre de 2 et plus (mémoire).
- **Mode** : mesuré. r(n) = médiane(taille h_n) / médiane(taille h_n+1) pour les niveaux consécutifs présents ; R = taille h1 / taille corps.
- **Seuil** : r >= 1,125 pour chaque paire ; R >= 1,5. **Sans source solide** : seuils proposés, déduits d'échelles publiées, à calibrer sur un corpus de sites.
- **Gravité** : conseil (le calibrage n'est pas normatif).
- **Faux positifs** : sites à hiérarchie portée par la graisse et la casse, compacts par choix (dashboards, outils métier) ; titres fluides `clamp()` mesurés à un seul viewport.

### ERG-TITRES-POIDS
- **Règle** : un titre se distingue du corps d'au moins une façon mesurable : taille >= 1,25 fois le corps, ou graisse supérieure d'au moins 200.
- **Source** : NN-VH (contraste de taille, graisse, couleur comme leviers) ; **seuils sans source solide**.
- **Mode** : mesuré. `fontSize` et `fontWeight` (convertir `bold` en 700) du titre vs médiane du corps.
- **Seuil** : ni rapport >= 1,25 ni delta de graisse >= 200 = écart.
- **Gravité** : mineur.
- **Faux positifs** : police variable à graisse intermédiaire ; titre distingué par la couleur ou une casse (majuscules) seule.

### ERG-ACTION-PRIMAIRE-UNIQUE
- **Règle** : une vue (viewport initial, ou chaque section distincte) contient une seule action primaire distincte.
- **Source** : GOVUK components/button (une seule action primaire par page, mémoire) ; MAT components/buttons (niveaux d'emphase) ; LUX Von Restorff, Hick.
- **Mode** : mesuré. Candidates : `button, a[href], [role=button], input[type=submit|button]` visibles dans le viewport. Action « primaire » = fond plein (`backgroundColor` alpha >= 0,9) non neutre (saturation HSL >= 0,35 ou égal à la couleur la plus fréquente des boutons pleins). Regrouper par signature (fond, couleur, rayon) puis par libellé normalisé. Compter les libellés distincts.
- **Seuil** : >= 2 libellés distincts = écart mineur ; >= 4 = majeur. Seuils **sans source solide** (GOV.UK parle d'une seule, mais le compte par libellé est notre convention).
- **Gravité** : mineur (dilue l'attention, ne bloque pas).
- **Faux positifs** : en-tête avec « Se connecter » plein + hero « Commencer » (deux rôles légitimes) ; grilles de tarifs (un bouton primaire par plan) ; listes de cartes répétant la même action ; bannière cookies.

### ERG-ACTION-DOMINANCE
- **Règle** : dans un groupe d'actions voisines, l'action primaire est plus visible que les secondaires (aire de cible >= secondaire et style plein contre contour ou texte).
- **Source** : MAT components/buttons ; GOVUK components/button (bouton secondaire à côté du primaire) ; LUX Fitts, Von Restorff.
- **Mode** : mesuré. Groupes = boutons dont les rects sont à <= 24 px les uns des autres sur la même ligne ou colonne. Dans un groupe de >= 2 : l'élément à fond plein doit avoir aire >= aire de chaque élément sans fond plein.
- **Seuil** : aire primaire < aire secondaire = écart ; deux fonds pleins de couleurs différentes sans hiérarchie = écart. Seuil logique.
- **Gravité** : mineur.
- **Faux positifs** : libellés courts (« Oui » plein contre « Annuler les modifications » en contour : l'aire est dominée par le texte).

### ERG-ACTION-PLI
- **Règle** : l'action primaire de la page d'atterrissage est visible sans défiler.
- **Source** : NN-FOLD (l'attention se concentre au-dessus du pli, ordre de grandeur de 57 % du temps de regard dans l'étude citée, mémoire).
- **Mode** : mesuré. `rect.top < innerHeight` et `rect.bottom <= innerHeight` pour au moins une action primaire détectée (voir ACTION-PRIMAIRE-UNIQUE), aux deux viewports.
- **Seuil** : aucune action primaire dans le viewport initial = écart. Seuil logique.
- **Gravité** : conseil (dépend du type de page ; un long formulaire n'a pas d'action primaire au pli).
- **Faux positifs** : pages de contenu (articles), pages de formulaire long, applications où la primaire est dans une barre sticky ou flottante (la compter si `position: fixed` visible).

### ERG-ACTION-OCCULTEE
- **Règle** : une action visible est atteignable : l'élément au point central de son rect est lui-même ou un descendant.
- **Source** : BS93 Contrôle explicite ; WCAG 2.4.11 Focus Not Obscured (esprit, niveau AA en 2.2).
- **Mode** : mesuré. Pour chaque bouton ou lien visible dans le viewport : `document.elementFromPoint(cx, cy)`, test `el.contains(hit) || hit.contains(el)`. Faire le test aux deux viewports.
- **Seuil** : hit externe sur une action primaire = écart.
- **Gravité** : bloquant si c'est une action primaire ou le seul accès à une fonction (bannière ou overlay qui la couvre) ; majeur sinon.
- **Faux positifs** : survol/tooltip actif ; éléments en `pointer-events: none` volontaire ; carrousels hors champ (filtrer ceux hors viewport) ; cookies : la bannière est alors la cause, la citer.

### ERG-TEXTE-CORPS
- **Règle** : la taille médiane du texte courant est >= 16 px (desktop et mobile).
- **Source** : DSFR fondamentaux/typographie (corps 1rem = 16 px, mémoire) ; GOVUK styles/typography (19 px desktop, 16 px mobile, mémoire) ; MAT styles/typography (body large 16) ; HIG typography (17 pt par défaut). Aucune norme W3C n'impose de taille minimale.
- **Mode** : mesuré. Médiane pondérée par caractères de `fontSize` sur le texte courant (convention §2), à chaque viewport.
- **Seuil** : < 16 px = mineur ; < 14 px = majeur. Le plancher de 14 est **sans source solide** (jugement de gravité).
- **Gravité** : mineur / majeur selon seuil.
- **Faux positifs** : `html { font-size: 62.5% }` avec rem (la valeur calculée en px règle la question) ; applications denses (tableaux de données à 14 px) ; texte principal rendu en canvas ou image (non mesurable).

### ERG-TEXTE-MIN
- **Règle** : au plus 5 % des caractères visibles sont en dessous de 12 px.
- **Source** : ancien audit Lighthouse « font sizes legible » (seuil 12 px, 60 % du texte, mémoire, audit retiré dans les versions récentes) ; **seuil de 5 % sans source solide**.
- **Mode** : mesuré. Part des caractères dont `fontSize < 12` / total, à 390 px de large.
- **Seuil** : > 5 % = écart ; texte < 12 px sur un contrôle interactif = écart quel que soit le volume.
- **Gravité** : mineur.
- **Faux positifs** : mentions légales, légendes, badges de 11 px conventionnels ; texte transformé par `zoom` ou `transform: scale` (la taille calculée ne reflète pas le rendu : utiliser le rect de la ligne, hauteur de ligne / interlignage pour estimer).

### ERG-TEXTE-LIGNE-LONGUEUR
- **Règle** : les paragraphes de plus de 2 lignes contiennent au plus 80 caractères par ligne.
- **Source** : WCAG 1.4.8 `visual-presentation` (<= 80 caractères, niveau AAA) ; BAY-LINE (50 à 75 caractères) ; Bringhurst, Elements of Typographic Style (45 à 75, source papier).
- **Mode** : mesuré. Pour chaque `p` visible avec >= 300 caractères : `Range` par nœud texte, `getClientRects()`, regrouper les rects par `top` arrondi pour compter les lignes ; caractères par ligne = longueur / lignes.
- **Seuil** : médiane > 80 = mineur ; > 100 = majeur ; plage idéale 45-75 (conseil). Les valeurs 100 et 45-75 : la plage vient de BAY-LINE et de la littérature typographique, 100 est **sans source solide**.
- **Gravité** : mineur.
- **Faux positifs** : colonnes multiples CSS (compter par colonne), texte centré court, tableaux, blocs `pre`, langues CJK (WCAG : 40 caractères), mobile étroit (la borne basse ne s'applique pas).

### ERG-TEXTE-INTERLIGNE
- **Règle** : l'interlignage du texte courant est >= 1,3 fois la taille de police (recommandé 1,5).
- **Source** : WCAG 1.4.8 (>= 1,5, AAA) ; GOVUK styles/typography (interlignage voisin de 1,3, mémoire) ; DSFR (24 px sur 16 px = 1,5, mémoire). WCAG 1.4.12 `text-spacing` ne fixe pas un minimum, il exige que le contenu survive à un interlignage forcé de 1,5.
- **Mode** : mesuré. Pour chaque paragraphe : `lineHeight` calculé en px (si `normal`, déduire de l'écart entre `top` de deux rects de ligne consécutifs) / `fontSize`.
- **Seuil** : < 1,3 = mineur ; >= 1,5 conforme au niveau AAA ; entre les deux = pas d'écart.
- **Gravité** : mineur.
- **Faux positifs** : titres (interlignage serré légitime, exclure `h1-h6`) ; texte de police à grande hauteur x ; une seule ligne.

### ERG-TEXTE-JUSTIFIE
- **Règle** : pas de paragraphe long justifié ou centré.
- **Source** : WCAG 1.4.8 (pas de justification, AAA) ; BS93 Lisibilité.
- **Mode** : mesuré. `textAlign` calculé `justify` sur `p` de >= 3 lignes ; ou `center` sur `p` de >= 4 lignes.
- **Seuil** : toute occurrence = écart.
- **Gravité** : mineur.
- **Faux positifs** : `justify` avec `hyphens: auto` bien réglé ; citations centrées courtes ; hero centré (exclure < 4 lignes).

### ERG-ZOOM-BLOQUE
- **Règle** : la page ne bloque pas le zoom utilisateur.
- **Source** : WCAG 1.4.4 `resize-text` ; Lighthouse audit `meta-viewport`.
- **Mode** : mesuré. `meta[name=viewport]` : `content` contenant `user-scalable=no` ou `maximum-scale` < 2.
- **Seuil** : présence = écart (l'échelle >= 200 % vient de WCAG 1.4.4).
- **Gravité** : majeur (exclut les malvoyants).
- **Faux positifs** : aucun connu côté règle ; navigateurs récents ignorent parfois le blocage, mais la balise reste fautive.

### ERG-REFLOW
- **Règle** : à 320 px de large, pas de défilement horizontal du contenu principal.
- **Source** : WCAG 1.4.10 `reflow` (320 px CSS).
- **Mode** : mesuré. Viewport 320x640 ; `document.scrollingElement.scrollWidth > clientWidth + 1`.
- **Seuil** : débordement > 1 px = écart. Lister les 5 éléments les plus larges (`rect.right` max).
- **Gravité** : majeur.
- **Faux positifs** : tableaux, cartes, éditeurs de code, cartographie (exceptions WCAG pour contenus à deux dimensions) ; débordement dû à un élément `position: fixed` hors flux.

---

## 5. Formulaires

Portée : `form` visibles, plus ensembles de champs hors `<form>` (applications SPA) : tout `input, select, textarea` visible, hors `type=hidden|submit|button|image|reset`.

### ERG-FRM-NOM-ACCESSIBLE
- **Règle** : chaque champ a un nom accessible.
- **Source** : WCAG 3.3.2 `labels-or-instructions`, 1.3.1, 4.1.2 `name-role-value` ; BS93 Guidage/Incitation.
- **Mode** : mesuré. `el.labels.length > 0` (éléments `label` associés, y compris englobants) ou `aria-labelledby` pointant vers un texte non vide, ou `aria-label` non vide, ou `title`.
- **Seuil** : aucun nom = écart.
- **Gravité** : majeur.
- **Faux positifs** : champs honeypot masqués (filtrés par « visible ») ; champs injectés par un iframe tiers (paiement) : `non mesurable` ; widgets maison avec `role=combobox` dont le nom est sur le conteneur.

### ERG-FRM-LIBELLE-VISIBLE
- **Règle** : chaque champ a un libellé visible et persistant, pas seulement un `aria-label` ou un placeholder.
- **Source** : NN-PH ; WCAG 2.5.3 `label-in-name`, 3.3.2 ; NH H6 ; GOVUK components/text-input.
- **Mode** : mesuré. Le champ possède un `label` (via `labels`) dont le texte est non vide ET visible (convention §2, pas sr-only), ou un `aria-labelledby` vers un élément visible.
- **Seuil** : aucun libellé visible = écart.
- **Gravité** : majeur pour formulaires de >= 2 champs ; mineur pour un champ de recherche seul (convention établie).
- **Faux positifs** : champ de recherche avec bouton loupe ; case à cocher seule dont le texte est dans le `label` englobant (compte comme libellé) ; libellés flottants Material (voir POSITION).

### ERG-FRM-PLACEHOLDER
- **Règle** : le placeholder ne remplace pas le libellé.
- **Source** : NN-PH ; BS93 Guidage.
- **Mode** : mesuré. Champ avec attribut `placeholder` non vide ET sans libellé visible (résultat de ERG-FRM-LIBELLE-VISIBLE négatif).
- **Seuil** : occurrence = écart.
- **Gravité** : majeur (le texte disparaît à la saisie, charge de mémoire).
- **Faux positifs** : recherche à loupe ; champs « libellé flottant » où le placeholder sert de libellé qui remonte (détection : un élément texte de même contenu que le placeholder devient `label` au focus : mesurer aussi sans focus, noter `libellé flottant`).

### ERG-FRM-LIBELLE-POSITION
- **Règle** : le libellé de champ texte est placé au-dessus du champ, aligné à gauche.
- **Source** : NN-FORM (libellés au-dessus) ; GOVUK components/text-input (libellé au-dessus) ; LUX Jakob ; Penzo 2006 (suivi oculaire, UXmatters, URL non vérifiée).
- **Mode** : mesuré. Pour `input[type=text|email|tel|password|search|url|number], textarea, select` : rect du libellé associé. « Au-dessus » : `label.bottom <= field.top + 4` et `|label.left - field.left| <= 8`. Sinon classer : `gauche`, `flottant` (le libellé recouvre le champ), `autre`.
- **Seuil** : tout champ texte hors « au-dessus » = écart ; pour `checkbox` et `radio`, la bonne position est à droite de la case (pas d'écart). Le tolérance de 4 et 8 px est **sans source solide**.
- **Gravité** : mineur (préférence documentée, pas une barrière).
- **Faux positifs** : formulaires de paramètres desktop à libellé à gauche (grille de deux colonnes, usage reconnu) ; libellés flottants Material (conformes à un design system documenté, noter `flottant`, ne pas compter si cohérent) ; recherche en ligne.

### ERG-FRM-OBLIGATOIRE
- **Règle** : les champs obligatoires (ou facultatifs) sont signalés visiblement ; la convention est dite au début du formulaire.
- **Source** : WCAG 3.3.2 ; GOVUK patterns/question-pages (marquer les champs facultatifs, mémoire) ; DSFR composants formulaire (astérisque et mention « Sauf mention contraire, tous les champs sont obligatoires », mémoire).
- **Mode** : mesuré. Si au moins un champ du formulaire a `required` ou `aria-required=true` : le libellé contient un marqueur (`*`, « obligatoire », « required ») ou le formulaire contient une mention de convention (regex FR/EN : `obligatoire|required|facultatif|optional`).
- **Seuil** : champ `required` sans aucun marqueur ni mention de formulaire = écart.
- **Gravité** : mineur (majeur si erreur bloquante à la soumission, non observable).
- **Faux positifs** : formulaire à un seul champ (inutile) ; validation JS sans attribut `required` (invisible au script : `non mesurable`) ; `*` en CSS `::after` (lire `getComputedStyle(label,'::after').content`).

### ERG-FRM-TYPE-AUTOCOMPLETE
- **Règle** : les champs de données personnelles courantes utilisent le bon `type`, `inputmode` et `autocomplete`.
- **Source** : WCAG 1.3.5 `identify-input-purpose` (AA) ; NH H5, H7 ; BS93 Protection contre les erreurs, Flexibilité.
- **Mode** : mesuré. Détection du but par lexique sur libellé, `name`, `id` (e-mail, téléphone, prénom, nom, adresse, code postal, date de naissance, carte) ; vérifier : e-mail : `type=email` ; téléphone : `type=tel` ; présence d'un `autocomplete` valide (jetons du standard HTML).
- **Seuil** : champ identifiable sans `autocomplete` valide = écart mineur ; `type=text` pour un e-mail ou un téléphone = écart mineur.
- **Gravité** : mineur.
- **Faux positifs** : champs sur l'identité d'un tiers (WCAG 1.3.5 vise l'utilisateur lui-même) ; fausses détections lexicales (« nom du produit »).

### ERG-FRM-MOBILE-16
- **Règle** : sur mobile, la taille de police des champs de saisie est >= 16 px.
- **Source** : comportement de iOS Safari qui zoome au focus sous 16 px (largement documenté, pas de source primaire stable) ; HIG typography.
- **Mode** : mesuré. À 390 px : `fontSize` calculé des `input, select, textarea`.
- **Seuil** : < 16 px = écart. **Source primaire faible**.
- **Gravité** : mineur.
- **Faux positifs** : sites qui compensent avec `maximum-scale=1` (autre écart : ERG-ZOOM-BLOQUE) ; champs de type `checkbox/radio`.

### ERG-FRM-ERREUR-STRUCTURE
- **Règle** : une erreur affichée est identifiée en texte, liée au champ (`aria-describedby` ou `aria-errormessage`), le champ porte `aria-invalid=true`, et la page annonce l'erreur (`role=alert`, `aria-live`, ou résumé d'erreurs).
- **Source** : WCAG 3.3.1 `error-identification`, 4.1.3 `status-messages` ; GOVUK components/error-message ; NN-ERR ; BS93 Gestion des erreurs.
- **Mode** : mesuré, **conditionnel**. S'applique uniquement si, au chargement, un champ a `aria-invalid=true` ou si `:invalid` visible avec message. Aucune soumission n'est provoquée en production : sinon verdict `non observé`.
- **Seuil** : message absent, non lié, ou sans annonce = écart.
- **Gravité** : majeur.
- **Faux positifs** : `:invalid` natif des champs vides au chargement (n'est pas une erreur affichée : exiger la présence d'un message visible) ; messages de bibliothèque de validation avec `aria-describedby` dynamique.

### ERG-FRM-GROUPES
- **Règle** : les groupes de cases à cocher ou de boutons radio sont dans un `fieldset` avec `legend` (ou `role=group|radiogroup` nommé).
- **Source** : WCAG 1.3.1, technique H71 https://www.w3.org/WAI/WCAG22/Techniques/html/H71 ; LUX proximité ; BS93 Groupement par la localisation.
- **Mode** : mesuré. Grouper `input[type=radio]` par `name` (>= 2) et `input[type=checkbox]` par ancêtre commun proche (>= 3 voisines) ; chercher `closest('fieldset')` avec `legend` non vide, ou `closest('[role=group],[role=radiogroup]')` avec nom.
- **Seuil** : radios sans groupe nommé = écart majeur ; cases sans groupe = mineur.
- **Gravité** : majeur pour radios, mineur pour cases (l'absence prive le groupe de sa question).
- **Faux positifs** : cases indépendantes (consentements séparés) ; radios stylés en onglets (`role=tablist`).

### ERG-FRM-NB-CHAMPS
- **Règle** : un formulaire visible compte au plus 8 champs sans regroupement en sections ; au-delà, des sections titrées existent.
- **Source** : BAY-FIELDS (moyenne de 11,3 champs en checkout, réductible à 8 environ, mémoire) ; LUX Hick et Miller (en appui du regroupement, non comme plafond).
- **Mode** : mesuré. Compter les champs visibles par formulaire ; chercher `fieldset` ou titres internes.
- **Seuil** : > 8 champs en un seul bloc non sectionné = écart. 8 est **sans source solide** comme seuil universel (valeur issue de l'étude de checkout).
- **Gravité** : conseil.
- **Faux positifs** : formulaires métier légitimement longs (déclaration, profil), formulaires en étapes (compter par étape).

### ERG-FRM-PROXIMITE
- **Règle** : l'écart libellé-champ est inférieur à l'écart entre un champ et le libellé suivant.
- **Source** : LUX proximité (Gestalt) ; NN-FORM.
- **Mode** : mesuré. Pour les champs consécutifs d'une même colonne : `intra = field.top - label.bottom` ; `inter = nextLabel.top - field.bottom`.
- **Seuil** : `intra >= inter` = écart ; la médiane est utilisée par formulaire. Recommandation `inter >= 1,5 x intra` **sans source solide**.
- **Gravité** : mineur.
- **Faux positifs** : messages d'aide ou d'erreur placés entre le champ et le libellé suivant (les compter dans `field`).

### ERG-FRM-SOUMISSION
- **Règle** : un formulaire possède un bouton d'envoi explicite, au libellé non générique.
- **Source** : BS93 Contrôle explicite ; GOVUK components/button (libellés d'action précis, mémoire) ; NH H3, H4.
- **Mode** : mesuré. `form.querySelector('[type=submit], button:not([type=button])')` visible ; libellé contre liste générique FR/EN : `envoyer|valider|ok|submit|go|soumettre`.
- **Seuil** : aucun bouton d'envoi = mineur ; libellé générique = conseil.
- **Gravité** : mineur.
- **Faux positifs** : recherche à entrée seule ; formulaires JS sans `form` ; « Envoyer » est parfois le bon verbe (contexte message).

---

## 6. Navigation et cohérence

### ERG-NAV-ACTIF
- **Règle** : dans la navigation principale, le lien de la page courante est marqué (`aria-current`) et visuellement distinct des autres.
- **Source** : NH H1, H6 ; BS93 Retour d'information ; WCAG 2.4.8 `location` (AAA), 1.4.1 `use-of-color` ; NN/g, Navigation: You Are Here (URL non vérifiée) ; GOVUK, DSFR.
- **Mode** : mesuré. Pour `nav a, [role=navigation] a` (nav principale = celle de l'en-tête, sinon la plus grande) : lien dont `new URL(href).pathname` normalisé (sans `/` final) égale celui de `location` ; propriété `aria-current`. Comparer ses styles calculés à ceux de ses frères : `color`, `fontWeight`, `backgroundColor`, `borderBottomWidth`, `textDecorationLine`. Distinct si >= 1 propriété diffère ; si seule la couleur diffère, le rapport de contraste entre les deux couleurs doit être >= 3:1 (WCAG 1.4.1, technique G183).
- **Seuil** : navigation de >= 4 liens sans aucun lien actif distinct = écart majeur ; actif non lié à `aria-current` = mineur ; couleur seule < 3:1 = mineur.
- **Gravité** : majeur / mineur selon cas.
- **Faux positifs** : page enfant (le parent de section doit être marqué : comparer par préfixe de chemin) ; SPA en `#hash` ; page d'accueil sans lien actif ; menu de pages de niveau profond sans entrée.

### ERG-NAV-FIL-ARIANE
- **Règle** : une page de profondeur >= 3 niveaux dans une hiérarchie de contenu a un fil d'Ariane, dont le dernier élément est la page courante.
- **Source** : NN-BC ; GOVUK components/breadcrumbs ; DSFR composant fil d'Ariane ; WAI-ARIA APG Breadcrumb https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/ .
- **Mode** : mesuré. Profondeur = nombre de segments de chemin non vides. Fil d'Ariane = `nav[aria-label~=/ariane|breadcrumb/i]`, ou liste `ol` dans `nav`, ou JSON-LD `BreadcrumbList`. Dernier élément : `aria-current=page` ou texte égal au `h1`.
- **Seuil** : segments >= 3 sans fil = écart. Le seuil 3 est **sans source solide** (NN/g le recommande pour les sites à hiérarchie profonde sans nombre).
- **Gravité** : conseil (mineur pour sites de contenu de >= 100 pages).
- **Faux positifs** : applications (tableaux de bord, URL à identifiants), sites à navigation plate, URLs à segments de langue (`/fr/...`) : retirer le segment de langue.

### ERG-NAV-NB-ENTREES
- **Règle** : la navigation de premier niveau reste restreinte (alerte au-delà de 9 entrées visibles).
- **Source** : LUX Hick et Miller ; les deux lois ne fixent pas de plafond de navigation (le « 7 plus ou moins 2 » concerne la mémoire de travail, non les menus).
- **Mode** : mesuré. Compter les `a` de premier niveau dans la nav d'en-tête (hors logo, hors boutons CTA, hors liens utilitaires langue/compte), desktop.
- **Seuil** : > 9 = alerte. **Sans source solide**.
- **Gravité** : conseil.
- **Faux positifs** : méga-menus où les entrées sont des catégories organisées ; sites e-commerce.

### ERG-NAV-ACCUEIL
- **Règle** : le logo ou nom du site dans l'en-tête mène à l'accueil et se trouve dans la moitié gauche (écritures de gauche à droite).
- **Source** : LUX Jakob ; NN/g, Jakob's Law (vidéo, URL non vérifiée) ; NH H4.
- **Mode** : mesuré. Premier `a` de `header` contenant `img, svg` ou texte de la marque, avec `href` normalisé = origine + `/` (ou `/fr/` etc.) ; `rect.left + rect.width/2 < innerWidth/2`.
- **Seuil** : lien non vers l'accueil ou logo non cliquable = mineur. Position gauche : conseil.
- **Gravité** : mineur.
- **Faux positifs** : sites centrés (logo au centre, convention de marque) ; interfaces RTL (inverser) ; pages d'accueil (le logo peut être non cliquable).

### ERG-NAV-LIEN-DISTINCT
- **Règle** : les liens dans un texte se distinguent du texte autour autrement que par la couleur seule.
- **Source** : WCAG 1.4.1 `use-of-color`, technique G183 (contraste >= 3:1 avec le texte environnant, plus un indice au survol ou focus) ; LUX Similarité.
- **Mode** : mesuré. `a` à l'intérieur de `p, li` : `textDecorationLine` contient `underline` OU rapport de contraste de `color` du lien contre `color` du parent >= 3:1 ET indicateur de survol (hors portée : noter).
- **Seuil** : ni soulignement ni contraste >= 3:1 = écart.
- **Gravité** : mineur.
- **Faux positifs** : liens de navigation (menus, listes de liens : hors paragraphe) ; liens en gras sans soulignement dont le contraste vient de la graisse seule.

### ERG-NAV-RECHERCHE
- **Règle** : un site de plus de 20 pages internes distinctes offre une recherche.
- **Source** : NH H7 ; WCAG 2.4.5 `multiple-ways` (AA, au moins deux moyens de trouver une page) https://www.w3.org/WAI/WCAG22/Understanding/multiple-ways.html .
- **Mode** : mesuré. `[role=search], input[type=search], form[action*=search]` visibles dans l'en-tête ou la page ; nombre de pages internes via sitemap ou liens de l'exploration.
- **Seuil** : >= 20 pages sans recherche ni plan du site = écart. Le seuil 20 est **sans source solide** (WCAG demande « plusieurs moyens », sans nombre).
- **Gravité** : conseil.
- **Faux positifs** : sites à navigation exhaustive (WCAG est satisfait par un plan du site ou une navigation + index) ; recherche dans une icône à ouverture (la détecter via `aria-label`).

### ERG-NAV-AIDE
- **Règle** : un accès à l'aide ou au contact existe dans l'en-tête ou le pied de page.
- **Source** : NH H10 ; WCAG 3.2.6 `consistent-help` (A en 2.2).
- **Mode** : mesuré. Lien dont le texte ou l'`href` correspond à `aide|help|faq|contact|support|assistance`.
- **Seuil** : aucun = écart.
- **Gravité** : conseil (mineur sur applications transactionnelles).
- **Faux positifs** : aide fournie par un widget de chat chargé tardivement ; sites vitrines minimaux.

### ERG-CIBLE-TAILLE
- **Règle** : les cibles interactives font au moins 24x24 px CSS ; les actions principales sur mobile au moins 44x44.
- **Source** : WCAG 2.5.8 `target-size-minimum` (24 px, AA, 2.2) ; WCAG 2.5.5 `target-size-enhanced` (44 px, AAA) ; HIG (44x44 pt) ; MAT accessibility (48 dp) ; LUX Fitts.
- **Mode** : mesuré. Pour `a[href], button, input, select, [role=button|link|tab|menuitem|checkbox|radio]` visibles : `rect.width/height`. Exceptions WCAG : cible inline dans un texte ; cible dont le cercle de 24 px de diamètre, centré sur son rect, ne recoupe aucune autre cible (exception d'espacement) ; contrôle natif non stylé.
- **Seuil** : < 24 px sans exception = majeur ; primaire mobile < 44 px = mineur. Écartement entre cibles adjacentes >= 8 px (MAT, mémoire) : écart mineur.
- **Gravité** : majeur / mineur selon seuil.
- **Faux positifs** : zone cliquable plus grande que l'élément (`::before` étendu, parent cliquable) : tester `elementFromPoint` aux coins d'une zone de 44 px ; liens inline ; icônes dont le `label` englobant est plus grand.

---

## 7. États, contrôle, signifiance, densité

### ERG-ETAT-CHARGEMENT
- **Règle** : si un contenu met plus d'une seconde à apparaître après une action en lecture, un indicateur d'attente est visible ; au-delà de 10 s, un indicateur de progression.
- **Source** : NN-RT (0,1 s, 1 s, 10 s) ; NH H1 ; BS93 Retour d'information immédiat.
- **Mode** : mesuré. Réseau émulé à profil fixe (CDP `Network.emulateNetworkConditions`, par exemple 1,6 Mbit/s descendant, 150 ms de latence, à figer dans le plugin) ; actions en lecture seule seulement (pagination, onglets, filtres, navigation) ; `MutationObserver` et `performance.now()` pour mesurer le délai jusqu'au premier changement de contenu. Indicateur = `[aria-busy=true]`, `[role=progressbar|status]`, élément dont `animationName != none` et de taille >= 12 px, ou « squelette » (blocs gris animés).
- **Seuil** : > 1000 ms sans indicateur = mineur ; > 10 000 ms sans indicateur de progression = majeur. Seuils de NN-RT.
- **Gravité** : mineur / majeur.
- **Faux positifs** : interfaces optimistes ; chargement incrémental à contenu partiel (déjà du retour d'information) ; indicateur animé par GIF ou canvas (non détectable par `animationName`).

### ERG-ETAT-STABILITE
- **Règle** : la mise en page ne bouge pas pendant le chargement (CLS).
- **Source** : CLS (web.dev) : bon <= 0,1 ; à améliorer <= 0,25 ; mauvais > 0,25.
- **Mode** : mesuré. `PerformanceObserver({type:'layout-shift', buffered:true})` jusqu'à 5 s après `load` ; sommer `value` hors `hadRecentInput`. Utiliser la définition en fenêtre de session de web.dev.
- **Seuil** : > 0,1 = mineur ; > 0,25 = majeur.
- **Gravité** : mineur / majeur.
- **Faux positifs** : bannières cookies injectées tard ; publicités ; instabilité propre à l'environnement de test (variance entre lancements : faire 3 lancements, retenir la médiane).

### ERG-ETAT-404
- **Règle** : une URL inexistante renvoie le statut 404, avec une page qui explique et propose un chemin (lien d'accueil, recherche, ou navigation).
- **Source** : NN-404 ; GOVUK patterns (page not found, mémoire) ; NH H9.
- **Mode** : mesuré. Un `fetch` en lecture sur un chemin fixe et improbable `/__audit-404-ux` : statut ; si le statut est 200, page « soft 404 ». Sur la page rendue : un `h1`, un lien vers l'accueil, la même en-tête.
- **Seuil** : statut != 404 = mineur ; page sans lien de sortie = mineur.
- **Gravité** : mineur.
- **Faux positifs** : SPA qui renvoie toujours 200 et gère la route côté client (alors juger la page rendue, noter `SPA`) ; protections anti-bot qui renvoient 403.
- **Précaution** : la requête génère une ligne de journal chez le propriétaire ; l'annoncer à l'utilisateur.

### ERG-ETAT-DESTRUCTIF-IDENT
- **Règle** : une action destructrice identifiée n'est ni stylée comme l'action primaire ni collée à elle.
- **Source** : LUX Fitts ; NN-CONF ; NH H5 ; MAT components/buttons.
- **Mode** : mesuré. Contrôles dont le libellé correspond à `supprimer|effacer|retirer|delete|remove|annuler l'abonnement|résilier|clôturer` ; styles : fond plein de la couleur de l'action primaire = écart ; distance (bord à bord) à l'action primaire du même groupe < 8 px = écart. On ne clique pas.
- **Seuil** : 8 px = valeur d'espacement de MAT et WCAG 2.5.8 (24 px de cercle) ; **sans source solide** pour ce cas précis.
- **Gravité** : mineur.
- **Faux positifs** : bouton « Supprimer » rouge à droite de liste (hors groupe d'action primaire) ; « Retirer du panier » (réversible, peu grave).

### ERG-CTRL-AUTOPLAY
- **Règle** : tout contenu qui bouge, défile ou clignote plus de 5 s peut être mis en pause.
- **Source** : WCAG 2.2.2 `pause-stop-hide` (A) ; BS93 Contrôle utilisateur.
- **Mode** : mesuré. `video[autoplay]` non muet ou sans `controls` ; carrousels (`.swiper, .slick, .carousel, [aria-roledescription=carousel]`) sans bouton dont le nom contient `pause|stop|arrêter`; animations CSS infinies (`animationIterationCount: infinite`) sur éléments > 100x100 px. Ce contrôle ne désactive pas les animations (exception à §2).
- **Seuil** : > 5 s de mouvement sans contrôle = écart (WCAG).
- **Gravité** : mineur (majeur si vidéo avec son).
- **Faux positifs** : spinner de chargement (mouvement essentiel, exempté par WCAG) ; animations décoratives très petites ; vidéo muette courte < 5 s.

### ERG-CTRL-OVERLAY
- **Règle** : au chargement, les éléments flottants (bandeaux, modales, interstitiels) recouvrent une part limitée du viewport.
- **Source** : GOOG-INT (interstitiels qui cachent le contenu principal mal vus) ; BS93 Contrôle utilisateur ; NH H3.
- **Mode** : mesuré. Éléments `position: fixed|sticky` visibles : aire de leur rect / aire du viewport, union non cumulée par pixel ; mobile et desktop.
- **Seuil** : > 30 % = mineur ; > 50 % = majeur. **Sans source solide** (Google décrit le principe sans pourcentage).
- **Gravité** : mineur / majeur.
- **Faux positifs** : bannière cookies obligatoire (les compter mais noter la cause réglementaire) ; en-tête sticky haut de page.

### ERG-SIGN-ICONE-NOM
- **Règle** : un contrôle réduit à une icône a un nom accessible.
- **Source** : WCAG 4.1.2 ; NN-ICON ; BS93 Signifiance des codes.
- **Mode** : mesuré. Boutons ou liens visibles dont le texte visible est vide (ou seulement `svg`, `img`, `i`, `span[class*=icon]`) : accessible name via `aria-label`, `aria-labelledby`, `title`, `alt` de l'image enfant.
- **Seuil** : aucun nom = écart.
- **Gravité** : majeur.
- **Faux positifs** : icônes décoratives dans un lien qui contient déjà du texte (non applicable) ; `svg` avec `<title>` interne (compter).

### ERG-SIGN-LANG
- **Règle** : `html[lang]` est présent et cohérent avec la langue du contenu ; les libellés d'interface sont dans une seule langue.
- **Source** : WCAG 3.1.1 `language-of-page` ; NH H2 ; BS93 Compatibilité et Signifiance.
- **Mode** : mesuré. `document.documentElement.lang` ; détection de langue des libellés (boutons, nav, titres) par listes de mots vides FR et EN : part de mots d'une autre langue.
- **Seuil** : `lang` absent = majeur ; `lang` contredit le contenu = mineur ; > 20 % des libellés d'interface dans une autre langue = mineur. Le 20 % est **sans source solide**.
- **Gravité** : majeur / mineur.
- **Faux positifs** : termes techniques anglais usuels (« Dashboard », « Newsletter »), marques ; sites multilingues volontairement.

### ERG-SIGN-LIEN-INTITULE
- **Règle** : l'intitulé d'un lien dit où il mène ; deux liens de même intitulé ne vont pas à des destinations différentes.
- **Source** : WCAG 2.4.4 `link-purpose-in-context` ; GOVUK (éviter « cliquez ici », mémoire) ; BS93 Signifiance.
- **Mode** : mesuré. Texte de lien (ou `aria-label`) contre liste générique `cliquez ici|en savoir plus|lire la suite|voir plus|ici|more|read more|click here` ; groupes de liens de même texte normalisé avec `href` distincts.
- **Seuil** : intitulé générique sans nom accessible spécifique (`aria-label`, `aria-labelledby` sur le titre) = écart ; doublon vers cibles différentes = écart.
- **Gravité** : mineur.
- **Faux positifs** : « En savoir plus » dans une carte dont le titre est lié par `aria-labelledby` ; liens vers un même `href`.

### ERG-GRILLE-ESPACEMENT
- **Règle** : les marges, paddings et gaps suivent une échelle de base (multiples de 4 px).
- **Source** : MAT foundations/layout (base 4 dp et 8 dp, mémoire) ; DSFR fondamentaux/espacement (pas de 8 px, mémoire) ; BS93 Homogénéité.
- **Mode** : mesuré. Pour les éléments visibles de `main` : valeurs en px non nulles de `margin-*`, `padding-*`, `row-gap`, `column-gap` (hors `auto`). Part de valeurs `v % 4 === 0` (tolérance 0,5 px) ; relever aussi le nombre de valeurs distinctes.
- **Seuil** : part < 75 % = mineur. **Sans source solide** pour 75 % (valeur proposée, à calibrer).
- **Gravité** : mineur / conseil.
- **Faux positifs** : marges calculées (`%`, `clamp`, `auto` centré) ; unités rem avec racine non standard ; composants tiers (iframe, widgets) ; bordures incluses dans les rects.

### ERG-ALIGN-PRESQUE
- **Règle** : deux éléments voisins empilés ne sont pas décalés de quelques pixels (désalignement « presque égal »).
- **Source** : LUX proximité et similarité (Gestalt, continuité) ; **seuil sans source solide**.
- **Mode** : mesuré. Dans un même conteneur, pour les enfants de bloc visibles empilés, relever `rect.left`. Écart = paire dont 1 < |Δ| <= 4 px alors que le conteneur n'est pas en `text-align:center`. Idem pour `rect.top` de cartes sur une même ligne (|Δ| entre 2 et 4 px).
- **Seuil** : 1 < |Δ| <= 4 px = écart (tolérance d'arrondi de 1 px).
- **Gravité** : mineur.
- **Faux positifs** : alignement optique voulu (icônes), indentation de listes ; polices dont l'approche est inégale ; éléments en `transform`.

### ERG-GRILLE-REGULARITE
- **Règle** : les éléments répétés d'une même rangée (cartes, colonnes) ont même largeur et même gouttière.
- **Source** : MAT foundations/layout (grille de colonnes) ; LUX proximité ; BS93 Homogénéité.
- **Mode** : mesuré. Pour des fratries d'au moins 3 enfants visibles de même classe CSS sur la même ligne : écart-type de `rect.width` et de la gouttière (`next.left - prev.right`).
- **Seuil** : largeurs ou gouttières qui diffèrent de plus de 1 px entre éléments de même classe = écart.
- **Gravité** : mineur.
- **Faux positifs** : dernière ligne incomplète en `flex-wrap` ; mises en page maçonnerie (`columns`) ; largeurs intentionnellement distinctes (1/3 et 2/3 : filtrer par classe).

### ERG-PROX-TITRE
- **Règle** : un titre est plus proche du contenu qui le suit que de celui qui le précède.
- **Source** : LUX proximité (Gestalt) ; **ratio sans source solide**.
- **Mode** : mesuré. Pour chaque `h2-h4` : `above = h.top - previous.bottom` (frère ou section précédente visible) ; `below = next.top - h.bottom`.
- **Seuil** : `above <= below` = écart ; recommandation `above >= 1,5 x below` (conseil).
- **Gravité** : mineur.
- **Faux positifs** : titre en tête de section (aucun frère précédent : ignorer) ; sections séparées par des filets ou fonds de couleur différents ; titres de carte.

---

## 8. Déduit (comparaison entre écrans)

Protocole : explorer l'échantillon de pages (§2) puis classer chaque page dans un gabarit : même `main` structurel (suite de rôles de landmarks et nombre de `h2`) ; comparer au moins 3 pages du même gabarit, et l'en-tête au sein de tout le site hors pages « en tunnel » (connexion, paiement).

### ERG-NAV-PROFONDEUR
- **Règle** : toute page clé est atteignable en au plus 4 clics depuis l'accueil.
- **Source** : la « règle des 3 clics » est un mythe documenté (UIE-3CLICK) ; aucune étude ne valide un seuil. Le critère s'appuie sur BS93 Brièveté (actions minimales).
- **Mode** : déduit. Exploration en largeur depuis `/` en suivant les liens de la navigation et du contenu ; profondeur minimale de chaque page du plan du site ; les « pages clés » = liens de la nav principale et du pied de page.
- **Seuil** : profondeur > 4 = alerte. **Sans source solide**.
- **Gravité** : conseil.
- **Faux positifs** : sites à catalogues immenses (profondeur inévitable) ; navigation par recherche ; liens de contenu à `href` JS non détectés.

### ERG-COH-ENTETE
- **Règle** : l'en-tête est identique d'une page à l'autre : mêmes entrées dans le même ordre, mêmes libellés, même position du logo.
- **Source** : WCAG 3.2.3 `consistent-navigation` ; NH H4 ; BS93 Homogénéité.
- **Mode** : déduit. Pour chaque page : suite ordonnée `(texte normalisé, href normalisé)` des liens de `header` ; rects du logo et de l'en-tête. Comparer à la page de référence (l'accueil) ; distance d'édition sur la suite ; |Δ| de position du logo.
- **Seuil** : entrées différentes ou ordre différent = majeur ; position du logo ou hauteur d'en-tête différentes de > 2 px = mineur (la tolérance est **sans source solide**).
- **Gravité** : majeur / mineur.
- **Faux positifs** : en-tête allégé volontaire en tunnel ; état connecté ou anonyme ; mode sticky réduit (mesurer à `scrollY = 0`) ; en-tête différent sur l'accueil.

### ERG-COH-PIED
- **Règle** : le pied de page est identique d'une page à l'autre.
- **Source** : WCAG 3.2.3 ; NH H4.
- **Mode** : déduit (même méthode sur `footer`).
- **Seuil** : ensemble de liens différent = mineur.
- **Gravité** : mineur.
- **Faux positifs** : pied de page minimal en tunnel ; pieds de page par produit sur site multi-marques.

### ERG-COH-ACTIONS-POSITION
- **Règle** : l'action primaire d'un même type d'écran est au même endroit d'une page à l'autre.
- **Source** : LUX Jakob ; NH H4 ; BS93 Homogénéité.
- **Mode** : déduit. Pour les pages d'un même gabarit : centre normalisé `(cx / innerWidth, cy / innerHeight)` de l'action primaire (voir ACTION-PRIMAIRE-UNIQUE) ; page de référence = première rencontrée.
- **Seuil** : |Δx| > 0,15 ou |Δy| > 0,25 = écart. **Sans source solide** (seuils à calibrer).
- **Gravité** : mineur.
- **Faux positifs** : contenu de hauteur variable (action sous le contenu) : utiliser alors la position relative au bas du formulaire ; barres d'action sticky.

### ERG-COH-LIBELLES
- **Règle** : une même fonction porte le même libellé partout.
- **Source** : WCAG 3.2.4 `consistent-identification` ; NH H4 ; BS93 Signifiance et Homogénéité.
- **Mode** : déduit. Grouper les contrôles par fonction : même `href` de destination, même `form action`, ou même `aria-controls` ; comparer les textes normalisés (minuscules, sans accent). Un groupe à >= 2 libellés distincts = écart (« Panier » vs « Mon panier »).
- **Seuil** : >= 2 libellés pour la même destination dans les zones de navigation (en-tête, pied) = écart.
- **Gravité** : mineur.
- **Faux positifs** : libellés contextualisés (« Voir le produit X ») ; abréviation responsive du libellé.

### ERG-COH-STYLE-BOUTON
- **Règle** : les boutons de même rôle ont le même style ; une seule signature d'action primaire par site.
- **Source** : LUX Similarité ; NH H4 ; BS93 Homogénéité.
- **Mode** : déduit. Signature = (`backgroundColor`, `color`, `borderRadius`, `paddingTop/Left`, `fontSize`, `fontWeight`) arrondis ; relever le nombre de signatures de boutons à fond plein sur l'échantillon.
- **Seuil** : > 1 signature d'action primaire = écart ; le total de signatures de boutons > 5 = alerte. **Sans source solide** pour 5.
- **Gravité** : mineur.
- **Faux positifs** : variante danger (rouge) ; boutons de tiers (paiement) ; états `disabled`, `hover`.

### ERG-COH-FRM
- **Règle** : les formulaires d'un site partagent leurs conventions (position du libellé, marquage obligatoire, rendu des erreurs, libellé du bouton d'envoi).
- **Source** : NH H4 ; BS93 Homogénéité.
- **Mode** : déduit. Sur tous les formulaires de l'échantillon : valeurs de ERG-FRM-LIBELLE-POSITION (au-dessus, gauche, flottant) et de ERG-FRM-OBLIGATOIRE (astérisque, mention « facultatif »).
- **Seuil** : >= 2 conventions différentes de position du libellé ou de marquage = écart.
- **Gravité** : mineur.
- **Faux positifs** : recherche en ligne, formulaires tiers.

---

## 9. Jugé (regard sur capture)

Protocole commun : le plugin fournit des captures fixes (viewports §2, `scrollY = 0`, animations coupées), avec, quand c'est utile, des cadres numérotés dessinés par script autour des éléments à juger. Le juge répond OUI/NON à des questions fermées et cite le numéro du cadre. Sortie : tableau `{cadre, question, oui_non}`, jamais de note libre. Chaque question est conçue pour qu'un second juge arrive au même OUI/NON. Tout désaccord entre deux passes (exécutées séparément) est tranché par `à vérifier`, pas par moyenne.

### ERG-HIER-REGARD
- **Règle** : au premier regard, le titre principal et l'action primaire comptent parmi les éléments les plus saillants.
- **Source** : NN-VH ; LUX Von Restorff ; BS93 Guidage ; test du flou (« squint test », pratique répandue, source primaire faible).
- **Mode** : jugé. Capture 1440x900 (et 390x844) floutée par script (flou gaussien de rayon 8 px à 1440 de large, 4 px à 390). Le juge reçoit la liste numérotée des cadres des blocs candidats (h1, action primaire détectée, chaque image, chaque bloc de fond contrasté). Question : « Classe les 3 cadres qui attirent l'œil en premier. » Écart = ni le cadre du h1 ni celui de l'action primaire n'est dans le top 3.
- **Seuil** : voir ci-dessus ; la liste de cadres vient du script (donc reproductible).
- **Gravité** : mineur (majeur si aucun des deux dans le top 5).
- **Faux positifs** : pages dont le premier message est une image (galerie) ; pages sans action primaire (contenu éditorial : seul le h1 compte).

### ERG-FRM-ERREUR-TEXTE
- **Règle** : un message d'erreur de champ dit quoi corriger et comment.
- **Source** : NN-ERR ; GOVUK components/error-message ; WCAG 3.3.3 `error-suggestion` ; BS93 Qualité des messages d'erreur.
- **Mode** : jugé, **conditionnel** (seulement si un message d'erreur est présent à l'écran). Le juge reçoit la capture du champ et de son message (cadre). Trois questions : (a) le message est-il adjacent au champ ou le nomme-t-il ? (b) dit-il la cause (ce qui ne va pas) ? (c) dit-il le format ou la correction attendue ? Écart = au moins un NON ; message du type « Erreur » ou un code seul = écart majeur.
- **Seuil** : voir questions.
- **Gravité** : majeur si (b) ET (c) sont NON ; mineur sinon.
- **Faux positifs** : messages évidents (« Ce champ est obligatoire », (c) sans objet : noter `non applicable`).

### ERG-ETAT-VIDE
- **Règle** : un état vide explique pourquoi il est vide et propose la prochaine action.
- **Source** : NN-EMPTY ; Carbon Design System, pattern Empty states https://carbondesignsystem.com/patterns/empty-states-pattern/ ; NH H1.
- **Mode** : jugé, **conditionnel** (seulement si un état vide est observé : liste, tableau ou zone à 0 élément, détecté par script : `tbody` sans `tr`, liste sans `li`, ou texte `aucun|no results|vide`). Questions : (a) la zone est-elle blanche sans texte ? (b) y a-t-il une phrase expliquant l'absence ? (c) y a-t-il un bouton ou lien d'action ?
- **Seuil** : (a) OUI = écart majeur ; (b) NON ou (c) NON = écart mineur.
- **Gravité** : majeur / mineur.
- **Faux positifs** : résultats de recherche à zéro résultat avec suggestions (OK) ; états vides volontaires d'un tableau de bord neuf.

### ERG-ETAT-SUCCES
- **Règle** : une confirmation de réussite est visible, dit ce qui s'est passé et la suite.
- **Source** : NH H1 ; BS93 Retour d'information immédiat ; WCAG 4.1.3.
- **Mode** : jugé, **conditionnel** : seulement si le parcours est exécutable sans effet de bord (compte de test autorisé par l'utilisateur) ; sinon `non observé`. Questions : (a) un message est-il visible dans le viewport après l'action ? (b) nomme-t-il l'action accomplie ? (c) indique-t-il la suite ? Mesuré en complément : conteneur `role=status|alert` ou `aria-live`.
- **Seuil** : (a) NON = majeur ; (b) ou (c) NON = mineur.
- **Gravité** : majeur / mineur.
- **Faux positifs** : redirection vers une page de résultat qui confirme implicitement ; toasts disparus avant la capture (capturer à 300 ms et 1500 ms).

### ERG-ETAT-DESTRUCTIF-CONFIRM
- **Règle** : une action destructrice irréversible demande une confirmation explicite ou offre l'annulation.
- **Source** : NN-CONF ; NH H3, H5 ; BS93 Protection contre les erreurs.
- **Mode** : jugé, **conditionnel** : l'action n'est exécutée que sur un compte de test autorisé ; le script clique la première étape (ouverture de la boîte) mais jamais le bouton de confirmation. Questions sur la capture de la boîte : (a) la boîte nomme-t-elle l'objet supprimé ? (b) le bouton de confirmation porte-t-il un verbe précis (pas « OK ») ? (c) un bouton d'annulation de même niveau de visibilité existe-t-il ?
- **Seuil** : pas de boîte et pas d'annulation après l'action = majeur ; (a) (b) ou (c) NON = mineur.
- **Gravité** : majeur / mineur.
- **Faux positifs** : actions réversibles avec « Annuler » (toast) : NN-CONF les préfère aux boîtes ; surabondance de confirmations (écart inverse : ne pas relever).

### ERG-SIGN-ICONE-CONVENTION
- **Règle** : une icône sans texte visible appartient à un petit ensemble conventionnel ou est accompagnée d'un libellé.
- **Source** : NN-ICON ; LUX Jakob ; BS93 Signifiance des codes.
- **Mode** : jugé. Le script produit des cadres numérotés autour de chaque contrôle sans texte visible. Liste fermée d'icônes conventionnelles : loupe (recherche), croix (fermer), trois lignes (menu), panier, maison (accueil), flèche gauche (retour), engrenage (réglages), cloche (notifications). Question : « L'icône est-elle dans la liste ? » Hors liste sans libellé visible ni infobulle persistante = écart.
- **Seuil** : voir ci-dessus.
- **Gravité** : mineur.
- **Faux positifs** : icônes spécifiques à un domaine connu de la cible (outil de dessin) ; icône nommée dans un `aria-label` mais non visible (c'est un écart de signifiance, pas d'accessibilité).

### ERG-LISIBILITE-IMAGE
- **Règle** : un texte posé sur une image ou un dégradé reste lisible à 100 %.
- **Source** : BS93 Lisibilité ; WCAG 1.4.3 (le calcul de contraste ne se fait pas sur une image : mesure impossible à fiabiliser, d'où le jugé).
- **Mode** : jugé. Le script repère les éléments de texte dont le fond (ou un ancêtre) a `background-image` non `none`, ou qui chevauchent une `img` ; il fournit un recadrage 1:1 de chaque zone avec le texte entouré. Question : « Chaque mot est-il lisible sans effort ? » OUI/NON.
- **Seuil** : un seul mot illisible = écart.
- **Gravité** : majeur si c'est un titre ou une action ; mineur sinon.
- **Faux positifs** : voile dégradé léger ajouté pour la lisibilité (juger sur le rendu) ; texte décoratif répété en filigrane.

---

## 10. Règles écartées

| Règle candidate | Raison |
|---|---|
| Esthétique minimaliste (H8) comme jugement global | Subjectif : aucune unité ni échelle fiable ; couvert par ACTION-PRIMAIRE-UNIQUE et HIER-REGARD |
| Densité informationnelle optimale (BS93 2.2) | Optimum dépendant de la tâche et de l'audience ; pas de seuil sourcé. Seul un relevé descriptif (nombre de tailles de police, de couleurs) est possible, sans verdict |
| Nombre maximal de tailles de police ou de couleurs par page | Aucun consensus chiffré (valeurs de blogs) ; relevé indicatif seulement |
| « Règle des 3 clics » | Démontée par la recherche (UIE-3CLICK) ; NAV-PROFONDEUR garde seulement une alerte à 4 |
| « 7 plus ou moins 2 » appliqué aux menus et aux listes | Mésusage de Miller (mémoire de travail, pas menu visible) ; Hick traduit la prise de décision sans nombre magique |
| Actions minimales (BS93 2.1.2) | Exige une tâche utilisateur définie (nombre de clics pour un objectif), non rejouable sans scénario fixe ; à traiter dans un module de scénarios |
| Prise en compte de l'expérience de l'utilisateur (BS93 4.2) | Exige un profil d'utilisateurs et des données d'usage |
| Compatibilité avec les attentes du domaine (BS93 8) | Exige la connaissance du public et de son vocabulaire ; seul SIGN-LANG est mesurable |
| Correspondance avec le monde réel (H2) sur le ton et le vocabulaire | Subjectif ; deux juges divergent. Gardé : langue, intitulés génériques, icônes |
| Qualité des textes d'aide et de la documentation (H10) | Le contenu de l'aide n'est pas auditable de façon fermée ; NAV-AIDE vérifie seulement l'existence |
| Beauté, harmonie des couleurs, « modernité » | Subjectif, non reproductible |
| Poids exact en graisse entre niveaux de titres (valeurs de 100 en 100) | Pas de source ; remplacé par la règle d'au moins un levier (TITRES-POIDS) |
| Confirmations avant toute action destructrice, en mode mesuré | Impossible sans cliquer ; en production c'est un effet de bord : ramené en jugé conditionnel |
| Message d'erreur : test à la soumission d'un formulaire vide | Effet de bord possible (envoi de données, anti-spam, comptes) ; remplacé par l'observation passive |
| Contraste des couleurs, focus visible, ordre de tabulation | Hors sujet (module accessibilité) ; seuls les croisements ergonomiques sont repris ici |
| Poids de la page, vitesse (LCP, INP) | Hors sujet (performance) ; seul CLS est gardé car il casse la hiérarchie à l'écran |
| Taille « idéale » du texte au-delà de 16 px (18, 19 px) | Choix de marque ; GOV.UK à 19 px reste une exception sourcée |

## 11. Décompte

- Mesuré : 50 règles. Déduit : 7. Jugé : 7. Total : 64.
- Dont conditionnelles (verdict `non observé` fréquent en production) : ERG-FRM-ERREUR-STRUCTURE, ERG-FRM-ERREUR-TEXTE, ERG-ETAT-VIDE, ERG-ETAT-SUCCES, ERG-ETAT-DESTRUCTIF-CONFIRM.
- Dont sans seuil sourcé solide (proposition à calibrer) : TITRES-ECHELLE, TITRES-POIDS, ACTION-PRIMAIRE-UNIQUE (compte), TEXTE-MIN (5 %), TEXTE-LIGNE-LONGUEUR (100), FRM-NB-CHAMPS, FRM-PROXIMITE, FRM-LIBELLE-POSITION (tolérances), NAV-FIL-ARIANE (3), NAV-NB-ENTREES, NAV-RECHERCHE (20), NAV-PROFONDEUR (4), CTRL-OVERLAY, SIGN-LANG (20 %), GRILLE-ESPACEMENT (75 %), ALIGN-PRESQUE, PROX-TITRE, COH-ACTIONS-POSITION, COH-ENTETE (2 px), COH-STYLE-BOUTON (5), ETAT-DESTRUCTIF-IDENT (8 px).
