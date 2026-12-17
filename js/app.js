/* =====================================================================
   app.js — Interface publique et utilitaires partagés (objet `App`)
   ===================================================================== */
(function () {
  'use strict';

  const DEFAULTS = { shopName: 'LUMERA', phone: '', email: '', address: '', whatsapp: '', instagram: '', facebook: '' };
  const PLACEHOLDER = 'images/placeholder.svg';
  let settings = DEFAULTS;

  /* ---------- Utilitaires ---------- */
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => n === null ? 'Prix à venir'
    : n.toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + ' DT';
  const param = (k) => new URLSearchParams(location.search).get(k);
  const norm = (s) => String(s).toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  /* ---------- Icônes (SVG en ligne, aucune dépendance) ---------- */
  const PATHS = {
    bag: '<path d="M6 7h12l1 14H5L6 7Z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    gift: '<path d="M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7S10 3 8 4s0 3 4 3Zm0 0s2-4 4-3 0 3-4 3Z"/>',
    heart: '<path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11Z"/>',
    truck: '<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z"/>',
    spark: '<path d="M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2 2-7Z"/>',
    phone: '<path d="M5 3h4l2 5-3 2a11 11 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2Z"/>',
    mail: '<path d="M3 5h18v14H3zM3 6l9 7 9-7"/>',
    pin: '<path d="M12 21s7-6 7-12a7 7 0 1 0-14 0c0 6 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/>',
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".6"/>',
    facebook: '<path d="M14 21v-8h3l.5-4H14V7c0-1 .5-2 2-2h2V2h-3c-3 0-5 2-5 5v2H7v4h3v8"/>',
    whatsapp: '<path d="M3 21l2-5a9 9 0 1 1 3 3l-5 2Z"/><path d="M9 8c0 4 3 7 7 7l1-2-3-1-1 1-2-2 1-1-1-3-2 1Z"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>',
    check: '<path d="M4 12l5 5L20 6"/>'
  };
  const icon = (n) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${PATHS[n]}</svg>`;

  /* ---------- Images ---------- */
  const img = (ref, alt, cls = '') => `<img class="${cls}" src="${PLACEHOLDER}" data-img="${esc(ref || '')}" alt="${esc(alt)}" loading="lazy">`;
  async function hydrate(root = document) {
    await Promise.all($$('img[data-img]', root).map(async (el) => {
      const ref = el.dataset.img;
      el.removeAttribute('data-img');
      const url = await Store.images.url(ref);
      if (!url) return;
      el.onerror = () => { el.onerror = null; el.src = PLACEHOLDER; };
      el.src = url;
    }));
  }

  function toast(message, type = 'ok') {
    let box = $('#toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.append(box); }
    const t = document.createElement('div');
    t.className = 'toast ' + type;
    t.textContent = message;
    box.append(t);
    setTimeout(() => t.remove(), 3800);
  }

  /** Affiche les erreurs sous les champs ; renvoie true si le formulaire est valide. */
  function showErrors(form, errors) {
    $$('.error', form).forEach((e) => { e.textContent = errors[e.dataset.for] || ''; });
    $$('input,textarea,select', form).forEach((f) => f.setAttribute('aria-invalid', errors[f.name] ? 'true' : 'false'));
    const first = Object.keys(errors)[0];
    if (first && form.elements[first] && form.elements[first].focus) form.elements[first].focus();
    return !first;
  }

  async function addToCart(id, qty) {
    try { await Cart.add(id, qty); toast('Article ajouté au panier'); }
    catch (e) { toast(e.message, 'bad'); }
  }

  /* ---------- En-tête et pied de page ---------- */
  function layout() {
    const page = document.body.dataset.page;
    const link = (href, label, key) => `<a href="${href}" ${page === key ? 'aria-current="page"' : ''}>${label}</a>`;
    const header = $('#header'), footer = $('#footer');
    if (header) {
      header.innerHTML = `<div class="container nav">
        <a class="logo" href="index.html"><span class="mark">${icon('spark')}</span>${esc(settings.shopName)}</a>
        <nav id="menu" aria-label="Navigation principale">
          ${link('index.html', 'Accueil', 'home')}${link('boutique.html', 'Boutique', 'shop')}
          <a href="index.html#categories">Catégories</a><a href="index.html#apropos">À propos</a><a href="index.html#contact">Contact</a>
        </nav>
        <div class="nav-actions">
          <a class="cart-link" href="panier.html" aria-label="Panier">${icon('bag')}<span id="cart-count">0</span></a>
          <button class="burger" aria-label="Menu" aria-expanded="false" aria-controls="menu">${icon('menu')}</button>
        </div></div>`;
      const burger = $('.burger', header), menu = $('#menu');
      const toggle = (open) => { menu.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); };
      burger.onclick = () => toggle(!menu.classList.contains('open'));
      menu.onclick = (e) => { if (e.target.closest('a')) toggle(false); };
    }
    if (footer) {
      footer.innerHTML = `<div class="container foot">
        <div><p class="logo">${esc(settings.shopName)}</p><p>Décoration, cadeaux et objets artisanaux choisis avec soin.</p>
          <div class="social">${socialLinks()}</div></div>
        <div><h3>Découvrir</h3><a href="boutique.html">La boutique</a><a href="index.html#apropos">À propos</a><a href="panier.html">Mon panier</a></div>
        <div><h3>Nous contacter</h3>${contactLines()}<a href="index.html#contact">Envoyer un message</a></div>
      </div><div class="container legal"><span>© ${new Date().getFullYear()} ${esc(settings.shopName)}</span><a href="login.html">Espace administrateur</a></div>`;
    }
  }
  function contactLines() {
    let h = '';
    if (settings.phone) h += `<a href="tel:${esc(settings.phone.replace(/\s/g, ''))}">${icon('phone')} ${esc(settings.phone)}</a>`;
    if (settings.email) h += `<a href="mailto:${esc(settings.email)}">${icon('mail')} ${esc(settings.email)}</a>`;
    if (settings.address) h += `<span>${icon('pin')} ${esc(settings.address)}</span>`;
    return h;
  }
  /* Seuls les réseaux renseignés par l'administrateur sont affichés (aucun lien mort). */
  function socialLinks() {
    const list = [];
    const web = (u) => /^https?:\/\//i.test(u) ? u : 'https://' + u;
    if (settings.instagram) list.push(['instagram', web(settings.instagram), 'Instagram']);
    if (settings.facebook) list.push(['facebook', web(settings.facebook), 'Facebook']);
    if (settings.whatsapp) list.push(['whatsapp', 'https://wa.me/' + settings.whatsapp.replace(/\D/g, ''), 'WhatsApp']);
    return list.map(([i, u, l]) => `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="${l}">${icon(i)}</a>`).join('');
  }
  async function updateCount() {
    const el = $('#cart-count');
    if (el) el.textContent = await Cart.count();
  }

  /* ---------- Carte produit ---------- */
  function card(p) {
    const url = 'produit.html?id=' + encodeURIComponent(p.id);
    const soldOut = !Products.inStock(p);
    return `<article class="card">
      <a class="card-media" href="${url}">${img(p.images[0], p.name)}${soldOut ? '<span class="badge">Rupture de stock</span>' : ''}</a>
      <div class="card-body">
        <p class="cat">${esc(p.categories.join(' · '))}</p>
        <h3><a href="${url}">${esc(p.name)}</a></h3>
        <p class="price">${money(p.price)}</p>
        <div class="card-actions">
          <a class="btn ghost" href="${url}">Voir détails</a>
          <button class="btn" data-add="${esc(p.id)}" ${soldOut ? 'disabled' : ''}>Ajouter au panier</button>
        </div></div></article>`;
  }
  const grid = (list, empty) => list.length ? list.map(card).join('') : `<p class="empty">${empty}</p>`;

  /* ---------- Pages ---------- */
  const state = { bound: false, cat: '', shown: 24, ordered: false };

  const pages = {
    async home() {
      const all = await Products.list();
      const sold = await Orders.sales();
      $('#hero-art').innerHTML = all.slice(0, 3).map((p) =>
        `<a href="produit.html?id=${encodeURIComponent(p.id)}" aria-label="${esc(p.name)}">${img(p.images[0], p.name)}</a>`).join('');
      $('#new-grid').innerHTML = grid(all.slice(0, 4), 'Nos nouveautés arrivent bientôt.');
      // Populaires : meilleures ventes puis coups de cœur choisis par l'administrateur
      const popular = all.filter((p) => sold[p.id] || p.featured)
        .sort((a, b) => (sold[b.id] || 0) - (sold[a.id] || 0) || b.featured - a.featured).slice(0, 4);
      $('#popular-grid').innerHTML = grid(popular, 'Nos favoris apparaîtront ici dès les premières commandes.');
      $('#cat-grid').innerHTML = Products.CATEGORIES.map((c) => {
        const n = all.filter((p) => p.categories.includes(c)).length;
        return `<a class="cat-tile" href="boutique.html?cat=${encodeURIComponent(c)}"><strong>${c}</strong><span>${n} article${n > 1 ? 's' : ''}</span></a>`;
      }).join('');
      $('#contact-info').innerHTML = contactLines() + `<div class="social">${socialLinks()}</div>`;
    },

    async shop() {
      const search = $('#search'), sort = $('#sort'), chips = $('#chips');
      if (!state.bound) {
        state.bound = true;
        state.cat = Products.CATEGORIES.includes(param('cat')) ? param('cat') : '';
        search.value = param('q') || '';
        search.oninput = sort.onchange = () => { state.shown = 24; pages.shop(); };
        chips.onclick = (e) => {
          const b = e.target.closest('button');
          if (b) { state.cat = b.dataset.cat; state.shown = 24; pages.shop(); }
        };
      }
      chips.innerHTML = ['', ...Products.CATEGORIES].map((c) =>
        `<button class="chip" data-cat="${c}" aria-pressed="${c === state.cat}">${c || 'Tout'}</button>`).join('');
      const q = norm(search.value.trim());
      let list = (await Products.list()).filter((p) =>
        (!state.cat || p.categories.includes(state.cat)) &&
        norm(p.name + ' ' + p.description + ' ' + p.categories.join(' ')).includes(q));
      const price = (p, d) => p.price === null ? d : p.price;
      if (sort.value === 'asc') list.sort((a, b) => price(a, Infinity) - price(b, Infinity));
      if (sort.value === 'desc') list.sort((a, b) => price(b, -1) - price(a, -1));
      $('#result-count').textContent = `${list.length} article${list.length > 1 ? 's' : ''}`;
      // Affichage progressif : reste fluide avec des centaines d'articles
      const shown = state.shown;
      $('#shop-grid').innerHTML = grid(list.slice(0, shown), 'Aucun article ne correspond à votre recherche.');
      const more = $('#more');
      more.hidden = list.length <= shown;
      more.onclick = () => { state.shown = shown + 24; pages.shop(); };
      hydrate();
    },

    async product() {
      const box = $('#product');
      const p = await Products.get(param('id'));
      if (!p) {
        box.innerHTML = `<div class="empty"><h1>Article introuvable</h1><p>Il n'est plus disponible.</p><a class="btn" href="boutique.html">Retour à la boutique</a></div>`;
        return;
      }
      document.title = p.name + ' — ' + settings.shopName;
      const buy = Products.canBuy(p);
      const status = !Products.inStock(p) ? 'Rupture de stock' : p.stock === null ? 'Disponible' : `En stock : ${p.stock}`;
      box.innerHTML = `<p class="crumbs"><a href="boutique.html">Boutique</a> / ${esc(p.name)}</p>
        <div class="product">
          <div><div class="main-photo">${img(p.images[0], p.name)}</div>
            <div class="thumbs">${p.images.length > 1 ? p.images.map((r, i) => `<button aria-label="Photo ${i + 1}">${img(r, '')}</button>`).join('') : ''}</div></div>
          <div class="info">
            <p class="cat">${esc(p.categories.join(' · '))}</p><h1>${esc(p.name)}</h1>
            <p class="price big">${money(p.price)}</p><p class="stock">${status}</p>
            <p class="desc">${esc(p.description || 'Aucune description.')}</p>
            ${buy ? `<div class="buy">
              <div class="qty"><button type="button" data-step="-1" aria-label="Diminuer">−</button>
                <input id="q" type="number" min="1" max="${p.stock ?? 99}" value="1" aria-label="Quantité">
                <button type="button" data-step="1" aria-label="Augmenter">+</button></div>
              <button class="btn" id="buy">Ajouter au panier</button></div>`
          : p.price === null && Products.inStock(p) ? '<a class="btn" href="index.html#contact">Demander le prix</a>'
          : '<a class="btn ghost" href="boutique.html">Voir d\'autres articles</a>'}
          </div></div>
        <section><h2>Vous aimerez aussi</h2><div class="grid" id="related"></div></section>`;
      const all = (await Products.list()).filter((x) => x.id !== p.id);
      const related = all.filter((x) => x.categories.some((c) => p.categories.includes(c))).concat(all);
      $('#related').innerHTML = grid([...new Set(related)].slice(0, 3), "D'autres articles arrivent bientôt.");
      $$('.thumbs button').forEach((b) => { b.onclick = () => { $('.main-photo img').src = $('img', b).src; }; });
      if (buy) {
        const q = $('#q');
        const clamp = (v) => { q.value = Math.max(1, Math.min(Number(q.max), Math.floor(v) || 1)); };
        $$('[data-step]').forEach((b) => { b.onclick = () => clamp(Number(q.value) + Number(b.dataset.step)); });
        q.onchange = () => clamp(Number(q.value));
        $('#buy').onclick = () => { clamp(Number(q.value)); addToCart(p.id, Number(q.value)); };
      }
    },

    async cart() {
      const box = $('#cart');
      const { lines, total } = await Cart.detailed();
      if (!lines.length) {
        box.innerHTML = `<div class="empty"><p>Votre panier est vide.</p><a class="btn" href="boutique.html">Découvrir nos produits</a></div>`;
        return;
      }
      box.innerHTML = `<div class="checkout"><ul class="lines">${lines.map((l) => `<li data-id="${esc(l.product.id)}">
          ${img(l.product.images[0], l.product.name, 'mini')}
          <div class="grow"><a href="produit.html?id=${encodeURIComponent(l.product.id)}">${esc(l.product.name)}</a><small>${money(l.product.price)}</small></div>
          <div class="qty"><button data-q="${l.qty - 1}" aria-label="Diminuer" ${l.qty <= 1 ? 'disabled' : ''}>−</button>
            <input type="number" min="1" max="${l.max}" value="${l.qty}" aria-label="Quantité">
            <button data-q="${l.qty + 1}" aria-label="Augmenter" ${l.qty >= l.max ? 'disabled' : ''}>+</button></div>
          <strong>${money(l.subtotal)}</strong>
          <button class="icon-btn" data-remove aria-label="Supprimer">${icon('trash')}</button></li>`).join('')}</ul>
        <aside class="summary"><h2>Récapitulatif</h2><p class="total"><span>Total</span><strong>${money(total)}</strong></p>
          <a class="btn block" href="commande.html">Passer la commande</a><a class="link" href="boutique.html">Continuer mes achats</a></aside></div>`;
      box.onclick = async (e) => {
        const li = e.target.closest('li[data-id]');
        if (!li) return;
        const q = e.target.closest('[data-q]');
        if (e.target.closest('[data-remove]')) await Cart.remove(li.dataset.id);
        else if (q) await Cart.setQty(li.dataset.id, Number(q.dataset.q));
        else return;
        await pages.cart(); hydrate();
      };
      box.onchange = async (e) => {
        const li = e.target.closest('li[data-id]');
        if (li) { await Cart.setQty(li.dataset.id, Number(e.target.value)); await pages.cart(); hydrate(); }
      };
    },

    async checkout() {
      const form = $('#order-form'), recap = $('#recap');
      if (state.ordered) return;
      const { lines, total } = await Cart.detailed();
      if (!lines.length) {
        $('#checkout').innerHTML = `<div class="empty"><p>Votre panier est vide.</p><a class="btn" href="boutique.html">Découvrir nos produits</a></div>`;
        return;
      }
      recap.innerHTML = `<h2>Votre commande</h2>${lines.map((l) => `<p><span>${l.qty} × ${esc(l.product.name)}</span><span>${money(l.subtotal)}</span></p>`).join('')}
        <p class="total"><span>Total</span><strong>${money(total)}</strong></p><a class="link" href="panier.html">Modifier le panier</a>`;
      form.onsubmit = async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(form));
        if (!showErrors(form, Orders.validateCustomer(data))) return;
        const button = $('button[type=submit]', form);
        button.disabled = true;
        try {
          state.ordered = true;
          const order = await Orders.create(data);
          $('#checkout').innerHTML = `<div class="empty success"><span class="mark">${icon('check')}</span><h2>Merci ${esc(order.customer.name)} !</h2>
            <p>Votre commande <strong>n° ${order.number}</strong> d'un montant de <strong>${money(order.total)}</strong> est enregistrée.<br>Nous vous contacterons au ${esc(order.customer.phone)} pour la confirmer.</p>
            <a class="btn" href="boutique.html">Retour à la boutique</a></div>`;
          scrollTo(0, 0);
        } catch (err) {
          state.ordered = false; button.disabled = false; toast(err.message, 'bad');
        }
      };
    }
  };

  function contactForm() {
    const form = $('#contact-form');
    if (!form) return;
    form.onsubmit = async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(form));
      const errors = {};
      if (d.name.trim().length < 2) errors.name = 'Indiquez votre nom.';
      if (!Orders.validPhone(d.phone.trim())) errors.phone = 'Numéro invalide (8 chiffres minimum).';
      if (d.message.trim().length < 5) errors.message = 'Écrivez votre message.';
      if (!showErrors(form, errors)) return;
      try { await Orders.sendMessage(d); form.reset(); toast('Message enregistré, merci !'); }
      catch (err) { toast(err.message, 'bad'); }
    };
  }

  async function render() {
    const page = pages[document.body.dataset.page];
    if (page) await page();
    await hydrate();
    await updateCount();
  }

  async function start() {
    try {
      await Products.init();
      settings = Object.assign({}, DEFAULTS, await Store.getValue('settings', {}));
      if (document.body.dataset.page === 'admin' || document.body.dataset.page === 'login') return;
      layout();
      contactForm();
      document.addEventListener('click', (e) => {
        const b = e.target.closest('[data-add]');
        if (b) addToCart(b.dataset.add, 1);
      });
      window.addEventListener('cart:change', updateCount);
      // Synchronisation avec l'administration ouverte dans un autre onglet
      Store.onChange(async () => {
        settings = Object.assign({}, DEFAULTS, await Store.getValue('settings', {}));
        render();
      });
      await render();
      // La section visée par l'ancre est positionnée après le chargement du contenu
      const target = location.hash && document.getElementById(location.hash.slice(1));
      if (target) target.scrollIntoView();
    } catch (e) {
      console.error(e);
      toast(e.message, 'bad');
    }
  }

  window.App = { $, $$, esc, money, img, hydrate, toast, showErrors, icon, DEFAULTS, ready: null };
  App.ready = new Promise((resolve) => {
    document.addEventListener('DOMContentLoaded', () => start().then(resolve));
  });
})();
