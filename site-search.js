(() => {
  const FILTERS = [
    { value: "all", label: "Everywhere" },
    { value: "products", label: "Products" },
    { value: "pages", label: "Pages" },
  ];

  function fixSupportNavLinkTarget() {
    const supportLink = document.querySelector("#elNavSecondary_42 a");
    if (!supportLink) {
      return;
    }
    supportLink.removeAttribute("target");
  }

  function applyBrandRename() {
    const replacements = [
      { pattern: /\bZOMBIE\b/g, value: "ZOMBIE" },
      { pattern: /\bZombie\b/g, value: "Zombie" },
    ];

    const applyToText = (value) => {
      if (!value) {
        return value;
      }
      let next = String(value);
      for (const { pattern, value: replacement } of replacements) {
        next = next.replace(pattern, replacement);
      }
      return next;
    };

    const applyToElement = (root) => {
      if (!root) {
        return;
      }

      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        const updated = applyToText(node.nodeValue);
        if (updated !== node.nodeValue) {
          node.nodeValue = updated;
        }
        node = walker.nextNode();
      }

      root
        .querySelectorAll("[title],[alt],[aria-label]")
        .forEach((el) => {
          ["title", "alt", "aria-label"].forEach((attr) => {
            if (!el.hasAttribute(attr)) {
              return;
            }
            const current = el.getAttribute(attr);
            const updated = applyToText(current);
            if (updated !== current) {
              el.setAttribute(attr, updated);
            }
          });
        });
    };

    const roots = [
      document.getElementById("cFooter"),
      document.querySelector(".whyChoose"),
      document.querySelector(".whyChoose_title"),
    ].filter(Boolean);

    if (!roots.length) {
      applyToElement(document.body);
      return;
    }

    roots.forEach(applyToElement);
  }

  function onReady() {
    fixSupportNavLinkTarget();
    applyBrandRename();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", onReady, { once: true });
  } else {
    onReady();
  }

  const SEARCH_ITEMS = [
    {
      type: "page",
      label: "Page",
      title: "Home",
      url: "/",
      keywords: ["zombie", "home", "landing", "main page", "storefront"],
      weight: 120,
    },
    {
      type: "page",
      label: "Page",
      title: "Store",
      url: "/store/",
      keywords: ["store", "shop", "products", "catalog", "buy"],
      weight: 118,
    },
    {
      type: "page",
      label: "Page",
      title: "Guides",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["guides", "guide", "setup", "tutorial", "loader", "help"],
      weight: 116,
    },
    {
      type: "page",
      label: "Page",
      title: "Reviews",
      url: "/reviews/",
      keywords: ["reviews", "vouches", "feedback", "opinions", "trustpilot"],
      weight: 108,
    },
    {
      type: "page",
      label: "Page",
      title: "Status",
      url: "/status/",
      keywords: ["status", "undetected", "detection", "stock", "products"],
      weight: 104,
    },
    {
      type: "page",
      label: "Page",
      title: "Support",
      url: "/support/",
      keywords: ["support", "help", "ticket", "contact", "customer service"],
      weight: 102,
    },
    {
      type: "page",
      label: "Page",
      title: "Discord",
      url: "/discord/",
      keywords: ["discord", "server", "community", "support"],
      weight: 96,
    },
    {
      type: "page",
      label: "Page",
      title: "Cookies",
      url: "/cookies/",
      keywords: ["cookies", "cookie policy", "privacy"],
      weight: 72,
    },
    {
      type: "page",
      label: "Page",
      title: "Privacy Policy",
      url: "/privacy-policy/",
      keywords: ["privacy", "policy", "gdpr", "legal"],
      weight: 71,
    },
    {
      type: "page",
      label: "Page",
      title: "Terms of Service",
      url: "/terms-of-service/",
      keywords: ["terms", "tos", "rules", "policy", "legal"],
      weight: 70,
    },
    {
      type: "category",
      label: "Category",
      title: "ARC Raiders Category",
      url: "/store/category/arc-raiders-cheats/",
      keywords: ["arc raiders", "category", "store", "products", "cheats"],
      weight: 101,
    },
    {
      type: "category",
      label: "Category",
      title: "Rust Category",
      url: "/store/category/rust-cheats/",
      keywords: ["rust", "category", "store", "products", "cheats"],
      weight: 101,
    },
    {
      type: "category",
      label: "Category",
      title: "Escape From Tarkov Category",
      url: "/store/category/escape-from-tarkov-cheats/",
      keywords: ["escape from tarkov", "tarkov", "eft", "category", "store", "products", "cheats"],
      weight: 101,
    },
    {
      type: "category",
      label: "Category",
      title: "Wardogs Category",
      url: "/store/category/wardogs-cheats/",
      keywords: ["wardogs", "wardog", "category", "store", "products", "cheats"],
      weight: 101,
    },
    {
      type: "category",
      label: "Category",
      title: "Rob Run Category",
      url: "/store/category/rob-run-cheats/",
      keywords: ["rob run", "robrun", "category", "store", "products", "cheats"],
      weight: 101,
    },
    {
      type: "category",
      label: "Category",
      title: "Rainbow Six Siege Category",
      url: "/store/category/rainbow-six-siege-cheats/",
      keywords: ["rainbow six siege", "r6", "category", "store", "products"],
      weight: 101,
    },
    {
      type: "category",
      label: "Category",
      title: "Valorant Category",
      url: "/store/category/valorant-cheats/",
      keywords: ["valorant", "category", "store", "products", "cheats"],
      weight: 101,
    },
    {
      type: "category",
      label: "Category",
      title: "Call of Duty Category",
      url: "/store/category/cod-warzone-cheats/",
      keywords: ["call of duty", "warzone", "bo7", "category", "store"],
      weight: 101,
    },
    {
      type: "category",
      label: "Category",
      title: "Apex Legends Category",
      url: "/store/category/apex-legends-cheats/",
      keywords: ["apex legends", "apex", "category", "store", "products"],
      weight: 101,
    },
    {
      type: "category",
      label: "Category",
      title: "HWID Spoofer Category",
      url: "/store/category/hwid-spoofer/",
      keywords: ["hwid spoofer", "spoofer", "category", "store", "products"],
      weight: 101,
    },
    {
      type: "category",
      label: "Category",
      title: "Utility Tools Category",
      url: "/store/category/utility-tool/",
      keywords: ["utility tools", "utility tool", "tools", "category", "store"],
      weight: 101,
    },
    {
      type: "product",
      label: "Product",
      title: "ARC Raiders External",
      url: "/store/product/arc-raiders-external/",
      keywords: ["arc raiders", "external", "product", "cheat", "esp"],
      weight: 132,
    },
    {
      type: "product",
      label: "Product",
      title: "ARC Raiders Hydra",
      url: "/store/product/arc-raiders-hydra/",
      keywords: ["arc raiders", "hydra", "product", "cheat", "setup"],
      weight: 131,
    },
    {
      type: "product",
      label: "Product",
      title: "ARC Raiders Internal",
      url: "/store/product/arc-raiders-internal/",
      keywords: ["arc raiders", "internal", "product", "cheat", "aimbot"],
      weight: 131,
    },
    {
      type: "product",
      label: "Product",
      title: "Rust Delta",
      url: "/store/product/rust-delta/",
      keywords: ["rust", "delta", "product", "cheat", "esp", "aimbot"],
      weight: 130,
    },
    {
      type: "product",
      label: "Product",
      title: "EFT External",
      url: "/store/product/eft-external/",
      keywords: ["eft", "tarkov", "escape from tarkov", "external", "product", "cheat"],
      weight: 130,
    },
    {
      type: "product",
      label: "Product",
      title: "Wardogs External",
      url: "/store/product/wardogs-external/",
      keywords: ["wardogs", "wardog", "external", "product", "cheat"],
      weight: 130,
    },
    {
      type: "product",
      label: "Product",
      title: "Rob Run External",
      url: "/store/product/rob-run-external/",
      keywords: ["rob run", "robrun", "external", "product", "cheat"],
      weight: 130,
    },
    {
      type: "product",
      label: "Product",
      title: "Rob Run Internal",
      url: "/store/product/rob-run-internal/",
      keywords: ["rob run", "robrun", "internal", "product", "cheat", "silent aim", "skins"],
      weight: 130,
    },
    {
      type: "product",
      label: "Product",
      title: "R6 Inferno",
      url: "/store/product/r6-inferno/",
      keywords: ["rainbow six siege", "r6", "inferno", "product", "cheat"],
      weight: 129,
    },
    {
      type: "product",
      label: "Product",
      title: "R6 Shadow",
      url: "/store/product/r6-shadow/",
      keywords: ["rainbow six siege", "r6", "shadow", "product", "cheat", "triggerbot", "gadget esp"],
      weight: 129,
    },
    {
      type: "product",
      label: "Product",
      title: "Valorant Full",
      url: "/store/product/valorant-full/",
      keywords: ["valorant", "full", "product", "cheat", "esp", "aimbot"],
      weight: 130,
    },
    {
      type: "product",
      label: "Product",
      title: "BO7 / Warzone External",
      url: "/store/product/warzone-external-cheat/",
      keywords: ["bo7", "warzone", "call of duty", "external", "product", "cheat"],
      weight: 130,
    },

    {
      type: "product",
      label: "Product",
      title: "MW4 Hydra",
      url: "/store/product/mw4-hydra/",
      keywords: ["mw4", "modern warfare 4", "call of duty", "hydra", "product", "cheat"],
      weight: 130,
    },    {
      type: "product",
      label: "Product",
      title: "Apex Full",
      url: "/store/product/apex-cheats/",
      keywords: ["apex legends", "apex", "full", "product", "cheat", "esp"],
      weight: 129,
    },
    {
      type: "product",
      label: "Product",
      title: "Permanent Spoofer",
      url: "/store/product/permanent-spoofer/",
      keywords: ["hwid spoofer", "permanent", "product", "spoof", "bypass"],
      weight: 129,
    },
    {
      type: "product",
      label: "Product",
      title: "Temporary Spoofer",
      url: "/store/product/temporary-spoofer/",
      keywords: ["hwid spoofer", "temporary", "temp", "product", "spoof"],
      weight: 128,
    },
    {
      type: "product",
      label: "Product",
      title: "AI Aimbot",
      url: "/store/product/ai-aimbot/",
      keywords: ["ai aimbot", "aimbot", "utility tool", "product", "assistant"],
      weight: 128,
    },
      {
        type: "product",
        label: "Product",
        title: "KBM Aim Assist",
        url: "/store/product/kbm-aim-assist/",
        keywords: ["kbm aim assist", "aim assist", "keyboard and mouse", "utility tool", "product"],
        weight: 126,
      },
    {
      type: "guide",
      label: "Guide",
      title: "ARC Raiders Guides",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["arc raiders", "guides", "guide", "setup", "tutorial"],
      weight: 112,
    },
    {
      type: "guide",
      label: "Guide",
      title: "Rust Guides",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["rust", "guides", "guide", "setup", "tutorial"],
      weight: 112,
    },
    {
      type: "guide",
      label: "Guide",
      title: "Rainbow Six Siege Guides",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["rainbow six siege", "r6", "guides", "guide", "setup"],
      weight: 112,
    },
    {
      type: "guide",
      label: "Guide",
      title: "Valorant Guides",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["valorant", "guides", "guide", "setup", "tutorial"],
      weight: 112,
    },
    {
      type: "guide",
      label: "Guide",
      title: "Call of Duty Guides",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["call of duty", "warzone", "bo7", "guides", "guide"],
      weight: 112,
    },
    {
      type: "guide",
      label: "Guide",
      title: "Apex Legends Guides",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["apex legends", "apex", "guides", "guide", "setup"],
      weight: 112,
    },
    {
      type: "guide",
      label: "Guide",
      title: "HWID Spoofer Guides",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["hwid spoofer", "spoofer", "guides", "guide", "setup"],
      weight: 112,
    },
    {
      type: "guide",
      label: "Guide",
      title: "Utility Tools Guides",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["utility tools", "utility tool", "guides", "guide", "setup"],
      weight: 112,
    },
    {
      type: "guide",
      label: "Guide",
      title: "ARC Raiders External Guide",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["arc raiders", "external", "guide", "setup", "tutorial"],
      weight: 124,
    },
    {
      type: "guide",
      label: "Guide",
      title: "ARC Raiders Hydra Guide",
      url: "https://zombie.gitbook.io/hydra-setup-guide",
      keywords: ["arc raiders", "hydra", "guide", "setup", "tutorial"],
      weight: 124,
    },
    {
      type: "guide",
      label: "Guide",
      title: "ARC Raiders Internal Guide",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["arc raiders", "internal", "guide", "setup", "tutorial"],
      weight: 124,
    },
    {
      type: "guide",
      label: "Guide",
      title: "Rust Delta Guide",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["rust", "delta", "guide", "setup", "tutorial"],
      weight: 124,
    },
    {
      type: "guide",
      label: "Guide",
      title: "R6 External Guide",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["rainbow six siege", "r6", "external", "guide", "setup"],
      weight: 124,
    },
    {
      type: "guide",
      label: "Guide",
      title: "R6 Inferno Guide",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["rainbow six siege", "r6", "inferno", "guide", "setup"],
      weight: 124,
    },
    {
      type: "guide",
      label: "Guide",
      title: "Valorant Full Guide",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["valorant", "full", "guide", "setup", "tutorial"],
      weight: 124,
    },
    {
      type: "guide",
      label: "Guide",
      title: "BO7 / Warzone External Guide",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["bo7", "warzone", "call of duty", "external", "guide", "setup"],
      weight: 124,
    },

    {
      type: "guide",
      label: "Guide",
      title: "MW4 Hydra Guide",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["mw4", "modern warfare 4", "call of duty", "hydra", "guide", "setup"],
      weight: 124,
    },    {
      type: "guide",
      label: "Guide",
      title: "Apex Full Guide",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["apex legends", "apex", "full", "guide", "setup"],
      weight: 124,
    },
    {
      type: "guide",
      label: "Guide",
      title: "Permanent Spoofer Guide",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["hwid spoofer", "permanent", "guide", "setup", "spoof"],
      weight: 124,
    },
    {
      type: "guide",
      label: "Guide",
      title: "Temporary Spoofer Guide",
      url: "https://zombie.gitbook.io/zombie-docs",
      keywords: ["hwid spoofer", "temporary", "temp", "guide", "setup"],
      weight: 124,
    },
    {
      type: "guide",
      label: "Guide",
      title: "AI Aimbot Guide",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["ai aimbot", "guide", "setup", "tutorial", "utility tool"],
      weight: 124,
    },
    {
      type: "guide",
      label: "Guide",
      title: "KBM Aim Assist Guide",
      url: "https://zombie-setup.vercel.app/",
      keywords: ["kbm aim assist", "keyboard and mouse", "controller emulator", "aim assist", "guide", "setup", "fortnite mode", "sync with mouse"],
      weight: 124,
    },
    {
      type: "info",
      label: "Info",
      title: "ARC Raiders Product Information",
      url: "/arc-raiders-hacks-cheats-aimbot-esp-radar/",
      keywords: ["arc raiders", "product information", "product info", "information", "features"],
      weight: 110,
    },
    {
      type: "info",
      label: "Info",
      title: "Rust Product Information",
      url: "/rust-hacks-cheats-aimbot-esp/",
      keywords: ["rust", "product information", "product info", "information", "features"],
      weight: 110,
    },
    {
      type: "info",
      label: "Info",
      title: "Escape From Tarkov Product Information",
      url: "/escape-from-tarkov-hacks-cheats-aimbot-esp/",
      keywords: ["escape from tarkov", "tarkov", "eft", "product information", "product info", "information", "features", "aimbot", "esp"],
      weight: 110,
    },
    {
      type: "info",
      label: "Info",
      title: "Rob Run Product Information",
      url: "/rob-run-hacks-cheats-aimbot-esp/",
      keywords: ["rob run", "robrun", "product information", "product info", "information", "features", "aimbot", "esp"],
      weight: 110,
    },
    {
      type: "info",
      label: "Info",
      title: "Wardogs Product Information",
      url: "/wardogs-hacks-cheats-aimbot-esp/",
      keywords: ["wardogs", "wardog", "product information", "product info", "information", "features", "aimbot", "esp"],
      weight: 110,
    },
    {
      type: "info",
      label: "Info",
      title: "Rainbow Six Siege Product Information",
      url: "/r6-rainbow-six-siege-hacks-cheats-aimbot/",
      keywords: ["rainbow six siege", "r6", "product information", "product info", "information"],
      weight: 110,
    },
    {
      type: "info",
      label: "Info",
      title: "Valorant Product Information",
      url: "/valorant-hacks-cheats-aimbot-esp/",
      keywords: ["valorant", "product information", "product info", "information", "features"],
      weight: 110,
    },
    {
      type: "info",
      label: "Info",
      title: "BO7 / Warzone Product Information",
      url: "/warzone-hacks-cheats-aimbot-esp-radar-undetected/",
      keywords: ["bo7", "warzone", "call of duty", "product information", "product info", "information"],
      weight: 110,
    },
    {
      type: "info",
      label: "Info",
      title: "Apex Legends Product Information",
      url: "/apex-legends-hacks-cheats-aimbot-esp-radar/",
      keywords: ["apex legends", "apex", "product information", "product info", "information"],
      weight: 110,
    },
    {
      type: "info",
      label: "Info",
      title: "HWID Spoofer Product Information",
      url: "/spoofer-hwid-changer-hardware-bypass-ban/",
      keywords: ["hwid spoofer", "spoofer", "product information", "product info", "information"],
      weight: 110,
    },
    {
      type: "info",
      label: "Info",
      title: "AI Aimbot Product Information",
      url: "/ai-aimbot-fortnite-valorant-apex-r6-warzone/",
      keywords: ["ai aimbot", "fortnite ai aimbot", "valorant ai aimbot", "apex ai aimbot", "r6 ai aimbot", "warzone ai aimbot", "aimbot", "product information", "product info", "information"],
      weight: 110,
    },
  ];

  const STYLE_ID = "dc-site-search-style";
  const MAX_RESULTS = 6;

  function normalize(value) {
    return String(value || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();
  }

  function scoreItem(item, queryTerms, rawQuery) {
    if (!queryTerms.length) {
      return item.weight;
    }

    const title = normalize(item.title);
    const haystack = normalize([item.title].concat(item.keywords || []).join(" "));
    let score = 0;

    for (const term of queryTerms) {
      if (!haystack.includes(term)) {
        return -1;
      }

      if (title === term) {
        score += 150;
      } else if (title.startsWith(term)) {
        score += 100;
      } else if (title.includes(term)) {
        score += 70;
      } else {
        score += 30;
      }
    }

    if (rawQuery && title.startsWith(rawQuery)) {
      score += 40;
    } else if (rawQuery && title.includes(rawQuery)) {
      score += 20;
    }

    return score + item.weight;
  }

  function matchesFilter(item, filterValue) {
    if (filterValue === "products") {
      return item.type === "product";
    }
    if (filterValue === "pages") {
      return item.type !== "product";
    }
    return true;
  }

  function createSuggestionElement(item, isActive) {
    const link = document.createElement("a");
    link.className = "dcSearchSuggestions__item";
    if (isActive) {
      link.classList.add("is-active");
    }
    link.href = item.url;

    const meta = document.createElement("span");
    meta.className = "dcSearchSuggestions__meta";
    meta.textContent = item.label;

    const title = document.createElement("span");
    title.className = "dcSearchSuggestions__title";
    title.textContent = item.title;

    link.appendChild(meta);
    link.appendChild(title);
    return link;
  }

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) {
      return;
    }

    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      "#elSearchWrapper, #elSearch { overflow: visible !important; }",
      "#elSearch form { position: relative; }",
      ".dcSearchSuggestions { position: absolute; left: 0; right: 0; top: calc(100% + 8px); z-index: 1200; display: none; background: #1A1D24; border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; box-shadow: 0 18px 40px rgba(0,0,0,0.35); overflow: hidden; }",
      ".dcSearchSuggestions.is-open { display: block; }",
      ".dcSearchSuggestions__item, .dcSearchSuggestions__empty { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 16px; color: #ffffff; text-decoration: none; }",
      ".dcSearchSuggestions__item + .dcSearchSuggestions__item { border-top: 1px solid rgba(255,255,255,0.06); }",
      ".dcSearchSuggestions__item:hover, .dcSearchSuggestions__item.is-active { background: rgba(139, 72, 181,0.12); }",
      ".dcSearchSuggestions__meta { color: #8B48B5; font-size: 12px; font-weight: 600; flex: 0 0 auto; }",
      ".dcSearchSuggestions__title { color: #ffffff; font-size: 14px; font-weight: 500; text-align: right; flex: 1 1 auto; }",
      ".dcSearchSuggestions__empty { color: #939cb1; justify-content: center; }",
    ].join("");
    document.head.appendChild(style);
  }

  function detectDefaultFilter(form) {
    const selected = form.querySelector("input[name='type']:checked");
    const value = selected ? String(selected.value || "") : "";

    if (value === "nexus_package_item" || value.indexOf("nexus_package_item") !== -1) {
      return "products";
    }
    if (value === "cms_pages_pageitem") {
      return "pages";
    }
    return "all";
  }

  function rewriteFilterMenu(form, currentFilter) {
    const details = form.querySelector(".cSearchFilter");
    const summary = details ? details.querySelector(".cSearchFilter__text") : null;
    const menu = details ? details.querySelector(".cSearchFilter__menu") : null;

    if (!details || !summary || !menu) {
      return null;
    }

    summary.textContent = FILTERS.find((filter) => filter.value === currentFilter).label;
    menu.innerHTML = "";

    FILTERS.forEach((filter) => {
      const item = document.createElement("li");
      const label = document.createElement("label");
      const radio = document.createElement("input");
      const text = document.createElement("span");

      radio.type = "radio";
      radio.name = "type";
      radio.value = filter.value;
      radio.checked = filter.value === currentFilter;

      text.className = "cSearchFilter__menuText";
      text.textContent = filter.label;

      label.appendChild(radio);
      label.appendChild(text);
      item.appendChild(label);
      menu.appendChild(item);
    });

    return { details, summary, menu };
  }

  function initSearchForm(form) {
    const input = form.querySelector("input[type='search'][name='q']");
    if (!input) {
      return;
    }

    const defaultFilter = detectDefaultFilter(form);
    const filterUi = rewriteFilterMenu(form, defaultFilter);
    if (!filterUi) {
      return;
    }

    const panel = document.createElement("div");
    panel.className = "dcSearchSuggestions";
    form.appendChild(panel);

    const state = {
      filter: defaultFilter,
      activeIndex: -1,
      results: [],
    };

    function renderSuggestions() {
      const rawQuery = normalize(input.value);
      const queryTerms = rawQuery ? rawQuery.split(/\s+/).filter(Boolean) : [];

      state.results = SEARCH_ITEMS
        .filter((item) => matchesFilter(item, state.filter))
        .map((item) => ({
          item,
          score: scoreItem(item, queryTerms, rawQuery),
        }))
        .filter((entry) => entry.score >= 0)
        .sort((left, right) => right.score - left.score)
        .slice(0, MAX_RESULTS)
        .map((entry) => entry.item);

      panel.innerHTML = "";

      if (!state.results.length) {
        if (!rawQuery) {
          panel.classList.remove("is-open");
          return;
        }

        const empty = document.createElement("div");
        empty.className = "dcSearchSuggestions__empty";
        empty.textContent = "No results found";
        panel.appendChild(empty);
        panel.classList.add("is-open");
        return;
      }

      if (state.activeIndex >= state.results.length) {
        state.activeIndex = -1;
      }

      state.results.forEach((result, index) => {
        const suggestion = createSuggestionElement(result, index === state.activeIndex);
        suggestion.dataset.index = String(index);
        panel.appendChild(suggestion);
      });

      panel.classList.add("is-open");
    }

    function hideSuggestions() {
      panel.classList.remove("is-open");
      state.activeIndex = -1;
    }

    function syncSummary() {
      const selected = FILTERS.find((filter) => filter.value === state.filter);
      filterUi.summary.textContent = selected ? selected.label : "Everywhere";
    }

    function goToResult(index) {
      const result = state.results[index];
      if (!result) {
        return;
      }
      window.location.href = result.url;
    }

    filterUi.menu.addEventListener("change", (event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement)) {
        return;
      }

      state.filter = target.value;
      state.activeIndex = -1;
      syncSummary();
      filterUi.details.open = false;
      renderSuggestions();
      input.focus();
    });

    input.addEventListener("focus", () => {
      if (!normalize(input.value)) {
        hideSuggestions();
        return;
      }
      renderSuggestions();
    });

    input.addEventListener("input", () => {
      state.activeIndex = -1;
      renderSuggestions();
    });

    input.addEventListener("keydown", (event) => {
      if (!panel.classList.contains("is-open") && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
        renderSuggestions();
      }

      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (!state.results.length) {
          return;
        }
        state.activeIndex = (state.activeIndex + 1) % state.results.length;
        renderSuggestions();
        return;
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
        if (!state.results.length) {
          return;
        }
        state.activeIndex = state.activeIndex <= 0 ? state.results.length - 1 : state.activeIndex - 1;
        renderSuggestions();
        return;
      }

      if (event.key === "Enter") {
        event.preventDefault();
        if (state.activeIndex >= 0) {
          goToResult(state.activeIndex);
          return;
        }
        if (state.results.length) {
          goToResult(0);
        }
        return;
      }

      if (event.key === "Escape") {
        hideSuggestions();
        filterUi.details.open = false;
      }
    });

    panel.addEventListener("click", (event) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }

      const suggestion = target.closest(".dcSearchSuggestions__item");
      if (!suggestion) {
        return;
      }

      event.preventDefault();
      const index = Number(suggestion.getAttribute("data-index"));
      if (!Number.isNaN(index)) {
        goToResult(index);
      }
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (state.activeIndex >= 0) {
        goToResult(state.activeIndex);
        return;
      }
      if (state.results.length) {
        goToResult(0);
      }
    });

    document.addEventListener("click", (event) => {
      const target = event.target;
      if (target instanceof Node && !form.contains(target)) {
        hideSuggestions();
      }
    });

    syncSummary();
  }

  function init() {
    ensureStyle();
    document.querySelectorAll("#elSearch form").forEach(initSearchForm);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
