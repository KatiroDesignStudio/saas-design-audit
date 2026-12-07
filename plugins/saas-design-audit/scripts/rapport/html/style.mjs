// Andon : feuille de style du rapport. Une seule police (pile system-ui), aucune ressource externe,
// couleurs de gravité contrastées (texte sur fond teinté, rapport de contraste supérieur à 6:1),
// forme et texte qui portent le sens avec la couleur, feuille d'impression pour un PDF propre.

const ECRAN = `
:root{--encre:#16171B;--texte:#2A2C31;--doux:#585B63;--filet:#E2E0DA;--papier:#F6F4EF;--fond:#FFFFFF;
--accent:#1D3A8A;--accent-clair:#E9EEFA;--g-bloquant:#9A1B1B;--g-bloquant-f:#FCEDED;--g-majeur:#8C4200;--g-majeur-f:#FDF0E2;
--g-mineur:#665000;--g-mineur-f:#FAF4D9;--g-conseil:#1E4E80;--g-conseil-f:#EAF2FB;--s-neutre:#44464D;
--police:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;
--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color-scheme:light}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-padding-top:4.5rem}
body{margin:0;font-family:var(--police);font-size:17px;line-height:1.6;color:var(--texte);background:var(--fond);font-feature-settings:"kern","tnum"}
img{max-width:100%;height:auto}
a{color:var(--accent);text-underline-offset:.18em;text-decoration-thickness:1px}
a:hover{text-decoration-thickness:2px}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px;border-radius:2px}
code{font-family:var(--mono);font-size:.84em;background:var(--papier);padding:.08em .35em;border-radius:4px;word-break:break-word}
h1,h2,h3,h4,h5,h6{color:var(--encre);line-height:1.2;margin:0 0 .6em;font-weight:700;letter-spacing:-.01em}
h1{font-size:clamp(2.1rem,4.2vw,3.3rem);letter-spacing:-.025em;max-width:22ch}
h2{font-size:clamp(1.7rem,2.6vw,2.2rem);letter-spacing:-.02em}
h3{font-size:1.35rem}h4{font-size:1.08rem}h5,h6{font-size:.95rem}
p{margin:0 0 1em;max-width:70ch}
.evitement{position:absolute;left:-999px;top:.5rem;background:var(--encre);color:#fff;padding:.6rem 1rem;z-index:10;border-radius:6px}
.evitement:focus{left:.5rem}
.entete{background:var(--papier);border-top:6px solid var(--accent);padding:3.5rem 1.5rem 3rem}
.entete-interieur,.mise-en-page{max-width:1240px;margin:0 auto}
.surtitre{font-size:.82rem;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--doux);margin-bottom:1.2rem}
.meta{font-size:1.1rem;color:var(--doux);margin:1rem 0 0}
.meta time{color:var(--encre);font-weight:600}
.mise-en-page{display:grid;grid-template-columns:minmax(0,1fr);gap:3rem;padding:0 1.5rem}
@media (min-width:1100px){.mise-en-page{grid-template-columns:200px minmax(0,1fr)}}
.sommaire{padding-top:3rem}
.sommaire nav{position:sticky;top:1.5rem}
.sommaire h2{font-size:.8rem;letter-spacing:.08em;text-transform:uppercase;color:var(--doux);margin-bottom:.8rem}
.sommaire ol{list-style:none;margin:0;padding:0;counter-reset:s}
.sommaire li{counter-increment:s;margin:.15rem 0}
.sommaire a{display:block;padding:.3rem 0;color:var(--texte);text-decoration:none;font-size:.92rem;line-height:1.35}
.sommaire a::before{content:counter(s,decimal-leading-zero);color:var(--doux);font-size:.78rem;margin-right:.6rem;font-variant-numeric:tabular-nums}
.sommaire a:hover{color:var(--accent);text-decoration:underline}
.sommaire .outil{margin:1.4rem 0 0;padding-top:1rem;border-top:1px solid var(--filet);font-size:.8rem;line-height:1.45;color:var(--doux)}
.sommaire .outil a{display:inline;padding:0;font-size:inherit;color:var(--accent);text-decoration:underline}
.sommaire .outil a::before{content:none}
main{min-width:0}
.section{padding:4.5rem 0 1rem;border-bottom:1px solid var(--filet)}
.section:last-child{border-bottom:0}
.numero{font-size:.85rem;font-weight:700;color:var(--accent);letter-spacing:.06em;margin:0 0 .4rem;font-variant-numeric:tabular-nums}
.chapeau{font-size:1.12rem;color:var(--doux);max-width:62ch}
.petit{font-size:.88rem;color:var(--doux)}
.etiquette,.sous-etiquette{font-size:.78rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--doux)}
.sous-etiquette{margin:1.6rem 0 .7rem}
.compte{color:var(--doux);font-weight:500;font-variant-numeric:tabular-nums}
.encart{background:var(--papier);border-left:4px solid var(--accent);padding:1.1rem 1.3rem;margin:1.5rem 0;border-radius:0 8px 8px 0}
.encart-sans-code{border-left-color:var(--g-mineur)}
.encart p:last-child{margin-bottom:0}
.encart-legal{font-size:.95rem}
.badge{display:inline-flex;align-items:center;gap:.45em;font-size:.8rem;font-weight:700;padding:.18em .62em;border-radius:5px;border:1px solid currentColor;line-height:1.4;white-space:nowrap}
.badge .forme{width:.62em;height:.62em;background:currentColor;flex:none}
.g-bloquant{color:var(--g-bloquant);background:var(--g-bloquant-f)}
.g-majeur{color:var(--g-majeur);background:var(--g-majeur-f)}.g-majeur .forme{transform:rotate(45deg) scale(.9)}
.g-mineur{color:var(--g-mineur);background:var(--g-mineur-f)}.g-mineur .forme{border-radius:50%}
.g-conseil{color:var(--g-conseil);background:var(--g-conseil-f)}.g-conseil .forme{border-radius:50%;background:transparent;border:2px solid currentColor}
[class*=" s-"].badge,[class^="s-"].badge{color:var(--s-neutre);background:#fff;border-style:dashed}
.badge[class*=" s-"] .forme{background:transparent;border:2px dashed currentColor;border-radius:2px}
.tag{display:inline-block;font-size:.8rem;padding:.18em .6em;border-radius:5px;background:var(--papier);color:#3A3C42;line-height:1.4}
.tag-discret{background:transparent;border:1px solid var(--filet);color:var(--doux)}
.tag-ref{background:var(--accent-clair);color:var(--accent)}
.tag-hors{background:#fff;border:1px dashed var(--g-bloquant);color:var(--g-bloquant)}
.tag-reference{background:var(--encre);color:#fff;margin-left:.4rem}
.etiquettes{display:flex;flex-wrap:wrap;gap:.45rem;align-items:center;margin-bottom:.9rem}
`;

const CONSTATS = `
.cartes{list-style:none;padding:0;margin:0 0 3rem;display:grid;gap:1.25rem;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}
.carte article{position:relative;height:100%;border:1px solid var(--filet);border-radius:12px;padding:1.4rem 1.4rem 1.2rem;background:#fff;display:flex;flex-direction:column}
.carte .rang{font-size:2.6rem;font-weight:800;line-height:1;color:var(--accent);margin:0 0 .8rem;font-variant-numeric:tabular-nums}
.carte h3{font-size:1.12rem;margin-bottom:1rem}
.carte h3 a{color:var(--encre);text-decoration:none}
.carte h3 a:hover{text-decoration:underline}
.carte-visuel{background:var(--papier);border-radius:8px;height:180px;display:flex;align-items:center;justify-content:center;overflow:hidden;margin-bottom:.9rem}
.carte-visuel img{max-height:180px;width:auto;object-fit:contain}
.carte .portee{font-size:.88rem;color:var(--doux);margin:auto 0 0}
.chiffres{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:1px;background:var(--filet);border:1px solid var(--filet);border-radius:12px;overflow:hidden;margin:0 0 1rem}
.chiffre{background:#fff;padding:1.1rem 1.2rem;display:flex;flex-direction:column-reverse;justify-content:flex-end;margin:0}
.chiffre dd{margin:0;font-size:2.2rem;font-weight:750;color:var(--encre);line-height:1.1;font-variant-numeric:tabular-nums}
.chiffre dt{font-size:.88rem;color:var(--doux)}
.chiffres-gravite .chiffre{border-top:4px solid var(--filet)}
.chiffres-gravite .g-bloquant{border-top-color:var(--g-bloquant);background:#fff}
.chiffres-gravite .g-majeur{border-top-color:var(--g-majeur);background:#fff}
.chiffres-gravite .g-mineur{border-top-color:var(--g-mineur);background:#fff}
.chiffres-gravite .g-conseil{border-top-color:var(--g-conseil);background:#fff}
.chiffres-gravite .s-a-verifier{border-top:4px dashed var(--s-neutre)}
.plan-liste{margin:2.5rem 0}
.liste-plan{margin:0;padding:0;list-style:none;counter-reset:p}
.liste-plan li{counter-increment:p;display:grid;grid-template-columns:2.6rem minmax(0,1fr);column-gap:1rem;padding:1rem 0;border-bottom:1px solid var(--filet)}
.liste-plan li::before{content:counter(p);grid-row:1 / span 4;font-size:1.5rem;font-weight:750;color:var(--accent);font-variant-numeric:tabular-nums}
.liste-plan .etiquettes{margin-bottom:.35rem}
.liste-plan a{font-weight:650;font-size:1.06rem;color:var(--encre)}
.liste-plan .portee{display:block;font-size:.88rem;color:var(--doux)}
.liste-plan .que-faire{margin:.4rem 0 0;max-width:70ch}
.conclusions{margin:0 0 1.5rem;padding:0;list-style:none;display:grid;gap:.6rem}
.conclusion{padding:.8rem 1rem;border-left:4px solid var(--filet);background:var(--papier)}
.conclusion.c-ecart{border-left-color:var(--accent)}
.conclusion p{margin:.3rem 0 0}
.badge.s-en-ordre{color:#2F6B3A;border-style:solid}
.badge.s-en-ordre .forme{background:currentColor;border:none;border-radius:50%}
.liste-premiers{margin:0;padding:0;list-style:none;counter-reset:p}
.liste-premiers li{counter-increment:p;display:grid;grid-template-columns:2.6rem minmax(0,1fr);column-gap:1rem;padding:1rem 0;border-bottom:1px solid var(--filet)}
.liste-premiers li::before{content:counter(p);grid-row:1 / span 3;font-size:1.5rem;font-weight:750;color:var(--accent);font-variant-numeric:tabular-nums}
.liste-premiers .etiquettes{margin-bottom:.35rem}
.liste-premiers a{font-weight:650;font-size:1.06rem;color:var(--encre)}
.liste-premiers .portee{font-size:.88rem;color:var(--doux)}
.domaine{margin-top:3rem}
.domaine>h3{font-size:1.5rem;padding-bottom:.6rem;border-bottom:2px solid var(--encre)}
.constat{padding:2.2rem 0;border-bottom:1px solid var(--filet);scroll-margin-top:var(--hauteur-filtres,0px)}
.constat h3,.constat h4{font-size:1.32rem;max-width:40ch}
.constat-a-verifier{border-left:3px dashed var(--s-neutre);padding-left:1.2rem}
.preuve{margin:1.2rem 0 1.4rem;max-width:640px}
.preuve-image{display:block;border:1px solid var(--filet);border-radius:8px;max-width:600px;background:var(--papier)}
.preuve figcaption{margin-top:.7rem;display:flex;flex-direction:column;gap:.2rem}
.preuve .valeur{font-size:1.1rem;color:var(--encre)}
.seuils{font-size:.86rem;color:var(--doux)}
.explication{display:grid;gap:1.5rem;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));margin:1.2rem 0;max-width:880px}
.explication h4,.explication h5{font-size:.78rem;letter-spacing:.06em;text-transform:uppercase;color:var(--doux);margin-bottom:.35rem}
.explication p{margin:0}
.bloc-exemples{margin-top:1.4rem}
.bloc-exemples>h4,.bloc-exemples>h5{font-size:.78rem;letter-spacing:.06em;text-transform:uppercase;color:var(--doux)}
.exemples{list-style:none;margin:0;padding:0}
.exemple{display:flex;gap:1rem;align-items:flex-start;padding:.7rem 0;border-top:1px solid var(--filet)}
.vignette{width:auto;max-width:180px;max-height:110px;object-fit:contain;border:1px solid var(--filet);border-radius:6px;background:var(--papier);flex:none}
.exemple-texte{flex:1;display:flex;flex-direction:column;gap:.2rem;min-width:0;font-size:.92rem}
.exemple-texte .badge{align-self:flex-start}
.taille-meta .tag{align-self:flex-start}
.lieu{font-weight:600;color:var(--encre)}
.selecteur,.extrait{align-self:flex-start;font-size:.78rem;color:var(--doux)}
.origine{margin:.2rem 0 0;font-size:.85rem}
.niveau{display:inline-block;font-size:.74rem;font-weight:700;padding:.05em .5em;border-radius:4px;border:1px solid currentColor}
.n-certain{color:#1E5B2E}.n-probable{color:var(--g-conseil)}.n-candidat{color:var(--s-neutre);border-style:dashed}
.desaccord{font-size:.85rem;color:var(--s-neutre)}
.explication-a-verifier{font-size:.9rem;color:var(--doux)}
.replie{margin:.8rem 0}
.replie summary{cursor:pointer;font-weight:600;color:var(--accent);padding:.3rem 0}
.pied-constat{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.5rem 2rem;margin-top:1.2rem;font-size:.84rem;color:var(--doux)}
.pied-constat p{margin:0}
.identifiant code{font-size:.78rem}
.filtres{position:sticky;top:0;z-index:5;background:#fff;border-bottom:1px solid var(--filet);padding:.8rem 0;margin-bottom:1rem;display:flex;flex-wrap:wrap;gap:.6rem 2rem;align-items:center}
.groupe-filtre{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center}
.groupe-filtre .etiquette{margin-right:.3rem}
.filtres button{font:inherit;font-size:.82rem;padding:.25rem .75rem;border-radius:999px;border:1px solid #BDBBB4;background:#fff;color:var(--texte);cursor:pointer}
.filtres button[aria-pressed="true"]{background:var(--encre);border-color:var(--encre);color:#fff}
.filtres-compte{margin:0;font-size:.84rem;color:var(--doux)}.filtres[hidden]{display:none}
.liste-simple{margin:.4rem 0 1rem;padding-left:1.2rem}
.liste-simple li{margin:.25rem 0}
`;

const PORTRAIT = `
.bloc-portrait{margin:3rem 0}
.bloc-portrait>h3{font-size:1.5rem;padding-bottom:.6rem;border-bottom:2px solid var(--encre)}
.role{margin:1.8rem 0}
.nuancier{list-style:none;margin:0;padding:0;display:grid;gap:1rem;grid-template-columns:repeat(auto-fill,minmax(140px,1fr))}
.pastille-couleur{display:flex;flex-direction:column;gap:.3rem;font-size:.82rem}
.echantillon{display:block;height:56px;border-radius:8px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)}
.pastille-couleur code{background:none;padding:0;font-size:.82rem;color:var(--encre);font-weight:600}
.barre{display:block;height:4px;background:#ECEAE4;border-radius:2px;overflow:hidden}
.barre span{display:block;height:100%;background:#5D6068}
.usage{color:var(--doux);font-size:.8rem}
.paires{list-style:none;margin:0;padding:0;display:grid;gap:1rem;grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}
.paire{display:flex;gap:.9rem;align-items:center}
.duo{display:inline-flex;border-radius:8px;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12);flex:none}
.duo span{width:40px;height:56px}
.paire-texte{display:flex;flex-direction:column;font-size:.85rem}
.paire-texte code{background:none;padding:0;color:var(--encre);font-weight:600}
.de{font-weight:600}.phrase{color:var(--doux)}
.typo-grille{display:grid;gap:2rem;grid-template-columns:minmax(0,1fr)}
@media (min-width:900px){.typo-grille{grid-template-columns:minmax(0,1fr) 220px}}
.echelle-typo{list-style:none;margin:0;padding:0}
.taille{display:grid;grid-template-columns:150px minmax(0,1fr);gap:1.2rem;align-items:baseline;padding:.8rem 0;border-bottom:1px solid var(--filet)}
.taille-meta{display:flex;flex-direction:column;font-size:.8rem;color:var(--doux);gap:.15rem}
.taille-meta strong{font-size:.95rem;color:var(--encre)}
.taille.hors .taille-meta strong{color:var(--g-bloquant)}
.specimen-typo{margin:0;color:var(--encre);line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:none}
.specimen-typo span{color:var(--doux)}
.typo-cote h4{font-size:.78rem;letter-spacing:.06em;text-transform:uppercase;color:var(--doux);margin-top:1rem}
.liste-compte{list-style:none;margin:0;padding:0;font-size:.9rem}
.liste-compte li{display:flex;justify-content:space-between;padding:.25rem 0;border-bottom:1px solid var(--filet)}
.regle{width:100%;height:auto;max-width:900px;display:block;margin:1rem 0}
.regle .axe{stroke:#8D9098;stroke-width:1.5}.regle .grad{stroke:#8D9098;stroke-width:1}
.regle .base{stroke:#6E717A;stroke-width:4}.regle .hors{stroke:var(--g-bloquant);stroke-width:4;stroke-dasharray:4 3;fill:var(--g-bloquant)}
.regle circle.hors{stroke:none}
.regle text{font-size:13px;fill:var(--doux);text-anchor:middle;font-family:var(--police)}
.liste-espacements{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:.5rem}
.liste-espacements li{font-size:.84rem;padding:.2rem .6rem;border:1px solid var(--filet);border-radius:6px}
.liste-espacements li.hors{border:1px dashed var(--g-bloquant);color:var(--g-bloquant)}
.deux-colonnes{display:grid;gap:2rem;grid-template-columns:repeat(auto-fit,minmax(280px,1fr))}
.formes{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:1.4rem}
.formes li{display:flex;flex-direction:column;align-items:flex-start;gap:.35rem;font-size:.84rem}
.forme-rayon{width:64px;height:48px;border:2px solid var(--encre);background:var(--papier)}
.forme-ombre{width:96px;height:56px;border-radius:8px;background:#fff;margin:6px}
.formes code{font-size:.74rem}
.groupe-composant{margin:2rem 0 3rem}
.rangee{margin:1rem 0 1.8rem}
.planche{display:flex;flex-wrap:wrap;align-items:flex-start;gap:1.6rem 2.4rem;padding:1.6rem;background:var(--papier);border-radius:12px}
.specimen{margin:0;display:flex;flex-direction:column;gap:.7rem;max-width:280px}
.intro-composants{color:var(--doux);max-width:65ch}
.specimen-cadre{align-self:end;justify-self:start;display:flex;line-height:0}
.specimen-image{max-width:100%}
.a-fusionner .specimen-cadre{outline:2px dashed var(--g-mineur);outline-offset:6px;border-radius:4px}
.specimen figcaption{font-size:.82rem;display:flex;flex-direction:column;gap:.2rem}
.specimen-id code{background:#fff}
.differences{list-style:none;margin:0;padding:0}
.differences li{color:var(--g-majeur)}
.propriete{color:var(--doux)}
.specimen-absent{font-size:.8rem;color:var(--doux)}
`;

const CODE_ET_ANNEXES = `
.couts{list-style:none;margin:0 0 2rem;padding:0;display:grid;gap:1.2rem;grid-template-columns:repeat(auto-fit,minmax(280px,1fr))}
.cout{border:1px solid var(--filet);border-radius:12px;padding:1.3rem;background:#fff}
.cout h4{font-size:1.08rem}
.cout .valeur{font-size:1.2rem;font-weight:700;color:var(--encre);margin-bottom:.4rem}
.token-unique{color:var(--accent);font-weight:600}
.chiffres-cout{display:flex;flex-wrap:wrap;gap:.4rem 1.4rem;margin:.6rem 0;font-size:.84rem}
.chiffres-cout dt{color:var(--doux)}.chiffres-cout dd{margin:0;font-weight:700;color:var(--encre)}
.cout .identifiant{font-size:.78rem;color:var(--doux);margin:.6rem 0 0}
.legende-liens{list-style:none;padding:0;margin:0 0 1rem;font-size:.9rem}
.legende-liens li{margin:.3rem 0}
.tableau-defilant{overflow-x:auto;margin:1rem 0 2rem}
table{border-collapse:collapse;width:100%;font-size:.88rem}
th,td{text-align:left;vertical-align:top;padding:.55rem .7rem;border-bottom:1px solid var(--filet)}
thead th{font-size:.76rem;letter-spacing:.05em;text-transform:uppercase;color:var(--doux);border-bottom:2px solid var(--encre)}
td.url{word-break:break-all;color:var(--doux)}
tr.non-retenue{color:var(--doux)}
.encadre-alertes{margin:3rem 0 1rem;border:2px solid var(--g-bloquant);border-radius:12px;padding:1.5rem 1.6rem;background:#FFF8F8}
.encadre-alertes>h3{color:var(--g-bloquant)}
.alerte{border-top:1px solid #F0D5D5;padding-top:1rem;margin-top:1rem}
.alerte h4{margin-top:.6rem}
.groupe-annexe{margin:2rem 0}
.definitions{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:.8rem 2rem;margin:1rem 0 2rem}
.definitions dt{font-size:.78rem;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--doux)}
.definitions dd{margin:.15rem 0 0;word-break:break-word}
.encart-fiabilite{border-left-color:var(--encre)}
.pied{margin-top:4rem;border-top:1px solid var(--filet);background:var(--papier);padding:2rem 1.5rem;font-size:.9rem;color:var(--doux)}
.pied p{margin:0 auto;max-width:1240px}
`;

const IMPRESSION = `
@media print{
@page{margin:16mm 14mm}
body{font-size:10.5pt;line-height:1.5}
.sommaire,.filtres,.evitement{display:none!important}
.mise-en-page{display:block;padding:0}
.entete{padding:0 0 1.5rem;background:none;border-top:4px solid var(--accent)}
.section{padding:1.5rem 0 0;border:0;break-before:page}
#essentiel{break-before:auto}
.constat,.carte,.cout,.alerte,.specimen,.paire,.pastille-couleur,.taille,figure,tr{break-inside:avoid}
h2,h3,h4{break-after:avoid}
details>summary{list-style:none;color:var(--texte)}
details::details-content{content-visibility:visible;display:contents}
a{color:inherit;text-decoration:none}
.sources a::after{content:" (" attr(href) ")";font-size:.85em;color:var(--doux)}
.carte article,.cout,.chiffres{border-color:#BBB}
.chiffres{grid-template-columns:repeat(auto-fit,minmax(100px,1fr));break-inside:avoid}
.cartes{grid-template-columns:repeat(3,1fr)}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
[hidden].constat{display:block!important}
}
`;

/** Feuille de style complète, en ligne dans le rapport. */
export const STYLE = `${ECRAN}${CONSTATS}${PORTRAIT}${CODE_ET_ANNEXES}${IMPRESSION}`.replace(/\n/g, '');
