// Serveur local des pages de test (127.0.0.1, port 0). Garde la liste des chemins demandés (requetes) et des
// requêtes avec leur méthode (envois) : les tests vérifient qu'aucune URL de la liste noire n'est jamais ouverte
// et qu'aucune requête autre que GET ou HEAD n'arrive.
// Option ailleurs : adresse d'un second serveur (autre origine) pour les redirections, cadres et sitemaps qui
// pointent hors de l'origine de l'audit.

import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..', 'pages');
const PROJETS = Object.freeze({ 1: 'Refonte du site', 2: 'Application mobile', 3: 'Tableau de bord' });

const partiel = (nom) => readFileSync(join(RACINE, `_${nom}.html`), 'utf8');

/** Remplace les marqueurs <!--entete-->, <!--entete-variante-->, <!--pied--> par les morceaux communs. */
function assembler(html) {
  return html.replace(/<!--(entete|entete-variante|pied)-->/g, (_, nom) => partiel(nom));
}

function envoyer(res, statut, corps, type = 'text/html; charset=utf-8', entetes = {}) {
  res.writeHead(statut, { 'content-type': type, 'cache-control': 'no-store', ...entetes });
  res.end(corps);
  return true;
}

function projet(res, n) {
  const nom = PROJETS[n];
  if (!nom) return envoyer(res, 404, assembler(readFileSync(join(RACINE, '404.html'), 'utf8')));
  const html = readFileSync(join(RACINE, 'projet.html'), 'utf8').replaceAll('{{nom}}', nom).replaceAll('{{n}}', String(n));
  return envoyer(res, 200, assembler(html));
}

const PLANS_EN_TROP = 12;
const OCTETS_GROS_PLAN = 3 * 1024 * 1024;
const xmlUrls = (locs) => `<?xml version="1.0"?><urlset>${locs.map((u) => `<url><loc>${u}</loc></url>`).join('')}</urlset>`;
const xmlIndex = (locs) => `<?xml version="1.0"?><sitemapindex>${locs.map((u) => `<sitemap><loc>${u}</loc></sitemap>`).join('')}</sitemapindex>`;

/** Sitemaps de la variante « ailleurs » : index qui pointe hors de l'origine, redirection, plan trop gros, trop de plans. */
function plans(res, pathname, base, ailleurs) {
  if (pathname === '/robots.txt') return envoyer(res, 200, `User-agent: *\nSitemap: ${ailleurs}/sitemap.xml\nSitemap: ${base}/sitemap.xml\n`, 'text/plain');
  if (pathname === '/sitemap.xml') {
    const enTrop = Array.from({ length: PLANS_EN_TROP }, (_, i) => `${base}/plan-${i}.xml`);
    return envoyer(res, 200, xmlIndex([`${ailleurs}/sitemap.xml`, `${base}/plan-redirige.xml`, `${base}/plan-pages.xml`, `${base}/deconnexion/plan.xml`, ...enTrop]), 'application/xml');
  }
  if (pathname === '/plan-redirige.xml') return envoyer(res, 302, '', 'text/plain', { location: `${ailleurs}/plan-pages.xml` });
  if (pathname === '/plan-pages.xml') return envoyer(res, 200, xmlUrls([`${base}/`, `${base}/projets/1`, `${ailleurs}/piege`, `${base}/compte/logout`]), 'application/xml');
  const n = /^\/plan-(\d+)\.xml$/.exec(pathname);
  if (n) return envoyer(res, 200, xmlUrls([`${base}/plan/${n[1]}`]), 'application/xml');
  if (pathname === '/gros.xml') return envoyer(res, 200, `<urlset>${' '.repeat(OCTETS_GROS_PLAN)}</urlset>`, 'application/xml');
  return null;
}

/** Routes de la variante « ailleurs » qui touchent l'autre origine (redirection, cadre, image), et l'envoi. */
function versAilleurs(res, pathname, ailleurs) {
  if (pathname === '/vers-ailleurs') return envoyer(res, 302, '', 'text/plain', { location: `${ailleurs}/` });
  if (pathname === '/envoi') return envoyer(res, 200, readFileSync(join(RACINE, 'envoi.html'), 'utf8').replaceAll('{{ailleurs}}', ailleurs));
  if (pathname === '/img/delete-icone.svg' || pathname === '/image.svg') {
    return envoyer(res, 200, '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16" fill="#2563EB"/></svg>', 'image/svg+xml');
  }
  return null;
}

function route(req, res, base, ailleurs) {
  const { pathname } = new URL(req.url, base);
  if (ailleurs && (plans(res, pathname, base, ailleurs) || versAilleurs(res, pathname, ailleurs))) return true;
  if (pathname === '/robots.txt') return envoyer(res, 200, `User-agent: *\nSitemap: ${base}/sitemap.xml\n`, 'text/plain');
  if (pathname === '/sitemap.xml') {
    const urls = ['/', '/projets/1', '/projets/2', '/projets/3', '/textes', '/deconnexion'];
    const xml = `<?xml version="1.0"?><urlset>${urls.map((u) => `<url><loc>${base}${u}</loc></url>`).join('')}</urlset>`;
    return envoyer(res, 200, xml, 'application/xml');
  }
  if (pathname === '/style.css') return envoyer(res, 200, readFileSync(join(RACINE, 'style.css'), 'utf8'), 'text/css');
  if (pathname === '/redirection')return envoyer(res, 302, '', 'text/plain', { location: '/logout' });
  if (pathname === '/prive') {
    const connecte = /(?:^|;\s*)session=ok/.test(req.headers.cookie ?? '');
    return connecte ? envoyer(res, 200, assembler(readFileSync(join(RACINE, 'prive.html'), 'utf8')))
      : envoyer(res, 302, '', 'text/plain', { location: '/connexion' });
  }
  const projetN = /^\/projets\/(\d+)$/.exec(pathname);
  if (projetN) return projet(res, projetN[1]);
  const nom = pathname === '/' ? 'index' : pathname.slice(1).replace(/[^a-z0-9-]/gi, '');
  const fichier = join(RACINE, `${nom}.html`);
  if (nom && !nom.startsWith('_') && existsSync(fichier)) return envoyer(res, 200, assembler(readFileSync(fichier, 'utf8')));
  return envoyer(res, 404, assembler(readFileSync(join(RACINE, '404.html'), 'utf8')));
}

/**
 * Démarre le serveur. Renvoie {url, requetes (chemins), envois ([{methode, chemin}]), fermer()}.
 * ailleurs : adresse d'un autre serveur, pour les routes qui pointent hors de l'origine.
 */
export function demarrerServeur({ ailleurs = null } = {}) {
  const requetes = [];
  const envois = [];
  const serveur = createServer((req, res) => {
    requetes.push(req.url);
    envois.push({ methode: req.method, chemin: req.url });
    route(req, res, `http://127.0.0.1:${serveur.address().port}`, ailleurs);
  });
  return new Promise((ok) => {
    serveur.listen(0, '127.0.0.1', () => {
      const url = `http://127.0.0.1:${serveur.address().port}`;
      ok({ url, requetes, envois, fermer: () => new Promise((r) => { serveur.closeAllConnections(); serveur.close(() => r()); }) });
    });
  });
}
