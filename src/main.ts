import './styles/main.css';
import { BUILTIN_CASES, buildCaseMap } from './data/cases';
import { sfx } from './engine/audio';
import {
  importProfileBackup,
  loadProfile,
  removeCustomCase,
  saveProfile,
  upsertCustomCase,
} from './engine/profile';
import { pickOne } from './engine/randomizer';
import { CASE_TEMPLATE_JSON, exportCasesToMarkdown, validateCaseDefinition } from './engine/review';
import {
  advanceMinutes,
  buyEquipment,
  callInPatient,
  checkDayEnd,
  clearSavedRun,
  createFreshState,
  finalizeRun,
  finishConsult,
  getTodayIds,
  loadSavedRun,
  PAUSING_MODALS,
  performAction,
  saveRun,
  SEC_PER_GAME_MIN,
  sendCurrentBack,
  startDay,
  takeBailoutLoan,
  type ToastKind,
} from './engine/state';
import type { ActionId, ClockMode, ClinicalSystem, EquipId, GameState, PlayerProfile, Species } from './types/clinic';
import { ClinicRenderer } from './ui/renderer';
import type { CompendiumFilter } from './ui/views/compendium';
import { defaultWorkshopState, type WorkshopUIState } from './ui/views/workshop';

let profile: PlayerProfile = loadProfile();
sfx.setMuted(profile.muted);

let state: GameState = createFreshState('campaign', profile.defaultClockMode, false);
let compendiumFilter: CompendiumFilter = { system: 'all', species: 'all', status: 'all' };
let workshopState: WorkshopUIState = defaultWorkshopState();

const renderer = new ClinicRenderer();

function getCaseMap() {
  return buildCaseMap(profile.customCases);
}

function toast(text: string, kind: ToastKind = ''): void {
  const box = document.querySelector('#toasts');
  if (!box) return;
  const d = document.createElement('div');
  d.className = `toast ${kind}`;
  d.textContent = text;
  box.appendChild(d);
  while (box.children.length > 3) box.firstElementChild?.remove();
  setTimeout(() => d.remove(), kind === 'time' ? 1100 : 3200);
}

function render(forceFull = false): void {
  renderer.render(
    {
      state,
      profile,
      caseMap: getCaseMap(),
      compendiumFilter,
      workshop: workshopState,
    },
    forceFull,
  );
}

function launchPractice(caseId: string): void {
  state = createFreshState('practice', 'learning', true);
  startDay(state, profile, toast, Math.random, caseId);
  render(true);
}

const ACTIONS: Record<string, (val?: string) => void> = {
  setClockMode(val) {
    const mode: ClockMode = val === 'learning' ? 'learning' : 'realtime';
    state.clockMode = mode;
    profile = { ...profile, defaultClockMode: mode };
    saveProfile(profile);
    sfx.play('tab');
    render();
  },
  toggleClockMode() {
    const next: ClockMode = state.clockMode === 'realtime' ? 'learning' : 'realtime';
    state.clockMode = next;
    profile = { ...profile, defaultClockMode: next };
    saveProfile(profile);
    saveRun(state);
    toast(next === 'learning' ? '已切换为学习模式（仅操作推进时间）' : '已切换为执业计时模式', 'new');
    render();
  },
  toggleMute() {
    const muted = !profile.muted;
    profile = { ...profile, muted };
    sfx.setMuted(muted);
    saveProfile(profile);
    if (!muted) sfx.play('tab');
    render();
  },
  newCampaign() {
    state = createFreshState('campaign', profile.defaultClockMode, false);
    startDay(state, profile, toast);
    render(true);
  },
  newEndless() {
    state = createFreshState('endless', profile.defaultClockMode, false);
    startDay(state, profile, toast);
    render(true);
  },
  continueRun() {
    const saved = loadSavedRun();
    if (!saved) {
      toast('没有找到可继续的存档。', 'bad');
      return;
    }
    state = saved;
    if (state.screen === 'clinic') {
      state.modal = { type: 'pause' };
    } else {
      state.modal = null;
    }
    render(true);
  },
  goTitle() {
    saveRun(state);
    state = { ...state, screen: 'title', modal: null };
    render(true);
  },
  openCompendium() {
    if (state.mode !== 'practice') saveRun(state);
    state = { ...state, screen: 'compendium', modal: null };
    render(true);
  },
  openWorkshop() {
    if (state.mode !== 'practice') saveRun(state);
    state = { ...state, screen: 'workshop', modal: null };
    render(true);
  },
  help() {
    state.modal = { type: 'help' };
    render();
  },
  pause() {
    state.modal = { type: 'pause' };
    render();
  },
  close() {
    state.modal = null;
    checkDayEnd(state, profile);
    render();
  },
  call(id) {
    if (!id || state.cur === id) return;
    if (state.cur) {
      state.modal = { type: 'swap', targetId: id };
      render();
    } else {
      sfx.play('tab');
      callInPatient(state, id);
      render();
    }
  },
  swap(id) {
    if (!id) return;
    sfx.play('tab');
    sendCurrentBack(state);
    callInPatient(state, id);
    render();
  },
  back() {
    sfx.play('tab');
    sendCurrentBack(state);
    render();
  },
  peek() {
    state.modal = { type: 'peek' };
    render();
  },
  tab(k) {
    if (k === 'h' || k === 'p' || k === 't' || k === 'r') {
      state.tab = k;
      sfx.play('tab');
      render();
      const sh = document.querySelector<HTMLElement>('.sheet');
      const tb = document.querySelector<HTMLElement>('.tabs');
      if (sh && tb && sh.scrollTop > tb.offsetTop) sh.scrollTop = tb.offsetTop;
    }
  },
  do(id) {
    if (!id) return;
    const res = performAction(state, id as ActionId, getCaseMap(), profile, toast);
    profile = res.profile;
    if (res.changed) render();
  },
  dx() {
    const wideDefault = typeof window !== 'undefined' && window.innerWidth >= 700;
    state.modal = { type: 'dx', sel: null, showChart: wideDefault };
    render();
  },
  toggleModalChart() {
    if (state.modal && (state.modal.type === 'dx' || state.modal.type === 'tx')) {
      state.modal = { ...state.modal, showChart: !state.modal.showChart };
      render();
    }
  },
  pick(v) {
    if (!state.modal || (state.modal.type !== 'dx' && state.modal.type !== 'tx') || v === undefined) {
      return;
    }
    sfx.play('tab');
    if (state.modal.type === 'dx') {
      state.modal = { ...state.modal, sel: v === 'refer' ? 'refer' : Number(v) };
    } else {
      state.modal = { ...state.modal, sel: Number(v) };
    }
    render();
  },
  okdx() {
    const m = state.modal;
    if (!m || m.type !== 'dx' || m.sel === null || !state.cur) return;
    const p = state.patients[state.cur];
    p.dxAt = state.clock;
    if (m.sel === 'refer') {
      const res = finishConsult(state, 'refer', null, getCaseMap(), profile);
      profile = res.profile;
      render();
    } else if (m.sel !== p.dxCorrectIdx) {
      const res = finishConsult(state, 'wrong', m.sel, getCaseMap(), profile);
      profile = res.profile;
      render();
    } else {
      sfx.play('stampOk');
      state.modal = { type: 'tx', sel: null, showChart: m.showChart };
      render();
    }
  },
  oktx() {
    const m = state.modal;
    if (!m || m.type !== 'tx' || m.sel === null) return;
    const res = finishConsult(state, 'right', m.sel, getCaseMap(), profile);
    profile = res.profile;
    render();
  },
  next() {
    state.cur = null;
    state.modal = null;
    checkDayEnd(state, profile);
    saveRun(state);
    render();
  },
  practiceSame() {
    if (state.practiceCaseId) {
      launchPractice(state.practiceCaseId);
    }
  },
  ff() {
    const pendingTimes = getTodayIds(state)
      .filter((id) => state.patients[id]?.st === 'pending')
      .map((id) => state.patients[id].arrive);
    if (pendingTimes.length > 0) {
      const dt = Math.min(...pendingTimes) - state.clock;
      if (dt > 0) {
        const res = advanceMinutes(state, dt, getCaseMap(), profile, toast);
        profile = res.profile;
        render();
      }
    }
  },
  buy(id) {
    if (id && buyEquipment(state, id as EquipId, toast)) {
      render();
    }
  },
  takeBailout() {
    if (takeBailoutLoan(state, toast)) {
      render();
    }
  },
  nextday() {
    if (state.mode === 'campaign' && state.day >= state.maxDays) {
      profile = finalizeRun(state, profile);
      render(true);
    } else {
      state.day++;
      startDay(state, profile, toast);
      render(true);
    }
  },
  finishEndless() {
    profile = finalizeRun(state, profile);
    render(true);
  },
  again() {
    clearSavedRun();
    const prevMode = state.mode === 'endless' ? 'endless' : 'campaign';
    state = createFreshState(prevMode, profile.defaultClockMode, true);
    startDay(state, profile, toast);
    render(true);
  },
  // Compendium actions
  toggleUnlockAll() {
    profile = { ...profile, compendiumUnlockAll: !profile.compendiumUnlockAll };
    saveProfile(profile);
    render();
  },
  fltStatus(v) {
    if (v === 'all' || v === 'mistake' || v === 'mastered' || v === 'unseen') {
      compendiumFilter = { ...compendiumFilter, status: v };
      render();
    }
  },
  fltSpecies(v) {
    if (v === 'all' || v === 'dog' || v === 'cat' || v === 'rabbit') {
      compendiumFilter = { ...compendiumFilter, species: v as Species | 'all' };
      render();
    }
  },
  fltSystem(v) {
    if (v) {
      compendiumFilter = { ...compendiumFilter, system: v as ClinicalSystem | 'all' };
      render();
    }
  },
  practiceCase(id) {
    if (id) launchPractice(id);
  },
  practiceRandom() {
    const all = [...BUILTIN_CASES, ...profile.customCases];
    launchPractice(pickOne(all).id);
  },
  practiceMistake() {
    const all = [...BUILTIN_CASES, ...profile.customCases];
    const mistakes = all.filter((c) => profile.mastery[c.id]?.needsReview);
    if (mistakes.length === 0) {
      toast('目前没有待复盘错题！', 'new');
      return;
    }
    launchPractice(pickOne(mistakes).id);
  },
  // Workshop actions
  downloadReviewMd() {
    const md = exportCasesToMarkdown([...BUILTIN_CASES, ...profile.customCases]);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xiaozhua-clinic-cases-review-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast('已生成并下载病例审阅 Markdown 文档！', 'new');
  },
  copyReviewMd() {
    const md = exportCasesToMarkdown([...BUILTIN_CASES, ...profile.customCases]);
    navigator.clipboard
      ?.writeText(md)
      .then(() => toast('已复制全部病例 Markdown 到剪贴板！', 'new'))
      .catch(() => toast('复制失败，请点击下载按钮保存 .md 文件。', 'bad'));
  },
  resetCaseTemplate() {
    workshopState = {
      ...workshopState,
      jsonDraft: CASE_TEMPLATE_JSON,
      validationErrors: [],
      validationOkMsg: '',
    };
    render();
  },
  importCustomCase() {
    const ta = document.querySelector<HTMLTextAreaElement>('#ws-json');
    const rawText = ta ? ta.value : workshopState.jsonDraft;
    workshopState.jsonDraft = rawText;
    try {
      const obj = JSON.parse(rawText);
      const check = validateCaseDefinition(obj);
      if (!check.valid || !check.parsed) {
        workshopState.validationErrors = check.errors;
        workshopState.validationOkMsg = '';
        sfx.play('stampBad');
        render();
        return;
      }
      profile = upsertCustomCase(profile, check.parsed);
      workshopState.validationErrors = [];
      workshopState.validationOkMsg = `✓ 校验通过！病例 [${check.parsed.id}]「${check.parsed.dxCorrect}」已加入本地病例库。`;
      sfx.play('stampOk');
      toast('自定义病例已保存！', 'new');
      render();
    } catch {
      workshopState.validationErrors = ['JSON 语法解析失败，请检查引号、逗号和括号是否匹配。'];
      workshopState.validationOkMsg = '';
      sfx.play('stampBad');
      render();
    }
  },
  deleteCustomCase(id) {
    if (!id) return;
    profile = removeCustomCase(profile, id);
    toast(`已删除自定义病例 ${id}`, 'warn');
    render();
  },
  copyBackupCode() {
    const out = document.querySelector<HTMLTextAreaElement>('#ws-backup-out');
    const code = out?.value ?? '';
    navigator.clipboard
      ?.writeText(code)
      .then(() => toast('存档码已复制到剪贴板！', 'new'))
      .catch(() => toast('请手动全选文本框内容复制。', 'warn'));
  },
  applyBackupCode() {
    const inp = document.querySelector<HTMLTextAreaElement>('#ws-backup-in');
    const code = inp ? inp.value : workshopState.backupInput;
    workshopState.backupInput = code;
    const res = importProfileBackup(code);
    if (res.error || !res.profile) {
      workshopState.backupMsg = `❌ ${res.error ?? '导入失败'}`;
      sfx.play('stampBad');
      render();
      return;
    }
    profile = res.profile;
    sfx.setMuted(profile.muted);
    workshopState.backupMsg = '✓ 存档恢复成功！图鉴、错题与自定义病例已同步。';
    sfx.play('stampOk');
    toast('存档恢复成功！', 'new');
    render();
  },
};

// Event delegation
document.addEventListener('click', (e) => {
  const target = e.target as HTMLElement | null;
  const btn = target?.closest<HTMLElement>('[data-act]');
  if (!btn || (btn as HTMLButtonElement).disabled) return;
  const act = btn.dataset.act;
  if (act && ACTIONS[act]) {
    ACTIONS[act](btn.dataset.v);
  }
});

// Keyboard Escape closes safe modals (not tx/result)
document.addEventListener('keydown', (e) => {
  if (
    e.key === 'Escape' &&
    state.modal &&
    ['help', 'pause', 'intro', 'peek', 'swap', 'dx'].includes(state.modal.type)
  ) {
    ACTIONS.close();
  }
});

// Auto-pause and save when switching browser tabs / locking phone
document.addEventListener('visibilitychange', () => {
  if (
    document.hidden &&
    state.screen === 'clinic' &&
    state.mode !== 'practice' &&
    state.clockMode === 'realtime' &&
    !(state.modal && PAUSING_MODALS.has(state.modal.type))
  ) {
    state.modal = { type: 'pause' };
    saveRun(state);
    render();
  }
});

// Realtime clinic clock loop (disabled in learning mode & during pausing modals)
let lastTick = Date.now();
let accMs = 0;
setInterval(() => {
  const now = Date.now();
  const dt = Math.min(now - lastTick, 1000);
  lastTick = now;

  if (
    state.screen !== 'clinic' ||
    state.clockMode === 'learning' ||
    (state.modal && PAUSING_MODALS.has(state.modal.type))
  ) {
    accMs = 0;
    return;
  }

  accMs += dt;
  let mins = 0;
  while (accMs >= SEC_PER_GAME_MIN * 1000) {
    accMs -= SEC_PER_GAME_MIN * 1000;
    mins++;
  }
  if (mins > 0) {
    const res = advanceMinutes(state, mins, getCaseMap(), profile, toast);
    profile = res.profile;
    if (res.structuralChange) render();
    else renderer.patchLive(state);
  }
}, 250);

// Boot
render(true);
