// Andon : « Ce qui n'a pas été vérifié », « Méthode » et l'encart « Fiabilité de la mesure »
// (designer.md, section 3 ; dev-web.md, section 3).

import { comparerTexte, esc, nombre } from '../format.mjs';
import { paragraphe, titre } from './commun.mjs';

function listeSimple(items) {
  return items.length ? `<ul class="liste-simple">${items.join('')}</ul>` : '';
}

function groupe(libelle, contenu) {
  return contenu ? `<div class="groupe-annexe">${titre(3, esc(libelle))}${contenu}</div>` : '';
}

/** Contenu de « Ce qui n'a pas été vérifié ». */
export function rendreNonVerifie(m) {
  const nv = m.nonVerifie;
  const statuts = nv.parStatut.map((g) => groupe(
    g.statut === 'non-applicable' ? m.textes.lib('nonApplicable') : m.textes.voc('statuts', g.statut),
    listeSimple(g.constats.map((c) => `<li>${esc(c.titre)} <code>${esc(c.id)}</code></li>`)),
  ));
  const pages = groupe(m.textes.lib('pagesNonRetenues'), listeSimple(nv.pagesNonRetenues.map((p) => `<li>${esc(p.titre ?? p.id)} <code>${esc(p.gabarit ?? p.url ?? '')}</code></li>`)));
  const manquants = groupe(m.textes.lib('fichiersAbsents'), listeSimple(nv.manquants.map((f) => {
    const phrase = m.textes.t('avertissements.fichierManquant', { fichier: f });
    return `<li>${phrase ? esc(phrase) : `<code>${esc(f)}</code>`}</li>`;
  })));
  return `${paragraphe(m.textes.t('encarts.nonVerifie'), 'chapeau')}${statuts.join('')}${pages}${manquants}${paragraphe(m.textes.t('encarts.horsV1'), 'encart')}`;
}

function tableauPages(m) {
  if (!m.listePages.length) return '';
  const lignes = [...m.listePages].sort((a, b) => comparerTexte(a.id, b.id)).map((p) => `<tr${p.retenue === false ? ' class="non-retenue"' : ''}><th scope="row"><code>${esc(p.id)}</code></th><td>${esc(p.titre ?? '')}</td><td><code>${esc(p.gabarit ?? '')}</code></td><td class="url">${esc(p.url ?? '')}</td></tr>`);
  return `${titre(3, esc(m.textes.lib('pages')))}<div class="tableau-defilant"><table><thead><tr><th scope="col">${esc(m.textes.lib('page'))}</th><th scope="col">${esc(m.textes.lib('titrePage'))}</th><th scope="col">${esc(m.textes.lib('gabarit'))}</th><th scope="col">${esc(m.textes.lib('adresse'))}</th></tr></thead><tbody>${lignes.join('')}</tbody></table></div>`;
}

function definition(libelle, valeur) {
  return `<div><dt>${esc(libelle)}</dt><dd>${valeur}</dd></div>`;
}

function listeOuAucun(liste, m) {
  const valeurs = (liste ?? []).map((v) => (typeof v === 'string' ? v : [v.page, v.vue].filter(Boolean).join(' ')));
  return valeurs.length ? valeurs.map((v) => `<code>${esc(v)}</code>`).join(', ') : esc(m.textes.lib('aucune'));
}

/** Vues instables avec leurs motifs (« P002/mobile (motif) »), lus dans web/portrait.diag.json. */
function vuesAvecMotifs(machine) {
  const motifs = machine?.motifsInstables ?? {};
  return (machine?.vuesInstables ?? []).map((v) => {
    const liste = typeof v === 'string' ? motifs[v] ?? [] : [];
    return liste.length ? `${v} (${liste.join(', ')})` : v;
  });
}

/** Encart des requêtes d'écriture bloquées pendant la collecte, s'il y en a eu (texte du référentiel). */
function encartEcritures(m) {
  const n = m.presentation.ecrituresBloquees;
  return n > 0 ? paragraphe(m.textes.t('encarts.ecrituresBloquees', { n }), 'encart') : '';
}

/** Détails de fiabilité : machine (web/portrait.diag.json, non scellé) puis site (portrait.json, scellé). */
function detailsFiabilite(m) {
  const f = m.portrait?.fiabilite;
  const machine = m.fiabiliteMachine;
  if (!f && !machine) return '';
  const lib = (cle) => m.textes.lib(cle);
  return `<dl class="definitions">
${definition(lib('chrome'), esc(machine?.chrome ?? '?'))}${definition(lib('systeme'), esc(machine?.systeme ?? '?'))}
${definition(lib('vuesInstables'), listeOuAucun(vuesAvecMotifs(machine), m))}${definition(lib('policesSysteme'), listeOuAucun(f?.policesSysteme, m))}
${definition(lib('bandeaux'), listeOuAucun(f?.bandeaux, m))}${definition(lib('clavierTronque'), listeOuAucun(f?.clavierTronque, m))}${definition(lib('zonesMouvantes'), nombre(f?.zonesMouvantes ?? 0, 0))}</dl>`;
}

/** Encart « Fiabilité de la mesure », rempli par script à partir du portrait et de son diagnostic. */
function fiabilite(m) {
  const parClasse = new Map();
  for (const c of m.constats.filter((x) => x.statut === 'ecart' && x.stabilite)) parClasse.set(c.stabilite, (parClasse.get(c.stabilite) ?? 0) + 1);
  const classes = [...parClasse.entries()].sort(([a], [b]) => comparerTexte(a, b)).map(([classe, n]) => {
    const phrase = m.textes.t(`stabilites.${classe}`);
    return `<li><strong>${esc(m.textes.voc('classesStabilite', classe))}</strong> <span class="compte">${nombre(n, 0)}</span>${phrase ? ` ${esc(phrase)}` : ''}</li>`;
  });
  return `<div class="encart encart-fiabilite" id="fiabilite">${titre(3, esc(m.textes.lib('fiabilite')))}${paragraphe(m.textes.t('encarts.fiabilite'))}${encartEcritures(m)}${detailsFiabilite(m)}${listeSimple(classes)}</div>`;
}

function modes(m) {
  const items = ['mesure', 'deduit', 'juge'].map((mode) => {
    const phrase = m.textes.t(`encarts.methode.${mode}`);
    return phrase ? `<li><strong>${esc(m.textes.voc('modes', mode))}</strong> ${esc(phrase)}</li>` : '';
  }).filter(Boolean);
  return items.length ? `${titre(3, esc(m.textes.lib('modes')))}<ul class="liste-simple">${items.join('')}</ul>` : '';
}

function versions(m, budget) {
  const v = m.versions;
  const vues = (m.portrait?.pages?.vues ?? []).map((x) => esc(m.textes.voc('vues', x))).join(', ');
  return `${titre(3, esc(m.textes.lib('versions')))}<dl class="definitions">
${definition(m.textes.lib('site'), esc(m.site.url || m.site.nom))}
${definition(m.textes.lib('plugin'), esc(v.plugin ?? '?'))}
${definition(m.textes.lib('referentiel'), [v.referentiel, v.referentielWeb, v.referentielCode].filter(Boolean).map((x) => `<code>${esc(x)}</code>`).join(', ') || '?')}
${vues ? definition(m.textes.lib('vues'), vues) : ''}${budget}</dl>`;
}

function signalements(m) {
  const inconnues = m.inconnues.map((id) => {
    const phrase = m.textes.t('avertissements.regleInconnue', { id });
    return `<li>${phrase ? esc(phrase) : `<code>${esc(id)}</code>`}</li>`;
  });
  return groupe(m.textes.lib('reglesInconnues'), listeSimple(inconnues));
}

/** Contenu de « Méthode », encart de fiabilité compris. Les textes absents sont listés en dernier. */
export function rendreMethode(m, budget) {
  const ligneBudget = budget ? definition(m.textes.lib('capturesLimitees'), esc(budget)) : '';
  const corps = `${fiabilite(m)}${modes(m)}${versions(m, ligneBudget)}${tableauPages(m)}${signalements(m)}`;
  const absents = m.textes.absents();
  return `${corps}${groupe(m.textes.lib('textesAbsents'), listeSimple(absents.map((cle) => `<li><code>${esc(cle)}</code></li>`)))}`;
}
