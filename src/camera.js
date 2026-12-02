// Fixed perspective camera for the whole scene. DOM-free.
//
// Camera world frame: X right, Y up, Z towards the viewer; the camera stands at (0, h, 0) and
// looks along -Z, pitched down so the horizon lands on CONFIG.CAMERA.HORIZON_Y. Distances are
// metres; screen positions are character cells (col, row).
if (typeof require !== 'undefined' && typeof module !== 'undefined') { var CONFIG = require('./config.js'); }

function Camera(cols, rows, aspect, h) {
  var C = CONFIG.CAMERA;
  this.cols = cols; this.rows = rows; this.aspect = aspect;
  this.F = (rows / 2) / Math.tan(C.VFOV * Math.PI / 360);     // focal length in rows
  this.horizonRow = C.HORIZON_Y * rows;
  this.pitch = Math.atan((rows / 2 - this.horizonRow) / this.F); // radians, looking down
  this.sp = Math.sin(this.pitch); this.cp = Math.cos(this.pitch);
  this.h = h || 1.6;
}

// Height that puts a point at depth d on the ground at screen row `row` (centre column).
Camera.prototype.heightFor = function (row, d) {
  var yn = -(row - this.rows / 2) / this.F;
  return d * (this.sp - yn * this.cp);
};

// World point -> [col, row, z] with z = -depth (bigger is nearer).
Camera.prototype.project = function (p) {
  var ry = p[1] - this.h, rz = p[2];
  var depth = -ry * this.sp - rz * this.cp;
  if (depth < 0.05) depth = 0.05;
  var yc = ry * this.cp - rz * this.sp;
  return [this.cols / 2 + (this.F / this.aspect) * p[0] / depth, this.rows / 2 - this.F * yc / depth, -depth];
};

// Camera-space (xc right, yc up, depth forward) -> screen [col, row].
Camera.prototype.projectCam = function (xc, yc, depth) {
  return [this.cols / 2 + (this.F / this.aspect) * xc / depth, this.rows / 2 - this.F * yc / depth];
};

// Ground point (world y = 0) seen through screen cell (col, row); null above the horizon.
Camera.prototype.groundAt = function (col, row) {
  var xn = (col - this.cols / 2) * this.aspect / this.F, yn = -(row - this.rows / 2) / this.F;
  var dy = yn * this.cp - this.sp;               // world y of the ray direction (depth component = 1)
  if (dy >= -1e-4) return null;
  var t = -this.h / dy;
  return { x: t * xn, z: t * (-yn * this.sp - this.cp), depth: t };
};

// Camera-space height of the ground at a given depth (yc of the ground plane there).
Camera.prototype.groundYc = function (depth) { return (depth * this.sp - this.h) / this.cp; };

if (typeof module !== 'undefined') module.exports = Camera;
