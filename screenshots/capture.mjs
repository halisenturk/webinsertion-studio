// Screenshots of a live site for a mock-up: desktop, phone and the full page. No Puppeteer: headless Chrome is started
// directly and driven through the DevTools protocol, using the WebSocket and fetch that Node already has.
//
//   node capture.mjs https://example.com example [output folder]
//     example-desktop.png   2880 x 1800   (1440 x 900 at 2x)
//     example-phone.png     1170 x 2400   (390 x 800 at 3x)
//     example-page.png      1440 x the full height
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const [url, name, folder = "."] = process.argv.slice(2);
if (!url || !name) { console.error("usage: node capture.mjs <url> <name> [folder]"); process.exit(1); }
const CHROME = process.env.CHROME || "google-chrome", TIME_LIMIT = 80_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Starts Chrome with an empty throw-away profile. Port 0 lets Chrome choose a free port and write it to a file. */
async function startChrome() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "capture-"));
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
    "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
  const stop = async () => {
    chrome.kill();
    for (let i = 0; i < 20; i++) {                         // Chrome's helper processes keep writing for a moment
      try { return fs.rmSync(profile, { recursive: true, force: true }); } catch { await sleep(200); }
    }
    console.error(`could not remove ${profile}`);
  };
  for (let i = 0; i < 80; i++) {
    await sleep(150);
    const file = path.join(profile, "DevToolsActivePort");
    const port = fs.existsSync(file) && fs.readFileSync(file, "utf8").split("\n")[0];
    if (!port) continue;
    const pages = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).catch(() => []);
    const page = pages.find((p) => p.type === "page");
    if (page) return { address: page.webSocketDebuggerUrl, stop };
  }
  await stop();
  throw new Error("Chrome did not answer");
}

/** A DevTools client in ten lines: every command has a number, every answer carries it back. */
async function connect(address) {
  const socket = new WebSocket(address), waiting = new Map();
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let id = 0;
  socket.onmessage = ({ data }) => {
    const answer = JSON.parse(data), call = waiting.get(answer.id);
    if (!call) return;                                     // an event, not an answer
    waiting.delete(answer.id);
    answer.error ? call.reject(new Error(answer.error.message)) : call.resolve(answer.result);
  };
  return (method, params = {}) => new Promise((resolve, reject) => {
    waiting.set(++id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

// Runs in the page. Scrolls slowly, so that lazy images and "appear on scroll" elements are really there in the full picture,
// then hides small fixed elements near the bottom (cookie bars, chat buttons), which would be stamped across it.
const settle = `(async () => {
  for (let y = 0; y < document.body.scrollHeight; y += 280) { scrollTo({ top: y, behavior: "instant" }); await new Promise((r) => setTimeout(r, 120)); }
  scrollTo({ top: 0, behavior: "instant" });
  await new Promise((r) => setTimeout(r, 800));
  for (const e of document.querySelectorAll("body *")) {
    const box = e.getBoundingClientRect();
    if (getComputedStyle(e).position === "fixed" && box.height < 120 && box.top > 300) e.style.display = "none";
  }
  return document.documentElement.scrollHeight;
})()`;

const browser = await startChrome();
const limit = setTimeout(async () => { console.error("time limit reached"); await browser.stop(); process.exit(1); }, TIME_LIMIT);
try {
  const send = await connect(browser.address);
  const screen = (width, height, scale, mobile = false) =>
    send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile });
  const open = async () => {
    const { errorText } = await send("Page.navigate", { url });
    if (errorText) throw new Error(`${url}: ${errorText}`);   // otherwise we would photograph an error page
    await sleep(5000);                                        // fonts, images, first animations
  };
  const shoot = async (kind, options = {}) => {
    const { data } = await send("Page.captureScreenshot", { format: "png", ...options });
    const file = path.join(folder, `${name}-${kind}.png`);
    fs.writeFileSync(file, Buffer.from(data, "base64"));
    console.log(file);
  };
  fs.mkdirSync(folder, { recursive: true });
  await send("Page.enable");

  await screen(1440, 900, 2);
  await open();
  await shoot("desktop");

  await screen(1440, 900, 1);
  const { result } = await send("Runtime.evaluate", { expression: settle, awaitPromise: true, returnByValue: true });
  await shoot("page", { captureBeyondViewport: true, clip: { x: 0, y: 0, width: 1440, height: result.value, scale: 1 } });

  await screen(390, 800, 3, true);
  await open();
  await shoot("phone");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  clearTimeout(limit);
  await browser.stop();
}
