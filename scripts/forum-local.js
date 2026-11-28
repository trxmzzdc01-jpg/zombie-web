/**
 * Forum CMS + admin for the Node dev server.
 * Vercel uses api/forums-api.js + api/forums-page.js with the same core.
 */
const fs = require("fs");
const path = require("path");
const core = require("../lib/forums-api-core");

const ROOT = path.join(__dirname, "..");
const ADMIN_DIR = path.join(ROOT, "admin", "forums");

function send(res, status, body, headers) {
  res.writeHead(status, headers || {});
  res.end(body);
}

function injectForumsNav(html) {
  return core.injectForumsNav(html);
}

function serveAdmin(req, res, url) {
  let rel = url.pathname.replace(/^\/admin\/forums\/?/, "") || "index.html";
  if (rel.endsWith("/")) rel += "index.html";
  if (rel === "") rel = "index.html";
  const file = path.normalize(path.join(ADMIN_DIR, rel));
  if (!file.startsWith(ADMIN_DIR)) {
    send(res, 403, "Forbidden");
    return true;
  }
  if (!fs.existsSync(file)) {
    send(res, 404, "Admin file missing: " + rel);
    return true;
  }
  const ext = path.extname(file).toLowerCase();
  const mime =
    ext === ".css"
      ? "text/css; charset=utf-8"
      : ext === ".js"
        ? "application/javascript; charset=utf-8"
        : "text/html; charset=utf-8";
  send(res, 200, fs.readFileSync(file), {
    "Content-Type": mime,
    "Cache-Control": "no-store"
  });
  return true;
}

async function serveForumPage(req, res, url) {
  const page = await core.renderForumPath(url.pathname);
  if (page === null) {
    send(res, 404, "Not found");
    return true;
  }
  if (page === undefined) {
    return false;
  }
  send(res, 200, page, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store"
  });
  return true;
}

/**
 * @returns {boolean|Promise<boolean>} true if handled
 */
async function handle(req, res, url) {
  const p = url.pathname;

  if (p === "/api/forums" || p.indexOf("/api/forums/") === 0) {
    const done = await core.handleApi(req, res, url);
    return done !== false;
  }

  if (p === "/admin/forums" || p.indexOf("/admin/forums/") === 0) {
    return serveAdmin(req, res, url);
  }

  if (p === "/forums" || p.indexOf("/forums/") === 0) {
    return serveForumPage(req, res, url);
  }

  return false;
}

module.exports = {
  handle,
  injectForumsNav
};
