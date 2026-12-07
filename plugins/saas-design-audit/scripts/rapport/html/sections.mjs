// Andon : sections L'essentiel, Plan d'action, constats par domaine et Accessibilité.

import { GRAVITES } from '../../lib/regles.mjs';
import { esc, nombre } from '../format.mjs';
import {
  badgeConstat, badgeStatut, lienConstat, libellePage, paragraphe, tagMode, textePortee, titre,
} from './commun.mjs';
import { rendreConstat } from './constat.mjs';
import { aPointsAVerifier } from '../constats.mjs';

/** Une carte des 3 constats à traiter en premier : rang, gravité, titre, capture, portée. */
function carte(constat, rang, m, img) {
  const preuve = constat.preuves.find((p) => p.capture) ?? null;
  const alt = [constat.titre, preuve && libellePage(preuve.page, m)].filter(Boolean).join(', ');
  const image = preuve ? img(preuve.capture, alt, { rang: 0, classe: 'capture carte-image' }) : '';
  return `<li class="carte"><article aria-labelledby="carte-${rang}">
<p class="rang" aria-hidden="true">${rang}</p>
<div class="etiquettes">${badgeConstat(constat, m.textes)}${tagMode(constat.mode, m.textes)}</div>
<h3 id="carte-${rang}"><a href="${lienConstat(constat)}">${esc(constat.titre)}</a></h3>
${image ? `<div class="carte-visuel">${image}</div>` : ''}
<p class="portee">${esc(textePortee(constat.portee, m.textes))}</p></article></li>`;
}

function chiffre(valeur, libelle, classe = '') {
  return `<div class="chiffre ${classe}"><dt>${esc(libelle)}</dt><dd>${nombre(valeur ?? 0, 0)}</dd></div>`;
}

/** Le portrait en chiffres bruts (D3, calculés par presentation.mjs) et le décompte des constats par gravité. */
function portraitChiffres(m) {
  const p = m.presentation.portrait;
  const inventaire = p ? [
    chiffre(p.couleurs, m.textes.lib('couleursDistinctes')),
    chiffre(p.presquePareilles, m.textes.lib('presquePareilles')),
    chiffre(p.taillesTexte, m.textes.lib('taillesTexte')),
    chiffre(p.variantesBouton, m.textes.lib('variantesBouton')),
    ...(p.ecransDetailles < p.pagesAuditees ? [chiffre(p.ecransDetailles, m.textes.lib('ecransDetailles'))] : []),
    chiffre(p.pagesAuditees, m.textes.lib(p.ecransDetailles < p.pagesAuditees ? 'pagesRelevees' : 'pagesAuditees')),
  ].join('') : '';
  const gravites = [...GRAVITES].reverse().map((g) => chiffre(m.comptes[g], m.textes.voc('gravites', g), `g-${g}`)).join('')
    + chiffre(m.comptes.aVerifier, m.textes.voc('statuts', 'a-verifier'), 's-a-verifier');
  return `${titre(3, esc(m.textes.lib('portraitChiffres')))}
${inventaire ? `<dl class="chiffres">${inventaire}</dl>` : ''}
<p class="sous-etiquette">${esc(m.textes.lib('constatsParGravite'))}</p><dl class="chiffres chiffres-gravite">${gravites}</dl>`;
}

/** Contenu de la section « L'essentiel ». */
export function rendreEssentiel(m, img, noteBudget) {
  const cartes = m.premiers3.map((c, i) => carte(c, i + 1, m, img)).join('\n');
  // Audit de l'interface sans le dépôt : ce qu'on perd est dit d'emblée.
  const sansCode = m.presentation.perimetre && !m.code ? paragraphe(m.textes.t('avertissements.sansCode'), 'encart encart-sans-code') : '';
  return `${noteBudget}${sansCode}
${m.premiers3.length ? `${titre(3, esc(m.textes.lib('premiersTrois')))}<ol class="cartes">${cartes}</ol>` : paragraphe(m.textes.t('encarts.aucunEcart'), 'encart')}
${portraitChiffres(m)}`;
}

/** Une ligne du plan : étiquette, domaine, titre qui renvoie au constat, portée, puis ce qu'il faut faire. */
function lignePlan(c, m, { badge, lien, action }) {
  return `<li><div class="etiquettes">${badge}<span class="tag tag-discret">${esc(m.textes.voc('domaines', c.domaine))}</span></div>
<a href="${lien}">${esc(c.titre)}</a>${c.portee?.occurrences ? `<span class="portee">${esc(textePortee(c.portee, m.textes))}</span>` : ''}
${action ? `<p class="que-faire">${esc(action)}</p>` : ''}</li>`;
}

function listePlan(cle, lignes, m) {
  const contenu = lignes.length ? `<ol class="liste-plan">${lignes.join('\n')}</ol>` : paragraphe(m.textes.t('plan.aucun'), 'petit');
  return `<div class="plan-liste" id="plan-${cle}">${titre(3, `${esc(m.textes.lib(cle))} <span class="compte">${nombre(lignes.length, 0)}</span>`)}${contenu}</div>`;
}

/**
 * Contenu du « Plan d'action » : à corriger (écarts du plus grave au moins grave), à faire (conseils), à vérifier
 * (désaccords et points que la mesure ou le jugement n'a pas tranchés). Chaque ligne dit quoi faire.
 */
export function rendrePlan(m) {
  const { aCorriger, aFaire, aVerifier } = m.plan;
  const corriger = aCorriger.map((c) => lignePlan(c, m, { badge: badgeConstat(c, m.textes), lien: lienConstat(c), action: c.queFaire }));
  const faire = aFaire.map((c) => lignePlan(c, m, { badge: badgeConstat(c, m.textes), lien: lienConstat(c), action: c.queFaire }));
  const verifier = aVerifier.map((c) => {
    const desaccord = aPointsAVerifier(c);
    const statut = desaccord ? 'a-verifier' : c.statut;
    return lignePlan(c, m, { badge: badgeStatut(statut, m.textes), lien: desaccord ? lienConstat(c) : '#non-verifie', action: m.textes.t(`plan.${statut}`) });
  });
  return `${paragraphe(m.textes.t('plan.chapeau'), 'chapeau')}
${listePlan('aCorriger', corriger, m)}${listePlan('aFaire', faire, m)}${listePlan('aVerifier', verifier, m)}`;
}

/** Barre de filtres : cachée sans JavaScript (le rapport reste entièrement lisible sans). */
function filtres(m) {
  const bouton = (filtre, valeur, libelle, actif) => `<button type="button" data-filtre="${filtre}" data-valeur="${esc(valeur)}" aria-pressed="${actif}">${esc(libelle)}</button>`;
  const gravites = [bouton('gravite', 'toutes', m.textes.lib('toutes'), true),
    ...[...GRAVITES].reverse().map((g) => bouton('gravite', g, m.textes.voc('gravites', g), false)),
    bouton('gravite', 'a-verifier', m.textes.voc('statuts', 'a-verifier'), false)];
  const domaines = [bouton('domaine', 'tous', m.textes.lib('tous'), true),
    ...[...m.domaines.map((d) => d.domaine), 'accessibilite', 'code'].map((d) => bouton('domaine', d, m.textes.voc('domaines', d), false))];
  return `<div class="filtres" id="filtres" hidden role="group" aria-label="${esc(m.textes.lib('filtrer'))}">
<div class="groupe-filtre"><span class="etiquette">${esc(m.textes.lib('gravite'))}</span>${gravites.join('')}</div>
<div class="groupe-filtre"><span class="etiquette">${esc(m.textes.lib('domaine'))}</span>${domaines.join('')}</div>
<p class="filtres-compte" id="filtres-compte" aria-live="polite"></p></div>`;
}

/** Règles sans écart d'un domaine, repliées : la couverture se voit sans encombrer. */
export function sansEcart(constats, m) {
  if (!constats.length) return '';
  const items = constats.map((c) => `<li>${esc(c.titre)} <code>${esc(c.id)}</code></li>`).join('');
  return `<details class="replie"><summary>${esc(m.textes.lib('sansEcart'))} (${nombre(constats.length, 0)})</summary><ul class="liste-simple">${items}</ul></details>`;
}

/** Contenu de « Les constats par domaine ». */
export function rendreDomaines(m, img) {
  const blocs = m.domaines.map((d) => {
    const constats = d.visibles.map((c) => rendreConstat(c, m, img, 4)).join('\n');
    const vide = !d.visibles.length ? paragraphe(m.textes.t('encarts.aucunEcart'), 'petit') : '';
    return `<div class="domaine" id="domaine-${d.domaine}">${titre(3, esc(m.textes.voc('domaines', d.domaine)))}${vide}${constats}${sansEcart(d.sansEcart, m)}</div>`;
  });
  return `${filtres(m)}${blocs.join('\n')}`;
}

/** Contenu de « Accessibilité » : l'avertissement légal en tête et en pied. */
export function rendreAccessibilite(m, img) {
  const avertissement = m.textes.t('avertissements.accessibilite', { criteres: m.criteresRgaa });
  const encart = avertissement ? `<div class="encart encart-legal" data-texte-legal><p>${esc(avertissement)}</p></div>` : '';
  const a = m.accessibilite;
  const constats = a.visibles.map((c) => rendreConstat(c, m, img, 3)).join('\n');
  const vide = !a.visibles.length ? paragraphe(m.textes.t('encarts.aucunEcart'), 'petit') : '';
  return `${encart}${vide}${constats}${sansEcart(a.sansEcart, m)}${encart}`;
}
