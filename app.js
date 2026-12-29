/* Affichage. Toutes les applis du même compte GitHub partagent la mémoire du navigateur : chaque clé commence par « courses ». */
const CLE = 'courses.v2', ANCIENNE = 'courses.donnees';
const $ = (id) => document.getElementById(id);
const L = Logique;
let onglet = 'courses', magasin = null, semaine = 0, filtre = 'tout', recherche = '';
let d = charger();

/* ---------- Enregistrement ---------- */
function charger() {
  let brut = null; try { brut = localStorage.getItem(CLE); } catch { /* mémoire interdite */ }
  if (brut) {
    try { const x = L.verifier(JSON.parse(brut)); if (x) return x; } catch { /* illisible */ }
    try { localStorage.setItem(CLE + '.illisible', brut); } catch { /* tant pis */ }
  }
  const neuf = L.exemples();
  try { const l = JSON.parse(localStorage.getItem(ANCIENNE)); if (Array.isArray(l)) L.reprendreAncienne(neuf, l); } catch { /* pas d'ancienne liste */ }
  return neuf;
}
function garder() { try { localStorage.setItem(CLE, JSON.stringify(d)); } catch { bulle('Enregistrement impossible sur ce téléphone'); } }
function changer() { garder(); afficher(); }

/* ---------- Petites briques. Tout texte saisi passe par textContent. ---------- */
const TRACES = {
  plus: 'M12 5v14M5 12h14', moins: 'M5 12h14', points: 'M5 12h.01M12 12h.01M19 12h.01',
  corbeille: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', partager: 'M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1',
  magasin: 'M4 10v10h16V10M3 10l2-6h14l2 6M3 10c0 3 4.500 3 4.500 0 0 3 4.500 3 4.500 0 0 3 4.500 3 4.500 0 0 3 4.500 3 4.500 0M10 20v-5h4v5',
  coche: 'M5 12.500l4.500 4.500L19 7.500', courses: 'M3 4h2.500l2.500 11h10l2-8H6.500M9.500 20h.01M16.500 20h.01', placards: 'M5 3h14v18H5zM12 3v18M9.500 11v2M14.500 11v2',
  menus: 'M4 6h16v15H4zM4 10.500h16M8 3v5M16 3v5', plats: 'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-8M17 13c-3 0-3-10 0-10z',
};
function icone(nom) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', TRACES[nom]); if (nom === 'points') s.classList.add('gros'); s.append(p); return s;
}
function el(balise, props = {}, ...enfants) {
  const e = document.createElement(balise);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'k') e.dataset.k = v; else if (k.startsWith('aria') || k === 'role') e.setAttribute(k, v); else e[k] = v;
  }
  e.append(...enfants.flat().filter((x) => x !== null && x !== undefined && x !== false)); return e;
}
/* « k » sert à remettre le curseur au même endroit après un réaffichage. */
const bouton = (texte, onclick, props = {}) => el('button', { type: 'button', onclick, k: texte, ...props }, texte);
const boutonIcone = (nom, titre, onclick, classe = '') => el('button', { type: 'button', className: 'ic ' + classe, onclick, k: titre, 'aria-label': titre }, icone(nom));
const choix = (options, valeur, onchange, props = {}) => {
  const s = el('select', props, options.map(([v, t]) => el('option', { value: v }, t))); s.value = valeur; s.onchange = () => onchange(s.value); return s;
};
const champ = (titre, controle) => el('label', { className: 'champ' }, el('span', {}, titre), controle);
const segments = (options, valeur, choisir) => el('div', { className: 'segments', role: 'group' }, options.map(([v, t]) => bouton(t, () => choisir(v), { 'aria-pressed': String(v === valeur) })));
const bloc = (titre, lignes, classe = '') => el('section', { className: classe }, titre && el('h2', {}, titre), el('ul', {}, lignes.map((l) => el('li', {}, l))));
const parNom = (l) => [...l].sort((a, b) => L.trier(a.nom, b.nom));
const optionsRayon = RAYONS.map((r) => [r.id, r.titre]);
const optionsEnseigne = (premier) => [['', premier], ...parNom(d.enseignes).map((e) => [e.id, e.nom])];
const nomEnseigne = (id) => d.enseignes.find((e) => e.id === id)?.nom || "N'importe où";
const existe = (nom, saufId) => d.produits.some((p) => p.id !== saufId && L.normaliser(p.nom) === L.normaliser(nom));
function remplir(zone, ...contenu) {
  const k = zone.contains(document.activeElement) ? document.activeElement.dataset.k : null;
  zone.replaceChildren(...contenu.flat().filter(Boolean));
  if (k) zone.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
}

function bulle(texte, action) {
  const b = $('bulle'); b.textContent = texte; (feuilles.at(-1) || document.body).append(b);
  if (action) b.append(el('button', { type: 'button', onclick: action.f }, action.t));
  b.className = 'vu'; clearTimeout(bulle.m); if (!action) bulle.m = setTimeout(() => { b.className = ''; }, 3000);
}

/* ---------- Feuilles et questions ---------- */
const feuilles = [];
function feuille(titre, { fermer = 'Terminé', valider, classe = '', apres } = {}) {
  const f = el('dialog', { className: classe, 'aria-label': titre }), corps = el('div', { className: 'corps' });
  const fin = () => f.close();
  const ok = valider && bouton('Enregistrer', () => valider(), { className: 'lien fort-texte' });
  f.append(el('header', {}, bouton(fermer, fin, { className: 'lien' }), el('strong', {}, titre), ok || el('span')), corps);
  f.onclose = () => { feuilles.splice(feuilles.indexOf(f), 1); if (f.contains($('bulle'))) { $('bulle').className = ''; document.body.append($('bulle')); } f.remove(); apres?.(); afficher(); };
  document.body.append(f); feuilles.push(f); f.showModal(); return { corps, fin, ok };
}
function demander(titre, message, oui, danger = true) {
  return new Promise((reponse) => {
    let r = false; const f = el('dialog', { className: 'question', role: 'alertdialog', 'aria-label': titre });
    f.append(el('strong', {}, titre), el('p', {}, message), bouton(oui, () => { r = true; f.close(); }, { className: danger ? 'danger' : 'fort' }), bouton('Annuler', () => f.close()));
    f.onclose = () => { feuilles.splice(feuilles.indexOf(f), 1); f.remove(); reponse(r); };
    document.body.append(f); feuilles.push(f); f.showModal(); f.lastChild.focus();
  });
}
const supprimerProduit = async (p) => {
  if (!await demander('Supprimer ce produit ?', `« ${p.nom} » disparaîtra pour de bon : liste, placards et plats qui l'utilisent.`, 'Supprimer')) return false;
  L.supprimerProduit(d, p.id); changer(); return true;
};

/* ---------- Courses ---------- */
function ecranCourses() {
  if (!d.enseignes.some((e) => e.id === magasin)) magasin = null;
  const besoins = L.besoins(d), liste = parNom(d.produits.filter((p) => L.estDansListe(p, besoins)));
  const autres = liste.filter((p) => !L.seVoit(p, magasin)).length, pris = liste.filter((p) => p.pris), restants = liste.filter((p) => !p.pris);
  const attendus = liste.filter((p) => p.pris || p.nombre > 0), texte = L.texteAPartager(liste, d.enseignes), ligne = (p) => ligneCourse(p, besoins.get(p.id) || []);
  const partager = boutonIcone('partager', 'Partager la liste', () => envoyer({ title: 'Liste de courses', text: texte }, 'Liste copiée')); partager.disabled = !texte;
  return [
    entete('Courses', partager, boutonIcone('plus', 'Ajouter un produit', feuilleAjout)),
    el('div', { className: 'magasin' }, champ('Magasin', choix(optionsEnseigne('Toutes les enseignes'), magasin || '', (v) => { magasin = v || null; try { sessionStorage.setItem('courses.magasin', v); } catch { /* idem */ } afficher(); }, { k: 'Magasin' })),
      boutonIcone('magasin', 'Gérer les enseignes', feuilleEnseignes)),
    attendus.length > 0 && el('div', { className: 'avance' }, el('strong', {}, `${pris.length} sur ${attendus.length} dans le chariot`), el('progress', { max: attendus.length, value: pris.length, 'aria-label': 'Produits dans le chariot' })),
    autres > 0 && el('p', { className: 'note' }, autres === 1 ? '1 produit est prévu dans une autre enseigne, indiquée en rouge.' : `${autres} produits sont prévus dans d'autres enseignes, indiquées en rouge.`),
    !liste.length && el('p', { className: 'vide' }, el('strong', {}, 'Rien à acheter'), 'Indiquez ce qui manque dans Placards, prévoyez vos repas dans Menus, ou touchez + pour ajouter un produit.'),
    ...RAYONS.map((r) => { const l = restants.filter((p) => p.rayon === r.id); return l.length > 0 && bloc(`${r.icone} ${r.titre}`, l.map(ligne)); }),
    pris.length > 0 && bloc('Déjà pris', pris.map(ligne), 'pris'),
    pris.length > 0 && el('div', { className: 'fin' }, bouton("J'ai fini mes courses", async () => {
      const m = "Ils seront notés « J'en ai »." + (restants.length ? ` Les produits non pris restent sur la liste (${restants.length}).` : '');
      if (await demander('Ranger les produits pris ?', m, 'Ranger dans mes placards', false)) { L.terminer(liste); changer(); }
    }, { className: 'fort' })),
  ];
}
function ligneCourse(p, besoins) {
  const jour = (r) => dateDe(r.jour).toLocaleDateString('fr-FR', { weekday: 'short' });
  const c = el('button', { type: 'button', className: 'cocher', role: 'checkbox', 'aria-checked': String(p.pris), k: 'course ' + p.id, onclick: () => { p.pris = !p.pris; navigator.vibrate?.(10); changer(); } },
    el('span', { className: 'rond' }, p.pris && icone('coche')),
    el('span', {}, el('span', { className: 'nom' }, p.pris && p.nombre > 1 ? `${p.nom} × ${p.nombre}` : p.nom), p.quantite && el('b', {}, p.quantite),
      besoins.length > 0 && el('small', {}, 'Pour : ' + besoins.map((b) => `${b.plat.nom} (${jour(b.repas)})`).join(', '))));
  const retirer = async () => {
    const menu = besoins.length > 0;
    if (await demander('Enlever de la liste ?', menu ? `« ${p.nom} » est prévu dans un menu : il sera noté « J'en ai ».` : `« ${p.nom} » reste dans vos placards.`, 'Enlever')) { L.retirer(p, menu); changer(); }
  };
  const haut = el('div', { className: 'rang' }, c, boutonIcone('points', 'Plus de choix pour ' + p.nom, () => feuilleActions(p)), boutonIcone('corbeille', 'Enlever ' + p.nom, retirer, 'rouge'));
  if (p.pris) return haut;
  const vert = !magasin || L.estChoisi(p, magasin);
  const s = choix(optionsEnseigne("N'importe où"), p.enseigne || '', (v) => { p.enseigne = v || null; changer(); }, { className: 'enseigne ' + (vert ? 'vert' : 'rouge'), 'aria-label': 'Enseigne de ' + p.nom, k: 'enseigne ' + p.id });
  const regler = (n) => () => { L.regler(p, n, magasin); changer(); };
  const moins = boutonIcone('moins', 'Moins de ' + p.nom, regler(-1)), plus = boutonIcone('plus', 'Plus de ' + p.nom, regler(1)); moins.disabled = p.nombre <= 0; plus.disabled = p.nombre >= L.MAX;
  return [haut, el('div', { className: 'rang bas' }, s, el('div', { className: 'nombre' }, moins, el('output', { 'aria-label': `Quantité de ${p.nom} : ${p.nombre}` }, String(p.nombre)), plus))];
}
function feuilleActions(p) {
  const f = feuille(p.nom, { fermer: 'Fermer' });
  f.corps.append(el('div', { className: 'pile' }, bouton("J'en ai déjà", () => { L.declarer(p, 'enStock'); changer(); f.fin(); }), bouton('Modifier le produit', () => { f.fin(); feuilleProduit(p); })));
}
function feuilleAjout() {
  selecteur('Ajouter à la liste', (p) => p.aAcheter, (p) => { p.aAcheter = !p.aAcheter; L.oublierZero(p); if (p.aAcheter) L.attribuer(p, magasin); garder(); }, { suppression: true });
}
function feuilleEnseignes() {
  const f = feuille('Enseignes'), nom = el('input', { placeholder: 'Nom du magasin', 'aria-label': 'Nom du magasin', maxLength: 40, autocomplete: 'off' }), err = el('p', { className: 'erreur', role: 'alert' }), liste = el('div');
  const montrer = () => remplir(liste, d.enseignes.length > 0 && bloc('Mes enseignes', parNom(d.enseignes).map((e) => el('div', { className: 'rang' }, el('span', { className: 'texte' }, e.nom), boutonIcone('corbeille', 'Supprimer ' + e.nom, async () => {
    if (await demander('Supprimer cette enseigne ?', `Les produits de « ${e.nom} » sont gardés et passent à « N'importe où ».`, 'Supprimer')) { L.supprimerEnseigne(d, e.id); changer(); montrer(); }
  }, 'rouge')))));
  const form = el('form', { className: 'ajout', onsubmit: (ev) => {
    ev.preventDefault(); const n = nom.value.trim(); err.textContent = ''; if (!n) return;
    if (d.enseignes.some((e) => L.normaliser(e.nom) === L.normaliser(n))) { err.textContent = 'Cette enseigne existe déjà.'; return; }
    d.enseignes.push({ id: L.nouvelId(), nom: n }); nom.value = ''; changer(); montrer();
  } }, nom, el('button', { className: 'fort' }, 'Ajouter'));
  f.corps.append(form, err, liste); montrer();
}

/* ---------- Choisir ou modifier un produit ---------- */
function selecteur(titre, estChoisi, basculer, { suppression = false, apres } = {}) {
  const f = feuille(titre, { apres }), q = el('input', { type: 'search', placeholder: 'Chercher ou créer un produit', 'aria-label': 'Chercher ou créer un produit', autocomplete: 'off', maxLength: 80 }), liste = el('div');
  let rayon = 'autres';
  const montrer = () => {
    const r = L.normaliser(q.value), tous = parNom(d.produits).filter((p) => !r || L.normaliser(p.nom).includes(r)), nom = q.value.trim();
    remplir(liste,
      r && !existe(nom) && el('section', {}, el('h2', {}, 'Nouveau produit'), el('div', { className: 'carte' }, champ('Rayon', choix(optionsRayon, rayon, (v) => { rayon = v; })),
        bouton(`Créer et ajouter « ${nom} »`, () => { const p = L.produit(nom, rayon); d.produits.push(p); garder(); basculer(p); q.value = ''; montrer(); }, { className: 'fort' }))),
      RAYONS.map((x) => { const l = tous.filter((p) => p.rayon === x.id); return l.length > 0 && bloc(`${x.icone} ${x.titre}`, l.map((p) => {
        const oui = estChoisi(p);
        return el('div', { className: 'rang' }, el('button', { type: 'button', className: 'prendre', 'aria-pressed': String(oui), k: 'choix ' + p.id, onclick: () => { basculer(p); montrer(); } }, el('span', {}, p.nom), el('span', { className: 'rond' + (oui ? ' oui' : '') }, icone(oui ? 'coche' : 'plus'))),
          suppression && boutonIcone('corbeille', 'Supprimer ' + p.nom, async () => { if (await supprimerProduit(p)) montrer(); }, 'rouge'));
      })); }));
  };
  q.oninput = montrer; f.corps.append(el('div', { className: 'cherche' }, q), liste); montrer();
}
/* p = null : nouveau produit. */
function feuilleProduit(p) {
  const v = p || L.produit(''), err = el('p', { className: 'erreur', role: 'alert' });
  let rayon = v.rayon, enseigne = v.enseigne || '', n = v.nombre;
  const nom = el('input', { value: v.nom, placeholder: 'Nom du produit', autocomplete: 'off', maxLength: 80 }), quantite = el('input', { value: v.quantite, placeholder: 'paquets, 500 g…', autocomplete: 'off', maxLength: 40 });
  const f = feuille(p ? 'Produit' : 'Nouveau produit', { fermer: 'Annuler', valider: () => {
    if (!nom.value.trim()) { err.textContent = 'Écrivez un nom.'; return; }
    if (existe(nom.value, v.id)) { err.textContent = 'Un produit porte déjà ce nom.'; return; }
    Object.assign(v, { nom: nom.value.trim(), rayon, enseigne: enseigne || null, nombre: n, quantite: quantite.value.trim() }); if (!p) d.produits.push(v); garder(); f.fin();
  } });
  const compte = el('output', {}, String(n)), pas = (e) => () => { n = Math.min(Math.max(n + e, 0), L.MAX); compte.textContent = n; };
  f.corps.append(err, el('div', { className: 'carte' }, champ('Nom', nom), champ('Rayon', choix(optionsRayon, rayon, (x) => { rayon = x; })), champ('Enseigne', choix(optionsEnseigne("N'importe où"), enseigne, (x) => { enseigne = x; }))));
  if (p) f.corps.append(el('h2', {}, 'Quantité à acheter'), el('div', { className: 'carte' }, el('div', { className: 'champ' }, el('span', {}, 'Nombre'), el('div', { className: 'nombre' }, boutonIcone('moins', 'Moins', pas(-1)), compte, boutonIcone('plus', 'Plus', pas(1)))), champ('Précision', quantite)));
}

/* ---------- Placards ---------- */
const boutonsStock = (p, choisir) => el('div', { className: 'stocks', role: 'group', 'aria-label': p.nom }, STOCKS.map(([s, t]) => bouton(t, () => choisir(s), { className: s, 'aria-pressed': String(p.stock === s), 'aria-label': `${p.nom} : ${t}`, k: s + ' ' + p.id })));
function ecranPlacards() {
  const r = L.normaliser(recherche), liste = el('div');
  const montrer = () => {
    const n = L.normaliser(recherche), tous = parNom(d.produits).filter((p) => (filtre === 'tout' || (filtre === 'aliments') === RAYONS.find((x) => x.id === p.rayon).aliment) && (!n || L.normaliser(p.nom).includes(n)));
    remplir(liste, !tous.length && el('p', { className: 'vide' }, 'Aucun produit trouvé.'), RAYONS.map((x) => { const l = tous.filter((p) => p.rayon === x.id); return l.length > 0 && bloc(`${x.icone} ${x.titre}`, l.map((p) => [
      el('div', { className: 'rang' }, el('span', { className: 'texte' }, el('b', {}, p.nom), p.aAcheter && el('span', { className: 'puce' }, 'sur la liste')), boutonIcone('points', 'Modifier ' + p.nom, () => feuilleProduit(p)), boutonIcone('corbeille', 'Supprimer ' + p.nom, () => supprimerProduit(p), 'rouge')),
      boutonsStock(p, (s) => { L.declarer(p, s); changer(); })])); }));
  };
  const q = el('input', { type: 'search', value: recherche, placeholder: 'Chercher un produit', 'aria-label': 'Chercher un produit', autocomplete: 'off', k: 'recherche', oninput: () => { recherche = q.value; montrer(); } });
  montrer();
  return [entete('Placards', boutonIcone('plus', 'Nouveau produit', () => feuilleProduit(null))), el('div', { className: 'cherche' }, q), segments([['tout', 'Tout'], ['aliments', 'Aliments'], ['maison', 'Maison']], filtre, (v) => { filtre = v; afficher(); }),
    !r && el('p', { className: 'note' }, '« Bientôt fini » et « Plus » ajoutent le produit à la liste de courses.'), liste];
}

/* ---------- Menus ---------- */
const dateDe = (iso) => { const [a, m, j] = iso.split('-').map(Number); return new Date(a, m - 1, j); };
function ecranMenus() {
  const auj = L.iso(new Date());
  return [entete('Menus'), segments([[0, 'Cette semaine'], [1, 'Semaine prochaine']], semaine, (v) => { semaine = v; afficher(); }), el('p', { className: 'note' }, "Les ingrédients que vous n'avez pas partent sur la liste de courses."),
    ...L.semaine(semaine).map((j) => {
      const iso = L.iso(j), t = j.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
      return bloc(iso === auj ? "Aujourd'hui, " + t : t[0].toUpperCase() + t.slice(1), MOMENTS.map(([m, titre]) => {
        const r = d.repas.find((x) => x.jour === iso && x.moment === m), plat = r && d.plats.find((x) => x.id === r.plat);
        return el('button', { type: 'button', className: 'repas', k: iso + m, onclick: () => (r ? feuilleRepas(r, plat) : feuilleChoixPlat(iso, m)) }, el('span', {}, titre), el('span', { className: plat ? '' : 'vert' }, plat ? plat.nom : 'Choisir un plat'));
      }), iso < auj ? 'passe' : '');
    })];
}
function feuilleChoixPlat(jour, moment) {
  const f = feuille('Choisir un plat', { fermer: 'Annuler' }), q = el('input', { type: 'search', placeholder: 'Chercher un plat', 'aria-label': 'Chercher un plat', autocomplete: 'off' }), liste = el('div');
  const montrer = () => {
    const l = parNom(d.plats).filter((x) => L.normaliser(x.nom).includes(L.normaliser(q.value)));
    remplir(liste, l.length > 0 && bloc('', l.map((x) => el('button', { type: 'button', className: 'repas', onclick: () => { d.repas.push({ id: L.nouvelId(), jour, moment, plat: x.id }); garder(); f.fin(); } }, x.nom))));
  };
  q.oninput = montrer; f.corps.append(el('div', { className: 'cherche' }, q), bouton('Nouveau plat', () => feuillePlat(null, montrer), { className: 'large' }), liste); montrer();
}
function feuilleRepas(r, plat) {
  const f = feuille(plat.nom), liste = el('div');
  const montrer = () => { const l = parNom(d.produits.filter((p) => plat.ingredients.includes(p.id))); remplir(liste, l.length > 0 && bloc('Que vous reste-t-il ?', l.map((p) => [el('div', { className: 'rang' }, el('b', { className: 'texte' }, p.nom)),
    /* Ici on ne force pas l'achat : seul un menu à venir le réclamera. */
    boutonsStock(p, (s) => { p.stock = s; if (s === 'enStock') { p.aAcheter = false; p.pris = false; } garder(); montrer(); })]))); };
  f.corps.append(liste, el('p', { className: 'note' }, "À mettre à jour après le repas. Ce qui manque sera acheté si un repas à venir en a besoin."), bouton('Retirer du menu', async () => {
    if (await demander('Retirer ce repas du menu ?', "Le plat reste enregistré dans l'onglet Plats.", 'Retirer')) { d.repas = d.repas.filter((x) => x !== r); garder(); f.fin(); }
  }, { className: 'large danger' })); montrer();
}

/* ---------- Plats ---------- */
function ecranPlats() {
  const noms = (x) => parNom(d.produits.filter((p) => x.ingredients.includes(p.id))).map((p) => p.nom).join(', ');
  return [entete('Plats', boutonIcone('plus', 'Nouveau plat', () => feuillePlat(null))),
    d.plats.length ? bloc('', parNom(d.plats).map((x) => el('div', { className: 'rang' }, el('button', { type: 'button', className: 'plat', k: 'plat ' + x.id, onclick: () => feuillePlat(x) }, el('b', {}, x.nom), el('small', {}, noms(x) || 'Aucun ingrédient')),
      boutonIcone('corbeille', 'Supprimer ' + x.nom, async () => { if (await demander('Supprimer ce plat ?', `« ${x.nom} » disparaîtra aussi des menus où il est prévu.`, 'Supprimer')) { L.supprimerPlat(d, x.id); changer(); } }, 'rouge'))))
      : el('p', { className: 'vide' }, el('strong', {}, 'Aucun plat'), 'Touchez + pour enregistrer un plat et ses ingrédients.')];
}
function feuillePlat(plat, apres) {
  let ing = [...(plat?.ingredients || [])]; const err = el('p', { className: 'erreur', role: 'alert' }), liste = el('div');
  const nom = el('input', { value: plat?.nom || '', placeholder: 'Nom du plat', autocomplete: 'off', maxLength: 80 });
  const basculer = (p) => { ing = ing.includes(p.id) ? ing.filter((i) => i !== p.id) : [...ing, p.id]; };
  const montrer = () => { const l = parNom(d.produits.filter((p) => ing.includes(p.id))); remplir(liste, l.length > 0 && bloc('Ingrédients', l.map((p) => el('div', { className: 'rang' }, el('span', { className: 'texte' }, p.nom), boutonIcone('moins', 'Enlever ' + p.nom, () => { basculer(p); montrer(); }, 'rouge'))))); };
  const f = feuille(plat ? 'Modifier le plat' : 'Nouveau plat', { fermer: 'Annuler', apres, valider: () => {
    if (!nom.value.trim()) { err.textContent = 'Écrivez un nom.'; return; }
    const x = plat || { id: L.nouvelId() }; x.nom = nom.value.trim(); x.ingredients = ing; if (!plat) d.plats.push(x); garder(); f.fin();
  } });
  f.corps.append(err, el('div', { className: 'carte' }, champ('Nom', nom)), liste, bouton('Ajouter des ingrédients', () => selecteur('Ingrédients', (p) => ing.includes(p.id), basculer, { apres: montrer }), { className: 'large' })); montrer();
}

/* ---------- Partage, sauvegarde ---------- */
async function envoyer(quoi, copie) {
  try { if (navigator.share) await navigator.share(quoi); else { await navigator.clipboard.writeText(quoi.text || quoi.url); bulle(copie); } } catch (e) { if (e.name !== 'AbortError') bulle('Envoi impossible'); }
}
async function sauvegarder() {
  const f = new File([JSON.stringify(d, null, 1)], `courses-sauvegarde-${L.iso(new Date())}.json`, { type: 'application/json' });
  try { if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; }
  const a = el('a', { href: URL.createObjectURL(f), download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function restaurer(fichier) {
  let x = null; try { x = L.verifier(JSON.parse(await fichier.text())); } catch { /* pas une sauvegarde */ }
  if (!x) return bulle("Ce fichier n'est pas une sauvegarde de l'appli");
  if (await demander('Remplacer toutes les données ?', 'La liste, les placards, les menus et les plats de ce téléphone seront remplacés par ceux de la sauvegarde.', 'Remplacer')) { d = x; changer(); bulle('Restauré'); }
}
function feuillePlus() {
  const f = feuille("L'appli"), fichier = el('input', { type: 'file', accept: 'application/json,.json', onchange: async () => { if (fichier.files[0]) await restaurer(fichier.files[0]); fichier.value = ''; } });
  f.corps.append(el('div', { className: 'pile' }, bouton("Partager l'appli", () => envoyer({ title: document.title, url: location.origin + location.pathname }, 'Lien copié')), bouton('Sauvegarder mes données', sauvegarder), el('label', { className: 'bouton' }, 'Restaurer une sauvegarde', fichier)),
    el('p', { className: 'note' }, "Vos données restent sur ce téléphone et ne sont pas partagées avec vos proches. Elles sont perdues si l'appli est effacée : pensez à les sauvegarder."));
}

/* ---------- Page ---------- */
const entete = (titre, ...boutons) => el('header', { className: 'titre' }, el('h1', {}, titre), ...boutons, boutonIcone('points', "Sauvegarde et partage de l'appli", feuillePlus));
const ECRANS = { courses: ['Courses', ecranCourses], placards: ['Placards', ecranPlacards], menus: ['Menus', ecranMenus], plats: ['Plats', ecranPlats] };
function afficher() {
  remplir($('page'), ECRANS[onglet][1]());
  remplir($('onglets'), Object.entries(ECRANS).map(([id, [t]]) => el('button', { type: 'button', k: 'onglet ' + id, 'aria-current': id === onglet ? 'page' : null, onclick: () => { onglet = id; afficher(); scrollTo(0, 0); } }, icone(id), t)));
}
try { magasin = sessionStorage.getItem('courses.magasin') || null; } catch { /* idem */ }
changer();
/* Au retour sur l'appli, le jour a pu changer. Ouverte deux fois, elle relit ce que l'autre page a enregistré. */
document.addEventListener('visibilitychange', () => { if (!document.hidden && !feuilles.length) afficher(); });
addEventListener('storage', (e) => { if (e.key === CLE && e.newValue && !feuilles.length) { d = charger(); afficher(); } });

/* Hors réseau et mise à jour automatique */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const deja = !!navigator.serviceWorker.controller; let dit = false;
  navigator.serviceWorker.register('sw.js').then((r) => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (deja && !dit) { dit = true; bulle('Nouvelle version', { t: 'Afficher', f: () => location.reload() }); } });
}
