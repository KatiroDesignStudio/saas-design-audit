// saas-design-audit, mode code : monorepo (espaces de travail) et choix du front.
// Lecture des déclarations seulement (package.json, pnpm-workspace.yaml, lerna.json) : rien n'est installé ni exécuté.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { comparerOctets, uniquesTries } from './outils.mjs';

const CADRICIELS_FRONT = ['react', 'vue', 'svelte', 'next', 'nuxt', 'astro', 'vite'];
const TEMOINS = ['pnpm-workspace.yaml', 'turbo.json', 'nx.json', 'lerna.json'];

/** Lit un package.json ; null s'il manque ou s'il est illisible. */
export function lirePaquet(depot, dossier) {
  const chemin = join(depot, dossier, 'package.json');
  if (!existsSync(chemin)) return null;
  try {
    return JSON.parse(readFileSync(chemin, 'utf8'));
  } catch {
    return null;
  }
}

/** Motifs d'espaces de travail déclarés (package.json, pnpm-workspace.yaml, lerna.json). */
function motifsDeclares(depot, racine) {
  const ws = racine?.workspaces;
  const depuisPaquet = Array.isArray(ws) ? ws : Array.isArray(ws?.packages) ? ws.packages : [];
  const pnpm = join(depot, 'pnpm-workspace.yaml');
  const depuisPnpm = existsSync(pnpm)
    ? [...readFileSync(pnpm, 'utf8').matchAll(/^\s*-\s*['"]?([^'"\n#]+?)['"]?\s*$/gm)].map((m) => m[1])
    : [];
  const lerna = join(depot, 'lerna.json');
  let depuisLerna = [];
  if (existsSync(lerna)) {
    try {
      depuisLerna = JSON.parse(readFileSync(lerna, 'utf8')).packages ?? ['packages/*'];
    } catch {
      depuisLerna = ['packages/*'];
    }
  }
  return uniquesTries([...depuisPaquet, ...depuisPnpm, ...depuisLerna].filter((m) => !m.startsWith('!')));
}

/** Développe un motif simple (`apps/*`, `apps/**`, `packages/ui`) en dossiers qui ont un package.json. */
function developper(depot, motif) {
  const net = motif.replace(/\/+$/, '').replace(/\/\*\*$/, '/*');
  if (!net.endsWith('/*')) return existsSync(join(depot, net, 'package.json')) ? [net] : [];
  const parent = net.slice(0, -2);
  if (!existsSync(join(depot, parent))) return [];
  return readdirSync(join(depot, parent), { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(depot, parent, e.name, 'package.json')))
    .map((e) => `${parent}/${e.name}`)
    .sort(comparerOctets);
}

const dependances = (paquet) => ({ ...(paquet?.dependencies ?? {}), ...(paquet?.devDependencies ?? {}) });

/**
 * Espaces de travail du dépôt : {monorepo, paquets: [{dossier, nom, deps}], candidats: [dossier]}.
 */
export function lireEspaces(depot) {
  const racine = lirePaquet(depot, '.');
  const temoin = TEMOINS.some((t) => existsSync(join(depot, t))) || Boolean(racine?.workspaces);
  const dossiers = uniquesTries(motifsDeclares(depot, racine).flatMap((m) => developper(depot, m)));
  const paquets = dossiers.map((dossier) => {
    const p = lirePaquet(depot, dossier);
    return { dossier, nom: p?.name ?? null, deps: dependances(p) };
  });
  const candidats = paquets
    .filter((p) => CADRICIELS_FRONT.some((c) => c in p.deps))
    .map((p) => p.dossier);
  return { monorepo: temoin && paquets.length > 0, paquets, candidats };
}

/** Dossiers des paquets du dépôt dont le front dépend (transitivement), front compris. */
export function dossiersDuFront(espaces, front) {
  const parNom = new Map(espaces.paquets.filter((p) => p.nom).map((p) => [p.nom, p]));
  const vus = new Set([front]);
  const aVoir = [espaces.paquets.find((p) => p.dossier === front)].filter(Boolean);
  while (aVoir.length > 0) {
    const paquet = aVoir.pop();
    for (const nom of Object.keys(paquet.deps).sort(comparerOctets)) {
      const dep = parNom.get(nom);
      if (dep && !vus.has(dep.dossier)) {
        vus.add(dep.dossier);
        aVoir.push(dep);
      }
    }
  }
  return uniquesTries([...vus]);
}

/**
 * Choisit les racines du parcours. Renvoie {racines, front} ou {refus: 'front-requis', candidats}.
 */
export function choisirRacines(espaces, front) {
  const frontNet = front ? front.replace(/^\.\//, '').replace(/\/+$/, '') || '.' : null;
  if (frontNet && frontNet !== '.') {
    const racines = espaces.monorepo ? dossiersDuFront(espaces, frontNet) : [frontNet];
    return { racines, front: frontNet };
  }
  if (!espaces.monorepo || espaces.candidats.length === 0) return { racines: ['.'], front: '.' };
  if (espaces.candidats.length === 1) return choisirRacines(espaces, espaces.candidats[0]);
  return { refus: 'front-requis', candidats: espaces.candidats };
}

/** Table nom de paquet -> dossier, pour résoudre les imports entre paquets du dépôt. */
export function tablePaquets(depot, espaces) {
  return new Map(espaces.paquets.filter((p) => p.nom).map((p) => {
    const paquet = lirePaquet(depot, p.dossier) ?? {};
    const exportPoint = typeof paquet.exports === 'string' ? paquet.exports
      : typeof paquet.exports?.['.'] === 'string' ? paquet.exports['.'] : null;
    return [p.nom, { dossier: p.dossier, principal: exportPoint ?? paquet.main ?? paquet.module ?? null }];
  }));
}
