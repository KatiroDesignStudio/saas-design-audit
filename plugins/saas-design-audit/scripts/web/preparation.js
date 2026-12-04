// saas-design-audit : injecté au début de chaque document, dans le monde isolé « sda » (invisible pour la page).
// Fige les animations et transitions (état final) et note l'heure de la dernière mutation du DOM.
(() => {
  if (globalThis.__sdaPrep) return;
  const ID = 'sda-preparation';
  const CSS_FIGE = '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;'
    + 'transition:none!important;scroll-behavior:auto!important;caret-color:transparent!important}';
  const etat = { derniereMutation: performance.now(), mutations: 0 };
  globalThis.__sdaPrep = etat;

  const poser = () => {
    if (document.getElementById(ID)) return;
    const racine = document.head || document.documentElement;
    if (!racine) return;
    const style = document.createElement('style');
    style.id = ID;
    style.textContent = CSS_FIGE;
    racine.appendChild(style);
  };

  const observateur = new MutationObserver((liste) => {
    const nous = (m) => m.type === 'childList' && m.removedNodes.length === 0
      && m.addedNodes.length > 0 && [...m.addedNodes].every((n) => n.id === ID);
    // Un texte qui change seul (horloge, compteur) n'empêche pas le calme : il relève des zones mouvantes.
    const texteSeul = (m) => m.type === 'characterData' || (m.type === 'childList'
      && [...m.addedNodes, ...m.removedNodes].every((n) => n.nodeType === 3));
    const etrangeres = liste.filter((m) => !nous(m) && !texteSeul(m));
    if (etrangeres.length === 0) return;
    etat.derniereMutation = performance.now();
    etat.mutations += etrangeres.length;
    poser();
  });
  observateur.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  poser();
})();
