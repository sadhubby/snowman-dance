// Choreography keyframes, authored on the song's beat grid (bar.beat, see B()) and stored as
// dance time t = video - 4. Poses are built from angle presets (see rig.js for the angle conventions).
//
// Couple frame: the lead stands at -z facing +z, the follow at +z facing the lead (yaw 180).
// The couple yaw rotates that frame in the world: yaw -90 puts the lead on screen right facing
// left (the video's usual camera), +90 puts him on the left facing right (both dips).
// c.dyaw turns the couple by exactly that many degrees from the previous key (spins); a plain
// c.yaw goes the shortest way. A dancer's own `spin` does the same for that dancer's yaw.
if (typeof require !== 'undefined' && typeof module !== 'undefined') { var CONFIG = require('./config.js'); }

var Choreo = (function () {
  var BASE = {
    x: 0, z: 0, yaw: 0, lift: 0, lean: 0, side: 0, twist: 0, hp: 0, ht: 0,
    aL: [80, -80, 80, -84], aR: [80, -80, 80, -84],
    lL: [90, -86, 90, -88], lR: [90, -86, 90, -88],
    ikL: null, ikR: null, walk: 0, walkDir: 0, bob: 0
  };
  function D() {
    var o = {};
    for (var k in BASE) o[k] = Array.isArray(BASE[k]) ? BASE[k].slice() : BASE[k];
    for (var i = 0; i < arguments.length; i++) {
      var src = arguments[i];
      for (k in src) o[k] = Array.isArray(src[k]) ? src[k].slice() : src[k];
    }
    return o;
  }
  function M() { var o = {}; for (var i = 0; i < arguments.length; i++) for (var k in arguments[i]) o[k] = arguments[i][k]; return o; }

  // ---------------- presets ----------------
  // closed (waltz) hold: lead's left hand holds her right hand out at shoulder height,
  // his right hand on her left shoulder blade, her left hand on his right upper arm.
  var HOLD_L = { x: 0.07, z: -0.125, yaw: 0, lean: 2, ht: 12,
    aL: [75, 5, 20, 55], aR: [35, -30, -75, -5], ikL: { to: 'hand.R' }, ikR: { to: 'back.L' } };
  var HOLD_F = { x: -0.07, z: 0.125, yaw: 180, lean: -7, hp: -6, ht: 35,
    aR: [75, 5, 20, 55], aL: [35, -15, -45, 15], ikR: { to: 'hand.L' }, ikL: { to: 'arm.R' } };
  // promenade: both open to the lead's left and travel side by side
  var PROM_L = M(HOLD_L, { x: 0.02, z: -0.15, yaw: 45, ht: 15, aL: [45, -5, 35, 5] });
  var PROM_F = M(HOLD_F, { x: -0.02, z: 0.15, yaw: 135, ht: -15, aR: [45, -5, 35, 5],
    aL: [115, -20, 115, -10], ikL: null });
  // close embrace: his arms around her back, hers around his neck
  var EMB_L = { x: 0, z: -0.105, yaw: 0, ht: 10, hp: 8, aL: [40, -25, -60, -5], aR: [40, -25, -60, -5],
    ikL: { to: 'back.R' }, ikR: { to: 'back.L' } };
  var EMB_F = { x: 0, z: 0.105, yaw: 180, ht: -12, hp: -12, lean: -3, aL: [30, 40, -50, 30], aR: [30, 40, -50, 30],
    ikL: { to: 'neck.R' }, ikR: { to: 'neck.L' } };
  // facing each other at distance d
  function FACE_L(d) { return { x: 0, z: -d, yaw: 0 }; }
  function FACE_F(d) { return { x: 0, z: d, yaw: 180 }; }
  // hand joins (both sides must name each other)
  var JL_L = { ikL: { to: 'hand.R' } }, JL_F = { ikR: { to: 'hand.L' } };   // his left + her right
  var JR_L = { ikR: { to: 'hand.L' } }, JR_F = { ikL: { to: 'hand.R' } };   // his right + her left
  var LOW = [25, -45, 10, -30], RAISED = [35, 62, 15, 82], WIDE = [90, 6, 90, 12], OUT_LOW = [105, -30, 105, -20];
  var UP = [20, 78, 15, 86];
  var STEP_L = { walk: 1, bob: 1, walkDir: 0 }, STEP_F = { walk: 1, bob: 1, walkDir: 180 };
  var STEP_SIDE = { walk: 0.8, bob: 0.6, walkDir: 90 };
  var PLIE = { lL: [10, -62, 180, -70], lR: [10, -62, 180, -70] };
  // dips: he lunges forward over her, she arches back with her legs reaching towards him
  var DIP_L = { x: 0, z: -0.3, yaw: 0, lean: 30, hp: 18, lL: [0, -38, 180, -82], lR: [180, -58, 180, -60],
    aR: [30, -40, -60, -20], ikR: { to: 'back.L' }, aL: [70, -5, 70, 5], ikL: { to: 'hand.R' } };
  var DIP_F = { x: 0, z: 0.1, yaw: 180, lean: -52, hp: -40, ht: 10, lL: [0, -56, 0, -62], lR: [0, -68, 180, -84],
    aR: [70, -5, 70, 5], ikR: { to: 'hand.L' }, aL: [150, -45, 160, -65] };
  var DIP_DEEP_L = M(DIP_L, { z: -0.34, lean: 44, hp: 25, lL: [0, -26, 180, -76], lR: [180, -45, 180, -46] });
  var DIP_DEEP_F = M(DIP_F, { z: 0.14, lean: -74, hp: -48, lL: [0, -44, 0, -50], lR: [0, -55, 0, -70],
    aL: [160, -60, 170, -75] });
  // lift: he holds her by the waist, she is up with her knees bent
  var LIFT_L = { x: 0, z: -0.085, yaw: 0, lean: -8, hp: -12, aL: [40, -10, -40, 10], aR: [40, -10, -40, 10],
    ikL: { to: 'waist.R' }, ikR: { to: 'waist.L' }, lL: [90, -82, 90, -86], lR: [90, -82, 90, -86] };
  var LIFT_F = { x: 0, z: 0.1, yaw: 180, lift: 0.8, lean: 12, hp: -6, lL: [15, -48, 180, -8], lR: [15, -58, 180, -22],
    aL: [30, 0, -30, -10], ikL: { to: 'shoulder.R' }, aR: [95, 45, 95, 60] };

  var keys = [], lastYaw = 0;
  // Video time of bar.beat on the song's grid (bar 1 beat 1 = first downbeat of the clip).
  // Fractional beats are allowed (e.g. B(9, 2.5) is the "and" after beat 2).
  function B(bar, beat) {
    return CONFIG.VIDEO_OFFSET + CONFIG.BEAT_PHASE + ((bar - 1) * CONFIG.BEATS_PER_BAR + (beat - 1)) * 60 / CONFIG.BPM;
  }
  // K(videoTime, { id, ease, c: { x, z, yaw | dyaw | to [, dir] }, L: [presets], F: [presets], front })
  //   c.to: turn the couple to this heading (mod 360), clockwise unless dir: +1
  function K(vt, o) {
    var c = o.c || {}, yaw, spin;
    if (c.to !== undefined) {
      var dir = c.dir || -1, d = ((c.to - lastYaw) % 360 + 360) % 360;
      if (dir < 0 && d > 0) d -= 360;
      yaw = lastYaw + d; spin = d;
    } else if (c.dyaw !== undefined) { yaw = lastYaw + c.dyaw; spin = c.dyaw; }
    else { yaw = c.yaw !== undefined ? c.yaw : lastYaw; }
    lastYaw = yaw;
    keys.push({
      t: vt - CONFIG.VIDEO_OFFSET, id: o.id, ease: o.ease,
      couple: { x: c.x || 0, z: c.z || 0, yaw: yaw, spin: spin },
      lead: D.apply(null, o.L || []), follow: D.apply(null, o.F || []), front: o.front || 'lead'
    });
  }

  // ---------------- timeline: bar.beat on the song (3/4, 104.9 BPM) ----------------
  // Re-timed from the video at one frame per beat (tools/beatsheet.py). Musical accents sit on
  // the downbeats (tools/accents.js); the big moments land where they land in the video.

  // CLOSED_HOLD_START, bars 1-2: standing in hold, light sway
  K(4.0, { id: 'CLOSED_HOLD_START', c: { yaw: -35 }, L: [HOLD_L], F: [HOLD_F] });
  K(B(1, 2), { c: { yaw: -40, x: 0.03 }, L: [HOLD_L, { side: 4 }], F: [HOLD_F, { side: -4 }] });
  K(B(2, 1), { c: { yaw: -52, x: -0.03 }, L: [HOLD_L, { side: -4 }], F: [HOLD_F, { side: 4 }] });
  K(B(2, 3), { c: { yaw: -68, x: 0.02 }, L: [HOLD_L, { side: 2 }], F: [HOLD_F, { side: -2 }] });

  // WALTZ_TURN_1, bars 3-7: rotating waltz, clockwise, ~60 deg/s; his back to camera on 4.2 and 8.1
  K(B(3, 1), { id: 'WALTZ_TURN_1', c: { yaw: -90 }, L: [HOLD_L, STEP_L, { walk: 0.6, bob: 0.6 }], F: [HOLD_F, STEP_F, { walk: 0.6, bob: 0.6 }] });
  K(B(4, 2), { ease: 'in', c: { dyaw: -69 }, L: [HOLD_L, STEP_L], F: [HOLD_F, STEP_F] });
  K(B(6, 1), { ease: 'lin', c: { dyaw: -173, x: 0.05 }, L: [HOLD_L, STEP_L, { lean: 4 }], F: [HOLD_F, STEP_F, { lean: -10 }] });
  K(B(8, 1), { ease: 'lin', c: { dyaw: -208, x: -0.05 }, L: [HOLD_L, STEP_L], F: [HOLD_F, STEP_F] });

  // WALTZ_TRAVEL, bars 8-13: keep turning on a small orbit, then promenade (10.1 facing the
  // camera, 11.1 travelling left, 11.3-13.1 heading away)
  K(B(9, 1), { id: 'WALTZ_TRAVEL', ease: 'lin', c: { dyaw: -104, x: 0.3, z: 0.15 }, L: [HOLD_L, STEP_L], F: [HOLD_F, STEP_F] });
  K(B(10, 1), { c: { to: -90, x: 0.25, z: 0 }, L: [PROM_L, STEP_L, { walk: 0.6 }], F: [PROM_F, STEP_L, { walk: 0.6 }] });
  K(B(11, 1), { c: { dyaw: -45, x: -0.3 }, L: [PROM_L, STEP_L], F: [PROM_F, STEP_L] });
  K(B(12, 1), { c: { dyaw: -90, x: -0.2 }, L: [PROM_L, STEP_L], F: [PROM_F, STEP_L, { ht: 20 }] });
  K(B(13, 1), { c: { dyaw: -45, x: 0 }, L: [PROM_L, STEP_L, { walk: 0.5 }], F: [PROM_F, STEP_L, { walk: 0.5, ht: 20 }] });

  // RELEASE_OPEN, 13.2-14.3: she spins out to arm's length, he offers his hand
  K(B(13, 2), { id: 'RELEASE_OPEN', c: { dyaw: -20, x: 0.05 }, L: [FACE_L(0.2), JL_L, { aL: RAISED, aR: [60, -60, 40, -50] }],
    F: [FACE_F(0.3), JL_F, { yaw: 0, spin: 180, ht: -20, aR: RAISED, aL: [100, -30, 100, -20] }] });
  K(B(14, 1), { c: { dyaw: -160, x: 0.1 }, L: [FACE_L(0.32), JL_L, { aL: [45, -20, 30, -5] }],
    F: [FACE_F(0.5), JL_F, { yaw: 180, spin: 180, aR: [45, -20, 30, -5], aL: [100, -20, 100, -10] }] });
  K(B(14, 3), { c: { x: 0.05 }, L: [FACE_L(0.38), JL_L, { aL: [40, -20, 20, -10], ht: 0 }],
    F: [FACE_F(0.42), JL_F, { aR: [40, -20, 20, -10], aL: OUT_LOW }] });

  // UNDERARM_TURNS, bars 15-16: she turns under his raised arm (15.1-15.3), then he turns
  // under his own arm (16.1-16.3)
  K(B(15, 1), { id: 'UNDERARM_TURNS', L: [FACE_L(0.3), JL_L, { aL: RAISED }], F: [FACE_F(0.22), JL_F, { aR: RAISED, aL: [60, -50, 40, -40] }] });
  K(B(15, 3), { L: [FACE_L(0.3), JL_L, { aL: RAISED }], F: [FACE_F(0.2), JL_F, { spin: 360, aR: RAISED, aL: [60, -50, 40, -40] }] });
  K(B(16, 1), { L: [FACE_L(0.25), JL_L, { aL: RAISED }], F: [FACE_F(0.4), JL_F, { aR: [40, 30, 30, 50], aL: OUT_LOW }] });
  K(B(16, 3), { L: [FACE_L(0.25), JL_L, { spin: -360, aL: UP, aR: [60, -50, 40, -40] }], F: [FACE_F(0.4), JL_F, { aR: [40, 40, 30, 60], aL: OUT_LOW }] });
  K(B(17, 1), { L: [FACE_L(0.3), JL_L, { aL: LOW, aR: [60, -50, 30, -35] }], F: [FACE_F(0.38), JL_F, { aR: LOW, aL: OUT_LOW }] });

  // OPEN_STEPS_1, 17.2-19.3: side by side facing the camera, then open at arm's length, swaying
  var SBS_L = { x: 0, z: -0.27, yaw: 90, ht: -15, aR: [60, -50, 30, -35], aL: OUT_LOW, ikR: { to: 'hand.L' } };
  var SBS_F = { x: 0, z: 0.27, yaw: 90, ht: 15, aL: [60, -50, 30, -35], aR: OUT_LOW, ikL: { to: 'hand.R' } };
  var SW_L = M(FACE_L(0.42), JL_L, { aL: [40, -15, 25, -5], aR: [100, -25, 100, -15] });
  var SW_F = M(FACE_F(0.42), JL_F, { aR: [40, -15, 25, -5], aL: [105, 12, 105, 22] });
  K(B(17, 2), { id: 'OPEN_STEPS_1', L: [SBS_L, STEP_SIDE], F: [SBS_F, STEP_SIDE] });
  K(B(18, 1), { c: { x: -0.1 }, L: [SBS_L, STEP_SIDE, { side: 5 }], F: [SBS_F, STEP_SIDE, { side: 5 }] });
  K(B(18, 3), { c: { x: 0.05 }, L: [SW_L, STEP_SIDE], F: [SW_F, STEP_SIDE, { aL: OUT_LOW }] });
  K(B(19, 2), { c: { x: -0.05 }, L: [SW_L, STEP_SIDE, { side: 4 }], F: [SW_F, STEP_SIDE, { side: -4, aL: OUT_LOW }] });
  K(B(19, 3), { c: { x: 0 }, L: [SW_L, STEP_SIDE], F: [SW_F, STEP_SIDE, { twist: 25, side: -6 }] });

  // TRAVEL_STEPS, 20.1-22.1: step in holding both hands, pass each other (20.2) to stand side
  // by side with him on the left (20.3), then quick travelling steps
  var TWO_L = M(FACE_L(0.3), JL_L, JR_L, { aL: LOW, aR: LOW }), TWO_F = M(FACE_F(0.3), JL_F, JR_F, { aL: LOW, aR: LOW });
  var SBL_L = { x: 0, z: -0.27, yaw: -90, ht: 15, aL: [60, -50, 30, -35], aR: [60, -55, 60, -45], ikL: { to: 'hand.R' } };
  var SBL_F = { x: 0, z: 0.27, yaw: -90, ht: -15, aR: [60, -50, 30, -35], aL: OUT_LOW, ikR: { to: 'hand.L' } };
  K(B(20, 1), { id: 'TRAVEL_STEPS', L: [TWO_L, STEP_SIDE, { walk: 1 }], F: [TWO_F, STEP_SIDE, { walk: 1 }] });
  K(B(20, 3), { c: { dyaw: 180 }, L: [SBL_L, STEP_SIDE, { walk: 1 }], F: [SBL_F, STEP_SIDE, { walk: 1, spin: -270 }] });
  K(B(21, 1), { c: { x: -0.35 }, L: [SBL_L, STEP_SIDE, { walk: 1 }], F: [SBL_F, STEP_SIDE, { walk: 1 }] });
  K(B(21, 3), { c: { x: 0.1 }, L: [SBL_L, STEP_SIDE, { walk: 1, side: 4 }], F: [SBL_F, STEP_SIDE, { walk: 1, side: 4 }] });
  K(B(22, 1), { c: { x: 0.35 }, L: [SBL_L, STEP_SIDE, { walk: 0.8 }], F: [SBL_F, STEP_SIDE, { walk: 0.8 }] });

  // OPEN_SWING, 22.2-25.1: face at arm's length, she swings her free arm wide (22.3, 23.3),
  // turns under his arm (24.1), side steps
  K(B(22, 3), { id: 'OPEN_SWING', c: { dyaw: -180, x: 0.15 }, L: [SW_L, STEP_SIDE], F: [SW_F, STEP_SIDE, { spin: 270, twist: 25, side: -6 }] });
  K(B(23, 1), { c: { x: -0.05 }, L: [SW_L, STEP_SIDE, { side: 5, z: -0.36 }], F: [SW_F, STEP_SIDE, { z: 0.36, twist: -10, side: 4, aL: [110, -30, 110, -20] }] });
  K(B(23, 3), { c: { x: 0.1 }, L: [SW_L, STEP_SIDE, { side: -5 }], F: [SW_F, STEP_SIDE, { twist: 25, side: -6 }] });
  K(B(24, 2), { L: [SW_L, { z: -0.3, aL: RAISED }], F: [SW_F, { z: 0.25, spin: 360, aR: RAISED, aL: OUT_LOW }] });
  K(B(24, 3), { c: { x: -0.05 }, L: [SW_L, STEP_SIDE, { side: 4 }], F: [SW_F, STEP_SIDE, { side: 6, aL: [110, -10, 110, 0] }] });
  K(B(25, 1), { c: { x: 0 }, L: [SW_L, { z: -0.45 }], F: [SW_F, { z: 0.45, aL: OUT_LOW }] });

  // REJOIN_SPIN, 25.2-26.2: she comes back in under his arm, then they spin once together
  K(B(25, 3), { id: 'REJOIN_SPIN', L: [FACE_L(0.2), JL_L, { aL: RAISED }], F: [FACE_F(0.18), JL_F, { spin: 360, aR: RAISED, aL: [60, -50, 40, -40] }] });
  K(B(26, 2), { c: { dyaw: -360 }, L: [EMB_L], F: [EMB_F] });

  // LIFT: prep on 26.3, she is up on the downbeat of bar 27, they rotate, down by 29.1
  K(B(26, 3), { id: 'LIFT', L: [LIFT_L, PLIE], F: [LIFT_F, PLIE, { lift: 0, lean: 0, aR: [60, 0, 40, 20] }] });
  K(B(27, 1), { ease: 'out', c: { dyaw: 10 }, L: [LIFT_L], F: [LIFT_F] });
  K(B(28, 1), { ease: 'lin', c: { dyaw: 110 }, L: [LIFT_L, { lean: -10 }], F: [LIFT_F, { lift: 0.86 }] });
  K(B(28, 3), { ease: 'lin', c: { dyaw: 50 }, L: [LIFT_L], F: [LIFT_F, { lift: 0.6 }] });
  K(B(29, 1), { ease: 'out', c: { dyaw: 10 }, L: [LIFT_L, PLIE], F: [LIFT_F, PLIE, { lift: 0, lean: 0, aR: [70, 10, 60, 30] }] });

  // TWIRL_AND_HOLD, 29.2-31.1: quick twirl under his arm, close hold, pivot
  K(B(29, 2), { id: 'TWIRL_AND_HOLD', L: [FACE_L(0.22), JL_L, { aL: RAISED }], F: [FACE_F(0.2), JL_F, { aR: RAISED, aL: [60, -50, 40, -40] }] });
  K(B(30, 1), { L: [FACE_L(0.22), JL_L, { aL: RAISED }], F: [FACE_F(0.2), JL_F, { spin: 360, aR: RAISED, aL: [60, -50, 40, -40] }] });
  K(B(30, 2), { L: [HOLD_L], F: [HOLD_F] });
  K(B(31, 1), { c: { to: -90 }, L: [HOLD_L, { walk: 0.5 }], F: [HOLD_F, { walk: 0.5, walkDir: 180 }] });

  // SIDE_BY_SIDE, 31.2-33.1: facing the camera, her arm goes up (31.3), they lean in (32.2-32.3)
  var SB2_L = M(SBS_L, { z: -0.2, aL: [80, -70, 80, -75] });
  var SB2_F = M(SBS_F, { z: 0.2, aR: [70, 55, 50, 75], ht: 25 });
  K(B(31, 2), { id: 'SIDE_BY_SIDE', c: { x: 0 }, L: [SB2_L], F: [SB2_F] });
  K(B(31, 3), { L: [SB2_L, { side: 3 }], F: [SB2_F, { aR: UP }] });
  K(B(32, 2), { L: [SB2_L, { side: 14, ht: -35, z: -0.16 }], F: [SB2_F, { side: -12, ht: 35, z: 0.16, aR: [80, 20, 70, 40] }] });
  K(B(32, 3), { L: [SB2_L, { side: 12, ht: -30, z: -0.15 }], F: [SB2_F, { side: -10, ht: 30, z: 0.15, aR: [80, 10, 70, 30] }] });
  K(B(33, 1), { L: [{ x: 0, z: -0.42, yaw: 70, aL: OUT_LOW, aR: OUT_LOW }], F: [{ x: 0, z: 0.42, yaw: 110, aL: OUT_LOW, aR: OUT_LOW }] });

  // WIDE_ARMS: arms open on 33.2, full stretch on 33.3
  K(B(33, 2), { id: 'WIDE_ARMS', L: [{ x: 0, z: -0.52, yaw: 62, aL: [90, -30, 90, -20], aR: [90, -30, 90, -20], ht: 15 }],
    F: [{ x: 0, z: 0.52, yaw: 118, aL: [90, -30, 90, -20], aR: [90, -30, 90, -20], ht: -15 }] });
  K(B(33, 3), { L: [{ x: 0, z: -0.55, yaw: 60, aL: WIDE, aR: WIDE, ht: 20 }], F: [{ x: 0, z: 0.55, yaw: 120, aL: WIDE, aR: WIDE, ht: -20, hp: -10 }] });

  // SPIN_CATCH, bar 34: she spins in with an arm up (34.1-34.3), caught on 35.1
  K(B(34, 1), { id: 'SPIN_CATCH', L: [{ x: 0, z: -0.5, yaw: 50, aL: WIDE, aR: WIDE }], F: [{ x: 0, z: 0.45, yaw: 120, aR: UP, aL: [70, -40, 40, -30] }] });
  K(B(34, 3), { c: { dyaw: -60 }, L: [{ x: 0, z: -0.3, yaw: 20, aL: [70, -10, 50, 0], aR: [70, -10, 50, 0] }],
    F: [{ x: 0, z: 0.22, yaw: 120, spin: -360, aR: UP, aL: [70, -40, 40, -30] }] });
  K(B(35, 1), { c: { dyaw: -120 }, L: [EMB_L], F: [EMB_F, { aR: [60, 20, 40, 40], ikR: null }] });

  // DIP_1: down on 35.2, held through 35.3
  K(B(35, 2), { id: 'DIP_1', L: [DIP_L], F: [DIP_F] });
  K(B(35, 3), { L: [DIP_L, { lean: 33 }], F: [DIP_F, { lean: -56 }] });

  // EMBRACE_TURN, 36.1-38.1: up into the embrace, her free arm out, slow turn, face to face
  K(B(36, 1), { id: 'EMBRACE_TURN', L: [EMB_L], F: [EMB_F, { ikR: null, aR: [80, -10, 80, 0] }] });
  K(B(36, 2), { c: { dyaw: -90 }, L: [EMB_L], F: [EMB_F, { ikR: null, aR: [95, 0, 95, 8] }] });
  K(B(37, 1), { ease: 'lin', c: { dyaw: -90 }, L: [EMB_L, { walk: 0.5 }], F: [EMB_F, { ikR: null, aR: [95, 5, 95, 15], walk: 0.5, walkDir: 180 }] });
  K(B(37, 3), { ease: 'lin', c: { dyaw: -90 }, L: [EMB_L, { walk: 0.5 }], F: [EMB_F, { walk: 0.5, walkDir: 180 }] });
  K(B(38, 1), { ease: 'out', c: { dyaw: -90 }, L: [EMB_L], F: [EMB_F] });

  // HUG_STEP, 38.2-39.1: hug, small step apart (38.3) and back together (39.1)
  K(B(38, 2), { id: 'HUG_STEP', c: { dyaw: -60 }, L: [EMB_L], F: [EMB_F] });
  K(B(38, 3), { c: { dyaw: -60 }, L: [EMB_L, { z: -0.22, ikL: { to: 'waist.R' }, ikR: { to: 'waist.L' } }],
    F: [EMB_F, { z: 0.22, ikL: { to: 'shoulder.R' }, ikR: { to: 'shoulder.L' } }] });
  K(B(39, 1), { c: { dyaw: -60 }, L: [EMB_L], F: [EMB_F] });

  // LEG_POP: her leg goes up behind her on 39.3, peak 40.1, held to 40.3
  K(B(39, 3), { id: 'LEG_POP', L: [EMB_L, { lean: 2 }], F: [EMB_F, { lean: 3, lR: [178, -82, 180, 10] }] });
  K(B(40, 1), { L: [EMB_L, { lean: 3 }], F: [EMB_F, { lean: 4, lR: [178, -78, 180, 50] }] });
  K(B(40, 3), { L: [EMB_L, { lean: 3 }], F: [EMB_F, { lean: 4, lR: [178, -78, 180, 45] }] });

  // EMBRACE_SWAY, 41.1-42.3: tight embrace, nose to nose, slow sway side to side
  var NOSE_L = M(EMB_L, { ht: 0, hp: 12 }), NOSE_F = M(EMB_F, { ht: 0, hp: -8 });
  K(B(41, 1), { id: 'EMBRACE_SWAY', c: { x: 0.05 }, L: [NOSE_L, { side: 5 }], F: [NOSE_F, { side: -5 }] });
  K(B(41, 3), { c: { x: -0.05 }, L: [NOSE_L, { side: -5 }], F: [NOSE_F, { side: 5 }] });
  K(B(42, 2), { c: { x: 0.05 }, L: [NOSE_L, { side: 5 }], F: [NOSE_F, { side: -5 }] });
  K(B(42, 3), { c: { dyaw: -90, x: 0 }, L: [NOSE_L], F: [NOSE_F] });

  // DIP_FINAL: going down on 43.1, deep on 43.3, held through bar 44
  K(B(43, 1), { id: 'DIP_FINAL', c: { dyaw: -90 }, L: [DIP_L], F: [DIP_F] });
  K(B(43, 3), { L: [DIP_DEEP_L], F: [DIP_DEEP_F] });
  K(B(44, 2), { L: [DIP_DEEP_L, { lean: 46 }], F: [DIP_DEEP_F, { lean: -76 }] });

  // RECOVER (added): rise out of the dip and return exactly to the start pose -> seamless loop
  K(80.0, { id: 'RECOVER', c: { to: -35 }, L: [HOLD_L], F: [HOLD_F] });

  var moves = [
    [4, 'CLOSED_HOLD_START'], [B(3, 1), 'WALTZ_TURN_1'], [B(8, 1), 'WALTZ_TRAVEL'], [B(13, 2), 'RELEASE_OPEN'],
    [B(15, 1), 'UNDERARM_TURNS'], [B(17, 2), 'OPEN_STEPS_1'], [B(20, 1), 'TRAVEL_STEPS'], [B(22, 2), 'OPEN_SWING'],
    [B(25, 2), 'REJOIN_SPIN'], [B(26, 3), 'LIFT'], [B(29, 2), 'TWIRL_AND_HOLD'], [B(31, 2), 'SIDE_BY_SIDE'],
    [B(33, 2), 'WIDE_ARMS'], [B(34, 1), 'SPIN_CATCH'], [B(35, 1.5), 'DIP_1'], [B(36, 1), 'EMBRACE_TURN'],
    [B(38, 2), 'HUG_STEP'], [B(39, 3), 'LEG_POP'], [B(41, 1), 'EMBRACE_SWAY'], [B(42, 3), 'DIP_FINAL'], [B(44, 2), 'RECOVER']
  ];
  keys.sort(function (a, b) { return a.t - b.t; });
  return { keys: keys, moves: moves, D: D, B: B };
})();

if (typeof module !== 'undefined') module.exports = Choreo;
