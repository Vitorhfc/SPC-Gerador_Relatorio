(function () {
  'use strict';

  window.App = window.App || {};

  var qs = App.DOM.qs;
  var qsa = App.DOM.qsa;

  function syncNavigation(state) {
    var hasModel = Boolean(state.model);

    var screenUpload = qs('#screen-upload');
    var screenApp = qs('#screen-app');
    var mainTabs = qs('#main-tabs');
    var fileInfo = qs('#file-info');
    var fileNameEl = qs('#file-name');

    if (screenUpload) screenUpload.hidden = hasModel;
    if (screenApp) screenApp.hidden = !hasModel;
    if (mainTabs) mainTabs.hidden = !hasModel;
    if (fileInfo) fileInfo.hidden = !hasModel;

    if (hasModel && fileNameEl) {
      fileNameEl.textContent = state.fileName;
      fileNameEl.title = state.fileName;
    }

    // Atualiza abas ativas e views
    qsa('#main-tabs .tab').forEach(function (btn) {
      var isTarget = btn.dataset.view === state.activeView;
      btn.classList.toggle('is-active', isTarget);
    });

    qsa('#screen-app .view').forEach(function (viewEl) {
      var targetId = 'view-' + state.activeView;
      viewEl.hidden = (viewEl.id !== targetId);
    });
  }

  App.UINavigation = {
    init: function () {
      qsa('#main-tabs .tab').forEach(function (btn) {
        btn.addEventListener('click', function () {
          App.State.setView(btn.dataset.view);
        });
      });

      var btnReset = qs('#btn-reset');
      if (btnReset) {
        btnReset.addEventListener('click', function () {
          App.State.reset();
        });
      }

      App.State.subscribe(function (state, reason) {
        if (reason === 'model-loaded' || reason === 'reset' || reason === 'view-changed') {
          syncNavigation(state);
        }
      });
    }
  };
})();