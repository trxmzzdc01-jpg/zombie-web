const { URL } = require("url");
const core = require("../lib/forums-api-core");

module.exports = async function handler(req, res) {
  try {
    const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost";
    const proto = req.headers["x-forwarded-proto"] || "https";
    const url = new URL(req.url || "/", proto + "://" + host);
    let pathname = url.searchParams.get("path");
    if (!pathname) {
      pathname =
        req.headers["x-forwarded-uri"] ||
        req.headers["x-invoke-path"] ||
        "/forums/";
      pathname = String(pathname).split("?")[0];
    }
    if (pathname === "/forums") pathname = "/forums/";

    const page = await core.renderForumPath(pathname);
    if (page === null) {
      res.statusCode = 404;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      return res.end("Not found");
    }
    if (page === undefined) {
      res.statusCode = 404;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      return res.end("Forum page not found");
    }
    return core.html(res, 200, page);
  } catch (e) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    return res.end(String(e && e.message ? e.message : e));
  }
};
