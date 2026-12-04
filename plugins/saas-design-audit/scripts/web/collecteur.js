// saas-design-audit : collecteur, injecté dans le monde isolé « sda » (la page ne le voit pas et ne peut pas
// fausser ses fonctions). Lecture seule du DOM rendu : aucun clic, aucune saisie, aucun envoi.
// Partie 1 : outils, couleurs, visibilité, styles, contrastes, textes, composants.
(() => {
  if (globalThis.__sda) return;
  const O = {};
  globalThis.__sdaOutils = O;
  const ID_PREP = 'sda-preparation';

  // ---------- outils ----------
  O.fnv = (texte) => {
    let h = 0x811c9dc5;
    for (let i = 0; i < texte.length; i += 1) {
      h ^= texte.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  };
  O.arrondir = (n, d = 2) => {
    const f = 10 ** d;
    const r = Math.round((n + Number.EPSILON) * f) / f;
    return Object.is(r, -0) ? 0 : r;
  };
  O.normaliser = (t) => String(t ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
  const MOIS = 'janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre'
    + '|january|february|march|april|june|july|august|september|october|november|december'
    + '|janv|févr|avr|juil|sept|oct|nov|déc|jan|feb|mar|apr|jun|jul|aug|sep|dec';
  const RE_DATE_MOIS = new RegExp(`\\d{1,2}(?:er)?\\s+(?:${MOIS})\\.?(?:\\s+\\d{4})?`, 'giu');
  /** Masque dates, heures et nombres : les données vivantes ne changent pas les empreintes. */
  O.masquer = (t) => O.normaliser(t)
    .replace(RE_DATE_MOIS, '#date')
    .replace(/\d{4}-\d{2}-\d{2}(?:[T ][\d:.]+Z?)?/g, '#date')
    .replace(/\b\d{1,2}[/.]\d{1,2}[/.]\d{2,4}\b/g, '#date')
    .replace(/\b\d{1,2}(?::|h)\d{2}(?::\d{2})?\b/g, '#heure')
    .replace(/\d+(?:[.,   ]\d{3})*(?:[.,]\d+)?/g, '#');
  O.couper = (t, n = 80) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

  // ---------- champs de saisie : leur valeur n'est jamais relevée ----------
  const TYPES_BOUTON = new Set(['submit', 'button', 'reset', 'image']);
  const SAISIES = 'textarea, select';
  /** Champ de saisie (input hors boutons, textarea, select) : seuls son placeholder et son libellé sont relevés. */
  O.estSaisie = (el) => el.localName === 'textarea' || el.localName === 'select'
    || (el.localName === 'input' && !TYPES_BOUTON.has((el.getAttribute('type') || 'text').toLowerCase()));
  /** Texte des nœuds texte d'un élément, hors contenu des champs de saisie (textarea, options d'un select). */
  O.textesHorsSaisie = (el) => {
    if (O.estSaisie(el)) return '';
    let t = '';
    const filtre = { acceptNode: (n) => (n.parentElement && n.parentElement.closest(SAISIES) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) };
    const marcheur = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, filtre);
    for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) t += n.textContent;
    return t;
  };
  /**
   * Texte rendu d'un élément sans aucune valeur de champ : placeholder pour un champ, libellé d'un bouton input,
   * texte rendu sinon, d'où sont retirés le contenu d'un textarea et les options d'un select.
   */
  O.texteSur = (el) => {
    if (O.estSaisie(el)) return el.getAttribute('placeholder') || '';
    if (el.localName === 'input') return el.getAttribute('value') || el.value || '';
    const champs = el.querySelectorAll ? [...el.querySelectorAll(SAISIES)] : [];
    const rendu = el.innerText || el.textContent || '';
    if (!champs.length) return rendu;
    const net = champs.reduce((t, c) => {
      const v = c.localName === 'select' ? c.innerText : c.textContent;
      return v ? t.replace(v, ' ') : t;
    }, rendu);
    return net.trim() ? net : O.textesHorsSaisie(el);
  };
  O.parent = (el) => el.parentElement || (el.getRootNode && el.getRootNode().host) || null;
  O.px = (v) => O.arrondir(Number.parseFloat(v) || 0);

  // ---------- couleurs ----------
  const toile = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  const cacheCouleurs = new Map();
  function lireParToile(texte) {
    toile.clearRect(0, 0, 1, 1);
    toile.fillStyle = 'rgba(1, 2, 3, 0)';
    toile.fillStyle = texte;
    if (toile.fillStyle === 'rgba(1, 2, 3, 0)') return null;
    toile.fillRect(0, 0, 1, 1);
    const d = toile.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3] / 255];
  }
  /** Couleur calculée vers [r, g, b, a] ; null si illisible. */
  O.couleur = (texte) => {
    if (!texte || texte === 'transparent') return [0, 0, 0, 0];
    if (cacheCouleurs.has(texte)) return cacheCouleurs.get(texte);
    const m = /^rgba?\(([^)]+)\)$/.exec(texte);
    let c = null;
    if (m) {
      const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number.parseFloat);
      c = [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
    } else {
      c = lireParToile(texte);
    }
    cacheCouleurs.set(texte, c);
    return c;
  };
  /** Composition « source par-dessus fond », alpha non prémultiplié. */
  O.sur = (s, f) => {
    const a = s[3] + f[3] * (1 - s[3]);
    if (a === 0) return [0, 0, 0, 0];
    const k = (i) => (s[i] * s[3] + f[i] * f[3] * (1 - s[3])) / a;
    return [k(0), k(1), k(2), a];
  };
  O.hex = (c) => c.slice(0, 3).map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
    .join('').toUpperCase();
  const BLANC = [255, 255, 255, 1];

  /** Fond effectif simple (sans raison), mémorisé : sert aux histogrammes. */
  const memoFond = new Map();
  O.fondSous = (el) => {
    if (!el) return BLANC;
    if (memoFond.has(el)) return memoFond.get(el);
    const propre = O.couleur(getComputedStyle(el).backgroundColor) || [0, 0, 0, 0];
    const f = O.sur(propre, O.fondSous(O.parent(el)));
    memoFond.set(el, f);
    return f;
  };

  // ---------- visibilité ----------
  O.visible = (el) => {
    if (!el.checkVisibility || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  /** Masqué visuellement (sr-only, clip, 1 px) mais lu par les aides techniques. */
  O.masqueVisuellement = (el) => {
    for (let a = el, n = 0; a && n < 12; a = O.parent(a), n += 1) {
      const cs = getComputedStyle(a);
      if (cs.clip === 'rect(0px, 0px, 0px, 0px)' || /inset\(50%\)/.test(cs.clipPath)) return true;
      const r = a.getBoundingClientRect();
      if (r.width <= 1 && r.height <= 1 && cs.overflow === 'hidden') return true;
    }
    return false;
  };
  O.rectDoc = (r) => [Math.round(r.left + scrollX), Math.round(r.top + scrollY), Math.round(r.width), Math.round(r.height)];

  // ---------- parcours et identifiants ----------
  /** Parcours en préordre, shadow roots ouverts compris. */
  O.parcourir = (racine) => {
    const liste = [];
    const pile = [racine];
    while (pile.length) {
      const n = pile.pop();
      if (n.id === ID_PREP) continue;
      liste.push(n);
      const enfants = [...(n.shadowRoot ? n.shadowRoot.children : []), ...n.children];
      for (let i = enfants.length - 1; i >= 0; i -= 1) pile.push(enfants[i]);
    }
    return liste;
  };
  O.preparerIndex = () => {
    O.tous = O.parcourir(document.documentElement);
    O.index = new Map(O.tous.map((el, i) => [el, i]));
    O.cites = new Set();
    memoFond.clear();
  };
  O.ref = (el) => {
    O.cites.add(el);
    return `e${O.index.get(el)}`;
  };
  const ID_GENERE = /\d{3,}|:|^[a-f0-9]{6,}$|^(?:ember|react|radix|headlessui|mui|rc-|downshift)/i;
  O.selecteur = (el) => {
    if (el.id && !ID_GENERE.test(el.id)) return `#${CSS.escape(el.id)}`;
    const tid = el.getAttribute('data-testid');
    if (tid) return `[data-testid="${tid}"]`;
    const morceaux = [];
    for (let n = el; n && n.nodeType === 1 && n !== document.documentElement; n = n.parentElement) {
      if (n !== el && n.id && !ID_GENERE.test(n.id)) {
        morceaux.unshift(`#${CSS.escape(n.id)}`);
        break;
      }
      const freres = n.parentElement ? [...n.parentElement.children].filter((c) => c.localName === n.localName) : [n];
      const morceau = freres.length > 1 ? `${n.localName}:nth-of-type(${freres.indexOf(n) + 1})` : n.localName;
      if ([morceau, ...morceaux].join('>').length > 120) break;
      morceaux.unshift(morceau);
    }
    return morceaux.join('>');
  };
  const ROLES_IMPLICITES = {
    button: 'button', nav: 'navigation', main: 'main', header: 'banner', footer: 'contentinfo', select: 'combobox',
    textarea: 'textbox', img: 'img', h1: 'heading', h2: 'heading', h3: 'heading', h4: 'heading', h5: 'heading',
    h6: 'heading', ul: 'list', ol: 'list', li: 'listitem', table: 'table', form: 'form', dialog: 'dialog', iframe: 'iframe',
  };
  O.role = (el) => {
    const explicite = el.getAttribute('role');
    if (explicite) return explicite.split(/\s+/)[0];
    if (el.localName === 'a') return el.hasAttribute('href') ? 'link' : 'generic';
    if (el.localName === 'input') {
      const t = (el.getAttribute('type') || 'text').toLowerCase();
      if (['checkbox', 'radio'].includes(t)) return t;
      if (['submit', 'button', 'reset', 'image'].includes(t)) return 'button';
      return t === 'search' ? 'searchbox' : 'textbox';
    }
    return ROLES_IMPLICITES[el.localName] || el.localName;
  };
  O.decrire = (el) => {
    const data = {};
    for (const at of [...el.attributes].filter((a) => a.name.startsWith('data-')).slice(0, 10)) {
      data[at.name] = O.couper(at.value, 60);
    }
    const r = el.getBoundingClientRect();
    return {
      e: `e${O.index.get(el)}`, r: O.role(el), sel: O.selecteur(el), rect: O.rectDoc(r),
      texte: O.couper(O.masquer(O.texteSur(el)), 80),
      a: { balise: el.localName, classes: O.couper(typeof el.className === 'string' ? O.normaliser(el.className) : '', 200), data },
    };
  };
  O.elementsCites = () => [...O.cites].sort((x, y) => O.index.get(x) - O.index.get(y));

  // ---------- textes ----------
  O.textesDirects = (el) => [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim() !== '');
  const INTERACTIFS = new Set(['a', 'button', 'label', 'summary', 'select', 'textarea', 'input', 'option']);
  /** Texte d'un bloc : ses nœuds texte et ceux de ses descendants en ligne. */
  O.texteEnLigne = (el) => {
    if (O.estSaisie(el)) return '';
    let t = '';
    for (const n of el.childNodes) {
      if (n.nodeType === 3) t += n.textContent;
      else if (n.nodeType === 1 && getComputedStyle(n).display.startsWith('inline') && !O.masqueVisuellement(n)) {
        t += n.localName === 'br' ? ' ' : O.texteEnLigne(n);
      } else if (n.nodeType === 1 && n.localName === 'br') t += ' ';
    }
    return t;
  };
  O.estBloc = (el) => {
    const d = getComputedStyle(el).display;
    return !d.startsWith('inline') || d === 'inline-block' || d === 'inline-flex' || INTERACTIFS.has(el.localName);
  };
  O.langue = (el) => (el.closest && el.closest('[lang]') ? el.closest('[lang]').getAttribute('lang') : null);

  // ---------- état, défilement, bandeaux ----------
  const api = {};
  globalThis.__sda = api;
  api.silenceDom = () => (globalThis.__sdaPrep ? performance.now() - globalThis.__sdaPrep.derniereMutation : 1e9);
  api.attendrePolices = async () => {
    await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 5000))]);
    await new Promise((r) => {
      setTimeout(r, 250);
      requestAnimationFrame(() => requestAnimationFrame(r));
    });
    return true;
  };
  api.figerAnimations = () => {
    let n = 0;
    for (const a of document.getAnimations()) {
      try { a.finish(); } catch { a.cancel(); }
      n += 1;
    }
    return n;
  };
  api.hauteurDoc = () => Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0);
  api.defilerA = (y) => {
    window.scrollTo(0, y);
    return api.hauteurDoc();
  };
  api.bandeau = (selecteurs) => {
    for (const [nom, sel] of selecteurs) {
      const el = [...document.querySelectorAll(sel)].find((x) => O.visible(x) && O.estFixe(x));
      if (el) return nom;
    }
    return null;
  };
  api.masquerBandeau = (selecteurs) => {
    const masques = [];
    for (const [nom, sel] of selecteurs) {
      for (const el of document.querySelectorAll(sel)) {
        if (!O.visible(el) || !O.estFixe(el)) continue;
        el.style.setProperty('display', 'none', 'important');
        masques.push(nom);
      }
    }
    return [...new Set(masques)];
  };
  O.estFixe = (el) => {
    for (let a = el, n = 0; a && n < 6; a = O.parent(a), n += 1) {
      const p = getComputedStyle(a).position;
      if (p === 'fixed' || p === 'sticky') return true;
    }
    return false;
  };
  /** Relevé brut des textes (non masqués), pour repérer les zones qui changent seules. */
  api.instantaneTextes = () => {
    O.preparerIndex();
    const releve = {};
    for (const el of O.tous) {
      if (O.textesDirects(el).length === 0 || !O.visible(el)) continue;
      releve[O.index.get(el)] = O.normaliser(O.texteEnLigne(el));
    }
    return releve;
  };
  /** Rend la couleur des textes transparente (capture sans texte), ou la rétablit. */
  api.texteTransparent = (actif) => {
    const id = 'sda-sans-texte';
    const ancien = document.getElementById(id);
    if (ancien) ancien.remove();
    if (!actif) return true;
    const s = document.createElement('style');
    s.id = id;
    s.textContent = '*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;'
      + 'text-shadow:none!important;text-decoration-color:transparent!important;caret-color:transparent!important}'
      + '::placeholder{color:transparent!important}';
    document.documentElement.appendChild(s);
    return true;
  };
  api.cite = (i) => O.tous[i];
  api.citesParIndice = (indices) => indices.map((i) => O.tous[i]);
  O.api = api;
})();
