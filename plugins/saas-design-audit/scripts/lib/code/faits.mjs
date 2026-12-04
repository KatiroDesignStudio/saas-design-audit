// saas-design-audit, mode code : faits d'un fichier, à partir de son extraction brute.
// Occurrences (couleur, typo, espacement, rayon, ombre), chaînes de classes, tokens, usages de var(),
// balises, textes, styles en ligne, focus, polices, imports, signatures de composants.

import {
  categorieToken, classerValeur, estDefinition, focusCss, POLICE_EXCLUE, policesCss, reglesBouton, varsDe,
} from './faits-css.mjs';
import { debutsDeLigne, hexDe, ligneDe, longueurPx } from './outils.mjs';
import { analyserClasse, ressembleAClasses } from './tailwind.mjs';

const BIBLIOTHEQUES_GRAPHIQUES = /^(recharts|chart\.js|react-chartjs-2|@nivo\/|apexcharts|react-apexcharts|d3|d3-|echarts|victory|@visx\/)/;
const BALISES_SVG = new Set(['svg', 'path', 'circle', 'rect', 'g', 'line', 'polygon', 'polyline', 'ellipse', 'stop', 'use']);
const SERVICES_POLICES = /fonts\.googleapis\.com|fonts\.bunny\.net|use\.typekit\.net|fonts\.gstatic\.com|rsms\.me\/inter/;
const APPELS_TRADUCTION = new Set(['t', '$t', 'translate', 'i18nKey']);

/** Découpe une chaîne de classes en mots avec leur décalage ; mots coupés par `${}` retirés. */
function motsDeClasses(morceau) {
  const mots = [...morceau.texte.matchAll(/\S+/g)].map((m) => ({ mot: m[0], debut: morceau.debut + m.index, index: m.index }));
  return mots.filter((m, k) => {
    if (k === 0 && morceau.coupeAvant && m.index === 0) return false;
    if (k === mots.length - 1 && morceau.coupeApres && m.index + m.mot.length === morceau.texte.length) return false;
    return true;
  });
}

function occurrenceDeClasse(a, ligne, chaine, graphiques) {
  const classement = graphiques && a.categorie === 'couleur' ? 'graphique' : a.classement;
  return {
    categorie: a.categorie, classement, ligne, source: 'classe', valeur: a.classe, chaine, prefixe: a.prefixe,
    variantes: a.variantes, sombre: a.variantes.includes('dark'),
    ...(a.hex ? { hex: a.hex } : {}), ...(a.px !== undefined ? { px: a.px } : {}), ...(a.varNom ? { varNom: a.varNom } : {}),
    ...(a.police ? { police: true } : {}), ...(a.nom ? { nom: a.nom } : {}), ...(a.cle !== undefined ? { cle: a.cle } : {}),
  };
}

/** Chaînes de classes (attributs, appels, @apply, littéraux qui ressemblent à des classes). */
function chainesDeClasses(brut, f) {
  const morceaux = [...brut.classes];
  if (f.tw) for (const c of brut.candidats) if (ressembleAClasses(c.texte, f.tw)) morceaux.push({ ...c, balise: null, attribut: null });
  for (const i of brut.instructions) {
    if (i.nom === 'apply') morceaux.push({ texte: i.params, debut: i.debut + 7, balise: null, attribut: '@apply', sombre: Boolean(i.bloc?.sombre) });
  }
  return morceaux.map((m, id) => {
    const mots = motsDeClasses(m);
    const classes = f.tw ? mots.map((x) => ({ ...analyserClasse(x.mot, f.tw), ligne: f.ligne(x.debut) })) : mots.map((x) => ({ classe: x.mot, ligne: f.ligne(x.debut) }));
    return { id, ligne: f.ligne(m.debut), texte: m.texte, balise: m.balise ?? null, attribut: m.attribut ?? null, classes };
  });
}

function occurrencesCss(brut, f) {
  const occurrences = [];
  const definitions = [];
  for (const d of brut.declarations) {
    const ligne = f.ligne(d.debut);
    if (estDefinition(d.propriete)) {
      const hex = hexDe(d.valeur);
      definitions.push({
        nom: d.propriete, valeur: d.valeur, ligne, sombre: Boolean(d.bloc?.sombre), theme: Boolean(d.bloc?.theme),
        selecteur: d.bloc?.prelude ?? '', categorie: categorieToken(d.propriete, d.valeur),
        ...(hex ? { hex } : {}), ...(longueurPx(d.valeur, f.baseRem) !== null ? { px: longueurPx(d.valeur, f.baseRem) } : {}),
      });
      continue;
    }
    const c = classerValeur(d.propriete, d.valeur, f.baseRem);
    if (!c) continue;
    const classement = f.graphiques && c.categorie === 'couleur' && c.classement !== 'role' ? 'graphique' : c.classement;
    occurrences.push({ ...c, classement, ligne, source: 'css', valeur: d.valeur, propriete: d.propriete, sombre: Boolean(d.bloc?.sombre) });
  }
  return { occurrences, definitions };
}

function occurrencesStyles(brut, f) {
  const occurrences = [];
  const styles = [];
  const varsDefinies = [];
  for (const s of brut.styles) {
    styles.push({ ligne: f.ligne(s.debut), statique: s.statique });
    for (const p of s.paires) {
      if (p.propriete.startsWith('--')) { varsDefinies.push(p.propriete); continue; }
      if (!p.literal) continue;
      const c = classerValeur(p.propriete, p.valeur, f.baseRem, p.nombre);
      if (!c) continue;
      const classement = f.graphiques && c.categorie === 'couleur' ? 'graphique' : c.classement;
      occurrences.push({ ...c, classement, ligne: f.ligne(p.debut), source: 'style', valeur: String(p.valeur), propriete: p.propriete, sombre: false });
    }
  }
  return { occurrences, styles, varsDefinies };
}

/** Couleurs de SVG en ligne (fill, stroke) : sous-compte « graphiques ». */
function occurrencesSvg(brut, f) {
  return brut.balises.filter((b) => BALISES_SVG.has(b.nom)).flatMap((b) => b.attrs
    .filter((a) => (a.nom === 'fill' || a.nom === 'stroke' || a.nom === 'stopColor' || a.nom === 'stop-color') && hexDe(a.valeur))
    .map((a) => ({ categorie: 'couleur', classement: 'graphique', ligne: f.ligne(a.debutValeur), source: 'svg', valeur: a.valeur, hex: hexDe(a.valeur), sombre: false })));
}

function usagesVar(brut, chaines, f) {
  const usages = [];
  for (const d of brut.declarations) {
    const categorie = d.propriete.startsWith('--') ? null : classerValeur(d.propriete, d.valeur)?.categorie ?? null;
    for (const v of varsDe(d.valeur)) usages.push({ ...v, ligne: f.ligne(d.debut), couleur: categorie === 'couleur' });
  }
  for (const s of brut.styles) {
    for (const p of s.paires) for (const v of varsDe(p.valeur ?? '')) usages.push({ ...v, ligne: f.ligne(p.debut), couleur: /color|background|fill|stroke/i.test(p.propriete) });
  }
  for (const c of chaines) {
    for (const a of c.classes) for (const v of varsDe(a.classe)) usages.push({ ...v, ligne: a.ligne, couleur: a.categorie === 'couleur' });
  }
  return usages;
}

function focusClasses(chaines) {
  const sites = [];
  const sansRemplacant = [];
  const focus = (a) => a.variantes?.some((v) => /^focus(-visible|-within)?$/.test(v));
  for (const c of chaines) {
    const ecrit = c.classes.find((a) => focus(a) && /^(ring|outline|border|shadow)/.test(a.utilitaire ?? ''));
    if (ecrit) sites.push({ ligne: ecrit.ligne });
    const nul = c.classes.find((a) => /^outline-(none|0)$/.test(a.utilitaire ?? ''));
    const remplacant = c.classes.some((a) => focus(a) && /^(ring|outline|border|shadow)/.test(a.utilitaire ?? '') && !/^outline-(none|0)$/.test(a.utilitaire));
    if (nul && !remplacant) sansRemplacant.push({ ligne: nul.ligne });
  }
  return { sites, sansRemplacant };
}

function policesAutres(brut, chaines, occurrencesStyle, f) {
  const sites = [];
  for (const c of chaines) for (const a of c.classes) if (a.police && a.classement === 'enDur') sites.push({ ligne: a.ligne, sorte: 'classe' });
  for (const o of occurrencesStyle) if (o.police && !POLICE_EXCLUE.test(o.valeur)) sites.push({ ligne: o.ligne, sorte: 'style' });
  for (const b of brut.balises) {
    const href = b.attrs.find((a) => a.nom === 'href')?.valeur;
    if (b.nom === 'link' && href && SERVICES_POLICES.test(href)) sites.push({ ligne: f.ligne(b.debut), sorte: 'lien' });
  }
  for (const i of brut.imports) if (/^next\/font\//.test(i.specifier)) sites.push({ ligne: f.ligne(i.debut), sorte: 'next-font' });
  return sites;
}

function balisesEtTextes(brut, f) {
  const balises = brut.balises.map((b) => ({ nom: b.nom, ligne: f.ligne(b.debut), attrs: b.attrs, origine: b.origine }));
  const textes = brut.textes.map((t) => ({ texte: t.texte, ligne: f.ligne(t.debut) }));
  const themeColor = brut.balises
    .filter((b) => b.nom === 'meta' && b.attrs.some((a) => a.nom === 'name' && a.valeur === 'theme-color'))
    .map((b) => ({ ligne: f.ligne(b.debut), hex: hexDe(b.attrs.find((a) => a.nom === 'content')?.valeur) }));
  return { balises, textes, themeColor };
}

function traductions(brut, f) {
  return brut.chainesJs
    .filter((c) => APPELS_TRADUCTION.has(c.appels[0]) && /^[\w.:-]+$/.test(c.valeur))
    .map((c) => ({ cle: c.valeur, ligne: f.ligne(c.debut) }));
}

/** Contexte de lecture d'un fichier : numéros de ligne, Tailwind, base rem, graphiques. */
function contexteFichier(fichier, brut, ctx) {
  const debuts = debutsDeLigne(fichier.contenu);
  return {
    ligne: (decalage) => ligneDe(debuts, decalage),
    tw: ctx.tw, baseRem: ctx.baseRem,
    graphiques: brut.imports.some((i) => BIBLIOTHEQUES_GRAPHIQUES.test(i.specifier)),
  };
}

/** Faits d'un fichier. ctx : {tw (contexteTailwind ou null), baseRem}. */
export function faitsDuFichier(fichier, brut, ctx) {
  const f = contexteFichier(fichier, brut, ctx);
  const chaines = chainesDeClasses(brut, f);
  const css = occurrencesCss(brut, f);
  const styles = occurrencesStyles(brut, f);
  const occClasses = chaines.flatMap((c) => c.classes.filter((a) => a.categorie && a.classement)
    .map((a) => occurrenceDeClasse(a, a.ligne, c.id, f.graphiques)));
  const ligne = f.ligne;
  const focusC = focusCss(brut.declarations, brut.blocs, ligne);
  const focusK = focusClasses(chaines);
  return {
    chemin: fichier.chemin,
    graphiques: f.graphiques,
    occurrences: [...css.occurrences, ...occClasses, ...styles.occurrences, ...occurrencesSvg(brut, f)],
    chaines,
    definitions: css.definitions,
    usagesVar: usagesVar(brut, chaines, f),
    varsJs: [...brut.chainesJs.filter((c) => /^--[\w-]+$/.test(c.valeur)).map((c) => c.valeur), ...styles.varsDefinies],
    styles: styles.styles,
    focus: { sites: [...focusC.sites, ...focusK.sites], sansRemplacant: [...focusC.sansRemplacant, ...focusK.sansRemplacant] },
    polices: [...policesCss(brut.declarations, brut.blocs, ligne), ...policesAutres(brut, chaines, styles.occurrences, f)],
    reglesBouton: reglesBouton(brut.declarations, ligne),
    traductions: traductions(brut, f),
    imports: brut.imports.map((i) => ({ specifier: i.specifier, ligne: ligne(i.debut) })),
    exports: [...new Set(brut.exports)],
    racines: brut.racines.map((r) => ({ ligneDebut: ligne(r.debut), ligneFin: ligne(Math.max(r.debut, r.fin - 1)), jetons: r.jetons })),
    sombre: {
      selecteur: brut.blocs.some((b) => b.sombre),
      variante: brut.instructions.some((i) => i.nom === 'custom-variant' && /^dark\b/.test(i.params)),
    },
    blocs: brut.blocs.map((b) => ({ prelude: b.prelude, ligne: ligne(b.debut) })),
    ...balisesEtTextes(brut, f),
  };
}
