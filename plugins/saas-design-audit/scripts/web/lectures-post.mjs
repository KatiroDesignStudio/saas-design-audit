// saas-design-audit : les seuls POST qui passent les garde-fous (garde.mjs), parce qu'ils ne changent rien à l'outil
// audité et que sans eux la page se mesure mal : le renouvellement d'un jeton de session (sinon la connexion tombe en
// plein audit) et une lecture GraphQL (sinon les données ne s'affichent pas). Sous-ressources seulement, jamais une
// navigation de document, et seulement vers l'origine de l'audit ou un hôte déjà contacté par la page.

const RENOUVELLEMENT = /grant_type["']?\s*[:=]\s*["']?refresh_token\b/i;
const NOM_ECRITURE = /^(create|update|delete|remove|add|set|send|archive|upsert)/i;
const OPERATIONS_INTERDITES = /\b(mutation|subscription)\b/;

/** Vrai si l'URL ou le corps demandent un renouvellement de jeton (OAuth, OIDC, Supabase /auth/v1/token). */
export function estRenouvellement(url, corps = '') {
  const decode = (t) => {
    try {
      return decodeURIComponent(t);
    } catch {
      return t;
    }
  };
  return RENOUVELLEMENT.test(decode(String(url))) || RENOUVELLEMENT.test(decode(String(corps ?? '')));
}

/** Texte de premier niveau d'un document GraphQL (hors accolades, commentaires et chaînes) : là où vivent les opérations. */
function premierNiveau(document) {
  const sans = document.replace(/"""[\s\S]*?"""/g, '""').replace(/"(?:\\.|[^"\\])*"/g, '""').replace(/#[^\n]*/g, ' ');
  let profondeur = 0;
  let haut = '';
  for (const c of sans) {
    if (c === '{') profondeur += 1;
    if (profondeur === 0) haut += c;
    if (c === '}') profondeur = Math.max(0, profondeur - 1);
  }
  return { haut, abrege: sans.trimStart().startsWith('{') };
}

/** Vrai si une opération GraphQL ({query, operationName}) est une lecture : query seulement, nom qui n'écrit pas. */
export function estLectureGraphql(operation) {
  if (!operation || typeof operation.query !== 'string') return false;
  if (operation.operationName && NOM_ECRITURE.test(String(operation.operationName))) return false;
  const { haut, abrege } = premierNiveau(operation.query);
  if (OPERATIONS_INTERDITES.test(haut)) return false;
  const noms = [...haut.matchAll(/\bquery\s+([A-Za-z_]\w*)/g)].map((m) => m[1]);
  if (noms.some((n) => NOM_ECRITURE.test(n))) return false;
  return abrege || /\bquery\b/.test(haut);
}

/** Vrai si le corps est une lecture GraphQL, seule ou en lot (toutes les opérations du lot doivent l'être). */
export function estLotLecturesGraphql(corps) {
  let donnees;
  try {
    donnees = JSON.parse(String(corps ?? ''));
  } catch {
    return false;
  }
  const operations = Array.isArray(donnees) ? donnees : [donnees];
  return operations.length > 0 && operations.every(estLectureGraphql);
}

/**
 * Vrai si un POST de sous-ressource peut passer : renouvellement de jeton ou lecture GraphQL, vers l'origine de
 * l'audit ou une origine déjà contactée par la page (contactees).
 */
export function postPermis({ url, methode, type, corps }, { origine = null, contactees = new Set() } = {}) {
  if (methode !== 'POST' || type === 'Document') return false;
  let cible;
  try {
    cible = new URL(url).origin;
  } catch {
    return false;
  }
  if (cible !== origine && !contactees.has(cible)) return false;
  return estRenouvellement(url, corps) || estLotLecturesGraphql(corps);
}

/** Corps d'une requête interceptée : postData, ou les morceaux postDataEntries décodés. */
export function corpsRequete(requete) {
  if (typeof requete.postData === 'string') return requete.postData;
  const morceaux = (requete.postDataEntries ?? []).map((e) => (e.bytes ? Buffer.from(e.bytes, 'base64').toString('utf8') : ''));
  return morceaux.join('');
}

/** Requêtes refusées pour leur méthode, comptées par méthode : {POST: 3, DELETE: 1}. */
export function ecrituresBloquees(refus) {
  const compte = {};
  for (const r of refus.filter((x) => x.motif === 'methode')) compte[r.methode] = (compte[r.methode] ?? 0) + 1;
  return Object.fromEntries(Object.keys(compte).sort().map((m) => [m, compte[m]]));
}
