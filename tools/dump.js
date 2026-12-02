#!/usr/bin/env node
// Render any moment of the scene as text in the terminal.
//   node tools/dump.js --t 63            (VIDEO time, as in ref/v_0063.jpg -> the first dip)
//   node tools/dump.js --dance 59        (dance time = video time - 4)
//   node tools/dump.js --pose DIP_1      (a named keyframe)
//   options: --cols 190 --rows 64 --aspect 0.5 --color --couple (crop to the dancers) --nosnow
var path = require('path');
var src = path.join(__dirname, '..', 'src');
var CONFIG = require(path.join(src, 'config.js'));
var Scene = require(path.join(src, 'scene.js'));
var Dance = require(path.join(src, 'dance.js'));

var args = {}, av = process.argv.slice(2);
for (var i = 0; i < av.length; i++) {
  if (av[i].slice(0, 2) !== '--') continue;
  var k = av[i].slice(2), v = av[i + 1];
  if (v === undefined || v.slice(0, 2) === '--') args[k] = true; else { args[k] = v; i++; }
}
var cols = +(args.cols || 190), rows = +(args.rows || CONFIG.ROWS), aspect = +(args.aspect || 0.5);
if (args.couple && args.color) delete args.color; // cropping works on plain text
var vt = args.t !== undefined ? args.t : args.vt;
var t = args.dance !== undefined ? +args.dance : vt !== undefined ? +vt - CONFIG.VIDEO_OFFSET : 0;
if (args.pose) {
  var key = Dance.keys.filter(function (k) { return k.id === args.pose; })[0];
  if (!key) { console.error('unknown pose ' + args.pose + '. Known: ' + Dance.keys.filter(function (k) { return k.id; }).map(function (k) { return k.id; }).join(', ')); process.exit(1); }
  t = key.t;
}
var scene = new Scene(cols, rows, aspect);
var r = scene.render(t, t, { noSnow: !!args.nosnow || !!args.couple });
var g = r.grid;
var text = args.color ? g.toAnsi() : g.toText();
if (args.couple) {
  var lines = text.split('\n'), b = r.box, pad = 3;
  text = lines.slice(Math.max(0, b.y0 - pad), b.y1 + 2).map(function (l) { return l.slice(Math.max(0, b.x0 - pad * 2), b.x1 + pad * 2); }).join('\n');
}
console.log(text);
console.log('t=' + t.toFixed(2) + ' video=' + (t + CONFIG.VIDEO_OFFSET).toFixed(2) + ' move=' + r.move + ' grid=' + cols + 'x' + rows);
