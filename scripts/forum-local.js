/**
 * Localhost-only forum CMS + admin.
 * Loaded by scripts/dev-server.js when this file exists.
 * Do NOT deploy / push this stack to production unless you mean to.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const dataApi = require("../lib/forums-data");
const render = require("../lib/forums-render");

const ROOT = path.join(__dirname, "..");
const ADMIN_DIR = path.join(ROOT, "admin", "forums");

function adminPassword() {
  return String(process.env.FORUM_ADMIN_PASSWORD || "")
    .trim()
    .normalize("NFC");
}

function tokenFor() {
  const pw = adminPassword();
  if (!pw) {
    return crypto.createHash("sha256").update("zombie-forum-unset").digest("hex");
  }
  return crypto
    .createHmac("sha256", "zombie-forum-local")
    .update(pw)
    .digest("hex");
}

function parseCookies(req) {
  const raw = req.headers.cookie || "";
  const out = Object.create(null);
  raw.split(";").forEach((part) => {
    const i = part.indexOf("=");
    if (i < 0) return;
    const k = part.slice(0, i).trim();
    const v = decodeURIComponent(part.slice(i + 1).trim());
    out[k] = v;
  });
  return out;
}

function isAuthed(req) {
  const cookies = parseCookies(req);
  return cookies.zombie_forum_admin === tokenFor();
}

function send(res, status, body, headers) {
  res.writeHead(status, headers || {});
  res.end(body);
}

function sendJson(res, status, obj, extraHeaders) {
  send(
    res,
    status,
    JSON.stringify(obj),
    Object.assign(
      {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*"
      },
      extraHeaders || {}
    )
  );
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function injectForumsNav(html) {
  if (!html || typeof html !== "string") return html;
  if (!html.includes('id="elNavSecondary_43"') && !html.includes("id='elNavSecondary_43'")) {
    return html;
  }
  if (
    html.includes('href="/forums/"') ||
    html.includes("href='/forums/'") ||
    html.includes('href="forums/"')
  ) {
    return html;
  }

  const forumsLi =
    '<li data="forum-live" id="elNavSecondary_forums" data-role="navBarItem" data-navApp="core" data-navExt="CustomItem">\n' +
    '<a href="/forums/" data-navItem-id="forums">\n' +
    "            <div class='_icon'><i class=\"fa-solid fa-comments\"></i></div>\n" +
    '          <span class="itemTitle">Forums</span>\n' +
    "</a>\n" +
    "</li>\n";

  // Insert Forums just before the Reviews (data="forum") item
  return html.replace(
    /<li data="forum" id=['"]elNavSecondary_43['"]/,
    forumsLi + '<li data="forum" id=\'elNavSecondary_43\''
  );
}

async function handleApi(req, res, url) {
  const p = url.pathname.replace(/\/+$/, "") || "/";
  const method = req.method || "GET";

  if (method === "OPTIONS") {
    return send(res, 204, "", {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Credentials": "true"
    });
  }

  if (p === "/api/forums" && method === "GET") {
    return sendJson(res, 200, dataApi.read());
  }

  if (p === "/api/forums/admin/session" && method === "GET") {
    return sendJson(res, 200, { ok: isAuthed(req) });
  }

  if (p === "/api/forums/admin/login" && method === "POST") {
    const body = await readBody(req);
    const got = String(body.password || "").trim().normalize("NFC");
    const want = adminPassword();
    if (!want) {
      return sendJson(res, 500, {
        ok: false,
        error: "Admin password is not configured on the server"
      });
    }
    if (got !== want) {
      return sendJson(res, 401, { ok: false, error: "Wrong password" });
    }
    return sendJson(
      res,
      200,
      { ok: true },
      {
        "Set-Cookie":
          "zombie_forum_admin=" +
          tokenFor() +
          "; Path=/; HttpOnly; SameSite=Lax"
      }
    );
  }

  if (p === "/api/forums/admin/logout" && method === "POST") {
    return sendJson(
      res,
      200,
      { ok: true },
      {
        "Set-Cookie":
          "zombie_forum_admin=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"
      }
    );
  }

  const needAuth =
    p.indexOf("/api/forums/admin/") === 0 &&
    p !== "/api/forums/admin/login" &&
    p !== "/api/forums/admin/session";
  if (needAuth && !isAuthed(req)) {
    return sendJson(res, 401, { ok: false, error: "Login required" });
  }

  if (p === "/api/forums/admin/topics" && method === "POST") {
    const body = await readBody(req);
    try {
      const topic = dataApi.createTopic(body);
      return sendJson(res, 201, { ok: true, topic });
    } catch (e) {
      return sendJson(res, 400, { ok: false, error: e.message });
    }
  }

  const topicMatch = p.match(/^\/api\/forums\/admin\/topics\/([^/]+)$/);
  if (topicMatch && method === "PUT") {
    const body = await readBody(req);
    try {
      const topic = dataApi.updateTopic(decodeURIComponent(topicMatch[1]), body);
      return sendJson(res, 200, { ok: true, topic });
    } catch (e) {
      return sendJson(res, 400, { ok: false, error: e.message });
    }
  }
  if (topicMatch && method === "DELETE") {
    try {
      dataApi.deleteTopic(decodeURIComponent(topicMatch[1]));
      return sendJson(res, 200, { ok: true });
    } catch (e) {
      return sendJson(res, 400, { ok: false, error: e.message });
    }
  }

  if (p === "/api/forums/admin/categories" && method === "POST") {
    const body = await readBody(req);
    try {
      const category = dataApi.createCategory(body);
      return sendJson(res, 201, { ok: true, category });
    } catch (e) {
      return sendJson(res, 400, { ok: false, error: e.message });
    }
  }

  const catMatch = p.match(/^\/api\/forums\/admin\/categories\/([^/]+)$/);
  if (catMatch && method === "PUT") {
    const body = await readBody(req);
    try {
      const category = dataApi.updateCategory(
        decodeURIComponent(catMatch[1]),
        body
      );
      return sendJson(res, 200, { ok: true, category });
    } catch (e) {
      return sendJson(res, 400, { ok: false, error: e.message });
    }
  }
  if (catMatch && method === "DELETE") {
    try {
      dataApi.deleteCategory(decodeURIComponent(catMatch[1]));
      return sendJson(res, 200, { ok: true });
    } catch (e) {
      return sendJson(res, 400, { ok: false, error: e.message });
    }
  }

  return false;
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

function serveForumPage(req, res, url) {
  const p = url.pathname;
  const data = dataApi.read();

  if (p === "/forums" || p === "/forums/") {
    send(res, 200, injectForumsNav(render.renderIndex(data)), {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store"
    });
    return true;
  }

  const forumMatch = p.match(/^\/forums\/forum\/([^/]+)\/?$/);
  if (forumMatch) {
    const cat = dataApi.findCategory(data, decodeURIComponent(forumMatch[1]));
    if (!cat) {
      send(res, 404, "Forum not found");
      return true;
    }
    send(res, 200, injectForumsNav(render.renderForum(data, cat)), {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store"
    });
    return true;
  }

  const topicMatch = p.match(/^\/forums\/topic\/([^/]+)\/?$/);
  if (topicMatch) {
    const topic = dataApi.findTopic(data, decodeURIComponent(topicMatch[1]));
    if (!topic) {
      send(res, 404, "Topic not found");
      return true;
    }
    send(res, 200, injectForumsNav(render.renderTopic(data, topic)), {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store"
    });
    return true;
  }

  return false;
}

/**
 * @returns {boolean|Promise<boolean>} true if handled
 */
async function handle(req, res, url) {
  const p = url.pathname;

  if (p === "/api/forums" || p.indexOf("/api/forums/") === 0) {
    const done = await handleApi(req, res, url);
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
