/* =====================================================================
   orders.js — Commandes, statuts, stock et messages de contact
   ===================================================================== */
(function () {
  'use strict';
  const STATUSES = ['En attente', 'Confirmée', 'En préparation', 'Livrée', 'Annulée'];
  const REVENUE = ['Confirmée', 'En préparation', 'Livrée'];

  const clean = (v) => String(v || '').trim();
  function validPhone(v) {
    return /^\+?[\d\s.\-]+$/.test(v) && v.replace(/\D/g, '').length >= 8 && v.replace(/\D/g, '').length <= 15;
  }
  function validateCustomer(c) {
    const errors = {};
    if (clean(c.name).length < 3) errors.name = 'Indiquez votre nom et prénom.';
    if (!validPhone(clean(c.phone))) errors.phone = 'Numéro invalide (8 chiffres minimum).';
    if (clean(c.address).length < 5) errors.address = 'Indiquez votre adresse complète.';
    if (clean(c.city).length < 2) errors.city = 'Indiquez votre ville.';
    return errors;
  }

  /** Ajoute (sign = +1) ou retire (sign = -1) les quantités du stock suivi. */
  async function moveStock(items, sign) {
    for (const item of items) {
      const p = await Products.get(item.id);
      if (p && p.stock !== null) {
        p.stock = Math.max(0, p.stock + sign * item.qty);
        await Store.put('products', p);
      }
    }
  }

  async function create(customer) {
    if (Object.keys(validateCustomer(customer)).length) throw new Error('Veuillez corriger le formulaire.');
    const { lines, total, adjusted } = await Cart.detailed();
    if (!lines.length) throw new Error('Votre panier est vide.');
    if (adjusted) throw new Error('Le stock a changé : vérifiez votre panier avant de confirmer.');
    const all = await Store.list('orders');
    // En ligne, un visiteur ne peut pas lire les autres commandes : numéro basé sur l'heure
    const number = Store.remote ? Number(String(Date.now()).slice(-8))
      : all.reduce((m, o) => Math.max(m, o.number), 1000) + 1;
    const order = {
      id: Store.uid('o'), number, createdAt: Date.now(), status: STATUSES[0],
      customer: {
        name: clean(customer.name), phone: clean(customer.phone), address: clean(customer.address),
        city: clean(customer.city), note: clean(customer.note)
      },
      // Copie des noms et prix au moment de l'achat
      items: lines.map((l) => ({ id: l.product.id, name: l.product.name, price: l.product.price, qty: l.qty })),
      total,
      // En ligne, le stock est retiré quand l'administrateur confirme la commande
      stockTaken: !Store.remote
    };
    await Store.put('orders', order);
    if (order.stockTaken) await moveStock(order.items, -1);
    await Cart.clear();
    return order;
  }

  const list = async () => (await Store.list('orders')).sort((a, b) => b.createdAt - a.createdAt);

  /** Annuler remet les articles en stock ; réactiver les retire à nouveau. */
  async function setStatus(id, status) {
    if (!STATUSES.includes(status)) throw new Error('Statut inconnu.');
    const order = await Store.get('orders', id);
    if (!order) throw new Error('Commande introuvable.');
    const taken = order.stockTaken ?? order.status !== 'Annulée';
    const wanted = Store.remote ? REVENUE.includes(status) : status !== 'Annulée';
    if (wanted && !taken) {
      for (const i of order.items) {
        const p = await Products.get(i.id);
        if (p && p.stock !== null && p.stock < i.qty) throw new Error('Stock insuffisant pour : ' + p.name);
      }
      await moveStock(order.items, -1);
    }
    if (!wanted && taken) await moveStock(order.items, +1);
    order.stockTaken = wanted;
    order.status = status;
    await Store.put('orders', order);
  }

  /** Quantités vendues par produit (hors commandes annulées). */
  async function sales() {
    const map = {};
    (await list()).filter((o) => o.status !== 'Annulée')
      .forEach((o) => o.items.forEach((i) => { map[i.id] = (map[i.id] || 0) + i.qty; }));
    return map;
  }

  async function sendMessage(data) {
    await Store.put('messages', {
      id: Store.uid('m'), createdAt: Date.now(),
      name: clean(data.name), phone: clean(data.phone), message: clean(data.message)
    });
  }

  window.Orders = { STATUSES, REVENUE, validPhone, validateCustomer, create, list, setStatus, sales, sendMessage };
})();
