import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { agentDuPlugin, dansAudit, decider } from '../plugins/saas-design-audit/hooks/filtre.mjs';
import { controlerAudit, controlerPages } from '../plugins/saas-design-audit/scripts/lib/formats.mjs';

const AUDIT = {
  version: 1, plugin: '0.1.0', date: '2026-12-03',
  site: { url: 'https://app.exemple.test/', nom: 'Exemple' },
  connexion: 'aucune', compteTest: null, typeProduit: 'b2b', publicDeveloppeur: 'non', langue: 'fr-FR',
  pages: { mode: 'choisir', liste: [], exclusions: [] }, nomsPropres: ['Exemple'], rapide: false,
  depot: { chemin: null, front: null },
};
const PAGES = {
  version: 1, origine: 'https://app.exemple.test',
  pages: [{ id: 'P001', url: 'https://app.exemple.test/', gabarit: '/', titre: 'Accueil', retenue: true }],
};

function dossierAudit() {
  const racine = mkdtempSync(join(tmpdir(), 'sda-filtre-'));
  mkdirSync(join(racine, '.audit', 'web'), { recursive: true });
  return racine;
}

test('les agents du plugin sont reconnus, avec ou sans préfixe', () => {
  assert.equal(agentDuPlugin('saas-design-audit:mura'), 'mura');
  assert.equal(agentDuPlugin('jidoka'), 'jidoka');
  assert.equal(agentDuPlugin('general-purpose'), null);
  assert.equal(agentDuPlugin(undefined), null);
});

test('dansAudit découpe un chemin au dernier dossier .audit', () => {
  assert.deepEqual(dansAudit('/a/b/.audit/web/pages.json'), { racine: '/a/b/.audit', relatif: 'web/pages.json' });
  assert.equal(dansAudit('/a/b/web/pages.json'), null);
});

test('audit.json : le format valide passe, chaque écart est nommé', () => {
  assert.equal(controlerAudit(JSON.stringify(AUDIT)), null);
  const erreur = controlerAudit(JSON.stringify({ ...AUDIT, typeProduit: 'saas', connexion: 'compte-test' }));
  assert.match(erreur, /typeProduit/);
  assert.match(erreur, /compteTest requis/);
  assert.match(controlerAudit('{pas du json'), /JSON invalide/);
});

test('audit.json du code seul : site.url null admis avec pages.mode « aucune », site.nom toujours requis', () => {
  const codeSeul = { ...AUDIT, site: { url: null, nom: 'Exemple' }, pages: { mode: 'aucune', liste: [], exclusions: [] }, depot: { chemin: '../depot', front: null } };
  assert.equal(controlerAudit(JSON.stringify(codeSeul)), null);
  assert.equal(controlerAudit(JSON.stringify({ ...codeSeul, site: { url: 'https://app.exemple.test/', nom: 'Exemple' } })), null);
  assert.match(controlerAudit(JSON.stringify({ ...codeSeul, pages: { ...codeSeul.pages, mode: 'liste' } })), /site\.url doit être une adresse http ou https \(null seulement avec pages\.mode « aucune »\)/);
  assert.match(controlerAudit(JSON.stringify({ ...codeSeul, site: { url: null } })), /site\.nom manquant/);
  assert.match(controlerAudit(JSON.stringify({ ...codeSeul, site: { url: 'ftp://exemple.test', nom: 'Exemple' } })), /ou null pour un audit du code seul/);
  assert.match(controlerAudit(JSON.stringify({ ...AUDIT, pages: { ...AUDIT.pages, mode: 'aucun' } })), /pages\.mode doit valoir choisir, tout, liste, aucune/);
});

test('pages.json : origine unique, identifiants uniques, au moins une page retenue', () => {
  assert.equal(controlerPages(JSON.stringify(PAGES)), null);
  const autreOrigine = { ...PAGES, pages: [...PAGES.pages, { ...PAGES.pages[0], id: 'P002', url: 'https://ailleurs.test/' }] };
  assert.match(controlerPages(JSON.stringify(autreOrigine)), /hors de l'origine/);
  const double = { ...PAGES, pages: [PAGES.pages[0], PAGES.pages[0]] };
  assert.match(controlerPages(JSON.stringify(double)), /en double/);
  const aucune = { ...PAGES, pages: [{ ...PAGES.pages[0], retenue: false }] };
  assert.match(controlerPages(JSON.stringify(aucune)), /au moins une page retenue/);
});

test('la conversation n\'écrit rien dans .audit/ : le refus nomme le script à lancer', async () => {
  const racine = dossierAudit();
  const ecrire = (chemin, contenu, outil = 'Write') => decider({
    tool_name: outil, cwd: racine, tool_input: { file_path: join(racine, '.audit', chemin), content: contenu },
  });
  assert.match(await ecrire('audit.json', JSON.stringify(AUDIT)), /preparer\.mjs/);
  assert.match(await ecrire('audit.json', JSON.stringify(AUDIT), 'Edit'), /jamais à la main/);
  assert.match(await ecrire('web/pages.json', JSON.stringify(PAGES)), /web\/choisir\.mjs/);
  assert.match(await ecrire('web/regles.json', '{}'), /scripts du plugin/);
  assert.equal(await decider({ tool_name: 'Write', cwd: racine, tool_input: { file_path: join(racine, 'notes.md'), content: 'x' } }), null);
});

test('Jidoka écrit un fichier par analyste relu, et son champ relit suit le nom du fichier', async () => {
  const racine = dossierAudit();
  const ecrire = (nom, contenu) => decider({
    agent_type: 'saas-design-audit:jidoka', tool_name: 'Write', cwd: racine,
    tool_input: { file_path: join(racine, '.audit', 'reponses', nom), content: JSON.stringify(contenu) },
  });
  const vide = { version: 1, agent: 'jidoka', relit: 'muri', reponses: [] };
  assert.equal(await ecrire('jidoka-muri.json', vide), null);
  assert.match(await ecrire('jidoka-mura.json', vide), /relit doit valoir « mura »/);
  assert.match(await ecrire('jidoka.json', vide), /jidoka-\{analyste relu\}/);
  assert.match(await ecrire('jidoka-jidoka.json', { ...vide, relit: 'jidoka' }), /n'écrit que/);
});

test('un agent ne peut écrire que son fichier de réponses, et aucun connecteur', async () => {
  const racine = dossierAudit();
  const evenement = (outil, entree) => ({ agent_type: 'saas-design-audit:muri', tool_name: outil, cwd: racine, tool_input: entree });
  assert.match(await decider(evenement('Write', { file_path: join(racine, '.audit', 'audit.json'), content: '{}' })), /n'écrit que/);
  assert.match(await decider(evenement('Write', { file_path: join(racine, 'ailleurs.md'), content: 'x' })), /n'écrit que/);
  assert.match(await decider(evenement('Write', { file_path: join(racine, '.audit', 'reponses', 'mura.json'), content: '{}' })), /n'écrit que/);
  assert.match(await decider(evenement('mcp__figma__use_figma', {})), /n'a pas accès/);
  assert.match(await decider(evenement('Bash', { command: 'ls' })), /n'a pas accès/);
  assert.equal(await decider(evenement('Read', { file_path: join(racine, '.audit', 'web', 'a-juger', 'X.json') })), null);
});

test('Jidoka ne lit pas les réponses des autres agents', async () => {
  const racine = dossierAudit();
  mkdirSync(join(racine, '.audit', 'reponses'), { recursive: true });
  writeFileSync(join(racine, '.audit', 'reponses', 'muri.json'), '{}');
  const lire = (chemin) => decider({ agent_type: 'jidoka', tool_name: 'Read', cwd: racine, tool_input: { file_path: chemin } });
  writeFileSync(join(racine, '.audit', 'reponses', 'jidoka-muri.json'), '{}');
  assert.match(await lire(join(racine, '.audit', 'reponses', 'muri.json')), /aveugle/);
  assert.equal(await lire(join(racine, '.audit', 'reponses', 'jidoka-muri.json')), null, 'Jidoka relit son propre fichier');
  assert.equal(await lire(join(racine, '.audit', 'web', 'a-juger', 'ERG-HIER-REGARD.json')), null);
});

test('un agent ne lit que dans .audit/, et Muda aussi dans le dépôt audité', async () => {
  const racine = dossierAudit();
  const depot = mkdtempSync(join(tmpdir(), 'sda-depot-'));
  writeFileSync(join(depot, 'Bouton.tsx'), 'export {}');
  writeFileSync(join(racine, '.audit', 'audit.json'), JSON.stringify({ ...AUDIT, depot: { chemin: depot, front: null } }));
  const lire = (agent, chemin) => decider({ agent_type: agent, tool_name: 'Read', cwd: racine, tool_input: { file_path: chemin } });
  assert.equal(await lire('muri', join(racine, '.audit', 'web', 'captures', 'P001.webp')), null);
  assert.match(await lire('muri', join(tmpdir(), 'ailleurs', '.env')), /ne lit que/);
  assert.match(await lire('muri', join(depot, 'Bouton.tsx')), /ne lit que/);
  assert.equal(await lire('muda', join(depot, 'Bouton.tsx')), null);
  assert.match(await lire('muda', join(depot, '..', 'secret.txt')), /ne lit que/);
});

test('la conversation principale lit librement', async () => {
  assert.equal(await decider({ tool_name: 'Read', cwd: tmpdir(), tool_input: { file_path: '/etc/hosts' } }), null);
});

test('un événement illisible est refusé, jamais laissé passer', async () => {
  const { spawnSync } = await import('node:child_process');
  const filtre = new URL('../plugins/saas-design-audit/hooks/filtre.mjs', import.meta.url).pathname;
  const sortie = spawnSync(process.execPath, [filtre], { input: '{pas du json', encoding: 'utf8' });
  assert.equal(sortie.status, 0);
  assert.equal(JSON.parse(sortie.stdout).hookSpecificOutput.permissionDecision, 'deny');
});
