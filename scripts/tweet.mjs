// Tipsy's X (Twitter) posts. Runs after every data update and posts whatever is due:
//   tips     daily, ~3h before the first tipped kick-off: strongest tips as an acca, best bookie tagged, with link
//   value    daily from 12:00 UK: the biggest value edge of the day (+ a reply with the link)
//   builder  Fri/Sat/Sun from 11:00 UK: most corners and cards expected (bet-builder stats)
//   trebles  Saturday ~2.5h before the first kick-off: a lower-risk treble and a long-shot treble (+ reply with link)
//   table    Monday from 12:00 UK: Premier League title / top 4 / relegation chances from 10,000 simulations
//   recap    Tuesday from 10:00 UK: last Tue–Mon week, every market, wins and losses, with link
//   win      any time: quote-tweets our own value bet, long-shot treble or tips acca when it lands
// Each post goes out once (tracked in data/x-posted.json). Nothing is posted about a game that has kicked off.
//
// Uses OAuth 2.0 (new X apps can't use OAuth 1.0a). GitHub secrets: X_CLIENT_ID, X_CLIENT_SECRET, X_REFRESH_TOKEN
// (from the console's "Generate OAuth 2.0 Access Token" with tweet.write, users.read and "Include refresh token").
// X swaps the refresh token for a new one each time it's used, so the newest is kept in data/x-token.enc,
// encrypted with a key made from the client secret (the repo is public).
// Env: DRY_RUN=1 prints instead of posting, NOW_ISO fakes the clock, TWEET_NOW=1 posts the tips tweet now,
// CHECK_X=1 only checks the login, ONLY=type limits to one post type.
import fs from "node:fs";
import crypto from "node:crypto";
import "../model.js";
import { pickFlagship, HASHTAG, levelPL, money } from "./flagship.mjs";
const TM = globalThis.TipsyModel;

const DRY = !!process.env.DRY_RUN, CHECK = !!process.env.CHECK_X, ONLY = process.env.ONLY || "";
if (!DRY && !["X_CLIENT_ID", "X_CLIENT_SECRET", "X_REFRESH_TOKEN"].every(k => process.env[k])) { console.log("X keys not set, skipping tweets"); process.exit(0); }

const STATE = "data/x-posted.json";
// "/?x" makes X fetch the page fresh (it cached the bare domain before the preview card existed)
const FOOT = `\n\n18+ BeGambleAware`;
// every link says which post it came from (GoatCounter shows these under Campaigns)
const utm = type => `utm_source=x&utm_medium=social&utm_campaign=${type}`;
// the date makes each day's address new, so X fetches that day's preview card instead of reusing an old one
const linkDay = new Date(process.env.NOW_ISO || Date.now()).toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const link = type => `tipsy-tips.com/tips/?${utm(type)}&d=${linkDay}`;
const recordLink = type => `tipsy-tips.com/?${utm(type)}#record`;
const SITE = link("reply");

// Bookies' official X accounts (checked Dec 2026). Bookies not listed are named without a tag.
const HANDLES = {
  "bet365": "@bet365", "Coral": "@Coral", "Ladbrokes": "@Ladbrokes", "William Hill": "@WilliamHill",
  "Sky Bet": "@SkyBet", "Paddy Power": "@paddypower", "Betfred (UK)": "@Betfred", "Betfred": "@Betfred",
  "Bet Victor": "@BetVictor", "BetVictor": "@BetVictor", "Unibet (UK)": "@unibet", "Unibet": "@unibet",
  "888sport": "@888sport", "Betfair Sportsbook": "@Betfair", "Betfair": "@Betfair",
  "BoyleSports": "@BoyleSports", "LiveScore Bet": "@livescorebetuk", "Betway": "@betway", "Virgin Bet": "@VirginBet",
};
// Automated posts name the bookie in plain text: X's automation rules don't allow unsolicited automated @mentions,
// and tagging the same brand every day looks like spam. Set TAG_BOOKIES=1 to put the @ handles back.
const who = b => (process.env.TAG_BOOKIES && HANDLES[b]) || String(b).replace(/ \(UK\)$/, "");
const FLAG = { PL: "🏴󠁧󠁢󠁥󠁮󠁧󠁿", PD: "🇪🇸", BL1: "🇩🇪", FL1: "🇫🇷", SA: "🇮🇹", CL: "🏆" };

const now = process.env.NOW_ISO ? Date.parse(process.env.NOW_ISO) : Date.now();
const TZ = { timeZone: "Europe/London" };
const ukDay = t => new Date(t).toLocaleDateString("en-CA", TZ);
const ukHour = t => +new Date(t).toLocaleString("en-GB", { ...TZ, hour: "2-digit", hour12: false });
const ukDow = t => new Date(t).toLocaleDateString("en-GB", { ...TZ, weekday: "long" });
const ukTime = t => new Date(t).toLocaleTimeString("en-GB", { ...TZ, hour: "2-digit", minute: "2-digit" });
const today = ukDay(now), dow = ukDow(now);
const bst = ukHour(Date.parse(today + "T12:00:00Z")) === 13;
const ukAt = h => Date.parse(today + `T${String(h).padStart(2, "0")}:00:00Z`) - (bst ? 3600e3 : 0);
const pct = p => Math.round(p * 100) + "%";
const dayNo = Math.floor(Date.parse(today) / 864e5);
const pickLine = (...opts) => opts[dayNo % opts.length];   // vary the wording day to day so posts don't look copy-pasted

let state = { posts: [] };
try { state = JSON.parse(fs.readFileSync(STATE, "utf8")); } catch {}
state.posts ??= [];
const posted = (type, key = today) => state.posts.some(p => (p.type || "tips") === type && (p.key || p.day) === key);

const hist = JSON.parse(fs.readFileSync(process.env.HIST_FILE || "data/history.json", "utf8")).entries;
const tips = JSON.parse(fs.readFileSync("data/tips.json", "utf8"));
const M = {};
for (const L of tips.leagues) for (const m of L.matches || []) M[m.id] = { m, code: L.code };
const HID = new Map(hist.map(e => [e.id, e]));

const label = (k, h, a) => ({
  "1": `${h} to beat ${a}`, "2": `${a} to win at ${h}`, "X": `${h} v ${a} draw`,
  "1X": `${h} or draw v ${a}`, "X2": `${a} or draw at ${h}`, "12": `${h} v ${a}, no draw`,
  "O25": "Over 2.5 goals", "U25": "Under 2.5 goals", "O15": "Over 1.5 goals", "U15": "Under 1.5 goals", "O35": "Over 3.5 goals", "U35": "Under 3.5 goals",
  "BY": "Both teams to score", "BN": "Not both teams to score",
})[k] || (/^(C|K)(O|U)(\d+\.5)$/.test(k) ? `${k[1] === "O" ? "Over" : "Under"} ${k.slice(2)} ${k[0] === "C" ? "corners" : "cards"}` : null);
const short = (k, h, a) => ({ "1": h, "2": a, "1X": `${h} or draw`, "X2": `${a} or draw`, "X": `${h} v ${a} draw` })[k] || label(k, h, a);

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
// drop lines from the end of the middle section until it fits
function fit(head, lines, foot) { const L = [...lines]; while (L.length && xLen(head + L.join("\n") + foot) > 280) L.pop(); return L.length ? head + L.join("\n") + foot : null; }

// games later today with a saved prediction
const upcoming = hist.filter(e => !e.res && M[e.id] && ukDay(e.date) === today && Date.parse(e.date) > now + 20 * 60e3)
  .map(e => ({ e, code: M[e.id].code, m: M[e.id].m, t: Date.parse(e.date) }));
const pricesFor = (m, key) => { const o = m.odds && m.odds[key]; return o && o.all ? new Map(o.all) : null; };
const firstKO = list => Math.min(...list.map(u => u.t));

// one bookie that prices every leg, paying the most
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

// ----------------------------------------------------------------- the posts

// tips: strongest tips as one acca at the best single bookie, ~3h before the first kick-off
function tipsPost() {
  const cands = upcoming.filter(u => u.e.tip && label(u.e.tip.key, u.e.h, u.e.a)).map(u => ({ ...u, key: u.e.tip.key, p: u.e.tip.p, all: pricesFor(u.m, u.e.tip.key) }))
    .filter(u => u.all).sort((a, b) => b.p - a.p);
  let legs = cands.slice(0, 5);
  while (legs.length) {
    const bb = bestBook(legs);
    if (bb) {
      const first = firstKO(legs);
      const when = ukHour(first) >= 17 ? `${ukDow(first)} night` : ukDow(first);
      const head = pickLine(`${when} tips ⚽`, `Tipsy's picks for ${when} ⚽`, `${when}'s strongest tips 📈`, `${when}: what the model likes ⚽`);
      const lines = [...legs].sort((a, b) => a.t - b.t).map(l => `${FLAG[l.code] || "⚽"} ${label(l.key, l.e.h, l.e.a)} @ ${l.all.get(bb.b).toFixed(2)}`);
      const acca = legs.length > 1 ? `${legs.length}-fold best odds @ ${bb.p.toFixed(2)} with ${who(bb.b)}` : `Best odds with ${who(bb.b)}`;
      const text = `${head}\n\n${lines.join("\n")}\n\n${acca}${FOOT}`;
      if (xLen(text) <= 280) return { type: "tips", text, at: first - 3 * 3600e3, reply: pickLine(`Every tip, the % behind it and the full record, free 👇\n${link("acca")}`, `All of today's tips and every result so far 👇\n${link("acca")}`, `More markets, the value finder and the full record 👇\n${link("acca")}`), meta: { legs: legs.map(l => ({ id: l.e.id, key: l.key })), price: bb.p, book: bb.b } };
    }
    legs = legs.slice(0, -1);
  }
  return euroTipsPost();
}

// no top-league games today (e.g. Europa/Conference League Thursdays): strongest favourites from the
// other-leagues feed (Pinnacle prices, the same picks the site shows under Other leagues)
function euroTipsPost() {
  let AS; try { AS = JSON.parse(fs.readFileSync("data/allsports.json", "utf8")); } catch { return null; }
  const tidy = n => n.replace(/^(FC|AFC|SL|SC|AC|RC|KKS|PFC|HNK|NK|GNK|SK|RSC|TSG|KAA|AS) /, "").replace(/ (FC|CF|AFC|SK|Glasgow|Turin|Istanbul|Budapest|Piraeus|Athens|Enschede|Amsterdam|San Sebastian|Rrogozhine|Belgrade|Sofia)$/, "");
  const ev = (AS.events || []).filter(e => e.sport === "Soccer" && /UEFA (Europa|Conference)/.test(e.comp) && ukDay(e.start) === today && Date.parse(e.start) > now + 20 * 60e3)
    .map(e => { const o = e.o.reduce((a, b) => b[2] > a[2] ? b : a); return { e, o, t: Date.parse(e.start) }; })
    .filter(x => x.o[0] !== "draw" && x.o[2] >= 0.6).sort((a, b) => b.o[2] - a.o[2]).slice(0, 4);
  if (ev.length < 3) return null;
  const first = firstKO(ev), when = ukHour(first) >= 17 ? `${ukDow(first)} night` : ukDow(first);
  const comp = ev.every(x => /Europa/.test(x.e.comp)) ? "Europa League" : ev.every(x => /Conference/.test(x.e.comp)) ? "Conference League" : "Europa and Conference League";
  let legs = ev, text = null;
  while (legs.length >= 3 && !text) {
    const lines = [...legs].sort((a, b) => a.t - b.t).map(x => { const h = tidy(x.e.h).replace(/`/g, "'"), a = tidy(x.e.a).replace(/`/g, "'"); return `🇪🇺 ${x.o[0] === "home" ? `${h} to beat ${a}` : `${a} to win at ${h}`} @ ${x.o[1].toFixed(2)}`; });
    const t = `${comp}, ${when} ⚽\n\n${lines.join("\n")}\n\n${legs.length}-fold @ ${legs.reduce((p, x) => p * x.o[1], 1).toFixed(2)} (Pinnacle prices)${FOOT}`;
    if (xLen(t) <= 280) text = t; else legs = legs.slice(0, -1);
  }
  const price = legs.reduce((p, x) => p * x.o[1], 1);
  return text && { type: "tips", text, at: first - 3 * 3600e3, reply: `Every game tonight, plus the full record 👇\n${link("euro")}`, meta: { legs: [], os: true, price, book: "Pinnacle" } };
}

// value bet of the day: biggest edge among today's games
// Tip of the day: one flagship pick (see flagship.mjs), with the why, linking to /tips/
function totdPost() {
  const f = pickFlagship(hist, tips, now); if (!f) return null;
  const t = Date.parse(f.e.date), price = f.b ? `${f.what} @ ${f.b.toFixed(2)} with ${who(f.k)}` : f.what;
  const chance = f.kind === "value" && f.b ? `Tipsy: ${pct(f.p)} chance (the price says ${pct(1 / f.b)})` : `Tipsy: ${pct(f.p)} chance`;
  const head = `⭐ Tip of the day\n\n${FLAG[f.code] || "⚽"} ${f.e.h} v ${f.e.a} · ${ukTime(t)}\n${price}\n${chance}`;
  const tail = `\n\n${link("totd")}${FOOT}`, tag = HASHTAG[f.code] ? ` ${HASHTAG[f.code]}` : "";
  const text = [head + `\n\nWhy: ${f.why}${tag}` + tail, head + `\n\nWhy: ${f.why}` + tail, head + tag + tail].find(x => xLen(x) <= 280);
  return text && { type: "totd", text, at: Math.min(ukAt(11), t - 3 * 3600e3), meta: { id: f.e.id, key: f.key, b: f.b, what: f.what, kind: f.kind } };
}

// bet builder stats: most corners and cards expected today (weekends)
function builderPost() {
  if (!["Friday", "Saturday", "Sunday"].includes(dow)) return null;
  const c = upcoming.filter(u => u.e.x?.corners).sort((a, b) => b.e.x.corners.mu - a.e.x.corners.mu).slice(0, 3);
  const k = upcoming.filter(u => u.e.x?.cards).sort((a, b) => b.e.x.cards.mu - a.e.x.cards.mu).slice(0, 3);
  if (c.length < 2 || k.length < 2) return null;
  const row = (u, mk) => `${FLAG[u.code] || "⚽"} ${u.e.h} v ${u.e.a}: ${u.e.x[mk].mu.toFixed(1)}`;
  const text = fit(`${pickLine("📊 Doing a bet builder? Tipsy's numbers for today", "📊 Corners and cards: today's busiest games", "📊 Bet builder angles for today")}\n\n`,
    ["🚩 Most corners expected", ...c.map(u => row(u, "corners")), "", "🟨 Most cards expected", ...k.map(u => row(u, "cards"))], FOOT);
  return text && { type: "builder", text, at: Math.min(ukAt(11), firstKO([...c, ...k]) - 2 * 3600e3) };
}

// Saturday: a safe treble (Tipsy's main tips) and a long shot (legs priced 2.2–4.5), each at one bookie
function choose3(pool) {
  let best = null;
  for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) for (let k = j + 1; k < pool.length; k++) {
    const legs = [pool[i], pool[j], pool[k]], bb = bestBook(legs); if (!bb) continue;
    const p = legs.reduce((s, l) => s * l.p, 1);
    if (!best || p > best.p) best = { legs, bb, p };
  }
  return best;
}
function treblesPost() {
  if (dow !== "Saturday" || !upcoming.length) return null;
  const opts = upcoming.flatMap(u => ["1", "X", "2", "1X", "X2"].map(key => {
    const P = u.e.p; if (!P) return null;
    const p = key === "1X" ? P["1"] + P.X : key === "X2" ? P["2"] + P.X : P[key];
    const all = pricesFor(u.m, key); return p != null && all ? { ...u, key, p, all } : null;
  }).filter(Boolean));
  const safePool = opts.filter(x => x.key === x.e.tip?.key).sort((a, b) => b.p - a.p).slice(0, 8);
  const S = choose3(safePool);
  const longBy = {};
  for (const x of opts.filter(x => ["1", "2"].includes(x.key))) {
    const top = Math.max(...x.all.values()); if (top < 2.2 || top > 4.5 || S?.legs.some(s => s.e.id === x.e.id)) continue;
    if (!longBy[x.e.id] || longBy[x.e.id].p < x.p) longBy[x.e.id] = x;
  }
  const Lg = choose3(Object.values(longBy).sort((a, b) => b.p - a.p).slice(0, 8));
  if (!S || !Lg) return null;
  for (const f of [label, short]) {
  const line = (l, b) => `${FLAG[l.code] || "⚽"} ${f(l.key, l.e.h, l.e.a)} @ ${l.all.get(b).toFixed(2)}`;
  const text = `${pickLine("Saturday trebles ⚽", "Two trebles for Saturday ⚽", "Saturday: one steady, one cheeky ⚽")}\n\n🛡️ Lower risk\n${S.legs.map(l => line(l, S.bb.b)).join("\n")}\n= ${S.bb.p.toFixed(2)} with ${who(S.bb.b)}\n\n` +
    `🎯 Long shot\n${Lg.legs.map(l => line(l, Lg.bb.b)).join("\n")}\n= ${Lg.bb.p.toFixed(2)} with ${who(Lg.bb.b)}${FOOT}`;
  if (xLen(text) > 280) continue;
  return { type: "trebles", text, at: firstKO([...S.legs, ...Lg.legs]) - 2.5 * 3600e3, reply: `Both built from Tipsy's model, every tip tracked 👇\n${link("trebles")}`,
    meta: { long: { legs: Lg.legs.map(l => ({ id: l.e.id, key: l.key })), price: Lg.bb.p }, safe: { legs: S.legs.map(l => ({ id: l.e.id, key: l.key })), price: S.bb.p } } };
  }
  return null;
}

// Monday: Premier League predicted table
function tablePost() {
  if (dow !== "Monday") return null;
  const rows = tips.leagues.find(l => l.code === "PL")?.sim?.rows; if (!rows?.length) return null;
  const top = (f, n) => [...rows].sort((a, b) => b[f] - a[f]).slice(0, n).filter(r => r[f] >= .01);
  const list = (rs, f) => rs.map(r => `${r.t} ${pct(r[f])}`).join(", ");
  const text = fit(`${pickLine("🔮 The Premier League, played out 10,000 times by Tipsy", "🔮 How the Premier League finishes, from 10,000 simulations", "🔮 Tipsy played the rest of the season 10,000 times")}\n\n`,
    [`🏆 Title: ${list(top("title", 3), "title")}`, `🔝 Top 4: ${list(top("top4", 7).filter(r => r.top4 < .995).slice(0, 5), "top4")}`, `⬇️ Relegation: ${list(top("rel", 4), "rel")}`], FOOT);
  return text && { type: "table", text, at: ukAt(12) };
}

// Monday: last week's record (Mon–Sun), wins/losses and profit to £10 level stakes
function recapPost() {
  if (dow !== "Monday") return null;
  const end = Date.parse(today + "T00:00:00Z"), start = end - 7 * 864e5;
  const wk = hist.filter(e => e.res && Date.parse(e.date) >= start && Date.parse(e.date) < end);
  if (wk.length < 5) return null;
  const bets = pick => wk.flatMap(e => pick(e).map(b => ({ b: b.b, won: TM.settleRes(b.key, e.res) }))).filter(x => x.won != null);
  const row = (n, bs) => { if (!bs.length) return null; const w = bs.filter(x => x.won).length, r = levelPL(bs); return `${n}: ${w} won, ${bs.length - w} lost${r.n ? `, ${money(r.pl)}` : ""}`; };
  const lines = [row("⚽ Match tips", bets(e => e.tip ? [e.tip] : [])), row("💰 Value bets", bets(e => e.value || [])),
    row("🥅 Goals O/U 2.5", bets(e => e.x?.goals ? [e.x.goals] : [])), row("🤝 BTTS", bets(e => e.x?.btts ? [e.x.btts] : [])),
    row("🚩 Corners", bets(e => e.x?.corners ? [e.x.corners] : []))].filter(Boolean);
  const fmt = t => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const text = fit(`📊 Tipsy's week, ${fmt(start)}–${fmt(end - 864e5)}\n\n`, lines, `\n\nProfit/loss to £10 level stakes at the price we tipped. Every result 👇\n${recordLink("weekly")}${FOOT}`);
  return text && { type: "recap", text, at: ukAt(10) };
}

// quote-tweet our own posts when they land
function winPosts() {
  const out = [];
  const check = legs => { const rs = legs.map(l => TM.settleRes(l.key, HID.get(l.id)?.res)); return rs.includes(false) ? false : rs.every(r => r === true) ? true : null; };
  for (const p of state.posts) {
    if (!p.id || !p.meta || Date.parse(p.at) < now - 4 * 864e5) continue;
    if (p.type === "value" && check([p.meta]))
      out.push({ type: "win", key: `value:${p.id}`, quote: p.id, at: 0, text: `✅ Landed. ${p.meta.what} @ ${p.meta.b.toFixed(2)}\n\nThat's what value looks like.` });
    if (p.type === "totd" && p.meta?.id) {
      const e = HID.get(p.meta.id), r = e?.res ? TM.settleRes(p.meta.key, e.res) : null;
      if (r != null) {
        const sc = `${e.h} ${e.res.hg}–${e.res.ag} ${e.a}`, pl = p.meta.b ? (r ? (p.meta.b - 1) * 10 : -10) : null;
        // a win gets a celebration quote-tweet (shows on the profile and in followers' feeds);
        // a loss is posted quietly as a reply in the tip's own thread, so it's still on the public record
        if (r) out.push({ type: "win", key: `totdwin:${p.id}`, quote: p.id, at: 0,
          text: `✅ Tip of the day landed!\n\n${sc}\n${p.meta.what}${p.meta.b ? ` @ ${p.meta.b.toFixed(2)}: ${money(pl)} to a £10 stake` : ""}\n\nEvery tip and result is on the record 👇\n${recordLink("win")}` });
        else out.push({ type: "result", key: `totd:${p.id}`, replyTo: p.id, at: 0,
          text: `❌ Lost. ${sc}.\n${p.meta.what}${p.meta.b ? ` @ ${p.meta.b.toFixed(2)}: ${money(pl)} to a £10 stake` : ""}.\n\nWins and losses all stay on the record 👇\n${recordLink("result")}` });
      }
    }
    if (p.type === "trebles" && p.meta.long && check(p.meta.long.legs))
      out.push({ type: "win", key: `long:${p.id}`, quote: p.id, at: 0, text: `🎯 The long-shot treble landed @ ${p.meta.long.price.toFixed(2)}!` });
    if (p.type === "tips" && p.meta.legs?.length >= 3 && check(p.meta.legs))
      out.push({ type: "win", key: `acca:${p.id}`, quote: p.id, at: 0, text: `✅ All ${p.meta.legs.length} landed. ${p.meta.price.toFixed(2)} with ${who(p.meta.book)}.` });
  }
  return out;
}

const due = [];
for (const [type, f] of Object.entries({ tips: tipsPost, totd: totdPost, builder: builderPost, trebles: treblesPost, table: tablePost, recap: recapPost })) {
  if (ONLY && ONLY !== type) continue;
  try { const p = f(); if (p) due.push({ key: today, ...p }); } catch (e) { console.log(`${type}: ${e.message}`); }
}
if (!ONLY || ONLY === "win" || ONLY === "result") due.push(...winPosts());

// updates run every 2 hours, so post at the last update before the target time rather than the first one after it
const EARLY = 105 * 60e3;
const isDue = p => !posted(p.type, p.key) && (now >= p.at - EARLY || (p.type === "tips" && process.env.TWEET_NOW));
for (const p of due) console.log(`--- ${p.type} (${xLen(p.text)} chars) ${posted(p.type, p.key) ? "already posted" : isDue(p) ? "due" : "from " + new Date(p.at).toISOString()}\n${p.text}${p.reply ? "\n  ↳ " + p.reply.replace(/\n/g, " ") : ""}`);
if (DRY) process.exit(0);
const ready = due.filter(isDue);
if (!ready.length && !CHECK) { console.log("Nothing to post now"); process.exit(0); }

// ---- OAuth 2.0: swap the refresh token for an access token, save the new refresh token encrypted
const TOK = "data/x-token.enc";
const key = crypto.createHash("sha256").update("tipsy-x-token:" + process.env.X_CLIENT_SECRET).digest();
function seal(txt) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([c.update(txt, "utf8"), c.final()]);
  return JSON.stringify({ iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), data: enc.toString("base64") });
}
function unseal() {
  try {
    const o = JSON.parse(fs.readFileSync(TOK, "utf8")), d = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(o.iv, "base64"));
    d.setAuthTag(Buffer.from(o.tag, "base64"));
    return Buffer.concat([d.update(Buffer.from(o.data, "base64")), d.final()]).toString("utf8");
  } catch { return null; }
}
async function refresh(rt) {
  for (const basic of [true, false]) {   // confidential client first, then as a public client
    const headers = { "Content-Type": "application/x-www-form-urlencoded" };
    if (basic) headers.Authorization = "Basic " + Buffer.from(`${process.env.X_CLIENT_ID.trim()}:${process.env.X_CLIENT_SECRET.trim()}`).toString("base64");
    const r = await fetch("https://api.x.com/2/oauth2/token", { method: "POST", headers,
      body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: rt, client_id: process.env.X_CLIENT_ID.trim() }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.access_token) return j;
    console.log(`Refresh (${basic ? "with" : "without"} client secret, token ${rt.length} chars): ${r.status} ${j.error || ""} ${j.error_description || ""}`);
  }
  return null;
}
let tok = null;
for (const rt of [unseal(), process.env.X_REFRESH_TOKEN.trim()].filter(Boolean)) { tok = await refresh(rt); if (tok) break; }
if (!tok) { console.log("X wouldn't refresh the login. Generate a new OAuth 2.0 token with a refresh token and update X_REFRESH_TOKEN."); process.exit(1); }
if (tok.refresh_token) fs.writeFileSync(TOK, seal(tok.refresh_token));
console.log(`X login OK. Token permissions: ${tok.scope || "(not given)"}`);
if (!/tweet\.write/.test(tok.scope || "tweet.write")) console.log("This token can't post: it was made without the tweet.write permission. Generate a new one with tweet.write, users.read, tweet.read and offline.access.");
if (CHECK) { const me = await fetch("https://api.x.com/2/users/me", { headers: { Authorization: "Bearer " + tok.access_token } }); console.log(`Logged in as: ${me.status} ${(await me.text()).slice(0, 200)}`); process.exit(0); }

const save = () => { state.posts = state.posts.slice(-150); fs.writeFileSync(STATE, JSON.stringify(state, null, 1)); };
async function tweet(body) {
  const r = await fetch("https://api.x.com/2/tweets", { method: "POST", headers: { Authorization: "Bearer " + tok.access_token, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const t = await r.text();
  if (!r.ok) { console.log("X said", r.status, t.slice(0, 300)); return { dup: r.status === 403 && /duplicate/i.test(t) }; }
  return { id: JSON.parse(t).data?.id };
}
let failed = 0;
for (const p of ready) {
  const body = { text: p.text }; if (p.quote) body.quote_tweet_id = p.quote; if (p.replyTo) body.reply = { in_reply_to_tweet_id: p.replyTo };
  const r = await tweet(body);
  if (!r.id) { if (r.dup) state.posts.push({ type: p.type, key: p.key, at: new Date(now).toISOString(), dup: true }); else failed++; save(); continue; }
  state.posts.push({ type: p.type, key: p.key, day: today, id: r.id, at: new Date(now).toISOString(), meta: p.meta, text: p.text });
  save();
  console.log(`Posted ${p.type}: https://x.com/i/status/${r.id}`);
  if (p.reply) { const q = await tweet({ text: p.reply, reply: { in_reply_to_tweet_id: r.id } }); if (q.id) console.log("  + reply with link"); }
}
process.exit(failed ? 1 : 0);
