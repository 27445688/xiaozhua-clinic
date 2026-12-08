import type {
  CaseDefinition,
  CaseResult,
  PlayerProfile,
  RadarScores,
  RunHistoryRecord,
} from '../types/clinic';

const PROFILE_KEY = 'xiaozhua-profile-v2';

export function defaultProfile(): PlayerProfile {
  return {
    v: 2,
    muted: false,
    defaultClockMode: 'realtime',
    compendiumUnlockAll: false,
    mastery: {},
    runs: [],
    bestEndlessDays: 0,
    bestCampaignRep: 0,
    customCases: [],
  };
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return defaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    if (!parsed || parsed.v !== 2) return defaultProfile();
    return {
      ...defaultProfile(),
      ...parsed,
      mastery: parsed.mastery ?? {},
      runs: Array.isArray(parsed.runs) ? parsed.runs.slice(0, 30) : [],
      customCases: Array.isArray(parsed.customCases) ? parsed.customCases : [],
    };
  } catch {
    return defaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function recordCaseOutcome(profile: PlayerProfile, result: CaseResult): PlayerProfile {
  const prev = profile.mastery[result.caseId];
  const isRight = result.kind === 'right';
  const isBest = isRight && result.grade === 'best';
  const isGood = isRight && (result.grade === 'best' || result.grade === 'ok');
  const lastOutcome =
    result.kind === 'right' && result.grade
      ? result.grade
      : result.kind === 'refer'
        ? 'refer'
        : result.kind === 'left'
          ? 'left'
          : 'wrong';

  const next = {
    caseId: result.caseId,
    seen: (prev?.seen ?? 0) + 1,
    correct: (prev?.correct ?? 0) + (isRight ? 1 : 0),
    bestTx: (prev?.bestTx ?? 0) + (isBest ? 1 : 0),
    wrong: (prev?.wrong ?? 0) + (isGood ? 0 : 1),
    lastOutcome,
    lastPlayedAt: Date.now(),
    needsReview: isGood ? (prev?.needsReview ? !isBest : false) : true,
  } as const;

  const updated: PlayerProfile = {
    ...profile,
    mastery: {
      ...profile.mastery,
      [result.caseId]: { ...next },
    },
  };
  saveProfile(updated);
  return updated;
}

export function computeRadarScores(results: CaseResult[]): RadarScores {
  if (results.length === 0) {
    return { history: 0, testing: 0, triage: 0, diagnosis: 0, treatment: 0 };
  }
  const avg = (fn: (r: CaseResult) => number) =>
    Math.round(results.reduce((acc, r) => acc + fn(r), 0) / results.length);
  return {
    history: avg((r) => r.histScore),
    testing: avg((r) => r.testScore),
    triage: avg((r) => r.triageScore),
    diagnosis: avg((r) => r.dxScore),
    treatment: avg((r) => r.txScore),
  };
}

export function recordRunCompletion(profile: PlayerProfile, run: RunHistoryRecord): PlayerProfile {
  const runs = [run, ...profile.runs].slice(0, 20);
  const bestCampaignRep =
    run.mode === 'campaign'
      ? Math.max(profile.bestCampaignRep, run.rep)
      : profile.bestCampaignRep;
  const bestEndlessDays =
    run.mode === 'endless'
      ? Math.max(profile.bestEndlessDays, run.days)
      : profile.bestEndlessDays;
  const updated: PlayerProfile = {
    ...profile,
    runs,
    bestCampaignRep,
    bestEndlessDays,
  };
  saveProfile(updated);
  return updated;
}

export function exportProfileBackup(profile: PlayerProfile): string {
  const payload = JSON.stringify({ app: 'xiaozhua-clinic', exportedAt: Date.now(), profile });
  const bytes = new TextEncoder().encode(payload);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return 'XZ2:' + btoa(bin);
}

export function importProfileBackup(code: string): { profile?: PlayerProfile; error?: string } {
  const trimmed = code.trim();
  try {
    let jsonStr = trimmed;
    if (trimmed.startsWith('XZ2:')) {
      const bin = atob(trimmed.slice(4));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      jsonStr = new TextDecoder().decode(bytes);
    }
    const parsed = JSON.parse(jsonStr) as { app?: string; profile?: PlayerProfile };
    const candidate = parsed.profile ?? (parsed as unknown as PlayerProfile);
    if (!candidate || candidate.v !== 2 || typeof candidate.mastery !== 'object') {
      return { error: '存档码格式不正确或版本不兼容。' };
    }
    const merged: PlayerProfile = {
      ...defaultProfile(),
      ...candidate,
      mastery: candidate.mastery ?? {},
      runs: Array.isArray(candidate.runs) ? candidate.runs.slice(0, 20) : [],
      customCases: Array.isArray(candidate.customCases) ? candidate.customCases : [],
    };
    saveProfile(merged);
    return { profile: merged };
  } catch {
    return { error: '无法解析该存档码，请确认完整复制了整段字符串。' };
  }
}

export function upsertCustomCase(profile: PlayerProfile, c: CaseDefinition): PlayerProfile {
  const rest = profile.customCases.filter((x) => x.id !== c.id);
  const updated: PlayerProfile = {
    ...profile,
    customCases: [...rest, c],
  };
  saveProfile(updated);
  return updated;
}

export function removeCustomCase(profile: PlayerProfile, id: string): PlayerProfile {
  const updated: PlayerProfile = {
    ...profile,
    customCases: profile.customCases.filter((x) => x.id !== id),
  };
  saveProfile(updated);
  return updated;
}
