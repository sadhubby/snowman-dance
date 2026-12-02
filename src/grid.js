// Character grid: one char + one colour (+ glow flag) per cell. DOM-free.
if (typeof require !== 'undefined' && typeof module !== 'undefined') { var U = require('./util.js'); }

function Grid(cols, rows) {
  this.cols = cols; this.rows = rows; this.n = cols * rows;
  this.ch = new Array(this.n);
  this.fg = new Array(this.n);
  this.glow = new Uint8Array(this.n);
  this.clear();
}
Grid.prototype.clear = function () {
  this.ch.fill(' '); this.fg.fill(null); this.glow.fill(0);
};
Grid.prototype.put = function (x, y, c, color, glow) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return;
  var i = y * this.cols + x;
  this.ch[i] = c; this.fg[i] = color; this.glow[i] = glow ? 1 : 0;
};
Grid.prototype.get = function (x, y) {
  if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return ' ';
  return this.ch[y * this.cols + x];
};
Grid.prototype.text = function (x, y, str, color) {
  for (var k = 0; k < str.length; k++) if (str[k] !== ' ') this.put(x + k, y, str[k], color);
};
// Text with an opaque background: spaces erase whatever is below.
Grid.prototype.label = function (x, y, str, color) {
  for (var k = 0; k < str.length; k++) this.put(x + k, y, str[k], color);
};
Grid.prototype.toText = function () {
  var out = [];
  for (var y = 0; y < this.rows; y++) out.push(this.ch.slice(y * this.cols, (y + 1) * this.cols).join('').replace(/\s+$/, ''));
  return out.join('\n');
};
Grid.prototype.toAnsi = function () {
  var out = [];
  for (var y = 0; y < this.rows; y++) {
    var line = '', last = null;
    for (var x = 0; x < this.cols; x++) {
      var i = y * this.cols + x, c = this.ch[i], f = this.fg[i];
      if (c !== ' ' && f && f !== last) { var p = U.rgb(f); line += '\x1b[38;2;' + p[0] + ';' + p[1] + ';' + p[2] + 'm'; last = f; }
      line += c;
    }
    out.push(line + '\x1b[0m');
  }
  return out.join('\n');
};

if (typeof module !== 'undefined') module.exports = Grid;
