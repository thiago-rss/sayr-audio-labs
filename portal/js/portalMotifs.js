// @ts-check
/**
 * portalMotifs.js — Emblema Artístico do Portal Sayr Audio Labs (v2.2.0)
 * "Astrolábio Caligráfico Sayr": arcos orbitais + fita harmônica vibrante + estrela central.
 * 100% DOM SVG API (zero innerHTML, zero emojis, CSP 'self', facilmente reproduzível).
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

function mk(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

export function createPortalHeroGraphicSvg(themeId, archId) {
  const svg = mk('svg', {
    viewBox: '0 0 280 240',
    class: 'portal-hero-svg',
    'aria-hidden': 'true'
  });

  const defs = mk('defs');

  // Halo radial suave de atmosfera
  const glow = mk('radialGradient', { id: 'sayr-emblem-glow', cx: '50%', cy: '50%', r: '50%' });
  glow.append(
    mk('stop', { offset: '0%', 'stop-color': 'var(--portal-accent, #dfb86c)', 'stop-opacity': '0.26' }),
    mk('stop', { offset: '55%', 'stop-color': 'var(--portal-accent-2, #c8a3de)', 'stop-opacity': '0.09' }),
    mk('stop', { offset: '100%', 'stop-color': 'var(--portal-accent, #dfb86c)', 'stop-opacity': '0' })
  );

  // Gradiente metálico da fita principal
  const ribbonGrad = mk('linearGradient', { id: 'sayr-ribbon-grad', x1: '0%', y1: '50%', x2: '100%', y2: '50%' });
  ribbonGrad.append(
    mk('stop', { offset: '0%', 'stop-color': 'var(--portal-accent-3, #7bb8de)', 'stop-opacity': '0.9' }),
    mk('stop', { offset: '50%', 'stop-color': 'var(--portal-accent, #dfb86c)', 'stop-opacity': '1' }),
    mk('stop', { offset: '100%', 'stop-color': 'var(--portal-accent-2, #c8a3de)', 'stop-opacity': '0.92' })
  );

  defs.append(glow, ribbonGrad);
  svg.append(defs);

  const cx = 140;
  const cy = 120;

  // 1. Halo atmosférico central
  svg.append(mk('circle', { cx, cy, r: 108, fill: 'url(#sayr-emblem-glow)' }));

  // 2. Dois arcos orbitais assimétricos (astrolábio minimalista)
  svg.append(mk('path', {
    d: 'M 68 58 A 94 94 0 1 1 68 182',
    fill: 'none',
    stroke: 'var(--portal-accent, #dfb86c)',
    'stroke-opacity': '0.38',
    'stroke-width': '1.25',
    'stroke-linecap': 'round'
  }));
  svg.append(mk('path', {
    d: 'M 206 72 A 82 82 0 1 0 198 176',
    fill: 'none',
    stroke: 'var(--portal-accent-3, #7bb8de)',
    'stroke-opacity': '0.34',
    'stroke-width': '1.1',
    'stroke-linecap': 'round'
  }));

  // 3. 12 pontos cardinais sutis na órbita externa
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const isCardinal = i % 3 === 0;
    svg.append(mk('circle', {
      cx: (cx + Math.cos(a) * 94).toFixed(1),
      cy: (cy + Math.sin(a) * 94).toFixed(1),
      r: isCardinal ? 2.4 : 1.2,
      fill: isCardinal ? 'var(--portal-accent, #dfb86c)' : 'var(--portal-muted, #bfb3a3)',
      'fill-opacity': isCardinal ? '0.85' : '0.42'
    }));
  }

  // 4. Anel interno translúcido (rosácea / caixa harmônica)
  const rot = archId === 'faceted' ? 22.5 : archId === 'editorial' ? 15 : 0;
  svg.append(mk('ellipse', {
    cx, cy, rx: 64, ry: 44,
    transform: 'rotate(' + (rot - 18) + ' 140 120)',
    fill: 'none',
    stroke: 'var(--portal-accent-2, #c8a3de)',
    'stroke-opacity': '0.36',
    'stroke-width': '1.15'
  }));
  svg.append(mk('ellipse', {
    cx, cy, rx: 64, ry: 44,
    transform: 'rotate(' + (rot + 18) + ' 140 120)',
    fill: 'none',
    stroke: 'var(--portal-accent, #dfb86c)',
    'stroke-opacity': '0.32',
    'stroke-width': '1.15'
  }));

  // 5. Fita caligráfica de onda estacionária (3 harmônicos em camadas)
  svg.append(mk('path', {
    d: 'M 42 120 C 74 72, 108 168, 140 120 C 172 72, 206 168, 238 120',
    fill: 'none',
    stroke: 'var(--portal-accent-2, #c8a3de)',
    'stroke-opacity': '0.32',
    'stroke-width': '1.4',
    'stroke-linecap': 'round'
  }));
  svg.append(mk('path', {
    d: 'M 48 120 C 82 158, 110 82, 140 120 C 170 158, 198 82, 232 120',
    fill: 'none',
    stroke: 'var(--portal-accent-3, #7bb8de)',
    'stroke-opacity': '0.45',
    'stroke-width': '1.6',
    'stroke-linecap': 'round'
  }));
  svg.append(mk('path', {
    d: 'M 44 120 C 76 62, 112 178, 140 120 C 168 62, 204 178, 236 120',
    fill: 'none',
    stroke: 'url(#sayr-ribbon-grad)',
    'stroke-width': '2.8',
    'stroke-linecap': 'round'
  }));

  // 6. Estrela-joia central (4 pontas suaves — marca Sayr reproduzível)
  svg.append(mk('path', {
    d: 'M 140 105 Q 142 118 155 120 Q 142 122 140 135 Q 138 122 125 120 Q 138 118 140 105 Z',
    fill: 'var(--portal-accent, #dfb86c)',
    'fill-opacity': '0.92'
  }));
  svg.append(mk('circle', {
    cx, cy, r: 3.2,
    fill: 'var(--portal-bg, #110e0b)'
  }));

  return svg;
}
