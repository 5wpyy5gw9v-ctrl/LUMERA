/* =====================================================================
   cart.js — Panier. On ne stocke que {id, qty} : le prix affiché est
   toujours le prix actuel du catalogue.
   ===================================================================== */
(function () {
  'use strict';
  const MAX_QTY = 99;
  const raw = () => Store.getValue('cart', []);

  async function save(items) {
    await Store.setValue('cart', items);
    window.dispatchEvent(new CustomEvent('cart:change'));
  }

  /** Lignes détaillées ; retire les articles supprimés ou devenus indisponibles. */
  async function detailed() {
    const items = await raw();
    const lines = [];
    let adjusted = false;
    for (const item of items) {
      const product = await Products.get(item.id);
      if (!product || !Products.canBuy(product)) { adjusted = true; continue; }
      const max = product.stock === null ? MAX_QTY : Math.min(product.stock, MAX_QTY);
      const qty = Math.min(item.qty, max);
      if (qty !== item.qty) adjusted = true;
      lines.push({ product, qty, max, subtotal: Math.round(product.price * qty * 1000) / 1000 });
    }
    if (adjusted) await save(lines.map((l) => ({ id: l.product.id, qty: l.qty })));
    const total = Math.round(lines.reduce((s, l) => s + l.subtotal, 0) * 1000) / 1000;
    return { lines, total, adjusted };
  }

  async function add(id, qty = 1) {
    const product = await Products.get(id);
    if (!product) throw new Error("Cet article n'existe plus.");
    if (product.price === null) throw new Error("Le prix de cet article n'est pas encore défini. Contactez-nous pour le commander.");
    if (!Products.inStock(product)) throw new Error('Article en rupture de stock.');
    const items = await raw();
    const line = items.find((i) => i.id === id);
    const wanted = (line ? line.qty : 0) + qty;
    const max = product.stock === null ? MAX_QTY : Math.min(product.stock, MAX_QTY);
    if (wanted > max) throw new Error('Quantité maximale disponible : ' + max + '.');
    if (line) line.qty = wanted; else items.push({ id, qty });
    await save(items);
  }

  async function setQty(id, qty) {
    const items = await raw();
    const line = items.find((i) => i.id === id);
    if (!line) return;
    line.qty = Math.max(1, Math.min(MAX_QTY, Math.floor(qty) || 1));
    await save(items);
  }

  const remove = async (id) => save((await raw()).filter((i) => i.id !== id));
  const clear = () => save([]);
  const count = async () => (await raw()).reduce((s, i) => s + i.qty, 0);

  window.Cart = { detailed, add, setQty, remove, clear, count };
})();
