/* ==========================================================================
   Grid Pulse - the Great Grid Upgrade (pages/great-grid-upgrade.html)
   A map of the main projects, coloured by stage, with details for each,
   and a before-and-after illustration of how power moves around Great
   Britain. Project facts come from National Grid's own project pages
   (each linked), last checked on the date in CHECKED. Routes are drawn
   between the places National Grid names and are approximate.
   The map outline is NESO's network area boundaries (assets/maps/gb-dno-ll.json).
   ========================================================================== */
(function () {
  "use strict";
  const host = document.querySelector("[data-ggu-page]");
  if (!host) return;
  const SRC = document.currentScript ? document.currentScript.src : "";
  const ROOT = SRC.replace(/assets\/ggu\.js(?:\?.*)?$/, "");
  const VER = (function () { const m = SRC.match(/[?&]v=([0-9a-z]+)/); return m ? "?v=" + m[1] : ""; })();
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CHECKED = "30 December 2026";
  const NG = "https://www.nationalgrid.com";

  const STAGES = [
    ["build", "Being built", "var(--ggu-build)"],
    ["ready", "Approved or getting ready to build", "var(--ggu-ready)"],
    ["decision", "Waiting for a planning decision", "var(--ggu-decision)"],
    ["early", "Early plans and consultation", "var(--ggu-early)"],
  ];
  const stageOf = (id) => STAGES.find((s) => s[0] === id);

  // path: [lat, lon] points between the places National Grid names. sea: mostly under the sea.
  const P = [
    { id: "ygreen", name: "Yorkshire GREEN", stage: "build", area: "Yorkshire", kind: "New and upgraded overhead lines, cables and two new substations",
      facts: "Strengthens the network around York so more power from the north can reach the rest of England.",
      status: "Being built. National Grid expects most of the new equipment to be in use in 2027, and all work to be finished by the end of 2028.",
      url: NG + "/the-great-grid-upgrade/yorkshire-green", path: [[54.02, -1.15], [53.96, -1.03], [53.76, -1.23]] },
    { id: "egl1", name: "Eastern Green Link 1", stage: "build", area: "South-east Scotland to County Durham", kind: "196 km link, mostly under the sea, 2 GW",
      facts: "A high-voltage direct current link from Torness in East Lothian to Hawthorn Pit in County Durham, built with SP Energy Networks.",
      status: "Being built since February 2025. Permanent works in England began in February 2026. It aims to be fully working by 2029.",
      url: "https://www.easterngreenlink1.co.uk/", sea: true, path: [[55.97, -2.41], [55.75, -1.7], [55.2, -1.15], [54.81, -1.37]] },
    { id: "egl2", name: "Eastern Green Link 2", stage: "build", area: "Aberdeenshire to North Yorkshire", kind: "505 km link, mostly under the sea, 2 GW",
      facts: "A high-voltage direct current link from Peterhead to Drax, built with SSEN Transmission. National Grid calls it the UK's biggest electricity transmission project, at £4.3 billion.",
      status: "Being built. November 2026 marked two years of construction, with converter stations under way at both ends.",
      url: NG + "/two-years-construction-marked-uks-biggest-electricity-transmission-project-egl2", sea: true,
      path: [[57.48, -1.79], [56.9, -1.2], [55.9, -0.7], [54.6, -0.1], [54.04, -0.22], [53.74, -0.99]] },
    { id: "b2t", name: "Bramford to Twinstead", stage: "build", area: "Suffolk and Essex", kind: "About 18 km of new overhead line and 11 km of underground cable",
      facts: "Removes a bottleneck in East Anglia's 1960s network, so new offshore wind, nuclear and imported power can move west and south.",
      status: "Approved in September 2024. A new substation at Twinstead Green was built first, and the main construction runs from 2026 to 2029.",
      url: NG + "/the-great-grid-upgrade/bramford-to-twinstead", path: [[52.07, 1.06], [51.99, 0.69]] },
    { id: "g2t", name: "Grain to Tilbury", stage: "build", area: "Kent and Essex", kind: "Upgraded overhead line and a new tunnel under the Thames",
      facts: "Upgrades the line between Grain and Tilbury and replaces the 1960s cable tunnel under the Thames between Tilbury and Gravesend.",
      status: "The first phase is finished: 72 sections of overhead line upgraded and about 230 km of new wires installed. The next phase, between Kingsnorth and Tilbury, follows in 2027.",
      url: NG + "/electricity-transmission/network-and-infrastructure/infrastructure-projects/grain-to-tilbury", path: [[51.44, 0.71], [51.42, 0.6], [51.46, 0.36]] },
    { id: "sealink", name: "Sea Link", stage: "ready", area: "Suffolk to Kent", kind: "138 km link, mostly under the sea",
      facts: "A new high-voltage link between Suffolk and Kent, taking power around the busy network in and near London.",
      status: "Approved on 30 October 2026. Construction is expected to start in early 2027.",
      url: NG + "/the-great-grid-upgrade/sea-link", sea: true, path: [[52.18, 1.54], [51.95, 1.8], [51.5, 1.62], [51.32, 1.37]] },
    { id: "p2t", name: "Pentir to Trawsfynydd", stage: "ready", area: "North Wales", kind: "Replacing and upgrading cables, including under the Glaslyn Estuary",
      facts: "Reinforces and refurbishes the network in Gwynedd, replacing the existing cables near Porthmadog.",
      status: "Preparatory work is under way, and the main work is expected to start in spring 2027. National Grid made a compulsory purchase order for the land on 15 October 2026 and planned an updated planning application to Cyngor Gwynedd in December 2026.",
      url: NG + "/electricity-transmission/network-and-infrastructure/infrastructure-projects/pentir-trawsfyndd-reinforcement-project", path: [[53.19, -4.15], [52.92, -4.12], [52.92, -3.95]] },
    { id: "n2t", name: "Norwich to Tilbury", stage: "decision", area: "Norfolk, Suffolk and Essex", kind: "About 180 km of new 400 kV line",
      facts: "A new connection from Norwich via Bramford to Tilbury, to carry power from offshore wind off East Anglia towards London.",
      status: "The planning examination closed on 10 August 2026. The Planning Inspectorate sent its recommendation to the Secretary of State on 10 November 2026, who now decides whether to approve it.",
      url: NG + "/electricity-transmission/network-and-infrastructure/infrastructure-projects/norwich-to-tilbury", path: [[52.58, 1.24], [52.07, 1.06], [51.85, 0.85], [51.62, 0.5], [51.46, 0.36]] },
    { id: "egl34", name: "Eastern Green Link 3 and 4", stage: "decision", area: "Scotland to Lincolnshire", kind: "Two links, mostly under the sea, up to 2 GW each",
      facts: "Two high-voltage links from Scotland to the Lincolnshire coast, with SSEN Transmission (EGL 3) and SP Energy Networks (EGL 4).",
      status: "The application for the English parts has been accepted for examination and is in the pre-examination stage. People can register to take part until 24 January 2027.",
      url: NG + "/the-great-grid-upgrade/eastern-green-link-3-and-4", sea: true,
      path: [[57.45, -1.82], [56.5, -0.8], [55.0, 0.35], [53.65, 0.62], [53.26, 0.33]],
      path2: [[56.1, -2.95], [55.7, -1.55], [54.4, 0.55], [53.55, 0.72], [53.26, 0.33]] },
    { id: "egl5", name: "Eastern Green Link 5", stage: "early", area: "Scotland to Lincolnshire", kind: "Link mostly under the sea, then up to 8 km of underground cable",
      facts: "Another link from Scotland, landing in Lincolnshire, with a new converter station near Bilsby. Built with SSEN Transmission.",
      status: "Consultations were held in summer 2025 and summer 2026. National Grid plans to apply for planning consent in early 2027.",
      url: NG + "/the-great-grid-upgrade/eastern-green-link-5", sea: true, path: [[57.4, -1.85], [56.7, -0.4], [54.8, 0.95], [53.45, 0.6], [53.27, 0.2]] },
    { id: "g2w", name: "Grimsby to Walpole", stage: "early", area: "Lincolnshire", kind: "New 400 kV line and substations",
      facts: "A new connection down the Lincolnshire coast to carry power from offshore wind and the Eastern Green Links south.",
      status: "In the pre-application stage. National Grid has consulted and is developing its plans.",
      url: NG + "/the-great-grid-upgrade/grimsby-to-walpole", path: [[53.54, -0.11], [53.37, 0.0], [53.2, 0.15], [52.72, 0.2]] },
    { id: "c2w", name: "Chesterfield to Willington", stage: "early", area: "Derbyshire", kind: "New overhead line",
      facts: "A new connection through Derbyshire to move more power north to south through the Midlands.",
      status: "In the pre-application stage. A second round of consultation has been held.",
      url: NG + "/the-great-grid-upgrade/chesterfield-to-willington", path: [[53.24, -1.42], [52.85, -1.56]] },
    { id: "wm2el", name: "Weston Marsh to East Leicestershire", stage: "early", area: "Lincolnshire and Leicestershire", kind: "New overhead line",
      facts: "A new connection from south Lincolnshire into the East Midlands.",
      status: "In the early stages. National Grid expects to apply for planning consent in 2028.",
      url: NG + "/the-great-grid-upgrade/weston-marsh-to-east-leicestershire", path: [[52.83, -0.07], [52.65, -0.95]] },
  ];

  /* ---------- Map drawing: England, Wales and southern Scotland ---------- */
  const K = Math.cos((54 * Math.PI) / 180);
  const BOX = { n: 57.8, s: 49.9, w: -5.9, e: 2.2 };
  const W = 420, SC = W / ((BOX.e - BOX.w) * K), H = Math.round((BOX.n - BOX.s) * SC);
  const xy = ([lat, lon]) => [((lon - BOX.w) * K * SC), ((BOX.n - lat) * SC)];
  const pt = (p) => xy(p).map((v) => v.toFixed(1)).join(",");
  const line = (pts) => "M" + pts.map(pt).join("L");
  function land(map) {
    return map.regions.map((r) => '<path class="ggu-land" d="' + r.rings.map((ring) => line(ring) + "Z").join("") + '"/>').join("");
  }

  function mapSvg(map) {
    const routes = P.map((p) => {
      const c = stageOf(p.stage)[2];
      const one = (pts) => '<path class="ggu-route' + (p.sea ? " is-sea" : "") + '" d="' + line(pts) + '" style="stroke:' + c + '"/>';
      const ends = [p.path[0], p.path[p.path.length - 1]].concat(p.path2 ? [p.path2[0]] : []).map((q) => { const [x, y] = xy(q); return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.2" style="fill:' + c + '"/>'; }).join("");
      return '<g class="ggu-proj" data-p="' + p.id + '" tabindex="-1"><title>' + esc(p.name + ": " + stageOf(p.stage)[1]) + "</title>" +
        '<path class="ggu-hit" d="' + line(p.path) + (p.path2 ? line(p.path2) : "") + '"/>' + one(p.path) + (p.path2 ? one(p.path2) : "") + ends + "</g>";
    }).join("");
    return '<svg class="ggu-map" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Map of the Great Grid Upgrade projects in England, Wales and southern Scotland, coloured by stage. The list beside it gives every project.">' +
      (map ? land(map) : "") + routes + "</svg>";
  }

  /* ---------- Before and after: a simplified illustration, not data ---------- */
  function beforeAfter(map) {
    const city = (q, label, dx, dy) => { const [x, y] = xy(q); return '<circle class="ggu-city" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="5"/><text class="ggu-lbl" x="' + (x + (dx || 8)).toFixed(1) + '" y="' + (y + (dy || 4)).toFixed(1) + '">' + esc(label) + "</text>"; };
    const plant = (q) => { const [x, y] = xy(q); return '<rect class="ggu-plant" x="' + (x - 6).toFixed(1) + '" y="' + (y - 6).toFixed(1) + '" width="12" height="12" rx="2"/>'; };
    const wind = (q) => { const [x, y] = xy(q); return '<g class="ggu-wind" transform="translate(' + x.toFixed(1) + "," + y.toFixed(1) + ')"><circle r="8"/><path d="M0 0L0 -7M0 0L6 3.5M0 0L-6 3.5"/></g>'; };
    const arrow = (a, b, cls) => { const [x1, y1] = xy(a), [x2, y2] = xy(b); return '<line class="ggu-arrow ' + cls + '" x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" marker-end="url(#ggu-head-' + cls + ')"/>'; };
    const defs = (cls) => '<defs><marker id="ggu-head-' + cls + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10Z" class="ggu-head ' + cls + '"/></marker></defs>';
    const L = map ? land(map) : "";
    const cities = city([51.51, -0.12], "London", 8, 14) + city([52.48, -1.9], "Birmingham", -78, 4) + city([53.48, -2.24], "Manchester", -84, 4) + city([53.8, -1.55], "Leeds", 8, -6);
    const before = '<svg class="ggu-ba" viewBox="0 0 ' + W + " " + H + '" role="img" aria-labelledby="ggu-before-t">' + defs("old") + L +
      [[53.27, -0.78], [53.74, -0.99], [52.63, -2.5], [51.61, -1.27], [51.45, 0.72], [53.38, -1.3]].map(plant).join("") +
      arrow([53.27, -0.78], [52.6, -1.7], "old") + arrow([53.74, -0.99], [53.8, -1.45], "old") + arrow([52.63, -2.5], [52.5, -2.0], "old") +
      arrow([51.61, -1.27], [51.52, -0.35], "old") + arrow([51.45, 0.72], [51.5, 0.05], "old") + arrow([53.38, -1.3], [53.47, -2.05], "old") + cities + "</svg>";
    const after = '<svg class="ggu-ba" viewBox="0 0 ' + W + " " + H + '" role="img" aria-labelledby="ggu-after-t">' + defs("new") + L +
      [[57.3, -2.4], [56.6, -1.4], [54.8, 1.8], [53.9, 1.6], [52.55, 1.95], [53.85, -3.95], [51.6, 1.65]].map(wind).join("") +
      arrow([57.0, -1.9], [53.95, -0.8], "new") + arrow([56.4, -1.5], [54.85, -1.45], "new") + arrow([54.6, 1.5], [53.3, 0.35], "new") +
      arrow([53.3, 0.1], [52.85, -1.2], "new") + arrow([52.55, 1.75], [51.62, 0.5], "new") + arrow([53.6, -1.0], [52.65, -1.75], "new") + arrow([53.8, -3.7], [53.5, -2.5], "new") + cities + "</svg>";
    return '<div class="ggu-ba-grid">' +
      '<figure><figcaption id="ggu-before-t"><strong>Before:</strong> the grid of the 1960s</figcaption>' + before +
      '<p>Big coal and gas power stations (squares), mostly in the Midlands and Yorkshire, were built close to the cities they supplied, so power only had to travel short distances.</p></figure>' +
      '<figure><figcaption id="ggu-after-t"><strong>After:</strong> the grid the upgrade is building for</figcaption>' + after +
      '<p>More of the power now comes from wind farms (circles) out at sea and in Scotland, far from most homes and businesses. New links and stronger lines carry it long distances south.</p></figure></div>' +
      '<p class="area-note">A simplified illustration, not to scale. Places and arrows are only a guide to the general pattern, not real power stations or flows.</p>';
  }

  function detailHtml(p) {
    if (!p) return '<p class="area-note">Select a project on the map or in the list to see what it is and where it has got to.</p>';
    const s = stageOf(p.stage);
    return '<h3 class="area-sub">' + esc(p.name) + '</h3><p class="ggu-stage"><i style="background:' + s[2] + '" aria-hidden="true"></i>' + esc(s[1]) + "</p>" +
      '<dl class="pc-dl"><dt>Where</dt><dd>' + esc(p.area) + "</dd><dt>What</dt><dd>" + esc(p.kind) + "</dd></dl>" +
      "<p>" + esc(p.facts) + "</p><p><strong>Where it has got to:</strong> " + esc(p.status) + "</p>" +
      '<p><a href="' + esc(p.url) + '">' + esc(p.name) + " on National Grid's website</a></p>";
  }

  async function init() {
    let map = null;
    try { const r = await fetch(ROOT + "assets/maps/gb-dno-ll.json" + VER); map = r.ok ? await r.json() : null; } catch (e) { map = null; }
    const counts = {};
    P.forEach((p) => { counts[p.stage] = (counts[p.stage] || 0) + 1; });
    const key = '<p class="gpmap-key ggu-key">' + STAGES.map((s) => '<span><i style="background:' + s[2] + '"></i>' + esc(s[1]) + " (" + (counts[s[0]] || 0) + ")</span>").join("") +
      '<span><i class="ggu-key-sea"></i>Dashed: mostly under the sea</span></p>';
    const list = STAGES.map((s) => {
      const ps = P.filter((p) => p.stage === s[0]);
      return ps.length ? '<h3 class="area-sub ggu-group">' + esc(s[1]) + '</h3><ul class="rc-list">' + ps.map((p) =>
        '<li><button type="button" class="pc-item" data-p="' + p.id + '"><i class="ci-dot" style="background:' + s[2] + '" aria-hidden="true"></i><span>' + esc(p.name) + " <small>(" + esc(p.area) + ")</small></span></button></li>").join("") + "</ul>" : "";
    }).join("");
    host.innerHTML =
      '<section class="panel" aria-labelledby="ggu-map-h"><h2 id="ggu-map-h">The projects and where they have got to</h2>' + key +
      '<div class="rc-grid"><div class="ggu-mapbox">' + mapSvg(map) + "</div>" +
      '<div class="rc-side"><div class="pc-detail" data-ggu-detail aria-live="polite"></div>' + list + "</div></div>" +
      '<p class="area-note">Routes are drawn between the places National Grid names and are only approximate. Stages are as National Grid describes them on each project\'s page, last checked: ' + CHECKED + ". Map outline: Supported by National Energy SO Open Data.</p></section>" +
      '<section class="panel" aria-labelledby="ggu-ba-h"><h2 id="ggu-ba-h">Before and after</h2>' + beforeAfter(map) + "</section>";
    const detail = host.querySelector("[data-ggu-detail]");
    function select(id, fromMap) {
      const p = P.find((x) => x.id === id) || null;
      detail.innerHTML = detailHtml(p);
      host.querySelectorAll(".ggu-proj").forEach((g) => g.classList.toggle("is-selected", g.getAttribute("data-p") === id));
      host.querySelectorAll("button[data-p]").forEach((b) => { const on = b.getAttribute("data-p") === id; b.classList.toggle("is-selected", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
      if (fromMap && window.matchMedia("(max-width: 760px)").matches) detail.scrollIntoView({ block: "nearest" });
    }
    host.querySelectorAll(".ggu-proj").forEach((g) => g.addEventListener("click", () => select(g.getAttribute("data-p"), true)));
    host.querySelectorAll("button[data-p]").forEach((b) => b.addEventListener("click", () => select(b.getAttribute("data-p"), false)));
    select("egl2", false);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
