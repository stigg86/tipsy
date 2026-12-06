const g = async u => { const r = await fetch(u); return r.json().catch(() => null); };
for (const lg of ["eng.1", "uefa.champions"]) {
  const sb = await g(`https://site.api.espn.com/apis/site/v2/sports/soccer/${lg}/scoreboard?dates=${lg === "eng.1" ? "20261206" : "20261126"}`);
  const e = sb?.events?.find(x => x.status?.type?.completed);
  console.log("SB", lg, sb?.events?.length, e?.name, e?.id, JSON.stringify(e?.competitions?.[0]?.competitors?.map(c => [c.homeAway, c.team?.displayName, c.team?.shortDisplayName, c.score])));
  if (!e) continue;
  const s = await g(`https://site.api.espn.com/apis/site/v2/sports/soccer/${lg}/summary?event=${e.id}`);
  console.log("KEY", JSON.stringify((s?.keyEvents || []).filter(k => k.scoringPlay || /goal/i.test(k.type?.text || "")).map(k => [k.clock?.displayValue, k.type?.text, k.ownGoal, k.penaltyKick, k.participants?.map(p => p.athlete?.displayName), k.team?.displayName])));
  console.log("STATS", JSON.stringify(s?.boxscore?.teams?.map(t => [t.team?.displayName, (t.statistics || []).filter(x => /corner|yellow|red/i.test(x.name)).map(x => [x.name, x.displayValue])])));
}
