// @ts-check
/**
 * workbookExporter.js — Motor Vetorial de Cadernos e Apostilas Imprimiveis (sayr-core v2.7.0)
 * Gera pranchas vetoriais SVG 100% CSP-safe (zero scripts, zero innerHTML, zero emojis)
 * com Roda Ritmica 360°, Tabela Microtonal 24/53-TET, Trilha Multi-Estudio e Bibliografia nos 6 idiomas.
 */

const WORKBOOK_COPY = Object.freeze({
  pt: { subtitle: 'Caderno de Estudo Vetorial · Sayr Audio Labs', pitchTable: 'Tabela Microtonal (24-TET / Cents)', rhythmWheel: 'Roda Ritmica 360°', checklist: 'Trilha Multi-Estudio', refs: 'Referencias Bibliograficas' },
  en: { subtitle: 'Vector Study Workbook · Sayr Audio Labs', pitchTable: 'Microtonal Pitch Table (24-TET / Cents)', rhythmWheel: '360° Rhythm Wheel', checklist: 'Multi-Studio Trail', refs: 'Bibliography References' },
  es: { subtitle: 'Cuaderno de Estudio Vectorial · Sayr Audio Labs', pitchTable: 'Tabla Microtonal (24-TET / Cents)', rhythmWheel: 'Rueda Ritmica 360°', checklist: 'Ruta Multi-Estudio', refs: 'Referencias Bibliograficas' },
  fr: { subtitle: 'Cahier d’Etude Vectoriel · Sayr Audio Labs', pitchTable: 'Table Microtonale (24-TET / Cents)', rhythmWheel: 'Roue Rythmique 360°', checklist: 'Parcours Multi-Studios', refs: 'References Bibliographiques' },
  ar: { subtitle: 'دفتر دراسة متجهي · Sayr Audio Labs', pitchTable: 'جدول ربع النغمة (24-TET / Cents)', rhythmWheel: 'العجلة الإيقاعية 360°', checklist: 'مسار الاستوديوهات المتعددة', refs: 'المراجع الببليوغرافية' },
  tr: { subtitle: 'Vektorel Calisma Defteri · Sayr Audio Labs', pitchTable: 'Mikrotonal Perde Tablosu (24-TET / Cents)', rhythmWheel: '360° Ritim Carki', checklist: 'Coklu Studiyo Rotasi', refs: 'Kaynakca Referanslari' }
});

export function escapeXmlText(raw, maxLen = 180) {
  return String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .slice(0, maxLen)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Gera uma prancha vetorial SVG A4 (794 x 1123 px) pronta para impressao ou conversao em PDF.
 * @param {{
 *   title?: string,
 *   author?: string,
 *   lang?: string,
 *   entityId?: string,
 *   a4Hz?: number,
 *   temperamentId?: string,
 *   degrees?: Array<{ label: string, cents: number, ratio?: string }>,
 *   rhythmSteps?: string[],
 *   trailSteps?: Array<{ studio: string, title: string, instructions?: string }>,
 *   references?: string[]
 * }} [opts]
 * @returns {string}
 */
export function buildWorkbookSvgPlate(opts = {}) {
  const langKey = WORKBOOK_COPY[opts.lang || 'pt'] ? (opts.lang || 'pt') : 'pt';
  const c = WORKBOOK_COPY[langKey];
  const title = escapeXmlText(opts.title || 'Maqam Rast · Estudo Integrado', 80);
  const author = escapeXmlText(opts.author || 'Sayr Audio Labs', 60);
  const metaLine = escapeXmlText(
    `${String(opts.entityId || 'rast').toUpperCase()} · A4=${Math.round(Number(opts.a4Hz) || 440)} Hz · ${opts.temperamentId || '24-TET'}`,
    90
  );

  const degrees = Array.isArray(opts.degrees) && opts.degrees.length
    ? opts.degrees.slice(0, 12)
    : [
        { label: 'C (Qarar)', cents: 0, ratio: '1/1' },
        { label: 'D', cents: 200, ratio: '9/8' },
        { label: 'E½♭ (Sikah)', cents: 350, ratio: '11/9' },
        { label: 'F', cents: 500, ratio: '4/3' },
        { label: 'G (Nawa)', cents: 700, ratio: '3/2' },
        { label: 'A', cents: 900, ratio: '27/16' },
        { label: 'B½♭ (Awj)', cents: 1050, ratio: '11/6' },
        { label: 'C5', cents: 1200, ratio: '2/1' }
      ];

  const rhythmSteps = Array.isArray(opts.rhythmSteps) && opts.rhythmSteps.length
    ? opts.rhythmSteps.slice(0, 16)
    : ['D', 'T', '-', 'T', 'D', '-', 'T', '-'];

  const trailSteps = Array.isArray(opts.trailSteps) && opts.trailSteps.length
    ? opts.trailSteps.slice(0, 6)
    : [
        { studio: 'iqa', title: 'Pulso & Iqa Maqsum (8/8)', instructions: 'Estabilizar Dum/Tak a 96 BPM' },
        { studio: 'melograph', title: 'Entonacao de Sikah (E½♭)', instructions: 'Manter desvio abaixo de ±12c' },
        { studio: 'oud', title: 'Sayr & Cadencia em Rast', instructions: 'Praticar 1a posicao + Qafla' }
      ];

  const refs = Array.isArray(opts.references) && opts.references.length
    ? opts.references.slice(0, 4)
    : ['Marcus, S. (1989). Arab Music Theory in the Modern Period.', 'Plomp, R. & Levelt, W. J. M. (1965). Tonal Consonance and Critical Bandwidth.'];

  const lines = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 794 1123" width="794" height="1123" role="img">',
    `<title>${title}</title>`,
    '<rect x="0" y="0" width="794" height="1123" fill="#faf7f0"/>',
    '<rect x="28" y="28" width="738" height="1067" rx="14" fill="#ffffff" stroke="#d5cab4" stroke-width="1.5"/>',
    '<rect x="28" y="28" width="738" height="112" rx="14" fill="#1b1814"/>',
    `<text x="54" y="66" font-family="Georgia, serif" font-size="24" font-weight="700" fill="#f5ecd8">${title}</text>`,
    `<text x="54" y="94" font-family="system-ui, sans-serif" font-size="13" fill="#d4b475">${escapeXmlText(c.subtitle, 90)}</text>`,
    `<text x="54" y="118" font-family="ui-monospace, monospace" font-size="12" fill="#c7bfb0">${metaLine} · ${author}</text>`
  ];

  // Left block: Microtonal pitch table
  lines.push(`<text x="54" y="182" font-family="system-ui, sans-serif" font-size="14" font-weight="700" fill="#1b1814">${escapeXmlText(c.pitchTable, 80)}</text>`);
  lines.push('<line x1="54" y1="192" x2="430" y2="192" stroke="#d5cab4" stroke-width="1"/>');
  degrees.forEach((deg, idx) => {
    const y = 216 + idx * 28;
    const bg = idx % 2 === 0 ? '#f6f2e8' : '#ffffff';
    lines.push(`<rect x="54" y="${y - 16}" width="376" height="24" rx="4" fill="${bg}"/>`);
    lines.push(`<text x="64" y="${y}" font-family="system-ui, sans-serif" font-size="12" font-weight="600" fill="#231f1a">${escapeXmlText(deg.label, 28)}</text>`);
    lines.push(`<text x="250" y="${y}" font-family="ui-monospace, monospace" font-size="12" fill="#5c5346">${Math.round(Number(deg.cents) || 0)} c</text>`);
    lines.push(`<text x="345" y="${y}" font-family="ui-monospace, monospace" font-size="12" fill="#8b6220">${escapeXmlText(deg.ratio || '-', 14)}</text>`);
  });

  // Right block: 360 Rhythm Wheel SVG
  const cx = 602;
  const cy = 316;
  const rad = 104;
  lines.push(`<text x="488" y="182" font-family="system-ui, sans-serif" font-size="14" font-weight="700" fill="#1b1814">${escapeXmlText(c.rhythmWheel, 80)}</text>`);
  lines.push(`<circle cx="${cx}" cy="${cy}" r="${rad}" fill="#faf7f0" stroke="#c8b898" stroke-width="2"/>`);
  lines.push(`<circle cx="${cx}" cy="${cy}" r="36" fill="#ffffff" stroke="#d5cab4" stroke-width="1"/>`);
  lines.push(`<text x="${cx}" y="${cy + 5}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="13" font-weight="700" fill="#1b1814">${rhythmSteps.length} steps</text>`);

  rhythmSteps.forEach((st, idx) => {
    const angle = (-Math.PI / 2) + (idx / rhythmSteps.length) * Math.PI * 2;
    const x = cx + Math.cos(angle) * rad;
    const y = cy + Math.sin(angle) * rad;
    const up = String(st || '-').toUpperCase();
    const fill = up === 'D' ? '#b8621b' : (up === 'T' ? '#2c6b66' : (up === 'K' ? '#6c5a7c' : '#e4dccb'));
    const txtFill = up === '-' ? '#6b6255' : '#ffffff';
    lines.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="15" fill="${fill}" stroke="#ffffff" stroke-width="2"/>`);
    lines.push(`<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" font-weight="700" fill="${txtFill}">${escapeXmlText(up, 2)}</text>`);
  });

  // Middle block: Multi-Studio Trail Checklist
  const trailY = 568;
  lines.push(`<text x="54" y="${trailY}" font-family="system-ui, sans-serif" font-size="14" font-weight="700" fill="#1b1814">${escapeXmlText(c.checklist, 80)}</text>`);
  lines.push(`<line x1="54" y1="${trailY + 10}" x2="740" y2="${trailY + 10}" stroke="#d5cab4" stroke-width="1"/>`);
  trailSteps.forEach((step, idx) => {
    const y = trailY + 38 + idx * 54;
    lines.push(`<rect x="54" y="${y - 18}" width="18" height="18" rx="4" fill="#ffffff" stroke="#8b6220" stroke-width="1.5"/>`);
    lines.push(`<rect x="84" y="${y - 20}" width="84" height="22" rx="6" fill="#ede4d1"/>`);
    lines.push(`<text x="126" y="${y - 5}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" font-weight="700" fill="#5e4112">${escapeXmlText(String(step.studio || '').toUpperCase(), 12)}</text>`);
    lines.push(`<text x="180" y="${y - 5}" font-family="system-ui, sans-serif" font-size="13" font-weight="700" fill="#1b1814">${escapeXmlText(step.title, 64)}</text>`);
    if (step.instructions) {
      lines.push(`<text x="180" y="${y + 14}" font-family="system-ui, sans-serif" font-size="11" fill="#5c5346">${escapeXmlText(step.instructions, 92)}</text>`);
    }
  });

  // Bottom block: Bibliography
  const refY = 930;
  lines.push(`<text x="54" y="${refY}" font-family="system-ui, sans-serif" font-size="13" font-weight="700" fill="#1b1814">${escapeXmlText(c.refs, 80)}</text>`);
  lines.push(`<line x1="54" y1="${refY + 8}" x2="740" y2="${refY + 8}" stroke="#d5cab4" stroke-width="1"/>`);
  refs.forEach((ref, idx) => {
    const y = refY + 28 + idx * 24;
    lines.push(`<text x="54" y="${y}" font-family="Georgia, serif" font-size="11" fill="#463e34">${idx + 1}. ${escapeXmlText(ref, 108)}</text>`);
  });

  lines.push('<text x="54" y="1076" font-family="ui-monospace, monospace" font-size="10" fill="#7c7264">Sayr Audio Labs · Zero-Build · 100% Local &amp; Offline Vector Workbook (SVG/PDF)</text>');
  lines.push('</svg>');
  return lines.join('\n');
}
