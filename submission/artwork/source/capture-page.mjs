import { spawn } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

const [url, widthText, heightText, output, expression] = process.argv.slice(2);
const width = Number(widthText);
const height = Number(heightText);
if (!url || !width || !height || !output) throw new Error("Usage: capture-page.mjs URL WIDTH HEIGHT OUTPUT");

const chromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const profile = await mkdtemp(resolve(tmpdir(), "letter-loom-qa-"));
const chrome = spawn(chromePath, ["--headless=new", "--disable-gpu", "--no-sandbox", "--remote-debugging-pipe", `--user-data-dir=${profile}`], {
  stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"]
});
chrome.stderr.on("data", chunk => process.stderr.write(chunk));

let id = 0;
let buffer = Buffer.alloc(0);
const pending = new Map();
chrome.stdio[4].on("data", chunk => {
  buffer = Buffer.concat([buffer, chunk]);
  let end;
  while ((end = buffer.indexOf(0)) !== -1) {
    const raw = buffer.subarray(0, end).toString();
    buffer = buffer.subarray(end + 1);
    if (!raw) continue;
    const message = JSON.parse(raw);
    if (message.id && pending.has(message.id)) {
      const promise = pending.get(message.id);
      pending.delete(message.id);
      message.error ? promise.reject(new Error(message.error.message)) : promise.resolve(message.result);
    }
  }
});

function send(method, params = {}, sessionId) {
  const requestId = ++id;
  chrome.stdio[3].write(`${JSON.stringify({ id: requestId, method, params, ...(sessionId ? { sessionId } : {}) })}\0`);
  return new Promise((resolve, reject) => pending.set(requestId, { resolve, reject }));
}

const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
await send("Page.enable", {}, sessionId);
await send("Runtime.enable", {}, sessionId);
await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: true, screenWidth: width, screenHeight: height }, sessionId);
await send("Page.navigate", { url }, sessionId);
await new Promise(resolve => setTimeout(resolve, 9000));
if (expression) {
  const evaluation = await send("Runtime.evaluate", { expression, returnByValue: true }, sessionId);
  process.stdout.write(`${JSON.stringify(evaluation.result.value)}\n`);
}
const { data } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }, sessionId);
const image = Buffer.from(data, "base64");
if (image.length < 1000) throw new Error("Screenshot is unexpectedly small");
await writeFile(output, image);
process.stdout.write(`${output} (${image.length} bytes)\n`);
chrome.kill();
