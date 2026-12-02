#!/usr/bin/env node
// Emit dancer-only crops as JSON for a range of video times (for tools/sheet.py).
// node tools/frames.js <t0> <t1> <step>   (video seconds)
var path = require('path'), src = path.join(__dirname, '..', 'src');
var Scene = require(path.join(src, 'scene.js')), CONFIG = require(path.join(src, 'config.js'));
var a = process.argv.slice(2).map(Number), out = [];
var cols = 146, rows = 64, aspect = 0.78, scene = new Scene(cols, rows, aspect), L = scene.L;
var W = 26, H = 14, x0 = Math.round(L.coupleCol) - 13, y0 = Math.round(L.feetRow) - 10;
for (var vt = a[0]; vt <= a[1] + 1e-9; vt += a[2]) {
  var r = scene.render(vt - CONFIG.VIDEO_OFFSET, 0, { noSnow: true }), g = r.grid, z = scene.buf.z, cells = [];
  for (var y = y0; y < y0 + H; y++) for (var x = x0; x < x0 + W; x++) {
    var i = y * cols + x;
    if (z[i] > -1e8) cells.push([x - x0, y - y0, g.ch[i], g.fg[i]]);   // dancer cells only
  }
  out.push({ vt: +vt.toFixed(2), move: r.move, cells: cells });
}
process.stdout.write(JSON.stringify({ W: W, H: H, frames: out }));
