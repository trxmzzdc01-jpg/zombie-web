module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    return res.end();
  }

  const key = process.env.KOMERZA_API_KEY;
  const storeId =
    process.env.KOMERZA_STORE_ID || "cd10dc46-451a-4874-af2a-d8eb3a67c19c";
  if (!key) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    return res.end("KOMERZA_API_KEY missing");
  }

  try {
    const upstream = await fetch(
      "https://api.komerza.com/stores/" + storeId + "/categories",
      {
        headers: {
          Authorization: "Bearer " + key,
          Accept: "application/json",
        },
      }
    );
    const text = await upstream.text();
    res.statusCode = upstream.status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.end(text);
  } catch (err) {
    res.statusCode = 502;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    return res.end(String(err && err.message ? err.message : err));
  }
};
