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

// Polyfill for MessageChannel (needed by react-dom/server)
if (typeof global.MessageChannel === 'undefined') {
  global.MessageChannel = class MessageChannel {
    constructor() {
      const channel = { port1: {}, port2: {} };
      channel.port1.onmessage = null;
      channel.port2.onmessage = null;
      channel.port1.postMessage = (msg) => {
        if (channel.port2.onmessage) channel.port2.onmessage({ data: msg });
      };
      channel.port2.postMessage = (msg) => {
        if (channel.port1.onmessage) channel.port1.onmessage({ data: msg });
      };
      this.port1 = channel.port1;
      this.port2 = channel.port2;
    }
  };
}

global.React = require('react');
global.ReactDOM = require('react-dom');
