/* Presentation-only Plotly defaults (v1.4): applies the dashboard typeface to every chart.
   It never touches data, traces or scales; explicit font settings in chart code still win. */
(function () {
  "use strict";
  const FAMILY = 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  function themed(layout) {
    const out = Object.assign({}, layout || {});
    out.font = Object.assign({ family: FAMILY, color: "#2b3646" }, out.font || {});
    out.hoverlabel = Object.assign({ font: { family: FAMILY } }, out.hoverlabel || {});
    // Long chart titles overflow on phones: cap their size there.
    if (window.innerWidth < 700 && out.title) {
      const t = typeof out.title === "string" ? { text: out.title } : Object.assign({}, out.title);
      t.font = Object.assign({}, t.font || {}, { size: Math.min((t.font && t.font.size) || 14, 11) });
      out.title = t;
    }
    return out;
  }
  // On phones a vertical colour bar eats half the map width: move map colour bars below the map.
  function mobileTraces(data) {
    if (!Array.isArray(data) || window.innerWidth >= 700) return data;
    return data.map(trace => {
      if (!trace || !/^choropleth/.test(trace.type || "") || trace.showscale === false) return trace;
      const bar = Object.assign({}, trace.colorbar || {}, { orientation: "h", x: 0.5, xanchor: "center", y: -0.02, yanchor: "top", thickness: 12, len: 0.9 });
      if (bar.title && typeof bar.title === "object") bar.title = Object.assign({}, bar.title, { side: "top" });
      return Object.assign({}, trace, { colorbar: bar });
    });
  }
  function install() {
    if (!window.Plotly || window.Plotly.__themeInstalled) return;
    ["newPlot", "react"].forEach(name => {
      const original = window.Plotly[name];
      window.Plotly[name] = function (el, data, layout, config) {
        // Figure-object form: Plotly.react(el, {data, layout, config})
        if (data && !Array.isArray(data) && typeof data === "object" && "data" in data) {
          return original.call(this, el, Object.assign({}, data, { data: mobileTraces(data.data), layout: themed(data.layout) }));
        }
        return original.call(this, el, mobileTraces(data), themed(layout), config);
      };
    });
    window.Plotly.__themeInstalled = true;
  }
  install();
})();
