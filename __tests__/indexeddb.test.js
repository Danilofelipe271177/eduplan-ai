// Tests for services/indexeddb.js
const fs = require('fs');
const path = require('path');

// Mock IndexedDB for jsdom
class MockIDBDatabase {
  constructor() {
    this.objectStoreNames = { 
      contains: () => false 
    };
  }
  createObjectStore() {
    return {
      createIndex: () => {},
      put: () => ({ onsuccess: null, onerror: null }),
      get: () => ({ onsuccess: null, onerror: null }),
      getAll: () => ({ onsuccess: null, onerror: null }),
      delete: () => ({ onsuccess: null, onerror: null }),
      clear: () => ({ onsuccess: null, onerror: null })
    };
  }
  transaction() {
    return {
      objectStore: () => ({
        put: () => ({ onsuccess: null, onerror: null }),
        get: () => ({ onsuccess: null, onerror: null }),
        getAll: () => ({ onsuccess: null, onerror: null }),
        delete: () => ({ onsuccess: null, onerror: null }),
        clear: () => ({ onsuccess: null, onerror: null })
      })
    };
  }
  close() {}
}

// Mock global indexedDB
global.indexedDB = {
  open: jest.fn((name, version) => {
    const db = new MockIDBDatabase();
    const request = {
      onsuccess: null,
      onerror: null,
      onupgradeneeded: null,
      result: db
    };
    setTimeout(() => {
      if (request.onupgradeneeded) {
        request.onupgradeneeded({ target: { result: db } });
      }
      if (request.onsuccess) {
        request.onsuccess({ target: { result: db } });
      }
    }, 0);
    return request;
  })
};

// Load the source file
const sourceCode = fs.readFileSync(
  path.join(__dirname, '../app/static/js/services/indexeddb.js'),
  'utf8'
);
eval(sourceCode);

describe('indexeddb.js', () => {
  describe('EduPlanDB', () => {
    test('should be defined', () => {
      expect(window.EduPlanDB).toBeDefined();
      expect(typeof window.EduPlanDB).toBe('object');
    });

    test('should have init method', () => {
      expect(typeof window.EduPlanDB.init).toBe('function');
    });

    test('should have getAll method', () => {
      expect(typeof window.EduPlanDB.getAll).toBe('function');
    });

    test('should have put method', () => {
      expect(typeof window.EduPlanDB.put).toBe('function');
    });

    test('should have putBulk method', () => {
      expect(typeof window.EduPlanDB.putBulk).toBe('function');
    });

    test('should have delete method', () => {
      expect(typeof window.EduPlanDB.delete).toBe('function');
    });

    test('should have clear method', () => {
      expect(typeof window.EduPlanDB.clear).toBe('function');
    });

    test('should have dbName property', () => {
      expect(window.EduPlanDB.dbName).toBe('eduplan_database_v3');
    });

    test('should have version property', () => {
      expect(window.EduPlanDB.version).toBe(3);
    });
  });
});
