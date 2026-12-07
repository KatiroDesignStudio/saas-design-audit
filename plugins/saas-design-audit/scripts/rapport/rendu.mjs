// Andon : assemble les sections dans l'ordre de designer.md (section 3) et tient le budget d'images (D9).
// Le rendu est fait une première fois sans limite ; s'il dépasse 15 Mo ou 120 images, il est refait
// avec 5 exemples par constat, puis, si besoin, avec un arrêt net, et le rapport le dit.

import { esc } from './format.mjs';
import { BUDGET, creerImages } from './images.mjs';
import { rendreNonVerifie, rendreMethode } from './html/annexes.mjs';
import { rendreCode } from './html/code.mjs';
import { section } from './html/commun.mjs';
import { rendrePage } from './html/page.mjs';
import { rendrePortrait } from './html/portrait.mjs';
import { rendreAccessibilite, rendreDomaines, rendreEssentiel, rendrePlan } from './html/sections.mjs';

/** Sections du rapport, dans l'ordre ; la partie code n'apparaît que si elle existe. */
function sections(m, img, noteBudget, texteBudget) {
  const t = m.textes;
  const liste = [
    { id: 'essentiel', libelle: t.lib('essentiel'), rendre: () => rendreEssentiel(m, img, noteBudget) },
    { id: 'plan', libelle: t.lib('plan'), rendre: () => rendrePlan(m) },
    { id: 'inventaire', libelle: t.lib('portrait'), rendre: () => rendrePortrait(m, img) },
    { id: 'domaines', libelle: t.lib('parDomaine'), rendre: () => rendreDomaines(m, img) },
    { id: 'accessibilite', libelle: t.lib('accessibilite'), rendre: () => rendreAccessibilite(m, img) },
    { id: 'code', libelle: t.lib('code'), rendre: () => rendreCode(m, img) },
    { id: 'non-verifie', libelle: t.lib('nonVerifie'), rendre: () => rendreNonVerifie(m) },
    { id: 'methode', libelle: t.lib('methode'), rendre: () => rendreMethode(m, texteBudget) },
  ];
  const rendues = liste.map((s) => ({ ...s, contenu: s.rendre() })).filter((s) => s.contenu !== null);
  return rendues.map((s, i) => ({ id: s.id, libelle: s.libelle, html: section(s.id, i + 1, s.libelle, s.contenu) }));
}

/** Pied du rapport : l'équipe qui a produit cet audit (web seul, web et code, ou code seul). */
export function cleSignatureRapport(m) {
  const web = m.constats.some((c) => c.origine === 'web');
  if (!m.code) return 'signature.rapport';
  return web ? 'signature.rapportCode' : 'signature.rapportCodeSeul';
}

function rendreUneFois(m, dossierAudit, options) {
  const images = creerImages(dossierAudit, options);
  const texteBudget = options.limiteExemples !== Infinity ? m.textes.t('avertissements.budgetImages', { images: options.plafonds?.images ?? BUDGET.images }) : null;
  const noteBudget = texteBudget ? `<p class="encart">${esc(texteBudget)}</p>` : '';
  const meta = `<p class="meta"><time datetime="${esc(m.date)}">${esc(m.dateTexte)}</time>${m.perimetre ? `<span aria-hidden="true"> · </span>${esc(m.perimetre)}` : ''}</p>`;
  const titreH1 = m.textes.t('rapport.titre', { site: m.site.nom }) ?? m.site.nom;
  const html = rendrePage({ titreDocument: titreH1, titreH1, meta, sections: sections(m, images.img, noteBudget, texteBudget), textes: m.textes, cleSignature: cleSignatureRapport(m) });
  return { html, images: images.etat(), limite: options.limiteExemples !== Infinity };
}

/**
 * Rend le rapport complet en respectant le budget. budget : {images, octets, exemplesReduits}.
 * Renvoie {html, images: {emises, octets, omises, absentes}, limite}.
 */
export function rendreRapport(m, dossierAudit, budget = BUDGET) {
  const tient = (r) => r.images.emises <= budget.images && Buffer.byteLength(r.html) <= budget.octets;
  const libre = rendreUneFois(m, dossierAudit, { limiteExemples: Infinity });
  if (tient(libre)) return libre;
  const reduit = rendreUneFois(m, dossierAudit, { limiteExemples: budget.exemplesReduits });
  if (tient(reduit)) return reduit;
  const marge = Buffer.byteLength(reduit.html) - reduit.images.octets;
  const plafonds = { images: budget.images, octets: Math.max(0, budget.octets - marge - 4096) };
  return rendreUneFois(m, dossierAudit, { limiteExemples: budget.exemplesReduits, plafonds });
}
