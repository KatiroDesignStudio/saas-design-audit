// saas-design-audit, mode code : inventaire du dépôt (faits de tous les fichiers comptés réunis).

import { debutsDeLigne, hexDe, ligneDe } from './outils.mjs';

const avecFichier = (chemin, liste) => liste.map((x) => ({ ...x, fichier: chemin }));

/** Entrées de la config Tailwind avec leur fichier, leur ligne et leur couleur littérale. */
function entreesConfig(config) {
  const vide = { colors: [], fontFamily: [], borderRadius: [], darkMode: false, configNonLue: false, fichier: null };
  if (!config) return vide;
  const debuts = debutsDeLigne(config.contenu);
  const placer = (liste) => liste.map((e) => ({
    nom: e.nom, varNom: e.varNom, texte: e.texte, fichier: config.chemin, ligne: ligneDe(debuts, e.debut),
    ...(e.texte && !e.varNom && hexDe(e.texte) ? { hex: hexDe(e.texte) } : {}),
  }));
  return {
    colors: placer(config.lu.entrees.colors),
    fontFamily: placer(config.lu.entrees.fontFamily),
    borderRadius: placer(config.lu.entrees.borderRadius),
    darkMode: config.lu.darkMode,
    configNonLue: config.lu.configNonLue,
    fichier: config.chemin,
  };
}

/**
 * Réunit les faits des fichiers comptés.
 * config : {chemin, contenu, lu} (lu = lireConfigTailwind) ou null.
 */
export function inventaire(faits, config) {
  const inv = {
    occurrences: [], definitions: [], chaines: [], usagesVar: [], varsJs: new Set(), polices: [], focus: [],
    outlineSansRemplacant: [], reglesBouton: [], themeColor: [], styles: [], traductions: [], sombre: { selecteur: false, variante: false },
    config: entreesConfig(config),
  };
  for (const f of faits) {
    inv.occurrences.push(...avecFichier(f.chemin, f.occurrences));
    inv.definitions.push(...avecFichier(f.chemin, f.definitions));
    inv.chaines.push(...avecFichier(f.chemin, f.chaines));
    inv.usagesVar.push(...avecFichier(f.chemin, f.usagesVar));
    for (const v of f.varsJs) inv.varsJs.add(v);
    inv.polices.push(...avecFichier(f.chemin, f.polices));
    inv.focus.push(...avecFichier(f.chemin, f.focus.sites));
    inv.outlineSansRemplacant.push(...avecFichier(f.chemin, f.focus.sansRemplacant));
    inv.reglesBouton.push(...avecFichier(f.chemin, f.reglesBouton));
    inv.themeColor.push(...avecFichier(f.chemin, f.themeColor));
    inv.styles.push(...avecFichier(f.chemin, f.styles));
    inv.traductions.push(...avecFichier(f.chemin, f.traductions));
    inv.sombre.selecteur ||= f.sombre.selecteur;
    inv.sombre.variante ||= f.sombre.variante;
  }
  for (const c of inv.config.colors) for (const m of (c.texte ?? '').matchAll(/var\(\s*(--[\w-]+)\s*(,)?/g)) {
    inv.usagesVar.push({ nom: m[1], repli: Boolean(m[2]), couleur: true, fichier: c.fichier, ligne: c.ligne });
  }
  for (const c of inv.config.borderRadius) if (c.varNom) inv.usagesVar.push({ nom: c.varNom, repli: false, couleur: false, fichier: c.fichier, ligne: c.ligne });
  inv.chainesParId = new Map(inv.chaines.map((c) => [`${c.fichier}#${c.id}`, c]));
  return inv;
}
