(function () {
  'use strict';

  window.App = window.App || {};

  var qs = App.DOM.qs;
  var el = App.DOM.el;

  function aggregateEventsByClient(events, model) {
    var byClient = {};

    (events || []).forEach(function (ev) {
      var key = ev.clientKey || ('UNKN:' + (ev.clientName || 'SEM_NOME'));
      if (!byClient[key]) {
        var clientObj = model && model.clientsMap ? model.clientsMap[key] : null;
        byClient[key] = {
          clientKey: key,
          hasDrawer: Boolean(clientObj),
          codigo: (clientObj && clientObj.codigoCliente) || ev.codigoCliente || '—',
          displayName: (clientObj && clientObj.displayName) || ev.clientName || 'Cliente não identificado',
          telefone: clientObj && clientObj.telefone ? App.Text.formatPhone(clientObj.telefone) : '',
          titlesMap: {},
          eventsCount: 0,
          yesCount: 0,
          noCount: 0,
          latestEvent: null
        };
      }

      var rec = byClient[key];
      rec.eventsCount++;
      if (ev.success === 'SIM') rec.yesCount++;
      else if (ev.success === 'NÃO') rec.noCount++;

      var titleId = ev.titulo ? ('T:' + ev.titulo) : ('C:' + key + ':' + (ev.valorAtualizado || 0));
      if (!rec.titlesMap[titleId]) {
        rec.titlesMap[titleId] = {
          titulo: ev.titulo || '—',
          valorAtualizado: ev.valorAtualizado || 0
        };
      }

      if (!rec.latestEvent) {
        rec.latestEvent = ev;
      } else {
        var curIso = rec.latestEvent.dateISO || '';
        var newIso = ev.dateISO || '';
        if (newIso > curIso || (newIso === curIso && ev.source === 'current')) {
          rec.latestEvent = ev;
        }
      }
    });

    var list = Object.keys(byClient).map(function (k) {
      var rec = byClient[k];
      var titlesArr = Object.keys(rec.titlesMap).map(function (tk) { return rec.titlesMap[tk]; });
      var totalAmount = 0;
      titlesArr.forEach(function (t) { totalAmount += t.valorAtualizado; });

      return {
        clientKey: rec.clientKey,
        hasDrawer: rec.hasDrawer,
        codigo: rec.codigo,
        displayName: rec.displayName,
        telefone: rec.telefone,
        titlesCount: titlesArr.length,
        totalAmount: totalAmount,
        eventsCount: rec.eventsCount,
        yesCount: rec.yesCount,
        noCount: rec.noCount,
        latestEvent: rec.latestEvent
      };
    });

    list.sort(function (a, b) {
      return b.totalAmount - a.totalAmount || b.eventsCount - a.eventsCount;
    });

    return list;
  }

  App.UIClientsModal = {
    open: function (opts) {
      if (!opts) return;

      var existing = qs('#clients-modal-scrim');
      if (existing) existing.remove();

      var allClients = aggregateEventsByClient(opts.events || [], opts.model);
      var searchQuery = '';

      var scrim = el('div', { className: 'calc-modal-scrim', id: 'clients-modal-scrim' });

      function close() {
        scrim.remove();
        document.removeEventListener('keydown', onEsc);
      }

      function onEsc(e) {
        if (e.key === 'Escape') close();
      }

      scrim.addEventListener('click', function (e) {
        if (e.target === scrim) close();
      });
      document.addEventListener('keydown', onEsc);

      var btnClose = el('button', { type: 'button', className: 'btn', text: 'Fechar' });
      btnClose.addEventListener('click', close);

      var inpSearch = el('input', {
        type: 'search',
        placeholder: 'Filtrar por nome ou código do cliente...',
        autocomplete: 'off'
      });

      var summaryBox = el('div', { className: 'clients-modal-summary' });
      var tbody = el('tbody');

      function renderRows() {
        App.DOM.clear(tbody);
        App.DOM.clear(summaryBox);

        var q = App.Text.normalizeKey(searchQuery);
        var visible = !q ? allClients : allClients.filter(function (c) {
          var hay = App.Text.normalizeKey(c.displayName + ' ' + c.codigo);
          return hay.indexOf(q) !== -1;
        });

        var totalTitles = 0;
        var totalEvents = 0;
        var totalMoney = 0;

        visible.forEach(function (c) {
          totalTitles += c.titlesCount;
          totalEvents += c.eventsCount;
          totalMoney += c.totalAmount;
        });

        summaryBox.appendChild(el('span', null, [el('strong', { text: App.Numbers.formatInt(visible.length) }), ' cliente(s)']));
        summaryBox.appendChild(el('span', null, [el('strong', { text: App.Numbers.formatInt(totalTitles) }), ' título(s)']));
        summaryBox.appendChild(el('span', null, [el('strong', { text: App.Numbers.formatInt(totalEvents) }), ' contato(s)']));
        summaryBox.appendChild(el('span', null, [el('strong', { text: App.Numbers.formatBRL(totalMoney) })]));

        if (!visible.length) {
          tbody.appendChild(
            el('tr', null, [
              el('td', {
                colSpan: 7,
                style: 'text-align:center; padding: 24px; color: var(--ink-500)',
                text: 'Nenhum cliente encontrado para o filtro aplicado.'
              })
            ])
          );
          return;
        }

        visible.forEach(function (c) {
          var ev = c.latestEvent;
          var dateStr = ev && ev.date ? ev.date.br : '—';
          var opStr = (ev && ev.operator) || '—';
          var obsStr = (ev && (ev.tratativaLabel || ev.obs)) || '—';
          var succStr = (ev && ev.success) || '—';
          var badgeCls = 'cm-badge' + (succStr === 'SIM' ? ' is-yes' : (succStr === 'NÃO' ? ' is-no' : ''));

          var btnHistory = c.hasDrawer ? el('button', {
            type: 'button',
            className: 'btn-clients',
            title: 'Abrir histórico completo do cliente',
            text: 'Histórico'
          }) : null;

          if (btnHistory) {
            btnHistory.addEventListener('click', function () {
              close();
              App.State.openClientDrawer(c.clientKey);
            });
          }

          tbody.appendChild(
            el('tr', null, [
              el('td', null, [
                el('div', { className: 'cm-client-name', text: c.displayName }),
                el('div', { className: 'cm-client-code', text: 'Cód: ' + c.codigo + (c.telefone ? ' · ' + c.telefone : '') })
              ]),
              el('td', { className: 'num', text: App.Numbers.formatInt(c.titlesCount) }),
              el('td', { className: 'num', style: 'font-weight:600', text: App.Numbers.formatBRL(c.totalAmount) }),
              el('td', { className: 'num', text: c.eventsCount + ' (' + c.yesCount + ' SIM)' }),
              el('td', null, [
                el('div', { style: 'font-size:12px', text: dateStr + ' · ' + opStr }),
                el('span', { className: badgeCls, text: succStr })
              ]),
              el('td', { className: 'cm-obs', text: obsStr }),
              el('td', { className: 'num' }, [btnHistory])
            ])
          );
        });
      }

      inpSearch.addEventListener('input', function () {
        searchQuery = inpSearch.value;
        renderRows();
      });

      var modal = el('div', {
        className: 'clients-modal',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': opts.title
      }, [
        el('div', { className: 'clients-modal-head' }, [
          el('div', null, [
            el('h3', { text: opts.title }),
            opts.subtitle ? el('div', { className: 'clients-modal-sub', text: opts.subtitle }) : null
          ]),
          btnClose
        ]),
        el('div', { className: 'clients-modal-toolbar' }, [
          inpSearch,
          summaryBox
        ]),
        el('div', { className: 'clients-modal-body' }, [
          el('table', { className: 'cm-table' }, [
            el('thead', null, [
              el('tr', null, [
                el('th', { text: 'Cliente' }),
                el('th', { className: 'num', text: 'Títulos' }),
                el('th', { className: 'num', text: 'Valor Atualizado' }),
                el('th', { className: 'num', text: 'Contatos' }),
                el('th', { text: 'Último Contato' }),
                el('th', { text: 'Tratativa / Observação' }),
                el('th', { className: 'num', text: 'Ficha' })
              ])
            ]),
            tbody
          ])
        ])
      ]);

      renderRows();
      scrim.appendChild(modal);
      document.body.appendChild(scrim);
    }
  };
})();