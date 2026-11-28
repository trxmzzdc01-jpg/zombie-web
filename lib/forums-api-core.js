/**
 * Shared forums admin API + page rendering for local server and Vercel.
 */
const crypto = require("crypto");
const dataApi = require("./forums-data");
const render = require("./forums-render");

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
    .createHmac("sha256", "zombie-forum-cms")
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

function cookieFlags(req) {
  const host = String(req.headers["x-forwarded-proto"] || "");
  const secure =
    host === "https" ||
    (!!process.env.VERCEL && process.env.VERCEL !== "0");
  return (
    "Path=/; HttpOnly; SameSite=Lax" + (secure ? "; Secure" : "")
  );
}

function readBody(req) {
  if (req.body && typeof req.body === "object") {
    return Promise.resolve(req.body);
  }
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

function json(res, status, obj, extraHeaders) {
  const body = JSON.stringify(obj);
  const headers = Object.assign(
    {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Credentials": "true"
    },
    extraHeaders || {}
  );
  if (typeof res.status === "function") {
    res.statusCode = status;
    Object.keys(headers).forEach((k) => res.setHeader(k, headers[k]));
    return res.end(body);
  }
  res.writeHead(status, headers);
  res.end(body);
}

function html(res, status, body) {
  const headers = {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store"
  };
  if (typeof res.status === "function") {
    res.statusCode = status;
    Object.keys(headers).forEach((k) => res.setHeader(k, headers[k]));
    return res.end(body);
  }
  res.writeHead(status, headers);
  res.end(body);
}

function injectForumsNav(pageHtml) {
  if (!pageHtml || typeof pageHtml !== "string") return pageHtml;
  if (
    !pageHtml.includes('id="elNavSecondary_43"') &&
    !pageHtml.includes("id='elNavSecondary_43'")
  ) {
    return pageHtml;
  }
  if (
    pageHtml.includes('href="/forums/"') ||
    pageHtml.includes("href='/forums/'") ||
    pageHtml.includes('href="forums/"')
  ) {
    return pageHtml;
  }
  const forumsLi =
    '<li data="forum-live" id="elNavSecondary_forums" data-role="navBarItem" data-navApp="core" data-navExt="CustomItem">\n' +
    '<a href="/forums/" data-navItem-id="forums">\n' +
    "            <div class='_icon'><i class=\"fa-solid fa-comments\"></i></div>\n" +
    '          <span class="itemTitle">Forums</span>\n' +
    "</a>\n" +
    "</li>\n";
  return pageHtml.replace(
    /<li data="forum" id=['"]elNavSecondary_43['"]/,
    forumsLi + '<li data="forum" id=\'elNavSecondary_43\''
  );
}

function requestPath(req, url) {
  const q = url && url.searchParams && url.searchParams.get("path");
  if (q) return q;
  const fwd =
    req.headers["x-forwarded-uri"] ||
    req.headers["x-invoke-path"] ||
    req.headers["x-vercel-forwarded-path"] ||
    "";
  if (fwd) return String(fwd).split("?")[0];
  if (url && url.pathname) return url.pathname;
  return String(req.url || "/").split("?")[0];
}

async function handleApi(req, res, url) {
  const p = requestPath(req, url).replace(/\/+$/, "") || "/";
  const method = req.method || "GET";

  if (method === "OPTIONS") {
    return json(res, 204, {});
  }

  if (p === "/api/forums" && method === "GET") {
    const data = await dataApi.readAsync();
    delete data.__sha;
    return json(res, 200, data);
  }

  if (p === "/api/forums/admin/session" && method === "GET") {
    return json(res, 200, { ok: isAuthed(req) });
  }

  if (p === "/api/forums/admin/login" && method === "POST") {
    const body = await readBody(req);
    const got = String(body.password || "").trim().normalize("NFC");
    const want = adminPassword();
    if (!want) {
      return json(res, 500, {
        ok: false,
        error: "FORUM_ADMIN_PASSWORD is not set on the server"
      });
    }
    if (got !== want) {
      return json(res, 401, { ok: false, error: "Wrong password" });
    }
    return json(
      res,
      200,
      { ok: true },
      {
        "Set-Cookie":
          "zombie_forum_admin=" + tokenFor() + "; " + cookieFlags(req)
      }
    );
  }

  if (p === "/api/forums/admin/logout" && method === "POST") {
    return json(
      res,
      200,
      { ok: true },
      {
        "Set-Cookie":
          "zombie_forum_admin=; " + cookieFlags(req) + "; Max-Age=0"
      }
    );
  }

  const needAuth =
    p.indexOf("/api/forums/admin/") === 0 &&
    p !== "/api/forums/admin/login" &&
    p !== "/api/forums/admin/session";
  if (needAuth && !isAuthed(req)) {
    return json(res, 401, { ok: false, error: "Login required" });
  }

  if (p === "/api/forums/admin/topics" && method === "POST") {
    const body = await readBody(req);
    try {
      const topic = await dataApi.createTopic(body);
      return json(res, 201, { ok: true, topic });
    } catch (e) {
      return json(res, 400, { ok: false, error: e.message });
    }
  }

  const topicMatch = p.match(/^\/api\/forums\/admin\/topics\/([^/]+)$/);
  if (topicMatch && method === "PUT") {
    const body = await readBody(req);
    try {
      const topic = await dataApi.updateTopic(
        decodeURIComponent(topicMatch[1]),
        body
      );
      return json(res, 200, { ok: true, topic });
    } catch (e) {
      return json(res, 400, { ok: false, error: e.message });
    }
  }
  if (topicMatch && method === "DELETE") {
    try {
      await dataApi.deleteTopic(decodeURIComponent(topicMatch[1]));
      return json(res, 200, { ok: true });
    } catch (e) {
      return json(res, 400, { ok: false, error: e.message });
    }
  }

  if (p === "/api/forums/admin/categories" && method === "POST") {
    const body = await readBody(req);
    try {
      const category = await dataApi.createCategory(body);
      return json(res, 201, { ok: true, category });
    } catch (e) {
      return json(res, 400, { ok: false, error: e.message });
    }
  }

  const catMatch = p.match(/^\/api\/forums\/admin\/categories\/([^/]+)$/);
  if (catMatch && method === "PUT") {
    const body = await readBody(req);
    try {
      const category = await dataApi.updateCategory(
        decodeURIComponent(catMatch[1]),
        body
      );
      return json(res, 200, { ok: true, category });
    } catch (e) {
      return json(res, 400, { ok: false, error: e.message });
    }
  }
  if (catMatch && method === "DELETE") {
    try {
      await dataApi.deleteCategory(decodeURIComponent(catMatch[1]));
      return json(res, 200, { ok: true });
    } catch (e) {
      return json(res, 400, { ok: false, error: e.message });
    }
  }

  return false;
}

async function renderForumPath(pathname) {
  const p = String(pathname || "/").replace(/\/+$/, "") || "/";
  const data = await dataApi.readAsync();
  delete data.__sha;

  if (p === "/forums" || p === "/forums/") {
    return injectForumsNav(render.renderIndex(data));
  }

  const forumMatch = p.match(/^\/forums\/forum\/([^/]+)\/?$/);
  if (forumMatch) {
    const cat = dataApi.findCategory(data, decodeURIComponent(forumMatch[1]));
    if (!cat) return null;
    return injectForumsNav(render.renderForum(data, cat));
  }

  const topicMatch = p.match(/^\/forums\/topic\/([^/]+)\/?$/);
  if (topicMatch) {
    const topic = dataApi.findTopic(data, decodeURIComponent(topicMatch[1]));
    if (!topic) return null;
    return injectForumsNav(render.renderTopic(data, topic));
  }

  return undefined;
}

module.exports = {
  adminPassword,
  tokenFor,
  isAuthed,
  handleApi,
  renderForumPath,
  injectForumsNav,
  requestPath,
  json,
  html,
  readBody
};
