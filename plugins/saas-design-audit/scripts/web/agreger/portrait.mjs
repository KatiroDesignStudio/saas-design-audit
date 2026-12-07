// saas-design-audit : portrait de l'interface en comptes bruts (docs/contrats.md, section 6). Aucun verdict.

import { existsSync } from 'node:fs';
import { platform } from 'node:os';
import { join } from 'node:path';
import { lireJson, sceller } from '../../lib/commun.mjs';
import { ROLES_COULEUR, couleurs, espacements, estDefautNavigateur, estNeutre, ombres, rayons, typo } from './coherence.mjs';
import { actionPrincipale, destructeurs } from './composants.mjs';
import { vuesInventaire } from './contexte.mjs';

function couleursPortrait(ctx) {
  const { parRole } = couleurs(ctx);
  const sortie = {};
  for (const role of ROLES_COULEUR) {
    sortie[role] = parRole[role].liste.map((c) => ({
      hex: c.cle, occurrences: c.occurrences, pages: c.pages, groupe: c.groupe.id, neutre: estNeutre(c.cle),
      defautNavigateur: estDefautNavigateur(c.cle, role),
    }));
  }
  const groupes = ROLES_COULEUR.flatMap((r) => parRole[r].groupes).map((g) => ({ id: g.id, representant: g.representant, membres: g.membres, deMax: g.deMax }));
  const distinctes = new Set(ROLES_COULEUR.flatMap((r) => parRole[r].liste.map((c) => c.cle))).size;
  const presquePareilles = groupes.reduce((n, g) => n + g.membres.length - 1, 0);
  return { distinctes, presquePareilles, ...sortie, groupes: groupes.filter((g) => g.membres.length > 1) };
}

const versObjet = (liste) => Object.fromEntries(liste.map((x) => [x.cle, x.occurrences]));

function typoPortrait(ctx) {
  const t = typo(ctx);
  const hors = new Set(t.echelle.horsEchelle.map(String));
  return {
    tailles: t.tailles.map((x) => {
      const el = x.exemple ? ctx.element(x.exemple.vue, x.exemple.e) : null;
      return { px: Number(x.cle), occurrences: x.occurrences, pages: x.pages, horsEchelle: hors.has(x.cle), exemple: el?.texte ? el.texte.slice(0, 40) : null };
    }),
    familles: versObjet(t.familles), graisses: versObjet(t.graisses), interlignes: versObjet(t.interlignes),
    echelle: { type: t.echelle.type, ratio: t.echelle.ratio },
  };
}

const nom = (v) => `${v.page}/${v.vue}`;

/** Fiabilité reproductible (scellée) : ne dépend que du site et de son état. */
function fiabilite(ctx) {
  return {
    policesSysteme: ctx.vues.filter((v) => v.etat.policesSysteme).map(nom),
    bandeaux: [...new Set(ctx.vues.map((v) => v.etat.bandeau).filter(Boolean))].sort(),
    zonesMouvantes: ctx.vues.reduce((n, v) => n + (v.etat.zonesMouvantes?.length ?? 0), 0),
    clavierTronque: ctx.vues.filter((v) => v.focus?.plafondAtteint).map(nom),
    vuesNonMesurees: ctx.toutes.filter((v) => v.etat?.statut !== 'ok').map((v) => `${nom(v)} (${v.etat?.statut})`),
  };
}

/** Diagnostic d'une vue mesurée ({vue}.diag.json), ou null s'il manque ou est illisible. */
function diagnosticVue(dossierWeb, v) {
  const fichier = join(dossierWeb, 'pages', v.page, `${v.vue}.diag.json`);
  try {
    return existsSync(fichier) ? lireJson(fichier) : null;
  } catch {
    return null;
  }
}

/**
 * Fiabilité propre à la machine et au moment (web/portrait.diag.json, non scellé) : navigateur, système,
 * vues instables et leurs motifs (plafond de stabilité, fuseau ou locale non fixés), familles de polices du système
 * rendues, ecrituresBloquees (total des requêtes d'écriture refusées : des données peuvent manquer à l'écran).
 */
export function fiabiliteMachine(ctx, navigateur = null) {
  const diags = ctx.vues.map((v) => ({ v, d: diagnosticVue(ctx.dossierWeb, v) }));
  const polices = new Set(diags.flatMap(({ d }) => (d?.polices ?? []).filter((p) => p.systeme).map((p) => p.famille)));
  return {
    version: 1, chrome: navigateur?.chrome ?? diags.find(({ d }) => d?.chrome)?.d.chrome ?? null,
    systeme: navigateur?.systeme ?? platform(),
    vuesInstables: diags.filter(({ d }) => d?.instable).map(({ v }) => nom(v)),
    motifsInstables: Object.fromEntries(diags.filter(({ d }) => d?.instable).map(({ v, d }) => [nom(v), d.motifsInstable ?? []])),
    famillesSysteme: [...polices].sort(),
    ecrituresBloquees: diags.reduce((n, { d }) => n + Object.values(d?.ecrituresBloquees ?? {}).reduce((a, b) => a + b, 0), 0),
  };
}

/**
 * Action principale du produit : le fond le plus fréquent de l'action principale des pages (même repérage que les
 * règles ERG-ACTION-*), à égalité le premier en ordre octet. Le mode code s'en sert quand le dépôt n'a pas de --primary.
 */
export function actionPrincipaleProduit(ctx) {
  const comptes = new Map();
  for (const v of vuesInventaire(ctx)) {
    const c = actionPrincipale(v, destructeurs(ctx));
    if (c?.v?.bg) comptes.set(c.v.bg, (comptes.get(c.v.bg) ?? 0) + 1);
  }
  const [fond, pages] = [...comptes.entries()].sort(([a, n], [b, m]) => m - n || (a < b ? -1 : a > b ? 1 : 0))[0] ?? [];
  return fond ? { fond: `#${fond}`, pages } : null;
}

/**
 * Portrait scellé, sur toutes les pages retenues. composants : liste préparée par composants.mjs ; detaillees :
 * nombre de pages auditées en détail (toutes par défaut).
 */
export function portrait(ctx, { composants = [], detaillees = ctx.pagesTotal } = {}) {
  const e = espacements(ctx);
  return sceller({
    version: 1,
    pages: { auditees: ctx.pagesTotal, detaillees, vues: [...new Set(ctx.vues.map((v) => v.vue))] },
    couleurs: couleursPortrait(ctx),
    typo: typoPortrait(ctx),
    espacements: { base: e.base, valeurs: e.valeurs.map((x) => ({ px: x.px, occurrences: x.occurrences, horsEchelle: x.horsEchelle })) },
    rayons: rayons(ctx).map((r) => ({ px: r.cle === 'rond' ? 'rond' : Number(r.cle), occurrences: r.occurrences })),
    ombres: ombres(ctx).map((o) => ({ valeur: o.cle, occurrences: o.occurrences })),
    composants,
    actionPrincipale: actionPrincipaleProduit(ctx),
    fiabilite: fiabilite(ctx),
  });
}
