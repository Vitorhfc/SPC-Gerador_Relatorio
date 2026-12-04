(function () {
  'use strict';

  window.App = window.App || {};

  var POSITIVE_TRATATIVAS = { 1: true, 2: true, 6: true, 8: true, 9: true };

  App.AnalyticsOverview = {
    getDateBounds: function (events) {
      var minIso = '';
      var maxIso = '';

      (events || []).forEach(function (ev) {
        if (!ev.dateISO) return;
        if (!minIso || ev.dateISO < minIso) minIso = ev.dateISO;
        if (!maxIso || ev.dateISO > maxIso) maxIso = ev.dateISO;
      });

      return { minIso: minIso, maxIso: maxIso };
    },

    getFilterOptions: function (model) {
      var opMap = {};
      var tiposMap = {};

      (model.events || []).forEach(function (ev) {
        if (ev.operator) opMap[ev.operator] = true;
        if (ev.tipoFatura) tiposMap[ev.tipoFatura] = true;
      });

      return {
        operators: Object.keys(opMap).sort(),
        tiposFatura: Object.keys(tiposMap).sort()
      };
    },

    filterEvents: function (events, filters) {
      return (events || []).filter(function (ev) {
        if (filters.source && filters.source !== 'all' && ev.source !== filters.source) {
          return false;
        }

        if (filters.startDate || filters.endDate) {
          if (!ev.dateISO) return false;
          if (filters.startDate && ev.dateISO < filters.startDate) return false;
          if (filters.endDate && ev.dateISO > filters.endDate) return false;
        }

        if (filters.operator && filters.operator !== 'all' && ev.operator !== filters.operator) {
          return false;
        }

        if (filters.success && filters.success !== 'all' && ev.success !== filters.success) {
          return false;
        }

        if (filters.tratativa && filters.tratativa !== 'all') {
          if (filters.tratativa === 'none') {
            if (ev.tratativaCode !== null || ev.tratativaLabel) return false;
          } else if (String(ev.tratativaCode) !== String(filters.tratativa)) {
            return false;
          }
        }

        if (filters.tipoFatura && filters.tipoFatura !== 'all' && ev.tipoFatura !== filters.tipoFatura) {
          return false;
        }

        return true;
      });
    },

    computeMetrics: function (filteredEvents, tratativasMap) {
      var totalContacts = filteredEvents.length;
      var successYes = 0;
      var successNo = 0;
      var successBlank = 0;
      var fromCurrent = 0;
      var fromHistory = 0;

      var yesEvents = [];
      var positiveEvents = [];

      var uniqueClients = {};
      var uniqueTitles = {};
      var positiveTitles = {};
      var rawSumWithDuplicates = 0;

      var byDay = {};
      var byTratativa = {};
      var byTipo = {};

      filteredEvents.forEach(function (ev) {
        if (ev.source === 'current') fromCurrent++;
        else fromHistory++;

        if (ev.success === 'SIM') {
          successYes++;
          yesEvents.push(ev);
        } else if (ev.success === 'NÃO') {
          successNo++;
        } else {
          successBlank++;
        }

        if (ev.clientKey) uniqueClients[ev.clientKey] = true;

        var titleId = ev.titulo ? ('T:' + ev.titulo) : ('C:' + ev.clientKey + ':' + ev.valorAtualizado);
        rawSumWithDuplicates += (ev.valorAtualizado || 0);

        if (!uniqueTitles[titleId]) {
          uniqueTitles[titleId] = ev.valorAtualizado || 0;
        }

        if (ev.tratativaCode && POSITIVE_TRATATIVAS[ev.tratativaCode]) {
          positiveEvents.push(ev);
          if (!positiveTitles[titleId]) {
            positiveTitles[titleId] = ev.valorAtualizado || 0;
          }
        }

        if (ev.dateISO) {
          if (!byDay[ev.dateISO]) {
            byDay[ev.dateISO] = {
              iso: ev.dateISO,
              br: ev.date ? ev.date.br.slice(0, 5) : ev.dateISO,
              fullBr: ev.date ? ev.date.br : ev.dateISO,
              total: 0,
              yes: 0,
              no: 0,
              events: []
            };
          }
          byDay[ev.dateISO].total++;
          byDay[ev.dateISO].events.push(ev);
          if (ev.success === 'SIM') byDay[ev.dateISO].yes++;
          else byDay[ev.dateISO].no++;
        }

        var tKey = ev.tratativaCode ? String(ev.tratativaCode) : (ev.tratativaLabel || 'SEM_TRATATIVA');
        var tLabel = ev.tratativaCode
          ? (ev.tratativaCode + '. ' + (tratativasMap[ev.tratativaCode] || ev.tratativaLabel))
          : (ev.tratativaLabel || 'Sem tratativa classificada');

        if (!byTratativa[tKey]) {
          byTratativa[tKey] = {
            key: tKey,
            code: ev.tratativaCode || 99,
            label: tLabel,
            count: 0,
            titlesMap: {},
            amount: 0,
            events: []
          };
        }
        byTratativa[tKey].count++;
        byTratativa[tKey].events.push(ev);
        if (!byTratativa[tKey].titlesMap[titleId]) {
          byTratativa[tKey].titlesMap[titleId] = true;
          byTratativa[tKey].amount += (ev.valorAtualizado || 0);
        }

        var tipo = ev.tipoFatura || 'NÃO INFORMADO';
        if (!byTipo[tipo]) {
          byTipo[tipo] = { label: tipo, count: 0, titlesMap: {}, amount: 0, events: [] };
        }
        byTipo[tipo].count++;
        byTipo[tipo].events.push(ev);
        if (!byTipo[tipo].titlesMap[titleId]) {
          byTipo[tipo].titlesMap[titleId] = true;
          byTipo[tipo].amount += (ev.valorAtualizado || 0);
        }
      });

      var totalAmountWorked = 0;
      Object.keys(uniqueTitles).forEach(function (k) { totalAmountWorked += uniqueTitles[k]; });

      var positiveAmount = 0;
      Object.keys(positiveTitles).forEach(function (k) { positiveAmount += positiveTitles[k]; });

      var dailySeries = Object.keys(byDay).sort().map(function (iso) { return byDay[iso]; });
      var tratativasList = Object.keys(byTratativa).map(function (k) { return byTratativa[k]; }).sort(function (a, b) { return b.count - a.count; });
      var tiposList = Object.keys(byTipo).map(function (k) { return byTipo[k]; }).sort(function (a, b) { return b.count - a.count; });

      var uniqueClientsCount = Object.keys(uniqueClients).length;
      var uniqueTitlesCount = Object.keys(uniqueTitles).length;
      var positiveTitlesCount = Object.keys(positiveTitles).length;
      var successRate = totalContacts > 0 ? (successYes / totalContacts) * 100 : 0;
      var duplicateEventsCount = totalContacts - uniqueTitlesCount;

      var formulas = {
        totalContacts: {
          title: 'Cálculo: Tentativas de contato no filtro',
          formula: 'Total de Tentativas = Ocorrências no Histórico (Col. K–O) + Registros no Contato Atual (Col. S–W)',
          steps: [
            { label: 'Ocorrências de Histórico (Colunas K a O) no filtro', value: App.Numbers.formatInt(fromHistory) },
            { label: 'Registros de Contato Atual (Colunas S a W) no filtro', value: App.Numbers.formatInt(fromCurrent) },
            { label: 'Resultado Total (Soma)', value: App.Numbers.formatInt(totalContacts) + ' tentativas' }
          ],
          note: 'Cada ocorrência separada por "|" nas colunas ocultas K–O conta como 1 tentativa, somada às linhas preenchidas nas colunas S–W dentro do período selecionado.'
        },
        successRate: {
          title: 'Cálculo: Taxa de contato com sucesso',
          formula: 'Taxa (%) = (Contatos com Sucesso "SIM" ÷ Total de Tentativas) × 100',
          steps: [
            { label: 'Contatos marcados como SIM (Col. L e Col. T)', value: App.Numbers.formatInt(successYes) },
            { label: 'Contatos marcados como NÃO (Col. L e Col. T)', value: App.Numbers.formatInt(successNo) },
            { label: 'Contatos sem marcação SIM/NÃO', value: App.Numbers.formatInt(successBlank) },
            { label: 'Conta aplicada', value: '(' + App.Numbers.formatInt(successYes) + ' ÷ ' + App.Numbers.formatInt(totalContacts) + ') × 100' },
            { label: 'Resultado Final', value: successRate.toFixed(2).replace('.', ',') + '%' }
          ],
          note: 'Conforme a regra de negócio, "SIM" mede apenas se houve comunicação efetiva com o responsável, e não a quitação financeira do título.'
        },
        uniqueClients: {
          title: 'Cálculo: Clientes e títulos abordados',
          formula: 'Clientes Únicos = Contagem distinta de CÓDIGO CLIENTE (Col. C)\nTítulos Únicos = Contagem distinta de TÍTULO (Col. E)',
          steps: [
            { label: 'Total de eventos/ligações filtrados', value: App.Numbers.formatInt(totalContacts) },
            { label: 'Títulos distintos (Coluna E) impactados', value: App.Numbers.formatInt(uniqueTitlesCount) },
            { label: 'Clientes distintos (Coluna C) agrupados', value: App.Numbers.formatInt(uniqueClientsCount) }
          ],
          note: 'Um mesmo cliente pode ter vários títulos, e um mesmo título pode receber múltiplas ligações no intervalo. Este indicador elimina repetições para mostrar o alcance real.'
        },
        totalAmount: {
          title: 'Cálculo: Valor atualizado trabalhado',
          formula: 'Valor Trabalhado = Σ VALOR ATUALIZADO (Col. R) dos Títulos Únicos no filtro',
          steps: [
            { label: 'Soma bruta (se somasse cada ligação repetida)', value: App.Numbers.formatBRL(rawSumWithDuplicates) },
            { label: 'Eventos repetidos no mesmo título descartados', value: App.Numbers.formatInt(duplicateEventsCount) + ' ocorrência(s)' },
            { label: 'Títulos únicos considerados (Coluna E)', value: App.Numbers.formatInt(uniqueTitlesCount) },
            { label: 'Valor Atualizado Consolidado (Coluna R)', value: App.Numbers.formatBRL(totalAmountWorked) }
          ],
          note: 'Se um título de R$ 1.000,00 recebeu 3 ligações no período filtrado, seu valor é somado apenas uma vez (R$ 1.000,00) para não inflar o montante da carteira.'
        },
        positiveAmount: {
          title: 'Cálculo: Títulos com encaminhamento positivo',
          formula: 'Valor Positivo = Σ VALOR ATUALIZADO (Col. R) onde Tratativa (Col. N / V) ∈ {1, 2, 6, 8, 9}',
          steps: [
            { label: 'Tratativas incluídas', value: '1 (Já pago), 2 (Irá pagar), 6 (Reenvio boleto), 8 (Desconto), 9 (Parcelamento)' },
            { label: 'Tratativas excluídas', value: '3 (Não pagará), 4 e 5 (Tel. incorreto), 7 (Novo tel.) ou vazias' },
            { label: 'Títulos únicos com encaminhamento positivo', value: App.Numbers.formatInt(positiveTitlesCount) },
            { label: 'Valor Atualizado Consolidado (Coluna R)', value: App.Numbers.formatBRL(positiveAmount) }
          ],
          note: 'Representa o volume financeiro em negociação ativa ou com promessa/declaração de pagamento, sem duplicidade por título.'
        }
      };

      return {
        totalContacts: totalContacts,
        successYes: successYes,
        successNo: successNo,
        successRate: successRate,
        fromCurrent: fromCurrent,
        fromHistory: fromHistory,
        uniqueClientsCount: uniqueClientsCount,
        uniqueTitlesCount: uniqueTitlesCount,
        totalAmountWorked: totalAmountWorked,
        positiveTitlesCount: positiveTitlesCount,
        positiveAmount: positiveAmount,
        dailySeries: dailySeries,
        tratativasList: tratativasList,
        tiposList: tiposList,
        formulas: formulas,
        eventBuckets: {
          all: filteredEvents,
          yes: yesEvents,
          positive: positiveEvents
        }
      };
    }
  };
})();