// Andon : anatomie d'un constat (designer.md, section 3), toujours dans cet ordre :
// titre-phrase, étiquettes, preuve, pourquoi, que faire, exemples (5 visibles, le reste replié),
// candidats jugés, source, identifiant.

import { aPointsAVerifier } from '../constats.mjs';
import { ancre, compte, couper, esc, nombre } from '../format.mjs';
import {
  badgeConstat, badgeGravite, badgeStatut, libellePage, paragraphe, sources, tagMode, tagPortee, titre,
} from './commun.mjs';

const VISIBLES = 5;

/** Texte « valeur » d'une preuve web ou code (jamais d'extrait pour une alerte). */
function emplacement(preuve, constat) {
  if (preuve.fichier) return `${preuve.fichier}${preuve.ligne ? `:${preuve.ligne}` : ''}`;
  return preuve.selecteur ?? preuve.e ?? '';
}

function liensCode(constat, numero, m) {
  const liens = m.liens.get(`${constat.id}#${numero}`) ?? [];
  if (!liens.length) return '';
  const items = liens.map((l) => {
    const sites = (l.sites ?? []).map((s) => `<code>${esc(s.fichier)}${s.ligne ? `:${esc(s.ligne)}` : ''}</code>`).join(', ')
      || esc(m.textes.t('encarts.causeNonRetrouvee') ?? '');
    return `<span class="lien-code"><span class="niveau n-${esc(l.niveau)}">${esc(m.textes.voc('liens', l.niveau))}</span> ${sites}</span>`;
  });
  return `<p class="origine"><span class="etiquette">${esc(m.textes.lib('origine'))}</span> ${items.join(' ')}</p>`;
}

function altPreuve(preuve, m) {
  const morceaux = [m.textes.lib('preuve'), libellePage(preuve.page, m), preuve.vue && m.textes.voc('vues', preuve.vue), preuve.e];
  return morceaux.filter(Boolean).join(', ');
}

/** Un exemple : capture éventuelle, page, vue, valeur mesurée, emplacement, lien vers le code. */
function exemple(preuve, rang, constat, m, img) {
  const alerte = constat.domaine === 'alertes';
  const image = alerte ? '' : img(preuve.capture, altPreuve(preuve, m), { rang, classe: 'capture vignette' });
  const lieu = [libellePage(preuve.page, m), preuve.vue && m.textes.voc('vues', preuve.vue)].filter(Boolean).join(', ');
  const extrait = !alerte && preuve.extrait ? `<code class="extrait">${esc(couper(preuve.extrait, 120))}</code>` : '';
  const valeur = !alerte && preuve.valeur ? `<span class="valeur-preuve">${esc(couper(preuve.valeur, 160))}</span>` : '';
  return `<li class="exemple">${image}<div class="exemple-texte">
${lieu ? `<span class="lieu">${esc(lieu)}</span>` : ''}${valeur}
<code class="selecteur">${esc(couper(emplacement(preuve, constat), 120))}</code>${extrait}
${liensCode(constat, rang + 1, m)}</div></li>`;
}

/** La preuve principale : premier exemple en grand, chiffre mesuré contre le seuil. */
function preuve(constat, m, img) {
  if (constat.statut === 'a-verifier') return '';
  const premiere = constat.preuves[0];
  const image = premiere && constat.domaine !== 'alertes'
    ? img(premiere.capture, altPreuve(premiere, m), { rang: 0, classe: 'capture preuve-image' }) : '';
  const seuils = constat.seuils && typeof constat.seuils === 'object'
    ? Object.entries(constat.seuils).filter(([, v]) => typeof v === 'number')
      .map(([g, v]) => `${m.textes.voc('gravites', g)} ${constat.seuils.strict ? `${m.textes.lib(constat.seuils.strict === 'moins' ? 'moinsDe' : 'plusDe')} ` : ''}${nombre(v)}`).join(', ') : '';
  if (!image && !constat.valeurTexte && !seuils) return '';
  return `<figure class="preuve">${image}<figcaption>
${constat.valeurTexte ? `<strong class="valeur">${esc(constat.valeurTexte)}</strong>` : ''}
${seuils ? `<span class="seuils">${esc(m.textes.lib('seuils'))} : ${esc(seuils)}</span>` : ''}
</figcaption></figure>`;
}

function exemples(constat, m, img, niveau) {
  // Le premier exemple est déjà montré en grand dans la preuve : pas de seconde copie de sa capture.
  const liste = constat.preuves.map((p, i) => exemple(i === 0 ? { ...p, capture: null } : p, i, constat, m, img));
  if (!liste.length) return '';
  const visibles = liste.slice(0, VISIBLES).join('\n');
  const reste = liste.slice(VISIBLES);
  const total = Math.max(constat.preuvesTotal ?? 0, liste.length);
  const replies = reste.length
    ? `<details class="replie"><summary>${esc(m.textes.lib('autresExemples'))} (${nombre(reste.length, 0)})</summary><ol class="exemples" start="${VISIBLES + 1}">${reste.join('\n')}</ol></details>` : '';
  return `<div class="bloc-exemples">${titre(niveau + 1, `${esc(m.textes.lib('exemples'))} <span class="compte">${nombre(liste.length, 0)}${total > liste.length ? ` / ${nombre(total, 0)}` : ''}</span>`)}
<ol class="exemples">${visibles}</ol>${replies}</div>`;
}

function etiquetteVerdict(candidat, m) {
  if (candidat.verdict === 'ecart') return badgeGravite(candidat.gravite, m.textes);
  return badgeStatut(candidat.verdict, m.textes);
}

function candidat(c, m, img, rang) {
  const image = img(c.images?.[0], [m.textes.lib('candidats'), libellePage(c.page, m), c.vue].filter(Boolean).join(', '), { rang, classe: 'capture vignette' });
  const desaccord = c.desaccords?.length
    ? `<span class="desaccord">${esc(m.textes.lib('desaccord'))} ${esc(c.desaccords.join(', '))}</span>` : '';
  const lieu = [libellePage(c.page, m), c.vue && m.textes.voc('vues', c.vue)].filter(Boolean).join(', ');
  return `<li class="exemple candidat">${image}<div class="exemple-texte">${etiquetteVerdict(c, m)}
<span class="lieu">${esc(lieu)}</span>${desaccord}<code class="selecteur">${esc(c.candidat)}</code></div></li>`;
}

/** Candidats d'une règle jugée : écarts et « à vérifier » visibles, les autres repliés. */
function candidats(constat, m, img, niveau) {
  if (!constat.candidats.length) return '';
  const visibles = constat.candidats.filter((c) => c.verdict === 'ecart' || c.verdict === 'a-verifier');
  const autres = constat.candidats.filter((c) => !visibles.includes(c));
  const aVerifier = visibles.some((c) => c.verdict === 'a-verifier') ? paragraphe(m.textes.t('avertissements.aVerifier'), 'explication-a-verifier') : '';
  const repli = autres.length
    ? `<details class="replie"><summary>${esc(m.textes.lib('candidatsAutres'))} (${nombre(autres.length, 0)})</summary><ul class="exemples">${autres.map((c, i) => candidat(c, m, img, VISIBLES + i)).join('\n')}</ul></details>` : '';
  return `<div class="bloc-exemples">${titre(niveau + 1, esc(m.textes.lib('candidats')))}${aVerifier}
<ul class="exemples">${visibles.map((c, i) => candidat(c, m, img, i)).join('\n')}</ul>${repli}</div>`;
}

/** Portée affichée : pour une règle seulement « à vérifier », le nombre de candidats à vérifier. */
function etiquettePortee(constat, m) {
  if (constat.statut !== 'a-verifier') return tagPortee(constat.portee, m.textes);
  const n = constat.candidats.filter((c) => c.verdict === 'a-verifier').length;
  return `<span class="tag">${esc(compte(n, 'candidat'))} ${esc(m.textes.voc('statuts', 'a-verifier').toLowerCase())}</span>`;
}

function etiquettes(constat, m) {
  const reference = [constat.rgaa && `RGAA ${[].concat(constat.rgaa).join(', ')}`, constat.wcag && `WCAG ${[].concat(constat.wcag).join(', ')}`]
    .filter(Boolean).map((t) => `<span class="tag tag-ref">${esc(t)}</span>`).join('');
  const stabilite = constat.stabilite
    ? `<span class="tag tag-discret">${esc(m.textes.lib('stabilite'))} : ${esc(m.textes.voc('classesStabilite', constat.stabilite))}</span>` : '';
  return `<div class="etiquettes">${badgeConstat(constat, m.textes)}${tagMode(constat.mode, m.textes)}${etiquettePortee(constat, m)}${reference}${stabilite}</div>`;
}

function explication(constat, m, niveau) {
  const bloc = (cle, texte) => (texte ? `<div>${titre(niveau + 1, esc(m.textes.lib(cle)))}<p>${esc(texte)}</p></div>` : '');
  const contenu = bloc('pourquoi', constat.pourquoi) + bloc('queFaire', constat.queFaire);
  return contenu ? `<div class="explication">${contenu}</div>` : '';
}

/** Rendu complet d'un constat ; niveau = niveau de titre du constat (3 ou 4). */
export function rendreConstat(constat, m, img, niveau = 3) {
  const id = ancre(constat.id);
  // Valeurs de filtre séparées par des espaces : un écart qui a aussi des points à vérifier sort sous les deux filtres.
  const base = constat.statut === 'ecart' ? constat.gravite : constat.statut;
  const filtre = base !== 'a-verifier' && aPointsAVerifier(constat) ? `${base} a-verifier` : base;
  return `<article class="constat${constat.statut === 'a-verifier' ? ' constat-a-verifier' : ''}" id="${id}" data-gravite="${esc(filtre)}" data-domaine="${esc(constat.domaine)}" aria-labelledby="${id}-titre">
${etiquettes(constat, m)}
${titre(niveau, esc(constat.titre), `id="${id}-titre"`)}
${preuve(constat, m, img)}
${explication(constat, m, niveau)}
${exemples(constat, m, img, niveau)}
${candidats(constat, m, img, niveau)}
<footer class="pied-constat">${sources(constat.sources, m.textes)}<p class="identifiant">${esc(m.textes.lib('identifiant'))} <code>${esc(constat.id)}</code></p></footer>
</article>`;
}
