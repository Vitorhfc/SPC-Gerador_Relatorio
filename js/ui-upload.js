(function () {
  'use strict';

  window.App = window.App || {};

  var qs = App.DOM.qs;
  var qsa = App.DOM.qsa;

  function nextFrame() {
    return new Promise(function (resolve) {
      requestAnimationFrame(function () {
        setTimeout(resolve, 25);
      });
    });
  }

  function setBusy(isBusy) {
    var dropzone = qs('#dropzone');
    var idle = qs('#dropzone-idle');
    var steps = qs('#upload-steps');
    var errorBox = qs('#upload-error');

    if (dropzone) dropzone.classList.toggle('is-busy', isBusy);
    if (idle) idle.hidden = isBusy;
    if (steps) steps.hidden = !isBusy;
    if (isBusy && errorBox) errorBox.hidden = true;
  }

  function markStep(stepName) {
    var items = qsa('#upload-steps li');
    var reached = false;
    items.forEach(function (li) {
      var s = li.dataset.step;
      if (s === stepName) {
        li.className = 'is-active';
        reached = true;
      } else if (!reached) {
        li.className = 'is-done';
      } else {
        li.className = '';
      }
    });
  }

  function showError(message) {
    setBusy(false);
    var errorBox = qs('#upload-error');
    if (!errorBox) return;
    App.DOM.clear(errorBox);
    errorBox.appendChild(App.DOM.el('strong', { text: 'Não foi possível processar a planilha' }));
    errorBox.appendChild(document.createTextNode(message));
    errorBox.hidden = false;
  }

  function processFile(file) {
    if (!file) return;
    if (!/\.(xlsx|xlsm|xls)$/i.test(file.name)) {
      showError('Selecione um arquivo Excel válido (.xlsx, .xlsm ou .xls).');
      return;
    }

    setBusy(true);
    markStep('read');

    nextFrame()
      .then(function () {
        return App.XlsxReader.readFile(file);
      })
      .then(function (workbook) {
        markStep('detect');
        return nextFrame().then(function () {
          return App.XlsxReader.extractSheets(workbook);
        });
      })
      .then(function (sheets) {
        markStep('decompose');
        return nextFrame().then(function () {
          return sheets;
        });
      })
      .then(function (sheets) {
        markStep('group');
        return nextFrame().then(function () {
          return App.DataModel.buildFromSheets(sheets);
        });
      })
      .then(function (model) {
        setBusy(false);
        App.State.setModel(file.name, model);
      })
      .catch(function (err) {
        showError(err.message || 'Erro inesperado durante a leitura.');
      });
  }

  App.UIUpload = {
    init: function () {
      var input = qs('#file-input');
      var dropzone = qs('#dropzone');

      if (input) {
        input.addEventListener('change', function (e) {
          var file = e.target.files && e.target.files[0];
          processFile(file);
          input.value = '';
        });
      }

      if (dropzone) {
        ['dragenter', 'dragover'].forEach(function (evtName) {
          dropzone.addEventListener(evtName, function (e) {
            e.preventDefault();
            e.stopPropagation();
            dropzone.classList.add('is-dragover');
          });
        });

        ['dragleave', 'drop'].forEach(function (evtName) {
          dropzone.addEventListener(evtName, function (e) {
            e.preventDefault();
            e.stopPropagation();
            dropzone.classList.remove('is-dragover');
          });
        });

        dropzone.addEventListener('drop', function (e) {
          var files = e.dataTransfer && e.dataTransfer.files;
          if (files && files.length) {
            processFile(files[0]);
          }
        });
      }
    }
  };
})();