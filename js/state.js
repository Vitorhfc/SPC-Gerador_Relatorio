(function () {
  'use strict';

  window.App = window.App || {};

  var fallbackGroups = [
    { id: 'cliente', label: 'Cliente', defaultVisible: true },
    { id: 'debito', label: 'Débito', defaultVisible: true },
    { id: 'contato_cad', label: 'Contato cadastral', defaultVisible: false },
    { id: 'historico', label: 'Histórico (K–O)', defaultVisible: true },
    { id: 'atual', label: 'Contato atual (S–W)', defaultVisible: true }
  ];

  function buildDefaultVisibleGroups() {
    var groups = (App.Config && App.Config.COLUMN_GROUPS) || fallbackGroups;
    var map = {};
    groups.forEach(function (g) {
      map[g.id] = Boolean(g.defaultVisible);
    });
    return map;
  }

  var state = {
    fileName: '',
    activeView: 'sheet', // 'sheet' | 'overview' | 'staff'
    model: null,         // Dados processados pelo App.DataModel
    selectedClientKey: null,

    sheetUI: {
      query: '',
      filter: 'all', // 'all' | 'worked' | 'notworked' | 'attention' | 'alerts'
      page: 1,
      visibleGroups: buildDefaultVisibleGroups()
    }
  };

  var listeners = [];

  App.State = {
    get: function () {
      return state;
    },

    subscribe: function (fn) {
      if (typeof fn === 'function') {
        listeners.push(fn);
      }
    },

    emit: function (reason) {
      listeners.forEach(function (fn) {
        fn(state, reason);
      });
    },

    setModel: function (fileName, model) {
      state.fileName = fileName;
      state.model = model;
      state.activeView = 'sheet';
      state.selectedClientKey = null;
      state.sheetUI.query = '';
      state.sheetUI.filter = 'all';
      state.sheetUI.page = 1;
      state.sheetUI.visibleGroups = buildDefaultVisibleGroups();
      App.State.emit('model-loaded');
    },

    reset: function () {
      state.fileName = '';
      state.model = null;
      state.selectedClientKey = null;
      state.activeView = 'sheet';
      state.sheetUI.query = '';
      state.sheetUI.filter = 'all';
      state.sheetUI.page = 1;
      state.sheetUI.visibleGroups = buildDefaultVisibleGroups();
      App.State.emit('reset');
    },

    setView: function (viewName) {
      if (!viewName || state.activeView === viewName) return;
      state.activeView = viewName;
      App.State.emit('view-changed');
    },

    updateSheetUI: function (patch) {
      if (!patch) return;
      Object.assign(state.sheetUI, patch);
      if (!Object.prototype.hasOwnProperty.call(patch, 'page')) {
        state.sheetUI.page = 1;
      }
      App.State.emit('sheet-ui-changed');
    },

    toggleColumnGroup: function (groupId, isVisible) {
      state.sheetUI.visibleGroups[groupId] = Boolean(isVisible);
      App.State.emit('sheet-ui-changed');
    },

    openClientDrawer: function (clientKey) {
      if (!clientKey) return;
      state.selectedClientKey = clientKey;
      App.State.emit('drawer-changed');
    },

    closeClientDrawer: function () {
      if (!state.selectedClientKey) return;
      state.selectedClientKey = null;
      App.State.emit('drawer-changed');
    }
  };
})();