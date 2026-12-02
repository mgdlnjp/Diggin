// Service worker : interroge Genius (clé de l'utilisateur) et MusicBrainz (sans clé).
// Les appels passent ici, et non dans la page YouTube, pour éviter les blocages CORS
// et pour que la clé Genius ne soit jamais exposée à la page.

const cache = new Map(); // requête -> résultat (vidé quand Chrome endort le service worker)
const MB_DELAI = 1100; // MusicBrainz demande au plus 1 requête par seconde
let dernierAppelMB = 0;

chrome.runtime.onMessage.addListener((msg, _sender, repondre) => {
  if (msg?.type === 'chercher') {
    chercher(msg.artiste || '', msg.titre || '').then(repondre, (e) => repondre({ erreur: String(e?.message || e) }));
    return true; // réponse asynchrone
  }
  if (msg?.type === 'reglages') chrome.runtime.openOptionsPage();
  if (msg?.type === 'testerCle') {
    appelGenius('/search?q=daft%20punk', msg.cle).then(() => repondre({ ok: true }), (e) => repondre({ ok: false, erreur: e.message }));
    return true;
  }
});

chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

async function chercher(artiste, titre) {
  const cleCache = `${artiste}|${titre}`.toLowerCase();
  if (cache.has(cleCache)) return cache.get(cleCache);
  const { cleGenius } = await chrome.storage.local.get('cleGenius');
  const [genius, mb] = await Promise.allSettled([
    cleGenius ? viaGenius(artiste, titre, cleGenius) : Promise.resolve({ sansCle: true }),
    viaMusicBrainz(artiste, titre),
  ]);
  const res = {
    genius: genius.status === 'fulfilled' ? genius.value : { erreur: genius.reason?.message || 'Erreur Genius' },
    mb: mb.status === 'fulfilled' ? mb.value : { erreur: mb.reason?.message || 'Erreur MusicBrainz' },
  };
  if (!res.genius.erreur && !res.genius.sansCle && !res.mb.erreur) cache.set(cleCache, res);
  return res;
}

/* ---------- Genius ---------- */

async function appelGenius(chemin, cle) {
  const r = await fetch('https://api.genius.com' + chemin, { headers: { Authorization: 'Bearer ' + cle } });
  if (r.status === 401) throw new Error('Clé Genius refusée : vérifie-la dans les réglages.');
  if (!r.ok) throw new Error('Genius ne répond pas (' + r.status + ').');
  return (await r.json()).response;
}

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

function score(hit, artiste, titre) {
  const t = norm(hit.title || ''), a = norm(hit.primary_artist?.name || '');
  const nt = norm(titre), na = norm(artiste);
  let s = 0;
  if (t === nt) s += 3; else if (nt && t && (t.includes(nt) || nt.includes(t))) s += 2;
  if (na && a && (a === na || a.includes(na) || na.includes(a))) s += 2;
  if (/remix|instrumental|live|translation|traduction|romanized/i.test(hit.title || '') && !/remix|live/i.test(titre)) s -= 1;
  return s;
}

const RELATIONS = { samples: 'sample', interpolates: 'interpolation', sampled_in: 'sample', interpolated_by: 'interpolation' };

function chanson(s) {
  return {
    titre: s.title,
    artiste: s.primary_artist?.name || s.artist_names || '',
    annee: String(s.release_date_components?.year || (s.release_date_for_display || '').match(/\d{4}/)?.[0] || ''),
    url: s.url,
  };
}

async function viaGenius(artiste, titre, cle) {
  const q = encodeURIComponent(`${artiste} ${titre}`.trim());
  const rech = await appelGenius('/search?q=' + q, cle);
  const hits = (rech.hits || []).filter((h) => h.type === 'song').map((h) => h.result);
  const vide = { trouve: null, samples: [], samplePar: [] };
  if (!hits.length) return vide;
  const meilleur = hits.map((h) => ({ h, s: score(h, artiste, titre) })).sort((x, y) => y.s - x.s)[0];
  if (meilleur.s < 2) return vide;
  const { song } = await appelGenius(`/songs/${meilleur.h.id}?text_format=plain`, cle);
  const samples = [], samplePar = [];
  for (const rel of song.song_relationships || []) {
    const type = rel.relationship_type || rel.type;
    if (!(type in RELATIONS)) continue;
    const cible = type === 'samples' || type === 'interpolates' ? samples : samplePar;
    for (const s of rel.songs || []) cible.push({ ...chanson(s), relation: RELATIONS[type] });
  }
  return { trouve: chanson(song), samples, samplePar };
}

/* ---------- MusicBrainz ---------- */

async function appelMB(chemin, essai = 1) {
  const attente = dernierAppelMB + MB_DELAI - Date.now();
  dernierAppelMB = Date.now() + Math.max(0, attente);
  if (attente > 0) await new Promise((r) => setTimeout(r, attente));
  const r = await fetch('https://musicbrainz.org/ws/2' + chemin + (chemin.includes('?') ? '&' : '?') + 'fmt=json', {
    headers: { Accept: 'application/json' },
  });
  if (r.status === 503 && essai < 2) {
    await new Promise((res) => setTimeout(res, 2000));
    return appelMB(chemin, essai + 1);
  }
  if (r.status === 503) throw new Error('MusicBrainz est surchargé pour le moment : réessaie un peu plus tard.');
  if (!r.ok) throw new Error('MusicBrainz ne répond pas (' + r.status + ').');
  return r.json();
}

const echap = (s) => s.replace(/(["\\])/g, '\\$1');

async function viaMusicBrainz(artiste, titre) {
  const vide = { samples: [], samplePar: [] };
  if (!titre) return vide;
  let q = `recording:"${echap(titre)}"`;
  if (artiste) q += ` AND artist:"${echap(artiste)}"`;
  const rech = await appelMB('/recording?limit=3&query=' + encodeURIComponent(q));
  const rec = (rech.recordings || []).find((r) => r.score >= 90);
  if (!rec) return vide;
  const det = await appelMB(`/recording/${rec.id}?inc=recording-rels+artist-credits`);
  const samples = [], samplePar = [];
  for (const rel of det.relations || []) {
    if (rel.type !== 'samples material' || !rel.recording) continue;
    const r = rel.recording;
    const item = {
      titre: r.title,
      artiste: (r['artist-credit'] || []).map((c) => c.name + (c.joinphrase || '')).join(''),
      annee: (r['first-release-date'] || '').slice(0, 4),
      url: 'https://musicbrainz.org/recording/' + r.id,
      relation: 'sample',
    };
    (rel.direction === 'backward' ? samplePar : samples).push(item);
  }
  return { samples, samplePar };
}
