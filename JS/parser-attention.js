(function () {
  'use strict';

  window.App = window.App || {};

  App.ParserAttention = {
    parse: function (attentionSheet) {
      if (!attentionSheet || !attentionSheet.matrix || attentionSheet.matrix.length < 2) {
        return { items: [], present: false };
      }

      var matrix = attentionSheet.matrix;
      var items = [];

      for (var i = 1; i < matrix.length; i++) {
        var r = matrix[i];
        var clientName = App.Text.clean(r[0]);
        var contactResult = App.Text.clean(r[1]);
        var validationStatus = App.Text.clean(r[2]).toUpperCase();

        if (!clientName && !contactResult) continue;

        items.push({
          excelRow: i + 1,
          clientName: clientName,
          contactResult: contactResult,
          validationStatus: validationStatus,
          matchedClientKey: null
        });
      }

      return { items: items, present: true };
    }
  };
})();