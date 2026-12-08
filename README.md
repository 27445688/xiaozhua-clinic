# 小爪诊所 · 硬核兽医临床推理与经营模拟

一款手绘风纯静态网页小游戏兼兽医临床思维训练工具：经营一家宠物诊所，在时间、宠主预算与生命体征的真实临床压力下完成问诊、体检、精准检查、鉴别诊断与规范处置。

> 病例为教学与科普示例，临床用药及具体剂量以执业兽医判断为准。

## 核心特性

- **32 例精准临床病例库（持续可扩展）**：覆盖犬、猫、兔三大物种，涵盖传染与寄生虫、消化与肝胆胰、泌尿与生殖、内分泌与心肺、皮肤与神经、急性中毒、异宠门诊 7 大临床领域，内置多组**高频鉴别对照病例**（如犬细小 vs AHDS、耳螨 vs 马拉色菌外耳炎、猫藓 vs 犬蠕形螨、公猫尿闭 vs 非阻塞性 FIC vs 膀胱结石、开放/闭锁子宫蓄脓、巴贝斯虫 vs 原发性 IMHA、猫糖尿病 vs DKA vs 甲亢 vs CKD、MMVD 心源性肺水肿 vs 猫哮喘、有机磷 vs 杀鼠剂 vs 巧克力 vs 百合中毒、兔胃肠淤积 vs 兔急性胃肠梗阻、猫脂肪肝）。
- **防背题随机化引擎**：每例配置多套合规宠物外壳（品种/年龄/性别/体重/立绘）、多套自然口语主诉与问诊话术、以及动态抽样的 6 选 1 鉴别诊断池；每局按难度梯度、错题优先与防重复规则动态排班，拒绝一成不变。
- **双模式节奏 & 多玩法**：
  - **5 天执业挑战** / **无尽坐诊模式** / **单病例专项特训**
  - **执业经营模式**（实时推进，打开诊断/处置弹窗自动暂停思考）vs **学习轻松模式**（仅诊疗操作推进时间）
- **贴近真实诊所的临床经济学**：
  - 血常规 / 生化 / 尿检未购设备时支持**外送第三方实验室**（耗时增加、零毛利），X 光与 B 超无法外送。
  - 计入试剂耗材成本，并对与主诉无关的过度检查扣分、对精准克制检查给予口碑奖励。
  - 诊断与处置弹窗内置**可随时展开的病历对照面板**，告别盲选。
- **成长复盘与审阅工坊**：
  - 诊中自动实时本地存档（刷新或切应用不丢进度），纯前端零服务器，支持 `XZ2:...` 存档码跨设备备份恢复。
  - 内置**临床思维五维雷达图**、**病例图鉴与错题本**、以及**审阅工坊**（一键导出全部病例 Markdown 审阅文档、在线校验并导入自定义病例 JSON）。
- **零外部依赖流畅加载**：自托管子集化手写字体 `ZCOOL KuaiLe`（WOFF）与零音频素材 Web Audio 合成音效，国内打开秒开。

## 目录结构

```text
├── index.html                  # Vite 入口
├── wrangler.jsonc              # Cloudflare Workers Static Assets 托管配置
├── public/
│   ├── _headers                # 缓存与安全响应头
│   ├── favicon.svg             # 诊所图标
│   └── fonts/                  # 自托管子集化 ZCOOL KuaiLe 手写字体
├── src/
│   ├── main.ts                 # 应用入口与事件调度
│   ├── types/clinic.ts         # 严格 TypeScript 类型定义
│   ├── data/
│   │   ├── items.ts            # 问诊、体检、化验（含试剂成本/外送规则）、设备
│   │   └── cases/              # 32 例分科室精准临床病例库
│   ├── engine/                 # 随机化、状态机、个人档案、音效、审阅校验
│   ├── art/                    # 程序化手绘 SVG 宠物立绘与五维雷达图
│   ├── ui/                     # 局部更新渲染器与全部视图组件
│   └── __tests__/              # 病例校验与引擎单元测试
├── scripts/
│   ├── export-review.ts        # 命令行导出 Markdown 审阅文档 (docs/cases-review.md)
│   └── subset-font.py          # 重新生成 ZCOOL KuaiLe 字体子集
└── docs/
    └── cases-review.md         # 自动生成的 32 例兽医专业审阅文档
```

## 本地开发与校验

```bash
npm install

# 本地开发预览
npm run dev

# 运行全部 32 例病例校验与状态机测试
npm test

# 导出最新病例 Markdown 审阅文档到 docs/cases-review.md
npm run export:review

# 类型检查 + 生产构建（输出到 dist/）
npm run build
```

若新增大量汉字后需要同步更新本地手写字体子集（需 Python 3 + `fontTools`）：

```bash
python3 scripts/subset-font.py
```

## 部署到 Cloudflare（纯静态零成本）

已移除旧版 GitHub Pages 反向代理跳板，直接通过 **Cloudflare Workers Static Assets**（[wrangler.jsonc](./wrangler.jsonc)）在全球边缘节点托管 `dist/`，并绑定自定义域名 `clinic.amoroneself.com`：

```bash
# 本地验证打包与配置（不实际发布）
npm run cf:dry-run

# 首次部署前登录 Cloudflare
npx wrangler login

# 构建并一键发布上线
npm run cf:deploy
```
