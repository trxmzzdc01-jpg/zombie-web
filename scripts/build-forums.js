/**
 * Bake /forums static HTML from data/forums.json so production (Vercel) serves the CMS content.
 * Run: node scripts/build-forums.js
 */
const fs = require("fs");
const path = require("path");
const dataApi = require("../lib/forums-data");
const render = require("../lib/forums-render");
const { injectForumsNav } = require("../lib/forums-api-core");

const ROOT = path.join(__dirname, "..");
const FORUMS = path.join(ROOT, "forums");

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writePage(relPath, html) {
  const full = path.join(FORUMS, relPath);
  ensureDir(path.dirname(full));
  fs.writeFileSync(full, injectForumsNav(html), "utf8");
  console.log("wrote", path.relative(ROOT, full));
}

function main() {
  const data = dataApi.read();

  writePage("index.html", render.renderIndex(data));

  (data.categories || []).forEach((cat) => {
    if (!cat.slug) return;
    writePage(
      path.join("forum", cat.slug, "index.html"),
      render.renderForum(data, cat)
    );
  });

  (data.topics || []).forEach((topic) => {
    if (!topic.slug) return;
    writePage(
      path.join("topic", topic.slug, "index.html"),
      render.renderTopic(data, topic)
    );
  });

  console.log(
    "done:",
    (data.categories || []).length,
    "categories,",
    (data.topics || []).length,
    "topics"
  );
}

main();
