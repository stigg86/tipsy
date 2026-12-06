const K = process.env.ODDSPAPI_KEY, g = async (p, q) => { const r = await fetch(`https://api.oddspapi.io/v4/${p}?${new URLSearchParams({ ...q, apiKey: K })}`); return { s: r.status, j: await r.json().catch(() => null) }; };
let r = await g("bookmakers", {});
const L = Array.isArray(r.j) ? r.j : Object.values(r.j || {});
console.log("BOOKS", r.s, L.length, JSON.stringify(L.filter(b => /draft|fanduel|mgm|caesar|espn|fanatics|bet ?rivers|hard ?rock|pointsbet|bet365/i.test(JSON.stringify(b))).map(b => [b.slug || b.bookmaker || b.id, b.name || b.bookmakerName, b.country || b.region])).slice(0, 1500));
for (const bk of ["draftkings", "fanduel"]) {
  r = await g("odds-by-tournaments", { tournamentIds: "17,8", bookmaker: bk, oddsFormat: "decimal" });
  const fx = Array.isArray(r.j) ? r.j : [];
  const mk = fx.map(f => Object.keys(f.bookmakerOdds?.[bk]?.markets || {}));
  const has = id => mk.filter(m => m.includes(String(id))).length;
  const f0 = fx.find(f => f.bookmakerOdds?.[bk]?.markets?.["101"]);
  console.log("ODDS", bk, r.s, "fixtures", fx.length, "with 1x2", has(101), "ou2.5", has(1010), "btts", has(104), "dc", has(101902), "sample", JSON.stringify(f0?.bookmakerOdds?.[bk]?.markets?.["101"]?.outcomes || r.j).slice(0, 300));
}
