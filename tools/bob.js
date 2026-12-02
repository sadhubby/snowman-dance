// Rise & fall: vertical centroid of red sweater pixels per frame, then autocorrelation.
const W = 160, H = 90, fps = 25;
const chunks = []; process.stdin.on('data', c => chunks.push(c));
process.stdin.on('end', () => {
  const b = Buffer.concat(chunks), N = W * H * 3, F = Math.floor(b.length / N);
  const ys = [];
  for (let f = 0; f < F; f++) {
    let sy = 0, n = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = f * N + (y * W + x) * 3, r = b[i], g = b[i+1], bl = b[i+2];
      if (r > 140 && g < 80 && bl < 80) { sy += y; n++; }
    }
    ys.push(n ? sy / n : NaN);
  }
  // detrend with 1 s moving average
  const e = ys.map((v, i) => { let s = 0, n = 0; for (let k = -12; k <= 12; k++) { const w = ys[i+k]; if (w === w && w !== undefined) { s += w; n++; } } return v - s / n; });
  const res = [];
  for (let bpm = 20; bpm <= 220; bpm += 1) {
    const lag = 60 / bpm * fps; let s = 0, n = 0;
    for (let i = 0; i + lag + 1 < e.length; i++) { const l = Math.floor(lag); const v = e[i] * e[i+l]; if (v === v) { s += v; n++; } }
    res.push([bpm, s / n]);
  }
  res.sort((a, c) => c[1] - a[1]);
  console.log(res.slice(0, 8).map(r => r[0] + ':' + r[1].toFixed(3)).join('  '));
});
