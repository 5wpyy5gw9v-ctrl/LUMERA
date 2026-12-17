/* =====================================================================
   storage.js — Couche de données (SEUL fichier à remplacer pour Firebase
   ou un backend). Tout le reste du site passe par l'objet `Store`, dont
   les méthodes renvoient des Promises, comme le ferait une API distante.

   - Données (produits, commandes, panier, messages, réglages) : LocalStorage, en JSON
   - Photos importées : IndexedDB (LocalStorage est limité à environ 5 Mo)
   ===================================================================== */
(function () {
  'use strict';
  const PREFIX = 'boutique.';

  /* ---------- Lecture / écriture JSON ---------- */
  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      console.error('Lecture impossible :', key, e);
      return fallback;
    }
  }
  function write(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (e) {
      throw new Error("Enregistrement impossible : l'espace de stockage du navigateur est plein ou bloqué.");
    }
  }
  const uid = (p) => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* ---------- Photos (IndexedDB) ---------- */
  let dbPromise;
  function openDB() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open('boutique-photos', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('photos');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return dbPromise;
  }
  function idb(mode, action) {
    return openDB().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction('photos', mode);
      const req = action(tx.objectStore('photos'));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    }));
  }

  const images = {
    /** Enregistre une image (data URL) et renvoie sa référence. */
    async save(dataUrl) {
      const id = uid('img');
      try {
        await idb('readwrite', (s) => s.put(dataUrl, id));
        return 'idb:' + id;
      } catch (e) {
        return dataUrl; // repli : image conservée directement dans le produit
      }
    },
    /** Transforme une référence en adresse utilisable par <img>. */
    async url(ref) {
      if (!ref || !ref.startsWith('idb:')) return ref || '';
      try { return (await idb('readonly', (s) => s.get(ref.slice(4)))) || ''; }
      catch (e) { return ''; }
    },
    async remove(ref) {
      if (ref && ref.startsWith('idb:')) {
        try { await idb('readwrite', (s) => s.delete(ref.slice(4))); } catch (e) { /* sans gravité */ }
      }
    }
  };

  /* ---------- API générique ---------- */
  window.Store = {
    uid,
    images,
    async list(collection) { return read(collection, []); },
    async get(collection, id) { return read(collection, []).find((x) => x.id === id) || null; },
    /** Crée ou met à jour un élément (identifié par `id`). */
    async put(collection, item) {
      const all = read(collection, []);
      const i = all.findIndex((x) => x.id === item.id);
      if (i >= 0) all[i] = item; else all.push(item);
      write(collection, all);
      return item;
    },
    async remove(collection, id) { write(collection, read(collection, []).filter((x) => x.id !== id)); },
    async replace(collection, items) { write(collection, items); },
    async getValue(key, fallback) { return read(key, fallback); },
    async setValue(key, value) { write(key, value); },
    /** Prévient quand les données changent dans un autre onglet. */
    onChange(callback) {
      window.addEventListener('storage', (e) => {
        if (e.key && e.key.startsWith(PREFIX)) callback(e.key.slice(PREFIX.length));
      });
    }
  };
})();
