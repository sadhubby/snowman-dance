// "Merry Christmas / -edg" written in stars in the sky. It forms roughly left to right like a
// constellation, holds and twinkles, then dissolves upwards, CONFIG.GREETING.BARS.length times
// per loop. It is driven by dance time, so it stays locked to the music and the loop, and
// freezes with pause and the pose viewer.
if (typeof require !== 'undefined' && typeof module !== 'undefined') {
  var U = require('./util.js'); var CONFIG = require('./config.js');
}

var Greeting = {
  // 6-row proportional font: caps on rows 0-4, x-height rows 1-4, descenders on row 5.
  FONT: {
    'M': ['#...#', '##.##', '#.#.#', '#...#', '#...#', '.....'],
    'C': ['.###', '#...', '#...', '#...', '.###', '....'],
    'e': ['....', '.##.', '####', '#...', '.###', '....'],
    'r': ['....', '#.##', '##..', '#...', '#...', '....'],
    'y': ['....', '#..#', '#..#', '.###', '...#', '.##.'],
    'h': ['#...', '#.#.', '##.#', '#..#', '#..#', '....'],
    'i': ['#', '.', '#', '#', '#', '.'],
    's': ['....', '.###', '##..', '..##', '###.', '....'],
    't': ['.#.', '###', '.#.', '.#.', '..#', '...'],
    'm': ['.....', '##.#.', '#.#.#', '#.#.#', '#.#.#', '.....'],
    'a': ['....', '.##.', '#..#', '#..#', '.###', '....'],
    'd': ['...#', '...#', '.###', '#..#', '.###', '....'],
    'g': ['....', '.###', '#..#', '.###', '...#', '.##.'],
    '-': ['...', '...', '###', '...', '...', '...'],
    ' ': ['..', '..', '..', '..', '..', '..']
  },
  width: function (s) {
    var w = 0;
    for (var k = 0; k < s.length; k++) w += Greeting.FONT[s[k]][0].length + (k ? 1 : 0);
    return w;
  },
  build: function (L) {
    var rng = U.mulberry32(CONFIG.SEED + 55), cols = L.cols;
    // free sky right of the tree: the tree is a cone, so measure its half-width at the
    // message's bottom row, not at its base
    var top = 3;
    function region(nLines) {
      var bottom = top + nLines * 7 - 1;
      var half = (L.treeW / 2) * U.clamp((bottom - L.treeTopRow) / (L.treeBaseRow - L.treeTopRow), 0.08, 1);
      return [Math.min(Math.round(L.treeCol + half) + 4, cols - 10), cols - 3];
    }
    var lines = ['Merry Christmas', '-edg'], R = region(2);
    if (Greeting.width(lines[0]) > R[1] - R[0]) { lines = ['Merry', 'Christmas', '-edg']; R = region(3); }
    if (Greeting.width(lines[lines.length - 2]) > R[1] - R[0]) { R = [1, cols - 1]; top = 1; }
    var x0 = R[0], x1 = R[1];
    var main = Greeting.width(lines[lines.length - 2]);
    var left = Math.round((x0 + x1 - main) / 2);
    var px = [];
    lines.forEach(function (line, li) {
      var w = Greeting.width(line), last = li === lines.length - 1;
      // the signature sits right-aligned under the message; the other lines are centred
      var x = last ? left + main - w : Math.round((x0 + x1 - w) / 2), y = top + li * 7;
      for (var k = 0; k < line.length; k++) {
        var gl = Greeting.FONT[line[k]];
        for (var r = 0; r < gl.length; r++) for (var c = 0; c < gl[r].length; c++) {
          if (gl[r][c] !== '#') continue;
          var xx = x + c;
          px.push({
            x: xx, y: y + r, ch: rng() < 0.88 ? '*' : '+', phase: rng() * 6.283,
            order: U.clamp(0.6 * (xx - left) / Math.max(1, main) + 0.4 * rng() + (last ? 0.15 : 0), 0, 1),
            out: rng()
          });
        }
        x += gl[0].length + 1;
      }
    });
    var bx0 = 1e9, bx1 = -1, by0 = 1e9, by1 = -1;
    px.forEach(function (p) { bx0 = Math.min(bx0, p.x); bx1 = Math.max(bx1, p.x); by0 = Math.min(by0, p.y); by1 = Math.max(by1, p.y); });
    var barLen = CONFIG.BEATS_PER_BAR * 60 / CONFIG.BPM, G = CONFIG.GREETING;
    var shows = G.BARS.map(function (bar) { return CONFIG.BEAT_PHASE + (bar - 1) * barLen; });
    return { px: px, box: [bx0 - 1, by0 - 2, bx1 + 1, by1 + 1], shows: shows, form: G.FORM * barLen, hold: G.HOLD * barLen, fade: G.FADE * barLen };
  },
  draw: function (g, G, t, w) {
    var t0 = null;
    for (var k = 0; k < G.shows.length; k++) {
      if (t >= G.shows[k] && t < G.shows[k] + G.form + G.hold + G.fade) { t0 = G.shows[k]; break; }
    }
    if (t0 === null) return;
    var col = CONFIG.PALETTE.greeting, settle = 0.4, vanish = 0.5, b = G.box;
    // the sky's own stars step aside while the message is up, so the letters read cleanly
    var clear = Math.min(1, (t - t0) / G.form, (t0 + G.form + G.hold + G.fade - t) / G.fade);
    for (var y = Math.max(0, b[1]); y <= b[3] && y < g.rows; y++) for (var x = Math.max(0, b[0]); x <= b[2] && x < g.cols; x++) {
      if (U.hash3(x, y, 17) < clear) g.ch[y * g.cols + x] = ' ';
    }
    for (k = 0; k < G.px.length; k++) {
      var p = G.px[k];
      var age = t - (t0 + p.order * (G.form - settle));
      if (age < 0) continue;
      var gone = t - (t0 + G.form + G.hold + p.out * (G.fade - vanish));
      if (gone >= vanish) continue;
      if (gone > 0) {                                   // dissolving: dims, shrinks and drifts up
        var u = gone / vanish;
        g.put(p.x, p.y - (u > 0.5 ? 1 : 0), u < 0.5 ? '+' : '.', U.shade(col, 0.7 * (1 - u)));
      } else if (age < settle) {                        // appearing: a bright flash that settles
        g.put(p.x, p.y, p.ch, U.shade(col, U.lerp(1.45, 1, age / settle)), true);
      } else {
        g.put(p.x, p.y, p.ch, U.shade(col, 0.82 + 0.18 * Math.sin(w * 2.2 + p.phase)));
      }
    }
  }
};

if (typeof module !== 'undefined') module.exports = Greeting;
