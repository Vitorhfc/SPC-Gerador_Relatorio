(function () {
  'use strict';

  window.App = window.App || {};

  App.Text = {
    clean: function (val) {
      if (val === null || val === undefined) return '';
      return String(val).replace(/\s+/g, ' ').trim();
    },

    normalizeKey: function (val) {
      var s = App.Text.clean(val);
      if (!s) return '';
      return s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        .replace(/[^A-Z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    },

    normalizeCode: function (val) {
      var s = App.Text.clean(val);
      if (!s) return '';
      // Remove .0 de códigos lidos como float pelo SheetJS
      return s.replace(/\.0+$/, '').trim();
    },

    normalizeYesNo: function (val) {
      var k = App.Text.normalizeKey(val);
      if (k === 'SIM' || k === 'S') return 'SIM';
      if (k === 'NAO' || k === 'N') return 'NÃO';
      return '';
    },

    normalizeOperator: function (val) {
      var s = App.Text.clean(val);
      if (!s) return '';
      return s.toUpperCase();
    },

    // Remove prefixo numérico inicial de CNPJ/código em nomes (ex: "08.730.516 SIDNEI...")
    stripDocPrefix: function (name) {
      var k = App.Text.normalizeKey(name);
      return k.replace(/^[0-9\s]+/, '').trim();
    },

    // Verifica correspondência entre nome da aba de atenção e nome da base principal
    namesMatch: function (a, b) {
      var na = App.Text.normalizeKey(a);
      var nb = App.Text.normalizeKey(b);
      if (!na || !nb) return false;
      if (na === nb) return true;

      var sa = App.Text.stripDocPrefix(a);
      var sb = App.Text.stripDocPrefix(b);
      if (sa && sb) {
        if (sa === sb) return true;
        if (sa.length >= 8 && sb.indexOf(sa) === 0) return true;
        if (sb.length >= 8 && sa.indexOf(sb) === 0) return true;
      }
      return false;
    },

    formatPhone: function (val) {
      var digits = App.Text.clean(val).replace(/\D/g, '');
      if (digits.length === 11) {
        return '(' + digits.slice(0, 2) + ') ' + digits.slice(2, 7) + '-' + digits.slice(7);
      }
      if (digits.length === 10) {
        return '(' + digits.slice(0, 2) + ') ' + digits.slice(2, 6) + '-' + digits.slice(6);
      }
      return App.Text.clean(val);
    }
  };
})();