// Andon : le portrait de l'interface, l'inventaire sans verdict (designer.md, section 3).
// Nuanciers par rôle, échelle typographique rendue en vrai, règle des espacements, rayons et ombres.

import { depuisHex, luminance } from '../../lib/couleurs.mjs';
import { comparerTexte, compte, couper, esc, hexValide, nombre } from '../format.mjs';
import { paragraphe, titre } from './commun.mjs';
import { rendreSpecimens } from './specimens.mjs';

const ROLES = Object.freeze(['texte', 'fond', 'bordure']);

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
  return `<div class="bloc-portrait">${titre(3, esc(m.textes.lib('couleurs')))}
${quasiDoublons(c.groupes, m)}${ROLES.map((r) => nuancier(r, c[r], m)).join('\n')}</div>`;
}

function liste(objet, unite = '') {
  return Object.entries(objet ?? {}).map(([k, v]) => `<li><span>${esc(k)}${unite}</span> <span class="compte">${nombre(v, 0)}</span></li>`).join('');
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
<p class="specimen-typo" style="font-size:${taille}px">${esc(m.textes.lib('specimen'))} <span>${esc(couper(x.exemple ?? '', 48))}</span></p></li>`;
  });
  const echelle = t.echelle?.type
    ? `<p class="petit">${esc(m.textes.lib('echelle'))} : ${esc(t.echelle.type)}${t.echelle.ratio ? `, ${esc(m.textes.lib('ratio'))} ${nombre(t.echelle.ratio)}` : ''}</p>` : '';
  return `<div class="bloc-portrait">${titre(3, esc(m.textes.lib('typographie')))}
<div class="typo-grille"><ul class="echelle-typo">${lignes.join('\n')}</ul>
<aside class="typo-cote">${titre(4, esc(m.textes.lib('familles')))}<ul class="liste-compte">${liste(t.familles)}</ul>
${titre(4, esc(m.textes.lib('graisses')))}<ul class="liste-compte">${liste(t.graisses)}</ul>${echelle}</aside></div></div>`;
}

/** Règle graduée : une marque par valeur, grise sur la base, foncée et pointillée hors échelle. */
function regle(valeurs, base, m) {
  const max = Math.max(...valeurs.map((v) => v.px), 16);
  const largeur = 1000;
  const x = (px) => Math.round(20 + (px / max) * (largeur - 40));
  const plusFrequente = Math.max(...valeurs.map((v) => v.occurrences ?? 1), 1);
  const marques = valeurs.map((v) => {
    const h = 14 + Math.round(36 * Math.sqrt((v.occurrences ?? 1) / plusFrequente));
    const classe = v.horsEchelle ? 'hors' : 'base';
    return `<line class="${classe}" x1="${x(v.px)}" x2="${x(v.px)}" y1="${60 - h}" y2="60"/>${v.horsEchelle ? `<circle class="hors" cx="${x(v.px)}" cy="${54 - h}" r="4"/>` : ''}`;
  }).join('');
  const graduations = base ? Array.from({ length: Math.floor(max / base) + 1 }, (_, i) => `<line class="grad" x1="${x(i * base)}" x2="${x(i * base)}" y1="60" y2="66"/><text x="${x(i * base)}" y="80">${i * base}</text>`).join('') : '';
  return `<svg class="regle" viewBox="0 0 ${largeur} 86" role="img" aria-label="${esc(m.textes.lib('espacements'))}" preserveAspectRatio="none">
<line class="axe" x1="20" x2="${largeur - 20}" y1="60" y2="60"/>${graduations}${marques}</svg>`;
}

function espacements(portrait, m) {
  const e = portrait.espacements;
  const valeurs = (e?.valeurs ?? []).filter((v) => typeof v.px === 'number').sort((a, b) => a.px - b.px);
  if (!valeurs.length) return '';
  const items = valeurs.map((v) => `<li class="${v.horsEchelle ? 'hors' : ''}"><strong>${nombre(v.px)} px</strong> <span class="compte">${nombre(v.occurrences ?? 0, 0)}</span>${v.horsEchelle ? ` <span class="tag tag-hors">${esc(m.textes.lib('horsEchelle'))}</span>` : ''}</li>`);
  const base = e.base ? `<p class="petit">${esc(m.textes.lib('base'))} : ${nombre(e.base)} px</p>` : '';
  return `<div class="bloc-portrait">${titre(3, esc(m.textes.lib('espacements')))}${base}
${regle(valeurs, e.base, m)}<ul class="liste-espacements">${items.join('')}</ul></div>`;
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
  return `<div class="bloc-portrait">${titre(3, esc(m.textes.lib('rayonsOmbres')))}
<div class="deux-colonnes">${r ? `<div>${titre(4, esc(m.textes.lib('rayons')))}<ul class="formes">${r}</ul></div>` : ''}
${o ? `<div>${titre(4, esc(m.textes.lib('ombres')))}<ul class="formes">${o}</ul></div>` : ''}</div></div>`;
}

/** Contenu de la section « Le portrait ». */
export function rendrePortrait(m, img) {
  if (!m.portrait) return paragraphe(m.textes.t('avertissements.fichierManquant', { fichier: 'web/portrait.json' }), 'encart');
  return [
    paragraphe(m.textes.t('encarts.portrait'), 'chapeau'),
    couleurs(m.portrait, m), typographie(m.portrait, m), espacements(m.portrait, m),
    rayonsOmbres(m.portrait, m), rendreSpecimens(m, img),
  ].join('\n');
}
