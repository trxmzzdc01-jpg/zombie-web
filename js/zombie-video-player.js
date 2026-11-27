/**
 * Video player for showcase videos on store product pages.
 *
 * Markup: <div class="kvp" data-kvp><video src="…" preload="metadata" playsinline></video></div>
 * - Paused until the visitor presses play (then it plays with sound; the visitor started it).
 * - Big play button in the middle, and a control bar: play / pause, a timeline to click or drag to any moment
 *   (with the time under the pointer), current time / length, mute, full screen.
 * - Click the video to play / pause. Keys while it has focus: Space or K play / pause, ← → 5 seconds, M mute,
 *   F full screen.
 * - Pauses when scrolled out of view and continues when it is back (only if it was playing).
 * - No right-click menu, no download, no picture-in-picture.
 */
(function () {
  "use strict";
  if (window.__zombieVideoPlayer) return;
  window.__zombieVideoPlayer = true;

  var ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>',
    vol: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h3l5-4v14l-5-4H4z"/><path class="kvp-wave" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>',
    mute: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h3l5-4v14l-5-4H4z"/><path class="kvp-wave" d="M16.5 9.5l5 5M21.5 9.5l-5 5"/></svg>',
    fs: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="kvp-line" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    fsExit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="kvp-line" d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>'
  };

  var CSS =
    ".kvp{position:relative;aspect-ratio:16/9;background:#000;border-radius:8px;overflow:hidden;line-height:0;outline:none;user-select:none;-webkit-user-select:none}" +
    ".kvp:focus-visible{box-shadow:0 0 0 2px #6aa2ff}" +
    ".kvp video{width:100%;height:100%;object-fit:cover;display:block;cursor:pointer}" +
    ".kvp:fullscreen,.kvp:-webkit-full-screen{border-radius:0;aspect-ratio:auto}" +
    ".kvp:fullscreen video{object-fit:contain}" +
    ".kvp:-webkit-full-screen video{object-fit:contain}" +
    ".kvp svg{width:20px;height:20px;fill:#fff}" +
    ".kvp .kvp-wave,.kvp .kvp-line{fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}" +
    // Big play button
    ".kvp-big{position:absolute;left:50%;top:50%;width:76px;height:76px;margin:-38px 0 0 -38px;border:0;border-radius:50%;" +
      "background:rgba(139, 72, 181,.92);box-shadow:0 10px 30px rgba(0,0,0,.45);cursor:pointer;display:flex;align-items:center;" +
      "justify-content:center;transition:transform .15s,opacity .15s;z-index:2;padding:0}" +
    ".kvp-big svg{width:32px;height:32px;margin-left:4px}" +
    ".kvp-big:hover{transform:scale(1.07)}" +
    ".kvp.is-playing .kvp-big{opacity:0;pointer-events:none}" +
    // Control bar
    ".kvp-bar{position:absolute;left:0;right:0;bottom:0;z-index:3;display:flex;align-items:center;gap:6px;padding:26px 12px 10px;" +
      "background:linear-gradient(to top,rgba(0,0,0,.78),rgba(0,0,0,0));transition:opacity .2s;line-height:1}" +
    ".kvp.is-playing.is-idle .kvp-bar{opacity:0}" +
    ".kvp.is-playing.is-idle{cursor:none}" +
    ".kvp.is-playing.is-idle video{cursor:none}" +
    ".kvp-btn{flex:0 0 auto;width:38px;height:38px;border:0;border-radius:6px;background:transparent;cursor:pointer;display:flex;" +
      "align-items:center;justify-content:center;padding:0;transition:background .15s}" +
    ".kvp-btn:hover,.kvp-btn:focus-visible{background:rgba(255,255,255,.14);outline:none}" +
    ".kvp-time{flex:0 0 auto;color:#fff;font:500 13px/1 Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums;padding:0 6px;white-space:nowrap}" +
    // Timeline
    ".kvp-track{position:relative;flex:1 1 auto;height:28px;display:flex;align-items:center;cursor:pointer;touch-action:none}" +
    ".kvp-rail{position:relative;width:100%;height:5px;border-radius:3px;background:rgba(255,255,255,.25);transition:height .12s}" +
    ".kvp-track:hover .kvp-rail,.kvp-track.is-drag .kvp-rail{height:7px}" +
    ".kvp-buf,.kvp-fill{position:absolute;left:0;top:0;bottom:0;border-radius:3px}" +
    ".kvp-buf{background:rgba(255,255,255,.35)}" +
    ".kvp-fill{background:#8B48B5}" +
    ".kvp-knob{position:absolute;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:#fff;" +
      "box-shadow:0 1px 4px rgba(0,0,0,.5);transform:scale(0);transition:transform .12s}" +
    ".kvp-track:hover .kvp-knob,.kvp-track.is-drag .kvp-knob,.kvp-track:focus-visible .kvp-knob{transform:scale(1)}" +
    ".kvp-track:focus-visible{outline:none}" +
    ".kvp-track:focus-visible .kvp-rail{box-shadow:0 0 0 2px #6aa2ff}" +
    ".kvp-tip{position:absolute;bottom:30px;padding:4px 7px;border-radius:5px;background:rgba(0,0,0,.85);color:#fff;" +
      "font:600 12px/1 Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums;transform:translateX(-50%);pointer-events:none;display:none;white-space:nowrap}" +
    ".kvp-track:hover .kvp-tip,.kvp-track.is-drag .kvp-tip{display:block}" +
    "@media (max-width:560px){.kvp-bar{gap:2px;padding:20px 6px 6px}.kvp-btn{width:34px;height:34px}.kvp-time{font-size:12px;padding:0 4px}.kvp-big{width:62px;height:62px;margin:-31px 0 0 -31px}}" +
    "@media (max-width:400px){.kvp-time .kvp-dur{display:none}}";

  function fmt(s) {
    s = Math.max(0, Math.floor(s || 0));
    var m = Math.floor(s / 60), sec = s % 60, h = Math.floor(m / 60);
    if (h) return h + ":" + String(m % 60).padStart(2, "0") + ":" + String(sec).padStart(2, "0");
    return m + ":" + String(sec).padStart(2, "0");
  }
  function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement; }

  function setup(root) {
    var v = root.querySelector("video");
    if (!v || root.__kvp) return;
    root.__kvp = true;
    v.removeAttribute("autoplay");
    v.removeAttribute("controls");
    v.loop = true;
    v.playsInline = true;
    v.disablePictureInPicture = true;
    v.setAttribute("controlsList", "nodownload noremoteplayback noplaybackrate");
    v.pause();
    root.tabIndex = 0;
    root.setAttribute("role", "region");
    root.setAttribute("aria-label", v.getAttribute("aria-label") || "Video");
    root.oncontextmenu = function () { return false; };

    root.insertAdjacentHTML("beforeend",
      '<button type="button" class="kvp-big" aria-label="Play">' + ICON.play + "</button>" +
      '<div class="kvp-bar">' +
        '<button type="button" class="kvp-btn" data-k="play" aria-label="Play">' + ICON.play + "</button>" +
        '<span class="kvp-time"><span class="kvp-cur">0:00</span><span class="kvp-dur"> / 0:00</span></span>' +
        '<div class="kvp-track" role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0" aria-valuetext="0:00">' +
          '<div class="kvp-rail"><div class="kvp-buf"></div><div class="kvp-fill"></div><div class="kvp-knob"></div></div>' +
          '<div class="kvp-tip">0:00</div>' +
        "</div>" +
        '<button type="button" class="kvp-btn" data-k="mute" aria-label="Mute">' + ICON.vol + "</button>" +
        '<button type="button" class="kvp-btn" data-k="fs" aria-label="Full screen">' + ICON.fs + "</button>" +
      "</div>");

    var big = root.querySelector(".kvp-big"), bar = root.querySelector(".kvp-bar");
    var playBtn = root.querySelector('[data-k="play"]'), muteBtn = root.querySelector('[data-k="mute"]'), fsBtn = root.querySelector('[data-k="fs"]');
    var cur = root.querySelector(".kvp-cur"), dur = root.querySelector(".kvp-dur");
    var track = root.querySelector(".kvp-track"), fill = root.querySelector(".kvp-fill"), buf = root.querySelector(".kvp-buf");
    var knob = root.querySelector(".kvp-knob"), tip = root.querySelector(".kvp-tip");
    var dragging = false, resumeWhenVisible = false, idleTimer = null;
    // data-kvp-cover="61": before the first play, show the frame at 61 s (the start of a video is often a dark
    // fade-in). The timeline still says 0:00 and play starts from the beginning.
    var cover = parseFloat(root.getAttribute("data-kvp-cover")), covered = false;
    function showCover() {
      if (!(cover > 0) || !v.paused || v.currentTime > 0.5 || covered) return;
      if (isFinite(v.duration) && cover >= v.duration) return;
      covered = true;
      v.currentTime = cover;
    }
    if (cover > 0) {
      if (v.readyState >= 1) showCover();
      else v.addEventListener("loadedmetadata", showCover, { once: true });
    }

    function toggle() {
      if (covered) { covered = false; v.currentTime = 0; }
      if (v.paused || v.ended) {
        var p = v.play();
        if (p && p.catch) p.catch(function () { v.muted = true; v.play().catch(function () {}); });
      } else {
        v.pause();
      }
    }
    function seekTo(t) {
      if (!isFinite(v.duration)) return;
      covered = false;
      v.currentTime = Math.max(0, Math.min(v.duration - 0.05, t));
      paint();
    }
    function paint() {
      var d = isFinite(v.duration) ? v.duration : 0, t = covered ? 0 : v.currentTime || 0, pct = d ? (t / d) * 100 : 0;
      fill.style.width = pct + "%";
      knob.style.left = pct + "%";
      cur.textContent = fmt(t);
      dur.textContent = " / " + fmt(d);
      track.setAttribute("aria-valuemax", String(Math.round(d)));
      track.setAttribute("aria-valuenow", String(Math.round(t)));
      track.setAttribute("aria-valuetext", fmt(t) + " of " + fmt(d));
      if (v.buffered && v.buffered.length && d) buf.style.width = (v.buffered.end(v.buffered.length - 1) / d) * 100 + "%";
    }
    function state() {
      var playing = !v.paused && !v.ended;
      root.classList.toggle("is-playing", playing);
      playBtn.innerHTML = playing ? ICON.pause : ICON.play;
      playBtn.setAttribute("aria-label", playing ? "Pause" : "Play");
      muteBtn.innerHTML = v.muted ? ICON.mute : ICON.vol;
      muteBtn.setAttribute("aria-label", v.muted ? "Unmute" : "Mute");
      var on = fsEl() === root;
      fsBtn.innerHTML = on ? ICON.fsExit : ICON.fs;
      fsBtn.setAttribute("aria-label", on ? "Exit full screen" : "Full screen");
      if (!playing) root.classList.remove("is-idle");
    }
    // The bar hides after 2.5 s without movement while playing.
    function wake() {
      root.classList.remove("is-idle");
      clearTimeout(idleTimer);
      idleTimer = setTimeout(function () { if (!dragging && !v.paused) root.classList.add("is-idle"); }, 2500);
    }

    // Timeline: click or drag (mouse and touch), time under the pointer, arrow keys.
    function timeAt(clientX) {
      var r = track.querySelector(".kvp-rail").getBoundingClientRect();
      var x = Math.max(0, Math.min(r.width, clientX - r.left));
      return { t: r.width ? (x / r.width) * (v.duration || 0) : 0, x: x };
    }
    track.addEventListener("pointermove", function (e) {
      if (!isFinite(v.duration)) return;
      var at = timeAt(e.clientX);
      tip.textContent = fmt(at.t);
      tip.style.left = at.x + "px";
      if (dragging) seekTo(at.t);
    });
    track.addEventListener("pointerdown", function (e) {
      if (!isFinite(v.duration)) return;
      e.preventDefault();
      dragging = true;
      track.classList.add("is-drag");
      try { track.setPointerCapture(e.pointerId); } catch (err) {}
      var at = timeAt(e.clientX);
      tip.textContent = fmt(at.t);
      tip.style.left = at.x + "px";
      seekTo(at.t);
    });
    function endDrag() { dragging = false; track.classList.remove("is-drag"); wake(); }
    track.addEventListener("pointerup", endDrag);
    track.addEventListener("pointercancel", endDrag);
    track.addEventListener("click", function (e) { e.stopPropagation(); });
    track.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault(); e.stopPropagation();
        seekTo(v.currentTime + (e.key === "ArrowLeft" ? -5 : 5));
      } else if (e.key === "Home") { e.preventDefault(); seekTo(0); }
      else if (e.key === "End") { e.preventDefault(); seekTo(v.duration); }
    });

    big.addEventListener("click", function (e) { e.stopPropagation(); toggle(); });
    playBtn.addEventListener("click", function (e) { e.stopPropagation(); toggle(); });
    muteBtn.addEventListener("click", function (e) { e.stopPropagation(); v.muted = !v.muted; });
    fsBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      if (fsEl()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
      if (root.requestFullscreen) root.requestFullscreen().catch(function () {});
      else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
      else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen(); // iPhone
    });
    bar.addEventListener("click", function (e) { e.stopPropagation(); });
    v.addEventListener("click", toggle);
    v.addEventListener("dblclick", function () { fsBtn.click(); });

    root.addEventListener("keydown", function (e) {
      if (e.target.closest(".kvp-btn")) { if (e.key === " " || e.key === "Enter") return; }
      var k = e.key.toLowerCase();
      if (k === " " || k === "k") { e.preventDefault(); toggle(); }
      else if (k === "arrowleft" || k === "arrowright") { if (e.target !== track) { e.preventDefault(); seekTo(v.currentTime + (k === "arrowleft" ? -5 : 5)); } }
      else if (k === "m") { v.muted = !v.muted; }
      else if (k === "f") { fsBtn.click(); }
      wake();
    });
    root.addEventListener("pointermove", wake);
    root.addEventListener("pointerleave", function () { if (!v.paused && !dragging) root.classList.add("is-idle"); });

    ["play", "pause", "ended", "volumechange"].forEach(function (ev) { v.addEventListener(ev, state); });
    v.addEventListener("play", wake);
    ["timeupdate", "loadedmetadata", "durationchange", "progress", "seeked"].forEach(function (ev) { v.addEventListener(ev, paint); });
    document.addEventListener("fullscreenchange", state);
    document.addEventListener("webkitfullscreenchange", state);

    // Pause off screen, continue when back (only when it was playing).
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (fsEl() === root) return;
          if (!en.isIntersecting && !v.paused) { resumeWhenVisible = true; v.pause(); }
          else if (en.isIntersecting && resumeWhenVisible) { resumeWhenVisible = false; v.play().catch(function () {}); }
        });
      }, { threshold: 0.25 }).observe(root);
    }
    state();
    paint();
  }

  function init() {
    if (!document.getElementById("kvp-style")) {
      var s = document.createElement("style");
      s.id = "kvp-style";
      s.textContent = CSS;
      document.head.appendChild(s);
    }
    Array.prototype.forEach.call(document.querySelectorAll("[data-kvp]"), setup);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
