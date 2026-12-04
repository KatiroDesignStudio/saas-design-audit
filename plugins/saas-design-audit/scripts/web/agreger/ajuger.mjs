// saas-design-audit : candidats à juger (docs/contrats.md, section 7). Une règle jugée ne reçoit jamais de
// verdict par script : ses candidats partent vers l'agent nommé dans le référentiel, avec la grille fermée.

import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ecrireJson, sceller } from '../../lib/commun.mjs';
import { ORDRE_VUES } from './contexte.mjs';

export const IMAGES_MAX = 12;

const ordre = (a, b) => (a.page !== b.page ? (a.page < b.page ? -1 : 1) : ORDRE_VUES.indexOf(a.vue) - ORDRE_VUES.indexOf(b.vue));

/** Identifiants {REGLE}:{page}:{vue}:{n}, n compté par page et vue. */
export function numeroter(regle, candidats) {
  const compteurs = new Map();
  return [...candidats].map((c, i) => ({ ...c, rang: i })).sort((a, b) => ordre(a, b) || a.rang - b.rang).map(({ rang: _r, ...c }) => {
    const cle = `${c.page}:${c.vue}`;
    const n = (compteurs.get(cle) ?? 0) + 1;
    compteurs.set(cle, n);
    return { id: `${regle}:${cle}:${n}`, ...c };
  });
}

/** Limite les images envoyées à un agent : 12 au plus par règle (les suivantes sont retirées et comptées). */
function plafonnerImages(candidats) {
  let restantes = IMAGES_MAX;
  const vues = new Set();
  return candidats.map((c) => {
    const nouvelles = (c.images ?? []).filter((img) => !vues.has(img));
    const gardees = nouvelles.slice(0, Math.max(0, restantes));
    restantes -= gardees.length;
    for (const img of gardees) vues.add(img);
    return { ...c, images: (c.images ?? []).filter((img) => vues.has(img)) };
  });
}

/** Retire tous les web/a-juger/*.json : une règle qui n'est plus à juger ne laisse pas d'ancien fichier. */
export function viderAJuger(dossierWeb) {
  const dossier = join(dossierWeb, 'a-juger');
  if (!existsSync(dossier)) return;
  for (const f of readdirSync(dossier).filter((x) => x.endsWith('.json'))) rmSync(join(dossier, f), { force: true });
}

/**
 * Écrit web/a-juger/{REGLE}.json pour chaque règle en « a-juger », après avoir retiré ceux d'une agrégation
 * précédente. Renvoie {regle: nombre de candidats}.
 */
export function fichiersAJuger(ctx, regles, resultats) {
  viderAJuger(ctx.dossierWeb);
  const statut = new Map(resultats.map((r) => [r.id, r.statut]));
  const bilan = {};
  for (const regle of regles) {
    if (!regle.juge || statut.get(regle.id) !== 'a-juger') continue;
    const candidats = plafonnerImages(numeroter(regle.id, ctx.candidats.get(regle.id) ?? []));
    ecrireJson(join(ctx.dossierWeb, 'a-juger', `${regle.id}.json`), sceller({
      version: 1, regle: regle.id, agent: regle.juge.agent ?? null, grille: regle.juge, candidats,
    }));
    bilan[regle.id] = candidats.length;
  }
  return bilan;
}
