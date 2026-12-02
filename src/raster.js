// Draws the two skeletons as ASCII: bones as capsules, torso as a filled box hull, head glyphs.
// Uses a per-cell depth buffer so the couple occludes itself correctly in the closed hold.
if (typeof require !== 'undefined' && typeof module !== 'undefined') {
  var U = require('./util.js'); var CONFIG = require('./config.js'); var Rig = require('./rig.js');
}

var Raster = (function () {
  var P = CONFIG.PALETTE;

  function Buf(cols, rows) {
    this.cols = cols; this.rows = rows;
    this.z = new Float32Array(cols * rows); this.ch = new Array(cols * rows); this.fg = new Array(cols * rows);
  }
  Buf.prototype.reset = function () { this.z.fill(-1e9); };
  Buf.prototype.set = function (x, y, z, c, col) {
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return;
    var i = y * this.cols + x;
    if (z >= this.z[i]) { this.z[i] = z; this.ch[i] = c; this.fg[i] = col; }
  };

  // V: { project(p) -> [col, row, z (bigger = nearer)], rpm / cpm (rows / cols per metre at the
  // dancers' distance, for limb radii and the head glyph), aspect }
  function proj(V, p) { return V.project(p); }

  function dirChar(dx, dy, aspect) {
    var a = Math.atan2(dy, dx * aspect) * 180 / Math.PI; // screen angle, y down
    a = U.mod(a, 180);
    if (a < 22.5 || a >= 157.5) return '-';
    if (a < 67.5) return '\\';
    if (a < 112.5) return '|';
    return '/';
  }

  function sweater(x, y) { return ((x + (y % 2) * 2) % 3 === 0) ? P.fleck : P.sweater; }

  // Capsule from a to b (world), radius r metres. colorFn(x, y) -> colour; ch fixed or by direction.
  function capsule(buf, V, a, b, r, colorFn, fixedCh, zb, core) {
    var A = proj(V, a), B = proj(V, b);
    var rr = r * V.rpm, asp = V.aspect;
    var x0 = Math.floor(Math.min(A[0], B[0]) - rr / asp - 1), x1 = Math.ceil(Math.max(A[0], B[0]) + rr / asp + 1);
    var y0 = Math.floor(Math.min(A[1], B[1]) - rr - 1), y1 = Math.ceil(Math.max(A[1], B[1]) + rr + 1);
    var dx = (B[0] - A[0]) * asp, dy = B[1] - A[1], L2 = dx * dx + dy * dy;
    var ch = fixedCh || (L2 < 0.36 ? 'o' : dirChar(B[0] - A[0], dy, asp));
    if (core && ch === '|') core = 'solid'; // near-vertical limbs read best as a solid fill
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var px = (x - A[0]) * asp, py = y - A[1];
      var u = L2 > 0 ? U.clamp((px * dx + py * dy) / L2, 0, 1) : 0;
      var ex = px - dx * u, ey = py - dy * u;
      var d2 = ex * ex + ey * ey;
      if (d2 <= (rr + 0.3) * (rr + 0.3)) {
        // solid core, directional outline
        var c = core === 'solid' ? '#' : (core && d2 < rr * rr * 0.5) ? core : ch;
        buf.set(x, y, U.lerp(A[2], B[2], u) + (zb || 0), c, colorFn(x, y));
      }
    }
  }

  function hull(pts) {
    pts = pts.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lo = [], up = [];
    for (var i = 0; i < pts.length; i++) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], pts[i]) <= 0) lo.pop(); lo.push(pts[i]); }
    for (i = pts.length - 1; i >= 0; i--) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], pts[i]) <= 0) up.pop(); up.push(pts[i]); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }
  function inHull(h, x, y) {
    for (var i = 0; i < h.length; i++) {
      var a = h[i], b = h[(i + 1) % h.length];
      if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < -0.15) return false;
    }
    return true;
  }

  function torso(buf, V, W, B, zb) {
    var up = W.up, left = Rig.norm(W.left), fwd = Rig.norm(W.fwd);
    var pl = Rig.norm(Rig.add(Rig.mul(W.pelvisFwd, 1), [0, 0, 0]));
    var pleft = [pl[2], 0, -pl[0]];
    var pts = [], zs = 0;
    // shoulder ring (upper torso frame) and hip ring (pelvis frame)
    var top = Rig.madd(W.neckBase, up, -0.01 * B.H), bot = Rig.madd(W.pelvis, up, -0.055 * B.H);
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (s) {
      var a = Rig.add(Rig.add(top, Rig.mul(left, s[0] * B.sw * 1.05)), Rig.mul(fwd, s[1] * B.depth));
      var b = Rig.add(Rig.add(bot, Rig.mul(pleft, s[0] * B.waistW)), Rig.mul(pl, s[1] * B.depth * 0.9));
      pts.push(proj(V, a), proj(V, b));
    });
    // a ring at the chest so a leaning torso keeps its volume
    var mid = Rig.lerpV(top, bot, 0.4);
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (s) {
      pts.push(proj(V, Rig.add(Rig.add(mid, Rig.mul(left, s[0] * B.sw * 0.95)), Rig.mul(fwd, s[1] * B.depth * 1.1))));
    });
    for (var i = 0; i < pts.length; i++) zs += pts[i][2];
    var zc = zs / pts.length + B.depth * 0.6 + zb;
    var h = hull(pts.map(function (p) { return [p[0] * V.aspect, p[1]]; }));
    var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
    var x0 = Math.floor(Math.min.apply(null, xs)), x1 = Math.ceil(Math.max.apply(null, xs));
    var y0 = Math.floor(Math.min.apply(null, ys)), y1 = Math.ceil(Math.max.apply(null, ys));
    var hem = proj(V, bot)[1];
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      if (!inHull(h, x * V.aspect, y)) continue;
      // white hem band at the bottom of the sweater, Nordic flecks elsewhere
      var isHem = Math.abs(y - hem) < 0.6;
      var col = isHem ? P.fleck : sweater(x, y);
      buf.set(x, y, zc, col === P.fleck ? (isHem ? '=' : '+') : '#', col);
    }
    return zc;
  }

  function head(buf, V, W, B, hairCol, zb) {
    var c = proj(V, W.head), f = W.headFwd;
    var hr = B.headR * V.rpm;
    var z = c[2] + B.headR + zb;
    if (hr < 0.9) { buf.set(Math.round(c[0]), Math.round(c[1]), z, f[2] < -0.3 ? '@' : 'O', f[2] < -0.3 ? hairCol : P.skin); return; }
    var x = Math.round(c[0]), y = Math.round(c[1] - 0.5);
    var front = f[2] > 0.35, back = f[2] < -0.35, faceRight = f[0] > 0;
    var top = ',-,';
    var bot = back ? '(#)' : '(_)';
    for (var k = 0; k < 3; k++) {
      buf.set(x - 1 + k, y, z, top[k], hairCol);
      var skin = !back && (front || (faceRight ? k >= 1 : k <= 1));
      buf.set(x - 1 + k, y + 1, z, bot[k], skin ? P.skin : hairCol);
    }
  }

  // Draw both dancers into grid g. Returns the bounding box of drawn cells.
  function drawCouple(g, V, D, buf) {
    if (!buf || buf.cols !== g.cols || buf.rows !== g.rows) buf = new Buf(g.cols, g.rows);
    buf.reset();
    var dancers = [
      { W: D.lead, B: D.body.lead, legs: P.khaki, hair: P.hairLead, zb: D.front === 'lead' ? 0.02 : 0 },
      { W: D.follow, B: D.body.follow, legs: P.jeans, hair: P.hairFollow, zb: D.front === 'follow' ? 0.02 : 0 }
    ];
    // shadows on the snow (narrower when lifted)
    dancers.forEach(function (d) {
      // one faint row level with the feet (drawn behind them), about as wide as the stance
      var a = proj(V, [d.W.footL[0], 0, d.W.footL[2]]), b = proj(V, [d.W.footR[0], 0, d.W.footR[2]]);
      var k = U.clamp(1 - d.W.lift * 1.6, 0.25, 1), c = (a[0] + b[0]) / 2;
      var w = (Math.abs(a[0] - b[0]) / 2 + 0.9) * k;
      for (var x = Math.round(c - w); x <= Math.round(c + w); x++) buf.set(x, Math.round((a[1] + b[1]) / 2), -50, '_', P.shadow);
    });
    dancers.forEach(function (d) {
      var W = d.W, B = d.B, zb = d.zb, legs = function () { return d.legs; }, sock = function () { return P.socks; };
      torso(buf, V, W, B, zb);
      ['L', 'R'].forEach(function (s) {
        capsule(buf, V, W['hip' + s], W['knee' + s], 0.05, legs, null, zb, '#');
        capsule(buf, V, W['knee' + s], W['foot' + s], 0.04, legs, null, zb, '#');
        // feet: on the ground a single sock cell; lifted, a short sock segment
        if (W['foot' + s][1] < 0.12) { var f = proj(V, W['foot' + s]); buf.set(Math.round(f[0]), Math.round(f[1]), f[2] + zb + 0.02, '#', P.socks); }
        else capsule(buf, V, W['foot' + s], W['toe' + s], 0.02, sock, null, zb + 0.01);
        capsule(buf, V, W['shoulder' + s], W['elbow' + s], 0.03, sweater, null, zb + 0.01);
        capsule(buf, V, W['elbow' + s], W['hand' + s], 0.022, sweater, null, zb + 0.01);
        var h = proj(V, W['hand' + s]);
        buf.set(Math.round(h[0]), Math.round(h[1]), h[2] + 0.06 + zb, 'o', P.skin);
      });
      head(buf, V, W, B, d.hair, zb);
    });
    // ponytail
    var hair = D.hair;
    for (var k = 0; k < hair.length - 1; k++) {
      capsule(buf, V, hair[k], hair[k + 1], 0.02, function () { return P.hairFollow; }, null, -0.01);
    }
    // composite
    var box = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
    for (var i = 0; i < buf.z.length; i++) {
      if (buf.z[i] <= -1e8) continue;
      g.ch[i] = buf.ch[i]; g.fg[i] = buf.fg[i]; g.glow[i] = 0;
      var x = i % g.cols, y = (i - x) / g.cols;
      if (x < box.x0) box.x0 = x; if (x > box.x1) box.x1 = x; if (y < box.y0) box.y0 = y; if (y > box.y1) box.y1 = y;
    }
    return { box: box, buf: buf };
  }

  return { drawCouple: drawCouple, proj: proj };
})();

if (typeof module !== 'undefined') module.exports = Raster;
