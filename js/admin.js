/* =====================================================================
   admin.js — Connexion et tableau de bord

   ⚠ DÉMONSTRATION UNIQUEMENT. Les identifiants et la session sont gérés
   dans le navigateur : n'importe qui peut les lire ou les contourner.
   En production, l'authentification doit être faite côté serveur
   (Firebase Authentication, API avec sessions, etc.) : remplacer `Auth`.
   ===================================================================== */
(function () {
  'use strict';
  const SESSION = 'boutique.session';
  const DURATION = 2 * 60 * 60 * 1000; // 2 heures

  const LocalAuth = {
    async credentials() { return Store.getValue('admin', { user: 'admin', password: 'admin123' }); },
    async login(user, password) {
      const c = await this.credentials();
      if (user !== c.user || password !== c.password) return false;
      sessionStorage.setItem(SESSION, String(Date.now() + DURATION));
      return true;
    },
    isLogged() { return Number(sessionStorage.getItem(SESSION)) > Date.now(); },
    logout() { sessionStorage.removeItem(SESSION); location.replace('login.html'); },
    async changePassword(current, next) {
      const c = await this.credentials();
      if (current !== c.password) return false;
      await Store.setValue('admin', { user: c.user, password: next });
      return true;
    }
  };
  // Avec Firebase configuré, l'authentification est vérifiée par le serveur
  const Auth = Store.auth || LocalAuth;

  const page = document.body.dataset.page;

  Promise.resolve(Auth.ready).then(() => {
  // Protection : redirection si l'on accède à admin.html sans session
  if (page === 'admin' && !Auth.isLogged()) { location.replace('login.html'); return; }

  const { $, $$, esc, money, img, hydrate, toast, showErrors, icon } = App;

  /* ---------- Page de connexion ---------- */
  if (page === 'login') {
    if (Auth.isLogged()) { location.replace('admin.html'); return; }
    App.ready.then(() => {
      const form = $('#login-form');
      form.onsubmit = async (e) => {
        e.preventDefault();
        const { user, password } = Object.fromEntries(new FormData(form));
        const errors = {};
        if (!user.trim()) errors.user = "Saisissez l'identifiant.";
        if (!password) errors.password = 'Saisissez le mot de passe.';
        if (!showErrors(form, errors)) return;
        if (await Auth.login(user.trim(), password)) location.replace('admin.html');
        else showErrors(form, { password: 'Identifiant ou mot de passe incorrect.' });
      };
    });
    return;
  }

  /* ---------- Tableau de bord ---------- */
  let photos = []; // photos du formulaire : {ref} existante ou {data} nouvelle
  const date = (t) => new Date(t).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
  const badge = (s) => `<span class="status s${Orders.STATUSES.indexOf(s)}">${s}</span>`;
  const safely = async (fn) => { try { await fn(); } catch (e) { toast(e.message, 'bad'); await refresh(); } };

  async function dashboard() {
    const [products, orders] = await Promise.all([Products.list(), Orders.list()]);
    const revenue = orders.filter((o) => Orders.REVENUE.includes(o.status)).reduce((s, o) => s + o.total, 0);
    const stats = [
      ['Produits', products.length, 'au catalogue'],
      ['Commandes', orders.length, `${orders.filter((o) => o.status === 'En attente').length} en attente`],
      ["Chiffre d'affaires", money(revenue), 'confirmées, en préparation et livrées'],
      ['Produits disponibles', products.filter(Products.inStock).length, 'en stock']
    ];
    $('#stats').innerHTML = stats.map(([l, v, h]) => `<div class="stat"><span>${l}</span><strong>${v}</strong><small>${h}</small></div>`).join('');
    const missing = products.filter((p) => p.price === null).length;
    $('#notice').hidden = !missing;
    $('#notice').textContent = missing ? `${missing} article(s) sans prix : ils ne peuvent pas encore être commandés. Définissez les prix dans « Produits ».` : '';
    $('#latest').innerHTML = orders.length ? `<table><thead><tr><th>N°</th><th>Client</th><th>Date</th><th>Total</th><th>Statut</th></tr></thead><tbody>${orders.slice(0, 5).map((o) =>
      `<tr><td data-l="N°">${o.number}</td><td data-l="Client">${esc(o.customer.name)}</td><td data-l="Date">${date(o.createdAt)}</td><td data-l="Total">${money(o.total)}</td><td data-l="Statut">${badge(o.status)}</td></tr>`).join('')}</tbody></table>`
      : '<p class="empty">Aucune commande pour le moment.</p>';
  }

  async function productTable() {
    const q = $('#admin-search').value.trim().toLowerCase();
    const list = (await Products.list()).filter((p) => (p.name + p.categories.join()).toLowerCase().includes(q));
    $('#product-table').innerHTML = list.length ? `<table><thead><tr><th>Photo</th><th>Article</th><th>Prix (DT)</th><th>Stock</th><th>Actions</th></tr></thead><tbody>${list.map((p) => `
      <tr data-id="${esc(p.id)}"><td data-l="Photo">${img(p.images[0], p.name, 'mini')}</td>
      <td data-l="Article"><strong>${esc(p.name)}</strong><br><small>${esc(p.categories.join(' · '))}</small></td>
      <td data-l="Prix (DT)"><input class="inline" data-field="price" type="number" min="0.001" step="0.001" value="${p.price ?? ''}" placeholder="À définir" aria-label="Prix de ${esc(p.name)}"></td>
      <td data-l="Stock"><input class="inline" data-field="stock" type="number" min="0" step="1" value="${p.stock ?? ''}" placeholder="Non suivi" aria-label="Stock de ${esc(p.name)}"></td>
      <td data-l="Actions"><button class="btn ghost small" data-edit>Modifier</button> <button class="btn danger small" data-delete>Supprimer</button></td></tr>`).join('')}</tbody></table>`
      : '<p class="empty">Aucun article.</p>';
  }

  async function orderList() {
    const filter = $('#status-filter').value;
    const list = (await Orders.list()).filter((o) => !filter || o.status === filter);
    $('#order-list').innerHTML = list.length ? list.map((o) => `<article class="panel order" data-id="${esc(o.id)}">
      <header><div><h3>Commande n° ${o.number}</h3><small>${date(o.createdAt)}</small></div>${badge(o.status)}
        <label>Statut <select>${Orders.STATUSES.map((s) => `<option ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label></header>
      <div class="order-body"><div><p><strong>${esc(o.customer.name)}</strong></p>
        <p><a href="tel:${esc(o.customer.phone.replace(/\s/g, ''))}">${esc(o.customer.phone)}</a></p>
        <p>${esc(o.customer.address)}, ${esc(o.customer.city)}</p>${o.customer.note ? `<p><em>Remarque : ${esc(o.customer.note)}</em></p>` : ''}</div>
        <ul>${o.items.map((i) => `<li><span>${i.qty} × ${esc(i.name)}</span><span>${money(i.price * i.qty)}</span></li>`).join('')}
        <li class="total"><span>Total</span><span>${money(o.total)}</span></li></ul></div></article>`).join('')
      : '<p class="empty">Aucune commande.</p>';
  }

  async function messageList() {
    const list = (await Store.list('messages')).sort((a, b) => b.createdAt - a.createdAt);
    $('#message-list').innerHTML = list.length ? list.map((m) => `<article class="panel" data-id="${esc(m.id)}">
      <h3>${esc(m.name)} · <a href="tel:${esc(m.phone.replace(/\s/g, ''))}">${esc(m.phone)}</a></h3><small>${date(m.createdAt)}</small>
      <p class="pre">${esc(m.message)}</p><button class="btn danger small" data-delete>Supprimer</button></article>`).join('')
      : '<p class="empty">Aucun message.</p>';
  }

  async function refresh() {
    await Promise.all([dashboard(), productTable(), orderList(), messageList()]);
    await hydrate();
  }

  /* ---------- Formulaire produit ---------- */
  async function drawPhotos() {
    $('#previews').innerHTML = photos.map((p, i) => `<figure data-i="${i}">${p.data ? `<img src="${p.data}" alt="">` : img(p.ref, '')}
      ${i === 0 ? '<figcaption>Principale</figcaption>' : '<button type="button" data-main>Principale</button>'}
      <button type="button" data-del aria-label="Retirer la photo">×</button></figure>`).join('');
    await hydrate($('#previews'));
  }

  /** Redimensionne et compresse la photo (1200 px maximum). */
  function compress(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        const ratio = Math.min(1, 1200 / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(image.width * ratio);
        canvas.height = Math.round(image.height * ratio);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Format d\'image non pris en charge : ' + file.name)); };
      image.src = url;
    });
  }

  async function openForm(id) {
    const form = $('#product-form');
    const p = id ? await Products.get(id) : null;
    form.reset();
    showErrors(form, {});
    form.dataset.id = p ? p.id : '';
    $('#form-title').textContent = p ? "Modifier l'article" : 'Nouvel article';
    if (p) {
      form.elements.name.value = p.name;
      form.elements.description.value = p.description;
      form.elements.price.value = p.price ?? '';
      form.elements.stock.value = p.stock ?? '';
      form.elements.featured.checked = !!p.featured;
      $$('[name=categories]', form).forEach((c) => { c.checked = p.categories.includes(c.value); });
    }
    photos = p ? p.images.map((ref) => ({ ref })) : [];
    await drawPhotos();
    $('#product-dialog').showModal();
  }

  const numberOrNull = (v) => v.trim() === '' ? null : Number(v);

  async function submitProduct(e) {
    e.preventDefault();
    const form = e.target;
    const data = {
      name: form.elements.name.value,
      description: form.elements.description.value.trim(),
      price: numberOrNull(form.elements.price.value),
      stock: numberOrNull(form.elements.stock.value),
      featured: form.elements.featured.checked,
      categories: $$('[name=categories]:checked', form).map((c) => c.value),
      images: []
    };
    if (form.dataset.id) data.id = form.dataset.id;
    if (!showErrors(form, Products.validate(data))) return;
    const button = $('[type=submit]', form);
    button.disabled = true;
    const added = [];
    try {
      for (const p of photos) {
        if (p.ref) data.images.push(p.ref);
        else { const ref = await Store.images.save(p.data); added.push(ref); data.images.push(ref); }
      }
      await Products.save(data);
      $('#product-dialog').close();
      toast('Article enregistré : il est visible dans la boutique.');
      await refresh();
    } catch (err) {
      for (const ref of added) await Store.images.remove(ref);
      toast(err.message, 'bad');
    } finally { button.disabled = false; }
  }

  /* ---------- Sauvegarde ---------- */
  async function exportData() {
    const products = await Products.list();
    for (const p of products) p.images = await Promise.all(p.images.map(async (r) => (await Store.images.url(r)) || r));
    const data = { version: 1, products, orders: await Orders.list(), messages: await Store.list('messages'), settings: await Store.getValue('settings', {}) };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    a.download = 'sauvegarde-boutique-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function importData(file) {
    let data;
    try { data = JSON.parse(await file.text()); } catch (e) { throw new Error('Fichier illisible.'); }
    const ok = data && data.version === 1 && Array.isArray(data.orders) && Array.isArray(data.messages) && Array.isArray(data.products) &&
      data.products.every((p) => p.id && p.name && Array.isArray(p.images) && Array.isArray(p.categories));
    if (!ok) throw new Error("Ce fichier n'est pas une sauvegarde de la boutique.");
    if (!confirm('Remplacer toutes les données actuelles par cette sauvegarde ?')) return;
    for (const p of data.products) {
      p.images = await Promise.all(p.images.map((r) => r.startsWith('data:') ? Store.images.save(r) : r));
    }
    await Store.replace('products', data.products);
    await Store.replace('orders', data.orders);
    await Store.replace('messages', data.messages);
    await Store.setValue('settings', data.settings || {});
    location.reload();
  }

  async function init() {
    document.body.classList.add('ready');
    $('#cats').innerHTML = Products.CATEGORIES.map((c) => `<label class="check"><input type="checkbox" name="categories" value="${c}"> ${c}</label>`).join('');
    $('#status-filter').innerHTML = '<option value="">Tous les statuts</option>' + Orders.STATUSES.map((s) => `<option>${s}</option>`).join('');

    const show = (name) => {
      $$('.view').forEach((v) => { v.hidden = v.id !== 'view-' + name; });
      $$('[data-view]').forEach((b) => b.setAttribute('aria-current', b.dataset.view === name ? 'page' : 'false'));
    };
    $$('[data-view]').forEach((b) => { b.onclick = () => { show(b.dataset.view); refresh(); }; });
    $$('[data-logout]').forEach((b) => { b.onclick = () => Auth.logout(); });
    $$('[data-new]').forEach((b) => { b.onclick = () => openForm(); });
    $$('[data-close]').forEach((b) => { b.onclick = () => $('#product-dialog').close(); });

    $('#admin-search').oninput = async () => { await productTable(); hydrate(); };
    $('#status-filter').onchange = orderList;
    $('#product-form').onsubmit = submitProduct;

    $('#photo-input').onchange = async (e) => {
      for (const file of e.target.files) {
        try { photos.push({ data: await compress(file) }); } catch (err) { toast(err.message, 'bad'); }
      }
      e.target.value = '';
      drawPhotos();
    };
    $('#previews').onclick = (e) => {
      const fig = e.target.closest('figure');
      if (!fig) return;
      const i = Number(fig.dataset.i);
      if (e.target.closest('[data-del]')) photos.splice(i, 1);
      else if (e.target.closest('[data-main]')) photos.unshift(photos.splice(i, 1)[0]);
      else return;
      drawPhotos();
    };

    $('#product-table').onclick = async (e) => {
      const row = e.target.closest('tr[data-id]');
      if (!row) return;
      if (e.target.closest('[data-edit]')) openForm(row.dataset.id);
      if (e.target.closest('[data-delete]')) {
        const p = await Products.get(row.dataset.id);
        if (p && confirm(`Supprimer définitivement « ${p.name} » ?`)) {
          await safely(async () => { await Products.remove(p.id); toast('Article supprimé.'); await refresh(); });
        }
      }
    };
    // Modification rapide du prix et du stock dans le tableau
    $('#product-table').onchange = (e) => safely(async () => {
      const field = e.target.dataset.field;
      if (!field) return;
      const p = await Products.get(e.target.closest('tr').dataset.id);
      p[field] = numberOrNull(e.target.value);
      const errors = Products.validate(p);
      if (errors[field] || e.target.validity.badInput) throw new Error(errors[field] || 'Valeur invalide.');
      await Products.save(p);
      toast(field === 'price' ? 'Prix mis à jour.' : 'Stock mis à jour.');
      await dashboard();
    });

    $('#order-list').onchange = (e) => safely(async () => {
      await Orders.setStatus(e.target.closest('[data-id]').dataset.id, e.target.value);
      toast('Statut mis à jour.');
      await refresh();
    });

    $('#message-list').onclick = async (e) => {
      if (!e.target.closest('[data-delete]') || !confirm('Supprimer ce message ?')) return;
      await Store.remove('messages', e.target.closest('[data-id]').dataset.id);
      messageList();
    };

    const settingsForm = $('#settings-form');
    const settings = Object.assign({}, App.DEFAULTS, await Store.getValue('settings', {}));
    Object.keys(App.DEFAULTS).forEach((k) => { settingsForm.elements[k].value = settings[k]; });
    settingsForm.onsubmit = (e) => {
      e.preventDefault();
      safely(async () => {
        const data = Object.fromEntries(new FormData(settingsForm));
        Object.keys(data).forEach((k) => { data[k] = data[k].trim(); });
        const errors = {};
        if (!data.shopName) errors.shopName = 'Le nom est obligatoire.';
        if (data.email && !/^\S+@\S+\.\S+$/.test(data.email)) errors.email = 'Adresse e-mail invalide.';
        if (!showErrors(settingsForm, errors)) return;
        await Store.setValue('settings', data);
        toast('Coordonnées enregistrées.');
      });
    };

    const passwordForm = $('#password-form');
    passwordForm.onsubmit = (e) => {
      e.preventDefault();
      safely(async () => {
        const d = Object.fromEntries(new FormData(passwordForm));
        const errors = {};
        if (d.next.length < 6) errors.next = '6 caractères minimum.';
        if (!showErrors(passwordForm, errors)) return;
        if (!(await Auth.changePassword(d.current, d.next))) {
          showErrors(passwordForm, { current: 'Mot de passe actuel incorrect.' });
          return;
        }
        passwordForm.reset();
        toast('Mot de passe modifié.');
      });
    };

    $('#export').onclick = () => safely(exportData);
    $('#import').onchange = (e) => safely(async () => { const f = e.target.files[0]; e.target.value = ''; if (f) await importData(f); });

    Store.onChange(refresh);
    // Retour arrière après déconnexion : on revérifie la session
    window.addEventListener('pageshow', () => { if (!Auth.isLogged()) location.replace('login.html'); });
    show('dashboard');
    await refresh();
  }

  App.ready.then(init);
});
})();
