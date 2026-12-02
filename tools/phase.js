// Fold the onset envelope at the bar period (3 beats @105 BPM) to find the downbeat offset.
const chunks = []; process.stdin.on('data', c => chunks.push(c));
process.stdin.on('end', () => {
  const buf = Buffer.concat(chunks), x = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
  const SR = 11025, HOP = 128, fps = SR / HOP; const env = []; let prev = 0;
  for (let i = 0; i + 512 < x.length; i += HOP) { let s = 0; for (let j = 0; j < 512; j++) s += x[i+j]*x[i+j]; s = Math.log(1e-9+s); env.push(Math.max(0, s - prev)); prev = s; }
  const bar = 60 / 105 * 3, bins = 48, h = new Array(bins).fill(0);
  for (let i = Math.round(3 * fps); i < env.length; i++) h[Math.floor(((i / fps) % bar) / bar * bins)] += env[i];
  const mx = Math.max(...h);
  h.forEach((v, k) => console.log((k / bins * bar).toFixed(3).padStart(6), '#'.repeat(Math.round(v / mx * 50))));
});
