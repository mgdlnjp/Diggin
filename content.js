// Encart « Samplé » sur les pages vidéo YouTube : détecte le morceau, demande les samples
// au service worker et les affiche dans un coin. Isolé dans un Shadow DOM.
(() => {
  if (window.__sampleCharge) return;
  window.__sampleCharge = true;

  const ICONE = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><circle cx="12" cy="12" r="6.2" fill="none" stroke="var(--fond)" stroke-opacity=".35" stroke-width=".8"/><circle cx="12" cy="12" r="2.6" fill="var(--accent)"/></svg>';

  const hote = document.createElement('div');
  hote.id = 'sample-encart';
  const racine = hote.attachShadow({ mode: 'closed' });
  racine.innerHTML = `
<style>
  :host { all: initial; }
  .boite {
    --fond: #fbf8f2; --surface: #ffffff; --encre: #1a1714; --doux: #6f675d; --trait: #e8e1d5; --survol: #f3ede3;
    --accent: #d9481f; --accent-doux: #fbe4da;
    position: fixed; right: 20px; bottom: 20px; z-index: 2200;
    font: 13px/1.4 "Roboto", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: var(--encre);
  }
  .boite.sombre {
    --fond: #1d1a17; --surface: #25211d; --encre: #f2ece3; --doux: #a89e91; --trait: #3a342d; --survol: #2f2a24;
    --accent: #ff7a4d; --accent-doux: #3d2419;
  }
  .boite[hidden] { display: none; }
  button { font: inherit; color: inherit; cursor: pointer; }
  .pastille {
    display: inline-flex; align-items: center; gap: 8px; border: 1px solid var(--trait); background: var(--fond);
    border-radius: 999px; padding: 8px 14px 8px 10px; font-weight: 600; box-shadow: 0 6px 24px rgba(0,0,0,.18);
  }
  .pastille:hover { border-color: var(--accent); }
  .compte { background: var(--accent); color: #fff; border-radius: 999px; padding: 0 7px; font-size: 12px; min-width: 20px; text-align: center; }
  .compte.zero { background: var(--trait); color: var(--doux); }
  .panneau {
    width: 340px; max-height: min(62vh, 560px); display: flex; flex-direction: column; background: var(--fond);
    border: 1px solid var(--trait); border-radius: 14px; box-shadow: 0 12px 40px rgba(0,0,0,.25); overflow: hidden;
  }
  .panneau[hidden], .pastille[hidden] { display: none; }
  .tete { display: flex; align-items: center; gap: 8px; padding: 12px 12px 10px 14px; border-bottom: 1px solid var(--trait); }
  .marque { display: flex; align-items: center; gap: 7px; font-weight: 700; font-size: 14px; flex: 1; color: var(--encre); }
  .marque svg { color: var(--encre); }
  .icone-btn { border: 0; background: none; width: 28px; height: 28px; border-radius: 8px; display: grid; place-items: center; color: var(--doux); font-size: 16px; }
  .icone-btn:hover { background: var(--survol); color: var(--encre); }
  .morceau { padding: 10px 14px; border-bottom: 1px solid var(--trait); display: flex; gap: 8px; align-items: flex-start; }
  .morceau .txt { flex: 1; min-width: 0; }
  .etiquette { font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: var(--doux); font-weight: 600; }
  .titre-morceau { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lien-discret { border: 0; background: none; color: var(--doux); font-size: 12px; padding: 2px 0; text-decoration: underline; text-underline-offset: 2px; }
  .lien-discret:hover { color: var(--accent); }
  form { display: grid; gap: 6px; padding: 10px 14px; border-bottom: 1px solid var(--trait); }
  form[hidden] { display: none; }
  input { font: inherit; color: var(--encre); background: var(--surface); border: 1px solid var(--trait); border-radius: 8px; padding: 7px 9px; outline: none; }
  input:focus { border-color: var(--accent); }
  .ligne-btn { display: flex; gap: 6px; justify-content: flex-end; }
  .btn { border: 1px solid var(--trait); background: var(--surface); border-radius: 8px; padding: 6px 12px; font-weight: 600; }
  .btn.plein { background: var(--accent); border-color: var(--accent); color: #fff; }
  .corps { overflow-y: auto; padding: 4px 0 8px; }
  h3 { margin: 12px 14px 4px; font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: var(--doux); font-weight: 600; }
  ul { list-style: none; margin: 0; padding: 0 6px; }
  li { display: flex; align-items: center; gap: 8px; padding: 7px 8px; border-radius: 9px; }
  li:hover { background: var(--survol); }
  .info { flex: 1; min-width: 0; }
  .t { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .a { color: var(--doux); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tag { font-size: 10.5px; color: var(--accent); background: var(--accent-doux); border-radius: 5px; padding: 0 5px; margin-left: 4px; font-weight: 600; }
  .actions { display: flex; gap: 2px; flex: none; }
  .actions a { color: var(--doux); text-decoration: none; font-size: 11.5px; font-weight: 600; border-radius: 6px; padding: 4px 6px; }
  .actions a:hover { color: var(--accent); background: var(--accent-doux); }
  .actions a.ecouter { color: var(--accent); }
  .msg { margin: 14px; color: var(--doux); }
  .msg strong { color: var(--encre); }
  .alerte { margin: 10px 14px 0; padding: 9px 11px; border-radius: 9px; background: var(--accent-doux); color: var(--encre); font-size: 12.5px; }
  .alerte button { border: 0; background: none; color: var(--accent); font-weight: 700; padding: 0; text-decoration: underline; }
  .pied { border-top: 1px solid var(--trait); padding: 9px 14px; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .pied a { color: var(--accent); font-weight: 600; text-decoration: none; font-size: 12.5px; }
  .pied a:hover { text-decoration: underline; }
  .source { color: var(--doux); font-size: 11px; }
  .chargement { display: flex; gap: 4px; margin: 18px 14px; align-items: center; color: var(--doux); }
  .chargement i { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); animation: rebond 1s infinite ease-in-out; }
  .chargement i:nth-child(2) { animation-delay: .15s; } .chargement i:nth-child(3) { animation-delay: .3s; }
  @keyframes rebond { 0%, 80%, 100% { opacity: .25; transform: translateY(0); } 40% { opacity: 1; transform: translateY(-3px); } }
  @media (prefers-reduced-motion: reduce) { .chargement i { animation: none; opacity: .7; } }
</style>
<div class="boite" hidden>
  <button class="pastille" type="button" aria-label="Ouvrir Samplé">${ICONE}<span>Samplé</span><span class="compte zero">…</span></button>
  <section class="panneau" hidden aria-label="Samples du morceau">
    <div class="tete">
      <div class="marque">${ICONE}Samplé</div>
      <button class="icone-btn reduire" type="button" aria-label="Réduire" title="Réduire">–</button>
    </div>
    <div class="morceau">
      <div class="txt"><div class="etiquette">Morceau détecté</div><div class="titre-morceau"></div></div>
      <button class="lien-discret corriger" type="button">Corriger</button>
    </div>
    <form>
      <input name="artiste" placeholder="Artiste" aria-label="Artiste">
      <input name="titre" placeholder="Titre du morceau" aria-label="Titre du morceau">
      <div class="ligne-btn"><button class="btn annuler" type="button">Annuler</button><button class="btn plein" type="submit">Chercher</button></div>
    </form>
    <div class="corps"></div>
    <div class="pied"><span class="source"></span><a class="whosampled" target="_blank" rel="noopener">Chercher sur WhoSampled ↗</a></div>
  </section>
</div>`;

  const $ = (s) => racine.querySelector(s);
  const boite = $('.boite'), pastille = $('.pastille'), panneau = $('.panneau'), compte = $('.compte');
  const corps = $('.corps'), form = $('form'), titreMorceau = $('.titre-morceau');
  let morceau = { artiste: '', titre: '' };
  let ouvert = false;
  let videoCourante = null;
  let jeton = 0;

  try { chrome.storage.local.get('ouvert', (v) => { ouvert = !!v.ouvert; majOuverture(); }); } catch {}

  function majOuverture() {
    pastille.hidden = ouvert;
    panneau.hidden = !ouvert;
  }
  function basculer(v) {
    ouvert = v; majOuverture();
    try { chrome.storage.local.set({ ouvert: v }); } catch {}
  }
  pastille.addEventListener('click', () => basculer(true));
  $('.reduire').addEventListener('click', () => basculer(false));
  $('.corriger').addEventListener('click', () => {
    form.hidden = !form.hidden;
    form.artiste.value = morceau.artiste; form.titre.value = morceau.titre;
    if (!form.hidden) form.titre.focus();
  });
  $('.annuler').addEventListener('click', () => { form.hidden = true; });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    form.hidden = true;
    lancer({ artiste: form.artiste.value.trim(), titre: form.titre.value.trim() });
  });
  // Empêche les raccourcis clavier de YouTube (k, j, l, f…) pendant la saisie.
  for (const ev of ['keydown', 'keyup', 'keypress']) form.addEventListener(ev, (e) => e.stopPropagation());

  /* ---------- Détection du morceau ---------- */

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

  /* ---------- Affichage ---------- */

  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const rechercheYT = (i) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(`${i.artiste} ${i.titre}`.trim());

  function fusion(...listes) {
    const vus = new Map();
    for (const [source, liste] of listes) for (const i of liste || []) {
      const k = norm(i.titre) + '|' + norm(i.artiste).split(' ')[0];
      if (!vus.has(k)) vus.set(k, { ...i, source });
    }
    return [...vus.values()];
  }

  function liste(titre, items) {
    const frag = document.createDocumentFragment();
    frag.append(el('h3', null, `${titre} · ${items.length}`));
    const ul = el('ul');
    for (const i of items) {
      const li = el('li');
      const info = el('div', 'info');
      const t = el('div', 't', i.titre);
      if (i.relation === 'interpolation') t.append(el('span', 'tag', 'interpolation'));
      info.append(t, el('div', 'a', [i.artiste, i.annee].filter(Boolean).join(' · ')));
      const actions = el('div', 'actions');
      const ec = el('a', 'ecouter', '▶ Écouter'); ec.href = rechercheYT(i); ec.title = 'Chercher sur YouTube';
      const src = el('a', null, i.source); src.href = i.url; src.target = '_blank'; src.rel = 'noopener'; src.title = 'Voir la fiche';
      actions.append(ec, src);
      li.append(info, actions);
      ul.append(li);
    }
    frag.append(ul);
    return frag;
  }

  function afficher(res) {
    corps.replaceChildren();
    if (res.erreur) { corps.append(el('p', 'msg', res.erreur)); majCompte(null); return; }
    const g = res.genius || {}, mb = res.mb || {};
    if (g.sansCle) {
      const a = el('div', 'alerte');
      a.append('Ajoute ta clé Genius pour trouver beaucoup plus de samples. ');
      const b = el('button', null, 'Ouvrir les réglages'); b.type = 'button';
      b.addEventListener('click', () => chrome.runtime.sendMessage({ type: 'reglages' }));
      a.append(b); corps.append(a);
    } else if (g.erreur) corps.append(el('div', 'alerte', g.erreur));
    if (mb.erreur) corps.append(el('div', 'alerte', mb.erreur));

    const samples = fusion(['Genius', g.samples], ['MusicBrainz', mb.samples]);
    const par = fusion(['Genius', g.samplePar], ['MusicBrainz', mb.samplePar]);
    if (samples.length) corps.append(liste('Ce morceau sample', samples));
    if (par.length) corps.append(liste('Samplé dans', par));
    if (!samples.length && !par.length) {
      const p = el('p', 'msg');
      p.append(el('strong', null, 'Aucun sample connu. '), 'Vérifie le morceau avec « Corriger », ou cherche sur WhoSampled.');
      corps.append(p);
    }
    $('.source').textContent = g.trouve ? `Genius : ${g.trouve.titre} — ${g.trouve.artiste}` : '';
    majCompte(samples.length + par.length);
  }

  function majCompte(n) {
    compte.textContent = n == null ? '!' : String(n);
    compte.classList.toggle('zero', !n);
  }

  async function lancer(m) {
    morceau = m;
    const moi = ++jeton;
    titreMorceau.textContent = [m.artiste, m.titre].filter(Boolean).join(' — ') || 'Inconnu';
    titreMorceau.title = titreMorceau.textContent;
    $('.whosampled').href = 'https://www.whosampled.com/search/?q=' + encodeURIComponent(`${m.artiste} ${m.titre}`.trim());
    $('.source').textContent = '';
    corps.replaceChildren();
    const ch = el('div', 'chargement'); ch.append(el('i'), el('i'), el('i'), ' Recherche des samples…');
    corps.append(ch);
    compte.textContent = '…'; compte.classList.add('zero');
    let res;
    try { res = await chrome.runtime.sendMessage({ type: 'chercher', ...m }); }
    catch { res = { erreur: 'Extension rechargée : actualise la page YouTube.' }; }
    if (moi === jeton) afficher(res || { erreur: 'Pas de réponse.' });
  }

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
    // Attend que YouTube ait mis à jour le titre de la nouvelle vidéo.
    let m = null;
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 300));
      if (idVideo() !== id) return;
      const h1 = document.querySelector('ytd-watch-metadata h1')?.textContent?.trim();
      if (h1 && document.querySelector(`ytd-watch-flexy[video-id="${id}"]`)) { m = detecter(); break; }
    }
    m = m || detecter();
    if (m && m.titre) lancer(m);
  }

  document.documentElement.append(hote);
  document.addEventListener('yt-navigate-finish', surNavigation);
  document.addEventListener('fullscreenchange', () => { boite.hidden = !idVideo() || !!document.fullscreenElement; });
  surNavigation();
})();
