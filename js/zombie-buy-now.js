/**
 * Zombie Buy Now → checkout redirect
 * Intercepts product page #add_to_cart and sends users to /order?product=&plan=
 */
(function () {
  "use strict";

  var catalogPromise = null;

  function normalizeLabel(text) {
    return String(text || "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function planFromTypeText(text) {
    var t = normalizeLabel(text);

    if (!t) return "1day";
    if (t.indexOf("lifetime") === 0) return "lifetime";
    if (t === "1 day" || t === "1day") return "1day";
    if (t === "3 days" || t === "3days") return "3days";
    if (t === "1 week" || t === "1week") return "1week";
    if (t === "1 month" || t === "1month") return "1month";
    if (t === "one time" || t === "one-time" || t === "onetime") return "1day";
    if (t.indexOf("lifetime") !== -1) return "lifetime";
    if (t === "0 - 250 hours" || t === "0-250 hours") return "n-0-250";
    if (t === "250 - 500 hours" || t === "250-500 hours") return "n-250-500";
    if (t === "500 - 1000 hours" || t === "500-1000 hours") return "n-500-1000";
    if (t === "1000 - 2000 hours" || t === "1000-2000 hours") return "n-1000-2000";
    if (t === "2000 - 3000 hours" || t === "2000-3000 hours") return "n-2000-3000";
    if (t === "3000 - 7000 hours" || t === "3000-7000 hours") return "n-3000-7000";
    if (t === "7000+ hours" || t === "7000 + hours") return "n-7000plus";
    if (t === "inactive 5d") return "i-5d";
    if (t === "inactive 15d") return "i-15d";
    if (t === "inactive 5d (500h+)") return "i-5d-500";
    if (t === "inactive 15d (500h+)") return "i-15d-500";
    if (t === "inactive 5d (1000h+)") return "i-5d-1000";
    if (t === "inactive 15d (1000h+)") return "i-15d-1000";
    if (t === "premium (500h+)") return "p-500";
    if (t === "premium (1000h+)") return "p-1000";
    if (t === "premium inactive") return "p-inactive";
    if (t === "0 - 99 hours" || t === "0-99 hours") return "0-99";
    if (t === "100 - 200 hours" || t === "100-200 hours") return "100-200";
    if (t === "200 - 300 hours" || t === "200-300 hours") return "200-300";
    if (t === "200+ hours" || t === "200 + hours") return "t1-200plus";
    if (t === "300+ hours" || t === "300 + hours") return "300plus";
    if (t.indexOf("inactive 15d") >= 0 && (t.indexOf("0-99") >= 0 || t.indexOf("0 - 99") >= 0)) {
      return "t1-inactive-0-99";
    }
    if (t.indexOf("inactive 15d") >= 0 && (t.indexOf("100-200") >= 0 || t.indexOf("100 - 200") >= 0)) {
      return "t1-inactive-100-200";
    }
    if (t.indexOf("inactive 15d") >= 0 && t.indexOf("200+") >= 0) return "t1-inactive-200plus";
    if (t.indexOf("inactive") === 0 && t.indexOf("0 - 99") >= 0) return "inactive-0-99";
    if (t.indexOf("inactive") === 0 && t.indexOf("100 - 200") >= 0) return "inactive-100-200";
    if (t.indexOf("inactive") === 0 && (t.indexOf("+300") >= 0 || t.indexOf("300+") >= 0)) {
      return "inactive-300plus";
    }
    return "1day";
  }

  function slugFromPath() {
    var m = (location.pathname || "").match(/\/store\/product\/([^\/?#]+)\/?/i);
    return m ? decodeURIComponent(m[1]) : "";
  }

  function loadCatalog() {
    if (!catalogPromise) {
      // ?nfa=<slug> asks the server for live reseller stock of this product only (ignored for non-account products).
      var nfa = slugFromPath();
      catalogPromise = fetch("/api/catalog" + (nfa ? "?nfa=" + encodeURIComponent(nfa) : ""), { cache: "no-store" })
        .then(function (res) {
          return res.json();
        })
        .catch(function () {
          return { products: {}, requireStock: [], stock: {} };
        });
    }
    return catalogPromise;
  }

  function planKeyForProduct(product, text, attr) {
    var plans = (product && product.plans) || {};
    if (attr && plans[attr]) return attr;
    var keys = Object.keys(plans);
    var norm = normalizeLabel(text);
    for (var i = 0; i < keys.length; i++) {
      var row = plans[keys[i]] || {};
      if (normalizeLabel(row.label) === norm || normalizeLabel(row.duration) === norm) {
        return keys[i];
      }
    }
    if (attr) return attr;
    if (keys.length === 1) return keys[0];
    return planFromTypeText(text);
  }

  function annotatePlanButtons(catalogProduct) {
    var buttons = document.querySelectorAll(".elCluster_button");
    buttons.forEach(function (btn) {
      var typeEl = btn.querySelector(".elClusterButton_type");
      var text = typeEl ? typeEl.textContent : "";
      var plan = planKeyForProduct(catalogProduct, text, btn.getAttribute("data-zombie-plan"));
      btn.setAttribute("data-zombie-plan", plan);
    });
  }

  function applyCatalogPrices(catalogProduct) {
    if (!catalogProduct || !catalogProduct.plans) return;
    document.querySelectorAll(".elCluster_button").forEach(function (btn) {
      var typeEl = btn.querySelector(".elClusterButton_type");
      var plan = planKeyForProduct(catalogProduct, typeEl ? typeEl.textContent : "", btn.getAttribute("data-zombie-plan"));
      var row = catalogProduct.plans[plan];
      if (!row) return;
      if (row.priceId) btn.setAttribute("data-shopify-variant-id", row.priceId);
      if (!row.price) return;
      btn.setAttribute("data-price", row.price);
      var num = btn.querySelector(".elClusterButton_number");
      if (num) num.textContent = row.price;
    });
    var active =
      document.querySelector(".elCluster_button.active") ||
      document.querySelector(".elCluster_button");
    var hero = document.querySelector("[data-role='price']");
    if (active && hero) {
      hero.textContent = active.getAttribute("data-price") || hero.textContent;
    }
  }

  function selectedPlan(catalogProduct) {
    var active =
      document.querySelector(".elCluster_button.active") ||
      document.querySelector(".elCluster_button");
    if (!active) {
      var plans = (catalogProduct && catalogProduct.plans) || {};
      var keys = Object.keys(plans);
      return keys.length === 1 ? keys[0] : "1day";
    }
    var typeEl = active.querySelector(".elClusterButton_type");
    return planKeyForProduct(
      catalogProduct,
      typeEl ? typeEl.textContent : "",
      active.getAttribute("data-zombie-plan")
    );
  }

  function injectStyle() {
    if (document.getElementById("zombieStockGateStyle")) return;
    var style = document.createElement("style");
    style.id = "zombieStockGateStyle";
    style.textContent =
      ".elCluster_button .stock.zombie-stock-out{color:#e11d2e!important;font-weight:700}" +
      ".elCluster_button.active .stock.zombie-stock-out,.elCluster_button:hover .stock.zombie-stock-out{color:#ff6b6b!important}" +
      ".elCluster_button .stock.zombie-stock-in{color:#3dd68c!important;font-weight:700}" +
      ".elCluster_button.active .stock.zombie-stock-in,.elCluster_button:hover .stock.zombie-stock-in{color:#3dd68c!important}" +
      ".elCluster_typeTabs{display:flex;gap:6px;margin:0 0 12px;padding:4px;width:fit-content;max-width:100%;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:10px}" +
      ".elCluster_typeTab{appearance:none;border:0;background:transparent;color:#8b93a7;font-weight:700;font-size:13px;line-height:1;padding:8px 16px;border-radius:8px;cursor:pointer}" +
      ".elCluster_typeTab.isActive{background:#8B48B5;color:#fff}" +
      ".elCluster_buttons > li[hidden]{display:none!important}";
    document.head.appendChild(style);
  }

  function isBlocked(catalog, slug, plan) {
    var stock = (catalog && catalog.stock) || {};
    var key = slug + ":" + plan;
    if (Object.prototype.hasOwnProperty.call(stock, key)) {
      return Number(stock[key] || 0) <= 0;
    }
    var required = (catalog && catalog.requireStock) || [];
    if (required.indexOf(slug) < 0) return false;
    return Number(stock[key] || 0) <= 0;
  }

  function currentAccountType() {
    var tab =
      document.querySelector(".elCluster_typeTab.isActive") ||
      document.querySelector(".elCluster_typeTab");
    return (tab && tab.getAttribute("data-zombie-account-type")) || "";
  }

  function applyAccountType(type) {
    var next = String(type || currentAccountType() || "1");
    var tabs = document.querySelectorAll(".elCluster_typeTab");
    // Only account pages group their plans by type. Every other product keeps all its plan buttons visible.
    if (!document.querySelector(".elCluster_button[data-zombie-account-type]")) return;
    tabs.forEach(function (tab) {
      var on = tab.getAttribute("data-zombie-account-type") === next;
      tab.classList.toggle("isActive", on);
      tab.setAttribute("aria-selected", on ? "true" : "false");
    });
    var visible = [];
    document.querySelectorAll(".elCluster_buttons > li").forEach(function (item) {
      var btn = item.querySelector(".elCluster_button");
      var match = !!(btn && btn.getAttribute("data-zombie-account-type") === next);
      item.hidden = !match;
      if (btn && !match) btn.classList.remove("active");
      if (match && btn) visible.push(btn);
    });
    var active = visible.filter(function (btn) {
      return btn.classList.contains("active");
    })[0];
    if (!active && visible.length) {
      active =
        visible.filter(function (btn) {
          var stockEl = btn.querySelector(".stock");
          return !(stockEl && stockEl.classList.contains("zombie-stock-out"));
        })[0] || visible[0];
      visible.forEach(function (btn) {
        btn.classList.toggle("active", btn === active);
      });
    }
    var hero = document.querySelector("[data-role='price']");
    if (active && hero) {
      hero.textContent = active.getAttribute("data-price") || hero.textContent;
    }
  }

  function markVariantStock(catalog, slug) {
    var product = (catalog.products || {})[slug];
    document.querySelectorAll(".elCluster_button").forEach(function (btn) {
      var typeEl = btn.querySelector(".elClusterButton_type");
      var plan = planKeyForProduct(
        product,
        typeEl ? typeEl.textContent : "",
        btn.getAttribute("data-zombie-plan")
      );
      var stockEl = btn.querySelector(".stock");
      if (!stockEl) return;
      if (!stockEl.getAttribute("data-zombie-stock-label")) {
        stockEl.setAttribute("data-zombie-stock-label", stockEl.textContent.trim() || "In Stock");
      }
      var out = isBlocked(catalog, slug, plan);
      var key = slug + ":" + plan;
      var counts = catalog.stock || {};
      var label = stockEl.getAttribute("data-zombie-stock-label");
      if (/-account$/.test(slug) && Object.prototype.hasOwnProperty.call(counts, key)) {
        var count = Math.max(0, Number(counts[key]) || 0);
        out = count <= 0;
        label = "In Stock";
      }
      stockEl.textContent = out ? "OUT OF STOCK" : label;
      stockEl.classList.toggle("zombie-stock-out", out);
      stockEl.classList.toggle("zombie-stock-in", !out && /-account$/.test(slug));
    });
  }

  function showOutOfStock(on) {
    var btn = document.getElementById("add_to_cart");
    var note = document.getElementById("zombieOutOfStock");
    if (note) note.remove();
    if (btn) {
      btn.disabled = !!on;
      btn.setAttribute("aria-disabled", on ? "true" : "false");
    }
  }

  function findBuyForm() {
    var btn = document.getElementById("add_to_cart");
    if (btn && btn.form) return btn.form;
    return (
      document.querySelector('form[action*="add"]') ||
      document.querySelector(".elCluster_pricing form") ||
      (btn && btn.closest("form"))
    );
  }

  async function refreshStockGate() {
    var slug = slugFromPath();
    if (!slug) return { blocked: false, plan: "", slug: "" };
    var catalog = await loadCatalog();
    var product = (catalog.products || {})[slug];
    annotatePlanButtons(product);
    applyCatalogPrices(product);
    markVariantStock(catalog, slug);
    applyAccountType(currentAccountType());
    var plan = selectedPlan(product);
    var blocked = isBlocked(catalog, slug, plan);
    showOutOfStock(blocked);
    return { blocked: blocked, plan: plan, slug: slug };
  }

  async function goToCheckout(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
    }
    var gate = await refreshStockGate();
    if (!gate.slug) return;
    if (gate.blocked) return;
    var qtyField =
      document.getElementById("cluster_input_quantity") ||
      document.getElementById("quantity_input_hidden");
    var qty = parseInt(qtyField && qtyField.value, 10);
    if (!isFinite(qty) || qty < 1) qty = 1;
    if (qty > 20) qty = 20;
    var query =
      "product=" +
      encodeURIComponent(gate.slug) +
      "&plan=" +
      encodeURIComponent(gate.plan) +
      (qty > 1 ? "&quantity=" + encodeURIComponent(String(qty)) : "");
    // Hand the product details to the checkout page so its order summary fills in at once instead of waiting
    // on the order request. The checkout page still replaces them with the server's numbers when they arrive.
    try {
      var shownCatalog = await loadCatalog();
      var shownProduct = (shownCatalog.products || {})[gate.slug];
      var shownPlan = shownProduct && shownProduct.plans && shownProduct.plans[gate.plan];
      if (shownProduct && shownPlan) {
        sessionStorage.setItem(
          "zombie.checkoutPreview",
          JSON.stringify({
            product: gate.slug,
            plan: gate.plan,
            productName: shownProduct.name,
            image: shownProduct.image,
            price: shownPlan.price,
            duration: shownPlan.duration || shownPlan.label,
            quantity: qty
          })
        );
      }
    } catch (previewErr) {}
    try {
      var headers = { "Content-Type": "application/json" };
      try {
        if (window.zombieAuth && window.zombieAuth.getSession) {
          var sessionRes = await window.zombieAuth.getSession();
          var session = sessionRes && sessionRes.data && sessionRes.data.session;
          if (session && session.access_token) headers.Authorization = "Bearer " + session.access_token;
        }
      } catch (authErr) {}
      var res = await fetch("/api/create-order", {
        method: "POST",
        headers: headers,
        cache: "no-store",
        body: JSON.stringify({
          product: gate.slug,
          plan: gate.plan,
          quantity: qty
        })
      });
      var json = await res.json().catch(function () {
        return {};
      });
      if (res.ok && json && json.id) {
        // The order's view token: the checkout page sends it with every payment request, which proves this browser
        // started the order (needed to apply an affiliate code and to link the buyer's email / account).
        if (json.viewToken) {
          try {
            sessionStorage.setItem("zombie.orderToken." + String(json.id), String(json.viewToken));
          } catch (tokenErr) {}
        }
        location.href =
          "/checkout/?order=" +
          encodeURIComponent(json.id) +
          "&" +
          query;
        return;
      }
    } catch (err) {}
    location.href = "/checkout/?" + query;
  }

  function bind() {
    injectStyle();
    applyAccountType(currentAccountType());
    annotatePlanButtons(null);
    refreshStockGate();

    document.addEventListener(
      "click",
      function (e) {
        var typeTab = e.target.closest && e.target.closest(".elCluster_typeTab");
        if (typeTab) {
          e.preventDefault();
          applyAccountType(typeTab.getAttribute("data-zombie-account-type") || currentAccountType());
          refreshStockGate();
          return;
        }
        var clusterBtn = e.target.closest && e.target.closest(".elCluster_button");
        if (clusterBtn) {
          setTimeout(function () {
            refreshStockGate();
          }, 0);
        }
      },
      true
    );

    var form = findBuyForm();
    if (form) {
      form.addEventListener(
        "submit",
        function (e) {
          goToCheckout(e);
        },
        true
      );
    }

    var buyBtn = document.getElementById("add_to_cart");
    if (buyBtn) {
      buyBtn.addEventListener(
        "click",
        function (e) {
          if (buyBtn.type === "submit" && buyBtn.form) return;
          goToCheckout(e);
        },
        true
      );
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bind);
  } else {
    bind();
  }
})();
