// Fonctions pures du mode web : gabarits, liste noire, images PNG, contraste, échelles, rédaction, formulaires.
// Aucun navigateur, aucun réseau.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { attribuerIds, classerSegment, dansPerimetre, gabaritDe, normaliserUrl, regrouper, routeDuFragment } from '../plugins/saas-design-audit/scripts/web/gabarits.mjs';
import { estCreation, estInterdite } from '../plugins/saas-design-audit/scripts/web/navigation.mjs';
import { chargerLexiques, generiques, listeNoire, motifsCreation, normaliserTexte, selecteursBandeaux, synonymes, verbes } from '../plugins/saas-design-audit/scripts/web/lexiques.mjs';
import { agrandir, decoderPng, encoderPng, memesPixels, recadrer, reduire, zoneUniforme } from '../plugins/saas-design-audit/scripts/web/images.mjs';
import { verdictContraste } from '../plugins/saas-design-audit/scripts/web/collecte/contrastes.mjs';
import { detecterBaseEspacement, detecterEchelleTypo, niveauTypo } from '../plugins/saas-design-audit/scripts/web/agreger/coherence.mjs';
import { categorie, differences } from '../plugins/saas-design-audit/scripts/web/agreger/composants.mjs';
import { CODE_TECHNIQUE, espaceManquante, formeVerbe, styleCasse } from '../plugins/saas-design-audit/scripts/web/agreger/redaction.mjs';
import { donneePersonnelle } from '../plugins/saas-design-audit/scripts/web/agreger/formulaires.mjs';
import { medianePonderee } from '../plugins/saas-design-audit/scripts/web/agreger/ergonomie.mjs';
import { numeroter } from '../plugins/saas-design-audit/scripts/web/agreger/ajuger.mjs';

const REFERENTIEL = join(fileURLToPath(new URL('.', import.meta.url)), 'aide', 'referentiel-web');
const { lexiques } = chargerLexiques(REFERENTIEL);

test('normaliserUrl retire fragment, / final et paramètres de suivi, trie les autres', () => {
  assert.equal(normaliserUrl('/Projets/?utm_source=x&b=2&a=1#haut', 'http://Exemple.test'), 'http://exemple.test/Projets?a=1&b=2');
  assert.equal(normaliserUrl('mailto:a@b.c', 'http://exemple.test'), null);
  assert.equal(normaliserUrl('/fichier.pdf', 'http://exemple.test'), null);
});

test('routage par fragment : chaque route « #/ecran » est une page, une ancre ne l\'est pas', () => {
  assert.equal(routeDuFragment('#/tr-01-accueil/'), '/tr-01-accueil');
  assert.equal(routeDuFragment('#!/projets/12'), '/projets/12');
  for (const ancre of ['', '#', '#/', '#haut', '#section/2']) assert.equal(routeDuFragment(ancre), '', ancre);
  const url = normaliserUrl('https://App.test/ecrans.html?utm_source=x&scenario=a#/tr-01-accueil/');
  assert.equal(url, 'https://app.test/ecrans.html?scenario=a#/tr-01-accueil');
  assert.equal(gabaritDe(url), '/ecrans.html#/tr-01-accueil');
  assert.equal(normaliserUrl('https://app.test/#!/projets/12'), 'https://app.test/#!/projets/12');
  assert.equal(gabaritDe('https://app.test/#!/projets/12'), '/#/projets/:id');
  assert.notEqual(normaliserUrl('https://app.test/e#/a'), normaliserUrl('https://app.test/e#/b'), 'deux écrans, deux pages');
});

test('gabarits : segments classés, fratries regroupées en :slug, identifiants en ordre octet', () => {
  assert.equal(classerSegment('42'), ':id');
  assert.equal(classerSegment('2026-12-03'), ':date');
  assert.equal(gabaritDe('http://x.test/projets/12/taches'), '/projets/:id/taches');
  const groupes = regrouper(['a', 'b', 'c'].map((n) => ({ url: `http://x.test/blog/${n}`, structure: 's1' })).concat([{ url: 'http://x.test/', structure: 's0' }]));
  assert.deepEqual([...groupes.keys()], ['/', '/blog/:slug']);
  assert.deepEqual(attribuerIds(['http://x.test/b', 'http://x.test/a']).map((p) => p.id + p.url.slice(-1)), ['P001a', 'P002b']);
  assert.ok(dansPerimetre('http://x.test/app/1', 'http://x.test', '/app'));
  assert.ok(!dansPerimetre('http://y.test/app/1', 'http://x.test', '/app'));
});

test('liste noire : chemin et requête testés, l\'hôte jamais ; lexique lu par type', () => {
  const noire = listeNoire(lexiques);
  assert.ok(estInterdite('http://x.test/compte/logout', noire));
  assert.ok(estInterdite('http://x.test/p?action=delete', noire));
  assert.ok(!estInterdite('http://logout.test/', noire));
  assert.ok(estInterdite('http://x.test/ecrans#/tr-03-deconnexion', noire), 'la route d\'un écran est testée aussi');
  assert.ok(!estInterdite('http://x.test/ecrans#/tr-01-accueil', noire));
  assert.ok(!estInterdite('http://x.test/aide#deconnexion', noire), 'une ancre n\'est pas une route');
  assert.ok(!noire.includes('/new'), 'un motif de création n\'est pas un motif interdit');
  assert.ok(estCreation('http://x.test/projets/new', motifsCreation(lexiques)));
  assert.equal(selecteursBandeaux(lexiques).at(-1)[0], 'generique');
});

test('lexiques : génériques, synonymes et verbes normalisés', () => {
  assert.ok(generiques(lexiques, 'lien').has('en savoir plus'));
  assert.ok(synonymes(lexiques).some((g) => g.theme === 'suppression' && g.membres.includes('supprimer')));
  assert.ok(verbes(lexiques).infinitifs.has('enregistrer'));
  assert.equal(normaliserTexte('  L’Écran — Été ! '), 'l ecran ete');
});

test('PNG : encodage puis décodage à l\'identique, recadrage, réduction, agrandissement, zone uniforme', () => {
  const donnees = Buffer.alloc(4 * 4 * 4);
  for (let i = 0; i < 16; i += 1) donnees.set(i < 8 ? [255, 0, 0, 255] : [0, 0, 255, 255], i * 4);
  const image = { largeur: 4, hauteur: 4, donnees };
  const relue = decoderPng(encoderPng(image));
  assert.ok(memesPixels(relue, image));
  assert.ok(encoderPng(image).equals(encoderPng(relue)), 'encodage déterministe');
  assert.deepEqual(zoneUniforme(relue, [0, 0, 4, 2]).uniforme, true);
  assert.deepEqual(zoneUniforme(relue, [0, 0, 4, 4]).uniforme, false);
  assert.equal(recadrer(relue, 0, 2, 4, 2).hauteur, 2);
  assert.equal(reduire(relue, 2).largeur, 2);
  assert.equal(agrandir(relue, 2).largeur, 8);
});

test('contraste : seuils 4,5 et 3 (grand texte), cas RGAA seul', () => {
  assert.equal(verdictContraste({ texte: '9AA0A6', fond: 'FFFFFF', taille: 16, graisse: 400 }).echec, true);
  assert.equal(verdictContraste({ texte: '767676', fond: 'FFFFFF', taille: 16, graisse: 400 }).echec, false);
  assert.equal(verdictContraste({ texte: '949494', fond: 'FFFFFF', taille: 24, graisse: 400 }).seuil, 3);
});

test('échelles : typographique modulaire ou indéterminée, base d\'espacement 8 ou 4', () => {
  assert.equal(detecterEchelleTypo([12, 14, 16]).type, 'indeterminee');
  const mod = detecterEchelleTypo([12.8, 16, 20, 25, 31.25], 16);
  assert.equal(mod.type, 'modulaire');
  assert.equal(mod.ratio, 1.25);
  assert.equal(detecterBaseEspacement([{ px: 8, occurrences: 10 }, { px: 16, occurrences: 5 }, { px: 13, occurrences: 1 }]).base, 8);
  assert.equal(detecterBaseEspacement([{ px: 4, occurrences: 10 }, { px: 12, occurrences: 5 }]).base, 4);
  assert.equal(niveauTypo({ tailles: 7, familles: 1, horsEchelle: 0 }), 0);
  assert.equal(niveauTypo({ tailles: 12, familles: 1, horsEchelle: 0 }), 1);
  assert.equal(niveauTypo({ tailles: 7, familles: 1, horsEchelle: 6 }), 2);
});

test('composants : un rayon qui diffère est presque pareil, une couleur fait une variante', () => {
  const ref = { fs: 14, fw: 600, ff: 'Inter', lh: 20, c: 'FFFFFF', bg: '2563EB', bw: 0, bc: null, rad: 8, pad: [8, 16, 8, 16], sh: null, h: 36, tt: 'none' };
  assert.equal(categorie(differences({ ...ref, rad: 6 }, ref)), 'presque-pareil');
  assert.equal(categorie(differences({ ...ref, bg: 'DC2626' }, ref)), 'variante');
  assert.equal(categorie(differences({ ...ref, fs: 16, h: 40 }, ref)), 'taille');
  assert.deepEqual(differences({ ...ref, h: 37 }, ref), []);
});

test('rédaction : ponctuation française, forme des boutons, casse, codes techniques', () => {
  assert.ok(espaceManquante('Attention: ce texte'));
  assert.ok(!espaceManquante('Attention : il est #heure, rapport #:#'));
  assert.ok(!espaceManquante('Voir https://exemple.test'));
  assert.ok(!espaceManquante('Question?', 'fr-CA'));
  const lex = verbes(lexiques);
  assert.equal(formeVerbe('Enregistrer le projet', lex), 'infinitif');
  assert.equal(formeVerbe('Créez un compte', lex), 'imperatif');
  assert.equal(formeVerbe('Panier', lex), null);
  assert.equal(styleCasse('Mes Commandes Récentes'), 'chaqueMot');
  assert.equal(styleCasse('Mes commandes récentes'), 'phrase');
  assert.equal(styleCasse('Voir les projets sur GitHub', ['GitHub']), 'phrase');
  assert.equal(styleCasse('Voir sur GitHub', ['GitHub']), null);
  assert.ok(CODE_TECHNIQUE.test('Error # : undefined'));
  assert.ok(CODE_TECHNIQUE.test('TypeError: x'));
  assert.ok(!CODE_TECHNIQUE.test('Erreur'));
});

test('formulaires : données personnelles reconnues, noms d\'objets écartés', () => {
  assert.equal(donneePersonnelle({ indices: 'email courriel votre e-mail' })[0], 'courriel');
  assert.equal(donneePersonnelle({ indices: 'tel téléphone' })[0], 'téléphone');
  assert.equal(donneePersonnelle({ indices: 'nom du projet' }), null);
  assert.equal(donneePersonnelle({ indices: 'email', recherche: true }), null);
});

test('médiane pondérée et numérotation des candidats à juger', () => {
  assert.equal(medianePonderee([{ x: 12, poids: 10 }, { x: 16, poids: 100 }, { x: 24, poids: 5 }]), 16);
  const ids = numeroter('R', [{ page: 'P002', vue: 'desktop' }, { page: 'P001', vue: 'mobile' }, { page: 'P001', vue: 'desktop' }, { page: 'P001', vue: 'desktop' }]).map((c) => c.id);
  assert.deepEqual(ids, ['R:P001:desktop:1', 'R:P001:desktop:2', 'R:P001:mobile:1', 'R:P002:desktop:1']);
});
