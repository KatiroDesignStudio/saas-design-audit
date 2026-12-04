# SaaS Design Audit

[Français](#français) · [English](#english)

---

## Français

Une équipe d'agents IA pour Claude Code qui **audite l'interface d'un outil en ligne** (SaaS, outil interne, appli faite avec Lovable, Bolt ou v0) : dans un vrai navigateur, puis, si tu as le dépôt, dans son code. Le résultat est un rapport HTML d'un seul fichier, lisible hors ligne et à partager.

> **Bêta.** Vos retours sont les bienvenus.

### À quoi ça sert

| Audit | Ce qu'il mesure | Ce qu'il ne fait pas |
|---|---|---|
| **Web** (navigateur) | Cohérence visuelle (couleurs, tailles de texte, espacements, composants presque pareils), rédaction (verbes des boutons, synonymes, messages d'erreur), ergonomie, accessibilité (RGAA 4.1.2, une aide et non un audit de conformité) | Cliquer, saisir, envoyer un formulaire |
| **Code** (dépôt) | Valeurs en dur, part des valeurs reliées à une variable, composants recopiés, thème clair et sombre, coût d'un changement (couleur principale, police, arrondi des boutons, mode sombre, focus) | Exécuter le code, juger l'architecture, les tests ou la sécurité |

Les deux audits se complètent : le navigateur dit ce qui s'affiche, le code dit pourquoi et combien coûte de le corriger.

### Prérequis

| | Ce qu'il faut |
|---|---|
| **Claude Code** | [Installé](https://claude.com/claude-code), dans le terminal ou l'application |
| **Node.js** | Version 22 ou plus |
| **Navigateur** | Chrome, Edge, Brave ou Chromium, installé sur l'ordinateur |
| **Droit d'auditer** | Un outil qui est le tien, ou que tu as le droit d'auditer |
| **Connexion** | Pour les pages connectées, un **compte de test** : les captures vont dans un rapport fait pour circuler |

### Installer

```bash
claude plugin marketplace add KatiroDesignStudio/katiro-claude-code-plugins
```
```bash
claude plugin install saas-design-audit@katiro-studio
```
Puis ouvre une nouvelle session Claude Code.

### Utiliser

| Tu écris | Ce qui se passe | Commande |
|---|---|---|
| « Fais un audit UX de app.exemple.com » | Quatre questions, la découverte des pages, la collecte dans le navigateur, puis le rapport | `/saas-design-audit:web` |
| « Audite le code de mon appli : ~/projets/mon-app » | Lecture du dépôt sans rien exécuter, coûts des changements, liens avec l'audit web | `/saas-design-audit:code` |

Avec un compte de test, une fenêtre de navigateur dédiée s'ouvre : tu te connectes toi-même, l'agent ne voit ni ne tape jamais ton mot de passe.

### L'équipe

| Nom | Titre | Rôle | Nature |
|---|---|---|---|
| **Genchi** | UX/UI Audit Lead | Mène l'audit web, te pose les questions | Ta conversation |
| **Kaizen** | Front-end Audit Lead | Mène l'audit du code | Ta conversation |
| **Gemba** | | Ouvre les pages, mesure et capture | Scripts |
| **Pokayoke** | | Contrôles d'accessibilité | Scripts |
| **Mura** | Consistency Analyst | Tranche les composants presque pareils et les synonymes | Agent, Sonnet |
| **Muri** | Ergonomics Analyst | Juge la hiérarchie, les états vides, les icônes, les messages d'erreur | Agent, Sonnet |
| **Muda** | Code Analyst | Tranche les composants recopiés et les liens entre écart et code | Agent, Sonnet |
| **Jidoka** | Audit Reviewer | Refait chaque jugement à l'aveugle | Agent, Sonnet |
| **Andon** | | Écrit le rapport | Script |

Les noms viennent du vocabulaire du lean : ce sont des mots japonais d'usage courant, employés ici pour nommer des rôles.

### Les garanties

- **Aucune action sur l'outil audité** : les scripts ouvrent des adresses et appuient sur Tab, rien d'autre. Les adresses de déconnexion, de suppression ou d'envoi sont écartées.
- **Les mêmes chiffres partout** : tout ce qui se compte est mesuré par des scripts fournis avec le plugin, sans dépendance à installer. Le même outil, dans le même état, donne les mêmes chiffres sur n'importe quel ordinateur.
- **Les agents ne font que répondre** : ils répondent à des grilles fermées sur des captures ou des extraits préparés par les scripts. Le verdict et la gravité sont calculés par un script, et un second agent refait chaque jugement sans voir le premier. Un désaccord donne « à vérifier », jamais un écart.
- **Un rapport sans invention** : chaque phrase du rapport vient du référentiel du plugin (règle, source, pourquoi, que faire). Pas de note globale : des constats, leur portée et leur preuve.
- **Le code audité n'est jamais exécuté**, et aucun secret n'est recopié : les indices hors périmètre (clés exposées) donnent un fichier et une ligne, jamais une valeur.
- **Un filtre du plugin** limite chaque agent à son seul fichier de réponses, sans terminal, sans web et sans tes connecteurs.
- **Tes données restent chez toi** : tout est écrit dans un dossier `.audit/` à côté de toi. À la fin, l'agent propose de supprimer le profil du navigateur et les captures brutes.

### Licence

MIT. Fait par [Katiro Studio](https://www.katiro.studio/).

---

## English

A team of AI agents for Claude Code that **audits the interface of an online tool** (SaaS, internal tool, app built with Lovable, Bolt or v0): in a real browser, then, if you have the repository, in its code. The result is a single-file HTML report, readable offline and easy to share. The report is written in French.

> **Beta.** Feedback welcome.

### What it is for

| Audit | What it measures | What it does not do |
|---|---|---|
| **Web** (browser) | Visual consistency (colors, text sizes, spacing, near-duplicate components), copy (button verbs, synonyms, error messages), ergonomics, accessibility (RGAA 4.1.2, a help and not a compliance audit) | Click, type, submit a form |
| **Code** (repository) | Hardcoded values, share of values tied to a variable, copied components, light and dark theme, cost of a change (primary color, font, button radius, dark mode, focus) | Run the code, judge architecture, tests or security |

### Requirements

| | What you need |
|---|---|
| **Claude Code** | [Installed](https://claude.com/claude-code), in the terminal or the app |
| **Node.js** | Version 22 or later |
| **Browser** | Chrome, Edge, Brave or Chromium, installed on the computer |
| **Right to audit** | A tool you own, or are allowed to audit |
| **Login** | For logged-in pages, a **test account**: screenshots end up in a report meant to be shared |

### Install

```bash
claude plugin marketplace add KatiroDesignStudio/katiro-claude-code-plugins
```
```bash
claude plugin install saas-design-audit@katiro-studio
```
Then open a new Claude Code session.

### Use

| You type | What happens | Command |
|---|---|---|
| "Run a UX audit of app.example.com" | Four questions, page discovery, collection in the browser, then the report | `/saas-design-audit:web` |
| "Audit the code of my app: ~/projects/my-app" | Reads the repository without running anything, change costs, links with the web audit | `/saas-design-audit:code` |

### Guarantees

- **No action on the audited tool**: scripts open addresses and press Tab, nothing else.
- **Same numbers everywhere**: everything that can be counted is measured by scripts shipped with the plugin, with no dependency to install.
- **Agents only answer**: closed grids on screenshots or excerpts prepared by the scripts. Verdicts are computed by a script, and a second agent redoes each judgment blind.
- **No invented text**: every sentence of the report comes from the plugin's rule catalogue. No global score.
- **The audited code is never run**, and no secret is ever copied.

### License

MIT. Made by [Katiro Studio](https://www.katiro.studio/).
