// Données de l'audit d'exemple (fictives), au format de docs/contrats.md. Lues par fabriquer.mjs.

export const audit = {
  version: 1, plugin: '0.1.0', date: '2026-12-03',
  site: { url: 'https://app.exemple.test/', nom: 'Exemple' },
  connexion: 'compte-test', compteTest: 'neuf', typeProduit: 'b2b', publicDeveloppeur: 'non', langue: 'fr-FR',
  pages: { mode: 'choisir', liste: [], exclusions: [] }, nomsPropres: ['Exemple'], rapide: false,
  depot: { chemin: '../depot', front: '.' },
};

export const pages = {
  version: 1, origine: 'https://app.exemple.test',
  pages: [
    { id: 'P001', url: 'https://app.exemple.test/', gabarit: '/', titre: 'Accueil', retenue: true },
    { id: 'P002', url: 'https://app.exemple.test/projets', gabarit: '/projets', titre: 'Projets', retenue: true },
    { id: 'P003', url: 'https://app.exemple.test/projets/12', gabarit: '/projets/:id', titre: 'Fiche projet', retenue: true },
    { id: 'P004', url: 'https://app.exemple.test/reglages', gabarit: '/reglages', titre: 'Réglages', retenue: true },
    { id: 'P005', url: 'https://app.exemple.test/projets/new', gabarit: '/projets/new', titre: 'Nouveau projet', retenue: false },
  ],
};

const couleur = (hex, occurrences, pagesTouchees, groupe, neutre, defautNavigateur = false) => ({
  hex, occurrences, pages: pagesTouchees, groupe, neutre, defautNavigateur,
});

const classe = (id, occurrences, pagesTouchees, categorie, differences = []) => ({
  id, occurrences, pages: pagesTouchees, categorie, differences, extrait: `captures/composants/${id}.png`,
});

/** web/portrait.diag.json : fiabilité propre à la machine, non scellée. */
export const portraitDiag = {
  version: 1, chrome: '131', systeme: 'darwin', vuesInstables: ['P002/mobile'],
  motifsInstables: { 'P002/mobile': ['plafond de stabilité atteint'] }, famillesSysteme: [], ecrituresBloquees: 2,
};

export const portrait = {
  version: 1,
  pages: { auditees: 4, vues: ['desktop', 'mobile'] },
  couleurs: {
    distinctes: 15, presquePareilles: 2,
    texte: [couleur('1A1A1A', 212, 4, 'g1', true), couleur('6B7280', 40, 4, 'g2', true), couleur('9AA0A6', 12, 3, 'g3', true),
      couleur('2563EB', 30, 4, 'g4', false), couleur('2463EA', 4, 1, 'g4', false), couleur('0000EE', 2, 1, 'g5', false, true),
      couleur('B91C1C', 3, 1, 'g6', false)],
    fond: [couleur('FFFFFF', 88, 4, 'g7', true), couleur('F9FAFB', 40, 4, 'g8', true), couleur('F3F4F6', 22, 3, 'g9', true),
      couleur('2563EB', 25, 4, 'g4', false), couleur('2463EA', 3, 1, 'g4', false), couleur('FEF2F2', 2, 1, 'g10', false)],
    bordure: [couleur('E5E7EB', 61, 4, 'g11', true), couleur('E4E7EB', 5, 2, 'g11', true), couleur('D1D5DB', 18, 3, 'g12', true)],
    groupes: [
      { id: 'g11', representant: 'E5E7EB', membres: ['E5E7EB', 'E4E7EB'], deMax: 0.3 },
      { id: 'g4', representant: '2563EB', membres: ['2563EB', '2463EA'], deMax: 0.41 },
    ],
  },
  typo: {
    tailles: [
      { px: 30, occurrences: 4, pages: 4, horsEchelle: false, exemple: 'Vos projets' },
      { px: 24, occurrences: 9, pages: 4, horsEchelle: false, exemple: 'Réglages du compte' },
      { px: 20, occurrences: 14, pages: 3, horsEchelle: false, exemple: 'Activité récente' },
      { px: 16, occurrences: 96, pages: 4, horsEchelle: false, exemple: 'Créez votre premier projet' },
      { px: 14, occurrences: 180, pages: 4, horsEchelle: false, exemple: 'Dernière mise à jour il y a 2 jours' },
      { px: 13, occurrences: 22, pages: 2, horsEchelle: true, exemple: 'Mis à jour par Camille' },
      { px: 12, occurrences: 31, pages: 4, horsEchelle: false, exemple: 'Brouillon' },
    ],
    familles: { Inter: 281, 'system-ui': 4 }, graisses: { 400: 250, 500: 40, 600: 31 }, interlignes: { 20: 150, 24: 80 },
    echelle: { type: 'modulaire', ratio: 1.25 },
  },
  espacements: {
    base: 4,
    valeurs: [4, 8, 12, 13, 16, 18, 22, 24, 32, 48].map((px, i) => ({
      px, occurrences: [60, 120, 44, 3, 90, 5, 2, 38, 20, 8][i], horsEchelle: [13, 18, 22].includes(px),
    })),
  },
  rayons: [{ px: 4, occurrences: 9 }, { px: 6, occurrences: 14 }, { px: 8, occurrences: 20 }, { px: 999, occurrences: 6 }],
  ombres: [{ valeur: '0 1px 2px 000000 5%', occurrences: 9 }, { valeur: '0 4 12 0 0000001A', occurrences: 3 }],
  composants: [
    {
      type: 'bouton', groupe: 'S1', planche: 'captures/planches/S1.webp',
      classes: [
        classe('T1', 40, 4, 'reference'),
        classe('T2', 18, 3, 'variante', [{ propriete: 'fond', valeur: '#FFFFFF', reference: '#2563EB' }]),
        classe('T3', 3, 2, 'presque-pareil', [{ propriete: 'rayon', valeur: '6px', reference: '8px' }]),
        classe('T4', 2, 1, 'presque-pareil', [{ propriete: 'hauteur', valeur: '38px', reference: '40px' },
          { propriete: 'fond', valeur: '#2463EA', reference: '#2563EB' }]),
      ],
    },
    {
      type: 'champ', groupe: 'S2', planche: null,
      classes: [classe('T5', 22, 3, 'reference'),
        classe('T6', 4, 1, 'presque-pareil', [{ propriete: 'hauteur', valeur: '36px', reference: '40px' }, { propriete: 'rayon', valeur: '4px', reference: '6px' }])],
    },
  ],
  fiabilite: { policesSysteme: ['P004/mobile'], bandeaux: ['didomi'], zonesMouvantes: 1, vuesNonMesurees: [] },
};

const preuveContraste = (i) => {
  const page = `P00${((i - 1) % 4) + 1}`;
  return {
    page, vue: 'desktop', e: `e${80 + i}`, selecteur: `main p.maj:nth-of-type(${i})`,
    valeur: `${i % 2 ? '9AA0A6' : 'A3A8AE'} sur FFFFFF : ${i % 2 ? '2,61' : '2,38'} pour 4,5`,
    capture: `captures/${page}-desktop-e${80 + i}.png`,
    ancres: { balise: 'p', classes: 'maj text-gray-400', data: {}, texte: 'Mis à jour…' },
  };
};

const TEXTES_TU = [
  'Crée ton premier projet', 'Ajoute un membre', 'Tu peux modifier ce champ',
  '<script>alert("injection")</script> Ton espace', '<img src=x onerror=alert(1)> Ta facture', 'Choisis une couleur', 'Ton profil',
];

export const reglesWeb = {
  version: 1, mode: 'web', referentiel: 'a1b2c3d4',
  regles: [
    {
      id: 'COH-COULEURS-PROCHES', statut: 'ecart', gravite: 'mineur', valeur: 2, seuilApplique: { mineur: 1, majeur: 5 },
      portee: { pages: 4, pagesTotal: 4, occurrences: 2 },
      preuves: [
        { page: 'P001', vue: 'desktop', e: 'e12', selecteur: 'header a.bouton', valeur: '2563EB / 2463EA, ΔE 0,41', capture: 'captures/P001-desktop-c1.png' },
        { page: 'P003', vue: 'desktop', e: 'e40', selecteur: 'aside .bord', valeur: 'E5E7EB / E4E7EB, ΔE 0,30', capture: 'captures/P003-desktop-c2.png' },
      ],
      preuvesTotal: 2,
    },
    { id: 'COH-ECHELLE-TYPO', statut: 'sans-ecart', gravite: null, valeur: 7, seuilApplique: { mineur: 10 }, portee: { pages: 4, pagesTotal: 4, occurrences: 0 }, preuves: [], preuvesTotal: 0 },
    {
      id: 'COH-ECHELLE-ESPACEMENT', statut: 'ecart', gravite: 'mineur', valeur: 3, seuilApplique: { mineur: 1, majeur: 6 },
      portee: { pages: 3, pagesTotal: 4, occurrences: 10 },
      preuves: [{ page: 'P002', vue: 'mobile', e: 'e7', selecteur: '.carte > .pied', valeur: 'marge de 13 px, base 4 px', capture: 'captures/P002-mobile-e7.png' }],
      preuvesTotal: 10,
    },
    {
      id: 'TXT-REGISTRE-TU-VOUS', statut: 'ecart', gravite: 'majeur', valeur: 7, seuilApplique: { majeur: 1 },
      portee: { pages: 3, pagesTotal: 4, occurrences: 7 },
      preuves: TEXTES_TU.map((texte, i) => ({
        page: `P00${(i % 3) + 1}`, vue: 'desktop', e: `t${i + 1}`, selecteur: `main button:nth-of-type(${i + 1})`, valeur: `« ${texte} »`,
        capture: i < 3 ? `captures/P00${i + 1}-desktop-t${i + 1}.png` : (i === 3 ? '../audit.json' : null),
      })),
      preuvesTotal: 7,
    },
    { id: 'TXT-ERREUR-CAUSE-SOLUTION', statut: 'non-observe', gravite: null, valeur: null, portee: { pages: 0, pagesTotal: 4, occurrences: 0 }, preuves: [], preuvesTotal: 0 },
    { id: 'ERG-HIER-REGARD', statut: 'a-juger', gravite: null, valeur: null, portee: { pages: 3, pagesTotal: 4, occurrences: 3 }, preuves: [], preuvesTotal: 0 },
    { id: 'ERG-SIGN-ICONE-CONVENTION', statut: 'a-juger', gravite: null, valeur: null, portee: { pages: 1, pagesTotal: 4, occurrences: 1 }, preuves: [], preuvesTotal: 0 },
    {
      id: 'ERG-TEXTE-CORPS', statut: 'ecart', gravite: 'mineur', valeur: 13, seuilApplique: { mineur: 13 },
      portee: { pages: 2, pagesTotal: 4, occurrences: 22 },
      preuves: [{ page: 'P003', vue: 'desktop', e: 'e90', selecteur: 'main .meta', valeur: 'corps de 13 px', capture: null }],
      preuvesTotal: 22,
    },
    { id: 'ERG-ETAT-VIDE', statut: 'non-observe', gravite: null, valeur: null, portee: { pages: 0, pagesTotal: 4, occurrences: 0 }, preuves: [], preuvesTotal: 0 },
    { id: 'COH-VARIANTES-INCOHERENTES', statut: 'a-juger', gravite: null, valeur: null, portee: { pages: 2, pagesTotal: 4, occurrences: 2 }, preuves: [], preuvesTotal: 0 },
    {
      id: 'RGAA-3.2', statut: 'ecart', gravite: 'majeur', valeur: 8, seuilApplique: { majeur: 1 },
      portee: { pages: 4, pagesTotal: 4, occurrences: 8 }, preuves: Array.from({ length: 8 }, (_, i) => preuveContraste(i + 1)), preuvesTotal: 8,
    },
    { id: 'RGAA-8.3', statut: 'sans-ecart', gravite: null, valeur: 0, seuilApplique: { majeur: 1 }, portee: { pages: 0, pagesTotal: 4, occurrences: 0 }, preuves: [], preuvesTotal: 0 },
    { id: 'RGAA-10.7', statut: 'non-mesurable', gravite: null, valeur: null, portee: { pages: 0, pagesTotal: 4, occurrences: 0 }, preuves: [], preuvesTotal: 0 },
    {
      id: 'ERG-REGLE-FUTURE', statut: 'ecart', gravite: 'conseil', valeur: 1, seuilApplique: { conseil: 1 },
      portee: { pages: 1, pagesTotal: 4, occurrences: 1 }, preuves: [{ page: 'P004', vue: 'desktop', e: 'e3', selecteur: 'footer', valeur: 'exemple' }], preuvesTotal: 1,
    },
  ],
};

const preuvesFichiers = (fichiers) => fichiers.map(([fichier, ligne, extrait]) => ({ fichier, ligne, extrait }));

export const reglesCode = {
  version: 1, mode: 'code', referentiel: 'c0de0001',
  pile: { cadriciel: 'react', tailwind: 3, shadcn: true, generateur: 'lovable', couverture: 'complet' },
  regles: [
    {
      id: 'CODE-COUT-COULEUR-PRINCIPALE', statut: 'ecart', gravite: 'majeur', valeur: { fichiers: 14, sites: 37, topologie: 'dispersé', tousFichiers: 18 },
      seuilApplique: { mineur: 4, majeur: 11 }, portee: { pages: 0, pagesTotal: 0, occurrences: 37 },
      preuves: preuvesFichiers([['src/index.css', 14, '--primary: 221 83% 53%;'], ['src/pages/Index.tsx', 42, 'className="bg-[#2563eb] text-white"'],
        ['src/pages/Index.tsx', 77, 'text-blue-600'], ['src/components/Entete.tsx', 9, 'bg-blue-600'], ['src/components/Carte.tsx', 21, 'border-[#2563EB]'],
        ['src/pages/Projets.tsx', 5, 'color: "#2563eb"']]),
      preuvesTotal: 37,
    },
    { id: 'CODE-COUT-POLICE', statut: 'sans-ecart', gravite: null, valeur: { fichiers: 1, sites: 1, topologie: 'un point', tousFichiers: 1 }, portee: { pages: 0, pagesTotal: 0, occurrences: 1 }, preuves: preuvesFichiers([['tailwind.config.ts', 12, "fontFamily: { sans: ['Inter'] }"]]), preuvesTotal: 1 },
    { id: 'CODE-COUT-ARRONDI-BOUTONS', statut: 'ecart', gravite: 'mineur', valeur: { fichiers: 5, sites: 7, topologie: 'dispersé', tousFichiers: 6 }, portee: { pages: 0, pagesTotal: 0, occurrences: 7 }, preuves: preuvesFichiers([['src/components/ui/button.tsx', 8, 'rounded-md'], ['src/pages/Index.tsx', 51, 'rounded-lg']]), preuvesTotal: 7 },
    { id: 'CODE-COUT-MODE-SOMBRE', statut: 'majeur', valeur: { fichiers: 22, sites: 64, topologie: 'dispersé', tousFichiers: 25 }, portee: { pages: 0, pagesTotal: 0, occurrences: 64 }, preuves: preuvesFichiers([['src/pages/Index.tsx', 12, 'bg-white'], ['src/pages/Projets.tsx', 30, 'text-gray-900']]), preuvesTotal: 64 },
    { id: 'CODE-COUT-FOCUS', statut: 'ecart', gravite: 'mineur', valeur: { fichiers: 6, sites: 9, topologie: 'dispersé', tousFichiers: 8 }, portee: { pages: 0, pagesTotal: 0, occurrences: 9 }, preuves: preuvesFichiers([['src/index.css', 40, ':focus { outline: none }']]), preuvesTotal: 9 },
    {
      id: 'CODE-COULEURS-EN-DUR', statut: 'ecart', gravite: 'mineur', valeur: 24, seuilApplique: { mineur: 6, majeur: 31 }, portee: { pages: 0, pagesTotal: 0, occurrences: 24 },
      preuves: preuvesFichiers([['src/pages/Index.tsx', 42, 'className="bg-[#2563eb] text-white"'], ['src/components/Carte.tsx', 21, 'border-[#2563EB]']]), preuvesTotal: 24,
    },
    { id: 'CODE-STYLES-INLINE', statut: 'sans-ecart', gravite: null, valeur: 3, portee: { pages: 0, pagesTotal: 0, occurrences: 3 }, preuves: [], preuvesTotal: 3 },
    {
      id: 'ALERTE-SERVICE-ROLE', statut: 'ecart', gravite: 'bloquant', valeur: 1, portee: { pages: 0, pagesTotal: 0, occurrences: 1 },
      preuves: [{ fichier: 'src/lib/admin.ts', ligne: 3, type: 'JWT role=service_role', longueur: 219, extrait: 'EYJFAUXSECRETNEPASAFFICHER', valeur: 'EYJFAUXSECRETNEPASAFFICHER' }],
      preuvesTotal: 1,
    },
  ],
};

export const liens = {
  version: 1,
  liens: [
    { constat: 'COH-COULEURS-PROCHES', exemple: 1, niveau: 'probable', ancre: 'declaration', sites: [{ fichier: 'src/index.css', ligne: 14 }] },
    { constat: 'RGAA-3.2', exemple: 1, niveau: 'certain', ancre: 'data-lov-id', sites: [{ fichier: 'src/components/Mention.tsx', ligne: 12 }] },
    // Candidats jugés par Muda et Jidoka (code/a-juger/LIENS.json) : LIENS:1 (Carte.tsx) rejeté, LIENS:2 (Projets.tsx)
    // confirmé, LIENS:3 rejeté, LIENS:4 en désaccord. Le rapport montre l'exemple 2 « probable » sur Projets.tsx seul, l'exemple 3 sans site,
    // l'exemple 4 toujours « candidat ».
    { constat: 'RGAA-3.2', exemple: 2, niveau: 'candidat', ancre: 'valeur', sites: [{ fichier: 'src/components/Carte.tsx', ligne: 21 }, { fichier: 'src/pages/Projets.tsx', ligne: 88 }] },
    { constat: 'RGAA-3.2', exemple: 3, niveau: 'candidat', ancre: 'valeur', sites: [{ fichier: 'src/pages/Index.tsx', ligne: 42 }] },
    { constat: 'RGAA-3.2', exemple: 4, niveau: 'candidat', ancre: 'valeur', sites: [{ fichier: 'src/pages/Index.tsx', ligne: 51 }] },
  ],
};

const grilleRegard = {
  agent: 'muri', entree: 'premier écran flou, cadres numérotés',
  questions: [
    { id: 'Q1', texte: "Sur l'image floue, le titre principal se détache-t-il du fond ?", reponses: ['OUI', 'NON'] },
    { id: 'Q2', texte: "L'action principale se détache-t-elle du fond ?", reponses: ['OUI', 'NON', 'ABSENTE'] },
  ],
  decisives: ['Q1', 'Q2'],
  verdict: [{ si: { Q1: 'NON', Q2: ['NON', 'ABSENTE'] }, gravite: 'majeur' }],
};

const grilleIcone = {
  agent: 'muri', entree: 'icône seule agrandie deux fois',
  questions: [{ id: 'Q1', texte: 'Cette icône est-elle :', reponses: ['loupe', 'croix', 'trois traits', 'engrenage', 'crayon', 'corbeille', 'plus', 'AUTRE'] }],
  decisives: ['Q1'], verdict: [{ si: { Q1: 'AUTRE' }, gravite: 'mineur' }],
};

const grilleVariantes = {
  agent: 'mura', entree: 'planche de deux spécimens, numérotés',
  questions: [
    { id: 'Q1', texte: 'Les deux spécimens jouent-ils le même rôle ?', reponses: ['OUI', 'NON'] },
    { id: 'Q2', texte: "La différence se voit-elle à l'œil nu ?", reponses: ['OUI', 'NON'] },
  ],
  decisives: ['Q1'], verdict: [{ si: { Q1: 'OUI' }, gravite: 'mineur' }],
};

const candidatRegard = (page) => ({
  id: `ERG-HIER-REGARD:${page}:desktop:1`, page, vue: 'desktop',
  images: [`captures/a-juger/ERG-HIER-REGARD-${page}-desktop.png`], contexte: { cadres: { A: 'titre principal', B: 'bouton « Créer un projet »' } },
});

export const aJuger = [
  { mode: 'web', contenu: { version: 1, regle: 'ERG-HIER-REGARD', agent: 'muri', grille: grilleRegard, candidats: ['P001', 'P002', 'P003'].map(candidatRegard) } },
  {
    mode: 'web',
    contenu: {
      version: 1, regle: 'ERG-SIGN-ICONE-CONVENTION', agent: 'muri', grille: grilleIcone,
      candidats: [{ id: 'ERG-SIGN-ICONE-CONVENTION:P004:desktop:1', page: 'P004', vue: 'desktop', images: ['captures/a-juger/ERG-SIGN-ICONE-P004-desktop.png'], contexte: {} }],
    },
  },
  {
    mode: 'web',
    contenu: {
      version: 1, regle: 'COH-VARIANTES-INCOHERENTES', agent: 'mura', grille: grilleVariantes,
      candidats: [
        { id: 'COH-VARIANTES-INCOHERENTES:P001:desktop:1', page: 'P001', vue: 'desktop', images: ['captures/a-juger/COH-VARIANTES-1.png'], contexte: { a: 'T1', b: 'T3' } },
        { id: 'COH-VARIANTES-INCOHERENTES:P003:desktop:2', page: 'P003', vue: 'desktop', images: ['captures/a-juger/COH-VARIANTES-2.png'], contexte: { a: 'T1', b: 'T4' } },
      ],
    },
  },
];

const reponse = (candidat, regle, valeurs, note) => ({ candidat, regle, reponses: valeurs, ...(note ? { note } : {}) });

export const reponses = [
  {
    version: 1, agent: 'muri',
    reponses: [
      reponse('ERG-HIER-REGARD:P001:desktop:1', 'ERG-HIER-REGARD', { Q1: 'NON', Q2: 'NON' }),
      reponse('ERG-HIER-REGARD:P002:desktop:1', 'ERG-HIER-REGARD', { Q1: 'OUI', Q2: 'OUI' }),
      reponse('ERG-HIER-REGARD:P003:desktop:1', 'ERG-HIER-REGARD', { Q1: 'NON', Q2: 'ABSENTE' }),
      reponse('ERG-SIGN-ICONE-CONVENTION:P004:desktop:1', 'ERG-SIGN-ICONE-CONVENTION', { Q1: 'AUTRE' }),
    ],
  },
  {
    version: 1, agent: 'mura',
    reponses: [
      reponse('COH-VARIANTES-INCOHERENTES:P001:desktop:1', 'COH-VARIANTES-INCOHERENTES', { Q1: 'OUI', Q2: 'OUI' }),
      reponse('COH-VARIANTES-INCOHERENTES:P003:desktop:2', 'COH-VARIANTES-INCOHERENTES', { Q1: 'NON', Q2: 'OUI' }),
    ],
  },
  {
    version: 1, agent: 'muda',
    reponses: [
      reponse('LIENS:1', 'LIENS', { Q1: 'NON' }),
      reponse('LIENS:2', 'LIENS', { Q1: 'OUI' }),
      reponse('LIENS:3', 'LIENS', { Q1: 'NON' }),
      reponse('LIENS:4', 'LIENS', { Q1: 'OUI' }),
    ],
  },
  {
    version: 1, agent: 'jidoka', relit: 'muri',
    reponses: [
      reponse('ERG-HIER-REGARD:P001:desktop:1', 'ERG-HIER-REGARD', { Q1: 'NON', Q2: 'NON' }),
      reponse('ERG-HIER-REGARD:P002:desktop:1', 'ERG-HIER-REGARD', { Q1: 'OUI', Q2: 'OUI' }),
      reponse('ERG-HIER-REGARD:P003:desktop:1', 'ERG-HIER-REGARD', { Q1: 'OUI', Q2: 'ABSENTE' }, 'titre lisible malgré le flou'),
      reponse('ERG-SIGN-ICONE-CONVENTION:P004:desktop:1', 'ERG-SIGN-ICONE-CONVENTION', { Q1: 'engrenage' }),
    ],
  },
  {
    version: 1, agent: 'jidoka', relit: 'mura',
    reponses: [
      reponse('COH-VARIANTES-INCOHERENTES:P001:desktop:1', 'COH-VARIANTES-INCOHERENTES', { Q1: 'OUI', Q2: 'NON' }),
    ],
  },
  {
    version: 1, agent: 'jidoka', relit: 'muda',
    reponses: [
      reponse('LIENS:1', 'LIENS', { Q1: 'NON' }),
      reponse('LIENS:2', 'LIENS', { Q1: 'OUI' }),
      reponse('LIENS:3', 'LIENS', { Q1: 'NON' }),
      reponse('LIENS:4', 'LIENS', { Q1: 'NON' }),
    ],
  },
];
