#!/usr/bin/env node
// saas-design-audit, mode code (Kaizen) : relie les exemples des constats du mode web aux sites du dépôt.
// node relier.mjs --audit <.audit> [--depot <chemin>] [--referentiel <dossier>]
// Lit web/regles.json (ancres) et code/index.json ; écrit code/liens.json (scellé) et, s'il y a des liens
// « candidat », code/a-juger/LIENS.json pour Muda. Relançable seul après un nouveau passage du mode web.
// Codes de sortie : 0 fait ; 1 refus (fichier absent ou altéré) ou erreur ; 2 erreur d'usage.

import { existsSync, rmSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { dossierAudit, ecrireJson, lireArguments, lireJson, sceller, verifierNode } from '../lib/commun.mjs';
import { chargerReferentiel } from '../lib/regles.mjs';
import { lierTout } from '../lib/code/liens.mjs';
import { fichierLiens, GRILLE_LIENS, ID_LIENS } from '../lib/code/liens-a-juger.mjs';
import { jsonResume } from '../lib/code/outils.mjs';
import { ecrireJsonLignes, ErreurScelle, lireScelle } from '../lib/code/scelles.mjs';

const NIVEAUX = ['certain', 'probable', 'candidat', 'non-retrouve'];

function usage(message) {
  process.stderr.write(`Erreur d'usage : ${message}\n`);
  process.stderr.write('Usage : node relier.mjs --audit <.audit> [--depot <chemin>] [--referentiel <dossier>]\n');
  process.exit(2);
}

/** Dépôt : --depot, sinon depot.chemin de audit.json (relatif au dossier de l'audit), sinon aucun (extraits vides). */
function cheminDepot(options, audit) {
  if (typeof options.depot === 'string') return resolve(options.depot);
  const fichier = join(audit, 'audit.json');
  const chemin = existsSync(fichier) ? lireJson(fichier).depot?.chemin : null;
  if (typeof chemin !== 'string' || !chemin) return null;
  return isAbsolute(chemin) ? chemin : resolve(dirname(audit), chemin);
}

function lireOptions() {
  const { options } = lireArguments();
  const audit = dossierAudit(options);
  if (!existsSync(audit) || !statSync(audit).isDirectory()) usage(`le dossier de l'audit est introuvable : ${options.audit ?? '.audit'}`);
  if (options.depot !== undefined && (typeof options.depot !== 'string' || !existsSync(options.depot))) usage('--depot attend un dossier existant.');
  const referentiel = typeof options.referentiel === 'string' ? resolve(options.referentiel) : undefined;
  if (referentiel && !existsSync(referentiel)) usage(`le référentiel est introuvable : ${options.referentiel}`);
  return { audit, depot: cheminDepot(options, audit), referentiel };
}

/** Grille des liens candidats : règle LIENS du référentiel si elle existe, sinon la grille par défaut. */
function grilleLiens(dossier) {
  return chargerReferentiel(dossier).regles.get(ID_LIENS)?.juge ?? GRILLE_LIENS;
}

function compter(liens) {
  return Object.fromEntries(NIVEAUX.map((n) => [n, liens.filter((l) => l.niveau === n).length]));
}

function principal() {
  verifierNode();
  const options = lireOptions();
  const web = lireScelle(join(options.audit, 'web', 'regles.json'), 'web/regles.json');
  const index = lireScelle(join(options.audit, 'code', 'index.json'), 'code/index.json');
  const liens = lierTout(web, index);
  const niveaux = compter(liens);
  ecrireJsonLignes(join(options.audit, 'code', 'liens.json'), sceller({ version: 1, web: web.sceau, niveaux, liens }));
  const preuveDe = (l) => web.regles.find((r) => r.id === l.constat).preuves[l.exemple - 1];
  const aJuger = fichierLiens(liens, preuveDe, { depot: options.depot, grille: grilleLiens(options.referentiel) });
  const cheminAJuger = join(options.audit, 'code', 'a-juger', `${ID_LIENS}.json`);
  if (aJuger) ecrireJson(cheminAJuger, aJuger);
  else rmSync(cheminAJuger, { force: true });
  process.stdout.write(jsonResume({
    statut: 'fait', exemples: liens.length, niveaux, aJuger: aJuger?.candidats.length ?? 0, extraits: options.depot ? 'lus' : 'dépôt introuvable : extraits vides',
    ecrits: ['code/liens.json', ...(aJuger ? [`code/a-juger/${ID_LIENS}.json`] : [])],
  }));
}

try {
  principal();
} catch (erreur) {
  if (erreur instanceof ErreurScelle) {
    process.stdout.write(jsonResume({ statut: 'refus', raison: erreur.message, fichier: erreur.nom, invalides: erreur.invalides.slice(0, 20) }));
    process.exit(1);
  }
  process.stderr.write(`Erreur : la mise en lien a échoué (${erreur.message}).\n`);
  process.exit(1);
}
