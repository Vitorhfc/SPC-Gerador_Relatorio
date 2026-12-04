(function () {
  'use strict';

  function boot() {
    App.UINavigation.init();
    App.UIUpload.init();
    App.UISheetView.init();
    App.UIClientDrawer.init();
    App.UIOverview.init();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();