import type { RadarScores } from '../types/clinic';

export const ICONS = {
  clock:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  coin:
    '<svg viewBox="0 0 24 24" fill="#ffd54a" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 7.5 12 12l3.5-4.5M12 12v5M9 13.5h6" fill="none"/></svg>',
  heart:
    '<svg viewBox="0 0 24 24" fill="#e04a3c" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
  pause:
    '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  soundOn:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>',
  soundOff:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M21 9l-6 6M15 9l6 6"/></svg>',
  book:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5z"/><path d="M8 7h8M8 11h6"/></svg>',
};

export function radarChartSVG(scores: RadarScores): string {
  const axes: { key: keyof RadarScores; label: string }[] = [
    { key: 'history', label: '问诊体检' },
    { key: 'testing', label: '检查精准' },
    { key: 'triage', label: '急症分诊' },
    { key: 'diagnosis', label: '诊断准确' },
    { key: 'treatment', label: '处置规范' },
  ];

  const cx = 160;
  const cy = 148;
  const R = 92;

  const pt = (idx: number, ratio: number): [number, number] => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / axes.length;
    return [cx + R * ratio * Math.cos(angle), cy + R * ratio * Math.sin(angle)];
  };

  const rings = [0.25, 0.5, 0.75, 1]
    .map((r) => {
      const pts = axes.map((_, i) => pt(i, r).map((v) => v.toFixed(1)).join(',')).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="#d5cbb6" stroke-width="${r === 1 ? 2 : 1.3}" stroke-dasharray="${r === 1 ? '' : '4 4'}"/>`;
    })
    .join('');

  const spokes = axes
    .map((_, i) => {
      const [x, y] = pt(i, 1);
      return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#d5cbb6" stroke-width="1.3"/>`;
    })
    .join('');

  const dataPts = axes
    .map((a, i) => {
      const v = Math.max(0.08, scores[a.key] / 100);
      return pt(i, v).map((n) => n.toFixed(1)).join(',');
    })
    .join(' ');

  const dots = axes
    .map((a, i) => {
      const v = Math.max(0.08, scores[a.key] / 100);
      const [x, y] = pt(i, v);
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="#2e9a62" stroke="#2b2b2b" stroke-width="2"/>`;
    })
    .join('');

  const labels = axes
    .map((a, i) => {
      const [x, y] = pt(i, 1.24);
      const anchor = Math.abs(x - cx) < 12 ? 'middle' : x < cx ? 'end' : 'start';
      const dy = y < cy - 50 ? '-2' : y > cy + 50 ? '12' : '4';
      return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" dy="${dy}" text-anchor="${anchor}" class="radar-lb">${a.label} ${scores[a.key]}</text>`;
    })
    .join('');

  return `<svg class="radar" viewBox="0 0 320 296" role="img" aria-label="临床思维五维雷达图">
    <g filter="url(#wob)">
      ${rings}
      ${spokes}
      <polygon points="${dataPts}" fill="rgba(46,154,98,.26)" stroke="#2e9a62" stroke-width="3" stroke-linejoin="round"/>
      ${dots}
    </g>
    ${labels}
  </svg>`;
}
