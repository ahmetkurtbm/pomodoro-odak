// DevEco'nun lite wearable simülatörünü (Simulator.exe) komut satırından sürer: ekran görüntüsü alır,
// dokunma ve döner taç gönderir. Yuvarlak ve kare ekranı, sayfa geçişlerini gerçek saat olmadan sınar.
//
// Önce release derlemesi gerekir (loader_out_lite çıktısını kullanır):
//   hvigorw assembleApp -p product=release -p buildMode=release
// Sonra: node tools/simulator/sim.js <şekil> <genişlik> <yükseklik> <sayfa> <çıktı.jpg>
//   örn: node tools/simulator/sim.js circle 466 466 pages/menu/index menu.jpg
// Senaryo yazmak için run() dışa aktarılır; adımlar: { wait, cmd, x, y, args, shot }.
// Bilinen komutlar: MousePress / MouseRelease (x, y), CrownRotate (args: { rotate }).
//
// Notlar (DevEco 6.1 simülatöründen): metin çizimi için çalışma klasörü Simulator.exe'nin bin klasörü
// olmalıdır (yazı tipi yolu oradan çözülür). -hs 49152-524288 arası olmalıdır. Kare akışı
// yalnızca "dynamic" kipinde değişiklikleri gönderir. Simülatörde saklama kalıcı değildir,
// taç olayı değerleri sıfır gelir; ikisini gerçek saatte denemek gerekir.

const net = require('net');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const HOME = process.env.DEVECO_HOME || 'C:/Program Files/Huawei/DevEco Studio';
const BIN = HOME + '/sdk/default/hms/previewer/liteWearable/bin';
const JS = path.resolve(__dirname, '../../watch/entry/build/release/intermediates/loader_out_lite/default/js/MainAbility');

function run(opts, steps) {
  const port = String(opts.port || 9700);
  const name = 'sim' + port;
  const w = String(opts.w || 466), h = String(opts.h || 466);
  return new Promise((resolve) => {
    let sock = null, last = null, sim = null;
    const shots = [];
    const srv = net.createServer((s) => { sock = s; s.on('data', () => {}); });
    srv.listen('\\\\.\\pipe\\' + name + '_commandPipe', () => {
      sim = spawn(BIN + '/Simulator.exe', ['-j', JS, '-n', 'sim', '-device', 'liteWearable',
        '-shape', opts.shape || 'circle', '-or', w, h, '-cr', w, h, '-s', name, '-lws', port,
        '-hs', '262144', '-sm', 'dynamic', '-url', opts.url || 'pages/index/index'],
        { cwd: BIN, stdio: 'ignore' });
      setTimeout(() => {
        const ws = new WebSocket('ws://127.0.0.1:' + port);
        ws.binaryType = 'arraybuffer';
        ws.onmessage = (e) => {
          if (typeof e.data === 'string') return;
          const b = Buffer.from(e.data);
          const i = b.indexOf(Buffer.from([0xff, 0xd8, 0xff])); // 40 baytlık başlıktan sonra JPEG gelir
          if (i >= 0) last = b.slice(i);
        };
        (async () => {
          for (const st of steps) {
            if (st.wait) await new Promise((r) => setTimeout(r, st.wait));
            if (st.cmd) {
              const args = Object.assign(st.x !== undefined ? { x: st.x, y: st.y } : {}, st.args || {});
              sock.write(JSON.stringify({ version: '1.0.1', command: st.cmd, type: 'action', args }) + '\0');
            }
            if (st.shot && last) { fs.writeFileSync(st.shot, last); shots.push(st.shot); }
          }
          try { sim.kill(); } catch (e) { /* kapandıysa geç */ }
          srv.close();
          resolve(shots);
        })();
      }, 2500);
    });
  });
}

exports.run = run;

if (require.main === module) {
  const [shape, w, h, url, out] = process.argv.slice(2);
  if (!out) { console.log('kullanım: node sim.js <circle|rect> <genişlik> <yükseklik> <sayfa> <çıktı.jpg>'); process.exit(1); }
  run({ shape, w, h, url }, [{ wait: 1500, shot: out }]).then((s) => { console.log(s.join('\n') || 'kare alınamadı'); process.exit(0); });
}
