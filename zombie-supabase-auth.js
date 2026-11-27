
(function () {
  "use strict";

  var SUPABASE_URL = "https://nwnvrbtkkdpluxgepoxs.supabase.co";
  var SUPABASE_ANON_KEY =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im53bnZyYnRra2RwbHV4Z2Vwb3hzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg4MjExODYsImV4cCI6MjEwNDM5NzE4Nn0.UOgFv5b9-wj1Cqtd3kWGPOMNZIonVXdavjqhLV6zTDY";

  var client = null;
  var currentUser = null;

  function $(sel, root) {
    return (root || document).querySelector(sel);
  }

  function $all(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  function ensureClient() {
    if (client) return client;
    if (!window.supabase || !window.supabase.createClient) {
      console.error("[zombie-auth] Supabase SDK missing");
      return null;
    }
    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
    return client;
  }

  function ensureMsg(container, id) {
    if (!container) return null;
    var el = document.getElementById(id);
    if (!el) {
      el = document.createElement("div");
      el.id = id;
      el.className = "zombieAuth_msg";
      el.setAttribute("role", "alert");
      el.hidden = true;
      container.insertBefore(el, container.firstChild);
    }
    return el;
  }

  function showMsg(el, text, type) {
    if (!el) return;
    el.hidden = !text;
    el.textContent = text || "";
    el.className = "zombieAuth_msg" + (type ? " zombieAuth_msg--" + type : "");
  }

  function setBusy(btn, busy, label) {
    if (!btn) return;
    btn.disabled = !!busy;
    if (busy) {
      btn.dataset.zombieLabel = btn.textContent;
      btn.textContent = label || "Please wait…";
    } else if (btn.dataset.zombieLabel) {
      btn.textContent = btn.dataset.zombieLabel;
      delete btn.dataset.zombieLabel;
    }
  }

  function closePanels() {
    if (typeof window.zombieAuthCloseAll === "function") {
      window.zombieAuthCloseAll();
    }
    closeUserMenu();
  }

  function positionUserMenu(toggle, menu) {
    if (!toggle || !menu) return;
    var rect = toggle.getBoundingClientRect();
    var menuWidth = Math.max(180, menu.offsetWidth || 180);
    var left = Math.min(
      Math.max(8, rect.right - menuWidth),
      window.innerWidth - menuWidth - 8
    );
    menu.style.position = "fixed";
    menu.style.top = Math.round(rect.bottom + 10) + "px";
    menu.style.left = Math.round(left) + "px";
    menu.style.right = "auto";
    menu.style.zIndex = "200000";
  }

  function openUserMenu(toggle, menu) {
    if (!toggle || !menu) return;
    if (menu.parentElement !== document.body) {
      document.body.appendChild(menu);
    }
    menu.classList.remove("ipsHide");
    menu.classList.add("is-open");
    toggle.classList.add("is-open");
    toggle.setAttribute("aria-expanded", "true");
    positionUserMenu(toggle, menu);
    requestAnimationFrame(function () {
      positionUserMenu(toggle, menu);
    });
    menu._zombieOnResize = function () {
      if (menu.classList.contains("is-open")) positionUserMenu(toggle, menu);
    };
    window.addEventListener("resize", menu._zombieOnResize);
    window.addEventListener("scroll", menu._zombieOnResize, true);
  }

  function closeUserMenu() {
    var toggle = document.getElementById("zombieAuthUserToggle");
    var menu = document.getElementById("zombieAuthUserMenu");
    var signedIn = document.getElementById("zombieAuthSignedIn");
    if (menu) {
      menu.classList.add("ipsHide");
      menu.classList.remove("is-open");
      if (menu._zombieOnResize) {
        window.removeEventListener("resize", menu._zombieOnResize);
        window.removeEventListener("scroll", menu._zombieOnResize, true);
        menu._zombieOnResize = null;
      }
      if (signedIn && menu.parentElement !== signedIn) {
        signedIn.appendChild(menu);
      }
      menu.style.top = "";
      menu.style.left = "";
      menu.style.right = "";
      menu.style.position = "";
      menu.style.zIndex = "";
    }
    if (toggle) {
      toggle.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    }
  }

  function positionAuthDropdown(toggle, menu) {
    if (!toggle || !menu) return;
    var rect = toggle.getBoundingClientRect();
    var menuWidth = Math.max(menu.offsetWidth || 600, 280);
    var left = Math.min(
      Math.max(8, rect.right - menuWidth),
      window.innerWidth - menuWidth - 8
    );
    menu.style.position = "fixed";
    menu.style.top = Math.round(rect.bottom + 10) + "px";
    menu.style.left = Math.round(left) + "px";
    menu.style.right = "auto";
    menu.style.zIndex = "200000";
  }

  function clearAuthDropdownPortal(menu) {
    if (!menu || menu.classList.contains("zombieAuth_userMenu")) return;
    if (menu._zombiePortalResize) {
      window.removeEventListener("resize", menu._zombiePortalResize);
      window.removeEventListener("scroll", menu._zombiePortalResize, true);
      menu._zombiePortalResize = null;
    }
    if (menu._zombieAuthHome && menu.parentElement === document.body) {
      menu._zombieAuthHome.appendChild(menu);
    }
    menu.style.top = "";
    menu.style.left = "";
    menu.style.right = "";
    menu.style.position = "";
    menu.style.zIndex = "";
  }

  function portalAuthDropdown(toggle, menu) {
    if (!toggle || !menu || menu.classList.contains("zombieAuth_dialog")) return;
    if (menu.classList.contains("zombieAuth_userMenu")) return;
    if (menu.parentElement !== document.body) {
      menu._zombieAuthHome = menu.parentElement;
      document.body.appendChild(menu);
    }
    positionAuthDropdown(toggle, menu);
    requestAnimationFrame(function () {
      if (menu.classList.contains("is-open")) positionAuthDropdown(toggle, menu);
    });
    if (!menu._zombiePortalResize) {
      menu._zombiePortalResize = function () {
        if (!menu.classList.contains("is-open")) return;
        var btn =
          document.querySelector('.zombieAuth_toggle[aria-controls="' + menu.id + '"]') ||
          toggle;
        positionAuthDropdown(btn, menu);
      };
      window.addEventListener("resize", menu._zombiePortalResize);
      window.addEventListener("scroll", menu._zombiePortalResize, true);
    }
  }

  function syncAuthDropdownPortals() {
    $all(".zombieAuth_menu").forEach(function (menu) {
      if (menu.classList.contains("zombieAuth_dialog") || menu.classList.contains("zombieAuth_userMenu")) {
        return;
      }
      var toggle = document.querySelector(
        '.zombieAuth_toggle[aria-controls="' + menu.id + '"]'
      );
      if (menu.classList.contains("is-open") && !menu.classList.contains("ipsHide")) {
        if (toggle) portalAuthDropdown(toggle, menu);
      } else if (menu._zombieAuthHome || menu.parentElement === document.body) {
        clearAuthDropdownPortal(menu);
      }
    });
  }

  function wireAuthDropdownPortal() {
    if (document.documentElement._zombieAuthDropdownPortalWired) return;
    document.documentElement._zombieAuthDropdownPortalWired = true;

    document.addEventListener(
      "click",
      function () {
        requestAnimationFrame(syncAuthDropdownPortals);
      },
      true
    );

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") requestAnimationFrame(syncAuthDropdownPortals);
    });

    var prevClose = window.zombieAuthCloseAll;
    window.zombieAuthCloseAll = function () {
      if (typeof prevClose === "function") prevClose();
      requestAnimationFrame(syncAuthDropdownPortals);
    };
  }

  function wireUserMenu(signedIn) {
    if (!signedIn || signedIn._zombieUserMenuWired) return;
    signedIn._zombieUserMenuWired = true;

    signedIn.addEventListener("click", function (e) {
      var toggle = e.target.closest("#zombieAuthUserToggle");
      if (toggle) {
        e.preventDefault();
        e.stopPropagation();
        var menu = document.getElementById("zombieAuthUserMenu");
        var open = menu && !menu.classList.contains("is-open");
        closePanels();
        if (open) openUserMenu(toggle, menu);
        return;
      }
    });

    document.addEventListener("click", function (e) {
      var menu = document.getElementById("zombieAuthUserMenu");
      if (!menu || !menu.classList.contains("is-open")) return;
      if (e.target.closest("#zombieAuthUserMenu") || e.target.closest("#zombieAuthUserToggle")) {
        return;
      }
      closeUserMenu();
    });
  }

  function displayNameFromUser(user) {
    if (!user) return "User";
    var meta = user.user_metadata || {};
    return (
      meta.display_name ||
      meta.full_name ||
      meta.name ||
      meta.preferred_username ||
      (meta.custom_claims && meta.custom_claims.global_name) ||
      (user.email && user.email.split("@")[0]) ||
      "User"
    );
  }

  function colorFromId(id) {
    var palette = [
      "#8B48B5",
      "#5865F2",
      "#EA4335",
      "#10B981",
      "#F59E0B",
      "#8B48B5",
      "#EC4899",
      "#14B8A6",
      "#F97316",
      "#06B6D4",
    ];
    var hash = 0;
    var str = String(id || "user");
    for (var i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    return palette[Math.abs(hash) % palette.length];
  }

  function primaryProvider(user) {
    var identities = (user && user.identities) || [];
    for (var i = 0; i < identities.length; i++) {
      var p = identities[i] && identities[i].provider;
      if (p === "google" || p === "discord") return p;
    }
    if (identities.length && identities[0].provider) return identities[0].provider;
    return "email";
  }

  function oauthAvatarUrl(user) {
    if (!user) return null;
    var meta = user.user_metadata || {};
    var url = meta.avatar_url || meta.picture || null;
    if (url) return url;

    var identities = user.identities || [];
    for (var i = 0; i < identities.length; i++) {
      var data = (identities[i] && identities[i].identity_data) || {};
      if (data.avatar_url) return data.avatar_url;
      if (data.picture) return data.picture;
      // Discord CDN fallback
      if (identities[i].provider === "discord" && data.id && data.avatar) {
        return (
          "https://cdn.discordapp.com/avatars/" +
          data.id +
          "/" +
          data.avatar +
          ".png?size=64"
        );
      }
    }
    return null;
  }

  function avatarInfoFromUser(user) {
    var name = displayNameFromUser(user);
    var letter = (name.charAt(0) || "U").toUpperCase();
    var provider = primaryProvider(user);
    var imageUrl = oauthAvatarUrl(user);

    if ((provider === "google" || provider === "discord") && imageUrl) {
      return { type: "image", url: imageUrl, letter: letter, provider: provider };
    }

    return {
      type: "letter",
      letter: letter,
      color: colorFromId(user && user.id),
      provider: provider || "email",
    };
  }

  function applyAvatar(avatarEl, user) {
    if (!avatarEl || !user) return;
    var info = avatarInfoFromUser(user);
    avatarEl.className = "zombieAuth_avatar";
    avatarEl.style.backgroundImage = "";
    avatarEl.style.backgroundColor = "";
    avatarEl.textContent = "";
    avatarEl.removeAttribute("data-letter");

    if (info.type === "image" && info.url) {
      avatarEl.classList.add("zombieAuth_avatar--image");
      avatarEl.style.backgroundImage = 'url("' + info.url.replace(/"/g, "") + '")';
      avatarEl.setAttribute("aria-label", "Profile photo");
    } else {
      avatarEl.classList.add("zombieAuth_avatar--letter");
      avatarEl.style.backgroundColor = info.color;
      avatarEl.textContent = info.letter;
      avatarEl.setAttribute("aria-label", "Profile initial " + info.letter);
    }
  }

  var AUTH_HINT_KEY = "zombie_auth_hint";

  function readAuthHint() {
    try {
      var hint = JSON.parse(localStorage.getItem(AUTH_HINT_KEY) || "null");
      if (hint && typeof hint === "object" && (hint.userId || hint.name)) return hint;
    } catch (e) {}
    return null;
  }

  function clearAuthHint() {
    try {
      localStorage.removeItem(AUTH_HINT_KEY);
    } catch (e) {}
    document.documentElement.classList.remove("zombie-signed-in");
    if (document.body) document.body.classList.remove("zombie-signed-in");
  }

  function saveAuthHint(user) {
    if (!user) {
      clearAuthHint();
      return;
    }
    var name = displayNameFromUser(user);
    var info = avatarInfoFromUser(user);
    var payload = {
      v: 1,
      name: name,
      letter: info.letter || (name.charAt(0) || "U").toUpperCase(),
      color: info.color || colorFromId(user.id),
      avatar: info.type === "image" ? info.url || "" : "",
      userId: user.id || ""
    };
    try {
      localStorage.setItem(AUTH_HINT_KEY, JSON.stringify(payload));
    } catch (e) {}
    document.documentElement.classList.add("zombie-signed-in");
    if (document.body) document.body.classList.add("zombie-signed-in");
  }

  function wireSignOutOnce() {
    if (document.documentElement._zombieSignOutWired) return;
    document.documentElement._zombieSignOutWired = true;
    document.addEventListener("click", function (e) {
      if (!e.target.closest("#zombieAuthSignOut")) return;
      e.preventDefault();
      e.stopPropagation();
      signOut();
    });
  }

  function renderAuthNav(user) {
    var nav = document.getElementById("elUserNav");
    if (!nav) return;

    var signedOut = $all(".zombieAuth_guest", nav);
    var mobileGuests = $all(
      "#elSigninButton_mobile, #elRegisterButton_mobile, .zombieAuth_guest"
    );
    var signedIn = $("#zombieAuthSignedIn", nav);

    if (user) {
      saveAuthHint(user);
      signedOut.forEach(function (el) {
        el.style.display = "none";
      });
      mobileGuests.forEach(function (el) {
        el.style.display = "none";
      });
      if (!signedIn) {
        signedIn = document.createElement("li");
        signedIn.id = "zombieAuthSignedIn";
        signedIn.className = "zombieAuth_item zombieAuth_signedIn";
        signedIn.innerHTML =
          '<button type="button" class="zombieAuth_userBtn" id="zombieAuthUserToggle" aria-expanded="false" aria-controls="zombieAuthUserMenu">' +
          '<span class="zombieAuth_avatar" aria-hidden="true"></span>' +
          '<span class="zombieAuth_userName"></span> <i class="fa fa-caret-down"></i>' +
          "</button>" +
          '<div id="zombieAuthUserMenu" class="ipsMenu ipsMenu_auto ipsHide zombieAuth_menu zombieAuth_userMenu" role="menu">' +
          '<a class="zombieAuth_menuAction" href="/account/#overview" role="menuitem"><i class="fa fa-user" aria-hidden="true"></i><span>Profile</span></a>' +
          '<a class="zombieAuth_menuAction" href="/account/#overview" role="menuitem"><i class="fa fa-cog" aria-hidden="true"></i><span>Settings</span></a>' +
          '<button type="button" class="zombieAuth_menuAction" id="zombieAuthSignOut"><i class="fa fa-sign-out" aria-hidden="true"></i><span>Sign Out</span></button>' +
          "</div>";
        nav.appendChild(signedIn);
      } else {
        signedIn.classList.remove("zombieAuth_signedIn--boot");
        var btn = $("#zombieAuthUserToggle", signedIn);
        if (btn && !$(".zombieAuth_avatar", btn)) {
          var avatar = document.createElement("span");
          avatar.className = "zombieAuth_avatar";
          avatar.setAttribute("aria-hidden", "true");
          btn.insertBefore(avatar, btn.firstChild);
        }
        ensureUserMenuIcons(signedIn);
      }
      wireUserMenu(signedIn);
      wireSignOutOnce();
      signedIn.style.display = "";
      var nameEl = $(".zombieAuth_userName", signedIn);
      if (nameEl) nameEl.textContent = displayNameFromUser(user);
      applyAvatar($(".zombieAuth_avatar", signedIn), user);
    } else {
      clearAuthHint();
      signedOut.forEach(function (el) {
        el.style.display = "";
      });
      mobileGuests.forEach(function (el) {
        el.style.display = "";
      });
      if (signedIn) signedIn.style.display = "none";
    }
  }

  async function signOut() {
    var sb = ensureClient();
    if (!sb) return;
    await sb.auth.signOut();
    currentUser = null;
    clearAuthHint();
    renderAuthNav(null);
    closePanels();
  }

  function isEmailNotConfirmed(err) {
    var msg = String((err && err.message) || "").toLowerCase();
    var code = String((err && (err.code || err.error_code)) || "").toLowerCase();
    return code === "email_not_confirmed" || msg.indexOf("email not confirmed") !== -1;
  }

  function isEmailRateLimited(err) {
    var msg = String((err && err.message) || "").toLowerCase();
    var code = String((err && (err.code || err.error_code)) || "").toLowerCase();
    return (
      code === "over_email_send_rate_limit" ||
      msg.indexOf("rate limit") !== -1 ||
      msg.indexOf("too many requests") !== -1
    );
  }

  function signupRateLimitMessage() {
    return "Too many signup emails were sent. Wait a bit, then use Sign in — this account may already exist.";
  }

  async function signInAfterConfirm(email, password) {
    var sb = ensureClient();
    var login = await sb.auth.signInWithPassword({ email: email, password: password });
    if (login.error) return null;
    return login.data;
  }

  async function confirmSignupOnServer(userId, email) {
    var id = String(userId || "").trim();
    var addr = String(email || "").trim();
    if (!id || !addr) return false;
    try {
      var res = await fetch("/api/account/confirm-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: id, email: addr }),
      });
      var json = await res.json().catch(function () {
        return {};
      });
      return !!(res.ok && json && json.ok);
    } catch (e) {
      return false;
    }
  }

  async function finishSignupSession(email, password, user) {
    if (user && user.id) {
      var confirmed = await confirmSignupOnServer(user.id, email);
      if (confirmed) {
        var signed = await signInAfterConfirm(email, password);
        if (signed && signed.session) return signed;
      }
    }
    var login = await signInAfterConfirm(email, password);
    if (login && login.session) return login;
    return { user: user || null, session: null };
  }

  async function signInWithPassword(email, password) {
    var sb = ensureClient();
    if (!sb) throw new Error("Auth is not available.");
    var result = await sb.auth.signInWithPassword({ email: email, password: password });
    if (result.error) {
      if (isEmailNotConfirmed(result.error)) {
        throw new Error("Check your email to confirm your account, then sign in.");
      }
      throw result.error;
    }
    return result.data;
  }

  async function signUp(email, password, displayName, newsOptIn) {
    var sb = ensureClient();
    if (!sb) throw new Error("Auth is not available.");
    var alreadyIn = await signInAfterConfirm(email, password);
    if (alreadyIn && alreadyIn.session) return alreadyIn;
    var result = await sb.auth.signUp({
      email: email,
      password: password,
      options: {
        data: {
          display_name: displayName,
          full_name: displayName,
          news_opt_in: !!newsOptIn,
        },
        emailRedirectTo: window.location.href.split("#")[0],
      },
    });

    if (result.error) {
      var errMsg = String((result.error && result.error.message) || "").toLowerCase();
      if (isEmailRateLimited(result.error)) {
        throw new Error(signupRateLimitMessage());
      }
      if (errMsg.indexOf("already") !== -1 || errMsg.indexOf("registered") !== -1) {
        var existing = await finishSignupSession(email, password, null);
        if (existing && existing.session) return existing;
        throw new Error("An account with this email already exists. Sign in instead.");
      }
      throw result.error;
    }

    if (result.data && result.data.session) {
      return result.data;
    }

    var user = result.data && result.data.user;
    var identities = (user && user.identities) || [];
    if (user && identities.length === 0) {
      var retryExisting = await finishSignupSession(email, password, user);
      if (retryExisting && retryExisting.session) return retryExisting;
      throw new Error("An account with this email already exists. Sign in instead.");
    }

    return finishSignupSession(email, password, user);
  }

  async function oauth(provider, redirectTo) {
    var sb = ensureClient();
    if (!sb) throw new Error("Auth is not available.");
    var result = await sb.auth.signInWithOAuth({
      provider: provider,
      options: {
        redirectTo: redirectTo || window.location.href.split("#")[0],
      },
    });
    if (result.error) throw result.error;
  }

  async function getSession() {
    var sb = ensureClient();
    if (!sb) return { data: { session: null }, error: new Error("Auth is not available.") };
    return sb.auth.getSession();
  }

  function onAuthStateChange(callback) {
    var sb = ensureClient();
    if (!sb || typeof callback !== "function") return { data: { subscription: null } };
    return sb.auth.onAuthStateChange(callback);
  }

  async function resetPassword(email) {
    var sb = ensureClient();
    if (!sb) throw new Error("Auth is not available.");
    var result = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/",
    });
    if (result.error) throw result.error;
  }

  window.zombieAuth = {
    getClient: ensureClient,
    getSession: getSession,
    getUser: function () {
      return currentUser;
    },
    signUp: signUp,
    signInWithPassword: signInWithPassword,
    oauth: oauth,
    signOut: signOut,
    resetPassword: resetPassword,
    onAuthStateChange: onAuthStateChange,
    displayNameFromUser: displayNameFromUser,
  };

  function wireSignIn() {
    var menu = document.getElementById("elUserSignIn_menu");
    if (!menu) return;
    var form = $("form", menu);
    var msg = ensureMsg($(".ipsForm_vertical", menu) || form, "zombieAuthSignInMsg");
    var submit = document.getElementById("elSignIn_submit");
    var forgot = $(".ipsType_small a", menu);

    if (form) {
      form.addEventListener("submit", async function (e) {
        e.preventDefault();
        showMsg(msg, "");
        var auth = ($('input[name="auth"]', form) || {}).value || "";
        var password = ($('input[name="password"]', form) || {}).value || "";
        auth = auth.trim();
        if (!auth || !password) {
          showMsg(msg, "Enter your email and password.", "error");
          return;
        }
        if (auth.indexOf("@") === -1) {
          showMsg(msg, "Please sign in with your email address.", "error");
          return;
        }
        setBusy(submit, true, "Signing in…");
        try {
          await signInWithPassword(auth, password);
          showMsg(msg, "Signed in successfully.", "ok");
          closePanels();
        } catch (err) {
          showMsg(msg, (err && err.message) || "Sign in failed.", "error");
        } finally {
          setBusy(submit, false);
        }
      });
    }

    if (forgot) {
      forgot.addEventListener("click", async function (e) {
        e.preventDefault();
        showMsg(msg, "");
        var auth = (($('input[name="auth"]', form) || {}).value || "").trim();
        if (!auth || auth.indexOf("@") === -1) {
          showMsg(msg, "Enter your email above, then click Forgot password.", "error");
          return;
        }
        try {
          await resetPassword(auth);
          showMsg(msg, "Password reset email sent. Check your inbox.", "ok");
        } catch (err) {
          showMsg(msg, (err && err.message) || "Could not send reset email.", "error");
        }
      });
    }

    function bindOAuth(buttons, messageEl) {
      buttons.forEach(function (btn) {
        btn.removeAttribute("aria-disabled");
        btn.addEventListener("click", async function (e) {
          e.preventDefault();
          showMsg(messageEl, "");
          var provider =
            btn.getAttribute("data-zombie-oauth") ||
            ((btn.textContent || "").toLowerCase().indexOf("google") !== -1 ? "google" : "discord");
          try {
            await oauth(provider);
          } catch (err) {
            showMsg(
              messageEl,
              (err && err.message) ||
                "Social login failed. Enable " + provider + " in Supabase Auth providers.",
              "error"
            );
          }
        });
      });
    }

    bindOAuth($all(".ipsSocial", menu), msg);
  }

  function wireSignUp() {
    var dialog = document.getElementById("elRegisterButton_menu");
    if (!dialog) return;
    var form = $("form.zombieAuth_form", dialog) || $("form", dialog);
    var fieldsWrap = $(".ipsPadding", form) || form;
    var msg = ensureMsg(fieldsWrap, "zombieAuthSignUpMsg");
    var submit = document.getElementById("elSignUp_submit");

    if (form) {
      form.addEventListener("submit", async function (e) {
        e.preventDefault();
        showMsg(msg, "");
        var username = ((document.getElementById("elInput_username") || {}).value || "").trim();
        var email = ((document.getElementById("elInput_email_address") || {}).value || "").trim();
        var password = (document.getElementById("elInput_password") || {}).value || "";
        var confirm = (document.getElementById("elInput_password_confirm") || {}).value || "";
        var terms = document.getElementById("check_reg_agreed_terms");
        var news = document.getElementById("check_reg_admin_mails");

        if (!username) {
          showMsg(msg, "Display name is required.", "error");
          return;
        }
        if (!email || email.indexOf("@") === -1) {
          showMsg(msg, "A valid email address is required.", "error");
          return;
        }
        if (password.length < 6) {
          showMsg(msg, "Password must be at least 6 characters.", "error");
          return;
        }
        if (password !== confirm) {
          showMsg(msg, "Passwords do not match.", "error");
          return;
        }
        if (!terms || !terms.checked) {
          showMsg(msg, "You must agree to the Terms of Use.", "error");
          return;
        }

        setBusy(submit, true, "Creating account…");
        try {
          var data = await signUp(email, password, username, !!(news && news.checked));
          if (data && data.session && data.session.user) {
            currentUser = data.session.user;
            renderAuthNav(currentUser);
            showMsg(msg, "Account created. You’re signed in.", "ok");
            closePanels();
          } else {
            showMsg(
              msg,
              "Account created. Check your email to confirm, then sign in.",
              "ok"
            );
          }
        } catch (err) {
          showMsg(msg, (err && err.message) || "Registration failed.", "error");
        } finally {
          setBusy(submit, false);
        }
      });
    }

    (function bindOAuth(buttons, messageEl) {
      buttons.forEach(function (btn) {
        btn.removeAttribute("aria-disabled");
        btn.addEventListener("click", async function (e) {
          e.preventDefault();
          showMsg(messageEl, "");
          var provider =
            btn.getAttribute("data-zombie-oauth") ||
            ((btn.textContent || "").toLowerCase().indexOf("google") !== -1 ? "google" : "discord");
          try {
            await oauth(provider);
          } catch (err) {
            showMsg(
              messageEl,
              (err && err.message) ||
                "Social login failed. Enable " + provider + " in Supabase Auth providers.",
              "error"
            );
          }
        });
      });
    })($all("#elRegisterSocial .ipsSocial", dialog), msg);
  }

  // The header / mobile "Sign In" and "Sign Up" buttons (and any link with data-zombie-auth-link) go to the full
  // /login/ and /register/ pages; ?next= brings the visitor back to the page they were on.
  function wireAuthPageLinks() {
    var here = window.location.pathname + window.location.search + window.location.hash;
    if (/^\/(login|register)(\/|$)/.test(window.location.pathname)) return;
    $all(
      "#elUserSignIn, #elRegisterButton, #elSigninButton_mobile, #elRegisterButton_mobile, a[data-zombie-auth-link]"
    ).forEach(function (a) {
      var base = (a.getAttribute("href") || "").split("?")[0];
      if (base !== "/login/" && base !== "/register/") return;
      a.setAttribute("href", base + "?next=" + encodeURIComponent(here));
    });
  }

  function markGuestItems() {
    var signIn = document.getElementById("elSignInLink");
    var register = document.getElementById("elRegisterWrap");
    var mobileSignIn = document.getElementById("elSigninButton_mobile");
    var mobileRegister = document.getElementById("elRegisterButton_mobile");
    if (signIn) signIn.classList.add("zombieAuth_guest");
    if (register) register.classList.add("zombieAuth_guest");
    if (mobileSignIn) mobileSignIn.classList.add("zombieAuth_guest");
    if (mobileRegister) mobileRegister.classList.add("zombieAuth_guest");
  }

  function ensureUserMenuIcons(root) {
    var menu = $("#zombieAuthUserMenu", root);
    if (!menu) return;
    $all("a.zombieAuth_menuAction[href='/account/#overview']", menu).forEach(function (el, idx) {
      if (el.querySelector("i.fa")) return;
      var icon = idx === 0 ? "fa-user" : "fa-cog";
      var text = (el.textContent || "").trim() || (idx === 0 ? "Profile" : "Settings");
      el.innerHTML = '<i class="fa ' + icon + '" aria-hidden="true"></i><span>' + text + "</span>";
    });
    var signOut = $("#zombieAuthSignOut", menu);
    if (signOut && !signOut.querySelector("i.fa")) {
      var outText = (signOut.textContent || "").trim() || "Sign Out";
      signOut.innerHTML =
        '<i class="fa fa-sign-out" aria-hidden="true"></i><span>' + outText + "</span>";
    }
  }

  function ensureAuthStackCss() {
    if (document.getElementById("zombie-auth-stack-css")) return;
    var style = document.createElement("style");
    style.id = "zombie-auth-stack-css";
    style.textContent =
      "#zombieAuthUserMenu.zombieAuth_userMenu.is-open," +
      ".zombieAuth_menu.ipsMenu.is-open:not(.zombieAuth_dialog){" +
      "display:block !important;" +
      "position:fixed !important;" +
      "z-index:200000 !important;" +
      "}" +
      "#zombieAuthUserMenu.zombieAuth_userMenu.is-open{" +
      "min-width:180px !important;" +
      "width:auto !important;" +
      "padding:8px !important;" +
      "overflow:visible !important;" +
      "}" +
      "#zombieAuthUserMenu .zombieAuth_menuAction{" +
      "display:flex !important;align-items:center;gap:10px;width:100%;text-align:left;" +
      "background:transparent;border:0;color:#fff;padding:10px 12px;border-radius:5px;" +
      "cursor:pointer;font-weight:600;text-decoration:none;box-sizing:border-box;font:inherit;" +
      "}" +
      "#zombieAuthUserMenu .zombieAuth_menuAction > i{" +
      "width:1.1em;text-align:center;opacity:.9;flex-shrink:0;" +
      "}" +
      "#zombieAuthUserMenu .zombieAuth_menuAction:hover{background:rgba(255,255,255,.06);color:#8B48B5;}" +
      ".headerRow_primary,.headerRow_secondary,#theme-header,.theme-header__wrapper{" +
      "overflow:visible !important;" +
      "}";
    document.head.appendChild(style);
  }

  async function initSession() {
    var sb = ensureClient();
    if (!sb) return;
    if (readAuthHint()) {
      document.documentElement.classList.add("zombie-signed-in");
      if (document.body) document.body.classList.add("zombie-signed-in");
    }
    var sessionRes = await sb.auth.getSession();
    currentUser = sessionRes.data && sessionRes.data.session ? sessionRes.data.session.user : null;
    renderAuthNav(currentUser);
    sb.auth.onAuthStateChange(function (_event, session) {
      currentUser = session && session.user ? session.user : null;
      renderAuthNav(currentUser);
    });
  }

  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  ready(function () {
    ensureAuthStackCss();
    wireAuthPageLinks();
    window.addEventListener("hashchange", wireAuthPageLinks);
    markGuestItems();
    wireAuthDropdownPortal();
    wireSignOutOnce();
    wireSignIn();
    wireSignUp();
    initSession();
  });
})();
