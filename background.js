// Clic sur l'icône de l'extension : récupère auprès de la page YouTube l'adresse
// WhoSampled du morceau en cours, puis l'ouvre dans un nouvel onglet.
chrome.action.onClicked.addListener(async (tab) => {
  let url = 'https://www.whosampled.com/';
  try {
    const r = await chrome.tabs.sendMessage(tab.id, { type: 'adresse' });
    if (r?.url) url = r.url;
  } catch {
    // Pas sur YouTube, ou page ouverte avant l'installation : on ouvre l'accueil de WhoSampled.
  }
  chrome.tabs.create({ url, index: tab.index + 1 });
});
