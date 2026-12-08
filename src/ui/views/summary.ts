import { EQUIP } from '../../data/items';
import { BAILOUT_AMOUNT, getRentForDay } from '../../engine/state';
import type { CaseDefinition, GameState } from '../../types/clinic';
import { esc, formatSigned, formatYuan, resultTagsHTML } from '../format';

export function summaryHTML(state: GameState, caseMap: Record<string, CaseDefinition>): string {
  const dayResults = state.results.filter((r) => r.day === state.day);
  const netIncome = dayResults.reduce((acc, r) => acc + r.netMoney, 0);
  const rent = getRentForDay(state.day, state.mode);
  const dRep = state.rep - state.dayStartLog.rep0;
  const isFinalCampaignDay = state.mode === 'campaign' && state.day >= state.maxDays;

  const bailoutHTML =
    state.money < 0 && !state.bailoutUsed && !isFinalCampaignDay
      ? `<div class="bailout-banner">
          <div>
            <strong>诊所流动资金告急（当前 ${formatYuan(state.money)}）</strong>
            <div class="br">可申请一次「小微诊所免息周转金」救急，避免资金链断裂。</div>
          </div>
          <button class="btn sm danger" data-act="takeBailout">申请周转金 +${formatYuan(BAILOUT_AMOUNT)}（口碑 −3）</button>
        </div>`
      : '';

  const shopHTML = isFinalCampaignDay
    ? '<p class="mut" style="margin-top:16px">5 天执业挑战已全部完成，无需再购置设备，点击下方查看五维临床总评吧！</p>'
    : `<h2>添置本院设备</h2>
      <p class="mut">现有资金 <strong>${formatYuan(state.money)}</strong>。本院检验仪可免去外送耗时并赚取化验毛利；DR 与 B超无法外送。</p>
      <div class="shop">${EQUIP.map((e) => {
        const own = !!state.owned[e.id];
        return `<div class="item ${own ? 'own' : ''}">
          <b>${esc(e.name)}</b>
          <span>${esc(e.desc)}</span>
          <button class="btn sm ${own ? '' : 'pri'}" data-act="buy" data-v="${e.id}" ${own || state.money < e.price ? 'disabled' : ''}>${own ? '已配齐' : formatYuan(e.price)}</button>
        </div>`;
      }).join('')}</div>`;

  return `<div class="page"><div class="paper">
    <span class="stamp">第${state.day}天 打烊</span>
    <h1>今日经营与临床日报</h1>
    <p>今日诊疗净收 ${formatYuan(netIncome)} · 房租水电 −${formatYuan(rent)} · 口碑 ${formatSigned(dRep)}（当前 ${state.rep}）</p>
    ${bailoutHTML}
    <div class="scroll">
      <table>
        <thead><tr><th>病例</th><th>临床评价</th><th class="num">净入账</th><th class="num">口碑</th></tr></thead>
        <tbody>${dayResults
          .map((r) => {
            const c = caseMap[r.caseId];
            return `<tr>
              <td><b>${esc(r.petName)}</b> <span class="br">${esc(r.breed)}</span><br><span class="br">${esc(c?.dxCorrect ?? r.caseId)}</span></td>
              <td>${resultTagsHTML(r)}</td>
              <td class="num">${formatYuan(r.netMoney)}</td>
              <td class="num">${formatSigned(r.rep)}</td>
            </tr>`;
          })
          .join('')}</tbody>
      </table>
    </div>
    ${shopHTML}
    <div class="btns">
      ${state.mode === 'endless' ? '<button class="btn" data-act="finishEndless">见好就收 · 结业总评</button>' : ''}
      <button class="btn pri" data-act="nextday">${isFinalCampaignDay ? '查看 5 天总评与雷达图' : `开启第${state.day + 1}天`}</button>
    </div>
  </div></div>`;
}
