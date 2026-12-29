// Static pages for people and search engines: how it works, about, responsible gambling,
// a plain "today's tips" page rebuilt from data/history.json on every run, sitemap.xml and robots.txt.
import fs from "node:fs";
import "../model.js";
import { pickFlagship, levelPL, money, ukDay } from "./flagship.mjs";
const TM = globalThis.TipsyModel;
const SITE = "https://tipsy-tips.com";
const NOW = process.env.NOW_ISO ? new Date(process.env.NOW_ISO) : new Date();

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const NAV = [["/", "Tips"], ["/tips/", "Today's tips"], ["/how-it-works/", "How it works"], ["/about/", "About"], ["/responsible-gambling/", "Safer gambling"]];

function page({ path, title, desc, body, schema, image = "/assets/share.png" }) {
  const url = SITE + path;
  const nav = cur => NAV.map(([h, t]) => `<a href="${h}"${h === cur ? ' aria-current="page"' : ""}>${t}</a>`).join("");
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${SITE}${image}">
<meta name="twitter:site" content="@tipsy__tips">
<meta name="theme-color" content="#1d6a3a">
<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,800&family=Space+Grotesk:wght@500;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/pages.css">
${schema ? `<script type="application/ld+json">${JSON.stringify(schema)}</script>` : ""}
</head>
<body>
<header class="top"><div class="in"><a class="word" href="/">tipsy</a><nav aria-label="Pages">${nav(path)}</nav></div></header>
<main>
${body.trim()}
</main>
<footer>
<nav aria-label="Footer">${nav(path)}<a href="https://x.com/tipsy__tips" rel="noopener">@tipsy__tips on X</a><a href="https://instagram.com/tipsy____tips" rel="noopener">@tipsy____tips on Instagram</a></nav>
<div class="rg"><span class="age18" aria-label="18 plus only">18+</span><span>Tipsy is for adults only. These are model estimates, not certainties, and no bet is ever risk-free. Never stake what you can't afford to lose. Need help? <a href="https://www.begambleaware.org" rel="noopener">BeGambleAware.org</a> · <a href="https://www.gamcare.org.uk" rel="noopener">GamCare.org.uk</a> · National Gambling Helpline 0808 8020 133.</span></div>
Tipsy gives free football tips. It does not take bets.
</footer>
<script data-goatcounter="https://tipsy.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
</body>
</html>
`;
}

// ---------------- How it works ----------------
const HOW = `
<h1>How Tipsy works out its tips</h1>
<p class="lede">Every tip on Tipsy comes from a statistical model, checked against the bookmakers' own prices. This page explains what goes in, how the chances are worked out, and where the numbers are rougher than others.</p>

<nav class="toc" aria-label="On this page"><ol>
<li><a href="#strength">How strong is each team?</a></li>
<li><a href="#scores">From expected goals to a scoreline</a></li>
<li><a href="#bookies">Checking against the bookmakers</a></li>
<li><a href="#tips">How a tip is chosen</a></li>
<li><a href="#value">Value bets</a></li>
<li><a href="#goals">Goals, both teams to score and goal timing</a></li>
<li><a href="#corners">Corners and cards</a></li>
<li><a href="#scorers">Goalscorers</a></li>
<li><a href="#season">Season predictions</a></li>
<li><a href="#record">How the record is kept</a></li>
<li><a href="#limits">What the model doesn't know</a></li>
<li><a href="#data">Where the data comes from</a></li>
</ol></nav>

<h2 id="strength">1. How strong is each team?</h2>
<p>The model starts by estimating how many goals each team should score in this particular match, known as expected goals. It builds that from:</p>
<ul>
<li><strong>Goals scored and conceded</strong> this season, at home, away and overall, compared with the league average.</li>
<li><strong>Expected goals (xG)</strong> from shots, where available. Goals are a noisy measure, so actual goals and xG count half each.</li>
<li><strong>Long-run strength</strong> from ClubElo ratings. These count for more early in the season, when a team has only played a few games, and fade as the season goes on.</li>
<li><strong>Recent form</strong> over the last five games, with the latest games counting most. Form can move the numbers by up to 15% either way.</li>
<li><strong>Missing players.</strong> If injured or suspended players account for a share of a team's goals and assists, the team's expected goals drop by that share.</li>
<li><strong>Tiredness.</strong> A team playing again within three days loses a little attacking edge.</li>
<li><strong>Weather at kick-off.</strong> Heavy rain, strong wind or snow lower the expected goals for both teams.</li>
</ul>
<p>Every team's numbers are pulled slightly towards the league average, so a few lucky or unlucky games don't produce silly predictions.</p>

<h2 id="scores">2. From expected goals to a scoreline</h2>
<p>With expected goals for each side, the model works out the chance of every scoreline from 0–0 upwards, using the Poisson distribution (the standard way to model goal counts). A small correction, known as Dixon–Coles, adds a little to 0–0 and 1–1 and takes a little from 1–0 and 0–1, because real football has slightly more low-scoring draws than the basic maths suggests.</p>
<p>Adding up the scorelines gives the chance of a home win, a draw, an away win, over or under any number of goals, and both teams scoring.</p>

<h2 id="bookies">3. Checking against the bookmakers</h2>
<p>Bookmakers' prices hold a lot of information, including late team news the model can't see. Tipsy takes the average price across UK bookmakers, removes the bookmakers' margin, and works out which expected goals would produce those prices.</p>
<p>The tip chance shown on the site is a 50/50 blend of the model's own expected goals and the bookmakers'. Open any match to see both: "Tipsy" is the blend, and the model's own view and the bookmakers' view are shown beside it.</p>

<h2 id="tips">4. How a tip is chosen</h2>
<p>For each match the tip is the most likely result. If no single result reaches a 45% chance, the tip becomes a double chance (a team or the draw) instead.</p>
<table>
<thead><tr><th>Grade</th><th>Tipsy's chance</th></tr></thead>
<tbody>
<tr><td>Strong</td><td class="n">60% or more</td></tr>
<tr><td>Good</td><td class="n">50–59%</td></tr>
<tr><td>Lean</td><td class="n">40–49%</td></tr>
<tr><td>Avoid</td><td class="n">under 40%</td></tr>
</tbody>
</table>
<p>The price shown is the best one found for that bet, along with the bookmaker offering it. Prices are checked several times a day and can move before kick-off.</p>

<h2 id="value">5. Value bets</h2>
<p>A value bet is one where the price looks bigger than the real chance deserves. To judge that, Tipsy uses 30% of its own model and 70% of the bookmakers' view, because the market is usually right and the model is there to spot where it might not be.</p>
<p>To keep out false alarms, a value bet must:</p>
<ul>
<li>have a best price of 5.0 or less, since long shots are where models go most wrong;</li>
<li>be priced by at least two bookmakers;</li>
<li>have the model within 15 percentage points of the bookmakers, so a big disagreement is treated as a model error, not a bargain.</li>
</ul>
<p>The edge is the expected return on each £1 staked at that price. Value bets are recorded from an edge of 3%, and the site highlights them from 5%. Value bets still lose often: at a price of 3.0, even a good one loses about two times in three.</p>

<h2 id="goals">6. Goals, both teams to score and goal timing</h2>
<p>Over/under goals and both teams to score come straight from the scoreline chances in step 2, so they use the same blend of model and bookmakers.</p>
<p>Goal timing (a goal in the first half, a goal before 30 minutes, which half has more goals) is rougher. It assumes goals arrive at the usual rate across a match: about 44.5% of goals in the first half and about 29% before the 30th minute. It does not know whether a particular team tends to start fast or finish strong.</p>

<h2 id="corners">7. Corners and cards</h2>
<div class="box warn">These are the roughest numbers on the site. Treat them as a guide, not a strong opinion.</div>
<p>For corners, the model takes each team's average corners won and conceded this season, and expects the total to be the average of what each side usually wins and what the other usually gives away. Cards work the same way, using cards received and cards their opponents usually pick up. Bad weather adds a few percent to the corners total.</p>
<p>Corners and cards bunch more than goals do (one team can win ten corners in a match), so the chances are worked out with a wider spread than goals. Things the model can't see, such as the referee or a derby atmosphere, matter a lot here. So whenever bet365 prices the line, the chance shown is half the model and half bet365's view.</p>

<h2 id="scorers">8. Goalscorers</h2>
<p>For each player the model works out a scoring rate: their share of the team's goals per game, with a cap so one hot streak can't take over. That is multiplied by the team's expected goals for this match and by how likely the player is to play, judged from how many of the last six line-ups they started in. Injured players are left out.</p>
<p>The model's numbers are then blended 50/50 with bet365's anytime and first goalscorer prices. A goalscorer value bet needs at least a 20% chance and a 10% edge for anytime, or a 10% chance and a 15% edge for first goalscorer. Own goals don't count.</p>

<h2 id="season">9. Season predictions</h2>
<p>The league tables play out every remaining fixture 10,000 times using each match's expected goals. In each simulated season every team gets a small random nudge to its attack and defence, because nobody knows exactly how good a team is and form changes over a season. Counting where each team finishes across all the simulations gives the title, top-four and relegation chances.</p>

<h2 id="record">10. How the record is kept</h2>
<ul>
<li>Every tip is saved before kick-off with the price and bookmaker at the time.</li>
<li>Results are settled automatically from official results. Corners and cards are settled from match statistics, and goalscorers from the match events.</li>
<li>Nothing is deleted or edited after the result. Wins and losses both stay on the record.</li>
<li>The record also tracks whether the price we gave beat the price at kick-off (the closing price). Beating the closing price over time is the clearest sign that tips are finding real value, not just getting lucky.</li>
</ul>
<p>The public record started in late November 2026, so it is still young. It will mean more with every week of results.</p>

<h2 id="limits">11. What the model doesn't know</h2>
<ul>
<li>Late team news, rotation before a big game, or a manager under pressure, unless it's already in the bookmakers' prices.</li>
<li>Motivation, such as a team with nothing to play for at the end of the season.</li>
<li>Referees, pitch conditions and other match-day details.</li>
</ul>
<p>Even a 70% chance loses three times in ten. The tips are estimates to help you think, not promises.</p>

<h2 id="data">12. Where the data comes from</h2>
<ul>
<li>football-data.org: fixtures, results, tables and top scorers</li>
<li>Fantasy Premier League: Premier League team news and xG</li>
<li>Shots data for xG in the other leagues</li>
<li>ClubElo: long-run team ratings</li>
<li>The Odds API: UK bookmaker prices</li>
<li>OddsPapi: bet365 and DraftKings prices</li>
<li>Open-Meteo: kick-off weather</li>
<li>Football-Data.co.uk and ESPN: corners, cards and goal events for settling results</li>
</ul>
<p><a class="cta" href="/">See today's tips</a></p>
`;

// ---------------- About ----------------
const ABOUT = `
<h1>About Tipsy</h1>
<p class="lede">Tipsy is a free, independent football tips site. It works out tips from the data, shows where to find the best price, and keeps a public record of every result.</p>

<h2>What you get</h2>
<ul>
<li>Tips for the Premier League, La Liga, Serie A, Bundesliga, Ligue 1 and the Champions League.</li>
<li>A chance for every bet, from the match result to goals, both teams to score, corners, cards and goalscorers.</li>
<li>The best price found for each bet and the bookmaker offering it.</li>
<li>Value bets, where the price looks bigger than the chance deserves.</li>
<li>An accumulator builder that shows the combined price and your potential return.</li>
<li>A record of every tip, win or lose.</li>
</ul>

<h2>What Tipsy isn't</h2>
<p>Tipsy doesn't take bets, hold money or sell tips. It isn't a bookmaker and it isn't linked to one. The tips are model estimates, and no tip is a sure thing. See <a href="/how-it-works/">how it works</a> for exactly how they're calculated.</p>

<h2>Updates</h2>
<p>The site updates itself several times a day as prices, team news and results come in. The daily tips are also posted on X at <a href="https://x.com/tipsy__tips" rel="noopener">@tipsy__tips</a> and on Instagram at <a href="https://instagram.com/tipsy____tips" rel="noopener">@tipsy____tips</a>. Posts there are made automatically from the same data.</p>

<h2>Contact</h2>
<p>For questions, corrections or feedback, send a message to <a href="https://x.com/tipsy__tips" rel="noopener">@tipsy__tips on X</a> or <a href="https://instagram.com/tipsy____tips" rel="noopener">@tipsy____tips on Instagram</a>.</p>

<h2>Gambling responsibly</h2>
<p>Tipsy is for adults (18+, or 21+ where that's the law). If betting stops being fun, there's free, confidential help on our <a href="/responsible-gambling/">safer gambling page</a>.</p>
`;

// ---------------- Responsible gambling ----------------
const RG = `
<h1>Safer gambling</h1>
<p class="lede">Betting should only ever be something you do for fun, with money you can afford to lose. If it stops feeling that way, help is free and confidential.</p>

<h2>Keep it under control</h2>
<ul>
<li>Set a budget before you bet, and stick to it.</li>
<li>Never chase losses. A bigger bet to win it back usually makes things worse.</li>
<li>Don't bet when you're drunk, upset or stressed.</li>
<li>Use the deposit limits, time-outs and reality checks that bookmakers offer.</li>
<li>Remember that every tip, ours included, can lose.</li>
</ul>

<h2>Signs it might be a problem</h2>
<ul>
<li>Spending more money or time on betting than you meant to.</li>
<li>Borrowing money, or using money meant for bills, to bet.</li>
<li>Hiding your betting from people close to you.</li>
<li>Feeling anxious or irritable when you're not betting.</li>
<li>Betting to escape problems or a low mood.</li>
</ul>
<p>If any of these sound familiar, talking to someone helps.</p>

<h2>Where to get help</h2>
<h3>UK</h3>
<ul>
<li><strong>National Gambling Helpline</strong> (run by GamCare): 0808 8020 133, free, 24 hours a day. <a href="https://www.gamcare.org.uk" rel="noopener">gamcare.org.uk</a></li>
<li><a href="https://www.begambleaware.org" rel="noopener">BeGambleAware.org</a>: advice, tools and treatment.</li>
<li><a href="https://www.gamstop.co.uk" rel="noopener">GAMSTOP</a>: block yourself from all UK-licensed betting websites and apps at once.</li>
</ul>
<h3>Spain</h3>
<ul>
<li><strong>FEJAR</strong> (Federación Española de Jugadores de Azar Rehabilitados): 900 200 225, free and confidential. <a href="https://fejar.org" rel="noopener">fejar.org</a></li>
<li><strong>RGIAJ self-exclusion register</strong>: the Spanish government's register that blocks you from all licensed gambling in Spain, online and in person. You sign up with the Dirección General de Ordenación del Juego (DGOJ) at ordenacionjuego.es.</li>
</ul>
<h3>United States</h3>
<ul>
<li><strong>1-800-GAMBLER</strong>: free, confidential help, 24 hours a day.</li>
<li>Sports betting is 21+ and only legal in some states.</li>
</ul>

<h2>Blocking tools</h2>
<p>Apps such as Gamban block gambling websites and apps on your phone and computer. Most banks also let you block payments to betting companies from their app.</p>

<h2>Our approach</h2>
<p>Tipsy is for adults only. We show chances honestly, including how often tips lose, and we keep every result on our public record. We never say a bet is guaranteed.</p>
`;

// ---------------- Today's tips (static, from data/history.json) ----------------
const hist = JSON.parse(fs.readFileSync("data/history.json", "utf8")).entries;
const label = (k, h, a) => ({
  "1": `${h} to win`, "2": `${a} to win`, "X": "Draw", "1X": `${h} or draw`, "X2": `${a} or draw`, "12": "Either team to win (no draw)",
  "O25": "Over 2.5 goals", "U25": "Under 2.5 goals", "O15": "Over 1.5 goals", "U15": "Under 1.5 goals", "O35": "Over 3.5 goals", "U35": "Under 3.5 goals",
  "BY": "Both teams to score", "BN": "Both teams not to score",
})[k] || (/^(C|K)(O|U)(\d+\.5)$/.test(k) ? `${k[1] === "O" ? "Over" : "Under"} ${k.slice(2)} ${k[0] === "C" ? "corners" : "cards"}` : k);
const grade = p => p >= .6 ? "Strong" : p >= .5 ? "Good" : p >= .4 ? "Lean" : "Avoid";
const pct = p => Math.round(p * 100) + "%";
const tz = { timeZone: "Europe/London" };
const dayName = d => new Date(d).toLocaleDateString("en-GB", { ...tz, weekday: "long", day: "numeric", month: "long" });
const time = d => new Date(d).toLocaleTimeString("en-GB", { ...tz, hour: "2-digit", minute: "2-digit" });
const price = x => x && x.b ? `${x.b.toFixed(2)} (${esc(String(x.k).replace(/ \(UK\)$/, ""))})` : "–";

// ---------------- shared: tip of the day, today's acca, the record ----------------
const tipsData = JSON.parse(fs.readFileSync("data/tips.json", "utf8"));
let xState = { posts: [] }; try { xState = JSON.parse(fs.readFileSync("data/x-posted.json", "utf8")); } catch {}
const TODAY = ukDay(NOW);
// once the Tip of the day has been posted, keep showing that one (prices can shift later in the day)
let flag = null;
const postedTotd = xState.posts.find(p => p.type === "totd" && p.day === TODAY && p.meta?.id);
if (postedTotd) { const e = hist.find(x => x.id === postedTotd.meta.id); if (e) flag = { e, key: postedTotd.meta.key, p: null, b: postedTotd.meta.b, what: postedTotd.meta.what, kind: postedTotd.meta.kind, why: null }; }
const fresh = pickFlagship(hist, tipsData, NOW.getTime());
if (flag && fresh && fresh.e.id === flag.e.id && fresh.key === flag.key) flag = { ...fresh, b: flag.b };
else if (!flag) flag = fresh;
const todays = hist.filter(e => e.tip && ukDay(e.date) === TODAY).sort((a, b) => b.tip.p - a.tip.p).slice(0, 4).sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
const settled = hist.filter(e => e.res && e.tip);
const mBets = settled.map(e => ({ b: e.tip.b, won: TM.settleRes(e.tip.key, e.res) })).filter(x => x.won != null);
const vBets = settled.flatMap(e => (e.value || []).map(v => ({ b: v.b, won: TM.settleRes(v.key, e.res) }))).filter(x => x.won != null);
const REC = { m: levelPL(mBets), mAll: mBets.length, mWon: mBets.filter(x => x.won).length, v: levelPL(vBets) };
const recLine = `Match tips: ${REC.mWon} won of ${REC.mAll} (${money(REC.m.pl)} to £10 stakes) · Value bets: ${REC.v.w} of ${REC.v.n} (${money(REC.v.pl)})`;

// ---------------- share card (1200x630): rendered to PNG by the workflow with headless Chrome ----------------
const cardHTML = () => `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
<style>@font-face{font-family:Brico;src:url(../assets/BricolageGrotesque.ttf)}*{margin:0;padding:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;background:#0c1210;color:#e9f2ee;font-family:Inter,"DejaVu Sans",sans-serif;position:relative}
.pitch{position:absolute;inset:0;background:repeating-linear-gradient(90deg,#123020 0 100px,#10291c 100px 200px);opacity:.6}
.w{position:relative;display:grid;grid-template-columns:1.05fr 1fr;gap:34px;padding:40px 52px 0}
.top{position:relative;display:flex;justify-content:space-between;align-items:center;padding:34px 52px 0}
.word{font-family:Brico;font-weight:800;font-size:54px;letter-spacing:-2px;color:#fbfbf7}.date{font-size:24px;color:#8aa39a}
.lab{font-size:20px;font-weight:600;color:#3ddc97;margin-bottom:10px}
.flag{background:rgba(12,18,16,.85);border:2px solid #2b8a50;border-radius:20px;padding:22px 26px}
.flag .m{font-size:21px;color:#8aa39a}.flag .t{font-size:38px;font-weight:700;line-height:1.1;margin:8px 0 12px;color:#fff}
.flag .o{font-size:24px;color:#e9f2ee}.flag .o b{color:#3ddc97;font-size:30px}
.legs{background:rgba(12,18,16,.85);border:2px solid #253530;border-radius:20px;padding:14px 24px}
.leg{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid #1e2b26;font-size:20px}.leg:last-child{border:0}
.leg span{color:#8aa39a;font-size:16px;display:block}.leg b{color:#3ddc97;white-space:nowrap}
.bot{position:absolute;left:52px;right:52px;bottom:30px;display:flex;justify-content:space-between;align-items:flex-end;font-size:17px;color:#8aa39a;gap:20px}
.bot .site{font-size:26px;font-weight:700;color:#fff;white-space:nowrap}</style></head><body><div class="pitch"></div>
<div class="top"><div class="word">tipsy</div><div class="date">${esc(dayName(NOW))}</div></div>
<div class="w"><div><div class="lab">⭐ Tip of the day</div>${flag ? `<div class="flag"><div class="m">${esc(flag.e.h)} v ${esc(flag.e.a)} · ${time(flag.e.date)}</div>
<div class="t">${esc(flag.what)}</div><div class="o">${flag.b ? `<b>${flag.b.toFixed(2)}</b> with ${esc(String(flag.k || "").replace(/ \(UK\)$/, ""))}` : ""}${flag.p ? ` · Tipsy ${pct(flag.p)}` : ""}</div></div>` : `<div class="flag"><div class="t">No games today</div></div>`}</div>
<div><div class="lab">Today's top tips</div><div class="legs">${todays.length ? todays.map(e => `<div class="leg"><div>${esc(label(e.tip.key, e.h, e.a))}<span>${esc(e.h)} v ${esc(e.a)} · ${time(e.date)}</span></div><b>${e.tip.b ? e.tip.b.toFixed(2) : pct(e.tip.p)}</b></div>`).join("") : `<div class="leg">Next tips with the next fixtures</div>`}</div></div></div>
<div class="bot"><div>${esc(recLine)}<br>Every tip saved before kick-off · 18+ BeGambleAware.org</div><div class="site">tipsy-tips.com</div></div></body></html>`;
const CARD = `/assets/cards/${TODAY}.png`, cardReady = fs.existsSync("." + CARD);
if (process.env.CARD_ONLY) { fs.mkdirSync(".card", { recursive: true }); fs.writeFileSync(".card/card.html", cardHTML()); console.log(`card: .card/card.html -> ${CARD}`); process.exit(0); }

// ---------------- dated archive pages: /tips/YYYY-MM-DD/ keep the tips and fill in results ----------------
// Europa/Conference League picks (other-leagues feed) fill Thursdays; only days that have arrived are published
let histOS = []; try { histOS = JSON.parse(fs.readFileSync("data/history-os.json", "utf8")).entries.filter(e => e.sport === "Soccer" && /UEFA (Europa|Conference)/.test(e.comp)); } catch {}
const archDays = [...new Set([...hist.filter(e => e.tip).map(e => ukDay(e.date)), ...histOS.map(e => ukDay(e.start))])].filter(d => d <= TODAY).sort().reverse();
const dayTitle = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
function archiveBody(d) {
  const es = hist.filter(e => e.tip && ukDay(e.date) === d).sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  const rows = es.map(e => { const r = e.res ? TM.settleRes(e.tip.key, e.res) : null;
    return { e, r, pl: r == null || !(e.tip.b > 1) ? null : r ? (e.tip.b - 1) * 10 : -10 }; });
  const done = rows.filter(x => x.r != null), won = done.filter(x => x.r).length, pl = levelPL(done.map(x => ({ b: x.e.tip.b, won: x.r })));
  const vals = es.flatMap(e => (e.value || []).map(v => ({ e, v, r: e.res ? TM.settleRes(v.key, e.res) : null })));
  const eu = histOS.filter(e => ukDay(e.start) === d).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const euDone = eu.filter(e => !e.void && e.won != null), euPL = levelPL(euDone.map(e => ({ b: e.price, won: e.won })));
  const euHTML = eu.length ? `<h2>Europa and Conference League</h2><p class="mute">Favourites from the other-leagues feed, at Pinnacle's price when tipped${euDone.length ? `. ${euDone.filter(e => e.won).length} of ${euDone.length} won, ${money(euPL.pl)} to £10 stakes` : ""}.</p>
<table><thead><tr><th>Match</th><th>Tip</th><th>Price</th><th>Result</th></tr></thead><tbody>
${eu.map(e => `<tr><td>${esc(e.h)} v ${esc(e.a)}<br><span class="mute">${esc(/Europa/.test(e.comp) ? "Europa League" : "Conference League")} · ${time(e.start)}</span></td><td>${esc(e.pick)} to win<br><span class="mute">${pct(e.p)} chance</span></td><td class="n">${e.price ? e.price.toFixed(2) : "–"}</td><td>${e.res?.score ? e.res.score.replace("-", "–") + " " : ""}${e.void ? '<span class="mute">no result found, not counted</span>' : e.won == null ? `<span class="mute">${NOW - Date.parse(e.start) > 3 * 3600e3 ? "result being checked" : "after full time"}</span>` : e.won ? '<span class="ok">✓ Won</span>' : '<span class="no">✗ Lost</span>'}</td></tr>`).join("\n")}
</tbody></table>` : "";
  const i = archDays.indexOf(d), newer = archDays[i - 1], older = archDays[i + 1];
  return `<h1>Football tips for ${esc(dayTitle(d))}</h1>
<p class="lede">Every tip Tipsy gave for ${esc(dayTitle(d))}, saved before kick-off with the best price at the time${done.length ? `. ${won} of ${done.length} won, ${money(pl.pl)} to £10 level stakes` : ""}${done.length < rows.length ? `. Results fill in after full time` : ""}.</p>
${rows.length ? `<table><thead><tr><th>Match</th><th>Tip</th><th>Price</th><th>Result</th></tr></thead><tbody>
${rows.map(({ e, r, pl }) => `<tr><td>${esc(e.h)} v ${esc(e.a)}<br><span class="mute">${esc(e.lg)} · ${time(e.date)}</span></td><td>${esc(label(e.tip.key, e.h, e.a))}<br><span class="mute">${pct(e.tip.p)} chance</span></td><td class="n">${price(e.tip)}</td><td>${e.res ? `${e.res.hg}–${e.res.ag} ` : ""}${r == null ? '<span class="mute">after full time</span>' : r ? `<span class="ok">✓ Won</span>` : `<span class="no">✗ Lost</span>`}${pl != null ? `<br><span class="mute">${money(pl)}</span>` : ""}</td></tr>`).join("\n")}
</tbody></table>` : `<p>No Premier League, La Liga, Serie A, Bundesliga, Ligue 1 or Champions League games this day.</p>`}
${euHTML}
${vals.length ? `<h2>Value bets</h2><ul>${vals.map(({ e, v, r }) => `<li>${esc(e.h)} v ${esc(e.a)}: <strong>${esc(label(v.key, e.h, e.a))}</strong> at ${price(v)}, edge ${pct(v.edge)}${r == null ? "" : r ? ' <span class="ok">✓ Won</span>' : ' <span class="no">✗ Lost</span>'}</li>`).join("")}</ul>` : ""}
<p class="mute">${newer ? `<a href="/tips/${newer}/">← ${esc(dayTitle(newer))}</a> · ` : ""}<a href="/tips/">Today's tips</a>${older ? ` · <a href="/tips/${older}/">${esc(dayTitle(older))} →</a>` : ""}</p>
<p class="mute">Profit assumes £10 on each tip at the price shown. How these are worked out: <a href="/how-it-works/">how Tipsy works</a>. The full record is on the <a href="/#record">tips page</a>.</p>`;
}

const up = hist.filter(e => !e.res && e.tip && new Date(e.date) > NOW && new Date(e.date) - NOW < 4 * 864e5)
  .sort((a, b) => new Date(a.date) - new Date(b.date));
const byDay = new Map();
for (const e of up) { const d = dayName(e.date); if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(e); }

let tipsBody = `<h1>Football tips today</h1>
<p class="lede">The next few days' tips from Tipsy's model, with the chance of each one landing and the best price we found. Updated ${esc(NOW.toLocaleString("en-GB", { ...tz, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))} UK time.</p>
<p><a class="cta" href="/">Open the full tips page</a></p>
${flag ? `<div class="box"><strong>⭐ Tip of the day:</strong> ${esc(flag.what)} (${esc(flag.e.h)} v ${esc(flag.e.a)}, ${time(flag.e.date)})${flag.b ? ` @ ${flag.b.toFixed(2)} with ${esc(String(flag.k || "").replace(/ \(UK\)$/, ""))}` : ""}${flag.p ? `. Tipsy gives it ${pct(flag.p)}` : ""}.${flag.why ? ` ${esc(flag.why)}` : ""}</div>` : ""}
<p class="mute">Record so far: ${esc(recLine)}. <a href="/#record">Full record</a>.</p>
<p class="mute">The full page has every match, every bet, value bets and the accumulator builder. Kick-off times are UK time. Prices change, so check the bookmaker before you bet.</p>`;
if (!up.length) tipsBody += `<p>No tips for the next few days yet. They appear once fixtures and prices are out.</p>`;
for (const [d, es] of byDay) {
  tipsBody += `<h2>${esc(d)}</h2><table><thead><tr><th>Match</th><th>Tip</th><th>Chance</th><th>Best price</th></tr></thead><tbody>`;
  for (const e of es) {
    tipsBody += `<tr><td>${esc(e.h)} v ${esc(e.a)}<br><span class="mute">${esc(e.lg)} · ${time(e.date)}</span></td><td>${esc(label(e.tip.key, e.h, e.a))}<br><span class="mute">${grade(e.tip.p)}</span></td><td class="n">${pct(e.tip.p)}</td><td class="n">${price(e.tip)}</td></tr>`;
  }
  tipsBody += `</tbody></table>`;
  const extra = es.flatMap(e => [e.x?.goals, e.x?.btts].filter(x => x && x.p >= .6).map(x => ({ e, x }))).sort((a, b) => b.x.p - a.x.p).slice(0, 6);
  if (extra.length) {
    tipsBody += `<h3>Goals and both teams to score</h3><ul>` + extra.map(({ e, x }) => `<li>${esc(e.h)} v ${esc(e.a)}: <strong>${esc(label(x.key))}</strong>, ${pct(x.p)}${x.b ? `, best price ${price(x)}` : ""}</li>`).join("") + `</ul>`;
  }
  const val = es.flatMap(e => (e.value || []).filter(v => v.edge >= .05).map(v => ({ e, v }))).sort((a, b) => b.v.edge - a.v.edge).slice(0, 5);
  if (val.length) {
    tipsBody += `<h3>Value bets</h3><ul>` + val.map(({ e, v }) => `<li>${esc(e.h)} v ${esc(e.a)}: <strong>${esc(label(v.key, e.h, e.a))}</strong> at ${price(v)}, edge ${pct(v.edge)}</li>`).join("") + `</ul>`;
  }
}
// last 7 days of match tips, settled
const past = hist.filter(e => e.res && e.tip && NOW - new Date(e.date) < 7 * 864e5 && new Date(e.date) < NOW)
  .map(e => ({ e, r: TM.settleRes(e.tip.key, e.res) })).filter(x => x.r != null).sort((a, b) => new Date(b.e.date) - new Date(a.e.date));
if (past.length) {
  const w = past.filter(x => x.r).length;
  tipsBody += `<h2>Last 7 days</h2><p>${w} of ${past.length} match tips won (${pct(w / past.length)}). Every result is on the <a href="/#record">full record</a>.</p><table><thead><tr><th>Match</th><th>Tip</th><th>Score</th><th>Result</th></tr></thead><tbody>`;
  for (const { e, r } of past.slice(0, 40)) tipsBody += `<tr><td>${esc(e.h)} v ${esc(e.a)}<br><span class="mute">${esc(e.lg)}</span></td><td>${esc(label(e.tip.key, e.h, e.a))}${e.tip.b ? ` @ ${e.tip.b.toFixed(2)}` : ""}</td><td class="n">${e.res.hg}–${e.res.ag}</td><td>${r ? '<span class="ok">✓ Won</span>' : '<span class="no">✗ Lost</span>'}</td></tr>`;
  tipsBody += `</tbody></table>`;
}
tipsBody += `<p class="mute">How these are worked out: <a href="/how-it-works/">how Tipsy works</a>.</p>`;
// archive links get added once archDays exists (below)

// ---------------- write ----------------
const today = ukDay(NOW);
const org = { "@type": "Organization", name: "Tipsy", url: SITE + "/", sameAs: ["https://x.com/tipsy__tips", "https://instagram.com/tipsy____tips"] };
const PAGES = [
  { path: "/how-it-works/", title: "How Tipsy works – the football tips model explained", desc: "How Tipsy's football tips are calculated: expected goals, xG, form, injuries and bookmaker prices, plus value bets, corners, cards, goalscorers and how the record is kept.", body: HOW, schema: { "@context": "https://schema.org", "@type": "Article", headline: "How Tipsy works out its football tips", publisher: org, dateModified: today } },
  { path: "/about/", title: "About Tipsy – free, data-driven football tips", desc: "Tipsy is a free, independent football tips site covering the Premier League, La Liga, Serie A, Bundesliga, Ligue 1 and the Champions League, with a public record of every result.", body: ABOUT, schema: { "@context": "https://schema.org", "@type": "AboutPage", mainEntity: org } },
  { path: "/responsible-gambling/", title: "Safer gambling – Tipsy", desc: "Tips for keeping betting under control, signs of a gambling problem, and where to get free, confidential help in the UK, Spain and the US.", body: RG },
  { path: "/tips/", title: `Football tips today – ${dayName(NOW)} | Tipsy`, desc: "Today's free football tips and predictions for the Premier League, Champions League and Europe's top leagues, with chances, best prices and last week's results.", image: cardReady ? CARD : undefined,
    body: tipsBody + `<h2>Tips by day</h2><p>Every day's tips stay up with their results.</p><ul>${archDays.slice(0, 60).map(d => `<li><a href="/tips/${d}/">${esc(dayTitle(d))}</a></li>`).join("")}</ul>` },
  ...archDays.map(d => ({ path: `/tips/${d}/`, title: `Football tips ${dayTitle(d)} – tips and results | Tipsy`, desc: `Tipsy's football tips for ${dayTitle(d)}: every match tip with its chance, best price and result, saved before kick-off.`, body: archiveBody(d), image: fs.existsSync(`./assets/cards/${d}.png`) ? `/assets/cards/${d}.png` : undefined })),
];
const NF = `
<h1>That page isn't here</h1>
<p class="lede">The link may be old, or the address may have a typo. Today's tips are a tap away.</p>
<p><a class="cta" href="/">Go to today's tips</a></p>
<ul>
<li><a href="/tips/">Today's tips in brief</a></li>
<li><a href="/how-it-works/">How Tipsy works</a></li>
<li><a href="/#record">Our record</a></li>
</ul>`;
fs.writeFileSync("404.html", page({ path: "/404.html", title: "Page not found – Tipsy", desc: "This page isn't here. Head to today's football tips on Tipsy.", body: NF }).replace('<link rel="canonical" href="https://tipsy-tips.com/404.html">', '<meta name="robots" content="noindex">'));
for (const p of PAGES) {
  const dir = "." + p.path; fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(dir + "index.html", page(p));
}

// take down day pages that shouldn't exist yet (future days) or any more
for (const d of fs.readdirSync("tips")) if (/^\d{4}-\d\d-\d\d$/.test(d) && !archDays.includes(d)) fs.rmSync(`tips/${d}`, { recursive: true, force: true });

// sitemap: lastmod only moves when a page's text actually changes (the tips page changes most runs)
const old = fs.existsSync("sitemap.xml") ? fs.readFileSync("sitemap.xml", "utf8") : "";
const oldMod = u => (old.match(new RegExp(`<loc>${u.replace(/[.?/]/g, "\\$&")}</loc><lastmod>([^<]+)`)) || [])[1];
const urls = [["/", "daily"], ["/tips/", "daily"], ["/how-it-works/", "monthly"], ["/about/", "yearly"], ["/responsible-gambling/", "yearly"], ...archDays.map(d => [`/tips/${d}/`, d >= ukDay(NOW.getTime() - 3 * 864e5) ? "daily" : "monthly"])];
const mod = path => { const d = (path.match(/^\/tips\/(\d{4}-\d\d-\d\d)\/$/) || [])[1];
  if (d) return d >= ukDay(NOW.getTime() - 3 * 864e5) ? today : (oldMod(SITE + path) || d);   // recent days still fill in results
  return path === "/" || path === "/tips/" ? today : (oldMod(SITE + path) || today); };
fs.writeFileSync("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([p, f]) => `<url><loc>${SITE + p}</loc><lastmod>${mod(p)}</lastmod><changefreq>${f}</changefreq></url>`).join("\n")}
</urlset>
`);
// homepage: put today's top tips into the served HTML so crawlers (and no-JS visitors) see them; the app replaces them on load
if (fs.existsSync("index.html")) {
  const ix = fs.readFileSync("index.html", "utf8"), A = "<!--SSR:picks-->", B = "<!--/SSR:picks-->";
  if (ix.includes(A) && ix.includes(B)) {
    const next = hist.filter(e => !e.res && e.tip && Date.parse(e.date) > NOW).sort((a, b) => Date.parse(a.date) - Date.parse(b.date)).slice(0, 12);
    const html = next.length ? next.map(e => `<div class="pick"><span class="rank kt">${time(e.date)}</span><div class="what"><b>${esc(label(e.tip.key, e.h, e.a))}</b><small>${esc(e.h)} v ${esc(e.a)} · ${esc(e.lg)} · ${esc(dayName(e.date))}</small></div><span class="pright"><span class="pct">${pct(e.tip.p)}</span>${e.tip.b ? `<small>${e.tip.b.toFixed(2)} ${esc(String(e.tip.k).replace(/ \(UK\)$/, ""))}</small>` : ""}</span></div>`).join("") + `<p class="mute"><a href="/tips/">Today's tips in brief</a> · <a href="/#record">Full record</a></p>` : "";
    fs.writeFileSync("index.html", ix.slice(0, ix.indexOf(A) + A.length) + html + ix.slice(ix.indexOf(B)));
  }
}
fs.writeFileSync("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`pages: ${PAGES.length} written, ${up.length} upcoming tips, ${past.length} settled in the last 7 days`);
