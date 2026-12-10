export default {
  ui: {
    close: '关闭解释',
    formulaLabel: '计算参考',
    scaleLabel: '常见刻度',
    dialogLabel: '专业指标解释',
  },
  terms: {
    rpe: {
      code: 'RPE',
      name: '自觉用力程度',
      subtitle: 'Rate of Perceived Exertion · 10 分制',
      summary:
        '用来衡量一组动作完成后主观感受到的吃力程度。在抗阻训练里常与剩余保留次数配合，帮你在不盲目冲极限的情况下控制训练强度与疲劳',
      formula: 'RPE ≈ 10 − RIR（6 到 10 分，支持 0.5 半档）',
      scale: [
        { label: 'RPE 6–7', detail: '动作流畅，还能再做 3–4 次，适合热身或减载周' },
        { label: 'RPE 8', detail: '明显发力但节奏稳，还能留约 2 次余力，是主力增肌常用区间' },
        { label: 'RPE 9', detail: '接近极限，最多只能再完成 1 次，通常留到末组或强度峰值' },
        { label: 'RPE 10', detail: '当组力竭，无法以标准动作再多做 1 次' },
      ],
    },
    rir: {
      code: 'RIR',
      name: '保留次数',
      subtitle: 'Reps in Reserve',
      summary:
        '指在一组动作结束时，按标准姿势还能再多完成的次数。周期课表常用目标 RIR 来控制每一周的疲劳积累与发力余量',
      formula: 'RIR ≈ 10 − RPE',
      scale: [
        { label: 'RIR 3–4', detail: '留力较多，适合适应期、恢复期或减载周' },
        { label: 'RIR 1–2', detail: '高质量增肌与力量积累区间，刺激充足且恢复可控' },
        { label: 'RIR 0', detail: '完全力竭，对神经与恢复消耗较大，建议有节制地安排' },
      ],
    },
    e1rm: {
      code: 'e1RM',
      name: '估算单次最大重量',
      subtitle: 'Estimated One-Rep Max · Epley 公式',
      summary:
        '根据常规多次数正式组的负重与次数，推算你当前理论上能举起 1 次的最大重量。相比频繁试测 1RM 更安全，也便于连续追踪力量趋势',
      formula: 'e1RM = 负重 × (1 + 次数 / 30)（1 次即负重本身，排除热身组）',
      scale: [
        { label: '示例', detail: '100 kg 完成 5 次 → e1RM ≈ 100 × (1 + 5 / 30) = 116.7 kg' },
        { label: '统计口径', detail: '仅统计非热身且有实际负重与次数的已完成组' },
      ],
    },
    tdee: {
      code: 'TDEE',
      name: '每日总能量消耗',
      subtitle: 'Total Daily Energy Expenditure',
      summary:
        '一天内维持基础生理功能、日常活动与训练消耗的总热量。迹的自适应 TDEE 会结合近 28 天的实际饮食摄入与 EMA 体重趋势反推你的真实消耗，避免死套公式误差',
      formula: '自适应 TDEE ≈ 近 28 天日均摄入 − (趋势体重变化速率 × 能量当量)',
      scale: [
        { label: '减脂参考', detail: '每日摄入低于真实 TDEE 约 300–500 kcal，兼顾力量保持' },
        { label: '增肌参考', detail: '每日摄入高于真实 TDEE 约 150–300 kcal，减少多余体脂囤积' },
      ],
    },
    ema: {
      code: 'EMA',
      name: '指数移动平均趋势',
      subtitle: 'Exponential Moving Average · α = 0.20',
      summary:
        '一种赋予近期称重更高权重、同时保留历史连续性的平滑曲线，用来过滤饮水、盐分、碳水糖原与作息带来的单日体重波动，看清真实的增减重方向',
      formula: '今日趋势 = 上一趋势 × 0.80 + 今日实测 × 0.20',
      scale: [
        {
          label: '为什么看趋势',
          detail: '单日体重波动 0.5–1.5 kg 很常见，趋势线能避免被水分干扰误判',
        },
        {
          label: '缺失日处理',
          detail: '未称重的日子沿用上一日趋势，连续记录越多曲线越贴近真实变化',
        },
      ],
    },
    pr: {
      code: 'PR',
      name: '个人最佳纪录',
      subtitle: 'Personal Record',
      summary:
        '你在某个动作上创下的个人最高表现。练完后会自动从最高负重、最高估算 1RM 与最佳单组训练量三个维度对比历史最佳并生成课后战报',
      formula: '单组训练量 = 负重 × 次数（仅统计非热身正式组）',
      scale: [
        { label: '最高负重 PR', detail: '该动作单组举起过的最大实际重量' },
        { label: '最高 e1RM PR', detail: '按 Epley 公式换算出的历史最高单次能力' },
        { label: '单组容量 PR', detail: '单组内完成的最高「重量 × 次数」总负荷' },
      ],
    },
    bmi: {
      code: 'BMI',
      name: '身体质量指数',
      subtitle: 'Body Mass Index',
      summary:
        '结合身高与体重快速评估体型区间的常规参考指标。注意 BMI 无法区分肌肉量与体脂率，规律力量训练者肌肉占比高时可能偏高，建议结合体脂率与腰围一起看',
      formula: 'BMI = 体重 (kg) ÷ 身高² (m²)',
      scale: [
        { label: '常规参考', detail: '成人常见健康参考区间约 18.5–23.9，力量训练者需结合围度判断' },
      ],
    },
    bmr: {
      code: 'BMR',
      name: '基础代谢率',
      subtitle: 'Basal Metabolic Rate',
      summary:
        '人体在完全清醒、静卧且未消化食物的静息状态下，维持呼吸、心跳与体温等基本生命活动每天消耗的最低热量，不包含日常走动和训练消耗',
      formula: 'BMR 与体重、身高、年龄及瘦体重密切相关，通常占 TDEE 的 60%–70%',
      scale: [
        {
          label: '与 TDEE 区别',
          detail: 'BMR 是静息底线，饮食热量规划应以包含活动与训练的 TDEE 为准',
        },
      ],
    },
    deload: {
      code: '减载周',
      name: '计划性减载恢复期',
      subtitle: 'Deload Week · 清除累积疲劳',
      summary:
        '在连续 3–7 周渐进负荷后主动安排的轻负荷恢复周，用来消散神经与关节疲劳、巩固适应成果。在迹里开启减载后会自动按比例下调开练时的组数与负重，同时保留原有课表模板不被改乱',
      formula: '默认策略：约 60% 有效组数 × 约 80% 目标负重（目标 RIR 上调至 4）',
      scale: [
        { label: '什么时候用', detail: '周期末周自动触发，或连续出现高 RPE、睡眠与恢复下降时使用' },
      ],
    },
    effectiveVolume: {
      code: '有效容量',
      name: '有效训练量与有效组',
      subtitle: 'Effective Volume & Sets · 不含热身',
      summary:
        '只统计真正产生肌肉与力量刺激的正式组（自动排除热身组，按组数或负重 × 次数累计）。合理的周容量区间能兼顾增长效率与恢复空间',
      formula: '单组容量 = 负重 × 次数；有效组 = 非热身且已完成的正式组',
      scale: [
        { label: '推荐周区间', detail: '多数肌群每周约 10–20 有效组为高效刺激区间' },
        { label: '过少 / 过多', detail: '低于 10 组偏于维持，持续高于 20 组需留意恢复与减载信号' },
      ],
    },
    progressiveOverload: {
      code: '渐进超负荷',
      name: '渐进超负荷原则',
      subtitle: 'Progressive Overload',
      summary:
        '随着身体逐渐适应当前强度，有节奏地提升训练刺激（如增加负重、多做 1–2 次、优化动作控制或微调有效组数），让力量与肌肉持续获得向上适应的信号',
      formula: '常见路径：先稳住标准动作完成目标次数 → 再加少量负重或组数',
      scale: [
        {
          label: '周度校准依据',
          detail: '结合近期实际完成组数与 RPE 反馈，若余力充足则给出小幅递增建议',
        },
      ],
    },
  },
  exercise: {
    dialogLabel: '动作快速浏览',
    close: '关闭动作浏览',
    loading: '正在加载动作信息',
    loadFailed: '暂时无法加载该动作详情，可能已被移除或网络异常',
    openDetail: '查看完整详情',
    primaryMuscles: '主要肌群',
    secondaryMuscles: '辅助肌群',
    equipment: '器械',
    recordType: '记录类型',
    instructions: '操作步骤',
    tips: '关键要点',
    originSystem: '官方动作',
    originCustom: '自建动作',
    frameAria: '第 {{index}} 帧',
  },
} as const
