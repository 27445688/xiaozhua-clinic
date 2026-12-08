import { BUILTIN_CASES } from '../../data/cases';
import { exportProfileBackup } from '../../engine/profile';
import { CASE_TEMPLATE_JSON } from '../../engine/review';
import type { PlayerProfile } from '../../types/clinic';
import { esc } from '../format';

export interface WorkshopUIState {
  jsonDraft: string;
  validationErrors: string[];
  validationOkMsg: string;
  backupInput: string;
  backupMsg: string;
}

export function defaultWorkshopState(): WorkshopUIState {
  return {
    jsonDraft: CASE_TEMPLATE_JSON,
    validationErrors: [],
    validationOkMsg: '',
    backupInput: '',
    backupMsg: '',
  };
}

export function workshopHTML(profile: PlayerProfile, ws: WorkshopUIState): string {
  const allCount = BUILTIN_CASES.length + profile.customCases.length;
  const reviewCount = BUILTIN_CASES.filter((c) => c.reviewNote).length;
  const backupCode = exportProfileBackup(profile);

  return `<div class="page"><div class="paper">
    <div class="btns between" style="margin-top:0">
      <div>
        <h1 style="margin:0">病例审阅工坊与存档管理</h1>
        <p class="mut" style="margin:4px 0 0">单一病例数据源：支持导出兽医审阅 Markdown 文档、在线校验导入自定义病例、零服务器跨设备存档备份。</p>
      </div>
      <button class="btn sm" data-act="goTitle">返回标题</button>
    </div>

    <section class="ws-box">
      <h2 style="margin-top:0">1. 导出专业审阅文档（Markdown）</h2>
      <p class="mut">当前内置 <strong>${BUILTIN_CASES.length}</strong> 例 + 自定义 <strong>${profile.customCases.length}</strong> 例（合计 ${allCount} 例，含 ${reviewCount} 条特别审阅留意项）。导出的文档可直接发给执业兽医或带教老师逐条核对诊断与用药方案。</p>
      <div class="btns" style="justify-content:flex-start;margin-top:8px">
        <button class="btn sm pri" data-act="downloadReviewMd">⬇ 下载审阅文档 (.md)</button>
        <button class="btn sm" data-act="copyReviewMd">📋 复制全部 Markdown</button>
      </div>
    </section>

    <section class="ws-box">
      <h2 style="margin-top:0">2. 自定义病例校验与本地导入试玩</h2>
      <p class="mut">可按下方 JSON 结构新增个人教学病例，系统会自动校验字段合法性、关键检查 ID 与鉴别池数量。导入后立即加入图鉴与随机池（保存在当前浏览器）。</p>
      <textarea id="ws-json" spellcheck="false">${esc(ws.jsonDraft)}</textarea>
      ${
        ws.validationErrors.length > 0
          ? `<ul class="err-list">${ws.validationErrors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>`
          : ''
      }
      ${ws.validationOkMsg ? `<p style="color:var(--green);font-weight:700;margin:8px 0 0">${esc(ws.validationOkMsg)}</p>` : ''}
      <div class="btns" style="justify-content:flex-start;margin-top:10px">
        <button class="btn sm pri" data-act="importCustomCase">校验并保存到病例库</button>
        <button class="btn sm" data-act="resetCaseTemplate">载入标准病例模板</button>
      </div>
      ${
        profile.customCases.length > 0
          ? `<div style="margin-top:12px">
              <strong>已保存的自定义病例（${profile.customCases.length}）：</strong>
              <ul style="margin:6px 0 0;padding-left:1.2em">
                ${profile.customCases
                  .map(
                    (c) =>
                      `<li style="margin:6px 0"><strong>[${esc(c.id)}] ${esc(c.dxCorrect)}</strong> <button class="btn xs" data-act="practiceCase" data-v="${esc(c.id)}">立即试玩</button> <button class="btn xs danger" data-act="deleteCustomCase" data-v="${esc(c.id)}">删除</button></li>`,
                  )
                  .join('')}
              </ul>
            </div>`
          : ''
      }
    </section>

    <section class="ws-box">
      <h2 style="margin-top:0">3. 纯本地存档码（零服务器跨设备迁移）</h2>
      <p class="mut">你的病例图鉴、错题记录与历史最佳成绩均存于本地浏览器。复制下方存档码即可在其他手机/电脑恢复进度。</p>
      <textarea id="ws-backup-out" readonly style="min-height:76px">${esc(backupCode)}</textarea>
      <div class="btns" style="justify-content:flex-start;margin-top:8px">
        <button class="btn sm ok" data-act="copyBackupCode">📋 复制我的存档码</button>
      </div>
      <p class="mut" style="margin-top:14px">恢复存档：在下方粘贴他人或旧设备的 <code>XZ2:...</code> 存档码：</p>
      <textarea id="ws-backup-in" placeholder="粘贴 XZ2:... 存档码" style="min-height:72px">${esc(ws.backupInput)}</textarea>
      ${ws.backupMsg ? `<p style="margin:6px 0 0;font-weight:700">${esc(ws.backupMsg)}</p>` : ''}
      <div class="btns" style="justify-content:flex-start;margin-top:8px">
        <button class="btn sm pri" data-act="applyBackupCode">导入并恢复存档</button>
      </div>
    </section>
  </div></div>`;
}
