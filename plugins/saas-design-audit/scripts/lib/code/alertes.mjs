// saas-design-audit, mode code : alertes hors périmètre (indices à vérifier, jamais une analyse de sécurité).
// AUCUNE VALEUR N'EST ÉCRITE : seulement l'identifiant, le fichier, la ligne, le type décodé et la longueur.
// masquerSecrets() efface tout ce qui ressemble à un secret avant qu'un texte ne quitte ce module ou le scanner.

import { debutsDeLigne, ligneDe } from './outils.mjs';

const JWT = /eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/g;
const SB_SECRET = /(?<![\w-])sb_secret_[A-Za-z0-9_-]{10,}/g;
const CLES = [
  { type: 'clé Anthropic (sk-ant-)', motif: /(?<![\w-])sk-ant-[A-Za-z0-9_-]{20,}/g },
  { type: 'clé OpenAI (sk-)', motif: /(?<![\w-])sk-(?!ant-)[A-Za-z0-9_-]{20,}/g, exige: /\d/ },
  { type: 'clé Stripe secrète (sk_live_)', motif: /(?<![\w-])sk_live_[A-Za-z0-9]{10,}/g },
  { type: 'clé Stripe restreinte (rk_live_)', motif: /(?<![\w-])rk_live_[A-Za-z0-9]{10,}/g },
  { type: 'clé AWS (AKIA)', motif: /(?<![A-Z0-9])AKIA[0-9A-Z]{16}(?![A-Z0-9])/g },
  { type: 'jeton GitHub (ghp_)', motif: /(?<![\w-])ghp_[A-Za-z0-9]{36}(?![A-Za-z0-9])/g },
  { type: 'jeton Slack (xox)', motif: /(?<![\w-])xox[baprs]-[A-Za-z0-9-]{10,}/g },
  { type: 'clé privée PEM', motif: /-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----/g },
];
const VAR_SERVICE_ROLE = /\b[A-Z0-9_]*SERVICE_ROLE[A-Z0-9_]*\b/g;
const PREFIXE_PUBLIC = /^(VITE_|NEXT_PUBLIC_|PUBLIC_|NUXT_PUBLIC_|REACT_APP_|EXPO_PUBLIC_)/;
const REMPLACEMENT = /x{4,}|your|example|placeholder|changeme|dummy|replace|<|\.\.\./i;
const ENV_EXEMPLE = /\.(example|sample|template)$/;

const MASQUE = '[masqué]';
/** Clé privée PEM entière (en-tête, corps, fin), ou jusqu'au bout du texte si la fin manque. */
const PEM = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----|$(?![\s\S]))/g;
/** Identifiants dans une adresse : scheme://utilisateur:mot@hôte. */
const URL_IDENTIFIANTS = /\b([a-z][a-z0-9+.-]*:\/\/)[^\s/:@'"`<>]+:[^\s/@'"`<>]+@/gi;
const AUTRES_CLES = [
  /(?<![\w-])AIza[0-9A-Za-z_-]{35}/g,
  /(?<![\w-])SG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}/g,
  /(?<![\w-])github_pat_[A-Za-z0-9_]{20,}/g,
  /(?<![\w-])xox[abp]-[A-Za-z0-9-]{10,}/g,
];
/** Affectation générique : le nom reste, la valeur entre guillemets (8 caractères ou plus) est masquée. */
const AFFECTATION = /([A-Za-z0-9_$.-]*?(?:api_?key|key|secret|token|password|passwd|pwd))(["']?\s*[:=]\s*)(["'])[^"'\n]{8,}\3/gi;

/** Masque la valeur d'une affectation ; la prop JSX `key="…"` de React n'est pas un secret. */
function masquerAffectation(tout, nom, separateur, guillemet) {
  if (/^key$/i.test(nom) && separateur === '=') return tout;
  return `${nom}${separateur}${guillemet}${MASQUE}${guillemet}`;
}

/**
 * Efface toute chaîne qui ressemble à un secret : JWT, clés à préfixe connu, clés PEM (chaque ligne du corps,
 * retours à la ligne gardés), identifiants dans une adresse, valeur d'une affectation `secret = "…"`.
 */
export function masquerSecrets(texte) {
  let sortie = String(texte).replace(PEM, (m) => m.replace(/[^\r\n]+/g, MASQUE))
    .replace(JWT, MASQUE).replace(SB_SECRET, MASQUE);
  for (const { motif } of CLES) sortie = sortie.replace(motif, MASQUE);
  for (const motif of AUTRES_CLES) sortie = sortie.replace(motif, MASQUE);
  return sortie.replace(URL_IDENTIFIANTS, `$1${MASQUE}@`).replace(AFFECTATION, masquerAffectation);
}

/**
 * Valeur masquée lue avec son nom (`--api-token`, `data-api-key`) : une affectation n'est reconnue
 * qu'avec le nom devant la valeur.
 */
export function masquerValeur(nom, valeur) {
  const prefixe = `${nom}: `;
  const masque = masquerSecrets(`${prefixe}${valeur}`);
  return masque.startsWith(prefixe) ? masque.slice(prefixe.length) : masquerSecrets(valeur);
}

/**
 * Copie profonde d'une donnée où chaque texte (valeur, jamais clé) passe par masquerSecrets ; dans un objet
 * qui porte `nom` et `valeur`, la valeur est masquée avec son nom. Ne modifie pas l'objet reçu.
 */
export function masquerProfond(valeur) {
  if (typeof valeur === 'string') return masquerSecrets(valeur);
  if (Array.isArray(valeur)) return valeur.map(masquerProfond);
  if (!valeur || typeof valeur !== 'object') return valeur;
  const copie = Object.fromEntries(Object.entries(valeur).map(([k, v]) => [k, masquerProfond(v)]));
  const nomme = typeof valeur.nom === 'string' && typeof valeur.valeur === 'string';
  return nomme ? { ...copie, valeur: masquerValeur(valeur.nom, valeur.valeur) } : copie;
}

/** Rôle d'un JWT (partie centrale décodée en base64url), ou null. */
function roleJwt(jeton) {
  try {
    const centre = jeton.split('.')[1];
    return JSON.parse(Buffer.from(centre, 'base64url').toString('utf8'))?.role ?? null;
  } catch {
    return null;
  }
}

function alertesServiceRole(fichier, lignes) {
  const sortie = [];
  for (const m of fichier.contenu.matchAll(JWT)) {
    if (roleJwt(m[0]) === 'service_role') sortie.push({ id: 'ALERTE-SERVICE-ROLE', ligne: lignes(m.index), type: 'JWT role=service_role', longueur: m[0].length });
  }
  for (const m of fichier.contenu.matchAll(SB_SECRET)) {
    if (!REMPLACEMENT.test(m[0])) sortie.push({ id: 'ALERTE-SERVICE-ROLE', ligne: lignes(m.index), type: 'clé Supabase sb_secret_', longueur: m[0].length });
  }
  const dansSrc = /(^|\/)src\//.test(fichier.chemin);
  for (const m of fichier.contenu.matchAll(VAR_SERVICE_ROLE)) {
    if (PREFIXE_PUBLIC.test(m[0]) || (dansSrc && fichier.sorte === 'source')) {
      sortie.push({ id: 'ALERTE-SERVICE-ROLE', ligne: lignes(m.index), type: PREFIXE_PUBLIC.test(m[0]) ? 'variable service_role exposée au navigateur' : 'variable service_role lue dans src/', longueur: null });
    }
  }
  return sortie;
}

function alertesCles(fichier, lignes) {
  const sortie = [];
  for (const { type, motif, exige } of CLES) {
    for (const m of fichier.contenu.matchAll(motif)) {
      if (REMPLACEMENT.test(m[0]) || (exige && !exige.test(m[0]))) continue;
      sortie.push({ id: 'ALERTE-CLE-API', ligne: lignes(m.index), type, longueur: m[0].length });
    }
  }
  return sortie;
}

/** Une alerte par (identifiant, fichier, ligne) : la première trouvée. */
function dedoublonner(alertes) {
  const vues = new Set();
  return alertes.filter((a) => {
    const cle = `${a.id}|${a.fichier}|${a.ligne}`;
    if (vues.has(cle)) return false;
    vues.add(cle);
    return true;
  });
}

/** Secrets dans les fichiers lus (sources, configs, .env), hors tests. */
export function alertesSecrets(fichiers) {
  const sortie = [];
  for (const f of fichiers) {
    if (!['source', 'env', 'config-json'].includes(f.sorte)) continue;
    const debuts = debutsDeLigne(f.contenu);
    const lignes = (i) => ligneDe(debuts, i);
    for (const a of [...alertesServiceRole(f, lignes), ...alertesCles(f, lignes)]) sortie.push({ ...a, fichier: f.chemin });
  }
  return dedoublonner(sortie);
}

/**
 * Fichiers .env versionnés. git : liste des fichiers suivis (ou null sans git) ;
 * sans git, un .env présent sans règle .env dans .gitignore est signalé « non vérifiable ».
 */
export function alertesEnv(fichiers, git, gitignoreExclutEnv) {
  const estEnv = (c) => /(^|\/)\.env[^/]*$/.test(c) && !ENV_EXEMPLE.test(c);
  if (git) {
    return git.filter(estEnv).map((chemin) => ({ id: 'ALERTE-ENV-COMMITE', fichier: chemin, ligne: 1, type: 'fichier .env suivi par git', longueur: null }));
  }
  if (gitignoreExclutEnv) return [];
  return fichiers.filter((f) => f.sorte === 'env').map((f) => ({ id: 'ALERTE-ENV-COMMITE', fichier: f.chemin, ligne: 1, type: 'non vérifiable sans git : .env présent et non exclu par .gitignore', longueur: null }));
}

/** Efface les commentaires SQL en gardant les retours à la ligne. */
const sansCommentairesSql = (sql) => sql.replace(/--[^\n]*/g, (m) => ' '.repeat(m.length))
  .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
const nomTable = (brut) => {
  const net = brut.replace(/"/g, '').toLowerCase();
  return net.includes('.') ? net : `public.${net}`;
};

/** Tables sans RLS et politiques ouvertes (`using (true)` hors lecture), migrations lues dans l'ordre. */
export function alertesRls(fichiers) {
  const creees = [];
  const protegees = new Set();
  const sortie = [];
  for (const f of fichiers.filter((x) => x.sorte === 'sql')) {
    const sql = sansCommentairesSql(f.contenu);
    const debuts = debutsDeLigne(sql);
    for (const m of sql.matchAll(/\bcreate\s+table\s+(?:if\s+not\s+exists\s+)?((?:"?\w+"?\.)?"?\w+"?)/gi)) creees.push({ nom: nomTable(m[1]), fichier: f.chemin, ligne: ligneDe(debuts, m.index) });
    for (const m of sql.matchAll(/\balter\s+table\s+(?:only\s+)?(?:if\s+exists\s+)?((?:"?\w+"?\.)?"?\w+"?)\s+enable\s+row\s+level\s+security/gi)) protegees.add(nomTable(m[1]));
    for (const m of sql.matchAll(/\bcreate\s+policy\s+(?:"[^"]*"|\w+)\s+on\s+[\w."]+([^;]*);/gi)) {
      const pour = (/\bfor\s+(select|insert|update|delete|all)\b/i.exec(m[1]) ?? [])[1]?.toLowerCase() ?? 'all';
      if (pour !== 'select' && /\b(using|with\s+check)\s*\(\s*true\s*\)/i.test(m[1])) sortie.push({ id: 'ALERTE-RLS-ABSENTE', fichier: f.chemin, ligne: ligneDe(debuts, m.index), type: `politique ouverte (for ${pour}, true)`, longueur: null });
    }
  }
  for (const t of creees) if (!protegees.has(t.nom)) sortie.push({ id: 'ALERTE-RLS-ABSENTE', fichier: t.fichier, ligne: t.ligne, type: `table ${t.nom} sans row level security`, longueur: null });
  return sortie;
}
