// debounce genérico — Fase 3 prep.
// Uso legado (globals via <script>): window.debounce(fn, wait)
// Uso futuro ESM (Vite): import { debounce } from './debounce.js'
//
// Não aplicado automaticamente ao Explorer.jsx (text/babel + props reativas);
// ver docs/FRONTEND_MIGRATION.md §3 para o padrão de integração seguro.
(function (global) {
  'use strict';

  function debounce(func, wait, options) {
    if (typeof func !== 'function') {
      throw new TypeError('debounce: func deve ser uma função');
    }
    var delay = Number(wait);
    if (!isFinite(delay) || delay < 0) delay = 300;
    var leading = !!(options && options.leading);
    var trailing = options && 'trailing' in options ? !!options.trailing : true;

    var timeoutId = null;
    var lastArgs = null;
    var lastThis = null;
    var result;

    function invoke() {
      result = func.apply(lastThis, lastArgs);
      lastArgs = null;
      lastThis = null;
      return result;
    }

    function later() {
      timeoutId = null;
      if (trailing && lastArgs) invoke();
    }

    function debounced() {
      lastArgs = Array.prototype.slice.call(arguments);
      lastThis = this; // eslint-disable-line consistent-this
      var callNow = leading && !timeoutId;
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(later, delay);
      if (callNow) invoke();
      return result;
    }

    debounced.cancel = function () {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = null;
      lastArgs = null;
      lastThis = null;
    };

    debounced.flush = function () {
      if (timeoutId) {
        clearTimeout(timeoutId);
        later();
      }
      return result;
    };

    debounced.pending = function () {
      return timeoutId !== null;
    };

    return debounced;
  }

  // Expõe nos dois mundos: global legado + ESM futuro.
  global.debounce = global.debounce || debounce;
  if (typeof window !== 'undefined') window.debounce = window.debounce || debounce;
})(typeof globalThis !== 'undefined' ? globalThis : this);

if (typeof module !== 'undefined' && module.exports) {
  module.exports = typeof globalThis !== 'undefined' ? globalThis.debounce : undefined;
  module.exports.debounce = module.exports;
}
