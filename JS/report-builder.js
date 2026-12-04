(function () {
  'use strict';

  window.App = window.App || {};

  function classifyRowStatus(row, client) {
    var obs = App.Text.normalizeKey(
      (row.currentContact && row.currentContact.obs ? row.currentContact.obs + ' ' : '') +
      (row.history && row.history.length ? row.history[row.history.length - 1].obs : '')
    );
    var trat = (row.currentContact && row.currentContact.tratativaCode) ||
      (row.history && row.history.length ? row.history[row.history.length - 1].tratativaCode : null);

    var attNote = '';
    if (client && client.attentionNotes && client.attentionNotes.length) {
      attNote = App.Text.normalizeKey(client.attentionNotes.map(function (n) { return n.result; }).join(' '));
    }
    var combined = obs + ' ' + attNote;

    if (combined.indexOf('CANCELAMENTO') !== -1 || combined.indexOf('MEDIDAS CABIVEIS') !== -1 || combined.indexOf('INSATISFEIT') !== -1 || combined.indexOf('SEM RETORNO') !== -1) {
      return { bucket: 'critico', label: 'Crítico (Risco / Sem Retorno)' };
    }
    if (trat === 4 || trat === 5 || combined.indexOf('TELEFONE INCORRETO') !== -1 || combined.indexOf('DESCONHECIDO') !== -1 || combined.indexOf('INEXISTENTE') !== -1) {
      return { bucket: 'tel_invalido', label: 'Telefone Incorreto / Desconhecido' };
    }
    if (trat === 1 || trat === 2 || trat === 6 || trat === 8 || trat === 9 || combined.indexOf('ACEITE') !== -1) {
      var detail = 'Aceite / Negociação Ativa';
      if (trat === 9 || combined.indexOf('PARCELAMENTO') !== -1) detail = 'Aceite (Parcelamento)';
      else if (trat === 8 || combined.indexOf('DESCONTO') !== -1) detail = 'Aceite (Pedido de Desconto)';
      else if (trat === 6 || combined.indexOf('BOLETO') !== -1) detail = 'Aceite (Reenvio de Boleto)';
      else if (trat === 1) detail = 'Informa Pagamento Realizado';
      else if (trat === 2) detail = 'Promessa de Pagamento';
      return { bucket: 'aceite', label: detail };
    }
    if (combined.indexOf('LIGACAO CAIU') !== -1 || combined.indexOf('DESLIGOU') !== -1) {
      return { bucket: 'caiu', label: 'Ligação Caiu' };
    }
    if (combined.indexOf('CORREIO DE VOZ') !== -1) {
      return { bucket: 'caixa_postal', label: 'Correio de Voz' };
    }
    if (combined.indexOf('CAIXA POSTAL') !== -1) {
      return { bucket: 'caixa_postal', label: 'Caixa Postal' };
    }
    if (combined.indexOf('SOFTBOX') !== -1) {
      return { bucket: 'aceite', label: 'Contato via Softbox' };
    }
    return { bucket: 'outros', label: row.currentContact.obs || 'Sem contato registrado' };
  }

  App.ReportBuilder = {
    CLIENT_COLUMNS: [
      { id: 'codigo', label: 'Cód. Cliente', defaultOn: false },
      { id: 'cliente', label: 'Cliente', defaultOn: true },
      { id: 'status', label: 'Status / Ocorrência', defaultOn: true },
      { id: 'titulos', label: 'Títulos', defaultOn: true },
      { id: 'vencimento', label: 'Vencimento Ref.', defaultOn: false },
      { id: 'principal', label: 'Principal (R$)', defaultOn: true },
      { id: 'encargos', label: 'Encargos (R$)', defaultOn: true },
      { id: 'atualizado', label: 'Total Atualizado (R$)', defaultOn: true },
      { id: 'telefone', label: 'Telefone', defaultOn: false },
      { id: 'email', label: 'E-mail NF', defaultOn: false },
      { id: 'operador', label: 'Operador', defaultOn: false }
    ],

    // Filtra clientes e títulos que tiveram movimentação no range de datas (ou todos se sem filtro de data)
    buildPortfolioData: function (model, cfg) {
      var hasDateFilter = Boolean(cfg.startDate || cfg.endDate);

      // Identifica quais títulos/clientes tiveram eventos no range de datas
      var matchedClientKeys = {};
      var matchedTitleIds = {};
      var latestEventByClient = {};

      (model.events || []).forEach(function (ev) {
        if (cfg.source && cfg.source !== 'all' && ev.source !== cfg.source) return;
        if (hasDateFilter) {
          if (!ev.dateISO) return;
          if (cfg.startDate && ev.dateISO < cfg.startDate) return;
          if (cfg.endDate && ev.dateISO > cfg.endDate) return;
        }
        matchedClientKeys[ev.clientKey] = true;
        if (ev.titulo) matchedTitleIds[ev.titulo] = true;
        if (!latestEventByClient[ev.clientKey]) {
          latestEventByClient[ev.clientKey] = ev;
        }
      });

      var selectedClients = model.clientsList.filter(function (cl) {
        if (cfg.onlyAttention && !cl.isAttention) return false;
        if (hasDateFilter && !matchedClientKeys[cl.key]) return false;
        return true;
      });

      var totalPrincipal = 0;
      var totalEncargos = 0;
      var totalAtualizado = 0;
      var totalTitles = 0;
      var countPremio = 0;
      var countCopart = 0;

      var statusBuckets = {
        caixa_postal: { label: 'Caixa Postal / Correio de Voz', clients: [] },
        aceite: { label: 'Aceite / Negociação Ativa', clients: [] },
        critico: { label: 'Crítico / Risco Cancelamento', clients: [] },
        tel_invalido: { label: 'Telefone Incorreto / Desconhecido', clients: [] },
        caiu: { label: 'Ligação Caiu', clients: [] },
        outros: { label: 'Outros / Sem Contato Efetivo', clients: [] }
      };

      var clientRecords = selectedClients.map(function (cl) {
        var rowsToUse = cl.rows;
        var pSum = 0;
        var jSum = 0;
        var aSum = 0;
        var minDue = null;

        rowsToUse.forEach(function (r) {
          pSum += r.valorTitulo;
          jSum += r.valorJuros;
          aSum += r.valorAtualizado;
          if (r.tipoFatura === 'PRÊMIO') countPremio++;
          else if (r.tipoFatura.indexOf('COPART') !== -1) countCopart++;
          if (r.vencimento && (!minDue || r.vencimento.timestamp < minDue.timestamp)) {
            minDue = r.vencimento;
          }
        });

        totalPrincipal += pSum;
        totalEncargos += jSum;
        totalAtualizado += aSum;
        totalTitles += rowsToUse.length;

        var repRow = rowsToUse[0];
        var st = classifyRowStatus(repRow, cl);
        if (statusBuckets[st.bucket]) {
          statusBuckets[st.bucket].clients.push(cl.displayName);
        }

        var lastEv = latestEventByClient[cl.key];

        return {
          clientKey: cl.key,
          codigo: cl.codigoCliente || '—',
          cliente: cl.displayName,
          statusLabel: st.label,
          statusBucket: st.bucket,
          titulosCount: rowsToUse.length,
          vencimento: minDue ? minDue.br : '—',
          principal: pSum,
          encargos: jSum,
          atualizado: aSum,
          telefone: App.Text.formatPhone(cl.telefone) || '—',
          email: cl.email || '—',
          operador: (lastEv && lastEv.operator) || repRow.currentContact.operator || '—',
          rows: rowsToUse
        };
      });

      // Ordenação
      if (cfg.sortBy === 'alpha') {
        clientRecords.sort(function (a, b) { return a.cliente.localeCompare(b.cliente); });
      } else if (cfg.sortBy === 'titles') {
        clientRecords.sort(function (a, b) { return b.titulosCount - a.titulosCount; });
      } else {
        clientRecords.sort(function (a, b) { return b.atualizado - a.atualizado; });
      }

      // Clientes não localizados na planilha (vindos da aba Atenção)
      var notFoundClients = [];
      if (model.alerts) {
        model.alerts.forEach(function (msg) {
          var m = msg.match(/cliente "([^"]+)" não localizado/);
          if (m) notFoundClients.push(m[1]);
        });
      }

      var ticketMedio = clientRecords.length > 0 ? (totalAtualizado / clientRecords.length) : 0;

      return {
        clients: clientRecords,
        notFoundClients: notFoundClients,
        totalClientsInSheet: clientRecords.length,
        totalClientsAnalyzed: clientRecords.length + (cfg.onlyAttention ? notFoundClients.length : 0),
        totalTitles: totalTitles,
        countPremio: countPremio,
        countCopart: countCopart,
        totalPrincipal: totalPrincipal,
        totalEncargos: totalEncargos,
        totalAtualizado: totalAtualizado,
        ticketMedio: ticketMedio,
        statusBuckets: statusBuckets
      };
    }
  };
})();