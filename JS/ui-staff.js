(function () {
  'use strict';

  window.App = window.App || {};

  var qs = App.DOM.qs;
  var el = App.DOM.el;

  var stateLocal = {
    startDate: '',
    endDate: '',
    source: 'all',
    tipoFatura: 'all',
    sortBy: 'contacts',
    activePreset: 'all',
    selectedOperator: null
  };

  function shiftIsoDays(isoStr, deltaDays) {
    var d = App.Dates.parse(isoStr);
    if (!d) return isoStr;
    var shifted = new Date(d.timestamp + deltaDays * 86400000);
    var y = shifted.getUTCFullYear();
    var m = shifted.getUTCMonth() + 1;
    var day = shifted.getUTCDate();
    return y + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
  }

  function applyPreset(preset, bounds) {
    stateLocal.activePreset = preset;
    stateLocal.source = 'all';

    if (preset === 'all') {
      stateLocal.startDate = bounds.minIso || '';
      stateLocal.endDate = bounds.maxIso || '';
    } else if (preset === 'last7') {
      stateLocal.endDate = bounds.maxIso || '';
      stateLocal.startDate = bounds.maxIso ? shiftIsoDays(bounds.maxIso, -6) : '';
    } else if (preset === 'last30') {
      stateLocal.endDate = bounds.maxIso || '';
      stateLocal.startDate = bounds.maxIso ? shiftIsoDays(bounds.maxIso, -29) : '';
    } else if (preset === 'current_only') {
      stateLocal.source = 'current';
      stateLocal.startDate = '';
      stateLocal.endDate = '';
    }
  }

  function openFormulaModal(formulaSpec) {
    if (!formulaSpec) return;

    var existing = qs('#calc-modal-scrim');
    if (existing) existing.remove();

    var scrim = el('div', { className: 'calc-modal-scrim', id: 'calc-modal-scrim' });

    function close() {
      scrim.remove();
      document.removeEventListener('keydown', onEsc);
    }

    function onEsc(e) {
      if (e.key === 'Escape') close();
    }

    var btnClose = el('button', { type: 'button', className: 'btn', text: 'Fechar' });
    btnClose.addEventListener('click', close);

    scrim.addEventListener('click', function (e) {
      if (e.target === scrim) close();
    });
    document.addEventListener('keydown', onEsc);

    var stepsList = el('div', { className: 'calc-steps' });
    formulaSpec.steps.forEach(function (st) {
      stepsList.appendChild(
        el('div', { className: 'calc-step-row' }, [
          el('span', { text: st.label }),
          el('span', { className: 'num', text: st.value })
        ])
      );
    });

    var modal = el('div', {
      className: 'calc-modal',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': formulaSpec.title
    }, [
      el('div', { className: 'calc-modal-head' }, [
        el('h3', { text: formulaSpec.title }),
        btnClose
      ]),
      el('div', { className: 'calc-modal-body' }, [
        el('div', { className: 'calc-formula-box', text: formulaSpec.formula }),
        stepsList,
        el('p', { className: 'calc-note', text: formulaSpec.note })
      ])
    ]);

    scrim.appendChild(modal);
    document.body.appendChild(scrim);
  }

  function renderFilters(model, container) {
    var opts = App.AnalyticsOverview.getFilterOptions(model);
    var bounds = App.AnalyticsOverview.getDateBounds(model.events);

    var box = el('div', { className: 'ov-filters' });
    var row = el('div', { className: 'ov-filter-row' });

    var inpStart = el('input', { type: 'date', id: 'st-start', value: stateLocal.startDate });
    inpStart.addEventListener('change', function () {
      stateLocal.startDate = inpStart.value;
      stateLocal.activePreset = 'custom';
      renderStaff(model);
    });

    var inpEnd = el('input', { type: 'date', id: 'st-end', value: stateLocal.endDate });
    inpEnd.addEventListener('change', function () {
      stateLocal.endDate = inpEnd.value;
      stateLocal.activePreset = 'custom';
      renderStaff(model);
    });

    var selSource = el('select', { id: 'st-source' }, [
      el('option', { value: 'all', text: 'Histórico (K–O) + Atual (S–W)' }),
      el('option', { value: 'current', text: 'Apenas Contato Atual (S–W)' }),
      el('option', { value: 'history', text: 'Apenas Histórico (K–O)' })
    ]);
    selSource.value = stateLocal.source;
    selSource.addEventListener('change', function () {
      stateLocal.source = selSource.value;
      stateLocal.activePreset = 'custom';
      renderStaff(model);
    });

    var selTipo = el('select', { id: 'st-tipo' }, [
      el('option', { value: 'all', text: 'Todos os tipos' })
    ].concat(opts.tiposFatura.map(function (t) {
      return el('option', { value: t, text: t });
    })));
    selTipo.value = stateLocal.tipoFatura;
    selTipo.addEventListener('change', function () {
      stateLocal.tipoFatura = selTipo.value;
      renderStaff(model);
    });

    var selSort = el('select', { id: 'st-sort' }, [
      el('option', { value: 'contacts', text: 'Total de contatos' }),
      el('option', { value: 'success_rate', text: 'Taxa de sucesso (%)' }),
      el('option', { value: 'avg_day', text: 'Média de contatos / dia' }),
      el('option', { value: 'amount', text: 'Valor atualizado trabalhado' }),
      el('option', { value: 'positive_amount', text: 'Valor encaminhamento positivo' })
    ]);
    selSort.value = stateLocal.sortBy;
    selSort.addEventListener('change', function () {
      stateLocal.sortBy = selSort.value;
      renderStaff(model);
    });

    row.appendChild(el('div', { className: 'field' }, [el('label', { for: 'st-start', text: 'Data inicial' }), inpStart]));
    row.appendChild(el('div', { className: 'field' }, [el('label', { for: 'st-end', text: 'Data final' }), inpEnd]));
    row.appendChild(el('div', { className: 'field' }, [el('label', { for: 'st-source', text: 'Origem na planilha' }), selSource]));
    row.appendChild(el('div', { className: 'field' }, [el('label', { for: 'st-tipo', text: 'Tipo de fatura' }), selTipo]));
    row.appendChild(el('div', { className: 'field' }, [el('label', { for: 'st-sort', text: 'Ordenar ranking por' }), selSort]));

    box.appendChild(row);

    var presetsRow = el('div', { className: 'ov-presets' }, [
      el('span', { text: 'Atalhos de período:' })
    ]);

    var presetDefs = [
      { id: 'all', label: 'Todo o período' },
      { id: 'last7', label: 'Últimos 7 dias da base' },
      { id: 'last30', label: 'Últimos 30 dias da base' },
      { id: 'current_only', label: 'Somente ciclo atual (S–W)' }
    ];

    presetDefs.forEach(function (p) {
      var btn = el('button', {
        type: 'button',
        className: 'btn' + (stateLocal.activePreset === p.id ? ' is-active' : ''),
        text: p.label
      });
      btn.addEventListener('click', function () {
        applyPreset(p.id, bounds);
        renderStaff(model);
      });
      presetsRow.appendChild(btn);
    });

    box.appendChild(presetsRow);
    container.appendChild(box);
  }

  function renderTeamKpis(model, data, container) {
    var s = data.summary;
    var f = data.teamFormulas;
    var grid = el('div', { className: 'ov-kpis' });

    var cards = [
      {
        cls: 'is-accent',
        label: 'Operadores ativos no filtro',
        value: App.Numbers.formatInt(s.activeOperatorsCount) + ' operador(es)',
        sub: 'Média de ' + s.avgContactsPerOp.toFixed(1).replace('.', ',') + ' contatos por operador',
        formula: f.operators,
        events: data.teamBuckets.all,
        modalTitle: 'Clientes abordados pelos operadores ativos'
      },
      {
        cls: '',
        label: 'Produção total da equipe',
        value: App.Numbers.formatInt(s.teamTotalContacts) + ' contatos',
        sub: s.teamDaysCount + ' dia(s) ativo(s) · ' + (s.teamDaysCount > 0 ? (s.teamTotalContacts / s.teamDaysCount).toFixed(1).replace('.', ',') : '0,0') + ' contatos/dia',
        formula: f.totalContacts,
        events: data.teamBuckets.all,
        modalTitle: 'Clientes incluídos na produção total da equipe'
      },
      {
        cls: 'is-ok',
        label: 'Taxa de sucesso da equipe',
        value: s.teamSuccessRate.toFixed(1).replace('.', ',') + '%',
        sub: App.Numbers.formatInt(s.teamSuccessYes) + ' contatos efetivos (SIM)',
        formula: f.successRate,
        events: data.teamBuckets.yes,
        modalTitle: 'Clientes com contato efetivo (SIM) da equipe'
      },
      {
        cls: '',
        label: 'Carteira trabalhada pela equipe',
        value: App.Numbers.formatBRL(s.teamTotalAmount),
        sub: App.Numbers.formatInt(s.teamClientsCount) + ' clientes · ' + App.Numbers.formatInt(s.teamTitlesCount) + ' títulos únicos',
        formula: f.portfolio,
        events: data.teamBuckets.all,
        modalTitle: 'Carteira consolidada trabalhada pela equipe'
      }
    ];

    cards.forEach(function (c) {
      var btnClients = el('button', {
        type: 'button',
        className: 'btn-clients',
        title: 'Listar os clientes relacionados a este valor',
        text: 'Clientes'
      });
      btnClients.addEventListener('click', function () {
        App.UIClientsModal.open({
          title: c.modalTitle,
          subtitle: c.value + ' — ' + c.sub,
          events: c.events,
          model: model
        });
      });

      var btnCalc = el('button', {
        type: 'button',
        className: 'btn-calc',
        title: 'Visualizar como este valor foi calculado',
        text: 'fx'
      });
      btnCalc.addEventListener('click', function () {
        openFormulaModal(c.formula);
      });

      grid.appendChild(
        el('div', { className: 'kpi-card ' + c.cls }, [
          el('div', { className: 'kpi-top' }, [
            el('div', { className: 'kpi-label', text: c.label }),
            el('div', { style: 'display:flex; gap:4px' }, [btnClients, btnCalc])
          ]),
          el('div', { className: 'kpi-value', text: c.value }),
          el('div', { className: 'kpi-sub', text: c.sub })
        ])
      );
    });

    container.appendChild(grid);
  }

  function renderRankingTable(model, data, container) {
    var list = data.staffList;
    var card = el('div', { className: 'staff-card' });

    card.appendChild(
      el('div', { className: 'staff-card-head' }, [
        el('div', null, [
          el('h3', { text: 'Comparativo de produtividade por funcionário' }),
          el('p', { text: 'Clique na linha para detalhar tratativas e dias, ou use "Clientes" e "fx" para auditar cada operador.' })
        ])
      ])
    );

    if (!list.length) {
      card.appendChild(el('div', { className: 'ov-empty', text: 'Nenhum registro de operador encontrado para os filtros aplicados.' }));
      container.appendChild(card);
      return;
    }

    var maxContacts = 1;
    list.forEach(function (item) {
      if (item.totalContacts > maxContacts) maxContacts = item.totalContacts;
    });

    var thead = el('thead', null, [
      el('tr', null, [
        el('th', { text: 'Operador' }),
        el('th', { className: 'num', text: 'Tentativas' }),
        el('th', { className: 'num', text: 'SIM / NÃO' }),
        el('th', { className: 'num', text: 'Taxa Sucesso' }),
        el('th', { className: 'num', text: 'Dias / Média dia' }),
        el('th', { className: 'num', text: 'Clientes / Títulos' }),
        el('th', { className: 'num', text: 'Valor Trabalhado' }),
        el('th', { className: 'num', text: 'Encam. Positivo' }),
        el('th', { className: 'num', text: 'Auditoria' })
      ])
    ]);

    var tbody = el('tbody');

    list.forEach(function (op, idx) {
      var isSelected = stateLocal.selectedOperator === op.operator;
      var barPct = (op.totalContacts / maxContacts) * 100;

      var rateCls = 'rate-pill';
      if (op.successRate >= 40) rateCls += ' is-good';
      else if (op.successRate < 20) rateCls += ' is-low';

      var btnClients = el('button', {
        type: 'button',
        className: 'btn-clients',
        title: 'Ver todos os clientes trabalhados por ' + op.operator,
        text: 'Clientes'
      });
      btnClients.addEventListener('click', function (e) {
        e.stopPropagation();
        App.UIClientsModal.open({
          title: 'Clientes trabalhados por ' + op.operator,
          subtitle: op.totalContacts + ' tentativa(s) · ' + op.uniqueClientsCount + ' cliente(s) · ' + App.Numbers.formatBRL(op.totalAmount),
          events: op.events,
          model: model
        });
      });

      var btnCalc = el('button', {
        type: 'button',
        className: 'btn-calc',
        title: 'Ver memória de cálculo do operador',
        text: 'fx'
      });
      btnCalc.addEventListener('click', function (e) {
        e.stopPropagation();
        openFormulaModal(op.formulaSpec);
      });

      var tr = el('tr', { className: isSelected ? 'is-selected' : '' }, [
        el('td', null, [
          el('div', { className: 'op-name-cell' }, [
            el('span', { className: 'op-rank' + (idx < 3 ? ' is-top' : ''), text: idx + 1 }),
            el('span', { text: op.operator })
          ])
        ]),
        el('td', { className: 'num' }, [
          el('div', { className: 'mini-bar-wrap' }, [
            el('span', { style: 'font-weight:600', text: App.Numbers.formatInt(op.totalContacts) }),
            el('div', { className: 'mini-bar-track' }, [
              el('div', { className: 'mini-bar-fill', style: 'width:' + barPct.toFixed(1) + '%' })
            ])
          ])
        ]),
        el('td', { className: 'num', text: op.successYes + ' / ' + op.successNo }),
        el('td', { className: 'num' }, [
          el('span', { className: rateCls, text: op.successRate.toFixed(1).replace('.', ',') + '%' })
        ]),
        el('td', { className: 'num', text: op.activeDaysCount + 'd · ' + op.avgPerDay.toFixed(1).replace('.', ',') + '/d' }),
        el('td', { className: 'num', text: op.uniqueClientsCount + ' cl · ' + op.uniqueTitlesCount + ' tít' }),
        el('td', { className: 'num', text: App.Numbers.formatBRL(op.totalAmount) }),
        el('td', { className: 'num', style: 'font-weight:600; color: var(--ok)', text: App.Numbers.formatBRL(op.positiveAmount) }),
        el('td', { className: 'num' }, [
          el('div', { style: 'display:inline-flex; gap:4px' }, [btnClients, btnCalc])
        ])
      ]);

      tr.addEventListener('click', function () {
        stateLocal.selectedOperator = (stateLocal.selectedOperator === op.operator) ? null : op.operator;
        renderStaff(model);
      });

      tbody.appendChild(tr);
    });

    card.appendChild(el('div', { className: 'staff-table-scroll' }, [
      el('table', { className: 'staff-table' }, [thead, tbody])
    ]));

    var selectedObj = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].operator === stateLocal.selectedOperator) {
        selectedObj = list[i];
        break;
      }
    }

    if (selectedObj) {
      var detailGrid = el('div', { className: 'op-detail-grid' });

      var tratBox = el('div', { className: 'op-subbox' }, [
        el('h4', { text: 'Tratativas registradas por ' + selectedObj.operator })
      ]);

      if (!selectedObj.tratativasList.length) {
        tratBox.appendChild(el('p', { className: 'muted', text: 'Nenhuma tratativa no período.' }));
      } else {
        var hList = el('div', { className: 'hbar-list' });
        var maxT = selectedObj.tratativasList[0].count || 1;
        selectedObj.tratativasList.forEach(function (t) {
          var pct = (t.count / maxT) * 100;
          var btnTClients = el('button', {
            type: 'button',
            className: 'btn-clients',
            text: 'Clientes'
          });
          btnTClients.addEventListener('click', function () {
            App.UIClientsModal.open({
              title: selectedObj.operator + ' — ' + t.label,
              subtitle: t.count + ' ocorrência(s) · ' + App.Numbers.formatBRL(t.amount),
              events: t.events,
              model: model
            });
          });

          hList.appendChild(
            el('div', { className: 'hbar-item' }, [
              el('div', { className: 'hbar-meta' }, [
                el('span', { className: 'hbar-title', text: t.label }),
                el('div', { style: 'display:flex; align-items:center; gap:6px' }, [
                  el('span', { className: 'hbar-val', text: t.count + 'x · ' + App.Numbers.formatBRL(t.amount) }),
                  btnTClients
                ])
              ]),
              el('div', { className: 'hbar-track' }, [
                el('div', { className: 'hbar-fill', style: 'width:' + pct.toFixed(1) + '%' })
              ])
            ])
          );
        });
        tratBox.appendChild(hList);
      }

      var dayBox = el('div', { className: 'op-subbox' }, [
        el('h4', { text: 'Histórico diário de ' + selectedObj.operator + ' (' + selectedObj.fromHistory + ' histórico · ' + selectedObj.fromCurrent + ' atual)' })
      ]);

      if (!selectedObj.dailyList.length) {
        dayBox.appendChild(el('p', { className: 'muted', text: 'Nenhum registro com data válida.' }));
      } else {
        var dList = el('div', { className: 'hbar-list' });
        var maxD = 1;
        selectedObj.dailyList.forEach(function (d) { if (d.total > maxD) maxD = d.total; });

        selectedObj.dailyList.forEach(function (d) {
          var pctD = (d.total / maxD) * 100;
          var btnDClients = el('button', {
            type: 'button',
            className: 'btn-clients',
            text: 'Clientes'
          });
          btnDClients.addEventListener('click', function () {
            App.UIClientsModal.open({
              title: selectedObj.operator + ' em ' + d.br,
              subtitle: d.total + ' contato(s) (' + d.yes + ' SIM, ' + d.no + ' NÃO)',
              events: d.events,
              model: model
            });
          });

          dList.appendChild(
            el('div', { className: 'hbar-item' }, [
              el('div', { className: 'hbar-meta' }, [
                el('span', { className: 'hbar-title', text: d.br }),
                el('div', { style: 'display:flex; align-items:center; gap:6px' }, [
                  el('span', { className: 'hbar-val', text: d.total + ' contato(s) (' + d.yes + ' SIM, ' + d.no + ' NÃO)' }),
                  btnDClients
                ])
              ]),
              el('div', { className: 'hbar-track' }, [
                el('div', { className: 'hbar-fill is-ok', style: 'width:' + pctD.toFixed(1) + '%' })
              ])
            ])
          );
        });
        dayBox.appendChild(dList);
      }

      detailGrid.appendChild(tratBox);
      detailGrid.appendChild(dayBox);
      card.appendChild(detailGrid);
    }

    container.appendChild(card);
  }

  function renderStaff(model) {
    var view = qs('#view-staff');
    if (!view || !model) return;

    App.DOM.clear(view);
    var wrap = el('div', { className: 'staff-wrap' });

    renderFilters(model, wrap);

    var filteredEvents = App.AnalyticsOverview.filterEvents(model.events, {
      startDate: stateLocal.startDate,
      endDate: stateLocal.endDate,
      source: stateLocal.source,
      tipoFatura: stateLocal.tipoFatura
    });

    var staffData = App.AnalyticsStaff.computeStaffMetrics(
      filteredEvents,
      model.tratativasMap,
      stateLocal.sortBy
    );

    renderTeamKpis(model, staffData, wrap);
    renderRankingTable(model, staffData, wrap);

    view.appendChild(wrap);
  }

  App.UIStaff = {
    init: function () {
      App.State.subscribe(function (state, reason) {
        if (!state.model) return;

        if (reason === 'model-loaded') {
          var bounds = App.AnalyticsOverview.getDateBounds(state.model.events);
          stateLocal.tipoFatura = 'all';
          stateLocal.sortBy = 'contacts';
          stateLocal.selectedOperator = null;
          applyPreset('all', bounds);
        }

        if (state.activeView === 'staff' && (reason === 'view-changed' || reason === 'model-loaded')) {
          renderStaff(state.model);
        }
      });
    }
  };
})();