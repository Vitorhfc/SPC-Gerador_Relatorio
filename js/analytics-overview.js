(function () {
  'use strict';

  window.App = window.App || {};

  // Tratativas que representam avanço ou intenção de regularização
  var POSITIVE_TRATATIVAS = { 1: true, 2: true, 6: true, 8: true, 9: true };

  App.AnalyticsOverview = {
    // Descobre a menor e a maior data válida entre Histórico (K..O) e Contato Atual (S..W)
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

    // Extrai opções únicas para popular os selects de filtro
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

    // Filtra eventos unificados (K..O + S..W) pelo range de datas e demais critérios
    filterEvents: function (events, filters) {
      return (events || []).filter(function (ev) {
        if (filters.source && filters.source !== 'all' && ev.source !== filters.source) {
          return false;
        }

        if (filters.startDate || filters.endDate) {
          // Se o usuário definiu um range de datas, eventos sem data ficam de fora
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

    // Calcula KPIs, séries diárias e distribuições a partir dos eventos filtrados
    computeMetrics: function (filteredEvents, tratativasMap) {
      var totalContacts = filteredEvents.length;
      var successYes = 0;
      var successNo = 0;
      var fromCurrent = 0;
      var fromHistory = 0;

      var uniqueClients = {};
      var uniqueTitles = {};       // tituloKey -> valorAtualizado (evita dupla contagem)
      var positiveTitles = {};     // tituloKey -> valorAtualizado (tratativas 1,2,6,8,9)

      var byDay = {};              // dateISO -> { iso, br, total, yes, no }
      var byTratativa = {};        // codeOrLabel -> { key, label, count, titlesMap, amount }
      var byTipo = {};             // tipoFatura -> { label, count, titlesMap, amount }

      filteredEvents.forEach(function (ev) {
        if (ev.source === 'current') fromCurrent++;
        else fromHistory++;

        if (ev.success === 'SIM') successYes++;
        else if (ev.success === 'NÃO') successNo++;

        if (ev.clientKey) uniqueClients[ev.clientKey] = true;

        var titleId = ev.titulo ? ('T:' + ev.titulo) : ('C:' + ev.clientKey + ':' + ev.valorAtualizado);
        if (!uniqueTitles[titleId]) {
          uniqueTitles[titleId] = ev.valorAtualizado || 0;
        }

        if (ev.tratativaCode && POSITIVE_TRATATIVAS[ev.tratativaCode]) {
          if (!positiveTitles[titleId]) {
            positiveTitles[titleId] = ev.valorAtualizado || 0;
          }
        }

        // Série diária
        if (ev.dateISO) {
          if (!byDay[ev.dateISO]) {
            byDay[ev.dateISO] = {
              iso: ev.dateISO,
              br: ev.date ? ev.date.br.slice(0, 5) : ev.dateISO,
              fullBr: ev.date ? ev.date.br : ev.dateISO,
              total: 0,
              yes: 0,
              no: 0
            };
          }
          byDay[ev.dateISO].total++;
          if (ev.success === 'SIM') byDay[ev.dateISO].yes++;
          else byDay[ev.dateISO].no++;
        }

        // Agrupamento por tratativa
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
            amount: 0
          };
        }
        byTratativa[tKey].count++;
        if (!byTratativa[tKey].titlesMap[titleId]) {
          byTratativa[tKey].titlesMap[titleId] = true;
          byTratativa[tKey].amount += (ev.valorAtualizado || 0);
        }

        // Agrupamento por tipo de fatura
        var tipo = ev.tipoFatura || 'NÃO INFORMADO';
        if (!byTipo[tipo]) {
          byTipo[tipo] = { label: tipo, count: 0, titlesMap: {}, amount: 0 };
        }
        byTipo[tipo].count++;
        if (!byTipo[tipo].titlesMap[titleId]) {
          byTipo[tipo].titlesMap[titleId] = true;
          byTipo[tipo].amount += (ev.valorAtualizado || 0);
        }
      });

      var totalAmountWorked = 0;
      Object.keys(uniqueTitles).forEach(function (k) {
        totalAmountWorked += uniqueTitles[k];
      });

      var positiveAmount = 0;
      Object.keys(positiveTitles).forEach(function (k) {
        positiveAmount += positiveTitles[k];
      });

      var dailySeries = Object.keys(byDay).sort().map(function (iso) {
        return byDay[iso];
      });

      var tratativasList = Object.keys(byTratativa).map(function (k) {
        return byTratativa[k];
      }).sort(function (a, b) {
        return b.count - a.count;
      });

      var tiposList = Object.keys(byTipo).map(function (k) {
        return byTipo[k];
      }).sort(function (a, b) {
        return b.count - a.count;
      });

      var successRate = totalContacts > 0 ? (successYes / totalContacts) * 100 : 0;

      return {
        totalContacts: totalContacts,
        successYes: successYes,
        successNo: successNo,
        successRate: successRate,
        fromCurrent: fromCurrent,
        fromHistory: fromHistory,
        uniqueClientsCount: Object.keys(uniqueClients).length,
        uniqueTitlesCount: Object.keys(uniqueTitles).length,
        totalAmountWorked: totalAmountWorked,
        positiveTitlesCount: Object.keys(positiveTitles).length,
        positiveAmount: positiveAmount,
        dailySeries: dailySeries,
        tratativasList: tratativasList,
        tiposList: tiposList
      };
    }
  };
})();