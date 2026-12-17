// Records the live Salda app (https://salda.mrnetwork.tech) for the film: real clicks, real Fiber
// payments on the testnet nodes, from a fresh guest browser. Desktop at 1600x900 CSS px, phone pages
// (builder, checker) at 400x860, device scale 2. Never sends airtime or data.
//   node scripts/capture.mjs                    all clips, in story order (one guest)
//   ONLY=landing,wallet node scripts/capture.mjs
// Frames go to .cache/frames/<clip>/ (scripts/encode.mjs makes the mp4s), event marks to
// .cache/marks.json and element rects to .cache/meta.json.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "/Users/mrnetwork/.npm/_npx/51691537fc71f2b0/node_modules/playwright/index.mjs";

const BASE = process.env.BASE || "https://salda.mrnetwork.tech";
const ROOT = resolve(new URL("..", import.meta.url).pathname);
const FRAMES = join(ROOT, ".cache/frames");
const STILLS = join(ROOT, "public/stills");
const SCALE = 2;
const DESK = { width: 1600, height: 900 };
const PHONE = { width: 400, height: 860 };
const ALL = ["landing", "send", "receipt", "protect", "refuse", "approve", "paid", "circle", "inspector", "wallet", "corridor"];
const ONLY = process.env.ONLY?.split(",") ?? ALL;
mkdirSync(FRAMES, { recursive: true });
mkdirSync(STILLS, { recursive: true });

const t0 = Date.now();
const log = (...a) => console.log(`+${((Date.now() - t0) / 1000).toFixed(0)}s`, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJson = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : {});
const marks = readJson(join(ROOT, ".cache/marks.json"));
const meta = readJson(join(ROOT, ".cache/meta.json"));
const mark = (k) => { marks[k] = Date.now() / 1000; log("mark", k); };
const save = () => {
  writeFileSync(join(ROOT, ".cache/marks.json"), JSON.stringify(marks, null, 1));
  writeFileSync(join(ROOT, ".cache/meta.json"), JSON.stringify(meta, null, 1));
};

// A visible pointer in Salda's moss green (headless Chrome draws none), a click ring, eased scrolling.
const OVERLAY = `(() => {
  window.__ease = (el, prop, to, ms) => new Promise((done) => {
    const from = el[prop]; const start = performance.now();
    const f = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const step = (now) => { const p = Math.min(1, (now - start) / ms); el[prop] = from + (to - from) * f(p); if (p < 1) requestAnimationFrame(step); else done(el[prop]); };
    requestAnimationFrame(step);
  });
  if (document.getElementById('__cur')) return;
  const s = document.createElement('style');
  s.textContent = 'html{scroll-behavior:auto!important}#__cur{position:fixed;left:-40px;top:-40px;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;background:rgba(255,255,255,.97);box-shadow:0 0 0 2.5px rgba(15,107,79,.95),0 4px 14px rgba(10,24,19,.35);z-index:2147483647;pointer-events:none;opacity:0;transition:opacity .3s ease,transform .12s ease-out,left .8s cubic-bezier(.22,1,.36,1),top .8s cubic-bezier(.22,1,.36,1)}#__cur.down{transform:scale(.7)}.__ring{position:fixed;width:50px;height:50px;margin:-25px 0 0 -25px;border-radius:50%;border:2.5px solid rgba(31,138,99,.95);z-index:2147483646;pointer-events:none;animation:__r .6s ease-out forwards}@keyframes __r{from{transform:scale(.3);opacity:1}to{transform:scale(1.6);opacity:0}}';
  document.head.appendChild(s);
  const c = document.createElement('div'); c.id = '__cur'; document.body.appendChild(c);
})()`;

/** Helpers bound to one page. */
function driver(page, view) {
  const js = (fn, arg) => page.evaluate(fn, arg);
  const d = {
    page,
    view,
    overlay: () => page.evaluate(OVERLAY),
    async glide(x, y, settle = 900) {
      await js(([x, y]) => { const k = document.getElementById("__cur"); if (k) { k.style.opacity = "1"; k.style.left = x + "px"; k.style.top = y + "px"; } }, [x, y]);
      await sleep(820);
      await page.mouse.move(x, y);
      await sleep(Math.max(0, settle - 820));
    },
    hide: () => js(() => { const k = document.getElementById("__cur"); if (k) k.style.opacity = "0"; }),
    async clickAt(x, y) {
      await js(([x, y]) => { const k = document.getElementById("__cur"); k?.classList.add("down"); const r = document.createElement("div"); r.className = "__ring"; r.style.left = x + "px"; r.style.top = y + "px"; document.body.appendChild(r); setTimeout(() => { k?.classList.remove("down"); r.remove(); }, 650); }, [x, y]);
      await page.mouse.down();
      await sleep(90);
      await page.mouse.up();
    },
    /** Glide to a locator's centre (scrolling it into view first if needed) and click it. */
    async press(loc, settle = 700) {
      loc = loc.first();
      await loc.waitFor({ state: "visible", timeout: 30000 });
      let b = await loc.boundingBox();
      if (!b || b.y < 70 || b.y + b.height > view.height - 20) {
        await d.scrollBy((b?.y ?? 0) - view.height * 0.55, 900);
        b = await loc.boundingBox();
      }
      const x = Math.round(b.x + b.width / 2), y = Math.round(b.y + b.height / 2);
      await d.glide(x, y, 1000);
      await d.clickAt(x, y);
      await sleep(settle);
    },
    scrollTo: (y, ms) => js(([y, ms]) => window.__ease(document.scrollingElement, "scrollTop", y, ms), [y, ms]),
    scrollBy: (dy, ms) => js(([dy, ms]) => window.__ease(document.scrollingElement, "scrollTop", document.scrollingElement.scrollTop + dy, ms), [dy, ms]),
    async rect(loc) {
      const b = await loc.first().boundingBox({ timeout: 2000 }).catch(() => null);
      return b ? { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } : null;
    },
    async open(url, settle = 3500) {
      await page.goto(BASE + url, { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
      await sleep(settle);
      await d.overlay();
      await page.mouse.move(view.width - 4, view.height - 4);
      const bad = await page.evaluate(() => /Application error|Something went wrong|could not be found/.test(document.body.innerText.slice(0, 600)));
      if (bad) log("WARN: page shows an error", url);
    },
    async type(text, cps = 12) {
      for (const ch of text) { await page.keyboard.insertText(ch); await sleep(1000 / cps + Math.random() * 30); }
    },
  };
  return d;
}

// ---------------------------------------------------------------- recording
let stopRec = null;
async function rec(d, name) {
  const dir = join(FRAMES, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const cdp = await d.page.context().newCDPSession(d.page);
  const frames = [];
  let active = true;
  cdp.on("Page.screencastFrame", (p) => {
    cdp.send("Page.screencastFrameAck", { sessionId: p.sessionId }).catch(() => {});
    if (!active) return;
    const file = join(dir, `f${String(frames.length).padStart(5, "0")}.jpg`);
    writeFileSync(file, Buffer.from(p.data, "base64"));
    frames.push({ file, t: p.metadata.timestamp });
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, everyNthFrame: 1, maxWidth: d.view.width * SCALE, maxHeight: d.view.height * SCALE });
  meta[name] = { deviceScale: SCALE, viewport: d.view, rects: {} };
  mark(`${name}:start`);
  stopRec = async () => {
    mark(`${name}:end`);
    active = false;
    await cdp.send("Page.stopScreencast").catch(() => {});
    if (frames.length) frames.push({ file: frames[frames.length - 1].file, t: Date.now() / 1000 });
    writeFileSync(join(dir, "frames.json"), JSON.stringify(frames));
    const span = frames.length > 1 ? frames[frames.length - 1].t - frames[0].t : 0;
    log(`${name}: ${frames.length} frames over ${span.toFixed(1)}s`);
    await cdp.detach().catch(() => {});
    stopRec = null;
  };
}
const endRec = async () => { if (stopRec) await stopRec(); };
const R = async (clip, key, d, loc) => { meta[clip].rects[key] = await d.rect(loc); };
const still = async (d, name) => { await d.page.screenshot({ path: join(STILLS, `${name}.png`) }); log("still", name); };

// ---------------------------------------------------------------- the story
const S = {}; // shared between clips: receipt link, vendor link, checker link
const CLIPS = {};

/** Landing hero, a slow look. */
CLIPS.landing = async ({ desk: d }) => {
  await d.open("/", 3000);
  await rec(d, "landing");
  await R("landing", "hero", d, d.page.locator("main h1"));
  await sleep(4500);
  await d.scrollTo(700, 4200);
  await sleep(2500);
  await endRec();
  await d.scrollTo(0, 10);
  await sleep(500);
  await still(d, "landing");
};

/** Send: €4 for Mum's electricity, the test meter, sent, arrived in milliseconds. */
CLIPS.send = async ({ desk: d }) => {
  const p = d.page;
  await d.open("/app?tab=send", 4000);
  await rec(d, "send");
  await R("send", "purpose", d, p.getByRole("button", { name: /^Electricity/ }));
  await R("send", "amount", d, p.locator('input[aria-label^="Amount in"]'));
  await sleep(1200);
  mark("send_purpose");
  await d.press(p.getByRole("button", { name: /^Electricity/ }), 600);
  await d.press(p.getByRole("button", { name: "€4", exact: true }), 600);
  mark("send_meter");
  await d.press(p.getByPlaceholder(/meter/), 300);
  await d.type("1111111111111", 14);
  await sleep(600);
  const btn = p.getByRole("button", { name: /^Send .* home$/ });
  await d.press(btn, 50);
  mark("send_click");
  await d.hide();
  const card = p.locator(".animate-rise").filter({ hasText: "arrived in" });
  await card.first().waitFor({ timeout: 60000 });
  mark("send_done");
  await sleep(600);
  const b = await d.rect(card);
  if (b && (b.y < 80 || b.y + b.h > d.view.height)) { await d.scrollBy(b.y - 160, 900); await sleep(300); }
  await R("send", "result", d, card);
  await p.locator("text=/Delivered|Not delivered/").first().waitFor({ timeout: 30000 }).catch(() => log("no delivery status yet"));
  mark("send_token");
  await sleep(3500);
  await endRec();
  await still(d, "send");
  S.receipt = await p.locator('a[href^="/r/"]').filter({ hasText: "Receipt" }).first().getAttribute("href").catch(() => null);
  log("receipt", S.receipt);
};

/** The public receipt: verify it in the browser. */
CLIPS.receipt = async ({ desk: d }) => {
  if (!S.receipt) throw new Error("no receipt link from send");
  const p = d.page;
  await d.open(S.receipt, 3000);
  await rec(d, "receipt");
  await R("receipt", "card", d, p.locator("main").first());
  await sleep(1800);
  await R("receipt", "verify", d, p.getByRole("button", { name: /^Verify$/ }));
  await d.press(p.getByRole("button", { name: /^Verify$/ }), 100);
  mark("receipt_verify");
  await p.locator("text=/It matches/").first().waitFor({ timeout: 20000 });
  mark("receipt_match");
  await R("receipt", "match", d, p.locator("text=/It matches/"));
  await sleep(3500);
  await endRec();
  await still(d, "receipt");
};

/** Protected: the roof job, €150 for the first stage set aside, the key on this device. */
CLIPS.protect = async ({ desk: d }) => {
  const p = d.page;
  await d.open("/app?tab=protected", 4000);
  const nj = p.getByRole("button", { name: /New protected job/ });
  if (await nj.count()) await nj.first().click();
  await rec(d, "protect");
  await R("protect", "hero", d, p.locator("main section, main div").filter({ hasText: "Pay only when the work is done" }).last());
  await sleep(2200);
  mark("protect_form");
  await d.scrollBy(560, 1600);
  await sleep(800);
  await R("protect", "form", d, p.locator("text=New protected job"));
  await d.press(p.getByRole("button", { name: "Create job" }), 1800);
  mark("protect_created");
  const set = p.getByRole("button", { name: /^Set aside €/ });
  await set.first().waitFor({ timeout: 30000 });
  await R("protect", "stage", d, set);
  await d.press(set, 50);
  mark("protect_set");
  await d.hide();
  const key = p.locator('[data-tour="release-key"]');
  await key.first().waitFor({ timeout: 60000 });
  mark("protect_key");
  await sleep(500);
  const b = await d.rect(key);
  if (b && (b.y < 100 || b.y + b.h > d.view.height - 60)) { await d.scrollBy(b.y - 380, 900); await sleep(300); }
  await R("protect", "key", d, key);
  await sleep(4000);
  await endRec();
  await still(d, "protect");
  S.vendor = await p.locator('a[href^="/v/"]').first().getAttribute("href");
  log("vendor link", S.vendor ? "ok" : "missing");
};

/** The builder's phone: sees the money, tries to take it early, refused. */
CLIPS.refuse = async ({ phone: d }) => {
  if (!S.vendor) throw new Error("no vendor link");
  const p = d.page;
  await d.open(S.vendor, 3500);
  await rec(d, "refuse");
  await sleep(2200);
  const take = p.getByRole("button", { name: /Try to take it now/ });
  await R("refuse", "take", d, take);
  mark("refuse_try");
  await d.press(take, 50);
  await d.hide();
  await p.locator("text=/Refused/").first().waitFor({ timeout: 60000 });
  mark("refuse_no");
  await sleep(400);
  await R("refuse", "refused", d, p.locator("text=/Refused/"));
  await sleep(4000);
  await endRec();
  await still(d, "refuse");
};

/** Amaka checks the work from her link and approves: Chinedu is paid. */
CLIPS.approve = async ({ desk: d, phone: ph, browser }) => {
  const p = d.page;
  await d.open("/app?tab=protected", 4000);
  const copy = p.getByRole("button", { name: /^Copy link for/ });
  await copy.first().waitFor({ timeout: 20000 });
  await copy.first().click();
  await sleep(600);
  S.checker = await p.evaluate(() => navigator.clipboard.readText());
  if (!/\/c\//.test(S.checker)) throw new Error("no checker link");
  // Amaka's own phone: a fresh browser, as she would open the WhatsApp link.
  const ctx = await browser.newContext({ viewport: PHONE, deviceScaleFactor: SCALE, isMobile: true, hasTouch: false });
  const c = driver(await ctx.newPage(), PHONE);
  await c.page.goto(S.checker, { waitUntil: "networkidle" }).catch(() => {});
  await sleep(3000);
  await c.overlay();
  await rec(c, "approve");
  await sleep(2400);
  mark("approve_look");
  const go = c.page.getByRole("button", { name: /approve and pay/i });
  await R("approve", "approve", c, go);
  await c.press(go, 900);
  const yes = c.page.getByRole("button", { name: /Yes, pay now/ });
  mark("approve_yes");
  await c.press(yes, 50);
  await c.hide();
  await c.page.locator("text=/Paid|paid/").first().waitFor({ timeout: 60000 });
  mark("approve_paid");
  await sleep(500);
  await R("approve", "paid", c, c.page.locator("text=/Paid|paid/"));
  await sleep(4000);
  await endRec();
  await still(c, "approve");
  await ctx.close();
};

/** Back in the sender's app: approved by Amaka, paid in milliseconds. */
CLIPS.paid = async ({ desk: d }) => {
  const p = d.page;
  await d.open("/app?tab=protected", 4000);
  const line = p.locator("text=/Approved by/").first();
  await line.waitFor({ timeout: 20000 }).catch(() => {});
  const b = await d.rect(line);
  if (b) { await d.scrollBy(b.y - 450, 10); await sleep(400); }
  await rec(d, "paid");
  await R("paid", "line", d, line);
  await sleep(5000);
  await endRec();
  await still(d, "paid");
};

/** The family circle: start the round, everyone locks in, the pot pays out. */
CLIPS.circle = async ({ desk: d }) => {
  const p = d.page;
  await d.open("/app?tab=circle", 4000);
  await rec(d, "circle");
  await sleep(1800);
  const start = p.getByRole("button", { name: /^(Start round|Try round)/ });
  await R("circle", "start", d, start);
  mark("circle_start");
  await d.press(start, 1800);
  for (let i = 0; i < 4; i++) {
    const lock = p.getByRole("button", { name: /^Lock in/ });
    if (!(await lock.count())) break;
    if (i === 0) await R("circle", "members", d, lock);
    mark(`circle_lock${i}`);
    await d.press(lock, 1500);
  }
  await d.hide();
  mark("circle_locked");
  await p.locator("text=/Paid out|paid out|Round 1 paid|went to/").first().waitFor({ timeout: 45000 }).catch(() => log("no payout text seen"));
  mark("circle_paid");
  await sleep(4000);
  await endRec();
  await still(d, "circle");
};

/** The Fiber Inspector: live nodes, channels, and the builder's refused settle_invoice. */
CLIPS.inspector = async ({ desk: d }) => {
  const p = d.page;
  await d.open("/app", 4000);
  await rec(d, "inspector");
  await sleep(1000);
  mark("insp_open");
  await d.press(p.getByRole("button", { name: /Fiber Inspector/ }), 2000);
  const panel = p.locator('aside[data-tour="inspector"]');
  await R("inspector", "panel", d, panel);
  await sleep(2600);
  mark("insp_scroll");
  const row = panel.locator("button").filter({ hasText: "Vendor tries to claim early" }).first();
  await row.evaluate((e) => { const sc = e.closest(".overflow-y-auto"); const top = e.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - 120; return window.__ease(sc, "scrollTop", top, 2600); });
  await sleep(600);
  await d.press(row, 900);
  mark("insp_claim");
  const call = panel.locator("button").filter({ hasText: "settle_invoice" }).first();
  if (await call.count()) { await d.press(call, 600); }
  await R("inspector", "claim", d, row);
  await sleep(4500);
  await endRec();
  await still(d, "inspector");
  await p.keyboard.press("Escape");
};

/** Your own wallet: make one, or bring the wallet you have. */
CLIPS.wallet = async ({ desk: d }) => {
  const p = d.page;
  await d.open("/app?tab=wallet", 4000);
  await rec(d, "wallet");
  await sleep(2200);
  mark("wallet_connect");
  await d.press(p.getByRole("button", { name: /^Connect wallet/ }), 2200);
  await R("wallet", "modal", d, p.locator("[role=dialog]").last());
  mark("wallet_modal");
  await sleep(4500);
  await endRec();
  await still(d, "wallet");
  await p.keyboard.press("Escape");
};

/** Switch corridors: Kuala Lumpur to Surabaya, then the Arisan. */
CLIPS.corridor = async ({ desk: d }) => {
  const p = d.page;
  await d.open("/app", 4000);
  await rec(d, "corridor");
  await sleep(1500);
  const sw = p.getByRole("radio", { name: /MYR|Malaysia/ });
  await R("corridor", "switch", d, sw);
  mark("corridor_click");
  await d.press(sw, 100);
  await p.locator("text=/Kuala Lumpur/").first().waitFor({ timeout: 30000 });
  mark("corridor_done");
  await sleep(3000);
  await d.press(p.locator("aside button, aside a").filter({ hasText: /^Family circle$/ }), 2000);
  mark("corridor_arisan");
  await sleep(3500);
  await endRec();
  await still(d, "corridor");
  // back to Europe → Nigeria for this guest
  await p.evaluate(() => fetch("/api/salda", { method: "POST", headers: { "content-type": "application/json", "x-salda-device": localStorage.getItem("salda.device") ?? "" }, body: JSON.stringify({ type: "set_corridor", corridor: "eu-ng" }) })).catch(() => {});
};

// ---------------------------------------------------------------- run
const browser = await chromium.launch({ channel: "chrome", args: ["--hide-scrollbars", "--force-device-scale-factor=2"] });
const STATE = join(ROOT, ".cache/guest.json"); // keep one guest across runs (ONLY=…)
const desktopCtx = await browser.newContext({ viewport: DESK, deviceScaleFactor: SCALE, ...(existsSync(STATE) ? { storageState: STATE } : {}) });
await desktopCtx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
await desktopCtx.addInitScript(() => { try { localStorage.setItem("salda.tourBanner", "hidden"); } catch {} });
const desk = driver(await desktopCtx.newPage(), DESK);
const phoneCtx = await browser.newContext({ viewport: PHONE, deviceScaleFactor: SCALE, isMobile: true });
const phone = driver(await phoneCtx.newPage(), PHONE);
const errors = [];
for (const pg of [desk.page, phone.page]) pg.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));

const hardStop = setTimeout(() => { log("HARD TIMEOUT"); process.exit(2); }, 1_200_000);
try {
  for (const name of ALL.filter((c) => ONLY.includes(c))) {
    log("clip", name);
    try { await CLIPS[name]({ desk, phone, browser }); } catch (e) { log(`CLIP ${name} FAILED`, e.message.split("\n")[0]); await endRec(); }
    save();
    await desktopCtx.storageState({ path: STATE });
  }
} finally {
  save();
  if (errors.length) log("page errors:", errors.slice(0, 8).join("\n"));
  clearTimeout(hardStop);
  await browser.close();
}
