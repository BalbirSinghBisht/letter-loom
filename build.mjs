import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const assets = ["index.html", "game.js", "styles.css", "favicon.svg", "game-ads.js", "about.html", "privacy.html", "terms.html", "contact.html", "info.css", "ads.txt", "robots.txt", "sitemap.xml"];

rmSync("dist", { recursive: true, force: true });
for (const target of ["dist/standalone", "dist/portal"]) {
  mkdirSync(target, { recursive: true });
  for (const file of assets) cpSync(file, `${target}/${file}`);
}

// Portal builds strip standalone AdSense tags so the host portal manages monetization.
const portalHtml = readFileSync("dist/portal/index.html", "utf8")
  .replace(/<script async src="https:\/\/pagead2\.googlesyndication\.com\/[^"]+"><\/script>\s*/g, "")
  .replace(/<script src="game-ads\.js"[^>]*><\/script>\s*/g, "");
writeFileSync("dist/portal/index.html", portalHtml);
console.log("Built dist/standalone and dist/portal");
