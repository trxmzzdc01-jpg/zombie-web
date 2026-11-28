/**
 * Forums data persistence.
 * Local: data/forums.json on disk.
 * Vercel: GitHub Contents API (FORUMS_GITHUB_TOKEN) so edits survive deploys.
 */
const fs = require("fs");
const path = require("path");
const https = require("https");

const DATA_PATH = path.join(__dirname, "..", "data", "forums.json");

function repoSlug() {
  return (
    process.env.FORUMS_GITHUB_REPO ||
    process.env.GITHUB_REPOSITORY ||
    "trxmzzdc01-jpg/zombie-web"
  );
}

function branch() {
  return process.env.FORUMS_GITHUB_BRANCH || "main";
}

function token() {
  return (
    process.env.FORUMS_GITHUB_TOKEN ||
    process.env.GITHUB_TOKEN ||
    process.env.GH_TOKEN ||
    ""
  ).trim();
}

function useGithub() {
  return !!token();
}

function ghRequest(method, apiPath, body) {
  const payload = body == null ? null : JSON.stringify(body);
  const headers = {
    Accept: "application/vnd.github+json",
    Authorization: "Bearer " + token(),
    "User-Agent": "zombie-forums-cms",
    "X-GitHub-Api-Version": "2022-11-28"
  };
  if (payload) {
    headers["Content-Type"] = "application/json";
    headers["Content-Length"] = Buffer.byteLength(payload);
  }
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: "api.github.com",
        path: apiPath,
        method,
        headers
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const raw = Buffer.concat(chunks).toString("utf8");
          let json = null;
          try {
            json = raw ? JSON.parse(raw) : null;
          } catch (e) {
            json = null;
          }
          if (res.statusCode >= 400) {
            const msg =
              (json && (json.message || json.error)) ||
              "GitHub API " + res.statusCode;
            const err = new Error(msg);
            err.status = res.statusCode;
            err.body = json;
            return reject(err);
          }
          resolve({ status: res.statusCode, json, raw });
        });
      }
    );
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function readLocal() {
  return JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
}

function writeLocal(data) {
  fs.writeFileSync(DATA_PATH, JSON.stringify(data, null, 2) + "\n", "utf8");
  return data;
}

async function githubGet() {
  const [owner, repo] = repoSlug().split("/");
  const apiPath =
    "/repos/" +
    owner +
    "/" +
    repo +
    "/contents/data/forums.json?ref=" +
    encodeURIComponent(branch());
  const res = await ghRequest("GET", apiPath);
  const content = Buffer.from(res.json.content || "", "base64").toString("utf8");
  const data = JSON.parse(content);
  data.__sha = res.json.sha;
  return data;
}

async function githubPut(data, sha) {
  const [owner, repo] = repoSlug().split("/");
  const apiPath = "/repos/" + owner + "/" + repo + "/contents/data/forums.json";
  const body = {
    message: "chore(forums): update CMS data via admin",
    content: Buffer.from(JSON.stringify(data, null, 2) + "\n", "utf8").toString(
      "base64"
    ),
    branch: branch()
  };
  if (sha) body.sha = sha;
  const res = await ghRequest("PUT", apiPath, body);
  return res.json;
}

async function get() {
  if (useGithub()) {
    try {
      return await githubGet();
    } catch (e) {
      // First deploy / missing remote file → seed from bundled JSON
      if (e.status === 404) {
        const local = readLocal();
        delete local.__sha;
        return local;
      }
      throw e;
    }
  }
  return readLocal();
}

async function set(data) {
  const clean = Object.assign({}, data);
  const sha = clean.__sha;
  delete clean.__sha;
  clean.meta = clean.meta || {};
  clean.meta.updatedAt = new Date().toISOString();

  if (useGithub()) {
    let useSha = sha;
    if (!useSha) {
      try {
        const current = await githubGet();
        useSha = current.__sha;
      } catch (e) {
        useSha = undefined;
      }
    }
    await githubPut(clean, useSha);
    // Keep local copy in sync when running on a writable machine
    try {
      writeLocal(clean);
    } catch (e) {}
    return clean;
  }

  return writeLocal(clean);
}

module.exports = {
  DATA_PATH,
  useGithub,
  get,
  set,
  readLocal,
  writeLocal,
  repoSlug,
  branch
};
