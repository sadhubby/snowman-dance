// Vertical-motion periodicity of the dancers (rise & fall) from raw gray 64x36 frames at 25 fps.
// Usage: ffmpeg -ss A -t B -i input/dance.mp4 -vf scale=64:36,format=gray -f rawvideo - | node tools/motion.js
const chunks = []; process.stdin.on('data', c => chunks.push(c));
process.stdin.on('end', () => {
  const b = Buffer.concat(chunks), N = 64 * 36, F = Math.floor(b.length / N), fps = 25;
  const d = [];
  for (let f = 1; f < F; f++) { let s = 0; for (let i = 0; i < N; i++) s += Math.abs(b[f*N+i] - b[(f-1)*N+i]); d.push(s); }
  const m = d.reduce((a, c) => a + c, 0) / d.length; const e = d.map(v => v - m);
  const res = [];
  for (let bpm = 40; bpm <= 220; bpm += 1) {
    const lag = 60 / bpm * fps; let s = 0, n = 0;
    for (let i = 0; i + lag + 1 < e.length; i++) { const l = Math.floor(lag), fr = lag - l; s += e[i] * (e[i+l]*(1-fr) + e[i+l+1]*fr); n++; }
    res.push([bpm, s / n]);
  }
  res.sort((a, c) => c[1] - a[1]);
  console.log(res.slice(0, 10).map(r => r[0] + ':' + r[1].toFixed(0)).join('  '));
});
