import { BUILTIN_CASES, buildCaseMap } from '../data/cases';
import { DEFAULTS, EQUIP_MAP, ITEM_MAP } from '../data/items';
import type {
  ActionId,
  CaseDefinition,
  CaseResult,
  ClockMode,
  EquipId,
  ExamId,
  GameMode,
  GameState,
  HistoryId,
  InstantiatedPatient,
  PlayerProfile,
  TestId,
  TestItem,
  TreatmentGrade,
} from '../types/clinic';
import { sfx } from './audio';
import { computeRadarScores, recordCaseOutcome, recordRunCompletion } from './profile';
import {
  buildArrivalTimes,
  draftDayCases,
  instantiatePatient,
  type Rng,
} from './randomizer';

export const SEC_PER_GAME_MIN = 3; // 3 real seconds = 1 clinic minute (balanced reading pace)
export const BASE_RENT = 500;
export const BAILOUT_AMOUNT = 1000;
export const RUN_SAVE_KEY = 'xiaozhua-run-v2';

export const GRADE_META: Record<TreatmentGrade, { label: string; rep: number }> = {
  best: { label: '最佳处置', rep: 4 },
  ok: { label: '可接受的处置', rep: 1 },
  wrong: { label: '处置不当', rep: -3 },
  harm: { label: '有害处置', rep: -8 },
};

// Modals that pause real-time clock progression (including dx & tx so careful clinical reading isn't punished!)
export const PAUSING_MODALS = new Set([
  'result',
  'help',
  'pause',
  'intro',
  'dx',
  'tx',
  'bailout',
]);

export type ToastKind = '' | 'new' | 'warn' | 'bad' | 'time';
export type ToastFn = (msg: string, kind?: ToastKind) => void;

export function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

export function getRentForDay(day: number, mode: GameMode): number {
  if (mode === 'practice') return 0;
  if (mode === 'campaign') return BASE_RENT;
  // Endless mode gently scales rent every 3 days after day 5
  return BASE_RENT + Math.max(0, Math.floor((day - 3) / 3)) * 100;
}

export function getMaxPatience(state: GameState, patient: InstantiatedPatient): number {
  return Math.round(patient.patience * (state.owned.sofa ? 1.35 : 1));
}

export function getTodayIds(state: GameState): string[] {
  return state.dayRoster[state.day] ?? [];
}

export function isDayDone(state: GameState): boolean {
  const ids = getTodayIds(state);
  return (
    ids.length > 0 &&
    ids.every((id) => {
      const p = state.patients[id];
      return p && (p.st === 'done' || p.st === 'left');
    })
  );
}

export function saveRun(state: GameState): void {
  if (state.mode === 'practice' || state.screen === 'title' || state.screen === 'compendium' || state.screen === 'workshop') {
    return;
  }
  try {
    localStorage.setItem(RUN_SAVE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function loadSavedRun(): GameState | null {
  try {
    const raw = localStorage.getItem(RUN_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (
      parsed &&
      parsed.v === 2 &&
      parsed.mode !== 'practice' &&
      (parsed.screen === 'clinic' || parsed.screen === 'summary' || parsed.screen === 'end')
    ) {
      return parsed as GameState;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearSavedRun(): void {
  try {
    localStorage.removeItem(RUN_SAVE_KEY);
  } catch {
    // Ignore
  }
}

export function createFreshState(
  mode: GameMode = 'campaign',
  clockMode: ClockMode = 'realtime',
  seenHelp = false,
): GameState {
  const owned: Partial<Record<EquipId, boolean>> =
    mode === 'practice'
      ? { cbc: true, ua: true, chem: true, xray: true, us: true, sofa: true, assist: true }
      : {};
  return {
    v: 2,
    mode,
    clockMode: mode === 'practice' ? 'learning' : clockMode,
    screen: 'title',
    day: 1,
    maxDays: mode === 'campaign' ? 5 : mode === 'practice' ? 1 : 999,
    money: mode === 'practice' ? 99999 : 1200,
    rep: 50,
    bailoutUsed: false,
    owned,
    results: [],
    clock: 540,
    dayRoster: {},
    patients: {},
    waiting: [],
    cur: null,
    tab: 'h',
    modal: null,
    dayStartLog: { rep0: 50, money0: 1200 },
    seenHelp,
    usedCaseIds: [],
  };
}

export function startDay(
  state: GameState,
  profile: PlayerProfile,
  toast: ToastFn,
  rng: Rng = Math.random,
  specificCaseId?: string,
): void {
  const allCases = [...BUILTIN_CASES, ...profile.customCases];
  const caseMap = buildCaseMap(profile.customCases);

  state.clock = 540;
  state.waiting = [];
  state.cur = null;
  state.tab = 'h';
  state.dayStartLog = { rep0: state.rep, money0: state.money };

  let drafted: CaseDefinition[];
  if (specificCaseId && caseMap[specificCaseId]) {
    drafted = [caseMap[specificCaseId]];
    state.practiceCaseId = specificCaseId;
  } else {
    const { cases, resetUsed } = draftDayCases(
      state.day,
      state.mode,
      allCases,
      state.usedCaseIds,
      profile,
      state.owned,
      rng,
    );
    drafted = cases;
    if (resetUsed) state.usedCaseIds = [];
    for (const c of drafted) {
      if (!state.usedCaseIds.includes(c.id)) state.usedCaseIds.push(c.id);
    }
  }

  const arrivals = buildArrivalTimes(drafted.length, state.day, rng);
  const rosterIds: string[] = [];

  drafted.forEach((caseDef, idx) => {
    const inst = instantiatePatient(caseDef, state.day, arrivals[idx], idx, rng);
    state.patients[inst.instanceId] = inst;
    rosterIds.push(inst.instanceId);
  });

  state.dayRoster[state.day] = rosterIds;
  state.screen = 'clinic';

  if (state.mode === 'practice') {
    state.modal = null;
    processArrivals(state, true, toast);
    // Auto-call the single practice patient directly into consult room
    if (state.waiting.length > 0) {
      callInPatient(state, state.waiting[0]);
    }
  } else {
    state.modal = state.seenHelp ? { type: 'intro' } : { type: 'help', first: true };
    state.seenHelp = true;
    processArrivals(state, true, toast);
    saveRun(state);
  }
}

export function processArrivals(state: GameState, quiet: boolean, toast: ToastFn): boolean {
  let changed = false;
  for (const id of getTodayIds(state)) {
    const p = state.patients[id];
    if (p && p.st === 'pending' && state.clock >= p.arrive) {
      p.st = 'waiting';
      state.waiting.push(id);
      changed = true;
      if (!quiet) {
        sfx.play('doorbell');
        toast(`新病人到了：${p.name}（${p.breed}）`, 'new');
      }
    }
  }
  return changed;
}

export function patientLeave(
  state: GameState,
  id: string,
  caseMap: Record<string, CaseDefinition>,
  profile: PlayerProfile,
  toast: ToastFn,
  criticalAbandon = false,
): PlayerProfile {
  const p = state.patients[id];
  const c = caseMap[p.caseId];
  const rep = criticalAbandon ? -8 : c.crit ? -6 : -4;
  p.st = 'left';
  state.waiting = state.waiting.filter((x) => x !== id);
  state.rep = clamp(state.rep + rep, 0, 100);

  const result: CaseResult = {
    instanceId: id,
    caseId: p.caseId,
    day: state.day,
    petName: p.name,
    breed: p.breed,
    kind: 'left',
    grade: null,
    keyOK: false,
    delayed: !!c.crit,
    dxChosen: null,
    testRevenue: 0,
    reagentCost: 0,
    fee: 0,
    netMoney: 0,
    rep,
    irrelevantCount: 0,
    preciseBonus: false,
    histScore: 0,
    testScore: 0,
    triageScore: 0,
    dxScore: 0,
    txScore: 0,
    lines: [
      criticalAbandon
        ? `${p.name}病情急速恶化，${p.owner}等不及只好抱去急诊中心了！`
        : `${p.owner}等太久失去了耐心，带着${p.name}离开了诊所。`,
    ],
  };

  state.results.push(result);
  if (state.modal && state.modal.type === 'swap' && state.modal.targetId === id) {
    state.modal = null;
  }
  sfx.play('stampBad');
  toast(
    criticalAbandon
      ? `紧急：${p.owner}见${p.name}恶化抱去急诊了！（口碑 ${rep}）`
      : `${p.owner}等不及，带着${p.name}走了（口碑 ${rep}）`,
    'bad',
  );
  saveRun(state);
  return state.mode === 'practice' ? profile : recordCaseOutcome(profile, result);
}

export function advanceMinutes(
  state: GameState,
  minutes: number,
  caseMap: Record<string, CaseDefinition>,
  profile: PlayerProfile,
  toast: ToastFn,
): { structuralChange: boolean; profile: PlayerProfile } {
  let structuralChange = false;
  let currentProfile = profile;

  for (let i = 0; i < minutes; i++) {
    state.clock++;
    if (processArrivals(state, false, toast)) structuralChange = true;

    for (const id of getTodayIds(state)) {
      const p = state.patients[id];
      const c = caseMap[p.caseId];
      if (!p || !c) continue;

      const elapsed = state.clock - p.arrive;

      if (p.st === 'waiting') {
        p.waited++;
        const maxPat = getMaxPatience(state, p);
        // Critical patients cannot sit forever even with a comfy sofa (max 1.25x crit window)
        const critAbandonAt = c.crit ? Math.round(c.crit * 1.25) : Infinity;
        if (c.crit && elapsed > critAbandonAt) {
          currentProfile = patientLeave(state, id, caseMap, currentProfile, toast, true);
          structuralChange = true;
          continue;
        }
        if (p.waited > maxPat) {
          currentProfile = patientLeave(state, id, caseMap, currentProfile, toast, false);
          structuralChange = true;
          continue;
        }
      }

      if (c.crit && (p.st === 'waiting' || p.st === 'consult')) {
        if (!p.hint && elapsed >= Math.round(c.crit * 0.5)) {
          p.hint = true;
          structuralChange = true;
        }
        if (!p.critAlerted && p.st === 'waiting' && elapsed >= Math.round(c.crit * 0.75)) {
          p.critAlerted = true;
          sfx.play('alert');
          toast(`急症警报：候诊区的${p.name}状况恶化，建议优先接诊！`, 'warn');
          structuralChange = true;
        }
        if (!p.warned && p.st === 'consult' && elapsed >= Math.round(c.crit * 0.75)) {
          p.warned = true;
          const worsenText = c.worsen ?? '病情明显加重，需要尽快处置！';
          p.notes.push({ at: state.clock, text: worsenText, urgent: true });
          sfx.play('alert');
          toast(`${p.name}：${worsenText}`, 'warn');
          structuralChange = true;
        }
      }
    }
  }

  if (checkDayEnd(state, currentProfile)) {
    structuralChange = true;
  }

  return { structuralChange, profile: currentProfile };
}

export function checkDayEnd(state: GameState, _profile?: PlayerProfile): boolean {
  if (state.screen === 'clinic' && !state.cur && !state.modal && isDayDone(state)) {
    if (state.mode === 'practice') {
      state.screen = 'compendium';
      return true;
    }
    const rent = getRentForDay(state.day, state.mode);
    state.money -= rent;
    state.screen = 'summary';
    sfx.play('fanfare');
    saveRun(state);
    return true;
  }
  return false;
}

export function callInPatient(state: GameState, id: string): void {
  const idx = state.waiting.indexOf(id);
  if (idx < 0) return;
  state.waiting.splice(idx, 1);
  state.patients[id].st = 'consult';
  state.cur = id;
  state.tab = 'h';
  state.modal = null;
  saveRun(state);
}

export function sendCurrentBack(state: GameState): void {
  if (!state.cur) return;
  state.patients[state.cur].st = 'waiting';
  state.waiting.unshift(state.cur);
  state.cur = null;
  state.modal = null;
  saveRun(state);
}

export function getAnswerText(
  actionId: ActionId,
  patient: InstantiatedPatient,
  caseDef: CaseDefinition,
): string {
  const it = ITEM_MAP[actionId];
  if (it.kind === 'h') {
    return patient.histAnswers[actionId as HistoryId] ?? '没太注意。';
  }
  if (it.kind === 'p') {
    const peId = actionId as ExamId;
    if (caseDef.pe[peId]) return caseDef.pe[peId]!;
    if (peId === 'p_vital') return DEFAULTS.vital[patient.species];
    return DEFAULTS.pe[peId];
  }
  const tId = actionId as TestId;
  if (caseDef.tests[tId]) return caseDef.tests[tId]!;
  if (tId === 't_snap') return DEFAULTS.snap[patient.species];
  return DEFAULTS.tests[tId];
}

export type TestAvailability = '' | 'sendout' | 'eq' | 'na' | 'budget';

export function checkTestAvailability(
  it: TestItem,
  state: GameState,
  patient: InstantiatedPatient,
): TestAvailability {
  if (patient.species === 'rabbit' && (it.id === 't_snap' || it.id === 't_pl')) {
    return 'na';
  }
  if (patient.spent + it.cost > patient.budget) {
    return 'budget';
  }
  if (it.eq && !state.owned[it.eq]) {
    return it.canSendOut ? 'sendout' : 'eq';
  }
  return '';
}

export function getActionTime(
  it: typeof ITEM_MAP[string],
  state: GameState,
  isSendOut = false,
): number {
  if (it.kind !== 't') return it.t;
  if (isSendOut) return Math.ceil(it.t * 1.5);
  return state.owned.assist ? Math.ceil(it.t / 2) : it.t;
}

export function performAction(
  state: GameState,
  actionId: ActionId,
  caseMap: Record<string, CaseDefinition>,
  profile: PlayerProfile,
  toast: ToastFn,
): { changed: boolean; profile: PlayerProfile } {
  if (!state.cur) return { changed: false, profile };
  const p = state.patients[state.cur];
  const c = caseMap[p.caseId];
  const it = ITEM_MAP[actionId];
  if (!p || !c || !it || p.rev.some((r) => r.id === actionId)) {
    return { changed: false, profile };
  }

  let sendOut = false;
  let irrelevant = false;

  if (it.kind === 't') {
    const avail = checkTestAvailability(it, state, p);
    if (avail === 'eq') {
      toast(`本院尚未购置${EQUIP_MAP[it.eq!].name}（影像检查无法外送），可打烊后购置或考虑转诊。`, 'bad');
      return { changed: false, profile };
    }
    if (avail === 'na') {
      toast('这项犬猫快速检测试纸不适用于兔。', 'bad');
      return { changed: false, profile };
    }
    if (avail === 'budget') {
      toast(`${p.owner}：“检查费超预算了，这项先不做了吧。”`, 'bad');
      return { changed: false, profile };
    }

    sendOut = avail === 'sendout';
    p.spent += it.cost;
    // Clinic pays reagent cost (or 100% pass-through cost if sent out to third-party lab)
    p.reagentSpent += sendOut ? it.cost : it.reagentCost;
    if (sendOut) p.sendOutCount++;

    irrelevant = !c.relevantTests.includes(it.id);
    if (irrelevant) {
      p.irrelevantTests.push(it.id);
    }
    sfx.play('lab');
  } else {
    sfx.play('write');
  }

  const dt = getActionTime(it, state, sendOut);
  p.rev.push({ id: actionId, at: state.clock, sendOut, irrelevant });
  toast(sendOut ? `外送化验 ＋${dt} 分钟` : `＋${dt} 分钟`, 'time');

  const res = advanceMinutes(state, dt, caseMap, profile, toast);
  saveRun(state);
  return { changed: true, profile: res.profile };
}

export function finishConsult(
  state: GameState,
  kind: 'right' | 'wrong' | 'refer',
  choiceIdx: number | null,
  caseMap: Record<string, CaseDefinition>,
  profile: PlayerProfile,
): { result: CaseResult; profile: PlayerProfile } {
  const id = state.cur!;
  const p = state.patients[id];
  const c = caseMap[p.caseId];

  const keyOK = c.key.some((k) => p.rev.some((r) => r.id === k));
  const dxTime = p.dxAt ?? state.clock;
  const delayed = !!c.crit && kind !== 'refer' && dxTime - p.arrive > c.crit;
  const irrelevantCount = p.irrelevantTests.length;

  const lines: string[] = [];
  let rep = 0;
  let fee = 0;
  let testRevenue = p.spent;
  let grade: TreatmentGrade | null = null;
  let preciseBonus = false;

  if (kind === 'refer') {
    rep = -1;
    lines.push(
      `你建议${p.owner}带${p.name}转去条件更完善的上级医院。虽然多跑了一趟，但主人认可你的谨慎。`,
    );
  } else if (kind === 'wrong') {
    rep = -6;
    testRevenue = Math.round(p.spent * 0.5);
    const chosenName = choiceIdx !== null ? p.dxOptions[choiceIdx] : '未知';
    lines.push(
      `你诊断为「${chosenName}」，实际上是「${c.dxCorrect}」。${p.owner}在别处查明真相后很不满，检查费只肯付一半。`,
    );
  } else {
    const txObj = c.tx[choiceIdx!];
    grade = txObj.grade;
    rep = (keyOK ? 5 : 1) + GRADE_META[grade].rep;

    if (grade === 'best' || grade === 'ok') {
      fee = txObj.fee;
    } else if (grade === 'harm') {
      testRevenue = Math.round(p.spent * 0.5);
    }

    lines.push(
      grade === 'best'
        ? `${p.name}的情况稳住了，${p.owner}连声道谢。`
        : grade === 'ok'
          ? `${p.name}暂时稳住了，不过方案还不够周全，后续仍有风险。`
          : grade === 'wrong'
            ? `诊断方向没错，但处置不对路，${p.name}不见好转，${p.owner}很失望。`
            : `这个处置伤到了${p.name}，病情反而恶化，${p.owner}非常愤怒！`,
    );

    if (!keyOK) {
      lines.push(`不过你没做关键检查就下了结论，${p.owner}觉得有点草率（判为“蒙对”）。`);
    }
  }

  // Hygiene / Health Economics scoring (anti over-testing!)
  if (irrelevantCount > 0) {
    const penalty = Math.min(3, irrelevantCount);
    rep -= penalty;
    lines.push(
      `此外，你开了 ${irrelevantCount} 项与本病无关的化验，${p.owner}觉得有过度检查之嫌（口碑 −${penalty}）。`,
    );
  } else if (kind === 'right' && keyOK && (grade === 'best' || grade === 'ok')) {
    preciseBonus = true;
    rep += 1;
    lines.push('检查开具精准克制，没有多余消费，赢得宠主高度信任（口碑 +1）。');
  }

  if (delayed) {
    rep -= 4;
    lines.push(`急症抢救存在延误（超过 ${c.crit} 分钟黄金窗），${p.name}多遭了不少罪（口碑 −4）。`);
  }

  const netMoney = testRevenue - p.reagentSpent + fee;
  if (state.mode !== 'practice') {
    state.money += netMoney;
    state.rep = clamp(state.rep + rep, 0, 100);
  }
  p.st = 'done';

  // Compute 5-axis clinical radar metrics (0..100)
  const histHit = c.essentialHist.filter((h) => p.rev.some((r) => r.id === h)).length;
  const peHit = c.essentialPe.filter((e) => p.rev.some((r) => r.id === e)).length;
  const totalEssential = Math.max(1, c.essentialHist.length + c.essentialPe.length);
  const histScore = Math.round(((histHit + peHit) / totalEssential) * 100);

  const testScore = clamp(
    (keyOK ? 90 : 35) + (preciseBonus ? 10 : 0) - irrelevantCount * 22,
    0,
    100,
  );

  const triageScore = c.crit
    ? delayed
      ? 35
      : dxTime - p.arrive <= Math.round(c.crit * 0.7)
        ? 100
        : 80
    : p.waited <= Math.round(getMaxPatience(state, p) * 0.6)
      ? 100
      : 75;

  const dxScore = kind === 'right' ? (keyOK ? 100 : 70) : kind === 'refer' ? 50 : 0;
  const txScore =
    kind !== 'right'
      ? kind === 'refer'
        ? 55
        : 0
      : grade === 'best'
        ? 100
        : grade === 'ok'
          ? 70
          : grade === 'wrong'
            ? 25
            : 0;

  const result: CaseResult = {
    instanceId: id,
    caseId: p.caseId,
    day: state.day,
    petName: p.name,
    breed: p.breed,
    kind,
    grade,
    keyOK,
    delayed,
    dxChosen: kind === 'wrong' && choiceIdx !== null ? p.dxOptions[choiceIdx] : null,
    testRevenue,
    reagentCost: p.reagentSpent,
    fee,
    netMoney,
    rep,
    irrelevantCount,
    preciseBonus,
    histScore,
    testScore,
    triageScore,
    dxScore,
    txScore,
    lines,
  };

  state.results.push(result);
  state.modal = { type: 'result', result };

  if (kind === 'right' && (grade === 'best' || grade === 'ok')) {
    sfx.play('stampOk');
  } else if (kind === 'refer') {
    sfx.play('tab');
  } else {
    sfx.play('stampBad');
  }

  saveRun(state);
  const updatedProfile = recordCaseOutcome(profile, result);
  return { result, profile: updatedProfile };
}

export function buyEquipment(
  state: GameState,
  equipId: EquipId,
  toast: ToastFn,
): boolean {
  const eq = EQUIP_MAP[equipId];
  if (!eq || state.owned[equipId] || state.money < eq.price) return false;
  state.money -= eq.price;
  state.owned[equipId] = true;
  sfx.play('coin');
  toast(`已购置：${eq.name}`, 'new');
  saveRun(state);
  return true;
}

export function takeBailoutLoan(state: GameState, toast: ToastFn): boolean {
  if (state.bailoutUsed || state.money >= 0) return false;
  state.money += BAILOUT_AMOUNT;
  state.rep = clamp(state.rep - 3, 0, 100);
  state.bailoutUsed = true;
  state.modal = null;
  sfx.play('coin');
  toast(`已获小微诊所周转金 ¥${BAILOUT_AMOUNT.toLocaleString('en-US')}（口碑 −3）`, 'warn');
  saveRun(state);
  return true;
}

export function computeFinalGrade(rep: number): [string, string, string] {
  if (rep >= 85) return ['S', '金牌名医', '精准问诊与分诊兼备，整条街的宠主都排着队来找你！'];
  if (rep >= 70) return ['A', '口碑诊所', '专业稳健、收费克制，街坊邻居都放心把毛孩子交给你。'];
  if (rep >= 55) return ['B', '合格诊所', '临床基本功扎实，急症黄金窗和检查取舍还能更上一层楼。'];
  if (rep >= 40) return ['C', '还需多练', '回看五维雷达与病例解析，重点补齐鉴别诊断短板。'];
  return ['D', '门可罗雀', '别灰心！每个病例都附有执兽解析，进错题本练完再来一轮。'];
}

export function finalizeRun(state: GameState, profile: PlayerProfile): PlayerProfile {
  state.screen = 'end';
  state.modal = null;
  const radar = computeRadarScores(state.results);
  const [grade] = computeFinalGrade(state.rep);
  const right = state.results.filter((r) => r.kind === 'right').length;
  const updated = recordRunCompletion(profile, {
    date: Date.now(),
    mode: state.mode,
    clockMode: state.clockMode,
    days: state.day,
    rep: state.rep,
    grade,
    correct: right,
    total: state.results.length,
    radar,
  });
  saveRun(state);
  sfx.play('fanfare');
  return updated;
}
