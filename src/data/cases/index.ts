import type { CaseDefinition } from '../../types/clinic';
import { INFECTIOUS_CASES } from './infectious';
import { GI_HEPATO_CASES } from './gi-hepato';
import { URINARY_REPRO_CASES } from './urinary-repro';
import { ENDO_CARDIO_CASES } from './endo-cardio';
import { DERM_NEURO_TOX_CASES } from './derm-neuro-tox';
import { EXOTIC_CASES } from './exotic';

export const BUILTIN_CASES: CaseDefinition[] = [
  ...INFECTIOUS_CASES,
  ...GI_HEPATO_CASES,
  ...URINARY_REPRO_CASES,
  ...ENDO_CARDIO_CASES,
  ...DERM_NEURO_TOX_CASES,
  ...EXOTIC_CASES,
];

export function buildCaseMap(customCases: CaseDefinition[] = []): Record<string, CaseDefinition> {
  const map: Record<string, CaseDefinition> = {};
  for (const c of BUILTIN_CASES) map[c.id] = c;
  for (const c of customCases) map[c.id] = c;
  return map;
}
