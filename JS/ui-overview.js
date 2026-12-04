(function () {
  'use strict';

  window.App = window.App || {};

  var qs = App.DOM.qs;
  var el = App.DOM.el;

  var filters = {
    startDate: '',
    endDate: '',
    operator: 'all',
    tratativa: 'all',
    success: 'all',
    tipoFatura: 'all',
    source: 'all',
    activePreset: 'all'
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
    filters.activePreset = preset;
    filters.source = 'all';

    if (preset === 'all') {
      filters.startDate = bounds.minIso || '';
      filters.endDate = bounds.maxIso || '';
    } else if (preset === 'last7') {
      filters.endDate = bounds.maxIso || '';
      filters.startDate = bounds.maxIso ? shiftIsoDays(bounds.maxIso, -6) : '';
    } else if (preset === 'last30') {
      filters.endDate = bounds.maxIso || '';
      filters.startDate = bounds.maxIso ? shiftIsoDays(bounds.maxIso, -29) : '';
    } else if (preset === 'current_only') {
      filters.source = 'current';
      filters.startDate = '';
      filters.endDate = '';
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

    var inpStart = el('input', { type: 'date', id: 'ov-start', value: filters.startDate });
    inpStart.addEventListener('change', function () {
      filters.startDate = inpStart.value;
      filters.activePreset = 'custom';
      renderOverview(model);
    });

    var inpEnd = el('input', { type: 'date', id: 'ov-end', value: filters.endDate });
    inpEnd.addEventListener('change', function () {
      filters.endDate = inpEnd.value;
      filters.activePreset = 'custom';
      renderOverview(model);
    });

    var selOp = el('select', { id: 'ov-op' }, [
      el('option', { value: 'all', text: 'Todos os operadores' })
    ].concat(opts.operators.map(function (op) {
      return el('option', { value: op, text: op });
    })));
    selOp.value = filters.operator;
    selOp.addEventListener('change', function () {
      filters.operator = selOp.value;
      renderOverview(model);
    });

    var tratOptions = [
      el('option', { value: 'all', text: 'Todas as tratativas' }),
      el('option', { value: 'none', text: 'Sem tratativa preenchida' })
    ];
    Object.keys(model.tratativasMap).forEach(function (code) {
      tratOptions.push(
        el('option', { value: code, text: code + '. ' + model.tratativasMap[code] })
      );
    });
    var selTrat = el('select', { id: 'ov-trat', style: 'max-width: 260px' }, tratOptions);
    selTrat.value = filters.tratativa;
    selTrat.addEventListener('change', function () {
      filters.tratativa = selTrat.value;
      renderOverview(model);
    });

    var selSucc = el('select', { id: 'ov-succ' }, [
      el('option', { value: 'all', text: 'Todos' }),
      el('option', { value: 'SIM', text: 'SIM (Contato efetivo)' }),
      el('option', { value: 'NÃO', text: 'NÃO (Sem sucesso)' })
    ]);
    selSucc.value = filters.success;
    selSucc.addEventListener('change', function () {
      filters.success = selSucc.value;
      renderOverview(model);
    });

    var selTipo = el('select', { id: 'ov-tipo' }, [
      el('option', { value: 'all', text: 'Todos os tipos' })
    ].concat(opts.tiposFatura.map(function (t) {
      return el('option', { value: t, text: t });
    })));
    selTipo.value = filters.tipoFatura;
    selTipo.addEventListener('change', function () {
      filters.tipoFatura = selTipo.value;
      renderOverview(model);
    });

    var selSource = el('select', { id: 'ov-source' }, [
      el('option', { value: 'all', text: 'Histórico (K–O) + Atual (S–W)' }),
      el('option', { value: 'current', text: 'Apenas Contato Atual (S–W)' }),
      el('option', { value: 'history', text: 'Apenas Histórico (K–O)' })
    ]);
    selSource.value = filters.source;
    selSource.addEventListener('change', function () {
      filters.source = selSource.value;
      filters.activePreset = 'custom';
      renderOverview(model);
    });

    row.appendChild(el('div', { className: 'field' }, [el('label', { for: 'ov-start', text: 'Data inicial' }), inpStart]));
    row.appendChild(el('div', { className: 'field' }, [el('label', { for: 'ov-end', text: 'Data final' }), inpEnd]));
    row.appendChild(el('div', { className: 'field' }, [el('label', { for: 'ov-source', text: 'Origem na planilha' }), selSource]));
    row.appendChild(el('div', { className: 'field' }, [el('label', { for: 'ov-op', text: 'Operador' }), selOp]));
    row.appendChild(el('div', { className: 'field' }, [el('label', { for: 'ov-succ', text: 'Sucesso?' }), selSucc]));
    row.appendChild(el('div', { className: 'field' }, [el('label', { for: 'ov-tipo', text: 'Tipo de fatura' }), selTipo]));
    row.appendChild(el('div', { className: 'field' }, [el('label', { for: 'ov-trat', text: 'Tratativa' }), selTrat]));

    box.appendChild(row);

    var presetsRow = el('div', { className: 'ov-presets' }, [
      el('span', { text: 'Atalhos de período:' })
    ]);

    var presetDefs = [
      { id: 'all', label: 'Todo o período (' + (bounds.minIso ? bounds.minIso.split('-').reverse().join('/') + ' a ' + bounds.maxIso.split('-').reverse().join('/') : 'geral') + ')' },
      { id: 'last7', label: 'Últimos 7 dias da base' },
      { id: 'last30', label: 'Últimos 30 dias da base' },
      { id: 'current_only', label: 'Somente ciclo atual (S–W)' }
    ];

    presetDefs.forEach(function (p) {
      var btn = el('button', {
        type: 'button',
        className: 'btn' + (filters.activePreset === p.id ? ' is-active' : ''),
        text: p.label
      });
      btn.addEventListener('click', function () {
        applyPreset(p.id, bounds);
        renderOverview(model);
      });
      presetsRow.appendChild(btn);
    });

    box.appendChild(presetsRow);
    container.appendChild(box);
  }

  function renderKpis(model, metrics, container) {
    var grid = el('div', { className: 'ov-kpis' });

    var cards = [
      {
        cls: 'is-accent',
        label: 'Tentativas de contato no filtro',
        value: App.Numbers.formatInt(metrics.totalContacts),
        sub: App.Numbers.formatInt(metrics.fromCurrent) + ' atuais (S–W) · ' + App.Numbers.formatInt(metrics.fromHistory) + ' histórico (K–O)',
        formula: metrics.formulas.totalContacts,
        events: metrics.eventBuckets.all,
        modalTitle: 'Clientes com tentativas de contato no filtro'
      },
      {
        cls: 'is-ok',
        label: 'Taxa de contato com sucesso',
        value: metrics.successRate.toFixed(1).replace('.', ',') + '%',
        sub: App.Numbers.formatInt(metrics.successYes) + ' SIM · ' + App.Numbers.formatInt(metrics.successNo) + ' NÃO',
        formula: metrics.formulas.successRate,
        events: metrics.eventBuckets.yes,
        modalTitle: 'Clientes com contato efetivo (Sucesso = SIM)'
      },
      {
        cls: '',
        label: 'Clientes e títulos abordados',
        value: App.Numbers.formatInt(metrics.uniqueClientsCount) + ' clientes',
        sub: App.Numbers.formatInt(metrics.uniqueTitlesCount) + ' títulos únicos trabalhados',
        formula: metrics.formulas.uniqueClients,
        events: metrics.eventBuckets.all,
        modalTitle: 'Todos os clientes únicos abordados no filtro'
      },
      {
        cls: '',
        label: 'Valor atualizado trabalhado',
        value: App.Numbers.formatBRL(metrics.totalAmountWorked),
        sub: 'Soma sem duplicidade por título',
        formula: metrics.formulas.totalAmount,
        events: metrics.eventBuckets.all,
        modalTitle: 'Composição por cliente do valor atualizado trabalhado'
      },
      {
        cls: 'is-ok',
        label: 'Títulos com encaminhamento positivo',
        value: App.Numbers.formatBRL(metrics.positiveAmount),
        sub: App.Numbers.formatInt(metrics.positiveTitlesCount) + ' título(s) (pago, promessa, boleto, desc./parc.)',
        formula: metrics.formulas.positiveAmount,
        events: metrics.eventBuckets.positive,
        modalTitle: 'Clientes com encaminhamento positivo (Tratativas 1, 2, 6, 8, 9)'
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

  function renderDailyChart(model, metrics, container) {
    var card = el('div', { className: 'chart-card' });

    var head = el('div', { className: 'chart-head' }, [
      el('h3', { text: 'Contatos por dia (clique na barra para ver os clientes)' }),
      el('div', { className: 'chart-legend' }, [
        el('span', null, [el('i', { className: 'legend-dot', style: 'background: var(--accent)' }), 'Sucesso (SIM)']),
        el('span', null, [el('i', { className: 'legend-dot', style: 'background: var(--ink-300)' }), 'Sem sucesso (NÃO)'])
      ])
    ]);
    card.appendChild(head);

    if (!metrics.dailySeries.length) {
      card.appendChild(el('div', { className: 'ov-empty', text: 'Nenhum contato com data válida encontrado para os filtros aplicados.' }));
      container.appendChild(card);
      return;
    }

    var maxDayTotal = 1;
    metrics.dailySeries.forEach(function (d) {
      if (d.total > maxDayTotal) maxDayTotal = d.total;
    });

    var barsWrap = el('div', { className: 'daily-bars' });
    metrics.dailySeries.forEach(function (d) {
      var yesPct = (d.yes / maxDayTotal) * 100;
      var noPct = (d.no / maxDayTotal) * 100;

      var stack = el('div', {
        className: 'daily-stack',
        style: 'cursor:pointer',
        title: d.fullBr + ': ' + d.total + ' contato(s) — clique para ver os clientes'
      }, [
        el('div', { className: 'daily-total', text: d.total }),
        d.no > 0 ? el('div', { className: 'bar-seg-no', style: 'height:' + noPct.toFixed(1) + '%' }) : null,
        d.yes > 0 ? el('div', { className: 'bar-seg-yes', style: 'height:' + yesPct.toFixed(1) + '%' }) : null
      ]);

      stack.addEventListener('click', function () {
        App.UIClientsModal.open({
          title: 'Clientes contatados em ' + d.fullBr,
          subtitle: d.total + ' tentativa(s) (' + d.yes + ' SIM, ' + d.no + ' NÃO)',
          events: d.events,
          model: model
        });
      });

      barsWrap.appendChild(
        el('div', { className: 'daily-col' }, [
          stack,
          el('div', { className: 'daily-date', text: d.br })
        ])
      );
    });

    card.appendChild(el('div', { className: 'daily-chart-scroll' }, [barsWrap]));
    container.appendChild(card);
  }

  function renderSideCharts(model, metrics, container) {
    var col = el('div', { style: 'display:grid; gap: var(--space-4)' });

    var cardTrat = el('div', { className: 'chart-card' }, [
      el('div', { className: 'chart-head' }, [
        el('h3', { text: 'Distribuição por tratativa' })
      ])
    ]);

    if (!metrics.tratativasList.length) {
      cardTrat.appendChild(el('div', { className: 'ov-empty', text: 'Sem registros no período.' }));
    } else {
      var list = el('div', { className: 'hbar-list' });
      var maxCount = metrics.tratativasList[0].count || 1;

      metrics.tratativasList.forEach(function (t) {
        var pct = (t.count / maxCount) * 100;
        var share = metrics.totalContacts ? ((t.count / metrics.totalContacts) * 100).toFixed(1) : '0.0';
        var fillCls = 'hbar-fill';
        if (t.code === 1 || t.code === 2) fillCls += ' is-ok';
        else if (t.code === 3 || t.code === 4 || t.code === 5) fillCls += ' is-danger';
        else if (t.code === 8 || t.code === 9) fillCls += ' is-warn';

        var btnVer = el('button', {
          type: 'button',
          className: 'btn-clients',
          text: 'Clientes'
        });
        btnVer.addEventListener('click', function () {
          App.UIClientsModal.open({
            title: 'Tratativa: ' + t.label,
            subtitle: t.count + ' ocorrência(s) · ' + App.Numbers.formatBRL(t.amount),
            events: t.events,
            model: model
          });
        });

        list.appendChild(
          el('div', { className: 'hbar-item' }, [
            el('div', { className: 'hbar-meta' }, [
              el('span', { className: 'hbar-title', text: t.label }),
              el('div', { style: 'display:flex; align-items:center; gap:6px' }, [
                el('span', { className: 'hbar-val', text: t.count + ' (' + share + '%) · ' + App.Numbers.formatBRL(t.amount) }),
                btnVer
              ])
            ]),
            el('div', { className: 'hbar-track' }, [
              el('div', { className: fillCls, style: 'width:' + pct.toFixed(1) + '%' })
            ])
          ])
        );
      });
      cardTrat.appendChild(list);
    }
    col.appendChild(cardTrat);

    var cardTipo = el('div', { className: 'chart-card' }, [
      el('div', { className: 'chart-head' }, [
        el('h3', { text: 'Por tipo de fatura' })
      ])
    ]);

    if (!metrics.tiposList.length) {
      cardTipo.appendChild(el('div', { className: 'ov-empty', text: 'Sem dados.' }));
    } else {
      var tipoList = el('div', { className: 'hbar-list' });
      var maxTipo = metrics.tiposList[0].count || 1;

      metrics.tiposList.forEach(function (tp) {
        var pct = (tp.count / maxTipo) * 100;
        var btnVerTipo = el('button', {
          type: 'button',
          className: 'btn-clients',
          text: 'Clientes'
        });
        btnVerTipo.addEventListener('click', function () {
          App.UIClientsModal.open({
            title: 'Tipo de Fatura: ' + tp.label,
            subtitle: tp.count + ' contato(s) · ' + App.Numbers.formatBRL(tp.amount),
            events: tp.events,
            model: model
          });
        });

        tipoList.appendChild(
          el('div', { className: 'hbar-item' }, [
            el('div', { className: 'hbar-meta' }, [
              el('span', { className: 'hbar-title', text: tp.label }),
              el('div', { style: 'display:flex; align-items:center; gap:6px' }, [
                el('span', { className: 'hbar-val', text: tp.count + ' contatos · ' + App.Numbers.formatBRL(tp.amount) }),
                btnVerTipo
              ])
            ]),
            el('div', { className: 'hbar-track' }, [
              el('div', { className: 'hbar-fill', style: 'width:' + pct.toFixed(1) + '%' })
            ])
          ])
        );
      });
      cardTipo.appendChild(tipoList);
    }
    col.appendChild(cardTipo);

    container.appendChild(col);
  }

  function renderOverview(model) {
    var view = qs('#view-overview');
    if (!view || !model) return;

    App.DOM.clear(view);
    var wrap = el('div', { className: 'overview-wrap' });

    renderFilters(model, wrap);

    var filtered = App.AnalyticsOverview.filterEvents(model.events, filters);
    var metrics = App.AnalyticsOverview.computeMetrics(filtered, model.tratativasMap);

    renderKpis(model, metrics, wrap);

    var chartsGrid = el('div', { className: 'ov-charts' });
    renderDailyChart(model, metrics, chartsGrid);
    renderSideCharts(model, metrics, chartsGrid);
    wrap.appendChild(chartsGrid);

    view.appendChild(wrap);
  }

  App.UIOverview = {
    init: function () {
      App.State.subscribe(function (state, reason) {
        if (!state.model) return;

        if (reason === 'model-loaded') {
          var bounds = App.AnalyticsOverview.getDateBounds(state.model.events);
          filters.operator = 'all';
          filters.tratativa = 'all';
          filters.success = 'all';
          filters.tipoFatura = 'all';
          applyPreset('all', bounds);
        }

        if (state.activeView === 'overview' && (reason === 'view-changed' || reason === 'model-loaded')) {
          renderOverview(state.model);
        }
      });
    }
  };
})();