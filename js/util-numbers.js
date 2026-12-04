(function () {
  'use strict';

  window.App = window.App || {};

  var brlFormatter = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });

  var intFormatter = new Intl.NumberFormat('pt-BR');

  App.Numbers = {
    parseMoney: function (raw) {
      if (raw === null || raw === undefined || raw === '') return 0;
      if (typeof raw === 'number') return isFinite(raw) ? raw : 0;

      var s = String(raw).replace(/[R$\s]/g, '').trim();
      if (!s) return 0;

      // Formato brasileiro: 1.234,56
      if (s.indexOf(',') !== -1) {
        s = s.replace(/\./g, '').replace(',', '.');
      }
      var n = parseFloat(s);
      return isFinite(n) ? n : 0;
    },

    formatBRL: function (val) {
      return brlFormatter.format(isFinite(val) ? val : 0);
    },

    formatInt: function (val) {
      return intFormatter.format(isFinite(val) ? Math.round(val) : 0);
    }
  };
})();