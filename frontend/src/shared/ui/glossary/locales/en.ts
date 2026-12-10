export default {
  ui: {
    close: 'Close explanation',
    formulaLabel: 'Formula & scope',
    scaleLabel: 'Quick reference',
    dialogLabel: 'Metric explanation',
  },
  terms: {
    rpe: {
      code: 'RPE',
      name: 'Rate of Perceived Exertion',
      subtitle: '6–10 Resistance Training Scale',
      summary:
        'A subjective measure of how hard a set felt upon completion. Paired with reps in reserve, it helps regulate daily load and fatigue without maxing out blindly',
      formula: 'RPE ≈ 10 − RIR (half-steps from 6.0 to 10.0)',
      scale: [
        {
          label: 'RPE 6–7',
          detail: 'Bar speed stays brisk with 3–4 reps left, ideal for warmups or deloads',
        },
        {
          label: 'RPE 8',
          detail: 'Challenging yet controlled with ~2 reps in reserve, core hypertrophy zone',
        },
        {
          label: 'RPE 9',
          detail: 'Near maximal with at most 1 rep left, best saved for top or final sets',
        },
        { label: 'RPE 10', detail: 'True muscular failure with zero clean reps remaining' },
      ],
    },
    rir: {
      code: 'RIR',
      name: 'Reps in Reserve',
      subtitle: 'Proximity to Failure',
      summary:
        'How many more clean repetitions you could have performed at the end of a set. Mesocycles prescribe target RIR across weeks to balance stimulus and recovery',
      formula: 'RIR ≈ 10 − RPE',
      scale: [
        { label: 'RIR 3–4', detail: 'Conservative buffer used in intro weeks and planned deloads' },
        {
          label: 'RIR 1–2',
          detail: 'Sweet spot for productive strength and hypertrophy progression',
        },
        { label: 'RIR 0', detail: 'Taken to failure; high recovery cost so apply selectively' },
      ],
    },
    e1rm: {
      code: 'e1RM',
      name: 'Estimated One-Rep Max',
      subtitle: 'Epley Formula Projection',
      summary:
        'Projects the heaviest weight you could lift for a single rep based on submaximal working sets. Tracks strength trends continuously without risky 1RM testing',
      formula: 'e1RM = Weight × (1 + Reps / 30) (1 rep equals weight itself; warmups excluded)',
      scale: [
        { label: 'Example', detail: '100 kg for 5 reps → e1RM ≈ 100 × (1 + 5 / 30) = 116.7 kg' },
        {
          label: 'Scope',
          detail: 'Computed only from completed non-warmup sets with load and reps',
        },
      ],
    },
    tdee: {
      code: 'TDEE',
      name: 'Total Daily Energy Expenditure',
      subtitle: 'Daily Burn Baseline & Adaptive Calibration',
      summary:
        'Total calories burned per day across resting metabolism, daily movement, and training. Ji back-calculates adaptive TDEE from 28 days of logged intake and EMA weight trend',
      formula: 'Adaptive TDEE ≈ 28-day avg intake − (trend weight change rate × energy equivalent)',
      scale: [
        {
          label: 'Fat loss',
          detail: 'Aim roughly 300–500 kcal below real TDEE while guarding strength',
        },
        {
          label: 'Lean gain',
          detail: 'Aim roughly 150–300 kcal above real TDEE to limit excess fat gain',
        },
      ],
    },
    ema: {
      code: 'EMA',
      name: 'Exponential Moving Average',
      subtitle: 'Smoothed Weight Trend · α = 0.20',
      summary:
        'A weighted trend line that emphasizes recent weigh-ins while carrying momentum forward, filtering out daily water, sodium, and glycogen noise',
      formula: 'Today trend = Previous trend × 0.80 + Today weigh-in × 0.20',
      scale: [
        {
          label: 'Why smooth',
          detail: 'Daily scale swings of 0.5–1.5 kg are normal; EMA reveals true direction',
        },
        {
          label: 'Missed days',
          detail: 'Unlogged days carry the prior trend value until the next weigh-in',
        },
      ],
    },
    pr: {
      code: 'PR',
      name: 'Personal Record',
      subtitle: 'All-Time Exercise Best',
      summary:
        'Your highest recorded performance on an exercise. Post-workout recaps automatically check max load, best e1RM, and best single-set volume against history',
      formula: 'Set volume = Weight × Reps (non-warmup working sets only)',
      scale: [
        { label: 'Max weight PR', detail: 'Heaviest actual load completed in any working set' },
        { label: 'Best e1RM PR', detail: 'Highest Epley-estimated single-rep strength mark' },
        { label: 'Set volume PR', detail: 'Highest single-set tonnage (weight × reps)' },
      ],
    },
    bmi: {
      code: 'BMI',
      name: 'Body Mass Index',
      subtitle: 'Weight-to-Height Screening Ratio',
      summary:
        'A simple height-adjusted weight ratio used as a general population reference. Because BMI cannot separate muscle from fat, strength athletes should pair it with waist and body-fat trends',
      formula: 'BMI = Weight (kg) ÷ Height² (m²)',
      scale: [
        {
          label: 'Context',
          detail: 'Interpret alongside waist circumference and body-fat percentage for lifters',
        },
      ],
    },
    bmr: {
      code: 'BMR',
      name: 'Basal Metabolic Rate',
      subtitle: 'Resting Energy Floor',
      summary:
        'The minimum daily calories your body needs at complete rest to sustain breathing, circulation, and core temperature, excluding daily movement and exercise',
      formula: 'Driven by body mass, height, age, and lean tissue; usually 60%–70% of TDEE',
      scale: [
        {
          label: 'vs TDEE',
          detail: 'BMR is the resting floor; daily calorie targets should always be set from TDEE',
        },
      ],
    },
    deload: {
      code: 'Deload',
      name: 'Planned Deload Week',
      subtitle: 'Structured Fatigue Clearance',
      summary:
        'A scheduled lower-stress week after 3–7 progressive weeks to dissipate neural and joint fatigue. Ji scales sets and load automatically on workout launch while leaving your base templates intact',
      formula: 'Default taper: ~60% working sets × ~80% target load (target RIR raised to 4)',
      scale: [
        {
          label: 'When to use',
          detail: 'Triggered on the final mesocycle week or when high RPE and fatigue pile up',
        },
      ],
    },
    effectiveVolume: {
      code: 'Effective Volume',
      name: 'Effective Sets & Tonnage',
      subtitle: 'Working Sets Excluding Warmups',
      summary:
        'Counts only productive working sets that drive adaptation while excluding warmup sets, tracked either as weekly sets per muscle or total weight × reps tonnage',
      formula: 'Set volume = Weight × Reps; Effective sets = completed non-warmup sets',
      scale: [
        {
          label: 'Weekly zone',
          detail: '10–20 effective sets per muscle group per week is a solid hypertrophy zone',
        },
        {
          label: 'Balance',
          detail: 'Below 10 leans toward maintenance; sustained 20+ calls for careful recovery',
        },
      ],
    },
    progressiveOverload: {
      code: 'Overload',
      name: 'Progressive Overload',
      subtitle: 'Gradual Training Stimulus Increase',
      summary:
        'Systematically raising mechanical demand over time—by adding weight, earning extra reps with clean form, or adjusting working sets—so strength and muscle keep adapting',
      formula:
        'Typical progression: hit target reps with spare RIR first, then nudge load or volume',
      scale: [
        {
          label: 'Weekly nudges',
          detail: 'Uses recent completed sets and RPE feedback to suggest small next-week bumps',
        },
      ],
    },
  },
  exercise: {
    dialogLabel: 'Exercise quick view',
    close: 'Close exercise preview',
    loading: 'Loading exercise details',
    loadFailed: 'Couldn’t load this exercise right now. It may be unavailable or offline',
    openDetail: 'Open full details',
    primaryMuscles: 'Primary',
    secondaryMuscles: 'Secondary',
    equipment: 'Equipment',
    recordType: 'Logging',
    instructions: 'Instructions',
    tips: 'Key tips',
    originSystem: 'Official',
    originCustom: 'Custom',
    frameAria: 'Frame {{index}}',
  },
} as const
