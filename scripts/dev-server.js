const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");
const https = require("https");

const ROOT = require("path").join(__dirname, "..");
const PORT = 8080;

function loadEnv() {
  const envPath = path.join(ROOT, ".env");
  if (!fs.existsSync(envPath)) return;
  const text = fs.readFileSync(envPath, "utf8");
  text.split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) return;
    const key = m[1];
    let val = m[2];
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  });
}
loadEnv();

const KOMERZA_API_KEY = process.env.KOMERZA_API_KEY || "";
const KOMERZA_STORE_ID =
  process.env.KOMERZA_STORE_ID || "cd10dc46-451a-4874-af2a-d8eb3a67c19c";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".map": "application/json",
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, headers);
  res.end(body);
}

function safeJoin(root, reqPath) {
  const decoded = decodeURIComponent(reqPath.split("?")[0]);
  const cleaned = decoded.replace(/^\/+/, "") || "index.html";
  const full = path.normalize(path.join(root, cleaned));
  if (!full.startsWith(root)) return null;
  return full;
}

function httpsJson(url, headers) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      { method: "GET", headers: headers || {} },
      (r) => {
        const chunks = [];
        r.on("data", (c) => chunks.push(c));
        r.on("end", () => {
          const raw = Buffer.concat(chunks).toString("utf8");
          try {
            resolve({ status: r.statusCode, json: JSON.parse(raw), raw });
          } catch (e) {
            reject(new Error("Invalid JSON from Komerza (" + r.statusCode + ")"));
          }
        });
      }
    );
    req.on("error", reject);
    req.end();
  });
}

async function proxyKomerza(pathname) {
  if (!KOMERZA_API_KEY) {
    const err = new Error("KOMERZA_API_KEY missing on server");
    err.status = 500;
    throw err;
  }
  const url = "https://api.komerza.com" + pathname;
  const res = await httpsJson(url, {
    Authorization: "Bearer " + KOMERZA_API_KEY,
    Accept: "application/json",
  });
  if (res.status >= 400) {
    const err = new Error("Komerza upstream " + res.status);
    err.status = res.status;
    err.body = res.raw;
    throw err;
  }
  return res.json;
}

const PRODUCT_TEMPLATE = path.join(
  ROOT,
  "store",
  "product",
  "_shell",
  "index.html"
);

/** Localhost forum CMS (admin + live /forums). Optional — missing file = old redirect. */
let forumLocal = null;
try {
  forumLocal = require("./forum-local");
} catch (e) {
  forumLocal = null;
}

function injectHtml(buf) {
  if (!forumLocal || !forumLocal.injectForumsNav) return buf;
  try {
    const text = Buffer.isBuffer(buf) ? buf.toString("utf8") : String(buf);
    if (!text.includes("<html") && !text.includes("<!DOCTYPE")) return buf;
    return forumLocal.injectForumsNav(text);
  } catch (e) {
    return buf;
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const p = url.pathname;

  if (forumLocal) {
    try {
      const handled = await forumLocal.handle(req, res, url);
      if (handled) return;
    } catch (e) {
      console.error("[forum-local]", e);
      return send(res, 500, String(e && e.message ? e.message : e));
    }
  }

  if (p === "/guides" || p === "/guides/" || p.startsWith("/guides/")) {
    res.writeHead(302, {
      Location: "https://zombie-setup.vercel.app/",
      "Cache-Control": "no-store",
    });
    return res.end();
  }

  if (p === "/forums" || p === "/forums/" || p.startsWith("/forums/")) {
    res.writeHead(302, {
      Location: "/",
      "Cache-Control": "no-store",
    });
    return res.end();
  }

  if (
    p === "/api/reviews" ||
    p === "/api/reviews/" ||
    p === "/reviews/api/reviews"
  ) {
    const reviews = fs.readFileSync(path.join(ROOT, "data", "reviews.json"));
    return send(res, 200, reviews, {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store",
    });
  }

  if (p === "/api/komerza/categories" || p === "/api/komerza/categories/") {
    try {
      const json = await proxyKomerza(
        "/stores/" + KOMERZA_STORE_ID + "/categories"
      );
      return send(res, 200, JSON.stringify(json), {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      });
    } catch (e) {
      return send(res, e.status || 502, e.body || e.message, {
        "Content-Type": "text/plain; charset=utf-8",
      });
    }
  }

  if (p === "/api/komerza/products" || p === "/api/komerza/products/") {
    try {
      const json = await proxyKomerza(
        "/stores/" + KOMERZA_STORE_ID + "/products"
      );
      return send(res, 200, JSON.stringify(json), {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      });
    } catch (e) {
      return send(res, e.status || 502, e.body || e.message, {
        "Content-Type": "text/plain; charset=utf-8",
      });
    }
  }

  /* Product pages — prefer the local HTML (galleries / layout), fall back to shell */
  const productMatch = p.match(/^\/store\/product\/([^/]+)\/?$/);
  if (
    productMatch &&
    productMatch[1] !== "_template" &&
    productMatch[1] !== "_shell"
  ) {
    const slug = decodeURIComponent(productMatch[1]);
    const localProduct = path.join(
      ROOT,
      "store",
      "product",
      slug,
      "index.html"
    );
    const productFile = fs.existsSync(localProduct)
      ? localProduct
      : PRODUCT_TEMPLATE;
    fs.readFile(productFile, (readErr, data) => {
      if (readErr) return send(res, 500, "Product template missing");
      send(res, 200, injectHtml(data), {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
      });
    });
    return;
  }

  let filePath = safeJoin(ROOT, p);
  if (!filePath) return send(res, 403, "Forbidden");

  fs.stat(filePath, (err, st) => {
    if (!err && st.isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }

    fs.readFile(filePath, (readErr, data) => {
      if (readErr) {
        console.log("404", p);
        return send(res, 404, "Not found: " + p);
      }
      const ext = path.extname(filePath).toLowerCase();
      const mime =
        MIME[ext] ||
        (filePath.includes(".css")
          ? "text/css; charset=utf-8"
          : "application/octet-stream");
      const body =
        mime.indexOf("text/html") === 0 ? injectHtml(data) : data;
      send(res, 200, body, {
        "Content-Type": mime,
        "Cache-Control": "no-cache",
      });
    });
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Zombie mirror → http://127.0.0.1:${PORT}`);
  if (forumLocal) {
    console.log(`Forums (local)  → http://127.0.0.1:${PORT}/forums/`);
    console.log(`Forum admin     → http://127.0.0.1:${PORT}/admin/forums/`);
  }
});
