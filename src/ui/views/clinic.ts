import { animalSVG, IDLE_ART_SVG } from '../../art/animals';
import { ICONS } from '../../art/icons';
import { EXAMS, HISTORY, ITEM_MAP, SYSTEM_LABELS, TESTS } from '../../data/items';
import {
  checkTestAvailability,
  clamp,
  getActionTime,
  getAnswerText,
  getMaxPatience,
  getTodayIds,
} from '../../engine/state';
import type { CaseDefinition, GameState, InstantiatedPatient, PlayerProfile, TestItem } from '../../types/clinic';
import { esc, fmtClinical, formatTime, formatYuan, truncate } from '../format';

export const waitText = (p: InstantiatedPatient) => `等了 ${p.waited} 分钟`;
export const elapsedText = (state: GameState, p: InstantiatedPatient) =>
  `到店 ${formatTime(p.arrive)} · 已过 ${state.clock - p.arrive} 分钟`;

export function barHTML(state: GameState, profile: PlayerProfile, hideClock: boolean): string {
  const isPractice = state.mode === 'practice';
  const modeTag = isPractice
    ? '<span class="chip learn">专项特训</span>'
    : state.clockMode === 'learning'
      ? '<span class="chip learn">学习模式</span>'
      : '';
  const dayChip = isPractice
    ? '<span class="chip day">单病例练习</span>'
    : state.mode === 'endless'
      ? `<span class="chip day">无尽 · 第${state.day}天</span>`
      : `<span class="chip day">第${state.day}/${state.maxDays}天</span>`;

  return `<header id="bar">
    ${dayChip}
    ${modeTag}
    ${hideClock ? '' : `<span class="chip">${ICONS.clock}<b id="ck">${formatTime(state.clock)}</b></span>`}
    ${isPractice ? '' : `<span class="chip ${state.money < 0 ? 'neg' : ''}">${ICONS.coin}${formatYuan(state.money)}</span>`}
    ${isPractice ? '' : `<span class="chip" aria-label="口碑">${ICONS.heart}<span class="lb">口碑 </span>${state.rep}</span>`}
    <span class="sp"></span>
    <button class="chip" data-act="toggleMute" aria-label="${profile.muted ? '开启音效' : '静音'}" title="${profile.muted ? '开启音效' : '静音'}">${profile.muted ? ICONS.soundOff : ICONS.soundOn}</button>
    ${hideClock ? '' : isPractice ? '<button class="chip" data-act="openCompendium">返回图鉴</button>' : `<button class="chip" data-act="pause" aria-label="暂停">${ICONS.pause}</button>`}
  </header>`;
}

export function noteHTML(state: GameState, id: string, idx: number): string {
  const p = state.patients[id];
  const f = clamp(1 - p.waited / getMaxPatience(state, p), 0, 1);
  const mood = p.critAlerted ? 'critical' : 'sick';
  return `<button class="note n${idx % 3} ${p.critAlerted ? 'urgent' : ''}" data-act="call" data-v="${id}">
    <span class="pic">${animalSVG(p.look, mood)}</span>
    <span>
      <b>${esc(p.name)}</b> <span class="br">${esc(p.breed)} · ${esc(p.age)}</span>
      <span class="cp">${esc(truncate(p.complaint, 38))}</span>
      ${p.critAlerted ? '<span class="hurt">急症危重！请立刻接诊</span>' : p.hint ? '<span class="hurt">看起来越来越难受了</span>' : ''}
      <span class="pat ${f < 0.3 ? 'low' : ''}" data-pat="${id}"><i style="width:${(f * 100).toFixed(1)}%"></i></span>
      <span class="wt" data-wt="${id}">${waitText(p)}</span>
    </span>
  </button>`;
}

export function waitHTML(state: GameState): string {
  const pending = getTodayIds(state).filter((id) => state.patients[id]?.st === 'pending');
  let empty = '';
  if (state.waiting.length === 0) {
    empty = `<div class="empty">${
      pending.length > 0
        ? `<p>候诊区暂时没人（还有 ${pending.length} 位病人稍后到店）。</p>${state.cur ? '' : '<button class="btn pri sm" data-act="ff">快进到下一位病人</button>'}`
        : '<p>今天预约和急诊的病人都来过了。</p>'
    }</div>`;
  }
  return `<h2 class="hd">候诊区 <small>${state.waiting.length} 位</small></h2>${state.waiting
    .map((id, i) => noteHTML(state, id, i))
    .join('')}${empty}`;
}

function blockLabel(avail: ReturnType<typeof checkTestAvailability>, it: TestItem, state: GameState): string {
  if (avail === 'eq') return `需购置设备（无法外送）`;
  if (avail === 'na') return '不适用于兔';
  if (avail === 'budget') return '超出检查预算';
  if (avail === 'sendout') {
    const t = getActionTime(it, state, true);
    return `<span class="so">外送</span>${formatYuan(it.cost)} · ${t}分`;
  }
  const t = getActionTime(it, state, false);
  return `${formatYuan(it.cost)} · ${t}分`;
}

function listHTML(state: GameState, p: InstantiatedPatient, c: CaseDefinition): string {
  if (state.tab === 'r') {
    const items = p.rev
      .map((r) => ({
        at: r.at,
        html: `<b>${esc(ITEM_MAP[r.id].label)}${r.sendOut ? ' <span class="tg b">外送</span>' : ''}</b>${fmtClinical(getAnswerText(r.id, p, c))}`,
      }))
      .concat(
        p.notes.map((n) => ({
          at: n.at,
          html: `<b class="wn">病情变化</b>${esc(n.text)}`,
        })),
      )
      .sort((a, b) => a.at - b.at);

    if (items.length === 0) {
      return '<p class="mut" style="padding:12px 4px">还没有病历记录。建议先做针对性问诊与体格检查，再按临床指征选择化验与影像。</p>';
    }
    return `<ol class="rec">${items.map((x) => `<li><time>${formatTime(x.at)}</time><div>${x.html}</div></li>`).join('')}</ol>`;
  }

  const src = state.tab === 'h' ? HISTORY : state.tab === 'p' ? EXAMS : TESTS;
  return src
    .map((it) => {
      const rev = p.rev.find((r) => r.id === it.id);
      const lab = `<span class="q">${esc(it.label)}${'sub' in it && it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span>`;
      if (rev) {
        return `<div class="row done">${lab}<span class="cost">${rev.sendOut ? '<span class="so">外送</span>' : ''}${formatTime(rev.at)}</span><p class="ans">${fmtClinical(getAnswerText(it.id, p, c))}</p></div>`;
      }
      if (it.kind === 't') {
        const avail = checkTestAvailability(it, state, p);
        const locked = avail === 'eq' || avail === 'na' || avail === 'budget';
        const cls = locked ? 'lock' : avail === 'sendout' ? 'sendout' : '';
        return `<button class="row ${cls}" data-act="do" data-v="${it.id}">${lab}<span class="cost">${blockLabel(avail, it, state)}</span></button>`;
      }
      const t = getActionTime(it, state);
      return `<button class="row" data-act="do" data-v="${it.id}">${lab}<span class="cost">${t} 分钟</span></button>`;
    })
    .join('');
}

export function roomHTML(state: GameState, caseMap: Record<string, CaseDefinition>): string {
  if (!state.cur) {
    return `<div class="board"><div class="clip"></div><div class="sheet idle"><div>${IDLE_ART_SVG}<p>诊室空着。<br>从左侧候诊区点一位病人开始接诊。</p></div></div></div>`;
  }
  const p = state.patients[state.cur];
  const c = caseMap[p.caseId];
  const tabs: [GameState['tab'], string][] = [
    ['h', '问诊'],
    ['p', '体检'],
    ['t', '化验影像'],
    ['r', `病历 ${p.rev.length}`],
  ];
  const mood = p.warned ? 'critical' : 'sick';

  return `<div class="board"><div class="clip"></div><div class="sheet">
    <div class="pt">
      <div class="pic">${animalSVG(p.look, mood)}</div>
      <div>
        <h2>${esc(p.name)} <small>${esc(p.breed)}</small></h2>
        <p>${esc(p.age)} · ${esc(p.sex)} · ${esc(p.weight)}${state.mode === 'practice' ? ` · <span class="tg n">${SYSTEM_LABELS[c.system]}</span>` : ''}</p>
        <p>主人：${esc(p.owner)}</p>
        <p class="el" id="elapsed">${elapsedText(state, p)}</p>
      </div>
    </div>
    <blockquote class="say">“${esc(p.complaint)}”</blockquote>
    <div class="bud">
      <span>检查费 ${formatYuan(p.spent)} / 宠主预算 ${formatYuan(p.budget)}</span>
      <span class="pat"><i style="width:${(clamp(p.spent / p.budget, 0, 1) * 100).toFixed(1)}%"></i></span>
    </div>
    <nav class="tabs">${tabs
      .map(([k, label]) => `<button class="tab ${state.tab === k ? 'on' : ''}" data-act="tab" data-v="${k}">${label}</button>`)
      .join('')}</nav>
    <div class="list">${listHTML(state, p, c)}</div>
  </div>
  <div class="act">
    ${state.mode === 'practice' ? '' : `<button class="btn sm wb" data-act="peek">候诊 ${state.waiting.length}</button><button class="btn sm" data-act="back">请回候诊</button>`}
    <button class="btn pri grow" data-act="dx">下诊断</button>
  </div></div>`;
}
