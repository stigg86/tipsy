// Posts the day's tips to X once a day, about 3 hours before the first kick-off.
// Picks Tipsy's strongest tips for today, finds the one bookie that pays the most for all of them
// as an accumulator, and tags that bookie's X account.
// Needs four GitHub secrets: X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_SECRET.
// Without them it does nothing. DRY_RUN=1 prints the tweet instead of posting it.
import fs from "node:fs";
import crypto from "node:crypto";

const KEYS = ["X_API_KEY", "X_API_SECRET", "X_ACCESS_TOKEN", "X_ACCESS_SECRET"];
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
if (!DRY && state.posts.some(p => p.day === today)) { console.log("Already tweeted today"); process.exit(0); }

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
if (wait > 0) { console.log(`Too early: posting from ${new Date(out.first - LEAD_H * 3600e3).toISOString()}`); process.exit(0); }

// OAuth 1.0a user-context signature for POST /2/tweets (JSON body isn't signed)
const url = "https://api.x.com/2/tweets";
const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase());
const oa = {
  oauth_consumer_key: process.env.X_API_KEY, oauth_nonce: crypto.randomBytes(16).toString("hex"),
  oauth_signature_method: "HMAC-SHA1", oauth_timestamp: String(Math.floor(now / 1000)),
  oauth_token: process.env.X_ACCESS_TOKEN, oauth_version: "1.0",
};
const base = ["POST", enc(url), enc(Object.keys(oa).sort().map(k => `${enc(k)}=${enc(oa[k])}`).join("&"))].join("&");
oa.oauth_signature = crypto.createHmac("sha1", `${enc(process.env.X_API_SECRET)}&${enc(process.env.X_ACCESS_SECRET)}`).update(base).digest("base64");
const auth = "OAuth " + Object.keys(oa).sort().map(k => `${enc(k)}="${enc(oa[k])}"`).join(", ");

const r = await fetch(url, { method: "POST", headers: { Authorization: auth, "Content-Type": "application/json" }, body: JSON.stringify({ text: out.text }) });
const body = await r.text();
if (!r.ok) { console.log("X said", r.status, body.slice(0, 300)); process.exit(r.status === 403 && /duplicate/i.test(body) ? 0 : 1); }
const id = JSON.parse(body).data?.id;
state.posts.push({ day: today, id, at: new Date(now).toISOString(), book: out.bb.b, text: out.text });
state.posts = state.posts.slice(-60);
fs.writeFileSync(STATE, JSON.stringify(state, null, 1));
console.log("Posted https://x.com/i/status/" + id);
