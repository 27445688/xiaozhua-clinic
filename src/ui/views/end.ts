import { radarChartSVG } from '../../art/icons';
import { ITEM_MAP } from '../../data/items';
import { computeRadarScores } from '../../engine/profile';
import { computeFinalGrade } from '../../engine/state';
import type { CaseDefinition, GameState } from '../../types/clinic';
import { esc, fmtClinical, formatYuan, resultTagsHTML } from '../format';

export function endHTML(state: GameState, caseMap: Record<string, CaseDefinition>): string {
  const results = state.results;
  const right = results.filter((r) => r.kind === 'right').length;
  const best = results.filter((r) => r.grade === 'best').length;
  const left = results.filter((r) => r.kind === 'left').length;
  const netInc = results.reduce((acc, r) => acc + r.netMoney, 0);
  const [grade, title, desc] = computeFinalGrade(state.rep);
  const radar = computeRadarScores(results);

  return `<div class="page"><div class="paper">
    <div class="grade-wrap">
      <div>
        <div class="grade">
          <span class="stamp ${state.rep >= 55 ? 'ok' : ''}">${grade}</span>
          <div>
            <h1>${title}</h1>
            <p>${desc}</p>
            <p class="mut">${state.mode === 'endless' ? `无尽坐诊共营业 ${state.day} 天` : '5 天执业挑战完成'} · ${state.clockMode === 'learning' ? '学习模式' : '执业计时模式'}</p>
          </div>
        </div>
        <div class="stats">
          <div class="stat"><b>${state.rep}</b><span>最终口碑</span></div>
          <div class="stat"><b>${right}/${results.length}</b><span>诊断正确</span></div>
          <div class="stat"><b>${best}</b><span>最佳处置</span></div>
          <div class="stat"><b>${left}</b><span>候诊流失</span></div>
          <div class="stat"><b>${formatYuan(netInc)}</b><span>累计诊疗净收</span></div>
        </div>
      </div>
      <div>${radarChartSVG(radar)}</div>
    </div>

    <h2>本局病例复盘（已同步至图鉴与错题本）</h2>
    ${results
      .map((r) => {
        const c = caseMap[r.caseId];
        if (!c) return '';
        const bestTx = c.tx.find((t) => t.grade === 'best') ?? c.tx[0];
        return `<details>
          <summary><b>第${r.day}天 · ${esc(r.petName)}</b>（${esc(r.breed)}）${resultTagsHTML(r)}</summary>
          <p><b>确诊诊断：</b>${esc(c.dxCorrect)}</p>
          <p><b>关键检查：</b>${c.key.map((x) => esc(ITEM_MAP[x]?.label ?? x)).join('、')}</p>
          <p><b>最佳处置：</b>${fmtClinical(bestTx.text)}</p>
          <p>${fmtClinical(c.explain)}</p>
          <p><button class="btn xs" data-act="practiceCase" data-v="${c.id}">换个变体单练此病</button></p>
        </details>`;
      })
      .join('')}

    <div class="btns">
      <button class="btn" data-act="openCompendium">前往病例图鉴 & 错题本</button>
      <button class="btn" data-act="goTitle">回到标题</button>
      <button class="btn pri" data-act="again">开启新一局（重新随机排班）</button>
    </div>
  </div></div>`;
}
