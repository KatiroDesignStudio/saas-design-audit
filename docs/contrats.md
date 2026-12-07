# Contrats de données

Formats communs à tous les lots. Un lot qui a besoin d'un champ absent le demande au chef de projet ; il ne l'invente pas dans un autre format. Les exemples sont compacts : les vrais fichiers sont indentés (`ecrireJson` de `scripts/lib/commun.mjs`).

## 1. Conventions communes

- **Scripts** : `node <script> --audit <chemin de .audit> [options]`, ES modules, Node 22 sans dépendance. Sortie standard : un résumé JSON de 40 lignes au plus, rien d'autre. Messages d'erreur en français sur la sortie d'erreur. Codes de sortie : 0 fait, 1 partiel ou refus (relançable, le résumé dit pourquoi), 2 erreur d'usage.
- **Sceau** : `sceller()` et `sceauValide()` de `commun.mjs` (FNV-1a 32 bits du JSON canonique sans le champ `sceau`). Un fichier scellé ne contient ni date, ni durée, ni chemin absolu, ni nom de machine ; ces informations vont dans un fichier `*.diag.json` non scellé. Ce qui dépend de la machine (plateforme, version du navigateur, polices du système, instabilité d'une vue) n'entre dans aucun bloc scellé : même site, même état, même version du plugin, même version majeure de Chrome, mêmes polices, alors mêmes sceaux.
- **Tri** : listes triées de façon stable (compte décroissant, puis valeur en ordre octet), sauf mention contraire.
- **Chemins** : relatifs au dossier de l'audit (celui qui contient `.audit/`) ou au dépôt, séparateur `/`.
- **Couleurs** : hexadécimal sur 6 caractères, majuscules, sans `#` dans les données (`2563EB`), opaques après composition. Le rapport ajoute le `#`.
- **Identifiants** : pages `P001`…, éléments `e{n}` propres à une vue, candidats à juger `{REGLE}:{page}:{vue}:{n}` ou `{REGLE}:{n}` côté code.

## 2. Arborescence de `.audit/`

| Chemin | Écrit par | Lu par |
|---|---|---|
| `audit.json` | `preparer.mjs`, avec les réponses de l'utilisateur | tous les scripts, Andon |
| `navigateur/` | Chrome (profil dédié) | `scripts/web/` |
| `web/navigateur.json` | `chrome.mjs` | Andon (fiabilité) |
| `web/decouverte.json` | `decouvrir.mjs` | Genchi |
| `web/pages-proposees.json` | `decouvrir.mjs` (même format que `pages.json`) | Genchi |
| `web/pages.json` | `web/choisir.mjs` (choix de l'utilisateur), ou `decouvrir.mjs` en mode `tout` | `collecter.mjs`, Andon |
| `web/pages/{P}/{vue}.json`, `{vue}.diag.json` | `collecter.mjs` | `agreger.mjs` |
| `web/progression.json` | `collecter.mjs`, réécrit après chaque vue (non scellé : `etat` `en_cours`, `fait`, `incomplet` ou `interrompu`, `faites`, `total`, `enCours`) | `web/suivi.mjs` (lignes d'avancement relayées par Genchi) |
| `web/brut/` | `collecter.mjs` | scripts seulement, supprimé par `nettoyer.mjs` (avec `navigateur/`) |
| `web/captures/` | `collecter.mjs`, `agreger.mjs` | agents (extraits désignés), Andon |
| `web/regles.json` | `agreger.mjs` | `verdicts.mjs`, `relier.mjs`, Andon |
| `web/portrait.json` | `agreger.mjs` | Andon |
| `web/portrait.diag.json` | `agreger.mjs` (non scellé : `chrome`, `systeme`, `vuesInstables`, `motifsInstables`, `famillesSysteme`, `ecrituresBloquees`) | Andon (encart Fiabilité, résumé : `vuesInstables`, `ecrituresBloquees` ; facultatif) |
| `web/a-juger/{REGLE}.json` | `agreger.mjs` | Mura, Muri, Jidoka, `verdicts.mjs` |
| `code/scan.json`, `code/index.json` | `scanner.mjs` | `regles.mjs`, `relier.mjs` |
| `code/regles.json` | `code/regles.mjs` | `verdicts.mjs`, Andon |
| `code/liens.json` | `relier.mjs` | Andon |
| `code/a-juger/{REGLE}.json` | `code/regles.mjs`, `relier.mjs` | Muda, Jidoka, `verdicts.mjs` |
| `reponses/{agent}.json`, `reponses/jidoka-{analyste}.json` | l'agent nommé (mura, muri, muda) ; Jidoka, un fichier par analyste relu | `verdicts.mjs` |
| `verdicts.json` | `verdicts.mjs` | Andon |

Rien ne s'écrit à la main dans `.audit/` : le filtre des outils refuse toute écriture de la conversation et nomme le script à lancer ; un agent n'y écrit que son fichier de réponses.

Le rapport est écrit hors de `.audit/`, dans le dossier de l'audit : `rapport-audit-{hôte}.html`, ou, pour un audit du code seul (`site.url` null), `rapport-audit-{nom}.html` où `{nom}` est `site.nom` sans accents, en minuscules, mots reliés par des tirets. Le résumé d'Andon porte `signature` (texte de `textes.json`, `signature.web` ou `signature.code`), que le skill recopie tel quel en fin de conversation. En cas d'erreur, Andon imprime `{"erreur":"…"}` (plus `fichiers` pour un refus) et sort en code 1, sans trace de pile.

## 3. `audit.json`

```json
{"version":1,"plugin":"0.1.0","date":"2026-12-03",
 "site":{"url":"https://app.exemple.test/","nom":"Exemple"},
 "connexion":"aucune","compteTest":null,
 "typeProduit":"b2b","publicDeveloppeur":"non","langue":"fr-FR",
 "pages":{"mode":"choisir","liste":[],"exclusions":[]},
 "nomsPropres":["Exemple","Stripe"],
 "rapide":false,
 "depot":{"chemin":null,"front":null}}
```
Écrit par `node scripts/preparer.mjs --audit .audit (--url <adresse> | --sans-site) --nom <produit> [--connexion …] [--compte …] [--produit …] [--public …] [--langue …] [--pages …] [--rapide] [--noms-propres "A,B"] [--exclure "/a,/b"] [--depot <chemin>] [--front <dossier>] [--vues mobile,reflow] [--plateforme web|native]`. La date et la version du plugin viennent du script ; un `audit.json` existant est complété (seules les options données changent, la date reste). `nomsPropres` vaut `[site.nom]` par défaut. Dans un dépôt git, le script ajoute `.audit/` et `rapport-audit-*.html` au `.gitignore`.
Valeurs fermées : `connexion` aucune | compte-test ; `compteTest` neuf | donnees | inconnu | null ; `typeProduit` b2b | grand-public | interne | site-et-app ; `publicDeveloppeur` non | oui | en-partie ; `pages.mode` choisir | tout | liste | aucune. `aucune` : audit du code seul, sans audit web ; `site.url` peut alors valoir `null` (seulement dans ce cas), `site.nom` (nom du produit) reste obligatoire. `depot.chemin` est relatif au dossier de l'audit quand c'est possible, sinon absolu (ce fichier n'est jamais publié). `vues` (facultatif, absent = `["desktop","mobile","reflow"]`) : vues collectées, parmi ces trois, avec au moins `desktop` ou `mobile`. La vue de référence des règles mesurées sur une seule vue (formulaires, navigation, clavier, hiérarchie du regard, texte courant) est `desktop`, ou `mobile` sans elle (audit d'une application mobile : `--vues mobile,reflow`). Collecte, vérification et agrégation lisent ce champ ; `--vues` de collecter.mjs le remplace pour une passe. `plateforme` : `web` (par défaut, et pour un audit.json qui ne l'a pas) ou `native` (application mobile native, ou sa maquette web : `--plateforme native --vues mobile`). Les règles propres au web portent la condition `{"plateforme":["web"]}` et sortent en `non-applicable` pour une application native.

## 4. Référentiel (`plugins/saas-design-audit/referentiel/`)

Un fichier par domaine : `coherence.json`, `composants.json`, `redaction.json`, `ergonomie.json`, `accessibilite.json`, `code.json`, `alertes.json`. Plus `lexiques/` (verbes, synonymes, anglais d'interface, jargon, actions destructrices, sélecteurs de bandeaux, URL interdites, polices exclues des mesures de typographie, mots des liens d'aide ; ces cinq derniers sont la seule source : sans eux, les scripts refusent de travailler plutôt que de prendre une liste de secours) et `textes.json` (textes fixes du rapport : avertissements, légendes, vocabulaire des modes, domaines, vues, gravités, verdicts et statuts, signature du rapport et des résumés). Le vocabulaire n'a pas de copie dans les scripts : une clé absente de `textes.json` est notée et la clé brute s'affiche. Une entrée de `lexiques/urls-interdites.json` : `{"motif":"order","type":"interdite","mot":true}` ; `mot` (facultatif) : le motif doit former un mot entier ; `portee` (facultatif) : `navigation` pour ne refuser que les documents, toutes les requêtes sinon.

```json
{"version":1,"domaine":"coherence","regles":[
 {"id":"COH-COULEURS-PROCHES","domaine":"coherence","mode":"deduit","stabilite":"styles",
  "actif":true,"calibre":false,"conditions":null,
  "seuils":{"unite":"groupes","sens":"plus-est-pire","conseil":null,"mineur":1,"majeur":5,"bloquant":null},
  "graviteMax":"mineur",
  "juge":null,
  "lecteur":{"titre":"Des couleurs presque identiques coexistent",
             "valeur":"{valeur} paires de couleurs presque pareilles",
             "pourquoi":"…","queFaire":"…"},
  "sources":[{"nom":"CIEDE2000, Sharma et al. 2005","url":"https://…"}],
  "rgaa":null,"wcag":null,"fauxPositifs":"…"}]}
```

- `mode` : mesure | deduit | juge. `stabilite` : styles | geometrie | pixels | texte (code).
- `seuils` : la gravité est le plus haut niveau atteint (`valeur >= seuil` si `plus-est-pire`, `<=` si `moins-est-pire`) ; `null` = niveau non utilisé. Une règle « logique » (présence d'un défaut) porte `{"unite":"occurrences","sens":"plus-est-pire","mineur":1,…}`. `"strict":true` exclut le seuil (`>` ou `<`) : « plus de 80 caractères », « moins de 90 % ». Les seuils appliqués recopiés dans le résultat portent alors `"strict":"plus"` ou `"moins"`, et le rapport écrit « plus de » ou « moins de » devant.
- `parametres` (facultatif) : nombres de détection propres à la règle, lus par le script qui la mesure (`{"taillePx":16}` pour ERG-FRM-MOBILE-16, `{"plancherPx":14,"plancherGrandPublicPx":16}` pour ERG-TEXTE-CORPS). Un paramètre absent est une erreur : pas de valeur de secours dans les scripts.
- `graviteMax` : plafond. Si `calibre` vaut `false`, le plafond effectif est mineur (sauf domaine `alertes`).
- `conditions` : `{"typeProduit":["b2b","interne"]}`, `{"publicDeveloppeur":["non"]}`, `{"plateforme":["web"]}`, ou `null`. Une règle dont la condition n'est pas remplie sort en `non-applicable`. Une clé absente d'audit.json prend sa valeur par défaut (`plateforme` : `web`).
- `juge` (règles jugées ou confirmées) :
```json
{"agent":"muri","entree":"premier écran flou, 6 cadres numérotés",
 "questions":[{"id":"Q1","texte":"…","reponses":["A","B","EGAL"]}],
 "decisives":["Q1","Q2"],
 "verdict":[{"si":{"Q1":"NON"},"gravite":"majeur"},{"si":{"Q2":"NON"},"gravite":"mineur"}]}
```
`verdict` est lu dans l'ordre ; la première condition remplie donne l'écart et sa gravité ; aucune : sans écart. Une condition peut porter sur plusieurs questions (toutes doivent correspondre) ou sur un compte (`{"compte":{"reponse":"B","min":3}}` pour les grilles à paires).
- `lecteur` : textes avec accolades remplies par Andon à partir du résultat (`{valeur}`, `{seuil}`, `{pages}`, `{pagesTotal}`, `{occurrences}`, les champs de `valeur` quand c'est un objet, `{valeur.fichiers}`), et les nombres du référentiel de la règle (`{parametres.taillePx}`, `{seuils.mineur}`), pour qu'un texte ne recopie jamais un chiffre que le script lit ailleurs.

## 5. Résultat d'une règle (`web/regles.json` et `code/regles.json`)

```json
{"version":1,"mode":"web","referentiel":"a1b2c3d4","regles":[
 {"id":"RGAA-3.2","statut":"ecart","gravite":"majeur","valeur":7,
  "seuilApplique":{"mineur":1,"majeur":1},
  "portee":{"pages":4,"pagesTotal":18,"occurrences":7},
  "preuves":[{"page":"P003","vue":"desktop","e":"e88","selecteur":"main p.note",
              "valeur":"9AA0A6 sur FFFFFF : 2,61 pour 4,5","capture":"captures/P003-desktop-e88.png",
              "ancres":{"balise":"p","classes":"note text-gray-400","data":{},"texte":"Mis à jour…",
                        "declaration":{"propriete":"color","valeur":"#9aa0a6","feuille":"index.css"}}}],
  "preuvesTotal":7,"sceau":"…"}],
 "sceau":"…"}
```
- `statut` : ecart | sans-ecart | non-applicable | non-observe | non-mesurable | indetermine | a-juger.
- `gravite` : bloquant | majeur | mineur | conseil, seulement quand `statut` vaut `ecart`, sinon `null`.
- `valeur` : nombre, objet (coûts : `{"fichiers":14,"sites":37,"topologie":"disperse","tousFichiers":18}`) ou `null`.
- `preuves` : 20 au plus, triées ; côté code `{"fichier":"src/x.tsx","ligne":42,"extrait":"…80 caractères"}`. Jamais la valeur d'un secret.
- `referentiel` : empreinte FNV-1a des fichiers du référentiel lus, pour savoir avec quelles règles le résultat a été calculé.
- `code/regles.json` porte aussi `pile` : `{"cadriciel":"react","tailwind":3,"shadcn":true,"generateur":"lovable","couverture":"complet"}`, reprise de `code/scan.json` pour Andon.
- `code/scan.json` et `code/index.json` : fins de ligne CRLF ramenées à LF avant toute empreinte ou numéro de ligne ; tout texte relevé (JSX, CSS, attributs, extraits) passe par `masquerSecrets` (clés à préfixe connu, JWT, clés PEM entières, identifiants d'une adresse `scheme://utilisateur:mot@hôte`, valeur d'une affectation `secret|token|password|api_key… = "…"`). `fichiers.git` (scellé) vaut `ok` (liste de `git ls-files` lue), `absent` (pas de `.git` à la racine) ou `indisponible` (git non installé ou en échec, raison dans `scan.diag.json`) : il change l'alerte `.env` et la portée de `ALERTE-CLE-API`. Un `.env` suivi par git n'est lu que s'il est un fichier régulier du dépôt (jamais un lien symbolique).

## 6. `web/pages.json` et `web/portrait.json`

```json
{"version":1,"origine":"https://app.exemple.test",
 "pages":[{"id":"P001","url":"https://app.exemple.test/","gabarit":"/","titre":"Accueil","retenue":true}]}
```
Adresses normalisées : hôte en minuscules, sans `/` final, paramètres de suivi retirés et les autres triés, fragment retiré, sauf une route d'application (`#/ecran` ou `#!/ecran`) : chaque route est alors une page, au gabarit `/chemin#/route` (`/ecrans#/tr-01-accueil`). La liste interdite s'applique au chemin, aux paramètres et à la route. Avant un écran en `#/`, la collecte charge une page vide, pour que l'écran se charge entièrement et sans l'état du précédent.

```json
{"version":1,
 "pages":{"auditees":18,"vues":["desktop","mobile"]},
 "couleurs":{"distinctes":34,"presquePareilles":9,
   "texte":[{"hex":"1A1A1A","occurrences":212,"pages":18,"groupe":"g1","neutre":true,"defautNavigateur":false}],
   "fond":[],"bordure":[],
   "groupes":[{"id":"g4","representant":"2563EB","membres":["2563EB","2463EA"],"deMax":0.41}]},
 "typo":{"tailles":[{"px":14,"occurrences":180,"pages":18,"horsEchelle":false,"exemple":"Votre texte"}],
   "familles":{"Inter":281},"graisses":{"400":250,"600":31},"interlignes":{"20":150},
   "echelle":{"type":"modulaire","ratio":1.25}},
 "espacements":{"base":8,"valeurs":[{"px":8,"occurrences":120,"horsEchelle":false}]},
 "rayons":[{"px":6,"occurrences":14}],"ombres":[{"valeur":"0 1px 2px 000000 5%","occurrences":9}],
 "composants":[{"type":"bouton","groupe":"S1","planche":"captures/planches/S1.webp",
   "classes":[{"id":"T1","occurrences":40,"pages":12,"categorie":"reference","differences":[],"extrait":"captures/composants/T1.png"},
              {"id":"T4","occurrences":3,"pages":2,"categorie":"presque-pareil",
               "differences":[{"propriete":"rayon","valeur":"6px","reference":"8px"}],"extrait":"captures/composants/T4.png"}]}],
 "actionPrincipale":{"fond":"#2563EB","pages":12},
 "fiabilite":{"policesSysteme":[],"bandeaux":[],"zonesMouvantes":0,"vuesNonMesurees":[],"clavierTronque":[]},
 "sceau":"…"}
```
`pages.json` est écrit par `node scripts/web/choisir.mjs --audit .audit [--retirer P003,P007 | --liste <url1>,<url2>]` : la proposition de la découverte moins les pages retirées (`retenue: false`), ou une liste de l'utilisateur (même origine, hors liste interdite ; les autres adresses sont écartées et nommées). Son résumé donne `dureeMinutes`, la durée estimée de la collecte (pages retenues × 10 s, arrondie à la minute supérieure).
`actionPrincipale` : le fond le plus fréquent de l'action principale entre les vues (`pages` : nombre de vues où elle l'a), ou null ; l'audit du code s'en sert comme couleur principale quand le dépôt n'a pas de variable `--primary`. `fiabilite.clavierTronque` : vues où le parcours au clavier s'est arrêté au plafond de tabulations (fin de page non vérifiée).
`categorie` : reference | taille | variante | presque-pareil. Les catégories viennent du script ; Mura confirme seulement les « presque-pareil ».

## 7. Candidats à juger (`web/a-juger/{REGLE}.json`, `code/a-juger/{REGLE}.json`)

```json
{"version":1,"regle":"ERG-HIER-REGARD","agent":"muri",
 "grille":{"…":"copie du champ juge du référentiel : agent, entree, consignes, questions, decisives, verdict"},
 "candidats":[{"id":"ERG-HIER-REGARD:P003:desktop:1","page":"P003","vue":"desktop",
   "images":["captures/a-juger/ERG-HIER-REGARD-P003-desktop.webp"],
   "contexte":{"cadres":{"T":"titre principal « Projets »","P":"action principale « Créer un projet »","1":"titre « Récents »"}}}],
 "sceau":"…"}
```
`grille.consignes` porte les consignes de jugement propres à la règle : l'analyste et Jidoka lisent les mêmes, dans le même fichier. Les noms et repères du `contexte` sont ceux écrits sur les images (cadres T, P, 1 à 4 de la planche floue ; étiquettes « T3 · presque pareille à T2 » des planches de spécimens), pris à la même source. Côté code, `images` est vide et `contexte` porte des extraits de texte avec le composant ou la fonction qui les englobe (`{"a":{"fichier":"…","composant":"CarteProjet","lignes":"10-42","extrait":"…"},"b":{…}}`), 60 lignes au plus par extrait.
Pour `code/a-juger/LIENS.json`, chaque candidat porte aussi `cible` : `{"constat":"RGAA-3.2","exemple":2,"fichier":"src/x.tsx","ligne":88}`, le site jugé, pour qu'Andon applique le jugement sans dépendre de l'ordre.
Côté web, au plus un nombre fixe d'images par fichier : un candidat qui perdrait toutes ses images est retiré plutôt que jugé sans elles, et le fichier porte `retires` (nombre de candidats retirés). Un extrait à juger d'une seule couleur (aplat, bande vide) n'est pas écrit, et son candidat est écarté : le fichier porte `vides` (nombre de candidats écartés). Un fichier sans candidat n'est confié à aucun agent. Le résumé de `agreger.mjs` donne `aJuger.parAgent` (fichiers par analyste), `aJuger.candidats` et, s'il y en a, `aJuger.retires` et `aJuger.vides`.

## 8. Réponses d'un agent (`reponses/{agent}.json`)

```json
{"version":1,"agent":"muri",
 "reponses":[{"candidat":"ERG-HIER-REGARD:P003:desktop:1","regle":"ERG-HIER-REGARD",
              "reponses":{"Q1":"A","Q2":"EGAL"},"note":"facultatif, 120 caractères au plus"}]}
```
Une entrée par candidat qui lui est confié, sans en sauter. Seules les valeurs de la liste `reponses` de la question sont admises (`null`, `""`, `false` et tout nombre sont refusés, comme un fichier qui n'est pas un objet) ; un candidat illisible (image absente, extrait vide) reçoit `"reponses":{}` et une note. Pour décider, il faut une réponse aux questions décisives et à toutes celles que citent les lignes `verdict` (sinon le candidat sort `non-repondu`) ; seules les décisives sont comparées entre l'analyste et Jidoka. La note ne porte aucun mot de verdict (verdict, gravité, majeur, mineur, bloquant, sans écart, au féminin et au pluriel). Jidoka est lancé une fois par analyste : il écrit `reponses/jidoka-{analyste}.json` avec `"relit":"{analyste}"` (champ obligatoire pour lui, interdit aux autres), pour les seuls candidats confiés à cet analyste, sans lire aucun fichier de `reponses/`. Ses relectures d'un autre analyste, dans leurs propres fichiers, ne sont jamais réécrites. Aucun agent n'écrit un chiffre, un verdict ou une gravité.

## 9. `verdicts.json`

```json
{"version":1,"aJuger":{"web/a-juger/ERG-HIER-REGARD.json":"c0ffee12"},"verdicts":[
 {"candidat":"ERG-HIER-REGARD:P003:desktop:1","regle":"ERG-HIER-REGARD",
  "verdict":"ecart","gravite":"mineur","desaccords":[]}],
 "regles":[{"id":"ERG-HIER-REGARD","statut":"ecart","gravite":"mineur","ecarts":3,"aVerifier":1,"candidats":12}],
 "sceau":"…"}
```
`aJuger` : sceau de chaque fichier à juger utilisé, par chemin relatif à `.audit/` (clés triées). Andon refuse (code 1) un `verdicts.json` dont ces sceaux ne correspondent plus aux fichiers à juger présents (agrégation ou règles relancées sans rejuger) ; `verdicts.mjs` refuse un fichier de réponses qui cite un candidat absent, en demandant de relancer l'agent.
`verdict` : ecart | sans-ecart | a-verifier (réponses décisives différentes entre l'analyste et Jidoka) | non-repondu. Quand le verdict vaut ecart ou sans-ecart, `accord` porte les réponses communes aux questions décisives (`{"Q1":"OUI"}`, clés triées) ; il est absent sinon. La gravité d'une règle jugée est la plus haute de ses écarts, plafonnée comme en section 4.
