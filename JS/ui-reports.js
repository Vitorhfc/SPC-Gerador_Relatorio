(function () {
  'use strict';

  window.App = window.App || {};

  var qs = App.DOM.qs;
  var el = App.DOM.el;

  var defaultCols = {};
  App.ReportBuilder.CLIENT_COLUMNS.forEach(function (c) {
    defaultCols[c.id] = c.defaultOn;
  });

  var cfg = {
    modelType: 'executive', // 'executive' | 'clients' | 'overview' | 'staff'
    orgName: 'PARANÁ CLÍNICAS',
    docTitle: 'Relatório de Cobrança e Negociação',
    startDate: '',
    endDate: '',
    source: 'all',
    onlyAttention: false,

    // Configurações da tabela de clientes (evita relatórios gigantes)
    tableGranularity: 'client', // 'client' (1 linha/cliente) | 'title' (1 linha/título)
    rowLimit: '50',             // '25' | '50' | '100' | '250' | 'all'
    sortBy: 'debt',             // 'debt' | 'alpha' | 'titles'
    visibleCols: Object.assign({}, defaultCols),

    // Seções do relatório principal
    includeNarrative: true,
    includeCharts: true,
    customNotes: ''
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

  function formatPeriodLabel() {
    if (cfg.startDate && cfg.endDate) {
      return cfg.startDate.split('-').reverse().join('/') + ' a ' + cfg.endDate.split('-').reverse().join('/');
    }
    if (cfg.startDate) return 'A partir de ' + cfg.startDate.split('-').reverse().join('/');
    if (cfg.endDate) return 'Até ' + cfg.endDate.split('-').reverse().join('/');
    return 'Período completo da base';
  }

  function renderSidebar(model, container) {
    var bounds = App.AnalyticsOverview.getDateBounds(model.events);
    var panel = el('section', { className: 'rep-config' });

    // Cabeçalho do painel com botão de impressão rápido
    var btnTopPrint = el('button', {
      type: 'button',
      className: 'btn btn-primary',
      text: 'Imprimir / Salvar em PDF'
    });
    btnTopPrint.addEventListener('click', function () {
      window.print();
    });

    panel.appendChild(
      el('div', { className: 'rep-config-header' }, [
        el('div', null, [
          el('h2', { text: 'Gerador de Relatórios' }),
          el('p', { text: 'Selecione o modelo desejado, filtre o período e personalize as colunas antes de exportar em PDF.' })
        ]),
        btnTopPrint
      ])
    );

    // 1. Cards horizontais dos 4 modelos
    var modelsDef = [
      { id: 'executive', badge: 'Modelo 1 · Principal', title: 'Relatório Operacional', desc: 'Resumo executivo, diagnóstico de contato, consolidado financeiro, gráficos e atenção.' },
      { id: 'clients', badge: 'Modelo 2 · Carteira', title: 'Relatório de Clientes', desc: 'Tabela totalmente configurável por cliente ou título, com seleção de colunas e limite.' },
      { id: 'overview', badge: 'Modelo 3 · Tela 2', title: 'Geral de Atendimentos', desc: 'KPIs de ligações, efetividade SIM/NÃO, tratativas e tipos de fatura no período.' },
      { id: 'staff', badge: 'Modelo 4 · Tela 3', title: 'Produtividade da Equipe', desc: 'Ranking comparativo de operadores, média diária e carteira movimentada.' }
    ];

    var modelsWrap = el('div', { className: 'rep-model-cards' });
    modelsDef.forEach(function (m) {
      var btn = el('button', {
        type: 'button',
        className: 'rep-model-btn' + (cfg.modelType === m.id ? ' is-active' : '')
      }, [
        el('span', { className: 'rep-model-badge', text: m.badge }),
        el('strong', { text: m.title }),
        el('span', { text: m.desc })
      ]);
      btn.addEventListener('click', function () {
        cfg.modelType = m.id;
        if (m.id === 'executive') cfg.docTitle = 'Relatório de Cobrança e Negociação';
        else if (m.id === 'clients') cfg.docTitle = 'Relatório Analítico de Carteira de Clientes';
        else if (m.id === 'overview') cfg.docTitle = 'Relatório Geral de Atendimentos e Tratativas';
        else if (m.id === 'staff') cfg.docTitle = 'Relatório de Produtividade dos Operadores';
        renderReports(model);
      });
      modelsWrap.appendChild(btn);
    });
    panel.appendChild(modelsWrap);

    // 2. Grid de parâmetros em 2 colunas
    var hasTableConfig = (cfg.modelType === 'executive' || cfg.modelType === 'clients');
    var paramsGrid = el('div', { className: 'rep-params-grid' + (hasTableConfig ? '' : ' is-single') });

    // Bloco Esquerdo: Identificação e Período
    var inpOrg = el('input', { type: 'text', value: cfg.orgName });
    inpOrg.addEventListener('input', function () { cfg.orgName = inpOrg.value; renderPreviewOnly(model); });

    var inpTitle = el('input', { type: 'text', value: cfg.docTitle });
    inpTitle.addEventListener('input', function () { cfg.docTitle = inpTitle.value; renderPreviewOnly(model); });

    var inpStart = el('input', { type: 'date', value: cfg.startDate });
    inpStart.addEventListener('change', function () { cfg.startDate = inpStart.value; renderReports(model); });

    var inpEnd = el('input', { type: 'date', value: cfg.endDate });
    inpEnd.addEventListener('change', function () { cfg.endDate = inpEnd.value; renderReports(model); });

    var selSource = el('select', null, [
      el('option', { value: 'all', text: 'Histórico (K–O) + Atual (S–W)' }),
      el('option', { value: 'current', text: 'Somente Contato Atual (S–W)' }),
      el('option', { value: 'history', text: 'Somente Histórico (K–O)' })
    ]);
    selSource.value = cfg.source;
    selSource.addEventListener('change', function () { cfg.source = selSource.value; renderReports(model); });

    var leftBox = el('div', { className: 'rep-group-box' }, [
      el('div', { className: 'rep-section-title', text: '1. Cabeçalho e Filtro de Período' }),
      el('div', { className: 'rep-fields-row' }, [
        el('div', { className: 'field' }, [el('label', { text: 'Empresa / Cabeçalho' }), inpOrg]),
        el('div', { className: 'field' }, [el('label', { text: 'Título do relatório' }), inpTitle])
      ]),
      el('div', { className: 'rep-fields-row' }, [
        el('div', { className: 'field' }, [el('label', { text: 'Data inicial' }), inpStart]),
        el('div', { className: 'field' }, [el('label', { text: 'Data final' }), inpEnd]),
        el('div', { className: 'field' }, [el('label', { text: 'Origem dos contatos' }), selSource])
      ])
    ]);

    // Atalhos rápidos de data + filtro Atenção
    var quickRow = el('div', { className: 'rep-checks-inline' });
    var quickDates = [
      { label: 'Todo período', fn: function () { cfg.startDate = bounds.minIso || ''; cfg.endDate = bounds.maxIso || ''; cfg.source = 'all'; } },
      { label: 'Últimos 7 dias', fn: function () { cfg.endDate = bounds.maxIso || ''; cfg.startDate = bounds.maxIso ? shiftIsoDays(bounds.maxIso, -6) : ''; cfg.source = 'all'; } },
      { label: 'Ciclo atual (S–W)', fn: function () { cfg.startDate = ''; cfg.endDate = ''; cfg.source = 'current'; } }
    ];

    var quickBtns = el('div', { style: 'display:flex; flex-wrap:wrap; gap:6px; align-items:center' }, [
      el('span', { style: 'font-size:11px; color:var(--ink-500)', text: 'Atalhos:' })
    ]);
    quickDates.forEach(function (qd) {
      var b = el('button', { type: 'button', className: 'btn', style: 'padding:3px 8px; font-size:11px', text: qd.label });
      b.addEventListener('click', function () {
        qd.fn();
        renderReports(model);
      });
      quickBtns.appendChild(b);
    });
    quickRow.appendChild(quickBtns);

    if (hasTableConfig) {
      var chkAtt = el('input', { type: 'checkbox', checked: cfg.onlyAttention });
      chkAtt.addEventListener('change', function () { cfg.onlyAttention = chkAtt.checked; renderReports(model); });
      quickRow.appendChild(
        el('label', { className: 'rep-check' }, [chkAtt, 'Apenas clientes da aba "Atenção"'])
      );
    }
    leftBox.appendChild(quickRow);
    paramsGrid.appendChild(leftBox);

    // Bloco Direito: Estrutura da Tabela e Seções (modelos 1 e 2)
    if (hasTableConfig) {
      var selGran = el('select', null, [
        el('option', { value: 'client', text: '1 linha por Cliente (Consolidado)' }),
        el('option', { value: 'title', text: '1 linha por Título (Detalhado)' })
      ]);
      selGran.value = cfg.tableGranularity;
      selGran.addEventListener('change', function () { cfg.tableGranularity = selGran.value; renderReports(model); });

      var selLimit = el('select', null, [
        el('option', { value: '25', text: 'Top 25 linhas' }),
        el('option', { value: '50', text: 'Top 50 linhas' }),
        el('option', { value: '100', text: 'Top 100 linhas' }),
        el('option', { value: '250', text: 'Top 250 linhas' }),
        el('option', { value: 'all', text: 'Todos os registros' })
      ]);
      selLimit.value = cfg.rowLimit;
      selLimit.addEventListener('change', function () { cfg.rowLimit = selLimit.value; renderReports(model); });

      var selSort = el('select', null, [
        el('option', { value: 'debt', text: 'Maior Dívida Total' }),
        el('option', { value: 'titles', text: 'Maior Qtd. de Títulos' }),
        el('option', { value: 'alpha', text: 'Ordem Alfabética' })
      ]);
      selSort.value = cfg.sortBy;
      selSort.addEventListener('change', function () { cfg.sortBy = selSort.value; renderReports(model); });

      // Chips clicáveis de colunas (mesmo visual da tela Planilha)
      var chipsWrap = el('div', { className: 'rep-chips-wrap' });
      App.ReportBuilder.CLIENT_COLUMNS.forEach(function (colDef) {
        var isChecked = Boolean(cfg.visibleCols[colDef.id]);
        var cb = el('input', { type: 'checkbox', checked: isChecked });
        var chip = el('label', { className: 'rep-chip' + (isChecked ? ' is-checked' : '') }, [
          cb,
          colDef.label
        ]);
        cb.addEventListener('change', function () {
          cfg.visibleCols[colDef.id] = cb.checked;
          chip.classList.toggle('is-checked', cb.checked);
          renderPreviewOnly(model);
        });
        chipsWrap.appendChild(chip);
      });

      var rightBox = el('div', { className: 'rep-group-box' }, [
        el('div', { className: 'rep-section-title', text: '2. Tabela e Colunas Impressas' }),
        el('div', { className: 'rep-fields-row' }, [
          el('div', { className: 'field' }, [el('label', { text: 'Agrupamento' }), selGran]),
          el('div', { className: 'field' }, [el('label', { text: 'Limite de linhas' }), selLimit]),
          el('div', { className: 'field' }, [el('label', { text: 'Ordenação' }), selSort])
        ]),
        el('div', { className: 'field' }, [
          el('label', { text: 'Colunas visíveis na tabela (clique para ativar/desativar)' }),
          chipsWrap
        ])
      ]);

      if (cfg.modelType === 'executive') {
        var chkNarr = el('input', { type: 'checkbox', checked: cfg.includeNarrative });
        chkNarr.addEventListener('change', function () { cfg.includeNarrative = chkNarr.checked; renderPreviewOnly(model); });

        var chkCharts = el('input', { type: 'checkbox', checked: cfg.includeCharts });
        chkCharts.addEventListener('change', function () { cfg.includeCharts = chkCharts.checked; renderPreviewOnly(model); });

        var txtNotes = el('textarea', {
          className: 'rep-textarea',
          placeholder: 'Observações adicionais ou pontos de atenção extras para a Seção 5...'
        });
        txtNotes.value = cfg.customNotes;
        txtNotes.addEventListener('input', function () { cfg.customNotes = txtNotes.value; renderPreviewOnly(model); });

        rightBox.appendChild(
          el('div', { className: 'rep-checks-inline' }, [
            el('label', { className: 'rep-check' }, [chkNarr, 'Incluir diagnóstico de status']),
            el('label', { className: 'rep-check' }, [chkCharts, 'Incluir gráficos (Status e Top 10)'])
          ])
        );
        rightBox.appendChild(txtNotes);
      }

      if (cfg.rowLimit === 'all' && model.summary.totalTitles > 300) {
        rightBox.appendChild(
          el('div', {
            className: 'rep-warn-box',
            text: 'Aviso: "Todos os registros" sem filtro de data pode gerar muitas páginas na impressão.'
          })
        );
      }

      paramsGrid.appendChild(rightBox);
    }

    panel.appendChild(paramsGrid);
    container.appendChild(panel);
  }

  function buildDocHeader(model) {
    var todayBr = new Date().toLocaleDateString('pt-BR');
    return el('header', { className: 'doc-header' }, [
      el('div', { className: 'doc-kicker', text: 'RELATÓRIO OPERACIONAL DE CARTEIRA' }),
      el('div', { className: 'doc-org', text: cfg.orgName || 'PARANÁ CLÍNICAS' }),
      el('h1', { className: 'doc-title', text: cfg.docTitle }),
      el('div', { className: 'doc-meta' }, [
        el('span', null, [el('strong', { text: 'Período de Apuração: ' }), formatPeriodLabel()]),
        el('span', null, [el('strong', { text: 'Base: ' }), model.sheetNames.main]),
        el('span', null, [el('strong', { text: 'Emissão: ' }), todayBr])
      ])
    ]);
  }

  function buildClientTableElement(portfolio) {
    var activeCols = App.ReportBuilder.CLIENT_COLUMNS.filter(function (c) {
      return cfg.visibleCols[c.id];
    });
    if (!activeCols.length) activeCols = [App.ReportBuilder.CLIENT_COLUMNS[1], App.ReportBuilder.CLIENT_COLUMNS[7]];

    var rawRows = [];
    if (cfg.tableGranularity === 'title') {
      portfolio.clients.forEach(function (cl) {
        cl.rows.forEach(function (r) {
          rawRows.push({
            codigo: cl.codigo,
            cliente: cl.cliente,
            statusLabel: r.currentContact.obs || cl.statusLabel,
            titulosCount: r.titulo || '1',
            vencimento: r.vencimento ? r.vencimento.br : '—',
            principal: r.valorTitulo,
            encargos: r.valorJuros,
            atualizado: r.valorAtualizado,
            telefone: cl.telefone,
            email: cl.email,
            operador: r.currentContact.operator || cl.operador
          });
        });
      });
    } else {
      rawRows = portfolio.clients;
    }

    var totalAvailable = rawRows.length;
    var limitNum = cfg.rowLimit === 'all' ? totalAvailable : parseInt(cfg.rowLimit, 10);
    var slicedRows = rawRows.slice(0, limitNum);

    var thead = el('thead', null, [
      el('tr', null, activeCols.map(function (c) {
        var isNum = (c.id === 'titulos' || c.id === 'principal' || c.id === 'encargos' || c.id === 'atualizado');
        return el('th', { className: isNum ? 'num' : '', text: c.label });
      }))
    ]);

    var tbody = el('tbody');
    var sumP = 0, sumJ = 0, sumA = 0, sumT = 0;

    slicedRows.forEach(function (item) {
      sumP += item.principal;
      sumJ += item.encargos;
      sumA += item.atualizado;
      if (cfg.tableGranularity === 'client') sumT += item.titulosCount;
      else sumT += 1;

      var tds = activeCols.map(function (c) {
        switch (c.id) {
          case 'codigo': return el('td', { text: item.codigo });
          case 'cliente': return el('td', { style: 'font-weight:600', text: item.cliente });
          case 'status': return el('td', { text: item.statusLabel });
          case 'titulos': return el('td', { className: 'num', text: item.titulosCount });
          case 'vencimento': return el('td', { text: item.vencimento });
          case 'principal': return el('td', { className: 'num', text: App.Numbers.formatBRL(item.principal) });
          case 'encargos': return el('td', { className: 'num', text: App.Numbers.formatBRL(item.encargos) });
          case 'atualizado': return el('td', { className: 'num', style: 'font-weight:600', text: App.Numbers.formatBRL(item.atualizado) });
          case 'telefone': return el('td', { text: item.telefone });
          case 'email': return el('td', { text: item.email });
          case 'operador': return el('td', { text: item.operador });
          default: return el('td', { text: '—' });
        }
      });
      tbody.appendChild(el('tr', null, tds));
    });

    // Linha de totalizador da tabela exibida
    var tfootTds = activeCols.map(function (c, idx) {
      if (idx === 0) return el('td', { text: 'Total Exibido (' + slicedRows.length + ' de ' + totalAvailable + ')' });
      if (c.id === 'titulos') return el('td', { className: 'num', text: App.Numbers.formatInt(sumT) });
      if (c.id === 'principal') return el('td', { className: 'num', text: App.Numbers.formatBRL(sumP) });
      if (c.id === 'encargos') return el('td', { className: 'num', text: App.Numbers.formatBRL(sumJ) });
      if (c.id === 'atualizado') return el('td', { className: 'num', text: App.Numbers.formatBRL(sumA) });
      return el('td', { text: '' });
    });

    var wrap = el('div', { style: 'display:grid; gap:6px' }, [
      el('table', { className: 'doc-table' }, [thead, tbody, el('tfoot', null, [el('tr', null, tfootTds)])])
    ]);

    if (slicedRows.length < totalAvailable) {
      wrap.appendChild(
        el('div', {
          className: 'doc-footnote',
          text: 'Nota: Exibindo os primeiros ' + slicedRows.length + ' registros de um total de ' + totalAvailable + ' encontrados no filtro. Ajuste "Limite de linhas" para exibir mais.'
        })
      );
    }

    return wrap;
  }

  function renderExecutiveReport(model, sheet) {
    var pf = App.ReportBuilder.buildPortfolioData(model, cfg);

    var leadText = 'Este documento consolida a análise de atendimento e situação financeira dos ' +
      App.Numbers.formatInt(pf.totalClientsAnalyzed) + ' clientes acompanhados no período (' +
      App.Numbers.formatInt(pf.totalClientsInSheet) + ' localizados na planilha com títulos em aberto' +
      (pf.notFoundClients.length && cfg.onlyAttention ? ' e ' + pf.notFoundClients.length + ' não localizados' : '') +
      '). O volume total apurado na base soma ' + App.Numbers.formatBRL(pf.totalAtualizado) +
      ' distribuídos em ' + App.Numbers.formatInt(pf.totalTitles) + ' títulos vencidos.';

    sheet.appendChild(el('p', { className: 'doc-lead', text: leadText }));

    // 1. Resumo Geral e Indicadores
    var sec1 = el('section', { className: 'doc-section' }, [
      el('h2', { text: '1. Resumo Geral e Indicadores' }),
      el('table', { className: 'doc-table' }, [
        el('thead', null, [
          el('tr', null, [
            el('th', { text: 'Indicador' }),
            el('th', { text: 'Quantidade / Valor' }),
            el('th', { text: 'Observação' })
          ])
        ]),
        el('tbody', null, [
          el('tr', null, [
            el('td', { style: 'font-weight:600', text: 'Total de Clientes Analisados' }),
            el('td', { text: App.Numbers.formatInt(pf.totalClientsAnalyzed) + ' clientes' }),
            el('td', { text: pf.totalClientsInSheet + ' na planilha' + (pf.notFoundClients.length && cfg.onlyAttention ? ' / ' + pf.notFoundClients.length + ' fora da planilha' : '') })
          ]),
          el('tr', null, [
            el('td', { style: 'font-weight:600', text: 'Total de Títulos em Aberto' }),
            el('td', { text: App.Numbers.formatInt(pf.totalTitles) + ' títulos' }),
            el('td', { text: pf.countPremio + ' Prêmio / ' + pf.countCopart + ' Coparticipação' })
          ]),
          el('tr', null, [
            el('td', { style: 'font-weight:600', text: 'Valor Principal Total' }),
            el('td', { text: App.Numbers.formatBRL(pf.totalPrincipal) }),
            el('td', { text: 'Soma dos valores originais (Coluna P)' })
          ]),
          el('tr', null, [
            el('td', { style: 'font-weight:600', text: 'Encargos (Juros/Multa)' }),
            el('td', { text: App.Numbers.formatBRL(pf.totalEncargos) }),
            el('td', { text: 'Acréscimos acumulados na base (Coluna Q)' })
          ]),
          el('tr', null, [
            el('td', { style: 'font-weight:600', text: 'Montante Total Atualizado' }),
            el('td', { style: 'font-weight:600', text: App.Numbers.formatBRL(pf.totalAtualizado) }),
            el('td', { text: 'Ticket médio de ' + App.Numbers.formatBRL(pf.ticketMedio) + ' por cliente' })
          ])
        ])
      ])
    ]);
    sheet.appendChild(sec1);

    // 2. Status das Tentativas de Contato
    if (cfg.includeNarrative) {
      var sb = pf.statusBuckets;
      var bullets = el('ul', { className: 'doc-bullets' });

      function addBullet(title, arr) {
        if (!arr.length) return;
        var sample = arr.slice(0, 6).join(', ') + (arr.length > 6 ? ' e outros ' + (arr.length - 6) : '');
        bullets.appendChild(
          el('li', null, [
            el('strong', { text: title + ' (' + arr.length + ' clientes): ' }),
            sample + '.'
          ])
        );
      }

      addBullet('Sem Contato Efetivo (Caixa Postal / Correio de Voz)', sb.caixa_postal.clients);
      addBullet('Contatos Efetivos / Aceites', sb.aceite.clients);
      addBullet('Casos Críticos / Risco de Cancelamento', sb.critico.clients);
      addBullet('Telefones Incorretos / Desconhecidos', sb.tel_invalido.clients);
      addBullet('Ligação Caiu', sb.caiu.clients);
      if (cfg.onlyAttention && pf.notFoundClients.length) {
        addBullet('Não Localizados na Planilha', pf.notFoundClients);
      }

      sheet.appendChild(el('section', { className: 'doc-section' }, [
        el('h2', { text: '2. Status das Tentativas de Contato' }),
        bullets
      ]));
    }

    // 3. Consolidado Financeiro por Cliente
    var sec3Num = cfg.includeNarrative ? '3' : '2';
    sheet.appendChild(el('section', { className: 'doc-section' }, [
      el('h2', { text: sec3Num + '. Consolidado Financeiro por Cliente' }),
      buildClientTableElement(pf)
    ]));

    // 4. Análise Gráfica dos Resultados
    if (cfg.includeCharts) {
      var sec4Num = String(parseInt(sec3Num, 10) + 1);
      var chartsGrid = el('div', { className: 'doc-charts-grid' });

      // Gráfico 1: Distribuição por Status
      var statusItems = [
        { label: 'Caixa Postal / Correio de Voz', count: pf.statusBuckets.caixa_postal.clients.length, color: '#1b3b73' },
        { label: 'Aceite / Negociação Ativa', count: pf.statusBuckets.aceite.clients.length, color: '#1b7a43' },
        { label: 'Crítico / Risco Cancelamento', count: pf.statusBuckets.critico.clients.length, color: '#b42318' },
        { label: 'Telefone Incorreto', count: pf.statusBuckets.tel_invalido.clients.length, color: '#667085' },
        { label: 'Ligação Caiu', count: pf.statusBuckets.caiu.clients.length, color: '#c46a0a' }
      ].filter(function (x) { return x.count > 0; });

      var totalForStatus = pf.totalClientsInSheet || 1;
      var g1Box = el('div', { className: 'doc-chart-box' }, [
        el('div', { className: 'doc-chart-title', text: 'Gráfico 1 — Distribuição dos Clientes por Status de Atendimento' })
      ]);

      statusItems.forEach(function (st) {
        var pct = (st.count / totalForStatus) * 100;
        g1Box.appendChild(
          el('div', { className: 'doc-hbar' }, [
            el('span', { text: st.label }),
            el('div', { className: 'doc-hbar-track' }, [
              el('div', { className: 'doc-hbar-fill', style: 'width:' + pct.toFixed(1) + '%; background:' + st.color })
            ]),
            el('span', { style: 'font-weight:600', text: st.count + ' (' + pct.toFixed(1).replace('.', ',') + '%)' })
          ])
        );
      });
      chartsGrid.appendChild(g1Box);

      // Gráfico 2: Top 10 Maiores Saldos Devedores (Principal + Encargos)
      var top10 = pf.clients.slice().sort(function (a, b) { return b.atualizado - a.atualizado; }).slice(0, 10);
      if (top10.length) {
        var maxDebt = top10[0].atualizado || 1;
        var g2Box = el('div', { className: 'doc-chart-box' }, [
          el('div', { className: 'doc-chart-title', text: 'Gráfico 2 — Top 10 Maiores Saldos Devedores (Principal + Encargos em R$)' }),
          el('div', { style: 'display:flex; gap:16px; font-size:11px; color:#34465a' }, [
            el('span', null, [el('i', { className: 'legend-dot', style: 'background:#16325c' }), 'Valor Principal']),
            el('span', null, [el('i', { className: 'legend-dot', style: 'background:#3b82f6' }), 'Encargos (Juros/Multa)'])
          ])
        ]);

        top10.forEach(function (cl, idx) {
          var pPct = (cl.principal / maxDebt) * 100;
          var jPct = (cl.encargos / maxDebt) * 100;
          g2Box.appendChild(
            el('div', { className: 'doc-hbar' }, [
              el('span', { text: (idx + 1) + '. ' + cl.cliente.slice(0, 28) }),
              el('div', { className: 'doc-hbar-track' }, [
                el('div', { className: 'doc-hbar-fill', style: 'width:' + pPct.toFixed(1) + '%; background:#16325c' }),
                el('div', { className: 'doc-hbar-fill', style: 'width:' + jPct.toFixed(1) + '%; background:#3b82f6' })
              ]),
              el('span', { style: 'font-weight:600', text: App.Numbers.formatBRL(cl.atualizado) })
            ])
          );
        });
        chartsGrid.appendChild(g2Box);
      }

      sheet.appendChild(el('section', { className: 'doc-section' }, [
        el('h2', { text: sec4Num + '. Análise Gráfica dos Resultados' }),
        chartsGrid
      ]));
    }

    // 5. Pontos de Atenção Operacional
    var critList = pf.statusBuckets.critico.clients;
    if (critList.length || cfg.customNotes.trim()) {
      var sec5Num = String(parseInt(sec3Num, 10) + (cfg.includeCharts ? 2 : 1));
      var notesBullets = el('ul', { className: 'doc-bullets' });

      if (critList.length) {
        notesBullets.appendChild(
          el('li', null, [
            el('strong', { text: 'Gargalo de Retorno / Risco de Cancelamento: ' }),
            critList.length + ' cliente(s) (' + critList.slice(0, 8).join(', ') + ') relataram pendências críticas ou falta de retorno e exigem priorização imediata.'
          ])
        );
      }
      if (pf.statusBuckets.tel_invalido.clients.length) {
        notesBullets.appendChild(
          el('li', null, [
            el('strong', { text: 'Higienização Cadastral: ' }),
            pf.statusBuckets.tel_invalido.clients.length + ' cliente(s) apresentam telefone incorreto ou desconhecido e necessitam atualização cadastral.'
          ])
        );
      }
      if (cfg.customNotes.trim()) {
        cfg.customNotes.trim().split('\n').forEach(function (line) {
          if (line.trim()) {
            notesBullets.appendChild(el('li', { text: line.trim() }));
          }
        });
      }

      sheet.appendChild(el('section', { className: 'doc-section' }, [
        el('h2', { text: sec5Num + '. Pontos de Atenção Operacional' }),
        notesBullets
      ]));
    }
  }

  function renderClientsDedicatedReport(model, sheet) {
    var pf = App.ReportBuilder.buildPortfolioData(model, cfg);

    sheet.appendChild(
      el('p', {
        className: 'doc-lead',
        text: 'Relatório configurado de carteira exibindo ' + pf.totalClientsInSheet +
          ' cliente(s) e ' + pf.totalTitles + ' título(s), totalizando ' +
          App.Numbers.formatBRL(pf.totalAtualizado) + ' em saldo atualizado.'
      })
    );

    sheet.appendChild(el('section', { className: 'doc-section' }, [
      el('h2', { text: 'Detalhamento da Carteira de Clientes' }),
      buildClientTableElement(pf)
    ]));
  }

  function renderOverviewDedicatedReport(model, sheet) {
    var filtered = App.AnalyticsOverview.filterEvents(model.events, {
      startDate: cfg.startDate,
      endDate: cfg.endDate,
      source: cfg.source
    });
    var m = App.AnalyticsOverview.computeMetrics(filtered, model.tratativasMap);

    sheet.appendChild(
      el('p', {
        className: 'doc-lead',
        text: 'Consolidação operacional de atendimentos realizados no período, unificando registros do histórico (colunas K–O) e do ciclo atual (colunas S–W).'
      })
    );

    sheet.appendChild(el('section', { className: 'doc-section' }, [
      el('h2', { text: '1. Indicadores Gerais de Atendimento' }),
      el('table', { className: 'doc-table' }, [
        el('thead', null, [el('tr', null, [el('th', { text: 'Indicador' }), el('th', { className: 'num', text: 'Valor / Qtd.' }), el('th', { text: 'Detalhamento' })])]),
        el('tbody', null, [
          el('tr', null, [el('td', { text: 'Total de Tentativas de Contato' }), el('td', { className: 'num', text: App.Numbers.formatInt(m.totalContacts) }), el('td', { text: m.fromCurrent + ' atuais (S–W) · ' + m.fromHistory + ' histórico (K–O)' })]),
          el('tr', null, [el('td', { text: 'Contatos com Sucesso (SIM)' }), el('td', { className: 'num', text: App.Numbers.formatInt(m.successYes) }), el('td', { text: 'Taxa de efetividade: ' + m.successRate.toFixed(1).replace('.', ',') + '%' })]),
          el('tr', null, [el('td', { text: 'Clientes e Títulos Abordados' }), el('td', { className: 'num', text: m.uniqueClientsCount + ' / ' + m.uniqueTitlesCount }), el('td', { text: 'Clientes distintos / Títulos distintos' })]),
          el('tr', null, [el('td', { text: 'Volume Financeiro Trabalhado' }), el('td', { className: 'num', text: App.Numbers.formatBRL(m.totalAmountWorked) }), el('td', { text: 'Soma sem duplicidade por título' })]),
          el('tr', null, [el('td', { text: 'Encaminhamento Positivo (Trat. 1,2,6,8,9)' }), el('td', { className: 'num', text: App.Numbers.formatBRL(m.positiveAmount) }), el('td', { text: m.positiveTitlesCount + ' título(s) em negociação ou promessa' })])
        ])
      ])
    ]));

    var tratRows = m.tratativasList.map(function (t) {
      var share = m.totalContacts ? ((t.count / m.totalContacts) * 100).toFixed(1).replace('.', ',') + '%' : '0,0%';
      return el('tr', null, [
        el('td', { text: t.label }),
        el('td', { className: 'num', text: App.Numbers.formatInt(t.count) }),
        el('td', { className: 'num', text: share }),
        el('td', { className: 'num', text: App.Numbers.formatBRL(t.amount) })
      ]);
    });

    sheet.appendChild(el('section', { className: 'doc-section' }, [
      el('h2', { text: '2. Distribuição por Tratativa' }),
      el('table', { className: 'doc-table' }, [
        el('thead', null, [el('tr', null, [el('th', { text: 'Tratativa' }), el('th', { className: 'num', text: 'Ocorrências' }), el('th', { className: 'num', text: '%' }), el('th', { className: 'num', text: 'Valor Atualizado' })])]),
        el('tbody', null, tratRows)
      ])
    ]));
  }

  function renderStaffDedicatedReport(model, sheet) {
    var filtered = App.AnalyticsOverview.filterEvents(model.events, {
      startDate: cfg.startDate,
      endDate: cfg.endDate,
      source: cfg.source
    });
    var stData = App.AnalyticsStaff.computeStaffMetrics(filtered, model.tratativasMap, 'contacts');

    sheet.appendChild(
      el('p', {
        className: 'doc-lead',
        text: 'Avaliação individual de produtividade de ' + stData.summary.activeOperatorsCount +
          ' operador(es), totalizando ' + App.Numbers.formatInt(stData.summary.teamTotalContacts) +
          ' tentativas de contato e ' + App.Numbers.formatBRL(stData.summary.teamTotalAmount) + ' em títulos trabalhados.'
      })
    );

    var rows = stData.staffList.map(function (op, idx) {
      return el('tr', null, [
        el('td', { style: 'font-weight:600', text: (idx + 1) + '. ' + op.operator }),
        el('td', { className: 'num', text: App.Numbers.formatInt(op.totalContacts) }),
        el('td', { className: 'num', text: op.successYes + ' / ' + op.successNo }),
        el('td', { className: 'num', text: op.successRate.toFixed(1).replace('.', ',') + '%' }),
        el('td', { className: 'num', text: op.activeDaysCount + 'd (' + op.avgPerDay.toFixed(1).replace('.', ',') + '/d)' }),
        el('td', { className: 'num', text: op.uniqueClientsCount + ' / ' + op.uniqueTitlesCount }),
        el('td', { className: 'num', text: App.Numbers.formatBRL(op.totalAmount) }),
        el('td', { className: 'num', style: 'font-weight:600', text: App.Numbers.formatBRL(op.positiveAmount) })
      ]);
    });

    sheet.appendChild(el('section', { className: 'doc-section' }, [
      el('h2', { text: 'Comparativo de Desempenho por Operador' }),
      el('table', { className: 'doc-table' }, [
        el('thead', null, [
          el('tr', null, [
            el('th', { text: 'Operador' }),
            el('th', { className: 'num', text: 'Tentativas' }),
            el('th', { className: 'num', text: 'SIM / NÃO' }),
            el('th', { className: 'num', text: 'Sucesso %' }),
            el('th', { className: 'num', text: 'Dias (Média/d)' }),
            el('th', { className: 'num', text: 'Clientes / Títulos' }),
            el('th', { className: 'num', text: 'Valor Trabalhado' }),
            el('th', { className: 'num', text: 'Encam. Positivo' })
          ])
        ]),
        el('tbody', null, rows)
      ])
    ]));
  }

  function renderPreviewOnly(model) {
    var stage = qs('#rep-preview-stage');
    if (!stage || !model) return;
    App.DOM.clear(stage);

    var btnPrint = el('button', {
      type: 'button',
      className: 'btn btn-primary',
      text: 'Imprimir / Salvar em PDF'
    });
    btnPrint.addEventListener('click', function () {
      window.print();
    });

    stage.appendChild(
      el('div', { className: 'rep-toolbar' }, [
        el('span', { className: 'rep-toolbar-info', text: 'Pré-visualização do documento A4 — clique no botão ao lado para exportar em PDF.' }),
        btnPrint
      ])
    );

    var sheet = el('article', { className: 'report-sheet' });
    sheet.appendChild(buildDocHeader(model));

    if (cfg.modelType === 'executive') renderExecutiveReport(model, sheet);
    else if (cfg.modelType === 'clients') renderClientsDedicatedReport(model, sheet);
    else if (cfg.modelType === 'overview') renderOverviewDedicatedReport(model, sheet);
    else if (cfg.modelType === 'staff') renderStaffDedicatedReport(model, sheet);

    sheet.appendChild(
      el('footer', { className: 'doc-footer' }, [
        el('span', { text: cfg.docTitle + ' · ' + formatPeriodLabel() }),
        el('span', { text: 'Gerado pelo Painel de Cobrança' })
      ])
    );

    stage.appendChild(sheet);
  }

  function renderReports(model) {
    var view = qs('#view-reports');
    if (!view || !model) return;

    App.DOM.clear(view);
    var layout = el('div', { className: 'reports-layout' });
    renderSidebar(model, layout);

    var stage = el('div', { className: 'rep-preview-stage', id: 'rep-preview-stage' });
    layout.appendChild(stage);
    view.appendChild(layout);

    renderPreviewOnly(model);
  }

  App.UIReports = {
    init: function () {
      App.State.subscribe(function (state, reason) {
        if (!state.model) return;

        if (reason === 'model-loaded') {
          var bounds = App.AnalyticsOverview.getDateBounds(state.model.events);
          cfg.startDate = bounds.minIso || '';
          cfg.endDate = bounds.maxIso || '';
          cfg.onlyAttention = false;
          cfg.customNotes = '';
        }

        if (state.activeView === 'reports' && (reason === 'view-changed' || reason === 'model-loaded')) {
          renderReports(state.model);
        }
      });
    }
  };
})();