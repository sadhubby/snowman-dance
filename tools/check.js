#!/usr/bin/env node
// Sanity checks over the whole loop: bone lengths, joint speed (teleports), ground, loop seam.
var path = require('path'), src = path.join(__dirname, '..', 'src');
var CONFIG = require(path.join(src, 'config.js')), Dance = require(path.join(src, 'dance.js'));
var Rig = require(path.join(src, 'rig.js'));
var bones = [['shoulderL', 'elbowL', 'upper'], ['elbowL', 'handL', 'fore'], ['shoulderR', 'elbowR', 'upper'], ['elbowR', 'handR', 'fore'],
  ['hipL', 'kneeL', 'thigh'], ['kneeL', 'footL', 'shin'], ['hipR', 'kneeR', 'thigh'], ['kneeR', 'footR', 'shin']];
var dt = 1 / 50, prev = null, worst = { speed: 0 }, problems = [], speeds = [];
function pts(D) { var o = {}; ['lead', 'follow'].forEach(function (w) { Rig.POINTS.forEach(function (p) { o[w + '.' + p] = D[w][p]; }); }); return o; }
for (var t = 0; t <= CONFIG.T_LOOP + 1e-9; t += dt) {
  var D = Dance.build(t, {}, 0);
  ['lead', 'follow'].forEach(function (w) {
    var B = D.body[w];
    bones.forEach(function (b) {
      var L = Rig.len(Rig.sub(D[w][b[0]], D[w][b[1]]));
      if (Math.abs(L - B[b[2]]) > 0.005) problems.push('stretch ' + w + ' ' + b[0] + '-' + b[1] + ' ' + L.toFixed(3) + ' vs ' + B[b[2]].toFixed(3) + ' at t=' + t.toFixed(2));
    });
    var minY = Math.min(D[w].footL[1], D[w].footR[1], D[w].toeL[1], D[w].toeR[1]);
    if (minY < -0.02) problems.push('below ground ' + w + ' ' + minY.toFixed(3) + ' at t=' + t.toFixed(2));
  });
  var P = pts(D);
  if (prev) for (var k in P) {
    var v = Rig.len(Rig.sub(P[k], prev[k])) / dt;
    if (v > worst.speed) worst = { speed: v, joint: k, t: t };
    if (v > 9) speeds.push(k + ' ' + v.toFixed(1) + ' m/s at t=' + t.toFixed(2) + ' (video ' + (t + 4).toFixed(2) + ')');
  }
  prev = P;
}
var A = pts(Dance.build(0, {}, 0)), Z = pts(Dance.build(CONFIG.T_LOOP, {}, 0)), seam = 0;
for (var k2 in A) seam = Math.max(seam, Rig.len(Rig.sub(A[k2], Z[k2])));
console.log('bone/ground problems: ' + problems.length); problems.slice(0, 15).forEach(function (p) { console.log('  ' + p); });
console.log('fast joints (>9 m/s): ' + speeds.length); speeds.slice(0, 20).forEach(function (p) { console.log('  ' + p); });
console.log('fastest joint: ' + worst.joint + ' ' + worst.speed.toFixed(2) + ' m/s at video ' + (worst.t + 4).toFixed(2));
console.log('loop seam max joint distance t=0 vs t=' + CONFIG.T_LOOP + ': ' + seam.toExponential(2) + ' m');
var last = Dance.keys[Dance.keys.length - 1], first = Dance.keys[0];
console.log('couple yaw first ' + first.couple.yaw + ' last ' + last.couple.yaw + ' (diff mod 360 = ' + (((last.couple.yaw - first.couple.yaw) % 360) + 360) % 360 + ')');
process.exit(problems.length || seam > 1e-6 ? 1 : 0);
