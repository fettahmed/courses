/* Toutes les applis du même compte GitHub partagent la mémoire du navigateur : chaque clé commence par l'id de l'appli. */
const CLE = 'courses.donnees';
const $ = (id) => document.getElementById(id);
let lignes = []; /* [{ texte, fait }] : fait = déjà dans le panier */
try { const l = JSON.parse(localStorage.getItem(CLE)); if (Array.isArray(l)) lignes = l; } catch { /* mémoire vide ou illisible */ }

function bulle(texte, action) {
  const b = $('bulle'); b.textContent = texte;
  if (action) { const x = document.createElement('button'); x.textContent = action.t; x.onclick = action.f; b.append(x); }
  b.className = 'vu'; clearTimeout(bulle.m); if (!action?.reste) bulle.m = setTimeout(() => { b.className = ''; }, action ? 6000 : 2500);
}
function garder() { try { localStorage.setItem(CLE, JSON.stringify(lignes)); } catch { bulle('Enregistrement impossible sur ce téléphone'); } }
const pluriel = (n, un, plusieurs) => n + ' ' + (n > 1 ? plusieurs : un);
function changer() { garder(); afficher(); }
function supprimer(l) {
  const i = lignes.indexOf(l); if (i < 0) return; lignes.splice(i, 1); changer();
  bulle('Supprimé', { t: 'Annuler', f: () => { lignes.splice(i, 0, l); changer(); $('bulle').className = ''; } });
}
function ligne(l) {
  const li = document.createElement('li'), la = document.createElement('label'), c = document.createElement('input'), s = document.createElement('span'), x = document.createElement('button');
  c.type = 'checkbox'; c.checked = l.fait; c.onchange = () => { l.fait = c.checked; changer(); };
  s.textContent = l.texte; /* jamais innerHTML avec un texte saisi */
  x.textContent = '✕'; x.setAttribute('aria-label', 'Supprimer ' + l.texte); x.onclick = () => supprimer(l);
  la.append(c, s); li.append(la, x); return li;
}
function afficher() {
  const reste = lignes.filter((l) => !l.fait), panier = lignes.filter((l) => l.fait);
  $('vide').hidden = lignes.length > 0; $('fini').hidden = reste.length > 0 || panier.length === 0;
  $('blocReste').hidden = reste.length === 0; $('blocPanier').hidden = panier.length === 0; $('envoyer').hidden = reste.length === 0;
  $('titreReste').textContent = pluriel(reste.length, 'article à prendre', 'articles à prendre');
  $('titrePanier').textContent = 'Dans le panier : ' + panier.length;
  $('reste').replaceChildren(...reste.map(ligne)); $('panier').replaceChildren(...panier.map(ligne));
}
$('ajout').onsubmit = (e) => {
  e.preventDefault(); const t = $('texte').value.trim(); $('texte').value = ''; $('texte').focus(); if (!t) return;
  const deja = lignes.find((l) => l.texte.toLowerCase() === t.toLowerCase());
  if (deja && !deja.fait) return bulle('Déjà dans la liste');
  if (deja) deja.fait = false; else lignes.push({ texte: t, fait: false });
  changer();
};
$('vider').onclick = () => {
  const otes = lignes.filter((l) => l.fait); lignes = lignes.filter((l) => !l.fait); changer();
  bulle(pluriel(otes.length, 'article retiré', 'articles retirés'), { t: 'Annuler', f: () => { lignes.push(...otes); changer(); $('bulle').className = ''; } });
};
/* Envoie les articles restants sous forme de message, pas l'appli. */
$('envoyer').onclick = async () => {
  const text = 'Courses :\n' + lignes.filter((l) => !l.fait).map((l) => '- ' + l.texte).join('\n');
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); bulle('Liste copiée'); } } catch (e) { if (e.name !== 'AbortError') bulle('Envoi impossible'); }
};
$('partager').onclick = async () => {
  const url = location.origin + location.pathname;
  try { if (navigator.share) await navigator.share({ title: document.title, url }); else { await navigator.clipboard.writeText(url); bulle('Lien copié'); } } catch (e) { if (e.name !== 'AbortError') bulle(url); }
};
$('sauver').onclick = async () => {
  const f = new File([JSON.stringify(lignes, null, 1)], 'courses-sauvegarde.json', { type: 'application/json' });
  try { if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
$('restaurer').onchange = async (e) => {
  try {
    const l = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(l) || !l.every((x) => typeof x.texte === 'string')) throw 0;
    if (lignes.length && !confirm('Remplacer la liste actuelle ?')) return;
    lignes = l.map((x) => ({ texte: x.texte, fait: !!x.fait })); changer(); bulle('Restauré');
  } catch { bulle("Ce fichier n'est pas une sauvegarde de l'appli"); } finally { e.target.value = ''; }
};
afficher();

/* Hors réseau et mise à jour automatique */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const deja = !!navigator.serviceWorker.controller; let dit = false;
  navigator.serviceWorker.register('sw.js').then((r) => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (deja && !dit) { dit = true; bulle('Nouvelle version', { t: 'Afficher', reste: true, f: () => location.reload() }); } });
}
