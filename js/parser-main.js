(function () {
  'use strict';

  window.App = window.App || {};

  App.ParserMain = {
    parse: function (mainSheet, tratativasMap) {
      var C = App.Config.COLS;
      var matrix = mainSheet.matrix;
      var rows = [];
      var alerts = [];

      // Linha 0 é cabeçalho; dados começam no índice 1 (linha 2 do Excel)
      for (var i = 1; i < matrix.length; i++) {
        var r = matrix[i];
        var excelRowNumber = i + 1;

        var grupoCliente = App.Text.clean(r[C.GRUPO_CLIENTE]);
        var codigoCliente = App.Text.normalizeCode(r[C.CODIGO_CLIENTE]);
        var nomeSocial = App.Text.clean(r[C.NOME_SOCIAL]);
        var titulo = App.Text.normalizeCode(r[C.TITULO]);

        // Ignora linhas totalmente em branco no rodapé da planilha
        if (!grupoCliente && !codigoCliente && !nomeSocial && !titulo) {
          continue;
        }

        var vencimento = App.Dates.parse(r[C.VENCIMENTO]);
        var dataEnvio = App.Dates.parse(r[C.DATA_ENVIO]);

        var valorTitulo = App.Numbers.parseMoney(r[C.VALOR_TITULO]);
        var valorJuros = App.Numbers.parseMoney(r[C.VALOR_JUROS]);
        var valorAtualizado = App.Numbers.parseMoney(r[C.VALOR_ATUALIZADO]);

        // Decomposição do histórico oculto (K..O)
        var histParsed = App.ParserHistory.parseRowHistory(r, excelRowNumber, tratativasMap);
        if (histParsed.alerts.length) {
          alerts = alerts.concat(histParsed.alerts);
        }

        // Decomposição do contato atual (S..W)
        var rawContatoData = App.Text.clean(r[C.CONTATO_DATA]);
        var contatoData = App.Dates.parse(r[C.CONTATO_DATA]);
        var contatoSucesso = App.Text.normalizeYesNo(r[C.CONTATO_SUCESSO]);
        var contatoPessoa = App.Text.normalizeOperator(r[C.CONTATO_PESSOA]);
        var contatoTrat = App.ParserAux.resolveTratativa(r[C.CONTATO_TRATATIVA], tratativasMap);
        var contatoObs = App.Text.clean(r[C.CONTATO_OBS]);

        if (rawContatoData && !contatoData) {
          alerts.push('Linha ' + excelRowNumber + ': data inválida no contato atual "' + rawContatoData + '".');
        }

        var hasCurrentContact = Boolean(
          contatoData || contatoSucesso || contatoPessoa || contatoTrat.label || contatoObs
        );

        var rowAlerts = [];
        if (!codigoCliente && !nomeSocial && !grupoCliente) {
          rowAlerts.push('Cliente sem código ou nome');
        }
        if (hasCurrentContact && !contatoData) {
          rowAlerts.push('Contato atual sem data');
        }
        if (rowAlerts.length) {
          alerts.push('Linha ' + excelRowNumber + ' (Título ' + (titulo || 's/n') + '): ' + rowAlerts.join('; ') + '.');
        }

        rows.push({
          excelRow: excelRowNumber,
          termo: App.Text.clean(r[C.TERMO]),
          grupoCliente: grupoCliente,
          codigoCliente: codigoCliente,
          nomeSocial: nomeSocial,
          displayName: nomeSocial || grupoCliente || ('Cliente ' + (codigoCliente || 'sem nome')),
          titulo: titulo,
          tipoFatura: App.Text.clean(r[C.TIPO_FATURA]).toUpperCase(),
          vencimento: vencimento,
          dataEnvio: dataEnvio,
          telefone: App.Text.clean(r[C.TELEFONE]),
          email: App.Text.clean(r[C.EMAIL]),

          history: histParsed.entries,

          valorTitulo: valorTitulo,
          valorJuros: valorJuros,
          valorAtualizado: valorAtualizado,

          currentContact: {
            hasData: hasCurrentContact,
            date: contatoData,
            success: contatoSucesso,
            operator: contatoPessoa,
            tratativaCode: contatoTrat.code,
            tratativaLabel: contatoTrat.label,
            obs: contatoObs
          },

          rowAlerts: rowAlerts,
          clientKey: '',       // Preenchido em client-grouper.js
          isClientStart: false,// Preenchido em client-grouper.js
          bandIndex: 0         // Preenchido em client-grouper.js
        });
      }

      return { rows: rows, alerts: alerts };
    }
  };
})();