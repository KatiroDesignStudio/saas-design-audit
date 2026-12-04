// Mode code : masquage des secrets (PEM, adresses avec identifiants, clés à préfixe, affectations), .env suivi
// par git qui serait un lien symbolique, état de git explicite et fins de ligne CRLF.
// Les faux secrets sont tirés au hasard à chaque lancement : aucun n'est un vrai secret.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { masquerSecrets } from '../plugins/saas-design-audit/scripts/lib/code/alertes.mjs';
import { extraitLignes } from '../plugins/saas-design-audit/scripts/lib/code/analyse-depot.mjs';
import { auditer, FIXTURES, lancer, lireJson, temporaire, tousLesFichiers } from './code-outils.mjs';

const ALPHANUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const hasard = (n) => [...randomBytes(n)].map((o) => ALPHANUM[o % ALPHANUM.length]).join('');
const gitPresent = () => spawnSync('git', ['--version']).status === 0;

/** Faux secrets du lancement, par nom. */
function fauxSecrets() {
  return {
    google: `AIza${hasard(35)}`,
    sendgrid: `SG.${hasard(22)}.${hasard(43)}`,
    github: `github_pat_${hasard(22)}_${hasard(59)}`,
    slack: `xoxp-${hasard(12)}-${hasard(24)}`,
    motDePasse: hasard(18),
    jeton: hasard(24),
    corps: [hasard(64), hasard(64), hasard(40)],
  };
}

const pem = (corps) => ['-----BEGIN PRIVATE KEY-----', ...corps, '-----END PRIVATE KEY-----'];

test('masquerSecrets : corps PEM, adresse avec identifiants, clés à préfixe, affectations', () => {
  const s = fauxSecrets();
  const texte = [
    ...pem(s.corps),
    `const base = "postgres://admin:${s.motDePasse}@db.exemple.test/app";`,
    `cles: ${s.google} ${s.sendgrid} ${s.github} ${s.slack}`,
    `const apiKey = "${s.jeton}"; password: '${s.motDePasse}'; "client_secret": "${s.jeton}"`,
    '<li key="ligne-de-tableau">garde la prop key de React</li>',
  ].join('\n');
  const masque = masquerSecrets(texte);
  for (const valeur of [s.google, s.sendgrid, s.github, s.slack, s.motDePasse, s.jeton, ...s.corps]) {
    assert.ok(!masque.includes(valeur), `valeur restée : ${valeur.slice(0, 6)}…`);
  }
  assert.equal(masque.split('\n').length, texte.split('\n').length, 'les retours à la ligne sont gardés');
  assert.match(masque, /postgres:\/\/\[masqué\]@db\.exemple\.test\/app/);
  assert.match(masque, /const apiKey = "\[masqué\]"; password: '\[masqué\]'; "client_secret": "\[masqué\]"/);
  assert.match(masque, /<li key="ligne-de-tableau">/);
  assert.equal(masquerSecrets(masque), masque, 'masquer deux fois ne change rien');
});

test('extraitLignes masque le corps d\'une clé PEM même sans son en-tête dans l\'extrait', () => {
  const s = fauxSecrets();
  const contenu = ['// clé', ...pem(s.corps), 'export {};', ''].join('\n');
  const extrait = extraitLignes([{ chemin: 'src/cle.ts', contenu }], 'src/cle.ts', 3, 4);
  assert.equal(extrait.lignes, '3-4');
  assert.equal(extrait.extrait, '[masqué]\n[masqué]');
});

/** Copie de la fixture React où les composants recopiés, un style en ligne et un attribut portent des secrets. */
function depotPiege(s) {
  const depot = join(temporaire(), 'depot');
  cpSync(join(FIXTURES, 'react-tailwind-shadcn'), depot, { recursive: true });
  const ligneSecrete = [
    `        <li aria-label="postgres://admin:${s.motDePasse}@db.exemple.test/base">{value} ${s.sendgrid}</li>`,
    `        {/* apiKey = "${s.jeton}" ${s.github} */}`,
    `        {/* ${pem(s.corps).join('\n')} */}`,
  ].join('\n');
  for (const page of ['Index.tsx', 'Settings.tsx']) {
    const chemin = join(depot, 'src', 'pages', page);
    const source = readFileSync(chemin, 'utf8');
    assert.ok(source.includes('        <li>{value}</li>'), page);
    writeFileSync(chemin, source.replace('        <li>{value}</li>', ligneSecrete));
  }
  const index = join(depot, 'src', 'pages', 'Index.tsx');
  writeFileSync(index, readFileSync(index, 'utf8').replace('style={{ color: "#2563eb" }}',
    `style={{ color: "#2563eb", backgroundImage: "url(https://u:${s.motDePasse}@cdn.exemple.test/${s.google}.png)" }} title="${s.slack}"`));
  writeFileSync(join(depot, 'src', 'secrets.css'), `.x { --api-token: "${s.jeton}"; content: "${s.github}"; color: #123456; }\n`);
  return depot;
}

test('aucun faux secret dans .audit/, sur la sortie standard, ni dans les extraits donnés à Muda', () => {
  const s = fauxSecrets();
  const sortie = auditer(depotPiege(s));
  assert.equal(sortie.scan.code, 0, sortie.scan.erreurs);
  assert.equal(sortie.regles.code, 0, sortie.regles.erreurs);
  const muda = lireJson(join(sortie.audit, 'code', 'a-juger', 'CODE-COMPOSANTS-RECOPIES.json'));
  const extraits = muda.candidats.flatMap((c) => [c.contexte.a.extrait, c.contexte.b.extrait]).join('\n');
  assert.match(extraits, /\[masqué\]/, 'les lignes piégées sont dans les extraits, masquées');
  const valeurs = [s.google, s.sendgrid, s.github, s.slack, s.motDePasse, s.jeton, ...s.corps];
  const fichiers = tousLesFichiers(sortie.audit);
  assert.ok(fichiers.some((f) => f.endsWith('index.json')));
  for (const fichier of fichiers) {
    const contenu = readFileSync(fichier, 'utf8');
    for (const v of valeurs) assert.ok(!contenu.includes(v), `${relative(sortie.audit, fichier)} : ${v.slice(0, 6)}…`);
  }
  const sorties = sortie.scan.sortie + sortie.scan.erreurs + sortie.regles.sortie + sortie.regles.erreurs;
  for (const v of valeurs) assert.ok(!sorties.includes(v), 'secret sur une sortie');
});

test('un .env suivi par git qui est un lien symbolique n\'est jamais lu', (t) => {
  if (!gitPresent()) {
    t.skip('git absent');
    return;
  }
  const racine = temporaire();
  const dehors = join(racine, 'dehors.env');
  writeFileSync(dehors, `VITE_SUPABASE_SERVICE_ROLE_KEY=${hasard(10)}.${hasard(10)}\nAPI_TOKEN="${hasard(20)}"\nsk_live_${hasard(24)}\n`);
  const depot = join(racine, 'depot');
  cpSync(join(FIXTURES, 'react-tailwind-shadcn'), depot, { recursive: true });
  symlinkSync(dehors, join(depot, '.env'));
  const git = (...args) => spawnSync('git', ['-c', 'core.fsmonitor=false', '-C', depot, ...args], { encoding: 'utf8' });
  git('init', '-q');
  git('add', '-f', '.env');
  const sortie = auditer(depot);
  assert.equal(sortie.scan.code, 0, sortie.scan.erreurs);
  const scan = lireJson(join(sortie.audit, 'code', 'scan.json'));
  assert.equal(scan.fichiers.git, 'ok');
  const surEnv = scan.alertes.liste.filter((a) => a.fichier === '.env');
  assert.deepEqual(surEnv.map((a) => a.id), ['ALERTE-ENV-COMMITE'], 'seule l\'alerte « suivi par git », sans lecture du contenu');
  assert.equal(scan.mesures.regles['ALERTE-ENV-COMMITE'].valeurSeuil, 1);
});

/** Copie de la fixture avec toutes les fins de ligne en CRLF. */
function copieCrlf(source) {
  const cible = join(temporaire(), 'depot');
  for (const fichier of tousLesFichiers(source)) {
    const destination = join(cible, relative(source, fichier));
    mkdirSync(join(destination, '..'), { recursive: true });
    writeFileSync(destination, readFileSync(fichier, 'utf8').replace(/\r?\n/g, '\r\n'));
  }
  return cible;
}

test('fins de ligne CRLF : scan.json et index.json identiques à l\'octet à ceux du dépôt en LF', () => {
  const source = join(FIXTURES, 'react-tailwind-shadcn');
  const lf = auditer(source);
  const crlf = auditer(copieCrlf(source));
  for (const nom of ['scan.json', 'index.json']) {
    assert.equal(readFileSync(join(crlf.audit, 'code', nom), 'utf8'), readFileSync(join(lf.audit, 'code', nom), 'utf8'), nom);
  }
});

test('état de git explicite : absent, ok, indisponible ; dit dans le résumé et le diagnostic', (t) => {
  const source = join(FIXTURES, 'css-pur');
  const sans = auditer(source);
  assert.equal(JSON.parse(sans.scan.sortie).git, 'absent');
  assert.equal(lireJson(join(sans.audit, 'code', 'scan.json')).fichiers.git, 'absent');
  const depot = join(temporaire(), 'depot');
  cpSync(source, depot, { recursive: true });
  mkdirSync(join(depot, '.git'));
  const audit = join(temporaire(), '.audit');
  const sansGit = lancer('scanner.mjs', ['--depot', depot, '--audit', audit], { PATH: temporaire() });
  assert.equal(sansGit.code, 0, sansGit.erreurs);
  assert.equal(JSON.parse(sansGit.sortie).git, 'indisponible');
  assert.equal(lireJson(join(audit, 'code', 'scan.json')).fichiers.git, 'indisponible');
  assert.equal(lireJson(join(audit, 'code', 'scan.diag.json')).raisonGit, 'git non installé');
  if (!gitPresent()) {
    t.skip('git absent');
    return;
  }
  spawnSync('git', ['-C', depot, 'init', '-q']);
  const avec = lancer('scanner.mjs', ['--depot', depot, '--audit', join(temporaire(), '.audit')]);
  assert.equal(JSON.parse(avec.sortie).git, 'ok');
});
