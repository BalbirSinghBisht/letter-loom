import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const assets = ["index.html", "game.js", "styles.css", "favicon.svg", "game-ads.js", "about.html", "privacy.html", "terms.html", "contact.html", "info.css", "ads.txt", "robots.txt", "sitemap.xml"];
const gameOnlyAssets = ["index.html", "game.js", "styles.css", "favicon.svg"];
const targets = ["standalone", "crazygames", "gamepix", "gamedistribution"];

rmSync("dist", { recursive: true, force: true });
for (const target of targets) {
  const dir = `dist/${target}`;
  mkdirSync(dir, { recursive: true });
  for (const file of target === "standalone" ? assets : gameOnlyAssets) cpSync(file, `${dir}/${file}`);
}

const stripAds = (html) => html
  .replace(/<script async src="https:\/\/pagead2\.googlesyndication\.com\/[^"]+"><\/script>\s*/g, "")
  .replace(/<script src="game-ads\.js"[^>]*><\/script>\s*/g, "");

const stripExternalLinks = (html) => html
  .replace(/<footer class="site-footer">[\s\S]*?<\/footer>\s*/g, "")
  .replace(/<a [^>]*href="https?:\/\/[^"]+"[^>]*>[\s\S]*?<\/a>/g, "");

const injectHeadScript = (html, src, attrs = "") => html.replace("</head>", `  <script src="${src}"${attrs}></script>\n  </head>`);

// CrazyGames: strip AdSense; CrazyGames SDK v3 is loaded dynamically by game.js on crazygames.com
writeFileSync("dist/crazygames/index.html", stripAds(readFileSync("dist/crazygames/index.html", "utf8")));

// GamePix: no external ads, no third-party SDKs, no external links, relative paths, GamePix SDK v3
const gamepixHtml = injectHeadScript(
  stripExternalLinks(stripAds(readFileSync("dist/gamepix/index.html", "utf8"))),
  "https://integration.gamepix.com/sdk/v3/gamepix.sdk.js",
  ' data-gamepix-id="71T277"'
);
writeFileSync("dist/gamepix/index.html", gamepixHtml);

// GameDistribution: strip AdSense and add GD SDK
const gdHtml = injectHeadScript(
  stripAds(readFileSync("dist/gamedistribution/index.html", "utf8")),
  "https://html5.api.gamedistribution.com/main.min.js"
);
writeFileSync("dist/gamedistribution/index.html", gdHtml);

console.log("Built dist/{standalone,crazygames,gamepix,gamedistribution}");
