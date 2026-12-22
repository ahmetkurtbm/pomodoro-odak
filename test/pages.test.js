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

// Döner taçla liste kaydırma (istatistik ve ayarlar): common/crown.js
function loadCrown() {
  const fs = require('fs');
  const path = require('path');
  const vm = require('vm');
  const file = path.join(__dirname, '..', 'watch', 'entry', 'src', 'main', 'js', 'MainAbility', 'common', 'crown.js');
  const src = fs.readFileSync(file, 'utf8').replace('export default', 'var crown =') + '\nmodule.exports = crown;';
  return (ctx) => { ctx.module = { exports: {} }; vm.runInNewContext(src, ctx); return ctx.module.exports; };
}

function fakeList() {
  const list = { calls: [], focus: null };
  list.scrollTo = (o) => list.calls.push(o.index);
  list.rotation = (o) => { list.focus = o.focus; };
  return list;
}

test('taç listeyi satır satır kaydırır ve kendi taç odağını kapatır', () => {
  const list = fakeList();
  let handler = null;
  const crown = loadCrown()({ setMonitorForCrownEvents: (h) => { handler = h; } });
  const page = { $element: (id) => (id === 'lst' ? list : null) };
  assert.equal(crown.bind(page, 'lst', 4), true);
  assert.equal(list.focus, false);

  const ev = (v) => handler({ angularVelocity: v, degree: 0, timestamp: 0 });
  ev(5); assert.deepEqual(list.calls, []);          // tek olay yetmez
  ev(5); assert.deepEqual(list.calls, [1]);
  ev(5); ev(5); ev(5); ev(5); ev(5); ev(5);
  assert.deepEqual(list.calls, [1, 2, 3]);          // son satırda durur
  ev(-5); ev(-5);
  assert.deepEqual(list.calls, [1, 2, 3, 2]);
  for (let i = 0; i < 20; i++) ev(-5);
  assert.equal(list.calls[list.calls.length - 1], 0); // başta durur
  assert.ok(list.calls.every((i) => i >= 0 && i <= 3));
});

test('taç yönü angularVelocity yoksa degree farkından alınır', () => {
  const list = fakeList();
  let handler = null;
  const crown = loadCrown()({ setMonitorForCrownEvents: (h) => { handler = h; } });
  crown.bind({ $element: () => list }, 'lst', 5);
  handler({ degree: 10 }); handler({ degree: 20 });
  assert.deepEqual(list.calls, [1]);
  handler({ degree: 15 }); handler({ degree: 5 });
  assert.deepEqual(list.calls, [1, 0]);
});

test('taç desteklenmiyorsa bağlama false döner ve hata vermez', () => {
  const crown = loadCrown()({});
  assert.equal(crown.bind({ $element: () => fakeList() }, 'lst', 3), false);
  const crown2 = loadCrown()({ setMonitorForCrownEvents: () => {} });
  assert.equal(crown2.bind({ $element: () => null }, 'lst', 3), false);
});
