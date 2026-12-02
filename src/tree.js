// Procedural ASCII Christmas tree: 5 tiers, garland, ornaments, twinkling lights, star, trunk.
if (typeof require !== 'undefined' && typeof module !== 'undefined') {
  var U = require('./util.js'); var CONFIG = require('./config.js');
}

var Tree = {
  build: function (L, prof) {
    var P = CONFIG.PALETTE, rng = U.mulberry32(CONFIG.SEED);
    var cx = Math.round(L.treeCol), cells = [];
    var starTop = Math.round(L.treeTopRow);
    var base = Math.round(L.treeBaseRow) - 1;           // last trunk row
    // 3-4 trunk rows show above the snow; the rest of the trunk stands in it down to `base`
    var visible = L.s < 0.6 ? 2 : 3;
    var surface = prof ? Math.floor(prof[cx]) : base - 1;
    var top = starTop + 3, bottom = Math.min(base - 3, surface - visible - 1); // foliage rows
    var F = bottom - top + 1, Rb = L.treeW / 2;
    function add(x, y, ch, type, color, extra) {
      var c = { x: x, y: y, ch: ch, type: type, color: color, phase: rng() * 6.283, group: Math.floor(rng() * 3) };
      if (extra) for (var k in extra) c[k] = extra[k];
      cells.push(c);
      return c;
    }
    // Star (3 rows)
    ['\\|/', '-*-', '/|\\'].forEach(function (s, r) {
      for (var k = 0; k < 3; k++) add(cx - 1 + k, starTop + r, s[k], k === 1 && r === 1 ? 'starCore' : 'star', P.star_);
    });
    // Tiers
    var tiers = [];
    for (var i = 0; i < 5; i++) {
      var y1 = top + F * (i + 1) / 5 - 1;
      var y0 = i === 0 ? top : top + F * i / 5 - F / 5 * 0.4;
      var rB = Rb * (0.3 + 0.7 * (i + 1) / 5);
      tiers.push({ y0: y0, y1: y1, rT: i === 0 ? 0.6 : rB * 0.4, rB: rB });
    }
    var garlandSpacing = Math.max(5, F / 4.2), garlandSlope = 0.2 * (L.aspect / 0.6);
    var fill = '*^&%#';
    for (var y = top; y <= bottom; y++) {
      var r = 0, tv = 0;
      for (i = 0; i < 5; i++) {
        var T = tiers[i];
        if (y >= T.y0 - 0.01 && y <= T.y1 + 0.99) {
          var v = U.clamp((y - T.y0) / Math.max(1, T.y1 - T.y0), 0, 1), rr = U.lerp(T.rT, T.rB, v);
          if (rr >= r) { r = rr; tv = v; }
        }
      }
      var jl = Math.round(r + (rng() - 0.5) * 1.3), jr = Math.round(r + (rng() - 0.5) * 1.3);
      jl = Math.max(0, jl); jr = Math.max(0, jr);
      for (var x = cx - jl; x <= cx + jr; x++) {
        var gx = (x - cx) / Math.max(1, r);
        if (x === cx - jl && jl > 0) { add(x, y, '/', 'leaf', P.green[tv > 0.75 ? 0 : 1]); continue; }
        if (x === cx + jr && jr > 0) { add(x, y, '\\', 'leaf', P.green[0]); continue; }
        // snow dusting on the left edge of each tier, mostly near its flared bottom
        if (x <= cx - jl + 2 && tv > 0.55 && rng() < 0.55) { add(x, y, '.', 'dust', P.treeDust); continue; }
        var gl = (y - (top + (x - cx) * garlandSlope));
        if (Math.abs(U.mod(gl, garlandSpacing)) < 0.55 && y > top + 2) { add(x, y, '~', 'garland', P.garland); continue; }
        var q = rng();
        if (q < 0.05 && Math.abs(gx) < 0.9) {
          var oc = P.ornaments[Math.floor(rng() * P.ornaments.length)];
          add(x, y, 'oO@'[Math.floor(rng() * 3)], 'ornament', oc);
        } else if (q < 0.11 && Math.abs(gx) < 0.95) {
          var lc = rng() < 0.45 ? P.lightWarm : P.lights[Math.floor(rng() * P.lights.length)];
          add(x, y, '*', 'light', lc);
        } else {
          // lighter greens on the upper-left of each tier, dark on the right / bottom
          var light = 0.9 - 0.55 * gx - 0.6 * tv + (rng() - 0.5) * 0.9;
          var gi = light > 0.75 ? 2 : light > 0.05 ? 1 : 0;
          add(x, y, fill[Math.floor(rng() * fill.length)], 'leaf', P.green[gi]);
        }
      }
    }
    // Trunk
    var tw = L.trunkW;
    for (y = bottom + 1; y <= base; y++)
      for (x = cx - (tw - 1) / 2; x <= cx + (tw - 1) / 2; x++) add(x, y, '|', 'trunk', P.trunk);
    return { cells: cells, top: starTop, bottom: base, cx: cx, rB: Rb };
  },

  draw: function (g, T, w) {
    var f = CONFIG.BPM / 60;            // twinkle at the beat rate (1.75 Hz)
    var cells = T.cells, star = 0.85 + 0.3 * Math.sin(w * 2.4);
    for (var k = 0; k < cells.length; k++) {
      var c = cells[k], col = c.color, ch = c.ch, glow = 0;
      switch (c.type) {
        case 'light':
          var b = Math.sin(6.2832 * f * w * 0.5 + c.group * 2.094 + c.phase * 0.35);
          b = 0.3 + 0.95 * Math.max(0, b);
          ch = b > 0.6 ? '*' : '.'; col = U.shade(c.color, b); glow = b > 0.85;
          break;
        case 'ornament': col = U.shade(c.color, 0.85 + 0.15 * Math.sin(w * 1.3 + c.phase)); break;
        case 'garland': col = U.shade(c.color, 0.8 + 0.2 * Math.sin(w * 0.8 + c.x * 0.4)); break;
        case 'star': col = U.shade(c.color, star); glow = 1; break;
        case 'starCore': col = U.shade(c.color, star + 0.25); glow = 1; break;
      }
      g.put(c.x, c.y, ch, col, glow);
    }
  }
};

if (typeof module !== 'undefined') module.exports = Tree;
