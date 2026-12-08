import { DEFAULT_HIST_POOLS, HISTORY, ITEM_MAP } from '../data/items';
import type {
  CaseDefinition,
  EquipId,
  GameMode,
  HistoryId,
  InstantiatedPatient,
  PlayerProfile,
  TestItem,
} from '../types/clinic';

export type Rng = () => number;

export function shuffle<T>(arr: readonly T[], rng: Rng = Math.random): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function pickOne<T>(arr: readonly T[], rng: Rng = Math.random): T {
  return arr[Math.floor(rng() * arr.length)];
}

export function instantiatePatient(
  caseDef: CaseDefinition,
  day: number,
  arrive: number,
  seqIdx: number,
  rng: Rng = Math.random,
): InstantiatedPatient {
  const variantIdx = Math.floor(rng() * caseDef.variants.length);
  const v = caseDef.variants[variantIdx];

  const rawComplaint = pickOne(caseDef.complaints, rng);
  const complaint = rawComplaint.replace(/\{name\}/g, v.name);

  const histAnswers = {} as Record<HistoryId, string>;
  for (const h of HISTORY) {
    const override = v.histOverride?.[h.id];
    if (override) {
      histAnswers[h.id] = override;
    } else {
      const defVal = caseDef.hist[h.id];
      if (Array.isArray(defVal) && defVal.length > 0) {
        histAnswers[h.id] = pickOne(defVal, rng);
      } else if (typeof defVal === 'string') {
        histAnswers[h.id] = defVal;
      } else {
        histAnswers[h.id] = pickOne(DEFAULT_HIST_POOLS[h.id], rng);
      }
    }
  }

  // Dynamic Dx sampling: always include correct + core traps, fill to 6 from dxExtra
  const corePool = caseDef.dxCore.filter((d) => d !== caseDef.dxCorrect);
  const extraPool = shuffle(
    caseDef.dxExtra.filter((d) => d !== caseDef.dxCorrect && !corePool.includes(d)),
    rng,
  );
  const needExtra = Math.max(0, 5 - corePool.length);
  const chosenDistractors = [...corePool.slice(0, 5), ...extraPool.slice(0, needExtra)];
  const dxOptions = shuffle([caseDef.dxCorrect, ...chosenDistractors], rng);
  const dxCorrectIdx = dxOptions.indexOf(caseDef.dxCorrect);

  const txOrder = shuffle(
    caseDef.tx.map((_, i) => i),
    rng,
  );

  // Realistic slight jitter on patience & budget while guaranteeing key test affordability
  const budgetFactor = (v.budgetMod ?? 1) * (0.95 + rng() * 0.12);
  const patienceFactor = (v.patienceMod ?? 1) * (0.92 + rng() * 0.16);
  const minKeyTestCost = getMinKeyTestCost(caseDef);
  const budget = Math.max(
    minKeyTestCost + 80,
    Math.round((caseDef.budget * budgetFactor) / 50) * 50,
  );
  const patience = Math.max(55, Math.round((caseDef.patience * patienceFactor) / 5) * 5);

  return {
    instanceId: `d${day}_${seqIdx}_${caseDef.id}_${Math.floor(rng() * 10000)}`,
    caseId: caseDef.id,
    day,
    arrive,
    variantIdx,
    name: v.name,
    species: caseDef.species,
    breed: v.breed,
    age: v.age,
    sex: v.sex,
    weight: v.weight,
    look: v.look,
    owner: v.owner,
    patience,
    budget,
    complaint,
    histAnswers,
    dxOptions,
    dxCorrectIdx,
    txOrder,
    st: 'pending',
    waited: 0,
    spent: 0,
    reagentSpent: 0,
    sendOutCount: 0,
    irrelevantTests: [],
    rev: [],
    notes: [],
    warned: false,
    hint: false,
    critAlerted: false,
  };
}

export function getMinKeyTestCost(caseDef: CaseDefinition): number {
  let minCost = Infinity;
  for (const k of caseDef.key) {
    const it = ITEM_MAP[k];
    if (!it) continue;
    if (it.kind !== 't') return 0;
    minCost = Math.min(minCost, it.cost);
  }
  return Number.isFinite(minCost) ? minCost : 0;
}

export function canPerformKeyWithoutUnownedImaging(
  caseDef: CaseDefinition,
  owned: Partial<Record<EquipId, boolean>>,
): boolean {
  return caseDef.key.some((k) => {
    const it = ITEM_MAP[k];
    if (!it) return false;
    if (it.kind !== 't') return true;
    const t = it as TestItem;
    if (!t.eq) return true;
    if (owned[t.eq]) return true;
    return t.canSendOut;
  });
}

function scoreCandidate(
  c: CaseDefinition,
  profile: PlayerProfile,
  alreadyPicked: CaseDefinition[],
  rng: Rng,
): number {
  let weight = 10;
  const rec = profile.mastery[c.id];
  if (!rec) weight += 12; // prioritize unseen cases for freshness
  else if (rec.needsReview) weight += 15; // prioritize past mistakes
  else if (rec.seen >= 3) weight -= 4;

  // Avoid same clinical system repeating too much in the same day
  if (alreadyPicked.some((p) => p.system === c.system)) weight -= 5;
  // Encourage species variety within a day
  if (alreadyPicked.length > 0 && alreadyPicked.every((p) => p.species === c.species)) {
    weight -= 4;
  }
  return Math.max(1, weight) * (0.65 + rng() * 0.7);
}

function pickWeighted(
  pool: CaseDefinition[],
  profile: PlayerProfile,
  alreadyPicked: CaseDefinition[],
  rng: Rng,
): CaseDefinition | null {
  if (pool.length === 0) return null;
  const scored = pool.map((c) => ({ c, s: scoreCandidate(c, profile, alreadyPicked, rng) }));
  scored.sort((a, b) => b.s - a.s);
  // Pick among top 3 candidates to stay varied yet balanced
  const topN = scored.slice(0, Math.min(3, scored.length));
  return pickOne(topN, rng).c;
}

export function draftDayCases(
  day: number,
  mode: GameMode,
  allCases: CaseDefinition[],
  usedCaseIds: string[],
  profile: PlayerProfile,
  owned: Partial<Record<EquipId, boolean>>,
  rng: Rng = Math.random,
): { cases: CaseDefinition[]; resetUsed: boolean } {
  let available = allCases.filter((c) => !usedCaseIds.includes(c.id));
  let resetUsed = false;

  const targetCount =
    mode === 'practice'
      ? 1
      : day === 1
        ? 2
        : day <= 4
          ? 3
          : day === 5
            ? 4
            : rng() < 0.5
              ? 3
              : 4;

  if (available.length < targetCount) {
    available = allCases.slice();
    resetUsed = true;
  }

  const chosen: CaseDefinition[] = [];
  const takeFrom = (predicate: (c: CaseDefinition) => boolean): boolean => {
    const filtered = available.filter((c) => !chosen.includes(c) && predicate(c));
    const pick = pickWeighted(filtered, profile, chosen, rng);
    if (pick) {
      chosen.push(pick);
      return true;
    }
    return false;
  };

  if (day === 1) {
    // Gentle onboarding day: Tier 1, doable with starter clinic equipment, non-critical
    takeFrom((c) => c.tier === 1 && !c.crit && c.species === 'dog' && canPerformKeyWithoutUnownedImaging(c, owned));
    takeFrom((c) => c.tier === 1 && !c.crit && c.species === 'cat' && canPerformKeyWithoutUnownedImaging(c, owned));
  } else if (day === 2) {
    // Introduce 1 urgent/critical T2 + 2 routine T1/T2
    takeFrom((c) => c.tier <= 2 && !c.crit && canPerformKeyWithoutUnownedImaging(c, owned));
    takeFrom((c) => !!c.crit && c.tier <= 2);
    takeFrom((c) => c.tier <= 2 && !c.crit);
  } else if (day === 3) {
    // T2 clinical reasoning + 1 critical
    takeFrom((c) => c.tier === 2 && !c.crit);
    takeFrom((c) => !!c.crit && c.tier <= 2);
    takeFrom((c) => c.tier >= 2 && !c.crit);
  } else if (day === 4) {
    // T2/T3 complex internal medicine + 1 urgent/critical
    takeFrom((c) => c.tier === 3 && !c.crit);
    takeFrom((c) => c.tier >= 2 && !c.crit);
    takeFrom((c) => !!c.crit && c.tier >= 2);
  } else {
    // Day 5+ capstone / endless: include exotic or T3 + 2 criticals + 1 routine
    takeFrom((c) => c.system === 'exotic' || c.tier === 3);
    takeFrom((c) => !!c.crit && c.tier === 3);
    takeFrom((c) => !!c.crit && c.tier >= 2);
    if (targetCount >= 4) {
      takeFrom((c) => c.tier >= 2 && !c.crit);
    }
  }

  // Fill any remaining slots gracefully
  while (chosen.length < targetCount) {
    const picked = takeFrom((c) => day > 1 || canPerformKeyWithoutUnownedImaging(c, owned));
    if (!picked) {
      if (!takeFrom(() => true)) break;
    }
  }

  // Order arrival sequence so first patient arrives at 9:00 and criticals don't ALL stack at minute 0
  const ordered = chosen.slice().sort((a, b) => {
    const aCrit = a.crit ? 1 : 0;
    const bCrit = b.crit ? 1 : 0;
    if (aCrit !== bCrit) return aCrit - bCrit;
    return a.tier - b.tier;
  });

  return { cases: ordered, resetUsed };
}

export function buildArrivalTimes(count: number, day: number, rng: Rng = Math.random): number[] {
  const times: number[] = [540]; // 9:00 AM
  let cursor = 540;
  for (let i = 1; i < count; i++) {
    const gap = day === 1 ? 28 + Math.floor(rng() * 8) : 18 + Math.floor(rng() * 12);
    cursor += gap;
    times.push(cursor);
  }
  return times;
}
