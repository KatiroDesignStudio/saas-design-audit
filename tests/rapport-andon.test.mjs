// Tests d'Andon : un seul fichier autonome, sections dans l'ordre, vocabulaire, sceaux, alertes sans valeur,
// HTML échappé, reproductibilité à l'octet, budget d'images, tolérance aux fichiers absents.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { sceller } from '../plugins/saas-design-audit/scripts/lib/commun.mjs';
import { produireRapport } from '../plugins/saas-design-audit/scripts/rapport/andon.mjs';
import { construireConstat, creerContexte } from '../plugins/saas-design-audit/scripts/rapport/constats.mjs';
import { appliquerJugements } from '../plugins/saas-design-audit/scripts/rapport/liens.mjs';

const RACINE = new URL('..', import.meta.url).pathname;
const SCRIPT = join(RACINE, 'plugins/saas-design-audit/scripts/rapport/andon.mjs');
const EXEMPLE = join(RACINE, 'tests/fixtures/audit-exemple/.audit');
const REFERENTIEL = join(RACINE, 'tests/aide/referentiel-rapport');
const NOM = 'rapport-audit-app.exemple.test.html';

function copierExemple() {
  const dossier = mkdtempSync(join(tmpdir(), 'andon-'));
  cpSync(EXEMPLE, join(dossier, '.audit'), { recursive: true });
  return { dossier, audit: join(dossier, '.audit') };
}

function lancer(audit) {
  return spawnSync(process.execPath, [SCRIPT, '--audit', audit, '--referentiel', REFERENTIEL], { encoding: 'utf8' });
}

/** HTML sans les images intégrées (le base64 pourrait contenir n'importe quelle suite de lettres). */
const sansImages = (html) => html.replace(/data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+/g, 'data:');

const premier = (() => {
  const { dossier, audit } = copierExemple();
  const sortie = lancer(audit);
  return { dossier, audit, sortie, html: readFileSync(join(dossier, NOM), 'utf8') };
})();

test('le rapport est un seul fichier HTML écrit à côté de .audit/, et le résumé tient en 40 lignes', () => {
  assert.equal(premier.sortie.status, 0, premier.sortie.stderr);
  const html = readdirSync(premier.dossier).filter((f) => f.endsWith('.html'));
  assert.deepEqual(html, [NOM]);
  const lignes = premier.sortie.stdout.trim().split('\n');
  assert.ok(lignes.length <= 40);
  const resume = JSON.parse(premier.sortie.stdout);
  assert.equal(resume.rapport, join(premier.dossier, NOM));
  assert.deepEqual(resume.premiers.map((p) => p.id), ['RGAA-3.2', 'TXT-REGISTRE-TU-VOUS', 'COH-COULEURS-PROCHES']);
  assert.equal(resume.comptes.majeur, 2);
  // Constats qui ont au moins un point à vérifier : le constat à vérifier, et un écart dont un candidat l'est aussi.
  assert.equal(resume.comptes.aVerifier, 2);
  assert.match(resume.signature, /^Cet audit a été produit .*\(réduire ces coûts.*\[Olivier de Katiro Studio\]\(https:\/\/www\.linkedin\.com\/in\/olivierparant\/\)/, 'signature du code, lue dans textes.json, que le skill recopie');
  assert.ok(premier.html.includes('Genchi (UX/UI Audit Lead), Kaizen (Front-end Audit Lead)'), 'pied du rapport : l\'équipe de l\'audit web et du code');
});

test('écrans détaillés : périmètre et chiffres le disent ; sans code, l\'avertissement est en tête', () => {
  const { dossier, audit } = copierExemple();
  try {
    const fichier = join(audit, 'web', 'portrait.json');
    const portrait = JSON.parse(readFileSync(fichier, 'utf8'));
    writeFileSync(fichier, `${JSON.stringify(sceller({ ...portrait, pages: { ...portrait.pages, detaillees: 3 } }))}\n`);
    rmSync(join(audit, 'code'), { recursive: true, force: true });
    rmSync(join(audit, 'verdicts.json'));
    const sortie = lancer(audit);
    assert.equal(sortie.status, 0, sortie.stderr);
    const resume = JSON.parse(sortie.stdout);
    assert.equal(resume.perimetre.detaillees, 3);
    assert.equal(resume.sansCode, true);
    const html = readFileSync(join(dossier, NOM), 'utf8');
    assert.match(html, /3 écrans audités en détail, 4 pages relevées pour la cohérence/);
    assert.match(html, /pages relevées pour la cohérence/);
    assert.match(html, /encart-sans-code/);
    assert.equal(JSON.parse(premier.sortie.stdout).sansCode, false, 'avec le code, pas d\'avertissement');
    assert.ok(!premier.html.includes('class="encart encart-sans-code"'));
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
});

test('aucune ressource externe : seuls des liens <a href> sortent du fichier', () => {
  const html = sansImages(premier.html);
  assert.doesNotMatch(html, /<link\b/i);
  assert.doesNotMatch(html, /<script[^>]+src=/i);
  assert.doesNotMatch(html, /@import|url\(\s*['"]?https?:/i);
  assert.doesNotMatch(html, /\bsrc="(?!data:)/i);
  const urls = [...html.matchAll(/https?:\/\/[^\s"'<>)]+/g)].map((m) => m.index);
  for (const index of urls) {
    const avant = html.slice(Math.max(0, index - 200), index);
    const dansLien = /<a [^>]*href="$/.test(avant);
    const enTexte = />[^<]*$/.test(avant);
    assert.ok(dansLien || enTexte, `URL hors lien : ${html.slice(index, index + 60)}`);
  }
  assert.match(html, /href="https:\/\/www\.katiro\.studio\/"/);
  assert.match(html, /Rapport produit par l(&#39;|')équipe d(&#39;|')agents de Katiro Studio : /);
});

test('vocabulaire : aucun mot interdit hors de l\'avertissement légal, aucun tiret cadratin', () => {
  const html = sansImages(premier.html).replace(/<div class="encart encart-legal" data-texte-legal>.*?<\/div>/gs, '');
  for (const mot of ['conforme', 'conformité', 'score', 'note', 'violation', 'critique']) {
    const trouve = new RegExp(`(^|[^\\p{L}])${mot}([^\\p{L}]|$)`, 'iu').exec(html);
    assert.equal(trouve, null, trouve ? `${mot} : ${html.slice(trouve.index - 60, trouve.index + 60)}` : '');
  }
  assert.ok(!premier.html.includes('\u2014'));
});

test('les sections sont présentes et dans l\'ordre : l\'essentiel, le plan d\'action, puis l\'inventaire UI', () => {
  const ordre = ['essentiel', 'plan', 'inventaire', 'domaines', 'accessibilite', 'code', 'non-verifie', 'methode']
    .map((id) => premier.html.indexOf(`<section id="${id}"`));
  assert.ok(ordre.every((i) => i > 0), JSON.stringify(ordre));
  assert.deepEqual([...ordre].sort((a, b) => a - b), ordre);
  assert.match(premier.html, /<html lang="fr">/);
  assert.match(premier.html, /id="fiabilite"/);
  assert.equal((premier.html.match(/data-texte-legal/g) ?? []).length, 2);
  assert.match(premier.html, /Avec un token unique, ce serait 1 fichier\./);
  assert.match(premier.html, /<details class="replie"><summary>Voir les autres exemples \(3\)/);
  for (const liste of ['aCorriger', 'aFaire', 'aVerifier']) assert.match(premier.html, new RegExp(`id="plan-${liste}"`), liste);
  assert.match(premier.html, /<p class="que-faire">/, 'chaque ligne du plan dit quoi faire');
  assert.match(premier.html, /<ul class="conclusions">/, 'l\'inventaire conclut chaque famille');
});

test('les candidats à vérifier sont montrés comme tels, jamais comme des écarts', () => {
  const article = premier.html.match(/<article class="constat constat-a-verifier" id="c-erg-sign-icone-convention".*?<\/article>/s)?.[0];
  assert.ok(article);
  assert.match(article, /data-gravite="a-verifier"/);
  assert.doesNotMatch(article, /class="badge g-/);
  assert.match(article, /Désaccord sur Q1/);
});

test('les liens candidats jugés : confirmé passe probable, rejeté sans site, désaccord reste candidat', () => {
  const ligne = (n) => premier.html.match(new RegExp(`<tr><td><a href="#c-rgaa-3-2">[^<]*</a></td><td>${n}</td>.*?</tr>`))?.[0] ?? '';
  assert.match(ligne(2), /n-probable">Probable<\/span><\/td><td><code>src\/pages\/Projets\.tsx:88<\/code><\/td>/);
  assert.doesNotMatch(ligne(2), /Carte\.tsx/);
  assert.match(ligne(3), /n-non-retrouve">Non retrouvé<\/span><\/td><td>Cause non retrouvée dans le dépôt\.<\/td>/);
  assert.match(ligne(4), /n-candidat">Candidat<\/span><\/td><td><code>src\/pages\/Index\.tsx:51<\/code>/);
  assert.doesNotMatch(premier.html, /LIENS/);
  assert.deepEqual(JSON.parse(premier.sortie.stdout).reglesInconnues, ['ERG-REGLE-FUTURE']);
});

test('appliquerJugements rend un nouvel objet sans toucher code/liens.json', () => {
  const liens = { version: 1, liens: [{ constat: 'R', exemple: 1, niveau: 'candidat', sites: [{ fichier: 'a.css', ligne: 2 }] }] };
  const avant = JSON.stringify(liens);
  const aJuger = [{ mode: 'code', donnees: { regle: 'LIENS', candidats: [{ id: 'LIENS:1', cible: { constat: 'R', exemple: 1, fichier: 'a.css', ligne: 2 } }] } }];
  const verdicts = { verdicts: [{ candidat: 'LIENS:1', regle: 'LIENS', verdict: 'sans-ecart', accord: { Q1: 'NON' } }] };
  const juges = appliquerJugements(liens, verdicts, aJuger);
  assert.deepEqual(juges.liens[0].sites, []);
  assert.equal(juges.liens[0].niveau, 'non-retrouve');
  assert.equal(JSON.stringify(liens), avant);
  const incertain = { verdicts: [{ ...verdicts.verdicts[0], accord: { Q1: 'INCERTAIN' } }] };
  assert.equal(appliquerJugements(liens, incertain, aJuger), liens);
});

test('les textes des sites audités sont échappés', () => {
  assert.ok(!premier.html.includes('<script>alert'));
  assert.ok(!premier.html.includes('<img src=x'));
  assert.match(premier.html, /&lt;script&gt;alert\(&quot;injection&quot;\)&lt;\/script&gt;/);
  assert.equal((premier.html.match(/<script/g) ?? []).length, 1);
});

test('une alerte ne montre aucune valeur de secret', () => {
  assert.ok(!premier.html.includes('EYJFAUXSECRETNEPASAFFICHER'));
  assert.ok(!premier.sortie.stdout.includes('EYJFAUXSECRETNEPASAFFICHER'));
  assert.match(premier.html, /Indice à vérifier dans src\/lib\/admin\.ts, ligne 3 : JWT role=service_role\./);
});

test('mêmes entrées : même HTML à l\'octet, sans date de génération', () => {
  const second = copierExemple();
  assert.equal(lancer(second.audit).status, 0);
  assert.equal(readFileSync(join(second.dossier, NOM), 'utf8'), premier.html);
  const dates = [...premier.html.matchAll(/\d{4}-\d{2}-\d{2}/g)].map((m) => m[0]);
  assert.deepEqual([...new Set(dates)], ['2026-12-03']);
});

test('un sceau faux fait refuser le rapport (code 1)', () => {
  const { dossier, audit } = copierExemple();
  const chemin = join(audit, 'web/regles.json');
  writeFileSync(chemin, readFileSync(chemin, 'utf8').replace('"valeur": 8', '"valeur": 2'));
  const sortie = lancer(audit);
  assert.equal(sortie.status, 1);
  assert.match(sortie.stderr, /web\/regles\.json/);
  assert.deepEqual(readdirSync(dossier).filter((f) => f.endsWith('.html')), []);
});

test('une règle absente du référentiel s\'affiche avec son identifiant et est signalée', () => {
  assert.match(premier.html, /id="c-erg-regle-future"/);
  assert.match(premier.html, /La règle ERG-REGLE-FUTURE est absente du référentiel/);
});

test('les fichiers facultatifs absents sont dits, et le rapport sort quand même', () => {
  const { dossier, audit } = copierExemple();
  rmSync(join(audit, 'code'), { recursive: true });
  rmSync(join(audit, 'verdicts.json'));
  const sortie = lancer(audit);
  assert.equal(sortie.status, 0, sortie.stderr);
  const html = readFileSync(join(dossier, NOM), 'utf8');
  assert.match(html, /Fichier absent : code\/regles\.json/);
  assert.match(html, /Fichier absent : verdicts\.json/);
  assert.doesNotMatch(html, /<section id="code"/);
});

test('au-delà du budget d\'images, 5 exemples par constat, et le rapport le dit', () => {
  const { audit } = copierExemple();
  const libre = produireRapport({ audit, referentiel: REFERENTIEL, ecrire: false });
  const budget = { images: libre.rendu.images.emises - 1, octets: 15 * 1024 * 1024, exemplesReduits: 5 };
  const reduit = produireRapport({ audit, referentiel: REFERENTIEL, ecrire: false, budget });
  assert.equal(reduit.rendu.limite, true);
  assert.ok(reduit.rendu.images.emises <= budget.images);
  assert.match(reduit.html, /seuls les 5 premiers exemples de chaque constat sont illustrés/);
});

test('sans audit.json : erreur d\'usage (code 2)', () => {
  const vide = mkdtempSync(join(tmpdir(), 'andon-vide-'));
  assert.equal(lancer(vide).status, 2);
});

test('politique de sécurité du contenu : rien d\'externe, le seul script admis par son empreinte', () => {
  const csp = premier.html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/)?.[1].replace(/&#39;/g, "'");
  assert.ok(csp, 'meta CSP absente');
  const script = premier.html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const empreinte = createHash('sha256').update(script, 'utf8').digest('base64');
  assert.equal(csp, `default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'sha256-${empreinte}'; base-uri 'none'; form-action 'none'`);
  assert.ok(premier.html.indexOf('Content-Security-Policy') < premier.html.indexOf('<style>'), 'la politique précède le style et le script');
  assert.match(script, /beforeprint/);
  assert.match(script, /getElementById\('filtres'\)/);
});

test('toute erreur d\'Andon sort en JSON lisible, code 1, sans trace de pile', () => {
  const { audit } = copierExemple();
  writeFileSync(join(audit, 'audit.json'), '{pas du json');
  const sortie = lancer(audit);
  assert.equal(sortie.status, 1);
  const resume = JSON.parse(sortie.stdout);
  assert.match(resume.erreur, /le rapport n'a pas pu être produit/);
  assert.doesNotMatch(sortie.stdout + sortie.stderr, /\n\s+at /);
  const refus = copierExemple();
  const chemin = join(refus.audit, 'web/regles.json');
  writeFileSync(chemin, readFileSync(chemin, 'utf8').replace('"valeur": 8', '"valeur": 2'));
  const sortieRefus = lancer(refus.audit);
  assert.equal(sortieRefus.status, 1);
  assert.deepEqual(JSON.parse(sortieRefus.stdout).fichiers, ['web/regles.json']);
});

test('verdicts.json périmé (fichiers à juger changés, ou sans sceaux) : rapport refusé', () => {
  const { dossier, audit } = copierExemple();
  const chemin = join(audit, 'web/a-juger/ERG-HIER-REGARD.json');
  const fichier = JSON.parse(readFileSync(chemin, 'utf8'));
  const { sceau, ...sansSceau } = fichier;
  writeFileSync(chemin, JSON.stringify(sceller({ ...sansSceau, candidats: fichier.candidats.slice(1) })));
  const sortie = lancer(audit);
  assert.equal(sortie.status, 1);
  const resume = JSON.parse(sortie.stdout);
  assert.match(resume.erreur, /ont changé depuis verdicts\.json.*relancez les agents/);
  assert.deepEqual(resume.fichiers, ['web/a-juger/ERG-HIER-REGARD.json']);
  assert.deepEqual(readdirSync(dossier).filter((f) => f.endsWith('.html')), []);
  const ancien = copierExemple();
  const cheminVerdicts = join(ancien.audit, 'verdicts.json');
  const { aJuger, sceau: s2, ...reste } = JSON.parse(readFileSync(cheminVerdicts, 'utf8'));
  writeFileSync(cheminVerdicts, JSON.stringify(sceller(reste)));
  assert.match(JSON.parse(lancer(ancien.audit).stdout).erreur, /relancez verdicts\.mjs/);
});

test('un candidat du code (REGLE:n) n\'a ni page ni vue ; un candidat web garde les siennes', () => {
  const verdicts = { regles: [{ id: 'CODE-COMPOSANTS-RECOPIES', statut: 'ecart', gravite: 'mineur', ecarts: 1 }, { id: 'ERG-X', statut: 'ecart', gravite: 'mineur', ecarts: 1 }],
    verdicts: [{ candidat: 'CODE-COMPOSANTS-RECOPIES:1', regle: 'CODE-COMPOSANTS-RECOPIES', verdict: 'ecart', gravite: 'mineur', desaccords: [] },
      { candidat: 'ERG-X:P003:mobile:2', regle: 'ERG-X', verdict: 'ecart', gravite: 'mineur', desaccords: [] }] };
  const ctx = creerContexte({ regles: new Map(), verdicts, aJuger: [], pagesTotal: 4 });
  const code = construireConstat({ id: 'CODE-COMPOSANTS-RECOPIES', statut: 'a-juger', preuves: [] }, 'code', ctx);
  assert.deepEqual([code.candidats[0].page, code.candidats[0].vue], [null, null]);
  assert.equal(code.portee.pages, 0);
  const web = construireConstat({ id: 'ERG-X', statut: 'a-juger', preuves: [] }, 'web', ctx);
  assert.deepEqual([web.candidats[0].page, web.candidats[0].vue], ['P003', 'mobile']);
});

/** Champs entre accents graves du premier paragraphe d'une étape « Présentation » d'un skill (jusqu'à la ligne vide). */
function champsPresentation(skill, titre) {
  const texte = readFileSync(join(RACINE, `plugins/saas-design-audit/skills/${skill}/SKILL.md`), 'utf8');
  const debut = texte.indexOf(titre);
  assert.ok(debut >= 0, `${skill} : ${titre}`);
  const etape = texte.slice(debut, texte.indexOf('\n\n', debut));
  return [...etape.matchAll(/`([A-Za-z][\w.-]*)`/g)].map((m) => m[1]);
}

/** Toutes les clés d'un objet, à toute profondeur, avec leurs chemins pointés depuis chaque niveau. */
function chemins(valeur, prefixe = '', sortie = new Set()) {
  if (Array.isArray(valeur)) valeur.forEach((v) => chemins(v, prefixe, sortie));
  else if (valeur && typeof valeur === 'object') {
    for (const [cle, v] of Object.entries(valeur)) {
      sortie.add(cle);
      if (prefixe) sortie.add(`${prefixe}.${cle}`);
      chemins(v, cle, sortie);
    }
  }
  return sortie;
}

test('le résumé d\'Andon porte les chiffres de la présentation, et les skills en citent les champs exacts', () => {
  const { audit } = copierExemple();
  const cheminRegles = join(audit, 'code/regles.json');
  const regles = JSON.parse(readFileSync(cheminRegles, 'utf8'));
  const taux = sceller({ id: 'CODE-TAUX-RELIE', statut: 'ecart', gravite: 'mineur', valeur: { couleur: 65.71, typo: 81.25, espacement: 100, rayon: 100, ombre: null, architecture: null }, preuves: [], preuvesTotal: 0 });
  const { sceau, ...sansSceau } = regles;
  writeFileSync(cheminRegles, JSON.stringify(sceller({ ...sansSceau, regles: [...regles.regles, taux] })));
  const sortie = lancer(audit);
  assert.equal(sortie.status, 0, sortie.stderr);
  assert.ok(sortie.stdout.trim().split('\n').length <= 40);
  const r = JSON.parse(sortie.stdout);
  assert.deepEqual(r.perimetre, { pages: 4, detaillees: 4, vues: ['desktop', 'mobile'], connexion: 'compte-test' });
  assert.deepEqual(r.portrait, { pagesAuditees: 4, ecransDetailles: 4, couleurs: 15, presquePareilles: 2, taillesTexte: 7, variantesBouton: 4 });
  assert.deepEqual(r.vuesInstables, { nombre: 1, liste: ['P002/mobile'] });
  assert.equal(r.ecrituresBloquees, 2);
  assert.deepEqual(r.pile, { cadriciel: 'react', tailwind: 3, shadcn: true, generateur: 'lovable', couverture: 'complet' });
  assert.deepEqual(r.couts[0], { id: 'CODE-COUT-COULEUR-PRINCIPALE', statut: 'ecart', fichiers: 14, tousFichiers: 18, avecVariableUnique: 1 });
  assert.equal(r.couts.find((c) => c.id === 'CODE-COUT-POLICE').avecVariableUnique, null);
  assert.equal(r.partReliee.couleur, 65.71);
  assert.equal(r.recopiesConfirmees, null);
  assert.deepEqual(r.causesRetrouvees, { exemples: 5, retrouvees: 3, candidates: 1, nonRetrouvees: 1 });
  assert.deepEqual(r.alertes, { regles: 1, indices: 1 });
  const connus = chemins(r);
  const valeurs = new Set(['aucune', 'compte-test', 'CODE-COUT-COULEUR-PRINCIPALE']);
  for (const [skill, titre] of [['web', '### 9. Présentation'], ['code', '### 6. Présentation']]) {
    const champs = champsPresentation(skill, titre);
    assert.ok(champs.length > 8, skill);
    for (const champ of champs) assert.ok(connus.has(champ) || valeurs.has(champ), `${skill} : champ « ${champ} » absent du résumé`);
  }
  assert.match(premier.html, /<dt>couleurs<\/dt><dd>15<\/dd>/);
});

test('audit du code seul (site.url null) : le rapport porte le nom du produit', () => {
  const { dossier, audit } = copierExemple();
  const donnees = JSON.parse(readFileSync(join(audit, 'audit.json'), 'utf8'));
  writeFileSync(join(audit, 'audit.json'), JSON.stringify({ ...donnees, site: { url: null, nom: 'Été Facile & Co' }, pages: { mode: 'aucune', liste: [], exclusions: [] } }));
  for (const chemin of ['web', 'reponses', 'verdicts.json', 'code/a-juger']) rmSync(join(audit, chemin), { recursive: true, force: true });
  const sortie = lancer(audit);
  assert.equal(sortie.status, 0, sortie.stderr);
  assert.deepEqual(readdirSync(dossier).filter((f) => f.endsWith('.html')), ['rapport-audit-ete-facile-co.html']);
  const resume = JSON.parse(sortie.stdout);
  assert.equal(resume.perimetre, null);
  assert.equal(resume.portrait, null);
  const html = readFileSync(join(dossier, 'rapport-audit-ete-facile-co.html'), 'utf8');
  assert.match(html, /<section id="code"/);
  assert.match(html, /Été Facile &amp; Co/);
});

test('fiabilité lue dans web/portrait.diag.json (facultatif) : navigateur, vues instables, écritures bloquées', () => {
  const debut = premier.html.indexOf('id="fiabilite"');
  const fiab = premier.html.slice(debut, premier.html.indexOf('</dl>', debut)).replace(/&#39;/g, "'");
  assert.match(fiab, /<dd>131<\/dd>/);
  assert.match(fiab, /<dd>darwin<\/dd>/);
  assert.match(fiab, /<code>P002\/mobile \(plafond de stabilité atteint\)<\/code>/);
  assert.match(fiab, /<p class="encart">2 requêtes d'écriture ont été bloquées pendant la collecte, pour ne rien modifier dans l'outil : certaines données peuvent manquer sur les captures\.<\/p>/);
  assert.doesNotMatch(fiab, /<dd>\?<\/dd>/);
  const { dossier, audit } = copierExemple();
  const chemin = join(audit, 'web/portrait.diag.json');
  writeFileSync(chemin, JSON.stringify({ ...JSON.parse(readFileSync(chemin, 'utf8')), ecrituresBloquees: 0 }));
  assert.equal(lancer(audit).status, 0);
  assert.doesNotMatch(readFileSync(join(dossier, NOM), 'utf8'), /requêtes d&#39;écriture ont été bloquées/);
  rmSync(chemin);
  const sortie = lancer(audit);
  assert.equal(sortie.status, 0, sortie.stderr);
  const r = JSON.parse(sortie.stdout);
  assert.deepEqual([r.vuesInstables, r.ecrituresBloquees], [{ nombre: 0, liste: [] }, null]);
  assert.deepEqual(r.manquants, ['web/portrait.diag.json']);
});
