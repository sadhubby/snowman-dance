// Composes all layers for one frame into a Grid. DOM-free (used by main.js and tools/dump.js).
// Everything is seen through one fixed perspective camera (camera.js): a big tree close by on
// the left, the dancers far away on the right, the snowfield receding to the horizon.
if (typeof require !== 'undefined' && typeof module !== 'undefined') {
  var CONFIG = require('./config.js'); var U = require('./util.js'); var Grid = require('./grid.js');
  var Camera = require('./camera.js'); var Rig = require('./rig.js');
  var Sky = require('./sky.js'); var Ground = require('./ground.js'); var Tree = require('./tree.js');
  var Snow = require('./snow.js'); var Town = require('./town.js'); var Greeting = require('./greeting.js'); var Dance = require('./dance.js'); var Raster = require('./raster.js');
}

function Scene(cols, rows, aspect) {
  this.L = Scene.layout(cols, rows, aspect);
  this.grid = new Grid(cols, rows);
  this.stars = Sky.build(this.L);
  this.ground = Ground.build(this.L);
  this.town = Town.build(this.L, this.ground.prof);
  this.greeting = Greeting.build(this.L);
  this.tree = Tree.build(this.L, null);
  this.snow = Snow.build(this.L);
  this.hair = {};
  this.buf = null;
}

Scene.layout = function (cols, rows, aspect) {
  var LY = CONFIG.LAYOUT;
  var cam = new Camera(cols, rows, aspect);
  // Dancers: their distance sets their size (COUPLE_HEIGHT_FRAC of the screen); the camera
  // height then puts their feet on COUPLE_FEET_Y.
  // Portrait / narrow screens: nudge the dancers right and a little smaller so they clear the tree.
  var narrow = cols * aspect < rows;
  var coupleCol = (narrow ? LY.COUPLE_X_NARROW : LY.COUPLE_X) * cols, feetRow = LY.COUPLE_FEET_Y * rows;
  var d = cam.F * CONFIG.LEAD_HEIGHT / (CONFIG.COUPLE_HEIGHT_FRAC * (narrow ? 0.85 : 1) * rows);
  cam.h = cam.heightFor(feetRow, d);
  var A = cam.groundAt(coupleCol, feetRow);
  // Tree: a billboard standing on the ground under its base; capped in width on narrow screens.
  var treeBaseRow = LY.TREE_BASE_Y * rows, fullH = (LY.TREE_BASE_Y - LY.TREE_TOP_Y) * rows;
  var treeH = fullH, treeW = treeH * LY.TREE_WH / aspect;
  if (treeW > LY.TREE_MAX_W * cols) { treeW = LY.TREE_MAX_W * cols; treeH = treeW * aspect / LY.TREE_WH; }
  var T = cam.groundAt(LY.TREE_X * cols, treeBaseRow);
  var rpm = cam.F / A.depth;
  return {
    cols: cols, rows: rows, aspect: aspect, cam: cam, s: treeH / fullH,
    horizonRow: cam.horizonRow,
    treeCol: LY.TREE_X * cols, treeTopRow: treeBaseRow - treeH, treeBaseRow: treeBaseRow,
    treeH: treeH, treeW: treeW, trunkW: Math.max(3, Math.round(treeW * 0.045) * 2 + 1), treeDepth: T.depth,
    coupleCol: coupleCol, feetRow: feetRow, anchor: [A.x, 0, A.z], coupleDepth: A.depth,
    rpm: rpm, cpm: rpm / aspect, viewRot: Rig.rotY(-CONFIG.CAMERA.YAW)
  };
};

// Dancer world (authored for a straight-on camera) -> rotated to the camera's angle -> screen.
Scene.prototype.view = function () {
  var L = this.L, cam = L.cam, R = L.viewRot, A = L.anchor;
  return {
    project: function (p) { var q = Rig.ap(R, p); return cam.project([q[0] + A[0], q[1], q[2] + A[2]]); },
    rpm: L.rpm, cpm: L.cpm, aspect: L.aspect
  };
};

// t: dance time (s, 0..T_LOOP). w: wall time (s) for snow / twinkle. opts: { dt, noSnow }
Scene.prototype.render = function (t, w, opts) {
  opts = opts || {};
  var g = this.grid, L = this.L, snow = !opts.noSnow;
  g.clear();
  Sky.draw(g, this.stars, w);
  Greeting.draw(g, this.greeting, t, w);
  Town.draw(g, this.town, w);
  Ground.draw(g, this.ground, w);
  // back to front: snow behind the dancers, dancers, snow between them and the tree, the tree,
  // then the flakes nearer than the tree
  var behind = L.coupleDepth + 1.5;
  if (snow) Snow.draw(g, this.snow, w, behind, 1e9, null);
  var D = Dance.build(t, this.hair, opts.dt || 0);
  var r = Raster.drawCouple(g, this.view(), D, this.buf);
  this.buf = r.buf;
  if (snow) Snow.draw(g, this.snow, w, L.treeDepth, behind, r.box);
  Tree.draw(g, this.tree, w);
  Ground.drawDrift(g, this.ground, L);
  if (snow) Snow.draw(g, this.snow, w, 0, L.treeDepth, r.box);
  return { grid: g, dance: D, box: r.box, move: Dance.moveAt(t) };
};

if (typeof module !== 'undefined') module.exports = Scene;
