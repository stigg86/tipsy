const BB = { Authorization: `Bearer ${process.env.BIGBALLS_KEY}` };
const g = async p => { const r = await fetch("https://api.bigballsdata.com" + p, { headers: BB }); const j = await r.json().catch(() => null); return { s: r.status, j }; };
for (const lg of ["epl", "laliga", "ucl"]) { const r = await g(`/v1/matches?sport=football&league=${lg}&status=finished&limit=2`); console.log("RES", lg, r.s, r.s === 200 ? (r.j?.data || []).map(m => m.home?.name + " v " + m.away?.name).join(" | ") : r.j?.error?.message); }
const r = await g("/v1/matches?sport=basketball&limit=1"); console.log("RES basketball", r.s);
