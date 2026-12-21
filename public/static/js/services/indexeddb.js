// EduPlanDB v3 — IndexedDB Async Storage Adapter
window.EduPlanDB = {
  dbName: 'eduplan_database_v3',
  version: 3,
  _db: null,

  async init() {
    if (this._db) return this._db;
    // EDU-15: pede armazenamento persistente (evita despejo do navegador).
    try {
      if (navigator.storage && navigator.storage.persist) {
        navigator.storage.persist().catch(() => {});
      }
    } catch (e) { /* sem suporte: segue sem persistencia garantida */ }
    if (typeof window === 'undefined' || !window.indexedDB) return null;

    return new Promise((resolve) => {
      try {
        const request = window.indexedDB.open(this.dbName, this.version);

        request.onupgradeneeded = (event) => {
          const db = event.target.result;
          if (!db.objectStoreNames.contains('plans')) {
            db.createObjectStore('plans', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('materials')) {
            db.createObjectStore('materials', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('documents')) {
            db.createObjectStore('documents', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('settings')) {
            db.createObjectStore('settings', { keyPath: 'key' });
          }
          if (!db.objectStoreNames.contains('classes')) {
            db.createObjectStore('classes', { keyPath: 'id', autoIncrement: true });
          }
          if (!db.objectStoreNames.contains('journal_entries')) {
            db.createObjectStore('journal_entries', { keyPath: 'id', autoIncrement: true });
          }
        };

        request.onsuccess = (event) => {
          this._db = event.target.result;
          resolve(this._db);
        };

        request.onerror = () => {
          console.warn('[EduPlanDB] IndexedDB indisponível, usando fallback localStorage.');
          resolve(null);
        };
      } catch (e) {
        console.warn('[EduPlanDB] Erro ao abrir IndexedDB:', e);
        resolve(null);
      }
    });
  },

  async getAll(storeName) {
    const db = await this.init();
    if (!db) return null;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  },

  async put(storeName, item) {
    const db = await this.init();
    if (!db) return false;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const req = store.put(item);
        req.onsuccess = () => resolve(true);
        req.onerror = () => {
          // EDU-15: erro de escrita nao some em silencio.
          window.dispatchEvent(new CustomEvent('eduplan:storage-error', {
            detail: { store: storeName, error: String(req.error && req.error.name || 'erro') },
          }));
          resolve(false);
        };
      } catch {
        resolve(false);
      }
    });
  },

  async putBulk(storeName, items) {
    const db = await this.init();
    if (!db || !Array.isArray(items)) return false;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        items.forEach(item => store.put(item));
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  },

  async delete(storeName, id) {
    const db = await this.init();
    if (!db) return false;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const req = store.delete(id);
        req.onsuccess = () => resolve(true);
        req.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  },

  async clear(storeName) {
    const db = await this.init();
    if (!db) return false;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const req = store.clear();
        req.onsuccess = () => resolve(true);
        req.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }
};
