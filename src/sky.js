// Sky: the gradient is the canvas background (main.js); here only the faint twinkling stars.
if (typeof require !== 'undefined' && typeof module !== 'undefined') {
  var U = require('./util.js'); var CONFIG = require('./config.js');
}

var Sky = {
  build: function (L) {
    var rng = U.mulberry32(CONFIG.SEED + 11), stars = [];
    for (var k = 0; k < CONFIG.STARS; k++) {
      stars.push({
        x: Math.floor(rng() * L.cols), y: Math.floor(rng() * L.horizonRow * 0.92), // sky only, above the horizon
        ch: rng() < 0.75 ? '.' : '+', phase: rng() * 6.283, speed: 0.3 + rng() * 0.9, base: 0.45 + rng() * 0.5
      });
    }
    return stars;
  },
  draw: function (g, stars, w) {
    var col = CONFIG.PALETTE.star;
    for (var k = 0; k < stars.length; k++) {
      var s = stars[k], b = s.base * (0.65 + 0.35 * Math.sin(w * s.speed + s.phase));
      g.put(s.x, s.y, s.ch, U.shade(col, b));
    }
  }
};

if (typeof module !== 'undefined') module.exports = Sky;
