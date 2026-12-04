(function () {
  'use strict';

  window.App = window.App || {};

  App.DataModel = {
    buildFromSheets: function (sheets) {
      var auxData = App.ParserAux.parse(sheets.aux);
      var mainData = App.ParserMain.parse(sheets.main, auxData.tratativasMap);
      var attentionData = App.ParserAttention.parse(sheets.attention);

      var grouped = App.ClientGrouper.group(mainData.rows, attentionData.items);
      var events = App.EventsBuilder.build(grouped.orderedRows);

      var alerts = mainData.alerts.slice();
      grouped.unmatchedAttention.forEach(function (att) {
        alerts.push(
          'Aba Atenção (linha ' + att.excelRow + '): cliente "' + att.clientName + '" não localizado na base principal.'
        );
      });

      // Consolida métricas globais
      var workedClients = 0;
      var attentionClients = 0;
      var totalAtualizado = 0;

      grouped.clientsList.forEach(function (cl) {
        if (cl.hasCurrentContact) workedClients++;
        if (cl.isAttention) attentionClients++;
        totalAtualizado += cl.totalAtualizado;
      });

      return {
        sheetNames: {
          main: sheets.main.name,
          attention: sheets.attention ? sheets.attention.name : null,
          aux: sheets.aux ? sheets.aux.name : null
        },
        tratativasMap: auxData.tratativasMap,
        rows: grouped.orderedRows,
        clientsMap: grouped.clientsMap,
        clientsList: grouped.clientsList,
        events: events,
        alerts: alerts,
        summary: {
          totalClients: grouped.clientsList.length,
          totalTitles: grouped.orderedRows.length,
          totalAtualizado: totalAtualizado,
          workedClients: workedClients,
          attentionClients: attentionClients,
          hasAttentionSheet: attentionData.present
        }
      };
    }
  };
})();