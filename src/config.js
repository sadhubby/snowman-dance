// All tunables for the scene. Classic script (global CONFIG) and a Node module.
var CONFIG = {
  ROWS: 64,                 // logical character rows (always)
  FPS: 60,                  // render rate cap (the display's refresh rate limits it too)
  BPM: 104.895,             // 3/4 waltz, 1 bar = 1.716 s (fitted to the song's downbeat accents, see README)
  BEATS_PER_BAR: 3,
  BEAT_PHASE: 0.156,        // seconds: first downbeat (bar 1 beat 1) in the audio clip
  AUDIO_OFFSET: 0.0,        // seconds added to the clock before sampling the dance (',' / '.' nudge it)
  T_LOOP: 76.0,             // audio clip length = dance loop length (video 4.0-80.0 s)
  VIDEO_OFFSET: 4.0,        // dance time t = video time - 4.0
  SEED: 1225,
  FONT: 'ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace',
  FONT_SCALE: 1.3,          // glyph size relative to the cell height
  GLOW: true,               // soft glow on tree lights (auto-disabled if the frame rate drops)

  // One fixed perspective camera: we watch from the dancers' front-right, from a little rise.
  CAMERA: {
    VFOV: 40,               // vertical field of view, degrees
    YAW: 35,                // degrees: the camera stands this far round to the dancers' right
    HORIZON_Y: 0.40         // where the snowfield meets the sky (camera pitch follows from this)
  },

  // Screen anchors (rule of thirds). World positions are derived through the camera.
  LAYOUT: {
    X1: 1 / 3, X2: 2 / 3, Y1: 1 / 3, Y2: 2 / 3,
    TREE_X: 1 / 3,          // tree axis (the tree is near the camera, on the left)
    TREE_TOP_Y: 0.05,       // star tip
    TREE_BASE_Y: 0.88,      // trunk base, low on screen = close to us
    TREE_WH: 0.74,          // tree width / height in pixels, keeps it proportionate on any aspect
    TREE_MAX_W: 0.60,       // narrow screens: cap the tree's width (it shrinks, base anchored)
    COUPLE_X: 2 / 3,        // dancers stand on the ground under this column...
    COUPLE_X_NARROW: 0.75,  // ...or this one on portrait screens (and 15% smaller), clear of the tree
    COUPLE_FEET_Y: 0.70     // ...and this row (their middle lands near the bottom-right thirds point)
  },
  COUPLE_HEIGHT_FRAC: 0.12, // lead height as a fraction of the screen height (sets their distance)
  LEAD_HEIGHT: 1.80,
  FOLLOW_HEIGHT: 1.68,
  GROUND_RIPPLES: true,     // faint wind ripples in the snow (perspective lines towards the horizon)

  SNOW: {
    DENSITY: 1 / 35,        // particles per screen cell
    DEPTH: [3, 60],         // metres from the camera
    SPEED: [0.9, 1.6],      // fall speed, m/s (near flakes look fast, far ones slow)
    COUPLE_SKIP: 0.75       // fraction of flakes in front of the dancers hidden over them
  },
  STARS: 60,
  TOWN: true,               // a faraway town, hills and pines along the horizon
  // "Merry Christmas / -edg" forms in the sky: start bars (downbeats), then FORM / HOLD / FADE in bars.
  // 3 x 8 bars inside the 76 s loop, so it repeats identically with the music.
  GREETING: { BARS: [3, 18, 33], FORM: 2, HOLD: 4, FADE: 2 },

  PALETTE: {
    skyTop: '#04060d', skyHorizon: '#0b1330',
    groundTop: '#141d3a', groundBottom: '#1d2a52',
    star: '#5b6a99',
    // snow and people: muted, cool moonlit tints (the tree keeps its own bright colours)
    snowFar: '#5f6f99', snowNear: '#c3cee6',
    snowSurface: '#c9d3ea', snowBody: '#9fb0d4', snowShadow: '#62739f', rock: '#56608a',
    treeDust: '#ffffff',
    snowHaze: '#3c486f',     // far snow fades towards this near the horizon
    green: ['#0f5a2a', '#1f7a3a', '#2fa84f'],
    garland: '#ffd166',
    ornaments: ['#e63946', '#ffd166', '#4cc9f0', '#f72585'],
    lightWarm: '#fff1a8',
    lights: ['#fff1a8', '#ff6b6b', '#7bdff2', '#ffd166', '#c77dff', '#80ffdb'],
    star_: '#ffe066',
    trunk: '#7a4b22',
    sweater: '#9e4450', fleck: '#b9c2d6',
    khaki: '#8d8770', jeans: '#5f7896',
    skin: '#c9ad9a', hairFollow: '#4a3a35', hairLead: '#6e5a4a',
    socks: '#7d3a46',
    shadow: '#3a4a72',
    // faraway town: hazy and muted, barely lifted off the sky
    townHill: '#141c38', townPine: '#1a2645', townWall: '#232c4d', townRoof: '#4a5680',
    townWindow: '#7d6a45', townSmoke: '#2a3354',
    greeting: '#aab8e0',
    ui: '#cfe3ff', uiDim: '#6f84b8'
  }
};

if (typeof module !== 'undefined') module.exports = CONFIG;
