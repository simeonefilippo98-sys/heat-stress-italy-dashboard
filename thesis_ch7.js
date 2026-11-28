/* Revised Chapter 7 analyses (v2.1): corrections, calibration, uncertainty over time, emergence,
   distributional incidence, climate/structure decomposition, indoor-technology adaptation and ATECO5
   concentration. All values come from thesis_ch7.json (built by tools/build_thesis_extras.py) or from
   the validated microdata already loaded by web_app.js; nothing is estimated in the browser. */
(() => {
  "use strict";
  if (window.__thesisCh7) return;
  window.__thesisCh7 = true;

  const URL_DATA = "/thesis_ch7.json?v=2.1.0";
  const C = {navy:"#13233a", heat:"#f97316", heatDark:"#c2410c", red:"#b42318", teal:"#0f766e", grey:"#98a2b3", light:"#e3e7ee"};
  const CFG = {responsive:true, displaylogo:false, modeBarButtonsToRemove:["select2d","lasso2d"]};
  const PSHORT = ["P1 · 2006–2025","P2 · 2026–2050","P3 · 2051–2075","P4 · 2076–2099"];
  const el = id => document.getElementById(id);
  const f = (x,d=2) => Number(x).toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d});
  const esc = s => String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const base = (title,extra={}) => Object.assign({title:{text:title,font:{size:15}},margin:{l:70,r:20,t:56,b:60},plot_bgcolor:"#fff",paper_bgcolor:"#fff"},extra);
  let D = null;
  const rendered = new Set();

  async function data() {
    if (D) return D;
    const r = await fetch(URL_DATA, {cache:"force-cache"});
    if (!r.ok) throw new Error(`thesis_ch7.json: HTTP ${r.status}`);
    D = await r.json();
    return D;
  }
  function sharedGeo() { try { return typeof geo !== "undefined" && geo ? geo : null; } catch (_) { return null; } }

  function addTab(view, label, before) {
    if (document.querySelector(`.tab[data-view="${view}"]`)) return null;
    const nav = document.querySelector("nav.tabs"); if (!nav) return null;
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "tab"; btn.dataset.view = view; btn.textContent = label;
    nav.insertBefore(btn, nav.querySelector(`.tab[data-view="${before}"]`) || nav.querySelector('.tab[data-view="notes"]') || null);
    const section = document.createElement("section");
    section.id = view; section.className = "view hidden";
    const notes = el("notes");
    notes ? notes.parentElement.insertBefore(section, notes) : document.querySelector("main.shell")?.appendChild(section);
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach(x => x.classList.remove("active")); btn.classList.add("active");
      document.querySelectorAll(".view").forEach(x => x.classList.add("hidden")); section.classList.remove("hidden");
      requestAnimationFrame(() => { renderVisible(); window.dashboardResizeVisiblePlots?.(); });
    });
    return section;
  }

  function card(html, cls="") { return `<div class="card ${cls}">${html}</div>`; }
  function note(text) { return `<div class="interpretation-strip" role="note"><strong>Construct:</strong><span>${text}</span></div>`; }

  /* ---------- Model corrections ---------- */
  function buildCorrections(sec) {
    sec.innerHTML = `
      ${card(`<h2>Corrections to the climate input</h2><p>Before economic aggregation the thesis corrects the climate input in three steps. Each row of the table adds one correction; the last row is the central specification used everywhere else in this dashboard.</p>
        <ol><li><strong>Surface-pressure field.</strong> In the three CLMcom-CCLM chains the pressure variable was stored with reversed byte order, producing random humidity and WBGT. It is restored by byte-swapping.</li>
        <li><strong>Bias adjustment.</strong> Daily WBGT is adjusted against ERA5-Land 2018–2023 on the same grid with additive quantile delta mapping (50 quantiles, 3-month window), preserving each chain's projected change.</li>
        <li><strong>Working-hour exposure.</strong> An hourly ERA5-Land factor converts the daily construct to the eight working hours (08–12, 13–17), by work intensity and 0.5 °C WBGT bin.</li></ol>`, "prose")}
      ${card(`<div class="card-head"><h3>National value-added loss by specification</h3></div><div class="table-wrap"><table id="tc-corr-table"></table></div><p class="hint">CV = coefficient of variation of P1 worker-equivalent losses across the ten chains. ISO main specification, mean 2018–2023 economic baseline.</p>`)}
      <div class="grid2">${card(`<div id="tc-corr-trend" class="plot small"></div>`)}${card(`<div id="tc-runs" class="plot small"></div><label class="hint">Period <select id="tc-runs-period"><option value="P1">P1 · 2006–2025</option><option value="P4" selected>P4 · 2076–2099</option></select></label>`)}</div>
      <div class="grid2">${card(`<div id="tc-bias" class="plot small"></div>`)}${card(`<div id="tc-hourly" class="plot small"></div>`)}</div>
      ${card(`<p><strong>Reading.</strong> Repairing the pressure field removes most of the spurious baseline dispersion; bias adjustment raises the level, because every chain is too cool in summer, but collapses the P1 disagreement across chains (CV 0.96 → 0.08); working-hour exposure lowers the level, because the hottest hours fall partly outside the working schedule. The ratio is held constant above the hottest observed bins, which makes the working-hour estimate conservative at the upper tail.</p>`, "prose compact")}`;
    el("tc-runs-period").addEventListener("change", () => drawRuns());
  }
  function renderCorrections() {
    const rows = D.corrections;
    el("tc-corr-table").innerHTML = `<thead><tr><th>Specification</th><th>P1 (€ bn)</th><th>P4 (€ bn)</th><th>P4 (% VA)</th><th>P4 workers</th><th>P1 CV across chains</th></tr></thead><tbody>${
      rows.map((r,i)=>`<tr${i===rows.length-1?' style="font-weight:700"':''}><td>${esc(r.label)}</td><td>${f(r.va_bn[0])}</td><td>${f(r.va_bn[3])}</td><td>${f(r.va_pct[3])}</td><td>${Math.round(r.workers[3]).toLocaleString("en-US")}</td><td>${f(r.cv_p1)}</td></tr>`).join("")}</tbody>`;
    const colors = [C.grey, "#8ea3b7", C.heat, C.navy];
    Plotly.react("tc-corr-trend", rows.map((r,i)=>({type:"scatter",mode:"lines+markers",name:r.label,x:PSHORT.map(x=>x.split(" · ")[0]),y:r.va_bn,line:{color:colors[i],width:i===3?4:2,dash:i===0?"dot":"solid"},hovertemplate:"%{x}: €%{y:.2f} bn<extra>"+esc(r.label)+"</extra>"})),
      base("National VA loss by specification",{yaxis:{title:"€ billion per year"},legend:{orientation:"h",y:-0.25,font:{size:10}},margin:{l:60,r:15,t:50,b:110}}), CFG);
    drawRuns();
    Plotly.react("tc-bias",[{type:"bar",orientation:"h",x:D.bias.map(b=>b.bias_c),y:D.bias.map(b=>b.chain),marker:{color:D.bias.map(b=>b.bias_c>2?C.heatDark:C.heat)},hovertemplate:"%{y}: +%{x:.2f} °C<extra></extra>"}],
      base("Summer WBGT bias by chain (ERA5-Land − model, 2018–2023)",{xaxis:{title:"°C"},margin:{l:170,r:20,t:50,b:50}}), CFG);
    const hc=[C.red,C.heat,"#fdba74",C.teal];
    Plotly.react("tc-hourly", D.hourly_ratio.map((h,i)=>({type:"scatter",mode:"lines",name:h.label,x:h.wbgt,y:h.ratio,line:{color:hc[i],width:2.5},hovertemplate:"WBGT %{x:.1f} °C: %{y:.2f}<extra>"+esc(h.label)+"</extra>"})),
      base("Working-hour / daily-construct loss ratio by WBGT bin",{xaxis:{title:"Daily-construct WBGT (°C)"},yaxis:{title:"Ratio",rangemode:"tozero"},legend:{orientation:"h",y:-0.3,font:{size:10}},margin:{l:60,r:15,t:50,b:110}}), CFG);
  }
  function drawRuns() {
    const p = el("tc-runs-period")?.value || "P4";
    const order = ["originale_tesi","grezzo","bc_qdm","bc_qdm_orario"], label = Object.fromEntries(D.corrections.map(r=>[r.key,r.label]));
    const colors = {originale_tesi:C.grey, grezzo:"#8ea3b7", bc_qdm:C.heat, bc_qdm_orario:C.navy};
    const traces = order.map(k => { const rr = D.per_run.filter(x=>x.variant===k); return {type:"scatter",mode:"markers",name:label[k],x:rr.map(()=>label[k].split(",")[0].replace("Daily construct as distributed (v1.x)","As distributed").replace("Pressure field corrected","Pressure fixed").replace("Bias-adjusted (QDM)","QDM").replace("Bias-adjusted (QDM)","QDM")+(k==="bc_qdm"?" · daily":k==="bc_qdm_orario"?" · hours":""),),y:rr.map(x=>x[p]),text:rr.map(x=>x.chain),marker:{color:colors[k],size:9,opacity:.85},hovertemplate:"%{text}<br>%{y:,.0f} worker-equivalents<extra></extra>"}; });
    Plotly.react("tc-runs", traces, base(`Worker-equivalents lost by chain · ${p}`,{yaxis:{title:"Worker-equivalents"},showlegend:false,xaxis:{tickfont:{size:10}},margin:{l:70,r:15,t:50,b:70}}), CFG);
  }

  /* ---------- Uncertainty additions ---------- */
  function buildUncertainty() {
    const host = el("uncertainty"); if (!host || el("tc-unc")) return;
    const wrap = document.createElement("div"); wrap.id = "tc-unc";
    wrap.innerHTML = `
      ${card(`<h2>Calibration and sources of uncertainty</h2><p>The chart above shows dispersion across the ten climate chains only. The thesis also propagates the uncertainty of the damage function itself, calibrated on a 2018–2023 panel, and decomposes the variance of the national loss over time.</p>`, "prose")}
      <div class="kpis" id="tc-unc-kpis"></div>
      <div class="grid2">${card(`<div id="tc-time" class="plot small"></div>`)}${card(`<div id="tc-kappa" class="plot small"></div><label class="hint">Regressor <select id="tc-kappa-v"><option value="orario">Working hours</option><option value="costrutto">Projection construct</option></select></label>`)}</div>
      <div class="grid2">${card(`<h3>Historical panel (2018–2023, N = 6,180)</h3><div class="table-wrap"><table id="tc-panel"></table></div><p class="hint">κ̂ = β̂ / −0.01: κ = 1 reproduces the literature function. MDE = minimum detectable effect at 80% power, relative to the effect the function implies.</p>`)}${card(`<h3>Calibrated P4 value-added loss</h3><div class="table-wrap"><table id="tc-proj"></table></div><p class="hint">Posterior of κ propagated to the late-century projection (climate chain × κ). The literature prior is the main specification; weaker priors are sensitivities.</p>`)}</div>
      <div class="grid2">${card(`<div id="tc-finite" class="plot small"></div>`)}${card(`<h3>Other structural sensitivities (P4, corrected)</h3><div class="table-wrap"><table id="tc-sens"></table></div>`)}</div>`;
    host.appendChild(wrap);
    el("tc-kappa-v").addEventListener("change", drawKappa);
  }
  function renderUncertaintyExtras() {
    const proj = D.kappa.projection.find(x=>x.version==="orario"&&x.prior.startsWith("Literature"));
    const fam = D.family_weights.P4_COMMON_2076_2099;
    el("tc-unc-kpis").innerHTML = [
      ["Calibrated P4 VA loss", `€${f(proj.median_bn)} bn`, `90% interval €${f(proj.p05_bn)}–${f(proj.p95_bn)} bn`],
      ["Climate chain share of P4 variance", "12%", "vs 86% in the uncorrected construct"],
      ["Calibration + working hours", "77%", "of P4 variance (40% + 37%)"],
      ["Chain-only P4 range", "€9.27–18.99 bn", "P05–P95 across ten chains"]
    ].map(([a,b,c])=>`<div class="kpi"><span>${a}</span><strong>${b}</strong><small class="hint" style="display:block;margin-top:4px">${c}</small></div>`).join("");
    const names = Object.keys(D.variance_over_time), colors = [C.red,C.heat,C.navy,"#8ea3b7",C.grey,C.teal,"#fdba74"];
    Plotly.react("tc-time", names.map((n,i)=>({type:"bar",name:n,x:PSHORT.map(x=>x.split(" · ")[0]),y:D.variance_over_time[n].map(v=>100*v),marker:{color:colors[i]},hovertemplate:"%{x}: %{y:.1f}%<extra>"+esc(n)+"</extra>"})),
      base("Share of variance of national VA loss, by period",{barmode:"stack",yaxis:{title:"% of variance",range:[0,100]},legend:{orientation:"h",y:-0.25,font:{size:10}},margin:{l:60,r:15,t:50,b:120}}), CFG);
    drawKappa();
    el("tc-panel").innerHTML = `<thead><tr><th>Regressor</th><th>β̂ (SE)</th><th>κ̂</th><th>p (κ = 1)</th><th>p (κ = 0)</th><th>MDE / expected</th></tr></thead><tbody>${
      D.kappa.panel.map(x=>`<tr><td>${esc(x.label)}</td><td>${x.beta.toFixed(4)} (${x.se.toFixed(4)})</td><td>${f(x.kappa_hat)}</td><td>${f(x.p_iso)}</td><td>${f(x.p_zero)}</td><td>${f(x.mde_ratio,1)}×</td></tr>`).join("")}</tbody>`;
    el("tc-proj").innerHTML = `<thead><tr><th>Exposure</th><th>Prior on κ</th><th>Posterior κ (90%)</th><th>P4 median (€ bn)</th><th>90% interval</th></tr></thead><tbody>${
      D.kappa.projection.map(x=>{const k=D.kappa.posterior.find(y=>y.version===x.version&&y.prior===x.prior);return `<tr${x.version==="orario"&&x.prior.startsWith("Literature")?' style="font-weight:700"':''}><td>${x.version==="orario"?"Working hours":"Daily construct"}</td><td>${esc(x.prior)}</td><td>${f(k.mean)} (${f(k.p05)}–${f(k.p95)})</td><td>${f(x.median_bn)}</td><td>${f(x.p05_bn)}–${f(x.p95_bn)}</td></tr>`;}).join("")}</tbody>`;
    const fd = D.finite_design, keys=[["run_id","Climate chain"],["outdoor_share_scenario","Outdoor-share mapping"],["damage_model","Workability function"]];
    // Only the corrected decomposition is plotted: the thesis reports 86.4% for the uncorrected construct from a different archived run.
    Plotly.react("tc-finite", [{type:"bar",x:keys.map(z=>z[1]),y:keys.map(z=>100*(fd.bc_qdm_orario[z[0]]||0)),marker:{color:[C.navy,C.heat,C.teal]},text:keys.map(z=>f(100*(fd.bc_qdm_orario[z[0]]||0),1)+"%"),textposition:"outside",hovertemplate:"%{x}: %{y:.1f}%<extra></extra>"}],
      base("P4 finite-design variance, corrected (uncorrected: climate chain 86.4%)",{yaxis:{title:"% of sum of squares",range:[0,100]},showlegend:false}), CFG);
    el("tc-sens").innerHTML = `<thead><tr><th>Sensitivity</th><th>P4 VA loss</th></tr></thead><tbody>
      <tr><td>Main (mean 2018–2023 economy, ISO, main outdoor shares)</td><td>€13.41 bn</td></tr>
      <tr><td>Finite design, 50 chain–specification states: median (P05–P95)</td><td>€11.37 bn (7.52–18.99)</td></tr>
      <tr><td>Economic baseline 2019 / 2023 / mean 2021–2023</td><td>€12.22 / 16.26 / 14.82 bn</td></tr>
      <tr><td>Ensemble weights: equal per run / per GCM / per RCM (P4 workers)</td><td>${[fam.equal_runs,fam.equal_gcm,fam.equal_rcm].map(v=>Math.round(v).toLocaleString("en-US")).join(" / ")}</td></tr>
      <tr><td>GDP-adjusted accounting (uncorrected construct, loss share)</td><td>1.758% vs 1.753%</td></tr>
      <tr><td>CEDEFOP 2035 composition, P2 (uncorrected construct)</td><td>workers −7.6%, VA −3.9%</td></tr>
      <tr><td>Direct-sun increment +2 / +3 / +4 °C, P4 heavy-work loss (uncorrected)</td><td>5.50% / 7.45% / 9.74%</td></tr>
      </tbody>`;
  }
  function drawKappa() {
    const v = el("tc-kappa-v")?.value || "orario", c = D.kappa.curves[v];
    Plotly.react("tc-kappa", [
      {type:"scatter",mode:"lines",name:"Literature prior N(1, 0.5²)",x:c.k,y:c.prior,line:{color:C.grey,width:2,dash:"dash"}},
      {type:"scatter",mode:"lines",name:"Panel likelihood",x:c.k,y:c.likelihood,line:{color:C.heat,width:2}},
      {type:"scatter",mode:"lines",name:"Posterior",x:c.k,y:c.posterior,line:{color:C.navy,width:3.5},fill:"tozeroy",fillcolor:"rgba(19,35,58,.08)"}],
      base(`Bayesian calibration of κ · ${v==="orario"?"working hours":"projection construct"}`,{xaxis:{title:"κ (1 = literature function)",range:[0,3]},yaxis:{title:"Density",showticklabels:false},legend:{orientation:"h",y:-0.25},shapes:[{type:"line",x0:1,x1:1,y0:0,y1:1,yref:"paper",line:{color:C.grey,width:1,dash:"dot"}}]}), CFG);
  }

  /* ---------- Emergence, drivers & incidence ---------- */
  function buildEquity(sec) {
    sec.innerHTML = `
      ${card(`<h2>Timing, territorial drivers and distribution</h2><p>Three results of the revised chapter that national totals conceal: when each province's loss leaves current variability, whether high burden comes from climate or from productive structure, and who bears the loss relative to income.</p>`, "prose")}
      <div class="kpis">
        <div class="kpi"><span>Median year of emergence</span><strong>2043</strong><small class="hint" style="display:block;margin-top:4px">All 103 provinces by 2050</small></div>
        <div class="kpi"><span>First to emerge</span><strong>Ragusa · 2034</strong><small class="hint" style="display:block;margin-top:4px">Southern Sicily leads</small></div>
        <div class="kpi"><span>Concentration index, P4</span><strong>−0.15</strong><small class="hint" style="display:block;margin-top:4px">Negative in all ten chains (−0.19 to −0.11)</small></div>
        <div class="kpi"><span>Poorest quintile</span><strong>27% of loss</strong><small class="hint" style="display:block;margin-top:4px">with 19% of workers</small></div>
      </div>
      <div class="grid2">${card(`<div id="tc-emerge-map" class="plot"></div>`)}${card(`<div id="tc-emerge-rank" class="plot"></div>`)}</div>
      ${card(`<p><strong>Year of emergence.</strong> First year from which the 20-year running mean of the provincial loss share exceeds the 2006–2025 mean by more than two interannual standard deviations and stays above it; median across the ten chains, corrected specification. Bars show the P10–P90 range across chains.</p>`, "prose compact")}
      <div class="grid2">${card(`<div id="tc-inc-share" class="plot small"></div>`)}${card(`<div id="tc-inc-income" class="plot small"></div>`)}</div>
      ${card(`<p><strong>Distributional incidence.</strong> Provinces are grouped into quintiles of disposable income per capita (ISTAT BesT 2025, mean 2021–2023). The employment-weighted concentration index of late-century loss intensity against income is −0.15 (P1: −0.16): the burden is regressive. Relative to income, value-added loss per worker is 6.6% of per-capita disposable income in the poorest quintile and 2.0% in the richest.</p>`, "prose compact")}
      ${note("the climate/structure decomposition below was computed on the uncorrected daily construct, as stated in the thesis. Its levels are higher than the corrected estimates; it is shown for the relative roles of climate and productive structure, which the corrections largely preserve.")}
      <div class="grid2">${card(`<div id="tc-shap-map" class="plot"></div><label class="hint">Component <select id="tc-shap-comp"><option value="climate_pp">Climate contribution (pp)</option><option value="structure_pp">Economic-structure contribution (pp)</option></select></label>`)}${card(`<div id="tc-shap-bar" class="plot"></div>`)}</div>
      ${card(`<p><strong>Standardised decomposition.</strong> Each province's P4 value-added-loss intensity is compared with a benchmark (1.71%) that combines national work-intensity/exposure value-added shares with the equal-province mean loss rate of each group. The deviation splits exactly into a climate and an economic-structure contribution (Shapley). Lecce's excess is almost entirely climatic (2.21 of 2.29 points); Matera is more balanced (1.36 climate, 0.83 structure). This is an accounting decomposition, not a causal effect.</p>`, "prose compact")}`;
    el("tc-shap-comp").addEventListener("change", drawShapMap);
  }
  function map(id, rows, z, title, scale, cbTitle, hover) {
    const g = sharedGeo(); if (!g) return;
    Plotly.react(id, [{type:"choropleth",geojson:g,featureidkey:"properties.REF_AREA",locations:rows.map(r=>r.r),z,text:rows.map(r=>r.pn),colorscale:scale,marker:{line:{color:"#fff",width:.6}},colorbar:{title:{text:cbTitle}},hovertemplate:hover}],
      {title:{text:title,font:{size:15}},geo:{fitbounds:"locations",visible:false,projection:{type:"mercator"}},margin:{l:0,r:0,t:50,b:0},paper_bgcolor:"#fff"}, CFG);
  }
  function renderEquity() {
    const em = D.emergence;
    map("tc-emerge-map", em, em.map(r=>r.median), "Year of emergence (median across chains)", [[0,"#7f1d1d"],[.35,"#c2410c"],[.65,"#fdba74"],[1,"#fff7ed"]], "Year", "%{text}<br>Emerges: %{z:.0f}<extra></extra>");
    const s = [...em].sort((a,b)=>a.median-b.median), pick = s.slice(0,12).concat(s.slice(-8));
    Plotly.react("tc-emerge-rank",[{type:"scatter",mode:"markers",orientation:"h",x:pick.map(r=>r.median),y:pick.map(r=>r.pn),error_x:{type:"data",symmetric:false,array:pick.map(r=>r.p90-r.median),arrayminus:pick.map(r=>r.median-r.p10),color:C.grey,thickness:1.2},marker:{color:pick.map(r=>r.median<2043?C.heatDark:C.navy),size:9},hovertemplate:"%{y}: %{x:.0f}<extra></extra>"}],
      base("Earliest 12 and latest 8 provinces (P10–P90 across chains)",{xaxis:{title:"Year"},yaxis:{autorange:"reversed",tickfont:{size:10}},margin:{l:120,r:20,t:50,b:50}}), CFG);
    const q = D.incidence.quintiles, P4 = q.P4_COMMON_2076_2099, P1 = q.P1_BASELINE_2006_2025, lab = P4.map(x=>`Q${x.q}${x.q===1?" (poorest)":x.q===5?" (richest)":""}`);
    Plotly.react("tc-inc-share",[
      {type:"bar",name:"Share of workers",x:lab,y:P4.map(x=>100*x.worker_share),marker:{color:"#8ea3b7"}},
      {type:"bar",name:"Share of P4 loss",x:lab,y:P4.map(x=>100*x.loss_share),marker:{color:C.heatDark}}],
      base("Workers and late-century loss by income quintile",{barmode:"group",yaxis:{title:"%"},legend:{orientation:"h",y:-0.2}}), CFG);
    Plotly.react("tc-inc-income",[
      {type:"bar",name:"P1 · 2006–2025",x:lab,y:P1.map(x=>x.loss_income_pct),marker:{color:"#fdba74"}},
      {type:"bar",name:"P4 · 2076–2099",x:lab,y:P4.map(x=>x.loss_income_pct),marker:{color:C.red}}],
      base("VA loss per worker as % of per-capita disposable income",{barmode:"group",yaxis:{title:"% of income"},legend:{orientation:"h",y:-0.2}}), CFG);
    drawShapMap();
    const rows = [...D.shapley.rows].sort((a,b)=>(b.climate_pp+b.structure_pp)-(a.climate_pp+a.structure_pp)).slice(0,15).reverse();
    Plotly.react("tc-shap-bar",[
      {type:"bar",orientation:"h",name:"Climate",x:rows.map(r=>r.climate_pp),y:rows.map(r=>r.pn),marker:{color:C.heat},hovertemplate:"%{y}: %{x:.2f} pp<extra>Climate</extra>"},
      {type:"bar",orientation:"h",name:"Economic structure",x:rows.map(r=>r.structure_pp),y:rows.map(r=>r.pn),marker:{color:C.navy},hovertemplate:"%{y}: %{x:.2f} pp<extra>Structure</extra>"}],
      base("15 provinces with the largest excess over the 1.71% benchmark",{barmode:"relative",xaxis:{title:"Percentage points"},legend:{orientation:"h",y:-0.15},margin:{l:110,r:20,t:50,b:70}}), CFG);
  }
  function drawShapMap() {
    const k = el("tc-shap-comp")?.value || "climate_pp", rows = D.shapley.rows, v = rows.map(r=>r[k]), m = Math.max(...v.map(Math.abs));
    map("tc-shap-map", rows, v, k==="climate_pp"?"Climate contribution to P4 intensity gap":"Economic-structure contribution to P4 intensity gap",
      [[0,"#1d4ed8"],[.5,"#f8fafc"],[1,"#b42318"]], "pp", "%{text}<br>%{z:.2f} pp<extra></extra>");
    Plotly.restyle("tc-shap-map",{zmin:[-m],zmax:[m],zauto:[false]});
  }

  /* ---------- Adaptation: indoor technologies on the corrected estimate ---------- */
  function buildAdaptation() {
    const host = el("adapt"); if (!host || el("tc-tech")) return;
    const wrap = document.createElement("div"); wrap.id = "tc-tech";
    wrap.innerHTML = `${card(`<h2>Indoor heat-mitigating technologies on the corrected estimate</h2><p>A complementary scenario in the revised chapter anchors indoor technological adaptation to firm-level evidence for Italy (Caggese et al., 2025): heat-mitigating technologies reduce heat damages by 20–30%. Under working-hour exposure only ${Math.round(100*D.adaptation_technology.indoor_share)}% of the P4 loss arises indoors, so the reduction is small relative to the uncertainty of the estimate. In the adaptation module above, combined adaptation offsets 38.8% of the P1–P4 increase at 50% uptake and 57.0% at 75% (provincial ranges 28.5–51.4% and 42.0–74.5%); no province reaches a full offset.</p>`, "prose")}
      ${card(`<div id="tc-tech-chart" class="plot small"></div>`)}`;
    host.appendChild(wrap);
  }
  function renderAdaptationExtras() {
    const rows = D.adaptation_technology.rows;
    Plotly.react("tc-tech-chart",[{type:"scatter",mode:"markers",x:rows.map(r=>r.median_bn),y:rows.map(r=>r.label),error_x:{type:"data",symmetric:false,array:rows.map(r=>r.p95_bn-r.median_bn),arrayminus:rows.map(r=>r.median_bn-r.p05_bn),color:C.grey,thickness:1.5},marker:{size:12,color:rows.map((r,i)=>i===0?C.navy:r.label.startsWith("Upper")?C.grey:C.teal)},hovertemplate:"%{y}<br>Median €%{x:.2f} bn<extra></extra>"}],
      base("P4 value-added loss: median and 90% interval of the calibrated projection",{xaxis:{title:"€ billion per year",rangemode:"tozero"},yaxis:{autorange:"reversed"},margin:{l:210,r:20,t:50,b:50}}), CFG);
  }

  /* ---------- Sector: ATECO5 concentration from the validated microdata ---------- */
  function buildSector() {
    const host = el("sector"); if (!host || el("tc-conc")) return;
    const wrap = document.createElement("div"); wrap.id = "tc-conc";
    wrap.innerHTML = `<div class="grid2">${card(`<div id="tc-conc-curve" class="plot small"></div>`)}${card(`<h3>Concentration of non-agricultural P4 loss</h3><div class="table-wrap"><table id="tc-conc-table"></table></div><p class="hint">Corrected specification, 821 observed ATECO5 activities ranked by national P4 value-added loss.</p>`)}</div>`;
    host.appendChild(wrap);
  }
  function renderSectorExtras() {
    let rows; try { rows = micro; } catch (_) { return; }
    if (!rows || !rows.length) return;
    const by = new Map(), wi = new Map();
    for (const x of rows) { if (x.level!=="ATECO5" || x.p!=="P4_COMMON_2076_2099") continue; by.set(x.s,(by.get(x.s)||0)+x.l0); const w=wi.get(x.wi)||{l:0,va:0}; w.l+=x.l0; w.va+=x.va; wi.set(x.wi,w); }
    const v = [...by.values()].sort((a,b)=>b-a), tot = v.reduce((s,x)=>s+x,0); let c=0; const cum = v.map(x=>(c+=x)/tot*100);
    const half = cum.findIndex(x=>x>=50)+1;
    Plotly.react("tc-conc-curve",[{type:"scatter",mode:"lines",x:cum.map((_,i)=>i+1),y:cum,line:{color:C.heatDark,width:3},hovertemplate:"Top %{x} activities: %{y:.1f}%<extra></extra>"}],
      base("Cumulative share of non-agricultural P4 loss",{xaxis:{title:"Number of ATECO5 activities (ranked)",type:"log"},yaxis:{title:"% of loss",range:[0,100]},shapes:[{type:"line",x0:half,x1:half,y0:0,y1:50,line:{color:C.grey,dash:"dot"}}]}), CFG);
    const at = n => cum[n-1];
    const tl = {heavy_physical:"Heavy physical",moderate_physical:"Moderate physical",light_physical:"Light physical",clerical:"Clerical / cognitive"};
    el("tc-conc-table").innerHTML = `<thead><tr><th>Measure</th><th>Value</th></tr></thead><tbody>
      <tr><td>Activities needed for half of the loss</td><td>${half}</td></tr>
      <tr><td>Top 8 / 41 / 82 / 164 activities</td><td>${[8,41,82,164].map(n=>f(at(n),1)+"%").join(" / ")}</td></tr>
      ${["heavy_physical","moderate_physical","light_physical","clerical"].map(k=>{const w=wi.get(k);return w?`<tr><td>${tl[k]}: loss intensity · share of loss</td><td>${f(100*w.l/w.va)}% · ${f(100*w.l/tot,1)}%</td></tr>`:"";}).join("")}
      </tbody>`;
  }

  /* ---------- Orchestration ---------- */
  function ready() { try { return !!sharedGeo() && Array.isArray(micro) && micro.length > 0; } catch (_) { return false; } }
  function renderVisible() {
    if (!D || !ready()) return;
    const vis = id => el(id) && !el(id).classList.contains("hidden");
    const jobs = [["corrections",renderCorrections],["equity",renderEquity],["uncertainty",renderUncertaintyExtras],["adapt",renderAdaptationExtras],["sector",renderSectorExtras]];
    for (const [id,fn] of jobs) if (vis(id) && !rendered.has(id)) { try { fn(); rendered.add(id); } catch (e) { console.error("Chapter 7 view failed", id, e); } }
  }

  let initPromise = null;
  function init() { return initPromise || (initPromise = initOnce()); }
  async function initOnce() {
    try {
      await data();
      const corr = addTab("corrections","Model corrections","uncertainty");
      if (corr) buildCorrections(corr);
      const eq = addTab("equity","Emergence & incidence","scenario-lab-light");
      if (eq) buildEquity(eq);
      buildUncertainty(); buildAdaptation(); buildSector();
      document.addEventListener("click", e => { if (e.target.closest?.(".tab")) requestAnimationFrame(()=>requestAnimationFrame(renderVisible)); });
      const q = new URLSearchParams(location.search).get("view");
      if (q && ["corrections","equity"].includes(q)) document.querySelector(`.tab[data-view="${q}"]`)?.click();
      renderVisible();
      window.syncDashboardNavigation?.();
      console.info("Chapter 7 analyses loaded",{version:D.version,emergence:D.emergence.length,shapley:D.shapley.rows.length});
    } catch (e) { console.error("Chapter 7 analyses not loaded", e); }
  }
  document.addEventListener("dashboard:data-ready", async () => {
    await init();
    // web_app may have opened the overview before these tabs existed: honour ?view= for them now.
    const q = new URLSearchParams(location.search).get("view");
    if (q && ["corrections","equity"].includes(q)) document.querySelector(`.tab[data-view="${q}"]`)?.click();
    renderVisible();
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once:true}); else init();
})();
