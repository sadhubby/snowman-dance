# PLAN: Full-screen ASCII Christmas scene ("Snowman" waltz)

You are the coding agent. Read this whole file first, then build in the phases in section 9. All decisions are already made. Do not ask the user questions. If something is genuinely ambiguous, pick the default stated here, build it, and list it in your final report.

## 1. What we are building

A single full-screen web page, drawn entirely with ASCII characters in colour:

- A big, green, decorated Christmas tree (ornaments, twinkling lights, star) on the left.
- A couple waltzing in the bottom-right, performing the choreography from the reference video, looped.
- Falling ASCII snow over the whole screen and a snowy ground ("snowland") along the bottom.
- The song "Snowman" by Sia playing in a loop, synced with the dance.

Non-goals: no framework, no bundler, no backend, no external network calls at runtime, no 3D library.

## 2. Inputs

- `input/dance.mp4`: the user's reference video (1280x720, 25 fps, 108.36 s). The user must place it there. If missing, stop and tell them to put it there; do not search for it.
- What is in the video (verified):
  - 0:00-0:04 logo intro
  - **0:04-0:80 the full waltz routine (the part we copy)**
  - 0:80-0:96 the couple talking to camera
  - after that, an end card
- The camera cuts between wide shots, close-ups and back views. Use the wide shots for overall motion and the close-ups for arm and hold detail.
- Music: quiet intro 0:04-0:07, full volume from about 0:07, ends at 0:80.
- The couple's look, for colouring only: both wear red-and-white Nordic sweaters. The lead is in khaki trousers and the follow in light-blue jeans with a long dark-brown ponytail.

## 3. Asset prep (run first; ffmpeg is required)

```bash
mkdir -p assets ref tools src out

# 3a. Reference frames: 1 per video-second, named by VIDEO second (v_0005.jpg = video time 5 s)
ffmpeg -v error -i input/dance.mp4 -vf "fps=1,scale=960:-1" -start_number 0 ref/v_%04d.jpg

# 3b. Contact sheets with burned-in timestamps (4x4 per image), handy for reviewing moves
ffmpeg -v error -ss 4 -t 76 -i input/dance.mp4 \
  -vf "fps=1,scale=320:-1,drawtext=text='%{pts\:hms}':x=6:y=6:fontsize=22:fontcolor=yellow:box=1:boxcolor=black@0.6,tile=4x4" \
  -q:v 3 ref/sheet_%02d.jpg
# NOTE: timestamps on these sheets start at 0 = video second 4. Real video time = shown + 4 s.

# 3c. Audio loop clip = video 4.0-80.0 s (76 s). Short fades avoid a click at the loop seam.
ffmpeg -v error -y -ss 4 -t 76 -i input/dance.mp4 -vn \
  -af "afade=t=in:d=0.05,afade=t=out:st=75.95:d=0.05" -c:a libmp3lame -q:a 3 assets/snowman.mp3
```

Definitions used everywhere below:

- `T_LOOP = 76.0` seconds.
- **Dance time `t`** = audio clip time = video time minus 4.0.
- All timestamps in section 7 are **video time**. Convert with `t = video_time - 4.0`.

Copyright note: `assets/snowman.mp3` is a clip of a copyrighted song taken from the user's own video. It is for the user's personal use. Add `assets/` and `input/` to `.gitignore`, and in the final report remind the user not to publish it publicly without a licence.

## 4. Locked technical decisions

| Topic | Decision |
|---|---|
| Stack | Plain HTML + classic `<script>` files (no ES modules, so it works from `file://`). Vanilla JS, Canvas 2D. No dependencies. |
| Files | `index.html`, `src/*.js`, `assets/snowman.mp3`, `tools/dump.js`, `.gitignore`, `README.md` |
| Node compatibility | Every file in `src/` except `main.js` must be DOM-free and end with `if (typeof module !== 'undefined') module.exports = ...`. This lets `tools/dump.js` render any moment as plain text in the terminal for verification. |
| Rendering | One `<canvas>` filling the viewport (`100vw x 100vh`, `devicePixelRatio` aware, `body{margin:0;overflow:hidden;background:#05070f}`). A logical character grid is drawn with `fillText`. Only non-space cells are drawn, batched by colour. |
| Grid | `ROWS = 64` always. `cellH = viewportHeight / 64`. `cellW = cellH * measuredCharAspect` (measure with `measureText('M')` in the chosen monospace font). `cols = ceil(viewportWidth / cellW)`. Rebuild on `resize`. The composition is therefore identical at every screen size, and the scene must cover the entire viewport with no bars. |
| Font | `ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace`. ASCII characters only (no emoji or wide Unicode; the star is built from `* | / \ .`). |
| Frame rate | Render at 20 fps (retro feel). Pose sampling and snow physics use real elapsed time. |
| Time source | `audio.currentTime` when playing, otherwise `performance.now()`. `t = (clock + AUDIO_OFFSET) mod T_LOOP`. |
| Layer order (back to front) | sky, far snow, tree, ground, couple, near snow, debug overlay |
| Seeded randomness | Use a small seeded PRNG (mulberry32, seed 1225) so the tree and ground look the same on every resize and reload. |
| Config | One `CONFIG` object at the top of `src/config.js` holds every tunable: `ROWS`, `FPS`, `BPM`, `AUDIO_OFFSET`, `T_LOOP`, `LAYOUT`, `PALETTE`, snow density, couple height. |

## 5. Layout (rule of thirds; fractions of the viewport)

Let `X1 = 1/3`, `X2 = 2/3`, `Y1 = 1/3`, `Y2 = 2/3`. Put all of these in `CONFIG.LAYOUT`:

- **Ground line (top edge of the snowland):** `y = 0.78`. The ground fills from there to the bottom edge.
- **Tree:**
  - horizontal centre line at `x = X1`
  - star tip at `y = 0.10`
  - trunk base at `y = 0.82`
  - base width about 30% of the viewport width, scaled so the tree stays proportionate
  - The upper-left intersection (X1, Y1) must land on the upper foliage and the lower-left intersection (X1, Y2) on the lower foliage, so the tree sits on both left-hand intersections.
- **Couple:**
  - the couple's centre of mass (between the two torsos in closed hold) sits on the **bottom-right intersection (X2, Y2)**
  - feet rest on the snowland at about `y = 0.85`
  - figure height is about 30% of the viewport height (about 19 rows)
  - The couple moves a small amount around that anchor during the dance (see section 7), within +/- 6% of the viewport width.
- **Empty space:** keep the top-right quarter free of sprites (snow only), so the composition stays balanced.
- **Narrow or portrait screens:** `s = min(1, cols / 150)`. Multiply tree and couple size by `s` and keep the same fractional anchors.

## 6. Scene layers

### 6.1 Sky
Vertical gradient from `#04060d` (top) to `#0b1330` (horizon), drawn as the canvas background colour, not characters. Add about 60 faint static stars: `.` and `+` in `#5b6a99`, in the top 60% only, with a slow random twinkle. Optional stretch: a moon built from `( )` characters in the upper right.

### 6.2 Snowland (ground)
- Surface profile: `h(x) = base + 1.2*sin(x*0.07) + 0.8*sin(x*0.19+1.3) + 0.5*sin(x*0.41)` rows, so it undulates gently.
- Surface row uses `~ ^ . _` in `#ffffff`. Rows below use `. , '` in `#dfe9ff`, with sparse shadow cells in `#8fa4d6`.
- Add 10-14 small snow mounds and a few small tufts or rocks (`.:'`) for variety.
- The tree trunk and the couple's feet must visually stand in the snow (overdraw a few snow chars over the bottom edge of the trunk).
- A very slow shimmer: about 2% of ground cells swap characters every second.

### 6.3 Tree (procedural, so it scales to any size)
- Build the tree as 5 tiers of triangular foliage, each tier wider than the one above it, plus a trunk and a small mound of snow at its base. Each foliage row has width `2*r+1` and uses `/` and `\` at the edges and a fill of `* ^ & % #` in three greens: `#0f5a2a`, `#1f7a3a`, `#2fa84f`. Add a little random jitter at the edges so it looks organic. Add faint white snow dusting `.` on the left edge of each tier.
- **Garland:** one diagonal spiral line of `~` in gold `#ffd166`, winding down the tree.
- **Ornaments:** about 5% of foliage cells become `o`, `O` or `@` in red `#e63946`, gold `#ffd166`, blue `#4cc9f0`, magenta `#f72585`. They do not move; give each a very slight brightness pulse.
- **Lights:** about 6% of foliage cells become `*` or `.` in warm white `#fff1a8` or multicolour. Each light has its own phase, and the set twinkles with a sine wave at about 1-2 Hz. Use three alternating groups so it reads as real fairy lights.
- **Star:** at the top, a yellow `#ffe066` star made from `\|/`, `-*-`, `/|\` (3 rows), pulsing in brightness.
- **Trunk:** `|||` in brown `#7a4b22`, 3-4 rows tall.
- Optional: soft glow around the lights using `ctx.shadowBlur` in the same colour (only if the frame rate holds at 20 fps).

### 6.4 Snow
- Two layers. **Far:** `.` and `,` in `#8fa4d6`, slow, 60% of the flakes. **Near:** `* + o .` in `#ffffff`, faster, 40%.
- Particle count about `cols*rows / 35` in total.
- Each particle has `x, y, vy, phase`. `vy` is 4-8 rows/s for near and 1.5-3 for far. Horizontal drift is `sin(t*0.8 + phase) * 1.5` plus a global wind that changes slowly: `0.6*sin(t*0.1) + 0.4*sin(t*0.37)` cells/s.
- Snow falls across the whole screen. A particle that reaches the ground line plus a random depth (0-8 rows below) is recycled to the top with a new random `x`.
- Near snow is drawn in front of the tree and couple but is kept sparse around the couple so the dance stays readable.

### 6.5 Dev overlay
Toggled with the `D` key: shows the current `t`, video-time equivalent, current move name, FPS, `cols x rows`, and BPM. It is hidden by default.

## 7. The couple and the choreography (the hard part)

### 7.1 Approach: a small 3D skeleton rendered to ASCII
Two articulated figures (lead and follow) are defined as 3D joint positions, rotated around the vertical axis, projected orthographically onto the character grid, and drawn as ASCII "capsules". This gives a real rotating waltz instead of flat sprites.

- Joints per dancer: `head, neck, pelvis, shoulderL, shoulderR, elbowL, elbowR, handL, handR, kneeL, kneeR, footL, footR`.
- Units: metres. Lead height 1.80, follow 1.68. Fixed bone lengths, enforced after interpolation with a simple distance constraint pass so limbs never stretch.
- **Keyframes** are authored as a list of `{ t, name, lead: {...joints}, follow: {...joints}, couple: {x, z, yaw}, front: 'lead'|'follow' }`. Authoring raw coordinates is error-prone, so also write a tiny forward-kinematics helper that takes angles (torso lean and twist, shoulder and elbow angles, hip and knee angles) and returns joints. Prefer authoring with angles.
- `couple` is the shared root: position `(x, z)` on the floor and a `yaw` (rotation about the vertical axis). A turning waltz is mostly `yaw` advancing, plus a small orbit of `(x, z)`.
- Between keyframes interpolate positions with smoothstep (ease in/out). Interpolate `yaw` along the shortest path unless a keyframe explicitly says `spin: +360`.
- Add a gentle waltz "rise and fall" bob of the pelvis height (about 3 cm), in time with `BPM`, in the walking and turning sections only.
- Ponytail: a 3-joint chain attached to the follow's head, with simple spring physics driven by head motion. This is secondary motion for realism; it must never break the pose.

### 7.2 ASCII rasteriser (`src/raster.js`)
- Scale so the lead's height equals `CONFIG.COUPLE_HEIGHT_ROWS` (about 19 rows at 64 rows; `cellH:cellW` is about 1:0.5 so horizontal distances need a x2 correction).
- Each bone is drawn as a capsule (a line with a radius in cells). The character depends on the bone's screen direction: `|` for near-vertical, `-` or `=` for near-horizontal, `/` and `\` for diagonals. Torso is a filled block of `#`. Head is `O` (or a 2x2 `()` block if tall enough). Hands are `o`.
- Depth: draw bones sorted by projected depth (z after rotation). Use `front` only to settle ties in the closed hold.
- Colours: sweaters in red `#d62839` with white `#f1f1f1` fleck cells (every 3rd cell alternating), lead trousers khaki `#b8a06a`, follow jeans `#6f9bd1`, skin `#f2c9a0`, hair dark brown `#4a2f1b`.
- A soft shadow on the snow below the couple: a row of `_` in `#8fa4d6`, narrower when a dancer is lifted.

### 7.3 Choreography timeline (video time; accuracy about +/- 1 s)

Study the matching frames in `ref/` for every row: `ref/v_00SS.jpg` is video second SS. The routine is a **waltz** (3/4) in closed hold and open hold, with turns, a lift, flourishes, and ends in a dip. The table is derived from reviewing the video; refine against the frames.

| Video time | Move key | Description to author |
|---|---|---|
| 4-8 | `CLOSED_HOLD_START` | Standing close, both facing each other, side by side with the camera. Lead's right hand on follow's shoulder blade. Lead's left hand holds follow's right hand, raised out to the side at about shoulder height. Follow's left hand rests on lead's upper arm. Light sway and a first step. |
| 8-16 | `WALTZ_TURN_1` | Rotating box-step waltz, clockwise. `yaw` advances about 360 degrees across 8 s. Arms stay in the hold. Seen from behind the lead around 9-10 s (the follow's face is visible over his arm). Gentle rise and fall. |
| 16-25 | `WALTZ_TRAVEL` | Same closed hold, couple orbits a short loop in the room while turning, mostly seen from the side. Lead steps forward, follow steps back. |
| 25-28 | `RELEASE_OPEN` | They separate to arm's length, still holding one hand. The follow turns away and out; the lead offers his hand. |
| 28-32 | `UNDERARM_TURNS` | Lead raises his arm over her head; follow turns underneath (about 360 degrees). Then the lead turns himself under his own raised arm. |
| 32-36 | `OPEN_STEPS_1` | Open hold, side by side, small stepping and swaying, arms held out low. |
| 36-40 | `TRAVEL_STEPS` | Quick travelling steps. The 39 s frame is a feet close-up (stepping). |
| 40-46 | `OPEN_SWING` | Facing each other, hands joined at arm's length, she swings wide with her free arm out (about 41 s). Side steps. |
| 46-48 | `REJOIN_SPIN` | They step back in and spin once, arms tucked. |
| 48-52 | **`LIFT`** | Lead lifts the follow by the waist, she bends her knees (legs tucked) and they rotate about 180-360 degrees. She is set down by about 52 s. Her feet are off the ground in 49-51 s, so draw the shadow shrinking. |
| 52-56 | `TWIRL_AND_HOLD` | She twirls under his arm (about 52 s), then they pivot in a close hold. |
| 56-60 | `SIDE_BY_SIDE` | Side by side facing the camera, her arm raised, then leaning toward each other. |
| 60-61 | `WIDE_ARMS` | Flourish: both dancers stretch both arms wide, apart. |
| 61-63 | `SPIN_CATCH` | She spins out with an arm up, he catches her into an embrace. |
| 63-64 | **`DIP_1`** | First dip: lead lunges forward and bends, follow leans back with her arm trailing. About 1 s hold. |
| 64-68 | `EMBRACE_TURN` | Close embrace, slow rotation, her free arm out to the side; ends face to face. |
| 68-70 | `HUG_STEP` | Hug and a small step apart-together, still in a tight hold. |
| 70-72 | `LEG_POP` | In the embrace the follow pops one leg up behind her (about 71 s, shin raised). |
| 72-76 | `EMBRACE_SWAY` | Tight embrace, nose to nose, slow sway side to side. |
| 76-80 | **`DIP_FINAL`** | Deep final dip: lead lunges, follow leaning far back, held to about 79 s. |
| 80 -> loop | `RECOVER` | Added by you (not in the video). During the last ~1.5 s before the loop point, the couple rises out of the dip and returns to the exact `CLOSED_HOLD_START` pose. The pose at `t = T_LOOP` must equal the pose at `t = 0` so the loop is seamless. |

Because the audio clip is video 4.0-80.0 s and the dance runs on that same clock, the audio loop point and the dance loop point are identical.

### 7.4 Authoring workflow (do this, do not guess poses blind)

1. Implement the rig, the FK helper and the rasteriser first, with a "pose viewer": open with `?pose=NAME` to freeze on a named keyframe, and `[` / `]` keys to step through keyframes.
2. For each move, view the matching `ref/v_00SS.jpg` images and author 2-4 keyframes (start, peak, end). Start with the closed hold and the dip because they are the most recognisable.
3. Render the keyframe to the terminal with `node tools/dump.js --t <seconds> --cols 190 --rows 64` and compare it against the reference frame. Fix proportions first (head size, arm length, hold distance), then angles.
4. Only after all 21 moves exist as keyframes, play the full loop and fix transitions: no limb teleporting, no stretched bones, no figures sinking into the ground.
5. Fidelity bar: at every table row, a viewer who knows the dance should recognise the move. Exact limb angles are not required.

### 7.5 Tempo
- The tempo analysis of the music suggests **about 70 BPM or about 105 BPM** (a 3:2 ratio, as expected for a waltz felt in 3). Do not trust this blindly.
- Decide using the extracted `assets/snowman.mp3`: detect onsets with a short numpy script (or `ffmpeg` + `scipy.signal` if installed) and check which tempo makes a 3-beat bar line up with the dancers' step cycle in the video (the rise-and-fall bob).
- Store the result in `CONFIG.BPM`. It only drives the small bob and the lights' twinkle rate, so a wrong value is cosmetic, not fatal. The keyframes themselves are in seconds, so they never depend on BPM.

## 8. Behaviour and controls

- On load: show the scene already animating (silent, `performance.now()` clock) with a centred overlay: `click / tap to start with music`. Overlay text is also ASCII-styled.
- On first click or tap: hide the overlay, call `audio.play()` (loop = true), reset the clock to the audio, call `document.documentElement.requestFullscreen()` (ignore failures), hide the mouse cursor after 3 s of no movement.
- Keys: `F` toggle fullscreen, `M` mute, `D` debug overlay, `Space` pause/resume (audio and animation together), `,` and `.` nudge `AUDIO_OFFSET` by -/+ 50 ms and show the value on the debug overlay (so the user can tune lip-sync of the dance to the music).
- Pause when the tab is hidden (`visibilitychange`), resume with audio re-sync.
- If audio fails to load, keep the animation running on the fallback clock and show a small message `audio not found: assets/snowman.mp3`.

## 9. Build phases (do them in order; verify each before moving on)

**Phase 0: setup.** Run section 3. Create the file layout and `.gitignore`. Verify `assets/snowman.mp3` is about 76 s (`ffprobe`).

**Phase 1: canvas, grid, sky, ground, snow.**
Done when, at 1280x720, 1920x1080 and 390x844 (check with headless Chromium if available, otherwise via `dump.js`), the scene covers the full viewport with no scrollbars or bars, resizing rebuilds the grid without errors, and snow falls with wind drift.

**Phase 2: tree.**
Done when the tree's axis is at 33% of the width, the star near the top-left third and the trunk in the snow, the tree is clearly green with multicolour ornaments and twinkling lights, and it is identical across resizes (seeded).

**Phase 3: audio, overlay, controls, clock.**
Done when click starts the music with a loop that has no audible gap, `F`, `M`, `D`, `Space`, `,` and `.` all work, the overlay hides, and with audio blocked the scene still runs.

**Phase 4: rig and rasteriser.**
Done when a static test pose shows two recognisable people in closed hold at the bottom-right intersection, with the correct sweater and trousers colours, and the pose viewer works.

**Phase 5: choreography.**
Author the keyframes for section 7.3 in three passes: (A) all 21 moves as at least start and end keyframes; (B) refine each against its reference frames; (C) secondary motion (bob, ponytail, shadow) and the loop seam.
Done when the full 76 s runs with no stretched limbs, no teleporting, the lift and both dips are clearly recognisable, and the pose at `t = 76` equals the pose at `t = 0`.

**Phase 6: polish and final checks.**
- Hold 20 fps on a normal laptop at 1920x1080 (print the FPS in the debug overlay; if it is lower, reduce snow count or batch draw calls before anything else).
- Re-check composition: tree on the left thirds intersections, couple on the bottom-right one, top-right quarter empty.
- Write `README.md`: how to run (`python3 -m http.server 8000`, then open `http://localhost:8000`; or just open `index.html`), the controls, where to put the audio, and how to tune `CONFIG`.

## 10. Acceptance checklist (all must be true)

- [ ] Opens from `index.html` with no build step and no console errors.
- [ ] Scene covers 100% of the viewport at any window size; resize works; fullscreen works.
- [ ] Tree: green, large, decorated, twinkling, on the left-third intersections.
- [ ] Couple: bottom-right intersection, doing the waltz routine from the video, looped, with the lift, the first dip and the final dip clearly visible.
- [ ] Snow falls everywhere, with wind; snowland along the bottom.
- [ ] "Snowman" plays in a gapless loop, synced with the dance, and the dance loop point matches the audio loop point.
- [ ] All code `src/` modules except `main.js` run in Node; `node tools/dump.js --t 63` prints the first dip.
- [ ] README written; `assets/` and `input/` are git-ignored.

## 11. Final report (what you tell the user when done)

Keep it short: how to run it, the controls, anything you chose differently from this plan and why, the BPM you chose and how, which moves are least faithful to the video, and the reminder that the audio is a clip of a copyrighted song for personal use only.
