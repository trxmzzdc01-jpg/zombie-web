/**
 * Guide search + "Ask" in the top bar of zombie.gg/guides (like GitBook's docs).
 *
 * - Desktop / laptop (980 px+): a search bar in the middle of the bar (Home › Store … Discord) and an "Ask" button to
 *   its right. Phones and tablets: only a compact "Ask" button next to Discord (see /css/zombie-guide-search.css).
 * - Inside a product's guide the search looks through that guide only (its pages, headings and text). On the guides
 *   home and on a game's page (#guides-apex …) it finds products instead (name, game or a common short name like
 *   "cod", "r6", "bf6", "spoofer"); a result opens that product's guide. On a game's page that game's products come
 *   first.
 * - The first result is always "Ask Zombie AI: <what you typed>": it opens the Zombie AI side panel and asks it
 *   (js/zombie-ai-panel.js, window.ZombieAiPanel).
 * - A result opens that guide page (the same link as the guide's left menu, so the Permanent Spoofer wizard keeps the
 *   chosen path), scrolls to the matching part and highlights it for a moment.
 * - Keys: Ctrl/⌘+K focuses the search, Ctrl/⌘+I opens Ask, ↑ ↓ Enter pick a result, Esc closes the list.
 */
(function () {
  "use strict";
  if (window.__zombieGuideSearch) return;
  window.__zombieGuideSearch = true;

  var MAX_RESULTS = 8;
  var PER_PAGE = 2;
  var MAC = /Mac|iPhone|iPad/.test(navigator.platform || "");
  // White outline sparkle (the AI icon), and a magnifier.
  var SPARK = '<svg class="kgs-spark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1-5.1-1.9 5.1-1.9z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/></svg>';
  var GLASS = '<svg class="kgs-glass" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20.5 20.5l-4.5-4.5"/></svg>';

  var wrap, input, results, index = null, shown = [], active = -1, query = "";

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function norm(s) {
    var t = String(s || "").toLowerCase();
    try { t = t.normalize("NFD").replace(/[̀-ͯ]/g, ""); } catch (e) {}
    return t.replace(/\s+/g, " ");
  }

  // ── What is open ──────────────────────────────────────────────────────────────────────────────────────────────
  function guideEl(id) { return id ? document.querySelector('[data-guides-guide="' + id + '"]') : null; }
  function currentGuide() {
    var raw = String(window.location.hash || "").replace(/^#/, "");
    try { raw = decodeURIComponent(raw); } catch (e) {}
    var id = raw.split("/")[0];
    if (!id || id.indexOf("guides-") === 0 || !/^[a-z0-9-]{2,60}$/.test(id)) return "";
    return guideEl(id) ? id : "";
  }
  function guideTitle(id) {
    var g = guideEl(id);
    if (!g) return id;
    var a = g.querySelector("[data-gbdoc-title]");
    if (a && a.getAttribute("data-gbdoc-title")) return a.getAttribute("data-gbdoc-title");
    // Guides without a title attribute (the Permanent Spoofer wizard): "permanent-spoofer" -> "Permanent Spoofer",
    // the same name the Zombie AI panel shows.
    return id.split("-").map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(" ");
  }

  // The game page that is open ("#guides-apex" -> "apex"), or "".
  function currentGame() {
    var raw = String(window.location.hash || "").replace(/^#/, "");
    if (raw.indexOf("guides-") !== 0) return "";
    var id = raw.slice(7);
    return document.querySelector('[data-guides-panel="' + id + '"]') ? id : "";
  }

  // ── Products: read from the product tiles of the guides home and the game pages ──────────────────────────────
  // Short names customers type, per game (on top of the product and game names themselves).
  var GAME_WORDS = {
    "call-of-duty": "cod warzone wz bo7 black ops mw mw4 modern warfare",
    "rainbow-six-siege": "r6 siege rainbow six",
    "battlefield-6": "bf6 bf battlefield",
    "hwid-spoofer": "spoofer hwid ban unban serial",
    "utility-tool": "aimbot ai kbm aim assist console controller tool",
    "valorant": "valo vanguard",
    "marvel-rivals": "rivals marvel",
    "escape-from-tarkov": "eft tarkov escape from tarkov",
    "rob-run": "rob run robrun",
    "wardogs": "wardogs wardog",
    "arc-raiders": "arc raiders",
    "apex": "apex legends",
    "fortnite": "fn fortnite",
    "accounts": "account accounts"
  };
  // Product box pictures for the games that have no product tile on the guides page (Accounts has several products,
  // so it keeps its tile).
  var PRODUCT_IMG = {
    "fortnite-ultimate": "/images/products-locked/fortnite-ultimate.webp?v=lock2",
    "bf6-hydra": "/images/products-locked/battlefield.webp?v=lock2",
    "marvel-rivals-hydra": "/images/front-fortnite.jpg?v=z1",
    "eft-external": "/images/products/eft-external/eft-1.webp?v=z1",
    "rob-run-external": "/images/products-locked/rob-run-external.webp?v=lock2",
    "wardogs-external": "/images/products/wardogs-external/wardogs-4.webp?v=z1"
  };
  var products = null;
  function buildProducts() {
    products = [];
    var seen = {};
    function add(id, name, game, gameName, img) {
      if (!id || seen[id] || !guideEl(id)) return;
      seen[id] = true;
      var words = [name, gameName, id.replace(/-/g, " "), GAME_WORDS[game] || ""].join(" ");
      products.push({ id: id, name: name, game: game, gameName: gameName, img: img, nameLower: norm(name), lower: norm(words) });
    }
    // Games with several products: their page lists one tile per product.
    Array.prototype.forEach.call(document.querySelectorAll("[data-guides-panel]"), function (panel) {
      var game = panel.getAttribute("data-guides-panel");
      var h = panel.querySelector(".ipsType_pageTitle");
      var gameName = h ? h.textContent.replace(/\s+/g, " ").trim() : game;
      Array.prototype.forEach.call(panel.querySelectorAll(".cNexusProduct"), function (li) {
        var a = li.querySelector("[data-guides-guide-trigger]");
        var t = li.querySelector(".cNexusProduct_title");
        var im = li.querySelector("img");
        if (a && t) add(a.getAttribute("data-guides-guide-trigger"), t.textContent.replace(/\s+/g, " ").trim(), game, gameName, im ? im.getAttribute("src") : "");
      });
    });
    // Games with one product (Fortnite, Battlefield 6 …): the home tile opens the guide straight away. Their tile
    // shows the game, so the result uses the product's own box picture (the same one as in the store) when it has one.
    Array.prototype.forEach.call(document.querySelectorAll(".cStoreGame [data-guides-guide-trigger]"), function (a) {
      var id = a.getAttribute("data-guides-guide-trigger");
      var cat = document.querySelector('[data-guides-cat][href="#' + id + '"]');
      var game = cat ? cat.getAttribute("data-guides-cat") : id;
      var n = a.querySelector(".cStoreGame_name");
      var im = a.querySelector("img");
      add(id, guideTitle(id), game, n ? n.textContent.replace(/\s+/g, " ").trim() : game, PRODUCT_IMG[id] || (im ? im.getAttribute("src") : ""));
    });
  }
  function searchProducts(q) {
    if (!products) buildProducts();
    var tokens = norm(q).trim().split(" ").filter(Boolean);
    if (!tokens.length) return [];
    var game = currentGame();
    var hits = [];
    products.forEach(function (p, i) {
      if (!tokens.every(function (t) { return p.lower.indexOf(t) !== -1; })) return;
      var score = tokens.filter(function (t) { return p.nameLower.indexOf(t) !== -1; }).length * 3 +
        (p.nameLower.indexOf(tokens[0]) === 0 ? 2 : 0) + (game && p.game === game ? 10 : 0) - i * 0.01;
      hits.push({ product: p, score: score });
    });
    hits.sort(function (a, b) { return b.score - a.score; });
    return hits.slice(0, MAX_RESULTS);
  }

  // ── Index: every guide page, split into its headings and text blocks (read once, from the page itself) ──────
  function buildIndex() {
    index = [];
    Array.prototype.forEach.call(document.querySelectorAll("[data-guides-guide]"), function (g) {
      var gid = g.getAttribute("data-guides-guide");
      var gTitle = guideTitle(gid);
      Array.prototype.forEach.call(g.querySelectorAll(".gbdoc-page"), function (p) {
        var pid = p.getAttribute("data-gbdoc-page") || p.getAttribute("data-spg-page");
        if (!pid) return;
        var h1 = p.querySelector("h1");
        var pTitle = h1 ? h1.textContent.replace(/\s+/g, " ").trim() : pid;
        var blocks = [];
        Array.prototype.forEach.call(p.querySelectorAll("h1, h2, h3, h4, p, li, td, th, summary"), function (el) {
          // A paragraph inside a list item is already covered by the list item.
          if (el.tagName === "P" && el.parentElement && el.parentElement.closest("li")) return;
          var text = el.textContent.replace(/\s+/g, " ").trim();
          if (text.length < 2) return;
          blocks.push({ el: el, text: text.slice(0, 700), lower: norm(text.slice(0, 700)), head: /^(H[1-4]|SUMMARY)$/.test(el.tagName) });
        });
        index.push({ guide: gid, guideTitle: gTitle, page: pid, pageTitle: pTitle, pageLower: norm(pTitle), blocks: blocks });
      });
    });
  }

  // The link to a page: the guide's own left-menu link. Wizard guides (the Permanent Spoofer: links like
  // "#permanent-spoofer/eac-be/intel/asus/usb/tpm-no/windows-setup") only count the links shown for the path the
  // customer chose, so a result never opens a page of another path or an unfinished question.
  function isWizardLink(h) { return h.split("/").length > 2; }
  function pageHref(entry) {
    var g = guideEl(entry.guide);
    if (!g) return "";
    var links = g.querySelectorAll('a[href^="#' + entry.guide + '/"]');
    for (var i = 0; i < links.length; i++) {
      var h = links[i].getAttribute("href");
      if (h !== "#" + entry.guide + "/" + entry.page && h.slice(-(entry.page.length + 1)) !== "/" + entry.page) continue;
      if (isWizardLink(h) && links[i].offsetParent === null) continue;
      return h;
    }
    return "";
  }
  // A wizard guide whose questions are not answered yet (none of its page links are shown).
  function wizardNotDone(id) {
    var g = guideEl(id);
    if (!g) return false;
    var links = Array.prototype.slice.call(g.querySelectorAll('a[href^="#' + id + '/"]')).filter(function (a) {
      return isWizardLink(a.getAttribute("href"));
    });
    return links.length > 0 && !links.some(function (a) { return a.offsetParent !== null; });
  }

  // ── Search ────────────────────────────────────────────────────────────────────────────────────────────────────
  function search(q) {
    if (!index) buildIndex();
    var tokens = norm(q).trim().split(" ").filter(Boolean);
    if (!tokens.length) return [];
    var phrase = tokens.join(" ");
    var scope = currentGuide();
    var hits = [];
    index.forEach(function (entry) {
      if (scope && entry.guide !== scope) return;
      if (!pageHref(entry)) return; // a wizard page that is not part of the chosen path
      var titleAll = tokens.every(function (t) { return entry.pageLower.indexOf(t) !== -1; });
      var pageHits = [];
      entry.blocks.forEach(function (b, i) {
        var inBlock = tokens.filter(function (t) { return b.lower.indexOf(t) !== -1; }).length;
        if (!inBlock) return;
        var all = inBlock === tokens.length;
        if (!all && !(titleAll || tokens.every(function (t) { return b.lower.indexOf(t) !== -1 || entry.pageLower.indexOf(t) !== -1; }))) return;
        var score = inBlock * 2 + (all ? 4 : 0) + (b.lower.indexOf(phrase) !== -1 ? 3 : 0) + (b.head ? 3 : 0) +
          (titleAll ? 5 : 0) - Math.min(i, 40) * 0.02;
        pageHits.push({ entry: entry, block: b, score: score });
      });
      pageHits.sort(function (a, b) { return b.score - a.score; });
      hits = hits.concat(pageHits.slice(0, PER_PAGE));
    });
    hits.sort(function (a, b) { return b.score - a.score; });
    return hits.slice(0, MAX_RESULTS);
  }

  function snippet(text, q) {
    var tokens = norm(q).trim().split(" ").filter(Boolean);
    var lower = norm(text);
    var at = -1;
    tokens.forEach(function (t) { var i = lower.indexOf(t); if (i !== -1 && (at === -1 || i < at)) at = i; });
    var start = Math.max(0, at - 45);
    var cut = text.slice(start, start + 150);
    var html = esc(cut);
    tokens.forEach(function (t) {
      if (t.length < 2) return;
      var re = new RegExp("(" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig");
      html = html.replace(re, "<mark>$1</mark>");
    });
    return (start > 0 ? "…" : "") + html + (start + 150 < text.length ? "…" : "");
  }

  // ── Results list ──────────────────────────────────────────────────────────────────────────────────────────────
  function render() {
    query = input.value.trim();
    if (!query) { hide(); return; }
    var scope = currentGuide();
    var html = '<button type="button" class="kgs-item kgs-ask-item" role="option" id="kgs-opt-0" data-i="0">' + SPARK +
      '<span>Ask Zombie AI: <strong>' + esc(query) + "</strong></span></button>";
    if (!scope) {
      // Guides home / a game's page: products.
      shown = searchProducts(query);
      if (shown.length) {
        html += '<div class="kgs-sep" role="presentation"></div>';
        shown.forEach(function (h, i) {
          var p = h.product;
          html += '<button type="button" class="kgs-item kgs-prod" role="option" id="kgs-opt-' + (i + 1) + '" data-i="' + (i + 1) + '">' +
            (p.img ? '<img class="kgs-prod-img" src="' + esc(p.img) + '" alt="" decoding="async">' : "") +
            '<span class="kgs-prod-text"><span class="kgs-item-title">' + esc(p.name) + "</span>" +
            '<span class="kgs-item-meta">' + esc(p.gameName) + " · Guide</span></span></button>";
        });
      } else {
        html += '<div class="kgs-empty">No product matches. Try the game or product name, or ask Zombie AI.</div>';
      }
      results.innerHTML = html;
      results.hidden = false;
      input.setAttribute("aria-expanded", "true");
      setActive(0);
      return;
    }
    shown = search(query);
    if (shown.length) {
      html += '<div class="kgs-sep" role="presentation"></div>';
      shown.forEach(function (h, i) {
        var where = scope ? "" : esc(h.entry.guideTitle);
        var heading = h.block.head && h.block.text !== h.entry.pageTitle ? esc(h.block.text.slice(0, 80)) : "";
        var meta = [where, heading].filter(Boolean).join(" › ");
        html += '<button type="button" class="kgs-item" role="option" id="kgs-opt-' + (i + 1) + '" data-i="' + (i + 1) + '">' +
          '<span class="kgs-item-title">' + esc(h.entry.pageTitle) + "</span>" +
          (meta ? '<span class="kgs-item-meta">' + meta + "</span>" : "") +
          (h.block.text !== h.entry.pageTitle && !heading ? '<span class="kgs-item-snip">' + snippet(h.block.text, query) + "</span>" : "") +
          "</button>";
      });
    } else if (scope && wizardNotDone(scope)) {
      html += '<div class="kgs-empty">Answer the setup questions first, then the search shows the steps for your ' +
        "setup. Or ask Zombie AI.</div>";
    } else {
      html += '<div class="kgs-empty">No matches ' + (scope ? "in " + esc(guideTitle(scope)) : "in the guides") +
        ". Try other words, or ask Zombie AI.</div>";
    }
    results.innerHTML = html;
    results.hidden = false;
    input.setAttribute("aria-expanded", "true");
    setActive(0);
  }
  function hide() {
    results.hidden = true;
    results.innerHTML = "";
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    active = -1;
  }
  function setActive(i) {
    var opts = results.querySelectorAll(".kgs-item");
    if (!opts.length) return;
    active = (i + opts.length) % opts.length;
    Array.prototype.forEach.call(opts, function (o, k) { o.classList.toggle("is-active", k === active); });
    input.setAttribute("aria-activedescendant", opts[active].id);
    var el = opts[active];
    if (el.offsetTop < results.scrollTop) results.scrollTop = el.offsetTop - 6;
    else if (el.offsetTop + el.offsetHeight > results.scrollTop + results.clientHeight) results.scrollTop = el.offsetTop + el.offsetHeight - results.clientHeight + 6;
  }
  function choose(i) {
    var q = query;
    if (i === 0) {
      hide();
      input.blur();
      if (window.ZombieAiPanel) window.ZombieAiPanel.ask(q);
      return;
    }
    var hit = shown[i - 1];
    if (!hit) return;
    hide();
    input.blur();
    if (hit.product) {
      // Opens the product's guide (the page's own router shows it), then the search covers that guide.
      input.value = "";
      window.location.hash = hit.product.id;
      return;
    }
    go(hit);
  }

  // Opens the page (through its menu link) and brings the matching part into view with a short highlight.
  function go(hit) {
    var href = pageHref(hit.entry);
    var el = hit.block.el;
    function reveal() {
      var d = el.closest && el.closest("details");
      if (d && !d.open) d.open = true;
      try { el.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) { el.scrollIntoView(); }
      el.classList.remove("kgs-flash");
      void el.offsetWidth;
      el.classList.add("kgs-flash");
      setTimeout(function () { el.classList.remove("kgs-flash"); }, 2000);
    }
    if (href && window.location.hash !== href) {
      window.location.hash = href;
      setTimeout(reveal, 180); // after the guide page is shown (and the page's own scroll to the content)
    } else {
      reveal();
    }
  }

  function updatePlaceholder() {
    if (!input) return;
    var id = currentGuide();
    input.placeholder = id ? "Search " + guideTitle(id) + "…" : "Search products…";
    input.setAttribute("aria-label", id ? "Search the " + guideTitle(id) + " guide" : "Search products");
    if (!results.hidden) render();
  }

  // ── Build into the top bar ────────────────────────────────────────────────────────────────────────────────────
  function init() {
    var bar = document.querySelector(".ipsBreadcrumb_top");
    if (!bar || bar.querySelector(".kgs")) return;
    bar.classList.add("kgs-bar");

    wrap = document.createElement("div");
    wrap.className = "kgs";
    wrap.setAttribute("role", "search");
    wrap.innerHTML =
      '<label class="kgs-box">' + GLASS +
        '<input class="kgs-input" type="search" autocomplete="off" spellcheck="false" role="combobox" ' +
        'aria-autocomplete="list" aria-controls="kgs-results" aria-expanded="false">' +
        '<span class="kgs-kbd" aria-hidden="true"><kbd>' + (MAC ? "⌘" : "Ctrl") + "</kbd><kbd>K</kbd></span>" +
      "</label>" +
      '<button type="button" class="kgs-askbtn" data-kai-open aria-controls="kaiPanel" aria-expanded="false" ' +
      'title="Ask Zombie AI (' + (MAC ? "⌘" : "Ctrl") + '+I)">' + SPARK + "<span>Ask</span></button>" +
      '<div class="kgs-results" id="kgs-results" role="listbox" aria-label="Search results" hidden></div>';
    bar.appendChild(wrap);
    input = wrap.querySelector(".kgs-input");
    results = wrap.querySelector(".kgs-results");

    // Phones / tablets: a compact "Ask" next to Discord (the search bar does not fit there).
    var right = bar.querySelector(".ipsPos_right");
    if (right) {
      var li = document.createElement("li");
      li.className = "kgs-mobile-ask";
      li.innerHTML = '<a href="#" data-kai-open aria-controls="kaiPanel" aria-expanded="false">' + SPARK + "<span>Ask</span></a>";
      right.insertBefore(li, right.firstChild);
    }

    input.addEventListener("focus", function () { if (!index) buildIndex(); if (input.value.trim()) render(); });
    input.addEventListener("input", render);
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); if (results.hidden) render(); else setActive(active + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); if (!results.hidden) setActive(active - 1); }
      else if (e.key === "Enter") { e.preventDefault(); if (!results.hidden && active >= 0) choose(active); }
      else if (e.key === "Escape") {
        e.preventDefault();
        if (!results.hidden) hide(); else { input.value = ""; input.blur(); }
      }
    });
    results.addEventListener("mousedown", function (e) { e.preventDefault(); }); // keep the focus in the box
    results.addEventListener("click", function (e) {
      var b = e.target.closest(".kgs-item");
      if (b) choose(Number(b.getAttribute("data-i")));
    });
    results.addEventListener("mousemove", function (e) {
      var b = e.target.closest(".kgs-item");
      if (b && Number(b.getAttribute("data-i")) !== active) setActive(Number(b.getAttribute("data-i")));
    });
    document.addEventListener("click", function (e) { if (!results.hidden && !wrap.contains(e.target)) hide(); });
    document.addEventListener("keydown", function (e) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      var k = String(e.key || "").toLowerCase();
      if (k === "k" && input.offsetParent !== null) { e.preventDefault(); input.focus(); input.select(); }
      else if (k === "i" && window.ZombieAiPanel) { e.preventDefault(); window.ZombieAiPanel.open(); }
    });
    window.addEventListener("hashchange", updatePlaceholder);
    updatePlaceholder();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
