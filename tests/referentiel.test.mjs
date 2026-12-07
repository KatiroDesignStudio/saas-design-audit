// Contrôles du référentiel : forme de chaque règle, valeurs fermées, grilles des règles jugées,
// accolades des textes, vocabulaire interdit, tirets, lexiques.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GRAVITES, DOMAINES, chargerReferentiel, evaluer } from '../plugins/saas-design-audit/scripts/lib/regles.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOSSIER = join(RACINE, 'plugins', 'saas-design-audit', 'referentiel');
const DOSSIER_LEXIQUES = join(DOSSIER, 'lexiques');
const FICHIERS_REGLES = ['coherence', 'composants', 'redaction', 'ergonomie', 'accessibilite', 'code', 'alertes'];

const MODES = ['mesure', 'deduit', 'juge'];
const STABILITES_WEB = ['styles', 'geometrie', 'pixels'];
const CHAMPS = ['id', 'domaine', 'mode', 'stabilite', 'actif', 'calibre', 'conditions', 'seuils', 'graviteMax',
  'mesure', 'juge', 'lecteur', 'sources', 'rgaa', 'wcag', 'fauxPositifs'];
const ACCOLADES_LECTEUR = ['valeur', 'seuil', 'pages', 'pagesTotal', 'occurrences'];
const ACCOLADES_TEXTES = ['site', 'pages', 'detaillees', 'vues', 'connexion', 'criteres', 'images', 'fichier', 'id', 'n'];
const CLES_CONDITIONS = { typeProduit: ['b2b', 'grand-public', 'interne', 'site-et-app'], publicDeveloppeur: ['non', 'oui', 'en-partie'], plateforme: ['web', 'native'] };

const ATTENDUES = {
  coherence: ['COH-COULEURS-PROCHES', 'COH-COULEURS-DISTINCTES', 'COH-ECHELLE-TYPO', 'COH-ECHELLE-ESPACEMENT', 'COH-RAYONS', 'COH-OMBRES'],
  composants: ['COH-VARIANTES-INCOHERENTES', 'ERG-COH-STYLE-BOUTON', 'ERG-COH-FRM', 'ERG-COH-ENTETE'],
  redaction: ['TXT-REGISTRE-TU-VOUS', 'TXT-BOUTON-MODE', 'TXT-BOUTON-PERSONNE', 'TXT-BOUTON-GENERIQUE', 'TXT-CASSE-MIXTE',
    'TXT-CASSE-FR-PHRASE', 'TXT-TYPO-ESPACE-PONCT', 'TXT-TYPO-APOSTROPHE', 'TXT-TERME-SYNONYMES', 'TXT-TERME-VARIANTE-ORTHO',
    'ERG-COH-LIBELLES', 'TXT-LANGUE-MELANGE', 'TXT-JARGON-TECHNIQUE', 'TXT-LIEN-GENERIQUE', 'TXT-LIEN-DOUBLON',
    'TXT-TITRE-PAGE-UNIQUE', 'TXT-ERREUR-CODE-TECHNIQUE', 'TXT-ERREUR-GENERIQUE', 'TXT-ERREUR-CAUSE-SOLUTION'],
  ergonomie: ['ERG-ACTION-OCCULTEE', 'ERG-ACTION-PRIMAIRE-UNIQUE', 'ERG-ACTION-DOMINANCE', 'ERG-ETAT-DESTRUCTIF-IDENT',
    'ERG-HIER-REGARD', 'ERG-H1-PRESENT', 'ERG-TITRES-ORDRE', 'ERG-TITRES-TAILLE', 'ERG-TEXTE-CORPS', 'ERG-TEXTE-MIN',
    'ERG-TEXTE-LIGNE-LONGUEUR', 'ERG-TEXTE-INTERLIGNE', 'ERG-FRM-LIBELLE-VISIBLE', 'ERG-FRM-OBLIGATOIRE',
    'ERG-FRM-TYPE-AUTOCOMPLETE', 'ERG-FRM-MOBILE-16', 'ERG-FRM-PROXIMITE', 'ERG-FRM-SOUMISSION', 'ERG-NAV-ACTIF',
    'ERG-NAV-ACCUEIL', 'ERG-NAV-AIDE', 'ERG-CTRL-OVERLAY', 'ERG-ETAT-VIDE', 'ERG-SIGN-ICONE-CONVENTION'],
  accessibilite: ['RGAA-3.2', 'RGAA-6.2', 'RGAA-11.1', 'RGAA-11.5', 'RGAA-1.1', 'RGAA-1.3', 'RGAA-8.3', 'RGAA-2.1', 'RGAA-10.7',
    'RGAA-12.8', 'RGAA-12.9', 'RGAA-12.7', 'RGAA-10.11', 'RGAA-10.4', 'RGAA-10.6', 'WCAG-2.5.8', 'ERG-FRM-ERREUR-STRUCTURE'],
  code: ['CODE-TAUX-RELIE', 'CODE-COULEURS-EN-DUR', 'CODE-VALEURS-RECONNUES', 'CODE-TOKEN-ORPHELIN', 'CODE-THEME-SOMBRE',
    'CODE-COMPOSANTS-DIVERS', 'CODE-COMPOSANTS-RECOPIES', 'CODE-STYLES-INLINE', 'CODE-COUT-COULEUR-PRINCIPALE',
    'CODE-COUT-POLICE', 'CODE-COUT-ARRONDI-BOUTONS', 'CODE-COUT-MODE-SOMBRE', 'CODE-COUT-FOCUS'],
  alertes: ['ALERTE-SERVICE-ROLE', 'ALERTE-CLE-API', 'ALERTE-ENV-COMMITE', 'ALERTE-RLS-ABSENTE'],
};
const JUGEES = ['ERG-HIER-REGARD', 'ERG-ETAT-VIDE', 'ERG-SIGN-ICONE-CONVENTION', 'TXT-ERREUR-CAUSE-SOLUTION'];
const CONFIRMEES = ['COH-VARIANTES-INCOHERENTES', 'TXT-TERME-SYNONYMES', 'CODE-COMPOSANTS-RECOPIES'];
const RETIREES = ['ERG-COH-ACTIONS-POSITION', 'ERG-ETAT-STABILITE'];

const lireJson = (chemin) => JSON.parse(readFileSync(chemin, 'utf8'));
const fichiers = Object.fromEntries(FICHIERS_REGLES.map((nom) => [nom, lireJson(join(DOSSIER, `${nom}.json`))]));
const regles = FICHIERS_REGLES.flatMap((nom) => fichiers[nom].regles);
const textes = lireJson(join(DOSSIER, 'textes.json'));
const lexiques = Object.fromEntries(readdirSync(DOSSIER_LEXIQUES).filter((f) => f.endsWith('.json'))
  .map((f) => [f.replace(/\.json$/, ''), lireJson(join(DOSSIER_LEXIQUES, f))]));

/** Toutes les chaînes d'une valeur JSON, avec leur chemin. */
function chaines(valeur, chemin = '') {
  if (typeof valeur === 'string') return [[chemin, valeur]];
  if (Array.isArray(valeur)) return valeur.flatMap((v, i) => chaines(v, `${chemin}[${i}]`));
  if (valeur && typeof valeur === 'object') return Object.entries(valeur).flatMap(([k, v]) => chaines(v, chemin ? `${chemin}.${k}` : k));
  return [];
}
const accolades = (texte) => [...texte.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]);
const motsInterdits = textes.vocabulaireInterdit ?? [];
const contientMotInterdit = (texte) => motsInterdits.find((mot) => new RegExp(`(?<![\\p{L}-])${mot}(?![\\p{L}-])`, 'iu').test(texte));

test('chaque fichier de règles déclare son domaine et sa version', () => {
  for (const nom of FICHIERS_REGLES) {
    assert.equal(fichiers[nom].version, 1, nom);
    assert.equal(fichiers[nom].domaine, nom, nom);
    assert.ok(Array.isArray(fichiers[nom].regles) && fichiers[nom].regles.length, nom);
    for (const r of fichiers[nom].regles) assert.equal(r.domaine, nom, `${r.id} rangée dans ${nom}.json`);
  }
});

test('les 70 règles web et les 17 règles du code et des alertes sont présentes et actives', () => {
  const web = ['coherence', 'composants', 'redaction', 'ergonomie', 'accessibilite'].flatMap((d) => ATTENDUES[d]);
  assert.equal(web.length, 70);
  assert.equal(ATTENDUES.code.length + ATTENDUES.alertes.length, 17);
  for (const [domaine, ids] of Object.entries(ATTENDUES)) {
    assert.deepEqual(fichiers[domaine].regles.map((r) => r.id).sort(), [...ids].sort(), domaine);
  }
  for (const r of regles) assert.equal(r.actif, true, r.id);
  for (const id of RETIREES) assert.ok(!regles.some((r) => r.id === id), `${id} retirée en v1`);
});

test('les identifiants sont uniques et le chargeur lit toutes les règles', () => {
  const ids = regles.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(chargerReferentiel(DOSSIER).regles.size, 87);
});

test('chaque règle porte tous les champs du schéma, avec des valeurs admises', () => {
  for (const r of regles) {
    for (const champ of CHAMPS) assert.ok(champ in r, `${r.id} : champ ${champ} absent`);
    assert.ok(DOMAINES.includes(r.domaine), r.id);
    assert.ok(MODES.includes(r.mode), `${r.id} : mode ${r.mode}`);
    const stabilites = ['code', 'alertes'].includes(r.domaine) ? ['texte'] : STABILITES_WEB;
    assert.ok(stabilites.includes(r.stabilite), `${r.id} : stabilité ${r.stabilite}`);
    assert.equal(typeof r.calibre, 'boolean', r.id);
    assert.ok(GRAVITES.includes(r.graviteMax), `${r.id} : graviteMax ${r.graviteMax}`);
    if (r.domaine === 'alertes') assert.equal(r.calibre, true, r.id);
    assert.ok(typeof r.mesure === 'string' && r.mesure.length > 20, `${r.id} : mesure`);
    assert.ok(typeof r.fauxPositifs === 'string' && r.fauxPositifs.length, `${r.id} : fauxPositifs`);
    for (const cle of ['titre', 'valeur', 'pourquoi', 'queFaire']) {
      assert.ok(typeof r.lecteur?.[cle] === 'string' && r.lecteur[cle].length, `${r.id} : lecteur.${cle}`);
    }
    assert.ok(Array.isArray(r.sources) && r.sources.length, `${r.id} : sources`);
    for (const s of r.sources) {
      assert.ok(s.nom && /^https:\/\/\S+$/.test(s.url), `${r.id} : source ${JSON.stringify(s)}`);
    }
    for (const champ of ['rgaa', 'wcag']) {
      const v = r[champ];
      assert.ok(v === null || (Array.isArray(v) && v.length && v.every((x) => typeof x === 'string')), `${r.id} : ${champ}`);
    }
    if (r.conditions !== null) {
      for (const [cle, valeurs] of Object.entries(r.conditions)) {
        assert.ok(CLES_CONDITIONS[cle], `${r.id} : condition ${cle}`);
        for (const v of valeurs) assert.ok(CLES_CONDITIONS[cle].includes(v), `${r.id} : ${cle}=${v}`);
      }
    }
    if (r.domaine === 'alertes') assert.ok(typeof r.description === 'string' && r.description.length, `${r.id} : description`);
  }
});

test('les seuils ont la forme du contrat et sont absents des règles jugées', () => {
  for (const r of regles) {
    if (r.mode === 'juge') {
      assert.equal(r.seuils, null, `${r.id} : une règle jugée n'a pas de seuils`);
      continue;
    }
    const s = r.seuils;
    assert.ok(s && typeof s.unite === 'string', `${r.id} : seuils.unite`);
    assert.ok(['plus-est-pire', 'moins-est-pire'].includes(s.sens), `${r.id} : seuils.sens`);
    for (const g of GRAVITES) assert.ok(g in s && (s[g] === null || typeof s[g] === 'number'), `${r.id} : seuils.${g}`);
    const nombres = GRAVITES.map((g) => s[g]).filter((v) => typeof v === 'number');
    assert.ok(nombres.length, `${r.id} : au moins un seuil`);
    const ordonnes = s.sens === 'plus-est-pire' ? [...nombres].sort((a, b) => a - b) : [...nombres].sort((a, b) => b - a);
    assert.deepEqual(nombres, ordonnes, `${r.id} : seuils dans l'ordre des gravités`);
    if (s.unite === 'niveau') {
      assert.deepEqual(Object.keys(s.niveaux ?? {}).sort(), nombres.map(String).sort(), `${r.id} : niveaux décrits`);
    }
    for (const cat of Object.values(s.categories ?? {})) {
      for (const g of GRAVITES) assert.ok(g in cat, `${r.id} : categories.${g}`);
    }
    assert.ok(s.strict === undefined || s.strict === true, `${r.id} : seuils.strict vaut true ou est absent`);
    for (const [cle, v] of Object.entries(r.parametres ?? {})) assert.equal(typeof v, 'number', `${r.id} : parametres.${cle}`);
    // Le moteur accepte la règle : premier seuil atteint donne un écart, plafonné. Un seuil strict est exclu :
    // la valeur égale au seuil reste sans écart, la valeur juste au delà en donne un.
    const premier = nombres[0];
    const contexte = { typeProduit: 'b2b', publicDeveloppeur: 'non' };
    const pas = s.sens === 'plus-est-pire' ? 0.01 : -0.01;
    const resultat = evaluer(r, { valeur: s.strict ? premier + pas : premier }, contexte);
    assert.equal(resultat.statut, 'ecart', `${r.id} : évaluation au premier seuil`);
    if (s.strict) assert.equal(evaluer(r, { valeur: premier }, contexte).statut, 'sans-ecart', `${r.id} : seuil strict exclu`);
  }
});

test('les règles jugées et confirmées portent une grille fermée cohérente', () => {
  for (const id of [...JUGEES, ...CONFIRMEES]) assert.ok(regles.find((r) => r.id === id)?.juge, `${id} : grille absente`);
  for (const r of regles) {
    if (r.mode === 'juge') assert.ok(JUGEES.includes(r.id), `${r.id} : règle jugée inattendue`);
    if (!r.juge) continue;
    const j = r.juge;
    assert.ok(['mura', 'muri', 'muda'].includes(j.agent), `${r.id} : agent ${j.agent}`);
    assert.ok(typeof j.entree === 'string' && j.entree.length, `${r.id} : entree`);
    assert.ok(Array.isArray(j.consignes) && j.consignes.length && j.consignes.every((c) => typeof c === 'string' && c.length), `${r.id} : consignes de jugement (les mêmes pour l'analyste et Jidoka)`);
    const reponses = new Map(j.questions.map((q) => [q.id, q.reponses]));
    assert.equal(reponses.size, j.questions.length, `${r.id} : questions uniques`);
    for (const q of j.questions) {
      assert.ok(typeof q.texte === 'string' && q.texte.length, `${r.id} ${q.id} : texte`);
      assert.ok(Array.isArray(q.reponses) && q.reponses.length >= 2, `${r.id} ${q.id} : réponses`);
    }
    const question = (qid) => assert.ok(reponses.has(qid), `${r.id} : question inconnue ${qid}`);
    const reponse = (qid, rep) => assert.ok(reponses.get(qid).includes(rep), `${r.id} : réponse ${rep} inconnue pour ${qid}`);
    assert.ok(j.decisives.length, `${r.id} : décisives`);
    j.decisives.forEach(question);
    for (const qid of j.verifieesParScript ?? []) question(qid);
    for (const cas of j.casFixes ?? []) Object.entries(cas.reponses).forEach(([qid, rep]) => { question(qid); reponse(qid, rep); });
    assert.ok(j.verdict.length, `${r.id} : verdict`);
    for (const ligne of j.verdict) {
      assert.ok(GRAVITES.includes(ligne.gravite), `${r.id} : gravité ${ligne.gravite}`);
      assert.ok(Object.keys(ligne.si).length, `${r.id} : condition vide`);
      for (const [cle, attendu] of Object.entries(ligne.si)) {
        if (cle !== 'compte') {
          question(cle);
          [].concat(attendu).forEach((rep) => reponse(cle, rep));
          continue;
        }
        for (const c of [].concat(attendu)) {
          assert.ok(Number.isInteger(c.min) && c.min >= 1, `${r.id} : compte.min`);
          const qs = c.questions ?? [...reponses.keys()];
          qs.forEach(question);
          for (const rep of [].concat(c.reponses ?? c.reponse)) {
            assert.ok(qs.some((qid) => reponses.get(qid).includes(rep)), `${r.id} : compte, réponse ${rep} inconnue`);
          }
        }
      }
    }
  }
});

test('la liste des icônes conventionnelles correspond à la grille de ERG-SIGN-ICONE-CONVENTION', () => {
  const q1 = regles.find((r) => r.id === 'ERG-SIGN-ICONE-CONVENTION').juge.questions[0].reponses;
  const lexique = lexiques['icones-conventionnelles'].entrees.map((e) => e.reponse);
  assert.deepEqual([...lexique, 'AUTRE'].sort(), [...q1].sort());
});

test('les textes pour le lecteur n\'emploient que les accolades admises', () => {
  for (const r of regles) {
    for (const [cle, texte] of Object.entries(r.lecteur)) {
      for (const a of accolades(texte)) {
        const [racine, cle] = a.split('.');
        const admise = ACCOLADES_LECTEUR.includes(a) || /^valeur\.[a-zA-Z]+$/.test(a)
          || (racine === 'parametres' && typeof r.parametres?.[cle] === 'number')
          || (racine === 'seuils' && GRAVITES.includes(cle) && typeof r.seuils?.[cle] === 'number');
        assert.ok(admise, `${r.id} : accolade {${a}} dans lecteur.${cle}`);
      }
    }
  }
  for (const [chemin, texte] of chaines(textes)) {
    for (const a of accolades(texte)) assert.ok(ACCOLADES_TEXTES.includes(a), `textes.json ${chemin} : accolade {${a}}`);
  }
});

test('aucun texte pour le lecteur n\'emploie le vocabulaire interdit', () => {
  assert.ok(motsInterdits.includes('conformité') && motsInterdits.includes('score'), 'liste du vocabulaire interdit');
  const lus = [
    ...regles.flatMap((r) => chaines(r.lecteur, `${r.id}.lecteur`)),
    ...regles.filter((r) => r.description).map((r) => [`${r.id}.description`, r.description]),
    // L'avertissement légal est exempté : il doit dire ce que le relevé n'est pas.
    ...chaines(textes).filter(([chemin]) => chemin !== 'avertissements.accessibilite' && !chemin.startsWith('vocabulaireInterdit')),
  ];
  for (const [chemin, texte] of lus) {
    const mot = contientMotInterdit(texte);
    assert.equal(mot, undefined, `${chemin} : « ${mot} »`);
  }
});

test('aucun tiret cadratin ni demi-cadratin dans le référentiel', () => {
  const tous = { ...fichiers, textes, ...Object.fromEntries(Object.entries(lexiques).map(([k, v]) => [`lexiques/${k}`, v])) };
  for (const [nom, contenu] of Object.entries(tous)) {
    for (const [chemin, texte] of chaines(contenu)) {
      assert.ok(!/[–—]/.test(texte), `${nom} ${chemin} : tiret interdit`);
    }
  }
});

test('textes.json porte les clés lues par le rapport', () => {
  const cles = ['rapport.titre', 'rapport.perimetre', 'connexion.aucune', 'connexion.compte-test',
    'avertissements.accessibilite', 'avertissements.couts', 'avertissements.budgetImages', 'avertissements.fichierManquant',
    'avertissements.regleInconnue', 'avertissements.aVerifier', 'encarts.portrait', 'encarts.quasiDoublon',
    'encarts.defautNavigateur', 'encarts.tokenUnique', 'encarts.alertes', 'encarts.fiabilite', 'encarts.nonVerifie',
    'encarts.horsV1', 'encarts.aucunEcart', 'encarts.causeNonRetrouvee', 'encarts.methode.mesure', 'encarts.methode.deduit',
    'encarts.methode.juge', 'encarts.liens.certain', 'encarts.liens.probable', 'encarts.liens.candidat',
    'stabilites.styles', 'stabilites.geometrie', 'stabilites.pixels', 'stabilites.texte',
    'modes.mesure', 'modes.deduit', 'modes.juge'];
  const lire = (chemin) => chemin.split('.').reduce((o, k) => o?.[k], textes);
  for (const cle of cles) assert.equal(typeof lire(cle), 'string', cle);
  for (const g of GRAVITES) assert.equal(typeof textes.gravites[g], 'string', g);
  assert.equal(textes.modes.deduit, 'Comparé entre pages');
  assert.match(textes.avertissements.accessibilite, /\{criteres\} critères sur 106/);
});

test('chaque lexique est un JSON valide, versionné, sourcé et non vide', () => {
  const attendus = ['verbes-fr', 'synonymes-fr', 'synonymes-en', 'anglais-interface', 'jargon', 'generiques',
    'bandeaux-cookies', 'urls-interdites', 'icones-conventionnelles'];
  for (const nom of attendus) {
    const l = lexiques[nom];
    assert.ok(l, `${nom} absent`);
    assert.equal(l.version, 1, nom);
    assert.ok(typeof l.source === 'string' && l.source.length, `${nom} : source`);
    assert.ok(Array.isArray(l.entrees) && l.entrees.length, `${nom} : entrees`);
  }
  assert.equal(lexiques['verbes-fr'].entrees.filter((e) => e.type === 'verbe').length, 168);
  for (const g of [...lexiques['synonymes-fr'].entrees, ...lexiques['synonymes-en'].entrees]) {
    assert.ok(g.membres.length >= 2, `${g.id} : au moins deux membres`);
  }
});
