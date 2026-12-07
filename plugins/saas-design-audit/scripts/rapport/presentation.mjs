// Andon : chiffres de la présentation (étapes « Présentation » des skills web et code), calculés une fois
// dans le modèle. Le portrait en chiffres du rapport et le résumé JSON lisent ces mêmes valeurs :
// aucun chiffre n'est recalculé ailleurs, ni par le modèle de langage.

const VUES_INSTABLES_MAX = 10;
/** Avec une variable unique, un changement type ne touche plus qu'un fichier (texte encarts.tokenUnique). */
export const FICHIERS_AVEC_VARIABLE_UNIQUE = 1;
const CATEGORIES_RELIEES = Object.freeze(['couleur', 'typo', 'espacement', 'rayon', 'ombre']);
const NIVEAUX_RETROUVES = new Set(['certain', 'probable']);

const nombreOuNull = (v) => (typeof v === 'number' ? v : null);
const nomVue = (v) => (typeof v === 'string' ? v : [v?.page, v?.vue].filter(Boolean).join(' '));

/** Vrai si l'audit web a tourné (portrait ou pages) ; faux pour un audit du code seul. */
export const avecAuditWeb = (donnees) => Boolean(donnees.portrait || donnees.pages);

/** Périmètre : pages relevées, écrans détaillés, vues, connexion ; null pour un audit du code seul. */
function perimetre(donnees, pagesTotal) {
  if (!avecAuditWeb(donnees)) return null;
  return { pages: pagesTotal, detaillees: donnees.portrait?.pages?.detaillees ?? pagesTotal, vues: donnees.portrait?.pages?.vues ?? ['desktop'], connexion: donnees.audit.connexion ?? 'aucune' };
}

/** Portrait en chiffres ; null sans audit web. */
function portrait(p) {
  if (!p) return null;
  const boutons = (p.composants ?? []).filter((g) => g.type === 'bouton').reduce((n, g) => n + (g.classes?.length ?? 0), 0);
  return {
    pagesAuditees: p.pages?.auditees ?? 0, ecransDetailles: p.pages?.detaillees ?? p.pages?.auditees ?? 0, couleurs: p.couleurs?.distinctes ?? 0, presquePareilles: p.couleurs?.presquePareilles ?? 0,
    taillesTexte: p.typo?.tailles?.length ?? 0, variantesBouton: boutons,
  };
}

/** Vues instables, lues dans web/portrait.diag.json (non scellé : elles dépendent de la machine). */
function vuesInstables(diag) {
  const liste = (diag?.vuesInstables ?? []).map(nomVue);
  return { nombre: liste.length, liste: liste.slice(0, VUES_INSTABLES_MAX) };
}

/** Requêtes d'écriture bloquées pendant la collecte (web/portrait.diag.json) ; null si le diagnostic ne le dit pas. */
const ecrituresBloquees = (diag) => nombreOuNull(diag?.ecrituresBloquees);

/** Coûts des changements types, dans l'ordre du rapport : fichiers aujourd'hui et avec une variable unique. */
function couts(code) {
  return (code?.couts ?? []).map((c) => ({
    id: c.id, statut: c.statut, fichiers: nombreOuNull(c.valeur?.fichiers), tousFichiers: nombreOuNull(c.valeur?.tousFichiers),
    avecVariableUnique: c.statut === 'ecart' ? FICHIERS_AVEC_VARIABLE_UNIQUE : null,
  }));
}

/** Part des valeurs reliées à une variable, en pourcentage par catégorie (CODE-TAUX-RELIE) ; null sans mesure. */
function partReliee(constats) {
  const valeur = constats.find((c) => c.id === 'CODE-TAUX-RELIE')?.valeur;
  if (!valeur || typeof valeur !== 'object') return null;
  return Object.fromEntries(CATEGORIES_RELIEES.map((k) => [k, nombreOuNull(valeur[k])]));
}

/** Composants recopiés confirmés par l'accord de Muda et Jidoka ; null si la règle n'a pas été jugée. */
function recopiesConfirmees(constats) {
  const c = constats.find((x) => x.id === 'CODE-COMPOSANTS-RECOPIES');
  if (!c || !c.candidats.length) return null;
  return c.candidats.filter((v) => v.verdict === 'ecart').length;
}

/** Écarts du navigateur reliés au code : cause retrouvée (certain, probable), candidate, non retrouvée. */
function causes(liens) {
  const liste = liens?.liens ?? [];
  if (!liste.length) return null;
  const retrouvees = liste.filter((l) => NIVEAUX_RETROUVES.has(l.niveau)).length;
  const candidates = liste.filter((l) => l.niveau === 'candidat').length;
  return { exemples: liste.length, retrouvees, candidates, nonRetrouvees: liste.length - retrouvees - candidates };
}

/** Alertes hors périmètre : règles levées et indices (emplacements) à faire vérifier. */
function alertes(listeAlertes) {
  return { regles: listeAlertes.length, indices: listeAlertes.reduce((n, c) => n + (c.preuvesTotal ?? c.preuves.length), 0) };
}

/**
 * Chiffres de la présentation. entree : {donnees, pagesTotal, constats, code (partie code du modèle),
 * liens (liens jugés), alertes (constats d'alerte en écart)}.
 */
export function chiffresPresentation({ donnees, pagesTotal, constats, code, liens, alertes: listeAlertes }) {
  const avecCode = Boolean(donnees.reglesCode);
  return {
    perimetre: perimetre(donnees, pagesTotal),
    portrait: portrait(donnees.portrait),
    vuesInstables: vuesInstables(donnees.portraitDiag),
    ecrituresBloquees: ecrituresBloquees(donnees.portraitDiag),
    pile: donnees.reglesCode?.pile ?? null,
    couts: avecCode ? couts(code) : null,
    partReliee: partReliee(constats),
    recopiesConfirmees: recopiesConfirmees(constats),
    causesRetrouvees: causes(liens),
    alertes: alertes(listeAlertes),
  };
}
