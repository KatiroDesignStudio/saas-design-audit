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

/**
 * Limite les images envoyées à un agent : 12 au plus par règle. Un candidat qui avait des images et n'en garde
 * aucune est retiré (un agent ne juge pas sans voir) ; le nombre de retirés est inscrit dans le fichier à juger.
 */
export function plafonnerImages(candidats, max = IMAGES_MAX) {
  let restantes = max;
  const vues = new Set();
  const gardes = [];
  let retires = 0;
  for (const c of candidats) {
    const images = c.images ?? [];
    const nouvelles = images.filter((img) => !vues.has(img));
    if (images.length > 0 && nouvelles.length > restantes) {
      retires += 1;
      continue;
    }
    restantes -= nouvelles.length;
    for (const img of nouvelles) vues.add(img);
    gardes.push(c);
  }
  return { candidats: gardes, retires };
}

/** Retire tous les web/a-juger/*.json : une règle qui n'est plus à juger ne laisse pas d'ancien fichier. */
export function viderAJuger(dossierWeb) {
  const dossier = join(dossierWeb, 'a-juger');
  if (!existsSync(dossier)) return;
  for (const f of readdirSync(dossier).filter((x) => x.endsWith('.json'))) rmSync(join(dossier, f), { force: true });
}

/** Retire les candidats dont une image est vide (aplat, bande blanche) : l'agent n'aurait rien à voir. */
export function sansImagesVides(candidats, vides = new Set()) {
  const gardes = candidats.filter((c) => !(c.images ?? []).some((img) => vides.has(img)));
  return { candidats: gardes, vides: candidats.length - gardes.length };
}

/**
 * Écrit web/a-juger/{REGLE}.json pour chaque règle en « a-juger », après avoir retiré ceux d'une agrégation
 * précédente. `vides` : chemins des extraits vides, non écrits. Renvoie {regle: {agent, candidats, retires, vides}}.
 */
export function fichiersAJuger(ctx, regles, resultats, vides = new Set()) {
  viderAJuger(ctx.dossierWeb);
  const statut = new Map(resultats.map((r) => [r.id, r.statut]));
  const bilan = {};
  for (const regle of regles) {
    if (!regle.juge || statut.get(regle.id) !== 'a-juger') continue;
    const nets = sansImagesVides(ctx.candidats.get(regle.id) ?? [], vides);
    const { candidats, retires } = plafonnerImages(numeroter(regle.id, nets.candidats));
    const agent = regle.juge.agent ?? null;
    ecrireJson(join(ctx.dossierWeb, 'a-juger', `${regle.id}.json`), sceller({
      version: 1, regle: regle.id, agent, grille: regle.juge, candidats,
      ...(retires ? { retires } : {}), ...(nets.vides ? { vides: nets.vides } : {}),
    }));
    bilan[regle.id] = { agent, candidats: candidats.length, retires, vides: nets.vides };
  }
  return bilan;
}
