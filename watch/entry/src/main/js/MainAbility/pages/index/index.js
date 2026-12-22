// Pomodoro: zamanlayıcı ekranı. Süreyi motor (common/engine.js) tutar; sayfa yalnızca gösterir.
// Saatin canvas'ı tekrarlı çizimde bellek sızdırdığı için halka hazır progress bileşenidir.
// Sola (ya da sağa) kaydırınca uygulama kapanır, yukarı ya da aşağı kaydırınca menü açılır.
// Süre kayıtlı olduğu için kapatınca kaybolmaz; yeniden açınca kaldığı yerden devam eder.
import app from '@system.app';
import device from '@system.device';
import engine from '../../common/engine.js';

export default {
  data: {
    preset: '',
    label: 'ODAK',
    time: '25:00',
    round: '',
    percent: 0,
    isWork: true,
    isShort: false,
    isLong: false,
    icon: '/common/icons/play.png',
    circ: false,
    rect: true,
    lastDegree: 0,
    crownSteps: 0
  },

  onInit: function () {
    engine.adopt(this.pomo);
    var self = this;
    // Yuvarlak ekranda (GT 6) büyük düzen. Simülatör şekli 'rect' bildirdiği için ölçüye de bakılır:
    // en ve boy eşit ve en az 440 px ise yuvarlak saat sayılır.
    device.getInfo({ success: function (d) {
      if (!d) return;
      var big = d.screenShape === 'circle' || (d.windowWidth === d.windowHeight && d.windowWidth >= 440);
      if (big) { self.circ = true; self.rect = false; }
    } });
    engine.load(function () { self.refresh(); });
  },

  onShow: function () {
    var self = this;
    // Döner taç (API 24+; eski cihazda bu işlev yoktur). Dinleyici sayfa değişince kendiliğinden silinir.
    if (typeof setMonitorForCrownEvents === 'function') {
      setMonitorForCrownEvents(function (e) { self.onCrown(e); });
    }
    engine.setListener(function () { self.refresh(); });
    this.refresh();
  },

  onHide: function () {
    engine.setListener(null);
  },

  onDestroy: function () {
    engine.setListener(null);
  },

  refresh: function () {
    var v = engine.view();
    this.preset = engine.presetName();
    this.label = v.label;
    this.time = v.time;
    this.round = 'Tur ' + v.round + ' / ' + v.every;
    this.percent = v.percent;
    this.isWork = v.mode === 'work';
    this.isShort = v.mode === 'short';
    this.isLong = v.mode === 'long';
    this.icon = v.running ? '/common/icons/pause.png' : '/common/icons/play.png';
  },

  // Birkaç taç olayında bir adım atılır; yön angularVelocity işaretinden, yoksa degree farkından alınır.
  onCrown: function (e) {
    if (!e) return;
    var dir = e.angularVelocity > 0 ? 1 : e.angularVelocity < 0 ? -1 : 0;
    if (!dir && typeof e.degree === 'number') {
      dir = e.degree > this.lastDegree ? 1 : e.degree < this.lastDegree ? -1 : 0;
    }
    if (typeof e.degree === 'number') this.lastDegree = e.degree;
    this.crownSteps += dir;
    if (this.crownSteps >= 3 || this.crownSteps <= -3) {
      var step = this.crownSteps > 0 ? 1 : -1;
      this.crownSteps = 0;
      if (engine.crown(step)) { engine.haptic(); this.refresh(); }
    }
  },

  toggle: function () { engine.haptic(); engine.toggle(); this.refresh(); },
  reset: function () { engine.haptic(); engine.reset(); this.refresh(); },
  skip: function () { engine.haptic(); engine.skip(); this.refresh(); },

  onSwipe: function (e) {
    if (!e) return;
    if (e.direction === 'left' || e.direction === 'right') app.terminate();
    else if (e.direction === 'up' || e.direction === 'down') this.openMenu();
  },

  openMenu: function () {
    engine.go('pages/menu/index');
  }
};
