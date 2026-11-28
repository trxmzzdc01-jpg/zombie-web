(function () {
  var loginView = document.getElementById("loginView");
  var appView = document.getElementById("appView");
  var data = null;
  var activeTopicId = "";

  var PROFILES = [
    {
      id: "methax",
      name: "Methax",
      role: "Zombie Services Owner",
      avatar: "/images/avatars/methax.webp",
      soon: false
    },
    {
      id: "trx",
      name: "Trx",
      role: "Zombie Administrator",
      avatar: "/images/avatars/trx.png",
      soon: false
    }
  ];

  var GAMES = [
    "Fortnite",
    "Rust",
    "ARC Raiders",
    "Valorant",
    "Apex Legends",
    "Warzone",
    "R6",
    "Rob Run",
    "HWID Spoofer",
    "AI Aimbot"
  ];

  var ICONS = [
    { cls: "fa-folder", label: "Folder" },
    { cls: "fa-bullhorn", label: "News" },
    { cls: "fa-newspaper", label: "Announce" },
    { cls: "fa-arrows-rotate", label: "Updates" },
    { cls: "fa-headset", label: "Support" },
    { cls: "fa-comments", label: "Community" },
    { cls: "fa-sliders", label: "Configs" },
    { cls: "fa-circle-play", label: "Videos" },
    { cls: "fa-pen-nib", label: "Blogs" },
    { cls: "fa-star", label: "Star" },
    { cls: "fa-fire", label: "Fire" },
    { cls: "fa-shield-halved", label: "Shield" },
    { cls: "fa-gamepad", label: "Games" },
    { cls: "fa-rocket", label: "Rocket" },
    { cls: "fa-wrench", label: "Tools" },
    { cls: "fa-book", label: "Guide" }
  ];

  function $(id) {
    return document.getElementById(id);
  }

  function show(el, on) {
    if (!el) return;
    el.hidden = !on;
  }

  function apiUrl(path) {
    // Hit the serverless function directly — avoids trailingSlash 308s breaking POST.
    var clean = String(path || "").replace(/\/+$/, "") || "/api/forums";
    return "/api/forums-api/?path=" + encodeURIComponent(clean);
  }

  async function api(path, opts) {
    opts = opts || {};
    var res;
    try {
      res = await fetch(apiUrl(path), {
        method: opts.method || "GET",
        headers: opts.body ? { "Content-Type": "application/json" } : undefined,
        body: opts.body ? JSON.stringify(opts.body) : undefined,
        credentials: "same-origin",
        redirect: "follow"
      });
    } catch (e) {
      throw new Error("Cannot reach forums API");
    }
    var json = await res.json().catch(function () {
      return {};
    });
    if (!res.ok) {
      var err = new Error((json && json.error) || res.statusText || "Request failed");
      err.status = res.status;
      throw err;
    }
    return json;
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }
  function escapeAttr(s) {
    return escapeHtml(s).replace(/"/g, "&quot;");
  }

  function htmlToPlain(html) {
    var tmp = String(html || "");
    tmp = tmp.replace(/<div class="kf-player"[\s\S]*?<\/div>/gi, "");
    tmp = tmp.replace(/<br\s*\/?>/gi, "\n");
    tmp = tmp.replace(/<\/p>/gi, "\n\n");
    tmp = tmp.replace(/<\/div>/gi, "\n");
    tmp = tmp.replace(/<[^>]+>/g, "");
    tmp = tmp
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"');
    return tmp.replace(/\n{3,}/g, "\n\n").trim();
  }

  function plainToHtml(text) {
    var t = String(text || "").trim();
    if (!t) return "<p></p>";
    return t
      .split(/\n{2,}/)
      .map(function (block) {
        return (
          "<p>" +
          escapeHtml(block).replace(/\n/g, "<br>") +
          "</p>"
        );
      })
      .join("\n");
  }

  function groups() {
    return (data.categories || []).filter(function (c) {
      return c.isGroup;
    });
  }
  function sections() {
    return (data.categories || []).filter(function (c) {
      return !c.isGroup;
    });
  }
  function catById(id) {
    return (data.categories || []).find(function (c) {
      return c.id === id;
    });
  }

  function profileByName(name) {
    var want = String(name || "").toLowerCase();
    return (
      PROFILES.find(function (p) {
        return p.name.toLowerCase() === want;
      }) || PROFILES[0]
    );
  }

  function setProfileTargets(picker, profile) {
    var authorId = picker.getAttribute("data-target-author");
    var avatarId = picker.getAttribute("data-target-avatar");
    var roleId = picker.getAttribute("data-target-role");
    if (authorId && $(authorId)) $(authorId).value = profile.name;
    if (avatarId && $(avatarId)) $(avatarId).value = profile.avatar;
    if (roleId && $(roleId)) $(roleId).value = profile.role;
    picker.querySelectorAll(".pick").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-profile") === profile.id);
    });
  }

  function renderProfilePickers() {
    document.querySelectorAll(".picker--profiles").forEach(function (picker) {
      var authorId = picker.getAttribute("data-target-author");
      var current = profileByName($(authorId) && $(authorId).value);
      picker.innerHTML = PROFILES.map(function (p) {
        return (
          '<button type="button" class="pick' +
          (p.id === current.id ? " is-active" : "") +
          (p.soon ? " is-soon" : "") +
          '" data-profile="' +
          escapeAttr(p.id) +
          '">' +
          '<img class="pick__avatar" src="' +
          escapeAttr(p.avatar) +
          '" alt="' +
          escapeAttr(p.name) +
          '">' +
          '<span class="pick__name">' +
          escapeHtml(p.name) +
          "</span>" +
          '<span class="pick__meta">' +
          escapeHtml(p.role) +
          "</span></button>"
        );
      }).join("");
    });
  }

  function renderGamePicker(selected) {
    var picker = $("showcaseGamePicker");
    if (!picker) return;
    var current = selected || $("showcaseTag").value || "Fortnite";
    if (GAMES.indexOf(current) === -1) current = "Fortnite";
    $("showcaseTag").value = current;
    picker.innerHTML = GAMES.map(function (g) {
      return (
        '<button type="button" class="pick pick--game' +
        (g === current ? " is-active" : "") +
        '" data-game="' +
        escapeAttr(g) +
        '">' +
        escapeHtml(g) +
        "</button>"
      );
    }).join("");
  }

  function renderIconPicker(selected) {
    var picker = $("catIconPicker");
    if (!picker) return;
    var current = String(selected || $("catIcon").value || "fa-folder").replace(/^fa-solid\s+|^fa-/, "");
    if (current.indexOf("fa-") !== 0) current = "fa-" + current.replace(/^fa-/, "");
    // normalize to fa-xxx
    if (current.indexOf("fa-") !== 0) current = "fa-" + current;
    $("catIcon").value = current;
    picker.innerHTML = ICONS.map(function (icon) {
      var active = icon.cls === current;
      return (
        '<button type="button" class="pick pick--icon' +
        (active ? " is-active" : "") +
        '" data-icon="' +
        escapeAttr(icon.cls) +
        '" title="' +
        escapeAttr(icon.label) +
        '">' +
        '<span class="pick__icon"><i class="fa-solid ' +
        escapeAttr(icon.cls) +
        '"></i></span>' +
        '<span class="pick__icon-label">' +
        escapeHtml(icon.label) +
        "</span></button>"
      );
    }).join("");
  }

  function setPanel(name) {
    document.querySelectorAll(".nav-btn").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-panel") === name);
    });
    document.querySelectorAll("[data-panel-view]").forEach(function (panel) {
      panel.classList.toggle(
        "is-active",
        panel.getAttribute("data-panel-view") === name
      );
    });
  }

  function fillForumSelects() {
    var opts = sections()
      .slice()
      .sort(function (a, b) {
        return (a.order || 0) - (b.order || 0);
      })
      .map(function (c) {
        var parent = catById(c.parentId);
        var label = (parent ? parent.title + " → " : "") + c.title;
        return '<option value="' + escapeAttr(c.id) + '">' + escapeHtml(label) + "</option>";
      })
      .join("");
    $("forumId").innerHTML = opts;

    var filter = $("topicFilter");
    var current = filter.value;
    filter.innerHTML =
      '<option value="">All categories</option>' +
      sections()
        .map(function (c) {
          return (
            '<option value="' +
            escapeAttr(c.id) +
            '">' +
            escapeHtml(c.title) +
            "</option>"
          );
        })
        .join("");
    filter.value = current;

    $("catParent").innerHTML = groups()
      .map(function (g) {
        return (
          '<option value="' +
          escapeAttr(g.id) +
          '">' +
          escapeHtml(g.title) +
          "</option>"
        );
      })
      .join("");
  }

  function renderTopics() {
    var filter = $("topicFilter").value;
    var list = $("topicList");
    var topics = (data.topics || [])
      .slice()
      .filter(function (t) {
        return !filter || t.forumId === filter;
      })
      .sort(function (a, b) {
        return (
          new Date(b.updatedAt || b.createdAt) -
          new Date(a.updatedAt || a.createdAt)
        );
      });
    if (!topics.length) {
      list.innerHTML = '<p class="muted">No topics in this view.</p>';
      return;
    }
    list.innerHTML = topics
      .map(function (t) {
        var forum = catById(t.forumId);
        return (
          '<div class="item' +
          (String(t.id) === String(activeTopicId) ? " is-active" : "") +
          '" data-edit="' +
          t.id +
          '" role="button" tabindex="0">' +
          "<div><strong>" +
          escapeHtml(t.title) +
          '</strong><div class="meta">' +
          escapeHtml((forum && forum.title) || t.forumId) +
          " · " +
          escapeHtml(t.author || "Methax") +
          (t.pinned ? " · pinned" : "") +
          " · #" +
          t.id +
          "</div></div>" +
          "<span>Edit</span>" +
          "</div>"
        );
      })
      .join("");
  }

  function renderCats() {
    var tree = $("catList");
    var html = "";
    groups()
      .slice()
      .sort(function (a, b) {
        return (a.order || 0) - (b.order || 0);
      })
      .forEach(function (g) {
        html +=
          '<div class="cat-group" data-cat="' +
          escapeAttr(g.id) +
          '">' +
          '<div class="cat-group__head">' +
          '<input type="text" value="' +
          escapeAttr(g.title) +
          '" data-field="title">' +
          '<span class="pill">group</span>' +
          '<button type="button" class="btn ghost sm" data-save-cat="' +
          escapeAttr(g.id) +
          '">Save</button>' +
          '<button type="button" class="btn danger sm" data-del-cat="' +
          escapeAttr(g.id) +
          '">Delete</button>' +
          "</div><div class=\"cat-children\">";

        (g.children || []).forEach(function (childId) {
          var c = catById(childId);
          if (!c) return;
          html +=
            '<div class="cat-row" data-cat="' +
            escapeAttr(c.id) +
            '">' +
            '<input type="text" value="' +
            escapeAttr(c.title) +
            '" data-field="title">' +
            '<select data-field="parentId">' +
            groups()
              .map(function (pg) {
                return (
                  '<option value="' +
                  escapeAttr(pg.id) +
                  '"' +
                  (pg.id === c.parentId ? " selected" : "") +
                  ">" +
                  escapeHtml(pg.title) +
                  "</option>"
                );
              })
              .join("") +
            "</select>" +
            '<button type="button" class="btn ghost sm" data-save-cat="' +
            escapeAttr(c.id) +
            '">Save</button>' +
            '<button type="button" class="btn danger sm" data-del-cat="' +
            escapeAttr(c.id) +
            '">Delete</button>' +
            "</div>";
        });
        html += "</div></div>";
      });

    sections().forEach(function (c) {
      if (c.parentId && catById(c.parentId)) return;
      html +=
        '<div class="cat-group"><div class="cat-row" data-cat="' +
        escapeAttr(c.id) +
        '">' +
        '<input type="text" value="' +
        escapeAttr(c.title) +
        '" data-field="title">' +
        '<span class="pill">section</span>' +
        '<button type="button" class="btn ghost sm" data-save-cat="' +
        escapeAttr(c.id) +
        '">Save</button>' +
        '<button type="button" class="btn danger sm" data-del-cat="' +
        escapeAttr(c.id) +
        '">Delete</button>' +
        "</div></div>";
    });

    tree.innerHTML = html || '<p class="muted">No categories yet.</p>';
  }

  function resetForm() {
    activeTopicId = "";
    $("topicId").value = "";
    $("editorTitle").textContent = "New topic";
    $("title").value = "";
    $("pinned").checked = false;
    $("youtubeUrl").value = "";
    $("bodyHtml").value = "";
    setProfileTargets($("topicProfilePicker"), PROFILES[0]);
    show($("deleteBtn"), false);
    show($("saveOk"), false);
    show($("saveErr"), false);
    if ($("forumId").options.length) $("forumId").selectedIndex = 0;
    renderTopics();
  }

  function loadTopic(id) {
    var t = (data.topics || []).find(function (x) {
      return String(x.id) === String(id);
    });
    if (!t) return;
    activeTopicId = String(t.id);
    $("topicId").value = t.id;
    $("editorTitle").textContent = "Edit #" + t.id;
    $("title").value = t.title;
    $("forumId").value = t.forumId;
    $("pinned").checked = !!t.pinned;
    $("youtubeUrl").value = "";
    $("bodyHtml").value = htmlToPlain(t.bodyHtml || "");
    setProfileTargets($("topicProfilePicker"), profileByName(t.author));
    show($("deleteBtn"), true);
    show($("saveOk"), false);
    show($("saveErr"), false);
    renderTopics();
  }

  function showcaseYoutubeUrl(t) {
    if (t.youtubeId) return "https://www.youtube.com/watch?v=" + t.youtubeId;
    var m = String(t.bodyHtml || "").match(
      /(?:youtu\.be\/|youtube\.com\/(?:watch\?.*?v=|embed\/))([A-Za-z0-9_-]{6,})/
    );
    return m ? "https://www.youtube.com/watch?v=" + m[1] : "";
  }

  function renderShowcases() {
    var list = $("showcaseList");
    if (!list) return;
    var items = (data.topics || [])
      .filter(function (t) {
        return t.forumId === "product-showcases";
      })
      .slice()
      .sort(function (a, b) {
        return (
          new Date(b.updatedAt || b.createdAt) -
          new Date(a.updatedAt || a.createdAt)
        );
      });
    if (!items.length) {
      list.innerHTML = '<p class="muted">No videos yet. Add one on the left.</p>';
      return;
    }
    list.innerHTML = items
      .map(function (t) {
        return (
          '<div class="item' +
          (String(t.id) === String($("showcaseId").value) ? " is-active" : "") +
          '" data-showcase="' +
          t.id +
          '" role="button" tabindex="0">' +
          "<div><strong>" +
          escapeHtml(t.title) +
          '</strong><div class="meta">' +
          escapeHtml((t.tags && t.tags[0]) || t.game || "Fortnite") +
          " · " +
          escapeHtml(t.author || "Methax") +
          (t.pinned ? " · pinned" : "") +
          " · #" +
          t.id +
          "</div></div><span>Edit</span></div>"
        );
      })
      .join("");
  }

  function resetShowcaseForm() {
    $("showcaseId").value = "";
    $("showcaseTitle").value = "";
    $("showcaseYoutube").value = "";
    $("showcasePinned").checked = true;
    setProfileTargets($("showcaseProfilePicker"), PROFILES[0]);
    renderGamePicker("Fortnite");
    show($("showcaseDeleteBtn"), false);
    show($("showcaseOk"), false);
    show($("showcaseErr"), false);
    renderShowcases();
  }

  function loadShowcase(id) {
    var t = (data.topics || []).find(function (x) {
      return String(x.id) === String(id);
    });
    if (!t) return;
    $("showcaseId").value = t.id;
    $("showcaseTitle").value = t.title;
    $("showcaseYoutube").value = showcaseYoutubeUrl(t);
    $("showcasePinned").checked = !!t.pinned;
    setProfileTargets($("showcaseProfilePicker"), profileByName(t.author));
    renderGamePicker((t.tags && t.tags[0]) || t.game || "Fortnite");
    show($("showcaseDeleteBtn"), true);
    show($("showcaseOk"), false);
    show($("showcaseErr"), false);
    renderShowcases();
  }

  async function refresh() {
    data = await api("/api/forums");
    fillForumSelects();
    renderTopics();
    renderShowcases();
    renderCats();
    renderProfilePickers();
    renderGamePicker($("showcaseTag") && $("showcaseTag").value);
    renderIconPicker($("catIcon").value);
  }

  async function enterApp() {
    show(loginView, false);
    show(appView, true);
    try {
      await refresh();
      resetForm();
      resetShowcaseForm();
      setPanel("topics");
    } catch (err) {
      show(appView, false);
      show(loginView, true);
      throw err;
    }
  }

  document.querySelectorAll(".nav-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      setPanel(btn.getAttribute("data-panel"));
    });
  });

  document.addEventListener("click", function (e) {
    var profileBtn = e.target.closest("[data-profile]");
    if (profileBtn) {
      var picker = profileBtn.closest(".picker--profiles");
      var profile = PROFILES.find(function (p) {
        return p.id === profileBtn.getAttribute("data-profile");
      });
      if (picker && profile) setProfileTargets(picker, profile);
      return;
    }
    var iconBtn = e.target.closest("[data-icon]");
    if (iconBtn) {
      var icon = iconBtn.getAttribute("data-icon");
      $("catIcon").value = icon;
      $("catIcon").dataset.touched = "1";
      renderIconPicker(icon);
      return;
    }
    var gameBtn = e.target.closest("[data-game]");
    if (gameBtn) {
      renderGamePicker(gameBtn.getAttribute("data-game"));
    }
  });

  $("loginForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    e.stopPropagation();
    show($("loginErr"), false);
    var btn = $("loginForm").querySelector('button[type="submit"]');
    if (btn) {
      btn.disabled = true;
      btn.textContent = "…";
    }
    try {
      await api("/api/forums/admin/login", {
        method: "POST",
        body: { password: String($("password").value || "") }
      });
      await enterApp();
    } catch (err) {
      $("loginErr").textContent = err.message || "Login failed";
      show($("loginErr"), true);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Enter";
      }
    }
  });

  $("logoutBtn").addEventListener("click", async function () {
    await api("/api/forums/admin/logout", { method: "POST" });
    show(appView, false);
    show(loginView, true);
  });

  $("newTopicBtn").addEventListener("click", function () {
    setPanel("topics");
    resetForm();
  });
  $("resetBtn").addEventListener("click", resetForm);
  $("topicFilter").addEventListener("change", renderTopics);

  $("topicList").addEventListener("click", function (e) {
    var row = e.target.closest("[data-edit]");
    if (!row) return;
    loadTopic(row.getAttribute("data-edit"));
  });
  $("topicList").addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    var row = e.target.closest("[data-edit]");
    if (!row) return;
    e.preventDefault();
    loadTopic(row.getAttribute("data-edit"));
  });

  $("topicForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    show($("saveOk"), false);
    show($("saveErr"), false);
    var payload = {
      title: $("title").value,
      forumId: $("forumId").value,
      author: $("author").value,
      authorRole: $("authorRole").value,
      avatar: $("avatar").value || "/images/avatars/methax.webp",
      pinned: $("pinned").checked,
      bodyHtml: plainToHtml($("bodyHtml").value),
      youtubeUrl: $("youtubeUrl").value
    };
    try {
      var id = $("topicId").value;
      if (id) {
        await api("/api/forums/admin/topics/" + encodeURIComponent(id), {
          method: "PUT",
          body: payload
        });
      } else {
        var created = await api("/api/forums/admin/topics", {
          method: "POST",
          body: payload
        });
        activeTopicId = String(created.topic.id);
        $("topicId").value = created.topic.id;
        $("editorTitle").textContent = "Edit #" + created.topic.id;
        show($("deleteBtn"), true);
      }
      $("youtubeUrl").value = "";
      $("saveOk").textContent = "Saved.";
      show($("saveOk"), true);
      await refresh();
      if (activeTopicId) loadTopic(activeTopicId);
    } catch (err) {
      $("saveErr").textContent = err.message || "Save failed";
      show($("saveErr"), true);
    }
  });

  $("deleteBtn").addEventListener("click", async function () {
    var id = $("topicId").value;
    if (!id) return;
    if (!confirm("Delete topic #" + id + "?")) return;
    try {
      await api("/api/forums/admin/topics/" + encodeURIComponent(id), {
        method: "DELETE"
      });
      await refresh();
      resetForm();
    } catch (err) {
      $("saveErr").textContent = err.message || "Delete failed";
      show($("saveErr"), true);
    }
  });

  function syncCatType() {
    var isGroup = $("catType").value === "group";
    show($("catParentWrap"), !isGroup);
    if (!$("catIcon").dataset.touched) {
      var next = isGroup ? "fa-comments" : "fa-folder";
      $("catIcon").value = next;
      renderIconPicker(next);
    }
  }
  $("catType").addEventListener("change", syncCatType);

  $("showcaseClearBtn").addEventListener("click", resetShowcaseForm);

  $("showcaseList").addEventListener("click", function (e) {
    var row = e.target.closest("[data-showcase]");
    if (!row) return;
    loadShowcase(row.getAttribute("data-showcase"));
  });

  $("showcaseForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    show($("showcaseOk"), false);
    show($("showcaseErr"), false);
    var payload = {
      title: $("showcaseTitle").value,
      forumId: "product-showcases",
      author: $("showcaseAuthor").value || "Methax",
      authorRole: $("showcaseRole").value || "Zombie Services Owner",
      avatar: $("showcaseAvatar").value || "/images/avatars/methax.webp",
      pinned: $("showcasePinned").checked,
      youtubeUrl: $("showcaseYoutube").value,
      tags: [$("showcaseTag").value || "Fortnite"],
      game: $("showcaseTag").value || "Fortnite",
      bodyHtml: plainToHtml($("showcaseTitle").value || "Video")
    };
    try {
      var id = $("showcaseId").value;
      if (id) {
        await api("/api/forums/admin/topics/" + encodeURIComponent(id), {
          method: "PUT",
          body: payload
        });
      } else {
        var created = await api("/api/forums/admin/topics", {
          method: "POST",
          body: payload
        });
        $("showcaseId").value = created.topic.id;
        show($("showcaseDeleteBtn"), true);
      }
      $("showcaseOk").textContent = "Saved.";
      show($("showcaseOk"), true);
      await refresh();
      if ($("showcaseId").value) loadShowcase($("showcaseId").value);
    } catch (err) {
      $("showcaseErr").textContent = err.message || "Save failed";
      show($("showcaseErr"), true);
    }
  });

  $("showcaseDeleteBtn").addEventListener("click", async function () {
    var id = $("showcaseId").value;
    if (!id) return;
    if (!confirm("Delete video #" + id + "?")) return;
    try {
      await api("/api/forums/admin/topics/" + encodeURIComponent(id), {
        method: "DELETE"
      });
      await refresh();
      resetShowcaseForm();
    } catch (err) {
      $("showcaseErr").textContent = err.message || "Delete failed";
      show($("showcaseErr"), true);
    }
  });

  $("catCreateForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    show($("catOk"), false);
    show($("catErr"), false);
    var isGroup = $("catType").value === "group";
    try {
      await api("/api/forums/admin/categories", {
        method: "POST",
        body: {
          title: $("catTitle").value,
          isGroup: isGroup,
          parentId: isGroup ? null : $("catParent").value,
          icon: $("catIcon").value
        }
      });
      $("catTitle").value = "";
      $("catIcon").dataset.touched = "";
      syncCatType();
      $("catOk").textContent = "Category created.";
      show($("catOk"), true);
      await refresh();
    } catch (err) {
      $("catErr").textContent = err.message || "Create failed";
      show($("catErr"), true);
    }
  });

  $("catList").addEventListener("click", async function (e) {
    var saveBtn = e.target.closest("[data-save-cat]");
    var delBtn = e.target.closest("[data-del-cat]");
    if (saveBtn) {
      var row = saveBtn.closest("[data-cat]");
      var id = saveBtn.getAttribute("data-save-cat");
      var title = row.querySelector('[data-field="title"]').value;
      var parentEl = row.querySelector('[data-field="parentId"]');
      var body = { title: title };
      if (parentEl) body.parentId = parentEl.value;
      try {
        await api("/api/forums/admin/categories/" + encodeURIComponent(id), {
          method: "PUT",
          body: body
        });
        await refresh();
      } catch (err) {
        alert(err.message || "Could not save category");
      }
      return;
    }
    if (delBtn) {
      var delId = delBtn.getAttribute("data-del-cat");
      if (!confirm("Delete category " + delId + "?")) return;
      try {
        await api("/api/forums/admin/categories/" + encodeURIComponent(delId), {
          method: "DELETE"
        });
        await refresh();
      } catch (err) {
        alert(err.message || "Could not delete category");
      }
    }
  });

  api("/api/forums/admin/session")
    .then(function (s) {
      if (s.ok) return enterApp();
    })
    .catch(function () {});
})();
