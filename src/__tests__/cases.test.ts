import { describe, expect, it } from 'vitest';
import { BUILTIN_CASES } from '../data/cases';
import { ITEM_MAP } from '../data/items';
import { canPerformKeyWithoutUnownedImaging, getMinKeyTestCost } from '../engine/randomizer';
import { validateCaseDefinition } from '../engine/review';

describe('Clinical case library validation (32 precision cases)', () => {
  it('contains at least 32 unique cases covering dogs, cats, and rabbits', () => {
    expect(BUILTIN_CASES.length).toBeGreaterThanOrEqual(32);
    const ids = new Set(BUILTIN_CASES.map((c) => c.id));
    expect(ids.size).toBe(BUILTIN_CASES.length);

    const species = new Set(BUILTIN_CASES.map((c) => c.species));
    expect(species.has('dog')).toBe(true);
    expect(species.has('cat')).toBe(true);
    expect(species.has('rabbit')).toBe(true);
  });

  it('passes strict clinical schema validation for every case', () => {
    for (const c of BUILTIN_CASES) {
      const res = validateCaseDefinition(c);
      expect(res.errors, `Case ${c.id} (${c.dxCorrect}) errors: ${res.errors.join('; ')}`).toEqual([]);
      expect(res.valid).toBe(true);
    }
  });

  it('provides multiple clinically consistent variants & complaint phrasings for replayability', () => {
    for (const c of BUILTIN_CASES) {
      expect(c.variants.length, `Case ${c.id} should have >=2 variants`).toBeGreaterThanOrEqual(2);
      expect(c.complaints.length, `Case ${c.id} should have >=2 complaints`).toBeGreaterThanOrEqual(2);
      const dxAll = new Set([c.dxCorrect, ...c.dxCore, ...c.dxExtra]);
      expect(dxAll.size, `Case ${c.id} should have >=7 unique dx choices for dynamic sampling`).toBeGreaterThanOrEqual(7);
    }
  });

  it('guarantees every variant can afford at least one key check', () => {
    for (const c of BUILTIN_CASES) {
      const minKeyCost = getMinKeyTestCost(c);
      for (const v of c.variants) {
        const worstBudget = c.budget * (v.budgetMod ?? 1) * 0.95;
        expect(
          worstBudget,
          `Case ${c.id} variant ${v.name} worst budget (${worstBudget}) < minKeyCost (${minKeyCost})`,
        ).toBeGreaterThanOrEqual(minKeyCost);
      }
    }
  });

  it('has enough Day-1 solvable Tier-1 dog & cat cases without unowned imaging', () => {
    const t1Dogs = BUILTIN_CASES.filter(
      (c) => c.tier === 1 && !c.crit && c.species === 'dog' && canPerformKeyWithoutUnownedImaging(c, {}),
    );
    const t1Cats = BUILTIN_CASES.filter(
      (c) => c.tier === 1 && !c.crit && c.species === 'cat' && canPerformKeyWithoutUnownedImaging(c, {}),
    );
    expect(t1Dogs.length).toBeGreaterThanOrEqual(2);
    expect(t1Cats.length).toBeGreaterThanOrEqual(2);
  });

  it('never assigns rabbit-inapplicable tests (t_snap/t_pl) as rabbit keys', () => {
    for (const c of BUILTIN_CASES.filter((x) => x.species === 'rabbit')) {
      expect(c.key).not.toContain('t_snap');
      expect(c.key).not.toContain('t_pl');
    }
  });

  it('has valid pe/tests keys referencing ITEM_MAP', () => {
    for (const c of BUILTIN_CASES) {
      for (const k of Object.keys(c.pe)) {
        expect(ITEM_MAP[k]?.kind, `${c.id} invalid pe ${k}`).toBe('p');
      }
      for (const k of Object.keys(c.tests)) {
        expect(ITEM_MAP[k]?.kind, `${c.id} invalid test ${k}`).toBe('t');
      }
    }
  });
});
