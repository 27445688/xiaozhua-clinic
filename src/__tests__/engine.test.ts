import { describe, expect, it } from 'vitest';
import { BUILTIN_CASES, buildCaseMap } from '../data/cases';
import { TESTS } from '../data/items';
import { defaultProfile, exportProfileBackup, importProfileBackup } from '../engine/profile';
import { draftDayCases, instantiatePatient } from '../engine/randomizer';
import {
  advanceMinutes,
  buyEquipment,
  callInPatient,
  checkTestAvailability,
  createFreshState,
  finishConsult,
  performAction,
  startDay,
  takeBailoutLoan,
} from '../engine/state';

function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Randomization & Clinic State Engine', () => {
  const noopToast = () => {};
  const caseMap = buildCaseMap();

  it('instantiates varied personas, complaints, and dx pools across runs', () => {
    const c01 = caseMap['c01'];
    const names = new Set<string>();
    const complaints = new Set<string>();
    const dxSets = new Set<string>();

    for (let seed = 1; seed <= 30; seed++) {
      const p = instantiatePatient(c01, 1, 540, 0, seededRng(seed));
      expect(p.dxOptions.length).toBe(6);
      expect(p.dxOptions[p.dxCorrectIdx]).toBe(c01.dxCorrect);
      names.add(p.name);
      complaints.add(p.complaint);
      dxSets.add(p.dxOptions.slice().sort().join('|'));
    }

    expect(names.size).toBeGreaterThanOrEqual(2);
    expect(complaints.size).toBeGreaterThanOrEqual(2);
    expect(dxSets.size).toBeGreaterThanOrEqual(2);
  });

  it('drafts 15 distinct non-repeating cases across a 5-day campaign', () => {
    const profile = defaultProfile();
    const used: string[] = [];
    const seen = new Set<string>();
    const rng = seededRng(42);
    const expectedPerDay = [2, 3, 3, 3, 4];

    for (let day = 1; day <= 5; day++) {
      const { cases } = draftDayCases(day, 'campaign', BUILTIN_CASES, used, profile, {}, rng);
      expect(cases.length).toBe(expectedPerDay[day - 1]);
      for (const c of cases) {
        expect(seen.has(c.id)).toBe(false);
        seen.add(c.id);
        used.push(c.id);
      }
    }
    expect(seen.size).toBe(15);
  });

  it('supports send-out lab passthrough (zero clinic margin) and blocks unowned imaging', () => {
    const state = createFreshState('campaign', 'learning', true);
    const profile = defaultProfile();
    startDay(state, profile, noopToast, seededRng(10), 'c11'); // cat diabetes
    const p = state.patients[state.waiting[0]];
    callInPatient(state, p.instanceId);

    const chem = TESTS.find((t) => t.id === 't_chem')!;
    const xray = TESTS.find((t) => t.id === 't_xray')!;
    expect(checkTestAvailability(chem, state, p)).toBe('sendout');
    expect(checkTestAvailability(xray, state, p)).toBe('eq');

    const res = performAction(state, 't_chem', caseMap, profile, noopToast);
    expect(res.changed).toBe(true);
    expect(p.sendOutCount).toBe(1);
    expect(p.spent).toBe(chem.cost);
    expect(p.reagentSpent).toBe(chem.cost); // pass-through -> 0 clinic margin
  });

  it('penalizes over-testing irrelevant labs and rewards precise diagnosis', () => {
    const profile = defaultProfile();

    // Case 1: Precise testing on c02 (cat ear mites)
    const s1 = createFreshState('campaign', 'learning', true);
    startDay(s1, profile, noopToast, seededRng(7), 'c02');
    callInPatient(s1, s1.waiting[0]);
    performAction(s1, 't_ear', caseMap, profile, noopToast);
    const p1 = s1.patients[s1.cur!];
    const bestIdx = caseMap['c02'].tx.findIndex((t) => t.grade === 'best');
    const r1 = finishConsult(s1, 'right', bestIdx, caseMap, profile).result;
    expect(r1.preciseBonus).toBe(true);
    expect(r1.irrelevantCount).toBe(0);
    expect(r1.testScore).toBe(100);
    expect(r1.netMoney).toBe(p1.spent - p1.reagentSpent + caseMap['c02'].tx[bestIdx].fee);

    // Case 2: Spamming irrelevant tests (fecal + coag) on c02
    const s2 = createFreshState('campaign', 'learning', true);
    startDay(s2, profile, noopToast, seededRng(7), 'c02');
    callInPatient(s2, s2.waiting[0]);
    performAction(s2, 't_ear', caseMap, profile, noopToast);
    performAction(s2, 't_fecal', caseMap, profile, noopToast);
    performAction(s2, 't_coag', caseMap, profile, noopToast);
    const r2 = finishConsult(s2, 'right', bestIdx, caseMap, profile).result;
    expect(r2.preciseBonus).toBe(false);
    expect(r2.irrelevantCount).toBe(2);
    expect(r2.rep).toBeLessThan(r1.rep);
    expect(r2.testScore).toBeLessThan(r1.testScore);
  });

  it('triggers critical abandonment even with sofa if critical patient waits too long', () => {
    const profile = defaultProfile();
    const state = createFreshState('campaign', 'realtime', true);
    state.owned.sofa = true;
    startDay(state, profile, noopToast, seededRng(3), 'c12'); // GDV crit=45
    const id = state.waiting[0];
    // Advance 60 minutes (> 45 * 1.25 = 56)
    advanceMinutes(state, 60, caseMap, profile, noopToast);
    expect(state.patients[id].st).toBe('left');
    expect(state.results[0].rep).toBe(-8);
  });

  it('handles equipment purchase and one-time bailout loan properly', () => {
    const state = createFreshState('campaign', 'realtime', true);
    expect(buyEquipment(state, 'ua', noopToast)).toBe(true);
    expect(state.owned.ua).toBe(true);
    expect(state.money).toBe(600);

    state.money = -200;
    expect(takeBailoutLoan(state, noopToast)).toBe(true);
    expect(state.money).toBe(800);
    expect(state.rep).toBe(47);
    expect(state.bailoutUsed).toBe(true);

    // Cannot abuse bailout twice
    state.money = -100;
    expect(takeBailoutLoan(state, noopToast)).toBe(false);
  });

  it('round-trips profile backup code cleanly', () => {
    const p = defaultProfile();
    p.bestCampaignRep = 92;
    p.bestEndlessDays = 9;
    const code = exportProfileBackup(p);
    expect(code.startsWith('XZ2:')).toBe(true);
    const restored = importProfileBackup(code);
    expect(restored.error).toBeUndefined();
    expect(restored.profile?.bestCampaignRep).toBe(92);
    expect(restored.profile?.bestEndlessDays).toBe(9);
  });
});
