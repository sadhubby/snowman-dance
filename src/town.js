// Faraway town on the horizon: a faint ridge of hills, small pines, a cluster of snowy-roofed
// houses (with a church) right of the tree and a hamlet at the far left. Everything is hazy and
// muted, barely lifted off the sky. Precomputed per resize; lit windows flicker now and then
// and chimney smoke drifts up.
if (typeof require !== 'undefined' && typeof module !== 'undefined') {
  var U = require('./util.js'); var CONFIG = require('./config.js');
}

var Town = {
  build: function (L, prof) {
    var P = CONFIG.PALETTE, rng = U.mulberry32(CONFIG.SEED + 44), cols = L.cols, rows = L.rows;
    var map = {}, smoke = [];
    if (!CONFIG.TOWN) return { cells: [], smoke: [] };
    function baseRow(x) { return Math.floor(prof ? prof[U.clamp(Math.round(x), 0, cols - 1)] : L.horizonRow) - 1; }
    // later puts overwrite earlier ones (back to front)
    function put(x, y, ch, color, extra) {
      x = Math.round(x); y = Math.round(y);
      if (x < 0 || x >= cols || y < 0 || y >= rows || ch === ' ') return;
      var c = { i: y * cols + x, x: x, y: y, ch: ch, color: color };
      if (extra) for (var k in extra) c[k] = extra[k];
      map[c.i] = c;
    }
    function str(x, y, s, color) { for (var k = 0; k < s.length; k++) put(x + k, y, s[k], color); }

    // 1. distant hills: a gentle ridge 0-3 rows above the horizon, drawn as one continuous
    //    outline. Level h is the bottom edge of row (base - h); each column steps by at most 1.
    var hill = [], prevH = 0;
    for (var x = 0; x <= cols; x++) {
      var want = Math.round(U.clamp(1.2 + 1.1 * Math.sin(x * 0.031 + 0.8) + 0.7 * Math.sin(x * 0.083 + 2.1), 0, 3));
      prevH = hill[x] = x ? prevH + U.clamp(want - prevH, -1, 1) : want;
    }
    for (x = 0; x < cols; x++) {
      var h0 = hill[x], h1 = hill[x + 1], b0 = baseRow(x);
      if (h1 > h0) put(x, b0 - h0, '/', P.townHill);
      else if (h1 < h0) put(x, b0 - h1, '\\', P.townHill);
      else if (h0 > 0) put(x, b0 - h0, '_', P.townHill);
    }

    // 2. pines scattered along the horizon
    for (x = 0; x < cols; x++) {
      if (rng() > 0.07) continue;
      var b = baseRow(x);
      if (rng() < 0.45) { put(x, b, 'A', P.townPine); put(x, b - 1, '^', P.townPine); }
      else put(x, b, rng() < 0.5 ? '^' : 'A', P.townPine);
    }

    // 3. houses and a church
    var winCount = 0;
    function windows(x0, y, w) {
      for (var k = 1; k < w - 1; k++) {
        var r = rng();
        if (r < 0.32) put(x0 + k, y, r < 0.12 ? ':' : '.', P.townWindow, { lit: true, id: winCount++, rate: 2 + rng() * 5 });
        else if (r < 0.45) put(x0 + k, y, '.', P.townWall);
      }
    }
    function house(x0, w, h) {
      var b = baseRow(x0 + w / 2), top = b - h;              // h wall rows, then the roof above
      for (var y = top + 1; y <= b; y++) { put(x0, y, '|', P.townWall); put(x0 + w - 1, y, '|', P.townWall); windows(x0, y, w); }
      if (w % 2 === 0 && w <= 6 && rng() < 0.5) {           // steep gable
        var mid = x0 + w / 2;
        put(mid - 1, top - 1, '/', P.townRoof); put(mid, top - 1, '\\', P.townRoof);
        str(x0, top, '/' + new Array(w - 1).join('_') + '\\', P.townRoof);
        top -= 1;
      } else {                                                // snowy flat-top roof
        str(x0 + 1, top - 1, new Array(w - 1).join('_'), P.townRoof);
        put(x0, top, '/', P.townRoof); put(x0 + w - 1, top, '\\', P.townRoof);
      }
      if (rng() < 0.45) smoke.push({ x: x0 + w - 2, y: top - 2, phase: rng() * 10, n: 2 + Math.floor(rng() * 2) });
    }
    function church(x0) {
      var b = baseRow(x0 + 3);
      str(x0, b - 4, ' +', P.townRoof);
      str(x0, b - 3, '/^\\', P.townRoof);
      str(x0, b - 2, '|:|', P.townWall); put(x0 + 1, b - 2, ':', P.townWindow, { lit: true, id: winCount++, rate: 9 });
      str(x0 + 3, b - 2, '___', P.townRoof);
      str(x0, b - 1, '| |', P.townWall); put(x0 + 6, b - 1, '\\', P.townRoof);
      str(x0, b, '| |', P.townWall); put(x0 + 6, b, '|', P.townWall);
      put(x0 + 3, b, '.', P.townWindow, { lit: true, id: winCount++, rate: 7 });
      put(x0 + 4, b, '.', P.townWindow, { lit: true, id: winCount++, rate: 7 });
      return 7;
    }
    function cluster(x0, x1, withChurch) {
      var x = x0, churchAt = withChurch ? x0 + (x1 - x0) * (0.35 + rng() * 0.3) : Infinity;
      while (x < x1 - 4) {
        if (x >= churchAt) { x += church(x) + 1 + Math.floor(rng() * 2); churchAt = Infinity; continue; }
        var w = 4 + Math.floor(rng() * 4), h = 1 + (rng() < 0.4 ? 1 : 0);
        if (x + w > x1) break;
        house(x, w, h);
        x += w + Math.floor(rng() * 3);
        if (rng() < 0.2) x += 3 + Math.floor(rng() * 5);    // a gap in the street
      }
    }
    var treeL = L.treeCol - L.treeW / 2, treeR = L.treeCol + L.treeW / 2;
    var m0 = Math.max(Math.round(treeR) + 4, Math.round(cols * 0.58)), m1 = Math.round(cols * 0.93);
    if (m1 - m0 >= 16) cluster(m0, m1, true);
    var h1 = Math.round(Math.min(treeL - 3, cols * 0.14));
    if (h1 - 2 >= 10) cluster(2, h1, false);

    var cells = [];
    for (var key in map) cells.push(map[key]);
    return { cells: cells, smoke: smoke };
  },
  draw: function (g, T, w) {
    var P = CONFIG.PALETTE, cells = T.cells;
    for (var k = 0; k < cells.length; k++) {
      var c = cells[k];
      if (c.lit && U.hash3(c.id, Math.floor(w / c.rate), 5) < 0.12) continue;   // lights off for a while
      g.ch[c.i] = c.ch; g.fg[c.i] = c.color; g.glow[c.i] = 0;
    }
    // smoke: wisps rise one row every ~1.5 s, then fade
    for (k = 0; k < T.smoke.length; k++) {
      var s = T.smoke[k], u = w / 1.5 + s.phase;
      for (var j = 0; j < s.n; j++) {
        var a = U.mod(u + j / s.n, 1), y = s.y - j - a, fade = 1 - (j + a) / s.n;
        g.put(s.x + (j % 2) * (Math.sin(u * 0.5 + s.phase) > 0 ? 1 : 0), y, j === 0 ? '(' : j === 1 ? ')' : "'", U.shade(P.townSmoke, 0.6 + 0.5 * fade));
      }
    }
  }
};

if (typeof module !== 'undefined') module.exports = Town;
