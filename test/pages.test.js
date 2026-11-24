// Sayfa geçişi, döner taç ve halka yüzdesi. Derleyici her sayfayı ayrı paket yaptığı için motorun
// değişkenleri sayfa değişince sıfırlanır; durum router parametresiyle taşınır.
const test = require('node:test');
const assert = require('node:assert/strict');
const { watch, MIN, morning } = require('./harness');

test('menüye gidip dönünce sayaç durmaz: durum router parametresiyle taşınır', () => {
  const clock = { now: morning() };
  const a = watch(clock, {});
  a.engine.toggle();
  a.advance(3 * MIN);
  a.engine.go('pages/menu/index');
  assert.equal(a.log.nav.length, 1);
  assert.equal(a.log.nav[0].uri, 'pages/menu/index');
  const pomo = a.log.nav[0].params.pomo;
  assert.equal(typeof pomo, 'string');

  // yeni sayfa: boş disk (kayıt henüz yetişmemiş gibi), yalnızca parametre var
  clock.now += 4000;
  const b = watch(clock, {}, { pomo });
  const v = b.engine.view();
  assert.equal(v.running, true);
  assert.equal(v.time, '21:56');

  // yeni sayfanın sayacı işlemeye devam eder ve tur bitince sonraki aşamaya geçer
  b.advance(22 * MIN);
  assert.equal(b.engine.view().mode, 'short');
  assert.equal(b.engine.view().running, false);
});

test('duraklatılmış sayaç ve istatistikler de sayfa geçişinde korunur', () => {
  const clock = { now: morning() };
  const a = watch(clock, {});
  a.engine.toggle();
  a.advance(25 * MIN);                     // bir tur bitti, istatistiğe yazıldı
  a.engine.toggle();
  a.advance(2 * MIN);
  a.engine.toggle();                       // duraklat
  a.engine.go('pages/istatistik/index');
  const b = watch(clock, {}, { pomo: a.log.nav[0].params.pomo });
  assert.equal(b.engine.view().running, false);
  assert.equal(b.engine.view().mode, 'short');
  assert.equal(b.engine.week()[6].count, 1);
});

test('taç duraklatılmış aşamanın süresini değiştirir, çalışırken yok sayılır', () => {
  const clock = { now: morning() };
  const { engine } = watch(clock, {});
  assert.equal(engine.crown(1), true);
  assert.equal(engine.view().time, '26:00');
  assert.equal(engine.presetName(), 'Özel');
  assert.equal(engine.crown(-1), true);
  assert.equal(engine.view().time, '25:00');
  engine.toggle();
  assert.equal(engine.crown(1), false);
  assert.equal(engine.view().time, '25:00');
});

test('taç sınırlarda durur', () => {
  const clock = { now: morning() };
  const { engine } = watch(clock, {});
  for (let i = 0; i < 100; i++) engine.crown(-1);
  assert.equal(engine.view().time, '05:00');
  assert.equal(engine.crown(-1), false);
});

test('halka yüzdesi ekrandaki süreyle uyumludur ve geriye gitmez', () => {
  const clock = { now: morning() };
  const { engine, advance } = watch(clock, {});
  engine.toggle();
  let prev = -1;
  for (let s = 0; s < 25 * 60; s += 7) {
    const v = engine.view();
    const parts = v.time.split(':');
    const secs = parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
    assert.equal(v.percent, Math.round((1 - secs / 1500) * 100), v.time);
    assert.ok(v.percent >= prev);
    prev = v.percent;
    advance(7000);
  }
});
