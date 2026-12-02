#!/usr/bin/env node
// Strongest musical accents in the loop clip, as bar.beat on the 105 BPM grid.
// ffmpeg -v error -i assets/snowman.mp3 -ac 1 -ar 11025 -f f32le - | node tools/accents.js [n]
var CONFIG = require('../src/config.js');
var chunks = []; process.stdin.on('data', function (c) { chunks.push(c); });
process.stdin.on('end', function () {
  var buf = Buffer.concat(chunks), x = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
  var SR = 11025, HOP = 128, fps = SR / HOP, env = [], prev = 0;
  for (var i = 0; i + 512 < x.length; i += HOP) {
    var s = 0; for (var j = 0; j < 512; j++) s += x[i + j] * x[i + j];
    s = Math.log(1e-9 + s); env.push(Math.max(0, s - prev)); prev = s;
  }
  var beat = 60 / CONFIG.BPM, nb = Math.round(CONFIG.T_LOOP / beat), rows = [];
  // accent strength per beat = max onset within +-60 ms of the beat time
  for (var b = 0; b < nb; b++) {
    var t = CONFIG.BEAT_PHASE + b * beat, m = 0, at = t;
    for (var f = Math.floor((t - 0.06) * fps); f <= (t + 0.06) * fps; f++) if (env[f] > m) { m = env[f]; at = f / fps; }
    rows.push({ b: b, bar: Math.floor(b / 3) + 1, beat: b % 3 + 1, t: t, vt: t + 4, s: m, dt: at - t });
  }
  var mean = rows.reduce(function (a, r) { return a + r.s; }, 0) / rows.length;
  var n = +(process.argv[2] || 40);
  var top = rows.slice().sort(function (a, c) { return c.s - a.s; }).slice(0, n).sort(function (a, c) { return a.b - c.b; });
  console.log('bar.beat  video   strength  (onset offset from grid)');
  top.forEach(function (r) {
    console.log((r.bar + '.' + r.beat).padStart(7), r.vt.toFixed(2).padStart(7), (r.s / mean).toFixed(2).padStart(8), (r.dt * 1000).toFixed(0).padStart(6) + ' ms');
  });
  var onGrid = rows.filter(function (r) { return Math.abs(r.dt) < 0.03; }).length;
  console.log('beats whose strongest nearby onset is within 30 ms of the grid: ' + onGrid + '/' + rows.length);
  var avg = rows.filter(function (r) { return r.s > mean; }).reduce(function (a, r) { return a + r.dt; }, 0) / rows.filter(function (r) { return r.s > mean; }).length;
  console.log('mean offset of above-average beats: ' + (avg * 1000).toFixed(0) + ' ms (suggests BEAT_PHASE ' + (CONFIG.BEAT_PHASE + avg).toFixed(3) + ')');
});
