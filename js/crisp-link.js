// Links the visitor's Crisp chat to their zombie.gg account, so Zombie AI in the chat can find their orders and keys.
// Load it on pages that have the Crisp widget. It does nothing when Crisp is not on the page or nobody is signed in.
//
// How: zombie.gg checks the visitor's login (POST /api/crisp-link) and returns a signed token. The page stores that
// token in the Crisp conversation as session data ("zombie_link"); the bot reads it from the conversation it is
// answering and checks the signature, so it can never be faked or point to someone else's account.
(function () {
  "use strict";
  var token = "";
  var tokenUser = "";
  var busy = false;

  function crispReady() {
    return !!(window.$crisp && typeof window.$crisp.is === "function");
  }

  function store() {
    if (!token || !crispReady()) return;
    try { window.$crisp.push(["set", "session:data", [[["zombie_link", token]]]]); } catch (e) {}
  }

  function refresh() {
    if (busy || !window.zombieAuth || !window.zombieAuth.getSession) return;
    busy = true;
    window.zombieAuth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      if (!s || !s.access_token || !s.user) {
        // Signed out: remove the link from the chat too.
        busy = false;
        if (token || tokenUser) {
          token = ""; tokenUser = "";
          try { if (crispReady()) window.$crisp.push(["set", "session:data", [[["zombie_link", ""]]]]); } catch (e) {}
        }
        return;
      }
      if (token && tokenUser === s.user.id) { busy = false; store(); return; }
      var sid = "";
      try { sid = crispReady() ? window.$crisp.get("session:identifier") || "" : ""; } catch (e) {}
      return fetch("/api/crisp-link", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + s.access_token },
        body: JSON.stringify({ session_id: sid })
      }).then(function (res) { return res.json(); }).then(function (data) {
        busy = false;
        if (data && data.token) { token = data.token; tokenUser = s.user.id; store(); }
      });
    }).catch(function () { busy = false; });
  }

  // Welcome menu: when the visitor opens a chat without any messages, the Zombie AI topics show right away, so they
  // don't have to type "Hi" first. Crisp only creates the conversation on its server with the visitor's first
  // message, so the menu is shown in the chat window itself (message:show); the server gives its text and buttons
  // (/api/crisp-hello, the same topics as the bot, nothing when the bot is off). Choosing a topic sends it as the
  // visitor's first message ("🔑 My key / order"), and Zombie AI continues from there. Once per page load.
  var helloMenu = null;
  var helloShown = false;
  var helloPicked = false;
  var helloWaiting = false; // the chat was opened before Crisp loaded the session: show it once the session is there
  function ongoing() {
    try { return !!window.$crisp.is("session:ongoing"); } catch (e) { return false; }
  }
  function hello() {
    if (helloShown || ongoing()) return;
    var sid = "";
    try { sid = window.$crisp.get("session:identifier") || ""; } catch (e) {}
    if (!sid) { helloWaiting = true; return; } // a message shown before the session is loaded is dropped by Crisp
    helloShown = true;
    fetch("/api/crisp-hello", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        var m = data && data.menu;
        if (!m || !m.id || !Array.isArray(m.choices) || !m.choices.length || ongoing()) return;
        helloMenu = m;
        window.$crisp.push(["do", "message:show", ["picker", {
          id: m.id,
          text: String(m.text || ""),
          choices: m.choices.map(function (c) { return { value: String(c.value), label: String(c.label), selected: false }; })
        }]]);
      })
      .catch(function () {});
  }
  // A choice in the welcome menu arrives as an update of that (local) message.
  function onReceived(msg) {
    if (!helloMenu || helloPicked || !msg || msg.origin !== "update" || msg.type !== "picker") return;
    var c = msg.content || {};
    if (c.id !== helloMenu.id) return;
    var chosen = (c.choices || []).filter(function (x) { return x && x.selected; })[0];
    if (!chosen) return;
    // Only labels from our own menu are sent (never anything else from the message).
    var ours = helloMenu.choices.filter(function (x) { return String(x.value) === String(chosen.value); })[0];
    if (!ours) return;
    helloPicked = true;
    store(); // the account link goes along with the first message
    window.$crisp.push(["do", "message:send", ["text", String(ours.label)]]);
  }

  function whenCrispReady() {
    // Crisp keeps one handler per event, so each event has a single handler doing everything.
    window.$crisp.push(["on", "session:loaded", function () {
      store(); refresh();
      var open = false;
      try { open = window.$crisp.is("chat:opened"); } catch (e) {}
      if (helloWaiting && open) { helloWaiting = false; setTimeout(hello, 300); }
    }]);
    window.$crisp.push(["on", "message:sent", function () { store(); refresh(); }]);
    window.$crisp.push(["on", "chat:opened", function () { store(); refresh(); hello(); }]);
    window.$crisp.push(["on", "message:received", onReceived]);
    refresh();
    try { if (window.$crisp.is("chat:opened")) hello(); } catch (e) {}
    openFromLink();
  }

  // A link with ?chat=open (for example the old zombie.gg/ai-support address, which redirects here) opens the live
  // chat right away; the parameter is then removed from the address so a reload does not open it again.
  function openFromLink() {
    if (!/[?&]chat=open(&|$)/.test(window.location.search)) return;
    try {
      window.$crisp.push(["do", "chat:show"]);
      window.$crisp.push(["do", "chat:open"]);
    } catch (e) {}
    try {
      var q = window.location.search.replace(/([?&])chat=open(&|$)/, function (m, a, b) { return b ? a : ""; });
      if (q === "?") q = "";
      window.history.replaceState(window.history.state, "", window.location.pathname + q + window.location.hash);
    } catch (e) {}
  }

  // Crisp and the login script load async: wait for Crisp, and refresh after sign-in / sign-out.
  var tries = 0;
  var t = setInterval(function () {
    tries++;
    if (crispReady()) { clearInterval(t); whenCrispReady(); }
    else if (tries > 60) clearInterval(t);
  }, 500);
  try {
    if (window.zombieAuth && window.zombieAuth.onAuthStateChange) {
      window.zombieAuth.onAuthStateChange(function () { token = ""; tokenUser = ""; refresh(); });
    }
  } catch (e) {}
})();
