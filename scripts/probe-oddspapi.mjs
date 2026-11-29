const KEY=process.env.ODDSPAPI_KEY;
const u=new URL("https://api.oddspapi.io/v4/markets");u.searchParams.set("sportId","10");u.searchParams.set("apiKey",KEY);
const r=await fetch(u);const j=await r.json();const list=Array.isArray(j)?j:Object.values(j);
for(const m of list.filter(m=>/double chance/i.test(m.marketName||"")&&(m.period||"")==="fulltime"))console.log(JSON.stringify(m).slice(0,400));
