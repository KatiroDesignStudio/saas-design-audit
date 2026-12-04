// saas-design-audit, mode code : lecture des fichiers scellés (scan.json, index.json, regles.json).
// Un fichier dont un sceau est faux est refusé : on ne calcule rien sur des données altérées.

import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { lireJson, sceauValide } from '../commun.mjs';

/** Noms des blocs dont le sceau est faux (« . » pour le fichier entier ; « regles[3] » pour un élément). */
export function blocsInvalides(donnees) {
  if (!donnees || typeof donnees !== 'object') return ['.'];
  const invalides = sceauValide(donnees) ? [] : ['.'];
  for (const [cle, valeur] of Object.entries(donnees)) {
    if (Array.isArray(valeur)) {
      valeur.forEach((x, k) => {
        if (x && typeof x === 'object' && 'sceau' in x && !sceauValide(x)) invalides.push(`${cle}[${k}]`);
      });
    } else if (valeur && typeof valeur === 'object' && 'sceau' in valeur && !sceauValide(valeur)) {
      invalides.push(cle);
    }
  }
  return invalides;
}

/** Erreur de lecture d'un fichier scellé : absent ou altéré. */
export class ErreurScelle extends Error {
  constructor(message, nom, invalides = []) {
    super(message);
    this.nom = nom;
    this.invalides = invalides;
  }
}

/** Lit un fichier scellé ; lève ErreurScelle s'il est absent ou si un sceau est faux. nom : chemin affiché (relatif). */
export function lireScelle(chemin, nom) {
  if (!existsSync(chemin)) throw new ErreurScelle(`${nom} est absent.`, nom);
  const donnees = lireJson(chemin);
  const invalides = blocsInvalides(donnees);
  if (invalides.length > 0) throw new ErreurScelle(`${nom} a été modifié après coup (sceau faux).`, nom, invalides);
  return donnees;
}

/**
 * Écrit un JSON dont les listes de premier niveau ont un élément par ligne (regles.json, liens.json) :
 * lisible, et trois fois plus court qu'indenté. Écriture atomique (fichier temporaire puis renommage).
 */
export function ecrireJsonLignes(chemin, donnees) {
  const champs = Object.entries(donnees).map(([cle, valeur]) => {
    const texte = Array.isArray(valeur) && valeur.length > 0
      ? `[\n${valeur.map((x) => `    ${JSON.stringify(x)}`).join(',\n')}\n  ]`
      : JSON.stringify(valeur);
    return `  ${JSON.stringify(cle)}: ${texte}`;
  });
  mkdirSync(dirname(chemin), { recursive: true });
  const temporaire = `${chemin}.tmp-${process.pid}`;
  writeFileSync(temporaire, `{\n${champs.join(',\n')}\n}\n`, 'utf8');
  renameSync(temporaire, chemin);
}
