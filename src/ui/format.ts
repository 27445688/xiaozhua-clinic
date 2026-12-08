import { GRADE_META } from '../engine/state';
import type { CaseResult } from '../types/clinic';

export function esc(s: string | number): string {
  return String(s).replace(/[&<>"']/g, (c) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return map[c] ?? c;
  });
}

export function fmtClinical(s: string): string {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong class="hi">$1</strong>')
    .replace(/(↑+)/g, '<em class="up">$1</em>')
    .replace(/(↓+)/g, '<em class="dn">$1</em>');
}

export function formatTime(m: number): string {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${h}:${mm < 10 ? '0' : ''}${mm}`;
}

export function formatYuan(n: number): string {
  return (n < 0 ? '−¥' : '¥') + Math.abs(n).toLocaleString('en-US');
}

export function formatSigned(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0';
}

export function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n)}……` : s;
}

export function resultTagsHTML(r?: CaseResult): string {
  if (!r) return '<span class="tg n">未接诊</span>';
  if (r.kind === 'left') return '<span class="tg r">流失离开</span>';
  if (r.kind === 'refer') return '<span class="tg n">转诊</span>';
  if (r.kind === 'wrong') return '<span class="tg r">误诊</span>';
  const good = r.grade === 'best' || r.grade === 'ok';
  const parts = [
    '<span class="tg g">诊断正确</span>',
    `<span class="tg ${good ? 'g' : 'r'}">${GRADE_META[r.grade!].label}</span>`,
  ];
  if (r.preciseBonus) parts.push('<span class="tg b">精准诊疗</span>');
  if (!r.keyOK) parts.push('<span class="tg n">蒙对</span>');
  if (r.irrelevantCount > 0) parts.push(`<span class="tg r">过度检查×${r.irrelevantCount}</span>`);
  if (r.delayed) parts.push('<span class="tg r">抢救延误</span>');
  return parts.join('');
}
