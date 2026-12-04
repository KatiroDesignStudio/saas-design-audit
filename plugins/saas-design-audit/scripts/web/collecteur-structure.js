// saas-design-audit : collecteur, partie 3 (monde isolé « sda »).
// Titres, champs, formulaires, liens, images, cadres, cibles, navigation, erreurs, états vides, icônes seules.
(() => {
  const O = globalThis.__sdaOutils;
  if (!O || O.titres) return;

  const visibles = () => O.tous.filter((el) => el.namespaceURI === 'http://www.w3.org/1999/xhtml' || el.localName === 'svg')
    .filter((el) => O.visible(el));
  O.visibles = visibles;
  const texteVisible = (el) => O.masquer(el.innerText ? O.texteSur(el) : '');
  const chemin = (href) => {
    try {
      const u = new URL(href, location.href);
      if (u.origin !== location.origin) return u.href.replace(/#.*$/, '');
      return `${u.pathname.replace(/\/$/, '') || '/'}${u.search}`;
    } catch { return String(href); }
  };
  O.chemin = chemin;
  const zone = (el) => {
    if (el.closest('nav, [role=navigation]')) return 'nav';
    if (el.closest('header, [role=banner]')) return 'entete';
    if (el.closest('footer, [role=contentinfo]')) return 'pied';
    if (el.closest('main, [role=main]')) return 'main';
    return 'autre';
  };
  O.zone = zone;

  // ---------- titres ----------
  O.titres = (liste) => liste.filter((el) => /^h[1-6]$/.test(el.localName) || el.getAttribute('role') === 'heading')
    .map((el) => {
      const cs = getComputedStyle(el);
      const niveau = /^h[1-6]$/.test(el.localName) ? Number(el.localName[1]) : Number(el.getAttribute('aria-level') || 2);
      return {
        e: O.ref(el), niveau, texte: O.couper(texteVisible(el) || O.masquer(O.textesHorsSaisie(el)), 120), taille: O.px(cs.fontSize),
        graisse: Number.parseInt(cs.fontWeight, 10) || 400, masque: O.masqueVisuellement(el),
      };
    });

  // ---------- noms et libellés ----------
  const parIds = (ids) => (ids || '').split(/\s+/).filter(Boolean).map((id) => document.getElementById(id)).filter(Boolean);
  /** Nom calculé maison (sans placeholder) : sert de contrôle à celui de Chrome. */
  O.nomMaison = (el) => {
    const lies = parIds(el.getAttribute('aria-labelledby'));
    if (lies.length) return O.normaliser(lies.map((x) => O.textesHorsSaisie(x)).join(' '));
    const aria = O.normaliser(el.getAttribute('aria-label'));
    if (aria) return aria;
    if (el.labels && el.labels.length) return O.normaliser([...el.labels].map((l) => O.textesHorsSaisie(l)).join(' '));
    if (el.localName === 'img' || (el.localName === 'input' && el.type === 'image')) return O.normaliser(el.getAttribute('alt'));
    if (['button', 'a', 'summary'].includes(el.localName) || /button|link|tab|menuitem/.test(el.getAttribute('role') || '')) {
      const contenu = O.normaliser(O.textesHorsSaisie(el)) || [...el.querySelectorAll('img[alt], svg title')].map((x) => x.getAttribute('alt') || x.textContent).join(' ');
      if (O.normaliser(contenu)) return O.normaliser(contenu);
    }
    if (el.localName === 'input' && ['submit', 'button', 'reset'].includes(el.type)) return O.normaliser(el.value);
    return O.normaliser(el.getAttribute('title'));
  };
  /** Libellé visible d'un champ : texte, rectangle, source. */
  O.libelleVisible = (el) => {
    const lies = parIds(el.getAttribute('aria-labelledby')).filter((x) => O.visible(x) && !O.masqueVisuellement(x));
    if (lies.length) return { texte: O.normaliser(lies.map((x) => O.texteSur(x)).join(' ')), rect: lies[0].getBoundingClientRect(), source: 'aria-labelledby' };
    const labels = [...(el.labels || [])].filter((l) => O.visible(l) && !O.masqueVisuellement(l));
    if (labels.length) {
      const texte = O.normaliser(labels.map((l) => O.texteSur(l)).join(' '));
      if (texte) return { texte, rect: labels[0].getBoundingClientRect(), source: 'label', englobant: labels[0].contains(el) };
    }
    return null;
  };

  // ---------- champs, formulaires, groupes ----------
  const TYPES_NON_CHAMP = new Set(['hidden', 'submit', 'button', 'reset', 'image']);
  const estChamp = (el) => (el.localName === 'input' && !TYPES_NON_CHAMP.has((el.type || 'text').toLowerCase()))
    || el.localName === 'select' || el.localName === 'textarea' || /^(textbox|combobox|searchbox)$/.test(el.getAttribute('role') || '');
  O.estChamp = estChamp;
  const MARQUE = /\*|obligatoire|requis|required/i;
  function positionLibelle(lib, r) {
    if (!lib) return 'aucun';
    if (lib.rect.bottom <= r.top + 2) return 'dessus';
    if (lib.rect.right <= r.left + 2) return 'gauche';
    return lib.rect.left >= r.right - 2 ? 'droite' : 'autre';
  }
  function champ(el) {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const lib = O.libelleVisible(el);
    const type = el.localName === 'input' ? (el.type || 'text').toLowerCase() : el.localName;
    const indices = `${el.name || ''} ${el.id || ''} ${el.getAttribute('placeholder') || ''} ${lib ? lib.texte : ''}`;
    return {
      e: O.ref(el), type, libelle: lib ? O.masquer(lib.texte) : null, sourceLibelle: lib ? lib.source : null,
      nomMaison: O.masquer(O.nomMaison(el)), placeholder: el.getAttribute('placeholder') ? O.masquer(el.getAttribute('placeholder')) : null,
      autocomplete: el.getAttribute('autocomplete'), indices: O.normaliser(indices).toLowerCase().slice(0, 160),
      requis: el.required || el.getAttribute('aria-required') === 'true', marque: Boolean(lib && MARQUE.test(lib.texte)),
      taille: O.px(cs.fontSize), form: el.form ? O.ref(el.form) : null, groupe: el.name || null,
      recherche: type === 'search' || el.getAttribute('role') === 'searchbox' || /search|recherch/i.test(indices),
      position: positionLibelle(lib, r), ponctuation: lib ? /:\s*\*?$/.test(lib.texte) : null,
      rectLibelle: lib ? O.rectDoc(lib.rect) : null, rect: O.rectDoc(r), invalide: el.getAttribute('aria-invalid') === 'true',
      desactive: el.disabled === true,
    };
  }
  O.champs = (liste) => liste.filter((el) => estChamp(el) || (el.localName === 'input' && /checkbox|radio/.test(el.type)))
    .map(champ);
  O.formulaires = (liste) => liste.filter((el) => el.localName === 'form' || el.getAttribute('role') === 'form').map((f) => {
    const champsTexte = [...f.querySelectorAll('input, select, textarea')].filter((c) => estChamp(c) && O.visible(c));
    const boutons = [...f.querySelectorAll('button, input[type=submit], input[type=image]')]
      .filter((b) => O.visible(b) && (b.localName !== 'button' || (b.getAttribute('type') || 'submit') === 'submit'));
    const externes = f.id ? [...document.querySelectorAll(`button[form="${CSS.escape(f.id)}"]`)].filter(O.visible) : [];
    const texte = O.normaliser(O.texteSur(f));
    return {
      e: O.ref(f), champs: champsTexte.length, soumission: boutons.length + externes.length > 0,
      facultatif: /facultati|optionnel|optional/i.test(texte), asterisqueExplique: /\*[^*]{0,40}(obligatoire|requis|required)|(obligatoire|requis|required)[^*]{0,20}\*/i.test(texte),
    };
  });
  O.groupes = (champs) => {
    const parCle = new Map();
    for (const c of champs.filter((x) => x.type === 'radio' || x.type === 'checkbox')) {
      if (!c.groupe) continue;
      const cle = `${c.type}|${c.form}|${c.groupe}`;
      parCle.set(cle, [...(parCle.get(cle) || []), c.e]);
    }
    return [...parCle.entries()].filter(([, m]) => m.length > 1).map(([cle, membres]) => {
      const el = O.tous[Number(membres[0].slice(1))];
      const fs = el.closest('fieldset');
      const legende = fs && fs.querySelector('legend') ? O.normaliser(fs.querySelector('legend').textContent) : '';
      const groupe = el.closest('[role=radiogroup], [role=group]');
      const nomGroupe = groupe ? O.nomMaison(groupe) : '';
      return { type: cle.split('|')[0], nom: O.masquer(cle.split('|')[2]), membres, regroupe: Boolean(legende || nomGroupe) };
    });
  };

  // ---------- liens ----------
  function distinctDuTexte(a, parent) {
    const cs = getComputedStyle(a);
    const ps = getComputedStyle(parent);
    if (cs.textDecorationLine.includes('underline') || O.px(cs.borderBottomWidth) > 0) return true;
    if (Math.abs((Number.parseInt(cs.fontWeight, 10) || 400) - (Number.parseInt(ps.fontWeight, 10) || 400)) >= 300) return true;
    const fa = O.couleur(cs.backgroundColor);
    return Boolean(fa && fa[3] > 0);
  }
  O.liens = (liste) => liste.filter((el) => el.localName === 'a' && el.hasAttribute('href')).map((a) => {
    const bloc = a.parentElement ? a.parentElement.closest('p, li, td, dd, blockquote, figcaption') : null;
    const texteBloc = bloc ? O.normaliser(O.texteEnLigne(bloc)) : '';
    const texte = O.normaliser(a.innerText);
    const dansTexte = Boolean(bloc) && getComputedStyle(a).display === 'inline' && texteBloc.length > texte.length + 3;
    return {
      e: O.ref(a), chemin: chemin(a.getAttribute('href')), texte: O.masquer(texte), zone: zone(a), dansTexte,
      distinct: dansTexte ? distinctDuTexte(a, bloc) : null,
      couleurs: dansTexte ? [O.hex(O.sur(O.couleurTexte(getComputedStyle(a)), O.fondSous(a))), O.hex(O.sur(O.couleurTexte(getComputedStyle(bloc)), O.fondSous(bloc)))] : null,
      nouvelleFenetre: a.getAttribute('target') === '_blank',
    };
  });

  // ---------- images et cadres ----------
  const fichier = (src) => {
    try { return decodeURIComponent(new URL(src, location.href).pathname.split('/').pop() || ''); } catch { return ''; }
  };
  O.images = (liste) => liste.filter((el) => el.localName === 'img' || el.getAttribute('role') === 'img'
    || (el.localName === 'input' && el.type === 'image') || el.localName === 'area').map((el) => {
    const r = el.getBoundingClientRect();
    const decoratif = el.getAttribute('alt') === '' || el.getAttribute('aria-hidden') === 'true'
      || /^(presentation|none)$/.test(el.getAttribute('role') || '');
    const parent = el.parentElement;
    return {
      e: O.ref(el), balise: el.localName, alt: el.hasAttribute('alt') ? O.masquer(el.getAttribute('alt')) : null,
      nom: O.masquer(O.nomMaison(el)), role: el.getAttribute('role'), fichier: O.couper(fichier(el.getAttribute('src') || ''), 80),
      decoratif, dansLien: Boolean(el.closest('a[href], button')), texteVoisin: parent ? O.couper(O.masquer(O.texteSur(parent)), 120) : '',
      taille: [Math.round(r.width), Math.round(r.height)],
    };
  });
  O.cadres = (liste) => liste.filter((el) => el.localName === 'iframe' || el.localName === 'frame').map((el) => {
    let origine = 'vide';
    try { origine = new URL(el.src, location.href).origin === location.origin ? 'meme' : 'autre'; } catch { origine = 'vide'; }
    if (!el.getAttribute('src')) origine = 'vide';
    return { e: O.ref(el), titre: O.normaliser(el.getAttribute('title') || el.getAttribute('aria-label')), origine,
      masque: el.getAttribute('aria-hidden') === 'true' || el.tabIndex < 0 };
  });
})();
