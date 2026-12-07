// saas-design-audit : contexte de l'agrégation. Charge les vues scellées, donne accès aux pages, vues et éléments.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { VUES_AUDIT, vueReference, vuesDeLAudit } from '../../lib/audit.mjs';
import { lireJson, sceauValide } from '../../lib/commun.mjs';

export const ORDRE_VUES = VUES_AUDIT;

/** Lit les vues demandées des pages retenues ; écarte les sceaux invalides et note les vues manquantes. */
export function chargerVues(dossierWeb, pages, demandees = ORDRE_VUES) {
  const vues = [];
  const invalides = [];
  const manquantes = [];
  for (const page of pages) {
    for (const vue of demandees) {
      const fichier = join(dossierWeb, 'pages', page.id, `${vue}.json`);
      if (!existsSync(fichier)) {
        manquantes.push(`${page.id}/${vue}`);
        continue;
      }
      const bloc = lireJson(fichier);
      if (!sceauValide(bloc)) invalides.push(`${page.id}/${vue}`);
      else vues.push(bloc);
    }
  }
  return { vues, invalides, manquantes };
}

const indice = (e) => Number(String(e).slice(1));

/** Ordre stable des occurrences : page, vue, élément, valeur. */
export function comparerOccurrences(a, b) {
  if (a.page !== b.page) return a.page < b.page ? -1 : 1;
  const va = ORDRE_VUES.indexOf(a.vue);
  const vb = ORDRE_VUES.indexOf(b.vue);
  if (va !== vb) return va - vb;
  const ea = a.e ? indice(a.e) : -1;
  const eb = b.e ? indice(b.e) : -1;
  if (ea !== eb) return ea - eb;
  const xa = String(a.valeur ?? '');
  const xb = String(b.valeur ?? '');
  return xa < xb ? -1 : xa > xb ? 1 : 0;
}

/**
 * Contexte partagé par toutes les règles.
 * vuesOk(nom) : vues mesurées d'un nom ; vuesReference() : celles de la vue de référence (desktop, sinon mobile
 * pour l'audit d'une application mobile) ; principales() : une vue par page (desktop, sinon mobile) ;
 * element(vue, e) : description d'un élément cité ; atteignable(vue) : la vue sans les composants et liens que Chrome
 * écarte de l'arbre d'accessibilité (inert, aria-hidden : derrière une feuille ouverte, par exemple).
 */
export function creerContexte({ dossierWeb, pages, vues, audit = {}, lexiques = {} }) {
  const ok = vues.filter((v) => v.etat?.statut === 'ok');
  const elements = new Map(ok.map((v) => [`${v.page}/${v.vue}`, new Map((v.elements ?? []).map((x) => [x.e, x]))]));
  const parPage = new Map();
  for (const v of ok) parPage.set(v.page, { ...(parPage.get(v.page) ?? {}), [v.vue]: v });
  const principales = pages.map((p) => parPage.get(p.id)?.desktop ?? parPage.get(p.id)?.mobile).filter(Boolean);
  const reference = vueReference(vuesDeLAudit(audit));
  return {
    dossierWeb, pages, audit, lexiques, toutes: vues, vues: ok, parPage,
    pagesTotal: pages.length, vueReference: reference,
    vuesOk: (nom) => ok.filter((v) => v.vue === nom),
    vuesReference: () => ok.filter((v) => v.vue === reference),
    principales: () => principales,
    element: (vue, e) => elements.get(`${vue.page}/${vue.vue}`)?.get(e) ?? null,
    atteignable: (vue) => atteignable(vue, elements.get(`${vue.page}/${vue.vue}`)),
    memo: new Map(),
  };
}

/** Copie d'une vue sans les composants et liens hors de l'arbre d'accessibilité : l'utilisateur ne peut pas les atteindre. */
export function atteignable(vue, elements) {
  const garde = (x) => !elements?.get(x.e)?.horsArbre;
  return { ...vue, composants: (vue.composants ?? []).filter(garde), liens: (vue.liens ?? []).filter(garde) };
}

/** Calcule une valeur une seule fois par agrégation. */
export function memoriser(ctx, cle, calcul) {
  if (!ctx.memo.has(cle)) ctx.memo.set(cle, calcul());
  return ctx.memo.get(cle);
}

/** Occurrence d'une règle : où, quel élément, quelle valeur, quelle propriété pour l'ancre du mode code. */
export function occurrence(vue, e, valeur, propriete = null) {
  return { page: vue.page, vue: vue.vue, e, valeur: String(valeur ?? ''), propriete };
}

/** Somme d'histogrammes {cle: n} sur plusieurs vues, et pages où chaque clé apparaît. */
export function cumuler(vues, lire) {
  const comptes = new Map();
  const pages = new Map();
  const exemples = new Map();
  for (const v of vues) {
    const { histo, ex } = lire(v);
    for (const [cle, n] of Object.entries(histo ?? {})) {
      comptes.set(cle, (comptes.get(cle) ?? 0) + n);
      pages.set(cle, new Set([...(pages.get(cle) ?? []), v.page]));
      if (!exemples.has(cle) && ex?.[cle]?.length) exemples.set(cle, { vue: v, e: ex[cle][0] });
    }
  }
  return [...comptes.entries()].map(([cle, n]) => ({ cle, occurrences: n, pages: pages.get(cle).size, exemple: exemples.get(cle) ?? null }))
    .sort((a, b) => b.occurrences - a.occurrences || (a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0));
}

/** Vues qui servent aux inventaires : desktop, ou mobile pour une page sans desktop. */
export function vuesInventaire(ctx) {
  return ctx.principales();
}
