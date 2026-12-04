(function () {
  'use strict';

  window.App = window.App || {};

  App.DOM = {
    qs: function (selector, root) {
      return (root || document).querySelector(selector);
    },

    qsa: function (selector, root) {
      return Array.prototype.slice.call((root || document).querySelectorAll(selector));
    },

    clear: function (el) {
      if (!el) return;
      while (el.firstChild) {
        el.removeChild(el.firstChild);
      }
    },

    el: function (tag, attrs, children) {
      var node = document.createElement(tag);
      if (attrs) {
        Object.keys(attrs).forEach(function (k) {
          var v = attrs[k];
          if (v === null || v === undefined || v === false) return;
          if (k === 'className') node.className = v;
          else if (k === 'text') node.textContent = v;
          else if (k === 'dataset') {
            Object.keys(v).forEach(function (dk) {
              node.dataset[dk] = v[dk];
            });
          } else if (k === 'checked' || k === 'disabled' || k === 'hidden') {
            node[k] = Boolean(v);
          } else {
            node.setAttribute(k, v);
          }
        });
      }
      if (children !== undefined && children !== null) {
        var list = Array.isArray(children) ? children : [children];
        list.forEach(function (child) {
          if (child === null || child === undefined || child === false) return;
          if (typeof child === 'string' || typeof child === 'number') {
            node.appendChild(document.createTextNode(String(child)));
          } else {
            node.appendChild(child);
          }
        });
      }
      return node;
    }
  };
})();