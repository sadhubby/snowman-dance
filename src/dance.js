// Samples the choreography at dance time t and builds both skeletons in world space.
if (typeof require !== 'undefined' && typeof module !== 'undefined') {
  var U = require('./util.js'); var CONFIG = require('./config.js');
  var Rig = require('./rig.js'); var Choreo = require('./choreo.js');
}

var Dance = (function () {
  var BODY = { lead: Rig.proportions(CONFIG.LEAD_HEIGHT), follow: Rig.proportions(CONFIG.FOLLOW_HEIGHT) };
  var KEYS = Choreo.keys;

  function shortest(d) { return U.mod(d + 180, 360) - 180; }
  // Shortest way to b, or (with spin) the turn in spin's direction closest to |spin| that still
  // lands on b, so a key's yaw is always reached exactly.
  function angleTo(a, b, spin) {
    var d = shortest(b - a);
    if (spin !== undefined) d += 360 * Math.round((spin - d) / 360);
    return a + d;
  }
  function ease(u, e) {
    if (e === 'lin') return u;
    if (e === 'in') return u * u;
    if (e === 'out') return 1 - (1 - u) * (1 - u);
    return U.smoothstep(u);
  }

  function segment(t) {
    var lo = 0, hi = KEYS.length - 1;
    if (t <= KEYS[0].t) return [KEYS[0], KEYS[0], 0];
    if (t >= KEYS[hi].t) return [KEYS[hi], KEYS[hi], 0];
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (KEYS[m].t <= t) lo = m; else hi = m; }
    var a = KEYS[lo], b = KEYS[hi];
    return [a, b, ease((t - a.t) / (b.t - a.t), b.ease)];
  }

  function lerpParams(A, B, u) {
    var P = {};
    for (var k in A) {
      var va = A[k], vb = B[k];
      if (k === 'ikL' || k === 'ikR' || k === 'spin') continue;
      if (k === 'yaw') P.yaw = U.lerp(va, angleTo(va, vb, B.spin), u);
      else if (typeof va === 'number') P[k] = U.lerp(va, vb, u);
      else if (Array.isArray(va)) { P[k] = []; for (var i = 0; i < va.length; i++) P[k][i] = U.lerp(va[i], vb[i], u); }
    }
    P.ikL = { a: A.ikL, b: B.ikL, u: u };
    P.ikR = { a: A.ikR, b: B.ikR, u: u };
    return P;
  }

  // Waltz stepping (one step per beat, alternating legs) and rise & fall (one per bar).
  function procedural(P, t, who) {
    var beat = (t - CONFIG.BEAT_PHASE) * CONFIG.BPM / 60;
    if (P.walk > 0.01) {
      var k = Math.floor(beat), f = beat - k, a = P.walk * Math.sin(Math.PI * f);
      var moving = (U.mod(k, 2) === (who === 'lead' ? 0 : 1)) ? 'lL' : 'lR';
      var step = [P.walkDir, -68, 180, -45];
      var leg = P[moving];
      for (var i = 0; i < 4; i++) leg[i] = U.lerp(leg[i], step[i], a);
    }
    if (P.bob > 0.01) {
      var bar = U.mod(beat / CONFIG.BEATS_PER_BAR, 1);
      P.lift += 0.03 * P.bob * (0.5 - 0.5 * Math.cos(2 * Math.PI * bar));
    }
  }

  function sample(t) {
    var s = segment(t), a = s[0], b = s[1], u = s[2];
    var C = { x: U.lerp(a.couple.x, b.couple.x, u), z: U.lerp(a.couple.z, b.couple.z, u),
      yaw: U.lerp(a.couple.yaw, angleTo(a.couple.yaw, b.couple.yaw, b.couple.spin), u) };
    var lead = lerpParams(a.lead, b.lead, u), follow = lerpParams(a.follow, b.follow, u);
    procedural(lead, t, 'lead'); procedural(follow, t, 'follow');
    return { couple: C, lead: lead, follow: follow, front: u < 0.5 ? a.front : b.front, a: a, b: b, u: u };
  }

  function place(P, C, B) {
    var J = Rig.fk(P, B);
    var M = Rig.rotY(C.yaw + P.yaw);
    var off = Rig.ap(Rig.rotY(C.yaw), [P.x, 0, P.z]);
    var W = Rig.transform(J, M, [C.x + off[0], 0, C.z + off[2]]);
    W.lift = Math.min(W.footL[1], W.footR[1], W.toeL[1], W.toeR[1]);
    return W;
  }

  function reciprocal(spec, otherSpecs, mySide) {
    // spec 'hand.X' is reciprocal if the partner's arm X targets 'hand.<mySide>'
    var o = otherSpecs[spec.to.split('.')[1]];
    return o && o.to === 'hand.' + mySide;
  }

  function solveArms(me, other, Pme, Pother, fkMe, fkOther, B) {
    ['L', 'R'].forEach(function (side) {
      var spec = Pme['ik' + side];
      if (!spec.a && !spec.b) return;
      var fkHand = fkMe['hand' + side];
      function target(sp, which) {
        if (!sp) return fkHand;
        var tg;
        if (sp.to.indexOf('hand.') === 0) {
          var os = { L: Pother.ikL[which], R: Pother.ikR[which] };
          var oh = fkOther['hand' + sp.to.split('.')[1]];
          tg = reciprocal(sp, os, side) ? Rig.lerpV(fkHand, oh, 0.5) : oh;
        } else tg = Rig.contact(other, sp.to, B.partner);
        return Rig.lerpV(fkHand, tg, sp.w === undefined ? 1 : sp.w);
      }
      var goal = Rig.lerpV(target(spec.a, 'a'), target(spec.b, 'b'), spec.u);
      var r = Rig.ik2(me['shoulder' + side], goal, me['elbow' + side], B.me.upper, B.me.fore);
      me['elbow' + side] = r[0]; me['hand' + side] = r[1];
    });
  }

  // Ponytail: 3-joint chain, springs towards a gravity-hung rest pose; never breaks the pose.
  function hairRest(W, B) {
    var up = Rig.ap(W.HR, [0, 1, 0]), back = Rig.mul(W.headFwd, -1);
    var anchor = Rig.add(Rig.madd(W.head, up, B.headR * 0.4), Rig.mul(back, B.headR * 1.0));
    var seg = 0.13, pts = [anchor], p = anchor;
    var dirs = [Rig.norm(Rig.add(Rig.mul(back, 0.45), [0, -1, 0])), Rig.norm(Rig.add(Rig.mul(back, 0.15), [0, -1, 0])), Rig.norm(Rig.add(Rig.mul(back, -0.1), [0, -1, 0]))];
    for (var k = 0; k < 3; k++) { p = Rig.madd(p, dirs[k], seg); pts.push(p); }
    return pts;
  }
  function hairStep(state, rest, dt) {
    if (!state.pts || dt <= 0 || dt > 0.25) { state.pts = rest.map(function (p) { return p.slice(); }); state.vel = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]; return state.pts; }
    var pts = state.pts, vel = state.vel, n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n;
    for (var s = 0; s < n; s++) {
      pts[0] = rest[0];
      for (var k = 1; k < 4; k++) {
        var f = Rig.mul(Rig.sub(rest[k], pts[k]), 60);
        vel[k] = Rig.madd(Rig.mul(vel[k], Math.exp(-6 * h)), f, h);
        pts[k] = Rig.madd(pts[k], vel[k], h);
        var d = Rig.sub(pts[k], pts[k - 1]);
        pts[k] = Rig.madd(pts[k - 1], Rig.norm(d), 0.13); // fixed segment length
      }
    }
    return pts;
  }

  // Build both skeletons (world space). state carries the ponytail between frames.
  function build(t, state, dt) {
    state = state || {};
    var S = sample(t);
    var L = place(S.lead, S.couple, BODY.lead), F = place(S.follow, S.couple, BODY.follow);
    var fkL = { handL: L.handL, handR: L.handR }, fkF = { handL: F.handL, handR: F.handR };
    solveArms(L, F, S.lead, S.follow, fkL, fkF, { me: BODY.lead, partner: BODY.follow });
    solveArms(F, L, S.follow, S.lead, fkF, fkL, { me: BODY.follow, partner: BODY.lead });
    var hair = hairStep(state, hairRest(F, BODY.follow), dt || 0);
    return { lead: L, follow: F, hair: hair, couple: S.couple, front: S.front, body: BODY, key: S.u < 0.5 ? S.a : S.b };
  }

  function moveAt(t) {
    var vt = t + CONFIG.VIDEO_OFFSET, M = Choreo.moves;
    for (var k = M.length - 1; k >= 0; k--) if (vt >= M[k][0]) return M[k][1];
    return M[0][1];
  }

  return { build: build, sample: sample, moveAt: moveAt, keys: KEYS, BODY: BODY };
})();

if (typeof module !== 'undefined') module.exports = Dance;
