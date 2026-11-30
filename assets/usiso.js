/* ==========================================================================
   Grid Pulse - live from US grid operators (pages/usa.html, [data-usiso]).
   California ISO's supply and demand every 5 minutes, from api/us_iso.php
   (see includes/usiso.php). The rest of the USA page stays on the EIA.
   ========================================================================== */
(function () {
  "use strict";
  const host = document.querySelector("[data-usiso]");
  const GP = window.GridPreview || {};
  const SRC = document.currentScript ? document.currentScript.src : "";
  const API = (function () { const b = SRC.replace(/assets\/usiso\.js(?:\?.*)?$/, "api/"); return b && b !== SRC ? b : "api/"; })();
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const gw = (mw) => (mw == null ? "-" : (mw / 1000).toFixed(1));
  function clock(iso, tz) {
    const p = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "numeric", minute: "2-digit", hour12: true }).formatToParts(new Date(iso));
    const g = (t) => (p.find((x) => x.type === t) || { value: "" }).value;
    return g("hour") + (g("minute") === "00" ? "" : "." + g("minute")) + g("dayPeriod").toLowerCase().replace(/[.\s]/g, "");
  }
  // CAISO's fuel names grouped like the rest of the site. Imports are shown on their own.
  const GROUPS = [
    ["solar", "Solar", "#e0a800", ["solar"], true], ["wind", "Wind", "#2fa876", ["wind"], true],
    ["hydro", "Hydro", "#2a8fbd", ["large hydro", "small hydro"], true], ["geo", "Geothermal", "#3f8fa0", ["geothermal"], true],
    ["bio", "Biomass and biogas", "#7a8f3f", ["biomass", "biogas"], true], ["nuclear", "Nuclear", "#6a5acd", ["nuclear"], false],
    ["gas", "Gas", "#8a5a3c", ["natural gas"], false], ["coal", "Coal", "#4a4a4a", ["coal"], false],
    ["storage", "Batteries", "#0e8f7a", ["batteries"], false], ["other", "Other", "#7a7a7a", ["other"], false],
  ];
  const groupOf = (vals) => GROUPS.map((g) => [g, g[3].reduce((s, k) => s + Math.max(0, vals[k] || 0), 0)]);

  async function init() {
    if (!host) return;
    let d = null;
    try { const r = await fetch(API + "us_iso.php"); d = r.ok ? await r.json() : null; } catch (e) { d = null; }
    const c = d && d.ok ? d.operators.find((o) => o.op === "CAISO") : null;
    const body = host.querySelector("[data-usiso-body]");
    if (!c || !c.latest) { body.innerHTML = '<p class="area-empty">California\'s live figures are not available right now. They update every 10 minutes.</p>'; return; }
    const L = c.latest, v = L.supply;
    const groups = groupOf(v).filter(([, mw]) => mw >= 50).sort((a, b) => b[1] - a[1]);
    const total = groups.reduce((s, [, mw]) => s + mw, 0);
    const ren = groups.filter(([g]) => g[4]).reduce((s, [, mw]) => s + mw, 0);
    const bat = v.batteries || 0, imp = v.imports || 0;
    const old = (Date.now() - new Date(L.ts).getTime()) / 60000 > 30;
    body.innerHTML =
      '<p class="area-now__big"><span class="home-hero__share">' + (total ? Math.round((ren / total) * 100) : "-") + '%</span> <span class="home-hero__lead">of the power made in California right now is renewable</span></p>' +
      "<p>At " + esc(clock(L.ts, "America/Los_Angeles")) + " California time: demand " + gw(L.demand) + " GW, made in California " + gw(total) + " GW, imports " + gw(Math.max(0, imp)) + " GW. Batteries are " +
      (bat < -20 ? "charging at " + gw(-bat) + " GW" : bat > 20 ? "supplying " + gw(bat) + " GW" : "close to idle") + "." + (old ? " This reading is more than 30 minutes old." : "") + "</p>" +
      (L.co2_t_per_h != null && L.demand ? "<p>Carbon intensity: <strong>" + Math.round((L.co2_t_per_h / L.demand) * 1000) + " g of CO₂ per kWh</strong> (" + Math.round(L.co2_t_per_h).toLocaleString("en-GB") + " tonnes an hour, including imported power), as California ISO estimates it.</p>" : "") +
      '<ul class="gp-list ci-mix">' + groups.map(([g, mw]) => '<li><span><i class="ci-dot" style="background:' + g[2] + '" aria-hidden="true"></i> ' + esc(g[1]) + '</span><span class="ci-mix__bar"><i style="width:' + ((mw / total) * 100).toFixed(1) + "%;background:" + g[2] + '"></i></span><strong>' + gw(mw) + " GW</strong></li>").join("") + "</ul>" +
      '<p class="chart-caption">Made in California over the last 24 hours, every 5 minutes, in GW.</p>' +
      '<div class="chart-wrap" style="height:260px;"><canvas id="usiso-stack" role="img" aria-label="Stacked chart of California\'s generation by source over the last 24 hours"></canvas></div><ul class="chart-legend" id="usiso-legend" style="justify-content:center;"></ul>' +
      '<p class="area-note">Source: <a href="https://www.caiso.com/todays-outlook">California ISO, Today\'s Outlook</a>. California ISO runs the grid for most of California. Renewable here means solar, wind, all hydro, geothermal, biomass and biogas; imports and batteries are not counted in the share. The rest of this page is the whole lower 48 states, from the EIA.</p>';
    const s = c.series;
    if (s && s.times.length && GP.renderStackedAreaChart) {
      const pick = (keys) => s.times.map((_, i) => keys.reduce((t, k) => t + Math.max(0, (s.items[k] || [])[i] || 0), 0) / 1000);
      const series = GROUPS.map((g) => ({ name: g[1], color: g[2], values: pick(g[3]) })).filter((x) => x.values.some((y) => y > 0));
      GP.renderStackedAreaChart(document.getElementById("usiso-stack"), s.times, s.times.map((t) => clock(t, "America/Los_Angeles")), series,
        { unit: " GW", legendTarget: "usiso-legend", exportTitle: "California generation, last 24 hours - Grid Pulse" });
    }
  }
  /* ---------- The biggest US grids, from the EIA (hourly, a few hours behind) ---------- */
  const EIA = [
    ["solar", "Solar", "#e0a800", ["sun", "snb"], true], ["wind", "Wind", "#2fa876", ["wnd"], true],
    ["hydro", "Hydro", "#2a8fbd", ["wat"], true], ["geo", "Geothermal", "#3f8fa0", ["geo"], true],
    ["nuclear", "Nuclear", "#6a5acd", ["nuc"], false], ["gas", "Gas", "#8a5a3c", ["ng"], false],
    ["coal", "Coal", "#4a4a4a", ["col"], false], ["oil", "Oil", "#5c4b3c", ["oil"], false],
    ["storage", "Storage", "#0e8f7a", ["bat", "ps", "oes", "ues"], false], ["other", "Other", "#7a7a7a", ["oth", "unk"], false],
  ];
  function tzName(tz) { return { "America/New_York": "Eastern", "America/Chicago": "Central", "America/Los_Angeles": "Pacific" }[tz] || ""; }
  async function initRegions(box) {
    let d = null;
    try { const r = await fetch(API + "us_iso.php"); d = r.ok ? await r.json() : null; } catch (e) { d = null; }
    const ops = d && d.ok ? d.operators.filter((o) => o.source === "EIA" && o.latest) : [];
    if (!ops.length) { box.innerHTML = '<p class="area-empty">These figures are not available right now. They update every hour.</p>'; return; }
    box.innerHTML = '<ul class="usr-list">' + ops.map((o) => {
      const v = o.latest.supply;
      const gs = EIA.map((g) => [g, g[3].reduce((s, k) => s + Math.max(0, v[k] || 0), 0)]).filter(([, mw]) => mw >= 50);
      const tot = gs.reduce((s, [, mw]) => s + mw, 0);
      const ren = gs.filter(([g]) => g[4]).reduce((s, [, mw]) => s + mw, 0);
      const top = gs.slice().sort((a, b) => b[1] - a[1])[0];
      const bar = '<span class="gas-split usr-bar" role="img" aria-label="' + esc(o.name + ": " + gs.map(([g, mw]) => g[1] + " " + Math.round((mw / tot) * 100) + "%").join(", ")) + '">' +
        gs.map(([g, mw]) => '<span style="flex:' + ((mw / tot) * 100).toFixed(2) + ";background:" + g[2] + '"></span>').join("") + "</span>";
      return "<li><h3 class=\"area-sub\">" + esc(o.name) + "</h3>" + bar +
        "<p><strong>" + (tot ? Math.round((ren / tot) * 100) : "-") + "% renewable</strong>. " + (top ? esc(top[0][1]) + " is the biggest source. " : "") +
        "Demand " + gw(o.latest.demand) + " GW, generation " + gw(tot) + " GW, in the hour from " + esc(clock(o.latest.ts, o.tz)) + " " + tzName(o.tz) + " time.</p></li>";
    }).join("") + "</ul>" +
      '<p class="gpmap-key">' + EIA.map((g) => '<span><i style="background:' + g[2] + '"></i>' + esc(g[1]) + "</span>").join("") + "</p>" +
      '<p class="area-note">Source: the EIA\'s <a href="https://www.eia.gov/electricity/gridmonitor/">Hourly Electric Grid Monitor</a> (EIA-930), which each grid operator reports to. It is published hourly, a few hours behind, and revised over the following days. ERCOT and PJM publish faster feeds of their own, but ERCOT\'s blocks visitors from outside the US and PJM\'s needs membership for public use. Renewable here means solar, wind, hydro and geothermal.</p>';
  }
  const regionsBox = document.querySelector("[data-usiso-regions]");

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
  if (regionsBox) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => initRegions(regionsBox));
    else initRegions(regionsBox);
  }
})();
