/**
 * Web menu preview popup (store product pages).
 *
 * Any link with data-kwm-open="/zombie_web_menus/<menu>.html" opens that clickable menu preview in a centred window on
 * top of the page (not full screen): the 800 x 580 menu at its real size, scaled down to fit smaller screens.
 * Closes with ×, Esc or a click outside. Without JavaScript the link simply opens the menu page.
 * Optional data-kwm-title names the window.
 */
(function () {
  "use strict";
  if (window.__zombieWebMenu) return;
  window.__zombieWebMenu = true;

  var W = 800, H = 580; // the menu's own size (zombie_web_menus/*.html .app)
  var box = null, opener = null;

  var CSS =
    ".kwm-link{display:inline-flex;align-items:center;gap:7px;margin:2px 0 6px;font-size:13.5px;font-weight:600;color:#6aa2ff;text-decoration:none;cursor:pointer}" +
    ".kwm-link:hover,.kwm-link:focus-visible{color:#fff;text-decoration:none}" +
    ".kwm-link .kwm-arrow{font-size:11px;transition:transform .15s}" +
    ".kwm-link:hover .kwm-arrow{transform:translateX(3px)}" +
    ".kwm{position:fixed;inset:0;z-index:5200;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(8,10,14,.78);opacity:0;transition:opacity .18s}" +
    ".kwm.is-open{opacity:1}" +
    ".kwm-card{position:relative;background:#14171d;border:1px solid rgba(255,255,255,.08);border-radius:14px;box-shadow:0 30px 80px rgba(0,0,0,.6);padding:14px 16px 16px;max-width:100%}" +
    ".kwm-head{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:0 2px 12px}" +
    ".kwm-title{color:#fff;font:700 15px/1.3 Inter,system-ui,sans-serif}" +
    ".kwm-sub{display:block;color:#8b919b;font:400 12.5px/1.4 Inter,system-ui,sans-serif;margin-top:2px}" +
    ".kwm-close{flex:0 0 auto;width:34px;height:34px;border:0;border-radius:8px;background:rgba(255,255,255,.06);color:#fff;font-size:22px;line-height:34px;cursor:pointer;padding:0}" +
    ".kwm-close:hover,.kwm-close:focus-visible{background:#8B48B5}" +
    ".kwm-frame{position:relative;overflow:hidden;border-radius:10px}" +
    ".kwm-frame iframe{position:absolute;left:0;top:0;width:" + W + "px;height:" + H + "px;border:0;transform-origin:0 0;background:transparent}";

  function addStyle() {
    if (document.getElementById("kwm-style")) return;
    var s = document.createElement("style");
    s.id = "kwm-style";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  // Real size when it fits, smaller on small screens.
  function fit() {
    if (!box) return;
    var frame = box.querySelector(".kwm-frame"), iframe = frame.querySelector("iframe");
    var maxW = window.innerWidth - 40 - 32, maxH = window.innerHeight - 40 - 30 - 62;
    var scale = Math.min(1, maxW / W, maxH / H);
    scale = Math.max(scale, 0.3);
    frame.style.width = Math.round(W * scale) + "px";
    frame.style.height = Math.round(H * scale) + "px";
    iframe.style.transform = "scale(" + scale + ")";
  }

  function close() {
    if (!box) return;
    var b = box;
    box = null;
    b.classList.remove("is-open");
    document.documentElement.style.overflow = "";
    window.removeEventListener("resize", fit);
    setTimeout(function () { b.remove(); }, 180);
    if (opener) { try { opener.focus({ preventScroll: true }); } catch (e) {} }
  }

  function open(src, title) {
    if (!/^\/zombie_web_menus\/[a-z0-9-]+\.html$/.test(src)) return false; // only our own menu previews
    addStyle();
    close();
    box = document.createElement("div");
    box.className = "kwm";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", title);
    box.innerHTML =
      '<div class="kwm-card">' +
        '<div class="kwm-head"><div><span class="kwm-title"></span>' +
          '<span class="kwm-sub">Click around: every tab and setting works like in the real menu.</span></div>' +
          '<button type="button" class="kwm-close" aria-label="Close">&times;</button></div>' +
        '<div class="kwm-frame"><iframe loading="eager"></iframe></div>' +
      "</div>";
    box.querySelector(".kwm-title").textContent = title;
    var iframe = box.querySelector("iframe");
    iframe.title = title;
    iframe.src = src;
    box.querySelector(".kwm-card").addEventListener("click", function (e) { e.stopPropagation(); });
    box.addEventListener("click", close);
    box.querySelector(".kwm-close").addEventListener("click", close);
    document.body.appendChild(box);
    document.documentElement.style.overflow = "hidden";
    fit();
    window.addEventListener("resize", fit);
    void box.offsetWidth;
    box.classList.add("is-open");
    box.querySelector(".kwm-close").focus();
    return true;
  }

  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("[data-kwm-open]") : null;
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button > 0) return; // new tab / window still works
    if (open(a.getAttribute("data-kwm-open"), a.getAttribute("data-kwm-title") || "Menu preview")) {
      e.preventDefault();
      opener = a;
    }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && box) close(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addStyle);
  else addStyle();
})();
