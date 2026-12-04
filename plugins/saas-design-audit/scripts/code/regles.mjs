#!/usr/bin/env node
// saas-design-audit, mode code (Kaizen) : applique le référentiel aux mesures de code/scan.json.
// node regles.mjs --audit <.audit> [--referentiel <dossier>]
// Écrit code/regles.json (scellé) et code/a-juger/CODE-COMPOSANTS-RECOPIES.json s'il y a des candidats.
// Codes de sortie : 0 fait ; 1 refus (scan absent ou altéré) ou erreur ; 2 erreur d'usage.

import { existsSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { dossierAudit, ecrireJson, lireArguments, lireJson, sceller, verifierNode } from '../lib/commun.mjs';
import { chargerReferentiel } from '../lib/regles.mjs';
import { bilan, evaluerTout, fichierRecopies, ID_RECOPIES } from '../lib/code/evaluation.mjs';
import { jsonResume } from '../lib/code/outils.mjs';
import { ecrireJsonLignes, ErreurScelle, lireScelle } from '../lib/code/scelles.mjs';

function usage(message) {
  process.stderr.write(`Erreur d'usage : ${message}\n`);
  process.stderr.write('Usage : node regles.mjs --audit <.audit> [--referentiel <dossier>]\n');
  process.exit(2);
}

function lireOptions() {
  const { options } = lireArguments();
  const audit = dossierAudit(options);
  if (!existsSync(audit) || !statSync(audit).isDirectory()) usage(`le dossier de l'audit est introuvable : ${options.audit ?? '.audit'}`);
  if (options.referentiel !== undefined && typeof options.referentiel !== 'string') usage('--referentiel attend un dossier.');
  const referentiel = options.referentiel ? resolve(options.referentiel) : undefined;
  if (referentiel && !existsSync(referentiel)) usage(`le référentiel est introuvable : ${options.referentiel}`);
  return { audit, referentiel };
}

/** Pile technique reprise de scan.json pour Andon (qui ne lit pas scan.json). */
function pileResumee(pile) {
  const { cadriciel = null, tailwind = null, shadcn = false, generateur = null, couverture = null } = pile ?? {};
  return { cadriciel, tailwind, shadcn, generateur, couverture };
}

function refuser(erreur) {
  process.stdout.write(jsonResume({ statut: 'refus', raison: erreur.message, fichier: erreur.nom, invalides: erreur.invalides.slice(0, 20) }));
  process.exit(1);
}

/** Écrit (ou retire) le fichier à juger des composants recopiés. Renvoie le nombre de candidats. */
function ecrireRecopies(dossierCode, referentiel, regles, index) {
  const chemin = join(dossierCode, 'a-juger', `${ID_RECOPIES}.json`);
  const resultat = regles.find((r) => r.id === ID_RECOPIES);
  const fichier = fichierRecopies(referentiel.regles.get(ID_RECOPIES), resultat, index.recopies ?? []);
  if (!fichier) {
    rmSync(chemin, { force: true });
    return 0;
  }
  ecrireJson(chemin, fichier);
  return fichier.candidats.length;
}

function principal() {
  verifierNode();
  const options = lireOptions();
  const dossierCode = join(options.audit, 'code');
  const scan = lireScelle(join(dossierCode, 'scan.json'), 'code/scan.json');
  const index = lireScelle(join(dossierCode, 'index.json'), 'code/index.json');
  const cheminAudit = join(options.audit, 'audit.json');
  const audit = existsSync(cheminAudit) ? lireJson(cheminAudit) : {};
  const referentiel = chargerReferentiel(options.referentiel);
  const { regles, sansRegle } = evaluerTout(scan.mesures.regles, referentiel, audit);
  ecrireJsonLignes(join(dossierCode, 'regles.json'), sceller({ version: 1, mode: 'code', referentiel: referentiel.empreinte, pile: pileResumee(scan.pile), regles }));
  const aJuger = ecrireRecopies(dossierCode, referentiel, regles, index);
  const { parStatut, ecarts } = bilan(regles);
  const ecrits = ['code/regles.json', ...(aJuger > 0 ? [`code/a-juger/${ID_RECOPIES}.json`] : [])];
  process.stdout.write(jsonResume({ statut: 'fait', referentiel: referentiel.empreinte, parStatut, ecarts, aJuger, sansRegle, ecrits }));
}

try {
  principal();
} catch (erreur) {
  if (erreur instanceof ErreurScelle) refuser(erreur);
  process.stderr.write(`Erreur : le calcul des règles a échoué (${erreur.message}).\n`);
  process.exit(1);
}
