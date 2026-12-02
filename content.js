// Bouton « Samplé » sur les pages vidéo YouTube : détecte le morceau et ouvre sa page
// WhoSampled (tous les samples y sont listés). Aucune donnée n'est lue sur WhoSampled :
// l'extension ne fait que construire un lien. Isolé dans un Shadow DOM.
(() => {
  if (window.__sampleCharge) return;
  window.__sampleCharge = true;

  const DISQUE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#1a1714"/><circle cx="12" cy="12" r="7" fill="none" stroke="#4a423b" stroke-width=".8"/><path d="M12 1.5A10.5 10.5 0 0 1 22.5 12H12z" fill="#d9481f"/><circle cx="12" cy="12" r="2.8" fill="#d9481f"/><circle cx="12" cy="12" r=".9" fill="#1a1714"/></svg>';

  const hote = document.createElement('div');
  hote.id = 'sample-bouton';
  const racine = hote.attachShadow({ mode: 'closed' });
  racine.innerHTML = `
<style>
  :host { all: initial; }
  .boite {
    --fond: #fbf8f2; --surface: #ffffff; --encre: #1a1714; --doux: #6f675d; --trait: #e8e1d5; --survol: #f3ede3;
    --accent: #d9481f; --accent-doux: #fbe4da;
    position: fixed; right: 20px; bottom: 20px; z-index: 2200; display: flex; flex-direction: column; align-items: flex-end; gap: 8px;
    font: 13px/1.35 "Roboto", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: var(--encre);
  }
  .boite.sombre { --fond: #1d1a17; --surface: #25211d; --encre: #f2ece3; --doux: #a89e91; --trait: #3a342d; --survol: #2f2a24; --accent: #ff7a4d; --accent-doux: #3d2419; }
  .boite[hidden], [hidden] { display: none !important; }
  button { font: inherit; color: inherit; cursor: pointer; }
  .barre {
    display: flex; align-items: center; background: var(--fond); border: 1px solid var(--trait); border-radius: 999px;
    box-shadow: 0 6px 24px rgba(0,0,0,.2); padding: 4px; max-width: min(420px, calc(100vw - 40px));
  }
  .principal {
    display: flex; align-items: center; gap: 9px; min-width: 0; padding: 6px 12px 6px 8px; border-radius: 999px;
    color: var(--encre); text-decoration: none;
  }
  .principal:hover { background: var(--accent-doux); }
  .textes { display: flex; flex-direction: column; min-width: 0; }
  .lib { font-size: 11px; font-weight: 700; color: var(--accent); text-transform: uppercase; letter-spacing: .06em; }
  .morceau { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .fleche { color: var(--accent); font-weight: 700; flex: none; }
  .petit { border: 0; background: none; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; color: var(--doux); flex: none; font-size: 14px; }
  .petit:hover { background: var(--survol); color: var(--encre); }
  .rond { width: 44px; height: 44px; border-radius: 50%; border: 1px solid var(--trait); background: var(--fond); display: grid; place-items: center; box-shadow: 0 6px 24px rgba(0,0,0,.2); }
  .rond:hover { border-color: var(--accent); }
  .rond svg { width: 24px; height: 24px; }
  form { background: var(--fond); border: 1px solid var(--trait); border-radius: 14px; box-shadow: 0 10px 32px rgba(0,0,0,.22); padding: 12px; display: grid; gap: 7px; width: 280px; }
  .etiquette { font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: var(--doux); font-weight: 600; }
  input { font: inherit; color: var(--encre); background: var(--surface); border: 1px solid var(--trait); border-radius: 8px; padding: 7px 9px; outline: none; }
  input:focus { border-color: var(--accent); }
  .ligne { display: flex; gap: 6px; justify-content: space-between; align-items: center; }
  .btn { border: 1px solid var(--trait); background: var(--surface); border-radius: 8px; padding: 6px 12px; font-weight: 600; }
  .btn.plein { background: var(--accent); border-color: var(--accent); color: #fff; }
  .recherche { color: var(--doux); font-size: 12px; }
  .recherche:hover { color: var(--accent); }
</style>
<div class="boite" hidden>
  <form>
    <div class="etiquette">Corriger le morceau</div>
    <input name="artiste" placeholder="Artiste" aria-label="Artiste">
    <input name="titre" placeholder="Titre du morceau" aria-label="Titre du morceau">
    <div class="ligne">
      <a class="recherche" target="_blank" rel="noopener">Rechercher sur WhoSampled</a>
      <span><button class="btn annuler" type="button">Annuler</button> <button class="btn plein" type="submit">OK</button></span>
    </div>
  </form>
  <div class="barre">
    <a class="principal" target="_blank" rel="noopener" title="Ouvrir la page WhoSampled du morceau">
      ${DISQUE}
      <span class="textes"><span class="lib">Voir les samples</span><span class="morceau"></span></span>
      <span class="fleche">↗</span>
    </a>
    <button class="petit corriger" type="button" title="Pas le bon morceau ? Corriger" aria-label="Corriger le morceau">✎</button>
    <button class="petit reduire" type="button" title="Réduire" aria-label="Réduire">–</button>
  </div>
  <button class="rond" type="button" title="Samplé : voir les samples" aria-label="Ouvrir Samplé">${DISQUE}</button>
</div>`;

  const $ = (s) => racine.querySelector(s);
  const boite = $('.boite'), barre = $('.barre'), rond = $('.rond'), form = $('form');
  const principal = $('.principal'), libMorceau = $('.morceau');
  let morceau = { artiste: '', titre: '' };
  let reduit = false;
  let videoCourante = null;

  try { chrome.storage?.local?.get('reduit', (v) => { reduit = !!v?.reduit; majReduit(); }); } catch {}
  majReduit();

  function majReduit() { barre.hidden = reduit; rond.hidden = !reduit; if (reduit) form.hidden = true; }
  function reduire(v) { reduit = v; majReduit(); try { chrome.storage?.local?.set({ reduit: v }); } catch {} }
  rond.addEventListener('click', () => reduire(false));
  $('.reduire').addEventListener('click', () => reduire(true));
  $('.corriger').addEventListener('click', () => {
    form.hidden = !form.hidden;
    form.artiste.value = morceau.artiste; form.titre.value = morceau.titre;
    if (!form.hidden) form.titre.focus();
  });
  $('.annuler').addEventListener('click', () => { form.hidden = true; });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    form.hidden = true;
    definir({ artiste: form.artiste.value.trim(), titre: form.titre.value.trim() });
  });
  // Empêche les raccourcis clavier de YouTube (k, j, l, f…) pendant la saisie.
  for (const ev of ['keydown', 'keyup', 'keypress']) form.addEventListener(ev, (e) => e.stopPropagation());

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
    libMorceau.textContent = [m.titre, m.artiste].filter(Boolean).join(' — ') || 'Morceau inconnu';
    principal.title = 'Ouvrir ' + urlMorceau(m);
    principal.href = urlMorceau(m);
    $('.recherche').href = urlRecherche(m);
  }

  chrome.runtime.onMessage.addListener((msg, _s, repondre) => {
    if (msg?.type === 'adresse') repondre({ url: idVideo() && morceau.titre ? urlMorceau(morceau) : null });
  });

  /* ---------- Navigation YouTube (site à une seule page) ---------- */

  function idVideo() {
    const u = new URL(location.href);
    return u.pathname === '/watch' ? u.searchParams.get('v') : null;
  }

  async function surNavigation() {
    const id = idVideo();
    boite.classList.toggle('sombre', document.documentElement.hasAttribute('dark'));
    boite.hidden = !id || !!document.fullscreenElement;
    if (!id || id === videoCourante) return;
    videoCourante = id;
    form.hidden = true;
    libMorceau.textContent = 'Détection…';
    // Attend que YouTube ait mis à jour le titre de la nouvelle vidéo.
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 300));
      if (idVideo() !== id) return;
      if (document.querySelector(`ytd-watch-flexy[video-id="${id}"]`) && document.querySelector('ytd-watch-metadata h1')?.textContent?.trim()) break;
    }
    const m = detecter();
    if (m && m.titre) definir(m); else definir({ artiste: '', titre: '' });
  }

  document.documentElement.append(hote);
  document.addEventListener('yt-navigate-finish', surNavigation);
  document.addEventListener('fullscreenchange', () => { boite.hidden = !idVideo() || !!document.fullscreenElement; });
  surNavigation();
})();
