const BB = { Authorization: `Bearer ${process.env.BIGBALLS_KEY}` };
const g = async p => { const r = await fetch("https://api.bigballsdata.com" + p, { headers: BB }); return { s: r.status, j: await r.json().catch(() => null) }; };
let r = await g("/v1/matches/427069ea-ca93-49d3-982f-8f2b98a86a03/statistics?sport=football");
console.log("STATS", r.s, JSON.stringify(r.j).slice(0, 1500));
r = await g("/v1/matches?sport=football&league=epl&status=finished&limit=5");
console.log("LIST", r.s, JSON.stringify((r.j?.data || []).map(m => [m.kickoff_utc, m.home?.name, m.away?.name, m.status])));
r = await g("/v1/matches?sport=football&league=epl&date=2026-12-06&limit=20");
console.log("TODAY", r.s, JSON.stringify((r.j?.data || []).map(m => [m.id, m.kickoff_utc, m.home?.name, m.status])));
const id = r.j?.data?.find(m => m.status === "finished")?.id;
if (id) { r = await g(`/v1/matches/${id}/statistics?sport=football`); console.log("TODAYSTATS", r.s, JSON.stringify(r.j).slice(0, 800)); }
