// saas-design-audit : fonctions pures de la découverte : normaliser une URL, classer ses segments,
// regrouper les URL en gabarits, attribuer les identifiants de page.

import { comparerOctets } from '../lib/commun.mjs';

const PARAMS_SUIVI = /^(utm_.*|gclid|fbclid|msclkid|mc_cid|mc_eid|ref|_ga)$/i;
const FICHIERS = /\.(pdf|png|jpe?g|gif|svg|webp|avif|ico|zip|gz|rar|7z|csv|xlsx?|docx?|pptx?|mp3|mp4|mov|avi|webm|json|xml|txt|dmg|exe)$/i;
const PROTOCOLES_EXCLUS = /^(mailto|tel|javascript|data|blob|sms|ftp):/i;
export const SEUIL_SLUG = 3;

/**
 * Route d'une application à routage par fragment (« #/ecran » ou « #!/ecran ») : « /ecran », sans / final ; '' pour un
 * fragment ordinaire (ancre dans la page), qui n'est pas une page.
 */
export function routeDuFragment(hash) {
  const m = /^#!?(\/[^#]*)$/.exec(String(hash ?? ''));
  if (!m) return '';
  const route = m[1].replace(/\/+$/, '');
  return route.length > 0 ? route : '';
}

/**
 * URL normalisée (hôte en minuscules, sans / final, paramètres de suivi retirés et triés) ou null. Le fragment est
 * retiré, sauf une route d'application (« #/ecran ») : chaque écran est alors une page.
 */
export function normaliserUrl(href, base) {
  if (!href || PROTOCOLES_EXCLUS.test(String(href).trim())) return null;
  let u;
  try {
    u = new URL(String(href).trim(), base);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(u.protocol) || FICHIERS.test(u.pathname)) return null;
  const route = routeDuFragment(u.hash);
  const bang = u.hash.startsWith('#!');
  u.hash = '';
  const params = [...u.searchParams.entries()].filter(([cle]) => !PARAMS_SUIVI.test(cle))
    .sort(([a, va], [b, vb]) => (a < b ? -1 : a > b ? 1 : va < vb ? -1 : va > vb ? 1 : 0));
  const chemin = u.pathname.length > 1 ? u.pathname.replace(/\/+$/, '') : '/';
  const requete = params.length ? `?${new URLSearchParams(params).toString()}` : '';
  const fragment = route ? `${bang ? '#!' : '#'}${route}` : '';
  return `${u.protocol}//${u.host.toLowerCase()}${chemin}${requete}${fragment}`;
}

/** Classe un segment de chemin : :id, :uuid, :hash, :date, ou le segment lui-même. */
export function classerSegment(segment) {
  if (/^\d+$/.test(segment)) return ':id';
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(segment)) return ':uuid';
  if (/^\d{4}-\d{2}-\d{2}$/.test(segment)) return ':date';
  if (/^[0-9a-f]{8,}$/i.test(segment) && /\d/.test(segment)) return ':hash';
  return segment;
}

const segmentsClasses = (chemin) => chemin.split('/').filter(Boolean).map(classerSegment).join('/');

/** Gabarit d'une URL normalisée : chemin aux segments classés, puis route du fragment classée (paramètres ignorés). */
export function gabaritDe(url) {
  const { pathname, hash } = new URL(url);
  const route = routeDuFragment(hash);
  const base = pathname === '/' ? '/' : `/${segmentsClasses(pathname)}`;
  return route ? `${base}#/${segmentsClasses(route)}` : base;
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
    // Un écran d'application (« #/ecran ») est toujours un gabarit à lui seul : ses voisins ne sont pas des fiches d'une même liste.
    if (e.gabarit === '/' || e.gabarit.includes('#/') || e.gabarit.split('/').pop().startsWith(':')) continue;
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

/**
 * Famille d'un gabarit, pour varier la sélection : la route d'un écran d'application jusqu'à son premier tiret
 * (« #/tr-00-decouverte-1 » : « #/tr »), sinon le premier segment du chemin (« /blog/:slug » : « /blog »).
 */
export function familleDe(gabarit) {
  const [chemin, route] = String(gabarit).split('#/');
  if (route !== undefined) return `#/${route.split('/')[0].split(/[-_]/)[0]}`;
  return `/${chemin.split('/').filter(Boolean)[0] ?? ''}`;
}

/** Famille d'une URL de la file de découverte ('' si elle n'est pas une page). */
export function familleUrl(url) {
  const n = normaliserUrl(url);
  return n ? familleDe(gabaritDe(n)) : '';
}

/**
 * Indice de la prochaine URL à visiter : au premier niveau de profondeur de la file (parcours en largeur), la première
 * de la famille la moins visitée. Le plafond de visites se partage ainsi entre les familles au lieu de s'épuiser sur
 * les premières par ordre alphabétique. visitesParFamille : Map famille -> visites déjà faites.
 */
export function indiceSuivant(file, visitesParFamille) {
  if (file.length === 0) return -1;
  const niveau = file[0].profondeur;
  let meilleur = 0;
  let moins = Infinity;
  for (let i = 0; i < file.length && file[i].profondeur === niveau; i += 1) {
    const visites = visitesParFamille.get(familleUrl(file[i].url)) ?? 0;
    if (visites < moins) {
      moins = visites;
      meilleur = i;
      if (visites === 0) break;
    }
  }
  return meilleur;
}

const profondeur = (gabarit) => String(gabarit).split(/[/#]/).filter(Boolean).length;

/**
 * Choisit au plus max gabarits parmi ceux qui ont un représentant, en variant les familles : le premier de chaque
 * famille, puis le deuxième, etc. Dans une famille, le moins profond d'abord, puis l'ordre octet. Renvoie un Set.
 */
export function choisirVaries(gabarits, max) {
  const familles = new Map();
  for (const g of [...gabarits].sort((a, b) => profondeur(a) - profondeur(b) || comparerOctets(a, b))) {
    const f = familleDe(g);
    familles.set(f, [...(familles.get(f) ?? []), g]);
  }
  const ordre = [...familles.keys()].sort(comparerOctets);
  const choisis = new Set();
  for (let rang = 0; choisis.size < max && ordre.some((f) => familles.get(f).length > rang); rang += 1) {
    for (const f of ordre) {
      const g = familles.get(f)[rang];
      if (g && choisis.size < max) choisis.add(g);
    }
  }
  return choisis;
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
