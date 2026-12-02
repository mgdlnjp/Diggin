// Bouton « Samples » placé juste à côté du titre de la vidéo YouTube : détecte le morceau et
// ouvre sa page WhoSampled (tous les samples y sont listés). Aucune donnée n'est lue sur
// WhoSampled : l'extension construit seulement le lien. Isolé dans un Shadow DOM.
(() => {
  if (window.__sampleCharge) return;
  window.__sampleCharge = true;

  const DISQUE = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="currentColor"/><path d="M12 1.5A10.5 10.5 0 0 1 22.5 12H12z" fill="var(--accent)"/><circle cx="12" cy="12" r="2.8" fill="var(--accent)"/><circle cx="12" cy="12" r=".9" fill="currentColor"/></svg>';

  // Le titre devient une ligne flexible pour accueillir le bouton à sa droite.
  const style = document.createElement('style');
  style.textContent = 'ytd-watch-metadata h1.sample-titre{display:flex;align-items:center;gap:10px}ytd-watch-metadata h1.sample-titre>yt-formatted-string{flex:0 1 auto;min-width:0}';
  document.documentElement.append(style);

  const hote = document.createElement('span');
  hote.id = 'sample-bouton';
  const racine = hote.attachShadow({ mode: 'closed' });
  racine.innerHTML = `
<style>
  :host { all: initial; display: inline-flex; flex: none; position: relative; vertical-align: middle; }
  .boite {
    --fond: #ffffff; --encre: #0f0f0f; --doux: #606060; --trait: rgba(0,0,0,.12); --survol: rgba(0,0,0,.05);
    --accent: #d9481f; --accent-doux: rgba(217,72,31,.1);
    display: inline-flex; align-items: center; gap: 2px; position: relative;
    font: 500 13px/1 "Roboto", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: var(--encre);
  }
  .boite.sombre { --fond: #212121; --encre: #f1f1f1; --doux: #aaaaaa; --trait: rgba(255,255,255,.16); --survol: rgba(255,255,255,.08); --accent: #ff7a4d; --accent-doux: rgba(255,122,77,.14); }
  [hidden] { display: none !important; }
  .principal {
    display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px 0 7px; border-radius: 999px;
    border: 1px solid var(--trait); color: var(--encre); text-decoration: none; white-space: nowrap;
    transition: background .15s, border-color .15s;
  }
  .principal:hover { background: var(--accent-doux); border-color: var(--accent); }
  .principal:focus-visible, button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .fleche { color: var(--accent); font-weight: 700; }
  .corriger {
    border: 0; background: none; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center;
    color: var(--doux); font: inherit; font-size: 13px; cursor: pointer; opacity: 0; transition: opacity .15s;
  }
  .boite:hover .corriger, .corriger:focus-visible, .boite.edition .corriger { opacity: 1; }
  .corriger:hover { background: var(--survol); color: var(--encre); }
  form {
    position: absolute; top: calc(100% + 8px); left: 0; z-index: 2300; width: 280px; display: grid; gap: 7px; padding: 12px;
    background: var(--fond); border: 1px solid var(--trait); border-radius: 12px; box-shadow: 0 10px 32px rgba(0,0,0,.22);
  }
  .etiquette { font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: var(--doux); font-weight: 700; }
  .morceau { font-size: 12.5px; color: var(--doux); line-height: 1.35; }
  input { font: 400 13px/1.3 inherit; font-family: inherit; color: var(--encre); background: transparent; border: 1px solid var(--trait); border-radius: 8px; padding: 7px 9px; outline: none; }
  input:focus { border-color: var(--accent); }
  .ligne { display: flex; gap: 6px; justify-content: space-between; align-items: center; }
  .btn { font: inherit; border: 1px solid var(--trait); background: transparent; color: var(--encre); border-radius: 8px; padding: 6px 12px; cursor: pointer; }
  .btn.plein { background: var(--accent); border-color: var(--accent); color: #fff; }
  .recherche { color: var(--doux); font-size: 12px; }
  .recherche:hover { color: var(--accent); }
</style>
<span class="boite">
  <a class="principal" target="_blank" rel="noopener">${DISQUE}<span>Samples</span><span class="fleche">↗</span></a>
  <button class="corriger" type="button" title="Pas le bon morceau ? Corriger" aria-label="Corriger le morceau">✎</button>
  <form hidden>
    <div class="etiquette">Morceau recherché</div>
    <input name="artiste" placeholder="Artiste" aria-label="Artiste">
    <input name="titre" placeholder="Titre du morceau" aria-label="Titre du morceau">
    <div class="ligne">
      <a class="recherche" target="_blank" rel="noopener">Rechercher sur WhoSampled</a>
      <span><button class="btn annuler" type="button">Annuler</button> <button class="btn plein" type="submit">OK</button></span>
    </div>
  </form>
</span>`;

  const $ = (s) => racine.querySelector(s);
  const boite = $('.boite'), form = $('form'), principal = $('.principal');
  let morceau = { artiste: '', titre: '' };
  let videoCourante = null;

  function fermer() { form.hidden = true; boite.classList.remove('edition'); }
  $('.corriger').addEventListener('click', () => {
    if (!form.hidden) return fermer();
    form.artiste.value = morceau.artiste; form.titre.value = morceau.titre;
    form.hidden = false; boite.classList.add('edition');
    form.titre.focus();
  });
  $('.annuler').addEventListener('click', fermer);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    fermer();
    definir({ artiste: form.artiste.value.trim(), titre: form.titre.value.trim() });
  });
  // Empêche les raccourcis clavier de YouTube (k, j, l, f…) pendant la saisie, et Échap ferme.
  for (const ev of ['keydown', 'keyup', 'keypress']) form.addEventListener(ev, (e) => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Escape') fermer(); });
  document.addEventListener('click', (e) => { if (!form.hidden && !e.composedPath().includes(hote)) fermer(); });

  const BRUIT = /\b(official|officiel(le)?|video|vid[ée]o|clip|audio|lyrics?|paroles|visuali[sz]er|hd|hq|4k|remaster(ed)?|music video|mv|explicit)\b/i;

  function nettoyerTitre(t) {
    return t
      .replace(/\s*[([{【][^)\]}】]*[)\]}】]/g, (m) => (BRUIT.test(m) || /feat|ft\.|prod/i.test(m) ? '' : m))
      .replace(/\s+(feat\.?|ft\.?|featuring)\s+.*$/i, '')
      .replace(/\s*[|｜].*$/, '')
      .replace(/["“”«»]/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }
  function nettoyerArtiste(a) {
    return a.replace(/\s*-\s*topic$/i, '').replace(/vevo$/i, '').replace(/\s*(official|officiel)$/i, '')
      .replace(/\s+(feat\.?|ft\.?|featuring|x|&)\s+.*$/i, '').trim();
  }

  function detecter() {
    // 1) Carte « Musique » de la description, quand YouTube l'affiche.
    const carte = document.querySelector('ytd-watch-metadata yt-video-attribute-view-model, #description yt-video-attribute-view-model');
    if (carte) {
      const t = carte.querySelector('[class*="__title"]')?.textContent?.trim();
      const a = carte.querySelector('[class*="__subtitle"]')?.textContent?.split('•')[0]?.trim();
      if (t && a) return { artiste: nettoyerArtiste(a), titre: nettoyerTitre(t) };
    }
    // 2) Titre de la vidéo « Artiste - Titre ».
    const brut = document.querySelector('ytd-watch-metadata h1 yt-formatted-string, ytd-watch-metadata h1')?.textContent?.trim()
      || document.title.replace(/\s*-\s*YouTube$/, '').replace(/^\(\d+\)\s*/, '');
    if (!brut) return null;
    const parts = brut.split(/\s+[-–—]\s+/);
    if (parts.length >= 2) return { artiste: nettoyerArtiste(parts[0]), titre: nettoyerTitre(parts.slice(1).join(' - ')) };
    // 3) Sinon : la chaîne comme artiste.
    const chaine = document.querySelector('ytd-watch-metadata ytd-channel-name a, #owner ytd-channel-name a')?.textContent?.trim() || '';
    return { artiste: nettoyerArtiste(chaine), titre: nettoyerTitre(brut) };
  }

  /* ---------- Liens WhoSampled ---------- */

  // Page d'un morceau : https://www.whosampled.com/Artiste/Titre/ (espaces remplacés par des tirets).
  const segment = (s) => encodeURIComponent(s.replace(/[’‘]/g, "'").replace(/\s*[([].*?[)\]]/g, '').trim().replace(/\s+/g, '-'));
  const urlRecherche = (m) => 'https://www.whosampled.com/search/?q=' + encodeURIComponent(`${m.artiste} ${m.titre}`.trim());
  const urlMorceau = (m) => (m.artiste && m.titre ? `https://www.whosampled.com/${segment(m.artiste)}/${segment(m.titre)}/` : urlRecherche(m));

  function definir(m) {
    morceau = m;
    const nom = [m.titre, m.artiste].filter(Boolean).join(' — ');
    principal.href = urlMorceau(m);
    principal.title = nom ? `Voir les samples de « ${nom} » sur WhoSampled` : 'Chercher sur WhoSampled';
    $('.recherche').href = urlRecherche(m);
  }

  chrome.runtime.onMessage.addListener((msg, _s, repondre) => {
    if (msg?.type === 'adresse') repondre({ url: idVideo() && morceau.titre ? urlMorceau(morceau) : null });
  });

  /* ---------- Placement à côté du titre ---------- */

  function placer() {
    const h1 = document.querySelector('ytd-watch-metadata #title h1, ytd-watch-metadata h1');
    boite.classList.toggle('sombre', document.documentElement.hasAttribute('dark'));
    if (!idVideo() || !h1) { hote.remove(); return; }
    h1.classList.add('sample-titre');
    if (hote.parentNode !== h1 || h1.lastElementChild !== hote) h1.append(hote);
  }

  /* ---------- Navigation YouTube (site à une seule page) ---------- */

  function idVideo() {
    const u = new URL(location.href);
    return u.pathname === '/watch' ? u.searchParams.get('v') : null;
  }

  async function surNavigation() {
    const id = idVideo();
    placer();
    if (!id || id === videoCourante) return;
    videoCourante = id;
    fermer();
    // Attend que YouTube ait mis à jour le titre de la nouvelle vidéo.
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 300));
      if (idVideo() !== id) return;
      if (document.querySelector(`ytd-watch-flexy[video-id="${id}"]`) && document.querySelector('ytd-watch-metadata h1')?.textContent?.trim()) break;
    }
    placer();
    const m = detecter();
    definir(m && m.titre ? m : { artiste: '', titre: '' });
  }

  document.addEventListener('yt-navigate-finish', surNavigation);
  setInterval(placer, 1500); // YouTube redessine parfois le titre : on remet le bouton en place.
  surNavigation();
})();
