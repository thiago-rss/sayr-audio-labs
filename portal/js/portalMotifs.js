// @ts-check
/**
 * portalMotifs.js — Grafismos Escultóricos SVG do Portal Sayr Audio Labs (v2.1.0)
 * 100% DOM SVG API (zero innerHTML, zero emojis, CSP 'self').
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

function mk(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

export function createPortalHeroGraphicSvg(themeId, archId) {
  const svg = mk('svg', { viewBox: '0 0 260 220', class: 'portal-hero-svg', 'aria-hidden': 'true' });
  const cx = 130, cy = 110;
  const isFaceted = archId === 'faceted';
  const isMonolith = archId === 'monolith';
  const isEditorial = archId === 'editorial';

  svg.append(mk('circle', {
    cx, cy, r: 92, fill: 'none', stroke: 'var(--portal-accent, #dfb86c)',
    'stroke-opacity': '0.28', 'stroke-width': '1.2', 'stroke-dasharray': isMonolith ? '6 4' : '2 5'
  }));
  svg.append(mk('circle', {
    cx, cy, r: 66, fill: 'none', stroke: 'var(--portal-accent-3, #7bb8de)',
    'stroke-opacity': '0.35', 'stroke-width': '1.2'
  }));

  for (let i = 0; i < 24; i += 1) {
    const ang = (i / 24) * Math.PI * 2 - Math.PI / 2;
    const major = i % 2 === 0;
    const r1 = major ? 85 : 89, r2 = 95;
    svg.append(mk('line', {
      x1: (cx + Math.cos(ang) * r1).toFixed(1), y1: (cy + Math.sin(ang) * r1).toFixed(1),
      x2: (cx + Math.cos(ang) * r2).toFixed(1), y2: (cy + Math.sin(ang) * r2).toFixed(1),
      stroke: major ? 'var(--portal-accent, #dfb86c)' : 'var(--portal-accent-2, #c8a3de)',
      'stroke-opacity': major ? '0.68' : '0.38', 'stroke-width': major ? '1.5' : '1'
    }));
  }

  const id = String(themeId || 'damascus_oud');
  if (id.includes('fez') || id.includes('andalus') || id.includes('cordoba') || isFaceted) {
    svg.append(
      mk('rect', { x: cx - 36, y: cy - 36, width: 72, height: 72, rx: isFaceted ? 2 : 10, fill: 'var(--portal-accent, #dfb86c)', 'fill-opacity': '0.1', stroke: 'var(--portal-accent, #dfb86c)', 'stroke-width': '1.6' }),
      mk('rect', { x: cx - 36, y: cy - 36, width: 72, height: 72, rx: isFaceted ? 2 : 10, transform: 'rotate(45 130 110)', fill: 'none', stroke: 'var(--portal-accent-2, #c8a3de)', 'stroke-width': '1.4', 'stroke-opacity': '0.85' })
    );
  } else if (id.includes('isfahan') || id.includes('persian') || id.includes('saffron') || isEditorial) {
    svg.append(
      mk('path', { d: 'M82 152 V106 C82 72 108 52 130 42 C152 52 178 72 178 106 V152 Z', fill: 'var(--portal-accent, #dfb86c)', 'fill-opacity': '0.1', stroke: 'var(--portal-accent, #dfb86c)', 'stroke-width': '1.6' }),
      mk('circle', { cx, cy: cy - 4, r: 24, fill: 'none', stroke: 'var(--portal-accent-2, #c8a3de)', 'stroke-width': '1.4' })
    );
  } else if (id.includes('swiss') || id.includes('obsidian') || id.includes('graphite') || isMonolith) {
    svg.append(
      mk('rect', { x: cx - 44, y: cy - 44, width: 88, height: 88, fill: 'var(--portal-accent, #dfb86c)', 'fill-opacity': '0.08', stroke: 'var(--portal-accent, #dfb86c)', 'stroke-width': '1.5' }),
      mk('line', { x1: cx - 44, y1: cy + 44, x2: cx + 44, y2: cy - 44, stroke: 'var(--portal-accent-2, #c8a3de)', 'stroke-width': '1.5' }),
      mk('circle', { cx, cy, r: 22, fill: 'none', stroke: 'var(--portal-accent-3, #7bb8de)', 'stroke-width': '1.5' })
    );
  } else {
    for (let k = 0; k < 6; k += 1) {
      svg.append(mk('ellipse', {
        cx, cy, rx: 46, ry: 18, transform: 'rotate(' + (k * 60) + ' 130 110)',
        fill: 'none', stroke: k % 2 === 0 ? 'var(--portal-accent, #dfb86c)' : 'var(--portal-accent-2, #c8a3de)',
        'stroke-opacity': '0.55', 'stroke-width': '1.3'
      }));
    }
  }

  svg.append(mk('path', {
    d: 'M62 110 Q85 78 108 110 T154 110 T198 110', fill: 'none',
    stroke: 'var(--portal-accent, #dfb86c)', 'stroke-width': '2.4', 'stroke-linecap': 'round'
  }));

  for (const [nx, ny, col] of [
    [cx, cy - 66, 'var(--portal-accent, #dfb86c)'],
    [cx + 66, cy, 'var(--portal-accent-3, #7bb8de)'],
    [cx, cy + 66, 'var(--portal-accent-2, #c8a3de)'],
    [cx - 66, cy, 'var(--status-ok, #5bc994)']
  ]) {
    svg.append(mk('circle', { cx: nx, cy: ny, r: 4.5, fill: col }));
  }
  return svg;
}
