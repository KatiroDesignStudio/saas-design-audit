# Table ronde : conception du mode code (développeur front-end)

Position du développeur code, avant fabrication. Ce document tranche ; ce qui est retenu passe dans `docs/table-ronde.md`. Les seuils marqués « calibrage » viennent de la recherche (« sans source solide ») et restent provisoires jusqu'à l'essai sur trois vrais dépôts (deux Lovable, un fait main).

## 1. Règles du mode code en v1

### 1.1 Principe

Le mode code ne refait pas les mesures de cohérence du mode web (`COH-*`). Ce qui s'affiche se mesure dans le navigateur ; le dépôt dit **pourquoi** et **combien coûte la correction**. Sans mode web, le rapport code donne la maturité et les coûts, sans verdict de cohérence visuelle. Aucune règle de design n'est bloquante ; seules des alertes hors périmètre peuvent l'être.

Termes communs à toutes les règles :
- **Fichier compté** : retenu par le parcours (section 2.2), hors tests, stories, démos (`*.test.*`, `*.spec.*`, `*.stories.*`, `__tests__/`, `e2e/`, `cypress/`, `playwright/`, `demo/`, `examples/`) ; ceux-là sont comptés à part, jamais jugés.
- **Définition de token** : déclaration `--x: valeur` (où qu'elle soit), `$x:` (Sass), `@x:` (Less), entrée de `theme` dans `tailwind.config.*` lue sans l'exécuter, bloc `@theme` (Tailwind 4), fichiers `tokens.*`, `theme.{ts,js}`, `*.tokens.json`. Une valeur littérale dans une définition de token n'est jamais « en dur ».
- **Rôle** : token au nom sémantique (`--primary`, `bg-primary`, `text-muted-foreground`, `var(--border)`). **Échelle** : palette ou échelle par défaut de Tailwind (`bg-blue-600`, `p-4`, `text-sm`, `rounded-md`). **En dur** : littéral (`#2563eb`, `13px`) hors définition de token et hors repli de `var(--x, #fff)`, ou classe arbitraire (`bg-[#2563eb]`, `mt-[13px]`). `bg-[var(--x)]` compte comme rôle.
- **Graphiques et marques** : couleurs des fichiers qui importent `recharts`, `chart.js`, `@nivo/*`, `apexcharts`, `d3`, et `fill`/`stroke` de SVG en ligne : sous-compte séparé, hors gravité.

### 1.2 Règles gardées

| Identifiant | Mode | Définition exacte | Seuils (calibrage) et gravité |
|---|---|---|---|
| CODE-TAUX-RELIE | mesuré | Par catégorie (couleur, typo, espacement, rayon, ombre) : occurrences rôle, échelle, en dur. Occurrence = une déclaration CSS, une paire d'objet de style ou une classe utilitaire. Taux couleur = rôle ÷ total ; taux des autres = (rôle + échelle) ÷ total | Couleur : ≥ 90 % sain, 70 à 90 conseil, 40 à 70 mineur, < 40 majeur. Typo, espacement : ≥ 90 % sain, 75 à 90 conseil, 50 à 75 mineur, < 50 majeur. Aucun token de rôle défini (Tailwind pur) : mineur, formulé comme un choix d'architecture |
| CODE-COULEURS-EN-DUR | mesuré | Occurrences de couleurs en dur dans les fichiers comptés : hex, `rgb()`, `hsl()`, `oklch()`, couleurs nommées CSS (sauf `transparent`, `currentColor`, `inherit`), classes arbitraires de couleur. Contexte exigé (déclaration, objet de style, chaîne de classes, gabarit CSS-in-JS), jamais `href`, `id`, `url(#…)`. Rend aussi les valeurs distinctes, groupées à ΔE00 ≤ 2 | 0 à 5 sain, 6 à 30 mineur, > 30 majeur. Sous-compte `components/ui/` affiché à part |
| CODE-VALEURS-RECONNUES | déduit | Littéral égal à la valeur d'un token défini : même couleur sRGB 8 bits (ΔE00 < 0,5) ou même longueur en px (rem × base). Preuve : « `#2563EB` à la ligne 42 vaut `--primary` » | 1 à 10 occurrences mineur, > 10 majeur |
| CODE-TOKEN-ORPHELIN | mesuré | `var(--x)` sans repli dont aucune définition `--x:` n'existe dans le dépôt, ni dans une chaîne JS (`'--x'`, `setProperty`). Exclus : `--tw-*`, `--radix-*`, variables des paquets du `package.json` reconnus (liste du référentiel) | Mineur ; majeur si la variable sert une couleur ou un fond (le style casse sans bruit) |
| CODE-THEME-SOMBRE | mesuré | Applicable si un mode sombre existe (`darkMode`, `@custom-variant dark`, `.dark`, `[data-theme=dark]`, `prefers-color-scheme: dark`, `next-themes`). Couverture = variables de couleur du clair redéfinies dans le sombre ÷ variables de couleur du clair | 100 % sain ; < 100 % majeur, avec la liste des variables manquantes. Non applicable sinon (le coût 5 en parle) |
| CODE-COMPOSANTS-DIVERS | mesuré | Pour bouton et champ texte. Implémentation = composant exporté nommé `*Button`, `*Btn`, `*Input`, `*Field` qui rend une balise native (`<button`, `<input`) et ne rend pas le composant de base. Base = `ui/button`, `ui/input`, sinon le plus importé. Taux d'usage = balises de la base et de ses enveloppes ÷ (idem + balises natives hors implémentations). `<input>` : types texte seulement | Implémentations : 1 sain, 2 mineur, ≥ 3 majeur. Taux : ≥ 90 % sain, 60 à 90 mineur, < 60 majeur |
| CODE-COMPOSANTS-RECOPIES | déduit, puis jugé | Signature de structure par composant (balises en préordre, noms de props, texte en `T`, expressions en `E`). Doublon exact : même signature dans deux fichiers, 40 jetons au moins. Candidat : Jaccard des trigrammes ≥ 0,8. `components/ui/` exclu. 10 paires au plus, les plus longues d'abord | Muda confirme ou écarte chaque paire sur extraits. 1 à 3 groupes confirmés mineur ; ≥ 4, ou un groupe de 4 copies, majeur |
| CODE-STYLES-INLINE | mesuré | `style={{…}}`, `style="…"`, `:style`, dont toutes les valeurs sont littérales (le dynamique est compté à part et jamais jugé) | > 10 mineur, sinon sain. Jamais majeur |
| CODE-COUT-* (5) | déduit | Section 1.4 | 1 à 3 fichiers sain, 4 à 10 mineur, > 10 majeur |

### 1.3 Règles reportées après la v1

- `COH-*` côté code (couleurs distinctes, échelles d'espacement et de typo, rayons, ombres) : doublon avec le mode web, qui mesure ce qui s'affiche. Le scan en garde l'inventaire pour relier les constats, pas de verdict.
- `CODE-IMPORTANT` : peu parlant pour le lecteur visé, bruit des surcharges de bibliothèques. Compté dans `scan.json`, pas de règle.
- `CODE-SHADCN` en tant que règle : « modifié » sans référence amont est une heuristique faible, et Lovable modifie ces fichiers par conception. Ses parties utiles sont réparties (parité clair et sombre dans THEME-SOMBRE, doublon de rôle dans COMPOSANTS-DIVERS, sous-compte `ui/` dans COULEURS-EN-DUR). Les composants `ui/` installés et jamais importés sont listés, sans gravité.
- `ALERTE-CLE-DANS-BUNDLE` : `dist/` souvent absent, risque de lire de gros fichiers minifiés ; v2.
- Champs autres que texte, `Select`, `Modal`, `Card` dans COMPOSANTS-DIVERS : v2, une fois bouton et champ calibrés.

### 1.4 Coût d'un changement (le message clé)

**Site d'édition** : endroit qu'un développeur doit ouvrir et modifier. Une définition de token compte 1 ; ses usages par `var()` ou classe de rôle comptent 0. Une occurrence littérale ou une classe de palette qui porte la valeur compte 1. **Coût** = (fichiers distincts, sites). **Topologie** : `un point` (1 fichier), `peu de points` (2 ou 3), `dispersé` (plus de 3), `inconnu` (référence introuvable). Chaque coût est rendu deux fois : sur tous les fichiers comptés, et sur les seuls fichiers **atteints** depuis un point d'entrée (graphe d'imports, 2.4). Le rapport affiche le second (les ~50 composants shadcn installés d'office par Lovable gonfleraient sinon chaque chiffre) et dit l'écart. Gravité sur les fichiers atteints. Le rapport donne toujours la liste des fichiers : le chiffre se vérifie à la main.

| Changement | Référence | Sites comptés |
|---|---|---|
| 1. Changer la couleur principale (`CODE-COUT-COULEUR-PRINCIPALE`) | Dans l'ordre : `--primary` (formats `222 47% 11%` de shadcn 3, `hsl()`, `oklch()`), `colors.primary` du config, `--color-primary` de `@theme` ; sinon le paramètre `--primaire` (couleur du bouton principal mesurée par le mode web) ; sinon `inconnu`, jamais de devinette | Définitions de la référence ; littéraux à ΔE00 ≤ 2 ; classes de palette dont la valeur par défaut est à ΔE00 ≤ 2 (`bg-blue-600`), tous préfixes de couleur et modificateurs `/50` compris ; classes arbitraires à ΔE00 ≤ 2. `theme-color`, manifeste, favicon : listés à part |
| 2. Changer la police (`CODE-COUT-POLICE`) | Déclarations de police : `fontFamily` du config, `--font-*`, `@font-face`, `<link>` vers un service de polices, `next/font` | Chaque déclaration (1 site) ; chaque `font-family` littérale hors token ; chaque classe `font-[…]` ; chaque `fontFamily` d'objet de style. Polices monospace et d'icônes exclues |
| 3. Changer l'arrondi des boutons (`CODE-COUT-ARRONDI-BOUTONS`) | Le composant bouton de base (`ui/button`, sinon le plus importé) | Si son arrondi passe par un token (`rounded-md` relié à `var(--radius)` par le config ou `@theme`) : la définition du token ; sinon le fichier du bouton. Plus chaque fichier où une instance surcharge l'arrondi (`<Button className="… rounded-…">`), chaque `<button` natif portant `rounded-*`, chaque règle CSS sur `button` ou `[class*=btn]` avec `border-radius` |
| 4. Ajouter un mode sombre, ou le compléter (`CODE-COUT-MODE-SOMBRE`) | Couleurs qui ne passent pas par une variable | Chaque fichier qui contient un littéral de couleur ou une classe de palette (`bg-white`, `text-gray-900`) sans variante `dark:` du même préfixe dans la même chaîne de classes ; + 1 pour le jeu de variables sombres s'il n'existe pas ; + 1 pour la configuration (`darkMode`) si elle manque |
| 5. Revoir l'état de focus (`CODE-COUT-FOCUS`) | Règles de focus | Chaque fichier qui (ré)écrit le focus : `:focus`, `:focus-visible`, `focus:*`, `focus-visible:*` (ring, outline, border, shadow). Sous-compte transmis à Pokayoke, jamais jugé ici : `outline-none` ou `outline: none` sans remplaçant dans la même chaîne ou le même bloc |

Seuils sur les fichiers atteints (calibrage) : 1 à 3 sain, 4 à 10 mineur, > 10 majeur. Formulation imposée par le référentiel : « Changer la couleur principale : 14 fichiers à modifier (37 endroits). Avec un token unique, ce serait 1 fichier. » Le rapport précise que c'est une estimation par lecture du texte, sans compilation.

## 2. Architecture

### 2.1 Fichiers

Dans `plugins/saas-design-audit/scripts/`, Node 22 sans dépendance, fonctions communes dans `lib/commun.mjs` (sceau, JSON canonique, histogrammes, déjà en place).

| Fichier | Rôle |
|---|---|
| `code/scanner.mjs` | Point d'entrée. `node scanner.mjs --depot <chemin> --audit <.audit> [--front apps/web] [--primaire #2563EB] [--base-rem 16]`. Écrit `code/scan.json` et `code/index.json`. Codes de sortie : 0 fait, 1 erreur, 2 choix du front requis (monorepo), 3 dépôt trop gros |
| `code/regles.mjs` | Vérifie les sceaux de `scan.json`, évalue chaque règle contre `referentiel/code.json`, écrit `code/regles.json`. Relancé seul quand un seuil change |
| `code/relier.mjs` | Lit les ancres de `web/regles.json` et `code/index.json`, écrit `code/liens.json`. Relancé seul après un nouveau passage du mode web |
| `lib/code/parcours.mjs`, `gitignore.mjs` | Liste des fichiers, exclusions, tailles |
| `lib/code/pile.mjs` | Détection de la pile technique |
| `lib/code/decoupe.mjs` | Lexique JS, CSS, HTML, blocs Vue et Svelte (2.5) |
| `lib/code/classes.mjs`, `tailwind.mjs` | Chaînes de classes, analyse d'une classe, palettes et échelles par défaut (`donnees/tailwind-v3.json`, `tailwind-v4.json`) |
| `lib/couleurs.mjs` | Lecture des couleurs, Lab D65, ΔE00 : **partagé avec le mode web**, un seul exemplaire |
| `lib/code/graphe.mjs`, `composants.mjs`, `couts.mjs`, `alertes.mjs` | Graphe d'imports, composants, coûts, alertes |

Règle d'or : **le plugin n'exécute jamais le code du dépôt audité** (ni `tailwind.config.ts`, ni `vite.config`, ni `npm`). Tout se lit comme du texte. Un config calculé par une fonction est marqué `configNonLue` et le scan prend les valeurs par défaut de Tailwind.

### 2.2 Parcours du dépôt

- Racine : `--front` s'il est donné, sinon le dépôt. Tri des chemins relatifs en ordre d'octets, séparateur `/` sur tous les systèmes.
- Toujours ignorés : `node_modules`, `.git`, `dist`, `build`, `out`, `.next`, `.nuxt`, `.svelte-kit`, `.output`, `.vercel`, `.netlify`, `.turbo`, `.cache`, `coverage`, `storybook-static`, `vendor`, `.audit`, `essais`. Liens symboliques non suivis.
- `.gitignore` : lu par notre propre lecteur (racine et sous-dossiers ; `*`, `**`, `?`, `/` initial et final, `!`). Pas `git ls-files` pour le parcours : il dépend du `core.excludesFile` de chaque machine, donc pas reproductible. Git ne sert qu'à l'alerte `.env` versionné, s'il est présent.
- Extensions lues : `.css .scss .sass .less .pcss .js .jsx .ts .tsx .mjs .cjs .vue .svelte .astro .html`, plus `package.json`, `components.json`, `tailwind.config.*`, `tsconfig.json`, `vite.config.*`, `supabase/migrations/*.sql`, `.env*` (pour les alertes seulement). Le reste est ignoré sans être ouvert.
- Écartés avec motif dans `scan.json > fichiers.ignores` : plus de 512 Ko, minifiés (`.min.`, ou ligne moyenne de plus de 500 caractères), générés (`@generated`, `auto-generated` dans les 5 premières lignes, `*.d.ts`), binaires (octet nul dans les 8 premiers Ko).
- Plus de 20 000 fichiers retenus : arrêt, code 3, message qui propose `--front`. Cible : 5 000 fichiers en moins de 10 secondes.
- Monorepo : détecté par `workspaces`, `pnpm-workspace.yaml`, `turbo.json`, `nx.json`, `lerna.json`. Les paquets qui dépendent de `react`, `vue`, `svelte`, `next`, `nuxt`, `astro` ou `vite` sont des fronts candidats. Plusieurs candidats sans `--front` : code 2 et `code/front-candidats.json` ; Kaizen pose la question (Nemawashi). Le front retenu entraîne les paquets du dépôt qu'il déclare en dépendance (`workspace:*` ou nom identique), par exemple `packages/ui`.

### 2.3 Détection de la pile

À partir de `package.json` (racine et front fusionnés) et de fichiers témoins, chaque élément avec sa preuve (`fichier`, `cle`) : cadriciel (`react`, `next`, `vue`, `nuxt`, `svelte`, `@sveltejs/kit`, `astro`, `@angular/core`), Tailwind et sa version (majeure du `package.json`, ou `@import "tailwindcss"` et `@theme` pour la 4), shadcn (`components.json`, dossier de `aliases.ui`), CSS-in-JS (`styled-components`, `@emotion/*`, `@stitches/*`, `@vanilla-extract/*`), bibliothèques (`@mui/*`, `@chakra-ui/*`, `antd`, `bootstrap`), CSS Modules (`*.module.css`), Sass, Supabase, générateur (Lovable : `lovable-tagger` ; Bolt : `.bolt/` ; sinon `indéterminé`, v0 n'a pas de témoin fiable).

Niveau de prise en charge écrit dans `scan.json > pile.couverture` et repris dans le rapport : `complet` (React, Vue, Svelte, HTML et CSS, Tailwind 3 et 4, shadcn), `partiel` (CSS-in-JS : gabarits et objets lus, thèmes JS lus comme tokens ; Angular, Astro : CSS et classes seulement), `non pris en charge` (le reste, signalé sans chiffres).

### 2.4 Graphe d'imports

Points d'entrée : `<script src>` de `index.html`, `src/main.*`, `src/index.*`, et tous les fichiers sous `app/`, `pages/`, `src/routes/`, `src/pages/` des cadriciels à routage par fichier. Imports lus : `import … from '…'`, `import('…')`, `require('…')`, `@import` CSS. Résolution : chemins relatifs, alias de `tsconfig.json > paths` et de `vite.config` (`'@': … 'src'` lu par expression régulière), `@/` vers `src/` par défaut, extensions et `index.*` essayés dans un ordre fixe. Import non résolu : paquet externe, ignoré. Aucun point d'entrée trouvé : graphe désactivé, tout est « atteint », et c'est écrit.

### 2.5 Analyse légère : le découpage

Pas de parseur externe. `decoupe.mjs` remplace les commentaires par des espaces en gardant les retours à la ligne (les numéros de ligne restent justes), puis rend des morceaux typés avec leur ligne :
- **JS, TS, JSX** : automate à états (code, chaîne `'` et `"`, gabarit `` ` `` avec `${}` imbriqués, commentaires, expression régulière littérale reconnue après `( , = : [ ! & | ? { } ;` ou un mot-clé). Rend les littéraux de chaîne, les gabarits avec leur étiquette (`styled.div`, `css`, `tw`), les balises JSX ouvrantes (nom et attributs, accolades équilibrées), les objets de style (`style={{}}`, `sx={{}}`, `styled.x({})`), les textes JSX.
- **Chaînes de classes** : littéraux dans `className=`, `class=`, `:class`, `class:`, `cn()`, `clsx()`, `classnames()`, `twMerge()`, `cva()` (tous les littéraux de l'appel, variantes comprises) ; plus tout littéral de 2 mots au moins dont **chaque** mot se lit comme une classe Tailwind connue (attrape `const variantes = { primaire: "bg-blue-600 text-white" }`).
- **Classe Tailwind** : variantes retirées (`hover:`, `dark:`, `md:`, `data-[…]:`, `[&>svg]:`), `!` retiré, `-` négatif, modificateur `/50` ; puis préfixe et valeur classés en rôle, échelle, en dur ou inconnue. `text-sm` (typo) et `text-red-500` (couleur) se distinguent par la valeur.
- **CSS, SCSS, Less** : pile de blocs (sélecteur ou règle @), déclarations `propriété: valeur`, `@apply` lu comme une chaîne de classes, `@media` gardés comme contexte (les points de rupture ne sont jamais « en dur »).
- **Vue, Svelte, Astro** : blocs `<template>`, `<script>`, `<style>` séparés par balises de premier niveau, puis le découpage du type. **HTML** : `<style>`, `style="…"`, `class="…"`, textes.

Limites assumées, écrites dans le rapport : classes construites par concaténation (`` `bg-${couleur}-500` ``) non vues ; config Tailwind calculé ; thème JS d'une bibliothèque (MUI, Chakra) lu seulement s'il est un objet littéral ; préprocesseurs avec fonctions (`darken($x, 10%)`) comptés comme en dur ; aucune résolution de la cascade.

## 3. Relier le web au code

`relier.mjs` prend chaque exemple d'un constat du mode web et cherche ses sites dans `code/index.json`. Il essaie les ancres dans cet ordre et garde le meilleur niveau ; 5 candidats au plus par exemple.

| Ancre (fournie par le mode web) | Recherche dans le dépôt | Niveau |
|---|---|---|
| Attribut de source : `data-lov-id`, `data-component-path`, `data-inspector-*` (`fichier:ligne`) | Lecture directe | certain |
| Classe de CSS Modules `Bouton_primaire__x7Ab2` | Fichier `Bouton.module.*`, classe `.primaire` | certain |
| `data-testid`, `id`, `aria-label`, autre `data-*` stable | Littéral exact dans une balise | certain si unique |
| Texte de l'élément (normalisé : espaces réduits) | Texte JSX ou littéral exact ; sinon clé de traduction dans `locales/*.json` puis ses appels `t('…')` | probable, certain si unique et croisé avec une classe |
| Classes de l'élément | Les 3 classes les plus rares du dépôt (fréquence inverse) présentes dans `class` ; fichiers dont une chaîne contient les 3 ; score Jaccard | probable |
| Déclaration d'auteur (`var(--primary)`, `hsl(var(--primary))`) | Définition du token et ses usages | probable |
| Valeur seule (couleur, px) | Littéraux et classes de même valeur (ΔE00 < 0,5, px exact) | candidat, jamais seul en preuve |

Ce que le mode web doit donc collecter, **pour les exemples des constats seulement** (20 au plus par constat, pas toute la page) :
- `classes` : la liste exacte de l'attribut `class`, non triée ; `balise` ; `id` ; tous les attributs `data-*` (valeurs tronquées à 120 caractères) ; `aria-label` ; `texte` direct (80 caractères).
- `styles` : valeurs calculées concernées, la couleur **brute** (`rgba` d'origine) et la couleur composée sur le fond.
- `declarations` : la déclaration d'auteur qui gagne pour la propriété en cause, par `CSS.getMatchedStylesForNode` du protocole DevTools (valeur écrite, par exemple `hsl(var(--primary))`, et nom de la feuille). C'est l'ancre la plus fiable vers un token, même en production.
- `remBase` : `font-size` calculé de `html`. `environnement` : présence d'attributs de source sur la page (`data-lov-id`), pour dire au lecteur que l'URL de prévisualisation donne de meilleurs liens.
- `primaire` : couleur de fond du bouton principal le plus fréquent, passée à `--primaire`.

Ce qui ne marchera pas, et que le rapport dit « cause non retrouvée » plutôt que de deviner : CSS-in-JS compilé à classes hachées (`sc-bdfBwQ`, `css-1x2y3z` sans étiquette, Stitches, vanilla-extract) ; portée Vue `data-v-…` et Svelte `svelte-…` (le hachage ne se remonte pas, les autres ancres restent) ; classes construites dynamiquement ; textes venus de la base de données ou d'un CMS ; contenus d'`iframe`, de `canvas`, du shadow DOM ; Tailwind avec `prefix` mal lu. Un lien `candidat` n'est jamais présenté comme une cause : Muda le confirme sur l'extrait ou l'écarte.

## 4. Formats

Tous les fichiers sont écrits par script, scellés par bloc (FNV-1a 32 bits du JSON canonique sans le champ `sceau`, `lib/commun.mjs`). Aucun chemin absolu, aucune date, aucun nom de machine. `empreinteDepot` = FNV-1a de la liste triée `(chemin, taille, fnv1a(contenu))` : deux lancements sur le même état du dépôt la retrouvent. Les paramètres font partie du bloc scellé. `regles.mjs` refuse un `scan.json` dont un sceau est faux (code 1, liste `invalides`) ; Andon refuse un `regles.json` faux.

**`code/scan.json`** (inventaire, 80 Ko visés, lu par les scripts et par Muda pour `pile` et `couts` seulement) :
```json
{"version":1,"script":"scanner.mjs v1","parametres":{"front":".","baseRem":16,"primaire":null},"empreinteDepot":"9f3a1c22",
 "pile":{"cadriciel":"react","tailwind":3,"shadcn":true,"generateur":"lovable","couverture":"complet","preuves":[{"fichier":"package.json","cle":"devDependencies.lovable-tagger"}],"sceau":"…"},
 "fichiers":{"comptes":214,"atteints":151,"tests":12,"ignores":{"taille":1,"minifie":2,"genere":3},"sceau":"…"},
 "tokens":{"couleur":31,"rayon":1,"police":2,"espacement":0,"liste":[{"nom":"--primary","valeur":"#2563EB","fichier":"src/index.css","ligne":14}],"sceau":"…"},
 "theme":{"sombre":true,"manquantsSombre":["--sidebar-ring"],"sceau":"…"},
 "occurrences":{"couleur":{"role":240,"echelle":88,"enDur":84,"graphiques":19},"espacement":{"echelle":1480,"enDur":150},"sceau":"…"},
 "couts":{"couleurPrincipale":{"reference":{"source":"token","nom":"--primary","valeur":"#2563EB"},"tous":{"fichiers":18,"sites":44},"atteints":{"fichiers":14,"sites":37},"liste":["src/pages/Index.tsx"]},"sceau":"…"},
 "alertes":[{"id":"ALERTE-SERVICE-ROLE","fichier":"src/lib/admin.ts","ligne":3,"type":"JWT role=service_role","longueur":219}]}
```

**`code/regles.json`** (ce que Muda lit, 30 Ko visés, 20 preuves au plus par règle, extraits de 80 caractères) :
```json
{"version":1,"referentiel":"code v1","empreinteDepot":"9f3a1c22","regles":[
 {"id":"CODE-COUT-COULEUR-PRINCIPALE","mode":"déduit","statut":"majeur","valeur":{"fichiers":14,"sites":37,"topologie":"dispersé","tousFichiers":18},
  "seuil":"fichiers atteints : 1 à 3 sain, 4 à 10 mineur, > 10 majeur","preuves":[{"fichier":"src/pages/Index.tsx","ligne":42,"extrait":"className=\"bg-[#2563eb] text-white\""}],"preuvesTotal":37,"sceau":"…"},
 {"id":"CODE-THEME-SOMBRE","mode":"mesuré","statut":"non-applicable","valeur":null,"preuves":[],"preuvesTotal":0,"sceau":"…"}]}
```
`statut` vaut `sain`, `conseil`, `mineur`, `majeur`, `bloquant` ou `non-applicable`. Les preuves sont triées par fichier puis ligne.

**`code/liens.json`** (20 Ko visés) : `{"liens":[{"constat":"COH-COULEURS-PROCHES","exemple":3,"niveau":"probable","ancre":"declaration","sites":[{"fichier":"src/index.css","ligne":14}]}],"sceau":"…"}`.

**`code/index.json`** : toutes les occurrences (valeur, classe, texte, attribut, `fichier:ligne`), sans limite de taille, **jamais lu par un agent** ; seuls `regles.mjs` et `relier.mjs` le lisent.

Proposition pour le format commun des constats : un constat de Muda cite `{"regle":"CODE-COUT-COULEUR-PRINCIPALE"}` et Andon va chercher les chiffres dans `regles.json`. Muda ne recopie aucun nombre, donc ne peut ni se tromper ni calculer de tête.

## 5. Alertes hors périmètre

Gardées en v1, toutes `mesuré`, toujours dites « indice à vérifier » :

| Identifiant | Détection | Gravité |
|---|---|---|
| ALERTE-SERVICE-ROLE | JWT (`eyJ…\.…\.…`) dont la partie centrale, décodée en base64url, porte `"role":"service_role"` ; ou `sb_secret_` ; ou une variable `*SERVICE_ROLE*` lue dans `src/` ou préfixée `VITE_`, `NEXT_PUBLIC_`, `PUBLIC_` | bloquant |
| ALERTE-CLE-API | Préfixes à longueur connue : `sk-` (20 caractères et plus après), `sk-ant-`, `sk_live_`, `rk_live_`, `AKIA` + 16, `ghp_` + 36, `xox[baprs]-`, en-tête de clé privée PEM. Jamais par entropie | bloquant dans un fichier versionné ou sous `src/` |
| ALERTE-ENV-COMMITE | `git ls-files` rend un `.env*` (hors `.example`, `.sample`, `.template`) ; sans git : `.env*` présent et `.gitignore` sans règle `.env`, signalé « non vérifiable » | majeur ; bloquant s'il contient une des deux alertes ci-dessus |
| ALERTE-RLS-ABSENTE | Dans `supabase/migrations/*.sql`, lus dans l'ordre : `create table` sans `enable row level security` sur la même table ; ou `create policy … using (true)` hors `for select` | majeur |

Jamais alertés : clé `anon` (JWT `role=anon`), `sb_publishable_`, `pk_live_`, `AIza…` (clé Google, publique par conception), fichiers `*.md`, tests, `.env.example`, valeurs de remplacement (`x{4,}`, `your`, `example`, `placeholder`, `changeme`). CVE-2025-48757 concerne la RLS avec la clé publique, pas `service_role` : le texte ne mélange pas les deux.

**Aucune valeur n'est écrite**, ni dans `.audit/` (même `index.json`), ni dans le rapport, ni sur la sortie du script : seulement l'identifiant, le fichier, la ligne, le type décodé et la longueur. Pas d'extrait, même masqué (quatre caractères d'une clé à préfixe connu n'apportent rien et apprennent quelque chose). Rien n'est envoyé en réseau. Le texte du rapport est fixé dans le référentiel, pas rédigé par un agent : « Hors périmètre de cet audit design. Un script a repéré un indice à vérifier dans `src/lib/admin.ts`, ligne 3 : une clé Supabase de type service_role semble présente dans le code envoyé au navigateur. Ce n'est pas une analyse de sécurité : faites vérifier par une personne compétente avant toute mise en ligne. Le script ne voit ni l'historique git, ni la configuration réelle de Supabase, ni les secrets de l'hébergeur. »

## 6. Tests

`node --test tests/*.test.mjs`, sans dépendance. Dépôts de démonstration dans `tests/fixtures/`, chacun avec `attendu.json` (chiffres exacts attendus, écrits à la main avant le code). Les fichiers qui ressemblent à des secrets ne sont **pas** dans le dépôt public : `tests/aide/secrets.mjs` les fabrique au lancement dans une copie temporaire (JWT non signés construits à la volée), pour ne déclencher ni les scanners de GitHub ni un faux signal.

| Dépôt | Contenu | Ce que le test vérifie |
|---|---|---|
| `react-tailwind-shadcn/` | Vite, Tailwind 3, `lovable-tagger`, `components.json`, `index.css` avec `:root` et `.dark` (une variable oubliée), `ui/button` (cva), `ui/input`, `ui/card` jamais importé, `CustomButton` natif en `bg-[#2563eb]`, deux pages qui recopient la même carte, `bg-blue-600`, `style={{color:'#2563eb'}}`, `<Button className="rounded-full">`, `outline-none` seul, client Supabase avec clé `anon`, une migration avec une table sans RLS, un `.gitignore` qui exclut un dossier piégé | Pile et preuves ; chaque compte de `attendu.json` ; VALEURS-RECONNUES trouve `#2563eb` = `--primary` ; parité sombre rend la variable manquante ; 2 implémentations de bouton ; 1 groupe recopié ; les 5 coûts avec leur liste de fichiers, `ui/card` hors des fichiers atteints ; RLS oui, clé `anon` non ; avec les secrets fabriqués : SERVICE-ROLE et ENV-COMMITE levées, et la chaîne du secret absente de tout fichier sous `.audit/` |
| `vue-css/` | Vue 3 et Vite, SFC `<style scoped>` avec variables CSS et quelques littéraux, `:style`, `:class` objet, un token orphelin, textes dans `locales/fr.json` | Découpage des blocs SFC, numéros de ligne justes ; orphelin trouvé, repli `var(--x, #fff)` non compté ; `:style` statique et dynamique séparés ; lien par texte via la clé de traduction |
| `css-pur/` | Sans `package.json` : `index.html`, deux CSS, un JS ; aucun token, `button` stylé dans deux fichiers, `:focus { outline: none }` | Pile `html-css` sans erreur ; taux relié 0, formulé comme choix d'architecture ; coût couleur principale `inconnu` sans `--primaire`, chiffré avec ; coûts dispersés |
| `monorepo/` (minuscule) | `pnpm-workspace.yaml`, `apps/web`, `apps/admin`, `packages/ui` | Code 2 et `front-candidats.json` sans `--front` ; avec `--front apps/web`, `packages/ui` inclus |

Tests transverses :
- `code-decoupe.test.mjs` : `//` dans une chaîne, gabarits imbriqués, expression régulière littérale, JSX dans un ternaire, commentaire JSX ; lignes conservées.
- `code-tailwind.test.mjs` : variantes, `!`, `/50`, arbitraires, `[&>svg]:` exclu, `text-sm` contre `text-red-500`, palettes 3 et 4.
- `couleurs.test.mjs` (commun avec le web) : les 34 paires de Sharma pour ΔE00, format `222 47% 11%`, `oklch()` vers sRGB.
- `code-determinisme.test.mjs` : deux lancements, puis une copie du dépôt créée dans l'ordre inverse sous un autre chemin, avec `TZ` et `LANG` changés : `scan.json`, `regles.json`, `liens.json` identiques à l'octet.
- `code-sceau.test.mjs` : un nombre modifié dans `scan.json`, `regles.mjs` sort en code 1 avec le bloc en cause.
- `code-taille.test.mjs` : 3 000 fichiers générés en dossier temporaire : `regles.json` sous 30 Ko, 20 preuves au plus, moins de 15 secondes.
- `code-relier.test.mjs` : un `web/regles.json` simulé avec une ancre par ligne du tableau de la section 3, y compris `sc-bdfBwQ` (attendu : « cause non retrouvée ») et une valeur seule (attendu : `candidat`).
- `code-alertes.test.mjs` : chaque cas de la liste « jamais alertés » ne lève rien.
- `code-securite.test.mjs` : aucun module de `scripts/code/` n'appelle `import()` sur un fichier du dépôt audité, ni `child_process` hors `git ls-files`.

## 7. Besoins, désaccords, risques

**Du designer** : les phrases des 5 coûts pour un non-designer et leur mise en page (chiffre, liste de fichiers dépliable, comparaison « avec un token unique ») ; le choix d'afficher un taux relié ou seulement les coûts en tête de la partie code ; la manière de présenter un lien `probable` sans le faire passer pour une certitude ; une relecture des seuils sur les trois dépôts d'essai.

**Du développeur web** : les ancres de la section 3 dans chaque exemple de `web/regles.json`, avec un format fixé ensemble ; `getMatchedStylesForNode` pour les exemples ; couleur brute et composée ; `remBase` et `primaire` ; un seul `lib/couleurs.mjs` (Lab, ΔE00, lecture `hsl` sans fonction et `oklch`) ; le même format de preuve `{fichier|selecteur, ligne, extrait}` des deux côtés.

**Désaccords avec le cadrage** :
1. Le « Scan » de l'étape 2 devient trois scripts (`scanner`, `regles`, `relier`) : changer un seuil ou refaire le mode web ne doit pas obliger à relire le dépôt.
2. Deux fichiers de plus dans `.audit/code/` : `index.json` (script, jamais lu par un agent) et `liens.json`.
3. Le mode code ne rend pas de verdict de cohérence visuelle (`COH-*`) : le cadrage le laisse entendre par « Mode code seul : oui ». Seul, il rend maturité, coûts et alertes.
4. Muda ne juge les doublons que sur les paires proposées par le script, et ne recopie aucun chiffre (référence à la règle).
5. « Base sans règles d'accès » : le dépôt ne montre que les migrations. On parle d'indice, jamais de base ouverte.
6. Pas de score global, côté code non plus : la ligne de tête est le coût de la couleur principale.

**Risques** :
1. **Un chiffre de coût faux en démonstration** (classes dynamiques, composants morts, config calculé). Parade : fichiers atteints, liste des fichiers toujours visible, essai sur trois vrais dépôts Lovable avant le webinaire.
2. **Des liens web vers code décevants en production** (classes hachées, pas d'attribut de source) : beaucoup de « candidat ». Parade : niveaux de confiance, `getMatchedStylesForNode`, conseiller l'URL de prévisualisation.
3. **Une alerte de secret fausse, ou pire un secret recopié** dans un rapport qu'on partage. Parade : décodage du type, liste blanche, aucune valeur écrite, test qui cherche le secret dans tout `.audit/`.
4. Maintenance des palettes Tailwind 3 et 4 et des formats de shadcn embarqués : versionnés dans `donnees/`, vérifiés par test.
