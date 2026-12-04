// saas-design-audit : fonctions pures de la découverte : normaliser une URL, classer ses segments,
// regrouper les URL en gabarits, attribuer les identifiants de page.

const PARAMS_SUIVI = /^(utm_.*|gclid|fbclid|msclkid|mc_cid|mc_eid|ref|_ga)$/i;
const FICHIERS = /\.(pdf|png|jpe?g|gif|svg|webp|avif|ico|zip|gz|rar|7z|csv|xlsx?|docx?|pptx?|mp3|mp4|mov|avi|webm|json|xml|txt|dmg|exe)$/i;
const PROTOCOLES_EXCLUS = /^(mailto|tel|javascript|data|blob|sms|ftp):/i;
export const SEUIL_SLUG = 3;

/** URL normalisée (hôte en minuscules, sans fragment ni / final, paramètres de suivi retirés et triés) ou null. */
export function normaliserUrl(href, base) {
  if (!href || PROTOCOLES_EXCLUS.test(String(href).trim())) return null;
  let u;
  try {
    u = new URL(String(href).trim(), base);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(u.protocol) || FICHIERS.test(u.pathname)) return null;
  u.hash = '';
  const params = [...u.searchParams.entries()].filter(([cle]) => !PARAMS_SUIVI.test(cle))
    .sort(([a, va], [b, vb]) => (a < b ? -1 : a > b ? 1 : va < vb ? -1 : va > vb ? 1 : 0));
  const chemin = u.pathname.length > 1 ? u.pathname.replace(/\/+$/, '') : '/';
  const requete = params.length ? `?${new URLSearchParams(params).toString()}` : '';
  return `${u.protocol}//${u.host.toLowerCase()}${chemin}${requete}`;
}

/** Classe un segment de chemin : :id, :uuid, :hash, :date, ou le segment lui-même. */
export function classerSegment(segment) {
  if (/^\d+$/.test(segment)) return ':id';
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(segment)) return ':uuid';
  if (/^\d{4}-\d{2}-\d{2}$/.test(segment)) return ':date';
  if (/^[0-9a-f]{8,}$/i.test(segment) && /\d/.test(segment)) return ':hash';
  return segment;
}

/** Gabarit d'une URL normalisée : chemin aux segments classés (les paramètres sont ignorés). */
export function gabaritDe(url) {
  const { pathname } = new URL(url);
  if (pathname === '/') return '/';
  return `/${pathname.split('/').filter(Boolean).map(classerSegment).join('/')}`;
}

const parent = (gabarit) => gabarit.split('/').slice(0, -1).join('/') || '/';

/**
 * Regroupe des URL en gabarits. entrees : [{url, structure}].
 * À position égale, au moins 3 URL sœurs qui ne diffèrent que par le dernier segment et ont la même
 * empreinte de structure deviennent « :slug ». Renvoie Map gabarit -> [url…] (ordre octet).
 */
export function regrouper(entrees) {
  const premiers = entrees.map((e) => ({ ...e, gabarit: gabaritDe(e.url) }));
  const fratries = new Map();
  for (const e of premiers) {
    if (e.gabarit === '/' || e.gabarit.split('/').pop().startsWith(':')) continue;
    const cle = `${parent(e.gabarit)}|${e.structure ?? ''}`;
    fratries.set(cle, [...(fratries.get(cle) ?? []), e]);
  }
  const slugs = new Set([...fratries.entries()].filter(([cle, liste]) => cle.split('|')[1] && liste.length >= SEUIL_SLUG)
    .flatMap(([, liste]) => liste.map((e) => e.url)));
  const groupes = new Map();
  for (const e of premiers) {
    const g = slugs.has(e.url) ? `${parent(e.gabarit).replace(/\/$/, '')}/:slug` : e.gabarit;
    groupes.set(g, [...(groupes.get(g) ?? []), e.url]);
  }
  for (const [g, urls] of groupes) groupes.set(g, [...urls].sort(comparerOctets));
  return new Map([...groupes.entries()].sort(([a], [b]) => comparerOctets(a, b)));
}

/** Comparaison en ordre octet (UTF-16 suffit pour des URL normalisées en ASCII). */
export function comparerOctets(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Identifiants P001… attribués dans l'ordre octet des URL. */
export function attribuerIds(urls) {
  return [...urls].sort(comparerOctets).map((url, i) => ({ id: `P${String(i + 1).padStart(3, '0')}`, url }));
}

/** Vrai si l'URL est dans le périmètre : même origine et, si donné, même préfixe de chemin. */
export function dansPerimetre(url, origine, prefixe = '/') {
  try {
    const u = new URL(url);
    return u.origin === origine && u.pathname.startsWith(prefixe);
  } catch {
    return false;
  }
}
