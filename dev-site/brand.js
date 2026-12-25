/**
 * Turns the finished build into the test site ("MCC DEV", blue icon), so nobody takes it for
 * the official one, on the phone or in the browser. Runs after the build, only where
 * netlify.toml says so (branch deploys: dev--mccsongbook.netlify.app). See docs/dev-site.md.
 */
const fs = require("fs");
const path = require("path");

const build = path.join(__dirname, "..", "build");

/** Fails the build when a text is no longer there, instead of publishing half a change. */
function replaceIn(file, replacements) {
  const target = path.join(build, file);
  let text = fs.readFileSync(target, "utf8");
  for (const [from, to] of replacements) {
    if (!text.includes(from)) throw new Error(`dev-site: "${from}" not found in build/${file}`);
    text = text.split(from).join(to);
  }
  fs.writeFileSync(target, text);
}

replaceIn("manifest.json", [
  ['"name": "MCC Praises – Maranatha Christian Church"', '"name": "MCC DEV – test site"'],
  ['"short_name": "MCC Praises"', '"short_name": "MCC DEV"'],
]);
replaceIn("index.html", [
  ["<title>MCC Praises</title>", '<title>MCC DEV</title><meta name="robots" content="noindex"/>'],
  ['content="MCC Praises"', 'content="MCC DEV"'],
]);
for (const icon of fs.readdirSync(path.join(__dirname, "icons"))) {
  fs.copyFileSync(path.join(__dirname, "icons", icon), path.join(build, "icons", icon));
}
console.log("dev-site: this build is now the test site (MCC DEV).");
