// Tip of the day: one flagship pick, shared by the X post, the /tips/ page and the share card.
// Rule: today's biggest value bet (price 5.0 or less, Tipsy chance 30%+, edge 5%+); if there isn't one,
// the strongest match tip priced at 1.40 or more; failing that, the strongest tip.
const TZ = { timeZone: "Europe/London" };
export const ukDay = t => new Date(t).toLocaleDateString("en-CA", TZ);

export const label = (k, h, a) => ({
  "1": `${h} to win`, "2": `${a} to win`, "X": "Draw", "1X": `${h} or draw`, "X2": `${a} or draw`, "12": "Either team to win",
  "O25": "Over 2.5 goals", "U25": "Under 2.5 goals", "O15": "Over 1.5 goals", "U15": "Under 1.5 goals", "O35": "Over 3.5 goals", "U35": "Under 3.5 goals",
  "BY": "Both teams to score", "BN": "Not both teams to score",
})[k] || (/^(C|K)(O|U)(\d+\.5)$/.test(k) ? `${k[1] === "O" ? "Over" : "Under"} ${k.slice(2)} ${k[0] === "C" ? "corners" : "cards"}` : null);

export const HASHTAG = { PL: "#PremierLeague", PD: "#LaLiga", SA: "#SerieA", BL1: "#Bundesliga", FL1: "#Ligue1", CL: "#UCL" };

export function pickFlagship(hist, tips, now = Date.now()) {
  const today = ukDay(now), code = {}, teams = {};
  for (const L of tips.leagues || []) { for (const m of L.matches || []) code[m.id] = L.code; Object.assign(teams, L.teams || {}); }
  const up = hist.filter(e => !e.res && ukDay(e.date) === today && Date.parse(e.date) > now + 30 * 60e3 && code[e.id]);
  const mk = (e, kind, key, p, b, k) => ({ e, kind, key, p, b, k, code: code[e.id], what: label(key, e.h, e.a), why: why(e, key, teams) });
  const vals = up.flatMap(e => (e.value || []).map(v => ({ e, v, p: (1 + v.edge) / v.b })))
    .filter(x => label(x.v.key, x.e.h, x.e.a) && x.v.b <= 5 && x.p >= .3 && x.v.edge >= .05).sort((a, b) => b.v.edge - a.v.edge);
  if (vals.length) { const x = vals[0]; return mk(x.e, "value", x.v.key, x.p, x.v.b, x.v.k); }
  const ts = up.filter(e => e.tip && label(e.tip.key, e.h, e.a)).sort((a, b) => b.tip.p - a.tip.p);
  const t = ts.find(e => e.tip.b >= 1.4) || ts[0];
  return t ? mk(t, "tip", t.tip.key, t.tip.p, t.tip.b || null, t.tip.k || null) : null;
}

// one plain-English line on why, from the team numbers the model uses
function why(e, key, teams) {
  const H = teams[e.h], A = teams[e.a], f1 = n => n.toFixed(1);
  const form = t => { const f = (t && t.f) || ""; return { w: (f.match(/W/g) || []).length, l: (f.match(/L/g) || []).length, n: f.length }; };
  const side = key === "1" || key === "1X" ? [e.h, H, e.a, A] : key === "2" || key === "X2" ? [e.a, A, e.h, H] : null;
  if (side) {
    const [tn, T, on, O] = side, fm = form(T);
    if (key.length === 2 && fm.n) return `${tn} ${fm.l ? `have lost just ${fm.l} of their last ${fm.n}` : `are unbeaten in their last ${fm.n}`}${O?.xg ? `, and ${on} average ${f1(O.xg[0])} expected goals a game` : ""}.`;
    if (T?.xg && O?.xg) return fm.w >= 3 ? `${tn} have won ${fm.w} of their last ${fm.n} and create ${f1(T.xg[0])} expected goals a game; ${on} concede ${f1(O.xg[1])}.`
      : `${tn} create ${f1(T.xg[0])} expected goals a game and ${on} concede ${f1(O.xg[1])}.`;
  }
  if (key === "X" && H?.xg && A?.xg) return `Evenly matched on expected goals: ${e.h} ${f1(H.xg[0])} a game, ${e.a} ${f1(A.xg[0])}.`;
  if (/^[OU]\d5$/.test(key) && H?.xg && A?.xg) return `Between them these two create ${f1(H.xg[0] + A.xg[0])} expected goals a game and concede ${f1(H.xg[1] + A.xg[1])}.`;
  if ((key === "BY" || key === "BN") && H?.xg && A?.xg) return `${e.h} create ${f1(H.xg[0])} expected goals a game, ${e.a} ${f1(A.xg[0])}.`;
  return "Tipsy's model and the bookies' prices both point this way.";
}

// profit/loss to level stakes
export function levelPL(bets, stake = 10) {
  const pr = bets.filter(b => b.b > 1 && b.won != null);
  const pl = pr.reduce((t, b) => t + (b.won ? (b.b - 1) * stake : -stake), 0);
  return { n: pr.length, w: pr.filter(b => b.won).length, pl, u: pl / stake };
}
export const money = v => `${v >= 0 ? "+" : "−"}£${Math.abs(v).toFixed(2)}`;
