import type {
  ClinicActionItem,
  ClinicalSystem,
  EquipId,
  EquipmentItem,
  ExamId,
  ExamItem,
  HistoryId,
  HistoryItem,
  Species,
  TestId,
  TestItem,
} from '../types/clinic';

export const SYSTEM_LABELS: Record<ClinicalSystem, string> = {
  infectious: '传染与寄生虫',
  gi: '消化与肝胆胰',
  urinary: '泌尿与生殖',
  endo_cardio: '内分泌与心肺',
  derm_neuro: '皮肤与神经',
  tox: '急性中毒',
  exotic: '异宠门诊',
};

export const SPECIES_LABELS: Record<Species, string> = {
  dog: '犬',
  cat: '猫',
  rabbit: '兔',
};

export const HISTORY: HistoryItem[] = [
  { id: 'h_onset', label: '发病多久了？', t: 1, kind: 'h' },
  { id: 'h_eat', label: '吃喝情况怎么样？', t: 1, kind: 'h' },
  { id: 'h_gi', label: '有没有呕吐、拉肚子？', t: 1, kind: 'h' },
  { id: 'h_uri', label: '排尿情况怎么样？', t: 1, kind: 'h' },
  { id: 'h_vax', label: '疫苗、驱虫做了吗？', t: 1, kind: 'h' },
  { id: 'h_diet', label: '平时吃什么？最近乱吃东西没？', t: 1, kind: 'h' },
  { id: 'h_env', label: '最近去过哪、接触过别的动物吗？', t: 1, kind: 'h' },
  { id: 'h_med', label: '以前生过什么病、用过什么药？', t: 1, kind: 'h' },
  { id: 'h_repro', label: '绝育了吗？发情情况如何？', t: 1, kind: 'h' },
];

export const EXAMS: ExamItem[] = [
  { id: 'p_vital', label: '体温·心率·呼吸', t: 2, kind: 'p' },
  { id: 'p_mm', label: '黏膜·CRT·脱水评估', t: 2, kind: 'p' },
  { id: 'p_heart', label: '心肺听诊', t: 2, kind: 'p' },
  { id: 'p_abd', label: '腹部触诊', t: 3, kind: 'p' },
  { id: 'p_head', label: '眼·耳·口腔·颈部检查', t: 3, kind: 'p' },
  { id: 'p_skin', label: '皮肤被毛·会阴部', t: 2, kind: 'p' },
  { id: 'p_ln', label: '体表淋巴结', t: 1, kind: 'p' },
  { id: 'p_neuro', label: '神经·步态检查', t: 4, kind: 'p' },
];

export const TESTS: TestItem[] = [
  {
    id: 't_fecal',
    label: '粪便检查',
    sub: '直接涂片＋漂浮法',
    t: 5,
    cost: 40,
    reagentCost: 12,
    eq: null,
    canSendOut: false,
    kind: 't',
  },
  {
    id: 't_smear',
    label: '血涂片镜检',
    sub: '血细胞形态、球形红细胞、盐水凝集及血液寄生虫',
    t: 6,
    cost: 50,
    reagentCost: 15,
    eq: null,
    canSendOut: false,
    kind: 't',
  },
  {
    id: 't_ear',
    label: '耳道分泌物镜检',
    sub: '矿物油看螨虫＋染色看酵母菌/细菌',
    t: 4,
    cost: 40,
    reagentCost: 12,
    eq: null,
    canSendOut: false,
    kind: 't',
  },
  {
    id: 't_skin',
    label: '皮肤检查',
    sub: '伍德氏灯＋拔毛/深层刮片镜检',
    t: 6,
    cost: 60,
    reagentCost: 18,
    eq: null,
    canSendOut: false,
    kind: 't',
  },
  {
    id: 't_snap',
    label: '传染病快速检测',
    sub: '犬：CPV/CDV/CCV　猫：FPV/FeLV/FIV',
    t: 10,
    cost: 150,
    reagentCost: 75,
    eq: null,
    canSendOut: false,
    kind: 't',
  },
  {
    id: 't_pl',
    label: '胰腺炎快检',
    sub: 'cPL / fPL 特异性脂肪酶',
    t: 10,
    cost: 200,
    reagentCost: 105,
    eq: null,
    canSendOut: false,
    kind: 't',
  },
  {
    id: 't_fluid',
    label: '体腔穿刺·积液分析',
    sub: '含李凡他试验、性状与细胞学评估',
    t: 8,
    cost: 120,
    reagentCost: 45,
    eq: null,
    canSendOut: false,
    kind: 't',
  },
  {
    id: 't_coag',
    label: '凝血功能检查',
    sub: 'PT / aPTT 凝血时间',
    t: 6,
    cost: 120,
    reagentCost: 55,
    eq: null,
    canSendOut: false,
    kind: 't',
  },
  {
    id: 't_cbc',
    label: '血常规',
    sub: '白细胞分类、红细胞压积、血小板等',
    t: 8,
    cost: 100,
    reagentCost: 40,
    eq: 'cbc',
    canSendOut: true,
    kind: 't',
  },
  {
    id: 't_chem',
    label: '血液生化＋电解质',
    sub: '肝肾功、血糖、果糖胺、TT4、β-羟丁酸、胆碱酯酶等',
    t: 12,
    cost: 280,
    reagentCost: 140,
    eq: 'chem',
    canSendOut: true,
    kind: 't',
  },
  {
    id: 't_ua',
    label: '尿液分析',
    sub: '尿比重＋尿试纸（糖/酮/潜血/蛋白）＋沉渣镜检',
    t: 6,
    cost: 80,
    reagentCost: 28,
    eq: 'ua',
    canSendOut: true,
    kind: 't',
  },
  {
    id: 't_xray',
    label: 'X光（DR 胸/腹）',
    sub: '胸腔心肺、腹腔脏器/结石/梗阻/骨骼评估',
    t: 10,
    cost: 220,
    reagentCost: 60,
    eq: 'xray',
    canSendOut: false,
    kind: 't',
  },
  {
    id: 't_us',
    label: '腹部B超',
    sub: '肝胆胰脾肾、子宫、膀胱及肠壁实时超声',
    t: 15,
    cost: 260,
    reagentCost: 65,
    eq: 'us',
    canSendOut: false,
    kind: 't',
  },
];

export const EQUIP: EquipmentItem[] = [
  {
    id: 'ua',
    name: '尿液分析套装',
    price: 600,
    desc: '尿试纸＋折射仪＋离心机，本院直出「尿液分析」省时赚钱',
    category: 'lab',
  },
  {
    id: 'sofa',
    name: '候诊区沙发＋饮水机',
    price: 800,
    desc: '候诊的主人耐心 +35%，减少焦躁流失',
    category: 'clinic',
  },
  {
    id: 'cbc',
    name: '血细胞分析仪',
    price: 1200,
    desc: '本院直出「血常规」，免外送等待并赚取化验毛利',
    category: 'lab',
  },
  {
    id: 'assist',
    name: '聘请化验助理',
    price: 1800,
    desc: '本院化验和影像耗时减半，急诊周转更快',
    category: 'clinic',
  },
  {
    id: 'chem',
    name: '生化电解质分析仪',
    price: 2400,
    desc: '本院直出「血液生化＋电解质」，内分泌/肝肾/急症必备',
    category: 'lab',
  },
  {
    id: 'xray',
    name: 'DR数字X光机',
    price: 3000,
    desc: '解锁「X光（DR 胸/腹）」，心肺/梗阻/结石/GDV 必备（无法外送）',
    category: 'imaging',
  },
  {
    id: 'us',
    name: '彩色多普勒B超机',
    price: 3600,
    desc: '解锁「腹部B超」，子宫蓄脓/胰腺炎/脂肪肝/脏器病变利器（无法外送）',
    category: 'imaging',
  },
];

export const DEFAULT_HIST_POOLS: Record<HistoryId, string[]> = {
  h_onset: ['就这几天才察觉不对劲的。', '大概这两天开始的，之前还好好的。'],
  h_eat: ['吃喝看着还行，跟平时差不多。', '饭量和平时区别不大，水也正常喝。'],
  h_gi: ['没吐，便便看着也正常。', '胃口和拉屎都没啥异常。', '没有呕吐，大便成形。'],
  h_uri: ['排尿看着挺正常的，颜色也没变。', '尿量和平时差不多，没见异常。'],
  h_vax: ['疫苗和驱虫都按时做了。', '每年都按时打针驱虫，小本本都有记。'],
  h_diet: ['平时就吃主粮，最近没换粮也没乱吃。', '一直吃原来的粮，家里东西收得挺好的。'],
  h_env: ['平时基本在家待着，没去过陌生地方。', '最近没接触过外面流浪动物，生活挺规律。'],
  h_med: ['以前挺结实的，没生过什么大病，也没吃药。', '没给它乱吃药，之前体检也正常。'],
  h_repro: ['早就做过绝育了。', '之前绝育了，没这方面困扰。'],
};

export const DEFAULTS: {
  vital: Record<Species, string>;
  pe: Record<Exclude<ExamId, 'p_vital'>, string>;
  tests: Record<Exclude<TestId, 't_snap'>, string>;
  snap: Record<Species, string>;
} = {
  vital: {
    dog: 'T 38.6℃，HR 100次/分，RR 24次/分',
    cat: 'T 38.5℃，HR 180次/分，RR 28次/分',
    rabbit: 'T 39.0℃，HR 220次/分，RR 50次/分',
  },
  pe: {
    p_mm: '黏膜粉红，CRT＜2秒，未见明显脱水',
    p_heart: '心音节律规整，未闻杂音；肺音清晰',
    p_abd: '腹部柔软，无明显疼痛，未触及异常团块',
    p_head: '眼、耳、口腔及颈部甲状腺区未见明显异常',
    p_skin: '被毛有光泽，皮肤及会阴部未见明显病变',
    p_ln: '体表淋巴结未见肿大',
    p_neuro: '意识清醒，步态正常，姿势反应正常',
  },
  tests: {
    t_fecal: '未见寄生虫虫卵、卵囊及其他异常',
    t_smear: '红细胞、白细胞形态大致正常，盐水凝集阴性，未见血液寄生虫',
    t_ear: '少量耵聍，未见螨虫，马拉色菌和细菌未见明显增多',
    t_skin: '伍德氏灯阴性；拔毛及皮肤深刮片镜检未见螨虫及真菌孢子',
    t_pl: '在参考范围内（阴性）',
    t_fluid: '未探及明显体腔积液，穿刺未抽出液体',
    t_coag: 'PT、aPTT 均在参考范围内',
    t_cbc: '各项在参考范围内',
    t_chem: '各项在参考范围内',
    t_ua: '尿比重、尿试纸及沉渣未见明显异常',
    t_xray: '胸腹腔未见明显异常阴影',
    t_us: '腹腔脏器声像图未见明显异常',
  },
  snap: {
    dog: 'CPV（－）　CDV（－）　CCV（－）',
    cat: 'FPV（－）　FeLV（－）　FIV（－）',
    rabbit: '（犬猫快检试纸不适用于兔）',
  },
};

export const ITEM_MAP: Record<string, ClinicActionItem> = {};
for (const x of HISTORY) ITEM_MAP[x.id] = x;
for (const x of EXAMS) ITEM_MAP[x.id] = x;
for (const x of TESTS) ITEM_MAP[x.id] = x;

export const EQUIP_MAP: Record<EquipId, EquipmentItem> = {} as Record<EquipId, EquipmentItem>;
for (const e of EQUIP) EQUIP_MAP[e.id] = e;
