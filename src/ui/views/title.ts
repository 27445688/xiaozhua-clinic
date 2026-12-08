import { titleArtSVG } from '../../art/animals';
import { BUILTIN_CASES } from '../../data/cases';
import { loadSavedRun } from '../../engine/state';
import type { GameState, PlayerProfile } from '../../types/clinic';
import { formatTime } from '../format';

export function titleHTML(state: GameState, profile: PlayerProfile): string {
  const saved = loadSavedRun();
  const totalCases = BUILTIN_CASES.length + profile.customCases.length;
  const seenCount = Object.keys(profile.mastery).length;
  const mistakeCount = Object.values(profile.mastery).filter((m) => m.needsReview).length;

  let resumeBtn = '';
  if (saved) {
    const modeLabel = saved.mode === 'endless' ? '无尽坐诊' : '5天挑战';
    const where =
      saved.screen === 'clinic'
        ? `第${saved.day}天 ${formatTime(saved.clock)}`
        : saved.screen === 'summary'
          ? `第${saved.day}天打烊后`
          : '上次结局';
    resumeBtn = `<button class="btn pri" data-act="continueRun">继续营业：${modeLabel} · ${where}</button>`;
  }

  return `<main class="title"><div class="cover">
    <div class="pic">${titleArtSVG()}</div>
    <h1>小爪诊所</h1>
    <p class="sub">硬核兽医临床推理 · ${totalCases} 例随机病例</p>
    <div class="cover-meta">
      <span>病例图鉴 ${seenCount}/${totalCases}</span>
      ${mistakeCount > 0 ? `<span style="color:var(--red);border-color:var(--red)">错题待复盘 ${mistakeCount}</span>` : '<span>零错题积压</span>'}
      ${profile.bestCampaignRep > 0 ? `<span>5天最高口碑 ${profile.bestCampaignRep}</span>` : ''}
      ${profile.bestEndlessDays > 0 ? `<span>无尽最高 ${profile.bestEndlessDays} 天</span>` : ''}
    </div>
    <div class="mode-switch" role="group" aria-label="时钟节奏模式">
      <button class="pill ${state.clockMode === 'realtime' ? 'on' : ''}" data-act="setClockMode" data-v="realtime">执业经营（实时计时）</button>
      <button class="pill ${state.clockMode === 'learning' ? 'on' : ''}" data-act="setClockMode" data-v="learning">学习轻松（仅操作计时）</button>
    </div>
    <div class="btns col">
      ${resumeBtn}
      <div class="btn-row">
        <button class="btn ${saved ? '' : 'pri'}" data-act="newCampaign">开始 5 天执业挑战</button>
        <button class="btn ok" data-act="newEndless">无尽坐诊模式</button>
      </div>
      <div class="btn-row">
        <button class="btn sm" data-act="openCompendium">病例图鉴 · 错题本${mistakeCount > 0 ? ` (${mistakeCount})` : ''}</button>
        <button class="btn sm" data-act="openWorkshop">审阅工坊 · 存档备份</button>
      </div>
      <button class="btn sm" data-act="help">玩法与临床规则说明</button>
    </div>
    <p class="fine">纯静态本地运行，诊中自动存档。病例为教学示例，具体用药与剂量以执业兽医临床判断为准。</p>
  </div></main>`;
}
