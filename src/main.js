// Browser entry: canvas, clock, audio, controls, overlays. (The only DOM-dependent file.)
(function () {
  var P = CONFIG.PALETTE, LY = CONFIG.LAYOUT;
  var canvas = document.getElementById('c'), ctx = canvas.getContext('2d');
  var params = new URLSearchParams(location.search);
  if (params.has('zoom')) CONFIG.COUPLE_HEIGHT_FRAC *= +params.get('zoom'); // authoring aid (dancers nearer)

  // ---------- grid / canvas ----------
  var W = 0, H = 0, dpr = 1, cellW = 8, cellH = 12, cols = 0, rows = CONFIG.ROWS, scene = null, font = '';
  var skyGrad = null, groundGrad = null;
  function resize() {
    W = window.innerWidth; H = window.innerHeight; dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    cellH = H / rows;
    font = 'bold ' + (cellH * CONFIG.FONT_SCALE).toFixed(2) + 'px ' + CONFIG.FONT;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.font = font;
    cellW = ctx.measureText('M').width || cellH * 0.6;
    cols = Math.ceil(W / cellW);
    scene = new Scene(cols, rows, cellW / cellH);
    skyGrad = ctx.createLinearGradient(0, 0, 0, H * CONFIG.CAMERA.HORIZON_Y);
    skyGrad.addColorStop(0, P.skyTop); skyGrad.addColorStop(1, P.skyHorizon);
    groundGrad = ctx.createLinearGradient(0, H * CONFIG.CAMERA.HORIZON_Y, 0, H);
    groundGrad.addColorStop(0, P.groundTop); groundGrad.addColorStop(1, P.groundBottom);
  }
  window.addEventListener('resize', resize);
  resize();

  function draw(g) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.shadowBlur = 0;
    ctx.fillStyle = skyGrad; ctx.fillRect(0, 0, W, H);
    // snowland body (behind its characters)
    var prof = scene.ground.prof;
    ctx.fillStyle = groundGrad; ctx.beginPath(); ctx.moveTo(0, H);
    for (var x = 0; x < cols; x++) ctx.lineTo((x + 0.5) * cellW, (prof[x] + 0.55) * cellH);
    ctx.lineTo(W, (prof[cols - 1] + 0.55) * cellH); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    // characters, batched into same-colour runs
    ctx.font = font; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    var runs = {}, glows = [], ch = g.ch, fg = g.fg, gl = g.glow;
    for (var y = 0; y < rows; y++) {
      var base = y * cols, cy = (y + 0.5) * cellH;
      x = 0;
      while (x < cols) {
        var i = base + x, c = ch[i];
        if (c === ' ' || !fg[i]) { x++; continue; }
        var col = fg[i], s = c, x0 = x;
        if (gl[i]) glows.push(c, x, cy, col);
        x++;
        while (x < cols && ch[base + x] !== ' ' && fg[base + x] === col) {
          if (gl[base + x]) glows.push(ch[base + x], x, cy, col);
          s += ch[base + x]; x++;
        }
        (runs[col] || (runs[col] = [])).push(s, x0 * cellW, cy);
      }
    }
    for (var colr in runs) {
      ctx.fillStyle = colr; var r = runs[colr];
      for (var k = 0; k < r.length; k += 3) ctx.fillText(r[k], r[k + 1], r[k + 2]);
    }
    if (CONFIG.GLOW && glows.length) {
      ctx.shadowBlur = cellH * 0.9;
      for (k = 0; k < glows.length; k += 4) {
        ctx.fillStyle = glows[k + 3]; ctx.shadowColor = glows[k + 3];
        ctx.fillText(glows[k], glows[k + 1] * cellW, glows[k + 2]);
      }
      ctx.shadowBlur = 0;
    }
  }

  // ---------- clock & audio ----------
  var started = false, paused = false, autoPaused = false, muted = false;
  var fallback = 0, wall = 0, last = performance.now();
  var actx = null, abuf = null, gain = null, srcNode = null, startAt = 0, audioEl = null, audioMode = 'none';
  var audioError = '', elLast = { t: -1, at: 0 };
  var frozen = null; // dance time when frozen (pose viewer / ?t=)

  function audioClock() {
    if (audioMode === 'webaudio' && srcNode) return actx.currentTime - startAt;
    if (audioMode === 'element' && audioEl && !audioEl.paused) {
      var now = performance.now(), ct = audioEl.currentTime;
      if (ct !== elLast.t) { elLast.t = ct; elLast.at = now; }
      return ct + Math.min(0.3, (now - elLast.at) / 1000); // smooth coarse currentTime updates
    }
    if (audioMode === 'element' && audioEl) return audioEl.currentTime;
    return null;
  }
  function danceTime() {
    if (frozen !== null) return frozen;
    var a = started ? audioClock() : null;
    var c = a !== null ? a : fallback;
    return ((c + CONFIG.AUDIO_OFFSET) % CONFIG.T_LOOP + CONFIG.T_LOOP) % CONFIG.T_LOOP;
  }

  // Where the song comes from, in order:
  //   1. assets/snowman.mp3 next to the page (local runs; never committed, see README)
  //   2. a copy the visitor picked earlier, saved in this browser (IndexedDB)
  //   3. otherwise the visitor picks or drops their own file; it is decoded locally, saved in
  //      this browser for next time and never uploaded anywhere.
  // Web Audio gives a sample-accurate gapless loop. From file:// the fetch of 1 is blocked, so
  // there the <audio loop> element tries assets/ instead.
  var needSong = false, SONG_LEN = CONFIG.T_LOOP;
  var AC = window.AudioContext || window.webkitAudioContext;
  try { if (AC) { actx = new AC(); gain = actx.createGain(); gain.connect(actx.destination); } } catch (e) { actx = null; }

  function songStore(mode, op) {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error('no IndexedDB'));
      var r = indexedDB.open('snowman-dance', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('song'); };
      r.onerror = function () { rej(r.error); };
      r.onsuccess = function () {
        var db = r.result, tx = db.transaction('song', mode), q = op(tx.objectStore('song'));
        tx.oncomplete = function () { db.close(); res(q && q.result); };
        tx.onerror = tx.onabort = function () { db.close(); rej(tx.error); };
      };
    });
  }
  function loadSong(bytes, save) {
    if (!actx) return Promise.reject(new Error('no Web Audio'));
    var copy = bytes.slice(0);                       // decodeAudioData detaches its buffer
    return new Promise(function (res, rej) { actx.decodeAudioData(copy, res, rej); }).then(function (buf) {
      if (srcNode) { try { srcNode.stop(); } catch (e) {} srcNode = null; }
      if (audioEl) { audioEl.pause(); audioEl = null; }
      abuf = buf; audioMode = 'webaudio'; needSong = false;
      audioError = Math.abs(buf.duration - SONG_LEN) > 1
        ? 'this file is ' + buf.duration.toFixed(1) + ' s; the dance expects the ' + SONG_LEN + ' s clip (see README)' : '';
      if (save) songStore('readwrite', function (st) { return st.put(bytes, 'mp3'); }).catch(function () {});
      if (started) startAudio(); else autoplay();
    });
  }
  function fromStore() {
    return songStore('readonly', function (st) { return st.get('mp3'); }).then(function (bytes) {
      if (!bytes) throw new Error('none saved');
      return loadSong(bytes, false);
    });
  }
  function missing() { if (abuf) return; audioMode = 'none'; needSong = true; audioError = ''; } // a file may already be loaded

  if (actx && location.protocol !== 'file:') {
    fetch('assets/snowman.mp3').then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.arrayBuffer();
    }).then(function (b) { return loadSong(b, false); })
      .catch(function () { return fromStore().catch(missing); });
  } else fromStore().catch(function () { if (!abuf) useElement(); });

  // The visitor's own file: click / O opens the picker, or drop it anywhere on the page.
  var picker = document.createElement('input');
  picker.type = 'file'; picker.accept = 'audio/*,.mp3'; picker.style.display = 'none';
  document.body.appendChild(picker);
  function useFile(f) {
    if (!f) return;
    f.arrayBuffer().then(function (b) { return loadSong(b, true); })
      .catch(function () { audioError = 'could not read that file as audio'; });
  }
  function choose() {
    if (actx && actx.state === 'suspended') actx.resume(); // inside the gesture, so music may start once loaded
    picker.value = ''; picker.click();
  }
  picker.addEventListener('change', function () { useFile(picker.files[0]); });
  window.addEventListener('dragover', function (e) { e.preventDefault(); });
  window.addEventListener('drop', function (e) {
    e.preventDefault();
    if (actx && actx.state === 'suspended') actx.resume();
    useFile(e.dataTransfer && e.dataTransfer.files[0]);
  });
  function forgetSong() {
    songStore('readwrite', function (st) { return st.delete('mp3'); }).catch(function () {});
    audioError = 'saved song forgotten (reload to check)';
  }

  function useElement() {
    audioMode = 'element';
    audioEl = new Audio('assets/snowman.mp3');
    audioEl.loop = true; audioEl.preload = 'auto';
    audioEl.addEventListener('error', function () { if (audioEl === this) missing(); });
    if (started) startAudio(); else autoplay();
  }

  // Autoplay: start with music as soon as the page opens. Browsers only allow sound before a
  // click/tap/key if the site is allowed to autoplay; otherwise the intro prompt stays up and the
  // first interaction starts it. (?noauto or a frozen time skips this.)
  function autoplay() {
    if (started || frozen !== null || params.has('noauto') || params.has('bench')) return;
    if (audioMode === 'webaudio' && actx) {
      if (actx.state === 'running') start();
      else actx.resume().then(function () { if (actx.state === 'running') start(); }).catch(function () {});
    } else if (audioMode === 'element' && audioEl) {
      audioEl.currentTime = 0; audioEl.muted = muted;
      var p = audioEl.play();
      if (p && p.then) p.then(function () { if (!started) { started = true; fallback = 0; } }).catch(function () {});
    }
  }

  function startAudio() {
    if (audioMode === 'webaudio' && abuf) {
      if (actx.state === 'suspended') actx.resume();
      srcNode = actx.createBufferSource();
      srcNode.buffer = abuf; srcNode.loop = true;
      srcNode.loopStart = 0; srcNode.loopEnd = Math.min(abuf.duration, CONFIG.T_LOOP);
      srcNode.connect(gain);
      startAt = actx.currentTime + 0.05;
      srcNode.start(startAt);
      gain.gain.value = muted ? 0 : 1;
    } else if (audioMode === 'element' && audioEl) {
      audioEl.currentTime = 0; audioEl.muted = muted;
      var p = audioEl.play();
      if (p && p.catch) p.catch(function () {});
    }
  }
  function setPaused(v) {
    paused = v;
    if (audioMode === 'webaudio' && actx) { if (v) actx.suspend(); else if (started) actx.resume(); }
    if (audioMode === 'element' && audioEl && started) { if (v) audioEl.pause(); else audioEl.play().catch(function () {}); }
  }
  function setMuted(v) {
    muted = v;
    if (gain) gain.gain.value = v ? 0 : 1;
    if (audioEl) audioEl.muted = v;
  }

  function start() {
    if (started) return;
    started = true; fallback = 0;
    if (actx && actx.state === 'suspended') actx.resume();
    if (audioMode === 'element' && audioEl && !audioEl.paused) return; // autoplay already started it
    if (audioMode !== 'none' || abuf) startAudio();
    var de = document.documentElement;
    if (de.requestFullscreen && !document.fullscreenElement) { try { var fp = de.requestFullscreen(); if (fp && fp.catch) fp.catch(function () {}); } catch (e) {} }
  }

  // ---------- input ----------
  var debug = params.has('debug'), fps = 0, frames = 0, fpsAt = performance.now(), lowFps = 0;
  var cursorTimer = null;
  function poke() {
    canvas.style.cursor = 'default';
    clearTimeout(cursorTimer);
    if (started) cursorTimer = setTimeout(function () { canvas.style.cursor = 'none'; }, 3000);
  }
  window.addEventListener('mousemove', poke);
  var clicked = false;
  canvas.addEventListener('pointerdown', function () {
    // the first click goes fullscreen even if autoplay already started the music
    if (started && !clicked && !document.fullscreenElement && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(function () {});
    }
    clicked = true; poke();
    if (needSong) { choose(); return; }
    start();
  });
  var keyIndex = -1;
  function stepKey(d) {
    var K = Dance.keys, t = danceTime();
    if (keyIndex < 0) { keyIndex = 0; while (keyIndex < K.length - 1 && K[keyIndex].t < t) keyIndex++; if (d < 0) keyIndex++; }
    keyIndex = Math.max(0, Math.min(K.length - 1, keyIndex + d));
    frozen = K[keyIndex].t;
  }
  window.addEventListener('keydown', function (e) {
    var k = e.key;
    if ((k === 'o' || k === 'O') || (needSong && k === 'Enter' && !started)) { choose(); return; }
    if ((k === 'x' || k === 'X') && debug) { forgetSong(); return; }
    if (!started && !needSong && frozen === null && k !== 'Enter' && k !== ' ') start(); // any key starts the music
    if (k === 'f' || k === 'F') {
      if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
    } else if (k === 'm' || k === 'M') setMuted(!muted);
    else if (k === 'd' || k === 'D') debug = !debug;
    else if (k === ' ') { e.preventDefault(); if (!started) start(); else setPaused(!paused); }
    else if (k === ',') CONFIG.AUDIO_OFFSET = Math.round((CONFIG.AUDIO_OFFSET - 0.05) * 100) / 100;
    else if (k === '.') CONFIG.AUDIO_OFFSET = Math.round((CONFIG.AUDIO_OFFSET + 0.05) * 100) / 100;
    else if (k === '[') stepKey(-1);
    else if (k === ']') stepKey(1);
    else if (k === 'p' || k === 'P') { frozen = null; keyIndex = -1; }
    else if (k === 'Enter') start();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (!paused) { autoPaused = true; setPaused(true); } }
    else if (autoPaused) { autoPaused = false; setPaused(false); last = performance.now(); }
  });

  // URL params: ?t=<dance s> | ?vt=<video s> | ?pose=<KEY_ID> freeze; ?w=<wall s>; ?debug
  if (params.has('t')) frozen = +params.get('t');
  if (params.has('vt')) frozen = +params.get('vt') - CONFIG.VIDEO_OFFSET;
  if (params.has('pose')) {
    var id = params.get('pose');
    for (var q = 0; q < Dance.keys.length; q++) if (Dance.keys[q].id === id) { frozen = Dance.keys[q].t; keyIndex = q; }
  }
  if (params.has('w')) wall = +params.get('w');
  var hideIntro = params.has('nointro');

  // ---------- overlays (drawn into the grid) ----------
  function box(g, lines, color) {
    var w = 0; lines.forEach(function (l) { w = Math.max(w, l.length); });
    var x0 = Math.floor((g.cols - w - 4) / 2), y0 = Math.floor(g.rows * 0.42) - Math.floor(lines.length / 2) - 1;
    var bar = '+' + new Array(w + 3).join('-') + '+';
    g.label(x0, y0, bar, color);
    lines.forEach(function (l, k) {
      var pad = Math.floor((w - l.length) / 2);
      g.label(x0, y0 + 1 + k, '| ' + new Array(pad + 1).join(' ') + l + new Array(w - l.length - pad + 1).join(' ') + ' |', color);
    });
    g.label(x0, y0 + 1 + lines.length, bar, color);
  }
  function overlays(g, t, r) {
    if (!started && !hideIntro && frozen === null) {
      var blink = Math.floor(wall * 1.5) % 2 === 0;
      box(g, needSong
        ? ['*  S N O W M A N  *', '', blink ? 'drop your Snowman mp3 here' : '', '', 'or click / press O to choose it', '',
          '(it stays on this device; space plays without music)', '']
        : ['*  S N O W M A N  *', '', blink ? 'click / tap to start with music' : '', ''], P.ui);
    } else if (needSong && frozen === null) g.label(1, rows - 2, ' no song: drop an mp3 or press O ', P.uiDim);
    if (audioError) g.label(1, rows - 2, ' ' + audioError + ' ', P.uiDim);
    if (debug) {
      var lines = [
        't ' + t.toFixed(2) + ' s   video ' + (t + CONFIG.VIDEO_OFFSET).toFixed(2) + ' s',
        'move ' + r.move + (frozen !== null ? '  [frozen' + (keyIndex >= 0 && Dance.keys[keyIndex] ? ': key ' + keyIndex + ' ' + (Dance.keys[keyIndex].id || '') : '') + ']' : ''),
        'fps ' + fps.toFixed(1) + '   grid ' + cols + 'x' + rows + '   BPM ' + CONFIG.BPM,
        'audio ' + audioMode + (muted ? ' (muted)' : '') + (paused ? ' (paused)' : '') + '   offset ' + (CONFIG.AUDIO_OFFSET >= 0 ? '+' : '') + CONFIG.AUDIO_OFFSET.toFixed(2) + ' s',
        'keys: F full  M mute  Space pause  , . offset  [ ] poses  P play  O song file  X forget song  D debug'
      ];
      for (var k = 0; k < lines.length; k++) g.label(1, 1 + 2 * k, ' ' + lines[k] + ' ', P.ui); // glyphs are taller than a cell
    }
  }

  // ---------- loop ----------
  var nextAt = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    var step = 1000 / CONFIG.FPS;
    if (now < nextAt - step * 0.25) return; // tolerance: rAF jitter must not halve the rate at FPS = refresh rate
    nextAt = Math.max(nextAt + step, now - step);
    var dt = Math.min(0.25, (now - last) / 1000); last = now;
    if (!paused) { wall += dt; if (!started || audioMode === 'none') fallback += dt; }
    var t = danceTime();
    var r = scene.render(t, wall, { dt: paused ? 0 : dt });
    overlays(r.grid, t, r);
    draw(r.grid);
    frames++;
    if (now - fpsAt >= 1000) {
      fps = frames * 1000 / (now - fpsAt); frames = 0; fpsAt = now;
      if (fps < CONFIG.FPS * 0.85 && CONFIG.GLOW) { if (++lowFps >= 3) CONFIG.GLOW = false; } else lowFps = 0;
    }
  }
  if (params.has('bench')) { // ?bench: time N full frames (scene + canvas), report in the title
    var n = 60, t0 = performance.now();
    for (var bi = 0; bi < n; bi++) { var br = scene.render(bi * 0.5, bi * 0.05, { dt: 0.05 }); overlays(br.grid, bi * 0.5, br); draw(br.grid); }
    document.title = 'bench ' + ((performance.now() - t0) / n).toFixed(2) + ' ms/frame ' + cols + 'x' + rows;
  }
  requestAnimationFrame(frame);
  window.__snowman = { scene: function () { return scene; }, danceTime: danceTime, useFile: useFile, audio: function () { return audioMode; } };
})();
