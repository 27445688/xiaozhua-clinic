import { animalSVG } from '../../art/animals';
import { EQUIP, ITEM_MAP, SYSTEM_LABELS } from '../../data/items';
import {
  BASE_RENT,
  clamp,
  getAnswerText,
  getMaxPatience,
  getTodayIds,
  GRADE_META,
  SEC_PER_GAME_MIN,
} from '../../engine/state';
import type { CaseDefinition, GameState, InstantiatedPatient } from '../../types/clinic';
import { esc, fmtClinical, formatSigned, formatTime, formatYuan } from '../format';

const HELP_HTML = `<ol>
  <li><strong>双模式时钟</strong>：执业经营模式下现实 ${SEC_PER_GAME_MIN} 秒 ＝ 诊所 1 分钟，但打开「下诊断 / 选处置」时自动暂停计时方便细读；学习模式下仅诊疗操作推进时间，无倒计时压迫。</li>
  <li><strong>急症优先分诊</strong>：候诊主人等太久会离开，危重急症拖延过久会恶化甚至抱去急诊中心。随时可把常规病人先请回候诊区。</li>
  <li><strong>精准检查与外送</strong>：血常规/生化/尿检若未购设备可<strong>「外送化验」</strong>（耗时增加、无毛利）；X光与B超无法外送。避免开具与病情无关的化验，精准检查可获口碑加成！</li>
  <li><strong>关键检查与病历对照</strong>：下诊断前请完成至少一项关键检查，否则算“蒙对”。诊断与处置界面均可随时展开<strong>病历对照面板</strong>核对数据。</li>
  <li><strong>设备成长与复盘</strong>：每日打烊扣除 ${formatYuan(BASE_RENT)} 基础房租水电，收益用于购置本院设备。所有遇过的病例都会收入<strong>图鉴与错题本</strong>随时专项重练。</li>
</ol><p class="fine">病例为教学示例，具体临床用药和剂量以执业兽医判断为准。</p>`;

function card(html: string, wide = false): string {
  return `<div class="card ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
}

function chartReferenceHTML(p: InstantiatedPatient, c: CaseDefinition): string {
  const items = p.rev
    .map((r) => `<li><b>${esc(ITEM_MAP[r.id].label)}：</b>${fmtClinical(getAnswerText(r.id, p, c))}</li>`)
    .concat(p.notes.map((n) => `<li><b style="color:var(--red)">病情变化：</b>${esc(n.text)}</li>`));

  return `<aside class="ref-box">
    <h3><span>📋 当前病历对照</span><span class="br">${esc(p.breed)} · ${esc(p.age)} · ${esc(p.weight)}</span></h3>
    <div class="ref-say">主诉：“${esc(p.complaint)}”</div>
    ${
      items.length > 0
        ? `<ul class="ref-list">${items.join('')}</ul>`
        : '<p class="mut">尚未做任何问诊或检查记录。</p>'
    }
  </aside>`;
}

export function modalHTML(state: GameState, caseMap: Record<string, CaseDefinition>): string {
  const m = state.modal;
  if (!m) return '';
  const p = state.cur ? state.patients[state.cur] : null;
  const c = p ? caseMap[p.caseId] : null;

  if (m.type === 'help') {
    return card(
      `<h2>小爪诊所 · 执业指南</h2>${HELP_HTML}<div class="btns"><button class="btn pri" data-act="close">${m.first ? '开门营业' : '知道了'}</button></div>`,
    );
  }

  if (m.type === 'intro') {
    const own = EQUIP.filter((e) => state.owned[e.id]).map((e) => e.name);
    const todayCount = getTodayIds(state).length;
    return card(
      `<h2>${state.mode === 'endless' ? `无尽坐诊 · 第${state.day}天` : `第${state.day}天 开门营业`}</h2>
      <p>今天预计接诊 <strong>${todayCount}</strong> 位来自随机病例池的病人（每次开局病例、外壳与问答均会动态变化）。</p>
      <p class="mut">${own.length > 0 ? '本院已配设备：' + own.join('、') : '本院暂无高阶设备（血/生化/尿检可暂走外送，影像需购置或转诊）。'}</p>
      <div class="btns"><button class="btn pri" data-act="close">开门接诊</button></div>`,
    );
  }

  if (m.type === 'pause') {
    return card(
      `<h2>暂停中</h2>
      <p>时钟已暂停，候诊区的病人们都在原地等你。</p>
      <p class="mut">诊中进度已自动保存在本地浏览器，回到标题页也可随时「继续营业」。</p>
      <div class="btns">
        <button class="btn" data-act="toggleClockMode">切换为${state.clockMode === 'realtime' ? '学习模式' : '执业计时'}</button>
        <button class="btn" data-act="help">执业指南</button>
        <button class="btn" data-act="goTitle">回到标题</button>
        <button class="btn pri" data-act="close">继续接诊</button>
      </div>`,
    );
  }

  if (m.type === 'peek' && p) {
    const list =
      state.waiting.length > 0
        ? state.waiting
            .map((id) => {
              const w = state.patients[id];
              const f = clamp(1 - w.waited / getMaxPatience(state, w), 0, 1);
              return `<div class="opt" style="cursor:default">
                <b>${esc(w.name)}</b> <span class="br">${esc(w.breed)} · ${esc(w.age)}</span><br>
                ${esc(w.complaint)}
                ${w.critAlerted ? '<br><span class="hurt">急症危重！请立刻接诊</span>' : w.hint ? '<br><span class="hurt">看起来越来越难受了</span>' : ''}
                <span class="pat ${f < 0.3 ? 'low' : ''}" style="margin:6px 0"><i style="width:${(f * 100).toFixed(1)}%"></i></span>
                <button class="btn sm pri" data-act="swap" data-v="${id}">先看这位（请${esc(p.name)}暂回候诊）</button>
              </div>`;
            })
            .join('<div style="height:8px"></div>')
        : '<p class="mut">现在候诊区没有人在等。</p>';
    return card(`<h2>候诊区一览</h2>${list}<div class="btns"><button class="btn" data-act="close">返回诊室</button></div>`);
  }

  if (m.type === 'swap' && p) {
    const w = state.patients[m.targetId];
    if (!w) return '';
    return card(
      `<h2>切换接诊？</h2>
      <p>先请 <strong>${esc(p.name)}</strong> 暂回候诊区，优先接诊 <strong>${esc(w.name)}</strong>（${esc(w.breed)}）？${esc(p.name)}已经做过的问诊与检查记录都会完整保留。</p>
      <div class="btns">
        <button class="btn" data-act="close">继续看${esc(p.name)}</button>
        <button class="btn pri" data-act="swap" data-v="${m.targetId}">优先接诊${esc(w.name)}</button>
      </div>`,
    );
  }

  if (m.type === 'dx' && p && c) {
    return card(
      `<div class="btns between" style="margin-top:0;margin-bottom:8px">
        <h2 style="margin:0">下诊断 · ${esc(p.name)}</h2>
        <button class="btn xs" data-act="toggleModalChart">${m.showChart ? '收起病历对照' : '📋 展开病历对照'}</button>
      </div>
      <p class="mut">思考诊断期间时钟已自动暂停，请结合病历仔细鉴别。确认后不可更改。</p>
      <div class="dx-grid ${m.showChart ? 'with-ref' : ''}">
        ${m.showChart ? chartReferenceHTML(p, c) : ''}
        <div class="opts">
          ${p.dxOptions
            .map(
              (dxName, idx) =>
                `<button class="opt ${m.sel === idx ? 'on' : ''}" data-act="pick" data-v="${idx}">${esc(dxName)}</button>`,
            )
            .join('')}
          <button class="opt ref ${m.sel === 'refer' ? 'on' : ''}" data-act="pick" data-v="refer">拿不准 / 本院影像设备不足，建议转诊上级医院</button>
        </div>
      </div>
      <div class="btns">
        <button class="btn" data-act="close">回去再查查</button>
        <button class="btn pri" data-act="okdx" ${m.sel === null ? 'disabled' : ''}>确认诊断</button>
      </div>`,
      m.showChart,
    );
  }

  if (m.type === 'tx' && p && c) {
    return card(
      `<div class="btns between" style="margin-top:0;margin-bottom:8px">
        <div><span class="stamp ok">诊断正确</span></div>
        <button class="btn xs" data-act="toggleModalChart">${m.showChart ? '收起病历对照' : '📋 展开病历对照'}</button>
      </div>
      <h2 style="margin-top:6px">${esc(c.dxCorrect)}</h2>
      <p class="mut">请选择最规范、安全的临床处置方案（处置思考期间时钟已暂停）：</p>
      <div class="dx-grid ${m.showChart ? 'with-ref' : ''}">
        ${m.showChart ? chartReferenceHTML(p, c) : ''}
        <div class="opts">
          ${p.txOrder
            .map(
              (txIdx) =>
                `<button class="opt ${m.sel === txIdx ? 'on' : ''}" data-act="pick" data-v="${txIdx}">${fmtClinical(c.tx[txIdx].text)}</button>`,
            )
            .join('')}
        </div>
      </div>
      <div class="btns">
        <button class="btn pri" data-act="oktx" ${m.sel === null ? 'disabled' : ''}>确认处置方案</button>
      </div>`,
      m.showChart,
    );
  }

  if (m.type === 'result') {
    const r = m.result;
    const k = caseMap[r.caseId];
    const patient = state.patients[r.instanceId];
    const good = r.kind === 'right' && (r.grade === 'best' || r.grade === 'ok');
    const stampLabel =
      r.kind === 'refer' ? '已转诊' : r.kind === 'wrong' ? '误诊' : GRADE_META[r.grade!].label;
    const best = k.tx.find((t) => t.grade === 'best') ?? k.tx[0];

    return card(
      `<div class="rhead">
        ${animalSVG(patient ? patient.look : k.variants[0].look, good ? 'happy' : 'sick')}
        <div>
          <span class="stamp ${good || r.kind === 'refer' ? 'ok' : ''}">${stampLabel}</span>
          <p class="mut" style="margin:8px 0 0">${esc(SYSTEM_LABELS[k.system])} · 执兽标签：${k.examTags.map(esc).join(' / ')}</p>
        </div>
      </div>
      <div class="story">${r.lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div>
      ${
        state.mode === 'practice'
          ? ''
          : `<div class="ledger">
              <span>实收检查费</span><span class="num">${formatYuan(r.testRevenue)}</span>
              <span>试剂与外送成本</span><span class="num">${formatYuan(-r.reagentCost)}</span>
              <span>治疗处置费</span><span class="num">${formatYuan(r.fee)}</span>
              <span class="tot">本例净入账</span><span class="num tot">${formatYuan(r.netMoney)}</span>
              <span class="tot">口碑变化</span><span class="num tot">${formatSigned(r.rep)}</span>
            </div>`
      }
      <div class="expl">
        <h3>临床病例解析</h3>
        <p><b>确诊诊断：</b>${esc(k.dxCorrect)}</p>
        <p><b>关键检查：</b>${k.key.map((x) => esc(ITEM_MAP[x]?.label ?? x)).join('、')}</p>
        <p><b>最佳处置：</b>${fmtClinical(best.text)}</p>
        <p>${fmtClinical(k.explain)}</p>
      </div>
      <div class="btns">
        ${state.mode === 'practice' ? '<button class="btn" data-act="practiceSame">换个变体再练一次</button>' : ''}
        <button class="btn pri" data-act="next">${state.mode === 'practice' ? '返回图鉴' : `送走${esc(r.petName)}`}</button>
      </div>`,
    );
  }

  return '';
}

export function modalSignature(state: GameState): string {
  const m = state.modal;
  if (!m) return 'none';
  if (m.type === 'dx' || m.type === 'tx') {
    return `${m.type}:${String(m.sel)}:${m.showChart ? 1 : 0}`;
  }
  if (m.type === 'swap') return `swap:${m.targetId}`;
  if (m.type === 'result') return `result:${m.result.instanceId}`;
  if (m.type === 'peek') {
    // Include waiting list ids so peek updates if someone arrives/leaves
    return `peek:${state.waiting.join(',')}`;
  }
  return `${m.type}:${state.clockMode}`;
}

export function formatClockLabel(m: number): string {
  return formatTime(m);
}
