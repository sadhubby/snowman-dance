// Falling snow as 3D particles seen through the camera: near flakes are big, bright and fast,
// far ones small, dim and slow (parallax). Positions are an analytic function of time, so the
// snow is stateless, deterministic (seeded) and survives resizes and pauses without jumps.
// Each flake lives at a fixed depth and falls in camera space from the top of the view to the
// ground (or the bottom of the screen), then respawns at a new random x.
if (typeof require !== 'undefined' && typeof module !== 'undefined') {
  var U = require('./util.js'); var CONFIG = require('./config.js');
}

var Snow = {
  build: function (L) {
    var S = CONFIG.SNOW, P = CONFIG.PALETTE, cam = L.cam, rng = U.mulberry32(CONFIG.SEED + 33);
    var n = Math.round(L.cols * L.rows * S.DENSITY), flakes = [];
    for (var k = 0; k < n; k++) {
      var depth = U.lerp(S.DEPTH[0], S.DEPTH[1], rng());
      var kd = (depth - S.DEPTH[0]) / (S.DEPTH[1] - S.DEPTH[0]), r = rng(), ch, col;
      if (depth < 5) { ch = r < 0.18 ? 'o' : '*'; col = P.snowNear; }
      else if (depth < 13) { ch = r < 0.6 ? '*' : '+'; col = U.mix(P.snowNear, P.snowFar, 0.25); }
      else if (depth < 30) { ch = r < 0.45 ? '+' : '.'; col = U.mix(P.snowNear, P.snowFar, 0.6); }
      else { ch = r < 0.6 ? '.' : ','; col = U.mix(P.snowFar, P.snowHaze, U.clamp((kd - 0.45) * 1.2, 0, 0.6)); }
      var yTop = (L.rows / 2) * depth / cam.F * 1.06;                    // camera-space top of view
      var yBot = Math.max(cam.groundYc(depth), -(L.rows / 2) * depth / cam.F * 1.06);
      flakes.push({
        id: k, depth: depth, ch: ch, col: col, phase: rng() * 6.283,
        vy: U.lerp(S.SPEED[0], S.SPEED[1], rng()) / cam.cp, y0: rng(),
        halfW: (L.cols / 2) * L.aspect * depth / cam.F * 1.08, yTop: yTop, span: Math.max(0.5, yTop - yBot),
        skip: rng() < S.COUPLE_SKIP
      });
    }
    return { flakes: flakes, cam: cam };
  },
  // Integral of the wind so x(t) is closed-form (metres).
  wind: function (t) { return 0.35 * (-6 * Math.cos(t * 0.1) - (0.4 / 0.37) * Math.cos(t * 0.37)); },
  // Draw the flakes with dMin <= depth < dMax. box: the dancers' screen box (thin flakes over it).
  draw: function (g, S, w, dMin, dMax, box) {
    var cam = S.cam, wi = Snow.wind(w);
    for (var k = 0; k < S.flakes.length; k++) {
      var f = S.flakes[k];
      if (f.depth < dMin || f.depth >= dMax) continue;
      var s = f.y0 * f.span + f.vy * w, cyc = Math.floor(s / f.span);
      var yc = f.yTop - (s - cyc * f.span);
      var xc = (U.hash3(f.id, cyc, 99) * 2 - 1) * f.halfW + wi - 0.25 * Math.cos(w * 0.8 + f.phase);
      xc = U.mod(xc + f.halfW, 2 * f.halfW) - f.halfW;
      var p = cam.projectCam(xc, yc, f.depth), xi = Math.round(p[0]), yi = Math.round(p[1]);
      if (box && f.skip && xi >= box.x0 && xi <= box.x1 && yi >= box.y0 && yi <= box.y1) continue;
      g.put(xi, yi, f.ch, f.col);
    }
  }
};

if (typeof module !== 'undefined') module.exports = Snow;
