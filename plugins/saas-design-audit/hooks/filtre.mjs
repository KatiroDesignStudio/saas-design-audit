#!/usr/bin/env node
// Filtre des outils du plugin saas-design-audit (hooks.json, PreToolUse).
//
// Agents du plugin (mura, muri, muda, jidoka) :
// 1. Seuls Read et Write : leur définition le fixe (`tools: Read, Write`) ; le filtre refuse
//    aussi tout connecteur (MCP) et tout autre outil qui passerait.
// 2. Une seule écriture permise : `.audit/reponses/{agent}.json`, par Write, au format
//    de docs/contrats.md section 8 (contrôlé par validerReponses de verdicts.mjs).
// 3. Lectures confinées : un agent ne lit que dans `.audit/` (et Muda dans le dépôt audité,
//    `depot.chemin` de `.audit/audit.json`) ; Jidoka juge à l'aveugle et ne lit aucun
//    fichier de réponses d'un autre agent.
// Tout appelant, conversation principale comprise :
// 4. Dans `.audit/`, seuls `audit.json` et `web/pages.json` s'écrivent à la main, à leur
//    format ; tout le reste est écrit par les scripts du plugin (et scellé).
// Hors de ces règles, le filtre ne fait rien : la conversation garde tous ses outils.
// En cas d'erreur du filtre, l'appel est refusé (jamais laissé passer).
//
// Entrée : le JSON de l'événement sur stdin (`tool_name`, `tool_input`, `agent_type`, `cwd`).
// Sortie : rien (l'appel continue), ou une décision `deny` avec sa raison.
import { readFileSync, readdirSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { controlerAudit, controlerPages } from './formats.mjs';

const PLUGIN = 'saas-design-audit';
const AGENTS = new Set(['mura', 'muri', 'muda', 'jidoka']);
const OUTILS_PERMIS = new Set(['Read', 'Write']);
const ECRITURES_MANUELLES = new Map([
  ['audit.json', controlerAudit],
  [`web${sep}pages.json`, controlerPages],
]);

/** Nom court d'un agent du plugin (`mura`), ou `null` pour tout autre appelant. */
export function agentDuPlugin(agentType) {
  if (typeof agentType !== 'string') return null;
  const nom = agentType.startsWith(`${PLUGIN}:`) ? agentType.slice(PLUGIN.length + 1) : agentType;
  return AGENTS.has(nom) ? nom : null;
}

/** Chemin réel d'un fichier qui n'existe peut-être pas encore (liens symboliques suivis sur la partie existante). */
export function cheminReel(chemin, cwd = process.cwd()) {
  if (typeof chemin !== 'string' || chemin === '') return null;
  const absolu = resolve(isAbsolute(chemin) ? chemin : join(cwd, chemin));
  let existant = absolu;
  let suite = [];
  for (;;) {
    try {
      return join(realpathSync(existant), ...suite);
    } catch {
      const parent = dirname(existant);
      if (parent === existant) return absolu;
      suite = [basename(existant), ...suite];
      existant = parent;
    }
  }
}

/** {racine, relatif} si le chemin est dans un dossier `.audit/`, sinon null. */
export function dansAudit(chemin) {
  if (!chemin) return null;
  const morceaux = chemin.split(sep);
  const i = morceaux.lastIndexOf('.audit');
  if (i === -1 || i === morceaux.length - 1) return null;
  return { racine: morceaux.slice(0, i + 1).join(sep), relatif: morceaux.slice(i + 1).join(sep) };
}

/** Candidats à juger connus du dossier `.audit/` (pour contrôler un fichier de réponses). */
function lireAJuger(racine) {
  const dossiers = [join(racine, 'web', 'a-juger'), join(racine, 'code', 'a-juger')];
  return dossiers.flatMap((dossier) => {
    try {
      return readdirSync(dossier).filter((f) => f.endsWith('.json')).sort()
        .map((f) => JSON.parse(readFileSync(join(dossier, f), 'utf8')));
    } catch (erreur) {
      if (erreur.code === 'ENOENT') return [];
      throw erreur;
    }
  });
}

/** Contrôle d'un fichier de réponses d'agent ; `null` s'il est valide. */
async function controlerReponses(agent, contenu, racine) {
  const { validerReponses } = await import('../scripts/verdicts.mjs');
  let donnees;
  try {
    donnees = JSON.parse(contenu);
  } catch (erreur) {
    return `JSON invalide : ${erreur.message}`;
  }
  if (donnees?.agent !== agent) return `le champ agent doit valoir « ${agent} ».`;
  const erreurs = validerReponses(donnees, lireAJuger(racine));
  return erreurs.length ? erreurs.slice(0, 10).join(' ; ') : null;
}

/** Décision pour une écriture dans `.audit/`. */
async function deciderEcriture(agent, outil, entree, cible) {
  const etiquette = agent ? `L'agent ${PLUGIN}:${agent}` : PLUGIN;
  if (agent) {
    const attendu = join('reponses', `${agent}.json`);
    if (outil !== 'Write' || cible.relatif !== attendu) {
      return `${etiquette} n'écrit que .audit/${attendu.split(sep).join('/')}, avec Write. Écriture refusée : ${cible.relatif}.`;
    }
    const erreur = await controlerReponses(agent, entree.content ?? '', cible.racine);
    return erreur ? `${etiquette} : réponses refusées. ${erreur}` : null;
  }
  const controle = ECRITURES_MANUELLES.get(cible.relatif);
  if (!controle) {
    return `${etiquette} : .audit/${cible.relatif.split(sep).join('/')} est écrit par les scripts du plugin, jamais à la main. Relance le script concerné.`;
  }
  if (outil !== 'Write') return `${etiquette} : .audit/${cible.relatif} s'écrit en entier avec Write, pas avec Edit.`;
  const erreur = controle(entree.content ?? '');
  return erreur ? `${etiquette} : .audit/${cible.relatif} refusé. ${erreur}` : null;
}

/** Décision pour un événement : `null` pour laisser passer, sinon la raison du refus. */
export async function decider(evenement) {
  const agent = agentDuPlugin(evenement?.agent_type);
  const outil = typeof evenement?.tool_name === 'string' ? evenement.tool_name : '';
  const entree = evenement?.tool_input ?? {};
  const etiquette = `L'agent ${PLUGIN}:${agent}`;

  if (outil === 'Write' || outil === 'Edit') {
    const cible = dansAudit(cheminReel(entree.file_path, evenement?.cwd));
    if (cible) return deciderEcriture(agent, outil, entree, cible);
    return agent ? `${etiquette} n'écrit que son fichier de réponses dans .audit/reponses/.` : null;
  }
  if (!agent) return null;
  if (!OUTILS_PERMIS.has(outil)) {
    return `${etiquette} n'a pas accès à ${outil} : il lit les fichiers désignés et écrit ses réponses, rien d'autre.`;
  }
  return deciderLecture(agent, entree, evenement?.cwd);
}

/** Dossier du dépôt audité, lu dans `.audit/audit.json` du dossier courant (Muda seulement). */
function depotAudite(cwd) {
  try {
    const audit = JSON.parse(readFileSync(join(cwd ?? process.cwd(), '.audit', 'audit.json'), 'utf8'));
    return typeof audit?.depot?.chemin === 'string' ? cheminReel(audit.depot.chemin, cwd) : null;
  } catch {
    return null;
  }
}

/** Décision pour une lecture d'agent : dans `.audit/` (sans les réponses des autres pour Jidoka), ou le dépôt pour Muda. */
function deciderLecture(agent, entree, cwd) {
  const etiquette = `L'agent ${PLUGIN}:${agent}`;
  const chemin = cheminReel(entree.file_path, cwd);
  const cible = dansAudit(chemin);
  if (cible) {
    const reponseAutre = cible.relatif.startsWith(`reponses${sep}`) && cible.relatif !== join('reponses', `${agent}.json`);
    return reponseAutre ? `${etiquette} juge à l'aveugle : il ne lit pas les réponses des autres agents.` : null;
  }
  const depot = agent === 'muda' ? depotAudite(cwd) : null;
  if (depot && chemin && (chemin === depot || chemin.startsWith(`${depot}${sep}`))) return null;
  return `${etiquette} ne lit que les fichiers de .audit/${agent === 'muda' ? ' et le dépôt audité' : ''}. Lecture refusée : ${entree.file_path ?? ''}.`;
}

async function decision(evenement) {
  try {
    return await decider(evenement);
  } catch (erreur) {
    return `${PLUGIN}, filtre des outils : erreur (${erreur.message}), appel refusé par prudence.`;
  }
}

function refuser(raison) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: raison },
  }));
  process.exit(0);
}

async function principal() {
  let evenement;
  try {
    evenement = JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    refuser(`${PLUGIN}, filtre des outils : événement illisible, appel refusé par prudence.`);
  }
  const raison = await decision(evenement);
  if (raison === null) process.exit(0);
  refuser(raison);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) principal();
