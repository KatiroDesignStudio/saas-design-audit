// Garde-fous du mode web : liste interdite normalisée, méthodes, origine, sitemaps bornés, reprise, vérification,
// codes de sortie. La partie avec Chrome (requêtes réellement parties, champs préremplis, redirection vers une autre
// origine) est sautée proprement si Chrome est absent. Aucun accès réseau : serveurs 127.0.0.1 et Chrome hors ligne.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { demarrerServeur } from './aide/serveur.mjs';
import { supprimerDossierChrome as supprimerDossier } from '../plugins/saas-design-audit/scripts/web/chrome.mjs';
import { sceller, versionSuffisante } from '../plugins/saas-design-audit/scripts/lib/commun.mjs';
import { estInterdite, motifRefus } from '../plugins/saas-design-audit/scripts/web/garde.mjs';
import { ecrituresBloquees, estLotLecturesGraphql, estRenouvellement } from '../plugins/saas-design-audit/scripts/web/lectures-post.mjs';
import { chargerLexiques, listeNoire, motifsCreation, selecteursBandeaux } from '../plugins/saas-design-audit/scripts/web/lexiques.mjs';
import { lireSitemaps, lireTexte, SITEMAP_OCTETS_MAX } from '../plugins/saas-design-audit/scripts/web/decouvrir.mjs';
import { collecter, dejaFaite, lirePages } from '../plugins/saas-design-audit/scripts/web/collecter.mjs';
import { verifier } from '../plugins/saas-design-audit/scripts/web/verifier.mjs';
import { lireMessage } from '../plugins/saas-design-audit/scripts/web/cdp.mjs';
import { trouverChrome } from '../plugins/saas-design-audit/scripts/web/chrome.mjs';

const ICI = fileURLToPath(new URL('.', import.meta.url));
const REFERENTIEL = join(ICI, 'aide', 'referentiel-web');
const SCRIPTS = join(ICI, '..', 'plugins', 'saas-design-audit', 'scripts', 'web');
const { lexiques } = chargerLexiques(REFERENTIEL);
const NOIRE = listeNoire(lexiques);
const sauter = trouverChrome() ? false : 'Chrome introuvable : garde réseau non testée dans le navigateur';

const ecrire = (f, x) => { mkdirSync(join(f, '..'), { recursive: true }); writeFileSync(f, `${JSON.stringify(x)}\n`); };
const dossierTemporaire = () => mkdtempSync(join(tmpdir(), 'sda-garde-'));
const lancer = (script, args) => spawnSync(process.execPath, [join(SCRIPTS, script), ...args], { encoding: 'utf8', timeout: 30000 });

test('liste interdite : paiement, facturation, déconnexions, avec accents et encodage', () => {
  for (const chemin of ['/checkout', '/settings/billing', '/facturation', '/pay', '/pay-now', '/payment', '/paiement',
    '/subscribe', '/abonnement', '/upgrade', '/purchase', '/buy', '/acheter', '/order', '/commande', '/log_out',
    '/Log-Out', '/signoff', '/sign-off', '/disconnect', '/d%C3%A9connexion', '/D%C3%89CONNEXION', '/abmelden',
    '/cerrar-sesi%C3%B3n', '/compte?etape=pay']) {
    assert.ok(estInterdite(`http://x.test${chemin}`, NOIRE), `${chemin} devrait être refusée`);
  }
  for (const chemin of ['/orders', '/orders/42', '/commandes', '/mes-commandes', '/pays/france', '/payroll', '/payments',
    '/subscribers', '/abonnements', '/projets']) {
    assert.ok(!estInterdite(`http://x.test${chemin}`, NOIRE), `${chemin} devrait passer (liste, pas action)`);
  }
});

test('garde : méthodes, pré-vol, origine des documents, fichiers statiques et /api/ en lecture', () => {
  const regles = { listeNoire: NOIRE, origine: 'http://x.test' };
  assert.equal(motifRefus({ url: 'http://x.test/a', methode: 'POST', type: 'XHR' }, regles), 'methode');
  assert.equal(motifRefus({ url: 'http://x.test/a', methode: 'POST', type: 'Document' }, regles), 'methode');
  assert.equal(motifRefus({ url: 'http://x.test/a', methode: 'DELETE', type: 'Fetch' }, regles), 'methode');
  assert.equal(motifRefus({ url: 'http://x.test/a', methode: 'OPTIONS', type: 'Preflight', entetes: { 'Access-Control-Request-Method': 'GET' } }, regles), null);
  assert.equal(motifRefus({ url: 'http://x.test/a', methode: 'OPTIONS', type: 'Other' }, regles), 'methode');
  assert.equal(motifRefus({ url: 'http://y.test/', methode: 'GET', type: 'Document' }, regles), 'hors-origine');
  assert.equal(motifRefus({ url: 'http://y.test/logo.svg', methode: 'GET', type: 'Image' }, regles), null);
  assert.equal(motifRefus({ url: 'http://x.test/compte/logout', methode: 'GET', type: 'Image' }, regles), 'liste-noire');
  assert.equal(motifRefus({ url: 'http://x.test/assets/reset.css', methode: 'GET', type: 'Stylesheet' }, regles), null);
  assert.equal(motifRefus({ url: 'http://x.test/api/projets', methode: 'GET', type: 'Fetch' }, regles), null);
  assert.equal(motifRefus({ url: 'http://x.test/api/projets', methode: 'GET', type: 'Document' }, regles), 'liste-noire');
  assert.equal(motifRefus({ url: 'http://x.test/api/logout', methode: 'GET', type: 'Fetch' }, regles), 'liste-noire');
});

test('listes de sécurité : le référentiel du plugin est la seule source, et sans elles rien ne part', () => {
  const reel = chargerLexiques(join(ICI, '..', 'plugins', 'saas-design-audit', 'referentiel')).lexiques;
  assert.ok(listeNoire(reel).length > 30);
  assert.ok(motifsCreation(reel).includes('/nouvelle'));
  const bandeaux = selecteursBandeaux(reel);
  assert.match(new Map(bandeaux).get('didomi'), /#didomi-notice/);
  assert.match(new Map(bandeaux).get('didomi'), /#didomi-popup/);
  assert.equal(bandeaux.at(-1)[0], 'generique', 'le sélecteur générique passe en dernier');
  assert.throws(() => listeNoire({}), /urls-interdites absent ou vide/);
  assert.throws(() => selecteursBandeaux({}), /bandeaux-cookies absent ou vide/);
  assert.throws(() => estInterdite('http://x.test/', []), /liste interdite absente/);
  assert.equal(motifRefus({ url: 'http://x.test/', methode: 'GET', type: 'Document' }, {}), 'liste-noire');
});

test('POST de lecture : renouvellement de jeton et query GraphQL passent, toute écriture reste refusée', () => {
  const regles = { listeNoire: NOIRE, origine: 'http://x.test', contactees: new Set(['https://abc.supabase.co']) };
  const post = (url, corps, type = 'Fetch') => motifRefus({ url, methode: 'POST', type, corps }, regles);
  const q = (query, operationName) => JSON.stringify({ query, ...(operationName ? { operationName } : {}) });
  assert.equal(post('https://abc.supabase.co/auth/v1/token?grant_type=refresh_token', '{"refresh_token":"x"}'), null);
  assert.equal(post('http://x.test/oauth/token', 'grant_type=refresh_token&refresh_token=x'), null);
  assert.equal(post('https://autre.test/auth/v1/token?grant_type=refresh_token', ''), 'methode', 'hôte jamais contacté');
  assert.equal(post('http://x.test/auth/v1/token?grant_type=refresh_token', '', 'Document'), 'methode', 'jamais une navigation');
  assert.equal(post('http://x.test/oauth/token', 'grant_type=authorization_code&code=x'), 'methode');
  assert.equal(post('http://x.test/graphql', q('query Projets { projets { id } }', 'Projets')), null);
  assert.equal(post('http://x.test/graphql', q('{ projets { id } }')), null);
  assert.equal(post('http://x.test/graphql', q('# mutation en commentaire\nquery { a(texte: "mutation") }')), null);
  assert.equal(post('http://x.test/graphql', q('mutation { supprimer(id: 1) }')), 'methode');
  assert.equal(post('http://x.test/graphql', q('subscription { evenements { id } }')), 'methode');
  assert.equal(post('http://x.test/graphql', q('query A { a } mutation B { b }')), 'methode');
  assert.equal(post('http://x.test/graphql', q('query createProjet { a }', 'createProjet')), 'methode');
  assert.equal(post('http://x.test/graphql', q('query { a }', 'upsertLigne')), 'methode');
  assert.ok(estLotLecturesGraphql(JSON.stringify([{ query: '{ a }' }, { query: 'query B { b }' }])));
  assert.equal(post('http://x.test/graphql', JSON.stringify([{ query: '{ a }' }, { query: 'mutation M { b }' }])), 'methode');
  assert.equal(post('http://x.test/graphql', JSON.stringify({ operationName: 'Projets', extensions: { persistedQuery: {} } })), 'methode');
  assert.equal(post('http://x.test/action', 'x=1'), 'methode');
  assert.equal(motifRefus({ url: 'http://x.test/graphql', methode: 'PUT', type: 'Fetch', corps: q('{ a }') }, regles), 'methode');
  assert.ok(!estRenouvellement('http://x.test/token', 'grant_type=password'));
  assert.deepEqual(ecrituresBloquees([{ motif: 'methode', methode: 'POST' }, { motif: 'liste-noire', methode: 'GET' }, { motif: 'methode', methode: 'DELETE' }, { motif: 'methode', methode: 'POST' }]), { DELETE: 1, POST: 2 });
});

test('sitemaps : seulement l\'origine de l\'audit, redirections contrôlées, 10 fichiers et 2 Mo au plus', async () => {
  const autre = await demarrerServeur();
  const serveur = await demarrerServeur({ ailleurs: autre.url });
  try {
    const urls = await lireSitemaps(serveur.url, NOIRE);
    assert.ok(urls.length > 0);
    assert.ok(urls.every((u) => u.startsWith(serveur.url)), 'une adresse d\'une autre origine a été retenue');
    assert.ok(!serveur.requetes.some((r) => r.includes('logout')), 'une adresse interdite a été ouverte');
    assert.deepEqual(autre.requetes, [], 'l\'autre origine a été contactée');
    assert.ok(!serveur.requetes.includes('/deconnexion/plan.xml'), 'un sitemap interdit a été lu');
    const fichiers = serveur.requetes.filter((r) => r.endsWith('.xml'));
    assert.ok(fichiers.length <= 10, `${fichiers.length} fichiers de sitemap lus`);
    const gros = await lireTexte(`${serveur.url}/gros.xml`, serveur.url, NOIRE);
    assert.equal(gros.length, SITEMAP_OCTETS_MAX);
    assert.equal(await lireTexte(`${autre.url}/sitemap.xml`, serveur.url, NOIRE), '');
  } finally {
    await serveur.fermer();
    await autre.fermer();
  }
});

/** Audit synthétique : pages.json et vues scellées dans les statuts donnés. */
function auditStatuts(statuts) {
  const dossier = dossierTemporaire();
  const pages = Object.keys(statuts).map((id) => ({ id, url: `http://x.test/${id}`, gabarit: `/${id}`, retenue: true }));
  ecrire(join(dossier, 'web', 'pages.json'), { version: 1, origine: 'http://x.test', pages });
  for (const [id, { statut, instable = false }] of Object.entries(statuts)) {
    ecrire(join(dossier, 'web', 'pages', id, 'desktop.json'), sceller({ version: 1, page: id, vue: 'desktop', etat: { statut } }));
    ecrire(join(dossier, 'web', 'pages', id, 'desktop.diag.json'), { instable, motifsInstable: instable ? ['fuseau'] : [] });
  }
  return dossier;
}

test('reprise : seules les vues ok ou refusées sont faites ; erreur et session perdue rendent la collecte incomplète', () => {
  const dossier = auditStatuts({ P001: { statut: 'ok', instable: true }, P002: { statut: 'refusee' }, P003: { statut: 'erreur' }, P004: { statut: 'session-perdue' } });
  try {
    const web = join(dossier, 'web');
    const faite = (id) => dejaFaite(web, { id }, 'desktop');
    assert.deepEqual(['P001', 'P002', 'P003', 'P004'].map(faite), [true, true, false, false]);
    const etat = verifier(dossier, { vues: ['desktop'] });
    assert.equal(etat.complet, false);
    assert.deepEqual(etat.instables, ['P001/desktop']);
    assert.deepEqual(etat.nonCollectees.map((x) => x.statut), ['refusee', 'erreur', 'session-perdue']);
    assert.equal(verifier(dossier, { vues: ['desktop'], pages: ['P001', 'P002'] }).complet, true);
    assert.equal(lancer('verifier.mjs', ['--audit', dossier, '--vues', 'desktop']).status, 1);
  } finally {
    rmSync(dossier, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('--pages avec un identifiant absent : erreur d\'usage (code 2) qui le nomme', () => {
  const dossier = auditStatuts({ P001: { statut: 'ok' } });
  try {
    assert.throws(() => lirePages(dossier, ['P001', 'P999']), (e) => e.usage === true && /P999/.test(e.message));
    assert.throws(() => verifier(dossier, { pages: ['P042'] }), (e) => e.usage === true && /P042/.test(e.message));
    for (const script of ['collecter.mjs', 'verifier.mjs']) {
      const r = lancer(script, ['--audit', dossier, '--pages', 'P999']);
      assert.equal(r.status, 2, `${script} : ${r.stderr}`);
      assert.match(r.stderr, /P999/);
    }
  } finally {
    rmSync(dossier, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('erreurs d\'option des scripts web : code 2', () => {
  const dossier = dossierTemporaire();
  try {
    assert.equal(lancer('connexion.mjs', ['--audit', dossier]).status, 2);
    assert.equal(lancer('collecter.mjs', ['--audit', dossier, '--vues', 'tablette']).status, 2);
    assert.equal(lancer('decouvrir.mjs', ['--audit', dossier]).status, 2);
    assert.equal(lancer('decouvrir.mjs', ['--audit', dossier, '--url', 'http://x.test', '--plafond', 'beaucoup']).status, 2);
    assert.equal(lancer('agreger.mjs', ['--audit', dossier]).status, 2);
    assert.equal(lancer('chrome.mjs', ['autre']).status, 2);
  } finally {
    rmSync(dossier, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('version de Node : majeure puis mineure (crc32 de node:zlib dès 22.2)', () => {
  assert.equal(versionSuffisante('22.1.0'), false);
  assert.equal(versionSuffisante('21.9.0'), false);
  assert.equal(versionSuffisante('22.2.0'), true);
  assert.equal(versionSuffisante('23.0.1'), true);
});

test('CDP : un message illisible est ignoré, pas fatal', () => {
  assert.equal(lireMessage('{pas du json'), null);
  assert.equal(lireMessage('42'), null);
  assert.deepEqual(lireMessage(Buffer.from('{"id":1,"result":{}}')), { id: 1, result: {} });
});

// ---------- dans Chrome ----------

let autre;
let serveur;
let racine;
let bilan;

/** Collecte desktop de pages choisies, avec un fuseau impossible à fixer. */
async function collecteGardee() {
  const dossier = join(racine, '.audit');
  const pages = [['P001', '/envoi'], ['P002', '/prerempli'], ['P003', '/vers-ailleurs'], ['P004', '/compte/logout']]
    .map(([id, chemin]) => ({ id, url: `${serveur.url}${chemin}`, gabarit: chemin, retenue: true }));
  ecrire(join(dossier, 'audit.json'), { fuseau: 'Mars/Olympe' });
  ecrire(join(dossier, 'web', 'pages.json'), { version: 1, origine: serveur.url, pages });
  bilan = await collecter(dossier, { vues: ['desktop'], pages: null, reprise: false, horsLigne: true }, { referentiel: REFERENTIEL });
  return dossier;
}

before(async () => {
  if (sauter) return;
  racine = dossierTemporaire();
  autre = await demarrerServeur();
  serveur = await demarrerServeur({ ailleurs: autre.url });
  await collecteGardee();
}, { timeout: 180000 });

after(async () => {
  if (serveur) await serveur.fermer();
  if (autre) await autre.fermer();
  if (racine) await supprimerDossier(racine);
});

const lireVue = (id, suffixe = '') => JSON.parse(readFileSync(join(racine, '.audit', 'web', 'pages', id, `desktop${suffixe}.json`), 'utf8'));

test('dans Chrome : aucune requête autre que GET ou HEAD ne part, ni vers une adresse interdite', { skip: sauter }, () => {
  const envois = [...serveur.envois, ...autre.envois];
  const ecritures = envois.filter((e) => !['GET', 'HEAD', 'OPTIONS'].includes(e.methode)).map((e) => `${e.methode} ${e.chemin}`).sort();
  assert.deepEqual(ecritures, ['POST /auth/v1/token?grant_type=refresh_token', 'POST /graphql?n=lecture'],
    'seuls le renouvellement de jeton et la lecture GraphQL passent');
  for (const chemin of ['/action-post', '/api/supprimer', '/balise', '/formulaire-envoye', '/compte/logout']) {
    assert.ok(!serveur.requetes.includes(chemin), `${chemin} a été demandé`);
  }
  assert.ok(serveur.requetes.includes('/donnees-lues'), 'une lecture GET doit passer');
  assert.ok(serveur.requetes.includes('/img/delete-icone.svg'), 'un fichier statique doit passer');
  const motifs = new Set(lireVue('P001', '.diag').refus.map((r) => r.motif));
  assert.ok(motifs.has('methode') && motifs.has('liste-noire') && motifs.has('hors-origine'), [...motifs].join(', '));
  // POST /action-post, /balise, trois POST GraphQL d'écriture ; DELETE /api/supprimer ; POST du formulaire du cadre
  // (session du cadre, comptée dans la même vue).
  const compte = lireVue('P001', '.diag').ecrituresBloquees;
  assert.equal(compte.DELETE, 1);
  assert.ok(compte.POST >= 5, JSON.stringify(compte));
});

test('dans Chrome : un document d\'une autre origine n\'est jamais chargé, une image l\'est', { skip: sauter }, () => {
  assert.ok(!autre.requetes.includes('/cadre'), 'le cadre d\'une autre origine a été chargé');
  assert.ok(!autre.requetes.includes('/'), 'la redirection vers une autre origine a été suivie');
  assert.ok(autre.requetes.includes('/image.svg'), 'une image d\'une autre origine doit passer');
  assert.equal(lireVue('P003').etat.statut, 'hors-origine');
  assert.equal(lireVue('P004').etat.statut, 'refusee');
});

test('dans Chrome : la valeur d\'un champ prérempli n\'est jamais relevée, son placeholder l\'est', { skip: sauter }, () => {
  const texte = readFileSync(join(racine, '.audit', 'web', 'pages', 'P002', 'desktop.json'), 'utf8');
  assert.equal(lireVue('P002').etat.statut, 'ok');
  assert.ok(!texte.includes('valeur-secrete'), texte.match(/.{60}valeur-secrete.{20}/)?.[0]);
  assert.ok(texte.includes('Votre nom') && texte.includes('Quelques mots'));
  assert.ok(texte.includes('Enregistrer'), 'le libellé d\'un bouton input reste relevé');
});

test('dans Chrome : fuseau impossible à fixer, vue instable dans le diagnostic, rien de machine dans le sceau', { skip: sauter }, () => {
  const diag = lireVue('P002', '.diag');
  assert.equal(diag.instable, true);
  assert.ok(diag.motifsInstable.includes('fuseau'));
  assert.equal(typeof diag.echecsCdp.nomsAccessibles, 'number');
  assert.ok(bilan.instables.includes('P002/desktop'));
  const bloc = lireVue('P002');
  assert.equal(bloc.chrome, undefined);
  assert.equal(bloc.etat.instable, undefined);
  assert.equal(bloc.etat.polices, undefined);
  assert.ok(existsSync(join(racine, '.audit', 'web', 'navigateur.json')));
});
