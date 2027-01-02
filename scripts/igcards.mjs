// Daily Instagram cards (1080x1350) built from what actually went out on X, so the two always match.
// Writes the HTML to .card/ig/ and a render list; the workflow screenshots each one into cards/YYYY-MM-DD-<type>.png,
// and this script writes the caption next to it as cards/YYYY-MM-DD-<type>.txt.
//   totd     Tip of the day (once it has been posted on X)
//   tips     Today's top tips / acca (once posted)
//   receipts results for a day's Tip of the day and acca, made only when at least one of them won
//   record   Monday's weekly record (once the recap has been posted)
// Football only. Chances are labelled as model estimates; the record shows wins and losses.
import fs from "node:fs";
import "../model.js";
import { levelPL, money, ukDay } from "./flagship.mjs";
const TM = globalThis.TipsyModel;
const NOW = process.env.NOW_ISO ? new Date(process.env.NOW_ISO) : new Date();
const TODAY = ukDay(NOW), YDAY = ukDay(NOW.getTime() - 864e5);
const state = JSON.parse(fs.readFileSync("data/x-posted.json", "utf8"));
const hist = JSON.parse(fs.readFileSync("data/history.json", "utf8")).entries;
const HID = new Map(hist.map(e => [e.id, e]));
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const noFlags = s => s.replace(/[\u{1F3F4}\u{E0020}-\u{E007F}\u{1F1E6}-\u{1F1FF}]/gu, "").trim();
const time = d => new Date(d).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" });
const dayTitle = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

// honest running record (same numbers as the site)
const settled = hist.filter(e => e.res && e.tip);
const mB = settled.map(e => ({ b: e.tip.b, won: TM.settleRes(e.tip.key, e.res) })).filter(x => x.won != null);
const vB = settled.flatMap(e => (e.value || []).map(v => ({ b: v.b, won: TM.settleRes(v.key, e.res) }))).filter(x => x.won != null);
const M = levelPL(mB), V = levelPL(vB);
const totdRes = state.posts.filter(p => p.type === "totd" && p.meta?.id && HID.get(p.meta.id)?.res).map(p => TM.settleRes(p.meta.key, HID.get(p.meta.id).res)).filter(r => r != null);
const recordHTML = `<div class="rec"><b>Our record so far</b>, £10 level stakes:<br>Value bets <span class="${V.pl >= 0 ? "g" : "r"}">${money(V.pl)}</span> · Match tips <span class="${M.pl >= 0 ? "g" : "r"}">${money(M.pl)}</span> (${mB.filter(x => x.won).length} won, ${mB.filter(x => !x.won).length} lost)${totdRes.length ? ` · Tip of the day ${totdRes.filter(Boolean).length}–${totdRes.filter(r => !r).length}` : ""}</div>`;

const CSS = `@font-face{font-family:Brico;src:url(../../assets/BricolageGrotesque.ttf)}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1350px;background:#0c1210;color:#e9f2ee;font-family:Inter,"DejaVu Sans",sans-serif;position:relative;overflow:hidden}
.pitch{position:absolute;inset:0;background:repeating-linear-gradient(90deg,#123020 0 90px,#10291c 90px 180px);opacity:.55}
.lines{position:absolute;left:60px;right:60px;top:60px;bottom:60px;border:3px solid rgba(255,255,255,.07);border-radius:6px}
.wrap{position:relative;padding:92px 96px 0}
.top{display:flex;justify-content:space-between;align-items:center}
.word{font-family:Brico;font-weight:800;font-size:64px;letter-spacing:-2px;color:#fbfbf7}
.tag{font-size:25px;font-weight:600;color:#04140d;background:#3ddc97;border-radius:999px;padding:10px 22px}
.when{margin-top:46px;font-size:29px;color:#8aa39a;font-weight:500}
h1{font-family:Brico;font-weight:800;font-size:104px;line-height:.95;letter-spacing:-3px;margin-top:12px}
h1 em{font-style:normal;color:#3ddc97}
.panel{margin-top:36px;background:rgba(12,18,16,.85);border:2px solid #253530;border-radius:22px;padding:26px 30px}
.panel.hi{border-color:#2b8a50}
.match{font-size:30px;color:#e9f2ee;font-weight:600}.match span{display:block;font-size:24px;color:#8aa39a;font-weight:400;margin-top:4px}
.nums{display:flex;gap:48px;margin-top:22px}.nums div{font-size:22px;color:#8aa39a}.nums b{display:block;font-family:Brico;font-size:64px;color:#3ddc97;letter-spacing:-2px;line-height:1.05}
.why{font-size:26px;line-height:1.4;color:#e9f2ee}.why b{color:#3ddc97}
.row{display:grid;grid-template-columns:1fr auto;align-items:center;gap:16px;padding:14px 0;border-bottom:1px solid #1e2b26}.row:last-child{border:0}
.row .t{font-size:30px;font-weight:700;color:#fff}.row .s{font-size:22px;color:#8aa39a;margin-top:3px}
.row .o{display:flex;align-items:center;gap:16px;font-family:Brico;font-weight:800;font-size:36px;color:#3ddc97}
.row .sc{color:#e9f2ee}
.tick,.cross{width:50px;height:50px;border-radius:50%;display:grid;place-items:center;font-size:30px;font-weight:800;font-family:Inter,sans-serif}
.tick{background:#3ddc97;color:#04140d}.cross{background:#ff6b6b;color:#1a0505}
.acca{margin-top:26px;display:flex;justify-content:space-between;align-items:flex-end;border-top:3px solid #3ddc97;padding-top:22px}
.acca .l{font-size:26px;color:#8aa39a}.acca .l b{display:block;font-family:Brico;font-size:76px;color:#fff;letter-spacing:-2px;line-height:1}
.acca .r{text-align:right;font-size:26px;color:#8aa39a}.acca .r b{display:block;font-family:Brico;font-size:76px;color:#3ddc97;letter-spacing:-2px;line-height:1}
.note{margin-top:18px;font-size:21px;color:#8aa39a;line-height:1.4}
.rec{position:absolute;left:96px;right:96px;bottom:150px;font-size:21px;color:#8aa39a;line-height:1.5;border-top:1px solid #253530;padding-top:16px}
.rec b{color:#e9f2ee}.g{color:#3ddc97}.r{color:#ff6b6b}
.compact h1{font-size:80px;letter-spacing:-2px}.compact .when{margin-top:34px}.compact .panel{margin-top:22px;padding:16px 28px}.compact .row{padding:8px 0}.compact .row .t{font-size:26px}.compact .row .s{font-size:20px}.compact .row .o{font-size:30px}.compact .tick,.compact .cross{width:42px;height:42px;font-size:24px}.compact .acca{margin-top:18px;padding-top:14px}.compact .acca .l b,.compact .acca .r b{font-size:60px}
.foot{position:absolute;left:96px;right:96px;bottom:84px;display:flex;justify-content:space-between;font-size:24px;color:#8aa39a}.foot b{color:#e9f2ee}`;
const shell = (tag, inner, rec = true, cls = "") => `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet"><style>${CSS}</style></head>
<body class="${cls}"><div class="pitch"></div><div class="lines"></div><div class="wrap"><div class="top"><div class="word">tipsy</div><div class="tag">${tag}</div></div>${inner}</div>
${rec ? recordHTML : ""}<div class="foot"><span><b>tipsy-tips.com</b> · every tip on the record</span><span>18+ BeGambleAware.org</span></div></body></html>`;

// caption = the X text, with links pointing to the bio and a model-estimate note
const caption = (text, extra = "") => text.split("\n").filter(l => !/tipsy-tips\.com/.test(l)).join("\n").replace(/\n{3,}/g, "\n\n")
  .replace(/\n*18\+ BeGambleAware\s*$/, "") + `${extra}\n\n🔗 Full tips and the complete record: link in bio\nChances are Tipsy model estimates, not guarantees. No bet is risk-free.\n18+ BeGambleAware.org`;

const jobs = [];
fs.mkdirSync(".card/ig", { recursive: true }); fs.mkdirSync("cards", { recursive: true });
function add(name, html, text) {
  if (fs.existsSync(`cards/${name}.png`)) return;            // made already
  fs.writeFileSync(`.card/ig/${name}.html`, html); fs.writeFileSync(`cards/${name}.txt`, text.trim() + "\n");
  jobs.push(name);
}
const posted = (type, day) => state.posts.find(p => p.type === type && p.day === day && !p.meta?.manual);
// The X text lists legs in kick-off order, the saved legs may be in another order: pair them by team names, never by position.
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const pairLegs = (lines, legs) => { const left = [...legs];
  return lines.map(l => { const t = norm(l.t); let i = left.findIndex(x => x.e && t.includes(norm(x.e.h)) && t.includes(norm(x.e.a)));
    if (i < 0) i = left.findIndex(x => x.e && (t.includes(norm(x.e.h)) || t.includes(norm(x.e.a))));
    return { ...l, leg: i < 0 ? null : left.splice(i, 1)[0] }; }); };
const legLines = text => text.split("\n").filter(l => / @ \d/.test(l) && !/fold/.test(l)).map(l => { const m = noFlags(l).match(/^(.*) @ ([\d.]+)$/); return m ? { t: m[1], o: m[2] } : null; }).filter(Boolean);

// ---- Tip of the day
const td = posted("totd", TODAY);
if (td) {
  const e = HID.get(td.meta.id), t = td.text;
  const chance = (t.match(/Tipsy: (\d+)%/) || [])[1], implied = (t.match(/price says (\d+)%/) || [])[1];
  const book = (t.match(/ with ([^\n]+)\n/) || [])[1] || "", why = (t.match(/Why: ([^\n#]+)/) || [])[1] || "";
  add(`${TODAY}-totd`, shell("⭐ Tip of the day", `<div class="when">${esc(dayTitle(TODAY))}</div><h1>${esc(td.meta.what)}</h1>
<div class="panel hi"><div class="match">${esc(e?.h)} v ${esc(e?.a)}<span>${esc(e?.lg)} · kick-off ${e ? time(e.date) : ""} UK</span></div>
<div class="nums">${td.meta.b ? `<div><b>${td.meta.b.toFixed(2)}</b>best price, ${esc(book.trim())}</div>` : ""}${chance ? `<div><b>${chance}%</b>model estimate</div>` : ""}${implied ? `<div><b style="color:#e9f2ee">${implied}%</b>the price implies</div>` : ""}</div></div>
${why ? `<div class="panel"><div class="why"><b>Why:</b> ${esc(why.trim())}</div></div>` : ""}
<div class="note">The chance is Tipsy's model estimate, not a guarantee. Prices can move before kick-off.</div>`), caption(t));
}

// ---- Today's top tips (the acca post)
const tp = posted("tips", TODAY);
if (tp && !tp.meta?.os) {
  const legs = legLines(tp.text), head = noFlags(tp.text.split("\n")[0]);
  const fold = (tp.text.match(/(\d+)-fold best odds @ ([\d.]+) with ([^\n]+)/) || []);
  const rows = pairLegs(legs, (tp.meta.legs || []).map(l => ({ l, e: HID.get(l.id) }))).map(x => { const l = x, e = x.leg?.e; return `<div class="row"><div><div class="t">${esc(l.t)}</div><div class="s">${e ? `${esc(e.lg)} · ${time(e.date)} · model estimate ${Math.round(e.tip.p * 100)}%` : ""}</div></div><div class="o">${l.o}</div></div>`; }).join("");
  add(`${TODAY}-tips`, shell("Today's top tips", `<div class="when">${esc(dayTitle(TODAY))}</div><h1>${esc(head.replace(/\s*[⚽📈🎯✨]+$/u, ""))}</h1>
<div class="panel">${rows}</div>
${fold[1] ? `<div class="acca"><div class="l">${fold[1]}-fold with ${esc(fold[3])}<b>@ ${fold[2]}</b></div><div class="r">£10 would return<b>£${(10 * +fold[2]).toFixed(2)}</b></div></div>` : ""}
<div class="note">Chances are Tipsy model estimates, not guarantees. Accas lose more often than single bets.</div>`), caption(tp.text));
}

// ---- Receipts for yesterday or today, once everything has a result and at least one thing won
for (const D of [YDAY, TODAY]) {
  const pt = posted("totd", D), pa = posted("tips", D);
  const T = pt && HID.get(pt.meta.id), tR = T?.res ? TM.settleRes(pt.meta.key, T.res) : null;
  const A = pa && !pa.meta?.os ? (pa.meta.legs || []).map(l => ({ l, e: HID.get(l.id) })) : [];
  const aR = A.length && A.every(x => x.e?.res) ? A.map(x => TM.settleRes(x.l.key, x.e.res)) : null;
  if ((pt && tR == null) || (A.length && !aR)) continue;          // results not all in yet
  const tWon = tR === true, aWon = aR && aR.every(Boolean);
  if (!tWon && !aWon) continue;                                  // nothing worth showing
  const lines = pa ? legLines(pa.text) : [];
  const legRow = (x, line, r) => `<div class="row"><div><div class="t">${esc(line.t)}</div><div class="s">${esc(x.e.h)} ${x.e.res.hg}–${x.e.res.ag} ${esc(x.e.a)}</div></div><div class="o"><span>${line.o}</span><span class="${r ? "tick" : "cross"}">${r ? "✓" : "✗"}</span></div></div>`;
  const fold = pa ? (pa.text.match(/(\d+)-fold best odds @ ([\d.]+) with ([^\n]+)/) || []) : [];
  // price from the post's "N-fold @ X" line, or (single-leg days have no such line) the price saved with the post
  const accaPrice = [fold[2] && +fold[2], pa?.meta?.price].find(v => Number.isFinite(v) && v > 1) || null;
  const head = aWon ? `${A.length} from ${A.length}<em>.</em>` : `Tip of the day<br><em>landed.</em>`;
  let inner = `<div class="when">${esc(dayTitle(D))} · tipped before kick-off</div><h1>${head}</h1>`;
  if (pt) inner += `<div class="panel ${tWon ? "hi" : ""}"><div class="s" style="font-size:22px;color:#8aa39a;margin-bottom:4px">⭐ Tip of the day</div><div class="row"><div><div class="t">${esc(pt.meta.what)}</div><div class="s">${esc(T.h)} ${T.res.hg}–${T.res.ag} ${esc(T.a)}</div></div><div class="o"><span>${pt.meta.b ? pt.meta.b.toFixed(2) : ""}</span><span class="${tWon ? "tick" : "cross"}">${tWon ? "✓" : "✗"}</span></div></div></div>`;
  const paired = pairLegs(lines, A.map((x, i) => ({ ...x, r: aR[i] })));
  if (A.length && paired.some(x => !x.leg)) { console.log(`receipts ${D}: couldn't pair every leg with its match, skipped`); continue; }
  if (A.length) inner += `<div class="panel"><div class="s" style="font-size:22px;color:#8aa39a;margin-bottom:4px">Acca${fold[1] ? `: ${fold[1]}-fold @ ${fold[2]} with ${esc(fold[3])}` : ""}</div>${paired.map(x => legRow(x.leg, x, x.leg.r)).join("")}</div>`;
  if (aWon && fold[2]) inner += `<div class="acca"><div class="l">${fold[1]}-fold landed<b>@ ${fold[2]}</b></div><div class="r">£10 returned<b>£${(10 * +fold[2]).toFixed(2)}</b></div></div>`;
  const parts = [tWon ? `⭐ Tip of the day landed: ${pt.meta.what} (${T.h} ${T.res.hg}–${T.res.ag} ${T.a}) @ ${pt.meta.b?.toFixed(2)}` : pt ? `⭐ Tip of the day lost: ${pt.meta.what} (${T.h} ${T.res.hg}–${T.res.ag} ${T.a})` : null,
    aWon ? `✅ Acca landed: ${A.length}-fold${accaPrice ? ` @ ${accaPrice.toFixed(2)}, £10 returned £${(10 * accaPrice).toFixed(2)}` : ""}` : A.length ? `❌ Acca lost (${aR.filter(Boolean).length} of ${A.length} legs won)` : null].filter(Boolean);
  add(`${D}-receipts`, shell("✅ Receipts", inner, true, A.length >= 4 ? "compact" : ""), caption(`Receipts for ${dayTitle(D)} 🧾\n\n${parts.join("\n")}\n\nEvery tip was posted before kick-off, and losses stay on the record too.`));
}

// ---- Monday: weekly record
const rc = posted("recap", TODAY);
if (rc) {
  const rows = rc.text.split("\n").filter(l => /: \d+ won, \d+ lost/.test(l)).map(l => { const m = l.match(/^(\S+)\s+(.+?): (\d+) won, (\d+) lost(?:, ([−+-]£[\d.]+))?/u); return m ? `<div class="row"><div><div class="t">${m[1]} ${esc(m[2])}</div><div class="s">${m[3]} won, ${m[4]} lost</div></div><div class="o"><span class="${/^[−-]/.test(m[5] || "") ? "r" : "g"}">${m[5] || ""}</span></div></div>` : ""; }).join("");
  const span = (rc.text.match(/week, ([^\n]+)/) || [])[1] || "";
  add(`${TODAY}-record`, shell("📊 Weekly record", `<div class="when">${esc(span)}</div><h1>Last week,<br><em>wins and losses.</em></h1>
<div class="panel">${rows}</div><div class="note">Profit and loss to £10 level stakes at the price we tipped. Nothing is deleted after the result.</div>`), caption(rc.text));
}

fs.writeFileSync(".card/ig/list.txt", jobs.join("\n"));
console.log(`instagram cards to render: ${jobs.length ? jobs.join(", ") : "none"}`);
