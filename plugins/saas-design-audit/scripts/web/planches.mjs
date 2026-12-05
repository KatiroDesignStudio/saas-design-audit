// saas-design-audit : planches composées dans un onglet vierge de Chrome (Page.setDocumentContent), puis capturées
// en WebP : Chrome sert de moteur d'image. Deux sortes : spécimens de composants, premier écran flou à cadres numérotés.
// Aucune page auditée n'est ouverte ici ; profil temporaire supprimé à la fin.

import { esc } from '../lib/commun.mjs';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { decoderPng, encoderPng, recadrer } from './images.mjs';
import { supprimerDossierChrome } from './chrome.mjs';
import { ouvrirNavigateur } from './navigation.mjs';

const LARGEUR_PLANCHE = 1200;
const HAUTEUR_MAX = 1600;
const dataUrl = (tampon) => `data:image/png;base64,${tampon.toString('base64')}`;

const STYLE = '*{box-sizing:border-box}body{margin:0;padding:24px;font:14px/20px Helvetica,Arial,sans-serif;color:#1A1A1A;background:#FFFFFF}'
  + 'h1{font-size:18px;margin:0 0 16px}.rangee{display:flex;flex-wrap:wrap;gap:24px;align-items:flex-end}'
  + '.case{display:flex;flex-direction:column;gap:8px;max-width:360px}.case img{display:block;border:1px dashed #9CA3AF}'
  + '.titre{font-weight:700}.ecart{color:#B91C1C}';

/** HTML d'une planche de spécimens : extraits à l'échelle 1:1, la référence d'abord, étiquette de chaque classe (celle du contexte des candidats) et écarts écrits dessous. */
export function htmlSpecimens(dossierWeb, spec) {
  const cases = spec.cases.filter((c) => existsSync(join(dossierWeb, c.image))).map((c) => {
    const img = dataUrl(readFileSync(join(dossierWeb, c.image)));
    const lignes = c.lignes.map((l, j) => `<div class="${j > 0 ? 'ecart' : ''}">${esc(l)}</div>`).join('');
    return `<div class="case"><img src="${img}" alt=""><div class="titre">${esc(c.titre)}</div>${lignes}</div>`;
  });
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${STYLE}</style></head><body><h1>${esc(spec.titre)}</h1><div class="rangee">${cases.join('')}</div></body></html>`;
}

const ETIQUETTE = Object.freeze([32, 28]);
const intersecte = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

/**
 * Place l'étiquette (lettre ou chiffre) de chaque cadre : au-dessus, sinon dessous, à droite, à gauche, et en
 * dernier recours dans le coin du cadre. Une place doit tenir dans la fenêtre et ne toucher ni une étiquette déjà
 * posée ni un autre cadre. Renvoie [{lettre, rect, etiquette: [x, y, l, h]}] dans l'ordre reçu.
 */
export function placerEtiquettes(cadres, [largeur, hauteur]) {
  const [l, h] = ETIQUETTE;
  return cadres.reduce((poses, c) => {
    const [x, y, w, hh] = c.rect;
    const places = [[x, y - h], [x, y + hh], [x + w, y], [x - l, y]].map(([px, py]) => [px, py, l, h]);
    const libre = (r) => r[0] >= 0 && r[1] >= 0 && r[0] + l <= largeur && r[1] + h <= hauteur
      && !poses.some((p) => intersecte(p.etiquette, r)) && !cadres.some((o) => o !== c && intersecte(o.rect, r));
    const etiquette = places.find(libre) ?? [Math.max(0, x), Math.max(0, y), l, h];
    return [...poses, { ...c, etiquette }];
  }, []);
}

/** HTML du premier écran flouté, cadres numérotés posés par-dessus (jamais dans la page auditée). */
export function htmlRegard(dossierWeb, spec) {
  const brute = decoderPng(readFileSync(join(dossierWeb, spec.brute)));
  const [l, h] = spec.fenetre;
  const ecran = recadrer(brute, 0, 0, l, h);
  const poses = placerEtiquettes(spec.cadres, spec.fenetre);
  const cadres = poses.map(({ rect: [x, y, w, hh] }) => `<div style="position:absolute;box-sizing:border-box;left:${x}px;top:${y}px;width:${w}px;height:${hh}px;border:4px solid #E11D48"></div>`).join('');
  const etiquettes = poses.map(({ lettre, etiquette: [x, y, w, hh] }) => `<span style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${hh}px;`
    + `background:#E11D48;color:#FFFFFF;font:700 22px/28px Helvetica,Arial,sans-serif;text-align:center">${esc(lettre)}</span>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;overflow:hidden}</style></head><body>`
    + `<div style="position:relative;width:${l}px;height:${h}px;overflow:hidden"><img src="${dataUrl(encoderPng(ecran))}" style="display:block;filter:blur(${spec.flou}px)">${cadres}${etiquettes}</div></body></html>`;
}

async function rendre(onglet, html, largeur, hauteurMax, echelle) {
  await onglet.envoyer('Emulation.setDeviceMetricsOverride', { width: largeur, height: hauteurMax, deviceScaleFactor: 1, mobile: false });
  const { frameTree } = await onglet.envoyer('Page.getFrameTree');
  await onglet.envoyer('Page.setDocumentContent', { frameId: frameTree.frame.id, html });
  const r = await onglet.envoyer('Runtime.evaluate', {
    expression: 'Promise.all([...document.images].map((i) => i.decode().catch(() => null))).then(() => [document.documentElement.scrollWidth, Math.ceil(document.body.getBoundingClientRect().height)])',
    awaitPromise: true, returnByValue: true,
  });
  const [l, h] = r.result.value;
  const clip = { x: 0, y: 0, width: Math.min(l, largeur), height: Math.min(h, hauteurMax), scale: echelle };
  const { data } = await onglet.envoyer('Page.captureScreenshot', { format: 'webp', quality: 80, clip });
  return Buffer.from(data, 'base64');
}

async function ouvrirOngletVierge(navigateur) {
  const { cdp } = navigateur;
  const { targetId } = await cdp.envoyer('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.envoyer('Target.attachToTarget', { targetId, flatten: true });
  const envoyer = (m, p = {}) => cdp.envoyer(m, p, sessionId);
  await envoyer('Page.enable');
  return { envoyer };
}

/**
 * Produit les planches demandées. specs : [{chemin, titre, cases}] ou [{chemin, sorte:'regard', brute, fenetre, flou, cadres, largeur}].
 * Renvoie {faites, echecs}.
 */
export async function produirePlanches(dossier, specs) {
  const dossierWeb = join(dossier, 'web');
  const profil = mkdtempSync(join(tmpdir(), 'sda-planches-'));
  const echecs = [];
  let faites = 0;
  let navigateur = null;
  try {
    navigateur = await ouvrirNavigateur({ profil, horsLigne: true });
    const onglet = await ouvrirOngletVierge(navigateur);
    for (const spec of specs) {
      try {
        const regard = spec.sorte === 'regard';
        const html = regard ? htmlRegard(dossierWeb, spec) : htmlSpecimens(dossierWeb, spec);
        const largeur = regard ? spec.fenetre[0] : LARGEUR_PLANCHE;
        const image = await rendre(onglet, html, largeur, regard ? spec.fenetre[1] : HAUTEUR_MAX, regard ? spec.largeur / spec.fenetre[0] : 1);
        mkdirSync(dirname(join(dossierWeb, spec.chemin)), { recursive: true });
        writeFileSync(join(dossierWeb, spec.chemin), image);
        faites += 1;
      } catch (erreur) {
        echecs.push(`${spec.chemin} : ${erreur.message}`);
      }
    }
  } catch (erreur) {
    echecs.push(`navigateur : ${erreur.message}`);
  } finally {
    if (navigateur) await navigateur.fermer();
    await supprimerDossierChrome(profil).catch((erreur) => {
      process.stderr.write(`Profil temporaire des planches non supprimé (${profil}) : ${erreur.message}\n`);
    });
  }
  return { faites, echecs };
}
