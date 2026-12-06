// temporary: checks what player/goalscorer data our sources have (no secrets printed)
const j = async (u, h = {}) => { try { const r = await fetch(u, { headers: h }); const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch {} return { s: r.status, d, t: t.slice(0, 300) }; } catch (e) { return { s: 0, t: String(e) }; } };
const show = (k, v) => console.log(`\n### ${k}\n` + (typeof v === "string" ? v : JSON.stringify(v, null, 1)).slice(0, 2500));
const FD = { "X-Auth-Token": process.env.FOOTBALL_DATA_KEY };
// 1. football-data.org: top scorers + goals inside a finished match
let r = await j("https://api.football-data.org/v4/competitions/PL/scorers?limit=5", FD);
show("FD scorers", { s: r.s, sample: r.d?.scorers?.slice(0, 2), t: r.d ? undefined : r.t });
r = await j("https://api.football-data.org/v4/matches/560677", FD);
show("FD match goals", { s: r.s, keys: r.d && Object.keys(r.d), goals: r.d?.goals?.slice(0, 3), lineup: r.d?.homeTeam?.lineup?.length });
// 2. Big Balls: endpoint list + a finished match's details
const BB = { Authorization: `Bearer ${process.env.BIGBALLS_KEY}` };
for (const u of ["https://api.bigballsdata.com/openapi.json", "https://api.bigballsdata.com/v1/openapi.json", "https://api.bigballsdata.com/docs/openapi.json"]) {
  r = await j(u, BB); if (r.s === 200 && r.d?.paths) { show("BB paths", Object.keys(r.d.paths).filter(p => /player|event|goal|scor|incident|timeline|stat/i.test(p))); break; } else show("BB spec " + u, r.s);
}
r = await j("https://api.bigballsdata.com/v1/matches?sport=football&league=epl&status=finished&limit=1", BB);
const m = r.d?.data?.[0] || r.d?.matches?.[0] || (Array.isArray(r.d) ? r.d[0] : null);
show("BB match", { s: r.s, id: m?.id, keys: m && Object.keys(m) });
if (m?.id) for (const p of [`/v1/matches/${m.id}?sport=football`, `/v1/matches/${m.id}/events?sport=football`, `/v1/matches/${m.id}/incidents?sport=football`, `/v1/matches/${m.id}/timeline?sport=football`, `/v1/stored/matches/${m.id}/lineups`, `/v1/matches/${m.id}/players?sport=football`, `/v1/matches/${m.id}/statistics?sport=football`]) {
  r = await j("https://api.bigballsdata.com" + p, BB); show("BB " + p, { s: r.s, body: r.d ? JSON.stringify(r.d).slice(0, 700) : r.t });
}
for (const p of ["/v1/players?sport=football&league=epl&limit=2", "/v1/players/stats?sport=football&league=epl&limit=2", "/v1/leagues/epl/scorers?sport=football", "/v1/topscorers?sport=football&league=epl"]) {
  r = await j("https://api.bigballsdata.com" + p, BB); show("BB " + p, { s: r.s, body: r.d ? JSON.stringify(r.d).slice(0, 500) : r.t });
}
// 3. OddsPapi bet365 (1 request): which markets carry player prices?
r = await j(`https://api.oddspapi.io/v4/odds-by-tournaments?tournamentIds=17&bookmaker=bet365&oddsFormat=decimal&apiKey=${process.env.ODDSPAPI_KEY}`);
const fx = Array.isArray(r.d) ? r.d : [];
const pm = {};
for (const f of fx) for (const [mid, mk] of Object.entries(f.bookmakerOdds?.bet365?.markets || {}))
  for (const [oid, o] of Object.entries(mk.outcomes || {})) { const pl = Object.keys(o.players || {}).filter(k => k !== "0"); if (pl.length) { pm[mid] ??= { outcomes: new Set(), players: 0, fixtures: new Set(), ex: null }; pm[mid].outcomes.add(oid); pm[mid].players += pl.length; pm[mid].fixtures.add(f.fixtureId); pm[mid].ex ??= o.players[pl[0]]; } }
show("OddsPapi bet365 PL", { s: r.s, fixtures: fx.length, marketsPerFixture: fx[0] && Object.keys(fx[0].bookmakerOdds?.bet365?.markets || {}).length,
  playerMarkets: Object.fromEntries(Object.entries(pm).map(([k, v]) => [k, { outcomes: [...v.outcomes], players: v.players, fixtures: v.fixtures.size, ex: v.ex }])) });
// 4. The Odds API: free events list, then 1 event's anytime goalscorer odds (costs ~1 credit)
r = await j(`https://api.the-odds-api.com/v4/sports/soccer_epl/events?apiKey=${process.env.ODDS_API_KEY}`);
const ev = Array.isArray(r.d) ? r.d[0] : null;
if (ev) { r = await j(`https://api.the-odds-api.com/v4/sports/soccer_epl/events/${ev.id}/odds?apiKey=${process.env.ODDS_API_KEY}&regions=uk&markets=player_goal_scorer_anytime,player_first_goal_scorer&oddsFormat=decimal`);
  show("OddsAPI player props", { s: r.s, books: r.d?.bookmakers?.length, sample: r.d?.bookmakers?.[0] && { k: r.d.bookmakers[0].key, mk: r.d.bookmakers[0].markets?.map(x => [x.key, x.outcomes?.length, x.outcomes?.[0]]) }, t: r.d ? undefined : r.t }); }
// 5. ESPN: goal scorers in a finished game (to settle)
r = await j("https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard?dates=20261205");
const e = r.d?.events?.find(x => x.status?.type?.completed);
if (e) { r = await j(`https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/summary?event=${e.id}`);
  show("ESPN goals " + e.name, { s: r.s, goals: (r.d?.keyEvents || []).filter(k => k.scoringPlay).map(k => [k.clock?.displayValue, k.participants?.map(p => p.athlete?.displayName), k.type?.text]), rosters: r.d?.rosters?.[0]?.roster?.length }); }
