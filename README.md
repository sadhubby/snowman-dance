# snowman-dance

A full-screen ASCII Christmas scene in 3D perspective: we watch from a little rise, off to the
right. A big decorated tree with twinkling lights stands close by, snow falls in depth over a
snowfield that recedes to the horizon, and far away a couple waltzes the "Snowman" choreography
in a seamless 76 s loop, synced to the music. Plain HTML + Canvas 2D, no build step, no dependencies, no network calls.

## Run

```bash
python3 -m http.server 8000     # then open http://localhost:8000
```

Live: https://sadhubby.github.io/snowman-dance/ (GitHub Pages, served from `main`; bring your own song, see Audio).

Or just open `index.html` directly. Over `http://` the song loops sample-accurately (Web Audio).
From `file://` browsers block `fetch`, so it falls back to an `<audio loop>` element, which can
leave a tiny gap at the loop point.

The music starts as soon as the page opens, if the browser allows autoplay with sound. Otherwise
the first click, tap or key press starts it, and until then the scene animates silently. To always
autoplay, allow sound for the site: in Firefox, *Site permissions → Autoplay → Allow audio and video*;
in Chrome, *Site settings → Sound → Allow*, or launch it with `--autoplay-policy=no-user-gesture-required`.
`?noauto` turns autoplay off.

## Controls

| Key | Action |
|---|---|
| click / tap, any key | start with music if autoplay was blocked (a click also goes fullscreen) |
| `F` | toggle fullscreen |
| `M` | mute |
| `Space` | pause / resume (music and animation together) |
| `,` / `.` | nudge the dance against the music by -/+ 50 ms (shown in the debug overlay) |
| `O` | choose the song file (see Audio) |
| `D` | debug overlay: time, video time, move name, FPS, grid size, BPM, audio offset |
| `[` / `]` | pose viewer: freeze on the previous / next keyframe |
| `P` | leave the pose viewer and play again |

URL parameters: `?pose=DIP_1` (freeze on a named keyframe), `?vt=63` (freeze at a video time),
`?t=59` (freeze at a dance time), `?debug`, `?nointro`, `?zoom=2` (dancers twice as big, i.e. nearer: authoring aid),
`?bench` (times 60 frames and writes the result into the page title).

## Audio

The music is not in the repository. Put the reference video at `input/dance.mp4` and extract the
76 s loop clip (video 4.0-80.0 s) with:

```bash
ffmpeg -v error -y -ss 4 -t 76 -i input/dance.mp4 -vn \
  -af "afade=t=in:d=0.05,afade=t=out:st=75.95:d=0.05" -c:a libmp3lame -q:a 3 assets/snowman.mp3
```

`assets/` and `input/` are git-ignored: the clip is part of a copyrighted song, for personal
use only. Do not publish it without a licence.

**Without `assets/snowman.mp3`** (e.g. on GitHub Pages) the page asks for the song: drop the mp3 on
the page, or click / press `O` to choose it. The file is decoded in the browser and saved in that
browser's IndexedDB, so later visits on the same browser and device load it by themselves. It is
never uploaded. Clearing the site's data or using a private window forgets it. `O` replaces the
song any time; `X` (with the debug overlay on) forgets it. Space plays without music.

The song is looked for in this order: `assets/snowman.mp3`, then the saved copy, then the prompt.

## Tuning (`src/config.js`)

Everything tunable lives in the `CONFIG` object:

- `AUDIO_OFFSET`: shift the dance against the music (find a value with `,` / `.`, then save it here).
- `BPM`, `BEAT_PHASE`: the beat grid the choreography is written on. They also drive the waltz
  rise-and-fall, the stepping (each foot lands on a beat) and the light twinkle rate.
- `FPS` (60, capped by the display's refresh rate), `ROWS` (64), `FONT`, `FONT_SCALE`, `GLOW`.
- `CAMERA`: `VFOV` (field of view), `YAW` (how far round to the dancers' right we stand, 35°),
  `HORIZON_Y` (where the snowfield meets the sky; sets the camera's pitch).
- `LAYOUT`: screen anchors (rule of thirds) for the tree (axis, star tip, trunk base, width cap)
  and the dancers' feet. World positions and the camera height are derived from them, so moving
  an anchor moves the thing in 3D.
- `TOWN`: the faraway town, hills and pines on the horizon (on/off).
- `GREETING`: when "Merry Christmas / -edg" forms in the sky. `BARS` are start bars (downbeats); `FORM`, `HOLD`
  and `FADE` are in bars. The default is 3 shows of 8 bars each per loop, all ending before the loop seam.
- `COUPLE_HEIGHT_FRAC` (dancers' size, i.e. their distance), `GROUND_RIPPLES` (wind furrows),
  `SNOW` (density, depth range in metres, fall speed), `STARS`, `PALETTE`.

The choreography lives in `src/choreo.js` and is authored **on the song's beat grid**:
`K(B(bar, beat), {...})`, where `B()` turns bar.beat into video time (fractional beats allowed).
Every keyframe sits exactly on a beat. Each move was placed by reviewing the video one frame per
beat (`tools/beatsheet.py`). The big moments land where they do in the trend:
- the lift goes up on the downbeat of bar 27;
- the wide-arms flourish peaks on 33.3;
- the first dip is down on 35.2;
- the leg pop peaks on 40.1;
- the final dip is deep on 43.3.

Poses come from angle presets (closed hold, promenade, embrace, dips, lift...); see the comments
at the top of `src/rig.js` for the angle conventions.

**Tempo: 104.9 BPM in 3/4, first downbeat at 0.156 s.**
- The onset autocorrelation peaks at 70 BPM, the half-bar 6/8 pulse.
- In the wide shots, the dancers' rise-and-fall repeats once per ~1.7 s, i.e. one 3-beat bar.
- `tools/accents.js` showed the song's strong accents fall on beat 1 of the bars. A least-squares
  fit to 36 of those downbeats gives the exact tempo and phase.

**Look.** Everything goes through one fixed perspective camera (`src/camera.js`):
- The tree (about 83% of the screen height) stands about 13 m away on the left.
- The dancers are about 20 m away on the right, about 12% of the screen height, seen from 35° to
  their right and slightly from above, with shadows on the snow. They have slightly stylised
  proportions (shorter legs, longer torso).
- The snowfield is a real ground plane: sparse marks close by, dense and hazy towards the horizon,
  with faint wind furrows converging into the distance.
- Snowflakes are 3D particles between 3 and 60 m away: near ones big, bright and fast, far ones
  small, dim and slow. They pass in front of and behind the tree and the dancers.
- Far away on the horizon: a faint ridge of hills, small pines, and a hazy town with snowy roofs,
  a church, flickering windows and chimney smoke, plus a hamlet at the far left.
- Three times per loop, "Merry Christmas / -edg" gathers out of the stars to the right of the tree
  (forming left to right on a downbeat), twinkles, then dissolves upwards.
- People and snow use a muted, moonlit palette. The tree keeps its own bright colours.

## Files

- `index.html`: page and script order.
- `src/main.js`: the only DOM file (canvas, clock, audio, input, overlays).
- `src/config.js`, `util.js`, `grid.js`, `sky.js`, `greeting.js`, `town.js`, `ground.js`, `tree.js`, `snow.js`: the scene layers.
- `src/camera.js` (perspective camera), `src/rig.js` (3D skeleton, FK, two-bone IK), `choreo.js` (keyframes), `dance.js` (sampling,
  stepping, ponytail spring), `raster.js` (ASCII rasteriser with a depth buffer), `scene.js` (composition).
- Every `src/` file except `main.js` also runs in Node.

## Tools

```bash
node tools/dump.js --t 63 [--couple] [--color]   # render video second 63 (the first dip) in the terminal
node tools/check.js                              # bone lengths, ground contact, joint speeds, loop seam
python3 tools/sheet.py out/s.png 4 80 1 10       # contact sheet of the dancers (needs Pillow)
python3 tools/compare.py out/c.png 27 29 31      # reference frame vs. render (needs Chrome + Pillow)
tools/shot.sh out/x.png 1920 1080 "vt=63&nointro"  # headless Chrome screenshot
```

Timing tools (need `assets/snowman.mp3` and frames from `input/dance.mp4`):

```bash
ffmpeg -v error -i assets/snowman.mp3 -ac 1 -ar 11025 -f f32le - | node tools/accents.js 45   # strongest accents as bar.beat
ffmpeg -v error -ss 4 -t 76.2 -i input/dance.mp4 -vf scale=256:144 -q:v 4 -start_number 0 ref/f25/f_%05d.jpg
python3 tools/beatsheet.py out/beats_%d.png 8     # the video, one tile per beat, labelled bar.beat
```

`tools/sheets.py` builds labelled contact sheets of `ref/` (this ffmpeg build has no `drawtext`),
and `tools/tempo.js`, `bob.js`, `phase.js` and `motion.js` are the tempo-analysis scripts.
