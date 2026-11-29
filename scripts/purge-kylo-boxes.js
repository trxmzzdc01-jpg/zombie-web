const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const lock = (f) => "/images/products-locked/" + f + "?v=lock2";

const BOX_MAP = {
  "Ai-Aimbot.png": "/images/products/ai-aimbot/ai-aimbot-1.png?v=z1",
  "Apex-Legends-Full.png": lock("apex.webp"),
  "Arc-Raiders-External.jpg": lock("arc-raiders-melatonin.webp"),
  "Arc-Raiders-Hydra.png": lock("arc-raiders-melatonin.webp"),
  "Arc-Raiders-Internal.png": lock("arc-raiders-melatonin.webp"),
  "BF6-Hydra.png": lock("battlefield.webp"),
  "COD-External.png": lock("cod.webp"),
  "COD-MW4-Hydra.png": lock("cod.webp"),
  "EFT-External.png": "/images/products/eft-external/eft-1.webp?v=z1",
  "FN-Ultimate.webp": lock("fortnite-ultimate.webp"),
  "KBM-Aim-Assist.webp": "/images/products/kbm-aim-assist/kbm1.png?v=z1",
  "Marvel-Rivals-Hydra.png": "/images/front-fortnite.jpg?v=z1",
  "R6-Inferno.png": lock("r6.webp"),
  "R6-Shadow.png": lock("r6.webp"),
  "Rob-Run-External.png": lock("rob-run-external.webp"),
  "Rob-Run-Internal.png": lock("rob-run-external.webp"),
  "Rust-Delta.png": lock("rust.webp"),
  "Spoofer-Permanent.jpg": lock("permunban.webp"),
  "Spoofer-Temp.png": lock("temporary-spoofer.webp"),
  "Valo-Full.png": "/images/products/valorant-full/valorant-1.png?v=z1",
  "Valo-Internal.webp": "/images/products/valorant-internal/val-internal-1.png?v=z1",
  "Valo-Web-Radar.webp": "/images/products/web-radar/web-radar-1.png?v=z1",
  "Wardogs-External.png": "/images/products/wardogs-external/wardogs-4.webp?v=z1",
};

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === "node_modules" || ent.name === ".git") continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (/\.(html|js|css|json|md|xml|txt)$/i.test(ent.name)) out.push(p);
  }
  return out;
}

const files = walk(root);
let fileHits = 0;
let replCount = 0;
const missing = new Set();
const re = /\/images\/boxes\/([^"'?\s#]+)/g;

for (const file of files) {
  let text = fs.readFileSync(file, "utf8");
  if (!text.includes("/images/boxes/")) continue;
  let changed = false;
  const next = text.replace(re, (m, name) => {
    const base = String(name).split("?")[0];
    const dest = BOX_MAP[base];
    if (!dest) {
      missing.add(base);
      return m;
    }
    replCount += 1;
    changed = true;
    return dest;
  });
  if (changed) {
    fs.writeFileSync(file, next);
    fileHits += 1;
  }
}

const boxesDir = path.join(root, "images", "boxes");
let deleted = [];
if (fs.existsSync(boxesDir)) {
  for (const name of fs.readdirSync(boxesDir)) {
    fs.unlinkSync(path.join(boxesDir, name));
    deleted.push(name);
  }
}

console.log(
  JSON.stringify({ fileHits, replCount, deletedCount: deleted.length, deleted, missing: [...missing] }, null, 2)
);
