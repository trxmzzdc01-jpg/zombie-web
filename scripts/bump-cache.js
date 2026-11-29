const fs = require("fs");
const path = require("path");

function walk(d, o = []) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.name === ".git" || e.name === "node_modules") continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, o);
    else if (e.name.endsWith(".html")) o.push(p);
  }
  return o;
}

let n = 0;
for (const f of walk(path.join(__dirname, ".."))) {
  let t = fs.readFileSync(f, "utf8");
  const n2 = t
    .replace(/zombie-mobile\.css\?v=m2/g, "zombie-mobile.css?v=m4")
    .replace(/zombie-mobile\.css\?v=m3/g, "zombie-mobile.css?v=m4")
    .replace(/zombie-store-boot\.css\?v=[^"']+/g, "zombie-store-boot.css?v=nokylo1")
    .replace(/zombie-komerza-config\.js\?v=prod-lock-1/g, "zombie-komerza-config.js?v=prod-lock-2")
    .replace(/zombie-store\.js\?v=prod-lock-1/g, "zombie-store.js?v=prod-lock-2");
  if (n2 !== t) {
    fs.writeFileSync(f, n2);
    n += 1;
  }
}
console.log("updated", n);
