// Andon : squelette de la page (lang="fr", lien d'évitement, sommaire, signature) et petit script
// en ligne pour les filtres. Sans JavaScript, la barre de filtres reste cachée et tout est lisible.

import { createHash } from 'node:crypto';
import { esc } from '../format.mjs';
import { STYLE } from './style.mjs';

/**
 * Script des filtres ; la hauteur de la barre devient la marge d'arrivée des constats, pour qu'un lien du plan d'action
 * ne les cache pas sous elle. Ouvre aussi les blocs repliés avant l'impression. Le libellé du compte est passé.
 */
function script(libelleCompte) {
  return `(function(){
var barre=document.getElementById('filtres');
if(barre){barre.hidden=false;var etat={gravite:'toutes',domaine:'tous'};
var marge=function(){document.documentElement.style.setProperty('--hauteur-filtres',(barre.offsetHeight+16)+'px');};
marge();window.addEventListener('resize',marge);
var compte=document.getElementById('filtres-compte');
var appliquer=function(){var n=0;document.querySelectorAll('article.constat').forEach(function(a){
var ok=(etat.gravite==='toutes'||(' '+a.dataset.gravite+' ').indexOf(' '+etat.gravite+' ')>=0)&&(etat.domaine==='tous'||a.dataset.domaine===etat.domaine);
a.hidden=!ok;if(ok){n++;}});compte.textContent=n+' '+${libelleCompte};};
barre.addEventListener('click',function(e){var b=e.target.closest('button[data-filtre]');if(!b){return;}
etat[b.dataset.filtre]=b.dataset.valeur;
barre.querySelectorAll('button[data-filtre="'+b.dataset.filtre+'"]').forEach(function(x){x.setAttribute('aria-pressed',String(x===b));});
appliquer();});appliquer();}
window.addEventListener('beforeprint',function(){document.querySelectorAll('details:not([open])').forEach(function(d){d.open=true;d.dataset.rouvrir='1';});});
window.addEventListener('afterprint',function(){document.querySelectorAll('details[data-rouvrir]').forEach(function(d){d.open=false;delete d.dataset.rouvrir;});});
})();`;
}

export const URL_KATIRO = 'https://www.katiro.studio/';
export const URL_PLUGIN = 'https://github.com/KatiroDesignStudio/saas-design-audit';

/** Encart sous le sommaire : l'outil qui a produit l'audit, avec ses liens. */
function outil(textes) {
  return `<p class="outil">${esc(textes.t('signature.outil') ?? '')}. <a href="${URL_PLUGIN}">${esc(textes.lib('lienGithub'))}</a> · <a href="${URL_KATIRO}">www.katiro.studio</a></p>`;
}

function sommaire(sections, textes) {
  const liens = sections.map((s) => `<li><a href="#${s.id}">${esc(s.libelle)}</a></li>`).join('');
  return `<div class="sommaire"><nav aria-labelledby="sommaire-titre"><h2 id="sommaire-titre">${esc(textes.lib('sommaire'))}</h2><ol>${liens}</ol>${outil(textes)}</nav></div>`;
}

/**
 * Politique de sécurité du contenu : rien ne se charge hors du fichier, images en data: seulement, styles en ligne,
 * et le seul script admis est celui de la page (empreinte sha256 calculée au rendu, donc stable).
 */
export function politiqueSecurite(scriptEnLigne) {
  const empreinte = createHash('sha256').update(scriptEnLigne, 'utf8').digest('base64');
  return [
    "default-src 'none'", 'img-src data:', "style-src 'unsafe-inline'", `script-src 'sha256-${empreinte}'`,
    "base-uri 'none'", "form-action 'none'",
  ].join('; ');
}

/**
 * Page complète. sections : [{id, libelle, html}] déjà rendues, dans l'ordre du rapport.
 * Aucune ressource externe : style et script en ligne, images en data:.
 */
export function rendrePage({ titreDocument, titreH1, meta, sections, textes, cleSignature = 'signature.rapport' }) {
  const libelleCompte = JSON.stringify(String(textes.lib('constatsAffiches'))).replace(/</g, '\\u003c');
  const code = script(libelleCompte);
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${esc(politiqueSecurite(code))}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="color-scheme" content="light">
<title>${esc(titreDocument)}</title>
<style>${STYLE}</style>
</head>
<body>
<a class="evitement" href="#contenu">${esc(textes.lib('allerContenu'))}</a>
<header class="entete"><div class="entete-interieur">
<p class="surtitre">saas-design-audit</p>
<h1>${esc(titreH1)}</h1>
${meta}
</div></header>
<div class="mise-en-page">
${sommaire(sections, textes)}
<main id="contenu" tabindex="-1">
${sections.map((s) => s.html).join('\n')}
</main>
</div>
<footer class="pied"><p>${esc(textes.t(cleSignature) ?? '')}. <a href="${URL_KATIRO}">www.katiro.studio</a></p></footer>
<script>${code}</script>
</body>
</html>
`;
}
