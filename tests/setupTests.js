// Jest setup file - global test environment setup (jsdom).
// (RubricaView-specific setup removido junto com a aba Rubricas Analíticas.)

if (typeof global.TextEncoder === 'undefined') {
  const util = require('util');
  global.TextEncoder = util.TextEncoder;
  global.TextDecoder = util.TextDecoder;
}

if (typeof global.setImmediate !== 'function') {
  global.setImmediate = function setImmediatePolyfill(callback, ...args) {
    return setTimeout(callback, 0, ...args);
  };
}
if (typeof global.clearImmediate !== 'function') {
  global.clearImmediate = function clearImmediatePolyfill(handle) {
    return clearTimeout(handle);
  };
}

global.React = require('react');
global.ReactDOM = require('react-dom');
