// 3D skeleton: forward kinematics from angles, two-bone IK for arms, partner contact points.
//
// Dancer-local frame: x = dancer's LEFT, y = up, z = forward (the way the dancer faces).
// World frame: X = screen right, Y = up, Z = towards the camera. A yaw of 0 faces the camera;
// rotY(yaw) maps local -> world, so with yaw 0 the dancer's left hand is on screen right.
//
// Limb directions are authored as [az, el] in degrees, in the torso frame (arms) or pelvis
// frame (legs): az 0 = forward, 90 = out to that limb's side, -90 = across the body,
// 180 = backward; el -90 = straight down, 0 = horizontal, 90 = straight up.
if (typeof require !== 'undefined' && typeof module !== 'undefined') { var U = require('./util.js'); }

var Rig = (function () {
  var D2R = Math.PI / 180;
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function madd(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function norm(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function lerpV(a, b, u) { return [U.lerp(a[0], b[0], u), U.lerp(a[1], b[1], u), U.lerp(a[2], b[2], u)]; }

  // 3x3 rotation matrices stored row-major as flat arrays
  function rotX(d) { var a = d * D2R, c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }
  function rotY(d) { var a = d * D2R, c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }
  function rotZ(d) { var a = d * D2R, c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; }
  function mm(A, B) {
    var R = new Array(9);
    for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++)
      R[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j];
    return R;
  }
  function ap(M, v) {
    return [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
  }
  // Rotation for lean (+ = bend forward), side (+ = bend to own right), twist (+ = turn to own left)
  function bodyRot(twist, lean, side) { return mm(rotY(twist), mm(rotX(lean), rotZ(side))); }

  function dirAE(az, el, side) {
    var a = az * D2R, e = el * D2R;
    return [side * Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)];
  }

  function proportions(H) {
    return {
      // slightly stylised (shorter legs, longer torso, bigger head) so 10-row figures read well
      H: H, ankle: 0.04 * H, thigh: 0.215 * H, shin: 0.215 * H, torso: 0.33 * H, neck: 0.04 * H,
      headC: 0.075 * H, headR: 0.075 * H, sw: 0.112 * H, sdrop: 0.018 * H, hipW: 0.052 * H,
      upper: 0.17 * H, fore: 0.16 * H, foot: 0.08 * H, depth: 0.062 * H, waistW: 0.085 * H
    };
  }

  // p: pose params (see choreo.js). Returns joints in dancer-local coords, grounded.
  function fk(p, B) {
    var J = {};
    var R = bodyRot(p.twist, p.lean, p.side);
    var hipH = B.ankle + B.thigh + B.shin;
    J.pelvis = [0, hipH, 0];
    J.R = R;
    J.up = ap(R, [0, 1, 0]); J.fwd = ap(R, [0, 0, 1]); J.left = ap(R, [1, 0, 0]);
    J.neckBase = madd(J.pelvis, J.up, B.torso);
    J.shoulderL = add(J.neckBase, ap(R, [B.sw, -B.sdrop, 0]));
    J.shoulderR = add(J.neckBase, ap(R, [-B.sw, -B.sdrop, 0]));
    var HR = mm(R, mm(rotY(p.ht), rotX(p.hp)));
    J.HR = HR;
    J.neck = madd(J.neckBase, ap(HR, [0, 1, 0]), B.neck);
    J.head = madd(J.neck, ap(HR, [0, 1, 0]), B.headC);
    J.headFwd = ap(HR, [0, 0, 1]);
    // arms (FK; IK may override later)
    var sides = { L: 1, R: -1 };
    for (var s in sides) {
      var a = p['a' + s], sg = sides[s];
      var sh = J['shoulder' + s];
      var el = madd(sh, ap(R, dirAE(a[0], a[1], sg)), B.upper);
      J['elbow' + s] = el;
      J['hand' + s] = madd(el, ap(R, dirAE(a[2], a[3], sg)), B.fore);
      // legs in the pelvis frame (pelvis yaw follows a third of the torso twist)
      var PR = rotY(p.twist * 0.3);
      var l = p['l' + s];
      var hip = add(J.pelvis, ap(PR, [sg * B.hipW, 0, 0]));
      J['hip' + s] = hip;
      J['knee' + s] = madd(hip, ap(PR, dirAE(l[0], l[1], sg)), B.thigh);
      J['foot' + s] = madd(J['knee' + s], ap(PR, dirAE(l[2], l[3], sg)), B.shin);
      // toe: foot points along the leg's azimuth, roughly forward
      var fa = U.clamp(l[0], -40, 40) * (l[1] > -60 ? 0.3 : 0.6) * sg;
      J['toe' + s] = madd(J['foot' + s], ap(mm(PR, rotY(fa)), [0, -0.6, 1]), B.foot);
    }
    J.pelvisFwd = ap(rotY(p.twist * 0.3), [0, 0, 1]);
    // ground: lowest point of the feet sits at `lift`
    var minY = Math.min(J.footL[1], J.footR[1], J.toeL[1], J.toeR[1], J.kneeL[1] + B.ankle, J.kneeR[1] + B.ankle) - B.ankle * 0.4;
    var dy = p.lift - minY;
    var names = POINTS;
    for (var k = 0; k < names.length; k++) J[names[k]] = add(J[names[k]], [0, dy, 0]);
    return J;
  }
  var POINTS = ['pelvis', 'neckBase', 'shoulderL', 'shoulderR', 'neck', 'head', 'elbowL', 'elbowR', 'handL', 'handR',
    'hipL', 'hipR', 'kneeL', 'kneeR', 'footL', 'footR', 'toeL', 'toeR'];
  var DIRS = ['up', 'fwd', 'left', 'headFwd', 'pelvisFwd'];

  // Local -> world. M = rotation, T = translation.
  function transform(J, M, T) {
    var W = {};
    for (var k = 0; k < POINTS.length; k++) W[POINTS[k]] = add(ap(M, J[POINTS[k]]), T);
    for (k = 0; k < DIRS.length; k++) W[DIRS[k]] = ap(M, J[DIRS[k]]);
    W.HR = mm(M, J.HR);
    return W;
  }

  // Two-bone IK: shoulder S, target T, pole hint P (FK elbow). Returns [elbow, hand].
  function ik2(S, T, P, a, b) {
    var d = sub(T, S), dl = len(d);
    var lo = Math.abs(a - b) + 1e-3, hi = a + b - 1e-3;
    var dc = U.clamp(dl, lo, hi), n = dl > 1e-6 ? mul(d, 1 / dl) : [0, -1, 0];
    var x = (a * a - b * b + dc * dc) / (2 * dc);
    var h = Math.sqrt(Math.max(0, a * a - x * x));
    var pv = add(sub(P, S), [0, -0.12, 0]), perp = sub(pv, mul(n, dot(pv, n))); // elbows tend to hang down
    if (len(perp) < 1e-5) { perp = sub([0, -1, 0], mul(n, -n[1])); if (len(perp) < 1e-5) perp = [1, 0, 0]; }
    perp = norm(perp);
    var elbow = add(add(S, mul(n, x)), mul(perp, h));
    var hand = add(S, mul(n, dc));
    return [elbow, hand];
  }

  // Contact points on a (world-space) partner body. spec like 'back.L', 'waist.R', 'hand.L'.
  function contact(P, spec, B) {
    var parts = spec.split('.'), what = parts[0], sd = parts[1] === 'R' ? -1 : 1;
    var left = norm(P.left), fwd = norm(P.fwd), up = norm(P.up);
    switch (what) {
      case 'back': // shoulder blade
        return add(madd(madd(P.neckBase, up, -0.22 * B.torso), fwd, -B.depth * 0.9), mul(left, sd * B.sw * 0.55));
      case 'backLow':
        return add(madd(madd(P.pelvis, up, 0.45 * B.torso), fwd, -B.depth * 0.9), mul(left, sd * B.waistW * 0.6));
      case 'waist':
        return add(madd(madd(P.pelvis, up, 0.3 * B.torso), fwd, -B.depth * 0.1), mul(left, sd * B.waistW * 1.05));
      case 'hipside':
        return add(madd(P.pelvis, up, 0.05 * B.torso), mul(left, sd * B.waistW * 1.1));
      case 'shoulder':
        return madd(madd(P['shoulder' + parts[1]], up, 0.03 * B.H), fwd, -0.01 * B.H);
      case 'arm':
        return lerpV(P['shoulder' + parts[1]], P['elbow' + parts[1]], 0.45);
      case 'neck':
        return add(madd(P.neck, fwd, -0.04 * B.H), mul(left, sd * 0.03 * B.H));
      case 'chest':
        return madd(madd(P.neckBase, up, -0.3 * B.torso), fwd, B.depth);
      case 'hand':
        return P['hand' + parts[1]];
    }
    return P.pelvis;
  }

  return { add: add, sub: sub, mul: mul, madd: madd, dot: dot, len: len, norm: norm, lerpV: lerpV,
    rotY: rotY, mm: mm, ap: ap, fk: fk, transform: transform, ik2: ik2, contact: contact,
    proportions: proportions, POINTS: POINTS };
})();

if (typeof module !== 'undefined') module.exports = Rig;
