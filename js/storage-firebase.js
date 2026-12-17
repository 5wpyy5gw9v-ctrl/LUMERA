/* =====================================================================
   storage-firebase.js — Données partagées entre tous les appareils.
   Actif seulement si js/firebase-config.js est rempli. Remplace les
   méthodes de `Store` ; le panier reste propre à chaque visiteur.
   La sécurité est assurée par firestore.rules, pas par ce fichier.
   ===================================================================== */
(function () {
  'use strict';
  if (!window.FIREBASE_CONFIG) return;
  if (!window.firebase) {
    document.addEventListener('DOMContentLoaded', () => {
      document.body.textContent = 'Connexion à la boutique impossible. Vérifiez internet puis actualisez la page.';
      document.body.style.visibility = 'visible';
    });
    window.Store.getValue = () => new Promise(() => {});
    return;
  }

  firebase.initializeApp(window.FIREBASE_CONFIG);
  const auth = firebase.auth();
  const db = firebase.firestore();
  const local = { getValue: Store.getValue, setValue: Store.setValue, onChange: Store.onChange };
  const PRIVATE = ['orders', 'messages'];
  const callbacks = [];
  const caches = {};
  let isAdmin = false;
  let timer;

  /* L'administrateur est un compte dont l'UID figure dans la collection `admins`. */
  async function checkAdmin(user) {
    if (!user) return false;
    try { return (await db.collection('admins').doc(user.uid).get()).exists; }
    catch (e) { return false; }
  }
  const ready = new Promise((resolve) => {
    const stop = auth.onAuthStateChanged(async (user) => { stop(); isAdmin = await checkAdmin(user); resolve(); });
  });

  /** Collection suivie en temps réel (une seule lecture, puis les changements). */
  function watch(name) {
    if (!caches[name]) {
      caches[name] = new Promise((resolve, reject) => {
        const cache = new Map();
        let first = true;
        db.collection(name).onSnapshot((snap) => {
          snap.docChanges().forEach((c) => {
            if (c.type === 'removed') cache.delete(c.doc.id); else cache.set(c.doc.id, c.doc.data());
          });
          if (first) { first = false; resolve(cache); return; }
          clearTimeout(timer);
          timer = setTimeout(() => callbacks.forEach((cb) => cb(name)), 250);
        }, (error) => { delete caches[name]; reject(error); });
      });
    }
    return caches[name];
  }
  const copy = (x) => JSON.parse(JSON.stringify(x));
  const config = (key) => db.collection('config').doc(key);
  const photos = {};

  Object.assign(window.Store, {
    remote: true,
    async list(name) {
      await ready;
      if (PRIVATE.includes(name) && !isAdmin) return [];
      return [...(await watch(name)).values()].map(copy);
    },
    async get(name, id) { return (await this.list(name)).find((x) => x.id === id) || null; },
    async put(name, item) { await db.collection(name).doc(item.id).set(copy(item)); return item; },
    async remove(name, id) { await db.collection(name).doc(id).delete(); },
    async replace(name, items) {
      const existing = (await db.collection(name).get()).docs;
      const keep = new Set(items.map((x) => x.id));
      for (const d of existing) if (!keep.has(d.id)) await d.ref.delete();
      for (const item of items) await this.put(name, item);
    },
    async getValue(key, fallback) {
      if (key === 'cart') return local.getValue(key, fallback);
      await ready;
      // Les produits initiaux ne sont créés que par l'administrateur, une seule fois
      if (key === 'initialise') return !isAdmin || (await config(key).get()).exists;
      const doc = await config(key).get();
      return doc.exists ? doc.data().value : fallback;
    },
    async setValue(key, value) {
      if (key === 'cart') return local.setValue(key, value);
      await config(key).set({ value: copy(value) });
    },
    images: {
      /* Photos compressées conservées dans Firestore (1 Mo maximum par photo). */
      async save(dataUrl) {
        if (dataUrl.length > 1000000) throw new Error('Photo trop lourde : choisissez une image plus petite.');
        const id = Store.uid('img');
        await db.collection('photos').doc(id).set({ data: dataUrl });
        return 'fs:' + id;
      },
      async url(ref) {
        if (!ref || !ref.startsWith('fs:')) return ref || '';
        if (!photos[ref]) {
          photos[ref] = db.collection('photos').doc(ref.slice(3)).get()
            .then((d) => (d.exists ? d.data().data : ''))
            .catch(() => { delete photos[ref]; return ''; });
        }
        return photos[ref];
      },
      async remove(ref) {
        if (ref && ref.startsWith('fs:')) await db.collection('photos').doc(ref.slice(3)).delete();
      }
    },
    onChange(callback) { callbacks.push(callback); local.onChange(callback); },
    auth: {
      ready,
      isLogged: () => isAdmin,
      async login(email, password) {
        try {
          const result = await auth.signInWithEmailAndPassword(email, password);
          isAdmin = await checkAdmin(result.user);
          if (!isAdmin) await auth.signOut();
          return isAdmin;
        } catch (e) { return false; }
      },
      async logout() { await auth.signOut(); location.replace('login.html'); },
      async changePassword(current, next) {
        const user = auth.currentUser;
        try {
          await user.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(user.email, current));
        } catch (e) { return false; }
        await user.updatePassword(next);
        return true;
      }
    }
  });
})();
