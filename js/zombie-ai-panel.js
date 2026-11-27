/**
 * Zombie AI side panel on zombie.gg/guides: read a guide on the left while chatting with Zombie AI on the right.
 *
 * - Opened by the "Ask" button in the top bar (js/zombie-guide-search.js, which also asks the search text as a
 *   question), Ctrl+I, and the "Ask Zombie AI" card at the bottom of the page: any element with data-kai-open.
 *   window.ZombieAiPanel = { open(), ask(text) }. No floating button: the only floating button on the page is the live
 *   chat bubble. The chat code (/js/zombie-ai-chat.js + /css/zombie-ai-chat.css) only loads on the first open, so
 *   visitors who never use it download nothing extra.
 * - Wide screens (1100 px+): the panel is docked on the right and the page moves over (see /css/zombie-ai-panel.css).
 *   Narrower screens: full screen, "Back to guide" closes it.
 * - The chat knows which guide / page is open (sent as context, checked by the server) and guide links in its
 *   answers open on the left instead of a new page.
 * - AI only: no "Chat to a human" here. For a person, the AI points to the live chat bubble (Crisp, AI first, then
 *   our team) or a Discord ticket.
 */
(function () {
  "use strict";
  if (window.__zombieAiPanel) return;
  window.__zombieAiPanel = true;

  var VERSION = "1";
  var DOCK_MIN = 1100;
  var OPEN_KEY = "zombie_ai_panel_open";
  var ICON = "/images/favcion.png";

  var panel, body, sub;
  var opener = null; // the button that opened the panel (focus goes back to it on close)
  var chat = null;
  var loading = false;
  var crispWasHidden = false;
  var focusPending = false; // opened by a click: put the cursor in the message box once the chat is ready
  var pendingAsk = "";      // a question from the guide search, sent once the chat is ready and signed in

  function docked() { return window.innerWidth >= DOCK_MIN; }
  function isOpen() { return document.documentElement.classList.contains("kai-open"); }

  // What the customer is reading: "#arc-raiders-hydra/open-close-menu" -> guide + page (only when that guide exists).
  function reading() {
    var raw = String(window.location.hash || "").replace(/^#/, "");
    try { raw = decodeURIComponent(raw); } catch (e) {}
    var parts = raw.split("/");
    var guide = parts[0] || "";
    if (!guide || guide.indexOf("guides-") === 0 || !/^[a-z0-9-]{2,60}$/.test(guide)) return null;
    var panelEl = document.querySelector('[data-guides-guide="' + guide + '"]');
    if (!panelEl) return null;
    var title = "";
    var doc = panelEl.querySelector("[data-gbdoc-title]");
    if (doc) title = doc.getAttribute("data-gbdoc-title") || "";
    // Guides without a title attribute (the Permanent Spoofer wizard): "permanent-spoofer" -> "Permanent Spoofer".
    if (!title) title = guide.split("-").map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(" ");
    var page = /^[a-z0-9-]{1,80}$/.test(parts[1] || "") ? parts[1] : "";
    return { guide: guide, page: page, title: title };
  }
  function updateSub() {
    if (!sub) return;
    var r = reading();
    sub.textContent = r && r.title ? "Reading: " + r.title : "Ask about any guide or product";
  }

  // The live chat bubble (when it is on the page) would sit on top of the panel: hidden while the panel is open.
  function crisp(cmd) {
    try { if (window.$crisp && typeof window.$crisp.push === "function") window.$crisp.push(["do", cmd]); } catch (e) {}
  }

  function build() {
    if (panel) return;
    panel = document.createElement("aside");
    panel.className = "kai-panel";
    panel.id = "kaiPanel";
    panel.setAttribute("aria-label", "Zombie AI chat");
    panel.hidden = true;
    panel.innerHTML =
      '<div class="kai-head">' +
        '<button type="button" class="kai-icon kai-back" data-kai="back" aria-label="Back to guide" title="Back to guide">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>' +
        '<img src="' + ICON + '" alt="" width="30" height="30" decoding="async">' +
        '<div class="kai-title"><strong>Zombie AI</strong><span data-kai="sub"></span></div>' +
        '<button type="button" class="kai-icon" data-kai="close" aria-label="Close Zombie AI" title="Close">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>' +
      '</div>' +
      '<div class="kai-body" data-kai="body"><p class="kai-status">Loading Zombie AI…</p></div>';
    document.body.appendChild(panel);
    body = panel.querySelector('[data-kai="body"]');
    sub = panel.querySelector('[data-kai="sub"]');
    panel.querySelector('[data-kai="close"]').addEventListener("click", function () { close(true); });
    panel.querySelector('[data-kai="back"]').addEventListener("click", function () { close(true); });
    updateSub();
  }

  // The chat stylesheet and script, loaded on the first open. The chat is shown only once its stylesheet is there
  // (it measures its message box when it starts).
  function loadAssets() {
    var css = new Promise(function (resolve) {
      var link = document.querySelector("link[data-kai-css]");
      if (link) { resolve(); return; }
      link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "/css/zombie-ai-chat.css?v=" + VERSION;
      link.setAttribute("data-kai-css", "1");
      link.onload = function () { resolve(); };
      link.onerror = function () { resolve(); }; // the chat still works unstyled rather than not at all
      document.head.appendChild(link);
    });
    var js = window.ZombieAiChat ? Promise.resolve() : new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = "/js/zombie-ai-chat.js?v=" + VERSION;
      s.async = true;
      s.onload = function () { window.ZombieAiChat ? resolve() : reject(new Error("chat_missing")); };
      s.onerror = function () { reject(new Error("chat_load_failed")); };
      document.head.appendChild(s);
    });
    return Promise.all([css, js]);
  }

  function mountChat() {
    if (chat || loading) return Promise.resolve();
    loading = true;
    return loadAssets().then(function () {
      body.innerHTML = "";
      var root = document.createElement("div");
      body.appendChild(root);
      chat = window.ZombieAiChat.mount(root, {
        variant: "panel",
        getContext: function () {
          var r = reading();
          return r ? { guide: r.guide, page: r.page } : null;
        },
        onGuideLink: function (hash) {
          // Show the guide page on the left; in full screen mode close the chat so it can be read.
          if (window.location.hash.replace(/^#/, "") !== hash) window.location.hash = hash;
          if (!docked()) close(false);
        },
        onAuth: function (signedIn) {
          if (pendingAsk && chat) { var q = pendingAsk; pendingAsk = ""; chat.ask(q); }
          if (signedIn && focusPending && isOpen() && chat) { focusPending = false; chat.focus(); }
        }
      });
    }).catch(function () {
      body.innerHTML = '<p class="kai-status">Zombie AI could not be loaded. Please refresh the page, or use the ' +
        'live chat (the chat bubble at the bottom right).</p>';
    }).then(function () { loading = false; });
  }

  function setExpanded(state) {
    Array.prototype.forEach.call(document.querySelectorAll("[data-kai-open]"), function (b) {
      b.setAttribute("aria-expanded", state ? "true" : "false");
    });
  }

  // byClick: opened by the customer (then the cursor goes to the message box), not reopened after a reload.
  function open(byClick) {
    build();
    focusPending = byClick === true;
    panel.hidden = false;
    document.documentElement.classList.add("kai-open");
    setExpanded(true);
    try { sessionStorage.setItem(OPEN_KEY, "1"); } catch (e) {}
    if (window.$crisp) { crispWasHidden = true; crisp("chat:hide"); }
    updateSub();
    mountChat();
    if (chat) { chat.refresh(); chat.scrollDown(); }
    if (chat && focusPending) { focusPending = false; chat.focus(); }
  }
  // userClosed: the customer closed it (it then stays closed after a reload too).
  function close(userClosed) {
    if (!panel || panel.hidden) return;
    panel.hidden = true;
    document.documentElement.classList.remove("kai-open");
    setExpanded(false);
    if (userClosed) { try { sessionStorage.removeItem(OPEN_KEY); } catch (e) {} }
    if (crispWasHidden) { crispWasHidden = false; crisp("chat:show"); }
    // Back to the button that opened it, when it is still on screen (not in a guide that is hidden now).
    if (opener && opener.offsetParent !== null) { try { opener.focus({ preventScroll: true }); } catch (e) {} }
  }

  // A question typed in the guide search ("Ask Zombie AI: …"): opens the panel and sends it once the chat is ready.
  // Signed out, it waits in the message box.
  function ask(text) {
    text = String(text || "").trim();
    open(true);
    if (!text) return;
    // The chat is ready: it sends the question (signed out it only fills the message box). Still loading: the
    // question waits and onAuth sends it once the sign-in state is known.
    if (chat) chat.ask(text);
    else pendingAsk = text;
  }

  function init() {
    window.ZombieAiPanel = { open: function () { open(true); }, ask: ask };
    window.addEventListener("hashchange", updateSub);
    // Every "Ask Zombie AI" button (in the guides and the card at the bottom of the page) opens the panel.
    document.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target.closest("[data-kai-open]") : null;
      if (!t) return;
      e.preventDefault();
      opener = t;
      open(true);
    });
    // Docked <-> full screen when the window is resized: the message box width changes.
    var resizeTimer = null;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { if (chat && isOpen()) chat.refresh(); }, 150);
    });
    document.addEventListener("keydown", function (e) {
      // Esc closes the full screen chat (docked, the customer may still want it next to the guide).
      if (e.key === "Escape" && isOpen() && !docked()) close(true);
    });
    // Reopen after a reload when it was open (wide screens only, so a phone never opens on a full screen chat).
    var wasOpen = false;
    try { wasOpen = sessionStorage.getItem(OPEN_KEY) === "1"; } catch (e) {}
    if (wasOpen && docked()) open();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
