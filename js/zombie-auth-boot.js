/**
 * Early auth hint — runs in <head> before paint of guest Sign In / Sign Up.
 * Full session still resolves in zombie-supabase-auth.js.
 */
(function () {
  "use strict";

  var KEY = "zombie_auth_hint";
  var SB_KEY = "sb-nwnvrbtkkdpluxgepoxs-auth-token";

  // Critical CSS in case the stylesheet hasn't applied yet on first paint.
  if (!document.getElementById("zombie-auth-boot-critical")) {
    var critical = document.createElement("style");
    critical.id = "zombie-auth-boot-critical";
    critical.textContent =
      "html.zombie-signed-in #elSignInLink," +
      "html.zombie-signed-in #elRegisterWrap," +
      "html.zombie-signed-in #elRegisterButton," +
      "html.zombie-signed-in #elSigninButton_mobile," +
      "html.zombie-signed-in #elRegisterButton_mobile," +
      "html.zombie-signed-in .zombieAuth_guest," +
      "body.zombie-signed-in #elSignInLink," +
      "body.zombie-signed-in #elRegisterWrap," +
      "body.zombie-signed-in #elRegisterButton," +
      "body.zombie-signed-in #elSigninButton_mobile," +
      "body.zombie-signed-in #elRegisterButton_mobile," +
      "body.zombie-signed-in .zombieAuth_guest{display:none!important}" +
      "html.zombie-signed-in #gcAccountGate,body.zombie-signed-in #gcAccountGate{display:none!important}";
    (document.head || document.documentElement).appendChild(critical);
  }

  function colorFromId(id) {
    var s = String(id || "user");
    var hash = 0;
    for (var i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) | 0;
    var hue = Math.abs(hash) % 360;
    return "hsl(" + hue + " 62% 42%)";
  }

  function hintFromSupabaseSession() {
    try {
      var raw = localStorage.getItem(SB_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      var session = parsed && (parsed.currentSession || parsed.session || parsed);
      var user = session && session.user;
      if (!user || !user.id) return null;
      var meta = user.user_metadata || {};
      var name =
        meta.display_name ||
        meta.full_name ||
        meta.name ||
        (user.email ? String(user.email).split("@")[0] : "User");
      var avatar = meta.avatar_url || meta.picture || "";
      var letter = String(name.charAt(0) || "U").toUpperCase();
      return {
        v: 1,
        name: name,
        letter: letter,
        color: colorFromId(user.id),
        avatar: avatar,
        userId: user.id
      };
    } catch (e) {
      return null;
    }
  }

  function readStoredHint() {
    try {
      var hint = JSON.parse(localStorage.getItem(KEY) || "null");
      if (hint && typeof hint === "object" && (hint.userId || hint.name)) return hint;
    } catch (e) {}
    return null;
  }

  function readHint() {
    // Prefer live Supabase session so expired sessions don't fake a signed-in UI.
    var fromSession = hintFromSupabaseSession();
    if (fromSession) {
      var stored = readStoredHint();
      if (stored && stored.userId === fromSession.userId) {
        return {
          v: 1,
          name: stored.name || fromSession.name,
          letter: stored.letter || fromSession.letter,
          color: stored.color || fromSession.color,
          avatar: stored.avatar || fromSession.avatar,
          userId: fromSession.userId
        };
      }
      return fromSession;
    }
    return null;
  }

  function applyClass() {
    var hint = readHint();
    if (!hint) return null;
    document.documentElement.classList.add("zombie-signed-in");
    if (document.body) document.body.classList.add("zombie-signed-in");
    return hint;
  }

  function paintBootChip(hint) {
    if (!hint) return false;
    var nav = document.getElementById("elUserNav");
    if (!nav) return false;
    if (document.getElementById("zombieAuthSignedIn")) return true;

    var name = String(hint.name || "User");
    var letter = String(hint.letter || (name.charAt(0) || "U")).toUpperCase();
    var color = hint.color || "#8B48B5";
    var avatarHtml = hint.avatar
      ? '<span class="zombieAuth_avatar zombieAuth_avatar--image" style="background-image:url(\'' +
        String(hint.avatar).replace(/'/g, "") +
        '\')" aria-hidden="true"></span>'
      : '<span class="zombieAuth_avatar zombieAuth_avatar--letter" style="background-color:' +
        color +
        '" aria-hidden="true">' +
        letter +
        "</span>";

    var li = document.createElement("li");
    li.id = "zombieAuthSignedIn";
    li.className = "zombieAuth_item zombieAuth_signedIn zombieAuth_signedIn--boot";
    li.innerHTML =
      '<button type="button" class="zombieAuth_userBtn" id="zombieAuthUserToggle" aria-expanded="false" aria-controls="zombieAuthUserMenu">' +
      avatarHtml +
      '<span class="zombieAuth_userName">' +
      name.replace(/</g, "&lt;") +
      '</span> <i class="fa fa-caret-down"></i>' +
      "</button>" +
      '<div id="zombieAuthUserMenu" class="ipsMenu ipsMenu_auto ipsHide zombieAuth_menu zombieAuth_userMenu" role="menu">' +
      '<a class="zombieAuth_menuAction" href="/account/#overview" role="menuitem"><i class="fa fa-user" aria-hidden="true"></i><span>Profile</span></a>' +
      '<a class="zombieAuth_menuAction" href="/account/#overview" role="menuitem"><i class="fa fa-cog" aria-hidden="true"></i><span>Settings</span></a>' +
      '<button type="button" class="zombieAuth_menuAction" id="zombieAuthSignOut"><i class="fa fa-sign-out" aria-hidden="true"></i><span>Sign Out</span></button>' +
      "</div>";
    nav.appendChild(li);
    return true;
  }

  function schedulePaint(hint) {
    if (!hint) return;
    if (paintBootChip(hint)) return;

    if (typeof MutationObserver !== "undefined") {
      var obs = new MutationObserver(function () {
        if (paintBootChip(hint)) obs.disconnect();
      });
      obs.observe(document.documentElement, { childList: true, subtree: true });
      setTimeout(function () {
        try {
          obs.disconnect();
        } catch (e) {}
      }, 8000);
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", function () {
        paintBootChip(hint);
      });
    }
  }

  var hint = applyClass();
  schedulePaint(hint);

  // Forums nav — insert before Reviews when missing (covers store/SEO pages).
  function ensureForumsNav() {
    if (document.querySelector('a[href="/forums/"], a[href="forums/"]')) return;
    var reviews = document.getElementById("elNavSecondary_43");
    if (!reviews || !reviews.parentNode) return;
    var li = document.createElement("li");
    li.setAttribute("data", "forum-live");
    li.id = "elNavSecondary_forums";
    li.setAttribute("data-role", "navBarItem");
    li.innerHTML =
      '<a href="/forums/" data-navItem-id="forums">' +
      '<div class="_icon"><i class="fa-solid fa-comments"></i></div>' +
      '<span class="itemTitle">Forums</span></a>';
    reviews.parentNode.insertBefore(li, reviews);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ensureForumsNav);
  } else {
    ensureForumsNav();
  }
})();
