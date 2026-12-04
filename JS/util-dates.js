(function () {
  'use strict';

  window.App = window.App || {};

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  App.Dates = {
    // Converte número de série do Excel (base 1899-12-30) para { iso, br, timestamp }
    fromExcelSerial: function (serial) {
      var num = Number(serial);
      if (!isFinite(num) || num < 20000 || num > 80000) return null;
      var utcDays = Math.floor(num - 25569);
      var utcValue = utcDays * 86400 * 1000;
      var d = new Date(utcValue);
      if (isNaN(d.getTime())) return null;

      var y = d.getUTCFullYear();
      var m = d.getUTCMonth() + 1;
      var day = d.getUTCDate();
      return {
        iso: y + '-' + pad2(m) + '-' + pad2(day),
        br: pad2(day) + '/' + pad2(m) + '/' + y,
        timestamp: Date.UTC(y, m - 1, day)
      };
    },

    // Interpreta célula de data (Date, serial numérico ou string DD/MM/AAAA / AAAA-MM-DD)
    parse: function (raw) {
      if (raw === null || raw === undefined || raw === '') return null;

      if (raw instanceof Date && !isNaN(raw.getTime())) {
        var y = raw.getUTCFullYear();
        var m = raw.getUTCMonth() + 1;
        var day = raw.getUTCDate();
        return {
          iso: y + '-' + pad2(m) + '-' + pad2(day),
          br: pad2(day) + '/' + pad2(m) + '/' + y,
          timestamp: Date.UTC(y, m - 1, day)
        };
      }

      if (typeof raw === 'number') {
        return App.Dates.fromExcelSerial(raw);
      }

      var s = String(raw).trim();
      if (/^\d{5}(\.\d+)?$/.test(s)) {
        return App.Dates.fromExcelSerial(parseFloat(s));
      }

      // DD/MM/AAAA ou DD-MM-AAAA
      var mBr = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
      if (mBr) {
        var d1 = parseInt(mBr[1], 10);
        var m1 = parseInt(mBr[2], 10);
        var y1 = parseInt(mBr[3], 10);
        if (y1 < 100) y1 += 2000;
        if (m1 >= 1 && m1 <= 12 && d1 >= 1 && d1 <= 31) {
          return {
            iso: y1 + '-' + pad2(m1) + '-' + pad2(d1),
            br: pad2(d1) + '/' + pad2(m1) + '/' + y1,
            timestamp: Date.UTC(y1, m1 - 1, d1)
          };
        }
      }

      // AAAA-MM-DD
      var mIso = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
      if (mIso) {
        var y2 = parseInt(mIso[1], 10);
        var m2 = parseInt(mIso[2], 10);
        var d2 = parseInt(mIso[3], 10);
        return {
          iso: y2 + '-' + pad2(m2) + '-' + pad2(d2),
          br: pad2(d2) + '/' + pad2(m2) + '/' + y2,
          timestamp: Date.UTC(y2, m2 - 1, d2)
        };
      }

      return null;
    },

    daysOverdue: function (dueDateObj, refDateObj) {
      if (!dueDateObj) return null;
      var refTs = refDateObj ? refDateObj.timestamp : Date.now();
      var diff = Math.floor((refTs - dueDateObj.timestamp) / 86400000);
      return diff > 0 ? diff : 0;
    }
  };
})();