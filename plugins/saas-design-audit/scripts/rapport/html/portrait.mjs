// Andon : l'inventaire UI. Chaque famille commence par sa conclusion, reprise des règles de cohérence (en ordre,
// ou l'écart et ce qu'il faut faire), puis le détail : nuanciers par rôle, échelle typographique rendue en vrai, règle des espacements, rayons et ombres.

import { depuisHex, luminance } from '../../lib/couleurs.mjs';
import { comparerTexte, compte, couper, esc, hexValide, nombre } from '../format.mjs';
import { badgeGravite, badgeStatut, lienConstat, paragraphe, titre } from './commun.mjs';
import { rendreSpecimens } from './specimens.mjs';
import { contexteLecteur } from '../constats.mjs';
import { remplir } from '../textes.mjs';

const ROLES = Object.freeze(['texte', 'fond', 'bordure']);

/** Règles de cohérence qui concluent chaque famille de l'inventaire. */
export const CONCLUSIONS = Object.freeze({
  couleurs: ['COH-COULEURS-DISTINCTES', 'COH-COULEURS-PROCHES'],
  typographie: ['COH-ECHELLE-TYPO'],
  espacements: ['COH-ECHELLE-ESPACEMENT'],
  rayonsOmbres: ['COH-RAYONS', 'COH-OMBRES'],
  composants: ['COH-VARIANTES-INCOHERENTES', 'ERG-COH-STYLE-BOUTON'],
});

function ligneConclusion(c, m) {
  if (c.statut === 'sans-ecart') {
    const texte = remplir(c.lecteur?.enOrdre, contexteLecteur(c));
    return `<li class="conclusion c-ordre"><span class="badge s-en-ordre"><span class="forme" aria-hidden="true"></span>${esc(m.textes.lib('enOrdre'))}</span>${texte ? `<p>${esc(texte)}</p>` : ''}</li>`;
  }
  if (c.statut === 'ecart') {
    return `<li class="conclusion c-ecart">${badgeGravite(c.gravite, m.textes)} <a href="${lienConstat(c)}">${esc(c.titre)}</a>
${c.valeurTexte ? `<p>${esc(c.valeurTexte)}</p>` : ''}${c.queFaire ? `<p><strong>${esc(m.textes.lib('queFaireCourt'))}</strong> ${esc(c.queFaire)}</p>` : ''}</li>`;
  }
  const lien = c.statut === 'a-verifier' ? lienConstat(c) : '#non-verifie';
  return `<li class="conclusion">${badgeStatut(c.statut, m.textes)} <a href="${lien}">${esc(c.titre)}</a></li>`;
}

/** Conclusions d'une famille : une ligne par règle mesurée sur ce produit (les règles non applicables sont omises). */
export function conclusions(famille, m) {
  const ids = CONCLUSIONS[famille] ?? [];
  const constats = ids.map((id) => m.constats.find((c) => c.id === id && c.origine === 'web'))
    .filter((c) => c && c.statut !== 'non-applicable');
  return constats.length ? `<ul class="conclusions">${constats.map((c) => ligneConclusion(c, m)).join('\n')}</ul>` : '';
}

/** Teinte HSL (0 à 360) d'une couleur hexadécimale. */
function teinte(hex) {
  const { r, g, b } = depuisHex(hex);
  const [x, y, z] = [r / 255, g / 255, b / 255];
  const max = Math.max(x, y, z);
  const d = max - Math.min(x, y, z);
  if (d === 0) return 0;
  const h = max === x ? ((y - z) / d) % 6 : max === y ? (z - x) / d + 2 : (x - y) / d + 4;
  return (h * 60 + 360) % 360;
}

/** Neutres triés du plus clair au plus foncé, puis teintes triées par teinte. */
export function trierNuancier(couleurs) {
  const valides = couleurs.filter((c) => hexValide(c.hex));
  const neutres = valides.filter((c) => c.neutre)
    .sort((a, b) => luminance(depuisHex(b.hex)) - luminance(depuisHex(a.hex)) || comparerTexte(a.hex, b.hex));
  const teintes = valides.filter((c) => !c.neutre)
    .sort((a, b) => teinte(a.hex) - teinte(b.hex) || comparerTexte(a.hex, b.hex));
  return { neutres, teintes };
}

function pastille(c, max, m) {
  const part = max ? Math.max(2, Math.round((c.occurrences / max) * 100)) : 0;
  const defaut = c.defautNavigateur
    ? `<span class="tag tag-discret">${esc(m.textes.t('encarts.defautNavigateur') ?? '')}</span>` : '';
  return `<li class="pastille-couleur"><span class="echantillon" style="background:#${c.hex.toUpperCase()}"></span>
<code>#${c.hex.toUpperCase()}</code><span class="barre" aria-hidden="true"><span style="width:${part}%"></span></span>
<span class="usage">${compte(c.occurrences ?? 0, 'occurrence')}, ${compte(c.pages ?? 0, 'page')}</span>${defaut}</li>`;
}

function nuancier(role, couleurs, m) {
  if (!couleurs?.length) return '';
  const { neutres, teintes } = trierNuancier(couleurs);
  const max = Math.max(...couleurs.map((c) => c.occurrences ?? 0));
  const rangee = (libelle, liste) => (liste.length
    ? `<p class="sous-etiquette">${esc(m.textes.lib(libelle))}</p><ul class="nuancier">${liste.map((c) => pastille(c, max, m)).join('\n')}</ul>` : '');
  return `<div class="role">${titre(4, `${esc(m.textes.lib(role))} <span class="compte">${nombre(couleurs.length, 0)}</span>`)}
${rangee('neutres', neutres)}${rangee('teintes', teintes)}</div>`;
}

/** Quasi-doublons : membres d'un même groupe collés, avec leur ΔE. */
function quasiDoublons(groupes, m) {
  const paires = (groupes ?? []).filter((g) => (g.membres ?? []).filter(hexValide).length > 1)
    .sort((a, b) => comparerTexte(a.id, b.id));
  if (!paires.length) return '';
  const phrase = m.textes.t('encarts.quasiDoublon');
  const items = paires.map((g) => {
    const membres = g.membres.filter(hexValide).map((h) => h.toUpperCase());
    const bandes = membres.map((h) => `<span style="background:#${h}"></span>`).join('');
    return `<li class="paire"><span class="duo" aria-hidden="true">${bandes}</span>
<span class="paire-texte"><code>${membres.map((h) => `#${h}`).join(' / ')}</code>
<span class="de">${esc(m.textes.lib('deltaE'))} ${nombre(g.deMax ?? 0)}</span>${phrase ? `<span class="phrase">${esc(phrase)}</span>` : ''}</span></li>`;
  });
  return `<div class="role">${titre(4, esc(m.textes.lib('quasiDoublons')))}<ul class="paires">${items.join('\n')}</ul></div>`;
}

function couleurs(portrait, m) {
  const c = portrait.couleurs;
  if (!c) return '';
  return `<div class="bloc-portrait">${titre(3, esc(m.textes.lib('couleurs')))}${conclusions('couleurs', m)}
${quasiDoublons(c.groupes, m)}${ROLES.map((r) => nuancier(r, c[r], m)).join('\n')}</div>`;
}

function liste(objet, unite = '') {
  return Object.entries(objet ?? {}).map(([k, v]) => `<li><span>${esc(k)}${unite}</span> <span class="compte">${nombre(v, 0)}</span></li>`).join('');
}

/** Exemple d'une taille de texte sans les mots dont la collecte a masqué les chiffres (« # $ ») : ils ne montrent rien. */
export function exempleLisible(exemple) {
  return String(exemple ?? '').split(/\s+/).filter((mot) => mot && !mot.includes('#') && /[\p{L}]/u.test(mot)).join(' ');
}

function typographie(portrait, m) {
  const t = portrait.typo;
  if (!t?.tailles?.length) return '';
  const tailles = [...t.tailles].filter((x) => typeof x.px === 'number').sort((a, b) => b.px - a.px);
  const lignes = tailles.map((x) => {
    const hors = x.horsEchelle ? `<span class="tag tag-hors">${esc(m.textes.lib('horsEchelle'))}</span>` : '';
    const taille = Math.min(96, Math.max(8, x.px));
    return `<li class="taille${x.horsEchelle ? ' hors' : ''}"><div class="taille-meta"><strong>${nombre(x.px)} px</strong>
<span>${compte(x.occurrences ?? 0, 'occurrence')}, ${compte(x.pages ?? 0, 'page')}</span>${hors}</div>
<p class="specimen-typo" style="font-size:${taille}px">${esc(m.textes.lib('specimen'))} <span>${esc(couper(exempleLisible(x.exemple), 48))}</span></p></li>`;
  });
  const echelle = t.echelle?.type
    ? `<p class="petit">${esc(m.textes.lib('echelle'))} : ${esc(t.echelle.type)}${t.echelle.ratio ? `, ${esc(m.textes.lib('ratio'))} ${nombre(t.echelle.ratio)}` : ''}</p>` : '';
  return `<div class="bloc-portrait">${titre(3, esc(m.textes.lib('typographie')))}${conclusions('typographie', m)}
<div class="typo-grille"><ul class="echelle-typo">${lignes.join('\n')}</ul>
<aside class="typo-cote">${titre(4, esc(m.textes.lib('familles')))}<ul class="liste-compte">${liste(t.familles)}</ul>
${titre(4, esc(m.textes.lib('graisses')))}<ul class="liste-compte">${liste(t.graisses)}</ul>${echelle}</aside></div></div>`;
}

/**
 * Règle des espacements : une marque par valeur utilisée, à intervalles égaux et étiquetée de sa valeur (pas de
 * graduation des multiples de la base, illisible quand une valeur isolée étire l'axe), étiquettes sur deux lignes en
 * alternance pour ne pas se chevaucher. Hauteur selon la fréquence,
 * grise sur la base, foncée et pointée hors échelle.
 */
export function regle(valeurs, m) {
  const largeur = 1000;
  const pas = (largeur - 40) / Math.max(1, valeurs.length);
  const x = (i) => Math.round(20 + (i + 0.5) * pas);
  const plusFrequente = Math.max(...valeurs.map((v) => v.occurrences ?? 1), 1);
  const marques = valeurs.map((v, i) => {
    const h = 14 + Math.round(36 * Math.sqrt((v.occurrences ?? 1) / plusFrequente));
    const classe = v.horsEchelle ? 'hors' : 'base';
    return `<line class="${classe}" x1="${x(i)}" x2="${x(i)}" y1="${60 - h}" y2="60"/>${v.horsEchelle ? `<circle class="hors" cx="${x(i)}" cy="${54 - h}" r="4"/>` : ''}<text x="${x(i)}" y="${i % 2 ? 96 : 80}">${nombre(v.px)}</text>`;
  }).join('');
  return `<svg class="regle" viewBox="0 0 ${largeur} 102" role="img" aria-label="${esc(m.textes.lib('espacements'))}" preserveAspectRatio="none">
<line class="axe" x1="20" x2="${largeur - 20}" y1="60" y2="60"/>${marques}</svg>`;
}

function espacements(portrait, m) {
  const e = portrait.espacements;
  const valeurs = (e?.valeurs ?? []).filter((v) => typeof v.px === 'number').sort((a, b) => a.px - b.px);
  if (!valeurs.length) return '';
  const items = valeurs.map((v) => `<li class="${v.horsEchelle ? 'hors' : ''}"><strong>${nombre(v.px)} px</strong> <span class="compte">${nombre(v.occurrences ?? 0, 0)}</span>${v.horsEchelle ? ` <span class="tag tag-hors">${esc(m.textes.lib('horsEchelle'))}</span>` : ''}</li>`);
  const base = e.base ? `<p class="petit">${esc(m.textes.lib('base'))} : ${nombre(e.base)} px</p>` : '';
  return `<div class="bloc-portrait">${titre(3, esc(m.textes.lib('espacements')))}${conclusions('espacements', m)}${base}
${regle(valeurs, m)}<ul class="liste-espacements">${items.join('')}</ul></div>`;
}

/** Ombre des données vers CSS, seulement si chaque morceau est reconnu ; null sinon. */
export function ombreCss(valeur) {
  const morceaux = String(valeur ?? '').trim().split(/\s+/);
  const lus = [];
  for (let i = 0; i < morceaux.length; i += 1) {
    const t = morceaux[i];
    if (/^[0-9A-F]{8}$/i.test(t)) lus.push(`#${t}`);
    else if (/^-?\d{1,4}(\.\d+)?(px)?$/.test(t)) lus.push(t.endsWith('px') ? t : `${t}px`);
    else if (/^[0-9A-F]{6}$/i.test(t)) {
      const alpha = /^(\d{1,3})%$/.exec(morceaux[i + 1] ?? '');
      lus.push(`#${t}${alpha ? Math.round((Number(alpha[1]) / 100) * 255).toString(16).padStart(2, '0') : ''}`);
      if (alpha) i += 1;
    } else if (t === 'inset') lus.push(t);
    else return null;
  }
  return lus.length ? lus.join(' ') : null;
}

function rayonsOmbres(portrait, m) {
  const rayons = (portrait.rayons ?? []).filter((r) => typeof r.px === 'number').sort((a, b) => a.px - b.px);
  const ombres = portrait.ombres ?? [];
  if (!rayons.length && !ombres.length) return '';
  const r = rayons.map((x) => `<li><span class="forme-rayon" style="border-radius:${Math.min(40, x.px)}px"></span><strong>${nombre(x.px)} px</strong><span class="compte">${nombre(x.occurrences ?? 0, 0)}</span></li>`).join('');
  const o = ombres.map((x) => {
    const css = ombreCss(x.valeur);
    return `<li><span class="forme-ombre"${css ? ` style="box-shadow:${css}"` : ''}></span><code>${esc(x.valeur)}</code><span class="compte">${nombre(x.occurrences ?? 0, 0)}</span></li>`;
  }).join('');
  return `<div class="bloc-portrait">${titre(3, esc(m.textes.lib('rayonsOmbres')))}${conclusions('rayonsOmbres', m)}
<div class="deux-colonnes">${r ? `<div>${titre(4, esc(m.textes.lib('rayons')))}<ul class="formes">${r}</ul></div>` : ''}
${o ? `<div>${titre(4, esc(m.textes.lib('ombres')))}<ul class="formes">${o}</ul></div>` : ''}</div></div>`;
}

/** Contenu de la section « Le portrait ». */
export function rendrePortrait(m, img) {
  if (!m.portrait) return paragraphe(m.textes.t('avertissements.fichierManquant', { fichier: 'web/portrait.json' }), 'encart');
  return [
    paragraphe(m.textes.t('encarts.portrait'), 'chapeau'),
    couleurs(m.portrait, m), typographie(m.portrait, m), espacements(m.portrait, m),
    rayonsOmbres(m.portrait, m), rendreSpecimens(m, img, conclusions('composants', m)),
  ].join('\n');
}
