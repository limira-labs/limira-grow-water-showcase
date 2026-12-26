/* Живой час 14:30. Слои сцены в WebGL, прибор трёхмерной моделью, раскрытие узлов на месте. Библиотек нет. */
(function () {
  'use strict';
  var D = window.DAY, $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search), needDraw = true;
  var DAY_START = 390, T0 = 870, T1 = 1440;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* ---------- тексты: все строки страницы лежат в strings.js, русский исходный ---------- */
  // язык доступен, только если в нём есть все строки: недопереведённый не подменяется русским, а не нажимается
  var LANGS = [['en', 'English'], ['tr', 'Türkçe'], ['ru', 'Русский'], ['de', 'Deutsch'], ['es', 'Español'], ['fr', 'Français'], ['it', 'Italiano'], ['pt', 'Português'], ['pl', 'Polski'], ['uk', 'Українська']];
  var STR = window.STRINGS || {}, KEYS_ = Object.keys(STR.ru), V3S = window.STRINGS_V3 || {};
  function langReady(l) { return !!STR[l] && KEYS_.every(function (k) { return STR[l][k]; }); }
  var LANG = params.get('lang'); try { LANG = LANG || localStorage.getItem('lgw_lang'); } catch (e) {} if (!LANG || !langReady(LANG)) LANG = (navigator.languages || [navigator.language || 'en']).map(function (l) { return String(l).slice(0, 2).toLowerCase(); }).filter(langReady)[0] || (langReady('en') ? 'en' : 'ru');      // первый приход: язык браузера, иначе английский
  document.documentElement.lang = LANG;
  function tx(k, v) { var s = STR[LANG][k] || (V3S[LANG] || {})[k] || V3S.ru[k]; return v ? s.replace(/\{(\w+)\}/g, function (m, n) { return n in v ? v[n] : m; }) : s; }
  function num(x, d) { return x.toLocaleString(LANG, { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function litres(g) { return tx('litres', { n: num(g / 1000, 1) }).replace(' ', '\u00a0'); }
  // числа и короткие слова не отрываются от соседей; правило про предлоги русское
  function keep(s) { if (LANG === 'ru') for (var i = 0; i < 2; i++) s = s.replace(/(^|[\s(\u00a0])(в|на|у|и|с|к|о|от|до|из|за|по|не|им|он|а|но|при|под|над|для|без|три|два|она|его)\s+/gi, '$1$2\u00a0'); return s.replace(/ - /g, '\u00a0- ').replace(/ × /g, '\u00a0×\u00a0').replace(/(\d) +(?=\S)/g, '$1\u00a0'); }
  function setLang(l) { if (l === LANG || !langReady(l)) return; try { localStorage.setItem('lgw_lang', l); } catch (e) {} var q = new URLSearchParams(location.search); q.set('lang', l); location.search = q.toString(); }
  (function () {
    document.title = tx('page_title'); var m = document.querySelector('meta[name=description]'); if (m) m.content = tx('page_description');
    [].forEach.call(document.querySelectorAll('[data-s]'), function (e) { e.textContent = keep(tx(e.dataset.s)); }); [].forEach.call(document.querySelectorAll('[data-l]'), function (e) { e.setAttribute('aria-label', tx(e.dataset.l)); });
  })();
  /* ---------- записи дня ---------- */
  var POT = 5, STEP = 10;              // поля горшка в строке записи
  var merged = {};
  function rowsFor(pour, idx) {
    var key = pour === null ? 'W' + (idx || 0) : String(pour);
    if (merged[key]) return merged[key];
    var rows = D.week.days[idx || 0];
    if (pour !== null) {
      var tail = D.rec.C[key], from = tail[0][0];
      rows = D.rec.A.filter(function (r) { return r[0] < from; }).concat(tail);
    }
    var info = { rows: rows, water: [], lowAt: null };
    for (var k = 0; k < 3; k++) {
      var open = null;
      for (var i = 0; i < rows.length; i++) {
        var on = rows[i][POT + k * STEP + 6];
        if (on && !open) open = { pot: k, t0: DAY_START + rows[i][0] / 60 };
        if (!on && open) { open.t1 = DAY_START + rows[i][0] / 60; open.ml = rows[i][POT + k * STEP + 7]; info.water.push(open); open = null; }
      }
    }
    // полив, который попал между двумя строками записи: видно по выросшему счётчику миллилитров
    for (var k2 = 0; k2 < 3; k2++) {
      for (var i2 = 1; i2 < rows.length; i2++) {
        var m0 = rows[i2 - 1][POT + k2 * STEP + 7], m1 = rows[i2][POT + k2 * STEP + 7], ta = DAY_START + rows[i2 - 1][0] / 60, tb = DAY_START + rows[i2][0] / 60;
        if (m1 > m0 + 5 && !rows[i2 - 1][POT + k2 * STEP + 6] && !info.water.some(function (w) { return w.pot === k2 && w.t0 <= tb && w.t1 >= ta - .5; })) info.water.push({ pot: k2, t0: ta, t1: tb, ml: m1 });
      }
    }
    info.water.sort(function (a, b) { return a.t0 - b.t0; });
    for (var j = 0; j < rows.length; j++) if (rows[j][2]) { info.lowAt = DAY_START + rows[j][0] / 60; break; }
    return (merged[key] = pour === null ? dayMarks(info) : info);
  }
  function stateAt(t, pour) {
    var info = infoAt(t), rows = info.rows, early = t < DAY_START && DAYN === 0;
    var ts = early ? 0 : ((t - DAY_START + 1440) % 1440) * 60, lo = 0, hi = rows.length - 1;
    while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (rows[mid][0] <= ts) lo = mid; else hi = mid - 1; }
    var a = rows[lo], b = rows[Math.min(lo + 1, rows.length - 1)];
    var f = b[0] > a[0] ? Math.min(1, Math.max(0, (ts - a[0]) / (b[0] - a[0]))) : 0;
    var mix = function (i) { return a[i] + (b[i] - a[i]) * f; };
    var st = { info: info, mass: mix(1), low: a[2], owner: a[3], queue: String(a[4] || ''), pots: [] };
    for (var k = 0; k < 3; k++) {
      var o = POT + k * STEP;
      st.pots.push({ reason: a[o], alarm: a[o + 1], hw: a[o + 2], upper: a[o + 3], lower: a[o + 4], wet: a[o + 5], cmd: a[o + 6],
        ml: a[o + 7], dryH: a[o + 8], tray: mix(o + 9), upperSoft: mix(o + 3) });
    }
    var n_ = t < DAY_START ? DAYN - 1 : DAYN; if (n_ > 1 && weekIdx(n_) === 1) { var z_ = D.week.days[D.week.low + 1], q_ = z_[z_.length - 1], h_ = D.week.days[1][0], f_ = 1 - ss(0, 14400, ts); st.pots.forEach(function (p, k) { var o = POT + k * STEP; p.upper = Math.round(p.upper + (q_[o + 3] - h_[o + 3]) * f_); p.lower = Math.round(p.lower + (q_[o + 4] - h_[o + 4]) * f_); }); st.mass += (q_[1] - h_[1]) * f_; }
    return st;
  }
  var baseDay = rowsFor(null);

  var S = { t: T0, pour: null, lean: false, leanK: 0, narrow: false };
  var ui = { pot: 0, pages: [0, 0, 0], lang: 0, chooser: false, cursor: 0, detent: 0, msg: '', msgUntil: 0 };
  var ORDER = [0, 1, 2, 3, 6, 5, 4];          // порядок страниц при вращении ручки, как в прошивке
  var frozenPhase = params.has('phase') ? Number(params.get('phase')) : null;

  /* ---------- экран прибора ---------- */
  var SCR = D.screen, FONTS = SCR.fonts;
  function str(id) { return SCR.strings[id][ui.lang]; }
  function fmt(id) {
    var args = Array.prototype.slice.call(arguments, 1), i = 0;
    return str(id).replace(/%llu|%ld|%lu|%u|%d|%s|%%/g, function (m) { return m === '%%' ? '%' : String(args[i++]); });
  }
  var REASON = { 0: 'core_off', 1: 'core_no_input', 2: 'core_calibration', 3: 'core_emergency_stop', 4: 'core_first_water', 5: 'core_wet_tray',
    6: 'core_watering', 7: 'core_continue', 8: 'core_drying', 9: 'core_wet_bottom', 15: 'core_pause', 16: 'core_confirm_dry',
    19: 'core_lower_band', 20: 'core_unexpected', 26: 'core_checking_power', 29: 'core_tank_loss', 32: 'core_low_solution', 46: 'core_wait_pump' };
  function reasonText(r) { return str(REASON[r] || 'core_off'); }
  function shortState(st, k) {
    var p = st.pots[k];
    if (p.alarm || p.hw) return str('screen_alarm');
    if (st.owner === k + 1 && p.cmd) return str('screen_watering');
    if (st.queue.indexOf(String(k + 1)) >= 0) return str('screen_waiting');
    if (p.reason === 3) return str('screen_stopped');
    if (p.reason === 0) return str('screen_disabled');
    return str('screen_ok');
  }
  function cleanStarts(st, k, t) {
    return st.info.water.filter(function (w) { return w.pot === k && w.t1 <= t; }).length;
  }
  function composeScreen(st, t, phase) {
    var k = ui.pot, p = st.pots[k], page = ORDER[ui.pages[k]], alarm = p.alarm || p.hw;
    if (ui.chooser) {
      return { lang: true, rows: [str('language_choose_title'), fmt('ui_language_option', str('language_name_' + SCR.langs[ui.cursor])),
        fmt('ui_language_number', ui.cursor + 1), str('language_open_hint')] };
    }
    if (page === 7) {
      return { lang: true, rows: [str('menu_language'), str('language_name_' + SCR.langs[ui.lang]), str('language_open_hint'), str('language_choose_hint')] };
    }
    var titles = ['core_status', 'core_mode', 'core_probes', 'core_thresholds', 'core_safety', 'core_manual', 'core_flow'];
    var state = reasonText(p.reason), rows = ['', '', '', ''];
    rows[0] = fmt('ui_pot_title', k + 1, page === 0 && alarm ? str('ui_alarm_title') : str(titles[page]));
    if (page === 0) {
      rows[1] = alarm ? state : p.cmd ? str('core_pump_on') : state;
      rows[2] = fmt('core_top', p.upper, p.lower);
      rows[3] = fmt(p.wet ? 'core_wet_flag' : 'core_dry_flag', str('core_auto'));
      if (p.dryH >= 1 && !alarm) {
        rows[1] = fmt('core_dry_top', p.dryH);
        rows[3] = (p.reason === 9 || p.reason === 19) ? str('core_bottom_cause') : str('core_blocked_cause');
      }
      if (p.dryH >= 1 && alarm && p.upper < 34) rows[3] = fmt('core_hours_locked', p.dryH);
      if (p.cmd && !alarm) { rows[2] = str('core_avoid_refill'); rows[3] = str('core_during_watering'); }
      if (st.low && !alarm) { rows[1] = str('core_low_solution'); rows[2] = str('core_fill'); rows[3] = str('core_minimum_level'); }
    } else if (page === 1) {
      rows[1] = fmt('core_mode_prefix', str('core_auto')); rows[2] = str('core_switch');
    } else if (page === 2) {
      rows[1] = fmt('core_upper_prefix', p.upper); rows[2] = fmt('core_lower_prefix', p.lower); rows[3] = str('core_fresh');
    } else if (page === 3) {
      rows[1] = str('core_start_top'); rows[2] = fmt('setting_percent', 34); rows[3] = str('core_edit');
    } else if (page === 4) {
      rows[1] = fmt('core_safety_prefix', state);
      rows[2] = alarm ? str(p.wet ? 'core_reset_blocked' : 'core_reset') : str('core_unlocked');
      rows[3] = fmt('core_ratio', p.upper, p.lower);
    } else if (page === 5) {
      rows[1] = str('core_manual_water'); rows[2] = str('core_watered'); rows[3] = str('core_open');
    } else if (page === 6) {
      rows[1] = fmt('core_clean_starts', cleanStarts(st, k, t));
      rows[2] = str(p.cmd ? 'core_pump_must_stop' : 'core_clear_history'); rows[3] = str('core_future_only');
    }
    if (phase === 1) rows[3] = fmt('ui_pot_summary', shortState(st, 0), shortState(st, 1), shortState(st, 2));
    return { lang: false, rows: rows };
  }
  function isCyrillic(s) { for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); if (c >= 0x400 && c <= 0x52F) return true; } return false; }
  function fontFor(s, small) { return FONTS[(small ? 'small_' : 'big_') + (isCyrillic(s) ? 'c' : 'l')]; }
  function textWidth(font, s) {
    var chars = Array.from(s), w = 0;
    chars.forEach(function (ch, i) { var g = font[ch]; if (!g) return; w += (i + 1 < chars.length || !g[1]) ? g[0] : g[1]; });
    return w;
  }
  var bits = new Uint8Array(128 * 64);
  function drawText(s, base, small) {
    var font = fontFor(s, small), pen = 0;
    Array.from(s).forEach(function (ch) {
      var g = font[ch]; if (!g) return;
      for (var i = 0; i < g[2].length; i += 2) {
        var x = pen + g[2][i], y = base + g[2][i + 1];
        if (x >= 0 && x < 128 && y >= 0 && y < 64) bits[y * 128 + x] = 1;
      }
      pen += g[0];
    });
  }
  function prepare(s) { return s.replace(/\u2014/g, '-').replace(/\u00b7/g, '|').replace(/ +$/, ''); }
  var canvases = ['oledScene', 'oledLens', 'oledLean'].map(function (id) { return $(id).getContext('2d'); });
  var image = canvases[0].createImageData(128, 64), lastScreen = '';
  function renderScreen(scr) {
    var key = ui.lang + '|' + scr.lang + '|' + scr.rows.join('\n\n');
    if (key === lastScreen) return;
    lastScreen = key;
    bits.fill(0);
    scr.rows.forEach(function (raw, r) {
      var text = prepare(raw);
      if (!text) return;
      if (scr.lang) { drawText(text, [10, 27, 43, 59][r], false); return; }
      var parts = text.split('\n');
      if (parts.length > 1) { drawText(parts[0], 7 + r * 16, true); drawText(parts[1], 15 + r * 16, true); return; }
      drawText(text, 13 + r * 16, textWidth(fontFor(text, false), text) > 128);
    });
    for (var i = 0; i < bits.length; i++) {
      var o = i * 4, on = bits[i];
      image.data[o] = 127; image.data[o + 1] = 208; image.data[o + 2] = 255; image.data[o + 3] = on ? 255 : 0;
    }
    canvases.forEach(function (c) { c.putImageData(image, 0, 0); });
  }

  /* ---------- раскрытие прибора: своя сцена на своём холсте ---------- */
  var OPEN = (function () {
    var host, cv, gl, PM, PT, PQ, M = {}, X = {}, meta, mx, ready = null, W = 0, H = 0, barH = 60, DPR = 1, u = 0, dir = 0, vis = 0, visT = 0, free = [0, 0], freeT = [0, 0], tPrev = 0, on = false, dirty = true, col = [[.01, .01, .01], [.9, .88, .82]], colT = col, onClose = null, getScreen = null, scrTex, wideL = true, box = [0, 0, 0, 0], fs = 20, lang = 'ru', stay = false;
    var END = 7.4, A = window.LIVE.a;
    var LABELS = [['screen', [38, 50, 30.5], 1, 'l'], ['sensors', [62, 203, 13], 0, 'r'], ['scale', [126, 203, 13], 0, 'r'], ['brain', [124, 98, 26], 0, 'r'], ['fuse', [64, 66, 21], 0, 'r'], ['switch', [78, 29.5, 26], 1, 'd']].map(function (l) { return [tx('device_' + l[0] + '_title'), tx('device_' + l[0] + '_text'), l[1], l[2], l[3]]; });
    function mk(t, c, html) { var e = document.createElement(t); if (c) e.className = c; if (html) e.innerHTML = html; return e; }
    function prog(vs, fs_) {
      var p = gl.createProgram(); [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs_]].forEach(function (s) { var o = gl.createShader(s[0]); gl.shaderSource(o, '#version 300 es\nprecision highp float;precision highp sampler3D;\n' + s[1]); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); });
      ['a0', 'a1', 'a2', 'a3'].forEach(function (n, i) { gl.bindAttribLocation(p, i, n); }); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      var q = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); q[a.name] = gl.getUniformLocation(p, a.name); } return { p: p, u: q };
    }
    var TM = 'uniform sampler3D L; vec3 tm(vec3 c){ c=(log2(max(c*1.12,1e-4))+10.)/16.; return texture(L,clamp(c,0.,1.)*31./32.+.5/32.).rgb; } ';
    var LIT = 'uniform vec3 eye; vec3 lk[3]; vec3 li[3]; void ls(){ lk[0]=normalize(vec3(-.55,.62,.72)); lk[1]=normalize(vec3(.36,.08,.93)); lk[2]=normalize(vec3(.95,.30,-.12)); li[0]=vec3(1.); li[1]=vec3(.62,.64,.66); li[2]=vec3(.62,.72,.85); } ';
    function load(n) { return new Promise(function (ok, no) { var L = window.LIVE; if (L.w[n] === true) return ok(); if (L.w[n]) { L.w[n].push(ok); return; } L.w[n] = [ok]; var s = document.createElement('script'); s.src = 'open_v7/' + n + '.js'; s.onerror = no; document.head.appendChild(s); }); }
    function bytes(s) { var q = atob(s), b = new Uint8Array(q.length); for (var i = 0; i < q.length; i++) b[i] = q.charCodeAt(i); return b; }
    function inflate(s) { return new Response(new Blob([bytes(s)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(); }
    function buf(d, t) { var b = gl.createBuffer(); gl.bindBuffer(t || gl.ARRAY_BUFFER, b); gl.bufferData(t || gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; }
    function weave(a, n, k) { var o = new a.constructor(n * k); for (var c = 0; c < k; c++) for (var i = 0; i < n; i++) o[i * k + c] = a[c * n + i]; return o; }
    function mesh(n) {
      var m = A['open/' + n]; return Promise.all(['pos', 'uv', 'nor', 'ids', 'idx'].map(function (k) { return inflate(m[k]); })).then(function (r) {
        var ix = new Int32Array(r[4]), o = new Uint32Array(ix.length), s = 0; for (var i = 0; i < ix.length; i++) { s += ix[i]; o[i] = s; }
        var v = gl.createVertexArray(); gl.bindVertexArray(v);
        // четвёртый байт для выравнивания: положение 4x2, нормаль 4x1
        var P = new Int16Array(r[0]), N = new Int8Array(r[2]), Q = new Uint8Array(r[3]), p4 = new Int16Array(m.n * 4), n4 = new Int8Array(m.n * 4); for (i = 0; i < m.n; i++) { for (var c = 0; c < 3; c++) { p4[i * 4 + c] = P[c * m.n + i]; n4[i * 4 + c] = N[c * m.n + i]; } p4[i * 4 + 3] = Q[i]; }
        buf(p4); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 0, 0); buf(weave(new Uint16Array(r[1]), m.n, 2)); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, 0, 0); buf(n4); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.BYTE, true, 0, 0);
        buf(o, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); M[n] = { v: v, k: m.k }; delete A['open/' + n];
      });
    }
    function bmp(k) { var b = bytes(A[k].slice(A[k].indexOf(',') + 1)); return createImageBitmap(new Blob([b], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
    function tex(k) { return bmp('open/' + k).then(function (im) { var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 3); var e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8); X[k] = t; delete A['open/' + k]; im.close && im.close(); }); }
    function init() {
      if (ready) return ready; host = $('open'); cv = $('openGl'); gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('still') }); if (!gl) return (ready = Promise.reject());
      PM = prog('in vec4 a0; in vec2 a1; in vec4 a2; uniform mat4 P,T; uniform float op; out vec2 uv; out vec3 n,w; out float sh; flat out int id; void main(){ vec3 l=a0.xyz*.02; vec4 q=T*vec4(l,1.); float ins=step(.3,l.x)*step(l.x,156.7)*step(.3,l.y)*step(l.y,190.7)*step(-.5,l.z)*step(l.z,37.); sh=mix(1.,op,ins); w=q.xyz; uv=a1; n=mat3(T)*a2.xyz; id=int(a0.w+.5); gl_Position=P*q; }',
        TM + LIT + 'in vec2 uv; in vec3 n,w; in float sh; flat in int id; uniform sampler2D B0,W0,B1,W1; uniform vec4 mm; uniform float k,al,ex; uniform vec3 body,ink; out vec4 o; void main(){ ls(); vec3 b=texture(B0,uv).rgb, v=texture(W0,uv).rgb; b*=b*mm.x; v*=v*mm.y; if(k>.001){ vec3 b1=texture(B1,uv).rgb, v1=texture(W1,uv).rgb; b=mix(b,b1*b1*mm.z,k); v=mix(v,v1*v1*mm.w,k); } vec3 c=b+max(v-b,0.)*(id==1?ink:body); vec3 N=normalize(n),E=normalize(eye-w); float s=0.; vec3 a=vec3(0.); for(int i=0;i<3;i++){ float h=max(dot(N,normalize(lk[i]+E)),0.); a+=li[i]*pow(h,id==3?70.:38.); } c+=a*(id==3?.22:id==1?.0:.014); vec3 t=tm(c*sh*ex); o=vec4(t*al,al); }');
      PT = prog('in vec3 a0; in vec3 a1; uniform mat4 P; out vec3 n,w; void main(){ w=a0; n=a1; gl_Position=P*vec4(a0,1.); }', TM + LIT + 'in vec3 n,w; uniform vec3 base; out vec4 o; void main(){ ls(); vec3 N=normalize(n),E=normalize(eye-w),c=vec3(0.); for(int i=0;i<3;i++){ c+=li[i]*(base*max(dot(N,lk[i])*.86+.14,0.)*1.5+.10*pow(max(dot(N,normalize(lk[i]+E)),0.),30.)); } float dn=smoothstep(4.,40.,w.z)*.55+.45; o=vec4(tm((c+base*.12)*dn),1.); }');
      PQ = prog('in vec3 a0; in vec2 a1; uniform mat4 P,T; out vec2 uv; void main(){ uv=a1; gl_Position=P*T*vec4(a0,1.); }', TM + 'in vec2 uv; uniform sampler2D S; out vec4 o; void main(){ vec2 g=uv*vec2(128.,64.); float s=texture(S,uv).a; vec2 f=abs(fract(g)-.5); float fw=fwidth(g.x); float px=mix(1.,smoothstep(.52,.45,max(f.x,f.y)),clamp(1.-fw*2.2,0.,1.)); o=vec4(tm((vec3(.212,.631,1.)*(2.3*s*px+.10*textureLod(S,uv,2.6).a)+vec3(.0016,.002,.0024))*2.8),1.); }');
      var small = usedSmall = Math.min(innerWidth, innerHeight) < 700 || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096;
      ready = Promise.all([load('open_mesh'), load(small ? 'open_tex_s' : 'open_tex'), load('open_lut')]).then(function () {
        meta = A['open/meta']; mx = A['open/max'];
        return Promise.all(['body', 'lid', 'screw'].map(mesh).concat(['body_b', 'body_w', 'lid0_b', 'lid0_w', 'lid1_b', 'lid1_w', 'screw_b', 'screw_w'].map(tex)).concat([bmp('open/lut').then(function (im) {
          var c = document.createElement('canvas'); c.width = 32; c.height = 1024; var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); X.lut = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, X.lut); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 32, 32, 32, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(x.getImageData(0, 0, 32, 1024).data.buffer));
          ['MIN_FILTER', 'MAG_FILTER'].forEach(function (f) { gl.texParameteri(gl.TEXTURE_3D, gl['TEXTURE_' + f], gl.LINEAR); }); ['S', 'T', 'R'].forEach(function (f) { gl.texParameteri(gl.TEXTURE_3D, gl['TEXTURE_WRAP_' + f], gl.CLAMP_TO_EDGE); }); })]));
      }).then(function () {
        var s = meta.screen.slice().sort(function (a, b) { return b[1] - a[1] || a[0] - b[0]; }), t = s.slice(0, 2).sort(function (a, b) { return a[0] - b[0]; }), d = s.slice(2).sort(function (a, b) { return a[0] - b[0]; }), q = [];
        [[t[0], 0, 0], [t[1], 1, 0], [d[0], 0, 1], [t[1], 1, 0], [d[1], 1, 1], [d[0], 0, 1]].forEach(function (v) { q.push(v[0][0], v[0][1], v[0][2] + .05, v[1], v[2]); });
        X.qv = gl.createVertexArray(); gl.bindVertexArray(X.qv); buf(new Float32Array(q)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
        X.tv = gl.createVertexArray(); gl.bindVertexArray(X.tv); X.tb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, X.tb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); X.ti = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, X.ti); gl.bindVertexArray(null);
        scrTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, scrTex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        ui(); layout(); dirty = true;
      }); return ready;
    }
    var TITLE = 'device_open_label', PAZ = 4, VIEWS = [[50, 10, 2.5], [2, 40, 2.0], [14, 36, 2.6], [4, 6, 2.5], [0, 8, 3.0], [48, 4, 3.2]], NOFF = [[-34, -46], [-6, -40], [26, -38], [46, 6], [-58, -30], [-30, 46]], BIGTEX = 'open_tex', SPOT = {}, usedSmall = false;
    /* ---------- раскрытие на экране стоя: одна подпись в полосе внизу, номер подводит камеру, два пальца увеличивают ---------- */
    var sel = -1, F = { f: 0, p: [0, 0, 0], az: PAZ, el: 14, z: 1 }, zo = 1, zoT = 1, pan = [0, 0], panT = [0, 0], strp = null, num = [], fing = {}, pin = null, tapT = 0, tapP = [0, 0], numP = [], numA = 0, full = false;
    function pick(i) { sel = i; freeT = [0, 0]; zoT = 1; panT = [0, 0]; if (F.f < .02 && i >= 0) F.p = spot(i); say5(); dirty = true; }
    function spot(i) { var l = LABELS[i], T = lastT || lidM(state(END)); return SPOT[i] || (l[3] ? ap(T, l[2]) : l[2]); }
    function say5() {
      if (!strp) return; [].forEach.call(strp.firstChild.children, function (b, j) { b.setAttribute('aria-pressed', j === sel); }); var t = strp.lastChild; t.firstChild.textContent = sel < 0 ? tx(TITLE) : LABELS[sel][0]; t.lastChild.textContent = sel < 0 ? '' : keep(LABELS[sel][1]); t.lastChild.hidden = sel < 0;
    }
    function strip5() {
      if (strp) return; strp = mk('div', 'ostrip'); var n = mk('div', 'onums'), t = mk('div', 'otx'); t.appendChild(mk('b')); t.appendChild(mk('span')); LABELS.forEach(function (l, i) { var b = mk('button', '', '' + (i + 1)); b.type = 'button'; b.setAttribute('aria-label', l[0]); b.addEventListener('click', function () { pick(sel === i ? -1 : i); }); n.appendChild(b); }); strp.appendChild(n); strp.appendChild(t); host.appendChild(strp);
      var x0 = null; strp.addEventListener('pointerdown', function (e) { x0 = [e.clientX, e.clientY]; }); strp.addEventListener('pointercancel', function () { x0 = null; });
      addEventListener('pointerup', function (e) { if (!x0) return; var dx = e.clientX - x0[0], dy = e.clientY - x0[1]; x0 = null; if (Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy) * 1.3) pick(dx < 0 ? (sel + 2) % (LABELS.length + 1) - 1 : (sel + LABELS.length + 1) % (LABELS.length + 1) - 1); });
    }
    function ease5(dt) {      // камера подъезжает к узлу, увеличение и сдвиг догоняют пальцы
      if (wideL) return false; var g = sel < 0 ? { f: 0, p: F.p, az: PAZ, el: 14, z: 1 } : { f: 1, p: spot(sel), az: VIEWS[sel][0], el: VIEWS[sel][1], z: VIEWS[sel][2] }, mv = false, q = 1 - Math.exp(-dt * (reduced ? 60 : 5)), r = 1 - Math.exp(-dt * 16);
      if (dir < 0) { g = { f: 0, p: F.p, az: PAZ, el: 14, z: 1 }; zoT = 1; panT = [0, 0]; }
      ['f', 'az', 'el', 'z'].forEach(function (n) { var d = g[n] - F[n]; if (Math.abs(d) > .002) { F[n] += d * q; mv = true; } }); for (var i = 0; i < 3; i++) { var d = g.p[i] - F.p[i]; if (Math.abs(d) > .05) { F.p[i] += d * q; mv = true; } }
      d = zoT - zo; if (Math.abs(d) > .002) { zo += d * r; mv = true; } for (i = 0; i < 2; i++) { d = panT[i] - pan[i]; if (Math.abs(d) > .2) { pan[i] += d * r; mv = true; } } return mv;
    }
    function cam5(s, c0) {      // поправки к общей камере: угол, точка взгляда, увеличение
      var q = sm(4.0, END - .5, u), f = F.f * q; return { az: s.az + (F.az - s.az) * q, el: s.el + (F.el - s.el) * q, at: c0.map(function (v, i) { return v + (F.p[i] - v) * f; }), z: (1 + (F.z - 1) * q) * (1 + (zo - 1) * q), pan: [pan[0] * q, pan[1] * q] };
    }
    function down5(e) { fing[e.pointerId] = [e.clientX, e.clientY]; var k = Object.keys(fing); if (k.length === 2) { var a = fing[k[0]], b = fing[k[1]]; pin = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], z: zoT, p: panT.slice() }; drag = null; } }
    function move5(e) {
      if (!fing[e.pointerId]) return false; fing[e.pointerId] = [e.clientX, e.clientY]; if (!pin) return false; var k = Object.keys(fing); if (k.length < 2) return true; var a = fing[k[0]], b = fing[k[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], z = Math.max(.7, Math.min(6 / F.z * 1.6, pin.z * d / Math.max(20, pin.d))), g = z / pin.z, c = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
      // точка под пальцами остаётся под пальцами
      zoT = z; panT = [0, 1].map(function (i) { return m[i] - c[i] - (pin.m[i] - c[i] - pin.p[i]) * g; }); dirty = true; return true;
    }
    function up5(e) { delete fing[e.pointerId]; if (pin) { if (!Object.keys(fing).length) pin = null; return true; } return false; }
    function tap5(x, y) { for (var i = 0; i < numP.length; i++) if (numA > .5 && Math.hypot(x - numP[i][0], y - numP[i][1]) < 25) { pick(i); return; } var t = performance.now(); if (t - tapT < 330 && Math.hypot(x - tapP[0], y - tapP[1]) < 34) { tapT = 0; pick(-1); return; } tapT = t; tapP = [x, y]; }
    // номера расходятся, чтобы не закрывать друг друга и разъёмы; к точке идёт линия
    function nums5(s, c, T, o) {
      var P = LABELS.map(function (l, i) { return scr(c, SPOT[i] || (l[3] ? ap(T, l[2]) : l[2])); }), Q = P.map(function (p, i) { return [p[0] + NOFF[i][0], p[1] + NOFF[i][1]]; }), L = '', hid = F.f > .25 || zo > 1.35, al = o * (hid ? 0 : 1);
      for (var n = 0; n < 40; n++) for (var i = 0; i < Q.length; i++) { for (var j = 0; j < i; j++) { var dx = Q[i][0] - Q[j][0], dy = Q[i][1] - Q[j][1], d = Math.hypot(dx, dy) || 1; if (d < 46) { var m = (46 - d) / 2; Q[i][0] += dx / d * m; Q[i][1] += dy / d * m; Q[j][0] -= dx / d * m; Q[j][1] -= dy / d * m; } } Q[i][0] = Math.max(20, Math.min(box[2] - 14, Q[i][0])); Q[i][1] = Math.max(box[1] + 4, Math.min(box[3] - 4, Q[i][1])); }
      els.forEach(function (e, i) { e.d.style.left = Q[i][0] + 'px'; e.d.style.top = Q[i][1] + 'px'; e.d.style.opacity = al;  if (al > .01) L += '<g opacity="' + al + '"><polyline points="' + P[i] + ' ' + Q[i] + '"/><circle cx="' + P[i][0] + '" cy="' + P[i][1] + '" r="3"/></g>'; });
      numP = Q; numA = al; if (sel >= 0 && F.f > .3) { var p = P[sel]; L += '<g opacity="' + F.f * o + '"><circle class="ring" cx="' + p[0] + '" cy="' + p[1] + '" r="13"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.5"/></g>'; } svg.innerHTML = L; svg.style.opacity = 1;
    }
    function fuller() {      // сначала лёгкие картинки, после раскрытия полные: вблизи виден каждый винт
      if (full || !usedSmall || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096 || (navigator.deviceMemory || 8) < 3) return; full = true; load(BIGTEX).then(function () { var K = ['body_b', 'body_w', 'lid0_b', 'lid0_w', 'lid1_b', 'lid1_w', 'screw_b', 'screw_w'], old = {}; K.forEach(function (k) { old[k] = X[k]; }); return K.reduce(function (p, k) { return p.then(function () { return tex(k); }).then(function () { gl.deleteTexture(old[k]); dirty = true; }); }, Promise.resolve()); }).catch(function () {});
    }
    /* ---------- движение ---------- */
    function sm(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * x * (x * (x * 6 - 15) + 10); }
    function key(K, x) { if (x <= K[0][0]) return K[0][1]; for (var i = 0; i < K.length - 1; i++) if (x <= K[i + 1][0]) { var a = K[i], b = K[i + 1], h = b[0] - a[0], t = (x - a[0]) / h, m0 = i ? (b[1] - K[i - 1][1]) / (b[0] - K[i - 1][0]) : 0, m1 = i < K.length - 2 ? (K[i + 2][1] - a[1]) / (K[i + 2][0] - a[0]) : 0; if (i && (b[1] - a[1]) * (a[1] - K[i - 1][1]) <= 0) m0 = 0; if (i < K.length - 2 && (K[i + 2][1] - b[1]) * (b[1] - a[1]) <= 0) m1 = 0; var t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * b[1] + (t3 - t2) * h * m1; } return K[K.length - 1][1]; }
    var AZ = [[0, 0], [1.5, 26], [2.6, 44], [4.4, 16], [5.9, 52], [END, 24]], EL = [[0, 2], [1.5, 9], [2.6, 15], [4.4, 13], [5.9, 31], [END, 17]];
    function state(t) { return { sc: sm(.15, 1.5, t) * 62 + sm(1.35, 2.3, t) * 60, sa: 1 - sm(1.55, 2.25, t), sr: t < .15 ? 0 : (Math.min(t, 1.5) - .15) * 9, lift: sm(1.3, 2.5, t) * 30 - sm(2.6, 4.2, t) * 6, ang: sm(2.45, 4.5, t) * (wideL ? 118 : 106), az: key(AZ, t), el: key(EL, t), wide: sm(2.3, 4.2, t), tag: sm(END - 1.2, END - .5, t) }; }
    function mul(a, b) { var o = new Float32Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
    var I4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    function lidM(s) { var a = -s.ang * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), ax = -7, az = 41 + s.lift; return new Float32Array([c, 0, -n, 0, 0, 1, 0, 0, n, 0, c, 0, ax - (c * ax + n * 41), 0, az - (-n * ax + c * 41), 1]); }
    function ap(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; }
    function camera(s) {
      var K5 = null; if (!wideL) { K5 = cam5(s, [78 - 41 * s.wide, 95, 20 + 26 * s.wide]); s = Object.assign({}, s, { az: K5.az, el: K5.el }); }
      var a = (s.az + free[0]) * Math.PI / 180, e = (s.el + free[1]) * Math.PI / 180, D = 820, z = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], x = [Math.cos(a), 0, -Math.sin(a)], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
      var at = K5 ? K5.at : [78 - 46 * s.wide, 95, 20 + 26 * s.wide], ey = [at[0] + z[0] * D, at[1] + z[1] * D, at[2] + z[2] * D], w = 178 + (K5 ? 76 : 218) * s.wide, h = 232 + 46 * s.wide, k = Math.min((box[2] - box[0]) / w, (box[3] - box[1] - (1 - s.wide) * 1.2 * fs) / h) * .97 * (K5 ? K5.z : 1), F = k * D, cx = W / 2 + ((box[0] + box[2]) / 2 - W / 2) * s.wide, cy = (H - barH - 1.6 * fs) * .5 + ((box[1] + box[3]) / 2 - (H - barH - 1.6 * fs) * .5) * s.wide, near = 300, far = 1500, zz_ = K5 ? (cx += K5.pan[0], cy += K5.pan[1]) : 0, d = function (q) { return -(q[0] * ey[0] + q[1] * ey[1] + q[2] * ey[2]); };
      var V = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1], ox = 2 * cx / W - 1, oy = 1 - 2 * cy / H, P = [2 * F / W, 0, 0, 0, 0, 2 * F / H, 0, 0, -ox, -oy, -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0];
      return { P: mul(P, V), eye: ey };
    }
    function scr(c, p) { var m = c.P, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15], q = ap(m, p); return [(q[0] / w + 1) / 2 * W, (1 - q[1] / w) / 2 * H]; }
    /* ---------- шлейф экрана: концы на своих разъёмах, длина постоянная ---------- */
    var tv = [], ti = [];
    function V3(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
    function bez(a, b, c, d, n) { var o = []; for (var i = 0; i <= n; i++) { var t = i / n, q = 1 - t; o.push([0, 1, 2].map(function (k) { return q * q * q * a[k] + 3 * t * q * q * b[k] + 3 * t * t * q * c[k] + t * t * t * d[k]; })); } return o; }
    function tube(p, r, seg) {
      var b0 = tv.length / 6, up = [0, 1, 0]; for (var i = 0; i < p.length; i++) {
        var a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(t[0], t[1], t[2]) || 1; t = t.map(function (v) { return v / l; });
        var dt = up[0] * t[0] + up[1] * t[1] + up[2] * t[2], x = V3(up, t, -dt), xl = Math.hypot(x[0], x[1], x[2]); if (xl < .01) { x = [1, 0, 0]; xl = 1; } x = x.map(function (v) { return v / xl; }); up = x; var y = [t[1] * x[2] - t[2] * x[1], t[2] * x[0] - t[0] * x[2], t[0] * x[1] - t[1] * x[0]];
        for (var k = 0; k < seg; k++) { var g = k / seg * 6.2832, c = Math.cos(g), s = Math.sin(g), n = [x[0] * c + y[0] * s, x[1] * c + y[1] * s, x[2] * c + y[2] * s]; tv.push(p[i][0] + n[0] * r, p[i][1] + n[1] * r, p[i][2] + n[2] * r, n[0], n[1], n[2]); if (i) { var j = b0 + (i - 1) * seg, k1 = (k + 1) % seg; ti.push(j + k, j + seg + k, j + k1, j + k1, j + seg + k, j + seg + k1); } }
      }
    }
    /* ---------- жгут W2 от тумблера на крышке к клеммам J5: у крышки держит стяжка, у платы клеммы, концы всегда на местах ---------- */
    var W2 = [[45.0,15.7,32.0],[42.0,15.7,32.0],[37.6,15.0,32.0],[34.9,13.8,32.0],[32.6,11.8,32.0],[29.1,9.1,32.0],[26.3,8.1,32.0],[23.3,7.7,32.0],[18.8,8.2,31.8],[16.1,9.4,31.6],[13.8,11.3,31.4],[11.5,15.1,31.1],[10.8,18.0,30.9],[11.0,21.0,30.7],[12.7,25.1,30.4],[14.7,27.4,30.2],[18.6,29.6,29.9],[21.5,30.1,29.7],[24.5,29.8,29.5],[28.6,28.0,29.2],[30.7,25.9,29.0],[32.3,23.4,28.8],[33.2,19.0,28.5],[32.8,16.0,28.3],[31.7,13.3,28.1],[28.7,9.9,27.8],[26.1,8.5,27.6],[23.2,7.8,27.4],[18.7,8.2,27.1],[16.0,9.4,26.9],[13.7,11.4,26.7],[11.4,15.2,26.4],[10.8,18.1,26.2],[11.0,21.1,26.0],[12.8,25.2,25.7],[14.8,27.4,25.5],[17.3,29.0,25.3],[21.6,30.1,25.0],[24.6,30.1,25.0],[27.6,30.1,24.8],[32.1,30.1,24.4],[35.1,30.1,24.0],[39.6,30.1,23.1],[42.6,30.1,22.4],[45.6,30.1,21.6],[50.1,30.1,20.2],[53.1,30.1,19.1],[56.1,30.1,18.1],[60.6,30.3,16.8],[63.4,31.3,16.1],[65.9,32.9,15.5],[68.6,36.4,14.8],[69.7,39.2,14.5],[69.9,42.2,14.2],[69.9,46.7,14.1],[69.9,49.7,14.1]], wr = [];
    function wlen(c) { var L = 0; for (var i = 1; i < c.length; i++) L += Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1], c[i][2] - c[i - 1][2]); return L; }
    function w2(s, T) {
      var n = W2.length - 1, a0 = ap(T, W2[0]), D = [a0[0] - W2[0][0], a0[1] - W2[0][1], a0[2] - W2[0][2]], dv = function (x, y) { return [0, 1, 2].map(function (m) { return T[m] * x + T[4 + m] * y; }); }, da = dv(-.894, .447), J = [69.94, 48.6, 14.1], dj = [-.1, -.35, .93], q = sm(4, 80, s.ang), lo = 5, hi = 400, c;
      for (var k = 0; k < 24; k++) { var a = (lo + hi) / 2; c = bez(a0, V3(a0, da, a * .7), V3(J, dj, a), J, n); if (wlen(c) < 184) lo = a; else hi = a; }
      var P = W2.map(function (p, i) { var f = 1 - i / n; f = f * f; return [0, 1, 2].map(function (m) { var r = p[m] + D[m] * f; return r + (c[i][m] - r) * q; }); });
      P.forEach(function (p) { p[2] = Math.max(p[2], 3.2); });
      [[-1, 67.4], [1, 72.5]].forEach(function (g) {
        var e0 = [T[4], T[5], T[6]], L = P.map(function (p, i) { var u = i / n, f = Math.max(0, (u - .9) / .1); f = f * f * (3 - 2 * f); return [0, 1, 2].map(function (m) { var o0 = -g[0] * .99 * e0[m], o1 = m === 0 ? g[0] * .95 : 0, v = p[m] + o0 * (1 - u) + o1 * u; return m === 0 ? v + (g[1] - v) * f : v; }); });
        L.push([g[1], 50.9, 14.1]); var b = ti.length; tube(L, .9, 8); wr.push([b, ti.length - b]);
      });
    }
    function cable(s, T) {
      wr = [];
      tv = []; ti = []; var p1 = ap(T, [26.5, 65.8, 10.9]), n1 = [-T[8], -T[9], -T[10]], ax = [T[0], T[1], T[2]], p0 = [139.5, 69.7, 26.2], s0 = [125.5, 69.7, 38.2], dl = Math.hypot(-1, .06, .1), d0 = [-1 / dl, .06 / dl, .1 / dl], s1 = V3(p1, n1, 20), lo = 5, hi = 500, c, i;
      for (var q = 0; q < 26; q++) { var a = (lo + hi) / 2; c = bez(s0, V3(s0, d0, a), V3(s1, n1, a), s1, 44); var L = 0; for (i = 1; i < c.length; i++) L += Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1], c[i][2] - c[i - 1][2]); if (L < 158) lo = a; else hi = a; }
      var top = s.ang < 25 ? 31 + s.lift + s.ang * 3 : 1e3; c.forEach(function (v) { v[2] = Math.min(Math.max(v[2], 4), top); }); tube(c, 2.6, 12);
      for (var k = 0; k < 9; k++) { var o = (k - 4) * 2.54, A0 = [p0[0], p0[1] + o, p0[2]], B0 = V3(p1, ax, o); tube(bez(A0, V3(A0, [0, 0, 1], 10), V3(s0, d0, -10), V3(s0, d0, 2), 9), .75, 6); tube(bez(B0, V3(B0, n1, 9), V3(s1, n1, -8), V3(s1, n1, 2), 9), .75, 6); }
      var n9 = ti.length; w2(s, T); wr.unshift([0, n9]);
      gl.bindVertexArray(X.tv); gl.bindBuffer(gl.ARRAY_BUFFER, X.tb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tv), gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, X.ti); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ti), gl.DYNAMIC_DRAW);
    }
    function bt(i, t) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }
    function part(c, m, T, n0, n1, k, al, op) {
      gl.useProgram(PM.p); gl.uniform1f(PM.u.op, op === undefined ? 1 : op); gl.uniform1f(PM.u.ex, n0 === 'lid0' ? .56 + .44 * k : 1); gl.uniformMatrix4fv(PM.u.P, false, c.P); gl.uniformMatrix4fv(PM.u.T, false, T); gl.uniform3fv(PM.u.eye, c.eye); ['B0', 'W0', 'B1', 'W1'].forEach(function (q, i) { gl.uniform1i(PM.u[q], i); }); gl.uniform1i(PM.u.L, 4); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_3D, X.lut);
      bt(0, X[n0 + '_b']); bt(1, X[n0 + '_w']); bt(2, X[n1 + '_b']); bt(3, X[n1 + '_w']); gl.uniform4f(PM.u.mm, mx[n0 + '_b'], mx[n0 + '_w'], mx[n1 + '_b'], mx[n1 + '_w']); gl.uniform1f(PM.u.k, k); gl.uniform1f(PM.u.al, al); gl.uniform3fv(PM.u.body, col[0]); gl.uniform3fv(PM.u.ink, col[1]); gl.bindVertexArray(m.v); gl.drawElements(gl.TRIANGLES, m.k, gl.UNSIGNED_INT, 0);
    }
    var again = false, stillShot = params.has('still'), frN = 0, lastS = null, lastC = null, lastT = null;
    function draw() {
      var s = state(u), c = camera(s), T = lidM(s); lastS = s; lastC = c; lastT = T; gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      part(c, M.body, I4, 'body', 'body', 0, 1, .02 + .30 * sm(2, 30, s.lift) + .68 * sm(5, 75, s.ang));     // под крышкой темно, свет входит по мере открытия
      if (s.lift > .5) { cable(s, T); gl.useProgram(PT.p); gl.uniformMatrix4fv(PT.u.P, false, c.P); gl.uniform3fv(PT.u.eye, c.eye); gl.uniform1i(PT.u.L, 4); [[.2, .2, .21], [.50, .060, .050], [.62, .21, .045]].forEach(function (b, i) { gl.uniform3fv(PT.u.base, b); gl.drawElements(gl.TRIANGLES, wr[i][1], gl.UNSIGNED_SHORT, wr[i][0] * 2); }); }
      part(c, M.lid, T, 'lid0', 'lid1', s.ang / 118, 1);
      var im = getScreen && getScreen(); if (im) { bt(0, scrTex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); }
      gl.useProgram(PQ.p); gl.uniformMatrix4fv(PQ.u.P, false, c.P); gl.uniformMatrix4fv(PQ.u.T, false, T); gl.uniform1i(PQ.u.S, 0); gl.uniform1i(PQ.u.L, 4); bt(0, scrTex); gl.bindVertexArray(X.qv); gl.drawArrays(gl.TRIANGLES, 0, 6);
      if (s.sa > .01) { if (s.sa < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } var S = I4.slice(); S[14] = s.sc; part(c, M.screw, S, 'screw', 'screw', 0, s.sa); }
      gl.bindVertexArray(null); tags(s, c, T); frN++;
    }
    /* ---------- подписи ---------- */
    var els = [], svg, list;
    function ui() {
      svg = $('openLead'); list = $('openTags'); list.innerHTML = ''; els = LABELS.map(function (l, i) { var e = mk('div', 'otag', '<i>' + (i + 1) + '</i><b>' + l[0] + '</b><span>' + keep(l[1]) + '</span>'), d = mk('em', 'onum', '' + (i + 1)); list.appendChild(e); list.appendChild(d); return { e: e, d: d, v: 1 }; }); strip5(); say5();
    }
    // точка закрыта корпусом или крышкой: луч от глаза до неё проходит сквозь стенку
    function cut(a, b, ax, at, lo, hi) { var d = b[ax] - a[ax]; if (Math.abs(d) < 1e-6) return false; var t = (at - a[ax]) / d; if (t <= .02 || t >= .985) return false; for (var k = 0, j = 0; k < 3; k++) if (k !== ax) { var v = a[k] + (b[k] - a[k]) * t; if (v < lo[j] || v > hi[j]) return false; j++; } return true; }
    function inv(T, p) { var q = [p[0] - T[12], p[1] - T[13], p[2] - T[14]]; return [T[0] * q[0] + T[1] * q[1] + T[2] * q[2], T[4] * q[0] + T[5] * q[1] + T[6] * q[2], T[8] * q[0] + T[9] * q[1] + T[10] * q[2]]; }
    function hidden(l, c, T) {
      var p = l[3] ? ap(T, l[2]) : l[2], e = c.eye, le = inv(T, e), lp = inv(T, p);
      if (cut(le, lp, 2, 39, [-5, -8], [163, 199]) || !l[3] && (cut(le, lp, 2, 32, [-5, -8], [163, 199]) || cut(le, lp, 0, 162, [-8, 31], [199, 41]))) return true;
      return cut(e, p, 0, -2.5, [-6, -2], [197, 37]) || cut(e, p, 0, 159, [-6, -2], [197, 37]) || cut(e, p, 1, -2, [-3, -2], [160, 37]) || cut(e, p, 1, 193.5, [-3, -2], [160, 37]) || cut(e, p, 2, -1.5, [-3, -6], [160, 197]);
    }
    function tags(s, c, T) {
      var o = dir < 0 ? 0 : s.tag, L = ''; host.style.setProperty('--tag', o); host.classList.toggle('done', o > .5); if (!wideL) { nums5(s, c, T, o); return; }
      LABELS.forEach(function (l, i) {
        var p = scr(c, l[3] ? ap(T, l[2]) : l[2]), e = els[i], see = hidden(l, c, T) ? 0 : 1; e.v += (see - e.v) * (stillShot ? 1 : .22); if (Math.abs(see - e.v) > .02) again = true; else e.v = see; e.d.style.left = p[0] + 'px'; e.d.style.top = p[1] + 'px'; e.e.style.opacity = e.v * o; e.d.style.opacity = e.v * o;
        if (e.v < .02) return;
        if (wideL && o > .01) { var x = e.x, y = e.y, r = l[4] !== 'l', x0 = r ? x - .7 * fs : x + e.w + .7 * fs, k = r ? x0 - 1.6 * fs : x0 + 1.6 * fs; if (r ? k < p[0] : k > p[0]) k = p[0]; if (!r) { var yb = y - .72 * fs + e.h + 8; L += '<g opacity="' + e.v + '"><polyline points="' + p[0] + ',' + p[1] + ' ' + p[0] + ',' + yb + '"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + fs * .2 + '"/></g>'; return; } L += '<g opacity="' + e.v + '"><polyline points="' + p[0] + ',' + p[1] + ' ' + (l[4] === 'd' ? p[0] : k) + ',' + y + ' ' + x0 + ',' + y + '"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + fs * .2 + '"/></g>'; }
      }); svg.innerHTML = L; svg.style.opacity = o;
    }
    function layout() {
      W = +params.get('vw') || innerWidth; H = +params.get('vh') || innerHeight; DPR = params.has('dpr') ? +params.get('dpr') : Math.min(window.devicePixelRatio || 1, H < 600 || W < 700 ? 3 : 2); while (W * H * DPR * DPR > 9e6) DPR *= .9; if (!cv) return; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.width = W + 'px'; cv.style.height = H + 'px';
      wideL = H >= 600 && (W / H > 1.15 && W >= 900 || W / H > 1.5); fs = wideL ? Math.max(17, Math.min(20 + (W - 1440) * .00997, H / 36)) : Math.max(17, Math.min(20, W / 38)); barH = Math.max(60, 3.1 * fs); host.style.setProperty('--ofs', fs + 'px'); host.style.setProperty('--bar', barH + 'px'); host.classList.toggle('owide', wideL); if (!els.length) return;
      if (wideL) {
        var cw = Math.min(W * .235, 19 * fs), rx = W - cw - 2.2 * fs; box = [W * .03, H * .075, rx - 1.6 * fs, H - barH - .8 * fs];
        var ys = [.80, .13, .30, .47, .64, .855]; els.forEach(function (e, i) { var r = LABELS[i][4] !== 'l'; e.e.style.width = cw + 'px'; e.w = cw; e.x = r ? rx : 2.2 * fs; e.y = H * ys[i]; if (!r) { e.e.style.width = 'max-content'; e.e.style.maxWidth = cw + 'px'; e.w = e.e.offsetWidth; e.y = H * .06 + .72 * fs; e.h = e.e.offsetHeight; e.x = box[0] + (box[2] - box[0]) * .5 - 13 * fs; } e.e.style.left = e.x + 'px'; e.e.style.top = (e.y - fs * .72) + 'px'; });
      } else {
        var side = W / H > 1.2; host.classList.toggle('oside', side); barH = side ? 0 : strp ? strp.offsetHeight : 150; host.style.setProperty('--bar', barH + 'px'); box = side ? [6, 8, W - 292, H - 8] : [6, 58, W - 6, H - barH - 6];
      } dirty = true;
    }
    function tick(now) {
      if (!on) return; requestAnimationFrame(tick); var dt = Math.min(.25, (now - tPrev) / 1000 || .016); if (hold0) { dt = Math.min(dt, .02); hold0--; } tPrev = now; if (!M.body) return; var mv = dirty;
      if (dir) { u += dir * dt * (dir < 0 ? 2.1 : 1); mv = true; if (u >= END) { u = END; dir = 0; btn(); fuller(); } if (u <= 0) { u = 0; dir = 0; btn(); if (!stay) finish(); } }
      for (var i = 0; i < 2; i++) { if (dir < 0) freeT[i] = 0; var d = freeT[i] - free[i]; if (Math.abs(d) > .01) { free[i] += d * (1 - Math.exp(-dt * 10)); mv = true; } }
      for (var a = 0; a < 2; a++) for (i = 0; i < 3; i++) { d = colT[a][i] - col[a][i]; if (Math.abs(d) > 5e-4) { col[a][i] += d * (1 - Math.exp(-dt * 8)); mv = true; } }
      if (ease5(dt)) mv = true; if (mv) { again = false; draw(); dirty = again; }
    }
    function fitBtn(b) { b.style.fontSize = b.style.padding = ''; if (b.scrollWidth > b.clientWidth) { b.style.padding = '0 6px'; var z = parseFloat(getComputedStyle(b).fontSize); while (b.scrollWidth > b.clientWidth && z > 14) b.style.fontSize = (z -= .5) + 'px'; } }
    function btn() { var b = $('openBtn'); b.textContent = dir > 0 || u > 0 && dir === 0 ? tx('assemble_button') : tx('open_button'); fitBtn(b); host.classList.toggle('isopen', u > 0 || dir > 0); }
    function finish() { visT = 0; host.classList.add('veil'); setTimeout(function () { on = false; if (onClose) onClose(); host.classList.remove('on'); setTimeout(function () { if (!host.classList.contains('on')) { host.hidden = true; } document.documentElement.classList.remove('lock'); }, 260); }, 190); }
    // клик до конца загрузки не теряется, второе срабатывание того же клика не собирает обратно
    var tTog = -1e9, hold0 = 0, early = false; function slack() { return Math.max(6, fs * .35); }
    function toggle(e) { var tn = performance.now(); if (tn - tTog < 420) return; tTog = tn; hold0 = 3; dir = dir > 0 || dir === 0 && u > 0 ? -1 : 1; if (reduced) { u = dir > 0 ? END : 0; dir = 0; if (!u && !stay) finish(); } dirty = true; btn(); }
    function hit(x, y) { if (!lastC) return false; var b = [1e9, 1e9, -1e9, -1e9]; function add(p) { var q = scr(lastC, p); b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])]; } [0, 157].forEach(function (X_) { [-5, 205].forEach(function (Y) { [0, 42].forEach(function (Z) { add([X_, Y, Z]); add(ap(lastT, [X_, Y, 40])); }); }); }); return x > b[0] - 12 && x < b[2] + 12 && y > b[1] - 12 && y < b[3] + 12; }
    var drag = null;
    function wire() {
      cv.addEventListener('pointerdown', function (e) { if (!wideL) down5(e); if (pin) return; drag = { x: e.clientX, y: e.clientY, m: 0, f: freeT.slice() }; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', function (e) { if (!wideL && move5(e)) return; if (!drag) { cv.style.cursor = hit(e.clientX, e.clientY) ? (u >= END ? 'grab' : 'pointer') : ''; return; } var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.m = Math.max(drag.m, Math.hypot(dx, dy)); if (drag.m < slack() || dir) return; cv.style.cursor = 'grabbing'; var s = state(u); if (!wideL) { freeT = [Math.max(-62 - F.az, Math.min(78 - F.az, drag.f[0] - dx * .30)), Math.max(-26 - F.el, Math.min(64 - F.el, drag.f[1] + dy * .24))]; return; } freeT = [Math.max(-28 - s.az, Math.min(72 - s.az, drag.f[0] - dx * .28)), Math.max(-14 - s.el, Math.min(50 - s.el, drag.f[1] + dy * .22))]; });
      cv.addEventListener('pointerup', function (e) { if (up5(e)) { drag = null; return; } var d = drag; drag = null; if (!d || d.m >= slack() || !M.body) return; if (!wideL) { if (u >= END) tap5(e.clientX, e.clientY); return; } if (hit(e.clientX, e.clientY)) toggle(); else if (u > 0 || !stay) close(); }); cv.addEventListener('pointercancel', function (e) { up5(e); drag = null; });
      addEventListener('keydown', function (e) { if (on && e.key === 'Escape') { e.stopPropagation(); close(); } }, true); $('openBtn').addEventListener('click', function () { if (built) toggle(); }); addEventListener('resize', layout);
    }
    function close() { if (u > 0) { dir = -1; btn(); if (reduced) { u = 0; dir = 0; dirty = true; if (!stay) finish(); } } else if (!stay) finish(); }
    var wired = false, built = false;
    function show(o) {
      o = o || {}; stay = !!o.stay; onClose = o.onClose || null; getScreen = o.screen || getScreen; host = $('open'); host.hidden = false; host.classList.remove('veil'); document.documentElement.classList.add('lock'); sel = -1; F.f = 0; F.az = PAZ; F.el = 14; F.z = 1; zo = zoT = 1; pan = [0, 0]; panT = [0, 0]; say5(); $('openLoad').hidden = !!M.body; if (o.color) color(o.color, true); on = true; tPrev = performance.now(); u = 0; dir = 0; free = [0, 0]; freeT = [0, 0];
      if (!wired) { wired = true; cv = $('openGl'); wire(); host.addEventListener('pointerup', function (e) { if (!built && e.target.id !== 'openBtn') { early = !early; } }); $('openBtn').addEventListener('click', function () { if (!built) early = !early; }); host.classList.add('on'); }
      return init().then(function () { built = true; $('openLoad').hidden = true; layout(); host.classList.add('on'); btn(); dirty = true; if (o.at !== undefined) { u = o.at; if (o.free) { free = o.free.slice(); freeT = o.free.slice(); } btn(); draw(); } else if (o.play || early) { early = false;  dir = 1; if (reduced) { u = END; dir = 0; } btn(); } requestAnimationFrame(tick); });
    }
    function color(c, now) { colT = [c[0].slice(), c[1].slice()]; if (now) col = [c[0].slice(), c[1].slice()]; dirty = true; }
    return { show: show, close: close, toggle: toggle, color: color, preload: init, get u() { return u; }, get dir() { return dir; }, get on() { return on; }, layout: layout, redraw: function () { dirty = true; }, get frames() { return frN; }, pick: function (i, now) { pick(i); if (now) { for (var q = 0; q < 80; q++) ease5(.1); draw(); } }, set: function (t, f) { u = t; dir = 0; if (f) { free = f.slice(); freeT = f.slice(); } dirty = true; draw(); } };
  })();
  /* ---------- раскрытие прибора: своя сцена на своём холсте ---------- */
  var UNIT = (function () {      // насосный блок
    var host, cv, gl, PM, PT, PQ, M = {}, X = {}, meta, mx, ready = null, W = 0, H = 0, barH = 60, DPR = 1, u = 0, dir = 0, vis = 0, visT = 0, free = [0, 0], freeT = [0, 0], tPrev = 0, on = false, dirty = true, col = [[.01, .01, .01], [.9, .88, .82]], colT = col, onClose = null, getScreen = null, scrTex, wideL = true, box = [0, 0, 0, 0], fs = 20, lang = 'ru', stay = false;
    var END = 7.4, A = window.LIVE.a;
    var LABELS = [['pumps', [164, 60, 46]], ['hoses', [164, -26, 44]], ['wall', [132, 90, 50]], ['socket', [99, 202, 24]], ['clamps', [190, 117, 21]]].map(function (l) { return [tx('unit_' + l[0] + '_title'), tx('unit_' + l[0] + '_text'), l[1], 0, 'r']; });
    function mk(t, c, html) { var e = document.createElement(t); if (c) e.className = c; if (html) e.innerHTML = html; return e; }
    function prog(vs, fs_) {
      var p = gl.createProgram(); [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs_]].forEach(function (s) { var o = gl.createShader(s[0]); gl.shaderSource(o, '#version 300 es\nprecision highp float;precision highp sampler3D;\n' + s[1]); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); });
      ['a0', 'a1', 'a2', 'a3'].forEach(function (n, i) { gl.bindAttribLocation(p, i, n); }); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      var q = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); q[a.name] = gl.getUniformLocation(p, a.name); } return { p: p, u: q };
    }
    var TM = 'uniform sampler3D L; vec3 tm(vec3 c){ c=(log2(max(c*1.12,1e-4))+10.)/16.; return texture(L,clamp(c,0.,1.)*31./32.+.5/32.).rgb; } ';
    var LIT = 'uniform vec3 eye; vec3 lk[3]; vec3 li[3]; void ls(){ lk[0]=normalize(vec3(-.55,.62,.72)); lk[1]=normalize(vec3(.36,.08,.93)); lk[2]=normalize(vec3(.95,.30,-.12)); li[0]=vec3(1.); li[1]=vec3(.62,.64,.66); li[2]=vec3(.62,.72,.85); } ';
    function load(n) { return new Promise(function (ok, no) { var L = window.LIVE; if (L.w[n] === true) return ok(); if (L.w[n]) { L.w[n].push(ok); return; } L.w[n] = [ok]; var s = document.createElement('script'); s.src = 'unit_v2/' + n + '.js'; s.onerror = no; document.head.appendChild(s); }); }
    function bytes(s) { var q = atob(s), b = new Uint8Array(q.length); for (var i = 0; i < q.length; i++) b[i] = q.charCodeAt(i); return b; }
    function inflate(s) { return new Response(new Blob([bytes(s)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(); }
    function buf(d, t) { var b = gl.createBuffer(); gl.bindBuffer(t || gl.ARRAY_BUFFER, b); gl.bufferData(t || gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; }
    function weave(a, n, k) { var o = new a.constructor(n * k); for (var c = 0; c < k; c++) for (var i = 0; i < n; i++) o[i * k + c] = a[c * n + i]; return o; }
    function mesh(n) {
      var m = A['unit/' + n]; return Promise.all(['pos', 'uv', 'nor', 'ids', 'idx'].map(function (k) { return inflate(m[k]); })).then(function (r) {
        var ix = new Int32Array(r[4]), o = new Uint32Array(ix.length), s = 0; for (var i = 0; i < ix.length; i++) { s += ix[i]; o[i] = s; }
        var v = gl.createVertexArray(); gl.bindVertexArray(v);
        // четвёртый байт для выравнивания: положение 4x2, нормаль 4x1
        var P = new Int16Array(r[0]), N = new Int8Array(r[2]), Q = new Uint8Array(r[3]), p4 = new Int16Array(m.n * 4), n4 = new Int8Array(m.n * 4); for (i = 0; i < m.n; i++) { for (var c = 0; c < 3; c++) { p4[i * 4 + c] = P[c * m.n + i]; n4[i * 4 + c] = N[c * m.n + i]; } p4[i * 4 + 3] = Q[i]; }
        buf(p4); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 0, 0); buf(weave(new Uint16Array(r[1]), m.n, 2)); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, 0, 0); buf(n4); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.BYTE, true, 0, 0);
        buf(o, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); M[n] = { v: v, k: m.k }; delete A['unit/' + n];
      });
    }
    function bmp(k) { var b = bytes(A[k].slice(A[k].indexOf(',') + 1)); return createImageBitmap(new Blob([b], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
    function tex(k) { return bmp('unit/' + k).then(function (im) { var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 3); var e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8); X[k] = t; delete A['unit/' + k]; im.close && im.close(); }); }
    function init() {
      if (ready) return ready; host = $('unit'); cv = $('unitGl'); gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('still') }); if (!gl) return (ready = Promise.reject());
      PM = prog('in vec4 a0; in vec2 a1; in vec4 a2; uniform mat4 P,T; uniform float op; out vec2 uv; out vec3 n,w; out float sh; flat out int id; void main(){ vec3 l=a0.xyz*.02; vec4 q=T*vec4(l,1.); float ins=step(.3,l.x)*step(l.x,197.7)*step(.3,l.y)*step(l.y,190.7)*step(-.5,l.z)*step(l.z,59.); sh=mix(1.,op,ins); w=q.xyz; uv=a1; n=mat3(T)*a2.xyz; id=int(a0.w+.5); gl_Position=P*q; }',
        TM + LIT + 'in vec2 uv; in vec3 n,w; in float sh; flat in int id; uniform sampler2D B0,W0,B1,W1; uniform vec4 mm; uniform float k,al,ex; uniform vec3 body,ink; out vec4 o; void main(){ ls(); vec3 b=texture(B0,uv).rgb, v=texture(W0,uv).rgb; b*=b*mm.x; v*=v*mm.y; if(k>.001){ vec3 b1=texture(B1,uv).rgb, v1=texture(W1,uv).rgb; b=mix(b,b1*b1*mm.z,k); v=mix(v,v1*v1*mm.w,k); } vec3 c=b+max(v-b,0.)*(id==1?ink:body); vec3 N=normalize(n),E=normalize(eye-w); float s=0.; vec3 a=vec3(0.); for(int i=0;i<3;i++){ float h=max(dot(N,normalize(lk[i]+E)),0.); a+=li[i]*pow(h,id==3?70.:38.); } c+=a*(id==3?.22:id==1?.0:.014); vec3 t=tm(c*sh*ex); o=vec4(t*al,al); }');
      PT = prog('in vec3 a0; in vec3 a1; uniform mat4 P; out vec3 n,w; void main(){ w=a0; n=a1; gl_Position=P*vec4(a0,1.); }', TM + LIT + 'in vec3 n,w; uniform vec3 base; out vec4 o; void main(){ ls(); vec3 N=normalize(n),E=normalize(eye-w),c=vec3(0.); for(int i=0;i<3;i++){ c+=li[i]*(base*max(dot(N,lk[i])*.86+.14,0.)*1.5+.10*pow(max(dot(N,normalize(lk[i]+E)),0.),30.)); } float dn=smoothstep(4.,40.,w.z)*.55+.45; o=vec4(tm((c+base*.12)*dn),1.); }');
      PQ = prog('in vec3 a0; in vec2 a1; uniform mat4 P,T; out vec2 uv; void main(){ uv=a1; gl_Position=P*T*vec4(a0,1.); }', TM + 'in vec2 uv; uniform sampler2D S; out vec4 o; void main(){ vec2 g=uv*vec2(128.,64.); float s=texture(S,uv).a; vec2 f=abs(fract(g)-.5); float fw=fwidth(g.x); float px=mix(1.,smoothstep(.52,.45,max(f.x,f.y)),clamp(1.-fw*2.2,0.,1.)); o=vec4(tm((vec3(.212,.631,1.)*(2.3*s*px+.10*textureLod(S,uv,2.6).a)+vec3(.0016,.002,.0024))*2.8),1.); }');
      var small = usedSmall = Math.min(innerWidth, innerHeight) < 700 || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096;
      ready = Promise.all([load('unit_mesh'), load(small ? 'unit_tex_s' : 'unit_tex'), load('unit_lut')]).then(function () {
        meta = A['unit/meta']; mx = A['unit/max'];
        return Promise.all(['body', 'lid', 'screw'].map(mesh).concat(['body_b', 'body_w', 'lid0_b', 'lid0_w', 'lid1_b', 'lid1_w', 'screw_b', 'screw_w'].map(tex)).concat([bmp('unit/lut').then(function (im) {
          var c = document.createElement('canvas'); c.width = 32; c.height = 1024; var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); X.lut = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, X.lut); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 32, 32, 32, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(x.getImageData(0, 0, 32, 1024).data.buffer));
          ['MIN_FILTER', 'MAG_FILTER'].forEach(function (f) { gl.texParameteri(gl.TEXTURE_3D, gl['TEXTURE_' + f], gl.LINEAR); }); ['S', 'T', 'R'].forEach(function (f) { gl.texParameteri(gl.TEXTURE_3D, gl['TEXTURE_WRAP_' + f], gl.CLAMP_TO_EDGE); }); })]));
      }).then(function () {
        X.tv = gl.createVertexArray(); gl.bindVertexArray(X.tv); X.tb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, X.tb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); X.ti = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, X.ti); gl.bindVertexArray(null);
        scrTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, scrTex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        ui(); layout(); dirty = true;
      }); return ready;
    }
    var TITLE = 'pumps_open_label', PAZ = 6, VIEWS = [[6, 4, 2.0], [10, -6, 2.4], [-8, 14, 2.4], [2, 30, 2.6], [14, 14, 2.8]], NOFF = [[40, 0], [34, 26], [0, 62], [0, -44], [44, -26]], BIGTEX = 'unit_tex', SPOT = { 2: [132, 105, 50] }, usedSmall = false;
    /* ---------- раскрытие на экране стоя: одна подпись в полосе внизу, номер подводит камеру, два пальца увеличивают ---------- */
    var sel = -1, F = { f: 0, p: [0, 0, 0], az: PAZ, el: 14, z: 1 }, zo = 1, zoT = 1, pan = [0, 0], panT = [0, 0], strp = null, num = [], fing = {}, pin = null, tapT = 0, tapP = [0, 0], numP = [], numA = 0, full = false;
    function pick(i) { sel = i; freeT = [0, 0]; zoT = 1; panT = [0, 0]; if (F.f < .02 && i >= 0) F.p = spot(i); say5(); dirty = true; }
    function spot(i) { var l = LABELS[i], T = lastT || lidM(state(END)); return SPOT[i] || (l[3] ? ap(T, l[2]) : l[2]); }
    function say5() {
      if (!strp) return; [].forEach.call(strp.firstChild.children, function (b, j) { b.setAttribute('aria-pressed', j === sel); }); var t = strp.lastChild; t.firstChild.textContent = sel < 0 ? tx(TITLE) : LABELS[sel][0]; t.lastChild.textContent = sel < 0 ? '' : keep(LABELS[sel][1]); t.lastChild.hidden = sel < 0;
    }
    function strip5() {
      if (strp) return; strp = mk('div', 'ostrip'); var n = mk('div', 'onums'), t = mk('div', 'otx'); t.appendChild(mk('b')); t.appendChild(mk('span')); LABELS.forEach(function (l, i) { var b = mk('button', '', '' + (i + 1)); b.type = 'button'; b.setAttribute('aria-label', l[0]); b.addEventListener('click', function () { pick(sel === i ? -1 : i); }); n.appendChild(b); }); strp.appendChild(n); strp.appendChild(t); host.appendChild(strp);
      var x0 = null; strp.addEventListener('pointerdown', function (e) { x0 = [e.clientX, e.clientY]; }); strp.addEventListener('pointercancel', function () { x0 = null; });
      addEventListener('pointerup', function (e) { if (!x0) return; var dx = e.clientX - x0[0], dy = e.clientY - x0[1]; x0 = null; if (Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy) * 1.3) pick(dx < 0 ? (sel + 2) % (LABELS.length + 1) - 1 : (sel + LABELS.length + 1) % (LABELS.length + 1) - 1); });
    }
    function ease5(dt) {      // камера подъезжает к узлу, увеличение и сдвиг догоняют пальцы
      if (wideL) return false; var g = sel < 0 ? { f: 0, p: F.p, az: PAZ, el: 14, z: 1 } : { f: 1, p: spot(sel), az: VIEWS[sel][0], el: VIEWS[sel][1], z: VIEWS[sel][2] }, mv = false, q = 1 - Math.exp(-dt * (reduced ? 60 : 5)), r = 1 - Math.exp(-dt * 16);
      if (dir < 0) { g = { f: 0, p: F.p, az: PAZ, el: 14, z: 1 }; zoT = 1; panT = [0, 0]; }
      ['f', 'az', 'el', 'z'].forEach(function (n) { var d = g[n] - F[n]; if (Math.abs(d) > .002) { F[n] += d * q; mv = true; } }); for (var i = 0; i < 3; i++) { var d = g.p[i] - F.p[i]; if (Math.abs(d) > .05) { F.p[i] += d * q; mv = true; } }
      d = zoT - zo; if (Math.abs(d) > .002) { zo += d * r; mv = true; } for (i = 0; i < 2; i++) { d = panT[i] - pan[i]; if (Math.abs(d) > .2) { pan[i] += d * r; mv = true; } } return mv;
    }
    function cam5(s, c0) {      // поправки к общей камере: угол, точка взгляда, увеличение
      var q = sm(4.0, END - .5, u), f = F.f * q; return { az: s.az + (F.az - s.az) * q, el: s.el + (F.el - s.el) * q, at: c0.map(function (v, i) { return v + (F.p[i] - v) * f; }), z: (1 + (F.z - 1) * q) * (1 + (zo - 1) * q), pan: [pan[0] * q, pan[1] * q] };
    }
    function down5(e) { fing[e.pointerId] = [e.clientX, e.clientY]; var k = Object.keys(fing); if (k.length === 2) { var a = fing[k[0]], b = fing[k[1]]; pin = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], z: zoT, p: panT.slice() }; drag = null; } }
    function move5(e) {
      if (!fing[e.pointerId]) return false; fing[e.pointerId] = [e.clientX, e.clientY]; if (!pin) return false; var k = Object.keys(fing); if (k.length < 2) return true; var a = fing[k[0]], b = fing[k[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], z = Math.max(.7, Math.min(6 / F.z * 1.6, pin.z * d / Math.max(20, pin.d))), g = z / pin.z, c = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
      // точка под пальцами остаётся под пальцами
      zoT = z; panT = [0, 1].map(function (i) { return m[i] - c[i] - (pin.m[i] - c[i] - pin.p[i]) * g; }); dirty = true; return true;
    }
    function up5(e) { delete fing[e.pointerId]; if (pin) { if (!Object.keys(fing).length) pin = null; return true; } return false; }
    function tap5(x, y) { for (var i = 0; i < numP.length; i++) if (numA > .5 && Math.hypot(x - numP[i][0], y - numP[i][1]) < 25) { pick(i); return; } var t = performance.now(); if (t - tapT < 330 && Math.hypot(x - tapP[0], y - tapP[1]) < 34) { tapT = 0; pick(-1); return; } tapT = t; tapP = [x, y]; }
    // номера расходятся, чтобы не закрывать друг друга и разъёмы; к точке идёт линия
    function nums5(s, c, T, o) {
      var P = LABELS.map(function (l, i) { return scr(c, SPOT[i] || (l[3] ? ap(T, l[2]) : l[2])); }), Q = P.map(function (p, i) { return [p[0] + NOFF[i][0], p[1] + NOFF[i][1]]; }), L = '', hid = F.f > .25 || zo > 1.35, al = o * (hid ? 0 : 1);
      for (var n = 0; n < 40; n++) for (var i = 0; i < Q.length; i++) { for (var j = 0; j < i; j++) { var dx = Q[i][0] - Q[j][0], dy = Q[i][1] - Q[j][1], d = Math.hypot(dx, dy) || 1; if (d < 46) { var m = (46 - d) / 2; Q[i][0] += dx / d * m; Q[i][1] += dy / d * m; Q[j][0] -= dx / d * m; Q[j][1] -= dy / d * m; } } Q[i][0] = Math.max(20, Math.min(box[2] - 14, Q[i][0])); Q[i][1] = Math.max(box[1] + 4, Math.min(box[3] - 4, Q[i][1])); }
      els.forEach(function (e, i) { e.d.style.left = Q[i][0] + 'px'; e.d.style.top = Q[i][1] + 'px'; e.d.style.opacity = al;  if (al > .01) L += '<g opacity="' + al + '"><polyline points="' + P[i] + ' ' + Q[i] + '"/><circle cx="' + P[i][0] + '" cy="' + P[i][1] + '" r="3"/></g>'; });
      numP = Q; numA = al; if (sel >= 0 && F.f > .3) { var p = P[sel]; L += '<g opacity="' + F.f * o + '"><circle class="ring" cx="' + p[0] + '" cy="' + p[1] + '" r="13"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.5"/></g>'; } svg.innerHTML = L; svg.style.opacity = 1;
    }
    function fuller() {      // сначала лёгкие картинки, после раскрытия полные: вблизи виден каждый винт
      if (full || !usedSmall || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096 || (navigator.deviceMemory || 8) < 3) return; full = true; load(BIGTEX).then(function () { var K = ['body_b', 'body_w', 'lid0_b', 'lid0_w', 'lid1_b', 'lid1_w', 'screw_b', 'screw_w'], old = {}; K.forEach(function (k) { old[k] = X[k]; }); return K.reduce(function (p, k) { return p.then(function () { return tex(k); }).then(function () { gl.deleteTexture(old[k]); dirty = true; }); }, Promise.resolve()); }).catch(function () {});
    }
    /* ---------- движение ---------- */
    function sm(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * x * (x * (x * 6 - 15) + 10); }
    function key(K, x) { if (x <= K[0][0]) return K[0][1]; for (var i = 0; i < K.length - 1; i++) if (x <= K[i + 1][0]) { var a = K[i], b = K[i + 1], h = b[0] - a[0], t = (x - a[0]) / h, m0 = i ? (b[1] - K[i - 1][1]) / (b[0] - K[i - 1][0]) : 0, m1 = i < K.length - 2 ? (K[i + 2][1] - a[1]) / (K[i + 2][0] - a[0]) : 0; if (i && (b[1] - a[1]) * (a[1] - K[i - 1][1]) <= 0) m0 = 0; if (i < K.length - 2 && (K[i + 2][1] - b[1]) * (b[1] - a[1]) <= 0) m1 = 0; var t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * b[1] + (t3 - t2) * h * m1; } return K[K.length - 1][1]; }
    var AZ = [[0, 0], [1.5, 26], [2.6, 44], [4.4, 16], [5.9, 52], [END, 24]], EL = [[0, 2], [1.5, 9], [2.6, 15], [4.4, 13], [5.9, 31], [END, 17]];
    function state(t) { return { sc: sm(.15, 1.5, t) * 62 + sm(1.35, 2.3, t) * 60, sa: 1 - sm(1.55, 2.25, t), sr: t < .15 ? 0 : (Math.min(t, 1.5) - .15) * 9, lift: sm(1.3, 2.5, t) * 30 - sm(2.6, 4.2, t) * 6, ang: sm(2.45, 4.5, t) * (wideL ? 118 : 106), az: key(AZ, t), el: key(EL, t), wide: sm(2.3, 4.2, t), tag: sm(END - 1.2, END - .5, t) }; }
    function mul(a, b) { var o = new Float32Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
    var I4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    function lidM(s) { var a = -s.ang * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), ax = -7, az = 63 + s.lift; return new Float32Array([c, 0, -n, 0, 0, 1, 0, 0, n, 0, c, 0, ax - (c * ax + n * 63), 0, az - (-n * ax + c * 63), 1]); }
    function ap(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; }
    function camera(s) {
      var K5 = null; if (!wideL) { K5 = cam5(s, [99 - 40 * s.wide, 82, 30 + 26 * s.wide]); s = Object.assign({}, s, { az: K5.az, el: K5.el }); }
      var a = (s.az + free[0]) * Math.PI / 180, e = (s.el + free[1]) * Math.PI / 180, D = 940, z = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], x = [Math.cos(a), 0, -Math.sin(a)], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
      var at = K5 ? K5.at : [99 - 58 * s.wide, 82, 30 + 26 * s.wide], ey = [at[0] + z[0] * D, at[1] + z[1] * D, at[2] + z[2] * D], w = 224 + (K5 ? 70 : 290) * s.wide, h = 292 + 40 * s.wide, k = Math.min((box[2] - box[0]) / w, (box[3] - box[1] - (1 - s.wide) * 1.2 * fs) / h) * .97 * (K5 ? K5.z : 1), F = k * D, cx = W / 2 + ((box[0] + box[2]) / 2 - W / 2) * s.wide, cy = (H - barH - 1.6 * fs) * .5 + ((box[1] + box[3]) / 2 - (H - barH - 1.6 * fs) * .5) * s.wide, near = 300, far = 1800, zz_ = K5 ? (cx += K5.pan[0], cy += K5.pan[1]) : 0, d = function (q) { return -(q[0] * ey[0] + q[1] * ey[1] + q[2] * ey[2]); };
      var V = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1], ox = 2 * cx / W - 1, oy = 1 - 2 * cy / H, P = [2 * F / W, 0, 0, 0, 0, 2 * F / H, 0, 0, -ox, -oy, -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0];
      return { P: mul(P, V), eye: ey };
    }
    function scr(c, p) { var m = c.P, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15], q = ap(m, p); return [(q[0] / w + 1) / 2 * W, (1 - q[1] / w) / 2 * H]; }
    /* ---------- шлейф экрана: концы на своих разъёмах, длина постоянная ---------- */
    var tv = [], ti = [];
    function V3(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
    function bez(a, b, c, d, n) { var o = []; for (var i = 0; i <= n; i++) { var t = i / n, q = 1 - t; o.push([0, 1, 2].map(function (k) { return q * q * q * a[k] + 3 * t * q * q * b[k] + 3 * t * t * q * c[k] + t * t * t * d[k]; })); } return o; }
    function tube(p, r, seg) {
      var b0 = tv.length / 6, up = [0, 1, 0]; for (var i = 0; i < p.length; i++) {
        var a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(t[0], t[1], t[2]) || 1; t = t.map(function (v) { return v / l; });
        var dt = up[0] * t[0] + up[1] * t[1] + up[2] * t[2], x = V3(up, t, -dt), xl = Math.hypot(x[0], x[1], x[2]); if (xl < .01) { x = [1, 0, 0]; xl = 1; } x = x.map(function (v) { return v / xl; }); up = x; var y = [t[1] * x[2] - t[2] * x[1], t[2] * x[0] - t[0] * x[2], t[0] * x[1] - t[1] * x[0]];
        for (var k = 0; k < seg; k++) { var g = k / seg * 6.2832, c = Math.cos(g), s = Math.sin(g), n = [x[0] * c + y[0] * s, x[1] * c + y[1] * s, x[2] * c + y[2] * s]; tv.push(p[i][0] + n[0] * r, p[i][1] + n[1] * r, p[i][2] + n[2] * r, n[0], n[1], n[2]); if (i) { var j = b0 + (i - 1) * seg, k1 = (k + 1) % seg; ti.push(j + k, j + seg + k, j + k1, j + k1, j + seg + k, j + seg + k1); } }
      }
    }
    function cable(s, T) {
      tv = []; ti = []; var p1 = ap(T, [26.5, 65.8, 10.9]), n1 = [-T[8], -T[9], -T[10]], ax = [T[0], T[1], T[2]], p0 = [139.5, 69.7, 26.2], s0 = [125.5, 69.7, 38.2], dl = Math.hypot(-1, .06, .1), d0 = [-1 / dl, .06 / dl, .1 / dl], s1 = V3(p1, n1, 20), lo = 5, hi = 500, c, i;
      for (var q = 0; q < 26; q++) { var a = (lo + hi) / 2; c = bez(s0, V3(s0, d0, a), V3(s1, n1, a), s1, 44); var L = 0; for (i = 1; i < c.length; i++) L += Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1], c[i][2] - c[i - 1][2]); if (L < 158) lo = a; else hi = a; }
      var top = s.ang < 25 ? 31 + s.lift + s.ang * 3 : 1e3; c.forEach(function (v) { v[2] = Math.min(Math.max(v[2], 4), top); }); tube(c, 2.6, 12);
      for (var k = 0; k < 9; k++) { var o = (k - 4) * 2.54, A0 = [p0[0], p0[1] + o, p0[2]], B0 = V3(p1, ax, o); tube(bez(A0, V3(A0, [0, 0, 1], 10), V3(s0, d0, -10), V3(s0, d0, 2), 9), .75, 6); tube(bez(B0, V3(B0, n1, 9), V3(s1, n1, -8), V3(s1, n1, 2), 9), .75, 6); }
      gl.bindVertexArray(X.tv); gl.bindBuffer(gl.ARRAY_BUFFER, X.tb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tv), gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, X.ti); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ti), gl.DYNAMIC_DRAW);
    }
    function bt(i, t) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }
    function part(c, m, T, n0, n1, k, al, op) {
      gl.useProgram(PM.p); gl.uniform1f(PM.u.op, op === undefined ? 1 : op); gl.uniform1f(PM.u.ex, n0 === 'lid0' ? .56 + .44 * k : 1); gl.uniformMatrix4fv(PM.u.P, false, c.P); gl.uniformMatrix4fv(PM.u.T, false, T); gl.uniform3fv(PM.u.eye, c.eye); ['B0', 'W0', 'B1', 'W1'].forEach(function (q, i) { gl.uniform1i(PM.u[q], i); }); gl.uniform1i(PM.u.L, 4); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_3D, X.lut);
      bt(0, X[n0 + '_b']); bt(1, X[n0 + '_w']); bt(2, X[n1 + '_b']); bt(3, X[n1 + '_w']); gl.uniform4f(PM.u.mm, mx[n0 + '_b'], mx[n0 + '_w'], mx[n1 + '_b'], mx[n1 + '_w']); gl.uniform1f(PM.u.k, k); gl.uniform1f(PM.u.al, al); gl.uniform3fv(PM.u.body, col[0]); gl.uniform3fv(PM.u.ink, col[1]); gl.bindVertexArray(m.v); gl.drawElements(gl.TRIANGLES, m.k, gl.UNSIGNED_INT, 0);
    }
    var again = false, stillShot = params.has('still'), frN = 0, lastS = null, lastC = null, lastT = null;
    function draw() {
      var s = state(u), c = camera(s), T = lidM(s); lastS = s; lastC = c; lastT = T; gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      part(c, M.body, I4, 'body', 'body', 0, 1, .02 + .30 * sm(2, 30, s.lift) + .68 * sm(5, 75, s.ang));     // под крышкой темно, свет входит по мере открытия
      
      part(c, M.lid, T, 'lid0', 'lid1', s.ang / 118, 1);
      if (s.sa > .01) { if (s.sa < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } var S = I4.slice(); S[14] = s.sc; part(c, M.screw, S, 'screw', 'screw', 0, s.sa); }
      gl.bindVertexArray(null); tags(s, c, T); frN++;
    }
    /* ---------- подписи ---------- */
    var els = [], svg, list;
    function ui() {
      svg = $('unitLead'); list = $('unitTags'); list.innerHTML = ''; els = LABELS.map(function (l, i) { var e = mk('div', 'otag', '<i>' + (i + 1) + '</i><b>' + l[0] + '</b><span>' + keep(l[1]) + '</span>'), d = mk('em', 'onum', '' + (i + 1)); list.appendChild(e); list.appendChild(d); return { e: e, d: d, v: 1 }; }); strip5(); say5();
    }
    // точка закрыта корпусом или крышкой: луч от глаза до неё проходит сквозь стенку
    function cut(a, b, ax, at, lo, hi) { var d = b[ax] - a[ax]; if (Math.abs(d) < 1e-6) return false; var t = (at - a[ax]) / d; if (t <= .02 || t >= .985) return false; for (var k = 0, j = 0; k < 3; k++) if (k !== ax) { var v = a[k] + (b[k] - a[k]) * t; if (v < lo[j] || v > hi[j]) return false; j++; } return true; }
    function inv(T, p) { var q = [p[0] - T[12], p[1] - T[13], p[2] - T[14]]; return [T[0] * q[0] + T[1] * q[1] + T[2] * q[2], T[4] * q[0] + T[5] * q[1] + T[6] * q[2], T[8] * q[0] + T[9] * q[1] + T[10] * q[2]]; }
    function hidden(l, c, T) {
      var p = l[3] ? ap(T, l[2]) : l[2], e = c.eye, le = inv(T, e), lp = inv(T, p);
      if (cut(le, lp, 2, 61, [-5, -8], [204, 199]) || !l[3] && (cut(le, lp, 2, 52, [-5, -8], [204, 199]) || cut(le, lp, 0, 203, [-8, 51], [199, 62]))) return true;
      return cut(e, p, 0, -2.5, [-6, -2], [197, 59]) || cut(e, p, 0, 200, [-6, -2], [197, 59]) || cut(e, p, 1, -3, [-3, -2], [201, 59]) || cut(e, p, 1, 194, [-3, -2], [201, 59]) || cut(e, p, 2, -1.5, [-3, -6], [201, 197]);
    }
    function tags(s, c, T) {
      var o = dir < 0 ? 0 : s.tag, L = ''; host.style.setProperty('--tag', o); host.classList.toggle('done', o > .5); if (!wideL) { nums5(s, c, T, o); return; }
      LABELS.forEach(function (l, i) {
        var p = scr(c, l[3] ? ap(T, l[2]) : l[2]), e = els[i], see = hidden(l, c, T) ? 0 : 1; e.v += (see - e.v) * (stillShot ? 1 : .22); if (Math.abs(see - e.v) > .02) again = true; else e.v = see; e.d.style.left = p[0] + 'px'; e.d.style.top = p[1] + 'px'; e.e.style.opacity = e.v * o; e.d.style.opacity = e.v * o;
        if (e.v < .02) return;
        if (wideL && o > .01) { var x = e.x, y = e.y, r = l[4] === 'r', x0 = r ? x - .7 * fs : x + e.w + .7 * fs, k = r ? x0 - 1.6 * fs : x0 + 1.6 * fs; if (r ? k < p[0] : k > p[0]) k = p[0]; if (!r) { var yb = y - .72 * fs + e.h + 8; L += '<g opacity="' + e.v + '"><polyline points="' + p[0] + ',' + p[1] + ' ' + p[0] + ',' + yb + '"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + fs * .2 + '"/></g>'; return; } L += '<g opacity="' + e.v + '"><polyline points="' + p[0] + ',' + p[1] + ' ' + k + ',' + y + ' ' + x0 + ',' + y + '"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + fs * .2 + '"/></g>'; }
      }); svg.innerHTML = L; svg.style.opacity = o;
    }
    function layout() {
      W = +params.get('vw') || innerWidth; H = +params.get('vh') || innerHeight; DPR = params.has('dpr') ? +params.get('dpr') : Math.min(window.devicePixelRatio || 1, H < 600 || W < 700 ? 3 : 2); while (W * H * DPR * DPR > 9e6) DPR *= .9; if (!cv) return; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.width = W + 'px'; cv.style.height = H + 'px';
      wideL = H >= 600 && (W / H > 1.15 && W >= 900 || W / H > 1.5); fs = wideL ? Math.max(17, Math.min(20 + (W - 1440) * .00997, H / 36)) : Math.max(17, Math.min(20, W / 38)); barH = Math.max(60, 3.1 * fs); host.style.setProperty('--ofs', fs + 'px'); host.style.setProperty('--bar', barH + 'px'); host.classList.toggle('owide', wideL); if (!els.length) return;
      if (wideL) {
        var cw = Math.min(W * .235, 19 * fs), rx = W - cw - 2.2 * fs; box = [W * .03, H * .075, rx - 1.6 * fs, H - barH - .8 * fs];
        var ys = [.63, .79, .47, .15, .31]; els.forEach(function (e, i) { var r = LABELS[i][4] === 'r'; e.e.style.width = cw + 'px'; e.w = cw; e.x = r ? rx : 2.2 * fs; e.y = H * ys[i]; if (!r) { e.e.style.width = 'max-content'; e.e.style.maxWidth = cw + 'px'; e.w = e.e.offsetWidth; e.y = H * .06 + .72 * fs; e.h = e.e.offsetHeight; e.x = box[0] + (box[2] - box[0]) * .5 - 13 * fs; } e.e.style.left = e.x + 'px'; e.e.style.top = (e.y - fs * .72) + 'px'; });
      } else {
        var side = W / H > 1.2; host.classList.toggle('oside', side); barH = side ? 0 : strp ? strp.offsetHeight : 150; host.style.setProperty('--bar', barH + 'px'); box = side ? [6, 8, W - 292, H - 8] : [6, 58, W - 6, H - barH - 6];
      } dirty = true;
    }
    function tick(now) {
      if (!on) return; requestAnimationFrame(tick); var dt = Math.min(.25, (now - tPrev) / 1000 || .016); if (hold0) { dt = Math.min(dt, .02); hold0--; } tPrev = now; if (!M.body) return; var mv = dirty;
      if (dir) { u += dir * dt * (dir < 0 ? 2.1 : 1); mv = true; if (u >= END) { u = END; dir = 0; btn(); fuller(); } if (u <= 0) { u = 0; dir = 0; btn(); if (!stay) finish(); } }
      for (var i = 0; i < 2; i++) { if (dir < 0) freeT[i] = 0; var d = freeT[i] - free[i]; if (Math.abs(d) > .01) { free[i] += d * (1 - Math.exp(-dt * 10)); mv = true; } }
      for (var a = 0; a < 2; a++) for (i = 0; i < 3; i++) { d = colT[a][i] - col[a][i]; if (Math.abs(d) > 5e-4) { col[a][i] += d * (1 - Math.exp(-dt * 8)); mv = true; } }
      if (ease5(dt)) mv = true; if (mv) { again = false; draw(); dirty = again; }
    }
    function fitBtn(b) { b.style.fontSize = b.style.padding = ''; if (b.scrollWidth > b.clientWidth) { b.style.padding = '0 6px'; var z = parseFloat(getComputedStyle(b).fontSize); while (b.scrollWidth > b.clientWidth && z > 14) b.style.fontSize = (z -= .5) + 'px'; } }
    function btn() { var b = $('unitBtn'); b.textContent = dir > 0 || u > 0 && dir === 0 ? tx('assemble_button') : tx('open_button'); fitBtn(b); host.classList.toggle('isopen', u > 0 || dir > 0); }
    function finish() { visT = 0; host.classList.add('veil'); setTimeout(function () { on = false; if (onClose) onClose(); host.classList.remove('on'); setTimeout(function () { if (!host.classList.contains('on')) { host.hidden = true; } document.documentElement.classList.remove('lock'); }, 260); }, 190); }
    // клик до конца загрузки не теряется, второе срабатывание того же клика не собирает обратно
    var tTog = -1e9, hold0 = 0, early = false; function slack() { return Math.max(6, fs * .35); }
    function toggle(e) { var tn = performance.now(); if (tn - tTog < 420) return; tTog = tn; hold0 = 3; dir = dir > 0 || dir === 0 && u > 0 ? -1 : 1; if (reduced) { u = dir > 0 ? END : 0; dir = 0; if (!u && !stay) finish(); } dirty = true; btn(); }
    function hit(x, y) { if (!lastC) return false; var b = [1e9, 1e9, -1e9, -1e9]; function add(p) { var q = scr(lastC, p); b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])]; } [0, 198].forEach(function (X_) { [-20, 202].forEach(function (Y) { [0, 62].forEach(function (Z) { add([X_, Y, Z]); add(ap(lastT, [X_, Y, 60])); }); }); }); return x > b[0] - 12 && x < b[2] + 12 && y > b[1] - 12 && y < b[3] + 12; }
    var drag = null;
    function wire() {
      cv.addEventListener('pointerdown', function (e) { if (!wideL) down5(e); if (pin) return; drag = { x: e.clientX, y: e.clientY, m: 0, f: freeT.slice() }; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', function (e) { if (!wideL && move5(e)) return; if (!drag) { cv.style.cursor = hit(e.clientX, e.clientY) ? (u >= END ? 'grab' : 'pointer') : ''; return; } var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.m = Math.max(drag.m, Math.hypot(dx, dy)); if (drag.m < slack() || dir) return; cv.style.cursor = 'grabbing'; var s = state(u); if (!wideL) { freeT = [Math.max(-62 - F.az, Math.min(78 - F.az, drag.f[0] - dx * .30)), Math.max(-26 - F.el, Math.min(64 - F.el, drag.f[1] + dy * .24))]; return; } freeT = [Math.max(-28 - s.az, Math.min(72 - s.az, drag.f[0] - dx * .28)), Math.max(-14 - s.el, Math.min(50 - s.el, drag.f[1] + dy * .22))]; });
      cv.addEventListener('pointerup', function (e) { if (up5(e)) { drag = null; return; } var d = drag; drag = null; if (!d || d.m >= slack() || !M.body) return; if (!wideL) { if (u >= END) tap5(e.clientX, e.clientY); return; } if (hit(e.clientX, e.clientY)) toggle(); else if (u > 0 || !stay) close(); }); cv.addEventListener('pointercancel', function (e) { up5(e); drag = null; });
      addEventListener('keydown', function (e) { if (on && e.key === 'Escape') { e.stopPropagation(); close(); } }, true); $('unitBtn').addEventListener('click', function () { if (built) toggle(); }); addEventListener('resize', layout);
    }
    function close() { if (u > 0) { dir = -1; btn(); if (reduced) { u = 0; dir = 0; dirty = true; if (!stay) finish(); } } else if (!stay) finish(); }
    var wired = false, built = false;
    function show(o) {
      o = o || {}; stay = !!o.stay; onClose = o.onClose || null; getScreen = o.screen || getScreen; host = $('unit'); host.hidden = false; host.classList.remove('veil'); document.documentElement.classList.add('lock'); sel = -1; F.f = 0; F.az = PAZ; F.el = 14; F.z = 1; zo = zoT = 1; pan = [0, 0]; panT = [0, 0]; say5(); $('unitLoad').hidden = !!M.body; if (o.color) color(o.color, true); on = true; tPrev = performance.now(); u = 0; dir = 0; free = [0, 0]; freeT = [0, 0];
      if (!wired) { wired = true; cv = $('unitGl'); wire(); host.addEventListener('pointerup', function (e) { if (!built && e.target.id !== 'unitBtn') { early = !early; } }); $('unitBtn').addEventListener('click', function () { if (!built) early = !early; }); host.classList.add('on'); }
      return init().then(function () { built = true; $('unitLoad').hidden = true; layout(); host.classList.add('on'); btn(); dirty = true; if (o.at !== undefined) { u = o.at; if (o.free) { free = o.free.slice(); freeT = o.free.slice(); } btn(); draw(); } else if (o.play || early) { early = false;  dir = 1; if (reduced) { u = END; dir = 0; } btn(); } requestAnimationFrame(tick); });
    }
    function color(c, now) { colT = [c[0].slice(), c[1].slice()]; if (now) col = [c[0].slice(), c[1].slice()]; dirty = true; }
    return { show: show, close: close, toggle: toggle, color: color, preload: init, get u() { return u; }, get dir() { return dir; }, get on() { return on; }, layout: layout, redraw: function () { dirty = true; }, get frames() { return frN; }, pick: function (i, now) { pick(i); if (now) { for (var q = 0; q < 80; q++) ease5(.1); draw(); } }, set: function (t, f) { u = t; dir = 0; if (f) { free = f.slice(); freeT = f.slice(); } dirty = true; draw(); } };
  })();
  /* ---------- WebGL: мелочи ---------- */
  var C = window.LIVE_CAMS, A = window.LIVE.a, cv = $('gl'), still = params.has('still');
  [['tank', [.205, 0, .075]], ['airtube', [.205, 0, 0]]].forEach(function (q) { C.pts[q[0]] = C.pts[q[0]].map(function (v, i) { return v + q[1][i]; }); }); C.pts.pump1 = [1.03, .682, .412];      // бак и блок на новых местах
  var gl = cv.getContext('webgl2', { antialias: !params.has('noaa'), alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: still || params.has('keep') });
  if (!gl) { $('load').className = 'off'; return; }
  var VIEWPOS = 'uniform vec4 V; uniform vec2 S; vec4 clip(vec2 p){ vec2 c=(p-V.xy)*V.z; return vec4(c.x/S.x*2.-1.,1.-c.y/S.y*2.,0.,1.); }';
  function prog(vs, fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
      var o = gl.createShader(s[0]); gl.shaderSource(o, '#version 300 es\nprecision highp float;precision highp sampler3D;\n' + s[1]); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o);
    });
    gl.bindAttribLocation(p, 0, 'a0'); gl.bindAttribLocation(p, 1, 'a1'); gl.bindAttribLocation(p, 2, 'a2'); gl.bindAttribLocation(p, 3, 'a3');
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p: p, u: u };
  }
  // слой: сетка с обратной дальностью, сдвиг глаза даёт честный сдвиг каждой точки
  var TM = 'uniform sampler3D L; vec3 tm(vec3 c){ c=(log2(max(c*4.,1e-4))+10.)/16.; return texture(L,clamp(c,0.,1.)*31./32.+.5/32.).rgb; } ';
  // час складывается здесь: каждый источник света своей картинкой, потом общая цветопередача рендера
  var PL = prog('in vec3 a0; uniform vec4 R; uniform vec3 P; out vec2 uv; ' + VIEWPOS + ' void main(){ uv=a0.xy; vec2 p=R.xy+a0.xy*R.zw+P.xy*(P.z-a0.z); gl_Position=clip(p); }',
    TM + 'in vec2 uv; uniform sampler2D T0,T1,T2,T3,T4,T5; uniform vec3 c0,c1,c2,c3,c4,c5; uniform float dim,lod,al; out vec4 o; vec3 q(sampler2D s,vec3 k){ if(k.r+k.g+k.b<1e-6) return vec3(0.); vec3 v=texture(s,uv,lod).rgb; return v*v*k; } void main(){ vec4 a=texture(T0,uv,lod); vec3 c=a.rgb*a.rgb*c0+q(T1,c1)+q(T2,c2)+q(T3,c3)+q(T4,c4)+q(T5,c5); c=tm(c); float g=dot(c,vec3(.3,.6,.1)); c=mix(c,vec3(g),(1.-dim)*.45)*dim; o=vec4(c,1.)*a.a*al; }');
  // готовые картинки раскрытий: подгоняются под час цветом
  var PI = prog('in vec3 a0; uniform vec4 R; out vec2 uv; ' + VIEWPOS + ' void main(){ uv=a0.xy; gl_Position=clip(R.xy+a0.xy*R.zw); }', 'in vec2 uv; uniform sampler2D T; uniform float al; uniform vec3 g; out vec4 o; void main(){ vec4 c=texture(T,uv); o=vec4(min(c.rgb*g,vec3(c.a)),c.a)*al; }');
  // вид: n створок на луче. 0: чистый, из щели или открытого проёма; дальше темнее, холоднее и с отражением комнаты
  var PV = prog('in vec3 a0; uniform vec4 R; uniform vec3 P; uniform float dd; out vec2 uv,uw; out float w; ' + VIEWPOS + ' void main(){ vec2 p=a0.xy; w=a0.z; uv=(p-P.xy*(P.z-dd)-R.xy)/R.zw; uw=(p-P.xy*(P.z-.24)-R.xy)/R.zw; gl_Position=clip(p); }',
    TM + 'in vec2 uv,uw; in float w; uniform sampler2D V0,V1,V2,R0,R1,R2; uniform vec3 vw,r0,r1,r2,tint; uniform float n,cl,vk,mx,dim,lod,glow; out vec4 o; vec3 cb(vec3 v){ return v*v*v; } void main(){ vec3 v=vec3(0.); if(vw.x>0.) v+=cb(texture(V0,uv,lod).rgb)*vw.x; if(vw.y>0.) v+=cb(texture(V1,uv,lod).rgb)*vw.y; if(vw.z>0.) v+=cb(texture(V2,uv,lod).rgb)*vw.z; v*=mx; if(glow>0.){ float d=abs(w); float k=(.56*exp(-d*d/.00005)+.21*exp(-d*d/.0005)+.09*exp(-d*d/.004))*glow; o=vec4(tm(v*cl)*k*dim,0.); return; } vec3 c; if(n<.5) c=v*cl; else { c=v*vk*pow(tint,vec3(n))*pow(.42,n-1.); c+=cb(texture(R0,uw,lod).rgb)*r0+cb(texture(R1,uw,lod).rgb)*r1+cb(texture(R2,uw,lod).rgb)*r2; } c=tm(c); float g=dot(c,vec3(.3,.6,.1)); c=mix(c,vec3(g),(1.-dim)*.45)*dim; o=vec4(c,1.); }');
  var PF = prog('in vec3 a0; ' + VIEWPOS + ' void main(){ gl_Position=clip(a0.xy); }', 'uniform vec4 K; out vec4 o; void main(){ o=vec4(K.rgb*K.a,K.a); }');
  // разрез горшка: сухой и мокрый снимок, между ними идёт фронт влаги по карте
  var PC = prog('in vec3 a0; uniform vec4 R; out vec2 uv; ' + VIEWPOS + ' void main(){ uv=a0.xy; gl_Position=clip(R.xy+a0.xy*R.zw); }',
    'in vec2 uv; uniform sampler2D T,U,M; uniform float al,wet; uniform vec3 g; out vec4 o; void main(){ vec4 d=texture(T,uv),w=texture(U,uv); vec3 m=texture(M,uv).rgb; float k=m.g*smoothstep(wet+.015,wet-.07,m.r); vec4 c=mix(d,w,k); float e=m.g*smoothstep(.05,.0,abs(m.r-wet+.02))*step(.02,wet)*step(wet,1.05); c.rgb*=1.-.16*e; c.rgb=min(c.rgb*g,vec3(c.a)); o=c*al; }');
  // вода в трубках: светлые сгустки бегут по карте пути
  var PW = prog('in vec3 a0; uniform vec4 R; out vec2 uv; ' + VIEWPOS + ' void main(){ uv=a0.xy; gl_Position=clip(R.xy+a0.xy*R.zw); }',
    'in vec2 uv; uniform sampler2D T; uniform float al,t,id,u0,u1; out vec4 o; vec2 tap(vec2 q){ vec2 sz=vec2(textureSize(T,0)),p=q*sz-.5,f=fract(p); ivec2 b=ivec2(floor(p)),mx=ivec2(sz)-1; float su=0.,sw=0.; for(int k=0;k<4;k++){ ivec2 d=ivec2(k&1,k>>1); vec4 m=texelFetch(T,clamp(b+d,ivec2(0),mx),0); float w=(d.x==1?f.x:1.-f.x)*(d.y==1?f.y:1.-f.y)*m.a*step(abs(m.b-id),.05); su+=w*(m.r*65280.+m.g*255.)/65535.; sw+=w; } return vec2(su,sw); }' +
    'void main(){ vec2 dx=dFdx(uv),dy=dFdy(uv),a=vec2(0.); a+=tap(uv+dx*.125+dy*.375); a+=tap(uv-dx*.125-dy*.375); a+=tap(uv+dx*.375-dy*.125); a+=tap(uv-dx*.375+dy*.125); float cov=a.y*.25; if(cov<.004) discard; float u=a.x/a.y; if(u>u1) discard; float s=fract(u*26.-t*1.25); float b=smoothstep(0.,.18,s)*smoothstep(.78,.34,s); float head=smoothstep(t*.16+.004,t*.16-.03,u)*step(u0,u); vec3 c=mix(vec3(.20,.60,.88),vec3(.82,.96,1.),b); float q=cov*al*head*(.72+.28*b); o=vec4(c*q,q); }');
  // прибор: запечённый свет сцены, цвет пластика и надписей отдельно
  var PD = prog('in vec3 a0; in vec2 a1; in vec3 a2; in vec2 a3; uniform mat4 M; uniform mat3 N; uniform float kn; out vec2 uv; out vec3 n0,n1; flat out int id,kp; uniform vec3 kc; void main(){ vec3 p=a0*.01, n=a2; if(a3.y>.5){ float c=cos(kn),s=sin(kn); mat2 r=mat2(c,s,-s,c); p.xy=kc.xy+r*(p.xy-kc.xy); n.xy=r*n.xy; } uv=a1; n0=a2; n1=N*n; id=int(a3.x+.5); kp=int(a3.y+.5); gl_Position=M*vec4(p,1.); }',
    'in vec2 uv; in vec3 n0,n1; flat in int id,kp; uniform sampler2D B0,W0,B1,W1,B2,W2,B3,W3; ' + TM + 'uniform vec3 kb0,kw0,kb1,kw1,kb2,kw2,kb3,kw3,body,ink; uniform float dim; out vec4 o; vec3 q(sampler2D s,vec3 k){ vec3 v=texture(s,uv).rgb; return v*v*k; } ' +
    'void main(){ vec3 b=q(B0,kb0)+q(B1,kb1)+q(B2,kb2)+q(B3,kb3), w=q(W0,kw0)+q(W1,kw1)+q(W2,kw2)+q(W3,kw3); vec3 c = id==2 ? w : b+max(w-b,0.)*(id==1?ink:body); vec3 lk=normalize(vec3(-.55,.55,.62)); float r=(dot(normalize(n1),lk)-dot(normalize(n0),lk)); c*=1.+r*1.1; vec3 h=normalize(lk+vec3(.12,.1,.98)); float s0=pow(max(dot(normalize(n0),h),0.),26.),s1=pow(max(dot(normalize(n1),h),0.),26.); if(kp==1&&n0.z<.6) c*=.38; if(id!=1) c+=vec3(.02,.021,.022)*(s1-s0); vec3 t=tm(max(c,0.)); o=vec4(t*dim,1.); }');
  var PS = prog('in vec3 a0; in vec2 a1; uniform mat4 M; out vec2 uv; void main(){ uv=a1; gl_Position=M*vec4(a0,1.); }',
    'in vec2 uv; uniform sampler2D T; uniform sampler3D L; uniform float dim; out vec4 o; void main(){ vec2 g=uv*vec2(128.,64.); float on=texture(T,uv).a; vec2 f=abs(fract(g)-.5); float fw=fwidth(g.x); float px=mix(1.,smoothstep(.52,.45,max(f.x,f.y)),clamp(1.-fw*2.2,0.,1.)); float gw=textureLod(T,uv,2.6).a; vec3 c=vec3(.212,.631,1.)*(2.3*on*px+.10*gw)+vec3(.0016,.002,.0024); c=(log2(max(c*4.,1e-4))+10.)/16.; o=vec4(texture(L,clamp(c,0.,1.)*31./32.+.5/32.).rgb*dim,1.); }');
  function buf(data, target) { var b = gl.createBuffer(); gl.bindBuffer(target || gl.ARRAY_BUFFER, b); gl.bufferData(target || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; }
  function grid(nx, ny, d, c) {
    var v = new Float32Array(nx * ny * 3), ix = new Uint16Array((nx - 1) * (ny - 1) * 6), i, j, k = 0;
    for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) { v[k++] = i / (nx - 1); v[k++] = j / (ny - 1); v[k++] = d ? d[j * nx + i] : c; }
    for (k = 0, j = 0; j < ny - 1; j++) for (i = 0; i < nx - 1; i++) { var a = j * nx + i; ix.set([a, a + 1, a + nx, a + 1, a + nx + 1, a + nx], k); k += 6; }
    var vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf(v); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); buf(ix, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null);
    return { vao: vao, n: ix.length };
  }
  var QUAD = grid(2, 2, null, 0), DYN = { vao: gl.createVertexArray(), b: gl.createBuffer() };
  gl.bindVertexArray(DYN.vao); gl.bindBuffer(gl.ARRAY_BUFFER, DYN.b); gl.bufferData(gl.ARRAY_BUFFER, 72 * 4, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  var aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  function tex(key, data) {
    // data: карта с числами, без сглаживания уровней и без домножения
    return createImageBitmap ? fetchBitmap(A[key], data).then(function (im) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im);
      if (data) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); } else { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      var r = { t: t, w: im.width, h: im.height }; if (im.close) im.close(); delete A[key]; return r;
    }) : Promise.reject();
  }
  function fetchBitmap(uri, data) {
    var s = atob(uri.slice(uri.indexOf(',') + 1)), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return createImageBitmap(new Blob([b], { type: 'image/webp' }), { premultiplyAlpha: data ? 'none' : 'premultiply', colorSpaceConversion: 'none' });
  }
  function script(n) {
    return new Promise(function (ok, no) {
      if (LIVE.w[n] === true) return ok(); if (LIVE.w[n]) { LIVE.w[n].push(ok); return; }
      LIVE.w[n] = [ok]; var s = document.createElement('script'); s.src = (/^(v5|m_)/.test(n) ? 'day_v5c/' : n.slice(0, 3) === 'v4_' ? 'day_v4c/' : n.slice(0, 3) === 'v3_' ? 'day_v3c/' : 'day_v2c/') + n + '.js'; s.onerror = no; s.onload = function () { s.remove(); }; document.head.appendChild(s);
    });
  }

  /* ---------- сцена ---------- */
  var SET = null, sets = {}, DEV = null, BG = {}, MODE = '', ready = false;
  // картинки света: цвет не домножен на прозрачность
  function raw(key) {
    return fetchBitmap(A[key], true).then(function (im) {
      var x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      var o = { t: x, px: im.width * im.height, w: im.width, h: im.height }; if (im.close) im.close(); delete A[key]; return o;
    });
  }
  var NIL = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, NIL); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  var TAG = 'ws', PS_ = {}, VS_ = {}, BGC = '', memPx = 0, busy = 0;
  // проход света: файл на все слои; f: плавное появление, если файл пришёл позже своего часа
  function pass(p) {
    var id = TAG + '/' + p, q = PS_[id]; if (q) { q.used = performance.now(); return q; }
    q = PS_[id] = { t: {}, f: 0, ok: false, used: performance.now() }; busy++; q.tag = TAG; var tg_ = TAG === 'wd' ? DT : TAG, file = p.slice(0, 5) === 'open_' ? (TAG.slice(0, 2) === 'v5' ? TAG + 'o_' : 'wo_') + p.slice(5) : tg_ + '_' + p, twin = TAG === 'wd' ? DT : TAG === DT ? 'wd' : '', tw_ = twin && PS_[twin + '/' + p], pre = file.replace('_', '/').replace(/^(\w+)\/(.*)$/, '$1/$2/'), names = SETM.layers.map(function (l) { return l.n; }).concat(TAG === 'wd' ? [] : ['refl', 'pumpsw']);
    q.file = file; q.w = script(file).then(function () { return p === 'fill' && q.tag === DT ? script('v5_tank_' + q.tag) : tw_ ? tw_.w : 0; }).then(function () { q.mx = A[pre + 'mx']; q.rmx = A[pre + 'rmx'] || 0; return Promise.all(names.filter(function (n) { return A[pre + n]; }).map(function (n) { return raw(pre + n).then(function (t) { q.t[n] = t; memPx += t.px; }); })); }).then(function () { if (tw_ && !q.t.pilaster && tw_.t.pilaster) q.t.pilaster = tw_.t.pilaster; return unitReady(q); }).then(function () { q.ok = true; busy--; needDraw = true; }, function () { busy--; q.bad = true; });
    return q;
  }
  function vtex(n) { var id = TAG + '/v/' + n, q = VS_[id]; if (q) return q; q = VS_[id] = { f: 0, file: TAG + '_v_' + n }; busy++; q.w = script(TAG + '_v_' + n).then(function () { return raw(id); }).then(function (t) { q.t = t; memPx += t.px; busy--; needDraw = true; }, function () { busy--; q.bad = true; }); return q; }
  function bgpass(p) { var id = BGC + '/' + p, q = PS_[id]; if (q) return q; q = PS_[id] = { t: {}, f: 0, file: 'bg_' + BGC + '_' + p }; q.w = script('bg_' + BGC + '_' + p).then(function () { q.mx = A[id + '/mx']; return raw(id + '/bg'); }).then(function (t) { q.t.bg = t; q.ok = true; memPx += t.px; needDraw = true; }, function () { q.bad = true; }); return q; }
  var SETM = null;
  var TMPQ = null;
  function loadSet(key, tag) { TAG = tag; return getSet(key, tag).then(function (m) { return (SETM = m); }); }
  function getSet(key, tag) {
    if (sets[key] && sets[key].tag === tag) return Promise.resolve(sets[key]);
    return Promise.all([script('core'), key === 'm' ? script('v5_core') : 0]).then(function () { if (key === 'd') { A['d/meta'] = Object.assign({}, A['b/meta'], { layers: A['b/meta'].layers.filter(function (l) { return l.n === 'pilaster'; }).map(function (l) { return Object.assign({}, l); }) }); }
      if (A.cam_p) C.cams.cam_plants_p = A.cam_p; var m = A[(key === 'm' ? tag : key) + '/meta']; m.tag = tag; m.layers = m.layers.filter(function (l) { return l.n !== 'band'; }); m.by = {}; m.key = key;
      m.layers.forEach(function (l) { l.m = l.g ? grid(l.g.nx, l.g.ny, l.g.d) : grid(2, 2, null, l.c); l.R = [l.r[0], l.r[1], l.r[2] - l.r[0], l.r[3] - l.r[1]]; m.by[l.n] = l; });
      if (key === 'b' || key === 'd') { m.tr = A['b/tempr']; m.sr = A['b/tempsr']; TMPQ = TMPQ || [tex('b/temp'), tex('b/temps')]; TMPQ[0].then(function (t) { m.tt = t; needDraw = true; }); TMPQ[1].then(function (t) { m.ts = t; needDraw = true; }); }
      return (sets[key] = m);
    });
  }
  function b64(s, T) { var q = atob(s), b = new Uint8Array(q.length); for (var i = 0; i < q.length; i++) b[i] = q.charCodeAt(i); return new T(b.buffer); }
  function loadDevice() {
    return Promise.all([script('core'), script('v4_dev')]).then(function () {
      var m = A['v4/mesh'], d = { m: m }; d.vao = gl.createVertexArray(); gl.bindVertexArray(d.vao);
      buf(b64(m.pos, Int16Array)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 6, 0);
      buf(b64(m.uv, Uint16Array)); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, 4, 0);
      buf(b64(m.nor, Int8Array)); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.BYTE, true, 3, 0);
      buf(b64(m.ids, Uint8Array)); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.UNSIGNED_BYTE, false, 2, 0);
      var ix = b64(m.idx, Uint32Array); d.n = ix.length; buf(ix, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null);
      var s = m.screen.slice().sort(function (a, b) { return b[1] - a[1] || a[0] - b[0]; }), tl = s[0][0] < s[1][0] ? s[0] : s[1], tr = s[0][0] < s[1][0] ? s[1] : s[0], bl = s[2][0] < s[3][0] ? s[2] : s[3], br = s[2][0] < s[3][0] ? s[3] : s[2], q = [];
      [[tl, 0, 0], [tr, 1, 0], [bl, 0, 1], [tr, 1, 0], [br, 1, 1], [bl, 0, 1]].forEach(function (v) { q.push(v[0][0], v[0][1], v[0][2], v[1], v[2]); });
      d.sv = gl.createVertexArray(); gl.bindVertexArray(d.sv); buf(new Float32Array(q)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12); gl.bindVertexArray(null);
      d.st = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, d.st); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return script('v4_light').then(function () { var LS = ['fill', 'dev', 'win', 'lamp'], q = []; d.lm = A['dl/m']; d.l = {}; LS.forEach(function (n) { ['b', 'w'].forEach(function (k) { q.push(raw('dl/' + n + '_' + k).then(function (t) { d.l[n + k] = t.t; })); }); }); return Promise.all([Promise.all(q), 0, fetchBitmap(A['dev/lut'], true)]); }).then(function (r) {
        var c = document.createElement('canvas'); c.width = 32; c.height = 1024; var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(r[2], 0, 0); var px = x.getImageData(0, 0, 32, 1024).data;
        d.lut = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, d.lut); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 32, 32, 32, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(px.buffer));
        ['MIN_FILTER', 'MAG_FILTER'].forEach(function (f) { gl.texParameteri(gl.TEXTURE_3D, gl['TEXTURE_' + f], gl.LINEAR); }); ['S', 'T', 'R'].forEach(function (f) { gl.texParameteri(gl.TEXTURE_3D, gl['TEXTURE_WRAP_' + f], gl.CLAMP_TO_EDGE); });
        DEV = d; return d;
      });
    });
  }

  /* ---------- геометрия камеры ---------- */
  function proj(cam, p) {
    var x = p[0] - cam.pos[0], y = p[1] - cam.pos[1], z = p[2] - cam.pos[2], w = -(x * cam.back[0] + y * cam.back[1] + z * cam.back[2]);
    return [cam.cx + cam.F * (x * cam.right[0] + y * cam.right[1] + z * cam.right[2]) / w, cam.cy - cam.F * (x * cam.up[0] + y * cam.up[1] + z * cam.up[2]) / w, w];
  }
  function par(q, set) { return [q[0] + EYE[0] * set.cam.F * (set.d0 - 1 / q[2]), q[1] + EYE[1] * set.cam.F * (set.d0 - 1 / q[2])]; }
  var EYE = [0, 0], eyeT = [0, 0];
  function inView(v, q) { return [v.box[0] + (q[0] - v.V[0]) * v.V[2], v.box[1] + (q[1] - v.V[1]) * v.V[2]]; }
  // матрица прибора: корпус повёрнут вокруг середины у разъёмов, разъёмы остаются на месте
  function devMat(v, cam, mm_) {
    var m = mm_ || DEV.m.m, cx = Math.cos(rot.y), sx = Math.sin(rot.y), cp = Math.cos(rot.x), sp = Math.sin(rot.x), pv = [80, 95, 10];
    var R = [[cx, 0, sx], [sp * sx, cp, -sp * cx], [-cp * sx, sp, cp * cx]];
    function pt(r) { var o = []; for (var i = 0; i < 3; i++) o.push(m[i][0] * r[0] + m[i][1] * r[1] + m[i][2] * r[2]); return o; }
    var cols = [0, 1, 2].map(function (k) { return pt([R[0][k], R[1][k], R[2][k]]); });
    var t = pt([pv[0] - (R[0][0] * pv[0] + R[0][1] * pv[1] + R[0][2] * pv[2]), pv[1] - (R[1][0] * pv[0] + R[1][1] * pv[1] + R[1][2] * pv[2]), pv[2] - (R[2][0] * pv[0] + R[2][1] * pv[1] + R[2][2] * pv[2])]); for (var i = 0; i < 3; i++) t[i] += m[i][3] - cam.pos[i];
    function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    var s = v.V[2], W = v.box[2], H = v.box[3], F = cam.F, ox = (cam.cx - v.V[0]) * s, oy = (cam.cy - v.V[1]) * s, out = new Float32Array(16), near = .02, far = 4;
    cols.concat([t]).forEach(function (c, k) {
      var x = dot(c, cam.right), y = dot(c, cam.up), w = -dot(c, cam.back), l = k === 3 ? 1 : 0;
      out[k * 4] = 2 * (F * s * x + ox * w) / W - w; out[k * 4 + 1] = w - 2 * (oy * w - F * s * y) / H; out[k * 4 + 2] = (far + near) / (far - near) * w - 2 * far * near / (far - near) * l; out[k * 4 + 3] = w;
    });
    return { M: out, N: new Float32Array([R[0][0], R[1][0], R[2][0], R[0][1], R[1][1], R[2][1], R[0][2], R[1][2], R[2][2]]) };
  }

  /* ---------- цвет корпуса ---------- */
  function lin(h) { return [0, 2, 4].map(function (i) { var v = parseInt(h.substr(i, 2), 16) / 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); }
  var COLORS = [['black', tx('color_black'), '191a1c', 'f2f0ea', '#8fd4ff'], ['white', tx('color_white'), 'ddd6c8', '141414', '#8fd4ff'], ['red', tx('color_red'), 'c42c0c', 'f7f3ea', '#ff9a78'], ['blue', tx('color_blue'), '10224a', 'f2f0ea', '#8fb6ff'], ['yellow', tx('color_yellow'), 'cf9000', '141414', '#f3c95a']];
  var col = 0, body = lin(COLORS[0][2]), ink = lin(COLORS[0][3]), bodyT = body, inkT = ink;
  function setColor(i, now) {
    col = i; bodyT = lin(COLORS[i][2]); inkT = lin(COLORS[i][3]); OPEN.color([bodyT, inkT]); UNIT.color([bodyT, inkT]); [].forEach.call($('unitChips').children, function (q, j) { q.setAttribute('aria-checked', j === i); }); [].forEach.call($('openChips').children, function (q, j) { q.setAttribute('aria-checked', j === i); }); if (now) { body = bodyT.slice(); ink = inkT.slice(); }
    document.documentElement.style.setProperty('--acc', COLORS[i][4]);
    [].forEach.call($('chips').children, function (b, k) { b.setAttribute('aria-checked', k === i); b.tabIndex = k === i ? 0 : -1; }); placeChips(); needDraw = true;
  }

  /* ---------- створки ---------- */
  var PAN = C.panes.map(function (p) { return { x0: p.x0, w: p.pw, o: 0, t: 0 }; }), XL = -2, XR = PAN[4].x0 + PAN[4].w + .006;
  function quadAt(set, x0, x1, z0, z1, dy) {
    var c = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]].map(function (p) { return par(proj(set.cam, [p[0], C.gy + (dy || 0), p[1]]), set); });
    return [c[0], c[1], c[2], c[0], c[2], c[3]];
  }
  function drawTri(v) { var f = new Float32Array(v.length * 3); v.forEach(function (p, i) { f[i * 3] = p[0]; f[i * 3 + 1] = p[1]; }); gl.bindVertexArray(DYN.vao); gl.bindBuffer(gl.ARRAY_BUFFER, DYN.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, f); gl.drawArrays(gl.TRIANGLES, 0, v.length); }
  function flat(v, set, x0, x1, z0, z1, k, dy) { gl.uniform4fv(PF.u.K, k); drawTri(quadAt(set, x0, x1, z0, z1, dy)); }
  // разница створок по глубине, когда они сложены пакетом
  function drawPanes(v, set, dim, lod) {
    var z0 = C.z[0], z1 = C.z[1], iv = PAN.map(function (p) { return [p.x0 + p.o, p.x0 + p.o + p.w]; }), moved = PAN.some(function (p) { return Math.abs(p.o) > .002; }), l = set.by.view, H_ = LT;
    gl.useProgram(PV.p); common(PV, v); gl.uniform4fv(PV.u.R, l.R); gl.uniform3f(PV.u.P, EYE[0] * set.cam.F, EYE[1] * set.cam.F, set.d0); gl.uniform1f(PV.u.dd, l.c); gl.uniform1f(PV.u.dim, dim); gl.uniform1f(PV.u.lod, lod); gl.uniform1f(PV.u.mx, GLASS.vmx); gl.uniform1f(PV.u.cl, H_.cl); gl.uniform1f(PV.u.vk, H_.vk); gl.uniform3fv(PV.u.tint, GLASS.tint); gl.uniform1f(PV.u.glow, 0);
    ['V0', 'V1', 'V2', 'R0', 'R1', 'R2', 'L'].forEach(function (n, i) { gl.uniform1i(PV.u[n], i); }); for (var i = 0; i < 3; i++) { var q = H_.vt[i]; bind(i, q ? q.t.t : NIL); } gl.uniform3f(PV.u.vw, H_.vw[0] || 0, H_.vw[1] || 0, H_.vw[2] || 0);
    [['fill', H_.fill], ['win', H_.win], ['lamp', H_.lamp]].forEach(function (s, i) { var p = pass(s[0]), k = p.ok && p.t.refl ? p.rmx * p.f * GLASS.refl : 0; bind(3 + i, k ? p.t.refl.t : NIL); gl.uniform3f(PV.u['r' + i], s[1][0] * k, s[1][1] * k, s[1][2] * k); }); bind(6, DEV.lut, gl.TEXTURE_3D);
    function area(q, n) { gl.uniform1f(PV.u.n, n); drawTri(q); }
    var a = [l.r[0] - 60, l.r[1] - 60], b = [l.r[2] + 60, l.r[3] + 60]; area([a, [b[0], a[1]], b, a, b, [a[0], b[1]]], 0);
    var cuts = [XL, XR]; iv.forEach(function (c) { cuts.push(c[0], c[1]); }); cuts.sort(function (x, y) { return x - y; });
    for (i = 0; i < cuts.length - 1; i++) { var c0 = Math.max(XL, cuts[i]), c1 = Math.min(XR, cuts[i + 1]), m = (c0 + c1) / 2; if (c1 - c0 < 1e-4) continue; var n = iv.filter(function (c) { return c[0] <= m && c[1] >= m; }).length; if (n) area(quadAt(set, c0, c1, z0, z1 + .02), n); }
    if (H_.bl > .02) {      // ореол белых щелей
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); gl.uniform1f(PV.u.n, 0); var s_ = [[iv[0][0] - .003, 1]]; for (i = 0; i < 4; i++) { var gap = iv[i + 1][0] - iv[i][1]; if (gap > .002) s_.push([(iv[i + 1][0] + iv[i][1]) / 2, gap > .02 ? 0 : 1]); }
      s_.forEach(function (g) { if (!g[1]) return; gl.uniform1f(PV.u.glow, H_.bl); var w = .15, q = quadAt(set, g[0] - w, g[0] + w, z0 + .05, z1 + .02), f = new Float32Array(18), sd = [-w, w, w, -w, w, -w]; q.forEach(function (p, j) { f[j * 3] = p[0]; f[j * 3 + 1] = p[1]; f[j * 3 + 2] = sd[j]; }); gl.bindVertexArray(DYN.vao); gl.bindBuffer(gl.ARRAY_BUFFER, DYN.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, f); gl.drawArrays(gl.TRIANGLES, 0, 6); }); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    gl.useProgram(PF.p); common(PF, v); var k = H_.frame * dim;
    iv.map(function (c, j) { return [c, j]; }).forEach(function (cj) {
      var c = cj[0], dy = moved ? (cj[1] - 2) * .019 : 0; flat(v, set, c[0], c[0] + .007, z0, z1 + .02, [.10 * k, .115 * k, .13 * k, 1], dy); flat(v, set, c[1] - .007, c[1], z0, z1 + .02, [.085 * k, .10 * k, .115 * k, 1], dy); flat(v, set, c[0], c[1], z0, z0 + .048, [.075 * k, .085 * k, .10 * k, 1], dy); flat(v, set, c[0], c[1], z0 + .045, z0 + .049, [.20 * k, .22 * k, .25 * k, 1], dy); flat(v, set, c[0], c[1], z1 - .045, z1 + .003, [.075 * k, .085 * k, .10 * k, 1], dy);
    });
  }

  function nb(s) { return keep(s); }
  /* ---------- узлы ---------- */
  function st() { return ifState(stateAt(T0, null)); }
  var NODES = {
    pot: { view: 0, dot: tx('dot_soil'), w: tx('soil_title'), p: tx('soil_text'), b: '', keep: { plant_pepper: 1, bench: .5 }, zoom: 2.0, side: 'l' },
    tank: { view: 0, dot: tx('dot_tank'), w: tx('tank_title'), p: tx('tank_text'), b: '', keep: { tank: 1, bench: .5 }, zoom: 1.75, side: 'l' },
    pumps: { view: 0, dot: tx('dot_pumps'), w: tx('pumps_open_label'), p: '', b: '', keep: { pumps: 1 }, zoom: 1.5, side: 'l' },
    temp: { view: 1, dot: tx('dot_temperature'), w: tx('temperature_title'), p: tx('temperature_text'), b: tx('temperature_wire'), keep: { pilaster: .46, dev: .85, temp: 1 }, zoom: 1.5, side: 'r' },
    leak: { view: 0, w: '', p: '', b: '', keep: { room: .62, view: .62, bench: 1, tank: .9, plant_pepper: 1, plant_bonsai: 1, plant_orchid: 1, pumps: 1, pilaster: .9, dev: 1 }, zoom: 1.7, side: 'l' },
    empty: { view: 0, w: '', p: '', b: '', keep: { room: .62, view: .62, bench: .8, tank: 1, plant_pepper: .8, plant_bonsai: .8, plant_orchid: .8, pumps: 1, pilaster: .9, dev: 1 }, zoom: 1.4, side: 'l' },
    dev: { view: 1, dot: tx('dot_device'), w: tx('device_title'), p: '', b: '', keep: { pilaster: .5, dev: 1 }, zoom: 1, side: 'r' }
  };
  var ORDERN = ['pot', 'tank', 'temp', 'pumps', 'dev'], act = null, pinned = false, k = 0, kT = 0, tAct = 0, RV = {}, last = null;
  function st0() { return stateAt(T0, null); }
  function loadReveal(n) {
    var key = SET.key, lv_ = n === 'tank' ? waterN() : '', id = key + '/' + n + lv_; if (RV[id]) return RV[id];
    if (n === 'pot') return (RV[id] = script(key + '_pot').then(function () { return Promise.all([tex(key + '/pot_dry'), tex(key + '/pot_wet'), tex(key + '/pot_map', true)]); }).then(function (t) { RV[id].v = { d: t[0], w: t[1], m: t[2], r: A[key + '/pot'].r, an: A[key + '/pot'].an }; needDraw = true; }));
    if (n === 'tank' && !/^\d$/.test(lv_)) return (RV[id] = loadLevel(key, lv_));
    if (n === 'tank') return (RV[id] = script(key + '_tank' + lv_).then(function () { var k_ = key + lv_, m = A[k_ + '/tankx'], q = []; for (var i = 0; i < m.n; i++) q.push(tex(k_ + '/tank_' + i)); return Promise.all(q).then(function (t) { RV[id].v = { f: t, r: m.r, an: m.an }; needDraw = true; }); }));
    if (n === 'leak') return (RV[id] = Promise.resolve()); if (n === 'empty') return (RV[id] = script('v3_low_' + key).then(function () { var m = A['x/' + key + '/low'], q = []; for (var i = 0; i < m.n; i++) q.push(tex('x/' + key + '/low_' + i)); return Promise.all(q).then(function (t) { RV[id].v = { f: t, r: m.r, an: m.an }; needDraw = true; }); }));
    if (n === 'pumps') return (RV[id] = script(key + '_pumps').then(function () { return Promise.all([0, tex(key + '/flow', true)]); }).then(function (t) { RV[id].v = { f: t[1], fr: A[key + '/flowr'] }; needDraw = true; }));
    return (RV[id] = Promise.resolve());
  }
  function rv(n) { if (n === 'tank' && waterN() === 'low') n = 'empty'; var p = SET && RV[SET.key + '/' + n + (n === 'tank' ? waterN() : '')]; return p && p.v; }
  var dayHeld = false;
  function openDevice() { if (OPEN.on || UNIT.on) return; if (act) closeNode(); hold(); OPEN.show({ play: true, color: [bodyT, inkT], screen: function () { renderScreen(composeScreen(st(), T0, 0)); return image; }, onClose: function () { release(); needDraw = true; } }); }
  function openUnit() { if (UNIT.on || OPEN.on) return; if (act) closeNode(); hold(); UNIT.show({ play: true, color: [bodyT, inkT], onClose: function () { release(); needDraw = true; } }); }
  function openNode(n, pin) {
    if (n === 'dev' || n === 'pumps') { if (pin) (n === 'dev' ? openDevice : openUnit)(); return; } if (gateB(function () { openNode(n, pin); }, n)) return; if (!ready) return; if (act === n) { pinned = pinned || pin; return; }
    var N = NODES[n], el = $('node'); if (act) { kT = 0; }
    act = last = n; hold(); pinned = !!pin; tAct = performance.now(); k = 0; kT = 1; loadReveal(n); if (n === 'pot') loadReveal('pumps');
    el.children[0].textContent = nb(N.w); el.children[1].textContent = nb(N.p); el.children[2].textContent = nb(N.b); el.hidden = false;
    document.documentElement.classList.add('open'); [].forEach.call($('hots').children, function (b) { b.classList.toggle('on', b.dataset.n === n); b.setAttribute('aria-expanded', b.dataset.n === n); });
    nodeUp = 0; target(n); placeNode(); placeChips(); needDraw = true;
  }
  var muted = null;
  function closeNode() { if (!act) return; muted = NODES[act].dot ? act : null; if (IFN[act]) ifEnd(); act = null; release(); if (MODE === 'phone') { kT = 0; pocketClose(); } else if (NODES[muted || 'leak'].dot) VW.forEach(function (v) { if (v && v.home) go(v, v.home.slice()); }); else { VW.forEach(function (v) { if (v && v.home) go(v, v.home.slice()); }); pocketClose(); } pinned = false; kT = 0; document.documentElement.classList.remove('open'); [].forEach.call($('hots').children, function (b) { b.classList.remove('on'); b.setAttribute('aria-expanded', false); }); setTimeout(function () { if (!act) $('node').hidden = true; }, 380); $('tags').innerHTML = ''; $('tags')._h = ''; $('lead').innerHTML = ''; placeChips(); needDraw = true; }

  /* ---------- раскладка ---------- */
  var VW = [null, null], DPR = 1, vw = 0, vh = 0, fs = 20, rot = { x: 0, y: 0, tx: 0, ty: 0 }, knob = 0, knobT = 0, CAMR = null;
  function px(el, l, t, w, h) { var s = $(el).style; s.left = l + 'px'; s.top = t + 'px'; if (w !== undefined) s.width = w + 'px'; if (h !== undefined) s.height = h + 'px'; }
  function setView(i, box, cover, scale, want) {
    // cover: пределы картинки; scale: точек экрана на точку картинки; want: левый верхний угол окна в точках картинки
    var x = Math.max(cover[0], Math.min(cover[2] - box[2] / scale, want[0])), y = Math.max(cover[1], Math.min(cover[3] - box[3] / scale, want[1]));
    VW[i] = { box: box, cover: cover, home: [x, y, scale], V: [x, y, scale], from: [x, y, scale], to: [x, y, scale], a: 1 };
  }
  function layout() {
    vw = +params.get('vw') || innerWidth; vh = +params.get('vh') || innerHeight; if (params.has('ox')) $('stage').style.cssText = 'right:auto;bottom:auto;width:' + vw + 'px;height:' + vh + 'px;left:-' + params.get('ox') + 'px'; var a = vw / vh, mode = a > 1.15 && vw >= 900 || a > 1.5 ? 'wide' : 'phone', root = document.documentElement; LITE = mode === 'wide' && (vw < 1600 || vh < 600); FLAT = LITE && vh < 600; root.classList.toggle('lite', LITE); root.classList.toggle('flat', FLAT); root.classList.toggle('pad', false);
    fs = mode === 'phone' ? 17 : mode === 'tablet' ? 19 : Math.max(17.6, Math.min(20 + (vw - 1440) * .00997, vh / 36)); document.body.style.setProperty('--fs', fs + 'px');
    ['wide', 'tablet', 'phone', 'stack', 'tight', 'slim'].forEach(function (c) { root.classList.toggle(c, c === mode && mode !== 'phone' || c === 'stack' && mode === 'tablet'); }); root.classList.toggle('pocket', mode === 'phone');
    if (mode === 'tablet' && !params.get('vh')) vh = Math.max(560, ($('svh').offsetHeight || innerHeight) - 46); MODE = mode; homeV3(); if (mode === 'phone') return layoutPhone(); flow(LITE ? FLAT ? ['read', 'kit'] : ['kit'] : []); VHC = vh; DPR = Math.min(window.devicePixelRatio || 1, vw < 1600 ? 2 : 1.5); if (params.has('dpr')) DPR = +params.get('dpr'); cv.width = Math.round(vw * DPR); cv.height = Math.round(vh * DPR);
    $('say').innerHTML = (mode === 'phone' ? [tx('lead_phone_1'), tx('lead_phone_2')] : [tx('lead_wide_1'), tx('lead_wide_2')]).map(function (s) { return '<span style="display:inline-block">' + nb(s) + '</span>'; }).join(' '); document.querySelector('h1').textContent = nb(tx('headline')); if (mode === 'wide') $('say').style.cssText = ''; MODE = mode; buildScale(mode === 'phone' || FLAT); var set = SET;
    if (mode === 'wide') {
      var cw = Math.round(FLAT ? Math.min(vw * .36, vh * .82) : Math.max(330, Math.min(vw * .285, vh * .66))), lw = vw - cw; $('read').style.width = FLAT ? '' : cw + 'px'; $('read').style.left = ''; $('read').style.top = ''; $('read').style.height = '';
      root.classList.remove('tight'); if ([].some.call($('facts').querySelectorAll('div'), function (d) { return d.scrollWidth > d.clientWidth + 1 || d.children[0].offsetHeight > parseFloat(getComputedStyle(d.children[0]).fontSize) * 1.5; }) || $('read').scrollWidth > cw + 1) root.classList.add('tight'); if (FLAT) root.classList.remove('tight'); var rh = FLAT ? 0 : $('read').offsetHeight, span = Math.min(2060, Math.max(1880, lw / vh * 1500)), s = Math.max(lw / 2060, Math.min(lw / 1880, vh / 1490)), sh = Math.min(vh, 1545 * s);
      if (set) {
        setView(0, [0, 0, lw, sh], [130, 28, 2376, 1580], s, [2376 - lw / s, Math.max(40, 1530 - sh / s)]); CAMR = C.cams.cam_b;
        var dh = vh - rh, s2 = Math.max(cw / 1040, dh / 1590, Math.min(cw / 700, dh / 1185)); setView(1, [lw, rh, cw, dh], [2393, 0, 3456, 1600], s2, [2795 - cw / s2 / 2, 868 - dh / s2 / 2]);
      }
      $('rail').style.marginLeft = ''; var scH = 2.5 * fs, bot = 1.75 * fs; var pb = Math.max(44, 2.5 * fs); px('play', 1.8 * fs, vh - scH - bot, pb, pb); px('scale', 1.8 * fs + pb + 1.1 * fs, vh - scH - bot, (FLAT ? lw * .60 : lw) - 3.6 * fs - pb - 1.1 * fs, scH);
      if (VW[0]) {
        var tk = inView(VW[0], [1392, 0])[0], info = $('info'), free = tk - 2.8 * fs; root.classList.toggle('slim', free < 25 * fs); info.style.width = Math.min(free, 31 * fs) + 'px'; info.style.left = 1.8 * fs + 'px'; info.style.top = (vh - scH - bot - 1.7 * fs - info.offsetHeight) + 'px';
        var sd = $('shade').style; sd.left = 0; sd.bottom = 0; sd.width = (FLAT ? lw * .62 : lw) + 'px'; sd.height = (info.offsetHeight + scH + bot + 4.6 * fs) + 'px'; sd.setProperty('--sw', (tk + 0) + 'px'); sd.webkitMaskImage = sd.maskImage = FLAT ? 'linear-gradient(to right,#000 62%,transparent)' : ''; $('shade').style.background = 'linear-gradient(to top, rgba(8,10,13,.93) 0, rgba(8,10,13,.70) ' + (scH + bot) + 'px, rgba(8,10,13,0) ' + (scH + bot + 1.9 * fs) + 'px)';
        shadeL(tk, info.offsetHeight + scH + bot + 3.4 * fs);
      }
    } else {
      var ph = mode === 'phone', hi = ph ? 54 : 92, hs = ph ? 88 : 122, hr, h1, h2; shadeL(0, 0);
      px('info', 0, 0, vw, hi); $('read').style.width = '';
      if (ph) { $('read').style.height = ''; px('read', 0, 0, vw); hr = Math.max(204, $('read').offsetHeight); h1 = Math.round(Math.min(vw / 1.5, (vh - hi - hs - hr) * .53)); h2 = vh - hi - hs - hr - h1; px('read', 0, hi + h1 + h2, vw, hr); $('say').style.width = Math.round(vw * .53) + 'px'; px('say', 14, hi + h1 - $('say').offsetHeight - 40); $('kitBtn').style.cssText = 'left:14px;top:' + (hi + h1 - 44) + 'px'; }
      else { h1 = Math.round((vh - hi - hs) * .56); h2 = vh - hi - hs - h1; px('read', Math.round(vw / 2), hi + h1, Math.ceil(vw / 2), h2); hr = h2; $('say').style.width = '390px'; px('say', 24, hi + h1 - $('say').offsetHeight - 46); $('kitBtn').style.cssText = 'left:24px;top:' + (hi + h1 - 50) + 'px'; }
      var pp_ = ph ? 14 : 24, pb = ph ? 44 : 52; px('scale', 0, vh - hs, vw, hs); $('rail').style.marginLeft = (pb + 14) + 'px'; px('play', pp_, vh - hs + (hs - pb) / 2 - (ph ? 4 : 6), pb, pb);
      if (set) {
        var W = set.size[0], H = Math.min(985, set.size[1]), sc = Math.max(vw / (W * .965), h1 / (H * .965)); setView(0, [0, hi, vw, h1], [W * .012, H * .012, W * .988, H * .988], sc, [W * .02, H * .985 - h1 / sc]);
        var bg = ph ? 'cam_dev_p' : 'cam_dev_t', c = C.cams[bg], bw = ph ? vw : Math.round(vw / 2), bh = ph ? h2 : h2 - 56, sb = ph ? Math.max(vw / 1600, bh / 660) : Math.max(bw / (c.size[0] - 112), bh / 700); CAMR = c; VW.bg = bg; setView(1, [0, hi + h1, bw, bh], [ph ? 0 : 112, 0, c.size[0], c.size[1]], sb, ph ? [140, 450 - bh / sb / 2] : [480 - bw / sb / 2, 390 - bh / sb / 2]);
      }
    }
    if (mode === 'wide') { ['kit', 'kitBtn'].forEach(function (q) { $(q).style.cssText = ''; }); } else { var kr = rct($('read')); $('kit').style.cssText = 'left:' + kr.left + 'px;top:' + kr.top + 'px;width:' + kr.width + 'px;height:' + (vh - kr.top) + 'px'; }
    var h1_ = document.querySelector('h1'); h1_.style.maxWidth = ''; if (mode === 'tablet') h1_.style.maxWidth = ($('tour').getBoundingClientRect().left - h1_.getBoundingClientRect().left - 18) + 'px';
    if (set) { var wallW = 0; if (mode === 'wide') { var w0_ = SET; SET = set; wallW = signLeft(VW[0], SIGN.y1) - VW[0].box[0]; SET = w0_; } var small = wallW < 84; root.classList.toggle('langsmall', small); SIGN.on = !small; signPlace(); if (small) { var vb = VW[1].box, lb = $('langBtn').style; lb.top = (mode === 'wide' ? vh - 44 - .3 * fs : vb[1] + (mode === 'phone' ? 48 : 44)) + 'px'; lb.left = (mode === 'wide' ? vb[0] + 10 : vb[0] + vb[2] - 12) + 'px'; lb.transform = mode === 'wide' ? 'none' : ''; lb.fontSize = mode === 'wide' ? '19px' : mode === 'tablet' ? '18px' : ''; lb.paddingLeft = mode === 'wide' ? '0' : ''; if (mode === 'wide' && vw < 1200) { lb.left = (vb[0] + vb[2] - 10) + 'px'; lb.transform = ''; lb.fontSize = '17px'; lb.top = (vh - 33) + 'px'; lb.minHeight = lb.height = lb.lineHeight = '33px'; } else lb.minHeight = lb.height = lb.lineHeight = '';  $('langs').style.cssText = 'left:' + vb[0] + 'px;top:' + vb[1] + 'px;width:' + vb[2] + 'px;height:' + vb[3] + 'px'; [].forEach.call($('langs').children, function (b) { b.style.cssText = ''; }); } else $('langs').style.cssText = '';
      placeHots(); placeChips(); if (act) { target(act); placeNode(); } } needDraw = true;
  }
  function shadeL(w, h) { var e = $('shadeL'); if (!e) { e = document.createElement('div'); e.id = 'shadeL'; $('shade').after(e); } e.style.cssText = 'position:absolute;left:0;bottom:0;pointer-events:none;transition:opacity .5s;width:' + w + 'px;height:' + h + 'px;background:linear-gradient(to top,rgba(8,10,13,.86) 0,rgba(8,10,13,.74) 62%,rgba(8,10,13,0) 100%);-webkit-mask-image:linear-gradient(to right,#000 0,#000 74%,transparent 100%);mask-image:linear-gradient(to right,#000 0,#000 74%,transparent 100%);opacity:' + (act ? 0 : 1); }
  function anchor(n) {
    if (n === 'dev') return NODES.dev.view === 1 && wideSet() ? devPt([128, 100, 42]) : devPt([150, 60, 42]);
    var p = { pot: C.pts.pot, tank: C.pts.tank, pumps: C.pts.pump1, temp: C.pts.temp }[n];
    return NODES[n].view === 0 ? par(proj(SET.cam, p), SET) : proj(CAMR, p);
  }
  function devPt(l) { var m = DEV.m.m; return proj(CAMR, [0, 1, 2].map(function (i) { return m[i][0] * l[0] + m[i][1] * l[1] + m[i][2] * l[2] + m[i][3]; })); }
  function placeHots() {
    [].forEach.call($('hots').children, function (b) {
      var n = b.dataset.n, N = NODES[n], v = VW[N.view]; if (!v || (n === 'temp' && MODE !== 'wide')) { b.hidden = true; return; } b.hidden = false; if (MODE === 'phone' && N.view === 0) { b.hidden = true; return; } if (0) { var e_ = inView(v, anchor(n)); if (e_[0] < 14 || e_[0] > vw - 14) { b.hidden = true; return; } }
      var q = anchor(n); if (n === 'pot') q = [q[0], q[1]]; if (n === 'tank') q = [q[0] + 22 * SET.size[0] / 3456, q[1] + 20 * SET.size[0] / 3456]; if (n === 'pumps' && !wideSet()) q = par(proj(SET.cam, [.895, .682, .412]), SET); if (n === 'temp') q = [q[0], q[1] - 46];
      var p = inView(v, q); if (n === 'dev' && !wideSet()) p = [v.box[0] + v.box[2] - 20, v.box[1] + 26]; b.style.left = Math.max(v.box[0] + 16, Math.min(v.box[0] + v.box[2] - 16, p[0])) + 'px'; var ex = p[0] + 26 + b.children[1].offsetWidth - (v.box[0] + v.box[2] - 3), over = false; if (ex > 0 && n !== 'dev') { if (ex < 48) b.style.left = (p[0] - ex) + 'px'; else over = true; } b.style.top = Math.max(v.box[1] + 14, Math.min(v.box[1] + v.box[3] - 14, p[1])) + 'px'; b.className = (act === n ? 'on ' : '') + (n === 'dev' && MODE !== 'wide' || over ? 'l' : '');
    });
  }
  // куда приблизиться: узел целиком в кадре, точка под курсором почти не уезжает
  function focus(n) {
    if (n === 'temp') return [2396, 1010, 2990, 1420];
    if (n === 'dev') return null; var r = n !== 'tank' && rv(n) && rv(n).r; if (r) return r;
    var K = SET.key === 'b' ? { pot: [1469, 664, 1884, 1040], tank: [1540, 1100, 1965, 1600], pumps: [1970, 888, 2391, 1080] } : { pot: [895, 443, 1175, 709], tank: [935, 690, 1240, 1080], pumps: [1229, 591, 1536, 773] }; return K[n];
  }
  function go(v, to) { v.from = v.V.slice(); v.to = to; v.a = 0; }
  // телефон: раскрытый узел занимает оба кадра, прибор тоже раскрывается во всю высоту, под ним ряд образцов
  var nodeUp = 0;
  function tall(k) { return; VW.forEach(function (v) { if (!v || !v.box) return; if (!v.b0) v.b0 = v.box.slice(); v.box = v.b0.slice(); }); var a = VW[0].b0, h = a[3] + VW[1].b0[3]; if (k === 0) VW[0].box = [0, a[1], vw, h - nodeUp]; if (k === 1) VW[1].box = [0, a[1], vw, h - 54]; }
  function target(n) {
    if (MODE === 'phone') return pocketTarget(n); if (IFN[n]) return ifTarget(n); var N = NODES[n], v = VW[N.view], o = VW[1 - N.view]; tall(N.view); if (o) go(o, o.home.slice()); var f = focus(n); if (n === 'dev' && MODE === 'phone') { var sd = v.box[3] / 900; go(v, [Math.max(0, 380 - vw / sd / 2), 0, sd]); return; } if (!f || !v) { if (v) go(v, v.home.slice()); return; }
    var s = Math.min(v.home[2] * (MODE === 'phone' ? 4 : N.zoom), v.box[3] * (MODE === 'wide' ? .74 : MODE === 'phone' ? .66 : .92) / (f[3] - f[1]), v.box[2] * (MODE === 'wide' ? (n === 'temp' ? .98 : .6) : MODE === 'phone' ? (n === 'pot' ? .84 : n === 'tank' ? .7 : .9) : .9) / (f[2] - f[0])); s = Math.max(s, v.home[2]);
    if (n === 'pumps') s = Math.min(s, v.home[2] * (MODE === 'wide' ? 1.32 : 1.5));
    if (MODE === 'phone') s = Math.max(s, v.box[3] / (v.cover[3] - v.cover[1]));
    var cx = (f[0] + f[2]) / 2, cy = (f[1] + f[3]) / 2, tx = MODE === 'wide' ? (N.view ? .5 : n === 'tank' ? .60 : n === 'pot' ? (v.box[2] < 760 ? .5 : .635) : .66) : .5, ty = .5, x = cx - v.box[2] / s * tx, y = cy - v.box[3] / s * ty, c = n === 'tank' && SET.key === 'p' ? [v.cover[0], v.cover[1], v.cover[2], SET.size[1] * .992] : v.cover;
    go(v, [Math.max(c[0], Math.min(c[2] - v.box[2] / s, x)), Math.max(c[1], Math.min(c[3] - v.box[3] / s, y)), s]);
  }
  function fitHead(el) { var q = el.children[0]; q.style.fontSize = ''; if (q.scrollWidth > q.clientWidth + 1) q.style.fontSize = Math.floor(parseFloat(getComputedStyle(q).fontSize) * q.clientWidth / q.scrollWidth * .98) + 'px'; }
  function placeNode() {
    var el = $('node'), N = NODES[act]; if (!act) return; el.classList.toggle('ifn', !!IFN[act]); if (MODE === 'phone') return pocketNode();
    if (MODE !== 'wide') { var r = rct($('read')); el.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px'; fitHead(el); el.children[1].style.fontSize = ''; var ex = el.scrollHeight - el.clientHeight; if (ex > 0 && MODE === 'tablet') { el.children[0].style.fontSize = '42px'; el.children[1].style.fontSize = '17px'; ex = el.scrollHeight - el.clientHeight; } if (ex > 0) { ex = Math.min(ex + 6, 130); el.style.top = (r.top - ex) + 'px'; el.style.height = (r.height + ex) + 'px'; } ex = Math.max(0, ex); if (MODE === 'phone' && ex !== nodeUp) { nodeUp = ex; target(act); } return; }
    var strip = vh - VW[0].box[3]; el.classList.toggle('low', strip > 8 * fs); if (strip > 8 * fs) { el.style.cssText = 'left:' + 1.8 * fs + 'px;top:' + (VW[0].box[3] + .8 * fs) + 'px;width:' + (VW[0].box[2] - 3.6 * fs) + 'px'; return; }
    el.style.cssText = ''; var v = VW[0], w = Math.min((IFN[act] ? 21 : 17) * fs, v.box[2] * (IFN[act] ? .36 : .3)), h; el.style.width = w + 'px'; fitHead(el); if (act === 'empty') { var hr = document.createRange(); hr.selectNodeContents(el.children[0]); var hw = hr.getBoundingClientRect().width, hm = w * .80; if (hw > hm) el.children[0].style.fontSize = Math.floor(parseFloat(getComputedStyle(el.children[0]).fontSize) * hm / hw) + 'px'; } h = el.offsetHeight; var x;
    if (IFN[act]) x = 1.8 * fs; else if (N.view === 0) { var f = focus(act), left = (f[0] - v.to[0]) * v.to[2]; x = Math.max(1.8 * fs, left - w - (act === 'pot' ? 8.6 : 2.4) * fs); } else x = v.box[2] - w - 2.2 * fs;
    if (act === 'pumps') x = 1.8 * fs;
    var y = IFN[act] || act === 'pumps' ? vh - h - 3.2 * fs : act === 'tank' ? Math.min(vh - h - 1.2 * fs, v.box[1] + (proj(SET.cam, C.pts.airtube)[1] - v.to[1]) * v.to[2] + 2.4 * fs) : Math.max(2 * fs, v.box[3] * .5 - h * .62); el.style.left = x + 'px'; el.style.top = y + 'px';
  }
  function leftRoom(x, y, z, s) { if (MODE !== 'wide') return ''; var g = document.createRange(), m = 0; [0, 1].forEach(function (i) { g.selectNodeContents($('node').children[i]); [].forEach.call(g.getClientRects(), function (r) { if (r.top < y + 1.1 * z && r.bottom > y - .9 * z) m = Math.max(m, r.right); }); }); var room = x - 18 - m; return room >= s.length * z * .62 ? '' : ';max-width:' + Math.max(58, room) + 'px;white-space:normal;text-align:right;line-height:1.05'; }
  function airUp(p, a0) { if (MODE !== 'wide') return false; var r = $('node').getBoundingClientRect(), w = tx('tank_air_tube').length * fs * .47 + 14; return r.right > a0 - w && r.top < p[1] + 1.2 * fs && r.bottom > p[1] - 1.2 * fs; }
  // подписи частей с выносными линиями
  function tags() {
    var L = '', T = ''; if (!act || k < .55) { if ($('tags').innerHTML) { $('tags').innerHTML = ''; $('tags')._h = ''; $('lead').innerHTML = ''; } return; }
    var N = NODES[act], v = VW[N.view], s = st().pots[0], r = rv(act), W = SET.size[0], H = SET.size[1], list = [], small = MODE === 'phone';
    function at(a) { return inView(v, [a[0] * W, a[1] * H]); }
    if (act === 'pot' && r) { var rr = r.r, L0 = inView(v, [rr[0], 0])[0], R0 = inView(v, [rr[2], 0])[0]; list = [['upper', tx('soil_top_probe'), s.upper + ' %', 'l'], ['lower', tx('soil_bottom_probe'), s.lower + ' %', 'r'], ['ring', tx('soil_ring'), '', small ? 'u' : 'r'], ['leak', tx('soil_leak'), tx(s.wet ? 'soil_leak_wet' : 'soil_leak_dry'), 'l']].map(function (q) { return [q[0] === 'ring' ? inView(v, proj(SET.cam, C.pts.ring)) : at(r.an[q[0]]), q[1], q[2], q[3], q[3] === 'l' ? L0 + (small ? 6 : 1.0 * fs) : R0 - (small ? 8 : .5 * fs)]; }); }
    if (act === 'tank' && r) { var fr_ = focus('tank'), a0 = inView(v, [fr_[0], 0])[0], b0 = inView(v, [fr_[2], 0])[0]; var lv = at(r.an.level); lv[0] = a0 + (b0 - a0) * .8; var ly = lv[1], lz = [at(r.an.stone)[1], at(r.an.scale)[1]], lb = -1; [.10, .04, -.03, -.08].forEach(function (o) { var y_ = ly + (b0 - a0) * o, d_ = Math.min(Math.abs(y_ - lz[0]), Math.abs(y_ - lz[1]), 1.5 * fs); if (d_ > lb + 1) { lb = d_; lv[1] = y_; } }); var air = at(r.an.air); list = [[at(r.an.tubes), nb(tx('tank_tubes')), '', 'r', b0], [air, nb(tx('tank_air_tube')), '', airUp(air, a0) ? 'u' : 'l', a0], [lv, tx('tank_water'), litres(st().mass), 'r', b0], [at(r.an.stone), tx('tank_aerator'), '', 'r', b0], [at(r.an.scale), tx('tank_scale'), '', 'r', b0]]; }
    if (act === 'pumps' && r) { list = []; } if (IFN[act]) list = ifTags(at);
    if (act === 'temp') { var t0 = inView(v, proj(CAMR, C.pts.temp)), t1 = inView(v, proj(CAMR, C.pts.tempplug)); list = [[t0, tx('temperature_sensor'), '', 'r', t0[0] + 2.6 * fs], [t1, tx('temperature_socket'), '', 'u', 0]]; }
    if (act === 'dev') ['pot1', 'pot2', 'pot3', 'power', 'tankplug', 'tempplug'].forEach(function (q, i) { var p = inView(v, proj(CAMR, C.pts[q])); if (p[1] > v.box[1] + 14 && p[1] < v.box[1] + v.box[3] - 10) T += '<span class="num" style="left:' + p[0] + 'px;top:' + p[1] + 'px">' + (i + 1) + '</span>'; });
    if (small && (act === 'pot' || act === 'tank') && r) {
      var B = v.box, top = B[1] + 24, bot = B[1] + B[3] - 22 - strip(), put = act === 'pot' ? [['upper', tx('soil_top_probe'), s.upper + ' %', 0, 'l'], ['ring', tx('soil_ring'), '', 0, 'r'], ['leak', tx('soil_leak'), tx(s.wet ? 'soil_leak_wet' : 'soil_leak_dry'), 1, 'l'], ['lower', tx('soil_bottom_probe'), s.lower + ' %', 1, 'r']] : [['air', tx('tank_air_short'), '', 0, 'l'], ['tubes', nb(tx('tank_tubes')), '', 0, 'r'], ['stone', tx('tank_aerator'), '', 1, 'l'], ['scale', tx('tank_scale'), '', 1, 'r']];
      put.forEach(function (q) { var p = q[0] === 'level' ? lv : q[0] === 'air' ? air : q[0] === 'ring' ? inView(v, proj(SET.cam, C.pts.ring)) : at(r.an[q[0]]), y = q[3] ? bot : top, sgn = q[3] ? -1 : 1; L += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3"/><line x1="' + p[0] + '" y1="' + p[1] + '" x2="' + p[0] + '" y2="' + (y + sgn * 13) + '"/>'; T += '<span style="font-size:17px;' + (q[4] === 'l' ? 'left:12px' : 'right:12px') + ';top:' + (y - 11) + 'px">' + q[1] + (q[2] ? '<b>' + q[2] + '</b>' : '') + '</span>'; }); list = [];
    }
    list.forEach(function (q) {
      var p = q[0], x, y = p[1]; if (p[0] < v.box[0] || p[0] > v.box[0] + v.box[2] || p[1] < v.box[1] || p[1] > v.box[1] + v.box[3]) return; L += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (small ? 2.5 : 3.5) + '"/>'; var tx = q[1] + (q[2] ? '<b>' + q[2] + '</b>' : ''), z = small ? 17 : fs * .98;
      if (q[3] === 'l') { x = q[4]; if (small) x = Math.max(x, v.box[0] + 6); L += '<line x1="' + p[0] + '" y1="' + y + '" x2="' + x + '" y2="' + y + '"/>'; T += small ? '<span style="font-size:' + z + 'px;left:' + x + 'px;top:' + (y - z * 1.25) + 'px">' + tx + '</span>' : '<span style="font-size:' + z + 'px;right:' + (vw - x + 8) + 'px;top:' + (y - z * .55) + 'px' + leftRoom(x, y, z, q[1] + q[2]) + '">' + tx + '</span>'; }
      else if (q[3] === 'r') { x = q[4]; L += '<line x1="' + p[0] + '" y1="' + y + '" x2="' + x + '" y2="' + y + '"/>'; T += small ? '<span style="font-size:' + z + 'px;right:' + (vw - Math.min(x, vw - 6)) + 'px;top:' + (y - z * 1.25) + 'px">' + tx + '</span>' : '<span style="font-size:' + z + 'px;left:' + (x + 8) + 'px;top:' + (Math.min(y, v.box[1] + v.box[3] - z * 1.1) - z * .55) + 'px;max-width:' + Math.max(60, v.box[0] + v.box[2] - x - 16) + 'px;white-space:normal;line-height:1.05">' + tx + '</span>'; }
      else if (q[3] === 'u') { y = p[1] - (small ? 34 : act === 'temp' ? 3.4 * fs : 5.2 * fs); L += '<line x1="' + p[0] + '" y1="' + p[1] + '" x2="' + p[0] + '" y2="' + y + '"/>'; var wt = q[1].length * z * .47; T += '<span style="font-size:' + z + 'px;left:' + Math.max(v.box[0] + 6, Math.min(v.box[0] + v.box[2] - wt - 8, p[0] - wt / 2)) + 'px;top:' + (y - z * 1.2) + 'px">' + tx + '</span>'; }
    });
    $('lead').innerHTML = L; if ($('tags')._h !== T) { $('tags')._h = T; $('tags').innerHTML = T; }
  }

  /* ---------- круглые сутки ---------- */
  // ночь складывается из тех же проходов света и видов, что и вечер: своих картинок у неё нет
  function nightTable() {
    if (TAB[0].t === 0) return; var D0_ = TAB[0], N_ = TAB[TAB.length - 1], cp = function (e, o) { return Object.assign({}, e, o); }, mx = function (m, o) { var r = { dev: N_.dev + (D0_.dev - N_.dev) * m, bl: D0_.bl * m, vk: N_.vk + (D0_.vk - N_.vk) * m, sun: null, sp: null }; return Object.assign(r, o); };
    var pre = [cp(N_, { t: 0 }), cp(N_, { t: 120 }), cp(N_, { t: 270 }), mx(.15, { t: 316, fill: [.026, .031, .042], win: [.055, .066, .108], lamp: 3.0, v: { night: .84, dawn: .16 }, cl: 1.45 }), mx(.35, { t: 335, fill: [.052, .062, .083], win: [.18, .19, .26], lamp: 2.3, v: { night: .35, dawn: .65 }, cl: 1.9 }), mx(.6, { t: 350, fill: [.105, .125, .168], win: [.46, .42, .52], lamp: 1.5, v: { dawn: 1 }, cl: 4.0 })], k_ = [0, 0, 0, .15, .35, .6];
    TAB = pre.concat(TAB, [cp(N_, { t: 1440 })]); Object.keys(TINTS).forEach(function (q) { var a = TINTS[q], d = a[0], n = a[a.length - 1]; TINTS[q] = k_.map(function (m) { return mix3(n, d, m); }).concat(a, [n]); });
  }
  /* ---------- неделя на одном баке ---------- */
  // DAYN: день календаря от 15 июля. Запись идёт сутками с 6:30, поэтому после полуночи ещё читается запись прошлого дня
  // D.week.days: 0 первый день с полным баком, дальше обычные, D.week.low день сигнала, следующий за ним день долива. После долива неделя повторяется
  var DAYN = Math.max(0, +(params.get('day') || 0) | 0);
  function weekIdx(n) { var P = D.week.low + 1; return n <= 0 ? 0 : n % P === 0 ? P : n % P; }
  function infoAt(t) { var n = t < DAY_START ? DAYN - 1 : DAYN; return rowsFor(null, weekIdx(n)); }
  function dayMarks(info) {
    var r = info.rows, on = null, a = null, b = null; info.water = info.water.slice(0, 3); info.water.forEach(function (w) { w.a = Math.min(w.t0, w.t1 - w.ml / 1200); });
    for (var i = 1; i < r.length; i++) { var t = DAY_START + r[i][0] / 60; if (r[i][2] && !r[i - 1][2]) on = t; if (r[i][1] > r[i - 1][1] + 5) { if (a === null) a = DAY_START + r[i - 1][0] / 60; b = t; } } info.lowOn = on; info.fill = a === null ? null : [a, b]; return info;
  }
  function dateText() { return new Intl.DateTimeFormat(LANG, { day: 'numeric', month: 'long' }).format(new Date(2027, 6, 15 + DAYN)); }
  // сутки за 50 секунд: полдень и глухая ночь быстрее, поливы, закат, створки, сигнал и долив медленнее. Минуты после полуночи идут дальше 1440, чтобы ключи росли
  function makeKeys(I) {
    var W = I.water, p = 0, k = [[0, 392]], add = function (s, t) { p += s; k.push([p, t]); };
    if (I.fill) { add(.7, I.fill[0] - 1); add(2, I.fill[1] + .5); add(3.2, 540); } else add(4.6, 540);
    add(1.8, W[0].a - 8); add(.8, W[0].a - .02); add(2.4, W[0].t1 + .02); add(.7, W[0].t1 + 14); add(2.3, W[1].a - 10); add(.8, W[1].a - .02); add(2, W[1].t1 + .02); add(.8, W[1].t1 + 14); add(7.2, W[2].a - 10); add(.8, W[2].a - .02); add(2.4, W[2].t1 + .02); add(I.lowOn ? 3 : .8, W[2].t1 + 12);
    add(5, 1205); add(2.8, T_OPEN - 3); add(3.4, T_WIDE); add(2, 1350); add(3.8, 1730); add(.8, 1440 + T_SHUT - 2); add(2.4, 1440 + T_SHUT2 + 2); add(2.2, 1440 + 392); return k;
  }
  function setDay(n) { DAYN = Math.max(0, n); var I = rowsFor(null, weekIdx(DAYN)); WATER = I.water; KEYS = makeKeys(I); LAP = KEYS[KEYS.length - 1][0]; clockP = pOf(T0); put($('place'), dateText()); if (MODE) buildScale(MODE === 'phone'); }
  // какая готовая картинка бака ближе к остатку: 16 / 15 / 14,6 / 14 литров с пузырьками, 13..2 литра по одной, меньше 1,8 литра почти пустой
  function waterN() { var m = st0().mass / 1000; return m > 15.5 ? '0' : m > 14.8 ? '1' : m > 14.3 ? '2' : m > 13.5 ? '3' : m < 1.8 && SET.key !== 'm' ? 'low' : 'L' + ('0' + Math.max(2, Math.round(m))).slice(-2); }
  function loadLevel(key, lv) {
    if (lv === 'low') return loadReveal('empty'); var lp_ = key === 'm' ? 'm_lv' : 'v3_lv' + key, f = lp_ + lv.slice(1), id = key + '/tank' + lv, n = +lv.slice(1);
    return Promise.all([script(f), script(lp_ + '14'), script(key + '_tank3')]).then(function () {
      var M = A['x/' + key + '/lv'], m = A[key + '3/tankx'], q = []; if (!RV[key + '/bub']) { for (var i = 0; i < m.n; i++) q.push(tex(key + '3/tank_' + i)); RV[key + '/bub'] = Promise.all([tex('x/' + key + '/lv14'), Promise.all(q)]); }
      return Promise.all([tex('x/' + key + '/lv' + lv.slice(1)), RV[key + '/bub']]).then(function (t) { var an = Object.assign({}, m.an); an.level = M.level[n]; var H = SET.size[1]; RV[id].v = { f: [t[0]], r: m.r, an: an, bub: t[1][1], nob: t[1][0], ys: (M.stone[n][1] * H - m.r[1]) / (m.r[3] - m.r[1]) }; needDraw = true; });
    });
  }
  // пузырьки: разница между кадром с пузырьками и без них при 14 литрах, видна только ниже поверхности воды этого дня
  var PL2 = prog('in vec3 a0; uniform vec4 R; out vec2 uv; ' + VIEWPOS + ' void main(){ uv=a0.xy; gl_Position=clip(R.xy+a0.xy*R.zw); }', 'in vec2 uv; uniform sampler2D A0,F,N; uniform float al,ys; uniform vec3 g; out vec4 o; void main(){ vec4 s=texture(A0,uv); vec3 d=texture(F,uv).rgb-texture(N,uv).rgb; d*=smoothstep(.012,.035,length(d))*smoothstep(ys-.002,ys+.012,uv.y); vec3 c=clamp(s.rgb+d*s.a,0.,s.a); o=vec4(min(c*g,vec3(s.a)),s.a)*al; }');
  function drawTank(v, x, fi, al, g) {
    if (!x.bub) { drawImg(v, x.r, x.f[fi % x.f.length], al, 1, g); return; } gl.useProgram(PL2.p); common(PL2, v); ['A0', 'F', 'N'].forEach(function (n, i) { gl.uniform1i(PL2.u[n], i); }); bind(0, x.f[0].t); bind(1, x.bub[fi % x.bub.length].t); bind(2, x.nob.t); gl.activeTexture(gl.TEXTURE0); gl.uniform1f(PL2.u.al, al); gl.uniform1f(PL2.u.ys, x.ys); gl.uniform3fv(PL2.u.g, g); rectU(PL2, x.r);
  }
  var saidLow = null; function tankSay(low) { if (low === saidLow) return; var b = document.querySelector('#hots [data-n=tank]'); if (!b) return; saidLow = low; b.children[1].textContent = tx(low ? 'tank_low_short' : 'dot_tank'); if (low) b.dataset.low = '1'; else delete b.dataset.low; needDraw = true; }
  /* ---------- время суток: свет часа, ход дня, створки ---------- */
  // начало полива: по записи вода идёт 20 мл в секунду, часть строк записи начинается уже после пуска насоса
  var WATER = baseDay.water;
  var TAB = null, TINTS = null, GLASS = null, LT = null, T_OPEN = 1264, T_WIDE = 1281, T_SHUT = 316, T_SHUT2 = 334, POUR = null, pourA = 0, playing = false, resume = false, clockP = 0;
  function clampT(t) { return ((t % 1440) + 1440) % 1440; }
  function mix3(a, b, m) { return [a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m, a[2] + (b[2] - a[2]) * m]; }
  function ss(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function openK(t) { return t < 720 ? 1 - ss(T_SHUT, T_SHUT2, t) : ss(T_OPEN, T_WIDE, t); }
  function lightAt(t) {
    var i = 0; while (i < TAB.length - 2 && t > TAB[i + 1].t) i++; var a = TAB[i], b = TAB[i + 1], m = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))), n = 1 - m, L = {}, k;
    ['cl', 'bl', 'vk', 'dev'].forEach(function (q) { L[q] = a[q] * n + b[q] * m; }); L.cl = Math.exp(Math.log(a.cl) * n + Math.log(b.cl) * m); L.fill = mix3(a.fill, b.fill, m); L.win = mix3(a.win, b.win, m); var lp = a.lamp * n + b.lamp * m; L.lamp = [lp, lp, lp];
    // солнце: положение одного часа гаснет, следующего загорается; на краях дня сила сходит к нулю
    L.suns = []; if (a.sun && n > .002) L.suns.push({ p: a.sp, c: a.sun.map(function (v) { return v * n; }) }); if (b.sun && m > .002) L.suns.push({ p: b.sp, c: b.sun.map(function (v) { return v * m; }) });
    var vs = {}; for (k in a.v) vs[k] = (vs[k] || 0) + a.v[k] * n; for (k in b.v) vs[k] = (vs[k] || 0) + b.v[k] * m; var o = Object.keys(vs).filter(function (q) { return vs[q] > .002; }).sort(function (x, y) { return vs[y] - vs[x]; }).slice(0, 3), sum = 0; L.vt = []; L.vw = [];
    o.forEach(function (q) { var x = vtex(q); if (x.t) { L.vt.push(x); L.vw.push(vs[q]); sum += vs[q]; } }); L.vw = L.vw.map(function (v) { return v / sum; }); if (!L.vt.length) { for (k in VS_) if (VS_[k].t && k.indexOf(TAG + '/') === 0) { L.vt = [VS_[k]]; L.vw = [1]; break; } }
    // створки открыты: в комнату входит ночной свет без тонировки
    var ok = wideSet() ? openK(t) : 0; if (ok > .002) { L.suns = [{ p: 'open_fill', c: L.fill.map(function (v) { return v * ok; }) }, { p: 'open_win', c: L.win.map(function (v) { return v * ok; }) }]; L.fill = L.fill.map(function (v) { return v * (1 - ok); }); L.win = L.win.map(function (v) { return v * (1 - ok); }); }
    if (MODE === 'phone') { L.bl *= .3; var g_ = 1 + .42 * Math.max(0, 1 - L.lamp[0] / 1.5), up_ = function (c) { return c.map(function (v) { return v * g_; }); }; L.fill = up_(L.fill); L.win = up_(L.win); L.suns.forEach(function (s) { s.c = s.c.map(function (v) { return v * .7; }); }); L.vk *= g_; } L.g = {}; Object.keys(TINTS).forEach(function (q) { var u = TINTS[q][i], v = TINTS[q][i + 1]; L.g[q] = mix3(u, v, m).map(function (x) { return Math.max(.62, Math.min(1.25, x)); }); }); L.frame = .25 + 1.1 * (L.fill[1] + .25 * L.win[1]) + .10 * lp; return L;
  }
  var KEYS = [[0, 392]], LAP = 50;
  function tOf(p) { p = ((p % LAP) + LAP) % LAP; for (var i = 0; i < KEYS.length - 1; i++) if (p <= KEYS[i + 1][0]) { var a = KEYS[i], b = KEYS[i + 1]; return clampT(a[1] + (b[1] - a[1]) * (p - a[0]) / (b[0] - a[0])); } return 392; }
  function pOf(t) { if (t < 392) t += 1440; for (var i = 0; i < KEYS.length - 1; i++) if (t <= KEYS[i + 1][1]) { var a = KEYS[i], b = KEYS[i + 1]; return a[0] + (b[0] - a[0]) * Math.max(0, t - a[1]) / Math.max(1e-6, b[1] - a[1]); } return 0; }
  function playUi() { var b = $('play'); b.className = playing ? 'on' : ''; b.setAttribute('aria-label', tx(playing ? 'day_stop' : 'day_play')); }
  function play(v) { resume = false; playing = v; clockP = pOf(T0); playUi(); needDraw = true; }
  function hold() { if (playing) { playing = false; resume = true; playUi(); } }
  function release() { if (resume) { resume = false; playing = true; clockP = pOf(T0); playUi(); } }
  function seek(t) { T0 = clampT(t); clockP = pOf(T0); words(true); playUi(); need(); needDraw = true; }
  var slid = false;
  function dayStep(dt) {
    var mv = false; if (playing && !drag) {
      // свет следующего часа ещё не пришёл: ждём его, а не показываем час без солнца
      if (waitFor(T0 + 6)) { need(); } else { clockP = (clockP + Math.min(dt, .1)) % LAP; var t_ = tOf(clockP), nx = t_ < T0 - 720; T0 = t_; if (nx) setDay(DAYN + 1); mv = true; }
    }
    words(); need(); var i, p, ok = openK(T0), want = ok > 0; if (want || slid) { PAN.forEach(function (q, j) { q.t = q.o = (XL + .006 + j * .075 - q.x0) * ok; }); if (!want) PAN.forEach(function (q) { q.t = q.o = 0; }); slid = want; mv = true; if (ok >= 1 && !playing) mv = false; }
    var w_ = IFN[act] ? ifPour() : WATER.filter(function (w) { return T0 >= w.a && T0 <= w.t1 + .02; })[0]; POUR = w_ || POUR; var on = !!w_; pourA = Math.max(0, Math.min(1, pourA + (on ? dt : -dt) * 4)); if (!on && pourA <= 0) POUR = null; if (POUR) loadReveal('pumps');
    if (bugStep(dt)) mv = true; if (ifStep()) mv = true; for (i in PS_) { p = PS_[i]; if (p.ok && p.f < 1) { p.f = still ? 1 : Math.min(1, p.f + dt * 2.5); mv = true; } } return mv;
  }
  function hoursNear(t, ahead) { t = clampT(t); if (t + ahead > 1440) return hoursNear(t, 1440 - t).concat(hoursNear(0, t + ahead - 1440)); return TAB.filter(function (e, i) { var a = TAB[Math.max(0, i - 1)].t, b = TAB[Math.min(TAB.length - 1, i + 1)].t; return b >= t && a <= t + ahead; }); }
  function waitFor(t) { t = clampT(t); var L = [], bad = false; hoursNear(t, 0).forEach(function (e) { if (Math.abs(e.t - t) > 100) return; if (e.sp) L.push(PS_[TAG + '/' + e.sp]); if (e.lamp > .2) L.push(PS_[TAG + '/lamp']); Object.keys(e.v).forEach(function (v) { var q = VS_[TAG + '/v/' + v]; if (!q || !q.t && !q.bad) bad = true; }); }); return bad || L.some(function (q) { return !q || !q.ok && !q.bad; }); }
  function get2(p) { pass(p); if (!wideSet()) bgpass(p); }
  function need() {
    // подгрузка вперёд, дальние положения солнца на больших картинках выгружаются
    if (!TAB || busy > 5) return; hoursNear(T0, 130).forEach(function (e) { if (busy > 5) return; if (e.sp) get2(e.sp); if (e.lamp > 0) get2('lamp'); Object.keys(e.v).forEach(vtex); }); if (wideSet() && (T0 > 1150 || T0 < T_SHUT2 + 2)) { pass('open_fill'); pass('open_win'); }
    // в памяти держатся только соседние часы: дальние положения солнца и виды выгружаются и при надобности читаются из кэша браузера
    function far(k) { var n = k.split('/').pop(), d = 1e9; TAB.forEach(function (e) { if (e.sp === n || e.v[n]) { var q_ = Math.abs(e.t - T0); d = Math.min(d, q_, 1440 - q_); } }); return d; }
    [PS_, VS_].forEach(function (Q) { Object.keys(Q).forEach(function (k) { var q = Q[k]; if (Q === PS_ ? !q.ok || !/\/sun_/.test(k) : !q.t) return; if (far(k) < 190) return; if (Q === PS_ && q.raws) ['b', 'x'].forEach(function (z) { gl.deleteTexture(q.raws[z].t); memPx -= q.raws[z].px; }); if (Q === PS_) for (var n in q.t) { gl.deleteTexture(q.t[n].t); memPx -= q.t[n].px; } else { if (LT && LT.vt.indexOf(q) >= 0) return; gl.deleteTexture(q.t.t); memPx -= q.t.px; } delete Q[k]; delete LIVE.w[q.file]; }); });
  }
  function firstFrame() { var L = ['fill', 'win'], q = []; if (wideSet()) L.push('dev'); hoursNear(T0, 0).forEach(function (e) { if (e.sp && L.indexOf(e.sp) < 0) L.push(e.sp); if (e.lamp > 0 && L.indexOf('lamp') < 0) L.push('lamp'); Object.keys(e.v).forEach(function (v) { q.push(vtex(v).w); }); }); if (openK(T0) > 0 && wideSet()) L.push('open_fill', 'open_win'); L.forEach(function (p) { q.push(pass(p).w); }); if (!wideSet()) L.concat(['dev']).forEach(function (p) { if (!/^open/.test(p)) q.push(bgpass(p).w); }); return Promise.all(q).then(function () { for (var i in PS_) if (PS_[i].ok) PS_[i].f = 1; }); }
  function later() { setTimeout(function () { loadReveal('pumps'); }, 1500); if (MODE === 'phone' && !still) setTimeout(function () { PK5.warm = true; needDraw = true; setTimeout(function () { PK5.warm = false; }, 1500); }, 5000); setTimeout(function () { if (still) return; if (MODE === 'phone') { addEventListener('scroll', function f_() { if (scrollY > PK5.h1 * .45) { removeEventListener('scroll', f_); OPEN.preload().then(UNIT.preload); } }, { passive: true }); return; } if (MODE !== 'wide') { OPEN.preload().then(UNIT.preload); return; } ['open_v7/open_mesh', 'open_v7/open_tex', 'unit_v2/unit_mesh', 'unit_v2/unit_tex'].forEach(function (n) { if (location.protocol === 'file:') return; var l = document.createElement('link'); l.rel = 'prefetch'; l.href = n + '.js'; document.head.appendChild(l); }); }, 9000); }
  var warmed = {}; function warm(n) { if (warmed[n] || !ready || still) return; warmed[n] = true; (n === 'dev' ? OPEN : UNIT).preload(); }
  // шкала: бегунок тащится, отметка полива ведёт к началу полива
  (function () {
    var s = $('scale'), g = false; s.setAttribute('role', 'slider'); s.setAttribute('aria-label', tx('time_label')); s.setAttribute('aria-valuemin', 0); s.setAttribute('aria-valuemax', 1439); s.tabIndex = 0;
    function at(e) { var b = $('rail').getBoundingClientRect(), t = Math.max(0, Math.min(1439.9, (e.clientX - b.left) / b.width * 1440)); WATER.forEach(function (w) { if (!g.m && Math.abs(t - w.t0) < 14) t = w.a + (w.t1 - w.a) * .5; }); seek(t); }
    s.addEventListener('pointerdown', function (e) { g = { m: false, x: e.clientX }; resume = false; playing = false; if (act) closeNode(); s.setPointerCapture(e.pointerId); at(e); e.preventDefault(); s.focus({ preventScroll: true }); }); s.addEventListener('pointermove', function (e) { if (!g) return; if (Math.abs(e.clientX - g.x) > 4) g.m = true; if (g.m) at(e); }); s.addEventListener('pointerup', function () { g = false; playUi(); }); s.addEventListener('pointercancel', function () { g = false; });
    s.addEventListener('keydown', function (e) { var d = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10, PageUp: 60, PageDown: -60 }[e.key]; if (e.key === 'Home') d = -T0; if (e.key === 'End') d = 1439 - T0; if (!d) return; e.preventDefault(); resume = false; playing = false; if (e.key !== 'Home' && e.key !== 'End') { if (T0 + d >= 1440) { T0 = 0; setDay(DAYN + 1); } else if (T0 + d < 0) { if (!DAYN) d = -T0; else setDay(DAYN - 1); } } seek(T0 + d); });
    $('play').addEventListener('click', function () { if (act) closeNode(); play(!playing); });
  })();

  /* ---------- рисование ---------- */
  function bind(u, t, target3) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(target3 || gl.TEXTURE_2D, t); }
  function common(P, v) { gl.uniform4f(P.u.V, v.V[0], v.V[1], v.V[2], 0); gl.uniform2f(P.u.S, v.box[2], v.box[3]); }
  function region(v) { var b = v.box, x = Math.round(b[0] * DPR), y = Math.round((VHC - b[1] + RO[1] - b[3]) * DPR), w = Math.round((b[0] + b[2]) * DPR) - x, h = Math.round((VHC - b[1] + RO[1]) * DPR) - y; gl.viewport(x, y, w, h); gl.scissor(x, y, w, h); }
  function light(get, name, dev) {
    // какие картинки света и с какой силой складывать для слоя
    var H_ = LT, S = [['fill', H_.fill], ['win', H_.win], ['lamp', H_.lamp]], u = 0; H_.suns.forEach(function (s) { S.push([s.p, s.c]); }); while (S.length < 5) S.push(null); S.push(dev ? ['dev', [H_.dev, H_.dev, H_.dev]] : null);
    S.forEach(function (s, i) { var p = s && (i === 0 || s[1][0] + s[1][1] + s[1][2] > 1e-5) ? get(s[0]) : null, t = p && p.ok && p.t[name]; bind(i, t ? t.t : NIL); gl.uniform1i(PL.u['T' + i], i); var k = t ? p.mx * (i ? p.f : 1) * (/^sun/.test(s[0]) && /^plant/.test(name) ? .30 : 1) : 0;     // листья в полосе солнца не выгорают добела
      gl.uniform3f(PL.u['c' + i], s ? s[1][0] * k : 0, s ? s[1][1] * k : 0, s ? s[1][2] * k : 0); }); gl.uniform1i(PL.u.L, 6); bind(6, DEV.lut, gl.TEXTURE_3D);
  }
  function drawLayer(v, set, l, dim, lod, al) { if (al < .004) return; gl.useProgram(PL.p); common(PL, v); light(pass, l.n, l.n === 'pilaster'); gl.uniform4fv(PL.u.R, l.R); gl.uniform3f(PL.u.P, EYE[0] * set.cam.F, EYE[1] * set.cam.F, set.d0); gl.uniform1f(PL.u.dim, dim); gl.uniform1f(PL.u.lod, lod); gl.uniform1f(PL.u.al, al); gl.bindVertexArray(l.m.vao); gl.drawElements(gl.TRIANGLES, l.m.n, gl.UNSIGNED_SHORT, 0); }
  function rectU(P, r) { gl.uniform4f(P.u.R, r[0], r[1], r[2] - r[0], r[3] - r[1]); gl.bindVertexArray(QUAD.vao); gl.drawElements(gl.TRIANGLES, QUAD.n, gl.UNSIGNED_SHORT, 0); }
  function drawImg(v, r, t, al, dim, g) { gl.useProgram(PI.p); common(PI, v); g = g || [1, 1, 1]; dim = dim === undefined ? 1 : dim; gl.uniform3f(PI.u.g, g[0] * dim, g[1] * dim, g[2] * dim); gl.uniform1f(PI.u.al, al); gl.uniform1i(PI.u.T, 0); bind(0, t.t); rectU(PI, r); }

  /* ---------- языки: краска на дальней стене, свет и фактура стены остаются ---------- */
  // краска ложится умножением на готовый кадр стены, поэтому днём она светлая, вечером тёмная, как сама стена
  var PW3 = prog('in vec3 a0; ' + VIEWPOS + ' out vec3 uv; uniform vec4 Q[4]; void main(){ int i=int(a0.x+.5)+2*int(a0.y+.5); vec4 q=Q[i]; uv=vec3(a0.xy*q.z,q.z); gl_Position=clip(q.xy); }',
    'in vec3 uv; uniform sampler2D T; uniform float al; out vec4 o; void main(){ vec4 c=texture(T,uv.xy/uv.z); o=vec4(c.rgb*al,0.); }');
  var SIGN = { y0: 1.075, y1: 1.365, x: -1.999, t: null, key: '' }, EYEX = .029;          // EYEX: крайний сдвиг глаза за мышью, как в pointermove
  function signX(v, y, z, e) { var q = proj(SET.cam, [SIGN.x, y, z]); return inView({ box: v.box, V: v.home }, [q[0] + e * SET.cam.F * (SET.d0 - 1 / q[2]), q[1]])[0]; }
  function signLeft(v, y) { return Math.min(signX(v, y, 1, EYEX), signX(v, y, 1, -EYEX)); }
  function signPlace() {
    if (!SIGN.on || !VW[0] || !SET || SET.key !== 'b') return;
    var v = VW[0], F = function (y, z) { return inView({ box: v.box, V: v.home }, proj(SET.cam, [SIGN.x, y, z])); }, m = (F(1.2, 1)[1] - F(1.2, 1.5)[1]) / .5, o = F(1.2, .92)[1], n = LANGS.length, zt = .92 + (o - v.box[1] - 1.1 * fs) / m, yb = Math.min($('info').offsetTop - 1.2 * fs, inView({ box: v.box, V: v.home }, proj(SET.cam, [-1.32, .68, .44]))[1] - .5 * fs), zb = .92 + (o - yb) / m, pitch = Math.min((zt - zb) / n, Math.max(46, 1.5 * fs) / m);
    // левый край стоит так, чтобы список оставался в окне при любом положении мыши
    SIGN.p = pitch; SIGN.zt = zt; SIGN.key = ''; for (SIGN.y0 = .9; SIGN.y0 < 1.3 && signLeft(v, SIGN.y0) < v.box[0] + .55 * fs; SIGN.y0 += .004); var pw = Math.round((F(SIGN.y1, 1)[0] - F(SIGN.y0, 1)[0]) * DPR * 1.25), rh = Math.max(16, Math.round(m * pitch * DPR * 1.25)), c = document.createElement('canvas'); c.width = Math.max(64, pw); c.height = rh * n; var g = c.getContext('2d'); g.textBaseline = 'middle';
    var S0 = Math.min(rh * .74, 1.05 * fs * DPR * 1.25); LANGS.forEach(function (l) { g.font = '800 100px "Sofia Sans Extra Condensed"'; S0 = Math.min(S0, (c.width - rh * .36 - 3) / g.measureText(l[1].toLocaleUpperCase(l[0])).width * 100); });
    LANGS.forEach(function (l, i) { var on = l[0] === LANG, ok = langReady(l[0]), s = S0; g.font = (on ? 800 : 700) + ' ' + s + 'px "Sofia Sans Extra Condensed"'; g.fillStyle = on ? '#5cd0ff' : ok ? '#8c8c88' : '#50504e'; g.fillText(l[1].toLocaleUpperCase(l[0]), rh * .36, rh * (i + .54)); if (on) g.fillRect(0, rh * (i + .22), Math.max(2, rh * .10), rh * .60); });
    if (SIGN.t) gl.deleteTexture(SIGN.t); SIGN.t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, SIGN.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  // зоны нажатия идут за надписью: та же проекция и тот же сдвиг глаза, форма каждой зоны точно по строке
  function signZones(v, set) {
    var key = [v.V, EYE, SIGN.zt, SIGN.p, vw, vh].join(); if (key === SIGN.key) return; SIGN.key = key; var F = function (y, z) { return inView(v, par(proj(set.cam, [SIGN.x, y, z]), set)); };
    [].forEach.call($('langs').children, function (b, i) { var z = SIGN.zt - SIGN.p * i, q = [F(SIGN.y0, z), F(SIGN.y1, z), F(SIGN.y1, z - SIGN.p), F(SIGN.y0, z - SIGN.p)], X = q.map(function (a) { return a[0]; }), Y = q.map(function (a) { return a[1]; }), x = Math.min.apply(0, X), y = Math.min.apply(0, Y); b.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + (Math.max.apply(0, X) - x) + 'px;height:' + (Math.max.apply(0, Y) - y) + 'px;clip-path:polygon(' + q.map(function (a) { return (a[0] - x).toFixed(1) + 'px ' + (a[1] - y).toFixed(1) + 'px'; }).join() + ')'; });
  }
  function signDraw(v, set, dim) {
    if (!SIGN.t || !SIGN.on) return; signZones(v, set); if (dim < .5) return; var q = [], z1 = SIGN.zt - SIGN.p * LANGS.length, c = set.cam;
    [[SIGN.y0, SIGN.zt], [SIGN.y1, SIGN.zt], [SIGN.y0, z1], [SIGN.y1, z1]].forEach(function (a) { var P = [SIGN.x, a[0], a[1]], w = 0; for (var i = 0; i < 3; i++) w -= (P[i] - c.pos[i]) * c.back[i]; var p = par(proj(c, P), set); q.push(p[0], p[1], 1 / w, 0); });
    gl.useProgram(PW3.p); common(PW3, v); gl.uniform4fv(PW3.u['Q[0]'], new Float32Array(q)); gl.uniform1i(PW3.u.T, 0); bind(0, SIGN.t); gl.uniform1f(PW3.u.al, (dim - .5) * 2); gl.blendFunc(gl.DST_COLOR, gl.ONE); gl.bindVertexArray(QUAD.vao); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  (function () {
    var root = document.documentElement, h = document.createElement('div'); h.id = 'langs'; h.setAttribute('role', 'group'); h.setAttribute('aria-label', tx('language_label')); $('hots').before(h);
    LANGS.forEach(function (l) { var b = document.createElement('button'); b.type = 'button'; b.lang = l[0]; b.textContent = l[1]; b.disabled = !langReady(l[0]); b.className = l[0] === LANG ? 'cur' : ''; if (l[0] === LANG) b.setAttribute('aria-current', 'true'); b.addEventListener('click', function () { setLang(l[0]); }); h.appendChild(b); });
    var s = document.createElement('button'); s.id = 'langBtn'; s.type = 'button'; s.textContent = LANGS.filter(function (l) { return l[0] === LANG; })[0][1]; s.setAttribute('aria-expanded', 'false'); $('hots').after(s); function tog(v) { root.classList.toggle('langopen', v); s.setAttribute('aria-expanded', v); }
    s.addEventListener('click', function (e) { e.stopPropagation(); tog(!root.classList.contains('langopen')); }); document.addEventListener('pointerdown', function (e) { if (e.target !== s && !h.contains(e.target)) tog(false); }, true);
    // комплект: на широком экране занимает место вводного текста, на телефоне и планшете ложится на показания
    function kit(v) { root.classList.toggle('kitopen', v); $('kitBtn').setAttribute('aria-expanded', v); $('kit').hidden = !v; if (v) { stopTour(); if (act) closeNode(); } layout(); }
    $('kitBtn').addEventListener('click', function (e) { e.stopPropagation(); if (LITE) { toBlock('kit'); return; } kit($('kit').hidden); }); $('kitX').addEventListener('click', function () { kit(false); }); addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('kit').hidden) kit(false); }); if (params.has('kit')) setTimeout(function () { kit(true); }, 900);
  })();

  /* ---------- насосный блок в цвет прибора: из картинок с чёрным и белым пластиком складывается нужный цвет ---------- */
  var PM = prog('in vec3 a0; out vec2 uv; void main(){ uv=a0.xy; gl_Position=vec4(a0.xy*2.-1.,0.,1.); }',
    'in vec2 uv; uniform sampler2D B,W,M; uniform vec3 body,ink; out vec4 o; void main(){ vec4 b=texture(B,uv); vec3 w=texture(W,uv).rgb, k=mix(body,ink,texture(M,uv).r), bb=b.rgb*b.rgb; o=vec4(sqrt(bb+max(w*w-bb,vec3(0.))*k),b.a); }');
  var UM = {}, FB = gl.createFramebuffer(), mixKey = '';
  function unitMask(g) { return UM[g] || (UM[g] = script(g + '_fill').then(function () { return raw(g + '/unitmask'); })); }
  function unitMix(q) {
    if (!q.raws) return; var s = q.raws, c = q.t.pumps; gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, FB); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c.t, 0); gl.viewport(0, 0, s.w, s.h);
    gl.useProgram(PM.p); bind(0, s.b.t); bind(1, s.x.t); bind(2, s.m.t); gl.uniform1i(PM.u.B, 0); gl.uniform1i(PM.u.W, 1); gl.uniform1i(PM.u.M, 2); gl.uniform3fv(PM.u.body, body); gl.uniform3fv(PM.u.ink, ink); gl.bindVertexArray(QUAD.vao); gl.drawElements(gl.TRIANGLES, QUAD.n, gl.UNSIGNED_SHORT, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, c.t); gl.generateMipmap(gl.TEXTURE_2D);
  }
  function unitReady(q) {
    var b = q.t.pumps, x = q.t.pumpsw; if (!b || !x) return; delete q.t.pumpsw; return unitMask(q.tag).then(function (m) {
      var c = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, c); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, b.w, b.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      q.raws = { b: b, x: x, m: m, w: b.w, h: b.h }; q.t.pumps = { t: c, px: b.px }; memPx += b.px; unitMix(q);
    });
  }
  function unitRecolor() { var k = body.concat(ink).map(function (v) { return v.toFixed(4); }).join(); if (k === mixKey) return; mixKey = k; Object.keys(PS_).forEach(function (n) { unitMix(PS_[n]); }); }

  /* ---------- стена под прибором без тени прежнего тумблера ---------- */
  var WL = {};
  function wallLoad(k) { if (WL[k]) return; WL[k] = { p: {} }; script('v4_wall_' + k).then(function () { var R = A['v4/' + k + '/rect'], q = []; Object.keys(A).forEach(function (n) { var m = n.match(/^v4\/(\w)\/(\w+)\/wall$/); if (!m || m[1] !== k) return; q.push(raw(n).then(function (x) { WL[k].p[m[2]] = { ok: true, f: 1, mx: A[n + '/mx'], t: { wall: x } }; })); }); return Promise.all(q).then(function () { WL[k].r = R; needDraw = true; }); }); }
  function wallDraw(u, k, dim, lod) { wallLoad(k); var w = WL[k]; if (!w.r) return; gl.useProgram(PL.p); common(PL, u); light(function (n) { return w.p[n]; }, 'wall', true); gl.uniform3f(PL.u.P, 0, 0, 0); gl.uniform1f(PL.u.dim, dim); gl.uniform1f(PL.u.lod, lod || 0); gl.uniform1f(PL.u.al, 1); rectU(PL, w.r); }
  var frameN = 0, wetNow = 0;
  function draw(now) {
    var set = SET, v = VW[0], n = act || last, N = n && NODES[n], e = k * k * (3 - 2 * k), secs = still ? +(params.get('at') || 5) : (now - tAct) / 1000;
    unitRecolor(); gl.enable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.viewport(0, 0, cv.width, cv.height); gl.scissor(0, 0, cv.width, cv.height); gl.clearColor(.043, .051, .063, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    function dm(l) { if (!N || e === 0) return 1; var q = N.keep[l] === undefined ? .26 : N.keep[l]; return 1 + (q - 1) * e; }
    function lo(l) { return N && N.keep[l] === undefined ? 2.4 * e : N && N.keep[l] < .6 ? 1.0 * e : 0; }
    var x; if (ONLY !== 2) {
    region(v);
    set.layers.forEach(function (l) {
      if (l.n === 'pilaster') return; var al = 1;
      if (l.n === 'tank' && (x = rv('tank')) && n === 'tank') al = 1 - e;
      if (n === 'empty' && l.n === 'tank' && rv('empty')) al = 1 - e; if (l.n === 'view') drawPanes(v, set, dm('view'), lo('view')); else drawLayer(v, set, l, dm(l.n), lo(l.n), al); if (l.n === 'room') xdraw(v, set, 'fruit', dm('room'), 1, lo('room')); if (n === 'leak' && l.n === ['plant_pepper', 'plant_bonsai', 'plant_orchid'][IFS.wet]) xdraw(v, set, 'spill_' + IFS.wet, dm(l.n), ss(1.2, 3.0, ifT()) * e); if (n === 'empty' && l.n === 'tank' && e > 0) { var lo_ = rv('empty'), hi_ = rv('tank'), lf = ss(.2, 2.6, ifT()), fj = still ? 3 : Math.floor(now / 1000 * 13) % 12; if (hi_ && lo_ && lf < 1) drawTank(v, hi_, fj, e, LT.g.tank); if (lo_) drawImg(v, lo_.r, lo_.f[fj % lo_.f.length], e * (hi_ ? lf : 1), 1, LT.g.tank); }
      if (l.n === 'tank' && n === 'tank' && (x = rv('tank')) && e > 0) { var fi = Math.floor(now / 1000 * 13) % 12; if (still) fi = 3; drawTank(v, x, fi, e, LT.g.tank); }
      if (l.n === 'plant_pepper' && n === 'pot' && (x = rv('pot')) && e > 0) {
        var cyc = secs % 13; wetNow = Math.max(0, Math.min(1.1, (cyc - 1.6) / 6.2)); if (cyc > 11.8) wetNow = 1.1 * (13 - cyc) / 1.2; if (reduced) wetNow = 1.1;
        gl.useProgram(PC.p); common(PC, v); gl.uniform1i(PC.u.T, 0); gl.uniform1i(PC.u.U, 1); gl.uniform1i(PC.u.M, 2); bind(0, x.d.t); bind(1, x.w.t); bind(2, x.m.t); gl.uniform1f(PC.u.al, e); gl.uniform3fv(PC.u.g, LT.g.pot); gl.uniform1f(PC.u.wet, wetNow); rectU(PC, x.r); gl.activeTexture(gl.TEXTURE0);
      }
      if (l.n === 'pumps' && n === 'pumps' && (x = rv('pumps')) && e > 0) drawImg(v, x.r, x.x, e, 1, LT.g.pumps);
    });
    signDraw(v, set, dm('room')); if (set.key === 'm') mExtra(v, set, now); bugDraw(v, set);
    // идёт полив: вода бежит по трубкам к своему горшку
    if (POUR && (x = rv('pumps')) && pourA > .02 && !(n && e > .2 && (n === 'pot' || n === 'pumps'))) { gl.useProgram(PW.p); gl.uniform1f(PW.u.u1, n === 'leak' && IFS.wet === 0 ? +(params.get('u1') || .72) : .967); common(PW, v); gl.uniform1i(PW.u.T, 0); bind(0, x.f.t); gl.uniform1f(PW.u.al, pourA * .95 * (IFN[n] ? 1 : 1 - e)); gl.uniform1f(PW.u.t, 20 + now / 1000 % 60); gl.uniform1f(PW.u.id, [.75, .5, .25][POUR.pot]); gl.uniform1f(PW.u.u0, 0); rectU(PW, x.fr); if (set.key === 'm') rectU(PW, x.fr); }
    if ((n === 'pumps' || n === 'pot') && (x = rv('pumps')) && e > .2) { gl.useProgram(PW.p); gl.uniform1f(PW.u.u1, n === 'leak' && IFS.wet === 0 ? +(params.get('u1') || .72) : .967); common(PW, v); bind(0, x.f.t); gl.uniform1f(PW.u.al, e * (n === 'pot' ? .85 : 1)); gl.uniform1f(PW.u.t, reduced ? 8 : Math.max(0, n === 'pot' ? 20 + secs : secs - .4)); gl.uniform1f(PW.u.id, n === 'pot' ? .75 : .5); gl.uniform1f(PW.u.u0, n === 'pot' ? .42 : 0); if (n === 'pumps' || secs % 13 < 8.2) rectU(PW, x.fr); }
    } var u = VW[1]; if (ONLY === 1) { if (set.key === 'm' && DEV) devDraw(v, set.cam, mMat(), 1); return void frameN++; } region(u);
    if (wideSet()) { drawLayer(u, set, set.by.pilaster, dm('pilaster'), n === 'dev' ? .6 * e : lo('pilaster'), 1); wallDraw(u, 'b', dm('pilaster'), n === 'dev' ? .6 * e : lo('pilaster')); if (set.ts) drawImg(u, set.sr, set.ts, 1, n === 'temp' ? 1 : dm('pilaster'), LT.g.temp); if (set.tt && n === 'temp' && e > 0) drawImg(u, set.tr, set.tt, e, 1, LT.g.temp); }
    else { var c = C.cams[VW.bg]; BGC = VW.bg; gl.useProgram(PL.p); common(PL, u); light(bgpass, 'bg', true); gl.uniform3f(PL.u.P, 0, 0, 0); gl.uniform1f(PL.u.dim, dm('pilaster')); gl.uniform1f(PL.u.lod, 0); gl.uniform1f(PL.u.al, 1); rectU(PL, [0, 0, c.size[0], c.size[1]]); wallDraw(u, VW.bg === 'cam_dev_p' ? 'p' : 't', dm('pilaster'), 0); }
    if (DEV) devDraw(u, CAMR, null, dm('dev'));
    frameN++;
  }
  function devDraw(u, cam_, mm_, dd) {
    if (mm_ && !DEV.ml) return; var LM = mm_ ? DEV.mm : DEV.lm, LL = mm_ ? DEV.ml : DEV.l; {
      var m = devMat(u, cam_, mm_); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(PD.p); gl.uniformMatrix4fv(PD.u.M, false, m.M); gl.uniformMatrix3fv(PD.u.N, false, m.N); gl.uniform1f(PD.u.kn, knob); gl.uniform3f(PD.u.kc, 57, 52, 0);
      [['fill', LT.fill], ['dev', [LT.dev, LT.dev, LT.dev]], ['win', LT.win], ['lamp', LT.lamp]].forEach(function (s, i) { ['b', 'w'].forEach(function (q, j) { var a = LM[s[0]][j] * (mm_ && s[0] !== 'lamp' ? .46 : 1); bind(i * 2 + j, LL[s[0] + q]); gl.uniform1i(PD.u[(j ? 'W' : 'B') + i], i * 2 + j); gl.uniform3f(PD.u['k' + q + i], s[1][0] * a, s[1][1] * a, s[1][2] * a); }); }); gl.uniform1i(PD.u.L, 8); bind(8, DEV.lut, gl.TEXTURE_3D); gl.uniform3fv(PD.u.body, body); gl.uniform3fv(PD.u.ink, ink); gl.uniform1f(PD.u.dim, dd);
      gl.bindVertexArray(DEV.vao); gl.drawElements(gl.TRIANGLES, DEV.n, gl.UNSIGNED_INT, 0);
      gl.useProgram(PS.p); gl.uniformMatrix4fv(PS.u.M, false, m.M); gl.uniform1i(PS.u.T, 0); gl.uniform1i(PS.u.L, 8); gl.uniform1f(PS.u.dim, dd); bind(0, DEV.st); gl.bindVertexArray(DEV.sv); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.bindVertexArray(null);
    }
  }
  var scrKey = '';
  function screenTex() {
    var s = ifScreen() || composeScreen(st(), T0, 0); renderScreen(s); if (scrKey === lastScreen) return; scrKey = lastScreen;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, DEV.st); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D);
  }
  var tPrev = 0, slow = 0;
  function ease(a, b, dt, r) { return a + (b - a) * (1 - Math.exp(-dt * r)); }
  function near(a, b, q) { return Math.abs(a - b) < q; }
  function tick(now) {
    requestAnimationFrame(tick); if (!ready) return; var dt = Math.min(1, (now - tPrev) / 1000 || .016); tPrev = now; if (still) dt = 10;
    var mv = !near(k, kT, .001) || !near(EYE[0], eyeT[0], 2e-5) || !near(EYE[1], eyeT[1], 2e-5) || !near(rot.x, rot.tx, 4e-4) || !near(rot.y, rot.ty, 4e-4) || !near(knob, knobT, .002) || PAN.some(function (p) { return !near(p.o, p.t, 4e-4); }) || body.some(function (c, i) { return !near(c, bodyT[i], 5e-4); }) || VW.some(function (v) { return v && v.a < 1; });
    if (OPEN.on && OPEN.dir === 0 && OPEN.u > 3 || UNIT.on && UNIT.dir === 0 && UNIT.u > 3) return; if (dayStep(dt)) mv = true; if (MODE === 'phone') eyeT = [0, 0]; if (mBusy()) mv = true; var live = act && k > 0 && !reduced && /pot|tank|pumps|empty|leak/.test(act) || POUR && !reduced; if (pocketFollow(dt, now)) mv = true; if (LP.al > 0 && (LP.al < 1 || !LP.on)) mv = true; if (!mv && !live && !needDraw) return;
    var eT = act ? [0, 0] : eyeT; k = kT > k ? Math.min(kT, k + dt / (reduced ? .01 : .75)) : Math.max(kT, k - dt / (reduced ? .01 : .45)); if (reduced) eT = [0, 0];
    EYE = [ease(EYE[0], eT[0], dt, 5), ease(EYE[1], eT[1], dt, 5)]; rot.x = ease(rot.x, rot.tx, dt, 9); rot.y = ease(rot.y, rot.ty, dt, 9); knob = ease(knob, knobT, dt, 16);
    PAN.forEach(function (p) { p.o = ease(p.o, p.t, dt, 6); }); body = body.map(function (c, i) { return ease(c, bodyT[i], dt, 8); }); ink = ink.map(function (c, i) { return ease(c, inkT[i], dt, 8); });
    // приближение: обратный масштаб и угол окна идут вместе, поэтому картинка едет к узлу по прямой
    VW.forEach(function (v) { if (!v || v.a >= 1) return; v.a = Math.min(1, v.a + dt / (reduced ? .01 : .8)); var f = v.a * v.a * (3 - 2 * v.a), A0 = v.from, B0 = v.to; v.V = [A0[0] + (B0[0] - A0[0]) * f, A0[1] + (B0[1] - A0[1]) * f, 1 / (1 / A0[2] + (1 / B0[2] - 1 / A0[2]) * f)]; });
    LT = lightAt(T0); if (DEV) screenTex(); if (MODE === 'phone') pocketDraw(now, dt); else { draw(now); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); lensDraw(SET, dt); } placeHotsLive(); tags(); needDraw = false;
  }
  function placeHotsLive() { if (!act) placeHots(); }

  /* ---------- образцы цвета ---------- */
  COLORS.forEach(function (c, i) {
    var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', c[1]); b.title = ''; $('chips').appendChild(b);
    b.addEventListener('click', function () { setColor(i); }); b.addEventListener('keydown', function (e) { var d = /Right|Down/.test(e.key) ? 1 : /Left|Up/.test(e.key) ? 4 : 0; if (d) { e.preventDefault(); setColor((col + d) % 5); $('chips').children[col].focus(); } });
  });
  COLORS.forEach(function (c, i) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', c[1]); b.style.setProperty('--c', '#' + c[2]); $('openChips').appendChild(b); b.addEventListener('click', function () { setColor(i); }); var u = b.cloneNode(true); $('unitChips').appendChild(u); u.addEventListener('click', function () { setColor(i); }); });
  function placeChips() {
    var v = VW[1]; if (!v || !SET) return; var ch = $('chips').children, i, nm = $('chipName').style;
    if (wideSet()) {
      var ps = COLORS.map(function (c) { return inView({ box: v.box, V: v.home }, proj(CAMR, C.pts['chip_' + c[0]])); }), step = ps[1][0] - ps[0][0], sz = Math.max(Math.min(44, step), step), pl = 30.5 / 37.5 * step;
      for (i = 0; i < 5; i++) { ch[i].style.cssText = 'left:' + (ps[i][0] - step / 2) + 'px;top:' + (ps[i][1] - Math.max(22, step / 2)) + 'px;width:' + step + 'px;height:' + Math.max(44, step) + 'px'; ch[i].style.setProperty('--in', ((Math.max(44, step) - pl - 10) / 2) + 'px ' + ((step - pl - 10) / 2) + 'px'); }
      nm.left = (ps[0][0] - pl / 2) + 'px'; nm.top = (ps[0][1] + pl / 2 + .55 * fs) + 'px'; 
    } else {
      var b = v.box, w = 44, under = MODE === 'tablet' || act === 'dev', x0 = b[0] + b[2] - 5 * w - 4, y0 = under ? b[1] + b[3] + 5 : b[1] + b[3] - 52; for (i = 0; i < 5; i++) { ch[i].style.cssText = 'left:' + (x0 + i * w) + 'px;top:' + y0 + 'px;width:' + w + 'px;height:46px;background:url(' + (A['chip/' + COLORS[i][0]] || '') + ') center/30px 30px no-repeat'; ch[i].style.setProperty('--in', '4px 3px'); }
      nm.left = under ? (b[0] + 14) + 'px' : (x0 + 5) + 'px'; nm.top = under ? (y0 + 11) + 'px' : (y0 - 23) + 'px';
    }
    $('chipName').textContent = COLORS[col][1]; $('chipName').style.fontSize = fs * .98 + 'px'; var hide = act && act !== 'dev'; $('chips').style.display = $('chipName').style.display = hide ? 'none' : '';
  }

  /* ---------- показания и шкала ---------- */
  var PK = ['pepper', 'bonsai', 'orchid'], TX = { n: PK.map(function (p) { return tx('plant_' + p); }), h: [tx('col_top'), tx('col_bottom'), tx('col_saucer')], dry: tx('saucer_dry'), wet: tx('saucer_wet'), f: [tx('fact_pumps'), tx('fact_water'), tx('fact_air')], stop: tx('pumps_idle'), run: PK.map(function (p) { return tx('pumps_' + p); }) };
  function hhmm(t) { var m = Math.floor(t + 1e-6); return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2); }
  // температура воздуха из записи дня: условие симуляции, на полив не влияет
  function airAt(t) { var r = infoAt(t).rows, s = ((t - DAY_START + 1440) % 1440) * 60, i = 0; while (i < r.length - 1 && r[i + 1][0] <= s) i++; return r[i][35]; }
  var lastW = WATER[0], ml = function (w) { return tx('millilitres', { n: num(Math.round(w.ml / 10) * 10, 0) }); }, cell = {}, said = -1;
  (function () {
    var q = TX;
    $('pots').innerHTML = '<div class="head cap"><span></span><span><i></i>' + q.h[0] + '</span><span><i></i>' + q.h[1] + '</span><span>' + q.h[2] + '</span></div>' + q.n.map(function (n, i) { return '<div class="pot"><strong>' + n + '</strong><b></b><b></b><em></em><div class="rule"><i class="u"></i><i></i></div></div>'; }).join('');
    $('facts').innerHTML = q.f.map(function (f) { return '<div><span class="cap">' + f + '</span><b></b></div>'; }).join('');
    cell.p = [].map.call(document.querySelectorAll('#pots .pot'), function (e) { return [e.children[1], e.children[2], e.children[3], e.children[4].children[0], e.children[4].children[1]]; }); cell.f = [].map.call($('facts').children, function (e) { return e.children[1]; });
  })();
  function put(e, s) { if (e.textContent !== s) { e.textContent = s; return true; } }
  function words(force) {
    // всё, что меняется со временем: часы, таблица, показания, бегунок, подписи раскрытий
    var n = $('now'); if (n) { n.style.left = T0 / 14.4 + '%'; } var key = Math.floor(T0 * 8); if (!force && key === said) return; said = key; scaleLive(); if (MODE === 'phone') setTimeout(mTip, 0);
    var q = TX, s = st(), test = params.has('test'), wide = false, on = -1; put($('clock'), hhmm(T0)); if (n) { put(n.children[0], hhmm(T0)); var sc = $('scale'); sc.setAttribute('aria-valuenow', Math.round(T0)); sc.setAttribute('aria-valuetext', hhmm(T0)); }
    s.pots.forEach(function (p, i) { var u = test ? 100 : p.upper, l = test ? 100 : p.lower, w = test || p.wet, c = cell.p[i]; put(c[0], '' + u); put(c[1], '' + l); put(c[2], w ? q.wet : q.dry); c[2].className = w ? 'wet' : ''; c[3].style.left = u + '%'; c[4].style.left = l + '%'; if (p.cmd) on = i; });
    var run = WATER.filter(function (w) { return T0 >= w.a && T0 <= w.t1 + .02; })[0]; if (run) on = run.pot; if (IFN[act]) on = act === 'leak' && ifPhase() === 0 ? IFS.run : -1; put(cell.f[0], on >= 0 ? q.run[on] : q.stop); put(cell.f[1], litres(s.mass)); cell.f[1].classList.toggle('run', !!s.low); tankSay(!!s.low); put(cell.f[2], Math.round(airAt(T0)) + ' °C'); cell.f[0].classList.toggle('run', on >= 0);
    var past = WATER.filter(function (w) { return w.t1 < T0; }).pop(); lastW = past || WATER[0]; var pp = WATER.filter(function (w) { return w.pot === 0; })[0];
    NODES.pot.b = T0 < pp.t0 ? tx('soil_not_yet') : tx('soil_shown', { time: hhmm(pp.t0), ml: ml(pp) }); NODES.tank.b = s.low ? tx('tank_low') : tx('tank_now', { litres: litres(s.mass) }); if (act) { var e = $('node').children[2], x = nb(NODES[act].b); if (e.textContent !== x) e.textContent = x; }
  }
  function marks() {
    var s = [].map.call($('rail').querySelectorAll('em span'), function (e) { e.style.marginLeft = ''; return e; }).filter(function (e) { return e.offsetWidth; }); for (var n = 0; n < 4; n++) for (var i = 0; i < s.length - 1; i++) { var a = s[i].getBoundingClientRect(), b = s[i + 1].getBoundingClientRect(), d = a.right + 7 - b.left; if (d <= 0 || !a.width) continue; [[s[i], -d], [s[i + 1], d]].forEach(function (q) { q[0].style.marginLeft = ((parseFloat(q[0].style.marginLeft) || 0) + q[1] * .5) + 'px'; }); }
  }
  function buildScale(few) {
    var h = '', sx = function (m) { return m / 14.4; };
    for (var m = 0; m <= 1440; m += 60) { var a = m % 180 === 0; h += '<i class="' + (a ? 'maj' : '') + '" style="left:' + sx(m) + '%">' + (a && m < 1440 && (!few || m % 360 === 0 && m !== 360) ? '<b' + (few && m === 720 ? ' class=lf' : '') + '>' + m / 60 + '</b>' : '') + '</i>'; }
    // отметки человека и бака белые, поливы цветом прибора; порядок по времени, чтобы подписи расходились верно
    var I_ = rowsFor(null, weekIdx(DAYN)), M_ = WATER.map(function (w) { return [w.t0, TX.n[w.pot], '']; }); if (I_.fill) M_.push([I_.fill[0], tx('tank_refilled'), 'man']); if (I_.lowOn) M_.push([I_.lowOn + .01, tx('tank_low_short'), 'man low']); M_.sort(function (a, b) { return a[0] - b[0]; });
    $('rail').innerHTML = h + M_.map(function (m) { return '<em class="' + m[2] + '" style="left:' + sx(m[0]) + '%"><span class="cap">' + m[1] + '</span></em>'; }).join('') + '<div id="now" style="left:' + sx(T0) + '%"><b>' + hhmm(T0) + '</b></div>'; words(true); if (MODE !== 'phone' && !FLAT) marks(); else scaleLive();
  }

  /* ---------- управление ---------- */
  ORDERN.forEach(function (n) {
    var b = document.createElement('button'); b.type = 'button'; b.dataset.n = n; b.innerHTML = '<i></i><span class="cap">' + NODES[n].dot + '</span>'; b.setAttribute('aria-label', NODES[n].w); $('hots').appendChild(b); var tm = 0;
    b.addEventListener('pointerenter', function (e) { if (n === 'dev') warm('dev'); if (n === 'pumps') warm('unit'); if (e.pointerType !== 'mouse' || pinned || muted === n) return; clearTimeout(tm); tm = setTimeout(function () { if (!touring) openNode(n, false); }, 90); });
    b.addEventListener('pointerleave', function () { clearTimeout(tm); });
    b.addEventListener('click', function (e) { e.stopPropagation(); stopTour(); if (n === 'pot' && MODE !== 'wide' && !act && e.clientY && e.clientY < b.children[0].getBoundingClientRect().top - 3) { var gb = bugHit(e.clientX, e.clientY + scrollY, true); if (gb) { lens(gb); LP.tm = setTimeout(function () { lens(null); }, 7000); return; } } if (act === n && pinned) closeNode(); else openNode(n, true); });
  });
  var touring = 0; function stopTour() { clearTimeout(touring); touring = 0; }
  $('tour').addEventListener('click', function (e) { e.stopPropagation(); var i = 0; stopTour(); (function next() { if (MODE !== 'wide' && ORDERN[i] === 'temp') i++; if (i >= ORDERN.length - 2) { touring = 0; closeNode(); openDevice(); return; } openNode(ORDERN[i], true); touring = setTimeout(next, i === 0 ? 11500 : 6500); i++; })(); });
  $('nodeX').addEventListener('click', function () { stopTour(); closeNode(); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') { stopTour(); closeNode(); } });
  function nodeBox() { var N = NODES[act], v = VW[N.view], f = focus(act); if (!f) f = [devPt([0, 0, 42])[0] - 40, devPt([0, 190, 42])[1] - 40, devPt([160, 0, 42])[0] + 40, devPt([160, 0, 42])[1] + 40]; var a = inView({ box: v.box, V: v.to }, f), b = inView({ box: v.box, V: v.to }, [f[2], f[3]]); return [a[0], a[1], b[0], b[1]]; }
  function inBox(b, x, y, m) { return x > b[0] - m && x < b[2] + m && y > b[1] - m && y < b[3] + m; }
  function devHit(x, y) {      // что под курсором на корпусе
    if (!DEV || !VW[1] || !SET) return null; var v = VW[1], q = function (l) { return inView(v, devPt(l)); }, a = q([0, 190, 42]), b = q([160, 0, 42]), k_ = q([57, 52, 58]), sc = Math.abs(q([160, 95, 42])[0] - q([0, 95, 42])[0]) / 160;
    if (Math.hypot(x - k_[0], y - k_[1]) < Math.max(13, 9 * sc)) return 'knob'; var r = Math.max(12, 8 * sc), bk = q([57, 68, 42]), ok = q([57, 35, 42]); if (Math.hypot(x - ok[0], y - ok[1]) < r) return 'ok'; if (Math.hypot(x - bk[0], y - bk[1]) < r) return 'back';
    return x > Math.min(a[0], b[0]) && x < Math.max(a[0], b[0]) && y > a[1] - 4 && y < Math.max(b[1], q([0, 0, 42])[1]) ? 'body' : null;
  }
  function paneHit(x, y) {
    if (MODE === 'phone') return -1;
    var v = VW[0]; if (!v || !SET || act || x > v.box[0] + v.box[2] || y > v.box[1] + v.box[3] || y < v.box[1]) return -1; var c = SET.cam, ix = v.V[0] + (x - v.box[0]) / v.V[2], iy = v.V[1] + (y - v.box[1]) / v.V[2], a = (ix - c.cx) / c.F, b = -(iy - c.cy) / c.F, d = [0, 1, 2].map(function (i) { return c.right[i] * a + c.up[i] * b - c.back[i]; }), t = (C.gy - c.pos[1]) / d[1], X = c.pos[0] + d[0] * t, Zz = c.pos[2] + d[2] * t;
    if (Zz < 1.02 || Zz > C.z[1] || X < XL || X > XR) return -1; paneHit.x = X; var h = -1; PAN.forEach(function (p, i) { if (X >= p.x0 + p.o && X <= p.x0 + p.o + p.w) h = i; }); return h;
  }
  function unitHit(x, y) {
    var v = VW[0]; if (!v || !SET || act || x > v.box[0] + v.box[2] || y > v.box[1] + v.box[3] || y < v.box[1]) return false; var b = [1e9, 1e9, -1e9, -1e9];
    [.945, 1.153].forEach(function (X) { [.703, .911].forEach(function (Y) { [.446, .511].forEach(function (Z) { var q = inView(v, par(proj(SET.cam, [X, Y, Z]), SET)); b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])]; }); }); }); return x > b[0] && x < b[2] && y > b[1] && y < b[3];
  }
  function limit(p, o) { return Math.max(XL + .006 - p.x0, Math.min(XR - .006 - p.w - p.x0, o)); }
  var drag = null, closeTm = 0;
  function rotate(d) { ui.detent += d; knobT += d * Math.PI / 10; ui.pages[ui.pot] = (ui.pages[ui.pot] + d + 7) % 7; needDraw = true; }
  function press() { needDraw = true; }
  function back() { ui.pot = (ui.pot + 1) % 3; tip(tx('screen_pot_shown', { n: ui.pot + 1 })); needDraw = true; }
  var tipTm = 0; function tip(s, x, y) { var t = $('tip'); t.textContent = s; if (x === undefined) { var q = inView(VW[1], devPt([57, 20, 42])); x = q[0]; y = q[1]; } t.style.left = Math.max(6, Math.min(vw - t.offsetWidth - 6, x + 12)) + 'px'; t.style.top = (y + 14) + 'px'; t.classList.add('on'); clearTimeout(tipTm); tipTm = setTimeout(function () { t.classList.remove('on'); }, 1900); }
  cv.addEventListener('pointerdown', function (e) {
    if (!ready) return; var h = devHit(e.clientX, (e.clientY + scrollY)), p; tiltAsk(); if (e.pointerType !== 'mouse') { var bt = bugHit(e.clientX, e.clientY + scrollY, true); lens(bt); if (bt) { LP.tm = setTimeout(function () { lens(null); }, 7000); return; } }
    if (MODE === 'phone' && MKEY === 'm' && e.clientY + scrollY < PK5.h1) { drag = { t: 'tap', x: e.clientX, y: e.clientY + scrollY, m: 0 }; return; }
    if (h) { drag = { t: h, x: e.clientX, y: (e.clientY + scrollY), a: 0, m: 0, rx: rot.tx, ry: rot.ty }; cv.setPointerCapture(e.pointerId); return; }
    if (unitHit(e.clientX, (e.clientY + scrollY))) { drag = { t: 'unit', x: e.clientX, y: (e.clientY + scrollY), m: 0 }; cv.setPointerCapture(e.pointerId); return; }
    if ((p = paneHit(e.clientX, (e.clientY + scrollY))) >= 0) { drag = { t: 'pane', i: p, X: paneHit.x, o: PAN[p].o, m: 0, x: e.clientX, y: (e.clientY + scrollY) }; cv.setPointerCapture(e.pointerId); return; }
    if (act && !inBox(nodeBox(), e.clientX, (e.clientY + scrollY), 10)) { stopTour(); closeNode(); return; }
    if (MODE === 'phone') { drag = { t: 'pan', x: e.clientX, y: e.clientY, p: PK5.x, m: 0, l: [e.clientX, performance.now()] }; PK5.vx = 0; PK5.seen = performance.now(); return; }
    drag = { t: 'eye', x: e.clientX, y: (e.clientY + scrollY), e: eyeT.slice(), m: 0 };
  });
  addEventListener('pointermove', function (e) {
    if (!ready) return; var x = e.clientX, y = (e.clientY + scrollY);
    if (drag) {
      var dx = x - drag.x, dy = y - drag.y; drag.m = Math.max(drag.m, Math.hypot(dx, dy));
      if (drag.t === 'pan') { if (!act && drag.y < PK5.h1) { var tn = performance.now(), sv = VW[0].home[2]; pocketPan(drag.p - dx / sv); if (tn - drag.l[1] > 8) { PK5.vx = .6 * PK5.vx - .4 * (x - drag.l[0]) / sv / (tn - drag.l[1]) * 1000; drag.l = [x, tn]; } PK5.seen = tn; } return; }
      if (drag.t === 'body') { rot.ty = Math.max(-.30, Math.min(.30, drag.ry + dx / 420)); rot.tx = Math.max(-.16, Math.min(.16, drag.rx + dy / 520)); }
      else if (drag.t === 'knob') { drag.a += dx - dy - (drag.p || 0); drag.p = dx - dy; while (Math.abs(drag.a) >= 14) { var d = drag.a > 0 ? 1 : -1; rotate(d); drag.a -= 14 * d; } }
      else if (drag.t === 'pane') { var save = act; paneHit.x = null; var v = VW[0], c = SET.cam, a = (v.V[0] + (x - v.box[0]) / v.V[2] - c.cx) / c.F, d0 = [0, 1].map(function (i) { return c.right[i] * a - c.back[i]; }), tt = (C.gy - c.pos[1]) / d0[1]; PAN[drag.i].t = limit(PAN[drag.i], drag.o + c.pos[0] + d0[0] * tt - drag.X); PAN[drag.i].o = PAN[drag.i].t; }
      else if (drag.t === 'eye' && e.pointerType !== 'mouse') eyeT = [Math.max(-.03, Math.min(.03, drag.e[0] - dx / vw * .07)), Math.max(-.01, Math.min(.01, drag.e[1] + dy / vh * .03))];
      needDraw = true; return;
    }
    if (e.pointerType !== 'mouse') return; var bh = e.target === cv ? bugHit(x, y) : null; if (bh || LP.on) lens(bh);
    if (muted) { var mb = document.querySelector('#hots [data-n=' + muted + ']').getBoundingClientRect(); if (Math.hypot(x - mb.left, y - mb.top) > 34) muted = null; }
    eyeT = e.target.closest && e.target.closest('#langs') ? EYE.slice() : [(x / vw - .5) * .058, -(y / vh - .5) * .016];
    var h = devHit(x, y), ov = e.target === cv, un = ov && !h && unitHit(x, y), p = ov && !h && !un ? paneHit(x, y) : -1; if (h && ov) { var q = inView(VW[1], devPt([80, 95, 42])); rot.ty = Math.max(-.14, Math.min(.14, (x - q[0]) / 900)); rot.tx = Math.max(-.07, Math.min(.07, (y - q[1]) / 1400)); } else { rot.tx = rot.ty = 0; }
    if (h) warm('dev'); if (un) warm('unit'); cv.style.cursor = h === 'knob' ? 'ew-resize' : h === 'ok' || h === 'back' ? 'pointer' : h ? 'grab' : un ? 'pointer' : p >= 0 ? 'ew-resize' : '';
    if (act && !pinned && !touring) { clearTimeout(closeTm); var nb = nodeBox(), t = $('node').getBoundingClientRect(), on = document.querySelector('#hots .on'), hb = on && on.getBoundingClientRect(); if (!inBox(nb, x, y, 24) && !inBox([t.left, t.top, t.right, t.bottom], x, y, 20) && !(hb && Math.hypot(x - hb.left, y - hb.top) < 40) && !(NODES[act].view === 0 && inBox([t.right, t.top, nb[0], t.bottom], x, y, 0))) closeTm = setTimeout(closeNode, 160); }
  });
  function up(e) {
    if (!drag) return; var d = drag; drag = null; if (d.t === 'tap') { if (d.m < 9 && e.type === 'pointerup') { var hb_ = mHit(d.x, d.y); if (hb_) hb_.click(); else { MT.n = null; mTip(); needDraw = true; } } return; } if (d.t === 'pan') { if (performance.now() - d.l[1] > 90) PK5.vx = 0; needDraw = true; return; }
    if (d.t === 'body') { rot.tx = rot.ty = 0; if (d.m < Math.max(5, fs * .35) && e.type === 'pointerup') { openDevice(); } }
    if (d.t === 'unit' && d.m < Math.max(5, fs * .35) && e.type === 'pointerup') openUnit();
    if (d.t === 'knob' && d.m < Math.max(5, fs * .35)) press(); if (d.t === 'ok') press(); if (d.t === 'back') back();
    if (d.t === 'pane' && d.m < Math.max(6, fs * .35)) { var p = PAN[d.i], sh = p.w + .006; p.t = Math.abs(p.o) > .03 ? 0 : d.i > 0 ? limit(p, -sh * .94) : limit(p, sh * .94); }
    needDraw = true;
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  var wa = 0; cv.addEventListener('wheel', function (e) { if (devHit(e.clientX, (e.clientY + scrollY))) { e.preventDefault(); wa += e.deltaY; if (Math.abs(wa) >= 50) { rotate(wa > 0 ? 1 : -1); wa = 0; } } }, { passive: false });
  // наклон телефона: сцена следует за рукой
  var asked = false, base = null; function tilt(e) { if (e.gamma === null || drag) return; if (!base) base = [e.gamma, e.beta]; base[0] += (e.gamma - base[0]) * .01; base[1] += (e.beta - base[1]) * .01; eyeT = [Math.max(-.03, Math.min(.03, (e.gamma - base[0]) / 22 * .03)), Math.max(-.01, Math.min(.01, -(e.beta - base[1]) / 30 * .01))]; needDraw = true; }
  function tiltAsk() { if (asked) return; asked = true; var Dv = window.DeviceOrientationEvent; if (Dv && Dv.requestPermission) Dv.requestPermission().then(function (r) { if (r === 'granted') addEventListener('deviceorientation', tilt); }).catch(function () {}); }
  if (window.DeviceOrientationEvent && !DeviceOrientationEvent.requestPermission && matchMedia('(pointer: coarse)').matches) addEventListener('deviceorientation', tilt);

  /* ================= v3: насекомые, апельсины, вода в поддоне, бак на сколько дней, что будет если ================= */
  var LITE = false, FLAT = false;
  function toBlock(n) { if (act) closeNode(); $(n).scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); }
  function rct(q) { var r = q.getBoundingClientRect(), y = MODE === 'wide' ? 0 : scrollY; return { left: r.left, top: r.top + y, width: r.width, height: r.height }; }
  // заплатки: маленькие прямоугольники кадра со своими проходами света, рисуются поверх слоя дня
  var XP = {}, XG = {};
  function xload(kind) {
    var key = SET.key, id = kind + '_' + key; if (XG[id]) return XG[id]; if (key === 'm') { XP.m = { fruit: {} }; return (XG[id] = Promise.resolve()); }
    return (XG[id] = Promise.all([script('v3_fruit_' + key), script('v3_' + id)]).then(function () {
      var R = A['x/' + key + '/rects'], q = []; XP[key] = XP[key] || {}; XP[key].R = R;
      Object.keys(A).forEach(function (k_) { var m = k_.match(/^x\/(\w)\/(\w+)\/(fruit|spill_\d)$/); if (!m || m[1] !== key || (kind === 'fruit') !== (m[3] === 'fruit')) return; q.push(raw(k_).then(function (t) { var o = XP[key], n = m[3]; o[n] = o[n] || { p: {} }; var e = { ok: true, mx: A[k_ + '/mx'], t: {}, f: 1 }; e.t[n] = t; o[n].p[m[2]] = e; })); });
      return Promise.all(q).then(function () { Object.keys(R).forEach(function (n) { if (XP[key][n]) XP[key][n].l = xmesh(n, R[n]); }); needDraw = true; });
    }));
  }
  // сдвиг глаза у заплатки тот же, что у слоя под ней: у пола берётся его сетка дальности, у поддона число растения
  function xmesh(n, r) {
    var under = n === 'fruit' ? SET.by.room : SET.by[['plant_pepper', 'plant_bonsai', 'plant_orchid'][+n.slice(-1)]], l = { n: n, R: [r[0], r[1], r[2] - r[0], r[3] - r[1]] }; if (!under.g) { l.m = grid(2, 2, null, under.c); return l; }
    var g = under.g, u = under.r, N = 9, d = []; for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
      var x = Math.max(0, Math.min(g.nx - 1.001, (r[0] + (r[2] - r[0]) * i / (N - 1) - u[0]) / (u[2] - u[0]) * (g.nx - 1))), y = Math.max(0, Math.min(g.ny - 1.001, (r[1] + (r[3] - r[1]) * j / (N - 1) - u[1]) / (u[3] - u[1]) * (g.ny - 1))), a = x | 0, b = y | 0, fx = x - a, fy = y - b, D_ = function (p, q) { return g.d[q * g.nx + p]; }; d.push((D_(a, b) * (1 - fx) + D_(a + 1, b) * fx) * (1 - fy) + (D_(a, b + 1) * (1 - fx) + D_(a + 1, b + 1) * fx) * fy); }
    l.m = grid(N, N, d); return l;
  }
  function xdraw(v, set, n, dim, al, bare) {
    var o = XP[set.key] && XP[set.key][n]; if (!o || !o.l || al < .004) return; gl.useProgram(PL.p); common(PL, v); light(function (p) { return o.p[p]; }, n, false); gl.uniform4fv(PL.u.R, o.l.R); gl.uniform3f(PL.u.P, EYE[0] * set.cam.F, EYE[1] * set.cam.F, set.d0); gl.uniform1f(PL.u.dim, dim); gl.uniform1f(PL.u.lod, bare || 0); gl.uniform1f(PL.u.al, al); gl.bindVertexArray(o.l.m.vao); gl.drawElements(gl.TRIANGLES, o.l.m.n, gl.UNSIGNED_SHORT, 0);
  }

  /* ---------- насекомые: свои модели, свет и тень посчитаны в этой же сцене; размер настоящий ---------- */
  // a, b: минуты дня; hold: секунды, между которыми можно задержаться; двое комариков считаются за двоих
  var BUGS = [{ n: 'ladybug', a: 424, b: 594, w: 1 }, { n: 'bee', a: 640, b: 800, w: 1, loop: [2.6, 6.2], once: true, still: 4.2 }, { n: 'gnat', a: 888, b: 1052, w: 2, twin: [2.7, [-.0105, .0022, .0008]], still: 1.2 }, { n: 'moth', a: 1274, b: 1440 + 306, w: 1, wide: true, still: 5.2 }];
  var PB = prog('in vec3 a0; uniform vec4 R,U; out vec2 uv; ' + VIEWPOS + ' void main(){ uv=U.xy+a0.xy*U.zw; gl_Position=clip(R.xy+a0.xy*R.zw); }', 'in vec2 uv; uniform sampler2D T; uniform float al; uniform vec3 g; out vec4 o; void main(){ vec4 c=texture(T,uv); o=vec4(min(c.rgb*g,vec3(c.a)),c.a)*al; }');
  function bugLoad(b) { if (b.w8) return; b.w8 = script('v3_' + b.n).then(function () { return tex('bug/' + b.n); }).then(function (t) { b.t = t; b.m = A['bug/' + b.n + '/m']; needDraw = true; }, function () { b.bad = true; }); }
  function bugDrop(b) { if (b.t) gl.deleteTexture(b.t.t); b.t = b.w8 = null; delete LIVE.w['v3_' + b.n]; }
  function bugStep(dt) {
    var mv = false, busy_ = BUGS.reduce(function (s, b) { return s + (b.on ? b.w : 0); }, 0), hide = act || OPEN.on || UNIT.on;
    BUGS.forEach(function (b) {
      var T_ = T0 < b.a - 100 ? T0 + 1440 : T0, inn = T_ >= b.a && T_ <= b.b, near_ = T_ > b.a - 90 && T_ < b.b + 40 && (MODE !== 'phone' || still || performance.now() - (window.LIVE_STATE.at || 1e9) > 6000); if (b.wide && !wideSet()) { b.on = false; return; } if (near_) bugLoad(b); else if (b.t && !b.on) bugDrop(b);
      if (!b.t) return; if (!inn) b.rest = 0; b.rest = Math.max(0, (b.rest || 0) - dt);
      if (!b.on && inn && !hide && !b.rest && busy_ + b.w <= 2) { b.on = true; b.s = reduced || still ? (b.still || 3) : 0; b.al = 0; busy_ += b.w; b.hung = 0; }
      if (!b.on) return; mv = true; var far = T_ < b.a - 50 || T_ > b.b + (b.once ? 110 : 25), end = false;
      if (!reduced && !still) { b.s += dt; if (b.loop && b.s > b.loop[1] && inn && !far && b.hung < 3 && !hide) { b.s -= b.loop[1] - b.loop[0]; b.hung++; } if (b.s >= b.m.dur) { if (b.once) end = true; else b.s -= b.m.dur; } }
      b.al = Math.max(0, Math.min(1, b.al + (far || !b.once && !inn || hide ? -dt : dt) * (b.once ? 4 : 1.6))); if (still) b.al = hide ? 0 : 1;
      if (end || b.al <= 0 && (far || !inn || hide)) { b.on = false; b.rest = end ? 7 : 0; }
    });
    return mv && !reduced;
  }
  // место и кадр: точка между двумя соседними кадрами считается, поэтому полёт ровный при любой частоте экрана
  function bugAt(b, s, off) {
    var m = b.m, x = s * m.fps, i = Math.floor(x), f = x - i, P = m.p, p = P[i % m.n], q = b.once ? P[Math.min(m.n - 1, i + 1)] : P[(i + 1) % m.n], w = [0, 1, 2].map(function (k_) { return p[k_] + (q[k_] - p[k_]) * f + (off ? off[k_] : 0); }), c = m.at[Math.min(m.n - 1, (f < .5 ? i : i + 1) % (b.once ? 1e9 : m.n))]; return { p: w, c: c };
  }
  function bugEach(b, fn) { fn(bugAt(b, b.s)); if (b.twin) fn(bugAt(b, (b.s + b.twin[0]) % b.m.dur, b.twin[1])); }
  function bugRect(set, b, a) { var g_ = set.groups && set.groups[{ ladybug: 'pepper', gnat: 'pepper', bee: 'bonsai', moth: 'orchid' }[b.n]], q0 = proj(set.cam, g_ ? [a.p[0] + g_[1][0] - g_[0][0], a.p[1] + g_[1][1] - g_[0][1], a.p[2] + g_[3]] : a.p), q = par(q0, set), z = b.m.box * set.cam.F / q0[2]; return [q[0] - z / 2, q[1] - z / 2, q[0] + z / 2, q[1] + z / 2]; }
  function bugGain(b) { var L0 = b.L0 = b.L0 || lightAt(b.m.hour * 60); return [0, 1, 2].map(function (i) { var f = function (L) { return L.fill[i] + .35 * L.win[i] + .06 * L.lamp[i]; }; return Math.max(.5, Math.min(1.15, Math.pow(f(LT) / Math.max(1e-4, f(L0)), .45))); }); }
  function bugDraw(v, set) {
    BUGS.forEach(function (b) {
      if (!b.on || !b.t || b.al < .01) return; gl.useProgram(PB.p); common(PB, v); gl.uniform1i(PB.u.T, 0); bind(0, b.t.t); gl.uniform1f(PB.u.al, b.al); gl.uniform3fv(PB.u.g, b.n === 'moth' ? [1, 1, 1] : bugGain(b)); gl.bindVertexArray(QUAD.vao);
      bugEach(b, function (a) { if (a.c < 0) return; var r = bugRect(set, b, a), m = b.m; gl.uniform4f(PB.u.R, r[0], r[1], r[2] - r[0], r[3] - r[1]); gl.uniform4f(PB.u.U, a.c % m.nx / m.nx, Math.floor(a.c / m.nx) / m.ny, 1 / m.nx, 1 / m.ny); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0); });
    });
  }
  // лупа: насекомое размером со спичечную головку видно только вблизи, поэтому под курсором открывается квадрат с увеличением
  var LP = { b: null, al: 0, on: false, tm: 0 };
  function bugHit(x, y, touch) {
    if (act || !VW[0] || !SET) return null; var v = VW[0], best = null, bd = touch ? 30 : Math.max(20, 1.25 * fs); if (x > v.box[0] + v.box[2] || y > v.box[1] + v.box[3] || y < v.box[1]) return null;
    BUGS.forEach(function (b) { if (!b.on || !b.t || b.al < .3) return; if (b.n === 'gnat') { var g0 = proj(SET.cam, [.56, .97, .73]), g = inView(v, par(g0, SET)), gr = .125 * SET.cam.F / g0[2] * v.V[2]; if (Math.hypot((x - g[0]) / gr, (y - g[1]) / Math.max(18, gr * .34)) < 1) { best = b; bd = 0; } }      // комарики в два миллиметра: курсору хватает земли этого горшка
      bugEach(b, function (a) { if (a.c < 0) return; var r = bugRect(SET, b, a), c = inView(v, [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]), d = Math.hypot(x - c[0], y - c[1]) - (r[2] - r[0]) * v.V[2] * .3; if (d < bd) { bd = d; best = b; } }); }); return best;
  }
  function lens(b) { clearTimeout(LP.tm); if (b) { if (LP.b !== b) LP.al = 0; LP.b = b; LP.on = true; } else LP.on = false; needDraw = true; }
  function lensDraw(set, dt) {
    var el = $('lens'), b = LP.b; if (b && (!b.on || !b.t || act)) LP.on = false; LP.al = LP.on ? Math.min(1, LP.al + dt * 6) : Math.max(0, LP.al - dt * 6); if (still && LP.on) LP.al = 1; if (!b || LP.al <= 0) { el.hidden = true; document.documentElement.classList.remove('lensed'); return; }
    var v = VW[0], a = bugAt(b, b.s); if (a.c < 0) { el.hidden = true; return; } var r = bugRect(set, b, a), c = inView(v, [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]), z = Math.round(MODE === 'wide' ? 11 * fs : 132), pad = 10, text = b.n === 'gnat'; el.hidden = false; document.documentElement.classList.toggle('lensed', LP.on); $('lensText').textContent = text ? nb(tx('gnats_hint')) : ''; el.classList.toggle('text', text);
    // квадрат стоит рядом с насекомым и не заходит на прибор; за насекомым едет плавно
    var x = c[0] - z / 2, y = c[1] - z - 2.2 * fs; if (y < v.box[1] + pad) y = c[1] + 2.2 * fs; x = Math.max(v.box[0] + pad, Math.min(v.box[0] + v.box[2] - (text ? z * (MODE === 'wide' ? 2.5 : 1) + (MODE === 'wide' ? 0 : 170) : z) - pad, x)); y = Math.max(v.box[1] + pad, Math.min(v.box[1] + v.box[3] - z - pad, y)); if (MODE === 'wide') { var yb = $('info').offsetTop - z - .8 * fs; if (y > yb) { y = Math.max(v.box[1] + pad, yb); if (c[1] > y - fs && c[1] < y + z + fs) x = Math.min(c[0] + 2.2 * fs, v.box[0] + v.box[2] - z - pad); } } if (MODE === 'phone') y = 92; if (text && MODE !== 'wide') { x = v.box[0] + pad; y = MODE === 'phone' ? 92 : v.box[1] + v.box[3] - Math.max(z, $('lensText').offsetHeight) - pad; } if (LP.al < .2 || LP.x === undefined) { LP.x = x; LP.y = y; } LP.x = ease(LP.x, x, dt, 7); LP.y = ease(LP.y, y, dt, 7);
    el.style.cssText = 'left:' + LP.x + 'px;top:' + LP.y + 'px;opacity:' + LP.al; el.style.setProperty('--z', z + 'px'); var s = z / ((r[2] - r[0]) * (b.twin ? 1.4 : b.n === 'moth' ? .86 : 1)), w = z / s, lv = { box: [LP.x, LP.y, z, z], V: [(r[0] + r[2]) / 2 - w / 2, (r[1] + r[3]) / 2 - w / 2, s] };
    region(lv); set.layers.forEach(function (l) { if (l.n === 'pilaster') return; if (l.n === 'view') drawPanes(lv, set, 1, 0); else drawLayer(lv, set, l, 1, 0, 1); }); bugDraw(lv, set);
  }

  /* ---------- что будет, если: слова и поведение из прошивки main3.cpp ---------- */
  var IFN = { leak: 1, empty: 1 }, IFS = { ph: -1, wet: 0, run: 1, pot: 0, tm: 0, page: 0 };
  Object.assign(SCR.strings, {"ui_alarm_title":["ALARM","ALARM","ALARM","ALARM","ALARM","ALARM","ALARM","ALARM","ALARM","ALARM"],"ui_lock_tray":["Water in tray %u","Water in tray %u","Water in tray %u","Water in tray %u","Water in tray %u","Water in tray %u","Water in tray %u","Water in tray %u","Water in tray %u","Water in tray %u"],"ui_lock_hose":["Check hose %u","Check hose %u","Check hose %u","Check hose %u","Check hose %u","Check hose %u","Check hose %u","Check hose %u","Check hose %u","Check hose %u"],"ui_lock_where":["Reset: SAFETY menu","Reset: SAFETY menu","Reset: SAFETY menu","Reset: SAFETY menu","Reset: SAFETY menu","Reset: SAFETY menu","Reset: SAFETY menu","Reset: SAFETY menu","Reset: SAFETY menu","Reset: SAFETY menu"]}); 
  // поддон считается аварийным, только если свой горшок не поливали шесть часов (own_water_possible), иначе это обычный сток
  function ifPick() { var P = WATER.filter(function (w) { return (T0 - w.t0 + 1440) % 1440 < 360; }).map(function (w) { return w.pot; }), j = [0, 1, 2].filter(function (i) { return P.indexOf(i) < 0; })[0]; IFS.wet = j === undefined ? 0 : j; IFS.run = IFS.wet === 0 ? 1 : 0; }
  function ifT() { return still ? +(params.get('at') || 9) : (performance.now() - tAct) / 1000; }
  // протечка: 0 насос качает, 1 вода замечена и насос выключен, 2 через две секунды полив заперт. Бак: 0 вода уходит, 1 меньше десятой части
  function ifPhase() { var s = ifT(); return act === 'leak' ? (s < 3 ? 0 : s < 5 ? 1 : 2) : s < 2.6 ? 0 : 1; }
  function ifState(s) {
    if (!IFN[act]) return s; var ph = ifPhase(); s = Object.assign({}, s); s.pots = s.pots.map(function (p) { return Object.assign({}, p, { cmd: 0 }); });
    if (act === 'leak') { if (ph === 0) { s.pots[IFS.run].cmd = 1; s.owner = IFS.run + 1; } else { s.owner = 0; s.pots[IFS.wet].wet = 1; } }
    else { var k_ = ss(0, 1, ifT() / 2.6); s.mass = s.mass + (1500 - s.mass) * k_; s.low = ph > 0 ? 1 : 0; s.owner = 0; } return s;
  }
  function ifScreen() { if (act !== 'leak' || ifPhase() < 2) return null; return { lang: false, rows: [fmt('ui_pot_title', ui.pot + 1, str('ui_alarm_title')), fmt('ui_lock_tray', IFS.wet + 1), fmt('ui_lock_hose', IFS.run + 1), str('ui_lock_where')] }; }
  function ifPour() { return act === 'leak' && ifPhase() === 0 ? { pot: IFS.run, a: -1e9, t1: 1e9 } : null; }
  function ifStep() { if (!IFN[act]) return false; var ph = ifPhase(); if (ph !== IFS.ph || act === 'empty' && ph === 0) { IFS.ph = ph; words(true); } return ifT() < 8; }
  function ifShow(n) {
    if (!ready || OPEN.on || UNIT.on || gateB(function () { ifShow(n); }, n)) return; if (typeof stopTour === 'function') stopTour(); if (act) closeNode(); if (MODE === 'wide' && !LITE) calc(false); if (scrollY > 2) scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    ifPick(); IFS.ph = -1; IFS.pot = ui.pot; IFS.page = ui.pages[IFS.run]; xload('spill'); if (n === 'empty') { loadReveal('tank'); loadReveal('empty'); } loadReveal('pumps');
    NODES.leak.w = tx('if_leak'); NODES.leak.p = tx('if_leak_text', { run: IFS.run + 1, wet: IFS.wet + 1 }); NODES.leak.b = tx('if_leak_own'); NODES.empty.w = tx('if_empty'); NODES.empty.p = tx('if_empty_text'); NODES.empty.b = tx('if_empty_screen');
    if (n === 'leak') { ui.pot = IFS.run; ui.pages[IFS.run] = 0; } else ui.pages[ui.pot] = 0; openNode(n, true); clearTimeout(IFS.tm); if (!still) IFS.tm = setTimeout(function () { if (act === n) closeNode(); }, 32000);
  }
  function ifEnd() { clearTimeout(IFS.tm); ui.pot = IFS.pot; ui.pages[IFS.run] = IFS.page; IFS.ph = -1; setTimeout(function () { words(true); }, 0); }
  function trayPt(i) { return [[.56, .97, .455], [-.12, .98, .45], [-.86, .96, .452]][i]; }
  // оба окна сцены ближе: слева место события, справа экран прибора
  function ifTarget(n) {
    var v = VW[0], u = VW[1]; tall(-1); var W = SET.size[0], f = n === 'empty' ? focus('tank') : (function () { var c = proj(SET.cam, trayPt(IFS.wet)), d = W * .075; return [c[0] - d, c[1] - d * .8, c[0] + d, c[1] + d * .6]; })();
    var s = v.home[2] * (MODE === 'wide' ? (n === 'empty' ? 1.42 : 2.1) : n === 'empty' ? 1.5 : 2.2), cx = (f[0] + f[2]) / 2, cy = (f[1] + f[3]) / 2, c = n === 'empty' && SET.key === 'p' ? [v.cover[0], v.cover[1], v.cover[2], SET.size[1] * .992] : v.cover, kx = MODE === 'wide' ? .64 : .5;
    go(v, [Math.max(c[0], Math.min(c[2] - v.box[2] / s, cx - v.box[2] / s * kx)), Math.max(c[1], Math.min(c[3] - v.box[3] / s, cy - v.box[3] / s * .55)), s]);
    if (MODE === 'phone' && nodeUp) { if (!u.b0) u.b0 = u.box.slice(); u.box = u.b0.slice(); u.box[3] -= nodeUp; }
    var S = DEV.m.screen, m = [0, 1, 2].map(function (i) { return S.reduce(function (a, q) { return a + q[i]; }, 0) / S.length; }), X = S.map(function (q) { return devPt(q)[0]; }), wpx = Math.max.apply(0, X) - Math.min.apply(0, X), q = devPt(m), z = Math.max(u.home[2], u.box[2] * (MODE === 'wide' ? .60 : .50) / wpx), C_ = u.cover; z = Math.max(z, u.box[3] / (C_[3] - C_[1]), u.box[2] / (C_[2] - C_[0]));
    go(u, [Math.max(C_[0], Math.min(C_[2] - u.box[2] / z, q[0] - u.box[2] / z * .5)), Math.max(C_[1], Math.min(C_[3] - u.box[3] / z, q[1] - u.box[3] / z * .46)), z]);
  }
  function ifTags(at) {
    var o = [], ph = ifPhase(), v = VW[0]; if (act === 'leak' && ph > 0) { var c = inView(v, proj(SET.cam, [trayPt(IFS.wet)[0] + (IFS.wet ? .10 : .13), trayPt(IFS.wet)[1] - (IFS.wet ? .13 : .11), .457])); o.push([c, tx('if_tray', { n: IFS.wet + 1 }), TX.wet, 'r', MODE === 'phone' ? Math.min(vw - 14, c[0] + 190) : c[0] + 5 * fs]); }
    if (act === 'empty') { var r = rv('empty'); if (r && k > .7) { var q = at(r.an.level), fr = focus('tank'), a0 = inView(v, [fr[0], 0])[0], b0 = inView(v, [fr[2], 0])[0]; q[0] = a0 + (b0 - a0) * .72; o.push([q, tx('tank_water'), litres(st().mass), 'r', MODE === 'phone' ? vw - 14 : b0]); } } return o;
  }

  /* ---------- на сколько хватит бака ---------- */
  // начало из записи этого же дня: 16,0 литра утром, 14,0 вечером, три горшка. Остаток 10 процентов: BUS_LOW_LEVEL_PCT в board3.h
  var CALC = { pots: 3, litres: 16, daily: .65 };
  function calc(v) { document.documentElement.classList.toggle('calcopen', !!v); $('calcBtn').setAttribute('aria-expanded', !!v); if (v) { if (act) closeNode(); if ($('kit') && !$('kit').hidden) $('kitX').click(); } if (SET) layout(); }
  function calcWords() {
    var rest = CALC.litres * .1, d = (CALC.litres - rest) / (CALC.pots * CALC.daily); put($('calcDays'), d < 1 ? '< 1' : num(Math.floor(d + 1e-6), 0)); put($('calcRest'), nb(tx('calc_rest', { litres: litres(rest * 1000) }))); put($('calcL'), litres(CALC.litres * 1000)); put($('calcD'), tx('litres', { n: num(CALC.daily, 2) }).replace(' ', '\u00a0'));
    [].forEach.call($('calcPots').children, function (b, i) { b.setAttribute('aria-checked', i + 1 === CALC.pots); b.tabIndex = i + 1 === CALC.pots ? 0 : -1; }); [['inL', CALC.litres], ['inD', CALC.daily]].forEach(function (q) { var e = $(q[0]); e.style.setProperty('--k', (e.value - e.min) / (e.max - e.min)); });
  }
  function homeV3() { var wide = MODE === 'wide' && !LITE, to = wide ? $('title') : $('more'); ['what', 'calc'].forEach(function (n) { if ($(n).parentNode !== to) to.appendChild($(n)); }); if (!wide) $('more').insertBefore($('calc'), $('what')); $('more').hidden = wide; if (!params.has('ox') && MODE !== 'phone') $('stage').style.height = MODE === 'wide' && !LITE ? '' : vh + 'px'; }
  (function () {
    [1, 2, 3].forEach(function (n) { var b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.setAttribute('role', 'radio'); b.addEventListener('click', function () { CALC.pots = n; calcWords(); }); b.addEventListener('keydown', function (e) { var d = /Right|Up/.test(e.key) ? 1 : /Left|Down/.test(e.key) ? -1 : 0; if (d) { e.preventDefault(); CALC.pots = Math.max(1, Math.min(3, CALC.pots + d)); calcWords(); $('calcPots').children[CALC.pots - 1].focus(); } }); $('calcPots').appendChild(b); });
    $('inL').addEventListener('input', function () { CALC.litres = +this.value; calcWords(); }); $('inD').addEventListener('input', function () { CALC.daily = +this.value; calcWords(); });
    $('calcBtn').addEventListener('click', function () { if (LITE) { toBlock('calc'); return; } calc(!document.documentElement.classList.contains('calcopen')); }); $('calcX').addEventListener('click', function () { calc(false); });
    $('ifLeak').addEventListener('click', function () { ifShow('leak'); }); $('ifEmpty').addEventListener('click', function () { ifShow('empty'); }); calcWords();
  })();

  /* ================= v5: телефон стоя. Каждый экран отдельно: сцена, прибор, дальше обычные блоки ================= */
  // WebGL рисует в невидимый холст, готовая картинка копируется в холст своего экрана: рисуется только то, что видно
  var PK5 = { h1: 0, h2: 0, A: null, B: null, x: 900, seen: 0, vx: 0, home: {} }, ONLY = 0, RO = [0, 0], VHC = 0;
  function wideSet() { return MODE !== 'tablet'; }
  function pocketH() { return Math.max(480, +params.get('vh') || $('svh').offsetHeight || innerHeight); }
  // что куда уходит: list - блоки, которые из сцены переезжают в поток страницы под ней; остальные стоят на своих местах
  function flow(list) {
    ['read', 'kit'].forEach(function (n) { var e = $(n), on = list.indexOf(n) >= 0; if (on === !!PK5.home[n]) return; e.style.cssText = ''; if (on) { PK5.home[n] = [e.parentNode, e.nextSibling]; if (n === 'read') $('more').insertBefore(e, $('inside').nextSibling); else { $('more').appendChild(e); e.hidden = false; } } else { var h = PK5.home[n]; h[0].insertBefore(e, h[1] && h[1].parentNode === h[0] ? h[1] : null); PK5.home[n] = null; if (n === 'kit') e.hidden = true; } });
    if (MODE !== 'phone') { [PK5.A, PK5.B].forEach(function (c) { if (c) c.hidden = true; }); cv.style.cssText = ''; }
  }
  function pocketX(c) { var v = VW[0], w = v.box[2] / v.home[2], a = v.cover; return Math.max(a[0] + w / 2, Math.min(a[2] - w / 2, c)); }
  function pocketPan(c) { if (MKEY === 'm') return; var v = VW[0]; PK5.x = pocketX(c); v.home[0] = PK5.x - v.box[2] / v.home[2] / 2; if (!act && v.a >= 1) v.V[0] = v.home[0]; needDraw = true; }
  function layoutPhone() {
    var root = document.documentElement, set = SET, st_ = $('stage'); vh = pocketH(); fs = vw >= 600 ? 20 : 17; PK5.h1 = vh; PK5.h2 = Math.max(430, Math.round(Math.min(vh - 118, vw * (vw >= 600 ? 1.12 : 1.8)))); flow(['read', 'kit']); root.classList.toggle('pad', vw >= 600); DPR = params.has('dpr') ? +params.get('dpr') : Math.min(window.devicePixelRatio || 1, 3); VHC = Math.max(PK5.h1, PK5.h2);
    st_.style.height = (PK5.h1 + PK5.h2) + 'px'; st_.style.setProperty('--h1', PK5.h1 + 'px'); st_.style.setProperty('--h2', PK5.h2 + 'px'); cv.width = Math.round(vw * DPR); cv.height = Math.round(VHC * DPR); cv.style.cssText = 'opacity:0;height:' + (PK5.h1 + PK5.h2) + 'px;z-index:1';
    [['A', 0, PK5.h1], ['B', PK5.h1, PK5.h2]].forEach(function (q) { var c = PK5[q[0]]; if (!c) { c = PK5[q[0]] = document.createElement('canvas'); c.className = 'view'; st_.insertBefore(c, st_.firstChild); c.x = c.getContext('2d', { alpha: false }); } c.hidden = false; c.width = cv.width; c.height = Math.round(q[2] * DPR); c.style.cssText = 'top:' + q[1] + 'px;height:' + q[2] + 'px'; });
    document.querySelector('h1').textContent = nb(tx('headline')); document.querySelector('h1').style.maxWidth = ''; ['info', 'play', 'scale', 'langBtn', 'say', 'kitBtn'].forEach(function (n) { $(n).style.cssText = ''; }); $('rail').style.marginLeft = ''; buildScale(true); $('langBtn').textContent = LANG.toUpperCase(); root.classList.add('langsmall'); SIGN.on = false; shadeL(0, 0);
    [].forEach.call($('langs').children, function (b) { b.style.cssText = ''; }); $('langs').style.cssText = 'left:0;top:0;width:100%;height:' + PK5.h1 + 'px';
    if (!set) return; var s2 = Math.max(vw / 1040, PK5.h2 / 1590, Math.min(vw / 700, PK5.h2 / 1185)); CAMR = C.cams.cam_b;
    if (sets[MKEY]) useSet(MKEY); mainView(); setView(1, [0, PK5.h1, vw, PK5.h2], [2393, 0, 3456, 1600], s2, [2795 - vw / s2 / 2, 868 - PK5.h2 / s2 / 2]); if (MKEY === 'b') PK5.x = pocketX(PK5.x);
    mPlace(); mTip(); placeHots(); placeChips(); if (act) { target(act); placeNode(); } needDraw = true;
  }
  // камера сама идёт к тому горшку, который сейчас поливают; палец важнее
  function pocketFollow(dt, now) {
    if (MODE !== 'phone' || MKEY === 'm' || act || !VW[0]) return false; if (drag && drag.t === 'pan') return true;
    if (Math.abs(PK5.vx) > 8) { pocketPan(PK5.x + PK5.vx * dt); PK5.vx *= Math.exp(-dt * 4.5); return true; }
    if (now - PK5.seen < 14000 && PK5.seen) return false; var to = pocketX(POUR ? [1530, 1130, 720][POUR.pot] : 1560), d = to - PK5.x; if (Math.abs(d) < .6) return false;
    if (reduced || still) { pocketPan(to); return true; } PK5.sp = Math.min((PK5.sp || 0) + dt * 700, 620, Math.abs(d) * 1.9 + 6); pocketPan(PK5.x + Math.sign(d) * Math.min(Math.abs(d), PK5.sp * dt)); return true;
  }
  function pocketDraw(now, dt) {
    var y = scrollY, h = innerHeight, a = y < PK5.h1 - 1, b = y + h > PK5.h1 + 1 && y < PK5.h1 + PK5.h2, split = IFN[act]; if (still) a = b = true;
    if (a) { RO = [0, 0]; ONLY = split ? 0 : 1; draw(now); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); lensDraw(SET, dt); PK5.A.x.drawImage(cv, 0, 0, PK5.A.width, PK5.A.height, 0, 0, PK5.A.width, PK5.A.height); }
    if ((b || PK5.warm) && !split && sets.d) { RO = [0, PK5.h1]; ONLY = 2; useSet('d'); draw(now); useSet(MKEY); PK5.B.x.drawImage(cv, 0, 0, PK5.B.width, PK5.B.height, 0, 0, PK5.B.width, PK5.B.height); } ONLY = 0; RO = [0, 0];
  }
  function strip() { return $('node').hidden ? 0 : $('node').offsetHeight; }
  function pocketNode() { var el = $('node'); el.style.cssText = 'left:0;width:100%;top:auto;bottom:' + PK5.h2 + 'px'; fitHead(el); }
  function pocketFit(v, f, top, bot, cx, zmax) {      // прямоугольник картинки f ложится между верхом и полосой с подписью
    var W = v.box[2], H = v.box[3] - top - bot, s = Math.max(v.home[2] * .9, Math.min((W - 16) / (f[2] - f[0]), H / (f[3] - f[1]), v.home[2] * (zmax || 6))), c = v.cover, x = (f[0] + f[2]) / 2 - W / s / 2, y = (f[1] + f[3]) / 2 - (top + H / 2) / s; go(v, [Math.max(c[0], Math.min(c[2] - W / s, x)), Math.max(c[1] - top / s, Math.min(c[3] + bot / s - v.box[3] / s, y)), s]);
  }
  function pocketTarget(n) {
    placeNode(); var v = VW[0], u = VW[1], q = strip();
    if (IFN[n]) {
      var top = Math.round((PK5.h1 - q) * .56), mid = PK5.h1 - q - top; v.box = [0, 0, vw, top]; u.box = [0, top, vw, mid]; var W = SET.size[0], f = n === 'empty' ? focus('tank') : (function () { var c = proj(SET.cam, trayPt(IFS.wet)), d = W * .075; return [c[0] - d, c[1] - d * .8, c[0] + d, c[1] + d * .5]; })(); pocketFit(v, f, 6, 6, 0, 3); v.V = v.to.slice(); v.a = 1;
      var S = DEV.m.screen, m = [0, 1, 2].map(function (i) { return S.reduce(function (a, p) { return a + p[i]; }, 0) / S.length; }), X = S.map(function (p) { return devPt(p)[0]; }), wpx = Math.max.apply(0, X) - Math.min.apply(0, X), p = devPt(m), z = Math.min(vw * .66 / wpx, mid * .8 / (wpx * .55)); u.V = u.to = u.from = [p[0] - vw / z / 2, p[1] - mid / z / 2, z]; u.a = 1; return;
    }
    if (NODES[n].view === 0) pocketFit(v, focus(n), 52, q + 26, 0);
  }
  function pocketClose() { if (MODE !== 'phone' || !VW[0]) return; VW[1].box = [0, PK5.h1, vw, PK5.h2]; ungateB(); VW[0].box = [0, 0, vw, PK5.h1]; VW.forEach(function (v) { v.V = v.home.slice(); v.a = 1; }); }
  // подпись отметки на шкале видна только пока до неё есть дело
  function scaleLive() { if (MODE !== 'phone' && !FLAT) return; [].forEach.call($('rail').querySelectorAll('em'), function (e) { var d = T0 - parseFloat(e.style.left) * 14.4; e.classList.toggle('live', d > -8 && d < 24); }); }
  (function () { var d = document.createElement('div'); d.id = 'inside'; [['device_open_label', openDevice], ['pumps_open_label', openUnit]].forEach(function (q) { var b = document.createElement('button'); b.type = 'button'; b.className = 'cap'; b.textContent = tx(q[0]); b.addEventListener('click', q[1]); d.appendChild(b); }); $('more').insertBefore(d, $('more').firstChild); })();

  /* ================= v5: первый экран телефона и планшета стоя - свой вертикальный кадр (набор m) ================= */
  // m: сцена первого экрана; d: стена с прибором второго экрана (один слой широкого набора); b: весь широкий набор, нужен только разрезу горшка и "что будет, если"
  var DT = 'wb', MKEY = 'm', MAINT = 0, BN = { pot: 1, leak: 1, empty: 1 }, MT = { n: null, k: 0, wait: null };
  function useSet(k) { SET = SETM = sets[k]; TAG = SET.tag; }
  function modeKey() { return MODE === 'phone' ? MKEY : 'b'; }
  function mainTag() { return vw >= 600 ? 'v5t' : 'v5m'; }
  function mPt(g, p) { var q = SET.groups[g], a = q[2] * Math.PI / 180, x = p[0] - q[0][0], y = p[1] - q[0][1]; return [q[1][0] + x * Math.cos(a) - y * Math.sin(a), q[1][1] + x * Math.sin(a) + y * Math.cos(a), p[2] + q[3]]; }
  var MDOT = { dev: [.262, -2.512, 1.452], pumps: [-.035, -.870, .512], tank: [-.115, -1.292, .200], pepper: [-.240, .735, .900], bonsai: [-.185, -.045, .480], orchid: [-.374, -.985, .580] };
  // где что лежит на экране 390 x 844; весь важный рисунок занимает x 0..390, y 108..712
  function mainView() {
    if (MKEY !== 'm') { var cover = [130, 28, 2376, 1580], s0 = Math.max(PK5.h1 / 1552, vw / 2240); setView(0, [0, 0, vw, PK5.h1], cover, s0, [PK5.x - vw / s0 / 2, 28]); return; }
    var c = SET.crop, pad = vw >= 600, T = pad ? 128 : Math.min(108, vh * .135), B = pad ? 132 : 116, W = (c[2] - c[0]) / 3, H = (c[3] - c[1]) / 3, h = vh - T - B, s = Math.max(Math.min(vw / 386, h / 604), vh / H, vw / W), top = T + Math.max(0, h - 604 * s) / 2;
    if (604 * s > h) top = T - (604 * s - h) * .45; setView(0, [0, 0, vw, vh], c, s / 3, [(195 + 125) * 3 - vw / s * 1.5, (108 + 18) * 3 - top / s * 3]);
  }
  function swapSet(k) { if (MKEY === k) return; MKEY = k; useSet(k); MT.n = null; if (PK5.A) { var c = PK5.A; c.classList.remove('swap'); void c.offsetWidth; c.classList.add('swap'); } mainView(); mPlace(); mTip(); needDraw = true; }
  // широкий набор приходит только по нажатию; пока его нет, на экране остаётся кадр дня
  function bReady() { var keep_ = [SET, SETM, TAG]; return getSet('b', DT).then(function () { var was = MKEY, w; useSet('b'); w = firstFrame(); SET = keep_[0]; SETM = keep_[1]; TAG = keep_[2]; if (was !== MKEY) useSet(MKEY); return w; }); }
  function gateB(fn, n) {
    if (MODE !== 'phone' || MKEY === 'b' || !BN[n]) return false; if (MT.wait) return true; MT.wait = n; document.documentElement.classList.add('waitb');
    bReady().then(function () { MT.wait = null; document.documentElement.classList.remove('waitb'); if (MODE !== 'phone') return; swapSet('b'); fn(); }, function () { MT.wait = null; document.documentElement.classList.remove('waitb'); }); return true;
  }
  function ungateB() { if (MODE === 'phone' && MKEY === 'b') { k = kT = 0; last = null; swapSet('m'); } }
  /* ---------- точки и подсказка на пустой стене ---------- */
  var MH = null, MP = null;
  (function () {
    MH = document.createElement('div'); MH.id = 'mhot'; Object.keys(MDOT).forEach(function (n) { var b = document.createElement('button'); b.type = 'button'; b.dataset.n = n; b.innerHTML = '<i></i>'; b.setAttribute('aria-label', mName(n)); b.addEventListener('click', function (e) { e.stopPropagation(); stopTour(); MT.n = MT.n === n ? null : n; if (MT.n === 'tank') loadReveal('tank'); if (n === 'dev') warm('dev'); if (n === 'pumps') warm('unit'); mTip(); needDraw = true; }); MH.appendChild(b); });
    MP = document.createElement('div'); MP.id = 'mtip'; MP.hidden = true; $('stage').appendChild(MH); $('stage').appendChild(MP);
  })();
  function mName(n) { var i = ['pepper', 'bonsai', 'orchid'].indexOf(n); return i >= 0 ? tx('plant_' + n) : tx({ dev: 'dot_device', pumps: 'dot_pumps', tank: 'dot_tank' }[n]); }
  function mPlace() {
    var on = MODE === 'phone' && MKEY === 'm' && SET && SET.key === 'm' && VW[0]; MH.hidden = !on; if (!on) { MP.hidden = true; return; }
    [].forEach.call(MH.children, function (b) { var q = inView({ box: VW[0].box, V: VW[0].home }, proj(SET.cam, MDOT[b.dataset.n])); b.style.left = q[0] + 'px'; b.style.top = q[1] + 'px'; });
    var a = inView({ box: VW[0].box, V: VW[0].home }, proj(SET.cam, [.093, -2.465, 1.19])), r = inView({ box: VW[0].box, V: VW[0].home }, proj(SET.cam, [.295, -2.465, 1.19])); MP.style.left = a[0] + 'px'; MP.style.top = a[1] + 'px'; MP.style.width = Math.max(118, Math.min(vw - 10, r[0]) - a[0]) + 'px';
  }
  function mRow(a, b) { return '<div><span>' + a + '</span><b' + (/\d/.test(b) ? '' : ' class="w"') + '>' + b + '</b></div>'; }
  function mTip() {
    var n = MKEY === 'm' ? MT.n : null, s, h, i, go_; [].forEach.call(MH.children, function (b) { b.classList.toggle('on', b.dataset.n === n); b.setAttribute('aria-expanded', b.dataset.n === n); }); var low = MODE === 'phone' && MKEY === 'm' && st().low; MH.classList.toggle('low', !!low); if (low && !n) n = 'low'; if (!n) { MP.hidden = true; MP._h = ''; return; }
    s = st(); i = ['pepper', 'bonsai', 'orchid'].indexOf(n); h = '<h3>' + nb(n === 'low' ? tx('tank_low_short') : mName(n)) + '</h3>';
    if (i >= 0) { var p = s.pots[i]; h += mRow(TX.h[0], p.upper) + mRow(TX.h[1], p.lower) + mRow(TX.h[2], p.wet ? TX.wet : TX.dry); if (i === 0) go_ = ['pot', tx('dot_soil')]; }
    if (n === 'tank' || n === 'low') h += mRow(tx('tank_water'), litres(s.mass)); if (n === 'dev') go_ = ['dev', tx('device_open_label')]; if (n === 'pumps') { h += mRow('', $('facts').children[0].children[1].textContent); go_ = ['pumps', tx('pumps_open_label')]; }
    if (go_) h += '<button type="button" class="cap" data-go="' + go_[0] + '">' + nb(go_[1]) + '</button>'; if (MP._h === h) return; MP._h = h; MP.innerHTML = h; MP.hidden = false; var g = MP.querySelector('button'); if (g) g.addEventListener('click', function () { var w = g.dataset.go; if (w === 'dev') openDevice(); else if (w === 'pumps') openUnit(); else openNode('pot', true); });
  }
  // касание самого предмета работает так же, как касание точки
  function mHit(x, y) { if (MODE !== 'phone' || MKEY !== 'm' || y > PK5.h1) return null; var best = null, bd = 1e9; [].forEach.call(MH.children, function (b) { var n = b.dataset.n, r = { dev: 62, tank: 58, pumps: 34, orchid: 48, pepper: 52, bonsai: 44 }[n] * VW[0].home[2] * 3, d = Math.hypot(x - parseFloat(b.style.left), y - parseFloat(b.style.top)); if (d < r && d / r < bd) { bd = d / r; best = b; } }); return best; }
  /* ---------- прибор и бак в этом кадре ---------- */
  function mLight() { return script('v5_mlight').then(function () { var q = []; DEV.mm = A['dm/m']; DEV.ml = {}; ['fill', 'dev', 'win', 'lamp'].forEach(function (n) { ['b', 'w'].forEach(function (c) { q.push(raw('dm/' + n + '_' + c).then(function (t) { DEV.ml[n + c] = t.t; })); }); }); return Promise.all(q); }); }
  function mMat() { var g = SET.groups.device, d = [g[1][0] - g[0][0], g[1][1] - g[0][1], g[3]]; return DEV.m.m.map(function (r, i) { return i > 2 ? r : [r[0], r[1], r[2], r[3] + d[i]]; }); }
  function mExtra(v, set, now) {
    var to = MT.n === 'tank' ? 1 : 0, dt = Math.min(.1, (now - (MT.t || now)) / 1000); MT.t = now; MT.k = still || reduced ? to : to > MT.k ? Math.min(1, MT.k + dt * 3) : Math.max(0, MT.k - dt * 3); var x = MT.k > 0 && rv('tank'); if (x) drawTank(v, x, still ? 3 : Math.floor(now / 1000 * 13) % 12, MT.k, LT.g.tank);
  }
  function mBusy() { return MODE === 'phone' && (MT.k > 0 || MT.n === 'tank'); }

  /* ---------- запуск ---------- */
  function start() {
    layout(); var wide = wideSet(), px_ = vw * Math.min(window.devicePixelRatio || 1, vw < 1600 ? 2 : 1.5), big = wide && ((MODE === 'phone' ? (navigator.deviceMemory || 8) >= 4 : px_ > 1960) || params.has('big')) && !params.has('small'), mode = wide; if (params.has('t')) T0 = clampT(+params.get('t')); else if (!ready && !still && !reduced) T0 = 392; BGC = VW.bg || (MODE === 'phone' ? 'cam_dev_p' : 'cam_dev_t');
    DT = big ? 'wb' : 'ws'; if (MODE === 'phone') MKEY = 'm'; return Promise.all([MODE === 'phone' ? loadSet('m', mainTag()) : loadSet('b', DT), DEV || loadDevice()]).then(function (r) { return MODE === 'phone' ? Promise.all([getSet('d', 'wd'), DEV.ml || mLight()]).then(function () { useSet('m'); return r; }) : r; }).then(function (r) {
      if (r[0].key !== (MODE === 'phone' ? 'm' : 'b')) return start(); TAB = A['day/table']; TINTS = A['day/tint']; nightTable(); GLASS = A['day/glass']; SET = r[0]; layout(); setDay(DAYN); LT = lightAt(T0); return firstFrame();
    }).then(function () {
      if (ready || !SET) return; ready = true; layout(); setColor(+(params.get('c') || col), true); words(true);
      if (params.has('pane')) params.get('pane').split(',').forEach(function (s) { var a = s.split(':'); PAN[+a[0]].t = PAN[+a[0]].o = limit(PAN[+a[0]], +a[1]); });
      if (params.has('page')) for (var i = 0; i < +params.get('page'); i++) rotate(1); if (params.has('ry')) rot.ty = rot.y = +params.get('ry'); if (params.has('eye')) { eyeT = params.get('eye').split(',').map(Number); EYE = eyeT.slice(); }
      if (params.has('node')) { var n = params.get('node'); loadReveal(n).then(function () { if (n === 'pot') return loadReveal('pumps'); }).then(function () { openNode(n, true); if (still) k = 1; needDraw = true; }); }
      xload('fruit'); if (params.has('if')) { var fn = params.get('if'); Promise.all([xload('spill'), loadReveal('pumps'), loadReveal('tank'), fn === 'empty' ? loadReveal('empty') : 0]).then(function () { ifShow(fn); if (still) k = 1; }); } if (params.has('calc')) calc(true);
      $('load').className = 'off'; if (still) $('load').hidden = true; needDraw = true; window.LIVE_STATE.set = SET.key; window.LIVE_STATE.at = Math.round(performance.now()); if (!still && !params.has('stop') && !reduced && !act) play(true); else playUi(); later();
    });
  }
  window.LIVE_STATE = { open: openNode, close: closeNode, color: setColor, get act() { return act; }, get frames() { return frameN; }, get pages() { return ui.pages.slice(); }, get col() { return col; }, get panes() { return PAN.map(function (p) { return p.o; }); }, get rot() { return [rot.x, rot.y]; }, get eye() { return EYE.slice(); }, get ready() { return ready && (!still || !busy && XP[SET.key] && XP[SET.key].fruit && BUGS.every(function (b) { return !b.w8 || b.t || b.bad; })); }, get T() { return T0; }, get day() { return DAYN; }, setDay: function (n) { setDay(n); words(true); needDraw = true; }, get playing() { return playing; }, get mem() { return Math.round(memPx * 4 * 1.33 / 1048576); }, seek: function (v) { seek(v); }, play: play, get busy() { return busy; }, device: openDevice, openAt: function (u, f) { OPEN.set(u, f); }, OPEN: OPEN, UNIT: UNIT, pan: pocketPan, unit: openUnit, light: function () { return LT; }, views: VW, bugs: BUGS, lens: lens, show: ifShow, bugXY: function (n) { var b = BUGS.filter(function (q) { return q.n === n; })[0]; if (!b || !b.on || !b.t) return null; var a = bugAt(b, b.s), r = bugRect(SET, b, a), c = inView(VW[0], [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]); return [c[0], c[1], (r[2] - r[0]) * VW[0].V[2], b.s, a.c, b.al]; }, force: function () { needDraw = true; } };
  var rs = 0; addEventListener('resize', function () { if (MODE === 'phone' && innerWidth === vw && pocketH() === vh || MODE === 'tablet' && innerWidth === vw && Math.max(560, ($('svh').offsetHeight || innerHeight) - 46) === vh) return; var was = MODE; if (act) closeNode(); layout(); if (SET && modeKey() !== SET.key) ready = false; clearTimeout(rs); rs = setTimeout(function () { if (!SET || modeKey() !== SET.key || MODE === 'phone' && MKEY === 'm' && SET.tag !== mainTag()) { ready = false; if (act) closeNode(); start(); } }, 120); });
  start(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout); requestAnimationFrame(tick);
  document.addEventListener('visibilitychange', function () { needDraw = true; });
})();
