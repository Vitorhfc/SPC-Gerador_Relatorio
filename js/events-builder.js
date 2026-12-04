(function () {
  'use strict';

  window.App = window.App || {};

  // Constrói a linha do tempo unificada (Histórico K..O + Contato Atual S..W)
  // Servirá tanto ao Drawer do Cliente quanto às Telas 2 e 3 (filtro por range de datas)
  App.EventsBuilder = {
    build: function (orderedRows) {
      var allEvents = [];

      orderedRows.forEach(function (row) {
        // 1. Eventos vindos das colunas ocultas de Histórico (K..O)
        row.history.forEach(function (h) {
          allEvents.push({
            source: 'history',
            seq: h.seq,
            date: h.date,
            dateISO: h.date ? h.date.iso : '',
            timestamp: h.date ? h.date.timestamp : 0,
            success: h.success,
            operator: h.operator,
            tratativaCode: h.tratativaCode,
            tratativaLabel: h.tratativaLabel,
            obs: h.obs,
            clientKey: row.clientKey,
            clientName: row.displayName,
            codigoCliente: row.codigoCliente,
            titulo: row.titulo,
            tipoFatura: row.tipoFatura,
            valorAtualizado: row.valorAtualizado
          });
        });

        // 2. Evento vindo das colunas ativas de Contato Atual (S..W)
        if (row.currentContact.hasData) {
          var cc = row.currentContact;
          allEvents.push({
            source: 'current',
            seq: 'ATUAL',
            date: cc.date,
            dateISO: cc.date ? cc.date.iso : '',
            timestamp: cc.date ? cc.date.timestamp : Number.MAX_SAFE_INTEGER,
            success: cc.success,
            operator: cc.operator,
            tratativaCode: cc.tratativaCode,
            tratativaLabel: cc.tratativaLabel,
            obs: cc.obs,
            clientKey: row.clientKey,
            clientName: row.displayName,
            codigoCliente: row.codigoCliente,
            titulo: row.titulo,
            tipoFatura: row.tipoFatura,
            valorAtualizado: row.valorAtualizado
          });
        }
      });

      // Ordena cronologicamente (mais recentes primeiro)
      allEvents.sort(function (a, b) {
        if (a.source !== b.source) {
          return a.source === 'current' ? -1 : 1;
        }
        return b.timestamp - a.timestamp;
      });

      return allEvents;
    }
  };
})();