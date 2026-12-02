// Perspective snowfield: every cell below the horizon is the ground point the camera sees there,
// so marks are sparse close by and dense far away, fade into haze towards the horizon, and faint
// wind ripples converge in perspective. Precomputed per resize; a slow shimmer animates it.
if (typeof require !== 'undefined' && typeof module !== 'undefined') {
  var U = require('./util.js'); var CONFIG = require('./config.js'); var Rig = require('./rig.js');
}

var Ground = {
  build: function (L) {
    var P = CONFIG.PALETTE, rng = U.mulberry32(CONFIG.SEED + 22), cam = L.cam;
    var cols = L.cols, rows = L.rows, prof = new Float32Array(cols);
    // far edge of the snowfield: the horizon with a very gentle undulation
    for (var x = 0; x < cols; x++) prof[x] = L.horizonRow + 0.35 * Math.sin(x * 0.045 + 0.5) + 0.25 * Math.sin(x * 0.11 + 1.7);
    var near = cam.groundAt(cols / 2, rows - 1), dNear = near ? near.depth : 5, dFar = 70;
    // wind furrows run front-to-back across the dancers' stage (rotated to the camera angle),
    // so they recede and converge towards a vanishing point on the horizon
    var n = Rig.ap(L.viewRot, [1, 0, 0]), spacing = 5.5;
    var colCache = {};
    function shade(a, b, k) {
      k = Math.round(U.clamp(k, 0, 1) * 12) / 12;
      var key = a + b + k;
      return colCache[key] || (colCache[key] = U.mix(a, b, k));
    }
    // A ripple line crosses this cell if the ripple index differs between its corners; its
    // character follows the line's direction on screen, so lines are continuous and converge.
    function rv(cx, cy) { var q = cam.groundAt(cx, cy); return q ? (q.x * n[0] + q.z * n[2]) / spacing : null; }
    function ripple(x, y) {
      var a = rv(x - 0.5, y - 0.5), b = rv(x + 0.5, y - 0.5), c = rv(x - 0.5, y + 0.5), d = rv(x + 0.5, y + 0.5);
      if (a === null || b === null || c === null || d === null) return null;
      var lo = Math.floor(Math.min(a, b, c, d)), hi = Math.floor(Math.max(a, b, c, d));
      if (lo === hi) return null;
      if (Math.max(a, b, c, d) - Math.min(a, b, c, d) > 0.3) return null; // too far away: would alias into stripes
      var gx = (b + d - a - c) / 2, gy = (c + d - a - b) / 2;        // gradient in cells
      var ang = U.mod(Math.atan2(gx * L.aspect, -gy) * 180 / Math.PI, 180); // line direction on screen
      return ang < 22.5 || ang >= 157.5 ? '_' : ang < 67.5 ? '\\' : ang < 112.5 ? '|' : '/';
    }
    var cells = [];
    function add(x, y, ch, alt, color) { if (y >= 0 && y < rows) cells.push({ i: y * cols + x, x: x, y: y, ch: ch, alt: alt, color: color }); }
    for (x = 0; x < cols; x++) {
      var p = prof[x], r = Math.floor(p), fr = p - r;
      add(x, r, fr < 0.45 ? (rng() < 0.8 ? '~' : '^') : (rng() < 0.85 ? '_' : '.'), '-', shade(P.snowSurface, P.snowHaze, 0.6));
      for (var y = r + 1; y < rows; y++) {
        var gp = cam.groundAt(x, y);
        if (!gp) continue;
        var k = U.clamp((gp.depth - dNear) / (dFar - dNear), 0, 1), q = rng();
        if (CONFIG.GROUND_RIPPLES && gp.depth < 38) {
          var rc = ripple(x, y);
          if (rc) { add(x, y, rc, rc, shade(P.snowBody, P.snowHaze, 0.42 + k * 0.5)); continue; }
        }
        var dens = 0.14 + 0.26 * k;                      // sparse near, denser far
        if (q < dens) {
          var set = k < 0.25 ? "',.'" : k < 0.6 ? ".,'." : '..,.';
          var c = set[Math.floor(rng() * set.length)];
          var base = rng() < 0.06 ? P.snowShadow : P.snowBody;
          add(x, y, c, c === '.' ? ',' : '.', shade(base, P.snowHaze, k * 0.85));
        }
      }
    }
    return { prof: prof, cells: cells };
  },
  draw: function (g, G, w) {
    var sec = Math.floor(w), cells = G.cells;
    for (var k = 0; k < cells.length; k++) {
      var c = cells[k];
      var swap = U.hash3(c.i, sec, 7) < 0.02;
      g.ch[c.i] = swap ? c.alt : c.ch; g.fg[c.i] = c.color; g.glow[c.i] = 0;
    }
  },
  // A small snow drift over the bottom of the tree trunk, so the tree stands in the snow.
  drawDrift: function (g, G, L) {
    var P = CONFIG.PALETTE, cx = Math.round(L.treeCol), y = Math.round(L.treeBaseRow) - 1;
    var hw = (L.trunkW - 1) / 2 + 2, pat = '~^~~^~~^~';
    for (var x = cx - hw; x <= cx + hw; x++) {
      var edge = Math.abs(x - cx) === hw;
      g.put(x, y, edge ? '.' : pat[(x - cx + hw) % pat.length], P.snowSurface);
    }
  }
};

if (typeof module !== 'undefined') module.exports = Ground;
