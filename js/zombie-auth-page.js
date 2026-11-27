// /login/ and /register/: full-page sign in and sign up. Uses the same zombie.gg accounts as the header menus
// (window.zombieAuth from /zombie-supabase-auth.js), so nothing about how accounts work changes.
//
// ?next=/some/path sends the visitor back there afterwards (only paths on zombie.gg itself); default /account/.
(function () {
  "use strict";

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // Only same-site paths: "/x" yes, "//evil.com", "/\evil.com" or "https://…" no.
  function nextPath() {
    var raw = "";
    try { raw = new URLSearchParams(window.location.search).get("next") || ""; } catch (e) {}
    if (!/^\/(?![\/\\])/.test(raw) || /[\u0000-\u001f]/.test(raw)) return "/account/";
    if (/^\/(login|register)(\/|$|\?)/.test(raw)) return "/account/";
    return raw;
  }
  var NEXT = nextPath();

  function go() { window.location.replace(NEXT); }

  function showMsg(el, text, type) {
    if (!el) return;
    el.textContent = text || "";
    el.className = "kaMsg" + (text ? " kaMsg--" + (type || "error") : "");
  }

  function busy(btn, on, label) {
    if (!btn) return;
    if (on) {
      btn.setAttribute("data-label", btn.textContent);
      btn.textContent = label || "Please wait…";
      btn.disabled = true;
    } else {
      btn.textContent = btn.getAttribute("data-label") || btn.textContent;
      btn.disabled = false;
    }
  }

  function auth() { return window.zombieAuth || null; }

  // The links between the two pages keep ?next=.
  function keepNext() {
    if (NEXT === "/account/") return;
    $all("[data-ka-keepnext]").forEach(function (a) {
      a.href = a.getAttribute("href").split("?")[0] + "?next=" + encodeURIComponent(NEXT);
    });
  }

  function wireEyes() {
    $all(".kaEye").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var input = btn.parentNode.querySelector("input");
        if (!input) return;
        var show = input.type === "password";
        input.type = show ? "text" : "password";
        btn.setAttribute("aria-pressed", show ? "true" : "false");
        btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
      });
    });
  }

  function wireOauth(msg) {
    $all("[data-ka-oauth]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        showMsg(msg, "");
        var a = auth();
        if (!a) { showMsg(msg, "Sign in is not available right now. Please reload the page."); return; }
        try {
          await a.oauth(btn.getAttribute("data-ka-oauth"), window.location.origin + NEXT);
        } catch (err) {
          showMsg(msg, (err && err.message) || "That sign in option did not work. Please try again.");
        }
      });
    });
  }

  function wireLogin(form) {
    var msg = $("[data-ka-msg]", form);
    var btn = $("button[type=submit]", form);
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      showMsg(msg, "");
      var email = (form.email.value || "").trim();
      var password = form.password.value || "";
      if (!email || email.indexOf("@") === -1) { showMsg(msg, "Enter the email address of your account."); form.email.focus(); return; }
      if (!password) { showMsg(msg, "Enter your password."); form.password.focus(); return; }
      var a = auth();
      if (!a) { showMsg(msg, "Sign in is not available right now. Please reload the page."); return; }
      busy(btn, true, "Signing in…");
      try {
        await a.signInWithPassword(email, password);
        showMsg(msg, "Signed in. Taking you there…", "ok");
        go();
      } catch (err) {
        var text = (err && err.message) || "";
        if (/invalid login credentials/i.test(text)) text = "Wrong email or password.";
        showMsg(msg, text || "Sign in failed. Please try again.");
        busy(btn, false);
      }
    });

    var forgot = $("[data-ka-forgot]");
    if (forgot) {
      forgot.addEventListener("click", async function (e) {
        e.preventDefault();
        showMsg(msg, "");
        var email = (form.email.value || "").trim();
        if (!email || email.indexOf("@") === -1) {
          showMsg(msg, "Enter your email address above, then click “Forgot password?” again.");
          form.email.focus();
          return;
        }
        var a = auth();
        if (!a) { showMsg(msg, "Sign in is not available right now. Please reload the page."); return; }
        try {
          await a.resetPassword(email);
          showMsg(msg, "If an account exists for " + email + ", a password reset email is on its way. Check your inbox and spam folder.", "ok");
        } catch (err) {
          showMsg(msg, (err && err.message) || "Could not send the reset email. Please try again in a minute.");
        }
      });
    }
    wireOauth(msg);
  }

  function wireRegister(form) {
    var msg = $("[data-ka-msg]", form);
    var btn = $("button[type=submit]", form);
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      showMsg(msg, "");
      if ((form.company.value || "").trim()) return; // spam trap filled in: do nothing
      var name = (form.name.value || "").trim();
      var email = (form.email.value || "").trim();
      var password = form.password.value || "";
      var confirm = form.confirm.value || "";
      if (name.length < 2) { showMsg(msg, "Choose a display name (at least 2 characters)."); form.name.focus(); return; }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showMsg(msg, "Enter a valid email address."); form.email.focus(); return; }
      if (password.length < 8) { showMsg(msg, "Your password needs at least 8 characters."); form.password.focus(); return; }
      if (password !== confirm) { showMsg(msg, "The two passwords do not match."); form.confirm.focus(); return; }
      if (!form.terms.checked) { showMsg(msg, "Please agree to the Terms of Use to create your account."); return; }
      var a = auth();
      if (!a) { showMsg(msg, "Sign up is not available right now. Please reload the page."); return; }
      busy(btn, true, "Creating your account…");
      try {
        var data = await a.signUp(email, password, name, !!form.news.checked);
        if (data && data.session) {
          showMsg(msg, "Account created. You're signed in.", "ok");
          go();
          return;
        }
        showMsg(msg, "Account created! Check your email (" + email + ") to confirm it, then sign in.", "ok");
        busy(btn, false);
      } catch (err) {
        showMsg(msg, (err && err.message) || "Sign up failed. Please try again.");
        busy(btn, false);
      }
    });
    wireOauth(msg);
  }

  function start() {
    keepNext();
    wireEyes();
    var login = $("form[data-ka-form=login]");
    var register = $("form[data-ka-form=register]");
    if (login) wireLogin(login);
    if (register) wireRegister(register);

    // Already signed in (or just back from Discord / Google / the confirmation email): go straight on.
    var a = auth();
    if (a && a.getSession) {
      a.getSession().then(function (r) {
        if (r && r.data && r.data.session) go();
      }).catch(function () {});
      if (a.onAuthStateChange) {
        a.onAuthStateChange(function (event, session) {
          if (session && event === "SIGNED_IN") go();
        });
      }
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
