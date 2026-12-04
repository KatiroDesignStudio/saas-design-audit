# Règles de rédaction d'interface (microcopy, UX writing) : recherche pour l'audit de textes d'interface

Date de la recherche : 2026-12-03. Public : le plugin qui lit le DOM rendu et détecte les incohérences de vocabulaire et de rédaction.

## 0. Lecture honnête des sources

Plusieurs sites officiels ont refusé la lecture automatique pendant cette recherche. Chaque source porte donc un statut.

| Statut | Signification |
|---|---|
| LU | Page ouverte et lue pendant cette session |
| EXTRAIT | Seul un extrait de moteur de recherche a été vu |
| NON LU | Connu, mais page inaccessible ou illisible ici. À vérifier avant de citer comme norme |

Sources et statuts :

- GOV.UK, composant bouton : https://design-system.service.gov.uk/components/button/ (LU). Texte du bouton en sentence case, qui décrit l'action (« Save and continue », « Continue », « Sign in »). La page ne mentionne pas « Submit ».
- W3C, WCAG 2.2, 2.4.4 But du lien (selon le contexte) : https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html (LU). Un texte générique comme « Read more » peut passer si le contexte programmatique le précise ; le contexte donné hors du lien, ailleurs dans la page, est un échec listé (F63).
- OQLF, Principes de rédaction pour le Web : https://vitrinelinguistique.oqlf.gouv.qc.ca/25035/banque-de-depannage-linguistique/la-redaction-et-la-communication/redaction-pour-le-web/principes-de-redaction-pour-le-web (LU, via résumé). « Cliquez ici » déconseillé ; libellés courts et courants ; exemples de libellés courts à l'infinitif (« voir mon panier », « télécharger un document ») ; impératif avec « vous » dans le texte courant ; titres sans ponctuation finale en général. Aucune règle formelle pour les boutons.
- OQLF, Distinction entre l'impératif et l'infinitif : https://vitrinelinguistique.oqlf.gouv.qc.ca/24208/la-grammaire/le-verbe/modes/imperatif/distinction-entre-limperatif-et-linfinitif (EXTRAIT). On a parfois le choix entre les deux ; il faut les employer de manière uniforme.
- info.gouv.fr, charte rédactionnelle : https://www.info.gouv.fr/marque-de-letat/comment-s-adresser-aux-citoyens (EXTRAIT). Préfère l'impératif pour les consignes.
- MACSF, design system : https://www.macsf.fr/design-system/digital/tronc-commun/composants/boutons-button (EXTRAIT). Libellés de bouton à l’infinitif. Design system public d’une entreprise privée, donné comme exemple de pratique.
- Système de design du gouvernement du Canada : https://systeme-design.canada.ca/fr/composants/bouton/design (EXTRAIT). Libellé court avec un verbe, ou un verbe et un nom. N'impose pas de mode.
- DSFR : https://www.systeme-de-design.gouv.fr/ (NON LU : réponse 403). Je n'ai pas pu confirmer ce que le DSFR dit du mode verbal des boutons. Voir l'incertitude n°1.
- Guide de style Microsoft français : https://download.microsoft.com/download/c/7/9/c7921dbd-4531-4a4e-8490-e4656d739f3d/fra-fra-StyleGuide.pdf et https://learn.microsoft.com/fr-fr/style-guide/welcome (NON LU : PDF compressé, illisible par l'outil). Les affirmations sur Microsoft ci-dessous viennent de ma connaissance antérieure et sont marquées « à confirmer ».
- Apple HIG, Writing : https://developer.apple.com/design/human-interface-guidelines/writing (NON LU).
- Google, Material Design, rédaction : https://m3.material.io/foundations/content-design/style-guide et guide de style développeur https://developers.google.com/style (NON LU).
- GOV.UK, guide de style : https://www.gov.uk/guidance/style-guide/a-to-z et composants « error message », « text input » sur design-system.service.gov.uk (NON LU).
- RGAA 4.x, critères et tests : https://accessibilite.numerique.gouv.fr/methode/criteres-et-tests/ (NON LU cette session ; numéros de critères issus de ma connaissance, à vérifier : 6.1, 6.2, 8.5, 8.7, 11.1, 11.2).
- Typographie : Lexique des règles typographiques en usage à l'Imprimerie nationale (ouvrage, pas d'URL) ; Wikipédia, Espace insécable https://fr.wikipedia.org/wiki/Espace_ins%C3%A9cable (NON LU). Les règles sont celles de France ; le Québec diffère (voir TXT-TYPO-ESPACE-PONCT).

Consigne pour le plugin : toute règle dont la source est NON LU ou EXTRAIT reste en gravité « conseil » tant qu'un humain n'a pas vérifié la source.

## 1. Principes de reproductibilité (valables pour toutes les règles)

1. Extraire le texte brut avec `textContent` normalisé (Unicode NFC), pas `innerText`. Raison : `text-transform: uppercase` en CSS change `innerText` mais pas ce que l'auteur a tapé. On distingue ainsi le texte saisi en capitales du texte seulement affiché en capitales.
2. Garder à part le nom accessible calculé (algorithme accname) et le texte visible. Les règles sur les liens et champs portent sur le nom accessible ; la règle « étiquette dans le nom » (WCAG 2.5.3) compare les deux.
3. Déterminer la langue par `lang` le plus proche, jamais par détection statistique sur des textes courts. Les règles françaises ne s'appliquent que si `lang` commence par `fr` ; la variante `fr-CA` active le jeu de règles typographiques québécoises.
4. Trier toujours les résultats par (règle, chemin de l'élément, texte). Aucun échantillonnage aléatoire. Lexiques et listes d'exceptions versionnés en fichiers, avec leur empreinte dans le rapport.
5. Les règles `jugé` utilisent une grille fermée (réponses booléennes), un modèle à température 0, et le rapport conserve la grille remplie. Deux juges qui suivent la grille concluent pareil.
6. Rôle de chaque texte : `button`, `link`, `menuitem`, `tab`, `label`, `placeholder`, `heading`, `error`, `tooltip`, `title`, `option`. Les règles de comparaison ne comparent que des textes du même rôle (sauf indication contraire).

## 2. Règles

Légende : mode `mesuré` (script seul), `déduit` (script, par comparaison de textes entre écrans ou avec d'autres attributs), `jugé` (modèle avec grille). Gravités : bloquant, majeur, mineur, conseil. Les seuils chiffrés marqués « de départ » ne viennent d'aucun guide : ils sont à calibrer sur un chantier réel.

### 2.1 Verbes et libellés d'actions

**TXT-BOUTON-MODE** (déduit, majeur)
- Règle : dans un même produit, les actions (boutons, éléments de menu, liens d'action) utilisent toutes le même mode, infinitif ou impératif.
- Sources : OQLF impératif/infinitif (EXTRAIT) ; Microsoft FR (NON LU : à confirmer, mon souvenir est infinitif pour les commandes, impératif pour les consignes) ; MACSF (EXTRAIT, infinitif) ; info.gouv.fr (EXTRAIT, préfère l'impératif pour s'adresser à l'usager). Le DSFR n'a pas pu être lu. Aucun guide lu ne fixe un mode unique pour tout produit : seule l'uniformité est consensuelle.
- Mesure : classer le premier mot de chaque texte de rôle action avec la méthode de l'annexe A (INF, IMP2P, IMP2S, NOM, INCONNU). Calculer la répartition par rôle. Constat si le mode minoritaire dépasse 10 % des libellés verbaux et que les deux modes dépassent 2 occurrences. Le résultat nomme la majorité et liste les minoritaires. En cas d'égalité, rapporter « conflit » sans désigner de fautif.
- Faux positifs : formes pronominales (« Se connecter » contre « Connectez-vous », même mode vu autrement, voir annexe A) ; consignes dans un paragraphe (« Cliquez sur Enregistrer ») qui n'est pas un libellé d'action ; boutons de conversation (« Dites-nous ») ; mots en -er non verbaux ; première partie d'un libellé composé (« Retour : Enregistrer »).

**TXT-BOUTON-FORME-NOMINALE** (mesuré, mineur)
- Règle : un bouton ou un lien d'action ne se réduit pas à un nom d'action (« Validation », « Suppression ») quand un verbe est possible.
- Sources : OQLF principes Web (LU : libellé à verbe) ; GC (EXTRAIT : verbe, ou verbe plus nom) ; GOV.UK (LU : décrire l'action).
- Mesure : rôle `button` ou `submit` seulement ; premier mot terminé par `-tion`, `-sion`, `-ment`, `-age`, `-ure` et absent de la liste d'exceptions. Combiner avec la méthode de l'annexe A (classe NOM).
- Faux positifs : « Menu », « Accueil », « Retour », « Aide », « Paramètres » (navigation, hors rôle button) ; boutons à bascule nommés par leur objet (« Notifications ») ; icônes avec libellé nominal sur mobile.

**TXT-BOUTON-GENERIQUE** (mesuré, mineur)
- Règle : ne pas utiliser « OK », « Valider », « Soumettre », « Oui », « Non », « Submit », « Go » quand un verbe précis existe ; le libellé dit ce qui va se passer.
- Sources : GOV.UK (LU : « Save and continue », « Continue » plutôt que générique) ; GC (EXTRAIT : « Soumettre » donné en exemple de verbe, donc le guide canadien ne l'interdit pas).
- Mesure : texte normalisé (minuscule, sans diacritique, sans ponctuation) égal à un membre de la liste générique `ok, valider, soumettre, oui, non, submit, go, yes, no, envoyer`, sur un rôle button ou submit. « Envoyer » seul est à part : tolérer si le formulaire est un message (champ `textarea` présent).
- Faux positifs : « Valider » comme dernière étape d'un parcours nommé « Valider ma commande » ; « Oui » et « Non » répondant à une question visible précisément formulée ; « OK » sur une alerte informative sans choix.

**TXT-BOUTON-CONFIRMATION-REPETE-VERBE** (déduit, conseil)
- Règle : dans une boîte de dialogue de confirmation, le bouton de confirmation reprend le verbe de l'action déclenchée (« Supprimer le projet », pas « Oui »).
- Sources : GOV.UK (LU, principe du libellé qui décrit l'action) ; recommandation courante des guides Apple et Google (NON LU : à confirmer).
- Mesure : `role=dialog` ou `alertdialog` ; lemme du premier mot du bouton primaire comparé au lemme du libellé du déclencheur ou du titre du dialogue (lexique de lemmes de l'annexe A). Constat si égalité fausse ET bouton dans la liste générique.
- Faux positifs : déclencheur dont le libellé est une icône ; dialogues d'avertissement sans action associée.

**TXT-BOUTON-RESULTAT** (jugé, conseil)
- Règle : le libellé indique l'effet de l'action et son objet quand le contexte ne le rend pas évident.
- Sources : GOV.UK (LU) ; GC (EXTRAIT).
- Mesure : grille à trois booléens, donnée au juge avec le titre de l'écran, le libellé et les champs voisins. C1 : le libellé contient un verbe d'action précis (hors liste générique). C2 : l'objet de l'action est nommé dans le libellé ou dans le titre immédiat (titre de la carte, de la boîte). C3 : un utilisateur qui lit le seul libellé peut prédire l'effet sans ouvrir la page. Verdict `conforme` si C1 ET (C2 OU C3), sinon `non conforme`.
- Faux positifs : actions standards (« Enregistrer » dans un formulaire isolé), libellés répétés en lignes de tableau.

**TXT-BOUTON-LONGUEUR** (mesuré, conseil)
- Règle : un libellé de bouton reste court.
- Sources : OQLF principes Web (LU : libellés courts) ; GC (EXTRAIT : court et précis). Seuils de départ sans source : plus de 4 mots ou plus de 30 caractères.
- Mesure : nombre de mots (séparateur espace ou espace insécable) et de caractères du `textContent` normalisé, rôle button.
- Faux positifs : libellé long justifié par une précision légale (« Accepter et envoyer ») ; textes d'infobulle.

**TXT-BOUTON-PERSONNE** (déduit, mineur)
- Règle : ne pas mélanger la première personne (« Créer mon compte », « Mes commandes ») et la seconde (« Créer votre compte », « Vos commandes ») dans un même produit.
- Sources : aucune source lue ne tranche entre « mon » et « votre » ; seul le mélange est critiquable. Microsoft et Google ont des positions connues (NON LU).
- Mesure : compter les possessifs `mon, ma, mes` contre `votre, vos, ton, ta, tes` sur les rôles button, link, menuitem, heading. Constat si les deux familles dépassent 2 occurrences.
- Faux positifs : « Mon » dans un nom propre ; formulaires où le texte légal est à la première personne (« J'accepte »).

### 2.2 Majuscules

**TXT-CASSE-FR-PHRASE** (mesuré, mineur)
- Règle : en français, seul le premier mot d'un libellé, titre ou bouton prend une majuscule (hors noms propres, sigles, marques).
- Sources : OQLF principes Web (LU : exemples en minuscules hors premier mot) ; Imprimerie nationale, Lexique (ouvrage) ; DSFR non lu.
- Mesure : texte de plus d'un mot, premier mot capitalisé, et au moins un autre mot de plus de 3 lettres commençant par une majuscule absent des listes `noms_propres` (fournie par chantier : marque, produit, villes, noms de pages Mon...) et `sigles`. Expression : `^\p{Lu}\p{Ll}+(?:[   ]\p{L}+)*[   ]\p{Lu}\p{Ll}{3,}`, puis filtre par listes.
- Faux positifs : noms propres et marques non listés ; noms de fonctionnalités voulus par la marque ; « Je » en début de seconde phrase ; mois et jours (minuscules en français, mais majuscule après un point).

**TXT-CASSE-MIXTE** (déduit, majeur si les deux classes dépassent 20 %, mineur sinon)
- Règle : un même produit ne mélange pas phrase (« Mes commandes »), Title Case (« Mes Commandes »), et tout-en-majuscules saisi.
- Sources : GOV.UK (LU : sentence case) ; pour l'anglais, Microsoft et Google préfèrent la sentence case, Apple utilise le Title Case dans ses guides anglais (NON LU : à confirmer). Les guides ne s'accordent pas en anglais : seul le mélange est une faute.
- Mesure : classer chaque libellé multi-mots en `PHRASE`, `TITRE`, `MAJUSCULES_SAISIES`, `MINUSCULES` ; comparer par rôle (button, link, heading séparément) ; constat sur la classe minoritaire quand la majorité dépasse 80 %.
- Faux positifs : libellés d'un seul mot ; noms propres qui ressemblent à du Title Case ; composants tiers (paiement, widget).

**TXT-CASSE-TOUT-MAJUSCULES** (mesuré, mineur)
- Règle : pas de texte saisi entièrement en majuscules pour des mots courants (lisibilité).
- Sources : pratique courante ; critère de lisibilité non sourcé ici. Gravité conseil tant que non vérifié.
- Mesure : `textContent` contenant au moins 2 mots de 4 lettres ou plus tout en majuscules, hors `sigles`.
- Faux positifs : sigles (PDF, FAQ, RGPD), noms de marque, codes (« CODE PROMO »).

### 2.3 Typographie française

**TXT-TYPO-ESPACE-PONCT** (mesuré, mineur)
- Règle : en français de France, une espace insécable précède `:` et `»`, une espace fine insécable (ou insécable) précède `; ! ?`, et suit `«`. Une espace ordinaire à cet endroit permet un retour à la ligne devant le signe, et l'absence d'espace est une faute.
- Sources : Imprimerie nationale, Lexique (ouvrage) ; OQLF (page espacement : 404, NON LU) pour la règle québécoise, qui n'espace pas devant `; ! ?` (seulement devant `:` et dans les guillemets) ; Wikipédia (NON LU).
- Mesure :
  - Absence : `(?<=[\p{L}\p{N}\)»])[?!;](?=\s|$)` et pour `:` : `(?<=\p{L})[:](?=\s|$)`.
  - Espace ordinaire : `(?<=[\p{L}\p{N}\)»”]) [?!;:](?=\s|$)`.
  - Seulement si `lang` commence par `fr` et n'est pas `fr-CA` (en `fr-CA`, n'appliquer que pour `:`).
- Faux positifs connus : heures et ratios (`10:30`, `3:1`), URL (`https://`), émoticônes (`:)`), mots de code, format de date ; `?` d'un paramètre d'URL ; texte tiers ; `!` dans une marque (Yahoo!). Exclure les rôles `code`, `kbd`, `url`, `time`. Le critère « suivi d'une espace ou fin de chaîne » écarte déjà la plupart des URL et heures.

**TXT-TYPO-GUILLEMETS** (mesuré, conseil)
- Règle : en français, les citations utilisent « » et non `"…"` ni “…”.
- Sources : Imprimerie nationale, Lexique ; Microsoft FR (NON LU : à confirmer).
- Mesure : `"[^"]{2,}"` ou `“[^”]{2,}”` dans un texte de langue fr.
- Faux positifs : pouces et valeurs (`15"`), code, JSON, citations en anglais dans du français (les guillemets anglais sont alors corrects), guillemets de second niveau “ ” dans « ».

**TXT-TYPO-GUILLEMETS-ESPACES** (mesuré, conseil)
- Règle : les guillemets français portent une espace insécable à l'intérieur : `« texte »`.
- Sources : Imprimerie nationale, Lexique.
- Mesure : `«(?![  ])` et `(?<![  ])»`.
- Faux positifs : texte d'un tiers ; guillemets employés comme caractères d'ornement.

**TXT-TYPO-POINTS-SUSPENSION** (mesuré pour l'absolu, déduit pour le mélange, conseil)
- Règle : utiliser le caractère `…` (U+2026), pas trois points ; ne pas mélanger les deux dans un produit.
- Sources : Imprimerie nationale ; Microsoft FR (NON LU, à confirmer).
- Mesure : `\.{3}` ou `…` ; compter par produit ; constat sur la minorité. Une valeur `...` absolue n'est un défaut qu'en conseil.
- Faux positifs : texte d'exemple (« Rechercher... » en anglais), `...` dans du code ou une URL, ellipses de troncature fournies par le CSS (absentes du `textContent`).

**TXT-TYPO-APOSTROPHE** (mesuré pour l'absolu, déduit pour le mélange, conseil)
- Règle : apostrophe typographique `’` plutôt que `'` entre deux lettres ; ne pas mélanger.
- Sources : Imprimerie nationale ; Microsoft FR (NON LU). Beaucoup de produits français utilisent `'` : le mélange est le vrai défaut.
- Mesure : `\p{L}'\p{L}` contre `\p{L}’\p{L}` ; ratio par produit.
- Faux positifs : noms propres (O'Brien), code, valeurs d'attribut, textes saisis par l'utilisateur.

**TXT-TYPO-ESPACES-PARASITES** (mesuré, conseil)
- Règle : pas d'espace en début ou fin, ni double espace, ni espace avant `,` `.`.
- Sources : bonne pratique générale ; aucune source citée.
- Mesure : `^\s|\s$`, `\s{2,}`, `\s[,.](?!\d)`.
- Faux positifs : espaces de mise en forme du HTML (le texte normalisé de l'extracteur les supprime déjà), ` ` volontaires entre un nombre et son unité.

**TXT-TYPO-UNITES-POURCENT** (mesuré, conseil)
- Règle : espace insécable entre un nombre et `%`, `€`, `$`, et dans les milliers.
- Sources : Imprimerie nationale ; version québécoise : espace aussi, mais `$` après le nombre (NON LU).
- Mesure : `\d[%€$]` (absence) ; `\d \d{3}\b` (espace ordinaire dans les milliers).
- Faux positifs : codes produit, identifiants numériques, numéros de téléphone espacés, dates.

### 2.4 Points de suspension sur une action à étape supplémentaire

**TXT-ACTION-ELLIPSE-ETAPE** (déduit, conseil)
- Règle : un libellé d'action qui ouvre une boîte de dialogue ou demande une étape de plus avant d'agir se termine par « … » (convention des menus de bureau) ; une action qui s'exécute directement n'en porte pas.
- Sources : conventions des guides de bureau Apple et Microsoft (NON LU : à confirmer). Les guides web (GOV.UK, DSFR) ne l'exigent pas.
- Mesure : éléments `menuitem` ou `button` avec `aria-haspopup="dialog"` (ou `aria-haspopup="true"` dans un menu) dont le texte ne finit pas par `…` ; et inversement texte finissant par `…` sur `type=submit` sans `aria-haspopup`. La couverture est partielle : sans attribut ARIA, le script ne voit pas que l'action ouvre une fenêtre.
- Faux positifs : applications web qui n'utilisent jamais cette convention (cas dominant) ; libellés se terminant par « … » parce que tronqués ; « Voir plus… ». Gravité conseil, et seulement si le produit l'applique déjà à une partie de ses actions (règle de cohérence).

### 2.5 Liens

**TXT-LIEN-GENERIQUE** (mesuré, majeur)
- Règle : le nom accessible d'un lien dit où il mène, sans « cliquez ici », « en savoir plus », « lire la suite ».
- Sources : WCAG 2.4.4 (LU) ; RGAA critère 6.1 « chaque lien est-il explicite », niveau A (NON LU : numéro à vérifier) ; OQLF (LU : « cliquez ici » déconseillé) ; GOV.UK (NON LU).
- Mesure : nom accessible calculé (accname) normalisé, égal à un élément du lexique `cliquez ici, ici, en savoir plus, lire la suite, lire plus, voir plus, plus, plus d'infos, suite, lien, cliquer, click here, here, read more, learn more, more, details, détails`. Si le nom accessible diffère du texte visible et nomme la destination (`aria-label`, `aria-labelledby`, texte masqué), le lien passe.
- Faux positifs : lien « En savoir plus » dans une carte dont le titre est lié par `aria-labelledby` ; lien adjacent à un titre dans la même phrase (le critère RGAA 6.1 accepte le contexte de phrase, de paragraphe, d'élément de liste, de cellule) ; pour passer en conformité, vérifier aussi que le nom accessible contient le texte visible (WCAG 2.5.3).

**TXT-LIEN-DOUBLON** (déduit, majeur pour liens, mineur pour boutons)
- Règle : deux liens (ou boutons) de même nom accessible sur un même écran ne mènent pas à des destinations ou actions différentes.
- Sources : WCAG 2.4.4 (LU) ; RGAA 6.1 (NON LU).
- Mesure : regrouper, par page, les éléments par nom accessible normalisé ; comparer `href` canonicalisé (sans fragment ni paramètres de suivi), ou pour un bouton l'action de formulaire / `aria-controls` / `data-` d'action ; constat s'il y a au moins 2 cibles différentes.
- Faux positifs : lignes de tableau avec « Modifier » dont l'en-tête de ligne donne le contexte (admis par le RGAA 6.1 si le contexte est programmatique) ; pagination (« Page 2 ») ; liens vers la même page avec ancres différentes.

**TXT-LIEN-NOMS-DIFFERENTS** (déduit, conseil)
- Règle : plusieurs liens vers la même destination portent le même nom.
- Sources : WCAG G197 (principe de cohérence, NON LU).
- Mesure : même `href` canonique, noms accessibles différents sur un même écran ou dans la navigation du produit.
- Faux positifs : même page présentée à deux publics ; liens de pied de page et d'en-tête volontairement différents.

**TXT-LIEN-URL-NU** (mesuré, conseil)
- Règle : pas d'URL ni de nom de fichier comme texte du lien.
- Mesure : texte égal à `^(https?://|www\.)\S+$` ou `\.(pdf|docx?|xlsx?|zip)$`.
- Faux positifs : page qui doit afficher l'adresse (contact, mentions légales).

**TXT-LIEN-DESTINATION-TITRE** (déduit, conseil)
- Règle : le nom d'un lien reprend les mots du titre de la page cible.
- Sources : WCAG 2.4.4 et 2.4.6 (principe, LU en partie) ; bonne pratique.
- Mesure : après crawl, lemmatiser le libellé et le `h1` ou `title` de la cible ; constat s'il n'y a aucun lemme de contenu commun (hors mots vides).
- Faux positifs : nombreux (libellé court, titre long ; pages dont le `h1` est dynamique). Conseil seulement.

### 2.6 Messages d'erreur

**TXT-ERREUR-CODE-TECHNIQUE** (mesuré, majeur)
- Règle : un message d'erreur ne montre ni code technique, ni valeur interne, ni trace.
- Sources : WCAG 3.3.1 (identifier l'erreur en texte) ; composant « Error message » de GOV.UK (NON LU) ; Nielsen (heuristique 9, principe connu, non lu ici).
- Mesure : textes de rôle `error` ou `alert`, correspondant à l'une des expressions : `\b(?:error|erreur)\s*[:#n°]*\s*\d{3,}\b`, `\b[45]\d{2}\b(?=.*(?:erreur|error))`, `0x[0-9A-Fa-f]{2,}`, `\b(?:undefined|null|NaN|\[object Object\])\b`, `\b[A-Za-z]+(?:Exception|Error)\b`, `\bERR_[A-Z_]+\b`, `\bE[A-Z]{4,}\b`, UUID `[0-9a-f]{8}-[0-9a-f]{4}-`, `^\s*[\{\[]`.
- Faux positifs : un code de référence volontaire à communiquer au support (« Référence : A12-345 »), à tolérer si accompagné d'une phrase de solution ; textes d'aide destinés à des développeurs ; le mot « Error » dans le nom d'une page 404.

**TXT-ERREUR-GENERIQUE** (mesuré, majeur)
- Règle : pas de message vide de sens (« Une erreur est survenue », « Something went wrong »).
- Sources : WCAG 3.3.1 et 3.3.3 (suggestion de correction, niveau AA ; non lu).
- Mesure : texte de rôle error de 6 mots ou moins égal ou contenant, normalisé : `une erreur est survenue`, `une erreur s est produite`, `erreur`, `echec`, `something went wrong`, `oops`, `oups`, `erreur inconnue`, `unknown error`, `une erreur inattendue`.
- Faux positifs : message de dernier recours accompagné d'un bouton « Réessayer » et d'un contact ; gravité abaissée à mineur dans ce cas.

**TXT-ERREUR-REPROCHE-LEXIQUE** (mesuré, mineur)
- Règle : le message ne fait pas porter la faute à l'utilisateur.
- Sources : GOV.UK (NON LU) ; principe d'heuristique d'interface. Gravité conseil si source non vérifiée.
- Mesure : lexique `vous avez (?:fait|commis|saisi|entré) (?:une )?(?:erreur|mauvais|faux)`, `mauvais`, `faux`, `interdit`, `vous devez`, `invalide`, `incorrect`, `illégal`, `you entered an? (?:invalid|incorrect|wrong)`, `you must`, `your fault`, `illegal`.
- Faux positifs : « Mot de passe incorrect » est un standard de sécurité et ne doit pas être signalé comme reproche ; « invalide » est courant dans les messages d'adresse e-mail ; « Vous devez accepter les conditions » est parfois juridiquement requis.

**TXT-ERREUR-CAUSE-SOLUTION** (jugé, majeur)
- Règle : un message d'erreur dit ce qui s'est passé et ce qu'il faut faire.
- Sources : WCAG 3.3.1 et 3.3.3 (NON LU en détail) ; GOV.UK « Error message » (NON LU).
- Grille pour les juges, avec en entrée le message et le nom du champ ou de l'action concernés. Q1 : le message dit pourquoi (cause) en au moins un énoncé identifiable. Q2 : le message dit quoi faire ou donne le format attendu (verbe d'action, exemple, plage). Q3 : le message nomme le champ ou l'action concernés (dans le message ou par `aria-describedby` / `aria-errormessage` du champ). Verdict `conforme` si Q1 ET Q2. `Q3` est consigné mais n'entre pas dans le verdict. Pour les messages de sécurité à l'identification (« Identifiant ou mot de passe incorrect »), Q1 est considérée satisfaite sans nommer le champ fautif.
- Faux positifs : messages de plateforme tierce ; erreurs serveur 5xx (la solution se réduit à « Réessayez plus tard »), jugée conforme si cette phrase est présente.

**TXT-ERREUR-TON** (mesuré, conseil)
- Règle : pas de ton familier ou d'exclamations dans une erreur.
- Sources : pratique générale ; non sourcé.
- Mesure : `Oups`, `Aïe`, `Zut`, `Oh non`, `!!`, `!{1}` plus de 1 occurrence ; texte en majuscules (TXT-CASSE-TOUT-MAJUSCULES).
- Faux positifs : marque au ton volontairement joueur ; décider selon la charte du produit.

### 2.7 Registre : tutoiement, vouvoiement, nous, on

**TXT-REGISTRE-TU-VOUS** (mesuré, majeur)
- Règle : un produit adresse l'utilisateur soit par « tu », soit par « vous », jamais les deux.
- Sources : info.gouv.fr (EXTRAIT : comment s'adresser aux citoyens) ; Microsoft FR utilise le vouvoiement (NON LU : à confirmer). Aucun guide lu n'impose l'un des deux : c'est la cohérence qui prime.
- Mesure : compter par produit les formes de `tu` : `\b(?:tu|toi|ton|ta|tes|t')\b` et d'impératif en `-toi` (`connecte-toi`), contre `vous` : `\b(?:vous|votre|vos)\b` et `-vous`. Constat quand les deux séries ont au moins 2 occurrences chacune. Le script exclut `te` et `ton` pris isolément comme substantif (le « ton » d'un message), sauf s'ils sont suivis d'un nom au possessif.
- Faux positifs : « vous » pluriel, « Vous » en marque, texte du contenu éditorial qui cite quelqu'un ; « Ta » dans un nom propre ; « Toi » dans un nom de produit ; texte de l'utilisateur (avis, messages).

**TXT-REGISTRE-NOUS-ON** (mesuré, mineur)
- Règle : l'entreprise parle d'elle-même par « nous » ou « on », sans mélange.
- Sources : aucune source lue.
- Mesure : `\b(?:nous|notre|nos)\b` contre `\bon\b` (minuscule ou début de phrase) en `lang=fr`. Constat si les deux dépassent 2 occurrences dans des textes d'interface du même rôle.
- Faux positifs : « On » et « Off » (interrupteur), « on » indéfini (« On ne peut pas supprimer un compte actif »), « nous » dans « Nous contacter » (infinitif qui désigne l'utilisateur comme sujet implicite, pas le registre « nous »).

### 2.8 Cohérence terminologique

**TXT-TERME-SYNONYMES** (déduit, mineur ; majeur si le groupe concerne une action principale : connexion, achat, suppression)
- Règle : une même action ou un même objet porte un seul nom dans le produit.
- Sources : principe de cohérence terminologique (guides Microsoft et Google, NON LU) ; pas de citation précise.
- Mesure : pour chaque groupe du lexique de l'annexe B, relever dans le produit les membres présents par rôle comparable (action avec action, objet avec objet). Constat si au moins 2 membres du même groupe sont présents avec au moins 1 occurrence chacun. Sortie : membre majoritaire, minoritaires, emplacements. Les groupes marqués « distinct possible » (Panier et Commande) sont signalés en conseil seulement.
- Faux positifs : sens légitimement différents (« Supprimer » définitif contre « Retirer » d'une liste ; « Panier » avant validation contre « Commande » après) ; titre de page et libellé de menu qui varient volontairement ; forme nominale et verbale d'un même mot (« Connexion » dans un menu, « Se connecter » dans un bouton, acceptable seulement si le produit le fait partout de la même façon).

**TXT-TERME-VARIANTE-ORTHO** (mesuré, mineur)
- Règle : un même mot s'écrit d'une seule façon (« e-mail » ou « email »).
- Sources : pas de source ; recommandation de cohérence.
- Mesure : normaliser (minuscules, sans diacritiques, sans tirets ni espaces, singulier grossier par suppression du `s` final) ; regrouper les formes de surface qui donnent la même clé ; constat s'il y a au moins 2 formes. Exemples attendus : `email/e-mail/Email`, `login/log-in/log in`, `paramètres/parametres`, `WiFi/Wi-Fi`.
- Faux positifs : deux mots réellement différents que la normalisation rapproche (`pas` et `pa`) ; limiter aux mots de 4 lettres ou plus.

**TXT-TERME-RACINE** (déduit, conseil)
- Règle : détecter des candidats de synonymes par regroupement de racines.
- Sources : méthode ; stemmer Snowball français (déterministe) https://snowballstem.org/algorithms/french/stemmer.html (NON LU).
- Mesure : racine Snowball de chaque mot de contenu ; regrouper les libellés partageant une racine mais ayant des classes grammaticales ou des suffixes différents (`connexion`, `connecter`, `connecté`). Ne sert pas à signaler : sert à proposer des candidats pour enrichir le lexique de l'annexe B, car « Connexion » et « Se connecter » appartiennent au même groupe mais ne sont pas toujours un défaut.
- Faux positifs : nombreux (même racine, sens différents : `compte`, `comptable`, `compter`).

### 2.9 Langues, jargon, abréviations

**TXT-LANGUE-MELANGE** (mesuré, majeur pour une action, mineur ailleurs)
- Règle : pas de mots anglais dans une interface française, hors termes acceptés.
- Sources : Loi Toubon (usage du français, principe), OQLF (NON LU en détail) ; RGAA 8.7 pour le balisage (voir TXT-LANGUE-BALISAGE).
- Mesure : texte de `lang=fr` dont tous les mots (hors ponctuation) appartiennent à la liste d'anglais d'interface (annexe B, colonne EN) ou à la liste de mots vides anglais (`the, and, your, to, of, for, with, please, click, sign, log, up, in, out`), ou texte de plus d'un mot avec au moins 2 mots vides anglais. Aucune détection statistique de langue sur les textes courts.
- Faux positifs : anglicismes acceptés listés dans `anglicismes_acceptes` (`e-mail, newsletter, cookies, wifi, pop-up, chat, live, podcast, hashtag, streaming, start-up, check-in, dashboard`) ; marques et noms de produits ; éléments avec `lang="en"` ; langue de la page mal déclarée.

**TXT-LANGUE-BALISAGE** (mesuré, majeur)
- Règle : un fragment en langue différente de la page porte un attribut `lang`.
- Sources : RGAA critère 8.7 (NON LU : à vérifier) ; WCAG 3.1.2 (principe, NON LU).
- Mesure : fragment détecté en anglais par la liste de TXT-LANGUE-MELANGE, de 3 mots ou plus, sans `lang` sur lui ni sur un ancêtre plus proche que celui de la page.
- Faux positifs : noms propres, marques, titres d'œuvres ; code.

**TXT-JARGON-TECHNIQUE** (mesuré, mineur)
- Règle : pas de vocabulaire d'ingénierie pour un public non technique.
- Sources : OQLF (LU : mots courants) ; principe « parler le langage de l'utilisateur ».
- Mesure : lexique `api, token, jeton, timeout, payload, null, sql, requête, parser, cache, endpoint, instance, serveur, runtime, backend, front, json, cookie, hash`, ajustable par paramètre `audience` (`grand-public` active la règle, `developpeur` la désactive).
- Faux positifs : produit pour développeurs ; « serveur » dans une application d'informatique ; « cookie » (mot connu du public à cause de la réglementation).

**TXT-SIGLE-NON-EXPLIQUE** (déduit, conseil)
- Règle : un sigle absent du lexique des sigles connus est développé à sa première apparition dans la page.
- Sources : WCAG 3.1.4 Abréviations, niveau AAA (NON LU) ; je n'ai pas pu confirmer qu'un critère RGAA l'exige. Conseil seulement.
- Mesure : tokens `\b\p{Lu}{2,6}\b` hors `sigles_connus` (`PDF, FAQ, URL, SMS, TVA, HT, TTC, CV, QR, ID, OK, USB, GPS, TV, PC, UE`) ; vérifier si la page contient le sigle accompagné d'une parenthèse `(…)` ou d'un `<abbr title>` contenant un développement.
- Faux positifs : sigles métier connus du public visé (CAF, CPAM) ; ajouter à `sigles_connus` par chantier ; références de commande en majuscules.

**TXT-ABREVIATION** (mesuré, conseil)
- Règle : éviter les abréviations familières dans les libellés.
- Sources : OQLF (LU : mots courants, par déduction).
- Mesure : `\b(?:svp|stp|tél|tel|qté|qte|nb|cf|réf|ref|adr|dpt|mdp|pwd|nbre|msg|info|infos)\b\.?` en `lang=fr`.
- Faux positifs : « Tél. » dans un formulaire à faible largeur ; « N° » (valide en français) ; « Réf. » dans un tableau.

### 2.10 Champs, libellés, placeholders

**TXT-CHAMP-PLACEHOLDER-SEUL** (mesuré, majeur)
- Règle : un champ de saisie a une étiquette visible, pas seulement un placeholder.
- Sources : WCAG 3.3.2 et 1.3.1 (principe) ; RGAA critère 11.1 « chaque champ a-t-il une étiquette » (NON LU : à confirmer si le placeholder seul est accepté). GOV.UK déconseille les placeholders (NON LU).
- Mesure : `input` (hors `hidden`, `submit`, `button`, `checkbox`/`radio` avec `<label>`), `select`, `textarea` ayant un `placeholder` et dont le nom accessible calculé SANS le placeholder est vide (aucun `<label for>`, `aria-label`, `aria-labelledby`, `title`). Le script calcule le nom accessible en ignorant la source `placeholder`.
- Faux positifs : champ de recherche avec bouton « Rechercher » adjacent et `role=search` (admis selon le RGAA 11.1, à vérifier) ; champs masqués ; composant dont l'étiquette est un `<legend>`.

**TXT-CHAMP-PLACEHOLDER-CONSIGNE** (mesuré, conseil)
- Règle : le placeholder n'est pas une consigne ni un texte long.
- Sources : GOV.UK (NON LU).
- Mesure : placeholder de plus de 40 caractères (seuil de départ), ou débutant par `veuillez`, `saisissez`, `entrez`, `please`, `enter`.
- Faux positifs : placeholder d'exemple de format (« jj/mm/aaaa ») admis.

**TXT-CHAMP-LIBELLE-LONG** (mesuré, conseil)
- Règle : étiquette de champ courte.
- Sources : OQLF (LU : libellés courts). Seuils de départ : plus de 8 mots ou plus de 60 caractères.
- Mesure : nombre de mots et de caractères du libellé associé.
- Faux positifs : cases à cocher légales (« J'accepte les conditions… »).

**TXT-CHAMP-PONCTUATION-LIBELLE** (déduit, mineur)
- Règle : tous les libellés de champ finissent de la même façon (avec « : » partout ou nulle part), sans point final.
- Sources : aucune source lue ; principe de cohérence.
- Mesure : rôle `label` ; part de libellés finissant par `:` (ou ` :`) et par `.` ; constat si les deux classes dépassent 20 %.
- Faux positifs : libellés produits par un composant tiers.

**TXT-CHAMP-OBLIGATOIRE-MARQUE** (déduit, mineur)
- Règle : un seul marquage des champs obligatoires et facultatifs dans le produit (« * » ou « (obligatoire) » ou « (facultatif) »).
- Sources : DSFR (NON LU : le DSFR documente l'astérisque, à confirmer) ; GOV.UK recommande de marquer les champs optionnels (NON LU).
- Mesure : compter par produit les marqueurs `*`, `(obligatoire)`, `(facultatif)`, `(optionnel)`, `(required)`, `(optional)` ; constat si au moins 2 familles sont présentes.
- Faux positifs : astérisque de note de bas de page.

**TXT-ACTION-DOUBLON** (déduit, mineur)
- Règle : deux boutons du même écran portant le même nom n'ont pas des effets différents.
- Sources : WCAG 2.4.4 / RGAA 6.1 pour les liens (LU) ; pour les boutons, par extension.
- Mesure : voir TXT-LIEN-DOUBLON, appliqué aux éléments `button`, `input[type=submit]`, `[role=button]`.
- Faux positifs : « Supprimer » répété par ligne, si le nom accessible diffère (`aria-label`).

### 2.11 Titres de page et de section

**TXT-TITRE-PONCTUATION-FINALE** (mesuré, conseil)
- Règle : un titre ne finit pas par un point, un deux-points ou un point d'exclamation ; le point d'interrogation est admis pour une question.
- Sources : OQLF principes Web (LU : titres sans ponctuation finale en général) ; GOV.UK (NON LU).
- Mesure : `h1` à `h6` et `<title>` finissant par `[.:;!]` ou `…`.
- Faux positifs : titre qui est une phrase complète d'un site éditorial ; sigles finissant par un point (« S.A. ») ; `…` volontaire.

**TXT-TITRE-FORME** (déduit, conseil)
- Règle : les titres d'un même niveau gardent la même forme (groupe nominal, question, verbe à l'infinitif).
- Sources : aucune source lue.
- Mesure : classer le premier mot (annexe A) des `h2` d'un même produit en NOM, INF, IMP, QUESTION (finit par `?` ou commence par un mot interrogatif `comment, pourquoi, quand, où, quel, quelle, qui, que`) ; constat si une classe est minoritaire à moins de 20 % et qu'il y a au moins 3 `h2` de la majorité.
- Faux positifs : sections de contenu éditorial ; FAQ où les titres sont par nature des questions.

**TXT-TITRE-PAGE-UNIQUE** (déduit, majeur)
- Règle : le `<title>` d'une page décrit la page et diffère de celui des autres pages.
- Sources : RGAA critères 8.5 et 8.6 (NON LU : à vérifier) ; WCAG 2.4.2.
- Mesure : après crawl, titres identiques sur au moins 2 URL différentes (canonicalisées) ; ou `<title>` vide ; ou `<title>` sans aucun mot commun avec le `h1`.
- Faux positifs : pages d'un même document paginé ; variantes de langue ; pages d'erreur.

**TXT-TITRE-PAGE-FORMAT** (déduit, conseil)
- Règle : les `<title>` suivent un seul gabarit (« Page – Site » ou « Site | Page »), avec le même séparateur et le même ordre.
- Sources : aucune source lue.
- Mesure : extraire séparateur parmi `–`, `-`, `|`, `·`, `:` et position du nom du site ; constat sur les minoritaires.
- Faux positifs : page d'accueil dont le titre est le nom du site seul (attendu).

### 2.12 Synthèse (48 règles)

| Mode | Nombre |
|---|---|
| mesuré | 27 |
| déduit | 17 |
| mixte mesuré et déduit (TXT-TYPO-POINTS-SUSPENSION, TXT-TYPO-APOSTROPHE : forme fautive mesurée, mélange déduit) | 2 |
| jugé (TXT-BOUTON-RESULTAT, TXT-ERREUR-CAUSE-SOLUTION) | 2 |

## Annexe A. Reconnaître infinitif et impératif 2e personne du pluriel sur le premier mot

### A.1 Principe

Un classifieur déterministe en trois étapes, sans modèle statistique.

1. Normaliser : NFC, retirer l'espace initiale, ôter un article ou pronom pronominal initial (`se `, `s'`, `s’`, `me `, `m'`), lire le premier mot (coupure sur espace, espace insécable, apostrophe, tiret). Pour les formes en tiret (`Connectez-vous`, `Inscrivez-vous`, `Contactez-nous`), le premier mot est la partie avant le premier tiret, puis la présence de `-vous`, `-nous`, `-moi`, `-le`, `-la`, `-les`, `-y`, `-en` confirme l'impératif (aucun infinitif ne s'écrit ainsi).
2. Chercher le mot dans le lexique des verbes d'interface (A.3). S'il est trouvé, la forme décide : une forme en colonne « infinitif » donne INF ; une forme en colonne « impératif 2e personne du pluriel » donne IMP2P. Confiance haute.
3. Sinon, appliquer la morphologie en repli (confiance basse, rapportée comme telle) :
   - Se termine par `ez` (au moins 4 lettres), pas dans les exceptions A.2 : IMP2P. Les impératifs irréguliers (3e groupe) sont `faites`, `dites`, `soyez`, `ayez`, `sachez`, `veuillez`, `allez`, `venez`, `prenez` : ils sont dans le lexique.
   - Se termine par `er` (au moins 4 lettres), pas dans les exceptions A.2 : INF (1er groupe, y compris `aller`).
   - Se termine par `ir`, `re`, `oir` : INF seulement si le mot figure dans le lexique ; sinon INCONNU, car ces terminaisons sont ambiguës avec des noms.
   - Sinon : NOM ou INCONNU. Un mot terminé par `-tion`, `-sion`, `-ment` (nom d'action) donne NOM.
   - Impératif 2e personne du singulier (`Enregistre`, `Ajoute`) : reconnu uniquement par le lexique (colonne optionnelle `imp2s`), car `-e` est aussi la terminaison de milliers de noms et d'adjectifs.

### A.2 Limites et exceptions

Limites :
- Verbes du 3e groupe : les terminaisons `-ir`, `-re`, `-oir`, `-dre` ne permettent pas de décider (`Livre`, `Titre`, `Offre`, `Avoir` peuvent être des noms ; `Offre` est aussi un impératif 2e personne du singulier ou une 3e personne du présent). Le lexique est indispensable.
- Les mots en `-er` qui sont des noms ou des adjectifs.
- Les mots en `-ez` qui sont des adverbes, prépositions ou noms.
- Homographes : `Voir` (infinitif) et ni nom ; `Avoir` (nom d'un avoir comptable), `Devoir`, `Pouvoir`, `Savoir`, `Vouloir` (infinitif ou nom) ; `Poster` (verbe, ou nom en anglais) ; `Suivre`.
- Participes passés (`Enregistré`, `Envoyé`) et gérondifs ne sont ni INF ni IMP : classe PARTICIPE (finit par `é`, `ée`, `és`, `i`, `u` après vérification lexique), traitée comme un état, pas une action.
- Mots anglais en `-er` (`Folder`, `User`, `Order`, `Manager`, `Footer`, `Filter`) : exclus par la liste d'anglais d'interface.
- Les libellés commençant par un adverbe (`Toujours…`), un article ou un nombre ne sont pas évalués.
- Le tutoiement (`Enregistre`, `Connecte-toi`) n'est pas couvert par la morphologie.

Liste d'exceptions initiale (mots en `-er` qui ne sont pas des verbes, à écarter en repli morphologique) :
`panier, premier, dernier, papier, courrier, dossier, fichier, quartier, cahier, clavier, escalier, atelier, foyer, loyer, hiver, enfer, fer, mer, cher, amer, hier, fier, léger, étranger, passager, messager, danger, ménager, berger, boucher, boulanger, ouvrier, financier, régulier, particulier, entier, singulier, familier, vendeur, boîtier, tiers, chantier, sentier, gruyère, mercredi, caissier, pompier, officier, plancher, plafonnier, cavalier, soulier, étagère, ciseaux, niveler, siècle, hôtelier, jardinier, charpentier, pâtissier, banquier, magasinier, ceinturier, cuisinier, collier, sommier, évier, tablier, boutonnière, cheminer, derrière, premiers, derniers, premières, dernières, user, folder, order, manager, footer, header, filter, reader, player, browser, customer, provider, computer, newsletter, poster, trailer, chapter, cluster`

Exceptions en `-ez` (à écarter) : `chez, assez, nez, rez, rendez-vous (nom composé), lez`. Pour `rendez-vous` : le premier mot `Rendez` n'est un impératif que si le libellé complet n'est pas `Rendez-vous` ou `Rendez-vous …` isolé ; `Prenez rendez-vous` reste IMP2P via `Prenez`.

Exceptions en `-ir`, `-re`, `-oir` (noms, à écarter hors lexique) : `avenir, plaisir, souvenir, loisir, désir, soir, noir, espoir, miroir, tiroir, devoir, pouvoir, savoir, avoir, être, livre, titre, autre, notre, votre, nombre, ordre, offre, montre, centre, contre, entre, outre, théâtre, chapitre, cadre, membre, sucre, chambre, genre, libre, propre, lettre, cendre, mettre (verbe : garder dans le lexique), maître, hêtre`.

Adjectifs et noms en `-ez` ou `-er` d'origine étrangère : ajouter par chantier.

### A.3 Liste de 168 verbes d'action d'interface les plus courants

Format : `infinitif ; impératif 2e personne du pluriel ; impératif 2e personne du singulier`. Les formes pronominales sont données avec le pronom (`se connecter ; connectez-vous`). La liste est une base de départ à enrichir par chantier. La liste compte 168 verbes (décompte vérifié par script), soit plus que les 150 demandés, pour couvrir le vocabulaire courant.

<!-- VERBES-DEBUT -->
accepter;acceptez;accepte
accéder;accédez;accède
actualiser;actualisez;actualise
activer;activez;active
afficher;affichez;affiche
agrandir;agrandissez;agrandis
ajouter;ajoutez;ajoute
aller;allez;va
annuler;annulez;annule
appliquer;appliquez;applique
approuver;approuvez;approuve
archiver;archivez;archive
arrêter;arrêtez;arrête
associer;associez;associe
attribuer;attribuez;attribue
autoriser;autorisez;autorise
bloquer;bloquez;bloque
calculer;calculez;calcule
candidater;candidatez;candidate
changer;changez;change
charger;chargez;charge
chercher;cherchez;cherche
choisir;choisissez;choisis
classer;classez;classe
cliquer;cliquez;clique
cloner;clonez;clone
cocher;cochez;coche
commander;commandez;commande
commencer;commencez;commence
commenter;commentez;commente
comparer;comparez;compare
compléter;complétez;complète
comprendre;comprenez;comprends
configurer;configurez;configure
confirmer;confirmez;confirme
connecter;connectez;connecte
consulter;consultez;consulte
contacter;contactez;contacte
continuer;continuez;continue
copier;copiez;copie
corriger;corrigez;corrige
créer;créez;crée
décocher;décochez;décoche
déconnecter;déconnectez;déconnecte
découvrir;découvrez;découvre
définir;définissez;définis
déplacer;déplacez;déplace
déposer;déposez;dépose
désactiver;désactivez;désactive
débloquer;débloquez;débloque
démarrer;démarrez;démarre
déverrouiller;déverrouillez;déverrouille
développer;développez;développe
diminuer;diminuez;diminue
dissocier;dissociez;dissocie
donner;donnez;donne
dupliquer;dupliquez;duplique
écouter;écoutez;écoute
écrire;écrivez;écris
éditer;éditez;édite
effacer;effacez;efface
enregistrer;enregistrez;enregistre
entrer;entrez;entre
envoyer;envoyez;envoie
épingler;épinglez;épingle
essayer;essayez;essaie
estimer;estimez;estime
évaluer;évaluez;évalue
exécuter;exécutez;exécute
explorer;explorez;explore
exporter;exportez;exporte
fermer;fermez;ferme
filtrer;filtrez;filtre
finaliser;finalisez;finalise
finir;finissez;finis
fournir;fournissez;fournis
fusionner;fusionnez;fusionne
gérer;gérez;gère
glisser;glissez;glisse
ignorer;ignorez;ignore
importer;importez;importe
imprimer;imprimez;imprime
indiquer;indiquez;indique
inscrire;inscrivez;inscris
installer;installez;installe
inviter;invitez;invite
joindre;joignez;joins
jouer;jouez;joue
lancer;lancez;lance
lire;lisez;lis
localiser;localisez;localise
masquer;masquez;masque
mémoriser;mémorisez;mémorise
mettre;mettez;mets
modifier;modifiez;modifie
montrer;montrez;montre
naviguer;naviguez;navigue
nommer;nommez;nomme
noter;notez;note
obtenir;obtenez;obtiens
offrir;offrez;offre
ouvrir;ouvrez;ouvre
parcourir;parcourez;parcours
paramétrer;paramétrez;paramètre
partager;partagez;partage
passer;passez;passe
payer;payez;paie
personnaliser;personnalisez;personnalise
planifier;planifiez;planifie
poursuivre;poursuivez;poursuis
prendre;prenez;prends
préciser;précisez;précise
procéder;procédez;procède
programmer;programmez;programme
publier;publiez;publie
quitter;quittez;quitte
rechercher;recherchez;recherche
recharger;rechargez;recharge
récupérer;récupérez;récupère
recommencer;recommencez;recommence
réduire;réduisez;réduis
refuser;refusez;refuse
régler;réglez;règle
regrouper;regroupez;regroupe
rejeter;rejetez;rejette
rejoindre;rejoignez;rejoins
remplacer;remplacez;remplace
remplir;remplissez;remplis
renommer;renommez;renomme
renouveler;renouvelez;renouvelle
renseigner;renseignez;renseigne
répondre;répondez;réponds
reprendre;reprenez;reprends
réserver;réservez;réserve
réessayer;réessayez;réessaie
réinitialiser;réinitialisez;réinitialise
résilier;résiliez;résilie
restaurer;restaurez;restaure
rétablir;rétablissez;rétablis
retirer;retirez;retire
retourner;retournez;retourne
revenir;revenez;reviens
rouvrir;rouvrez;rouvre
saisir;saisissez;saisis
sauvegarder;sauvegardez;sauvegarde
sélectionner;sélectionnez;sélectionne
signaler;signalez;signale
souscrire;souscrivez;souscris
soumettre;soumettez;soumets
suivre;suivez;suis
supprimer;supprimez;supprime
suspendre;suspendez;suspends
synchroniser;synchronisez;synchronise
taper;tapez;tape
télécharger;téléchargez;télécharge
téléverser;téléversez;téléverse
terminer;terminez;termine
tester;testez;teste
transférer;transférez;transfère
trier;triez;trie
trouver;trouvez;trouve
utiliser;utilisez;utilise
valider;validez;valide
vérifier;vérifiez;vérifie
verrouiller;verrouillez;verrouille
vider;videz;vide
visualiser;visualisez;visualise
voir;voyez;vois
<!-- VERBES-FIN -->

Formes pronominales fréquentes à ajouter à la liste (non comptées) : `se connecter ; connectez-vous`, `se déconnecter ; déconnectez-vous`, `s'inscrire ; inscrivez-vous`, `s'abonner ; abonnez-vous`, `se désabonner ; désabonnez-vous`, `s'identifier ; identifiez-vous`, `se souvenir de moi` (case à cocher), `se rendre à ; rendez-vous à`.

Verbes irréguliers de consigne (impératif seul, pas de libellé de bouton courant) : `faites, dites, soyez, ayez, sachez, veuillez`.

## Annexe B. Lexique de départ de groupes de synonymes d'interface

Mode d'emploi : un groupe est un ensemble de libellés qui désignent la même action ou le même objet. Le script signale la présence de 2 membres ou plus dans un même produit (règle TXT-TERME-SYNONYMES). Les groupes marqués `[distinct possible]` peuvent recouvrir des sens légitimement différents : signaler en conseil seulement. Le lexique ne désigne pas le « bon » terme : le produit choisit son terme (le majoritaire par défaut). Format de fichier proposé : une ligne par groupe, `id | membres séparés par ';' | note`.

### B.1 Français (62 groupes)

| ID | Membres | Note |
|---|---|---|
| FR-01 | supprimer ; effacer ; détruire ; éliminer ; enlever | [distinct possible] avec « retirer » (retirer d'une liste) |
| FR-02 | enregistrer ; sauvegarder ; sauvegarde ; mémoriser | |
| FR-03 | annuler ; abandonner ; renoncer | « Fermer » est distinct |
| FR-04 | se connecter ; connexion ; login ; s'identifier ; identifiez-vous ; ouvrir une session ; authentification | forme nominale et verbale à traiter à part |
| FR-05 | se déconnecter ; déconnexion ; logout ; fermer la session ; quitter | |
| FR-06 | s'inscrire ; inscription ; créer un compte ; créer mon compte ; s'enregistrer ; register ; ouvrir un compte | |
| FR-07 | mot de passe ; mdp ; code secret ; password ; passe | |
| FR-08 | identifiant ; login ; nom d'utilisateur ; pseudo ; utilisateur | |
| FR-09 | e-mail ; email ; courriel ; mail ; adresse mail ; adresse électronique ; adresse e-mail | |
| FR-10 | panier ; caddie ; sac ; cabas ; commande | [distinct possible] « Panier » avant validation, « Commande » après |
| FR-11 | commander ; acheter ; passer commande ; valider la commande ; payer ; régler | [distinct possible] |
| FR-12 | compte ; profil ; espace personnel ; mon espace ; mon compte ; espace client ; espace membre | |
| FR-13 | paramètres ; réglages ; préférences ; options ; configuration ; paramétrage | |
| FR-14 | rechercher ; chercher ; recherche ; trouver ; search | |
| FR-15 | télécharger ; downloader ; récupérer | sens : recevoir un fichier |
| FR-16 | téléverser ; importer ; uploader ; charger ; joindre ; ajouter un fichier ; envoyer un fichier | sens : envoyer un fichier |
| FR-17 | modifier ; éditer ; changer ; mettre à jour ; corriger | |
| FR-18 | ajouter ; créer ; nouveau ; nouvelle ; insérer | [distinct possible] |
| FR-19 | afficher ; voir ; visualiser ; consulter ; montrer | |
| FR-20 | masquer ; cacher ; réduire ; replier | |
| FR-21 | envoyer ; soumettre ; transmettre ; poster | |
| FR-22 | valider ; confirmer ; approuver ; accepter | [distinct possible] |
| FR-23 | retour ; précédent ; revenir ; page précédente ; back | |
| FR-24 | suivant ; continuer ; poursuivre ; étape suivante ; next | |
| FR-25 | fermer ; quitter ; sortir ; clore ; close | |
| FR-26 | accueil ; page d'accueil ; home ; page principale | |
| FR-27 | tableau de bord ; dashboard ; vue d'ensemble ; synthèse | |
| FR-28 | aide ; assistance ; support ; faq ; centre d'aide ; besoin d'aide ; sav | |
| FR-29 | contact ; nous contacter ; contactez-nous ; nous écrire ; contacter | |
| FR-30 | à propos ; qui sommes-nous ; notre histoire ; présentation ; l'entreprise | |
| FR-31 | mentions légales ; cgu ; conditions d'utilisation ; conditions générales ; cgv | [distinct possible] documents juridiques différents |
| FR-32 | confidentialité ; politique de confidentialité ; données personnelles ; vie privée | [distinct possible] |
| FR-33 | notifications ; alertes ; avis ; rappels | |
| FR-34 | messagerie ; messages ; boîte de réception ; inbox ; courrier | |
| FR-35 | historique ; activité ; journal ; journal d'activité ; logs | |
| FR-36 | facture ; reçu ; justificatif ; justificatif de paiement | [distinct possible] |
| FR-37 | abonnement ; forfait ; offre ; formule ; plan ; souscription | |
| FR-38 | tarifs ; prix ; tarification ; coût ; offres | |
| FR-39 | utilisateur ; membre ; client ; abonné ; adhérent ; personne | [distinct possible] selon le rôle |
| FR-40 | équipe ; collaborateurs ; membres ; utilisateurs ; groupe | |
| FR-41 | résilier ; se désabonner ; désabonnement ; annuler l'abonnement ; mettre fin | |
| FR-42 | supprimer le compte ; fermer le compte ; clôturer le compte ; désactiver le compte | [distinct possible] désactiver n'efface pas |
| FR-43 | actualiser ; rafraîchir ; recharger ; réactualiser | « Mettre à jour » est distinct si c'est une donnée |
| FR-44 | réinitialiser ; remettre à zéro ; rétablir ; restaurer ; par défaut | |
| FR-45 | filtrer ; affiner ; restreindre ; filtres ; critères | « Trier » est distinct |
| FR-46 | exporter ; extraire ; sortir ; télécharger les données | |
| FR-47 | imprimer ; impression ; version imprimable ; print | |
| FR-48 | partager ; diffuser ; share | |
| FR-49 | copier ; dupliquer ; cloner | [distinct possible] copier du texte, dupliquer un objet |
| FR-50 | ok ; d'accord ; compris ; j'ai compris ; entendu | |
| FR-51 | brouillon ; ébauche ; projet | [distinct possible] |
| FR-52 | terminé ; fini ; achevé ; clôturé ; fait | |
| FR-53 | en cours ; en attente ; en traitement ; actif | [distinct possible] états différents |
| FR-54 | mot de passe oublié ; réinitialiser le mot de passe ; récupérer mon mot de passe ; changer de mot de passe | [distinct possible] |
| FR-55 | adresse ; adresse postale ; domicile ; localisation | |
| FR-56 | téléphone ; tél ; mobile ; portable ; numéro de téléphone ; tel | |
| FR-57 | nom de famille ; nom ; patronyme ; nom d'usage | [distinct possible] |
| FR-58 | date de naissance ; né(e) le ; anniversaire | |
| FR-59 | obligatoire ; requis ; indispensable ; nécessaire | |
| FR-60 | facultatif ; optionnel ; non obligatoire | |
| FR-61 | erreur ; échec ; problème ; incident ; anomalie | |
| FR-62 | succès ; réussi ; réussite ; opération effectuée ; confirmation | |
| FR-63 | chargement ; patientez ; veuillez patienter ; en cours de chargement ; loading | |
| FR-64 | s'abonner ; abonnez-vous ; souscrire ; rejoindre | |

### B.2 Anglais (40 groupes)

| ID | Members | Note |
|---|---|---|
| EN-01 | delete ; remove ; erase ; discard ; trash | [distinct possible] remove from list vs delete |
| EN-02 | save ; store ; keep ; apply | |
| EN-03 | cancel ; dismiss ; abort ; discard | « Close » is distinct |
| EN-04 | sign in ; log in ; login ; sign-in ; log-in ; authenticate | |
| EN-05 | sign out ; log out ; logout ; sign off ; exit | |
| EN-06 | sign up ; register ; create account ; join ; get started | |
| EN-07 | email ; e-mail ; mail ; email address | |
| EN-08 | username ; user name ; login ; user id ; handle ; account name | |
| EN-09 | password ; passcode ; pin ; passphrase | [distinct possible] |
| EN-10 | cart ; basket ; bag ; trolley ; order | [distinct possible] |
| EN-11 | checkout ; pay ; place order ; buy now ; purchase ; complete order | |
| EN-12 | account ; profile ; my account ; settings | |
| EN-13 | settings ; preferences ; options ; configuration ; config | |
| EN-14 | search ; find ; look up ; browse | |
| EN-15 | download ; export ; save as ; get | |
| EN-16 | upload ; import ; attach ; add file ; browse files | |
| EN-17 | edit ; modify ; change ; update ; amend | |
| EN-18 | add ; create ; new ; insert ; append | |
| EN-19 | view ; show ; display ; see ; open ; details | |
| EN-20 | hide ; collapse ; conceal ; minimise ; minimize | |
| EN-21 | submit ; send ; confirm ; apply ; done ; go ; ok | |
| EN-22 | back ; previous ; return ; go back ; prev | |
| EN-23 | next ; continue ; proceed ; forward | |
| EN-24 | help ; support ; assistance ; faq ; customer service | |
| EN-25 | contact us ; get in touch ; contact ; reach out ; talk to us | |
| EN-26 | home ; homepage ; dashboard ; overview ; main page | |
| EN-27 | about ; about us ; our story ; company ; who we are | |
| EN-28 | terms ; terms of service ; terms of use ; terms and conditions ; t&cs | |
| EN-29 | privacy ; privacy policy ; privacy notice ; data protection | |
| EN-30 | refresh ; reload ; update ; sync ; retry | |
| EN-31 | reset ; restore ; revert ; default ; clear | |
| EN-32 | filter ; refine ; narrow | « Sort » is distinct |
| EN-33 | share ; forward ; invite | |
| EN-34 | notifications ; alerts ; updates ; reminders | |
| EN-35 | subscription ; plan ; membership ; package ; tier | |
| EN-36 | pricing ; prices ; plans ; rates ; fees ; cost | |
| EN-37 | invoice ; receipt ; bill ; statement | [distinct possible] |
| EN-38 | user ; member ; customer ; account holder ; person | [distinct possible] |
| EN-39 | error ; failure ; problem ; issue ; fault ; oops | |
| EN-40 | optional ; not required ; if any | |

### B.3 Liste d'anglais d'interface pour TXT-LANGUE-MELANGE (à écarter d'une interface `lang=fr`)

`login, logout, sign in, sign up, submit, cancel, save, delete, edit, settings, search, home, back, next, previous, help, contact, about, menu (accepté), dashboard (accepté par défaut), profile, account, password, username, email (accepté sous forme e-mail), upload, download, share, send, close, open, apply, filter, sort, loading, error, success, warning, yes, no, ok, more, less, view, show, hide, add, remove, update, continue, finish, start, stop, play, pause, copy, paste, undo, redo, print, export, import, refresh, reset, clear, select, all, none, today, new, free, premium, pro, beta`.

Liste d'anglicismes acceptés par défaut : `e-mail, newsletter, cookies, wifi, wi-fi, pop-up, chat, live, podcast, hashtag, streaming, start-up, check-in, dashboard, menu, ok, premium, pro, beta, qr code, pdf, blog, site, web, app, online, offline`. Cette liste est une décision de produit : le chantier la fixe.

## Annexe C. Incertitudes qui touchent la décision de conception

1. DSFR : je n'ai pas pu lire la page de composants (403). Je ne peux pas dire ce qu'il impose sur le mode verbal des boutons ni sur les placeholders. Le guide Microsoft français est illisible par l'outil. La règle TXT-BOUTON-MODE repose donc sur le seul principe d'uniformité, que l'OQLF énonce explicitement.
2. Les numéros de critères RGAA (6.1, 8.5, 8.7, 11.1) sont issus de ma mémoire de la version 4.x et n'ont pas été relus. Le texte de WCAG 2.4.4 a été lu.
3. Les seuils chiffrés (longueur de bouton, de libellé, de placeholder, part de 10 % ou 20 % pour déclarer un mélange) sont des valeurs de départ sans source, à calibrer sur un chantier réel.
4. Les règles typographiques sont données pour la France. Le Québec n'espace pas devant `; ! ?` ; le script lit donc `lang`. L'extrait OQLF n'a pas pu être lu (404).
5. Pas de détection automatique de langue sur textes courts : la règle de mélange de langues passe par des listes de mots, donc par un rappel limité à ce qui est listé.
