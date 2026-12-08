import { EXAMS, HISTORY, ITEM_MAP, SPECIES_LABELS, SYSTEM_LABELS, TESTS } from '../data/items';
import type { ActionId, CaseDefinition, ClinicalSystem, Species } from '../types/clinic';

const VALID_SYSTEMS = new Set<ClinicalSystem>(Object.keys(SYSTEM_LABELS) as ClinicalSystem[]);
const VALID_SPECIES = new Set<Species>(Object.keys(SPECIES_LABELS) as Species[]);
const VALID_ACTIONS = new Set<string>(Object.keys(ITEM_MAP));
const VALID_TESTS = new Set<string>(TESTS.map((t) => t.id));
const VALID_HIST = new Set<string>(HISTORY.map((h) => h.id));
const VALID_PE = new Set<string>(EXAMS.map((e) => e.id));

export function validateCaseDefinition(raw: unknown): {
  valid: boolean;
  errors: string[];
  parsed?: CaseDefinition;
} {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['病例数据必须是合法的 JSON 对象。'] };
  }
  const c = raw as Partial<CaseDefinition>;

  if (!c.id || typeof c.id !== 'string' || !/^[a-zA-Z0-9_-]{2,32}$/.test(c.id)) {
    errors.push('id 须为 2–32 位字母/数字/下划线/短横线。');
  }
  if (!c.system || !VALID_SYSTEMS.has(c.system)) {
    errors.push(`system 必须是：${Array.from(VALID_SYSTEMS).join(', ')}`);
  }
  if (c.tier !== 1 && c.tier !== 2 && c.tier !== 3) {
    errors.push('tier 必须为 1、2 或 3。');
  }
  if (!c.species || !VALID_SPECIES.has(c.species)) {
    errors.push('species 必须为 dog、cat 或 rabbit。');
  }
  if (typeof c.patience !== 'number' || c.patience < 40 || c.patience > 200) {
    errors.push('patience 须为 40–200 之间的数字。');
  }
  if (typeof c.budget !== 'number' || c.budget < 100) {
    errors.push('budget 须为 ≥ 100 的数字。');
  }
  if (!Array.isArray(c.variants) || c.variants.length === 0) {
    errors.push('variants 至少需要包含 1 个宠物外壳变体。');
  } else {
    c.variants.forEach((v, idx) => {
      if (!v || !v.name || !v.breed || !v.age || !v.sex || !v.weight || !v.owner || !v.look) {
        errors.push(`variants[${idx}] 缺少必填字段（name/breed/age/sex/weight/owner/look）。`);
      } else if (c.species && v.look.sp !== c.species) {
        errors.push(`variants[${idx}].look.sp (${v.look.sp}) 与病例 species (${c.species}) 不一致。`);
      }
    });
  }
  if (!Array.isArray(c.complaints) || c.complaints.length === 0) {
    errors.push('complaints 至少需要 1 条主诉话术。');
  }
  if (!Array.isArray(c.key) || c.key.length === 0) {
    errors.push('key 至少需要 1 项关键检查 ID。');
  } else {
    for (const k of c.key) {
      if (!VALID_ACTIONS.has(k)) errors.push(`key 包含未知检查项：${k}`);
    }
  }
  if (!Array.isArray(c.relevantTests)) {
    errors.push('relevantTests 须为数组。');
  } else {
    for (const t of c.relevantTests) {
      if (!VALID_TESTS.has(t)) errors.push(`relevantTests 包含未知化验项：${t}`);
    }
    if (Array.isArray(c.key)) {
      for (const k of c.key) {
        if (VALID_TESTS.has(k) && !c.relevantTests.includes(k as never)) {
          errors.push(`关键化验 ${k} 必须包含在 relevantTests 中。`);
        }
      }
    }
  }
  if (!Array.isArray(c.essentialHist)) {
    errors.push('essentialHist 须为数组。');
  } else {
    for (const h of c.essentialHist) {
      if (!VALID_HIST.has(h)) errors.push(`essentialHist 包含未知问诊项：${h}`);
    }
  }
  if (!Array.isArray(c.essentialPe)) {
    errors.push('essentialPe 须为数组。');
  } else {
    for (const p of c.essentialPe) {
      if (!VALID_PE.has(p)) errors.push(`essentialPe 包含未知体检项：${p}`);
    }
  }
  if (!c.dxCorrect || typeof c.dxCorrect !== 'string') {
    errors.push('dxCorrect 不能为空。');
  }
  const dxUnique = new Set([c.dxCorrect, ...(c.dxCore ?? []), ...(c.dxExtra ?? [])].filter(Boolean));
  if (dxUnique.size < 6) {
    errors.push('dxCorrect + dxCore + dxExtra 合计至少需要 6 个互不相同的诊断选项。');
  }
  if (!Array.isArray(c.tx) || c.tx.length !== 4) {
    errors.push('tx 必须恰好包含 4 个处置方案。');
  } else {
    const hasBest = c.tx.some((t) => t.grade === 'best');
    if (!hasBest) errors.push('tx 中必须至少有 1 个 grade 为 "best" 的最佳处置。');
  }
  if (!c.explain || typeof c.explain !== 'string' || c.explain.length < 20) {
    errors.push('explain 临床解析不能为空且不少于 20 字。');
  }

  return {
    valid: errors.length === 0,
    errors,
    parsed: errors.length === 0 ? (c as CaseDefinition) : undefined,
  };
}

export function exportCasesToMarkdown(cases: CaseDefinition[]): string {
  const lines: string[] = [
    '# 《小爪诊所》病例审阅文档',
    '',
    `> 由单一病例数据源自动生成，共 **${cases.length}** 个临床病例。用药与剂量以执业兽医临床判断为准。`,
    '',
    '## 总览目录',
    '',
    '| ID | 疾病诊断 | 物种 | 科室 | 难度 | 急症窗 | 关键检查 | 审阅提示 |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
  ];

  for (const c of cases) {
    const keys = c.key.map((k: ActionId) => ITEM_MAP[k]?.label ?? k).join(' / ');
    lines.push(
      `| \`${c.id}\` | **${c.dxCorrect}** | ${SPECIES_LABELS[c.species]} | ${SYSTEM_LABELS[c.system]} | T${c.tier} | ${c.crit ? `${c.crit}分钟` : '—'} | ${keys} | ${c.reviewNote ? '⚠️ 需复核' : '—'} |`,
    );
  }

  lines.push('');

  for (const c of cases) {
    lines.push(`---`, '', `## [${c.id}] ${c.dxCorrect}（${SPECIES_LABELS[c.species]} · ${SYSTEM_LABELS[c.system]} · T${c.tier}）`);
    if (c.reviewNote) {
      lines.push('', `> **审阅留意**：${c.reviewNote}`);
    }
    lines.push(
      '',
      `- **考点标签**：${c.examTags.join('、')}`,
      `- **基础参数**：耐心 ${c.patience} 分钟｜预算 ¥${c.budget}${c.crit ? `｜急症黄金窗 ${c.crit} 分钟` : ''}`,
      `- **宠物外壳变体**：${c.variants.map((v) => `${v.name}（${v.breed}，${v.age}，${v.sex}，${v.weight}）`).join('；')}`,
      `- **随机主诉池**：`,
    );
    for (const cp of c.complaints) lines.push(`  - ${cp}`);

    lines.push('- **异常体格检查**：');
    for (const [k, val] of Object.entries(c.pe)) {
      lines.push(`  - **${ITEM_MAP[k]?.label ?? k}**：${val}`);
    }

    lines.push('- **异常化验与影像**：');
    for (const [k, val] of Object.entries(c.tests)) {
      const star = c.key.includes(k as ActionId) ? ' ★关键' : '';
      lines.push(`  - **${ITEM_MAP[k]?.label ?? k}${star}**：${val}`);
    }

    lines.push(
      `- **核心强混淆鉴别**：${c.dxCore.join('、')}`,
      `- **扩展鉴别池**：${c.dxExtra.join('、')}`,
      '- **处置方案分级**：',
    );
    for (const tx of c.tx) {
      lines.push(`  - \`[${tx.grade.toUpperCase()}]\`（治疗费 ¥${tx.fee}）${tx.text}`);
    }
    lines.push('', `**临床解析**：${c.explain}`, '');
  }

  return lines.join('\n');
}

export const CASE_TEMPLATE_JSON = JSON.stringify(
  {
    id: 'custom_01',
    system: 'gi',
    tier: 1,
    species: 'dog',
    examTags: ['自定义病例示例'],
    patience: 95,
    budget: 600,
    variants: [
      {
        name: '旺旺',
        breed: '中华田园犬',
        age: '2岁',
        sex: '公·已绝育',
        weight: '12kg',
        look: { sp: 'dog', fur: '#d8a446', light: '#f4ddb2', ear: 'pointy' },
        owner: '测试宠主',
      },
    ],
    complaints: ['医生，{name}昨天误食了变质剩饭，今天拉稀吐了一次！'],
    hist: {
      h_onset: '昨天晚上开始的。',
      h_diet: '偷吃了垃圾桶里放了两天的变质剩饭。',
    },
    pe: {
      p_vital: 'T 38.9℃，HR 112次/分，RR 26次/分',
      p_abd: '腹部轻度敏感，肠鸣音亢进',
    },
    tests: {
      t_snap: 'CPV（－）　CDV（－）　CCV（－）',
      t_fecal: '未见虫卵，菌群轻度失调',
    },
    key: ['t_snap', 't_fecal'],
    relevantTests: ['t_snap', 't_fecal', 't_cbc'],
    essentialHist: ['h_onset', 'h_diet'],
    essentialPe: ['p_vital', 'p_abd'],
    dxCorrect: '急性胃肠炎（饮食不当）',
    dxCore: ['犬细小病毒病', '小肠异物梗阻', '急性胰腺炎'],
    dxExtra: ['急性出血性腹泻综合征（AHDS）', '钩虫病', '犬冠状病毒感染'],
    tx: [
      { text: '止吐护胃＋皮下/静脉补液纠正轻度脱水＋益生菌与清淡易消化处方罐头', grade: 'best', fee: 420 },
      { text: '开益生菌和蒙脱石散回家观察饮水情况', grade: 'ok', fee: 160 },
      { text: '立刻剖腹探查清理胃肠道', grade: 'wrong', fee: 2000 },
      { text: '大剂量喂食人用止痛消炎药（布洛芬）', grade: 'harm', fee: 50 },
    ],
    explain: '年轻已免疫犬＋明确误食变质食物史＋无发热、无梗阻征象、CPV阴性，支持单纯饮食性急性胃肠炎，对症止吐补液调理菌群即可；人用NSAIDs如布洛芬对犬猫极易引发胃出血和肾衰。',
  },
  null,
  2,
);
