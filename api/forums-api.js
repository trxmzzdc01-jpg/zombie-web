const { URL } = require("url");
const core = require("../lib/forums-api-core");

module.exports = async function handler(req, res) {
  try {
    const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost";
    const proto = req.headers["x-forwarded-proto"] || "https";
    const rawUrl = req.url || "/";
    const url = new URL(rawUrl, proto + "://" + host);

    // Normalize rewritten paths: /api/forums-api → treat query path or reconstruct
    let pathname = url.pathname;
    if (pathname.indexOf("/api/forums-api") === 0) {
      const via = url.searchParams.get("path");
      if (via) pathname = via;
      else {
        // /api/forums-api + leftover? Prefer x-match / forwarded
        pathname =
          req.headers["x-forwarded-uri"] ||
          req.headers["x-invoke-path"] ||
          "/api/forums";
        pathname = String(pathname).split("?")[0];
      }
    }

    const fakeUrl = {
      pathname,
      searchParams: url.searchParams
    };

    const handled = await core.handleApi(req, res, fakeUrl);
    if (handled === false) {
      return core.json(res, 404, { ok: false, error: "Not found" });
    }
  } catch (e) {
    return core.json(res, 500, {
      ok: false,
      error: String(e && e.message ? e.message : e)
    });
  }
};
