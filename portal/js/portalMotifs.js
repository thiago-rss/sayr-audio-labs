// @ts-check
/**
 * portalMotifs.js — Emblema Artístico do Portal Sayr Audio Labs (v2.9.0 · Instrumentarium)
 * "Astrolábio Microtonal 24-TET & Rosácea Sadaf":
 * Limbo graduado de 24 quartos-de-tom, estrela octagrama (Rub el Hizb),
 * 5 satélites dos estúdios e fita caligráfica de harmônicos estacionários.
 * 100% DOM SVG API (zero innerHTML, zero emojis, CSP 'self').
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

  // Halo radial atmosférico do astrolábio
  const glow = mk('radialGradient', { id: 'sayr-emblem-glow', cx: '50%', cy: '50%', r: '50%' });
  glow.append(
    mk('stop', { offset: '0%', 'stop-color': 'var(--portal-accent, #dfb86c)', 'stop-opacity': '0.30' }),
    mk('stop', { offset: '52%', 'stop-color': 'var(--portal-accent-2, #c8a3de)', 'stop-opacity': '0.11' }),
    mk('stop', { offset: '100%', 'stop-color': 'var(--portal-accent, #dfb86c)', 'stop-opacity': '0' })
  );

  // Gradiente metálico da fita harmônica
  const ribbonGrad = mk('linearGradient', { id: 'sayr-ribbon-grad', x1: '0%', y1: '50%', x2: '100%', y2: '50%' });
  ribbonGrad.append(
    mk('stop', { offset: '0%', 'stop-color': 'var(--portal-accent-3, #7bb8de)', 'stop-opacity': '0.92' }),
    mk('stop', { offset: '50%', 'stop-color': 'var(--portal-accent, #dfb86c)', 'stop-opacity': '1' }),
    mk('stop', { offset: '100%', 'stop-color': 'var(--portal-accent-2, #c8a3de)', 'stop-opacity': '0.94' })
  );

  defs.append(glow, ribbonGrad);
  svg.append(defs);

  const cx = 140;
  const cy = 120;
  const rot = archId === 'faceted' ? 22.5 : archId === 'editorial' ? 15 : archId === 'monolith' ? 0 : 7.5;

  // 1. Halo atmosférico central
  svg.append(mk('circle', { cx, cy, r: 112, fill: 'url(#sayr-emblem-glow)' }));

  // 2. Limbo externo duplo do Astrolábio + régua graduada 24-TET
  svg.append(mk('circle', {
    cx, cy, r: 102,
    fill: 'none',
    stroke: 'var(--portal-accent, #dfb86c)',
    'stroke-opacity': '0.26',
    'stroke-width': '1'
  }));
  svg.append(mk('circle', {
    cx, cy, r: 92,
    fill: 'none',
    stroke: 'var(--portal-accent, #dfb86c)',
    'stroke-opacity': '0.46',
    'stroke-width': '1.25'
  }));

  // 24 marcações de quartos-de-tom (com destaque nos graus cardinais e neutros de Rast/Bayati)
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2 - Math.PI / 2;
    const isCardinal = i % 6 === 0;
    const isNeutralMicro = i === 3 || i === 7 || i === 17 || i === 21;
    const rInner = isCardinal ? 86 : isNeutralMicro ? 88.5 : 90;
    const rOuter = isCardinal ? 102 : 98;
    svg.append(mk('line', {
      x1: (cx + Math.cos(a) * rInner).toFixed(1),
      y1: (cy + Math.sin(a) * rInner).toFixed(1),
      x2: (cx + Math.cos(a) * rOuter).toFixed(1),
      y2: (cy + Math.sin(a) * rOuter).toFixed(1),
      stroke: isNeutralMicro
        ? 'var(--portal-accent-2, #c8a3de)'
        : isCardinal
          ? 'var(--portal-accent, #dfb86c)'
          : 'var(--portal-muted, #bfb3a3)',
      'stroke-opacity': isCardinal ? '0.88' : isNeutralMicro ? '0.82' : '0.35',
      'stroke-width': isCardinal ? '1.6' : isNeutralMicro ? '1.4' : '0.9',
      'stroke-linecap': 'round'
    }));
  }

  // 3. Dois arcos eclípticos excêntricos (almucântaras do astrolábio)
  svg.append(mk('path', {
    d: 'M 72 52 A 96 96 0 1 1 72 188',
    fill: 'none',
    stroke: 'var(--portal-accent-3, #7bb8de)',
    'stroke-opacity': '0.34',
    'stroke-width': '1.15',
    'stroke-dasharray': archId === 'monolith' ? '4 4' : 'none',
    'stroke-linecap': 'round'
  }));
  svg.append(mk('circle', {
    cx: cx + 10, cy: cy - 8, r: 66,
    fill: 'none',
    stroke: 'var(--portal-accent, #dfb86c)',
    'stroke-opacity': '0.24',
    'stroke-width': '1'
  }));

  // 4. Estrela Octagrama Sadaf / Rub el Hizb (dois quadrados entrelaçados)
  const sqSize = 84;
  const sqHalf = sqSize / 2;
  svg.append(mk('rect', {
    x: cx - sqHalf,
    y: cy - sqHalf,
    width: sqSize,
    height: sqSize,
    rx: archId === 'fluid' ? 8 : archId === 'editorial' ? 3 : 0,
    transform: 'rotate(' + rot + ' ' + cx + ' ' + cy + ')',
    fill: 'none',
    stroke: 'var(--portal-accent, #dfb86c)',
    'stroke-opacity': '0.38',
    'stroke-width': '1.2'
  }));
  svg.append(mk('rect', {
    x: cx - sqHalf,
    y: cy - sqHalf,
    width: sqSize,
    height: sqSize,
    rx: archId === 'fluid' ? 8 : archId === 'editorial' ? 3 : 0,
    transform: 'rotate(' + (rot + 45) + ' ' + cx + ' ' + cy + ')',
    fill: 'none',
    stroke: 'var(--portal-accent-2, #c8a3de)',
    'stroke-opacity': '0.36',
    'stroke-width': '1.2'
  }));

  // 5. 5 satélites orbitais representando os 5 estúdios da suíte
  for (let s = 0; s < 5; s += 1) {
    const a = (s / 5) * Math.PI * 2 - Math.PI / 2 + (rot * Math.PI) / 180;
    const sx = (cx + Math.cos(a) * 78).toFixed(1);
    const sy = (cy + Math.sin(a) * 78).toFixed(1);
    svg.append(mk('circle', {
      cx: sx, cy: sy, r: 3.1,
      fill: s % 2 === 0 ? 'var(--portal-accent, #dfb86c)' : 'var(--portal-accent-3, #7bb8de)',
      'fill-opacity': '0.88'
    }));
  }

  // 6. Fita caligráfica de onda estacionária (3 harmônicos em camadas)
  svg.append(mk('path', {
    d: 'M 38 120 C 72 70, 108 170, 140 120 C 172 70, 208 170, 242 120',
    fill: 'none',
    stroke: 'var(--portal-accent-2, #c8a3de)',
    'stroke-opacity': '0.34',
    'stroke-width': '1.4',
    'stroke-linecap': 'round'
  }));
  svg.append(mk('path', {
    d: 'M 44 120 C 80 160, 110 80, 140 120 C 170 160, 200 80, 236 120',
    fill: 'none',
    stroke: 'var(--portal-accent-3, #7bb8de)',
    'stroke-opacity': '0.46',
    'stroke-width': '1.6',
    'stroke-linecap': 'round'
  }));
  svg.append(mk('path', {
    d: 'M 40 120 C 74 58, 112 182, 140 120 C 168 58, 206 182, 240 120',
    fill: 'none',
    stroke: 'url(#sayr-ribbon-grad)',
    'stroke-width': '2.8',
    'stroke-linecap': 'round'
  }));

  // 7. Estrela-joia central (eixo do astrolábio)
  svg.append(mk('circle', {
    cx, cy, r: 22,
    fill: 'var(--portal-bg, #110e0b)',
    'fill-opacity': '0.55',
    stroke: 'var(--portal-accent, #dfb86c)',
    'stroke-opacity': '0.5',
    'stroke-width': '1.1'
  }));
  svg.append(mk('path', {
    d: 'M 140 104 Q 142 118 156 120 Q 142 122 140 136 Q 138 122 124 120 Q 138 118 140 104 Z',
    fill: 'var(--portal-accent, #dfb86c)',
    'fill-opacity': '0.96'
  }));
  svg.append(mk('circle', {
    cx, cy, r: 3.4,
    fill: 'var(--portal-bg, #110e0b)'
  }));

  return svg;
}
