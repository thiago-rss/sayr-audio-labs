// @ts-check
/**
 * portalMotifs.js — Roseta Octogonal de Fases & Marca Flat Unificada (Sayr Audio Labs)
 * Geometria 100% flat alinhada ao ícone da suíte (octógono flat-top + onda Sayr),
 * 6 nós orbitais (os 6 estúdios) e animação polirrítmica pseudo-aleatória via CSS.
 * 100% DOM SVG API (zero innerHTML, zero emojis, zero gradientes, CSP 'self').
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

function mk(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

function buildOctagonPoints(cx, cy, r, rotDeg) {
  const pts = [];
  for (let k = 0; k < 8; k += 1) {
    const a = ((rotDeg + k * 45) * Math.PI) / 180;
    pts.push((cx + Math.cos(a) * r).toFixed(1) + ',' + (cy + Math.sin(a) * r).toFixed(1));
  }
  return pts.join(' ');
}

export function createPortalHeroGraphicSvg(themeId, archId) {
  const svg = mk('svg', {
    viewBox: '0 0 240 240',
    class: 'portal-hero-svg sayr-rosette-svg',
    'aria-hidden': 'true'
  });

  const cx = 120;
  const cy = 120;
  const join = archId === 'monolith' ? 'miter' : 'round';
  const phaseOffset = archId === 'faceted' ? 22.5 : 0;

  // 1. Octógono externo flat-top (respiração lenta em ciclo primo 29s)
  const outerGroup = mk('g', { class: 'sayr-rosette-layer sayr-rosette-outer' });
  outerGroup.append(mk('polygon', {
    points: buildOctagonPoints(cx, cy, 96, 22.5),
    fill: 'none',
    stroke: 'var(--portal-text, #f4f0e8)',
    'stroke-opacity': '0.28',
    'stroke-width': '1.4',
    'stroke-linejoin': join
  }));

  // 2. 8 raios construtivos discretos entre o núcleo e o perímetro (ciclo primo 19s)
  const spokesGroup = mk('g', { class: 'sayr-rosette-layer sayr-rosette-spokes' });
  for (let k = 0; k < 8; k += 1) {
    const a = ((22.5 + k * 45) * Math.PI) / 180;
    spokesGroup.append(mk('line', {
      x1: (cx + Math.cos(a) * 56).toFixed(1),
      y1: (cy + Math.sin(a) * 56).toFixed(1),
      x2: (cx + Math.cos(a) * 91).toFixed(1),
      y2: (cy + Math.sin(a) * 91).toFixed(1),
      stroke: 'var(--portal-text, #f4f0e8)',
      'stroke-opacity': '0.16',
      'stroke-width': '1.1',
      'stroke-linecap': 'round'
    }));
  }

  // 3. Octógono intermediário defasado em 22,5° (ciclo primo 23s em contrafase)
  const midGroup = mk('g', { class: 'sayr-rosette-layer sayr-rosette-mid' });
  midGroup.append(mk('polygon', {
    points: buildOctagonPoints(cx, cy, 75, phaseOffset),
    fill: 'none',
    stroke: 'var(--portal-accent, #d9a657)',
    'stroke-opacity': '0.52',
    'stroke-width': '1.5',
    'stroke-linejoin': join
  }));

  // 4. 6 nós orbitais (os 6 estúdios da suíte), cada um com período primo independente
  const nodesGroup = mk('g', { class: 'sayr-rosette-nodes' });
  for (let k = 0; k < 6; k += 1) {
    const a = ((-90 + k * 60) * Math.PI) / 180;
    const nx = (cx + Math.cos(a) * 85.5).toFixed(1);
    const ny = (cy + Math.sin(a) * 85.5).toFixed(1);
    const isSolid = k % 3 === 0;
    const node = mk('circle', {
      cx: nx,
      cy: ny,
      r: isSolid ? '4.2' : '3.6',
      fill: isSolid ? 'var(--portal-accent, #d9a657)' : 'var(--portal-bg, #141413)',
      stroke: isSolid ? 'none' : 'var(--portal-accent, #d9a657)',
      'stroke-width': isSolid ? '0' : '2',
      class: 'sayr-rosette-node sayr-rosette-node-' + k
    });
    nodesGroup.append(node);
  }

  // 5. Octógono interno flat-top (núcleo do ícone Sayr, ciclo primo 31s)
  const innerGroup = mk('g', { class: 'sayr-rosette-layer sayr-rosette-inner' });
  innerGroup.append(mk('polygon', {
    points: buildOctagonPoints(cx, cy, 52, 22.5),
    fill: 'var(--portal-bg, #141413)',
    stroke: 'var(--portal-accent, #d9a657)',
    'stroke-width': '2.8',
    'stroke-linejoin': join
  }));

  // 6. Traço contínuo Sayr no núcleo (oscilação harmônica sutil em ciclo primo 17s)
  const waveGroup = mk('g', { class: 'sayr-rosette-layer sayr-rosette-wave' });
  waveGroup.append(mk('path', {
    d: 'M 94 123 C 102.5 96, 115.5 96, 120 120 C 124.5 144, 137.5 144, 146 117',
    fill: 'none',
    stroke: 'var(--portal-text, #f4f0e8)',
    'stroke-width': '4.4',
    'stroke-linecap': 'round'
  }));

  svg.append(outerGroup, spokesGroup, midGroup, nodesGroup, innerGroup, waveGroup);
  return svg;
}
