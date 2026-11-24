// Ana menü. Üstte çalışan zamanlayıcının durumu canlı görünür.
import engine from '../../common/engine.js';

export default {
  data: {
    status: ''
  },

  onInit: function () {
    engine.adopt(this.pomo);
    var self = this;
    engine.load(function () { self.refresh(); });
  },

  onShow: function () {
    var self = this;
    engine.setListener(function () { self.refresh(); });
    this.refresh();
  },

  onHide: function () { engine.setListener(null); },
  onDestroy: function () { engine.setListener(null); },

  refresh: function () {
    var v = engine.view();
    this.status = v.label + ' ' + v.time + (v.running ? '' : ' · durdu');
  },

  openTimer: function () { engine.go('pages/index/index'); },
  openStats: function () { engine.go('pages/istatistik/index'); },
  openSettings: function () { engine.go('pages/ayarlar/index'); },
  openBreak: function () { engine.go('pages/mola/index'); },

  // soldan sağa kaydırınca geri
  onSwipe: function (e) {
    if (!e) return;
    if (e.direction === 'right') this.openTimer();
  }
};
