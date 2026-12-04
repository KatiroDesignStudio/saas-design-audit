# Table ronde : conception de la partie navigateur (développeur web)

Périmètre : tout ce qui va du lancement de Chrome à `web/regles.json` et aux résumés lus par Mura, Muri et Pokayoke. Le modèle est `docs/scripts-de-mesure.md` de figma-ui-kit : scripts fournis, paramètres seuls modifiables, sceau FNV-1a (déjà dans `scripts/lib/commun.mjs`), aucun calcul de tête, sorties triées et sans date.

## 1. Faisabilité

Trois classes de stabilité, portées par chaque règle (`stabilite`) parce qu'elles ne tiennent pas la même promesse :
- **styles** : valeurs calculées par le CSS (`getComputedStyle`), attributs, arbre d'accessibilité. Identiques d'un ordinateur à l'autre à version de Chrome égale.
- **geometrie** : rectangles, lignes, chevauchements. Identiques sur le même système ; peuvent bouger de quelques px d'un système à l'autre, car les polices système (`system-ui`, polices de repli) n'ont pas les mêmes métriques sur macOS, Windows et Linux.
- **pixels** : lecture de captures. Mêmes réserves que la géométrie, plus le lissage des polices.

| Domaine | Fiable par script | Fragile (script, puis prudence ou jugement) | Impossible ou hors v1 |
|---|---|---|---|
| Cohérence | Couleurs distinctes par rôle, quasi-doublons ΔE 2000, tailles, familles, graisses, interlignes, espacements, rayons, ombres (tous en classe styles) | Échelle typographique modulaire (peu de tailles, donc médiane instable) ; couleurs des thèmes multiples présents dans le DOM | COH-Z-INDEX et COH-OPACITES : peu utiles à un non-designer, je les retire de la v1 |
| Composants | Boutons, champs, cases, onglets : signature de structure et de style, regroupement, en-tête et pied identiques d'une page à l'autre (ERG-COH-ENTETE, -PIED) | Détection de l'action primaire (fond plein « non neutre ») donc ERG-ACTION-PRIMAIRE-UNIQUE, -DOMINANCE, -PLI ; distinguer une taille (sm, md, lg) d'un écart accidentel | Cartes et blocs répétés (signature trop instable en v1) ; ERG-COH-ACTIONS-POSITION |
| Rédaction | Toutes les règles à expression régulière sur texte saisi (`textContent` NFC) : typographie française, tu et vous, nous et on, casse mixte, liens et boutons génériques, placeholder seul, variantes orthographiques, synonymes du lexique B, anglais d'interface, titres de page en double | TXT-BOUTON-MODE (lexique A, repli morphologique en confiance basse) ; TXT-CASSE-FR-PHRASE (noms propres non listés : beaucoup de faux positifs, je le passe en conseil tant que la liste du chantier est vide) ; règles d'erreur (messages rarement visibles : `non-observe`) | TXT-TERME-RACINE (Snowball sans dépendance : trop cher), TXT-LIEN-DESTINATION-TITRE (lemmatisation) |
| Ergonomie | H1, ordre et taille des titres, zoom bloqué, reflow 320, taille du corps et des petits textes, interligne, justifié, formulaires (nom, libellé visible, placeholder, type et autocomplete, 16 px mobile, groupes, bouton d'envoi), accueil, aide, recherche, cible 24 px, icône sans nom, recouvrement fixe (CTRL-OVERLAY), page 404 | Géométrie fine : ALIGN-PRESQUE, GRILLE-REGULARITE, PROX-TITRE, FRM-PROXIMITE, FRM-LIBELLE-POSITION, longueur de ligne (dépend des métriques de police) ; NAV-ACTIF ; ACTION-OCCULTEE ; ERG-ETAT-STABILITE (le CLS dépend du réseau, il varie d'un lancement à l'autre : relevé « indicatif », jamais seuil dur) | ERG-ETAT-CHARGEMENT (bridage réseau plus actions : après la v1), NAV-PROFONDEUR (exige un parcours complet, notre plafond le fausse), ETAT-SUCCES et DESTRUCTIF-CONFIRM (exigent d'agir) |
| Accessibilité | 3.2 contraste (avec `indetermine`), 2.1, 5.8, 6.2, 8.3, 8.5, 8.10, 11.1, 11.6, 1.1 (alternative absente), 1.2 (contradictions), 9.1 et 9.2 (parties mesurables), 12.7 lien d'évitement, 12.8 `tabindex` positif, 12.9 piège, 10.7 focus sans aucun changement, 2.5.8 cibles, 2.4.11 focus masqué, 10.11 reflow, 11.13 jetons `autocomplete`, identifiants en double, rôles et attributs ARIA invalides | 3.3 contraste non textuel, 10.6 liens dans le texte, 1.3 alternatives suspectes, 7.3 éléments cliquables non focalisables (`cursor:pointer` puis `DOMDebugger.getEventListeners`, plafonné), 10.12 espacement du texte | 8.2 validation (pas de validateur sans dépendance ni réseau), 8.4 et 8.7 détection de langue au-delà de listes de mots, 1.8 (OCR), contenu des médias (4.x), 13.7 flashs, 13.8 mouvement, 7.5 messages de statut, 11.11 et 11.12 (exigent d'envoyer) |

Règles de la recherche que je juge irréalistes pour la v1 : 10.4 (agrandir le texte seul n'a pas d'équivalent propre en CDP), 10.5 (analyse des feuilles via `CSS.getStyleSheetText`, coûteuse pour un gain faible), 13.9 orientation, 10.14 (`forcePseudoState` règle par règle), et la contre-vérification de contraste « une capture par texte » de la recherche, que je remplace par une seule capture sans texte par vue (section 6).

## 2. Architecture des scripts

Tous dans `plugins/saas-design-audit/scripts/web/`, en ES modules, lancés par `node <script> --audit <dossier> [options]`. Chaque script écrit sur disque, imprime sur la sortie standard un résumé JSON de 40 lignes au plus (ce que Gemba lit), sort avec 0 (ok), 1 (partiel, relançable) ou 2 (erreur d'usage). Aucun script ne lit autre chose que `.audit/` et le référentiel.

| Fichier | Rôle | Entrées | Sorties |
|---|---|---|---|
| `chrome.mjs` | Trouver, lancer, arrêter le navigateur ; `node chrome.mjs trouver` imprime chemin et version | variable `SDA_CHROME`, options `--visible`, `--profil` | processus, port, `.audit/web/navigateur.json` (chemin, version, système) |
| `cdp.mjs` | Client CDP sur le `WebSocket` natif de Node 22 : envoi numéroté, attente de réponse avec délai, abonnement aux événements, sessions de cible (`flatten`) | URL WebSocket | API `envoyer(methode, params, session)`, `sur(evenement)` |
| `navigation.mjs` | Onglet préparé (émulation, garde-fous, monde isolé), `aller(url)`, `stabiliser()`, contrôle de session | profil de vue | utilisé par les trois scripts suivants |
| `connexion.mjs` | Fenêtre visible sur la page de connexion ; attend que l'utilisateur la ferme (Chrome écrit alors les cookies dans le profil) ; `--verifier` recharge une page protégée sans fenêtre | `--url`, `--verifier <url>` | `{connecte: true, urlFinale}` ou `{connecte: false, motif}` |
| `decouvrir.mjs` | Parcours en largeur sans clic, sitemap, regroupement en gabarits | `--url`, `--plafond 60`, `--profondeur 3`, `--inclure`, `--exclure` | `web/decouverte.json` ; le skill écrit `web/pages.json` après validation |
| `gabarits.mjs` | Fonctions pures : normaliser une URL, classer les segments, regrouper | URL | testé seul |
| `collecter.mjs` | Pour chaque page retenue et chaque vue : préparer, stabiliser, injecter, mesurer, capturer | `--pages P001,P004` (défaut toutes), `--vues desktop,mobile,reflow`, `--budget 60000` ms par vue, `--reprise` | `web/pages/{id}/{vue}.json` scellé, `{vue}.diag.json` non scellé, `web/brut/`, `web/captures/` |
| `preparation.js` | Injecté avant tout script de la page (`Page.addScriptToEvaluateOnNewDocument`) : feuille anti-animation, compteur de mutations | aucun | aucun |
| `collecteur.js` | Injecté dans un **monde isolé** (`Page.createIsolatedWorld`) : la page ne peut ni le voir ni fausser ses fonctions (prototypes redéfinis). Fonctions pures de lecture du DOM, appelées par phase | phase et paramètres | JSON de la phase |
| `images.mjs` | PNG sans dépendance (`node:zlib`) : décoder, encoder, recadrer, réduire, tester l'uniformité d'une zone | tampons PNG | tampons PNG |
| `planches.mjs` | Compose les planches (groupes de composants, cadres numérotés) dans un onglet vierge de Chrome (`Page.setDocumentContent`) puis capture : Chrome sert de moteur d'image | extraits, légendes | `web/captures/planches/*.webp` |
| `verifier.mjs` | Contrôle de Gemba : chaque page retenue a ses vues, sceaux valides, statuts | `.audit/web/` | liste `manquants`, `invalides`, `instables` |
| `agreger.mjs` et `agreger/*.mjs` | Couleurs, échelles, composants, textes, ergonomie, accessibilité ; évaluation de chaque règle contre `referentiel/*.json` ; résumés par analyste | `web/pages/**`, référentiel | `web/regles.json`, `web/resumes/{mura,muri,pokayoke}.json`, `web/a-juger/*.json` |

Partagés avec le mode code, dans `scripts/lib/` : `commun.mjs` (existe), `couleurs.mjs` (sRGB, Lab D65, ΔE 2000, contraste WCAG), `lexiques.mjs` (lecture des lexiques versionnés et de leur empreinte). Le contraste se calcule **en Node seulement** : le collecteur rend les couleurs composées sur 8 bits, `collecter.mjs` calcule ratio et verdict. Une seule implémentation, testée sur les 34 paires de Sharma et les cas limites.

**Lancement de Chrome.** Ordre de recherche : `SDA_CHROME`, puis la liste ci-dessous, premier fichier existant ; version minimale 120, consignée.
- macOS : `/Applications/` et `~/Applications/` puis `Google Chrome.app/Contents/MacOS/Google Chrome`, `Chromium.app/Contents/MacOS/Chromium`, `Microsoft Edge.app/Contents/MacOS/Microsoft Edge`, `Brave Browser.app/Contents/MacOS/Brave Browser`.
- Windows : sous `%ProgramFiles%`, `%ProgramFiles(x86)%`, `%LocalAppData%` : `Google\Chrome\Application\chrome.exe`, `Microsoft\Edge\Application\msedge.exe`, `BraveSoftware\Brave-Browser\Application\brave.exe`, `Chromium\Application\chrome.exe`.
- Linux : `google-chrome-stable`, `google-chrome`, `chromium`, `chromium-browser`, `microsoft-edge`, `brave-browser` cherchés dans `PATH`. Chromium en snap ne peut pas écrire dans un dossier caché de `$HOME` : le profil va alors dans `~/snap/chromium/common/saas-design-audit/<empreinte du dossier d'audit>`, et le script le dit.

Options : `--user-data-dir=.audit/navigateur`, `--remote-debugging-port=0` (le port est lu dans `DevToolsActivePort` du profil, pas de port fixe en conflit), `--no-first-run`, `--no-default-browser-check`, `--disable-sync`, `--disable-extensions`, `--disable-background-networking`, `--disable-component-update`, `--disable-features=Translate,OptimizationHints,MediaRouter`, `--force-color-profile=srgb`, `--font-render-hinting=none`, `--hide-scrollbars`, `--mute-audio`, `--autoplay-policy=user-gesture-required`, `--lang=<langue>`. Collecte : `--headless=new`. Connexion : fenêtre normale de 1280 × 900, même profil. Avant tout lancement, le script refuse si le profil est verrouillé (`SingletonLock`) par une autre instance.

## 3. Protocole de stabilité

Appliqué par `navigation.mjs` à chaque vue, dans cet ordre.
1. **Vues** : desktop 1440 × 900 ; mobile 390 × 844 avec `mobile: true`, émulation tactile (donc `pointer: coarse`) et agent utilisateur mobile ; reflow 320 × 640 en bureau (`mobile: false`, règle WCAG). **DPR 1 partout** : les mesures en px CSS sont les mêmes qu'en DPR 2, les captures pèsent quatre fois moins ; seules les requêtes média sur la résolution diffèrent, cas rare que je note.
2. **Environnement** : `Emulation.setTimezoneOverride` (Europe/Paris ou celui de `audit.json`), `setLocaleOverride` et `Accept-Language` de la langue de l'interface, `prefers-reduced-motion: reduce`, `prefers-color-scheme: light`, `forced-colors: none`. Téléchargements refusés, fenêtres ouvertes refermées, boîtes `alert` et `confirm` refusées.
3. **Animations** : `preparation.js` pose `*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important;scroll-behavior:auto!important;caret-color:transparent!important}` ; après stabilisation, `document.getAnimations()` : `finish()` pour les animations finies, `cancel()` pour les infinies. On fige l'état final, jamais l'état initial (un fondu figé à 0 cacherait le contenu).
4. **Attente** : `load`, puis réseau calme (aucune requête en cours depuis 500 ms, hors WebSocket, EventSource et requêtes longues de plus de 10 s), puis aucune mutation du DOM depuis 500 ms, puis `document.fonts.ready` et deux images d'animation. Plafond 15 s : au-delà, la vue est mesurée quand même et marquée `instable`.
5. **Images différées** : défilement par pas d'une hauteur de fenêtre jusqu'à 10 000 px, attente du calme à chaque pas (plafond 2 s), retour à `scrollY = 0`, nouvelle attente. Les mesures se font à `scrollY = 0`, en-têtes collants dans cet état.
6. **Polices** : liste des polices déclarées en échec (`document.fonts`) et, pour 20 textes représentatifs, police réellement rendue (`CSS.getPlatformFontsForNode`). Si une police système ou de repli rend le texte, la vue porte `policesSysteme: true` : sa géométrie ne se compare pas d'un système à l'autre.
7. **Bandeaux de cookies** : détectés par une liste versionnée de sélecteurs (OneTrust, Didomi, Axeptio, Cookiebot, tarteaucitron, Usercentrics, Klaro, plus `[aria-label*=cookie i]` en position fixe). Jamais cliqués (ce serait consentir à la place de l'utilisateur). Une capture du premier écran **avec** le bandeau sert à CTRL-OVERLAY, puis le bandeau est masqué par `display:none` pour toutes les mesures, et la vue porte `bandeau: "didomi"`.
8. **Contenus qui changent** : pas de gel de l'horloge (casse les sessions et les applis). À la place : deux relevés de textes à 1,5 s d'écart après stabilisation ; les zones qui diffèrent sont listées (`zonesMouvantes`, 5 sélecteurs au plus) et leurs textes exclus des règles de rédaction. Pour les empreintes et le dédoublonnage, chiffres, dates et heures sont masqués (`12 mars 2026` devient `#date`). Iframes d'une autre origine (publicités, paiement, vidéos) : `non-mesurable`, jamais conformes.
9. **Ordre** : pages par identifiant (`P001` …, attribués dans l'ordre octet des URL), vues dans l'ordre desktop, mobile, reflow, éléments dans l'ordre du DOM (préordre, shadow roots ouverts compris), une seule page à la fois, une seconde au moins entre deux navigations.
10. **Tri et arrondis** : listes triées par (compte décroissant, valeur croissante) en ordre octet ; px de longueur arrondis à 0,01 dans les mesures, rectangles à l'entier ; tailles de police gardées à 2 décimales (13,33 doit rester visible) ; ΔE à 2 décimales ; ratio de contraste comparé non arrondi, affiché tronqué à 2 décimales ; parts à 1 décimale. Aucune date, aucune durée, aucun chemin absolu dans un fichier scellé : ils vont dans `{vue}.diag.json`.

**Ce qui restera variable**, et comment le rapport le dit : les données du compte (listes, compteurs, noms), les tests A/B et options activées côté serveur, la personnalisation, le contenu au-delà de 10 000 px, le CLS, et la géométrie entre systèmes. Le rapport ouvre sur un encart « Fiabilité de la mesure » rempli par script : version de Chrome et système, vues `instable`, vues avec polices système, bandeau masqué, zones mouvantes, et pour chaque constat sa classe de stabilité. Deux lancements comparables portent la même `empreintes.structure` par vue ; si elle diffère, le rapport l'écrit au lieu de comparer les chiffres.

## 4. Formats

**Mesures d'une vue**, `web/pages/P003/desktop.json` (de 50 à 400 Ko, jamais lu par un agent) :
```json
{"version":1,"script":"collecteur v1","page":"P003","gabarit":"/projets/:id","url":"https://exemple.test/projets/123",
 "vue":"desktop","fenetre":[1440,900,1],"chrome":"131","etat":{"statut":"ok","http":200,"bandeau":null,
 "policesSysteme":false,"zonesMouvantes":[],"hauteurDoc":3120,"tronque":false},
 "empreintes":{"structure":"9f1c2a0b","contenu":"51e0aa12"},
 "styles":{"couleurs":{"texte":{"1A1A1A":212,"6B7280":40},"fond":{"FFFFFF":88},"bordure":{"E5E7EB":61}},
   "taillesTexte":{"14":180,"16":96},"graisses":{"400":250,"600":31},"familles":{"Inter":281},
   "interlignes":{"20":150},"espacements":{"8":120,"13":3},"rayons":{"6":14,"8":20},"ombres":{"0 1 2 0 0000000D":9}},
 "elements":[{"e":"e41","r":"button","sel":"main form>button:nth-of-type(1)","rect":[960,612,120,40],
   "texte":"Enregistrer","nom":"Enregistrer","nomSource":"contenu","s":"7c1d0e22","t":"a90b4f13"}],
 "contrastes":{"textes":402,"echecs":7,"indetermines":12,"liste":[{"e":"e88","couleur":"9AA0A6","fond":"FFFFFF",
   "taille":14,"graisse":400,"ratio":2.61,"seuil":4.5,"etat":"echec","pixels":"confirme"}]},
 "titres":[],"champs":[],"liens":[],"cibles":[],"focus":{},"a11y":{},"textes":[],"sceau":"3be81f07"}
```
`elements` porte tout élément cité par une règle, avec un identifiant `e{n}` propre à la vue et un sélecteur stable (identifiant non généré, `data-testid`, sinon chemin `nth-of-type` de 120 caractères au plus) ; `indices` (classes, attributs `data-*`, nom de composant React ou Vue s'il est lisible) sert au mode code. Les listes `contrastes.liste`, `textes`, etc. sont complètes sur disque ; c'est l'agrégation qui plafonne à 20 preuves.

**Résultat d'une règle**, dans `web/regles.json` (150 Ko au plus, scellé règle par règle) :
```json
{"id":"COH-COULEURS-PROCHES","domaine":"coherence","mode":"deduit","stabilite":"styles","statut":"ecart",
 "gravite":"majeur","valeur":7,"seuil":{"mineur":1,"majeur":5},"portee":{"vues":24,"concernees":19},
 "preuves":[{"page":"P003","vue":"desktop","e":"e88","valeur":"2563EB / 2463EA","dE":0.41,
   "capture":"captures/P003-desktop-e88.png"}],"total":34,"sceau":"c04f2b9e"}
```
Statuts : `ecart`, `conforme`, `non-applicable`, `non-observe`, `non-mesurable`, `indetermine`, `a-juger`. Une règle `jugé` ne reçoit jamais de verdict par script : elle sort en `a-juger` avec ses candidats dans `web/a-juger/{id}.json` (planche, cadres numérotés, grille du référentiel). Les seuils viennent du référentiel ; le script recopie dans `seuil` ceux qu'il a appliqués.

**Résumés** `web/resumes/{analyste}.json` : seules les règles en `ecart`, `indetermine` ou `a-juger` du domaine, 20 preuves au plus chacune, textes coupés à 80 caractères, **25 Ko au plus** (de l'ordre de 6 000 jetons). C'est la seule lecture de mesures d'un analyste. Le sceau couvre chaque règle ; `verifier.mjs` et Jidoka le recalculent.

## 5. Captures et extraits

| Capture | Taille | Format | Lu par |
|---|---|---|---|
| Brute pleine page, plafonnée à 10 000 px | 1440 ou 390 de large, DPR 1 | PNG, dans `web/brut/` | personne : source des extraits, supprimée à la fin sauf demande |
| Brute **sans texte** (`color` et `-webkit-text-fill-color` transparents, `text-shadow:none`, rien d'autre ne bouge) | idem | PNG, `web/brut/` | personne : contre-vérification du fond de tous les textes en une capture |
| Premier écran | desktop réduit à 960 × 600 pour le rapport, 720 × 450 pour un agent ; mobile 390 × 844 | WebP qualité 80, produit par Chrome (`clip.scale`) | rapport (environ 70 Ko), agents (environ 430 jetons) |
| Premier écran avec bandeau | idem | WebP | CTRL-OVERLAY |
| Extrait d'un élément | son rectangle plus 8 px de marge, réduit pour tenir dans 600 × 400 | PNG recadré en Node depuis la brute | rapport et Jidoka (5 à 15 Ko) |
| Planche d'un groupe de composants | 1200 × 800 au plus : un extrait par classe de style, numéroté, effectif et écart écrit dessous (« rayon 6 contre 8 ») | WebP via `planches.mjs` | Mura et le rapport (environ 1 300 jetons) |
| Cadres numérotés pour ERG-HIER-REGARD | premier écran flou (`filter: blur(8px)` à 1440, 4 px à 390) et cadres posés par la planche, pas dans la page auditée | WebP | Muri |
| Focus | élément plus 8 px, avec et sans focus | PNG, gardé seulement pour les échecs (20 au plus) | rapport, Pokayoke |

Les extraits viennent de la capture brute prise **au moment de la mesure** : la preuve montre exactement ce qui a été mesuré, sans second passage où les données auraient changé. Budget : 12 images au plus par analyste ; rapport de 30 pages autour de 10 Mo, images intégrées.

## 6. Algorithmes clés

**Fond effectif et contraste** (collecteur pour les couleurs, Node pour le verdict)
```
pour chaque nœud texte visible t (TreeWalker), el = parent de t :
  si el désactivé ou aria-disabled : exempté, listé à part
  R = union des Range(t).getClientRects()
  pile = el puis ses ancêtres jusqu'à html
  raison d'arrêt -> indetermine(raison) si, sur el ou un ancêtre dont le rectangle contient R :
    background-image ≠ none, filter, backdrop-filter, mix-blend-mode, mask, clip-path, background-clip:text,
    -webkit-text-stroke, background-attachment:fixed, couleur non convertible (canvas 1×1 pour lab(), oklch())
  recouvrement : 9 points de R, elementsFromPoint ; premier élément peint hors pile et hors descendants -> indetermine
  pseudo-élément ::before/::after peint sur R -> indetermine
  composer(c) : pour a de el à html : c = over(c, fond(a)) ; c.alpha = c.alpha × opacity(a)
                puis over(c, canevas) ; canevas = blanc si color-scheme de html est normal ou light, sinon indetermine
  texte = composer(color(el)) ; fond = composer(transparent)        (alpha prémultiplié, 8 bits à la fin)
Node : ratio = (Lclair + 0.05) / (Lsombre + 0.05) ; grand = taille ≥ 24 ou (taille ≥ 18.5 et graisse ≥ 700)
  seuil = grand ? 3 : 4.5 ; echec si ratio < seuil (non arrondi) ; 18.5 ≤ taille < 18.67 en gras : annoté « RGAA seulement »
pixels : dans la brute sans texte, zone R ; uniforme à ±1 par canal ?
  oui et égale au fond calculé à ±2 -> "confirme" ; oui mais différente -> indetermine("pixels") ; non uniforme -> indetermine("fond-variable") avec contraste au pire
```

**Signatures de composants et regroupement**
```
candidats : button, [role=button|tab|switch|checkbox|radio], input (hors hidden), select, textarea,
            a[href] avec fond plein ou bordure et padding vertical ≥ 4 px (« lien-bouton »)
S = fnv(type + préordre balise[role] profondeur ≤ 3, sans texte ni classes ; svg compté sans ses enfants)
V = (fontSize, fontWeight, famille1, lineHeight, color, fondComposé, borderTopWidth, borderTopColor,
     radius, padding T R B L, ombre normalisée, height, textTransform) ; px entiers ; couleurs remplacées
     par leur représentant ΔE (groupes globaux de la section suivante)
T = fnv(V)
Node, par groupe (type, S), classes T avec effectif, triées (effectif décroissant, T croissant) :
  distance(T1, T2) = nombre de champs différents (taille : écart ≤ 1 px compte 0)
  fusion union-find des paires à distance ≤ 1, dans l'ordre trié -> composantes
  paire « taille » si seuls height, padding et fontSize diffèrent ensemble ; « variante » si ≥ 3 champs dont une couleur ;
  « presque pareil » si 1 ou 2 champs de géométrie ou de typo diffèrent -> preuve COH-VARIANTES-INCOHERENTES
```

**Regroupement des couleurs (ΔE 2000)**
```
par rôle (texte, fond, bordure), couleurs composées opaques avec leur nombre d'éléments
trier (compte décroissant, hex croissant)
pour chaque couleur c : premier groupe g tel que ΔE00(c, représentant(g)) ≤ 2 -> ajouter ; sinon nouveau groupe (représentant = c)
neutres (C* < 5) comptés à part ; couleurs par défaut du navigateur (000000 de texte non stylé, 0000EE) signalées à part
quasi-doublons = groupes de taille ≥ 2 ; mesure = couleurs uniques − groupes
```

**Détection d'échelle**
```
espacements (margin, padding, gap en px, |v| > 2, hors calc et %) pondérés par occurrence :
  part(b) = Σ occ(v multiple de b à 0.5 près) / Σ occ ; base = 8 si part(8) ≥ 0.8, sinon 4 si part(4) ≥ 0.8, sinon aucune
  hors échelle = valeurs non multiples de la base ; 1 et 2 px tolérés
typo : tailles distinctes s1 < … < sn, ratios r = s(i+1)/s(i) ; m = médiane(r)
  modulaire si 1.067 ≤ m ≤ 1.618 et 70 % des r à ±0.04 du ratio usuel le plus proche de m
  sinon « manuelle » si les écarts sont des multiples de 2 px ; sinon aucune échelle
  hors échelle : écart > 0.5 px au pas le plus proche, ou taille non entière ; titres en clamp() signalés à part
  si n < 4 : statut indetermine (trop peu de tailles pour parler d'échelle)
```

**Nom accessible.** Source principale : l'arbre d'accessibilité de Chrome (`Accessibility.getPartialAXTree` par nœud, via l'identifiant `backendNodeId`), déterministe pour une version donnée, qui donne aussi l'origine du nom (`nomSource` : contenu, `aria-label`, `label`, `title`, `placeholder`). Contrôle maison, sur les champs, boutons et liens :
```
nom(el) : masqué et non référencé -> "" ; aria-labelledby -> concat des nom(cible) par espace
  sinon aria-label non vide ; sinon étiquette native (label for ou englobant, alt, legend, caption, <title> SVG, value de bouton)
  sinon, pour les rôles qui l'autorisent, contenu : nœuds texte et ::before/::after à chaîne simple, enfants non masqués, récursif
  sinon title ; le placeholder n'est jamais compté (TXT-CHAMP-PLACEHOLDER-SEUL)
écart entre Chrome et le contrôle (hors placeholder) -> indetermine ; label-in-name : texte visible normalisé inclus dans le nom
```

**Focus au clavier** (desktop seulement, plafond 80 tabulations par vue)
```
souris placée hors de la page ; focus sur le document
répéter : Input.dispatchKeyEvent(Tab) ; 2 images d'animation ; a = élément actif (descente dans shadow root et iframe même origine)
  si a = body ou a = premier élément atteint : fin ; si une séquence se répète sans revenir au début : piège (12.9)
  pendant le focus : capture du rectangle de a + 8 px ; styles (outline, box-shadow, border, fond, couleur, soulignement)
    grille 5 × 5 elementFromPoint : points couverts par un élément fixed ou sticky hors de a -> masqué (tous) ou partiel
  a.blur() (Chrome garde le point de départ de la navigation séquentielle) ; même capture
  octets PNG identiques -> « aucun indicateur » (10.7, mesuré) ; sinon indicateur présent, suffisance laissée au jugement
1re cible : lien vers #id existant, visible au focus -> lien d'évitement (12.7) ; tabindex > 0 listés (12.8)
seules touches émises : Tab et Maj+Tab, qui n'activent rien
```

**Cibles de 24 px** (WCAG 2.5.8)
```
cibles visibles : a[href], button, input, select, textarea, summary, rôles interactifs ; rectangle de bordure
petite = largeur < 24 ou hauteur < 24
  si petite : balayage elementFromPoint pas de 2 px à ±28 px du centre ; zone réelle = points qui touchent la cible ou un descendant
exception en ligne : display inline dans un bloc qui contient d'autre texte -> exclue
exception d'espacement, centre c, rayon 12 :
  cible suffisante V : distance(c, rectangle V) ≥ 12 ; autre petite cible U : distance(c, centre U) ≥ 24 ; tangence = réussite
  échec si une condition manque et qu'aucune exception ne s'applique ; contrôle natif non stylé : exclu ; « essentiel » : indetermine
```

## 7. Découverte des pages

1. Point de départ : l'URL donnée, plus `robots.txt` (lignes `Sitemap:` seulement) et `sitemap.xml` (index compris, 500 URL lues au plus).
2. Parcours en largeur, **sans clic** : chaque page est ouverte par son URL, on lit les `href` de `header`, `nav`, `main`, `footer` et des menus déjà présents dans le DOM. Même origine (et même préfixe de chemin si l'utilisateur en a donné un), profondeur 3, 60 visites au plus, une seconde entre deux visites. Chaque visite rend aussi l'empreinte de structure, qui confirme les gabarits.
3. Normalisation : hôte en minuscules, sans fragment, sans `/` final, paramètres de suivi retirés (`utm_*`, `gclid`, `fbclid`, `ref`), autres paramètres triés. Exclus : `mailto:`, `tel:`, `javascript:`, fichiers (`pdf`, images, `zip`, `csv`, `xlsx`).
4. Gabarits : segment numérique devient `:id`, UUID `:uuid`, hexadécimal de 8 caractères et plus `:hash`, date `:date` ; puis, à position égale, au moins 3 URL sœurs qui ne diffèrent que par le dernier segment et ont la même empreinte de structure deviennent `:slug`. Un gabarit garde un représentant (premier en ordre octet), deux si l'utilisateur le demande.
5. Plafond de collecte : 25 gabarits par défaut, 8 en mode démonstration (`--rapide`, utile au webinaire : environ 4 minutes). Une vue coûte de 10 à 20 s ; 25 gabarits en deux vues font de 8 à 15 minutes.
6. Pages derrière connexion : `connexion.mjs` d'abord ; puis, à chaque page, contrôle de session : redirection vers l'URL de connexion connue ou champ `input[type=password]` visible -> arrêt de la collecte, `statut: "session-perdue"`, le skill propose de se reconnecter. Le profil contient des cookies de session : il reste dans `.audit/navigateur/` (ignoré par git), n'apparaît jamais dans le rapport, et le skill propose de le supprimer à la fin.
7. **Jamais** : cliquer (aucun événement souris de clic n'est émis), taper du texte, soumettre un formulaire, accepter un bandeau, ouvrir une URL qui correspond à la liste noire versionnée (`logout|log-out|signout|sign-out|deconnexion|se-deconnecter|delete|supprimer|remove|destroy|unsubscribe|desabonner|desinscrire|cancel|annuler|resilier|revoke|reset|archive|/api/|token=|action=|confirm`), y compris après une redirection (interception des navigations de document par le domaine `Fetch`). URL qui pourraient créer quelque chose dès l'ouverture (`/new`, `/nouveau`, `/create`, `/creer`, `/invite`) : découvertes mais **décochées**, l'utilisateur les coche s'il le veut. Le skill rappelle qu'on n'audite qu'un outil qu'on a le droit d'auditer, avec un compte de test.

## 8. Tests

`npm test` lance `node --test tests/*.test.mjs`, sans réseau.
- **Tests purs** (toujours lancés) : ΔE 2000 sur les 34 paires de Sharma ; contraste (seuils 18,5 et 18,67, 4,497 en échec) ; composition avec groupes d'opacité emboîtés ; PNG (décoder puis réencoder, uniformité) ; normalisation d'URL et gabarits ; regroupement des couleurs et des composants sur des mesures synthétiques ; échelles ; classifieur de l'annexe A ; expressions de rédaction (avec les faux positifs listés : `10:30`, `https://`, `3:1`) ; sceau et refus d'un bloc altéré.
- **Tests avec Chrome** (sautés proprement, `t.skip`, si `chrome.mjs trouver` échoue) : `tests/aide/serveur.mjs` sert `tests/pages/` sur `127.0.0.1` port 0 avec `node:http` ; Chrome est lancé avec `--host-resolver-rules="MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"`, donc aucun appel extérieur possible. Pages de test : contrastes (uni, translucide emboîté, dégradé, recouvrement positionné, `::before` peint, grand texte en gras), sept boutons presque pareils plus trois tailles légitimes, couleurs à ΔE 0,4 et 1,8, formulaires (placeholder seul, libellé sr-only, `autocomplete` invalide), noms accessibles (`aria-labelledby` multiple, contenu masqué), focus (`outline:none` sans remplacement, anneau `:focus-visible`, piège), cibles (icônes de 16 px à 8 et 4 px d'écart), bandeau de cookies factice, page dont une date change à chaque chargement, application monopage qui charge son contenu après 800 ms, lien « Se déconnecter » et URL `/supprimer` (le test vérifie qu'elles ne sont jamais ouvertes), sitemap et redirection vers une fausse connexion par cookie.
- **Test de reproductibilité** : collecter deux fois les pages de test, comparer les fichiers scellés octet par octet. Toute différence fait échouer le test.

## 9. Besoins, désaccords, risques

**Du designer** : la liste fermée des types de composants v1 (je propose boutons, liens-boutons, champs, cases, onglets) ; la mise en forme des planches « presque pareils » (je fournis extraits, effectifs et écarts écrits ; lui décide la lecture en 5 secondes) ; les grilles fermées des règles jugées ; la liste des seuils « sans source solide » qu'il accepte de garder en v1 ; ce qu'il veut voir des captures dans le rapport.

**Du développeur code** : le schéma de `referentiel/*.json` avec des seuils lisibles par machine (`{"mineur":…, "majeur":…}`, unité, sens) et un champ `stabilite` ; le format commun des constats ; l'usage partagé de `scripts/lib/couleurs.mjs` (une couleur « proche » doit l'être pareil dans les deux modes) ; ce dont il a besoin pour relier un constat web au code : je fournis sélecteur, classes, attributs `data-*`, texte, valeurs calculées et nom de composant quand le build le laisse lisible ; le filtre qui garantit que Gemba ne lance que les scripts du plugin.

**Désaccords avec le cadrage**
- « Mêmes résultats d'un ordinateur à l'autre » n'est vrai que pour la classe styles. La géométrie dépend des polices du système : je le mesure et le rapport le dit, plutôt que de le promettre.
- DPR 1 en mobile, pas 2 (même mesure en px CSS, captures quatre fois plus légères).
- « Captures du premier écran » ne suffit pas : il faut une capture brute pleine page par vue, locale et jamais lue par un agent, pour que chaque extrait corresponde à la mesure.
- Mesurer après « défilement complet » : plafonné à 10 000 px, sinon une liste infinie ne finit jamais.
- Question 6 (états cachés) : `non-observe` en v1, sans exception. Un mode « parcours autorisé sur compte de test » viendra après, avec une liste d'actions écrite par l'utilisateur.
- Score global : contre. Il agrège des classes de stabilité différentes et bougera d'un lancement à l'autre.

**Risques**
1. **Applications monopages et données vivantes** : stabilisation jamais atteinte, contenu qui change entre deux lancements, chiffres qui ne se reproduisent pas. Parade : plafonds, `instable`, zones mouvantes, empreintes de structure, encart de fiabilité.
2. **Effets de bord en session connectée** : une URL en GET qui agit, une déconnexion, une session qui expire pendant la collecte, une double authentification. Parade : pas de clic, liste noire appliquée aussi aux redirections, URL de création décochées, contrôle de session à chaque page.
3. **Regroupement des composants** : CSS-in-JS, Tailwind et bibliothèques tierces donnent des faux « presque pareils » (ou en cachent). Les seuils de distance sont sans source : calibrage obligatoire sur deux vrais produits avant de figer les gravités.
4. Coût et taille sur de gros produits (milliers de nœuds, boucle de tabulation) : budget de temps par vue et reprise (`--reprise`).
5. Contenus hors de portée : iframes d'une autre origine, canvas (Flutter web, éditeurs), shadow DOM fermé : `non-mesurable`, jamais conformes.
