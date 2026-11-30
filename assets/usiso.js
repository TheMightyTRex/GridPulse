/* ==========================================================================
   Grid Pulse - live from US grid operators (pages/usa.html, [data-usiso]).
   California ISO's supply and demand every 5 minutes, from api/us_iso.php
   (see includes/usiso.php). The rest of the USA page stays on the EIA.
   ========================================================================== */
(function () {
  "use strict";
  const host = document.querySelector("[data-usiso]");
  if (!host) return;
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
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
