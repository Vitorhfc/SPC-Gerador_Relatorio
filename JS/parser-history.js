(function () {
  'use strict';

  window.App = window.App || {};

  // Divide "10) 46304 | 16) 46344" em [{ seq: '10', value: '46304' }, ...]
  function splitTokens(rawCell) {
    var s = App.Text.clean(rawCell);
    if (!s) return [];

    return s.split('|').map(function (part, idx) {
      var trimmed = part.trim();
      var m = trimmed.match(/^(\d+)\)\s*(.*)$/);
      if (m) {
        return { seq: m[1], value: m[2].trim(), hasSeq: true };
      }
      return { seq: 'idx_' + idx, value: trimmed, hasSeq: false };
    }).filter(function (item) {
      return item.value !== '' || item.hasSeq;
    });
  }

  App.ParserHistory = {
    parseRowHistory: function (row, excelRowNumber, tratativasMap) {
      var C = App.Config.COLS;
      var alerts = [];

      var datas = splitTokens(row[C.HIST_DATA]);
      var sucessos = splitTokens(row[C.HIST_SUCESSO]);
      var pessoas = splitTokens(row[C.HIST_PESSOA]);
      var tratativas = splitTokens(row[C.HIST_TRATATIVA]);
      var obs = splitTokens(row[C.HIST_OBS]);

      if (!datas.length && !sucessos.length && !pessoas.length && !tratativas.length && !obs.length) {
        return { entries: [], alerts: alerts };
      }

      // Preserva a ordem de aparição das ocorrências usando a numeração "10)", "16)" como chave
      var orderedKeys = [];
      var bucket = {};

      function ensureBucket(key) {
        if (!bucket[key]) {
          bucket[key] = { seq: key, rawData: '', rawSucesso: '', rawPessoa: '', rawTratativa: '', rawObs: '' };
          orderedKeys.push(key);
        }
        return bucket[key];
      }

      datas.forEach(function (t) { ensureBucket(t.seq).rawData = t.value; });
      sucessos.forEach(function (t) { ensureBucket(t.seq).rawSucesso = t.value; });
      pessoas.forEach(function (t) { ensureBucket(t.seq).rawPessoa = t.value; });
      tratativas.forEach(function (t) { ensureBucket(t.seq).rawTratativa = t.value; });
      obs.forEach(function (t) { ensureBucket(t.seq).rawObs = t.value; });

      var entries = orderedKeys.map(function (key) {
        var b = bucket[key];
        var parsedDate = App.Dates.parse(b.rawData);

        if (b.rawData && !parsedDate) {
          alerts.push('Linha ' + excelRowNumber + ': data inválida no histórico (' + key + ') "' + b.rawData + '".');
        }

        var trat = App.ParserAux.resolveTratativa(b.rawTratativa, tratativasMap);

        return {
          seq: key.indexOf('idx_') === 0 ? '' : key,
          date: parsedDate,
          rawDate: b.rawData,
          success: App.Text.normalizeYesNo(b.rawSucesso),
          operator: App.Text.normalizeOperator(b.rawPessoa),
          tratativaCode: trat.code,
          tratativaLabel: trat.label,
          obs: App.Text.clean(b.rawObs)
        };
      });

      return { entries: entries, alerts: alerts };
    }
  };
})();