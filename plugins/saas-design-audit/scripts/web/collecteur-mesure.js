// saas-design-audit : collecteur, partie 4 (monde isolé « sda »).
// Cibles, navigation, document, erreurs, états vides, icônes, textes par rôle, recouvrements, focus, mesure complète.
(() => {
  const O = globalThis.__sdaOutils;
  const api = globalThis.__sda;
  if (!O || !api || api.mesurer) return;

  // ---------- cibles de 24 px (WCAG 2.5.8) ----------
  const SEL_CIBLES = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], '
    + '[role=checkbox], [role=radio], [role=switch], [role=tab], [role=menuitem], [role=option]';
  const distRect = (c, r) => Math.hypot(Math.max(r.left - c[0], 0, c[0] - r.right), Math.max(r.top - c[1], 0, c[1] - r.bottom));
  const centre = (r) => [r.left + r.width / 2, r.top + r.height / 2];
  function verdictCible(el, r, autres) {
    const cs = getComputedStyle(el);
    if (cs.display === 'inline' && el.parentElement && O.normaliser(O.texteEnLigne(el.parentElement)).length
      > O.normaliser(el.textContent).length + 3) return 'en-ligne';
    if (el.localName === 'input' && /checkbox|radio/.test(el.type) && cs.appearance !== 'none') return 'natif';
    const c = centre(r);
    const gene = autres.some(({ el: v, r: rv }) => v !== el && !v.contains(el) && !el.contains(v)
      && (rv.width >= 24 && rv.height >= 24 ? distRect(c, rv) < 12 : Math.hypot(c[0] - centre(rv)[0], c[1] - centre(rv)[1]) < 24));
    return gene ? 'echec' : 'espacement';
  }
  O.cibles = () => {
    const toutes = [...document.querySelectorAll(SEL_CIBLES)].filter((el) => O.visible(el) && !O.masqueVisuellement(el))
      .map((el) => ({ el, r: el.getBoundingClientRect() }));
    const petites = toutes.filter(({ r }) => r.width < 24 || r.height < 24);
    return {
      total: toutes.length,
      petites: petites.map(({ el, r }) => ({ e: O.ref(el), w: O.arrondir(r.width, 1), h: O.arrondir(r.height, 1), verdict: verdictCible(el, r, toutes) })),
    };
  };

  // ---------- navigation persistante ----------
  const entrees = (el) => [...el.querySelectorAll('a[href], button')].filter(O.visible)
    .map((x) => ({ texte: O.couper(O.masquer(O.texteSur(x) || O.nomMaison(x)), 60), chemin: x.localName === 'a' ? O.chemin(x.getAttribute('href')) : null }));
  const signatureStyle = (el) => {
    const v = O.vecteur(el);
    return O.fnv(JSON.stringify([v.bg, v.c, v.fs, v.ff, v.h, v.bw, v.bc, v.sh]));
  };
  function blocNav(el) {
    return el ? { e: O.ref(el), entrees: entrees(el), style: signatureStyle(el) } : null;
  }
  function navActif(liens) {
    const ici = O.chemin(location.href);
    const candidats = liens.filter((a) => a.closest('nav, [role=navigation], header, aside') && O.chemin(a.getAttribute('href')) === ici);
    if (candidats.length === 0) return { trouve: false };
    const a = candidats[0];
    const freres = [...a.closest('nav, [role=navigation], header, aside').querySelectorAll('a[href]')].filter((x) => x !== a && O.visible(x));
    const sig = (x) => { const v = O.vecteur(x); return JSON.stringify([v.c, v.bg, v.fw, v.bw, v.bc, getComputedStyle(x).textDecorationLine]); };
    const distinct = freres.length > 0 && freres.every((x) => sig(x) !== sig(a));
    return { trouve: true, e: O.ref(a), aria: a.hasAttribute('aria-current'), style: distinct };
  }
  // Mots d'un lien vers l'aide : lexique liens-aide du référentiel, normalisé côté Node, passé par mesurer().
  const sansAccent = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[’'`´]/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const estAide = (el, mots) => {
    const t = ` ${sansAccent(`${el.innerText} ${el.getAttribute('aria-label') || ''} ${el.getAttribute('href') || ''}`)} `;
    return mots.some((m) => t.includes(` ${m} `));
  };
  function logo(entete) {
    const zoneLogo = entete || document.body;
    const lien = [...zoneLogo.querySelectorAll('a[href]')].filter(O.visible).find((a) => a.querySelector('img, svg')
      || /logo|brand|marque/i.test(`${a.className} ${a.id} ${a.getAttribute('aria-label') || ''}`));
    if (lien) return { e: O.ref(lien), chemin: O.chemin(lien.getAttribute('href')), lien: true };
    const image = [...zoneLogo.querySelectorAll('img, svg')].filter(O.visible).find((x) => /logo/i.test(`${x.getAttribute('alt') || ''} ${x.getAttribute('class') || ''} ${x.id}`));
    return image ? { e: O.ref(image), chemin: null, lien: false } : null;
  }
  O.navigation = (liste, motsAide) => {
    const hors = (x) => !x.closest('main, article, [role=main]');
    const entete = liste.find((el) => (el.localName === 'header' || el.getAttribute('role') === 'banner') && hors(el)) || null;
    const pied = [...liste].reverse().find((el) => (el.localName === 'footer' || el.getAttribute('role') === 'contentinfo') && hors(el)) || null;
    const navs = liste.filter((el) => el.localName === 'nav' || el.getAttribute('role') === 'navigation');
    const liens = liste.filter((el) => el.localName === 'a' && el.hasAttribute('href'));
    const aide = liste.find((el) => /^(a|button)$/.test(el.localName) && estAide(el, motsAide));
    return {
      entete: blocNav(entete), pied: blocNav(pied), navs: navs.map(blocNav), actif: navActif(liens),
      logo: logo(entete), aide: aide ? { e: O.ref(aide), texte: O.couper(O.masquer(O.texteSur(aide)), 60) } : null,
    };
  };

  // ---------- document ----------
  O.documentInfos = (liste) => {
    const html = document.documentElement;
    const meta = document.querySelector('meta[name=viewport]');
    const larges = innerWidth < 400 ? liste.filter((el) => {
      const r = el.getBoundingClientRect();
      return r.right > innerWidth + 1 && !el.closest('table, pre, code, [style*=overflow], canvas');
    }).filter((el, _, tous) => !tous.includes(el.parentElement)).slice(0, 10).map((el) => O.ref(el)) : [];
    const focusables = liste.filter((el) => el.tabIndex >= 0 && !el.disabled
      && el.matches('a[href], button, input:not([type=hidden]), select, textarea, summary, [tabindex]'));
    const premier = focusables.slice(0, 3).find((a) => a.localName === 'a' && /^#./.test(a.getAttribute('href') || '')
      && document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1))));
    return {
      lang: html.getAttribute('lang'), titre: O.masquer(document.title), viewport: meta ? meta.getAttribute('content') : null,
      largeurDefilement: html.scrollWidth, largeur: innerWidth, debordements: larges,
      tabindexPositifs: liste.filter((el) => el.tabIndex > 0 && el.hasAttribute('tabindex')).map((el) => O.ref(el)),
      lienEvitement: premier ? O.ref(premier) : null,
      policesEnEchec: [...document.fonts].filter((f) => f.status === 'error').map((f) => O.normaliser(f.family.replace(/["']/g, ''))).sort(),
    };
  };

  // ---------- erreurs, états vides, icônes seules ----------
  // Un message d'erreur est un texte affiché comme tel : rôle alert, description d'un champ invalide, ou classe ou
  // couleur d'erreur. Un rôle status ou une zone aria-live seuls annoncent aussi des messages d'état (« Enregistrement
  // en cours ») : ils ne suffisent pas. Jamais un bouton, un lien ni un libellé de champ (le libellé d'un bouton rouge
  // « Supprimer » n'est pas un message d'erreur).
  const ERREUR_CLASSE = /(^|[-_\s])(error|erreur|invalid|invalide|danger)([-_\s]|$)/i;
  const PAS_UN_MESSAGE = 'button, a[href], [role=button], [role=link], [role=tab], [role=menuitem], label, legend, summary, option, input, select, textarea';
  const ROUGE_MIN = 150;
  const ROUGE_ECART = 80;
  const enRouge = (el) => {
    const [r, g, b, a] = O.couleur(getComputedStyle(el).color) || [0, 0, 0, 0];
    return a > 0.5 && r >= ROUGE_MIN && r - Math.max(g, b) >= ROUGE_ECART;
  };
  const decritChampInvalide = (el) => Boolean(el.id) && Boolean(document.querySelector(
    `[aria-invalid=true][aria-describedby~="${CSS.escape(el.id)}"], [aria-errormessage="${CSS.escape(el.id)}"]`));
  const estMessage = (el) => el.getAttribute('role') === 'alert' || decritChampInvalide(el)
    || ERREUR_CLASSE.test(typeof el.className === 'string' ? el.className : '') || enRouge(el);
  O.erreurs = (liste) => liste.filter((el) => O.textesDirects(el).length && !el.closest(PAS_UN_MESSAGE) && estMessage(el))
    .slice(0, 30).map((el) => {
      const lie = el.id ? document.querySelector(`[aria-describedby~="${CSS.escape(el.id)}"], [aria-errormessage="${CSS.escape(el.id)}"]`) : null;
      const bloc = el.closest('form, fieldset, div');
      const champ = lie || (bloc ? [...bloc.querySelectorAll('input, select, textarea')].find(O.estChamp) : null);
      return {
        e: O.ref(el), texte: O.couper(O.masquer(O.texteSur(el)), 200), champ: champ ? O.ref(champ) : null,
        lie: Boolean(lie), annonce: el.getAttribute('role') === 'alert' || Boolean(el.closest('[aria-live]')),
      };
    });
  const VIDE = /^(aucun|aucune|rien|pas encore|pas de|vide|no |nothing|empty|0 résultat|# résultat)/i;
  O.etatsVides = (liste) => {
    const tableaux = liste.filter((el) => el.localName === 'table' && el.querySelector('th')
      && [...el.querySelectorAll('tbody tr')].filter((tr) => tr.querySelector('td')).length === 0)
      .map((el) => ({ e: O.ref(el), motif: 'tableau' }));
    const textes = liste.filter((el) => el.closest('main, [role=main]') && O.textesDirects(el).length
      && VIDE.test(O.normaliser(el.innerText)) && O.normaliser(el.innerText).length < 160)
      .map((el) => ({ e: O.ref(el.closest('section, article, div, td, li') || el), motif: 'texte' }));
    return [...tableaux, ...textes].slice(0, 6);
  };
  O.icones = (liste) => liste.filter((el) => (el.localName === 'button' || el.getAttribute('role') === 'button'
    || (el.localName === 'a' && el.hasAttribute('href'))) && O.normaliser(el.innerText) === '' && el.querySelector('svg, img, i, span'))
    .slice(0, 40).map((el) => {
      // L'icône elle-même (svg, img…) : son recadrage montre le pictogramme, pas le centre d'un grand bouton.
      const icone = el.querySelector('svg, img, i, span');
      return {
        e: O.ref(el), nom: O.masquer(O.nomMaison(el)), infobulle: el.hasAttribute('title') || el.hasAttribute('aria-describedby'),
        ...(icone ? { icone: O.ref(icone) } : {}),
      };
    });

  // ---------- textes par rôle ----------
  function roleTexte(el) {
    if (/^h[1-6]$/.test(el.localName) || el.getAttribute('role') === 'heading') return 'titre';
    const type = O.typeComposant(el);
    if (type === 'bouton' || type === 'lien-bouton') return 'bouton';
    if (type === 'onglet') return 'onglet';
    if (el.localName === 'a' && el.hasAttribute('href')) return 'lien';
    if (el.localName === 'label' || el.localName === 'legend') return 'libelle';
    if (el.getAttribute('role') === 'alert') return 'erreur';
    return 'texte';
  }
  const PORTEURS = 'h1,h2,h3,h4,h5,h6,[role=heading],button,[role=button],[role=tab],a[href],label,legend,[role=alert]';
  /** Lignes rendues d'un bloc : sommets distincts des rectangles de ses fragments de texte (plafonné). */
  function lignesRendues(el) {
    const r = document.createRange();
    r.selectNodeContents(el);
    const sommets = new Set([...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1).slice(0, 400).map((x) => Math.round(x.bottom)));
    return sommets.size;
  }
  /** Textes empilés d'un bouton ou d'un lien (« Langue » puis « Français ») : chacun, s'il y en a plusieurs. */
  function partiesDe(porteur, brut) {
    if (!porteur) return {};
    const parties = String(brut).split(/\n+/).map((x) => O.normaliser(x)).filter(Boolean);
    return parties.length > 1 ? { parties: parties.slice(0, 6).map((x) => O.couper(O.masquer(x), 80)) } : {};
  }
  function decrireTexte(el, texte, brut, porteur) {
    const cs = getComputedStyle(el);
    const role = roleTexte(el);
    const lignes = porteur ? 1 : lignesRendues(el);
    const h = el.getBoundingClientRect().height;
    const interligne = cs.lineHeight === 'normal' ? (lignes > 1 ? O.arrondir(h / lignes, 1) : null) : O.px(cs.lineHeight);
    const nom = role === 'lien' || role === 'bouton' ? O.masquer(O.nomMaison(el)) : null;
    return {
      e: O.ref(el), role, texte, lang: O.langue(el), taille: O.px(cs.fontSize), graisse: Number.parseInt(cs.fontWeight, 10) || 400,
      interligne, longueur: O.normaliser(brut).length, lignes, zone: O.zone(el),
      ...(nom && O.normaliser(nom) !== O.normaliser(O.masquer(brut)) ? { nom: O.couper(nom, 160) } : {}),
      ...(role === 'bouton' && el.closest('form') && el.closest('form').querySelector('textarea') ? { zoneTexte: true } : {}),
      ...partiesDe(porteur, brut),
    };
  }
  O.textes = (liste, exclu) => {
    const sortie = [];
    for (const el of liste) {
      if (exclu(el) || O.masqueVisuellement(el)) continue;
      if (!O.estSaisie(el) && el.closest('select, textarea')) continue;
      if (O.estSaisie(el)) {
        // Champ de saisie : jamais sa valeur, seulement son placeholder et son infobulle.
        const phChamp = el.getAttribute('placeholder');
        if (phChamp) sortie.push({ e: O.ref(el), role: 'placeholder', texte: O.couper(O.masquer(phChamp), 300), lang: O.langue(el) });
        const titreChamp = el.getAttribute('title');
        if (titreChamp) sortie.push({ e: O.ref(el), role: 'infobulle', texte: O.couper(O.masquer(titreChamp), 300), lang: O.langue(el) });
        continue;
      }
      const porteur = el.matches(PORTEURS);
      if (!porteur && (!O.textesDirects(el).length || !O.estBloc(el) || el.parentElement?.closest(PORTEURS))) continue;
      const brut = porteur ? O.texteSur(el) : O.texteEnLigne(el);
      const texte = O.couper(O.masquer(brut), 300);
      if (texte) sortie.push(decrireTexte(el, texte, brut, porteur));
      const ph = el.getAttribute('placeholder');
      if (ph) sortie.push({ e: O.ref(el), role: 'placeholder', texte: O.couper(O.masquer(ph), 300), lang: O.langue(el) });
      const titre = el.getAttribute('title');
      if (titre && el.localName !== 'iframe') sortie.push({ e: O.ref(el), role: 'infobulle', texte: O.couper(O.masquer(titre), 300), lang: O.langue(el) });
    }
    return sortie;
  };

  // ---------- empreintes ----------
  const IGNORES = new Set(['script', 'style', 'template', 'noscript', 'link', 'meta']);
  function signature(el, p) {
    if (p >= 6) return el.localName;
    const enfants = [];
    for (const c of el.children) {
      if (IGNORES.has(c.localName) || c.id === 'sda-preparation') continue;
      const s = signature(c, p + 1);
      if (enfants[enfants.length - 1] !== s) enfants.push(s);
    }
    return `${el.localName}(${enfants.join(',')})`;
  }
  O.empreintes = (textes) => ({
    structure: O.fnv(document.body ? signature(document.body, 0) : ''),
    contenu: O.fnv(textes.map((t) => t.texte).join('\n')),
  });

  // ---------- premier écran : blocs et images pour ERG-HIER-REGARD ----------
  O.blocsPremierEcran = (liste) => {
    const aire = innerWidth * innerHeight;
    const parts = new Map();
    return liste.filter((el) => el !== document.body && el !== document.documentElement).filter((el) => {
      const r = el.getBoundingClientRect();
      const visibleAire = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
      parts.set(el, visibleAire / aire);
      if (el.localName === 'img' || el.localName === 'video' || el.localName === 'picture') return parts.get(el) >= 0.1;
      const f = O.couleur(getComputedStyle(el).backgroundColor);
      return f && f[3] > 0.5 && parts.get(el) >= 0.05 && parts.get(el) < 0.9;
    }).slice(0, 30).map((el) => ({
      e: O.ref(el), type: /^(img|video|picture)$/.test(el.localName) ? 'image' : 'bloc', part: O.arrondir(parts.get(el) * 100, 1),
      fond: O.hex(O.fondSous(el)), fondParent: O.hex(O.fondSous(O.parent(el))),
    }));
  };

  // ---------- recouvrements à l'arrivée (avant de masquer les bandeaux) ----------
  api.recouvrements = () => {
    O.preparerIndex();
    const fixes = O.visibles().filter((el) => ['fixed', 'sticky'].includes(getComputedStyle(el).position))
      .filter((el) => !el.parentElement || !O.estFixe(el.parentElement));
    const entete = (el) => Boolean(el.closest('header, [role=banner], nav, [role=navigation]')) || el.querySelector('nav, [role=navigation]');
    const couvrants = fixes.filter((el) => !entete(el));
    const pas = 10;
    let couverts = 0; let total = 0;
    for (let x = pas / 2; x < innerWidth; x += pas) {
      for (let y = pas / 2; y < innerHeight; y += pas) {
        total += 1;
        if (couvrants.some((el) => { const r = el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; })) couverts += 1;
      }
    }
    const actions = [...document.querySelectorAll('button, a[href], input[type=submit], [role=button]')].filter((el) => {
      const r = el.getBoundingClientRect();
      return O.visible(el) && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && !fixes.some((f) => f.contains(el));
    });
    const occultees = actions.filter((el) => {
      const [cx, cy] = centre(el.getBoundingClientRect());
      const dessus = document.elementFromPoint(cx, cy);
      return dessus && !el.contains(dessus) && couvrants.some((f) => f.contains(dessus));
    });
    return {
      part: O.arrondir((couverts / Math.max(total, 1)) * 100, 1),
      couvrants: couvrants.map((el) => O.decrire(el)), occultees: occultees.map((el) => ({ ...O.decrire(el), v: O.vecteur(el), type: O.typeComposant(el) })),
    };
  };

  // ---------- focus (desktop) ----------
  api.actif = () => {
    let a = document.activeElement;
    while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement;
    if (!a || a === document.body || a === document.documentElement) return null;
    const r = a.getBoundingClientRect();
    const href = a.getAttribute('href') || '';
    return {
      i: O.index && O.index.has(a) ? O.index.get(a) : -1, sel: O.selecteur(a), balise: a.localName,
      rect: O.rectDoc(r), dansModale: Boolean(a.closest('[aria-modal=true], dialog[open]')),
      evitement: a.localName === 'a' && /^#./.test(href) && Boolean(document.getElementById(decodeURIComponent(href.slice(1)))),
    };
  };
  api.retirerFocus = () => {
    let a = document.activeElement;
    while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement;
    if (a && a.blur) a.blur();
    return true;
  };
  /** Rend le focus à l'élément i (après la capture sans focus) pour que la tabulation suivante parte de lui. */
  api.focaliser = (i) => {
    const el = O.tous && O.tous[i];
    if (el && el.focus) el.focus({ preventScroll: true });
    return Boolean(el);
  };
  api.preparerIndex = () => { O.preparerIndex(); return O.tous.length; };
  /** Liens lus pour la découverte (en-tête, navigation, contenu, pied, menus déjà présents) et empreinte de structure. */
  api.liensDecouverte = () => {
    const zones = [...document.querySelectorAll('header, nav, main, footer, aside, [role=navigation], [role=menu], [role=banner], [role=main], [role=contentinfo]')];
    const racines = zones.length ? zones : [document.body].filter(Boolean);
    const hrefs = new Set();
    for (const z of racines) for (const a of z.querySelectorAll('a[href]')) hrefs.add(a.href);
    return {
      liens: [...hrefs].sort(), titre: O.couper(O.masquer(document.title), 120),
      structure: O.fnv(document.body ? signature(document.body, 0) : ''),
    };
  };
  api.decrire = (i) => O.decrire(O.tous[i]);

  // ---------- mesure complète d'une vue ----------
  api.mesurer = (params = {}) => {
    O.preparerIndex();
    const exclus = new Set((params.exclus || []).map((i) => O.tous[i]).filter(Boolean));
    // Zones mouvantes (texte changé entre deux relevés : horloge, compteur) : écartées de toute mesure, car leur
    // géométrie change d'une collecte à l'autre ; elles sont seulement comptées (etat.zonesMouvantes).
    const exclu = (el) => [...exclus].some((x) => x.contains(el));
    const liste = O.visibles().filter((el) => !exclu(el));
    const porteurs = liste.filter((el) => O.textesDirects(el).length && !O.masqueVisuellement(el));
    const contrastes = porteurs.map(O.contrasteDe).filter(Boolean);
    const composants = liste.map((el) => ({ el, type: O.typeComposant(el) })).filter((x) => x.type)
      .map(({ el, type }) => ({
        e: O.ref(el), type, s: O.structure(el, type), v: O.vecteur(el), texte: O.couper(O.masquer(O.texteSur(el)), 60),
        fp: O.hex(O.fondSous(O.parent(el))), zone: O.zone(el), repete: Boolean(el.closest('li, tr, [role=row], [role=listitem]')),
      }));
    const textes = O.textes(liste, exclu);
    const champs = O.champs(liste);
    const sortie = {
      document: O.documentInfos(liste), styles: O.styles(liste), contrastes, composants, textes,
      titres: O.titres(liste), champs, formulaires: O.formulaires(O.tous), groupes: O.groupes(champs), liens: O.liens(liste),
      images: O.images(liste), cadres: O.cadres(O.tous.filter(O.visible)), cibles: O.cibles(), navigation: O.navigation(liste, params.motsAide || []),
      erreurs: O.erreurs(liste), etatsVides: O.etatsVides(liste), icones: O.icones(liste), blocs: O.blocsPremierEcran(liste),
      empreintes: O.empreintes(textes), hauteurDoc: api.hauteurDoc(),
    };
    sortie.elements = O.elementsCites().map(O.decrire);
    sortie.mouvantes = [...exclus].map((el) => O.selecteur(el)).sort();
    return sortie;
  };
})();
