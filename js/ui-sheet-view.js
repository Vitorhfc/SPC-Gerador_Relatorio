(function () {
  'use strict';

  window.App = window.App || {};

  var qs = App.DOM.qs;
  var el = App.DOM.el;

  function renderColGroupChips(state) {
    var container = qs('#sheet-col-groups');
    if (!container) return;
    App.DOM.clear(container);
    container.appendChild(el('legend', { text: 'Colunas' }));

    App.Config.COLUMN_GROUPS.forEach(function (grp) {
      var checkbox = el('input', {
        type: 'checkbox',
        checked: Boolean(state.sheetUI.visibleGroups[grp.id])
      });

      checkbox.addEventListener('change', function () {
        App.State.toggleColumnGroup(grp.id, checkbox.checked);
      });

      var chip = el('label', { className: 'chip' }, [checkbox, grp.label]);
      container.appendChild(chip);
    });
  }

  function renderStats(model) {
    var dl = qs('#sheet-stats');
    if (!dl) return;
    App.DOM.clear(dl);

    var s = model.summary;
    var items = [
      { label: 'Clientes agrupados', value: App.Numbers.formatInt(s.totalClients) },
      { label: 'Títulos em aberto', value: App.Numbers.formatInt(s.totalTitles) },
      { label: 'Valor atualizado total', value: App.Numbers.formatBRL(s.totalAtualizado) },
      { label: 'Clientes com contato atual', value: App.Numbers.formatInt(s.workedClients) }
    ];

    if (s.hasAttentionSheet) {
      items.push({ label: 'Na lista de atenção', value: App.Numbers.formatInt(s.attentionClients) });
    }

    items.forEach(function (item) {
      dl.appendChild(
        el('div', null, [
          el('dt', { text: item.label }),
          el('dd', { text: item.value })
        ])
      );
    });
  }

  function renderAlerts(model) {
    var box = qs('#sheet-alerts');
    var title = qs('#sheet-alerts-title');
    var list = qs('#sheet-alerts-list');
    if (!box || !title || !list) return;

    if (!model.alerts.length) {
      box.hidden = true;
      return;
    }

    box.hidden = false;
    title.textContent = model.alerts.length + ' alerta(s) encontrado(s) na leitura da planilha';
    App.DOM.clear(list);

    model.alerts.slice(0, 100).forEach(function (msg) {
      list.appendChild(el('li', { text: msg }));
    });
  }

  function filterRows(model, sheetUI) {
    var q = App.Text.normalizeKey(sheetUI.query);
    var mode = sheetUI.filter;

    return model.rows.filter(function (row) {
      var client = model.clientsMap[row.clientKey];

      if (mode === 'worked' && !client.hasCurrentContact) return false;
      if (mode === 'notworked' && client.hasCurrentContact) return false;
      if (mode === 'attention' && !client.isAttention) return false;
      if (mode === 'alerts' && !client.hasAlerts) return false;

      if (q) {
        var hay = App.Text.normalizeKey(
          row.displayName + ' ' + row.grupoCliente + ' ' + row.codigoCliente + ' ' + row.titulo
        );
        if (hay.indexOf(q) === -1) return false;
      }

      return true;
    });
  }

  function renderYesNoBadge(val) {
    if (val === 'SIM') return el('span', { className: 'badge badge-yes', text: 'SIM' });
    if (val === 'NÃO') return el('span', { className: 'badge badge-no', text: 'NÃO' });
    return el('span', { className: 'muted', text: '—' });
  }

  function buildColumns(vis) {
    var cols = [
      { key: 'linha', label: 'Linha', cls: 'col-linha' },
      { key: 'cliente', label: 'Cliente (Agrupado)', cls: 'col-cliente' }
    ];

    if (vis.cliente) {
      cols.push({ key: 'termo', label: 'Termo' });
    }

    if (vis.debito) {
      cols.push(
        { key: 'titulo', label: 'Título' },
        { key: 'tipo', label: 'Tipo fatura' },
        { key: 'vencimento', label: 'Vencimento' },
        { key: 'valor_orig', label: 'Valor título', cls: 'num' },
        { key: 'juros', label: 'Juros', cls: 'num' },
        { key: 'valor_atual', label: 'Valor atualizado', cls: 'num' }
      );
    }

    if (vis.contato_cad) {
      cols.push(
        { key: 'telefone', label: 'Telefone' },
        { key: 'email', label: 'E-mail NF' }
      );
    }

    if (vis.historico) {
      cols.push(
        { key: 'hist_qtd', label: 'Histórico (K–O)' },
        { key: 'hist_ultimo', label: 'Último histórico' }
      );
    }

    if (vis.atual) {
      cols.push(
        { key: 'atual_data', label: 'Data contato (S)' },
        { key: 'atual_sucesso', label: 'Sucesso (T)' },
        { key: 'atual_pessoa', label: 'Operador (U)' },
        { key: 'atual_tratativa', label: 'Tratativa (V)' },
        { key: 'atual_obs', label: 'Observação (W)' }
      );
    }

    return cols;
  }

  function renderTable(state) {
    var model = state.model;
    var sheetUI = state.sheetUI;
    var table = qs('#sheet-table');
    if (!table || !model) return;

    var thead = qs('thead', table);
    var tbody = qs('tbody', table);
    App.DOM.clear(thead);
    App.DOM.clear(tbody);

    var cols = buildColumns(sheetUI.visibleGroups);
    var trHead = el('tr');
    cols.forEach(function (c) {
      trHead.appendChild(el('th', { className: c.cls || '', text: c.label }));
    });
    thead.appendChild(trHead);

    var filtered = filterRows(model, sheetUI);
    var totalRows = filtered.length;
    var pageSize = App.Config.PAGE_SIZE;
    var totalPages = Math.max(1, Math.ceil(totalRows / pageSize));
    if (sheetUI.page > totalPages) sheetUI.page = totalPages;

    var startIdx = (sheetUI.page - 1) * pageSize;
    var pageRows = filtered.slice(startIdx, startIdx + pageSize);

    // Atualiza paginação
    var pagerInfo = qs('#sheet-pager-info');
    var btnPrev = qs('#sheet-prev');
    var btnNext = qs('#sheet-next');
    if (pagerInfo) {
      pagerInfo.textContent = totalRows
        ? 'Exibindo ' + (startIdx + 1) + '–' + Math.min(startIdx + pageSize, totalRows) + ' de ' + totalRows + ' títulos (página ' + sheetUI.page + ' de ' + totalPages + ')'
        : 'Nenhum título encontrado para os filtros aplicados';
    }
    if (btnPrev) btnPrev.disabled = sheetUI.page <= 1;
    if (btnNext) btnNext.disabled = sheetUI.page >= totalPages;

    if (!pageRows.length) {
      tbody.appendChild(
        el('tr', null, [
          el('td', { colSpan: cols.length, className: 'empty-state', text: 'Nenhum registro corresponde à busca ou ao filtro selecionado.' })
        ])
      );
      return;
    }

    var prevClientKey = null;

    pageRows.forEach(function (row) {
      var client = model.clientsMap[row.clientKey];
      var isVisualStart = row.isClientStart || row.clientKey !== prevClientKey;
      prevClientKey = row.clientKey;

      var tr = el('tr', {
        className: 'band-' + row.bandIndex + (isVisualStart ? ' client-start' : '')
      });

      tr.addEventListener('click', function () {
        App.State.openClientDrawer(row.clientKey);
      });

      cols.forEach(function (c) {
        var td = el('td', { className: c.cls || '' });

        switch (c.key) {
          case 'linha':
            td.textContent = row.excelRow;
            break;

          case 'cliente':
            if (isVisualStart) {
              if (client.hasCurrentContact) {
                td.appendChild(el('span', { className: 'chk', title: 'Possui contato atual', text: '✓' }));
              }
              if (row.codigoCliente) {
                td.appendChild(el('span', { className: 'cid', text: row.codigoCliente }));
              }
              td.appendChild(document.createTextNode(row.displayName));
              if (client.rows.length > 1) {
                td.appendChild(el('span', { className: 'flag', text: client.rows.length + ' títulos' }));
              }
              if (client.isAttention) {
                td.appendChild(el('span', { className: 'flag', text: 'Atenção' }));
              }
            } else {
              td.appendChild(el('span', { className: 'muted', text: '↳ mesmo cliente (' + (row.codigoCliente || 's/ cód.') + ')' }));
            }
            break;

          case 'termo':
            td.textContent = row.termo || '—';
            if (!row.termo) td.classList.add('muted');
            break;

          case 'titulo':
            td.textContent = row.titulo || '—';
            break;

          case 'tipo':
            td.textContent = row.tipoFatura || '—';
            break;

          case 'vencimento':
            td.textContent = row.vencimento ? row.vencimento.br : '—';
            break;

          case 'valor_orig':
            td.textContent = App.Numbers.formatBRL(row.valorTitulo);
            break;

          case 'juros':
            td.textContent = App.Numbers.formatBRL(row.valorJuros);
            break;

          case 'valor_atual':
            td.textContent = App.Numbers.formatBRL(row.valorAtualizado);
            break;

          case 'telefone':
            td.textContent = App.Text.formatPhone(row.telefone) || '—';
            break;

          case 'email':
            td.textContent = row.email || '—';
            break;

          case 'hist_qtd':
            if (row.history.length) {
              td.textContent = row.history.length + (row.history.length === 1 ? ' contato' : ' contatos');
            } else {
              td.textContent = '—';
              td.classList.add('muted');
            }
            break;

          case 'hist_ultimo':
            if (row.history.length) {
              var last = row.history[row.history.length - 1];
              var summary = (last.date ? last.date.br + ' · ' : '') + (last.operator || '') + (last.obs ? ' — ' + last.obs : '');
              td.appendChild(el('span', { className: 'cell-text', title: summary, text: summary }));
            } else {
              td.textContent = '—';
              td.classList.add('muted');
            }
            break;

          case 'atual_data':
            td.textContent = row.currentContact.date ? row.currentContact.date.br : '—';
            if (!row.currentContact.date) td.classList.add('muted');
            break;

          case 'atual_sucesso':
            td.appendChild(renderYesNoBadge(row.currentContact.success));
            break;

          case 'atual_pessoa':
            td.textContent = row.currentContact.operator || '—';
            if (!row.currentContact.operator) td.classList.add('muted');
            break;

          case 'atual_tratativa':
            if (row.currentContact.tratativaLabel) {
              var lbl = (row.currentContact.tratativaCode ? row.currentContact.tratativaCode + '. ' : '') + row.currentContact.tratativaLabel;
              td.appendChild(el('span', { className: 'cell-text', title: lbl, text: lbl }));
            } else {
              td.textContent = '—';
              td.classList.add('muted');
            }
            break;

          case 'atual_obs':
            if (row.currentContact.obs) {
              td.appendChild(el('span', { className: 'cell-text', title: row.currentContact.obs, text: row.currentContact.obs }));
            } else {
              td.textContent = '—';
              td.classList.add('muted');
            }
            break;
        }

        tr.appendChild(td);
      });

      tbody.appendChild(tr);
    });
  }

  App.UISheetView = {
    init: function () {
      var searchInput = qs('#sheet-query');
      var filterSelect = qs('#sheet-filter');
      var btnPrev = qs('#sheet-prev');
      var btnNext = qs('#sheet-next');

      if (searchInput) {
        searchInput.addEventListener('input', function () {
          App.State.updateSheetUI({ query: searchInput.value });
        });
      }

      if (filterSelect) {
        filterSelect.addEventListener('change', function () {
          App.State.updateSheetUI({ filter: filterSelect.value });
        });
      }

      if (btnPrev) {
        btnPrev.addEventListener('click', function () {
          var cur = App.State.get().sheetUI.page;
          if (cur > 1) App.State.updateSheetUI({ page: cur - 1 });
        });
      }

      if (btnNext) {
        btnNext.addEventListener('click', function () {
          var cur = App.State.get().sheetUI.page;
          App.State.updateSheetUI({ page: cur + 1 });
        });
      }

      App.State.subscribe(function (state, reason) {
        if (!state.model) return;

        if (reason === 'model-loaded') {
          if (searchInput) searchInput.value = '';
          if (filterSelect) filterSelect.value = 'all';
          renderStats(state.model);
          renderAlerts(state.model);
          renderColGroupChips(state);
          renderTable(state);
        } else if (reason === 'sheet-ui-changed') {
          renderTable(state);
        }
      });
    }
  };
})();