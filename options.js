const champ = document.getElementById('cle');
const etat = document.getElementById('etat');
const dire = (txt, cls = '') => { etat.textContent = txt; etat.className = cls; };

chrome.storage.local.get('cleGenius', ({ cleGenius }) => {
  if (cleGenius) { champ.value = cleGenius; dire('Clé enregistrée.', 'ok'); }
});

document.getElementById('voir').addEventListener('click', (e) => {
  const cache = champ.type === 'password';
  champ.type = cache ? 'text' : 'password';
  e.target.textContent = cache ? 'Masquer' : 'Afficher';
});

document.getElementById('f').addEventListener('submit', async (e) => {
  e.preventDefault();
  const cle = champ.value.trim();
  if (!cle) return dire('Colle d\'abord ta clé.', 'ko');
  dire('Test en cours…');
  const r = await chrome.runtime.sendMessage({ type: 'testerCle', cle });
  if (r?.ok) {
    await chrome.storage.local.set({ cleGenius: cle });
    dire('Clé valide et enregistrée. Actualise ta page YouTube.', 'ok');
  } else dire(r?.erreur || 'La clé ne marche pas.', 'ko');
});

document.getElementById('effacer').addEventListener('click', async () => {
  await chrome.storage.local.remove('cleGenius');
  champ.value = '';
  dire('Clé effacée.');
});
