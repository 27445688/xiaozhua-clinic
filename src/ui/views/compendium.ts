import { animalSVG } from '../../art/animals';
import { BUILTIN_CASES } from '../../data/cases';
import { ITEM_MAP, SPECIES_LABELS, SYSTEM_LABELS } from '../../data/items';
import type { ClinicalSystem, PlayerProfile, Species } from '../../types/clinic';
import { esc, fmtClinical } from '../format';

export interface CompendiumFilter {
  system: ClinicalSystem | 'all';
  species: Species | 'all';
  status: 'all' | 'mistake' | 'mastered' | 'unseen';
}

export function compendiumHTML(profile: PlayerProfile, filter: CompendiumFilter): string {
  const allCases = [...BUILTIN_CASES, ...profile.customCases];
  const seenCount = Object.keys(profile.mastery).length;
  const mistakeCases = allCases.filter((c) => profile.mastery[c.id]?.needsReview);
  const masteredCount = allCases.filter(
    (c) => profile.mastery[c.id] && !profile.mastery[c.id].needsReview && profile.mastery[c.id].correct > 0,
  ).length;

  const filtered = allCases.filter((c) => {
    if (filter.system !== 'all' && c.system !== filter.system) return false;
    if (filter.species !== 'all' && c.species !== filter.species) return false;
    const rec = profile.mastery[c.id];
    if (filter.status === 'mistake' && !rec?.needsReview) return false;
    if (filter.status === 'mastered' && !(rec && !rec.needsReview && rec.correct > 0)) return false;
    if (filter.status === 'unseen' && rec) return false;
    return true;
  });

  const sysEntries = Object.entries(SYSTEM_LABELS) as [ClinicalSystem, string][];

  return `<div class="page"><div class="paper">
    <div class="btns between" style="margin-top:0">
      <div>
        <h1 style="margin:0">病例图鉴与错题本</h1>
        <p class="mut" style="margin:4px 0 0">共 ${allCases.length} 例临床病例 · 已遇 ${seenCount} 例 · 已掌握 ${masteredCount} 例 · 待复盘错题 <strong style="color:var(--red)">${mistakeCases.length}</strong> 例</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn sm" data-act="toggleUnlockAll">${profile.compendiumUnlockAll ? '🙈 恢复未遇遮挡' : '📖 学习模式：展开全部解析'}</button>
        <button class="btn sm" data-act="goTitle">返回标题</button>
      </div>
    </div>

    <div class="btns" style="justify-content:flex-start;margin-top:12px">
      <button class="btn sm pri" data-act="practiceRandom">🎲 全库随机单练一例</button>
      <button class="btn sm danger" data-act="practiceMistake" ${mistakeCases.length === 0 ? 'disabled' : ''}>🎯 专攻错题随机一例（${mistakeCases.length}）</button>
    </div>

    <div class="filters" aria-label="状态筛选">
      <button class="flt ${filter.status === 'all' ? 'on' : ''}" data-act="fltStatus" data-v="all">全部 (${allCases.length})</button>
      <button class="flt ${filter.status === 'mistake' ? 'on' : ''}" data-act="fltStatus" data-v="mistake">错题待复盘 (${mistakeCases.length})</button>
      <button class="flt ${filter.status === 'mastered' ? 'on' : ''}" data-act="fltStatus" data-v="mastered">已掌握 (${masteredCount})</button>
      <button class="flt ${filter.status === 'unseen' ? 'on' : ''}" data-act="fltStatus" data-v="unseen">尚未遇见 (${allCases.length - seenCount})</button>
      <span style="width:10px"></span>
      <button class="flt ${filter.species === 'all' ? 'on' : ''}" data-act="fltSpecies" data-v="all">全物种</button>
      ${(['dog', 'cat', 'rabbit'] as Species[])
        .map(
          (sp) =>
            `<button class="flt ${filter.species === sp ? 'on' : ''}" data-act="fltSpecies" data-v="${sp}">${SPECIES_LABELS[sp]}</button>`,
        )
        .join('')}
    </div>

    <div class="filters" aria-label="科室筛选">
      <button class="flt ${filter.system === 'all' ? 'on' : ''}" data-act="fltSystem" data-v="all">全科室</button>
      ${sysEntries
        .map(
          ([k, label]) =>
            `<button class="flt ${filter.system === k ? 'on' : ''}" data-act="fltSystem" data-v="${k}">${label}</button>`,
        )
        .join('')}
    </div>

    ${
      filtered.length === 0
        ? '<p class="mut" style="padding:20px 0;text-align:center">当前筛选条件下没有病例。</p>'
        : `<div class="dex-grid">${filtered
            .map((c) => {
              const rec = profile.mastery[c.id];
              const unlocked = !!rec || profile.compendiumUnlockAll;
              const isWrong = !!rec?.needsReview;
              const isMastered = !!rec && !rec.needsReview && rec.correct > 0;
              const cls = isWrong ? 'wrong' : isMastered ? 'mastered' : unlocked ? '' : 'locked';
              const look = c.variants[0].look;
              const bestTx = c.tx.find((t) => t.grade === 'best') ?? c.tx[0];

              return `<article class="dex-card ${cls}">
                <div class="dex-top">
                  <div>${animalSVG(look, isMastered ? 'happy' : 'sick')}</div>
                  <div>
                    <h3>${unlocked ? esc(c.dxCorrect) : '？？？未解锁病例'}</h3>
                    <div class="dex-tags">
                      <span class="tg n">${SPECIES_LABELS[c.species]}</span>
                      <span class="tg n">${SYSTEM_LABELS[c.system]}</span>
                      <span class="tg n">T${c.tier}</span>
                      ${c.crit ? '<span class="tg r">急症</span>' : ''}
                      ${isWrong ? '<span class="tg r">待复盘</span>' : isMastered ? '<span class="tg g">已掌握</span>' : ''}
                    </div>
                  </div>
                </div>
                ${
                  unlocked
                    ? `<p class="dex-explain"><strong>关键检查：</strong>${c.key.map((k) => esc(ITEM_MAP[k]?.label ?? k)).join('、')}<br><strong>核心解析：</strong>${fmtClinical(c.explain)}</p>
                       <details style="border:0;padding:0"><summary style="padding:2px 0;min-height:28px;font-size:13.5px;color:var(--green)">查看最佳处置与变体（${c.variants.length}套外壳）</summary><p style="font-size:13px">${fmtClinical(bestTx.text)}</p></details>`
                    : '<p class="dex-explain">接诊过此病后将自动记录完整执兽解析，或直接点击下方「单练此例」提前挑战！</p>'
                }
                <div class="dex-actions">
                  <span class="br">${rec ? `接诊 ${rec.seen} 次 · 对 ${rec.correct}` : '未接诊过'}</span>
                  <button class="btn xs pri" data-act="practiceCase" data-v="${c.id}">随机变体单练</button>
                </div>
              </article>`;
            })
            .join('')}</div>`
    }
  </div></div>`;
}
