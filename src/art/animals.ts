import type { AnimalLook } from '../types/clinic';

const INK = '#2b2b2b';
const PINK = '#f2a3a8';

interface Shape {
  t: 'ellipse' | 'path' | 'circle';
  a: string;
  fill: string | null;
  ink?: boolean;
  op?: number;
  w?: number;
  sc?: string;
  dash?: boolean;
  solid?: boolean;
}

function shade(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16;
  let g = (n >> 8) & 255;
  let b = n & 255;
  const target = factor < 0 ? 0 : 255;
  const k = Math.abs(factor);
  r = Math.round(r + (target - r) * k);
  g = Math.round(g + (target - g) * k);
  b = Math.round(b + (target - b) * k);
  return '#' + (0x1000000 + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

export function animalSVG(
  L: AnimalLook,
  mood: 'sick' | 'happy' | 'critical' = 'sick',
  attrs = '',
): string {
  const sh: Shape[] = [];
  const ex = L.extra ?? [];
  const has = (k: string) => ex.includes(k as never);
  const fur = L.fur;
  const lt = L.light ?? shade(fur, 0.55);
  const dk = shade(fur, -0.32);

  const E = (
    cx: number | string,
    cy: number | string,
    rx: number,
    ry: number,
    fill: string | null,
    o: Partial<Shape> = {},
  ) => sh.push({ t: 'ellipse', a: `cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"`, fill, ...o });

  const P = (d: string, fill: string | null, o: Partial<Shape> = {}) =>
    sh.push({ t: 'path', a: `d="${d}"`, fill, ...o });

  const eyes = (l: number, r: number, y: number) => {
    if (mood === 'happy') {
      P(`M${l - 9} ${y + 3} Q${l} ${y - 7} ${l + 9} ${y + 3} M${r - 9} ${y + 3} Q${r} ${y - 7} ${r + 9} ${y + 3}`, null);
    } else if (mood === 'critical') {
      P(`M${l - 7} ${y - 5} L${l + 7} ${y + 5} M${l + 7} ${y - 5} L${l - 7} ${y + 5} M${r - 7} ${y - 5} L${r + 7} ${y + 5} M${r + 7} ${y - 5} L${r - 7} ${y + 5}`, null, { w: 4 });
      P(`M${r + 22} ${y - 26} Q${r + 29} ${y - 16} ${r + 22} ${y - 11} Q${r + 15} ${y - 16} ${r + 22} ${y - 26} Z`, '#79b8f3', { w: 2.5 });
    } else {
      if (has('blueeye')) {
        E(l, y + 1, 7, 7, '#6ba8e5', { w: 2.5 });
        E(r, y + 1, 7, 7, '#6ba8e5', { w: 2.5 });
        E(l, y + 1, 3.2, 3.2, null, { solid: true });
        E(r, y + 1, 3.2, 3.2, null, { solid: true });
      } else {
        P(`M${l - 9} ${y} Q${l} ${y + 6} ${l + 9} ${y} M${r - 9} ${y} Q${r} ${y + 6} ${r + 9} ${y}`, null);
      }
      P(`M${l - 9} ${y - 13} L${l + 6} ${y - 9} M${r + 9} ${y - 13} L${r - 6} ${y - 9}`, null, { w: 3 });
    }
  };

  const cheeks = (l: number, r: number, y: number) => {
    E(l, y, 9, 6, PINK, { ink: false, op: 0.6 });
    E(r, y, 9, 6, PINK, { ink: false, op: 0.6 });
  };

  const whisk = (y: number) =>
    P(`M74 ${y} L40 ${y - 6} M74 ${y + 6} L38 ${y + 10} M126 ${y} L160 ${y - 6} M126 ${y + 6} L162 ${y + 10}`, null, {
      w: 2.2,
    });

  if (L.sp === 'dog') {
    const ear = L.ear ?? 'floppy';
    const earC = has('beagle')
      ? '#7b4a26'
      : has('gsd') || has('frenchie')
        ? '#3d3029'
        : ear === 'floppy'
          ? shade(fur, -0.12)
          : fur;

    P('M34 200 Q38 150 100 144 Q162 150 166 200 Z', has('beagle') ? lt : fur);
    if (has('beagle')) P('M118 158 Q152 156 166 200 L116 200 Q110 178 118 158 Z', '#3a3330', { ink: false });
    if (has('gsd')) P('M40 182 Q100 166 160 182 L166 200 L34 200 Z', '#3d3029', { ink: false });
    if (has('corgi') || has('shiba')) P('M80 150 Q100 178 120 150 L128 200 L72 200 Z', lt, { ink: false });

    if (ear === 'pointy') {
      const big = has('corgi') || has('frenchie');
      if (has('frenchie')) {
        // Bat ears
        P('M56 84 Q34 18 70 18 Q92 22 94 58 Z', earC);
        P('M144 84 Q166 18 130 18 Q108 22 106 58 Z', earC);
        P('M60 72 Q46 32 70 30 Q84 32 86 58 Z', PINK, { ink: false, op: 0.72 });
        P('M140 72 Q154 32 130 30 Q116 32 114 58 Z', PINK, { ink: false, op: 0.72 });
      } else {
        P(big ? 'M58 82 L40 12 L98 50 Z' : 'M60 78 L50 22 L94 54 Z', earC);
        P(big ? 'M142 82 L160 12 L102 50 Z' : 'M140 78 L150 22 L106 54 Z', earC);
        P(big ? 'M60 68 L49 28 L86 52 Z' : 'M62 66 L56 36 L84 56 Z', PINK, { ink: false, op: 0.8 });
        P(big ? 'M140 68 L151 28 L114 52 Z' : 'M138 66 L144 36 L116 56 Z', PINK, { ink: false, op: 0.8 });
      }
    }

    if (has('curly') || has('bichon')) {
      const count = has('bichon') ? 18 : 16;
      const rad = has('bichon') ? 18 : 15;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        E((100 + 56 * Math.cos(a)).toFixed(1), (102 + 50 * Math.sin(a)).toFixed(1), rad, rad, fur);
      }
    }

    E(100, 102, 56, 50, fur, has('curly') || has('bichon') ? { ink: false } : {});

    if (has('spot')) {
      E(72, 92, 18, 16, '#7a5233', { ink: false, op: 0.82 });
      E(132, 118, 12, 10, '#7a5233', { ink: false, op: 0.75 });
    }
    if (has('beagle')) P('M90 54 Q100 46 110 54 L108 104 L92 104 Z', lt, { ink: false });
    if (has('corgi')) P('M92 58 Q100 50 108 58 L113 104 L87 104 Z', lt, { ink: false });
    if (has('shiba')) {
      E(70, 122, 24, 18, lt, { ink: false });
      E(130, 122, 24, 18, lt, { ink: false });
      E(82, 82, 6, 4, lt, { ink: false });
      E(118, 82, 6, 4, lt, { ink: false });
    }
    if (has('puppy')) P('M92 56 Q96 44 100 56 Q104 44 108 56', null, { w: 3 });

    E(
      100,
      has('long') ? 128 : 124,
      has('long') ? 32 : 30,
      22,
      has('gsd') || has('frenchie') ? '#4a3b31' : lt,
    );

    if (has('beard')) P('M68 118 Q68 162 100 170 Q132 162 132 118 Q120 138 100 138 Q80 138 68 118 Z', lt);
    if (has('patchy')) {
      E(76, 96, 15, 13, '#f4cfc4', { dash: true, w: 2.4 });
      E(124, 96, 15, 13, '#f4cfc4', { dash: true, w: 2.4 });
    }

    E(100, 113, 10, 7, null, { solid: true });
    P('M100 119 L100 127 M100 127 Q91 135 83 129 M100 127 Q109 135 117 129', null, { w: 3 });
    cheeks(66, 134, 120);
    eyes(76, 124, 96);
    if (has('beard')) P('M62 82 L86 89 M138 82 L114 89', null, { w: 7, sc: '#5a5a5a' });
    if (has('old')) P('M68 82 L88 85 M132 82 L112 85', null, { w: 3, sc: '#a6a6a6' });

    if (ear === 'floppy') {
      const lg = has('long');
      P(
        lg
          ? 'M56 72 Q26 86 30 156 Q44 168 62 146 Q68 108 62 78 Z'
          : 'M54 74 Q28 84 32 140 Q44 154 62 134 Q68 104 62 80 Z',
        earC,
      );
      P(
        lg
          ? 'M144 72 Q174 86 170 156 Q156 168 138 146 Q132 108 138 78 Z'
          : 'M146 74 Q172 84 168 140 Q156 154 138 134 Q132 104 138 80 Z',
        earC,
      );
      if (has('curly')) {
        P('M40 100 q6 -6 12 0 M38 118 q6 -6 12 0 M148 100 q6 -6 12 0 M150 118 q6 -6 12 0', null, {
          w: 2.5,
        });
      }
    }
    if (ear === 'fold') {
      P('M60 72 L52 40 L94 58 Q80 76 60 72 Z', dk);
      P('M140 72 L148 40 L106 58 Q120 76 140 72 Z', dk);
    }
  } else if (L.sp === 'cat') {
    const rd = has('round');
    const cal = has('calico');
    const pts = has('points') || has('siamese');
    const tux = has('tuxedo');
    const ptColor = has('siamese') ? '#4a3a30' : dk;
    const eL = cal ? '#e8954a' : pts ? ptColor : fur;
    const eR = cal ? '#3a3330' : pts ? ptColor : fur;

    P('M40 200 Q44 152 100 148 Q156 152 160 200 Z', fur);
    if (cal) P('M118 160 Q150 160 158 200 L120 200 Z', '#e8954a', { ink: false });
    if (tux) P('M80 152 Q100 184 120 152 L126 200 L74 200 Z', lt, { ink: false });

    P(rd ? 'M50 88 L54 40 L90 62 Z' : 'M54 84 L56 24 L98 60 Z', eL);
    P(rd ? 'M150 88 L146 40 L110 62 Z' : 'M146 84 L144 24 L102 60 Z', eR);
    P(rd ? 'M57 78 L59 52 L80 64 Z' : 'M61 72 L62 38 L86 60 Z', PINK, { ink: false, op: 0.8 });
    P(rd ? 'M143 78 L141 52 L120 64 Z' : 'M139 72 L138 38 L114 60 Z', PINK, { ink: false, op: 0.8 });

    E(100, 106, rd ? 66 : 60, rd ? 54 : 50, fur);

    if (cal) {
      P('M44 102 Q50 66 90 58 Q86 84 66 106 Z', '#e8954a', { ink: false });
      P('M120 60 Q156 66 158 104 Q140 94 124 80 Z', '#3a3330', { ink: false });
    }
    if (tux) {
      P('M62 118 Q100 94 138 118 Q144 152 100 156 Q56 152 62 118 Z', lt, { ink: false });
    }
    if (pts) E(100, 114, 38, 30, ptColor, { ink: false, op: has('siamese') ? 0.82 : 0.6 });
    if (has('stripes')) {
      P(
        'M86 64 L90 80 M100 60 L100 80 M114 64 L110 80 M44 104 L60 106 M46 116 L60 114 M156 104 L140 106 M154 116 L140 114',
        null,
        { w: 4, sc: shade(fur, -0.35) },
      );
    }
    if (has('patchy')) {
      E(78, 74, 9, 8, '#f4d3c7', { dash: true, w: 2.5 });
      E(128, 84, 7, 6, '#f4d3c7', { dash: true, w: 2.5 });
      E(58, 98, 6, 7, '#f4d3c7', { dash: true, w: 2.5 });
    }

    E(90, 126, 12, 9, lt, { w: 3 });
    E(110, 126, 12, 9, lt, { w: 3 });
    P('M94 115 L106 115 L100 122 Z', '#e98b95', { w: 3 });
    whisk(122);
    cheeks(64, 136, 122);
    eyes(79, 121, 98);
    if (has('old')) P('M68 82 L88 85 M132 82 L112 85', null, { w: 3, sc: '#9a9a9a' });
  } else {
    // Rabbit
    const earC = shade(fur, -0.1);
    const upright = L.ear === 'upright';
    P('M44 200 Q48 156 100 152 Q152 156 156 200 Z', fur);

    if (upright) {
      P('M76 74 Q60 12 82 14 Q98 18 94 74 Z', earC);
      P('M124 74 Q140 12 118 14 Q102 18 106 74 Z', earC);
      P('M78 64 Q69 26 82 26 Q90 28 89 64 Z', PINK, { ink: false, op: 0.65 });
      P('M122 64 Q131 26 118 26 Q110 28 111 64 Z', PINK, { ink: false, op: 0.65 });
    }

    if (has('lionhead')) {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        E((100 + 54 * Math.cos(a)).toFixed(1), (112 + 48 * Math.sin(a)).toFixed(1), 15, 15, lt);
      }
    }

    E(100, 110, 52, 48, fur);
    E(92, 126, 11, 9, lt, { w: 3 });
    E(108, 126, 11, 9, lt, { w: 3 });
    P('M95 116 Q100 112 105 116 Q100 122 95 116 Z', '#e98b95', { w: 3 });
    P('M96 135 L104 135 L104 142 L96 142 Z', '#fff', { w: 2.5 });
    whisk(124);
    cheeks(76, 124, 126);
    eyes(82, 118, 100);

    if (!upright) {
      P('M66 70 Q30 74 30 150 Q34 168 52 162 Q62 124 78 82 Z', earC);
      P('M134 70 Q170 74 170 150 Q166 168 148 162 Q138 124 122 82 Z', earC);
      P('M58 86 Q42 102 42 146 Q48 154 54 148 Q60 118 68 90 Z', PINK, { ink: false, op: 0.6 });
      P('M142 86 Q158 102 158 146 Q152 154 146 148 Q140 118 132 90 Z', PINK, { ink: false, op: 0.6 });
    }
  }

  const body = sh
    .map((s) => {
      if (s.solid) return `<${s.t} ${s.a} fill="${INK}"/>`;
      let o = '';
      if (s.fill) {
        o += `<${s.t} ${s.a} fill="${s.fill}"${s.op ? ` opacity="${s.op}"` : ''} transform="translate(2.4 2.4)"/>`;
      }
      if (s.ink !== false) {
        o += `<${s.t} ${s.a} fill="none" stroke="${s.sc || INK}" stroke-width="${s.w || 4.5}"${s.dash ? ' stroke-dasharray="5 5"' : ''}/>`;
      }
      return o;
    })
    .join('');

  return `<svg viewBox="0 0 200 200" ${attrs} aria-hidden="true"><g filter="url(#wob)" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;
}

export function titleArtSVG(): string {
  return `<svg viewBox="0 -6 400 228" aria-hidden="true">
    <g filter="url(#wob)" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round">
      <path d="M18 212 Q200 196 382 212"/>
      <path d="M286 20 Q286 64 318 66 Q350 64 350 20"/>
      <path d="M318 66 Q318 96 296 104"/>
      <circle cx="290" cy="108" r="9" fill="#cfd8dc"/>
    </g>
    ${animalSVG({ sp: 'rabbit', fur: '#cfa684', light: '#f3e2d3', ear: 'lop' }, 'happy', 'x="118" y="12" width="164" height="164"')}
    ${animalSVG({ sp: 'dog', fur: '#e8b665', light: '#f6dcae', ear: 'floppy' }, 'happy', 'x="0" y="30" width="190" height="190"')}
    ${animalSVG({ sp: 'cat', fur: '#f0a352', light: '#fbe1bf', extra: ['stripes'] }, 'happy', 'x="210" y="30" width="190" height="190"')}
  </svg>`;
}

export const IDLE_ART_SVG = `<svg viewBox="0 0 200 130" aria-hidden="true"><g filter="url(#wob)" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"><path d="M50 12 Q50 62 90 64 Q130 62 130 12"/><path d="M90 64 Q90 104 126 106 Q154 106 156 84"/><circle cx="156" cy="72" r="13" fill="#cfd8dc"/><circle cx="50" cy="10" r="4" fill="${INK}"/><circle cx="130" cy="10" r="4" fill="${INK}"/></g></svg>`;
