// Tempo estimate: spectral-flux-ish onset envelope + autocorrelation.
// Usage: ffmpeg -i assets/snowman.mp3 -ac 1 -ar 11025 -f f32le - | node tools/tempo.js
const chunks = [];
process.stdin.on('data', c => chunks.push(c));
process.stdin.on('end', () => {
  const buf = Buffer.concat(chunks);
  const x = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
  const SR = 11025, HOP = 256, WIN = 1024;
  const fps = SR / HOP;
  // band energies (crude: frame energy in low / full via first difference filter)
  const env = [];
  let prevLo = 0, prevHi = 0;
  for (let i = 0; i + WIN < x.length; i += HOP) {
    let lo = 0, hi = 0, lp = 0;
    for (let j = 0; j < WIN; j++) {
      const s = x[i + j];
      lp = lp + 0.1 * (s - lp);
      lo += lp * lp; hi += (s - lp) * (s - lp);
    }
    lo = Math.log(1e-9 + lo); hi = Math.log(1e-9 + hi);
    env.push(Math.max(0, lo - prevLo) + Math.max(0, hi - prevHi));
    prevLo = lo; prevHi = hi;
  }
  // skip quiet intro (first 3 s), subtract local mean
  const start = Math.round(3 * fps);
  const e = env.slice(start);
  const m = e.reduce((a, b) => a + b, 0) / e.length;
  for (let i = 0; i < e.length; i++) e[i] = Math.max(0, e[i] - m);
  const res = [];
  for (let bpm = 50; bpm <= 200; bpm += 0.5) {
    const lag = 60 / bpm * fps;
    let s = 0;
    for (let i = 0; i + lag + 1 < e.length; i++) {
      const l0 = Math.floor(lag), f = lag - l0;
      s += e[i] * (e[i + l0] * (1 - f) + e[i + l0 + 1] * f);
    }
    res.push([bpm, s / (e.length - lag)]);
  }
  res.sort((a, b) => b[1] - a[1]);
  console.log('top tempos:', res.slice(0, 12).map(r => r[0] + ' (' + r[1].toFixed(4) + ')').join(', '));
  const get = b => (res.find(r => Math.abs(r[0] - b) < 0.26) || [b, 0])[1].toFixed(4);
  for (const b of [70, 105, 140, 210 / 2, 52.5, 35 * 3]) console.log('bpm', b, get(b));
});
