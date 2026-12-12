// site-design-guide · viz-theme.mjs · v1.0.0
// Shared colors for Mermaid, Chart.js and D3, generated from the same values as tokens.css.
// Browser code should prefer reading CSS variables at runtime (see cssVar / chartDefaults) so
// dark mode just works; build-time code (e.g. Mermaid render scripts) can use the static maps.

export const palette = {
  light: {
    blue: '#1a73e8', green: '#188038', orange: '#e8710a', purple: '#8e24aa',
    yellow: '#f9ab00', red: '#d93025', teal: '#129eaf', pink: '#d01884', gray: '#5f6368',
    soft: { blue: '#d2e3fc', green: '#ceead6', orange: '#fedfc8', purple: '#f3e5f5', yellow: '#feefc3', red: '#fad2cf', teal: '#cbf0f8', pink: '#fdcfe8', gray: '#e8eaed' },
    text: '#202124', text2: '#5f6368', outline: '#dadce0', surface: '#ffffff', bg: '#f8f9fa',
  },
  dark: {
    blue: '#8ab4f8', green: '#81c995', orange: '#fcad70', purple: '#d7aefb',
    yellow: '#fdd663', red: '#f28b82', teal: '#78d9ec', pink: '#ff8bcb', gray: '#bdc1c6',
    soft: { blue: '#2d3c55', green: '#2a4232', orange: '#4d3627', purple: '#45334f', yellow: '#4a4127', red: '#4f2d2b', teal: '#234449', pink: '#4d2a3e', gray: '#3c4043' },
    text: '#e8eaed', text2: '#bdc1c6', outline: '#5f6368', surface: '#292a2d', bg: '#202124',
  },
};

/** Chart series order: always assign in this order so the same series keeps its color across charts. */
export const seriesOrder = ['blue', 'green', 'orange', 'purple', 'yellow', 'red', 'teal', 'pink'];

/** Domain roles → palette key. Same meaning on every site (DESIGN.md §3). */
export const roles = {
  control: 'blue', state: 'purple', node: 'green', network: 'orange',
  storage: 'yellow', external: 'gray', failure: 'red',
};

/** Mermaid classDef lines for the domain roles, e.g. append to a diagram:  `${mermaidClassDefs('light')}` */
export function mermaidClassDefs(mode = 'light') {
  const p = palette[mode];
  return Object.entries(roles)
    .map(([role, key]) => `classDef ${role} fill:${p.soft[key]},stroke:${p[key]},stroke-width:1.5px,color:${p.text}`)
    .join('\n');
}

/** Mermaid initialize() config. Use theme 'base' so themeVariables fully apply. */
export function mermaidConfig(mode = 'light') {
  const p = palette[mode];
  return {
    theme: 'base',
    securityLevel: 'strict',
    fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans TC", "PingFang TC", sans-serif',
    themeVariables: {
      darkMode: mode === 'dark',
      background: 'transparent',
      primaryColor: p.soft.blue, primaryBorderColor: p.blue, primaryTextColor: p.text,
      secondaryColor: p.soft.green, secondaryBorderColor: p.green,
      tertiaryColor: p.soft.gray, tertiaryBorderColor: p.gray,
      lineColor: p.text2, textColor: p.text,
      noteBkgColor: p.soft.yellow, noteBorderColor: p.yellow, noteTextColor: p.text,
      actorBkg: p.soft.blue, actorBorder: p.blue, actorTextColor: p.text,
      signalColor: p.text2, signalTextColor: p.text,
      labelBoxBkgColor: p.surface, labelBoxBorderColor: p.outline,
      errorBkgColor: p.soft.red, errorTextColor: p.text,
    },
    flowchart: { htmlLabels: true, useMaxWidth: true, curve: 'basis' },
    sequence: { mirrorActors: false, useMaxWidth: true, showSequenceNumbers: true },
    state: { useMaxWidth: true },
  };
}

/** Read a CSS custom property at runtime (browser only). */
export function cssVar(name, el = document.documentElement) {
  return getComputedStyle(el).getPropertyValue(name).trim();
}

/** Apply shared defaults to Chart.js (pass the imported Chart class). Re-call on theme change, then chart.update(). */
export function chartDefaults(Chart) {
  Chart.defaults.font.family = cssVar('--font');
  Chart.defaults.font.size = 13;
  Chart.defaults.color = cssVar('--text-2');
  Chart.defaults.borderColor = cssVar('--outline');
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.plugins.tooltip.backgroundColor = cssVar('--surface-3');
  Chart.defaults.plugins.tooltip.titleColor = cssVar('--text');
  Chart.defaults.plugins.tooltip.bodyColor = cssVar('--text');
  Chart.defaults.animation.duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 400;
}

/** The i-th series color from CSS variables (browser), following seriesOrder. */
export function seriesColor(i, { soft = false } = {}) {
  const key = seriesOrder[i % seriesOrder.length];
  return cssVar(`--c-${key}${soft ? '-soft' : ''}`);
}
