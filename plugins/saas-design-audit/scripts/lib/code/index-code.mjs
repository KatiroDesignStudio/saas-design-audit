// saas-design-audit, mode code : contenu de code/index.json (toutes les occurrences utiles pour relier
// le web au code). Jamais lu par un agent ; aucune valeur de secret (tout texte passe par masquerSecrets).

import { masquerSecrets, masquerValeur } from './alertes.mjs';
import { comparerOctets, debutsDeLigne, ligneDe, normaliserTexte, raccourcir } from './outils.mjs';

const ATTRIBUTS_ANCRES = /^(id|aria-label|data-[\w-]+|name|title|htmlFor|for)$/;
const TEXTE_MAX = 120;

const trier = (liste, cle) => [...liste].sort((a, b) => comparerOctets(a.fichier, b.fichier) || a.ligne - b.ligne
  || comparerOctets(String(a[cle] ?? ''), String(b[cle] ?? '')));

/** Clés aplaties d'un fichier de traduction, avec leur ligne. */
function traductionsLocales(fichiers) {
  const sortie = [];
  for (const f of fichiers.filter((x) => x.sorte === 'locale')) {
    let donnees;
    try { donnees = JSON.parse(f.contenu); } catch { continue; }
    const debuts = debutsDeLigne(f.contenu);
    const parcourir = (objet, prefixe) => {
      for (const [cle, valeur] of Object.entries(objet ?? {})) {
        const chemin = prefixe ? `${prefixe}.${cle}` : cle;
        if (valeur && typeof valeur === 'object') parcourir(valeur, chemin);
        else if (typeof valeur === 'string') {
          const position = f.contenu.indexOf(JSON.stringify(valeur).slice(1, -1));
          sortie.push({ cle: chemin, texte: masquerSecrets(normaliserTexte(valeur)).slice(0, TEXTE_MAX), fichier: f.chemin, ligne: position < 0 ? 1 : ligneDe(debuts, position) });
        }
      }
    };
    parcourir(donnees, '');
  }
  return sortie;
}

function modulesCss(faits) {
  return faits.filter((f) => /\.module\.(css|scss|sass|less)$/.test(f.chemin)).flatMap((f) => f.blocs
    .flatMap((b) => [...b.prelude.matchAll(/\.([A-Za-z_][\w-]*)/g)].map((m) => ({ classe: m[1], fichier: f.chemin, ligne: b.ligne }))));
}

function attributs(faits) {
  return faits.flatMap((f) => f.balises.flatMap((b) => b.attrs
    .filter((a) => ATTRIBUTS_ANCRES.test(a.nom) && typeof a.valeur === 'string' && a.valeur)
    .map((a) => ({ nom: a.nom, valeur: masquerValeur(a.nom, a.valeur).slice(0, TEXTE_MAX), balise: b.nom, fichier: f.chemin, ligne: b.ligne }))));
}

/** Construit index.json. contexte : {fichiers, faits, inv, roles, recopies}. */
export function construireIndex({ fichiers, faits, inv, roles, recopies }) {
  const couleurs = inv.occurrences.filter((o) => o.hex && o.classement !== 'role')
    .map((o) => ({ hex: o.hex, classement: o.classement, fichier: o.fichier, ligne: o.ligne }));
  return {
    version: 1,
    fichiers: faits.map((f) => f.chemin),
    textes: trier(faits.flatMap((f) => f.textes.map((t) => ({ texte: masquerSecrets(normaliserTexte(t.texte)).slice(0, TEXTE_MAX), fichier: f.chemin, ligne: t.ligne }))), 'texte'),
    attributs: trier(attributs(faits), 'valeur'),
    classes: trier(inv.chaines.filter((c) => c.texte.trim()).map((c) => ({ texte: masquerSecrets(normaliserTexte(c.texte)).slice(0, 400), balise: c.balise, fichier: c.fichier, ligne: c.ligne })), 'texte'),
    tokens: trier(inv.definitions.map((d) => ({ nom: d.nom, valeur: raccourcir(masquerValeur(d.nom, d.valeur)), hex: d.hex ?? null, sombre: d.sombre, fichier: d.fichier, ligne: d.ligne })), 'nom'),
    usagesVar: trier(inv.usagesVar.map((u) => ({ nom: u.nom, fichier: u.fichier, ligne: u.ligne })), 'nom'),
    roles: [...roles.couleurs].map(([nom, varNom]) => ({ nom, varNom: varNom ?? null })).sort((a, b) => comparerOctets(a.nom, b.nom)),
    couleurs: trier(couleurs, 'hex'),
    traductions: trier(traductionsLocales(fichiers), 'cle'),
    appelsTraduction: trier(inv.traductions, 'cle'),
    modulesCss: trier(modulesCss(faits), 'classe'),
    recopies,
  };
}
