// Mode code : alertes sur une copie piégée par des faux secrets fabriqués au lancement (tests/aide/secrets.mjs).
// Aucune valeur de secret ne doit se retrouver sous .audit/ ni sur la sortie standard.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { depotAvecSecrets, fausseCleStripe } from './aide/secrets.mjs';
import { alertesRls, masquerSecrets } from '../plugins/saas-design-audit/scripts/lib/code/alertes.mjs';
import { auditer, FIXTURES, lancer, lireJson, positions, regle, temporaire, tousLesFichiers } from './code-outils.mjs';

const attendu = lireJson(join(FIXTURES, 'react-tailwind-shadcn', 'attendu.json'));

/** Vérifie qu'aucun secret n'apparaît dans les fichiers de l'audit ni dans les sorties. */
function aucuneFuite(audit, sorties, secrets) {
  for (const fichier of tousLesFichiers(audit)) {
    const contenu = readFileSync(fichier, 'utf8');
    for (const s of secrets) assert.ok(!contenu.includes(s), `secret écrit dans ${fichier}`);
  }
  for (const s of secrets) assert.ok(!sorties.includes(s), 'secret écrit sur la sortie standard ou d\'erreur');
}

function verifierAlertes(sortie, ids) {
  const regles = lireJson(join(sortie.audit, 'code', 'regles.json'));
  for (const id of ids) {
    const a = attendu.avecSecrets[id];
    const r = regle(regles, id);
    assert.equal(r.statut, a.statut, id);
    assert.equal(r.gravite, a.gravite, id);
    assert.deepEqual(positions(r.preuves), a.preuves, id);
    for (const p of r.preuves) assert.ok(!/eyJ|sk_live_[A-Za-z0-9]{6}/.test(JSON.stringify(p)), `${id} : preuve avec valeur`);
  }
  return regles;
}

test('faux secrets : SERVICE-ROLE, CLE-API et ENV-COMMITE levées, aucune valeur écrite', () => {
  const { depot, secrets } = depotAvecSecrets(join(FIXTURES, 'react-tailwind-shadcn'));
  const sortie = auditer(depot);
  assert.equal(sortie.scan.code, 0, sortie.scan.erreurs);
  const regles = verifierAlertes(sortie, ['ALERTE-SERVICE-ROLE', 'ALERTE-CLE-API', 'ALERTE-ENV-COMMITE']);
  assert.equal(regle(regles, 'ALERTE-ENV-COMMITE').preuves[0].extrait.startsWith('non vérifiable'), true);
  assert.equal(regle(regles, 'ALERTE-RLS-ABSENTE').gravite, 'majeur');
  aucuneFuite(sortie.audit, sortie.scan.sortie + sortie.scan.erreurs + sortie.regles.sortie + sortie.regles.erreurs, secrets);
});

test('avec git : le .env suivi est levé, la clé hors src/ et non suivie ne l\'est pas', (t) => {
  if (spawnSync('git', ['--version']).status !== 0) {
    t.skip('git absent');
    return;
  }
  const { depot, secrets } = depotAvecSecrets(join(FIXTURES, 'react-tailwind-shadcn'));
  const git = (...args) => spawnSync('git', ['-c', 'core.fsmonitor=false', '-C', depot, ...args], { encoding: 'utf8' });
  mkdirSync(join(depot, 'outils'), { recursive: true });
  const cleHorsSrc = fausseCleStripe();
  writeFileSync(join(depot, 'outils', 'cle.js'), `export const cle = "${cleHorsSrc}";\n`);
  git('init', '-q');
  git('add', '-f', '.env', 'src/lib/admin.ts');
  const sortie = auditer(depot);
  const regles = lireJson(join(sortie.audit, 'code', 'regles.json'));
  const env = regle(regles, 'ALERTE-ENV-COMMITE');
  assert.equal(env.gravite, 'bloquant');
  assert.deepEqual(env.preuves.map((p) => p.extrait), ['fichier .env suivi par git']);
  assert.deepEqual(positions(regle(regles, 'ALERTE-CLE-API').preuves), [['src/lib/paiement.ts', 2]]);
  aucuneFuite(sortie.audit, sortie.scan.sortie + sortie.regles.sortie, [...secrets, cleHorsSrc]);
});

test('jamais levés : jeton anon, clé de remplacement, mot « service role » en commentaire', () => {
  const { depot } = depotAvecSecrets(join(FIXTURES, 'react-tailwind-shadcn'));
  const sortie = auditer(depot);
  const scan = lireJson(join(sortie.audit, 'code', 'scan.json'));
  const dansSansAlerte = scan.alertes.liste.filter((a) => a.fichier === 'src/lib/sans-alerte.ts' || (a.fichier === '.env' && a.ligne === 2));
  assert.deepEqual(dansSansAlerte, []);
  assert.ok(!scan.alertes.liste.some((a) => a.fichier === 'src/lib/supabase.ts'), 'la clé anon du client Supabase n\'est pas une alerte');
});

test('fixture sans secret : seules les tables sans RLS sont levées', () => {
  const sortie = auditer(join(FIXTURES, 'react-tailwind-shadcn'));
  const regles = lireJson(join(sortie.audit, 'code', 'regles.json'));
  for (const [id, a] of Object.entries(attendu.regles).filter(([id]) => id.startsWith('ALERTE-'))) {
    assert.equal(regle(regles, id).statut, a.statut, id);
  }
});

test('RLS : migrations lues dans l\'ordre, politique ouverte hors lecture', () => {
  const sql = (chemin, contenu) => ({ chemin, sorte: 'sql', contenu });
  const alertes = alertesRls([
    sql('supabase/migrations/1_a.sql', 'create table public.a (id int);\ncreate table "b" (id int);\n-- create table c (id int);\n'),
    sql('supabase/migrations/2_b.sql', 'alter table public.a enable row level security;\ncreate policy p on b for select using (true);\ncreate policy q on a for update using (true);\n'),
  ]);
  assert.deepEqual(alertes.map((a) => [a.fichier, a.ligne, a.type]), [
    ['supabase/migrations/2_b.sql', 3, 'politique ouverte (for update, true)'],
    ['supabase/migrations/1_a.sql', 2, 'table public.b sans row level security'],
  ]);
});

test('masquerSecrets efface les jetons et les clés, garde le reste', () => {
  const { secrets } = depotAvecSecrets(join(FIXTURES, 'css-pur'), temporaire());
  const texte = `a ${secrets[0]} b ${secrets[2]} c`;
  assert.equal(masquerSecrets(texte), 'a [masqué] b [masqué] c');
  assert.equal(lancer('regles.mjs', ['--audit', temporaire()]).code, 1, 'scan absent : refus');
});
