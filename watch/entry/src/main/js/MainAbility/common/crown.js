// Döner taçla uzun listeleri satır satır kaydırır (istatistik, ayarlar).
// Taç olayı genel dinleyiciyle (API 24+) alınır ve list.scrollTo({ index }) ile satıra atlanır.
// Listenin kendi taç odağı kapatılır; böylece aynı dönüş iki kez kaydırmaz. Dinleyici sayfa
// değişince kendiliğinden silinir, bu yüzden sayfanın onShow işlevinde çağrılmalıdır.
export default {
  // page: sayfa nesnesi, id: <list id="...">, count: list-item sayısı
  // dönüş: taç desteklenmiyorsa false (liste kendi varsayılan davranışında kalır)
  bind: function (page, id, count) {
    var list = page.$element ? page.$element(id) : null;
    if (typeof setMonitorForCrownEvents !== 'function' || !list) return false;
    try { if (typeof list.rotation === 'function') list.rotation({ focus: false }); } catch (err) { /* eski sürüm */ }

    var index = 0, steps = 0, lastDegree = 0;
    setMonitorForCrownEvents(function (e) {
      if (!e) return;
      // yön angularVelocity işaretinden, yoksa degree farkından alınır
      var dir = e.angularVelocity > 0 ? 1 : e.angularVelocity < 0 ? -1 : 0;
      if (!dir && typeof e.degree === 'number') {
        dir = e.degree > lastDegree ? 1 : e.degree < lastDegree ? -1 : 0;
      }
      if (typeof e.degree === 'number') lastDegree = e.degree;
      steps += dir;
      if (steps < 2 && steps > -2) return;   // birkaç olayda bir satır
      var next = index + (steps > 0 ? 1 : -1);
      steps = 0;
      if (next < 0) next = 0;
      if (next > count - 1) next = count - 1;
      if (next === index) return;
      index = next;
      list.scrollTo({ index: index });
    });
    return true;
  }
};
