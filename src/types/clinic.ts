export type Species = 'dog' | 'cat' | 'rabbit';

export type ClinicalSystem =
  | 'infectious'
  | 'gi'
  | 'urinary'
  | 'endo_cardio'
  | 'derm_neuro'
  | 'tox'
  | 'exotic';

export type HistoryId =
  | 'h_onset'
  | 'h_eat'
  | 'h_gi'
  | 'h_uri'
  | 'h_vax'
  | 'h_diet'
  | 'h_env'
  | 'h_med'
  | 'h_repro';

export type ExamId =
  | 'p_vital'
  | 'p_mm'
  | 'p_heart'
  | 'p_abd'
  | 'p_head'
  | 'p_skin'
  | 'p_ln'
  | 'p_neuro';

export type TestId =
  | 't_fecal'
  | 't_smear'
  | 't_ear'
  | 't_skin'
  | 't_snap'
  | 't_pl'
  | 't_fluid'
  | 't_coag'
  | 't_cbc'
  | 't_chem'
  | 't_ua'
  | 't_xray'
  | 't_us';

export type ActionId = HistoryId | ExamId | TestId;

export type EquipId = 'cbc' | 'ua' | 'chem' | 'xray' | 'us' | 'sofa' | 'assist';

export type TreatmentGrade = 'best' | 'ok' | 'wrong' | 'harm';

export type GameMode = 'campaign' | 'endless' | 'practice';

export type ClockMode = 'realtime' | 'learning';

export type AnimalExtra =
  | 'puppy'
  | 'kitten'
  | 'stripes'
  | 'patchy'
  | 'round'
  | 'beagle'
  | 'beard'
  | 'long'
  | 'corgi'
  | 'points'
  | 'blueeye'
  | 'curly'
  | 'calico'
  | 'old'
  | 'gsd'
  | 'bichon'
  | 'frenchie'
  | 'shiba'
  | 'tuxedo'
  | 'siamese'
  | 'spot'
  | 'lionhead'
  | 'white';

export interface AnimalLook {
  sp: Species;
  fur: string;
  light?: string;
  ear?: 'floppy' | 'pointy' | 'fold' | 'lop' | 'upright';
  extra?: AnimalExtra[];
}

export interface HistoryItem {
  id: HistoryId;
  label: string;
  t: number;
  kind: 'h';
}

export interface ExamItem {
  id: ExamId;
  label: string;
  t: number;
  kind: 'p';
}

export interface TestItem {
  id: TestId;
  label: string;
  sub: string;
  t: number;
  cost: number;
  reagentCost: number;
  eq: EquipId | null;
  canSendOut: boolean;
  kind: 't';
}

export type ClinicActionItem = HistoryItem | ExamItem | TestItem;

export interface EquipmentItem {
  id: EquipId;
  name: string;
  price: number;
  desc: string;
  category: 'lab' | 'imaging' | 'clinic';
}

export interface TreatmentOption {
  text: string;
  grade: TreatmentGrade;
  fee: number;
}

export interface CaseVariant {
  name: string;
  breed: string;
  age: string;
  sex: string;
  weight: string;
  look: AnimalLook;
  owner: string;
  budgetMod?: number;
  patienceMod?: number;
  histOverride?: Partial<Record<HistoryId, string>>;
}

export interface CaseDefinition {
  id: string;
  system: ClinicalSystem;
  tier: 1 | 2 | 3;
  species: Species;
  examTags: string[];
  crit?: number;
  worsen?: string;
  patience: number;
  budget: number;
  variants: CaseVariant[];
  complaints: string[];
  hist: Partial<Record<HistoryId, string | string[]>>;
  pe: Partial<Record<ExamId, string>>;
  tests: Partial<Record<TestId, string>>;
  key: ActionId[];
  relevantTests: TestId[];
  essentialHist: HistoryId[];
  essentialPe: ExamId[];
  dxCorrect: string;
  dxCore: string[];
  dxExtra: string[];
  tx: TreatmentOption[];
  explain: string;
  reviewNote?: string;
}

export interface RevealedAction {
  id: ActionId;
  at: number;
  sendOut?: boolean;
  irrelevant?: boolean;
}

export interface PatientNote {
  at: number;
  text: string;
  urgent?: boolean;
}

export interface InstantiatedPatient {
  instanceId: string;
  caseId: string;
  day: number;
  arrive: number;
  variantIdx: number;
  name: string;
  species: Species;
  breed: string;
  age: string;
  sex: string;
  weight: string;
  look: AnimalLook;
  owner: string;
  patience: number;
  budget: number;
  complaint: string;
  histAnswers: Record<HistoryId, string>;
  dxOptions: string[];
  dxCorrectIdx: number;
  txOrder: number[];
  st: 'pending' | 'waiting' | 'consult' | 'done' | 'left';
  waited: number;
  spent: number;
  reagentSpent: number;
  sendOutCount: number;
  irrelevantTests: TestId[];
  rev: RevealedAction[];
  notes: PatientNote[];
  warned: boolean;
  hint: boolean;
  critAlerted: boolean;
  dxAt?: number;
}

export interface CaseResult {
  instanceId: string;
  caseId: string;
  day: number;
  petName: string;
  breed: string;
  kind: 'right' | 'wrong' | 'refer' | 'left';
  grade: TreatmentGrade | null;
  keyOK: boolean;
  delayed: boolean;
  dxChosen: string | null;
  testRevenue: number;
  reagentCost: number;
  fee: number;
  netMoney: number;
  rep: number;
  irrelevantCount: number;
  preciseBonus: boolean;
  histScore: number;
  testScore: number;
  triageScore: number;
  dxScore: number;
  txScore: number;
  lines: string[];
}

export interface RadarScores {
  history: number;
  testing: number;
  triage: number;
  diagnosis: number;
  treatment: number;
}

export type ModalState =
  | { type: 'help'; first?: boolean }
  | { type: 'intro' }
  | { type: 'pause' }
  | { type: 'peek' }
  | { type: 'swap'; targetId: string }
  | { type: 'dx'; sel: number | 'refer' | null; showChart: boolean }
  | { type: 'tx'; sel: number | null; showChart: boolean }
  | { type: 'result'; result: CaseResult }
  | { type: 'bailout' };

export type ScreenType =
  | 'title'
  | 'clinic'
  | 'summary'
  | 'end'
  | 'compendium'
  | 'workshop';

export interface GameState {
  v: 2;
  mode: GameMode;
  clockMode: ClockMode;
  screen: ScreenType;
  day: number;
  maxDays: number;
  money: number;
  rep: number;
  bailoutUsed: boolean;
  owned: Partial<Record<EquipId, boolean>>;
  results: CaseResult[];
  clock: number;
  dayRoster: Record<number, string[]>;
  patients: Record<string, InstantiatedPatient>;
  waiting: string[];
  cur: string | null;
  tab: 'h' | 'p' | 't' | 'r';
  modal: ModalState | null;
  dayStartLog: { rep0: number; money0: number };
  seenHelp: boolean;
  usedCaseIds: string[];
  practiceCaseId?: string;
}

export interface CaseMasteryRecord {
  caseId: string;
  seen: number;
  correct: number;
  bestTx: number;
  wrong: number;
  lastOutcome: 'best' | 'ok' | 'wrong' | 'harm' | 'refer' | 'left';
  lastPlayedAt: number;
  needsReview: boolean;
}

export interface RunHistoryRecord {
  date: number;
  mode: GameMode;
  clockMode: ClockMode;
  days: number;
  rep: number;
  grade: string;
  correct: number;
  total: number;
  radar: RadarScores;
}

export interface PlayerProfile {
  v: 2;
  muted: boolean;
  defaultClockMode: ClockMode;
  compendiumUnlockAll: boolean;
  mastery: Record<string, CaseMasteryRecord>;
  runs: RunHistoryRecord[];
  bestEndlessDays: number;
  bestCampaignRep: number;
  customCases: CaseDefinition[];
}
