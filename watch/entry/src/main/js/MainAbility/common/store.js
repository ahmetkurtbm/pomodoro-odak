// Kalıcı kayıt (@system.storage). Değerler düz metin tutulur; JSON yerine
// virgüllü listeler kullanılır, saatin JavaScript motoru küçük tutulmuştur.
import storage from '@system.storage';

function get(key, def, cb) {
  try {
    storage.get({
      key: key,
      default: def,
      success: function (v) { cb(v === undefined || v === null || v === '' ? def : '' + v); },
      fail: function () { cb(def); }
    });
  } catch (e) {
    cb(def);
  }
}

// Yazma eşzamansızdır. Sayfa değiştirirken yazma bitmeden yeni sayfa okursa eski durumu görür
// ve sayaç durmuş gibi görünür; bu yüzden bekleyen yazmalar sayılır, flush bitince haber verir.
var pending = 0, flushWaiting = [];

function settle() {
  pending -= 1;
  if (pending <= 0) {
    pending = 0;
    var list = flushWaiting; flushWaiting = [];
    for (var i = 0; i < list.length; i++) list[i]();
  }
}

function set(key, value) {
  pending += 1;
  try {
    storage.set({
      key: key,
      value: '' + value,
      success: settle,
      fail: settle
    });
  } catch (e) { settle(); /* kayıt olmazsa uygulama yine çalışır */ }
}

// bekleyen yazmalar bitince cb çağrılır (yoksa hemen); en geç 600 ms sonra yine çağrılır
function flush(cb) {
  if (pending === 0) { cb(); return; }
  var done = false;
  function once() { if (!done) { done = true; cb(); } }
  flushWaiting.push(once);
  setTimeout(once, 600);
}

// "25,5,15" -> [25, 5, 15]
function numbers(text) {
  var parts = ('' + text).split(','), out = [], i;
  for (i = 0; i < parts.length; i++) out.push(parseFloat(parts[i]) || 0);
  return out;
}

export default { get: get, set: set, flush: flush, numbers: numbers };
