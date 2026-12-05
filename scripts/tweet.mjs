// Posts the day's tips to X once a day, about 3 hours before the first kick-off.
// Picks Tipsy's strongest tips for today, finds the one bookie that pays the most for all of them
// as an accumulator, and tags that bookie's X account.
// Uses OAuth 2.0 (new X apps can't use OAuth 1.0a). Needs three GitHub secrets:
// X_CLIENT_ID, X_CLIENT_SECRET and X_REFRESH_TOKEN (from the console's "Generate OAuth 2.0 Access Token"
// with tweet.write, users.read and "Include refresh token" ticked).
// X swaps the refresh token for a new one every time it's used, so the latest one is kept in
// data/x-token.enc, encrypted with a key made from the client secret (the repo is public).
// Without the secrets it does nothing. DRY_RUN=1 prints the tweet instead of posting it.
import fs from "node:fs";
import crypto from "node:crypto";

const KEYS = ["X_CLIENT_ID", "X_CLIENT_SECRET", "X_REFRESH_TOKEN"];
const DRY = !!process.env.DRY_RUN;
if (!DRY && !KEYS.every(k => process.env[k])) { console.log("X keys not set, skipping tweet"); process.exit(0); }

const LEAD_H = 3;          // post this many hours before the first tipped kick-off
const MAX_LEGS = 5;
const STATE = "data/x-posted.json";

// Bookies' official X accounts (checked Dec 2026). Bookies not listed are named without a tag.
const HANDLES = {
  "bet365": "@bet365", "Coral": "@Coral", "Ladbrokes": "@Ladbrokes", "William Hill": "@WilliamHill",
  "Sky Bet": "@SkyBet", "Paddy Power": "@paddypower", "Betfred (UK)": "@Betfred", "Betfred": "@Betfred",
  "Bet Victor": "@BetVictor", "BetVictor": "@BetVictor", "Unibet (UK)": "@unibet", "Unibet": "@unibet",
  "888sport": "@888sport", "Betfair Sportsbook": "@Betfair", "Betfair": "@Betfair",
  "BoyleSports": "@BoyleSports", "LiveScore Bet": "@livescorebetuk", "Betway": "@betway", "Virgin Bet": "@VirginBet",
};
const bookName = b => b.replace(/ \(UK\)$/, "");
const FLAG = { PL: "🏴󠁧󠁢󠁥󠁮󠁧󠁿", PD: "🇪🇸", BL1: "🇩🇪", FL1: "🇫🇷", SA: "🇮🇹", CL: "🏆" };

const now = process.env.NOW_ISO ? Date.parse(process.env.NOW_ISO) : Date.now(); // NOW_ISO: for testing
const ukDay = t => new Date(t).toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const ukHour = t => +new Date(t).toLocaleString("en-GB", { timeZone: "Europe/London", hour: "2-digit", hour12: false });
const today = ukDay(now);

let state = { posts: [] };
try { state = JSON.parse(fs.readFileSync(STATE, "utf8")); } catch {}
const CHECK = !!process.env.CHECK_X;
if (!DRY && !CHECK && state.posts.some(p => p.day === today)) { console.log("Already tweeted today"); process.exit(0); }

const hist = JSON.parse(fs.readFileSync("data/history.json", "utf8")).entries;
const tips = JSON.parse(fs.readFileSync("data/tips.json", "utf8"));
const M = {};
for (const L of tips.leagues) for (const m of L.matches || []) M[m.id] = { m, code: L.code };

const label = (k, h, a) => ({
  "1": `${h} to beat ${a}`, "2": `${a} to win at ${h}`, "X": `${h} v ${a} draw`,
  "1X": `${h} or draw v ${a}`, "X2": `${a} or draw at ${h}`, "12": `${h} v ${a}, no draw`,
})[k];

const cands = hist
  .filter(e => !e.res && e.tip && M[e.id] && ukDay(e.date) === today && new Date(e.date).getTime() > now + 20 * 60e3)
  .map(e => {
    const { m, code } = M[e.id], o = m.odds && m.odds[e.tip.key];
    return o && o.all && label(e.tip.key, e.h, e.a) ? { e, code, t: new Date(e.date).getTime(), all: new Map(o.all) } : null;
  })
  .filter(Boolean)
  .sort((a, b) => b.e.tip.p - a.e.tip.p);

if (!cands.length) { console.log("No priced tips today"); process.exit(0); }

// X's character count: most emoji and some symbols count as 2, links count as 23
function xLen(t) {
  t = t.replace(/\S+\.(com|org)\S*/g, "x".repeat(23));
  let n = 0;
  for (const ch of t) {
    const c = ch.codePointAt(0);
    if ((c >= 0xFE00 && c <= 0xFE0F) || (c >= 0xE0000 && c <= 0xE007F) || c === 0x200D) continue;
    n += (c <= 4351 || (c >= 8192 && c <= 8205) || (c >= 8208 && c <= 8223) || (c >= 8242 && c <= 8247)) ? 1 : 2;
  }
  return n;
}

// best single bookie for a set of legs: the one that prices every leg and pays most for the acca
function bestBook(legs) {
  const books = new Set(legs.flatMap(l => [...l.all.keys()]));
  let best = null;
  for (const b of books) {
    if (!legs.every(l => l.all.has(b))) continue;
    const p = legs.reduce((x, l) => x * l.all.get(b), 1);
    if (!best || p > best.p) best = { b, p };
  }
  return best;
}

function build(legs) {
  const bb = bestBook(legs);
  if (!bb) return null;
  const first = Math.min(...legs.map(l => l.t));
  const day = new Date(first).toLocaleDateString("en-GB", { timeZone: "Europe/London", weekday: "long" });
  const head = ukHour(first) >= 17 ? `${day} night tips ⚽` : `${day}'s tips ⚽`;
  const lines = [...legs].sort((a, b) => a.t - b.t)
    .map(l => `${FLAG[l.code] || "⚽"} ${label(l.e.tip.key, l.e.h, l.e.a)} @ ${l.all.get(bb.b).toFixed(2)}`);
  const who = HANDLES[bb.b] || bookName(bb.b);
  const acca = legs.length > 1 ? `${legs.length}-fold best odds @ ${bb.p.toFixed(2)} with ${who}` : `Best odds with ${who}`;
  return { text: `${head}\n\n${lines.join("\n")}\n\n${acca}\n\nFree 👉 tipsy-tips.com\n18+ BeGambleAware`, first, bb };
}

// start with the strongest tips; drop the weakest until one bookie prices them all and it fits in a tweet
let legs = cands.slice(0, MAX_LEGS), out = null;
while (legs.length) {
  out = build(legs);
  if (out && xLen(out.text) <= 280) break;
  out = null; legs = legs.slice(0, -1);
}
if (!out) { console.log("Couldn't build a tweet"); process.exit(0); }

const wait = out.first - LEAD_H * 3600e3 - now;
console.log(out.text, `\n(${xLen(out.text)} chars, ${out.bb.b})`);
if (DRY) process.exit(0);
if (wait > 0 && !process.env.TWEET_NOW && !CHECK) { console.log(`Too early: posting from ${new Date(out.first - LEAD_H * 3600e3).toISOString()}`); process.exit(0); }

// ---- OAuth 2.0: swap the refresh token for an access token, save the new refresh token encrypted
const TOK = "data/x-token.enc";
const key = crypto.createHash("sha256").update("tipsy-x-token:" + process.env.X_CLIENT_SECRET).digest();
function seal(txt) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([c.update(txt, "utf8"), c.final()]);
  return JSON.stringify({ iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), data: enc.toString("base64") });
}
function open() {
  try {
    const o = JSON.parse(fs.readFileSync(TOK, "utf8")), d = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(o.iv, "base64"));
    d.setAuthTag(Buffer.from(o.tag, "base64"));
    return Buffer.concat([d.update(Buffer.from(o.data, "base64")), d.final()]).toString("utf8");
  } catch { return null; }
}
async function refresh(rt) {
  // confidential client (Basic auth) first, then as a public client
  for (const basic of [true, false]) {
    const headers = { "Content-Type": "application/x-www-form-urlencoded" };
    if (basic) headers.Authorization = "Basic " + Buffer.from(`${process.env.X_CLIENT_ID.trim()}:${process.env.X_CLIENT_SECRET.trim()}`).toString("base64");
    const r = await fetch("https://api.x.com/2/oauth2/token", {
      method: "POST", headers,
      body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: rt, client_id: process.env.X_CLIENT_ID.trim() }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.access_token) return j;
    console.log(`Refresh (${basic ? "with" : "without"} client secret, token ${rt.length} chars): ${r.status} ${j.error || ""} ${j.error_description || ""}`);
  }
  return null;
}
// try the saved (newest) refresh token first, then the one in the GitHub secret
let tok = null;
for (const rt of [open(), process.env.X_REFRESH_TOKEN.trim()].filter(Boolean)) { tok = await refresh(rt); if (tok) break; }
if (!tok) { console.log("X wouldn't refresh the login. Generate a new OAuth 2.0 token with a refresh token and update X_REFRESH_TOKEN."); process.exit(1); }
if (tok.refresh_token) fs.writeFileSync(TOK, seal(tok.refresh_token));
if (CHECK) { console.log("X login OK, new refresh token saved"); process.exit(0); }

const url = "https://api.x.com/2/tweets";
const auth = "Bearer " + tok.access_token;

const r = await fetch(url, { method: "POST", headers: { Authorization: auth, "Content-Type": "application/json" }, body: JSON.stringify({ text: out.text }) });
const body = await r.text();
if (!r.ok) { console.log("X said", r.status, body.slice(0, 300)); process.exit(r.status === 403 && /duplicate/i.test(body) ? 0 : 1); }
const id = JSON.parse(body).data?.id;
state.posts.push({ day: today, id, at: new Date(now).toISOString(), book: out.bb.b, text: out.text });
state.posts = state.posts.slice(-60);
fs.writeFileSync(STATE, JSON.stringify(state, null, 1));
console.log("Posted https://x.com/i/status/" + id);
