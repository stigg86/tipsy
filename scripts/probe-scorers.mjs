// temporary probe, part 2
const j = async (u, h = {}) => { try { const r = await fetch(u, { headers: h }); const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch {} return { s: r.status, d, t: t.slice(0, 300) }; } catch (e) { return { s: 0, t: String(e) }; } };
const show = (k, v) => console.log(`\n### ${k}\n` + (typeof v === "string" ? v : JSON.stringify(v)).slice(0, 1800));
const BB = { Authorization: `Bearer ${process.env.BIGBALLS_KEY}` };
const H = "a8c8d66b-8fb3-4231-b747-21c5205c7485"; // Haaland (from match events)
for (const p of [`/v1/players/${H}/stats?sport=football`, `/v1/players/${H}/gamelog?sport=football`, `/v1/players/${H}/game-log?sport=football`, `/v1/players/${H}/shots?sport=football`, `/v1/players/${H}/season-projection?sport=football`, `/v1/players/${H}/rolling-stats?sport=football`,
  `/v1/live-stats/football/cc921a47-9a9c-49a0-a581-dae84c740297/players`, `/v1/leagues/epl/top-scorers?sport=football`, `/v1/odds/player-props/coverage?sport=football`]) {
  const r = await j("https://api.bigballsdata.com" + p, BB); show("BB " + p, { s: r.s, body: r.d ? JSON.stringify(r.d).slice(0, 1500) : r.t });
}
// OddsPapi: names of the player markets (1 request)
const r = await j(`https://api.oddspapi.io/v4/markets?sportId=10&apiKey=${process.env.ODDSPAPI_KEY}`);
const L = Array.isArray(r.d) ? r.d : Object.values(r.d || {});
show("OddsPapi markets", { s: r.s, n: L.length, want: L.filter(m => [10730, 10731, 10732, 10738, 10743, 10753].includes(+m.marketId)).map(m => [m.marketId, m.marketName, m.handicap, m.outcomes?.map(o => o.outcomeName)]) , t: r.d ? undefined : r.t });
