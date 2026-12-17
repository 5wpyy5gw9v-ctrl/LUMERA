/* =====================================================================
   products.js — Catalogue : catégories, produits initiaux et CRUD
   ===================================================================== */
(function () {
  'use strict';

  const CATEGORIES = ['Décoration', 'Accessoires', 'Cadeaux', 'Vaisselle', 'Articles personnalisés'];

  /* Les trois premiers articles. Aucun prix n'est inventé : price = null.
     Déposez vos photos dans images/produits/ sous ces noms exacts,
     ou importez-les depuis l'administration. */
  const SEED = [
    { id: 'p-cadre-ayat', name: 'Cadre décoratif Ayat Al-Kursi', categories: ['Décoration'],
      description: "Cadre décoratif orné d'Ayat Al-Kursi, pour habiller avec élégance un salon, une entrée ou une chambre.",
      images: ['images/produits/cadre-ayat-al-kursi.jpg'], price: null, stock: null, createdAt: 3 },
    { id: 'p-tasse-coeur', name: 'Tasse décorative avec cœur', categories: ['Vaisselle'],
      description: "Tasse décorative ornée d'un cœur, une attention délicate à offrir ou à s'offrir.",
      images: ['images/produits/tasse-coeur.jpg'], price: null, stock: null, createdAt: 2 },
    { id: 'p-ensemble-rose', name: 'Ensemble décoratif rose', categories: ['Décoration', 'Cadeaux'],
      description: 'Ensemble décoratif aux tons roses, idéal pour sublimer un intérieur ou composer un joli cadeau.',
      images: ['images/produits/ensemble-rose.jpg'], price: null, stock: null, createdAt: 1 }
  ];

  async function init() {
    if (!(await Store.getValue('initialise', false))) {
      await Store.replace('products', SEED);
      await Store.setValue('initialise', true);
    }
  }

  /** Produits du plus récent au plus ancien. */
  async function list() {
    return (await Store.list('products')).sort((a, b) => b.createdAt - a.createdAt);
  }
  const get = (id) => Store.get('products', id);

  /* stock = null : stock non suivi (toujours disponible) */
  const inStock = (p) => p.stock === null || p.stock > 0;
  const canBuy = (p) => p.price !== null && inStock(p);

  function validate(p) {
    const errors = {};
    if (!p.name || p.name.trim().length < 2) errors.name = 'Saisissez un nom (2 caractères minimum).';
    if (!p.categories.length) errors.categories = 'Choisissez au moins une catégorie.';
    if (p.price !== null && !(p.price > 0)) errors.price = 'Le prix doit être supérieur à 0.';
    if (p.stock !== null && !(Number.isInteger(p.stock) && p.stock >= 0)) errors.stock = 'Le stock doit être un entier positif ou nul.';
    return errors;
  }

  async function save(data) {
    const previous = data.id ? await get(data.id) : null;
    const product = Object.assign(
      { id: Store.uid('p'), createdAt: Date.now(), images: [], description: '', featured: false },
      previous, data);
    product.name = product.name.trim();
    if (Object.keys(validate(product)).length) throw new Error('Produit invalide.');
    await Store.put('products', product);
    if (previous) {
      for (const ref of previous.images) {
        if (!product.images.includes(ref)) await Store.images.remove(ref);
      }
    }
    return product;
  }

  async function remove(id) {
    const p = await get(id);
    await Store.remove('products', id);
    if (p) for (const ref of p.images) await Store.images.remove(ref);
  }

  window.Products = { CATEGORIES, init, list, get, save, remove, validate, inStock, canBuy };
})();
