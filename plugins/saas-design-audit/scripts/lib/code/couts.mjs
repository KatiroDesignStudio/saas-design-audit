// saas-design-audit, mode code : les cinq coûts d'un changement (sites d'édition).
// Site = endroit qu'un développeur doit ouvrir et modifier. Une définition de token compte 1,
// ses usages par var() ou classe de rôle comptent 0. Chaque coût est rendu sur tous les fichiers
// comptés et sur les seuls fichiers atteints depuis un point d'entrée.

import { deltaEHex } from '../couleurs.mjs';
import { comparerOctets, topologie, uniquesTries } from './outils.mjs';

const PROCHE = 2;

/** Assemble un coût à partir de ses sites. aCreer : éléments à ajouter (comptent 1 fichier et 1 site chacun). */
export function assembler(sites, atteints, { trouve = true, aCreer = [], ...extra } = {}) {
  const tries = [...sites].sort((a, b) => comparerOctets(a.fichier, b.fichier) || a.ligne - b.ligne);
  const sitesAtteints = tries.filter((s) => atteints.has(s.fichier));
  const fichiersTous = uniquesTries(tries.map((s) => s.fichier));
  const liste = uniquesTries(sitesAtteints.map((s) => s.fichier));
  const fichiers = liste.length + aCreer.length;
  return {
    ...extra,
    tous: { fichiers: fichiersTous.length + aCreer.length, sites: tries.length + aCreer.length },
    atteints: { fichiers, sites: sitesAtteints.length + aCreer.length },
    topologie: topologie(fichiers, trouve),
    trouve,
    liste,
    aCreer,
    sites: sitesAtteints,
  };
}

/** Référence de la couleur principale : --primary, colors.primary, --color-primary, paramètre, sinon rien. */
function referencePrincipale(inv, primaire) {
  const clairs = inv.definitions.filter((d) => !d.sombre && d.hex);
  const token = clairs.find((d) => d.nom === '--primary' && !d.theme);
  if (token) return { source: 'token', nom: '--primary', valeur: token.hex };
  const config = inv.config.colors.find((c) => c.nom === 'primary' && c.hex);
  if (config) return { source: 'config', nom: 'colors.primary', valeur: config.hex };
  const theme = clairs.find((d) => d.nom === '--color-primary');
  if (theme) return { source: 'theme', nom: '--color-primary', valeur: theme.hex };
  return primaire ? { source: 'parametre', nom: '--primaire', valeur: primaire } : null;
}

export function coutCouleurPrincipale(inv, atteints, primaire) {
  const reference = referencePrincipale(inv, primaire);
  if (!reference) return assembler([], atteints, { trouve: false, reference: null, aPart: inv.themeColor });
  const proche = (hex) => hex && deltaEHex(hex, reference.valeur) <= PROCHE;
  const sites = [
    ...inv.definitions.filter((d) => d.nom === reference.nom || proche(d.hex)),
    ...inv.config.colors.filter((c) => (reference.source === 'config' && c.nom === 'primary') || proche(c.hex)),
    ...inv.occurrences.filter((o) => o.categorie === 'couleur' && o.classement !== 'role' && proche(o.hex)),
  ].map((s) => ({ fichier: s.fichier, ligne: s.ligne }));
  return assembler(sites, atteints, { reference, aPart: inv.themeColor });
}

export function coutPolice(inv, atteints) {
  const sites = [...inv.polices, ...inv.config.fontFamily.filter((c) => !/mono/i.test(c.nom))]
    .map((s) => ({ fichier: s.fichier, ligne: s.ligne }));
  return assembler(sites, atteints, { trouve: sites.length > 0 });
}

const aUnArrondi = (chaine) => chaine.classes.some((a) => a.categorie === 'rayon');

/** Site de l'arrondi du bouton de base : la définition du token, sinon le fichier du bouton. */
function sitesBase(inv, base) {
  const classe = inv.occurrences.find((o) => o.fichier === base && o.categorie === 'rayon' && o.source === 'classe');
  if (classe?.classement === 'role' && classe.varNom) {
    const definitions = inv.definitions.filter((d) => d.nom === classe.varNom && !d.sombre);
    if (definitions.length > 0) return definitions.map((d) => ({ fichier: d.fichier, ligne: d.ligne }));
  }
  return [{ fichier: base, ligne: classe?.ligne ?? 1 }];
}

export function coutArrondiBoutons(inv, atteints, bouton) {
  const noms = new Set(bouton.nomsBase);
  const enveloppes = new Set(bouton.enveloppes);
  const surcharges = inv.chaines.filter((c) => c.fichier !== bouton.base && !enveloppes.has(c.fichier)
    && c.balise && (noms.has(c.balise) || c.balise === 'button') && aUnArrondi(c));
  const sites = [
    ...(bouton.base ? sitesBase(inv, bouton.base) : []),
    ...surcharges.map((c) => ({ fichier: c.fichier, ligne: c.ligne })),
    ...inv.reglesBouton.map((r) => ({ fichier: r.fichier, ligne: r.ligne })),
  ];
  return assembler(sites, atteints, { trouve: sites.length > 0, base: bouton.base });
}

/** Vrai si la chaîne de classes porte une variante dark: pour le même préfixe. */
function aVarianteSombre(inv, occurrence) {
  const chaine = inv.chainesParId.get(`${occurrence.fichier}#${occurrence.chaine}`);
  return Boolean(chaine?.classes.some((a) => a.variantes?.includes('dark') && a.prefixe === occurrence.prefixe));
}

export function coutModeSombre(inv, atteints, contexte) {
  const sites = inv.occurrences.filter((o) => o.categorie === 'couleur' && (o.classement === 'enDur' || o.classement === 'echelle')
    && !o.sombre && !(o.source === 'classe' && aVarianteSombre(inv, o)))
    .map((o) => ({ fichier: o.fichier, ligne: o.ligne }));
  const aCreer = [
    ...(inv.definitions.some((d) => d.sombre && d.nom.startsWith('--')) ? [] : ['variables-sombres']),
    ...(contexte.tailwind && !contexte.configSombre ? ['configuration'] : []),
  ];
  return assembler(sites, atteints, { aCreer });
}

export function coutFocus(inv, atteints) {
  const sites = inv.focus.map((s) => ({ fichier: s.fichier, ligne: s.ligne }));
  const sansRemplacant = [...inv.outlineSansRemplacant].sort((a, b) => comparerOctets(a.fichier, b.fichier) || a.ligne - b.ligne);
  return assembler(sites, atteints, { trouve: sites.length > 0, outlineSansRemplacant: sansRemplacant });
}
