// Andon : partie code (dev-code.md, sections 1.4, 3 et 5). Les 5 coûts en tête, la liste des fichiers
// dépliable, le niveau de confiance de chaque lien, et les alertes dans un encadré à part.
// Une alerte n'affiche jamais de valeur : ni extrait, ni valeur, seulement fichier, ligne, type, longueur.

import { comparerTexte, esc, nombre, sansAccent } from '../format.mjs';
import { remplir } from '../textes.mjs';
import {
  badgeConstat, badgeGravite, lienConstat, paragraphe, titre,
} from './commun.mjs';
import { rendreConstat } from './constat.mjs';
import { sansEcart } from './sections.mjs';

/** Fichiers distincts des preuves d'un coût, avec leurs lignes. */
function fichiersDe(constat) {
  const parFichier = new Map();
  for (const p of constat.preuves) {
    if (!p.fichier) continue;
    parFichier.set(p.fichier, [...(parFichier.get(p.fichier) ?? []), p.ligne].filter((l) => l !== undefined && l !== null));
  }
  return [...parFichier.entries()].sort(([a], [b]) => comparerTexte(a, b));
}

function listeFichiers(constat, m) {
  const fichiers = fichiersDe(constat);
  if (!fichiers.length) return '';
  const items = fichiers.map(([f, lignes]) => `<li><code>${esc(f)}</code>${lignes.length ? ` <span class="petit">${esc(m.textes.lib('ligne'))} ${lignes.map((l) => esc(l)).join(', ')}</span>` : ''}</li>`);
  const total = constat.preuvesTotal > constat.preuves.length ? ` / ${nombre(constat.preuvesTotal, 0)} ${esc(m.textes.lib('endroits'))}` : '';
  return `<details class="replie"><summary>${esc(m.textes.lib('fichiers'))} (${nombre(fichiers.length, 0)}${total})</summary><ul class="liste-simple">${items.join('')}</ul></details>`;
}

function chiffresCout(valeur, m) {
  if (!valeur || typeof valeur !== 'object') return '';
  const topologie = valeur.topologie ? `<div><dt>${esc(m.textes.lib('topologie'))}</dt><dd>${esc(m.textes.voc('topologies', sansAccent(valeur.topologie)))}</dd></div>` : '';
  const tous = typeof valeur.tousFichiers === 'number' ? `<div><dt>${esc(m.textes.lib('tousFichiers'))}</dt><dd>${nombre(valeur.tousFichiers, 0)}</dd></div>` : '';
  const atteints = typeof valeur.fichiers === 'number' ? `<div><dt>${esc(m.textes.lib('fichiersAtteints'))}</dt><dd>${nombre(valeur.fichiers, 0)}</dd></div>` : '';
  return `<dl class="chiffres-cout">${atteints}${tous}${topologie}</dl>`;
}

/** Carte d'un coût : phrase du référentiel, « avec un token unique », chiffres, fichiers. */
function carteCout(c, m) {
  const unique = c.statut === 'ecart' ? paragraphe(m.textes.t('encarts.tokenUnique'), 'token-unique') : '';
  return `<li class="cout" id="${lienConstat(c).slice(1)}" data-gravite="${esc(c.gravite ?? c.statut)}" data-domaine="code">
<div class="etiquettes">${badgeConstat(c, m.textes)}</div>
${titre(4, esc(c.titre))}
${c.valeurTexte ? `<p class="valeur">${esc(c.valeurTexte)}</p>` : ''}${unique}
${chiffresCout(c.valeur, m)}${listeFichiers(c, m)}
<p class="identifiant">${esc(m.textes.lib('identifiant'))} <code>${esc(c.id)}</code></p></li>`;
}

/** Tableau des liens vers le code, avec le niveau de confiance de chacun. */
function tableauLiens(m) {
  if (!m.listeLiens.length) return '';
  const titres = new Map(m.constats.map((c) => [c.id, c]));
  const lignes = [...m.listeLiens].sort((a, b) => comparerTexte(a.constat, b.constat) || (a.exemple ?? 0) - (b.exemple ?? 0)).map((l) => {
    const constat = titres.get(l.constat);
    const nom = constat ? `<a href="${lienConstat(constat)}">${esc(constat.titre)}</a>` : `<code>${esc(l.constat)}</code>`;
    const sites = (l.sites ?? []).map((s) => `<code>${esc(s.fichier)}${s.ligne ? `:${esc(s.ligne)}` : ''}</code>`).join('<br>');
    return `<tr><td>${nom}</td><td>${nombre(l.exemple ?? 0, 0)}</td><td><span class="niveau n-${esc(l.niveau)}">${esc(m.textes.voc('liens', l.niveau))}</span></td><td>${sites || esc(m.textes.t('encarts.causeNonRetrouvee') ?? '')}</td></tr>`;
  });
  const legende = ['certain', 'probable', 'candidat'].map((n) => {
    const texte = m.textes.t(`encarts.liens.${n}`);
    return texte ? `<li><span class="niveau n-${n}">${esc(m.textes.voc('liens', n))}</span> ${esc(texte)}</li>` : '';
  }).join('');
  return `${titre(3, esc(m.textes.lib('liens')))}${legende ? `<ul class="legende-liens">${legende}</ul>` : ''}
<div class="tableau-defilant"><table><thead><tr><th scope="col">${esc(m.textes.lib('constat'))}</th><th scope="col">${esc(m.textes.lib('exemple'))}</th><th scope="col">${esc(m.textes.lib('niveau'))}</th><th scope="col">${esc(m.textes.lib('sites'))}</th></tr></thead>
<tbody>${lignes.join('\n')}</tbody></table></div>`;
}

/** Une alerte : texte fixe du référentiel, rempli avec fichier, ligne, type et longueur seulement. */
function alerte(c, m) {
  const regle = c.lecteur ?? {};
  const lignes = c.preuves.map((p) => {
    const contexte = { fichier: p.fichier ?? '', ligne: p.ligne ?? '', type: p.type ?? '', longueur: p.longueur ?? '' };
    const texte = remplir(regle.valeur, contexte) ?? `${p.fichier ?? ''}${p.ligne ? `:${p.ligne}` : ''}`;
    return `<li>${esc(texte)}</li>`;
  });
  return `<div class="alerte">${badgeGravite(c.gravite, m.textes)}${titre(4, esc(c.titre))}
<ul class="liste-simple">${lignes.join('')}</ul>${paragraphe(c.queFaire)}<p class="identifiant">${esc(m.textes.lib('identifiant'))} <code>${esc(c.id)}</code></p></div>`;
}

function encadreAlertes(m) {
  if (!m.alertes.length) return '';
  return `<aside class="encadre-alertes" aria-labelledby="alertes-titre">
${titre(3, esc(m.textes.lib('alertes')), 'id="alertes-titre"')}${paragraphe(m.textes.t('encarts.alertes'))}
${m.alertes.map((c) => alerte(c, m)).join('\n')}</aside>`;
}

/** Contenu de la section « Le code » ; null si le mode code n'a pas tourné. */
export function rendreCode(m, img) {
  if (!m.code && !m.alertes.length) return null;
  const code = m.code ?? { couts: [], autres: [], sansEcart: [] };
  const couts = code.couts.length
    ? `${titre(3, esc(m.textes.lib('couts')))}${paragraphe(m.textes.t('avertissements.couts'), 'petit')}<ul class="couts">${code.couts.map((c) => carteCout(c, m)).join('\n')}</ul>` : '';
  const autres = code.autres.length
    ? `${titre(3, esc(m.textes.lib('autresCode')))}${code.autres.map((c) => rendreConstat(c, m, img, 4)).join('\n')}` : '';
  return `${couts}${autres}${sansEcart(code.sansEcart, m)}${tableauLiens(m)}${encadreAlertes(m)}`;
}
