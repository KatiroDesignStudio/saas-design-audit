// Faux secrets fabriqués au lancement des tests, jamais écrits dans le dépôt.
// Copie la fixture react-tailwind-shadcn dans un dossier temporaire et y ajoute des fichiers piégés :
//   .env              ligne 1 : jeton service_role exposé (VITE_), ligne 2 : jeton anon (jamais alerté)
//   src/lib/admin.ts  ligne 2 : jeton service_role
//   src/lib/paiement.ts ligne 2 : clé sk_live_
//   src/lib/sans-alerte.ts : jeton anon, clé de remplacement, mot « service role » en commentaire (jamais alertés)
// Les valeurs sont tirées au hasard à chaque lancement : aucune n'est un vrai secret.

import { randomBytes } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base64url = (texte) => Buffer.from(texte, 'utf8').toString('base64url');
const ALPHANUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** Chaîne alphanumérique aléatoire. */
function hasard(longueur) {
  return [...randomBytes(longueur)].map((o) => ALPHANUM[o % ALPHANUM.length]).join('');
}

/** Jeton au format JWT (en-tête, charge utile, signature aléatoire) portant le rôle donné. */
export function fauxJwt(role) {
  const entete = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const charge = base64url(JSON.stringify({ iss: 'supabase', ref: hasard(20).toLowerCase(), role, iat: 1700000000, exp: 2000000000 }));
  return [entete, charge, randomBytes(32).toString('base64url')].join('.');
}

/** Fausse clé secrète à préfixe connu. */
export const fausseCleStripe = () => ['sk', 'live', hasard(24)].join('_');

/**
 * Crée la copie piégée. Renvoie {depot, secrets: [valeurs à ne jamais retrouver]}.
 * dossierParent : dossier temporaire à utiliser (créé sinon).
 */
export function depotAvecSecrets(fixture, dossierParent = mkdtempSync(join(tmpdir(), 'sda-secrets-'))) {
  const depot = join(dossierParent, 'depot');
  cpSync(fixture, depot, { recursive: true });
  const serviceRole = fauxJwt('service_role');
  const anon = fauxJwt('anon');
  const cle = fausseCleStripe();
  writeFileSync(join(depot, '.env'), `VITE_SUPABASE_SERVICE_ROLE_KEY=${serviceRole}\nVITE_SUPABASE_ANON_KEY=${anon}\n`);
  mkdirSync(join(depot, 'src', 'lib'), { recursive: true });
  writeFileSync(join(depot, 'src', 'lib', 'admin.ts'), `// Client d'administration\nconst cleAdmin = "${serviceRole}";\nexport default cleAdmin;\n`);
  writeFileSync(join(depot, 'src', 'lib', 'paiement.ts'), `// Paiement\nexport const cleStripe = "${cle}";\n`);
  writeFileSync(join(depot, 'src', 'lib', 'sans-alerte.ts'), [
    `export const publique = "${anon}";`,
    'export const exemple = "sk_live_xxxxxxxxxxxxxxxxxxxx";',
    '// la clé service role reste côté serveur',
    '',
  ].join('\n'));
  return { depot, secrets: [serviceRole, anon, cle, serviceRole.split('.')[2], cle.slice(8)] };
}
