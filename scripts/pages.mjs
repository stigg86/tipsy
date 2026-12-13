// Static pages for people and search engines: how it works, about, responsible gambling,
// a plain "today's tips" page rebuilt from data/history.json on every run, sitemap.xml and robots.txt.
import fs from "node:fs";
import "../model.js";
const TM = globalThis.TipsyModel;
const SITE = "https://tipsy-tips.com";
const NOW = process.env.NOW_ISO ? new Date(process.env.NOW_ISO) : new Date();

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const NAV = [["/", "Tips"], ["/tips/", "Today's tips"], ["/how-it-works/", "How it works"], ["/about/", "About"], ["/responsible-gambling/", "Safer gambling"]];

function page({ path, title, desc, body, schema }) {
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
<meta property="og:image" content="${SITE}/assets/share.png">
<meta name="twitter:card" content="summary_large_image">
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
<nav aria-label="Footer">${nav(path)}<a href="https://x.com/tipsy__tips" rel="noopener">@tipsy__tips on X</a></nav>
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
<p>The site updates itself several times a day as prices, team news and results come in. The daily tips are also posted on X at <a href="https://x.com/tipsy__tips" rel="noopener">@tipsy__tips</a>. Posts there are made automatically from the same data.</p>

<h2>Contact</h2>
<p>For questions, corrections or feedback, send a message to <a href="https://x.com/tipsy__tips" rel="noopener">@tipsy__tips on X</a>.</p>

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

const up = hist.filter(e => !e.res && e.tip && new Date(e.date) > NOW && new Date(e.date) - NOW < 4 * 864e5)
  .sort((a, b) => new Date(a.date) - new Date(b.date));
const byDay = new Map();
for (const e of up) { const d = dayName(e.date); if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(e); }

let tipsBody = `<h1>Football tips today</h1>
<p class="lede">The next few days' tips from Tipsy's model, with the chance of each one landing and the best price we found. Updated ${esc(NOW.toLocaleString("en-GB", { ...tz, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))} UK time.</p>
<p><a class="cta" href="/">Open the full tips page</a></p>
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

// ---------------- write ----------------
const today = NOW.toISOString().slice(0, 10);
const org = { "@type": "Organization", name: "Tipsy", url: SITE + "/", sameAs: ["https://x.com/tipsy__tips"] };
const PAGES = [
  { path: "/how-it-works/", title: "How Tipsy works – the football tips model explained", desc: "How Tipsy's football tips are calculated: expected goals, xG, form, injuries and bookmaker prices, plus value bets, corners, cards, goalscorers and how the record is kept.", body: HOW, schema: { "@context": "https://schema.org", "@type": "Article", headline: "How Tipsy works out its football tips", publisher: org, dateModified: today } },
  { path: "/about/", title: "About Tipsy – free, data-driven football tips", desc: "Tipsy is a free, independent football tips site covering the Premier League, La Liga, Serie A, Bundesliga, Ligue 1 and the Champions League, with a public record of every result.", body: ABOUT, schema: { "@context": "https://schema.org", "@type": "AboutPage", mainEntity: org } },
  { path: "/responsible-gambling/", title: "Safer gambling – Tipsy", desc: "Tips for keeping betting under control, signs of a gambling problem, and where to get free, confidential help in the UK, Spain and the US.", body: RG },
  { path: "/tips/", title: `Football tips today – ${dayName(NOW)} | Tipsy`, desc: "Today's free football tips and predictions for the Premier League, Champions League and Europe's top leagues, with chances, best prices and last week's results.", body: tipsBody },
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

// sitemap: lastmod only moves when a page's text actually changes (the tips page changes most runs)
const old = fs.existsSync("sitemap.xml") ? fs.readFileSync("sitemap.xml", "utf8") : "";
const oldMod = u => (old.match(new RegExp(`<loc>${u.replace(/[.?/]/g, "\\$&")}</loc><lastmod>([^<]+)`)) || [])[1];
const urls = [["/", "daily"], ["/tips/", "daily"], ["/how-it-works/", "monthly"], ["/about/", "yearly"], ["/responsible-gambling/", "yearly"]];
const mod = path => path === "/" || path === "/tips/" ? today : (oldMod(SITE + path) || today);
fs.writeFileSync("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([p, f]) => `<url><loc>${SITE + p}</loc><lastmod>${mod(p)}</lastmod><changefreq>${f}</changefreq></url>`).join("\n")}
</urlset>
`);
fs.writeFileSync("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`pages: ${PAGES.length} written, ${up.length} upcoming tips, ${past.length} settled in the last 7 days`);
