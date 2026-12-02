// Small DOM-free helpers: seeded PRNG, hashing, easing, colours.
var U = (function () {
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Stateless hash of up to 3 integers -> [0, 1)
  function hash3(a, b, c) {
    var h = Math.imul((a | 0) ^ 0x9E3779B1, 0x85EBCA6B);
    h = Math.imul(h ^ ((b | 0) + 0x632BE5AB), 0xC2B2AE35);
    h = Math.imul(h ^ ((c | 0) + 0x27D4EB2F), 0x165667B1);
    h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12;
    return (h >>> 0) / 4294967296;
  }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, u) { return a + (b - a) * u; }
  function smoothstep(u) { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }
  function mod(a, n) { return ((a % n) + n) % n; }

  var hexCache = {};
  function rgb(hex) {
    var c = hexCache[hex];
    if (c) return c;
    var n = parseInt(hex.slice(1), 16);
    c = hexCache[hex] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    return c;
  }
  function toHex(r, g, b) {
    return '#' + ((1 << 24) | (clamp(Math.round(r), 0, 255) << 16) |
      (clamp(Math.round(g), 0, 255) << 8) | clamp(Math.round(b), 0, 255)).toString(16).slice(1);
  }
  // Brightness-scaled colour, quantised to 1/20 steps so draw calls batch well.
  var shadeCache = {};
  function shade(hex, k) {
    k = Math.round(clamp(k, 0, 1.6) * 20);
    var key = hex + k, c = shadeCache[key];
    if (c) return c;
    var f = k / 20, p = rgb(hex);
    if (f <= 1) c = toHex(p[0] * f, p[1] * f, p[2] * f);
    else { var w = f - 1; c = toHex(p[0] + (255 - p[0]) * w, p[1] + (255 - p[1]) * w, p[2] + (255 - p[2]) * w); }
    shadeCache[key] = c;
    return c;
  }
  function mix(h1, h2, u) {
    var a = rgb(h1), b = rgb(h2);
    return toHex(lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u));
  }

  return { mulberry32: mulberry32, hash3: hash3, clamp: clamp, lerp: lerp, smoothstep: smoothstep,
    mod: mod, rgb: rgb, shade: shade, mix: mix };
})();

if (typeof module !== 'undefined') module.exports = U;
