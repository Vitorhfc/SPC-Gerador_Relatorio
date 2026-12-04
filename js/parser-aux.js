(function () {
  'use strict';

  window.App = window.App || {};

  App.ParserAux = {
    parse: function (auxSheet) {
      var map = Object.assign({}, App.Config.DEFAULT_TRATATIVAS);
      var foundFromSheet = false;

      if (!auxSheet || !auxSheet.matrix) {
        return { tratativasMap: map, fromSheet: false };
      }

      auxSheet.matrix.forEach(function (row) {
        // Procura em todas as células da linha padrões como "1. TEXTO" ou "1 - TEXTO"
        row.forEach(function (cell) {
          var text = App.Text.clean(cell);
          var match = text.match(/^(\d{1,2})\s*[\.\-\)]\s*(.+)$/);
          if (match) {
            var code = parseInt(match[1], 10);
            var label = match[2].replace(/\.$/, '').trim();
            if (code >= 1 && code <= 20 && label.length > 3) {
              map[code] = label;
              foundFromSheet = true;
            }
          }
        });
      });

      return {
        tratativasMap: map,
        fromSheet: foundFromSheet
      };
    },

    resolveTratativa: function (raw, tratativasMap) {
      var text = App.Text.clean(raw);
      if (!text) return { code: null, label: '' };

      // Caso venha apenas número (ex: "2" ou "02")
      if (/^\d{1,2}$/.test(text)) {
        var numOnly = parseInt(text, 10);
        return {
          code: numOnly,
          label: tratativasMap[numOnly] || ('Tratativa ' + numOnly)
        };
      }

      // Caso venha "2. RESPONSÁVEL INFORMA..." ou "2 - RESPONSÁVEL..."
      var prefixed = text.match(/^(\d{1,2})\s*[\.\-\)]\s*(.+)$/);
      if (prefixed) {
        var code = parseInt(prefixed[1], 10);
        return {
          code: code,
          label: prefixed[2].replace(/\.$/, '').trim()
        };
      }

      // Caso venha apenas o texto da tratativa, tenta casar com o dicionário
      var normText = App.Text.normalizeKey(text);
      var matchedCode = null;
      Object.keys(tratativasMap).forEach(function (k) {
        if (App.Text.normalizeKey(tratativasMap[k]) === normText) {
          matchedCode = parseInt(k, 10);
        }
      });

      return {
        code: matchedCode,
        label: text.replace(/\.$/, '').trim()
      };
    }
  };
})();