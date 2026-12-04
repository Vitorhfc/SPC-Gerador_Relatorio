(function () {
  'use strict';

  window.App = window.App || {};

  function buildClientKey(row) {
    if (row.codigoCliente) {
      return 'COD:' + row.codigoCliente;
    }
    var normName = App.Text.stripDocPrefix(row.nomeSocial || row.grupoCliente);
    if (normName) {
      return 'NAME:' + normName;
    }
    return 'ROW:' + row.excelRow;
  }

  App.ClientGrouper = {
    group: function (rows, attentionItems) {
      var clientsMap = {};
      var clientsList = [];

      // 1. Agrupa todas as linhas pertencentes ao mesmo cliente
      rows.forEach(function (row) {
        var key = buildClientKey(row);
        row.clientKey = key;

        if (!clientsMap[key]) {
          clientsMap[key] = {
            key: key,
            codigoCliente: row.codigoCliente,
            displayName: row.displayName,
            grupoCliente: row.grupoCliente,
            nomeSocial: row.nomeSocial,
            termo: row.termo,
            telefone: row.telefone,
            email: row.email,
            rows: [],
            totalTitulo: 0,
            totalJuros: 0,
            totalAtualizado: 0,
            hasCurrentContact: false,
            hasHistory: false,
            hasAlerts: false,
            isAttention: false,
            attentionNotes: [],
            bandIndex: 0
          };
          clientsList.push(clientsMap[key]);
        }

        var c = clientsMap[key];
        if (!c.nomeSocial && row.nomeSocial) {
          c.nomeSocial = row.nomeSocial;
          c.displayName = row.nomeSocial;
        }
        if (!c.telefone && row.telefone) c.telefone = row.telefone;
        if (!c.email && row.email) c.email = row.email;
        if (!c.termo && row.termo) c.termo = row.termo;

        c.rows.push(row);
        c.totalTitulo += row.valorTitulo;
        c.totalJuros += row.valorJuros;
        c.totalAtualizado += row.valorAtualizado;

        if (row.currentContact.hasData) c.hasCurrentContact = true;
        if (row.history.length > 0) c.hasHistory = true;
        if (row.rowAlerts.length > 0) c.hasAlerts = true;
      });

      // 2. Ordena linhas mantendo cada cliente coeso (preserva ordem original de aparição do cliente)
      var orderedRows = [];
      clientsList.forEach(function (client, idx) {
        client.bandIndex = idx % App.Config.BAND_COUNT;
        client.rows.forEach(function (r, rIdx) {
          r.bandIndex = client.bandIndex;
          r.isClientStart = (rIdx === 0);
          orderedRows.push(r);
        });
      });

      // 3. Cruza clientes solicitados atenção com a base agrupada
      var unmatchedAttention = [];
      (attentionItems || []).forEach(function (att) {
        var found = null;
        for (var i = 0; i < clientsList.length; i++) {
          var cl = clientsList[i];
          if (
            App.Text.namesMatch(att.clientName, cl.nomeSocial) ||
            App.Text.namesMatch(att.clientName, cl.grupoCliente)
          ) {
            found = cl;
            break;
          }
        }

        if (found) {
          found.isAttention = true;
          att.matchedClientKey = found.key;
          found.attentionNotes.push({
            result: att.contactResult,
            status: att.validationStatus
          });
        } else if (att.validationStatus !== 'NAO ESTA NA PLANILHA' && att.validationStatus !== 'NÃO ESTÁ NA PLANILHA') {
          unmatchedAttention.push(att);
        }
      });

      return {
        orderedRows: orderedRows,
        clientsMap: clientsMap,
        clientsList: clientsList,
        unmatchedAttention: unmatchedAttention
      };
    }
  };
})();