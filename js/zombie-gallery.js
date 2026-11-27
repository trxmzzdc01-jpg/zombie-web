/**
 * Product media gallery on zombie.gg/store/product/* pages.
 *
 * - Clicking a small image below the main image shows it as the main image (it no longer opens the raw image file).
 * - Clicking the main image opens it large in a lightbox: X button, Esc, click outside to close, arrows (buttons and
 *   keyboard) to go through all images of the product.
 * - Pages whose main slot is a video (Web Radar) keep the video; their small images open in the lightbox directly.
 *
 * Our own code, so the gallery no longer depends on the old forum scripts loaded from another site.
 */
(function () {
  "use strict";
  if (window.__zombieGallery) return;
  window.__zombieGallery = true;

  // The same look as the site's original image viewer (the forum software's lightbox): the page dimmed with
  // rgba(26,29,36,.7), a dark box 40 px from every edge, the image as large as fits, a plain white "×" top right and
  // plain white arrows (shown when the product has more than one image).
  var CSS =
    ".kg-box{position:fixed;inset:0;z-index:5050;background:rgba(26,29,36,.7)}" +
    ".kg-box[hidden]{display:none}" +
    ".kg-frame{position:fixed;top:40px;right:40px;bottom:40px;left:40px;z-index:5100;background:rgba(20,20,20,.95);" +
    "border-radius:8px;box-shadow:0 5px 55px rgba(26,29,36,.4),0 7px 24px -12px rgba(26,29,36,.7)}" +
    ".kg-panel{position:absolute;top:0;right:0;bottom:0;left:0;margin:0 25px 0 35px;display:flex;align-items:center;justify-content:center}" +
    ".kg-img{display:block;max-width:100%;max-height:100%;object-fit:contain}" +
    ".kg-btn{position:absolute;z-index:5000;padding:0;border:0;background:none;color:#fff;cursor:pointer;" +
    "font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-weight:400;opacity:.85;transition:opacity .15s ease}" +
    ".kg-btn:hover{opacity:1}" +
    ".kg-btn:focus-visible{outline:2px solid #6aa2ff;outline-offset:2px}" +
    ".kg-frame:focus{outline:none}" +
    ".kg-close{display:block;top:10px;right:10px;width:26px;height:57px;margin:0;font-size:38px!important;line-height:57px!important;" +
    "text-align:center;opacity:1;box-shadow:none;min-height:0}" +
    ".kg-prev,.kg-next{top:50%;margin-top:-33px;width:40px;height:66px;display:grid;place-items:center}" +
    ".kg-prev{left:20px}.kg-next{right:20px}" +
    ".kg-prev svg,.kg-next svg{width:26px;height:44px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}" +
    ".kg-box.kg-single .kg-prev,.kg-box.kg-single .kg-next{display:none}" +
    "html.kg-open,html.kg-open body{overflow:hidden!important}" +
    "@media (max-width:640px){.kg-frame{top:10px;right:10px;bottom:10px;left:10px}.kg-panel{margin:0 8px}.kg-prev{left:4px}.kg-next{right:4px}}";

  var box, img, prevBtn, nextBtn;
  var list = [];
  var index = 0;
  var lastFocus = null;

  function abs(href) {
    try { return new URL(href, document.baseURI).href; } catch (e) { return href; }
  }

  function build() {
    if (box) return;
    var style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    box = document.createElement("div");
    box.className = "kg-box";
    box.hidden = true;
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Product image");
    box.innerHTML =
      '<div class="kg-frame" tabindex="-1">' +
        '<div class="kg-panel"><img class="kg-img" alt=""></div>' +
        '<button type="button" class="kg-btn kg-prev" aria-label="Previous image"><svg viewBox="0 0 26 44" aria-hidden="true"><path d="M22 4 4 22l18 18"/></svg></button>' +
        '<button type="button" class="kg-btn kg-next" aria-label="Next image"><svg viewBox="0 0 26 44" aria-hidden="true"><path d="M4 4l18 18L4 40"/></svg></button>' +
        '<button type="button" class="kg-btn kg-close" aria-label="Close">&times;</button>' +
      '</div>';
    document.body.appendChild(box);
    img = box.querySelector(".kg-img");
    prevBtn = box.querySelector(".kg-prev");
    nextBtn = box.querySelector(".kg-next");
    box.querySelector(".kg-close").addEventListener("click", close);
    prevBtn.addEventListener("click", function (e) { e.stopPropagation(); show(index - 1); });
    nextBtn.addEventListener("click", function (e) { e.stopPropagation(); show(index + 1); });
    // A click anywhere except the image and the buttons closes it.
    box.addEventListener("click", function (e) {
      if (e.target === box || e.target.classList.contains("kg-frame") || e.target.classList.contains("kg-panel")) close();
    });
    document.addEventListener("keydown", function (e) {
      if (box.hidden) return;
      if (e.key === "Escape") { e.preventDefault(); close(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); show(index - 1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); show(index + 1); }
    });
    // Swipe left / right on phones.
    var startX = null;
    box.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; }, { passive: true });
    box.addEventListener("touchend", function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      startX = null;
      if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
    });
  }

  function show(i) {
    if (!list.length) return;
    index = (i + list.length) % list.length;
    img.src = list[index];
    img.alt = "Product image " + (index + 1) + " of " + list.length;
  }

  function open(images, start) {
    build();
    list = images;
    lastFocus = document.activeElement;
    box.classList.toggle("kg-single", list.length < 2);
    show(start);
    box.hidden = false;
    document.documentElement.classList.add("kg-open");
    // Keyboard focus moves into the viewer (Tab reaches the arrows and the ×) without an outline on the ×.
    box.querySelector(".kg-frame").focus({ preventScroll: true });
  }

  function close() {
    if (!box || box.hidden) return;
    box.hidden = true;
    img.removeAttribute("src");
    document.documentElement.classList.remove("kg-open");
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }

  function setup(gallery) {
    var thumbsWrap = gallery.querySelector(".ccNexusPackage__images");
    var main = gallery.querySelector(".cNexusProduct_primaryImage");
    if (!thumbsWrap || !main) return;
    // Avoid double-binding when storefront re-paints thumbs.
    if (thumbsWrap.getAttribute("data-kg-bound") === "1" && main.getAttribute("data-kg-bound") === "1") return;
    thumbsWrap.setAttribute("data-kg-bound", "1");
    main.setAttribute("data-kg-bound", "1");

    function liveThumbs() {
      return Array.prototype.slice.call(
        thumbsWrap.querySelectorAll('a[data-action="toggleImage"], a[href]')
      );
    }
    function liveImages() {
      var thumbs = liveThumbs();
      var imgs = thumbs.map(function (a) { return abs(a.getAttribute("href")); }).filter(Boolean);
      if (!imgs.length && !main.hasAttribute("data-video-id")) {
        imgs = [abs(main.getAttribute("href"))].filter(Boolean);
      }
      return imgs;
    }

    var isVideo = main.hasAttribute("data-video-id");
    var mainImg = main.querySelector("img");

    // The old forum scripts must not handle these links as well (they would open the raw file or a second viewer).
    main.removeAttribute("data-ipslightbox");
    main.removeAttribute("data-ipslightbox-group");
    main.removeAttribute("data-ipsproductzoom");

    // Delegate thumb clicks so dynamically replaced nodes still work.
    if (!thumbsWrap.__kgClick) {
      thumbsWrap.__kgClick = true;
      thumbsWrap.addEventListener(
        "click",
        function (e) {
          var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
          if (!a || !thumbsWrap.contains(a)) return;
          e.preventDefault();
          e.stopImmediatePropagation();
          var images = liveImages();
          var href = a.getAttribute("href");
          var i = images.indexOf(abs(href));
          if (isVideo) {
            open(images, i < 0 ? 0 : i);
            return;
          }
          main.setAttribute("href", href);
          if (mainImg) mainImg.setAttribute("src", href);
          liveThumbs().forEach(function (t) {
            t.classList.toggle("cNexusProduct_imageSelected", t === a);
          });
        },
        true
      );
    }

    if (!isVideo && !main.__kgClick) {
      main.__kgClick = true;
      main.addEventListener(
        "click",
        function (e) {
          e.preventDefault();
          e.stopImmediatePropagation();
          var images = liveImages();
          var current = abs(main.getAttribute("href"));
          var at = images.indexOf(current);
          open(images.length ? images : [current], at < 0 ? 0 : at);
        },
        true
      );
    }
  }

  function init() {
    var seen = [];
    Array.prototype.forEach.call(document.querySelectorAll(".ccNexusPackage__images"), function (wrap) {
      // The gallery = the nearest element that holds both the main image and the small images.
      var g = wrap.parentElement;
      while (g && !g.querySelector(".cNexusProduct_primaryImage")) g = g.parentElement;
      if (g && seen.indexOf(g) === -1) { seen.push(g); setup(g); }
    });
  }

  // Storefront can rebuild the thumb strip after first paint — rebind so click = same image.
  window.zombieGalleryRefresh = function () {
    Array.prototype.forEach.call(document.querySelectorAll(".ccNexusPackage__images"), function (wrap) {
      wrap.removeAttribute("data-kg-bound");
    });
    init();
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
