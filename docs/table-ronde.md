# Table ronde : décisions

Arbitrage du chef de projet après les positions du designer (`table-ronde/designer.md`), du développeur web (`table-ronde/dev-web.md`) et du développeur code (`table-ronde/dev-code.md`). Ce document fait foi. Les trois positions restent la référence pour le détail (algorithmes, grilles, formats d'exemple) tant qu'elles ne contredisent pas ce qui suit. Les formats de données sont fixés dans `contrats.md`.

## D1. L'équipe

Les personnages sont de deux sortes : ceux qui jugent (des agents, donc un modèle) et ceux qui comptent (des scripts, donc toujours le même résultat). On le dit à l'utilisateur.

| Personnage | Sorte | Rôle |
|---|---|---|
| Genchi (現地) | skill `web` | UX/UI Audit Lead : Nemawashi, collecte, analyses, rapport, présentation |
| Kaizen (改善) | skill `code` | Front-end Audit Lead : scan du dépôt, lien avec le mode web, coûts |
| Mura (斑) | agent | Consistency Analyst : confirme ou écarte les candidats de cohérence (composants presque pareils, synonymes) |
| Muri (無理) | agent | Ergonomics Analyst : répond aux grilles fermées des règles jugées sur capture |
| Muda (無駄) | agent | Code Analyst : confirme ou écarte les composants recopiés et les liens incertains vers le code |
| Jidoka (自働化) | agent | Audit Reviewer : seconde passe à l'aveugle sur tout ce qu'un agent a jugé |
| Gemba (現場) | scripts | Collecte dans le navigateur (`scripts/web/`) |
| Pokayoke (ポカヨケ) | scripts | Contrôles d'accessibilité, sans jugement de modèle en v1 |
| Andon (行灯) | script | Le rapport HTML |
| Nemawashi (根回し) | étape | Questions de départ |

Pokayoke n'est pas un agent en v1 (position du designer, retenue) : juger la pertinence d'une alternative ou d'un titre par un modèle n'est pas reproductible et ressemblerait à un audit RGAA. Gemba n'est pas un agent : la collecte est entièrement scriptée et son résumé tient en 40 lignes, Genchi la lance lui-même.

## D2. Qui écrit quoi

- **Tout le texte du rapport vient du référentiel** (`referentiel/*.json`) : titre pour le lecteur, « pourquoi ça compte », « que faire », formules des coûts, avertissements. Andon remplit les accolades avec les chiffres de `regles.json`. Aucun agent ne rédige le rapport.
- **Les agents ne rendent jamais de verdict ni de chiffre.** Ils répondent aux questions fermées d'une grille (OUI, NON, ou une valeur d'une liste), par candidat. Le script `verdicts.mjs` calcule le verdict à partir des réponses.
- **Double passe** : l'analyste répond, puis Jidoka répond à la même grille sans voir les premières réponses. Réponses décisives différentes : « à vérifier », jamais un écart.
- Genchi et Kaizen écrivent seulement `audit.json` (réponses de Nemawashi) et leur présentation dans la conversation.

## D3. Pas de score global

Un portrait en comptes bruts à la place (couleurs, tailles de texte, variantes de bouton, constats par gravité), stable d'un audit à l'autre du même site, qui permet un « avant, après » honnête.

## D4. Gravités

- Gravités : bloquant, majeur, mineur, conseil.
- **Plafond** : une règle dont le seuil n'a pas de source solide porte `calibre: false` et ne dépasse pas mineur. Exception : les alertes hors périmètre.
- Les 3 constats « à traiter en premier » sont choisis par script : gravité, puis pages touchées, puis occurrences, puis identifiant.

## D5. Aucune action sur l'outil audité

V1 : aucun clic, aucune saisie, aucun envoi de formulaire, aucun bandeau accepté. Seules touches : Tab et Maj+Tab. Liste noire d'URL (déconnexion, suppression, API, etc.) appliquée aussi après redirection ; URL de création (`/new`, `/create`…) découvertes mais décochées. Les états cachés (erreurs, succès, confirmations) sont « non observés » et listés avec la façon de les voir. L'envoi de formulaires vides sur compte de test est reporté après la v1.

## D6. Connexion et données

- La connexion se fait par l'utilisateur, dans une fenêtre visible ; le plugin ne tape jamais de mot de passe.
- **Compte réel refusé** à Nemawashi : les captures montreraient des données de clients dans un rapport fait pour circuler.
- Le profil du navigateur (cookies) reste dans `.audit/navigateur/`, jamais dans le rapport ; Genchi propose de le supprimer à la fin.

## D7. Navigateur et stabilité

Protocole de `dev-web.md` section 3, retenu tel quel : DPR 1 partout ; vues desktop 1440 × 900 et mobile 390 × 844, plus la vue reflow 320 × 640 pour le seul critère 10.11 ; défilement plafonné à 10 000 px ; animations figées dans leur état final ; bandeaux de cookies masqués après une capture ; zones mouvantes exclues de la rédaction. Chaque règle porte sa classe de stabilité (`styles`, `geometrie`, `pixels`) ; le rapport ouvre sur un encart « Fiabilité de la mesure ». Chromium 120 ou plus, Node 22 ou plus.

## D8. Captures

Capture brute pleine page et capture sans texte par vue, locales, jamais lues par un agent, supprimées à la fin. Extraits recadrés dans la brute prise au moment de la mesure. Premier écran réduit pour le rapport (960 de large) et pour un agent (720). Planches de composants composées par Chrome. Un agent reçoit 12 images au plus.

## D9. Le rapport (Andon)

Un seul fichier HTML, images WebP intégrées, aucune ressource externe, feuille d'impression ; 15 Mo et 120 images au plus (au-delà, 5 exemples par constat, et c'est dit). Ordre et anatomie d'un constat : `designer.md` section 3, retenus tels quels (L'essentiel, Le portrait, À traiter en premier, constats par domaine, Accessibilité avec l'avertissement légal en tête et en pied, partie code, Ce qui n'a pas été vérifié, Méthode). Planche de spécimens pour les composants presque pareils. Vouvoiement.

**Vocabulaire** : on dit écart, constat, à vérifier, non observé, aucun écart relevé. On n'écrit jamais conforme, conformité, score, note, violation, critique. Modes affichés : « Mesuré », « Comparé entre pages », « Jugé sur capture ».

## D10. Mode code

Retenu tel que `dev-code.md` le décrit : trois scripts (`scanner`, `regles`, `relier`), le code audité n'est jamais exécuté, coûts calculés sur les fichiers atteints depuis un point d'entrée (et sur tous, pour l'écart), cinq coûts types, pas de verdict de cohérence visuelle côté code, alertes sans aucune valeur écrite nulle part. Le mode web collecte les ancres (`classes`, `data-*`, texte, déclaration d'auteur qui l'emporte) **pour les preuves seulement**.

## D11. Nemawashi (questions de départ)

Liste de `designer.md` section 5, sauf la question 9 (envoi de formulaires, reportée). Deux écrans au plus, options cliquables. Le dépôt est proposé à la fin ; Kaizen relit `audit.json` et ne repose pas ce qui y est.

## D12. Règles de la v1

**Web** : la liste de `designer.md` section 1 (72 règles), avec ces changements :
- retirées : `ERG-COH-ACTIONS-POSITION` (impossible de façon fiable sans parcours), `ERG-ETAT-STABILITE` (le CLS varie d'un lancement à l'autre) ;
- `TXT-ERREUR-CAUSE-SOLUTION`, `TXT-ERREUR-CODE-TECHNIQUE`, `TXT-ERREUR-GENERIQUE`, `ERG-FRM-ERREUR-STRUCTURE`, `ERG-ETAT-VIDE` : conditionnelles, le plus souvent « non observé » en v1 ;
- `TXT-CASSE-FR-PHRASE` s'appuie sur la liste de noms propres validée à Nemawashi ; sans elle, conseil.

Soit 70 règles web, dont 4 jugées (`ERG-HIER-REGARD`, `ERG-ETAT-VIDE`, `ERG-SIGN-ICONE-CONVENTION`, `TXT-ERREUR-CAUSE-SOLUTION`) et 2 confirmées par Mura (`COH-VARIANTES-INCOHERENTES`, `TXT-TERME-SYNONYMES`).

**Code** : la liste de `dev-code.md` section 1.2 (8 règles et 5 coûts, soit 13) et les 4 alertes de la section 5.

**Après la v1** : les listes « après la v1 » des trois positions, réunies dans `docs/apres-v1.md`.

## D13. Calibrage avant publication

Les seuils marqués « sans source solide » sont des propositions. Avant le webinaire : un essai sur au moins trois vrais produits (dont deux faits avec Lovable ou Bolt), puis on ne corrige que ce que l'essai montre. La reproductibilité se teste : deux collectes des pages de test locales doivent donner des fichiers scellés identiques à l'octet.

## D14. Fabrication

| Lot | Qui | Dossiers |
|---|---|---|
| Référentiel et lexiques | designer | `referentiel/` |
| Collecte et agrégation web | développeur web | `scripts/web/`, `tests/` (fichiers `web-*`), `tests/pages/` |
| Scan du dépôt | développeur code | `scripts/code/`, `scripts/lib/code/`, `tests/` (fichiers `code-*`), `tests/fixtures/` |
| Rapport (Andon) et verdicts | développeur rapport | `scripts/rapport/`, `scripts/verdicts.mjs`, `tests/` (fichiers `rapport-*`) |
| Skills, agents, filtres | chef de projet | `skills/`, `agents/`, `hooks/` |

`scripts/lib/commun.mjs` et `scripts/lib/couleurs.mjs` sont communs et écrits avant les lots ; on ne les modifie qu'en le signalant aux autres.
