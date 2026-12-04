// saas-design-audit : collecteur, partie 2 (monde isolé « sda »).
// Histogrammes de styles, fond effectif et couleurs des textes pour le contraste, composants et leur signature.
// Le ratio de contraste et le verdict se calculent dans Node (collecte/contrastes.mjs), pas ici.
(() => {
  const O = globalThis.__sdaOutils;
  if (!O || O.styles) return;

  const ajouter = (h, cle) => { h[cle] = (h[cle] || 0) + 1; };
  /** Garde trois éléments d'exemple par valeur (preuves et extraits du portrait). */
  const exemple = (ex, cle, el) => {
    const liste = ex[cle] || (ex[cle] = []);
    if (liste.length < 3) liste.push(O.ref(el));
  };
  const premiereFamille = (f) => O.normaliser(String(f).split(',')[0].replace(/["']/g, ''));

  /** Ombre normalisée : « x y flou étendue RRGGBB alpha% », séparées par « , ». */
  O.ombre = (valeur) => {
    if (!valeur || valeur === 'none') return null;
    const parties = valeur.split(/,(?![^(]*\))/).map((p) => {
      const couleur = /(rgba?\([^)]+\)|#[0-9a-f]+|[a-z]+\([^)]+\))/i.exec(p);
      const c = couleur ? O.couleur(couleur[0]) : [0, 0, 0, 1];
      const nombres = p.replace(couleur ? couleur[0] : '', '').match(/-?[\d.]+px|-?[\d.]+/g) || [];
      const inset = /inset/.test(p) ? 'inset ' : '';
      return `${inset}${nombres.map((n) => O.px(n)).join(' ')} ${O.hex(c)} ${Math.round((c ? c[3] : 1) * 100)}%`;
    });
    return parties.join(', ');
  };

  /** Couleur de texte effective (fill-color si elle diffère). */
  O.couleurTexte = (cs) => O.couleur(cs.webkitTextFillColor && cs.webkitTextFillColor !== cs.color
    ? cs.webkitTextFillColor : cs.color) || [0, 0, 0, 1];

  function histogrammesElement(el, cs, h) {
    const fond = O.couleur(cs.backgroundColor);
    if (fond && fond[3] > 0) {
      const hex = O.hex(O.sur(fond, O.fondSous(O.parent(el))));
      ajouter(h.couleurs.fond, hex);
      exemple(h.exemples.fond, hex, el);
    }
    const bw = O.px(cs.borderTopWidth);
    if (bw > 0 && cs.borderTopStyle !== 'none') {
      const b = O.couleur(cs.borderTopColor);
      if (b && b[3] > 0) {
        const hex = O.hex(O.sur(b, O.fondSous(el)));
        ajouter(h.couleurs.bordure, hex);
        exemple(h.exemples.bordure, hex, el);
      }
    }
    for (const p of ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'marginTop', 'marginBottom', 'rowGap', 'columnGap']) {
      const v = O.px(cs[p]);
      if (Math.abs(v) > 0) {
        ajouter(h.espacements, String(v));
        exemple(h.exemples.espacements, String(v), el);
      }
    }
    const ml = O.px(cs.marginLeft);
    const mr = O.px(cs.marginRight);
    if (ml !== mr) for (const v of [ml, mr]) if (Math.abs(v) > 0) ajouter(h.espacements, String(v));
    const rayon = cs.borderTopLeftRadius;
    if (rayon && rayon !== '0px') {
      const cle = rayon.endsWith('%') ? rayon : String(O.px(rayon));
      ajouter(h.rayons, cle);
      exemple(h.exemples.rayons, cle, el);
    }
    const ombre = O.ombre(cs.boxShadow);
    if (ombre) {
      ajouter(h.ombres, ombre);
      exemple(h.exemples.ombres, ombre, el);
    }
  }

  function histogrammesTexte(el, cs, h) {
    const hex = O.hex(O.sur(O.couleurTexte(cs), O.fondSous(el)));
    ajouter(h.couleurs.texte, hex);
    exemple(h.exemples.texte, hex, el);
    ajouter(h.taillesTexte, String(O.px(cs.fontSize)));
    exemple(h.exemples.taillesTexte, String(O.px(cs.fontSize)), el);
    ajouter(h.graisses, String(cs.fontWeight));
    ajouter(h.familles, premiereFamille(cs.fontFamily));
    ajouter(h.interlignes, cs.lineHeight === 'normal' ? 'normal' : String(O.px(cs.lineHeight)));
  }

  /** Histogrammes de la vue : couleurs par rôle, tailles, graisses, familles, interlignes, espacements, rayons, ombres. */
  O.styles = (elementsVisibles) => {
    const h = {
      couleurs: { texte: {}, fond: {}, bordure: {} }, taillesTexte: {}, graisses: {}, familles: {}, interlignes: {},
      espacements: {}, rayons: {}, ombres: {},
      exemples: { texte: {}, fond: {}, bordure: {}, taillesTexte: {}, espacements: {}, rayons: {}, ombres: {} },
    };
    for (const el of elementsVisibles) {
      const cs = getComputedStyle(el);
      histogrammesElement(el, cs, h);
      if (O.textesDirects(el).length > 0 && !O.masqueVisuellement(el)) histogrammesTexte(el, cs, h);
    }
    return h;
  };

  // ---------- contraste : couleurs composées et raisons d'indétermination ----------
  function raisonEffet(cs) {
    if (cs.filter && cs.filter !== 'none') return 'filtre';
    if (cs.backdropFilter && cs.backdropFilter !== 'none') return 'filtre-arriere';
    if (cs.mixBlendMode && cs.mixBlendMode !== 'normal') return 'fusion';
    if ((cs.maskImage && cs.maskImage !== 'none') || (cs.webkitMaskImage && cs.webkitMaskImage !== 'none')) return 'masque';
    return null;
  }
  function raisonPropre(el, cs) {
    if (cs.backgroundClip === 'text' || cs.webkitBackgroundClip === 'text') return 'texte-decoupe';
    if (O.px(cs.webkitTextStrokeWidth) > 0) return 'contour';
    for (const pseudo of ['::before', '::after']) {
      const p = getComputedStyle(el, pseudo);
      if (!p.content || p.content === 'none' || p.content === 'normal') continue;
      const fond = O.couleur(p.backgroundColor);
      if ((fond && fond[3] > 0) || p.backgroundImage !== 'none') return 'pseudo-element';
    }
    return null;
  }
  function canevasIndetermine() {
    const schema = getComputedStyle(document.documentElement).colorScheme || 'normal';
    return /dark/.test(schema) && !/light/.test(schema);
  }

  /** Compose texte et fond de el jusqu'au canevas ; renvoie {texte, fond, raison}. */
  O.pileContraste = (el) => {
    const csEl = getComputedStyle(el);
    let t = O.couleurTexte(csEl);
    let f = [0, 0, 0, 0];
    let raison = raisonPropre(el, csEl);
    let opaque = false;
    for (let a = el; a; a = O.parent(a)) {
      const cs = a === el ? csEl : getComputedStyle(a);
      if (!opaque && cs.backgroundImage && cs.backgroundImage !== 'none') raison = raison || 'image-de-fond';
      raison = raison || raisonEffet(cs);
      const fond = O.couleur(cs.backgroundColor);
      if (!fond) raison = raison || 'couleur-illisible';
      t = O.sur(t, fond || [0, 0, 0, 0]);
      f = O.sur(f, fond || [0, 0, 0, 0]);
      if (f[3] >= 0.999) opaque = true;
      const op = Number.parseFloat(cs.opacity);
      if (op < 1) {
        t = [t[0], t[1], t[2], t[3] * op];
        f = [f[0], f[1], f[2], f[3] * op];
        opaque = false;
      }
    }
    if (canevasIndetermine()) raison = raison || 'canevas';
    return { texte: O.sur(t, [255, 255, 255, 1]), fond: O.sur(f, [255, 255, 255, 1]), raison };
  };

  /** Rectangle qui réunit les rectangles des nœuds texte directs. */
  O.rectTextes = (el) => {
    let x1 = Infinity; let y1 = Infinity; let x2 = -Infinity; let y2 = -Infinity;
    for (const n of O.textesDirects(el)) {
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) {
        if (r.width === 0 || r.height === 0) continue;
        x1 = Math.min(x1, r.left); y1 = Math.min(y1, r.top); x2 = Math.max(x2, r.right); y2 = Math.max(y2, r.bottom);
      }
    }
    return x1 === Infinity ? null : { left: x1, top: y1, width: x2 - x1, height: y2 - y1, right: x2, bottom: y2 };
  };

  const estDescendant = (x, el) => x === el || el.contains(x);
  const estAncetre = (x, el) => x !== el && x.contains(el);
  /** Recouvrement dans la fenêtre : un élément hors de la pile peint sur le texte ou sous lui. */
  O.recouvert = (el, r) => {
    if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) return null;
    const xs = [r.left + 1, r.left + r.width / 2, r.right - 1];
    const ys = [r.top + 1, r.top + r.height / 2, r.bottom - 1];
    for (const x of xs) {
      for (const y of ys) {
        for (const x2 of document.elementsFromPoint(x, y)) {
          if (estDescendant(x2, el)) continue;
          if (!estAncetre(x2, el)) return true;
          const fond = O.couleur(getComputedStyle(x2).backgroundColor);
          if (fond && fond[3] >= 0.999) break;
        }
      }
    }
    return false;
  };

  /** Entrée de contraste d'un élément porteur de texte direct. */
  O.contrasteDe = (el) => {
    const r = O.rectTextes(el);
    if (!r || r.width < 1 || r.height < 1) return null;
    const cs = getComputedStyle(el);
    const pile = O.pileContraste(el);
    const recouvert = O.recouvert(el, r);
    const desactive = Boolean(el.closest(':disabled, [aria-disabled="true"]'));
    return {
      e: O.ref(el), texte: O.hex(pile.texte), fond: O.hex(pile.fond), taille: O.px(cs.fontSize),
      graisse: Number.parseInt(cs.fontWeight, 10) || 400, raison: pile.raison || (recouvert ? 'recouvrement' : null),
      rect: O.rectDoc(r), desactive,
    };
  };

  // ---------- composants ----------
  O.typeComposant = (el) => {
    const role = el.getAttribute('role');
    const tag = el.localName;
    if (role === 'tab') return 'onglet';
    if (['switch', 'checkbox', 'radio'].includes(role)) return 'case';
    if (tag === 'input') {
      const t = (el.getAttribute('type') || 'text').toLowerCase();
      if (t === 'hidden') return null;
      if (['checkbox', 'radio'].includes(t)) return 'case';
      if (['submit', 'button', 'reset', 'image'].includes(t)) return 'bouton';
      return 'champ';
    }
    if (tag === 'select' || tag === 'textarea') return 'champ';
    if (tag === 'button' || role === 'button') return 'bouton';
    if (tag === 'a' && el.hasAttribute('href')) {
      const cs = getComputedStyle(el);
      const fond = O.couleur(cs.backgroundColor);
      const plein = fond && fond[3] > 0;
      const bordure = O.px(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none';
      if ((plein || bordure) && O.px(cs.paddingTop) >= 4) return 'lien-bouton';
    }
    return null;
  };
  /** Signature de structure : type et balises du sous-arbre (profondeur 3, svg sans ses enfants). */
  O.structure = (el, type) => {
    const morceaux = [type];
    const visiter = (n, p) => {
      morceaux.push(`${p}:${n.localName}${n.getAttribute('role') ? `[${n.getAttribute('role')}]` : ''}`);
      if (p >= 3 || n.localName === 'svg') return;
      for (const c of n.children) visiter(c, p + 1);
    };
    for (const c of el.children) visiter(c, 1);
    return O.fnv(morceaux.join('|'));
  };
  /** Vecteur de style d'un composant (px entiers, couleurs composées). */
  O.vecteur = (el) => {
    const cs = getComputedStyle(el);
    const fond = O.couleur(cs.backgroundColor) || [0, 0, 0, 0];
    const bw = Math.round(O.px(cs.borderTopWidth));
    const bord = bw > 0 && cs.borderTopStyle !== 'none' ? O.couleur(cs.borderTopColor) : null;
    const r = el.getBoundingClientRect();
    return {
      fs: Math.round(O.px(cs.fontSize)), fw: Number.parseInt(cs.fontWeight, 10) || 400, ff: premiereFamille(cs.fontFamily),
      lh: cs.lineHeight === 'normal' ? 'normal' : Math.round(O.px(cs.lineHeight)),
      c: O.hex(O.sur(O.couleurTexte(cs), O.fondSous(el))),
      bg: fond[3] > 0 ? O.hex(O.sur(fond, O.fondSous(O.parent(el)))) : null, bga: O.arrondir(fond[3], 2),
      bw: bord && bord[3] > 0 ? bw : 0, bc: bord && bord[3] > 0 ? O.hex(O.sur(bord, O.fondSous(el))) : null,
      rad: cs.borderTopLeftRadius.endsWith('%') ? cs.borderTopLeftRadius : Math.round(O.px(cs.borderTopLeftRadius)),
      pad: ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'].map((p) => Math.round(O.px(cs[p]))),
      sh: O.ombre(cs.boxShadow), h: Math.round(r.height), w: Math.round(r.width), tt: cs.textTransform,
    };
  };
  O.premiereFamille = premiereFamille;
})();
