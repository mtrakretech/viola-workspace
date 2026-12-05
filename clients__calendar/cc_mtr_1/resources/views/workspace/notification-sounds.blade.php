<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="csrf-token" content="{{ csrf_token() }}">
<title>Notification sounds · Viola Workspace</title>
<style>
  :root { --bg:#0b0b0b; --card:#151515; --line:#262626; --cream:#f4e9be; --muted:#9a9384; --danger:#e5484d; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:#ece6d3; font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif; }
  .wrap { max-width:760px; margin:0 auto; padding:28px 18px 80px; }
  h1 { font-size:24px; margin:0 0 4px; color:var(--cream); letter-spacing:.2px; }
  .sub { color:var(--muted); margin:0 0 24px; }
  .card { background:var(--card); border:1px solid var(--line); border-radius:18px; padding:18px; margin-bottom:16px; }
  .card h2 { font-size:16px; margin:0 0 12px; color:var(--cream); }
  label.field { display:block; font-size:13px; color:var(--muted); margin:10px 0 6px; }
  input[type=text] { width:100%; background:#0f0f0f; border:1px solid var(--line); color:#fff; border-radius:12px; padding:11px 12px; font:inherit; }
  .drop { border:1.5px dashed #3a3a3a; border-radius:14px; padding:20px; text-align:center; color:var(--muted); cursor:pointer; }
  .drop.has { border-color:var(--cream); color:var(--cream); }
  button { font:inherit; border:0; border-radius:12px; padding:10px 14px; cursor:pointer; }
  .primary { background:var(--cream); color:#0b0b0b; font-weight:650; }
  .ghost { background:#1f1f1f; color:#ece6d3; border:1px solid var(--line); }
  .danger { background:transparent; color:var(--danger); border:1px solid #3a1f20; }
  button:disabled { opacity:.45; cursor:default; }
  .row { display:flex; align-items:center; gap:12px; padding:12px 0; border-top:1px solid var(--line); }
  .row:first-child { border-top:0; }
  .row .meta { flex:1; min-width:0; }
  .row .name { font-weight:600; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .row .info { font-size:12.5px; color:var(--muted); }
  .badge { display:inline-block; font-size:11.5px; font-weight:700; color:#0b0b0b; background:var(--cream); border-radius:999px; padding:2px 9px; margin-left:8px; vertical-align:2px; }
  .actions { display:flex; gap:8px; flex-wrap:wrap; justify-content:flex-end; }
  .play { width:40px; height:40px; border-radius:50%; background:#222; color:var(--cream); display:grid; place-items:center; padding:0; flex:none; }
  .note { font-size:13px; color:var(--muted); }
  .toast { position:fixed; left:50%; bottom:24px; transform:translateX(-50%); background:var(--cream); color:#0b0b0b; padding:11px 16px; border-radius:12px; font-weight:600; box-shadow:0 8px 28px rgba(0,0,0,.5); display:none; max-width:90vw; text-align:center; z-index:9; }
  .toast.err { background:var(--danger); color:#fff; }
  .steps { margin:8px 0 0; padding-left:18px; color:var(--muted); font-size:13px; }
  @media (max-width:560px) { .row { flex-wrap:wrap; } .actions { width:100%; justify-content:flex-start; } }
</style>
</head>
<body>
<div class="wrap">
  <h1>Notification sounds</h1>
  <p class="sub">The sound the Viola iPhone and Android apps play for Workspace alerts.</p>

  <div class="card">
    <h2>Upload a sound</h2>
    <div class="drop" id="drop">Tap to choose an audio file (MP3, WAV, M4A…) — up to 29 seconds</div>
    <input type="file" id="file" accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg" hidden>
    <label class="field" for="name">Name</label>
    <input type="text" id="name" maxlength="80" placeholder="e.g. Plonk">
    <div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap">
      <button class="ghost" id="preview" disabled>▶ Preview</button>
      <button class="primary" id="upload" disabled>Upload</button>
    </div>
    <p class="note" id="convInfo"></p>
  </div>

  <div class="card">
    <h2>Your sounds</h2>
    <div id="list"><p class="note">Loading…</p></div>
  </div>

  <div class="card">
    <h2>How it reaches the phones</h2>
    <ol class="steps">
      <li>Set a sound as <b>Active</b>.</li>
      <li>Open the Viola app on each phone once (it downloads the active sound in the background).</li>
      <li>Tap <b>Test</b> here — every phone/browser where you enabled alerts gets a test alert with that sound.</li>
    </ol>
    <p class="note" style="margin-top:10px">Phones that haven't opened the app since the change play the built-in sound until they do. Android needs Viola 1.0.6 or newer; iPhone works from build 19.</p>
  </div>
</div>
<div class="toast" id="toast"></div>

<script>
(function () {
  var BASE = location.origin + location.pathname.replace(/\/+$/, '');   // this page's own address, incl. /clients-calendar
  var CSRF = document.querySelector('meta[name=csrf-token]').content;
  var $ = function (id) { return document.getElementById(id); };
  var wav = null, audio = new Audio();

  function toast(msg, err) {
    var t = $('toast'); t.textContent = msg; t.className = 'toast' + (err ? ' err' : ''); t.style.display = 'block';
    clearTimeout(t._h); t._h = setTimeout(function () { t.style.display = 'none'; }, 3200);
  }
  function api(path, opts) {
    opts = opts || {}; opts.credentials = 'same-origin';
    opts.headers = Object.assign({ 'X-CSRF-TOKEN': CSRF, 'Accept': 'application/json' }, opts.headers || {});
    return fetch(BASE + path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j.message || ('Error ' + r.status)); return j;
      });
    });
  }
  function secs(ms) { return (ms / 1000).toFixed(1) + ' s'; }
  function kb(b) { return Math.round(b / 1024) + ' KB'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---- Convert any audio the browser can decode into 16-bit mono 44.1 kHz WAV (iPhone + Android compatible) ----
  function toWav(file) {
    return file.arrayBuffer().then(function (buf) {
      var Ctx = window.AudioContext || window.webkitAudioContext, ctx = new Ctx();
      return new Promise(function (res, rej) { ctx.decodeAudioData(buf, res, rej); }).then(function (decoded) {
        if (ctx.close) ctx.close();
        var rate = 44100, dur = Math.min(decoded.duration, 29);
        var off = new OfflineAudioContext(1, Math.ceil(dur * rate), rate);
        var src = off.createBufferSource(); src.buffer = decoded; src.connect(off.destination); src.start(0);
        return off.startRendering().then(function (out) {
          var d = out.getChannelData(0), peak = 0;
          for (var i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
          var gain = peak > 0 && peak < 0.89 ? 0.89 / peak : 1;      // gentle normalise so quiet files stay audible
          var bytes = new ArrayBuffer(44 + d.length * 2), v = new DataView(bytes);
          function str(o, s) { for (var k = 0; k < s.length; k++) v.setUint8(o + k, s.charCodeAt(k)); }
          str(0, 'RIFF'); v.setUint32(4, 36 + d.length * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
          v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
          v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, d.length * 2, true);
          for (var j = 0; j < d.length; j++) { var x = Math.max(-1, Math.min(1, d[j] * gain)); v.setInt16(44 + j * 2, x < 0 ? x * 0x8000 : x * 0x7FFF, true); }
          return { blob: new Blob([bytes], { type: 'audio/wav' }), seconds: dur, trimmed: decoded.duration > 29 };
        });
      });
    });
  }

  $('drop').onclick = function () { $('file').click(); };
  $('file').onchange = function () {
    var f = this.files[0]; if (!f) return;
    $('drop').textContent = 'Converting ' + f.name + '…'; $('drop').classList.add('has');
    if (!$('name').value) $('name').value = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 80);
    toWav(f).then(function (r) {
      wav = r; $('drop').textContent = f.name + ' ✓';
      $('convInfo').textContent = 'Ready: ' + r.seconds.toFixed(1) + ' s WAV, ' + kb(r.blob.size) + (r.trimmed ? ' (trimmed to 29 s)' : '');
      $('preview').disabled = $('upload').disabled = false;
    }).catch(function () { wav = null; $('drop').textContent = 'This file could not be read. Try an MP3 or WAV.'; toast('Could not read that audio file', true); });
  };
  $('preview').onclick = function () { if (wav) { audio.src = URL.createObjectURL(wav.blob); audio.play(); } };
  $('upload').onclick = function () {
    if (!wav) return;
    var fd = new FormData(); fd.append('name', $('name').value.trim() || 'Sound'); fd.append('sound', wav.blob, 'sound.wav');
    this.disabled = true;
    api('', { method: 'POST', body: fd }).then(function () {
      toast('Uploaded'); wav = null; $('file').value = ''; $('name').value = ''; $('convInfo').textContent = '';
      $('drop').textContent = 'Tap to choose an audio file (MP3, WAV, M4A…) — up to 29 seconds'; $('drop').classList.remove('has');
      $('preview').disabled = true; load();
    }).catch(function (e) { toast(e.message, true); $('upload').disabled = false; });
  };

  function row(s, isDefault) {
    var el = document.createElement('div'); el.className = 'row';
    el.innerHTML = '<button class="play" title="Play">▶</button>' +
      '<div class="meta"><div class="name">' + esc(s.name) + (s.active ? '<span class="badge">Active</span>' : '') + '</div>' +
      '<div class="info">' + (isDefault ? 'Built into the apps' : secs(s.durationMs) + ' · ' + kb(s.size)) + '</div></div>' +
      '<div class="actions">' + (s.active ? '' : '<button class="ghost act">Set active</button>') +
      '<button class="ghost test">Test on my devices</button>' + (isDefault ? '' : '<button class="danger del">Delete</button>') + '</div>';
    el.querySelector('.play').onclick = function () {
      if (isDefault) { toast('Default is the built-in m4 sound'); return; }
      audio.src = s.url; audio.play().catch(function () {});
    };
    var a = el.querySelector('.act'); if (a) a.onclick = function () {
      api('/' + (isDefault ? 0 : s.id) + '/activate', { method: 'POST' }).then(function () { toast(s.name + ' is now active'); load(); }).catch(function (e) { toast(e.message, true); });
    };
    el.querySelector('.test').onclick = function () {
      var b = this; b.disabled = true;
      api('/' + (isDefault ? 0 : s.id) + '/test', { method: 'POST' }).then(function (j) {
        toast('Sent to ' + j.sent + ' of ' + j.devices + ' device(s)');
      }).catch(function (e) { toast(e.message, true); }).finally(function () { b.disabled = false; });
    };
    var d = el.querySelector('.del'); if (d) d.onclick = function () {
      if (!confirm('Delete "' + s.name + '"?')) return;
      api('/' + s.id, { method: 'DELETE' }).then(function () { toast('Deleted'); load(); }).catch(function (e) { toast(e.message, true); });
    };
    return el;
  }
  function load() {
    api('/list').then(function (j) {
      var list = $('list'); list.innerHTML = '';
      var anyActive = j.sounds.some(function (s) { return s.active; });
      j.sounds.forEach(function (s) { list.appendChild(row(s, false)); });
      list.appendChild(row({ name: 'Default (m4)', active: !anyActive }, true));
    }).catch(function (e) { $('list').innerHTML = '<p class="note">' + esc(e.message) + '</p>'; });
  }
  load();
})();
</script>
</body>
</html>
