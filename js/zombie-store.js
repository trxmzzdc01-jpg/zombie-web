(function () {
  var CFG = window.ZOMBIE_KOMERZA || {};
  var STORE_ID = CFG.storeId;
  var UGC = CFG.ugcBase || "https://ugc.komerza.com";
  var readyPromise = null;
  var storeCache = null;
  var formatterCache = null;

  function slugify(value) {
    return String(value || "")
      .toLowerCase()
      .trim()
      .replace(/&/g, "and")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function imageUrl(fileName, fallback) {
    if (!fileName) return fallback || "";
    return UGC + "/" + encodeURIComponent(fileName);
  }

  function lockedProductImage(product) {
    var map = CFG.productLocalImages || {};
    if (!product) return "";
    if (typeof product === "string") return map[slugify(product)] || "";
    var slug = slugify(product.slug || "");
    var name = slugify(product.name || "");
    var folderMap = CFG.productLocalPaths || {};
    var folder = slugify(folderMap[slug] || folderMap[name] || "");
    return map[slug] || map[name] || map[folder] || "";
  }

  function productImage(product, fallback) {
    // Category + product cards: locked local art — never swap away from these
    var locked = lockedProductImage(product);
    if (locked) return locked;
    var name = product && product.imageNames && product.imageNames[0];
    return imageUrl(name, fallback || "/images/front-hwid.jpg");
  }

  function categoryImage(category) {
    // Front + /store tiles: always use baked local category art
    var key = slugify(category && (category.slug || category.name));
    var map = CFG.categoryGfx || {};
    if (map[key]) return map[key];
    if (map[key.replace(/-cheats$/, "")]) return map[key.replace(/-cheats$/, "")];
    return "/images/front-hwid.jpg";
  }

  function sortCategoriesForStore(categories) {
    var order = CFG.categoryOrder || [
      "fortnite",
      "hwid-spoofers",
      "hwid-spoofer",
      "rust",
      "call-of-duty",
      "arc-raiders",
      "rainbow-six-siege",
      "apex-legends",
      "rob-run",
      "rob-run-cheats"
    ];
    var rank = Object.create(null);
    order.forEach(function (slug, i) { rank[slug] = i; });
    return (categories || []).slice().sort(function (a, b) {
      var ka = slugify(a.slug || a.name);
      var kb = slugify(b.slug || b.name);
      var ra = rank[ka];
      var rb = rank[kb];
      if (ra === undefined) ra = 1000 + (a.order || 0);
      if (rb === undefined) rb = 1000 + (b.order || 0);
      return ra - rb;
    });
  }

  function categoryPath(category) {
    var slug = slugify(category.slug || category.name);
    var known = {
      rust: "/store/category/rust-cheats/",
      fortnite: "/store/category/fortnite-cheats/",
      "call-of-duty": "/store/category/cod-warzone-cheats/",
      "arc-raiders": "/store/category/arc-raiders-cheats/",
      "rainbow-six-siege": "/store/category/rainbow-six-siege-cheats/",
      "apex-legends": "/store/category/apex-legends-cheats/",
      "rob-run": "/store/category/rob-run-cheats/",
      "hwid-spoofers": "/store/category/hwid-spoofer/",
      "hwid-spoofer": "/store/category/hwid-spoofer/"
    };
    return known[slug] || "/store/category/" + slug + "/";
  }

  function productPath(product) {
    var localMap = CFG.productLocalPaths || {};
    var slug = slugify(product.slug || "");
    var name = slugify(product.name || "");
    var folder =
      localMap[slug] ||
      localMap[name] ||
      (name.indexOf("fortnite-ultimate") !== -1 && localMap["fortnite-ultimate"]) ||
      (name.indexOf("rob-run") !== -1 && localMap["rob-run-external"]) ||
      (name.indexOf("battlefield") !== -1 && localMap.battlefield) ||
      product.slug ||
      slugify(product.name) ||
      product.id;
    return "/store/product/" + encodeURIComponent(folder) + "/";
  }

  function ensureSdk() {
    if (readyPromise) return readyPromise;
    readyPromise = new Promise(function (resolve, reject) {
      function boot() {
        try {
          if (!window.komerza) throw new Error("Komerza SDK missing");
          window.komerza.init(STORE_ID);
          resolve(window.komerza);
        } catch (err) {
          reject(err);
        }
      }
      if (window.komerza) {
        boot();
        return;
      }
      var existing = document.querySelector('script[data-zombie-komerza-sdk]');
      if (existing) {
        existing.addEventListener("load", boot);
        existing.addEventListener("error", function () {
          reject(new Error("Failed to load Komerza SDK"));
        });
        return;
      }
      var s = document.createElement("script");
      s.src = "https://cdn.komerza.com/komerza.min.js";
      s.async = true;
      s.dataset.zombieKomerzaSdk = "1";
      s.onload = boot;
      s.onerror = function () {
        reject(new Error("Failed to load Komerza SDK"));
      };
      document.head.appendChild(s);
    });
    return readyPromise;
  }

  function ensureEmbed() {
    if (window.Komerza && typeof window.Komerza.init === "function") {
      try { window.Komerza.init({ preload: true }); } catch (e) {}
      return Promise.resolve(window.Komerza);
    }
    return new Promise(function (resolve) {
      var existing = document.querySelector('script[data-zombie-komerza-embed]');
      function done() {
        try { if (window.Komerza) window.Komerza.init({ preload: true }); } catch (e) {}
        resolve(window.Komerza || null);
      }
      if (existing) {
        existing.addEventListener("load", done);
        return;
      }
      var s = document.createElement("script");
      s.src = "https://checkout.komerza.com/embed/embed.iife.js";
      s.defer = true;
      s.dataset.zombieKomerzaEmbed = "1";
      s.onload = done;
      s.onerror = function () { resolve(null); };
      document.head.appendChild(s);
    });
  }

  async function getStore() {
    if (storeCache) return storeCache;
    await ensureSdk();
    var res = await window.komerza.getStore();
    if (!res || !res.success) throw new Error((res && res.message) || "Could not load store");
    storeCache = res.data;
    return storeCache;
  }

  async function getFormatter() {
    if (formatterCache) return formatterCache;
    await ensureSdk();
    // Prefer Komerza formatter (now EUR on the store); fall back to hard EUR.
    try {
      formatterCache = await window.komerza.createFormatter();
    } catch (err) {
      formatterCache = null;
    }
    if (!formatterCache || typeof formatterCache.format !== "function") {
      formatterCache = new Intl.NumberFormat("en-IE", {
        style: "currency",
        currency: "EUR"
      });
    }
    return formatterCache;
  }

  function isPublicVis(v) {
    // 0 = public storefront; undefined = treat as public; 2 = still sellable (HWID etc.)
    return v === 0 || v === 2 || v === undefined || v === null;
  }

  function publicCategories(store) {
    var byId = new Map((store.products || []).map(function (p) { return [p.id, p]; }));
    return (store.categories || [])
      .filter(function (c) { return isPublicVis(c.visibility); })
      .sort(function (a, b) { return (a.order || 0) - (b.order || 0); })
      .map(function (c) {
        var products = (c.products || [])
          .map(function (ref) {
            if (!ref) return null;
            if (typeof ref === "string") return byId.get(ref);
            if (ref.id && byId.has(ref.id)) return byId.get(ref.id);
            return ref;
          })
          .filter(function (p) { return p && isPublicVis(p.visibility); });
        return Object.assign({}, c, { products: products });
      })
      .filter(function (c) { return (c.products || []).length > 0; });
  }

  function publicProducts(store) {
    return (store.products || [])
      .filter(function (p) { return isPublicVis(p.visibility); })
      .sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  }

  function cheapestVariant(product) {
    var variants = (product.variants || []).slice().sort(function (a, b) {
      return (a.order || 0) - (b.order || 0);
    });
    if (!variants.length) return null;
    return variants.reduce(function (best, v) {
      if (!best) return v;
      return Number(v.cost) < Number(best.cost) ? v : best;
    }, null);
  }

  function updateCartBadges() {
    if (!window.komerza) return;
    var count = window.komerza.getBasketItemCount();
    document.querySelectorAll("[data-zombie-cart-count]").forEach(function (el) {
      el.textContent = String(count);
      el.hidden = count <= 0;
    });
  }

  function bindCartBadge() {
    ensureSdk().then(function () {
      updateCartBadges();
      window.komerza.on("basketchange", updateCartBadges);
    }).catch(function () {});
  }

  function markReady(el) {
    if (el) el.classList.add("is-ready");
  }

  function renderCategoryTiles(container, categories) {
    if (!container) return;
    container.innerHTML = "";
    categories.forEach(function (cat) {
      var li = document.createElement("li");
      li.className = "cStoreGame";
      var a = document.createElement("a");
      a.href = categoryPath(cat);
      a.dataset.komerzaCategoryId = cat.id;
      var imgWrap = document.createElement("div");
      imgWrap.className = "cStoreGame_image";
      var img = document.createElement("img");
      img.src = categoryImage(cat);
      img.alt = cat.name;
      img.loading = "lazy";
      imgWrap.appendChild(img);
      var title = document.createElement("h2");
      title.className = "cStoreGame_name";
      title.textContent = cat.name;
      a.appendChild(imgWrap);
      a.appendChild(title);
      li.appendChild(a);
      container.appendChild(li);
    });
    markReady(container);
  }

  function renderSideMenu(container, categories, activeId) {
    if (!container) return;
    container.innerHTML = "";
    categories.forEach(function (cat) {
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.href = categoryPath(cat);
      a.className = "ipsSideMenu_item" + (cat.id === activeId ? " ipsSideMenu_itemActive" : "");
      if (cat.id === activeId) a.setAttribute("aria-current", "page");
      var strong = document.createElement("strong");
      strong.textContent = cat.name;
      a.appendChild(strong);
      li.appendChild(a);
      container.appendChild(li);
    });
  }

  function renderProductCards(container, products, formatter) {
    if (!container) return;
    container.innerHTML = "";
    products.forEach(function (product) {
      var variant = cheapestVariant(product);
      var li = document.createElement("li");
      li.className = "cNexusProduct";
      var imgLink = document.createElement("a");
      imgLink.className = "cNexusPackage_img";
      imgLink.href = productPath(product);
      var img = document.createElement("img");
      img.src = productImage(product);
      img.alt = product.name;
      img.className = "ipsImage";
      img.loading = "lazy";
      imgLink.appendChild(img);

      var wrap = document.createElement("div");
      var header = document.createElement("div");
      header.className = "cStorePackage_header";
      var h2 = document.createElement("h2");
      h2.className = "cNexusProduct_title ipsType_normal ipsType_unbold ipsType_reset ipsType_blendLinks";
      h2.textContent = product.name;
      header.appendChild(h2);

      var status = document.createElement("div");
      status.className = "productStatus";
      status.innerHTML = '<div class="_status" style="color:#09ff00;background:rgba(9,255,0,0.20);">✔ UNDETECTED</div>';

      var footer = document.createElement("div");
      footer.className = "cStorePackage_footer";
      var prices = document.createElement("div");
      prices.className = "cNexusProduct__prices";
      var price = document.createElement("div");
      price.className = "cNexusProduct_price";
      price.textContent = variant ? formatter.format(variant.cost) : "";
      prices.appendChild(price);
      var buy = document.createElement("a");
      buy.className = "cStorePackage_button";
      buy.href = productPath(product);
      buy.innerHTML = '<i class="fa-sharp fa-light fa-bag-shopping"></i> Buy Now';
      footer.appendChild(prices);
      footer.appendChild(buy);

      wrap.appendChild(header);
      wrap.appendChild(status);
      wrap.appendChild(footer);
      li.appendChild(imgLink);
      li.appendChild(wrap);
      container.appendChild(li);
    });
    markReady(container);
  }

  function statusBadgeHtml() {
    return '<span class="status" style="background:rgba(9,255,0,0.20);color:#09ff00;"><i class="fas fa-check"></i> Undetected</span>';
  }

  function renderStatusProduct(product) {
    var li = document.createElement("li");
    li.className = "statusProduct";
    li.setAttribute("data-status", "Undetected");
    li.innerHTML =
      '<div class="statusTitle-wrapper">' +
        '<h3 class="statusProduct__title"></h3>' +
        '<p class="statusProduct__desc"></p>' +
      "</div>" +
      '<ul class="statusProduct__inner">' +
        '<li class="statusRow"><span class="_type">Supported On:</span> <span class="_text">Windows 10 &amp; 11</span></li>' +
        '<li class="statusRow">' + statusBadgeHtml() + "</li>" +
        '<li class="statusButtonRow"><a class="statusButton" href="">Purchase Now</a></li>' +
      "</ul>";
    li.querySelector(".statusProduct__title").textContent = product.name;
    var buy = li.querySelector(".statusButton");
    buy.href = productPath(product);
    return li;
  }

  async function mountStatusPage() {
    var tabs = document.querySelector("[data-zombie-status-tabs]");
    var main = document.querySelector("[data-zombie-status-main]");
    if (!tabs && !main) return;
    try {
      var store = await getStore();
      var cats = publicCategories(store);
      if (tabs) {
        tabs.innerHTML = "";
        var allBtn = document.createElement("button");
        allBtn.className = "status-tabButton is-active";
        allBtn.setAttribute("data-tab-id", "allstatuses");
        allBtn.type = "button";
        allBtn.textContent = "All";
        tabs.appendChild(allBtn);
        cats.forEach(function (cat) {
          var btn = document.createElement("button");
          btn.className = "status-tabButton";
          btn.type = "button";
          btn.setAttribute("data-tab-id", "tab_" + slugify(cat.slug || cat.name));
          btn.textContent = cat.name;
          tabs.appendChild(btn);
        });
        markReady(tabs);
      }
      if (main) {
        main.innerHTML = "";
        var all = document.createElement("div");
        all.id = "allstatuses";
        all.className = "status-tabContent is-active";
        cats.forEach(function (cat) {
          var group = document.createElement("div");
          group.className = "statusGroup";
          var h2 = document.createElement("h2");
          h2.className = "statusGroup__title";
          h2.textContent = cat.name;
          var ul = document.createElement("ul");
          ul.className = "statusGroup__content";
          (cat.products || []).forEach(function (p) {
            ul.appendChild(renderStatusProduct(p));
          });
          group.appendChild(h2);
          group.appendChild(ul);
          all.appendChild(group);
        });
        main.appendChild(all);

        cats.forEach(function (cat) {
          var panel = document.createElement("div");
          panel.id = "tab_" + slugify(cat.slug || cat.name);
          panel.className = "status-tabContent";
          var group = document.createElement("div");
          group.className = "statusGroup";
          var h2 = document.createElement("h2");
          h2.className = "statusGroup__title";
          h2.textContent = cat.name;
          var ul = document.createElement("ul");
          ul.className = "statusGroup__content";
          (cat.products || []).forEach(function (p) {
            ul.appendChild(renderStatusProduct(p));
          });
          group.appendChild(h2);
          group.appendChild(ul);
          panel.appendChild(group);
          main.appendChild(panel);
        });
        markReady(main);
        bindStatusTabs();
      }
    } catch (err) {
      console.warn("[zombie-store] status page", err);
      markReady(tabs);
      markReady(main);
    }
  }

  function bindStatusTabs() {
    var root = document.getElementById("statusPage__root");
    if (!root) return;
    var buttons = Array.prototype.slice.call(root.querySelectorAll(".status-tabButton"));
    var panels = Array.prototype.slice.call(root.querySelectorAll(".status-tabContent"));
    buttons.forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute("data-tab-id");
        buttons.forEach(function (b) { b.classList.toggle("is-active", b === btn); });
        panels.forEach(function (p) { p.classList.toggle("is-active", p.id === id); });
      };
    });
  }

  async function mountHomeCategories() {
    var list = document.querySelector("[data-zombie-categories], ul.cStore_games");
    if (!list) return;
    list.setAttribute("data-zombie-categories", "1");
    list.innerHTML = "";
    try {
      var store = await getStore();
      var cats = sortCategoriesForStore(publicCategories(store));
      renderCategoryTiles(list, cats);
      document.querySelectorAll("[data-zombie-category-menu]").forEach(function (menu) {
        renderSideMenu(menu, cats);
      });
    } catch (err) {
      console.warn("[zombie-store] categories", err);
      markReady(list);
    }
  }

  async function mountCategoryPage() {
    var root = document.querySelector("[data-zombie-category-page]");
    if (!root) return;
    var grid = document.querySelector("[data-zombie-product-grid]");
    if (grid) grid.innerHTML = "";
    var want = slugify(root.getAttribute("data-category-slug") || root.getAttribute("data-category-name") || "");
    try {
      var store = await getStore();
      var formatter = await getFormatter();
      var cats = publicCategories(store);
      var cat = cats.find(function (c) {
        return slugify(c.slug || c.name) === want || slugify(c.name) === want;
      }) || cats.find(function (c) {
        return categoryPath(c).indexOf(want) !== -1;
      });
      if (!cat) {
        markReady(grid);
        return;
      }
      var title = document.querySelector("[data-zombie-category-title]");
      if (title) title.textContent = cat.name;
      var menu = document.querySelector("[data-zombie-category-menu]");
      if (menu) renderSideMenu(menu, cats, cat.id);
      if (grid) renderProductCards(grid, cat.products, formatter);
    } catch (err) {
      console.warn("[zombie-store] category page", err);
      markReady(grid);
    }
  }

  function videoIdsForProduct(product) {
    var map = CFG.productVideos || {};
    var slug = slugify(product.slug || "");
    var name = slugify(product.name || "");
    var pathSlug = slugify(
      (location.pathname.replace(/\/+$/, "").split("/").pop()) || ""
    );
    if (map[pathSlug]) return map[pathSlug];
    if (map[slug]) return map[slug];
    if (name.indexOf("fortnite") !== -1) return map.fortnite || map[name] || [];
    if (name.indexOf("rust") !== -1) return map.rust || [];
    return map[name] || [];
  }

  function renderVideos(container, ids) {
    if (!container || !ids || !ids.length) return;
    container.hidden = false;
    container.innerHTML = "";
    ids.forEach(function (id) {
      var wrap = document.createElement("div");
      wrap.className = "zombieProductVideo";
      wrap.style.position = "relative";
      wrap.style.paddingTop = "56.25%";
      wrap.style.margin = "12px 0";
      wrap.style.borderRadius = "12px";
      wrap.style.overflow = "hidden";
      var iframe = document.createElement("iframe");
      iframe.src = "https://www.youtube.com/embed/" + id;
      iframe.title = "Product showcase";
      iframe.loading = "lazy";
      iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      iframe.allowFullscreen = true;
      iframe.style.cssText = "position:absolute;inset:0;width:100%;height:100%;border:0;";
      wrap.appendChild(iframe);
      container.appendChild(wrap);
    });
  }

  async function resolveProduct(key) {
    var store = await getStore();
    var products = publicProducts(store);
    var want = slugify(key);
    var aliases = CFG.productAliases || {};
    var aliased = slugify(aliases[want] || aliases[key] || want);

    function matches(p) {
      var slug = slugify(p.slug || "");
      var name = slugify(p.name || "");
      return (
        p.id === key ||
        slug === want ||
        slug === aliased ||
        name === want ||
        name === aliased ||
        (aliased && name.indexOf(aliased) !== -1) ||
        (want && name.indexOf(want) !== -1)
      );
    }

    var hit = products.find(matches);
    if (hit) {
      var byId = await window.komerza.getProduct(hit.id);
      if (byId && byId.success) return byId.data;
      return hit;
    }
    var res = await window.komerza.getProduct(key);
    if (res && res.success) return res.data;
    throw new Error((res && res.message) || "Product not found");
  }

  function findProductCategory(store, product) {
    var cats = publicCategories(store);
    return cats.find(function (c) {
      return (c.products || []).some(function (p) { return p.id === product.id; });
    }) || null;
  }

  function revealProductMedia(img, url) {
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      document.body.classList.add("zombie-media-ready");
    }
    if (!url) {
      finish();
      return;
    }
    if (img && img.complete && img.naturalWidth > 0) {
      finish();
      return;
    }
    if (img) {
      img.addEventListener("load", finish, { once: true });
      img.addEventListener("error", finish, { once: true });
    }
    setTimeout(finish, 2200);
  }

  /** Swap hardcoded Kylo /images/boxes/* art to Komerza UGC on SEO + featured cards */
  async function mountBoxImages() {
    var imgs = Array.prototype.slice.call(
      document.querySelectorAll('img[src*="/images/boxes/"]')
    );
    if (!imgs.length) return;
    // Product gallery is handled by mountProductPage (hide-until-ready)
    if (
      document.body.getAttribute("data-pagecontroller") === "product" ||
      document.querySelector("[data-zombie-product-page]")
    ) {
      return;
    }
    function mark(img) {
      img.setAttribute("data-zombie-box-ready", "");
    }
    try {
      await ensureSdk();
      await getStore();
      var cache = Object.create(null);
      await Promise.all(
        imgs.map(function (img) {
          var link =
            img.closest('a[href*="/store/product/"]') ||
            (function () {
              var wrap = img.closest("li, article, .cNexusProduct, .ipsBox, .ipsDataItem");
              return wrap && wrap.querySelector('a[href*="/store/product/"]');
            })();
          if (!link) {
            mark(img);
            return Promise.resolve();
          }
          var match = String(link.getAttribute("href") || "").match(
            /\/store\/product\/([^/?#]+)/
          );
          if (!match) {
            mark(img);
            return Promise.resolve();
          }
          var key = decodeURIComponent(match[1]);
          var pending =
            cache[key] ||
            (cache[key] = resolveProduct(key)
              .then(function (product) {
                return productImage(product) || "";
              })
              .catch(function () {
                return "";
              }));
          return pending.then(function (url) {
            if (!url) {
              mark(img);
              return;
            }
            function onPaint() {
              mark(img);
            }
            img.addEventListener("load", onPaint, { once: true });
            img.addEventListener("error", onPaint, { once: true });
            img.src = url;
            if (img.complete) onPaint();
          });
        })
      );
    } catch (err) {
      console.warn("[zombie-store] box images", err);
      imgs.forEach(mark);
    }
  }

  function qtyValue() {
    var input = document.querySelector("#cluster_input_quantity");
    var n = parseInt(input && input.value ? input.value : "1", 10);
    return Number.isFinite(n) && n > 0 ? n : 1;
  }

  function bindQuantity() {
    var input = document.querySelector("#cluster_input_quantity");
    var down = document.querySelector(".quantity_down");
    var up = document.querySelector(".quantity_up");
    if (!input) return;
    function sync() {
      var q = qtyValue();
      input.value = String(q);
      if (down) down.classList.toggle("disabled", q <= 1);
      var hidden = document.querySelector("#quantity_input_hidden");
      if (hidden) hidden.value = String(q);
    }
    if (down) {
      down.onclick = function (e) {
        e.preventDefault();
        input.value = String(Math.max(1, qtyValue() - 1));
        sync();
      };
    }
    if (up) {
      up.onclick = function (e) {
        e.preventDefault();
        input.value = String(qtyValue() + 1);
        sync();
      };
    }
    sync();
  }

  async function mountProductPage() {
    var root =
      document.querySelector("[data-zombie-product-page]") ||
      document.querySelector('body[data-pagecontroller="product"]');
    if (!root) return;
    root.setAttribute("data-zombie-product-page", "");
    var key = root.getAttribute("data-product-slug") || root.getAttribute("data-product-id") || "";
    if (!key) {
      var parts = location.pathname.replace(/\/+$/, "").split("/");
      key = decodeURIComponent(parts[parts.length - 1] || "");
      root.setAttribute("data-product-slug", key);
    }
    try {
      await ensureSdk();
      await ensureEmbed();
      var store = await getStore();
      var product = await resolveProduct(key);
      var formatter = await getFormatter();
      var variants = (product.variants || []).slice().sort(function (a, b) {
        return (a.order || 0) - (b.order || 0);
      });
      var selected = variants[0] || null;
      var imgUrl = productImage(product);
      var cat = findProductCategory(store, product);

      document.title = product.name + " | Zombie";
      var pkg = document.querySelector("[data-zombie-package], .ccNexusPackage");
      if (pkg) pkg.setAttribute("data-itemtitle", product.name);

      document.querySelectorAll("[data-zombie-product-title], .ccPackage_title").forEach(function (el) {
        el.textContent = product.name;
      });
      var crumb = document.querySelector("[data-zombie-product-crumb]");
      if (crumb) crumb.textContent = product.name;

      if (cat) {
        var catName = document.querySelector("[data-zombie-product-cat-name]");
        if (catName) catName.textContent = cat.name;
        var catLink = document.querySelector("[data-zombie-product-cat-link]");
        if (catLink) catLink.setAttribute("href", categoryPath(cat));
        var group = document.querySelector("[data-zombie-product-group]");
        if (group) group.textContent = String(cat.name || "").toLowerCase();
      }

      // Always use Komerza UGC images — never keep old Kylo local box/gallery art
      var thumbs =
        document.querySelector("[data-zombie-product-thumbs]") ||
        document.querySelector(".ccNexusPackage__images");
      var mainImgs = document.querySelectorAll(
        ".cNexusProduct_primaryImage img, [data-zombie-product-image]"
      );
      mainImgs.forEach(function (img) {
        img.src = imgUrl;
        img.alt = product.name;
      });
      var primaryA = document.querySelector(".cNexusProduct_primaryImage");
      if (primaryA) primaryA.setAttribute("href", imgUrl);
      if (thumbs) {
        var gallery = (product.imageNames || []).slice(0, 8).map(function (name) {
          return imageUrl(name, imgUrl);
        });
        if (!gallery.length && imgUrl) gallery = [imgUrl];
        thumbs.innerHTML = gallery
          .map(function (src, i) {
            var cls = i === 0 ? "cNexusProduct_imageSelected" : "";
            return (
              '<div class="theImage"><a href="' +
              src +
              '" class="' +
              cls +
              '" data-action="toggleImage">' +
              '<img src="' +
              src +
              '" class="ipsImage ipsImage_thumb" alt=""></a></div>'
            );
          })
          .join("");
      }
      if (typeof window.zombieGalleryRefresh === "function") {
        window.zombieGalleryRefresh();
      }
      revealProductMedia(mainImgs[0], imgUrl);

      document.querySelectorAll(".productStatus ._status, [data-zombie-status]").forEach(function (el) {
        el.style.color = "#09ff00";
        el.style.background = "rgba(9,255,0,0.20)";
        el.innerHTML = '<i class="fas fa-check"></i> <span>Undetected</span>';
      });

      var loading = document.querySelector("#elClusterLoading");
      if (loading) loading.style.display = "none";

      var variantBox =
        document.querySelector(".elCluster_buttons") ||
        document.querySelector("[data-zombie-variant-list]");

      function paintVariants() {
        if (!variantBox) return;
        variantBox.innerHTML = "";
        variants.forEach(function (v) {
          var li = document.createElement("li");
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "elCluster_button" + (selected && selected.id === v.id ? " active" : "");
          btn.disabled = !!v.isOutOfStock;
          btn.setAttribute("data-komerza-variant-id", v.id);
          btn.setAttribute("data-price", formatter.format(v.cost));
          btn.innerHTML =
            "<div class='elClusterButton_header'>" +
              "<div class='elClusterButton_type'></div>" +
              "<span class='stock'>" + (v.isOutOfStock ? "Out of Stock" : "In Stock") + "</span>" +
            "</div>" +
            "<div class='elClusterButton_price'><div class='elClusterButton_number'></div></div>";
          btn.querySelector(".elClusterButton_type").textContent = v.name;
          btn.querySelector(".elClusterButton_number").textContent = formatter.format(v.cost);
          btn.addEventListener("click", function (e) {
            e.preventDefault();
            selected = v;
            paintVariants();
            syncBuy();
          });
          li.appendChild(btn);
          variantBox.appendChild(li);
        });
      }

      function syncBuy() {
        var price = document.querySelector("[data-zombie-product-price], [data-role='price']");
        if (price && selected) price.textContent = formatter.format(selected.cost);
        var buy = document.querySelector("[data-zombie-buy-now], #add_to_cart");
        var add = document.querySelector("[data-zombie-add-cart]");
        var qty = qtyValue();
        if (buy) {
          buy.disabled = !selected || selected.isOutOfStock;
          buy.onclick = function (e) {
            e.preventDefault();
            e.stopPropagation();
            if (!selected) return;
            openEmbedCheckout([
              { productId: product.id, variantId: selected.id, quantity: qty }
            ]);
          };
        }
        if (add) {
          add.disabled = !selected || selected.isOutOfStock;
          add.onclick = function (e) {
            e.preventDefault();
            if (!selected) return;
            window.komerza.addToBasket(product.id, selected.id, qty);
            updateCartBadges();
          };
        }
        var form = document.querySelector(".elCluster_pricing form");
        if (form) {
          form.onsubmit = function (e) {
            e.preventDefault();
            if (buy) buy.click();
          };
        }
      }

      bindQuantity();
      paintVariants();
      syncBuy();

      var ids = videoIdsForProduct(product);
      var vids =
        document.querySelector("[data-zombie-product-videos]") ||
        document.querySelector("section.product-videos");
      var grid = document.querySelector(".product-videos_grid");
      if (ids.length) {
        if (vids) {
          vids.style.display = "block";
          vids.setAttribute("data-zombie-product-videos", "");
        }
        if (grid) {
          grid.innerHTML = "";
          renderVideos(grid, ids);
        } else if (vids) {
          vids.innerHTML =
            '<h2 class="title" style="margin-bottom:12px;color:#ecf0f1;text-align:center;font-size:28px;font-weight:700;">Watch the Product Showcases</h2>' +
            '<p style="text-align:center;color:#c6c6c8;margin-bottom:24px;font-size:16px;">See this cheat in action below.</p>' +
            '<div class="product-videos_grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px;"></div>';
          renderVideos(vids.querySelector(".product-videos_grid"), ids);
        }
      }

      if (window.Komerza) window.Komerza.init({ preload: true });
    } catch (err) {
      console.warn("[zombie-store] product page", err);
      var title = document.querySelector("[data-zombie-product-title], .ccPackage_title");
      if (title) title.textContent = "Unable to load product";
      document.body.classList.add("zombie-media-ready");
    }
  }

  async function mountCartPage() {
    var root = document.querySelector("[data-zombie-cart-page]");
    if (!root) return;
    var list = document.querySelector("[data-zombie-cart-list]");
    var empty = document.querySelector("[data-zombie-cart-empty]");
    var checkoutBtn = document.querySelector("[data-zombie-go-checkout]");
    async function render() {
      var store = await getStore();
      var formatter = await getFormatter();
      var items = window.komerza.getBasket();
      if (!list) return;
      list.innerHTML = "";
      if (!items.length) {
        if (empty) empty.hidden = false;
        if (checkoutBtn) checkoutBtn.disabled = true;
        return;
      }
      if (empty) empty.hidden = true;
      if (checkoutBtn) checkoutBtn.disabled = false;
      items.forEach(function (item) {
        var product = (store.products || []).find(function (p) { return p.id === item.productId; });
        var variant = product && (product.variants || []).find(function (v) { return v.id === item.variantId; });
        if (!variant) {
          window.komerza.removeFromBasket(item.productId, item.variantId);
          return;
        }
        var row = document.createElement("div");
        row.className = "zombieCart_row";
        row.style.cssText = "display:flex;gap:16px;align-items:center;padding:14px 0;border-bottom:1px solid rgba(255,255,255,.08);";
        var img = document.createElement("img");
        img.src = productImage(product);
        img.alt = product.name;
        img.style.cssText = "width:72px;height:72px;object-fit:cover;border-radius:8px;";
        var meta = document.createElement("div");
        meta.style.flex = "1";
        var name = document.createElement("strong");
        name.textContent = product.variants.length > 1 ? (product.name + " — " + variant.name) : product.name;
        name.style.display = "block";
        var price = document.createElement("span");
        price.textContent = formatter.format(variant.cost * item.quantity);
        price.style.opacity = ".85";
        meta.appendChild(name);
        meta.appendChild(price);
        var qty = document.createElement("input");
        qty.type = "number";
        qty.min = String(variant.minimumQuantity || 1);
        qty.value = String(item.quantity);
        qty.style.cssText = "width:64px;padding:8px;border-radius:8px;border:1px solid rgba(255,255,255,.12);background:#16181f;color:#fff;";
        qty.onchange = function () {
          window.komerza.setBasketItemQuantity(product.id, variant.id, Number(qty.value) || 0);
        };
        var remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "Remove";
        remove.className = "ipsButton ipsButton_light ipsButton_small";
        remove.onclick = function () {
          window.komerza.removeFromBasket(product.id, variant.id);
        };
        row.appendChild(img);
        row.appendChild(meta);
        row.appendChild(qty);
        row.appendChild(remove);
        list.appendChild(row);
      });
    }
    await ensureSdk();
    await render();
    window.komerza.on("basketchange", function () { render(); updateCartBadges(); });
    if (checkoutBtn) {
      checkoutBtn.addEventListener("click", function (e) {
        e.preventDefault();
        openEmbedCheckout();
      });
    }
  }

  function fitKomerzaEmbed() {
    var frames = document.querySelectorAll(
      'iframe[src*="checkout.komerza"], iframe[src*="komerza.com/embed"], iframe[src*="embed.komerza"]'
    );
    if (!frames.length) return;
    document.documentElement.classList.add("zombie-embed-open");
    var mobile = window.matchMedia("(max-width: 767px)").matches;
    Array.prototype.forEach.call(frames, function (iframe) {
      if (!mobile) return;
      var w = Math.max(280, window.innerWidth - 16);
      var h = Math.max(360, window.innerHeight - 24);
      iframe.style.width = w + "px";
      iframe.style.height = h + "px";
      iframe.style.maxWidth = "100%";
      iframe.style.maxHeight = "100dvh";
      iframe.style.borderRadius = "12px";
      var shell = iframe.parentElement;
      if (shell && shell !== document.body) {
        shell.style.display = "flex";
        shell.style.alignItems = "center";
        shell.style.justifyContent = "center";
        shell.style.padding = "8px";
        shell.style.boxSizing = "border-box";
      }
    });
  }

  function watchKomerzaEmbedClose() {
    if (window.__zombieEmbedWatch) return;
    window.__zombieEmbedWatch = true;
    var obs = new MutationObserver(function () {
      var open = !!document.querySelector(
        'iframe[src*="checkout.komerza"], iframe[src*="komerza.com/embed"], iframe[src*="embed.komerza"]'
      );
      document.documentElement.classList.toggle("zombie-embed-open", open);
      if (open) fitKomerzaEmbed();
    });
    obs.observe(document.documentElement, { childList: true, subtree: true });
  }

  async function openEmbedCheckout(items) {
    await ensureSdk();
    await ensureEmbed();
    watchKomerzaEmbedClose();
    var list = items;
    if (!list || !list.length) {
      list = (window.komerza.getBasket() || []).map(function (item) {
        return {
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity
        };
      });
    }
    if (!list.length) {
      window.location.href = "/cart/";
      return false;
    }
    if (window.Komerza && typeof window.Komerza.open === "function") {
      window.Komerza.open({
        items: list,
        theme: "dark"
      });
      document.documentElement.classList.add("zombie-embed-open");
      window.setTimeout(fitKomerzaEmbed, 50);
      window.setTimeout(fitKomerzaEmbed, 300);
      window.setTimeout(fitKomerzaEmbed, 800);
      return true;
    }
    window.location.href = "/cart/";
    return false;
  }

  async function mountCheckoutPage() {
    if (!document.body.hasAttribute("data-zombie-checkout-page")) return;
    var status = document.querySelector("[data-zombie-checkout-status]");
    try {
      await ensureSdk();
      var count = window.komerza.getBasketItemCount();
      if (!count) {
        if (status) status.textContent = "Your cart is empty — taking you back…";
        window.location.replace("/cart/");
        return;
      }
      if (status) status.textContent = "Opening secure checkout…";
      await openEmbedCheckout();
    } catch (err) {
      console.warn("[zombie-store] checkout embed", err);
      if (status) status.textContent = "Could not open checkout. Try again from your cart.";
    }
  }

  function injectNavCart() {
    if (document.querySelector("[data-zombie-cart-link]")) return;
    var a = document.createElement("a");
    a.href = "/cart/";
    a.dataset.zombieCartLink = "1";
    a.setAttribute("aria-label", "Cart");
    a.style.cssText = [
      "position:fixed",
      "right:18px",
      "bottom:22px",
      "z-index:9999",
      "display:inline-flex",
      "align-items:center",
      "justify-content:center",
      "gap:8px",
      "min-width:52px",
      "height:52px",
      "padding:0 14px",
      "border-radius:999px",
      "background:#8B48B5",
      "color:#fff",
      "text-decoration:none",
      "font-weight:700",
      "box-shadow:0 10px 28px rgba(0,0,0,.45)",
      "border:1px solid rgba(255,255,255,.12)"
    ].join(";");
    a.innerHTML = '<i class="fa-solid fa-bag-shopping" aria-hidden="true"></i><span data-zombie-cart-count hidden style="background:#fff;color:#8B48B5;border-radius:999px;min-width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;padding:0 6px;">0</span>';
    document.body.appendChild(a);
  }

  async function boot() {
    injectNavCart();
    bindCartBadge();
    await Promise.all([
      mountHomeCategories(),
      mountCategoryPage(),
      mountProductPage(),
      mountBoxImages(),
      mountCartPage(),
      mountCheckoutPage(),
      mountStatusPage()
    ]);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }

  window.ZombieStore = {
    getStore: getStore,
    publicCategories: publicCategories,
    productPath: productPath,
    categoryPath: categoryPath
  };
})();
