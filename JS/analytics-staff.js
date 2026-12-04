(function () {
  'use strict';

  window.App = window.App || {};

  var POSITIVE_TRATATIVAS = { 1: true, 2: true, 6: true, 8: true, 9: true };

  App.AnalyticsStaff = {
    computeStaffMetrics: function (filteredEvents, tratativasMap, sortBy) {
      var opMap = {};
      var teamUniqueClients = {};
      var teamUniqueTitles = {};
      var teamActiveDays = {};
      var teamTotalContacts = filteredEvents.length;
      var teamSuccessYes = 0;
      var teamYesEvents = [];

      filteredEvents.forEach(function (ev) {
        var opName = ev.operator || 'NÃO IDENTIFICADO';
        if (ev.success === 'SIM') {
          teamSuccessYes++;
          teamYesEvents.push(ev);
        }
        if (ev.clientKey) teamUniqueClients[ev.clientKey] = true;
        if (ev.dateISO) teamActiveDays[ev.dateISO] = true;

        var titleId = ev.titulo ? ('T:' + ev.titulo) : ('C:' + ev.clientKey + ':' + ev.valorAtualizado);
        if (!teamUniqueTitles[titleId]) {
          teamUniqueTitles[titleId] = ev.valorAtualizado || 0;
        }

        if (!opMap[opName]) {
          opMap[opName] = {
            operator: opName,
            events: [],
            totalContacts: 0,
            fromCurrent: 0,
            fromHistory: 0,
            successYes: 0,
            successNo: 0,
            successBlank: 0,
            daysMap: {},
            clientsMap: {},
            titlesMap: {},
            positiveTitlesMap: {},
            tratativasMap: {},
            dailyMap: {}
          };
        }

        var st = opMap[opName];
        st.events.push(ev);
        st.totalContacts++;
        if (ev.source === 'current') st.fromCurrent++;
        else st.fromHistory++;

        if (ev.success === 'SIM') st.successYes++;
        else if (ev.success === 'NÃO') st.successNo++;
        else st.successBlank++;

        if (ev.clientKey) st.clientsMap[ev.clientKey] = true;

        if (!st.titlesMap[titleId]) {
          st.titlesMap[titleId] = ev.valorAtualizado || 0;
        }

        if (ev.tratativaCode && POSITIVE_TRATATIVAS[ev.tratativaCode]) {
          if (!st.positiveTitlesMap[titleId]) {
            st.positiveTitlesMap[titleId] = ev.valorAtualizado || 0;
          }
        }

        if (ev.dateISO) {
          st.daysMap[ev.dateISO] = true;
          if (!st.dailyMap[ev.dateISO]) {
            st.dailyMap[ev.dateISO] = {
              iso: ev.dateISO,
              br: ev.date ? ev.date.br : ev.dateISO,
              total: 0,
              yes: 0,
              no: 0,
              events: []
            };
          }
          st.dailyMap[ev.dateISO].total++;
          st.dailyMap[ev.dateISO].events.push(ev);
          if (ev.success === 'SIM') st.dailyMap[ev.dateISO].yes++;
          else st.dailyMap[ev.dateISO].no++;
        }

        var tKey = ev.tratativaCode ? String(ev.tratativaCode) : (ev.tratativaLabel || 'SEM_TRATATIVA');
        var tLabel = ev.tratativaCode
          ? (ev.tratativaCode + '. ' + (tratativasMap[ev.tratativaCode] || ev.tratativaLabel))
          : (ev.tratativaLabel || 'Sem tratativa classificada');

        if (!st.tratativasMap[tKey]) {
          st.tratativasMap[tKey] = {
            code: ev.tratativaCode || 99,
            label: tLabel,
            count: 0,
            titlesMap: {},
            amount: 0,
            events: []
          };
        }
        st.tratativasMap[tKey].count++;
        st.tratativasMap[tKey].events.push(ev);
        if (!st.tratativasMap[tKey].titlesMap[titleId]) {
          st.tratativasMap[tKey].titlesMap[titleId] = true;
          st.tratativasMap[tKey].amount += (ev.valorAtualizado || 0);
        }
      });

      var staffList = Object.keys(opMap).map(function (opName) {
        var st = opMap[opName];
        var activeDaysCount = Object.keys(st.daysMap).length;
        var uniqueClientsCount = Object.keys(st.clientsMap).length;
        var uniqueTitlesCount = Object.keys(st.titlesMap).length;
        var positiveTitlesCount = Object.keys(st.positiveTitlesMap).length;

        var totalAmount = 0;
        Object.keys(st.titlesMap).forEach(function (k) { totalAmount += st.titlesMap[k]; });

        var positiveAmount = 0;
        Object.keys(st.positiveTitlesMap).forEach(function (k) { positiveAmount += st.positiveTitlesMap[k]; });

        var successRate = st.totalContacts > 0 ? (st.successYes / st.totalContacts) * 100 : 0;
        var avgPerDay = activeDaysCount > 0 ? (st.totalContacts / activeDaysCount) : st.totalContacts;
        var shareOfTeam = teamTotalContacts > 0 ? (st.totalContacts / teamTotalContacts) * 100 : 0;

        var tratativasList = Object.keys(st.tratativasMap).map(function (k) {
          return st.tratativasMap[k];
        }).sort(function (a, b) {
          return b.count - a.count;
        });

        var dailyList = Object.keys(st.dailyMap).sort().map(function (iso) {
          return st.dailyMap[iso];
        });

        var formulaSpec = {
          title: 'Produtividade: ' + st.operator,
          formula: 'Contatos = Histórico (Col. M) + Atual (Col. U)\nTaxa de Sucesso (%) = (Contatos SIM ÷ Total do Operador) × 100\nMédia/Dia = Total de Contatos ÷ Dias Ativos do Operador',
          steps: [
            { label: 'Contatos no Histórico (Coluna M)', value: App.Numbers.formatInt(st.fromHistory) },
            { label: 'Contatos no Ciclo Atual (Coluna U)', value: App.Numbers.formatInt(st.fromCurrent) },
            { label: 'Total de tentativas do operador (' + shareOfTeam.toFixed(1).replace('.', ',') + '% da equipe)', value: App.Numbers.formatInt(st.totalContacts) },
            { label: 'Contatos com sucesso (SIM vs NÃO)', value: App.Numbers.formatInt(st.successYes) + ' SIM · ' + App.Numbers.formatInt(st.successNo) + ' NÃO (' + successRate.toFixed(1).replace('.', ',') + '%)' },
            { label: 'Dias com registro e média diária', value: activeDaysCount + ' dia(s) · ' + avgPerDay.toFixed(1).replace('.', ',') + ' contatos/dia' },
            { label: 'Carteira única abordada (Clientes / Títulos)', value: App.Numbers.formatInt(uniqueClientsCount) + ' clientes · ' + App.Numbers.formatInt(uniqueTitlesCount) + ' títulos' },
            { label: 'Valor atualizado movimentado (Coluna R)', value: App.Numbers.formatBRL(totalAmount) },
            { label: 'Valor com encaminhamento positivo (Trat. 1,2,6,8,9)', value: App.Numbers.formatBRL(positiveAmount) + ' (' + positiveTitlesCount + ' títulos)' }
          ],
          note: 'Os nomes de operadores são normalizados em maiúsculas (ex.: "Sarah" e "SARAH" são unificados). Valores financeiros somam cada título único apenas uma vez.'
        };

        return {
          operator: st.operator,
          events: st.events,
          totalContacts: st.totalContacts,
          fromCurrent: st.fromCurrent,
          fromHistory: st.fromHistory,
          successYes: st.successYes,
          successNo: st.successNo,
          successRate: successRate,
          activeDaysCount: activeDaysCount,
          avgPerDay: avgPerDay,
          uniqueClientsCount: uniqueClientsCount,
          uniqueTitlesCount: uniqueTitlesCount,
          totalAmount: totalAmount,
          positiveTitlesCount: positiveTitlesCount,
          positiveAmount: positiveAmount,
          shareOfTeam: shareOfTeam,
          tratativasList: tratativasList,
          dailyList: dailyList,
          formulaSpec: formulaSpec
        };
      });

      staffList.sort(function (a, b) {
        if (sortBy === 'success_rate') return b.successRate - a.successRate || b.totalContacts - a.totalContacts;
        if (sortBy === 'amount') return b.totalAmount - a.totalAmount;
        if (sortBy === 'positive_amount') return b.positiveAmount - a.positiveAmount;
        if (sortBy === 'avg_day') return b.avgPerDay - a.avgPerDay;
        return b.totalContacts - a.totalContacts;
      });

      var activeOperatorsCount = staffList.length;
      var teamDaysCount = Object.keys(teamActiveDays).length;
      var teamTitlesCount = Object.keys(teamUniqueTitles).length;
      var teamClientsCount = Object.keys(teamUniqueClients).length;
      var avgContactsPerOp = activeOperatorsCount > 0 ? (teamTotalContacts / activeOperatorsCount) : 0;
      var teamSuccessRate = teamTotalContacts > 0 ? (teamSuccessYes / teamTotalContacts) * 100 : 0;

      var teamTotalAmount = 0;
      Object.keys(teamUniqueTitles).forEach(function (k) { teamTotalAmount += teamUniqueTitles[k]; });

      var teamFormulas = {
        operators: {
          title: 'Cálculo: Operadores ativos e média por operador',
          formula: 'Média por Operador = Total de Tentativas da Equipe ÷ Operadores Distintos (Col. M e U)',
          steps: [
            { label: 'Total de tentativas no filtro', value: App.Numbers.formatInt(teamTotalContacts) },
            { label: 'Operadores distintos identificados', value: App.Numbers.formatInt(activeOperatorsCount) },
            { label: 'Média de contatos por operador', value: avgContactsPerOp.toFixed(1).replace('.', ',') + ' contatos' }
          ],
          note: 'Considera todos os operadores que registraram ao menos uma tentativa no histórico (Col. M) ou contato atual (Col. U) dentro do período.'
        },
        totalContacts: {
          title: 'Cálculo: Produção total e ritmo diário da equipe',
          formula: 'Média Diária da Equipe = Total de Contatos ÷ Dias Únicos com Registro',
          steps: [
            { label: 'Total de contatos da equipe', value: App.Numbers.formatInt(teamTotalContacts) },
            { label: 'Dias distintos com atividade no período', value: App.Numbers.formatInt(teamDaysCount) + ' dia(s)' },
            { label: 'Ritmo médio da equipe por dia', value: (teamDaysCount > 0 ? (teamTotalContacts / teamDaysCount) : 0).toFixed(1).replace('.', ',') + ' contatos/dia' }
          ],
          note: 'Soma todas as ocorrências do intervalo filtrado, permitindo comparar o volume bruto entre dias e operadores.'
        },
        successRate: {
          title: 'Cálculo: Efetividade de contato da equipe',
          formula: 'Efetividade (%) = (Total de Contatos "SIM" ÷ Total de Tentativas) × 100',
          steps: [
            { label: 'Contatos efetivos (SIM)', value: App.Numbers.formatInt(teamSuccessYes) },
            { label: 'Total de tentativas da equipe', value: App.Numbers.formatInt(teamTotalContacts) },
            { label: 'Taxa de sucesso da equipe', value: teamSuccessRate.toFixed(2).replace('.', ',') + '%' }
          ],
          note: 'Mede o percentual de ligações em que a equipe conseguiu falar com o contato responsável.'
        },
        portfolio: {
          title: 'Cálculo: Carteira trabalhada pela equipe',
          formula: 'Valor Trabalhado = Σ VALOR ATUALIZADO (Col. R) dos Títulos Únicos abordados',
          steps: [
            { label: 'Clientes distintos abordados (Coluna C)', value: App.Numbers.formatInt(teamClientsCount) },
            { label: 'Títulos distintos abordados (Coluna E)', value: App.Numbers.formatInt(teamTitlesCount) },
            { label: 'Valor atualizado consolidado (Coluna R)', value: App.Numbers.formatBRL(teamTotalAmount) }
          ],
          note: 'Cada título único é somado apenas uma vez no total da equipe, mesmo que dois operadores tenham feito contato em datas diferentes.'
        }
      };

      return {
        staffList: staffList,
        summary: {
          activeOperatorsCount: activeOperatorsCount,
          avgContactsPerOp: avgContactsPerOp,
          teamTotalContacts: teamTotalContacts,
          teamDaysCount: teamDaysCount,
          teamSuccessYes: teamSuccessYes,
          teamSuccessRate: teamSuccessRate,
          teamClientsCount: teamClientsCount,
          teamTitlesCount: teamTitlesCount,
          teamTotalAmount: teamTotalAmount
        },
        teamFormulas: teamFormulas,
        teamBuckets: {
          all: filteredEvents,
          yes: teamYesEvents
        }
      };
    }
  };
})();