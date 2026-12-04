(function () {
  'use strict';

  window.App = window.App || {};

  function sheetToMatrix(sheet) {
    if (!sheet) return [];
    return window.XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: '',
      raw: true
    });
  }

  function findSheetByPatterns(workbook, patterns) {
    var names = workbook.SheetNames || [];
    for (var i = 0; i < names.length; i++) {
      var norm = App.Text.normalizeKey(names[i]);
      for (var p = 0; p < patterns.length; p++) {
        if (norm.indexOf(patterns[p]) !== -1) {
          return { name: names[i], matrix: sheetToMatrix(workbook.Sheets[names[i]]) };
        }
      }
    }
    return null;
  }

  function looksLikeMainSheet(matrix) {
    if (!matrix || matrix.length < 2) return false;
    var headerRow = matrix[0].map(function (c) { return App.Text.normalizeKey(c); }).join(' ');
    return (
      headerRow.indexOf('CODIGO CLIENTE') !== -1 ||
      headerRow.indexOf('NOMESOCIAL') !== -1 ||
      headerRow.indexOf('TITULO') !== -1
    );
  }

  App.XlsxReader = {
    readFile: function (file) {
      return new Promise(function (resolve, reject) {
        if (!window.XLSX) {
          reject(new Error('A biblioteca de leitura de planilhas (SheetJS) não foi carregada.'));
          return;
        }

        var reader = new FileReader();
        reader.onerror = function () {
          reject(new Error('Não foi possível ler o arquivo selecionado.'));
        };

        reader.onload = function (evt) {
          try {
            var data = new Uint8Array(evt.target.result);
            var workbook = window.XLSX.read(data, { type: 'array', cellDates: false });
            resolve(workbook);
          } catch (err) {
            reject(new Error('Arquivo inválido ou corrompido: ' + err.message));
          }
        };

        reader.readAsArrayBuffer(file);
      });
    },

    extractSheets: function (workbook) {
      var names = workbook.SheetNames || [];
      if (!names.length) {
        throw new Error('A planilha não contém nenhuma aba.');
      }

      var auxSheet = findSheetByPatterns(workbook, ['AUX']);
      var attentionSheet = findSheetByPatterns(workbook, ['ATENCAO', 'SOLICITADOS']);

      var mainSheet = null;
      for (var i = 0; i < names.length; i++) {
        if (auxSheet && names[i] === auxSheet.name) continue;
        if (attentionSheet && names[i] === attentionSheet.name) continue;
        var mat = sheetToMatrix(workbook.Sheets[names[i]]);
        if (looksLikeMainSheet(mat)) {
          mainSheet = { name: names[i], matrix: mat };
          break;
        }
      }

      // Fallback: pega a primeira aba que não seja AUX nem Atenção
      if (!mainSheet) {
        for (var j = 0; j < names.length; j++) {
          if (auxSheet && names[j] === auxSheet.name) continue;
          if (attentionSheet && names[j] === attentionSheet.name) continue;
          mainSheet = { name: names[j], matrix: sheetToMatrix(workbook.Sheets[names[j]]) };
          break;
        }
      }

      if (!mainSheet || mainSheet.matrix.length < 2) {
        throw new Error('Não foi encontrada uma base principal válida com dados.');
      }

      return {
        main: mainSheet,
        attention: attentionSheet,
        aux: auxSheet
      };
    }
  };
})();