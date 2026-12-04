# Cadrage : saas-design-audit

Document de travail du chef de projet. Il fixe le but, les contraintes et une première architecture, que la table ronde (designer, développeur web, développeur code) discute avant toute fabrication. Ce qui est décidé à la table ronde est reporté dans `docs/table-ronde.md`, qui fait foi.

## 1. Le produit en une phrase

Un plugin Claude Code qui audite l'interface d'un outil existant (SaaS, outil interne, appli faite avec Lovable, Bolt ou v0) et rend un rapport HTML lisible en local : incohérences visuelles et rédactionnelles, ergonomie, accessibilité, puis, si le dépôt est fourni, la cause de chaque écart dans le code et le coût d'un changement.

## 2. Pour qui

- **Qui lance l'audit** : un fondateur, un PO, un designer ou un développeur, souvent sans culture design system. Il a une URL, parfois un dépôt.
- **Qui lit le rapport** : la même personne, son équipe, un client. Le rapport doit se comprendre sans jargon et se partager tel quel.
- **Contexte de lancement** : une démonstration en direct. Le plugin est public (catalogue katiro-studio), produit d'appel de Katiro Studio.

## 3. Deux modes, un seul plugin

| | Mode web | Mode code |
|---|---|---|
| Entrée | Une URL (et des identifiants de test si l'outil demande une connexion) | Le chemin d'un dépôt local |
| Voit | Ce que l'utilisateur subit : rendu, styles calculés, textes, contrastes, accessibilité | Ce qui produit le rendu : valeurs en dur, variables, composants recopiés, thème |
| Rend | Les écarts, avec leurs preuves (captures, éléments, chiffres) | La cause de chaque écart du mode web, et le coût d'un changement |
| Seul ? | Oui | Oui, mais il est plus utile après le mode web, dont il relit les constats |

Le mode code reste sur la **couche UI** (maturité design system du code). La qualité générale du code (architecture, tests, performances, sécurité) est hors périmètre, sauf une courte section « alertes hors périmètre » (clés exposées, `.env` commité, base sans règles d'accès), qui signale sans auditer.

## 4. Contraintes (non négociables)

1. **Mêmes résultats d'un ordinateur à l'autre.** Tout ce qui se compte est compté par des scripts fournis par le plugin, lancés tels quels. Aucun agent n'écrit son propre code de mesure, ni ne fait de calcul de tête. Même principe que figma-ui-kit (`docs/scripts-de-mesure.md` de ce plugin).
2. **Peu de tokens.** Les scripts font le gros du travail et écrivent sur disque. Les agents lisent des résumés courts (20 exemples au plus par constat) et des captures recadrées, jamais le DOM complet ni une capture pleine page.
3. **Le jugement est dit comme tel.** Chaque constat porte son mode : `mesuré` (script), `déduit` (regroupement, comparaison par script), `jugé` (regard d'un agent sur une capture, avec une grille fermée tirée du référentiel). Un jugement cite sa preuve.
4. **Aucune déclaration de conformité.** L'accessibilité est une aide, jamais un audit RGAA au sens légal. Le rapport le dit.
5. **Zéro dépendance à installer.** Node 22 et un navigateur Chromium déjà installé (Chrome, Edge, Brave, Chromium). Pas de npm install, pas de téléchargement de navigateur.
6. **Partout où tourne Claude Code** : terminal, application de bureau, IDE. Le plugin ne dépend ni du navigateur intégré de l'application, ni d'une extension.
7. **Dépôt public** : aucune donnée privée, aucun nom de client, aucun résultat d'essai dans le dépôt (`essais/` est ignoré).
8. **Français**, sans tiret cadratin. Vouvoiement dans le rapport (il se partage).

## 5. Le navigateur

Les scripts Node pilotent le Chromium installé par le protocole DevTools (Chrome DevTools Protocol), avec le WebSocket natif de Node 22.

- Profil de navigateur dédié à l'audit, dans le dossier de l'audit (`.audit/navigateur/`), jamais le profil personnel de l'utilisateur.
- **Connexion** : si l'outil demande une connexion, le plugin ouvre une fenêtre visible sur la page de connexion, l'utilisateur se connecte lui-même (le plugin ne tape jamais de mot de passe), puis l'audit tourne sans fenêtre avec les cookies de ce profil. Le profil est supprimé à la fin si l'utilisateur le veut.
- **Stabilité** : tailles de fenêtre fixes (desktop 1440 × 900, mobile 390 × 844), langue et fuseau fixes, animations coupées, mouvement réduit, attente du réseau calme et des polices, défilement complet pour charger les images différées, puis mesure.
- Le navigateur intégré de l'application de bureau, s'il existe, sert seulement à **montrer** le rapport.

## 6. L'équipe (personnages)

Vocabulaire du lean (système de production de Toyota), distinct des 5S de figma-ui-kit. Ce sont des mots japonais d'usage courant dans la littérature de gestion ; on n'utilise ni le nom ni les marques de Toyota.

**Skills** (parlent à l'utilisateur, pilotent) :

| Personnage | Commande | Rôle |
|---|---|---|
| Genchi (現地, sur place) | `/saas-design-audit:web` | UX/UI Audit Lead : cadrage, collecte, analyses, rapport |
| Kaizen (改善, amélioration) | `/saas-design-audit:code` | Front-end Audit Lead : audit du dépôt, lien avec le mode web, coût du changement |

**Agents** (lancés par les skills, jamais directement) :

| Personnage | Rôle | Écrit |
|---|---|---|
| Gemba (現場, le terrain) | Web Collector : lance les scripts de collecte, vérifie que chaque page est bien mesurée | rien d'autre que ce que rendent les scripts |
| Mura (斑, irrégularité) | Consistency Analyst : couleurs, typo, espacements, composants presque pareils, vocabulaire | `constats/mura.json` |
| Muri (無理, surcharge) | Ergonomics Analyst : hiérarchie, formulaires, navigation, états, critères ergonomiques | `constats/muri.json` |
| Pokayoke (ポカヨケ, détrompeur) | Accessibility Analyst : RGAA, partie automatique et critères à juger | `constats/pokayoke.json` |
| Muda (無駄, gaspillage) | Code Analyst : valeurs en dur, composants recopiés, thème, coût du changement | `constats/muda.json` |
| Jidoka (自働化, arrêter la ligne au défaut) | Audit Reviewer : lecture seule, vérifie preuves, chiffres et gravités avant le rapport | `revue.json` |

**Étapes nommées** : Nemawashi (根回し, consultation préalable) pour les questions de départ ; Andon (行灯, la lampe qui signale) pour le rapport HTML, produit par script.

## 7. Déroulé proposé

### Mode web
1. **Nemawashi** : questions de départ (section 8), écrites dans `.audit/audit.json`.
2. **Connexion** si besoin (fenêtre visible, l'utilisateur se connecte).
3. **Découverte** (script) : liens de la page d'entrée, de la navigation, du pied de page et du sitemap ; regroupement des URL en gabarits (`/projets/123` et `/projets/456` donnent `/projets/:id`) ; l'utilisateur valide la liste.
4. **Collecte** (Gemba, scripts) : chaque page, en desktop et en mobile : mesures, textes, contrôles d'accessibilité automatiques, captures du premier écran, extraits des composants.
5. **Agrégation** (script) : histogrammes, regroupements de couleurs proches, échelles, composants presque pareils, contrôles de rédaction, évaluation de chaque règle mesurée contre son seuil.
6. **Analyses** (Mura, Muri, Pokayoke, en parallèle) : relisent les résultats mesurés de leur domaine, jugent les règles `jugé` sur les captures avec la grille du référentiel, écrivent leurs constats.
7. **Revue** (Jidoka) : chaque constat a une preuve, chaque chiffre vient d'un script, pas de doublon entre agents, gravités cohérentes.
8. **Andon** (script) : rapport HTML dans `rapport/`.
9. **Présentation** par Genchi : 8 lignes, les 3 constats qui coûtent le plus, le lien vers le rapport.

### Mode code
1. **Nemawashi** court : chemin du dépôt, partie front si monorepo. Relit `.audit/audit.json` s'il existe.
2. **Scan** (script) : pile technique, valeurs en dur, variables, taux de valeurs reliées, composants recopiés, thème, coût du changement, alertes.
3. **Analyse** (Muda) : rattache chaque constat du mode web à sa cause, juge les doublons de composants, écrit ses constats.
4. **Revue** (Jidoka), puis **Andon** : le même rapport s'enrichit d'une partie code.

## 8. Questions de départ (Nemawashi), à discuter

- URL de départ ; pages ou parcours à couvrir (tout ce qui est trouvé, ou une liste) ; parties à exclure.
- Connexion nécessaire ? Si oui, un compte de test (jamais un compte réel avec des données de clients).
- Type de produit et public (outil interne, SaaS B2B, grand public), pour les règles qui en dépendent.
- Langue de l'interface (déduite de `lang`, confirmée).
- Le dépôt est-il disponible ?
- Dossier de l'audit.

## 9. Données (proposition)

Tout est dans `.audit/` du dossier de l'audit. Chaque fichier a un seul propriétaire.

| Fichier | Propriétaire | Contenu |
|---|---|---|
| `audit.json` | skill | Réponses de Nemawashi, version du plugin, dates |
| `web/pages.json` | script | Pages découvertes et retenues |
| `web/pages/{id}/{vue}.json` | script | Mesures d'une page dans une vue (desktop, mobile), scellées |
| `web/captures/` | script | Premier écran par page et par vue, extraits recadrés |
| `web/regles.json` | script | Résultat de chaque règle mesurée ou déduite : valeur, seuil, statut, preuves (20 au plus) |
| `code/scan.json`, `code/regles.json` | script | Idem pour le dépôt |
| `constats/{agent}.json` | agent | Constats, au format commun |
| `revue.json` | Jidoka | Écarts de la revue |
| `rapport/index.html` | script | Le rapport |

Un **référentiel** versionné dans le plugin (`referentiel/*.json`) donne pour chaque règle : identifiant, intitulé, domaine, mode, seuil, gravité par défaut, source, consigne de jugement, faux positifs connus. Les scripts y lisent les seuils, les agents les consignes, le rapport les intitulés et les sources. Un seul endroit à changer.

## 10. Questions ouvertes pour la table ronde

1. Quelles règles en v1 ? La recherche en propose environ 260. Il faut un premier lot qui tienne, testable sur un vrai site, et une liste « après la v1 ».
2. Faut-il un score global ? Risque : un chiffre unique se discute mal et se compare mal entre sites.
3. Comment présenter les composants presque pareils pour qu'un non-designer comprenne en 5 secondes ?
4. Quelles captures, à quelle taille, pour garder peu de tokens et un rapport lisible ?
5. Comment le mode code relie-t-il un constat web à sa cause (sélecteur, classes, texte) de façon fiable ?
6. Que faire des états qu'on ne voit pas sans agir (erreurs de formulaire, confirmation de suppression) ?
7. Rapport en un seul fichier HTML (images intégrées) ou un dossier ?

## 11. Recherche

Dans `docs/recherche/` : ergonomie et hiérarchie, accessibilité (RGAA 4.1.2), rédaction d'interface, cohérence visuelle et code. Plusieurs seuils y sont marqués « sans source solide » ou « à confirmer » : ils restent des propositions tant qu'un essai sur de vrais sites ne les a pas calibrés.
