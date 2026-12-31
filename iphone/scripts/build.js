/**
 * Puts the site in www/, ready for the app: the same build of the site, with native/ in it.
 * SELF_TEST=1 also adds native/selftest.js.
 */
import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { build } from "esbuild";

const app = path.resolve(import.meta.dirname, "..");
const site = path.resolve(app, "..");
const www = path.join(app, "www");

if (!existsSync(path.join(site, "node_modules", "react-scripts"))) {
  throw new Error('The site is not installed: run "npx yarn@1 install --frozen-lockfile" in the folder above.');
}
execSync("npx react-scripts build", {
  cwd: site,
  stdio: "inherit",
  // CI=false: warnings do not stop the build, as in netlify.toml.
  env: { ...process.env, CI: "false", BUILD_PATH: www, GENERATE_SOURCEMAP: "false" },
});

const selfTest = process.env.SELF_TEST === "1";
await build({
  entryPoints: ["bridge.js", "style.css", ...(selfTest ? ["selftest.js"] : [])].map((file) =>
    path.join(app, "native", file)
  ),
  outdir: path.join(www, "native"),
  bundle: true,
  minify: true,
  target: "safari16",
  loader: { ".woff": "file", ".woff2": "file" },
});

const index = path.join(www, "index.html");
const html = readFileSync(index, "utf8");
const googleFont = /<link[^>]*fonts\.googleapis\.com\/css2\?family=Nunito[^>]*>/;
if (!googleFont.test(html)) throw new Error("The Nunito font was not found in index.html: see native/style.css.");
// The bridge comes before the site, which uses it as soon as it starts.
const added =
  '<link rel="stylesheet" href="/native/style.css"><script src="/native/bridge.js"></script>' +
  (selfTest ? '<script src="/native/selftest.js" defer></script>' : "");
writeFileSync(index, html.replace(googleFont, added));
console.log("The site is in iphone/www, ready for the app.");
