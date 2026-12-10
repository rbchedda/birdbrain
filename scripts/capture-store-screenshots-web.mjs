#!/usr/bin/env node
/**
 * App Store screenshot drafts for the v1 photos feature (PR #92).
 *
 * Dev-only and local-only. Drives the real app on Expo web (sample backend, no
 * Supabase) with seeded sample data, then wraps each capture in a store frame:
 *   iOS 6.9" 1320x2868 (iPhone only; no iPad, no Android).
 * Nothing here is uploaded anywhere. Every frame carries a DRAFT badge.
 *
 * Prereqs:
 *   1. cd app && EXPO_PUBLIC_SUPABASE_URL= EXPO_PUBLIC_SUPABASE_ANON_KEY= \
 *        EXPO_PUBLIC_USE_SAMPLE_DATA=1 npx expo start --web --port 8099
 *   2. puppeteer-core installed somewhere (PUPPETEER_CORE=/path/to/puppeteer-core)
 *   3. Photos: a directory with the sample JPEGs listed in PHOTOS below
 *      (STORE_PHOTOS_DIR). They are generated/CC0 assets kept OUT of the repo.
 *
 * Usage: STORE_OUT=/workspace/birdbrain-store/drafts node scripts/capture-store-screenshots-web.mjs
 */
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const puppeteer = require(process.env.PUPPETEER_CORE || '/tmp/pptr-eng3/node_modules/puppeteer-core');

const BASE = process.env.EXPO_WEB_URL || 'http://127.0.0.1:8099';
const OUT = process.env.STORE_OUT || '/workspace/birdbrain-store/drafts';
const PHOTO_DIR = process.env.STORE_PHOTOS_DIR || join(OUT, 'photos');
const PHOTO_PORT = 8098;
const IOS = { w: 1320, h: 2868, dsf: 3 };
const only = process.argv.slice(2);

/** Sample photos (see README for the source of each). */
const PHOTOS = {
  setter: 'setter-on-point.jpg',
  grouse: 'ruffed-grouse.jpg',
  pheasant: 'pheasant-retrieve.jpg',
  woodcock: 'woodcock.jpg',
  cover: 'grouse-cover.jpg',
};
const ph = (k) => `http://127.0.0.1:${PHOTO_PORT}/${PHOTOS[k]}`;

// ---- seed data (sample only: fictional authors, hidden locations, no coordinates) ----
const now = Date.now();
const iso = (hoursAgo) => new Date(now - hoursAgo * 3600_000).toISOString();
const iso_ahead = (h) => new Date(now + h * 3600_000).toISOString();
const A = {
  mike: { id: 'shot-mike', username: 'mike_r', displayName: 'Mike R.' },
  dana: { id: 'shot-dana', username: 'dana_k', displayName: 'Dana K.' },
  luis: { id: 'shot-luis', username: 'luis_t', displayName: 'Luis T.' },
};
const SEED_AUTHOR_IDS = ['sample-mike', 'sample-dana', 'sample-luis', 'sample-sam']; // built-in colour-block seed posts: blocked so only photo posts show
const base = {
  huntedOn: null, location: 'hidden', area: null, likedByMe: false, group: null, placeCounts: undefined,
};
const posts = [
  { ...base, id: 'shot-p1', author: A.mike, mine: false, kind: 'harvest', species: 'pheasant', createdAt: iso(26), publicAfter: iso(14),
    caption: 'First rooster of the season. The setter locked up hard on the edge of the switchgrass.',
    counts: { flushed: 5, roosters: 3, harvested: 1 }, likes: 24, comments: 2, group: 'PA Pheasant', photoPath: ph('pheasant') },
  { ...base, id: 'shot-p2', author: A.dana, mine: false, kind: 'hunt', species: 'grouse', createdAt: iso(31), publicAfter: iso(19),
    caption: 'No shots fired, but four flushes in an old clearcut. Worth the hike.',
    counts: { flushed: 4, roosters: 0, harvested: 0 }, likes: 41, comments: 1, group: 'PA Grouse', photoPath: ph('grouse') },
  { ...base, id: 'shot-p3', author: A.luis, mine: false, kind: 'hunt', species: 'woodcock', createdAt: iso(52), publicAfter: iso(40),
    caption: 'Flight birds in the alders this morning. They sit tight, so slow down.',
    counts: { flushed: 6, roosters: 0, harvested: 0 }, likes: 18, comments: 0, photoPath: ph('woodcock') },
  // My posts: one already public, one still inside the delay (only I can see it until then).
  { ...base, id: 'shot-m1', author: { id: 'sample-you', username: 'you', displayName: 'You' }, mine: true, kind: 'hunt', species: 'pheasant',
    createdAt: iso(2), publicAfter: iso_ahead(10), caption: 'Setter on point at first light. Wind was perfect.',
    counts: { flushed: 3, roosters: 1, harvested: 0 }, likes: 0, comments: 0, photoPath: ph('setter') },
  { ...base, id: 'shot-m2', author: { id: 'sample-you', username: 'you', displayName: 'You' }, mine: true, kind: 'harvest', species: 'pheasant',
    createdAt: iso(50), publicAfter: iso(38), caption: 'Good retrieve on a tough runner.',
    counts: { flushed: 4, roosters: 2, harvested: 1 }, likes: 12, comments: 1, photoPath: ph('pheasant') },
];
const comments = [
  { id: 'shot-c1', postId: 'shot-p1', author: A.dana, body: 'Great dog work!', createdAt: iso(20), mine: false },
  { id: 'shot-c2', postId: 'shot-p1', author: A.luis, body: 'Nice bird. What choke?', createdAt: iso(18), mine: false },
  { id: 'shot-c3', postId: 'shot-m2', author: A.mike, body: 'That dog earned his supper.', createdAt: iso(30), mine: false },
];
const diary = [{
  id: 'shot-d1', clientId: 'shot-d1', author: { id: 'sample-you', username: 'you', displayName: 'You' }, mine: true, kind: 'hunt', species: 'grouse',
  caption: 'Cold start, frost on the apples. Dog was birdy right out of the truck.', createdAt: iso(72), publicAfter: null,
  huntedOn: new Date(now - 72 * 3600_000).toISOString().slice(0, 10), location: 'hidden', area: null, counts: null,
  placeCounts: [{ placeId: 'shot-place', placeName: 'Old orchard cover', flushed: 4, roosters: 0, harvested: 1 }],
  likes: 0, comments: 0, likedByMe: false, group: null,
  sync: { status: 'synced', version: 1, rev: 0, attempts: 0, nextAttemptAt: 0, error: null, conflict: false },
  details: {
    startTime: '07:15', species: ['grouse'], dogs: [{ dogId: 'shot-dog', name: 'Scout', points: 3, flushes: 4, retrieves: 1 }],
    cover: ['young_forest', 'field_edge'], hours: 3.5, miles: 4.2, flushes: 4, shots: 2,
    birds: [{ species: 'grouse', count: 1 }], weather: { tempF: 38, windMph: 6, windDir: 'NW', sky: 'Clear', precip: null },
    photos: [
      { id: 'shot-dp1', localUri: ph('cover'), mimeType: 'image/jpeg', path: null },
      { id: 'shot-dp2', localUri: ph('grouse'), mimeType: 'image/jpeg', path: null },
      { id: 'shot-dp3', localUri: ph('setter'), mimeType: 'image/jpeg', path: null },
    ],
  },
}];

const TERMS_VERSION = readFileSync(new URL('../app/src/data/terms.ts', import.meta.url), 'utf8').match(/TERMS_VERSION\s*=\s*['"]([^'"]+)['"]/)?.[1];
const storage = {
  'birdbrain.termsAccepted.v1': JSON.stringify({ acceptedAt: '2026-11-01T12:00:00.000Z', appVersion: '0.1.0', termsVersion: TERMS_VERSION }),
  'birdbrain.ageGate.v1': JSON.stringify('passed'),
  'birdbrain.shareToCommunity.v1': JSON.stringify(true),
  'birdbrain.journal.v2': JSON.stringify(diary),
  'birdbrain.sample.v1': JSON.stringify({ posts, comments, blocked: SEED_AUTHOR_IDS, rulesAcceptedAt: iso(500), profile: { id: 'sample-you', username: 'you', displayName: 'You', hasDog: false } }),
};

// ---- screens: route, optional prepare(page), store caption ----
const screens = [
  { n: '02-feed', route: '/feed', wait: 'Setter on point', h: 'PHOTOS FROM THE FIELD', s: 'See what other hunters are flushing, with photos.' },
  { n: '03-post', route: '/post/shot-p1', wait: 'Great dog work', h: 'EVERY HUNT, IN PICTURES', s: 'Open a post for the full photo, counts and comments.' },
  { n: '04-my-posts', route: '/profile/my-posts', wait: 'Setter on point', h: 'YOUR POSTS, YOUR PHOTOS', s: 'You see your post right away. Others see it after a delay.' },
  { n: '05-add-photos', route: '/diary/new', prepare: 'diary-picker', scrollTo: '[data-testid="photo-picker"]', block: 'center', wait: 'Choose photo', h: 'SNAP IT OR PICK IT', s: 'Add photos from your camera or library.' },
  { n: '06-diary', route: '/diary/shot-d1', wait: 'Private to you', scrollTo: '[data-testid="diary-photo-0"]', offset: 90, h: 'A PRIVATE FIELD DIARY', s: 'Keep up to six photos with each entry. Only you can see them.' },
];

const mime = { '.jpg': 'image/jpeg' };
const server = createServer((req, res) => {
  const f = join(PHOTO_DIR, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, ''));
  if (!existsSync(f)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': mime['.jpg'], 'access-control-allow-origin': '*' }).end(readFileSync(f));
}).listen(PHOTO_PORT, '127.0.0.1');

mkdirSync(join(OUT, '_screens'), { recursive: true });
mkdirSync(join(OUT, 'ios'), { recursive: true });
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome-stable', headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 3 },
});

async function capture(sc) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('pageerror', sc.n, e.message));
  await page.evaluateOnNewDocument((entries) => { for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v); }, storage);
  await page.goto(BASE + sc.route, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await page.waitForFunction((t) => document.body?.innerText.includes(t), { timeout: 90_000 }, sc.wait).catch(async () => {
    console.error('WAIT FAILED', sc.n, (await page.evaluate(() => document.body.innerText)).slice(0, 400));
  });
  if (sc.prepare === 'diary-picker') {
    // Exercise the real library picker (web file chooser) twice so previews show next to the Take/Choose buttons.
    await page.waitForSelector('[data-testid="photo-picker"]', { timeout: 20_000 });
    for (const k of ['cover', 'pheasant']) {
      const [chooser] = await Promise.all([page.waitForFileChooser(), page.locator('::-p-text(Choose photo)').click()]);
      await chooser.accept([join(PHOTO_DIR, PHOTOS[k])]);
      await page.waitForFunction((n) => document.querySelectorAll('[data-testid^="photo-preview-"]').length >= n, { timeout: 20_000 }, k === 'cover' ? 1 : 2);
    }
  }
  if (sc.scrollTo) {
    await new Promise((r) => setTimeout(r, 1500)); // layout + images settle first
    await page.evaluate((sel, block, offset) => {
      const el = document.querySelector(sel);
      el?.scrollIntoView({ block });
      if (offset && el) {
        for (let p = el.parentElement; p; p = p.parentElement) {
          if (p.scrollHeight > p.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(p).overflowY)) { p.scrollTop -= offset; break; }
        }
      }
    }, sc.scrollTo, sc.block || 'start', sc.offset || 0);
  }
  await new Promise((r) => setTimeout(r, 2500)); // let images decode
  await page.screenshot({ path: join(OUT, '_screens', sc.n + '.png') });
  writeFileSync(join(OUT, '_screens', sc.n + '.txt'), await page.evaluate(() => document.body.innerText));
  await page.close();
}

async function frame(sc) {
  const { w: W, h: H, dsf } = IOS; const w = W / dsf, hh = H / dsf;
  let pw = Math.round(w * 0.8), ph_ = Math.round(pw * 844 / 390); const top = Math.round(hh * 0.25);
  if (top + ph_ > hh - 10) { ph_ = hh - top - 10; pw = Math.round(ph_ * 390 / 844); }
  const img = readFileSync(join(OUT, '_screens', sc.n + '.png')).toString('base64');
  const html = `<html><head><style>*{margin:0;box-sizing:border-box}body{width:${w}px;height:${hh}px;overflow:hidden;background:#0E1A13;position:relative;font-family:Inter}
.topo{position:absolute;inset:0;background:repeating-radial-gradient(circle at 80% 15%,transparent 0 22px,rgba(42,74,56,.55) 22px 23px)}
h1{font:700 ${Math.round(w * 0.095)}px/1 'Barlow Condensed';color:#F2F4EF;letter-spacing:.01em}
p{font:500 ${Math.round(w * 0.043)}px/1.35 Inter;color:#B8C7BC;margin-top:10px}
.cap{position:absolute;left:${Math.round(w * .08)}px;right:${Math.round(w * .08)}px;top:${Math.round(hh * .05)}px}
.ph{position:absolute;left:${Math.round((w - pw) / 2)}px;top:${top}px;width:${pw}px;height:${ph_}px;border-radius:${Math.round(pw * .11)}px;overflow:hidden;border:6px solid #2A4A38;box-shadow:0 20px 60px rgba(0,0,0,.6)}
.ph img{width:100%;height:100%;object-fit:cover;object-position:top;display:block}
.draft{position:absolute;top:10px;right:10px;background:#E8C468;color:#0E1A13;font:800 12px Inter;letter-spacing:.12em;padding:4px 8px;border-radius:5px;z-index:5}
.wm{position:absolute;left:0;right:0;top:55%;text-align:center;font:800 ${Math.round(w * .22)}px 'Barlow Condensed';color:rgba(232,196,104,.13);transform:rotate(-28deg);z-index:4}
</style></head><body><div class=topo></div><div class=draft>DRAFT · SAMPLE DATA</div><div class=cap><h1>${sc.h}</h1><p>${sc.s}</p></div><div class=ph><img src="data:image/png;base64,${img}"></div><div class=wm>DRAFT</div></body></html>`;
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: hh, deviceScaleFactor: dsf });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(OUT, 'ios', `${sc.n}-ios-${W}x${H}.png`) });
  await page.close();
}

for (const sc of screens) {
  if (only.length && !only.includes(sc.n)) continue;
  await capture(sc); await frame(sc); console.log('wrote', sc.n);
}
await browser.close(); server.close();
