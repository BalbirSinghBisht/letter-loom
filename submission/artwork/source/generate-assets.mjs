import { spawn } from "node:child_process";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const chromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sourceDir = dirname(new URL(import.meta.url).pathname);
const artworkDir = resolve(sourceDir, "..");
const profile = await mkdtemp(resolve(tmpdir(), "letter-loom-art-"));
await mkdir(resolve(artworkDir, "covers"), { recursive: true });
await mkdir(resolve(artworkDir, "videos"), { recursive: true });

const chrome = spawn(chromePath, ["--headless=new", "--disable-gpu", "--no-sandbox", "--remote-debugging-pipe", `--user-data-dir=${profile}`], {
  stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"]
});
chrome.stderr.on("data", chunk => process.stderr.write(chunk));
chrome.on("error", error => process.stderr.write(`Chrome error: ${error.message}\n`));
chrome.on("exit", (code, signal) => process.stderr.write(`Chrome exited: ${code ?? signal}\n`));

let nextId = 0;
let buffer = Buffer.alloc(0);
const pending = new Map();
chrome.stdio[4].on("data", chunk => {
  buffer = Buffer.concat([buffer, chunk]);
  let separator;
  while ((separator = buffer.indexOf(0)) !== -1) {
    const raw = buffer.subarray(0, separator).toString();
    buffer = buffer.subarray(separator + 1);
    if (!raw) continue;
    const message = JSON.parse(raw);
    if (message.id && pending.has(message.id)) {
      const { resolve: done, reject } = pending.get(message.id);
      pending.delete(message.id);
      message.error ? reject(new Error(message.error.message)) : done(message.result);
    }
  }
});

function send(method, params = {}, sessionId) {
  const id = ++nextId;
  chrome.stdio[3].write(`${JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })}\0`);
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

async function createPage(width, height) {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  await send("Page.enable", {}, sessionId);
  await send("Runtime.enable", {}, sessionId);
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false }, sessionId);
  const url = `${pathToFileURL(resolve(sourceDir, "generator.html"))}?width=${width}&height=${height}`;
  await send("Page.navigate", { url }, sessionId);
  await new Promise(resolve => setTimeout(resolve, 800));
  return sessionId;
}

async function evaluate(sessionId, expression) {
  const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, sessionId);
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
}

async function saveDataUrl(path, dataUrl) {
  const comma = dataUrl.indexOf(",");
  if (comma < 0) throw new Error(`Invalid generated data for ${path}`);
  const bytes = Buffer.from(dataUrl.slice(comma + 1), "base64");
  if (bytes.length < 1000) throw new Error(`Generated asset is unexpectedly small: ${path}`);
  await writeFile(path, bytes);
  process.stdout.write(`${path} (${bytes.length} bytes)\n`);
}

const covers = [
  [1920, 1080, "letter-loom-landscape-1920x1080.png"],
  [800, 1200, "letter-loom-portrait-800x1200.png"],
  [800, 800, "letter-loom-square-800x800.png"]
];
for (const [width, height, name] of covers) {
  const session = await createPage(width, height);
  await saveDataUrl(resolve(artworkDir, "covers", name), await evaluate(session, "makePng()"));
}

const videos = [
  [1920, 1080, "letter-loom-landscape-1920x1080.webm"],
  [1080, 1620, "letter-loom-portrait-1080x1620.webm"]
];
for (const [width, height, name] of videos) {
  const session = await createPage(width, height);
  await saveDataUrl(resolve(artworkDir, "videos", name), await evaluate(session, "recordVideo()"));
}

chrome.kill();
