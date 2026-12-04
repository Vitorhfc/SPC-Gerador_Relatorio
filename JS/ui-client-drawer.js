(function () {
  'use strict';

  window.App = window.App || {};

  var qs = App.DOM.qs;
  var el = App.DOM.el;

  function renderDrawer(state) {
    var scrim = qs('#drawer-scrim');
    var drawer = qs('#client-drawer');
    if (!scrim || !drawer) return;

    if (!state.model || !state.selectedClientKey) {
      scrim.hidden = true;
      drawer.classList.remove('is-open');
      drawer.setAttribute('aria-hidden', 'true');
      return;
    }

    var client = state.model.clientsMap[state.selectedClientKey];
    if (!client) return;

    scrim.hidden = false;
    drawer.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(function () {
      drawer.classList.add('is-open');
    });

    App.DOM.clear(drawer);

    // Cabeçalho com a cor da faixa do cliente
    var btnClose = el('button', { type: 'button', className: 'btn', text: 'Fechar' });
    btnClose.addEventListener('click', function () {
      App.State.closeClientDrawer();
    });

    var subInfo = [
      client.codigoCliente ? 'Cód. ' + client.codigoCliente : null,
      client.termo || null,
      client.telefone ? App.Text.formatPhone(client.telefone) : null,
      client.email || null
    ].filter(Boolean).join(' · ');

    var head = el('div', {
      className: 'drawer-head',
      style: 'background: var(--band-' + client.bandIndex + ')'
    }, [
      el('div', null, [
        el('h2', { text: client.displayName }),
        el('p', { text: subInfo || 'Sem dados cadastrais complementares' })
      ]),
      btnClose
    ]);
    drawer.appendChild(head);

    // Seção 1: Lista de atenção (se aplicável)
    if (client.isAttention) {
      var attList = el('ul', { className: 'timeline' });
      client.attentionNotes.forEach(function (n) {
        attList.appendChild(
          el('li', { className: 'is-atual' }, [
            el('div', { className: 'when', text: 'Status na aba Atenção: ' + (n.status || 'Informado') }),
            el('div', { text: n.result || 'Sem observação registrada.' })
          ])
        );
      });
      drawer.appendChild(
        el('section', null, [
          el('h3', { text: 'Cliente solicitado atenção' }),
          attList
        ])
      );
    }

    // Seção 2: Títulos consolidados do cliente
    var tbody = el('tbody');
    client.rows.forEach(function (r) {
      tbody.appendChild(
        el('tr', null, [
          el('td', { text: r.titulo || '—' }),
          el('td', { text: r.tipoFatura || '—' }),
          el('td', { text: r.vencimento ? r.vencimento.br : '—' }),
          el('td', { className: 'num', text: App.Numbers.formatBRL(r.valorAtualizado) })
        ])
      );
    });

    tbody.appendChild(
      el('tr', { style: 'font-weight: 600' }, [
        el('td', { colSpan: 3, text: 'Total consolidado (' + client.rows.length + ' título(s))' }),
        el('td', { className: 'num', text: App.Numbers.formatBRL(client.totalAtualizado) })
      ])
    );

    var titlesTable = el('table', null, [
      el('thead', null, [
        el('tr', null, [
          el('th', { text: 'Título' }),
          el('th', { text: 'Tipo' }),
          el('th', { text: 'Vencimento' }),
          el('th', { className: 'num', text: 'Atualizado' })
        ])
      ]),
      tbody
    ]);

    drawer.appendChild(
      el('section', null, [
        el('h3', { text: 'Títulos em aberto deste cliente' }),
        titlesTable
      ])
    );

    // Seção 3: Linha do tempo unificada (Contato Atual S..W + Histórico K..O)
    var clientEvents = state.model.events.filter(function (ev) {
      return ev.clientKey === client.key;
    });

    var timeline = el('ul', { className: 'timeline' });
    if (!clientEvents.length) {
      timeline.appendChild(el('li', null, [el('span', { className: 'meta', text: 'Nenhuma tentativa de contato registrada no histórico ou nas colunas atuais.' })]));
    } else {
      clientEvents.forEach(function (ev) {
        var isAtual = ev.source === 'current';
        var headerText =
          (isAtual ? '[Contato atual] ' : '[Histórico ' + (ev.seq ? '#' + ev.seq : '') + '] ') +
          (ev.date ? ev.date.br : 'Sem data') +
          (ev.operator ? ' · ' + ev.operator : '') +
          (ev.success ? ' · Sucesso: ' + ev.success : '');

        var tratText = ev.tratativaLabel
          ? (ev.tratativaCode ? ev.tratativaCode + '. ' : '') + ev.tratativaLabel
          : '';

        timeline.appendChild(
          el('li', { className: isAtual ? 'is-atual' : '' }, [
            el('div', { className: 'when', text: headerText }),
            el('div', { className: 'meta', text: 'Título ' + (ev.titulo || '—') + (tratText ? ' · ' + tratText : '') }),
            ev.obs ? el('div', { text: ev.obs }) : null
          ])
        );
      });
    }

    drawer.appendChild(
      el('section', null, [
        el('h3', { text: 'Histórico e tentativas de contato (' + clientEvents.length + ')' }),
        timeline
      ])
    );
  }

  App.UIClientDrawer = {
    init: function () {
      var scrim = qs('#drawer-scrim');
      if (scrim) {
        scrim.addEventListener('click', function () {
          App.State.closeClientDrawer();
        });
      }

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && App.State.get().selectedClientKey) {
          App.State.closeClientDrawer();
        }
      });

      App.State.subscribe(function (state, reason) {
        if (reason === 'drawer-changed' || reason === 'reset') {
          renderDrawer(state);
        }
      });
    }
  };
})();