-- 迹动作库初始内容；由 scripts/exercises/catalog.mjs --write 生成。
-- 一次性 Flyway 数据迁移，应用启动不覆盖后台修订。已执行后不得改写。

insert into exercise (id, name, english_name, normalized_name, normalized_english_name, origin, status, category, record_type, instructions, tips, mistakes, source_name, source_url, author, license, license_url, changes, created_at, updated_at) values
('f71cbe4d-07ba-573f-a93a-afbcc7c85460', '杠铃卧推', 'Bench Press', '杠铃卧推', 'bench press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '杠铃降向胸部中下段，使用保护架或保护人员。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', 'wger / Bench Press', 'https://wger.de/api/v2/exerciseinfo/73/', 'sistab2', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ac0cb9e6-6655-5403-a4e7-2a6bf6017fa4', '上斜杠铃卧推', 'Incline Bench Press - Barbell', '上斜杠铃卧推', 'incline bench press - barbell', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '训练凳设置为稳定的上斜角度；角度不应迫使肩部耸起或腰部过伸。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', 'wger / Incline Bench Press - Barbell', 'https://wger.de/api/v2/exerciseinfo/538/', 'wger.de, Mahoney', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c54fa539-b87d-54a7-a2c6-ddc0705f4e99', '下斜杠铃卧推', 'Decline Bench Press Barbell', '下斜杠铃卧推', 'decline bench press barbell', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先固定双腿，再解杠和回杠。
先固定双腿并确认上下凳方式，结束时安全回收负重。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', 'wger / Decline Bench Press Barbell', 'https://wger.de/api/v2/exerciseinfo/185/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('bff1ebaf-b8ea-524c-a7ff-62ecc349dced', '窄握杠铃卧推', 'Bench Press Narrow Grip', '窄握杠铃卧推', 'bench press narrow grip', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '双手略窄于常规卧推，肘部靠近躯干。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', 'wger / Bench Press Narrow Grip', 'https://wger.de/api/v2/exerciseinfo/76/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('f4e45219-7171-5356-a708-c6900aa91b55', '反握杠铃卧推', 'Reverse Grip Bench Press', '反握杠铃卧推', 'reverse grip bench press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '使用封闭握法和保护人员，先确认手腕能稳定控制。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', 'wger / Reverse Grip Bench Press', 'https://wger.de/api/v2/exerciseinfo/498/', 'bl0sh', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('047b8054-dbd7-59e8-a0d6-9969a74fa67e', '暂停卧推', 'Pause Bench', '暂停卧推', 'pause bench', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '杠铃到达底部后主动停住，保持张力再推起。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', 'wger / Pause Bench', 'https://wger.de/api/v2/exerciseinfo/445/', 'Mens Fitness', 'CC0', 'https://creativecommons.org/publicdomain/zero/1.0/', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('7dcf2c65-57ec-5e2a-a795-ecc3f6aaf816', '地板杠铃卧推', 'Barbell Floor Press', '地板杠铃卧推', 'barbell floor press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '上臂轻触地面即停止下降，不在地面弹起。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('19966c16-fce8-5a32-af17-51d933fc55db', '架上卧推', 'Pin Bench Press BB', '架上卧推', 'pin bench press bb', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '把安全杆调到预定起始高度，每次从静止状态推起。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', 'wger / Pin Bench Press BB', 'https://wger.de/api/v2/exerciseinfo/1436/', 'M9', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('14cbe4f9-871e-55f7-a770-d60993e4a1b9', '哑铃卧推', 'Benchpress Dumbbells', '哑铃卧推', 'benchpress dumbbells', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', 'wger / Benchpress Dumbbells', 'https://wger.de/api/v2/exerciseinfo/75/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('92c257de-2878-5f5f-a5d1-9de5366eec7e', '上斜哑铃卧推', 'Incline Bench Press - Dumbbell', '上斜哑铃卧推', 'incline bench press - dumbbell', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '训练凳设置为稳定的上斜角度；角度不应迫使肩部耸起或腰部过伸。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', 'wger / Incline Bench Press - Dumbbell', 'https://wger.de/api/v2/exerciseinfo/537/', 'wger.de, tuckerm', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('750299ed-7b4f-581e-a84f-22a346008241', '下斜哑铃卧推', 'Decline Bench Press Dumbbell', '下斜哑铃卧推', 'decline bench press dumbbell', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先固定双腿并确认上下凳方式，结束时安全回收负重。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', 'wger / Decline Bench Press Dumbbell', 'https://wger.de/api/v2/exerciseinfo/186/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('0c2d9749-506d-52a3-a72b-5c0bb735775b', '哑铃地板卧推', 'Dumbbell Floor Press', '哑铃地板卧推', 'dumbbell floor press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', 'wger / Dumbbell Floor Press', 'https://wger.de/api/v2/exerciseinfo/1084/', 'wger contributors', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('294760b7-c7fe-59e5-a23d-27a2c24a0c2b', '单臂哑铃卧推', 'Single Arm Dumbbell Bench Press', '单臂哑铃卧推', 'single arm dumbbell bench press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '另一侧肩背保持贴凳，避免躯干被负重带动旋转。
一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('cd3b547c-5f2d-5b2f-ad85-d16ff26319b0', '交替哑铃卧推', 'Alternating Dumbbell Bench Press', '交替哑铃卧推', 'alternating dumbbell bench press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧推举时，另一侧保持稳定，按相同幅度交替。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('862172ff-4e02-51e9-abf4-55aa928f3c69', '哑铃对握卧推', 'Neutral Grip Dumbbell Bench Press', '哑铃对握卧推', 'neutral grip dumbbell bench press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '双掌相对，前臂保持在哑铃下方。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a3abcb4a-fd0d-5bda-a95c-4787481877d8', '哑铃挤压卧推', 'Dumbbell Hex Press', '哑铃挤压卧推', 'dumbbell hex press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '两只哑铃轻轻相抵，不以失控挤压换取负重。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', 'wger / Dumbbell Hex Press', 'https://wger.de/api/v2/exerciseinfo/1353/', 'Anastasious', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1eb80f82-5e7c-5a41-abfe-f8e24bbd9b43', '史密斯卧推', 'Smith Press', '史密斯卧推', 'smith press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调好安全限位，空杆确认站位或凳位与固定轨迹相符。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', 'wger / Smith Press', 'https://wger.de/api/v2/exerciseinfo/916/', 'novadani', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c0861182-c035-5658-aacc-afedfafca585', '史密斯上斜卧推', 'Incline Bench Press - MP', '史密斯上斜卧推', 'incline bench press - mp', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '训练凳设置为稳定的上斜角度；角度不应迫使肩部耸起或腰部过伸。
先调好安全限位，空杆确认站位或凳位与固定轨迹相符。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', 'wger / Incline Bench Press - MP', 'https://wger.de/api/v2/exerciseinfo/539/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c83ca844-682f-56d8-ad30-4e5a9a878530', '史密斯下斜卧推', 'Smith Machine Decline Bench Press', '史密斯下斜卧推', 'smith machine decline bench press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先固定双腿并确认上下凳方式，结束时安全回收负重。
先调好安全限位，空杆确认站位或凳位与固定轨迹相符。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6b2781a2-d94e-56cd-ab4e-fa8073019311', '史密斯窄握卧推', 'Smith Machine Close-grip Bench Press', '史密斯窄握卧推', 'smith machine close-grip bench press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调好安全限位，空杆确认站位或凳位与固定轨迹相符。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', 'wger / Smith Machine Close-grip Bench Press', 'https://wger.de/api/v2/exerciseinfo/598/', 'tuckerm', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e6e4a642-d861-56a4-ae2e-e2404003ef47', '坐姿器械推胸', 'Chest Press', '坐姿器械推胸', 'chest press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '调节座椅，使把手位于胸部附近。
按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', 'wger / Chest Press', 'https://wger.de/api/v2/exerciseinfo/129/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9cf49296-c528-52e4-a993-f5b296d68009', '上斜器械推胸', 'Incline Machine Chest Press', '上斜器械推胸', 'incline machine chest press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('efb1d8a1-4268-5e38-ae4c-3904f100497b', '下斜器械推胸', 'Decline Machine Chest Press', '下斜器械推胸', 'decline machine chest press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('f4f39eac-fd24-5b34-a714-92708cb43ae6', '单臂器械推胸', 'Single Arm Machine Chest Press', '单臂器械推胸', 'single arm machine chest press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('982fdc11-7ea5-5d26-a4b0-69a6c3598bd6', '站姿绳索推胸', 'Standing Cable Chest Press', '站姿绳索推胸', 'standing cable chest press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '采用前后站姿，避免被滑轮拉向后方。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('483c87f3-6278-507e-a2ba-2bc2667fcf26', '单臂绳索推胸', 'Single Arm Cable Chest Press', '单臂绳索推胸', 'single arm cable chest press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('15f99f3a-c294-5302-a4ac-fd2abcebefa8', '仰卧绳索推胸', 'Lying Cable Chest Press', '仰卧绳索推胸', 'lying cable chest press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('81d74ab6-9c1c-5c27-aed4-bec2803193ef', '弹力带推胸', 'Resistance Band Chest Press', '弹力带推胸', 'resistance band chest press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '将弹力带可靠固定在身后胸部高度，先检查是否磨损。
先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ecef3745-2185-57ce-a303-ff1a899ca84b', '健身球哑铃卧推', 'Stability Ball Dumbbell Chest Press', '健身球哑铃卧推', 'stability ball dumbbell chest press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '肩背支撑在球上，先用轻负重确认球体不会滑动。
调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。
握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。
推起至手臂接近伸直，再缓慢回到起始位置。', '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。
先用轻重量确认器械轨迹与支撑位置。', '用胸部反弹负重，或在推起时明显耸肩。
手腕后折、身体失去支撑，仍继续增加重量。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8c2a867f-7dbf-5812-a147-ef52539c655d', '平板哑铃飞鸟', 'Fly With Dumbbells', '平板哑铃飞鸟', 'fly with dumbbells', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '稳定躯干，手臂向两侧打开，肘部保留轻微弯曲。
以肩关节的水平内收带动手臂向身体前方合拢。
保持肘部角度基本不变，有控制地打开。', '想象用上臂抱拢，避免把飞鸟做成屈肘推举。
打开幅度以肩部无不适且能够主动控制为准。', '为了拉伸感而让肩部过度后伸。
借助甩动或大幅屈肘完成动作。', 'wger / Fly With Dumbbells', 'https://wger.de/api/v2/exerciseinfo/238/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a867971c-259d-5814-a3b6-f1589d3e48bc', '上斜哑铃飞鸟', 'Incline Dumbbell Fly', '上斜哑铃飞鸟', 'incline dumbbell fly', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '训练凳设置为稳定的上斜角度；角度不应迫使肩部耸起或腰部过伸。
稳定躯干，手臂向两侧打开，肘部保留轻微弯曲。
以肩关节的水平内收带动手臂向身体前方合拢。
保持肘部角度基本不变，有控制地打开。', '想象用上臂抱拢，避免把飞鸟做成屈肘推举。
打开幅度以肩部无不适且能够主动控制为准。', '为了拉伸感而让肩部过度后伸。
借助甩动或大幅屈肘完成动作。', 'wger / Incline Dumbbell Fly', 'https://wger.de/api/v2/exerciseinfo/308/', 'tuckerm', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('969b2e8b-dd27-5ab1-abe7-81bfc1707599', '下斜哑铃飞鸟', 'Fly With Dumbbells, Decline Bench', '下斜哑铃飞鸟', 'fly with dumbbells, decline bench', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先固定双腿并确认上下凳方式，结束时安全回收负重。
稳定躯干，手臂向两侧打开，肘部保留轻微弯曲。
以肩关节的水平内收带动手臂向身体前方合拢。
保持肘部角度基本不变，有控制地打开。', '想象用上臂抱拢，避免把飞鸟做成屈肘推举。
打开幅度以肩部无不适且能够主动控制为准。', '为了拉伸感而让肩部过度后伸。
借助甩动或大幅屈肘完成动作。', 'wger / Fly With Dumbbells, Decline Bench', 'https://wger.de/api/v2/exerciseinfo/239/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3508bbfb-b9dc-5e61-a75d-dc699077d289', '高位绳索夹胸', 'Cable Cross-over', '高位绳索夹胸', 'cable cross-over', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '滑轮设在肩部上方，双手向前下方合拢。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定躯干，手臂向两侧打开，肘部保留轻微弯曲。
以肩关节的水平内收带动手臂向身体前方合拢。
保持肘部角度基本不变，有控制地打开。', '想象用上臂抱拢，避免把飞鸟做成屈肘推举。
打开幅度以肩部无不适且能够主动控制为准。', '为了拉伸感而让肩部过度后伸。
借助甩动或大幅屈肘完成动作。', 'wger / Cable Cross-over', 'https://wger.de/api/v2/exerciseinfo/323/', 'wger.de, tuckerm', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('0c21ff78-2ab0-5821-acfe-c162d77d7767', '低位绳索夹胸', 'Low Pulley Cable Fly', '低位绳索夹胸', 'low pulley cable fly', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '滑轮设在低位，双手向前上方合拢。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定躯干，手臂向两侧打开，肘部保留轻微弯曲。
以肩关节的水平内收带动手臂向身体前方合拢。
保持肘部角度基本不变，有控制地打开。', '想象用上臂抱拢，避免把飞鸟做成屈肘推举。
打开幅度以肩部无不适且能够主动控制为准。', '为了拉伸感而让肩部过度后伸。
借助甩动或大幅屈肘完成动作。', 'wger / Low Pulley Cable Fly', 'https://wger.de/api/v2/exerciseinfo/1270/', 'FEFFO', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('0ac44d63-2312-528d-a9d8-ae9b6948eb65', '中位绳索夹胸', 'Fly With Cable', '中位绳索夹胸', 'fly with cable', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '滑轮接近肩部高度，沿胸前弧线合拢。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定躯干，手臂向两侧打开，肘部保留轻微弯曲。
以肩关节的水平内收带动手臂向身体前方合拢。
保持肘部角度基本不变，有控制地打开。', '想象用上臂抱拢，避免把飞鸟做成屈肘推举。
打开幅度以肩部无不适且能够主动控制为准。', '为了拉伸感而让肩部过度后伸。
借助甩动或大幅屈肘完成动作。', 'wger / Fly With Cable', 'https://wger.de/api/v2/exerciseinfo/237/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('767773d5-57ce-541a-aea7-07046fe4673f', '单臂绳索夹胸', 'Single Arm Cable Fly', '单臂绳索夹胸', 'single arm cable fly', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定躯干，手臂向两侧打开，肘部保留轻微弯曲。
以肩关节的水平内收带动手臂向身体前方合拢。
保持肘部角度基本不变，有控制地打开。', '想象用上臂抱拢，避免把飞鸟做成屈肘推举。
打开幅度以肩部无不适且能够主动控制为准。', '为了拉伸感而让肩部过度后伸。
借助甩动或大幅屈肘完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('885909b5-571a-59fb-a1aa-1960cb939d77', '仰卧绳索飞鸟', 'Lying Cable Fly', '仰卧绳索飞鸟', 'lying cable fly', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定躯干，手臂向两侧打开，肘部保留轻微弯曲。
以肩关节的水平内收带动手臂向身体前方合拢。
保持肘部角度基本不变，有控制地打开。', '想象用上臂抱拢，避免把飞鸟做成屈肘推举。
打开幅度以肩部无不适且能够主动控制为准。', '为了拉伸感而让肩部过度后伸。
借助甩动或大幅屈肘完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('bf739e7f-93f1-52ff-a095-776cf6d0ed7b', '上斜绳索飞鸟', 'Incline Cable Fly', '上斜绳索飞鸟', 'incline cable fly', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '训练凳设置为稳定的上斜角度；角度不应迫使肩部耸起或腰部过伸。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定躯干，手臂向两侧打开，肘部保留轻微弯曲。
以肩关节的水平内收带动手臂向身体前方合拢。
保持肘部角度基本不变，有控制地打开。', '想象用上臂抱拢，避免把飞鸟做成屈肘推举。
打开幅度以肩部无不适且能够主动控制为准。', '为了拉伸感而让肩部过度后伸。
借助甩动或大幅屈肘完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('43fdf654-bca7-5dbf-ac79-5f95375c8b3c', '蝴蝶机夹胸', 'Butterfly', '蝴蝶机夹胸', 'butterfly', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '调整座椅，让上臂与器械转轴高度相符。
按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
稳定躯干，手臂向两侧打开，肘部保留轻微弯曲。
以肩关节的水平内收带动手臂向身体前方合拢。
保持肘部角度基本不变，有控制地打开。', '想象用上臂抱拢，避免把飞鸟做成屈肘推举。
打开幅度以肩部无不适且能够主动控制为准。', '为了拉伸感而让肩部过度后伸。
借助甩动或大幅屈肘完成动作。', 'wger / Butterfly', 'https://wger.de/api/v2/exerciseinfo/135/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('41c7a3f0-da47-5119-a67e-80102ef293be', '直臂器械夹胸', 'Machine Chest Fly', '直臂器械夹胸', 'machine chest fly', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
稳定躯干，手臂向两侧打开，肘部保留轻微弯曲。
以肩关节的水平内收带动手臂向身体前方合拢。
保持肘部角度基本不变，有控制地打开。', '想象用上臂抱拢，避免把飞鸟做成屈肘推举。
打开幅度以肩部无不适且能够主动控制为准。', '为了拉伸感而让肩部过度后伸。
借助甩动或大幅屈肘完成动作。', 'wger / Machine chest fly', 'https://wger.de/api/v2/exerciseinfo/926/', 'novadani', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1cfee3db-1053-53dc-a92e-58b5d1ba51c4', '弹力带夹胸', 'Resistance Band Chest Fly', '弹力带夹胸', 'resistance band chest fly', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
稳定躯干，手臂向两侧打开，肘部保留轻微弯曲。
以肩关节的水平内收带动手臂向身体前方合拢。
保持肘部角度基本不变，有控制地打开。', '想象用上臂抱拢，避免把飞鸟做成屈肘推举。
打开幅度以肩部无不适且能够主动控制为准。', '为了拉伸感而让肩部过度后伸。
借助甩动或大幅屈肘完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a98eba79-34e0-5202-aa5c-60595541c485', '悬吊飞鸟', 'Suspension Chest Fly', '悬吊飞鸟', 'suspension chest fly', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '从较直立的身体角度开始，保持全身稳定。
稳定躯干，手臂向两侧打开，肘部保留轻微弯曲。
以肩关节的水平内收带动手臂向身体前方合拢。
保持肘部角度基本不变，有控制地打开。', '想象用上臂抱拢，避免把飞鸟做成屈肘推举。
打开幅度以肩部无不适且能够主动控制为准。', '为了拉伸感而让肩部过度后伸。
借助甩动或大幅屈肘完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b903958f-543c-561b-a74c-0fcf9a15d634', '标准俯卧撑', 'Push-up', '标准俯卧撑', 'push-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', 'wger / Push-Up', 'https://wger.de/api/v2/exerciseinfo/1551/', 'Settebello', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('814de74c-30e6-5d9c-a6cc-3256ad91a3f4', '跪姿俯卧撑', 'Knee Push-ups', '跪姿俯卧撑', 'knee push-ups', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '膝盖着地，膝至肩保持稳定直线。
双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', 'wger / knee push-ups', 'https://wger.de/api/v2/exerciseinfo/1218/', 'PaukOne', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d1b47fc4-4c81-50bc-a233-4797f1f5b1e4', '上斜俯卧撑', 'Push-Ups Incline', '上斜俯卧撑', 'push-ups incline', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '双手放在稳定的抬高支撑面上。
训练凳设置为稳定的上斜角度；角度不应迫使肩部耸起或腰部过伸。
双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', 'wger / Push-Ups | Incline', 'https://wger.de/api/v2/exerciseinfo/1111/', 'anon1337', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('bd03dae5-4de2-5f7b-ac18-6b3ccbad2b41', '下斜俯卧撑', 'Push-Ups Decline', '下斜俯卧撑', 'push-ups decline', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '双脚放在稳定支撑面，保持骨盆水平。
先固定双腿并确认上下凳方式，结束时安全回收负重。
双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', 'wger / Push-Ups | Decline', 'https://wger.de/api/v2/exerciseinfo/1112/', 'anon1337', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5ecf522b-298d-5413-a3c5-b8083ed9de24', '窄距俯卧撑', 'Close-grip Press-ups', '窄距俯卧撑', 'close-grip press-ups', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', 'wger / Close-grip Press-ups', 'https://wger.de/api/v2/exerciseinfo/1086/', 'philip', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('09731c50-a8ef-591b-a7ac-2a7025f685d9', '钻石俯卧撑', 'Diamond Push Ups', '钻石俯卧撑', 'diamond push ups', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '双手靠近但不强求手指接触，以手腕舒适为准。
双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', 'wger / Diamond push ups', 'https://wger.de/api/v2/exerciseinfo/386/', 'notdefine', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('abc8bfa9-69ea-5ea7-a66a-6db839d6da43', '宽距俯卧撑', 'Wide Grip Push-up', '宽距俯卧撑', 'wide grip push-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('35ff187a-414f-524a-ada5-2a136c4abd6f', '支架俯卧撑', 'Push-Ups Parallettes', '支架俯卧撑', 'push-ups parallettes', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '握紧稳定支架，下降不超过肩部可控制幅度。
双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', 'wger / Push-Ups | Parallettes', 'https://wger.de/api/v2/exerciseinfo/1113/', 'anon1337', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('34595550-05f1-545b-a3f4-e83b85055a48', '吊环俯卧撑', 'Ring Push-up', '吊环俯卧撑', 'ring push-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a7b5709f-5f0c-554b-a648-841ebc8f7910', '悬吊俯卧撑', 'Suspension Push-up', '悬吊俯卧撑', 'suspension push-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('0d6d0dba-f7b5-5bf9-a377-016993351e86', '弹力带俯卧撑', 'Banded Push-up', '弹力带俯卧撑', 'banded push-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '弹力带绕过背部并稳固压在双手下方。
先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5b9a659b-d5b7-57aa-a451-57f31bccb37e', '负重俯卧撑', 'Weighted Push-up', '负重俯卧撑', 'weighted push-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '由同伴稳定负重，避免杠铃片滑向颈部。
双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8259b704-9c4b-5a01-a6bc-eb68dd96b601', '单臂俯卧撑', 'One Armed Push-ups', '单臂俯卧撑', 'one armed push-ups', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '扩大双脚支撑，避免旋转躯干来缩短动作。
一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', 'wger / One armed push-ups', 'https://wger.de/api/v2/exerciseinfo/1293/', 'clafal', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a514b400-5523-56f5-ae54-f2d27e502097', '弓箭手俯卧撑', 'Archer Push-up', '弓箭手俯卧撑', 'archer push-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('16abb731-5fa2-5341-a2c1-bcd4b6f12d01', '交替侧移俯卧撑', 'Side to Side Push Ups', '交替侧移俯卧撑', 'side to side push ups', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', 'wger / Side to Side Push Ups', 'https://wger.de/api/v2/exerciseinfo/583/', 'nate303303', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a5d5d654-e8ca-581f-a9b6-9f6ece074a4c', '释放双手俯卧撑', 'Hand Release Push-up', '释放双手俯卧撑', 'hand release push-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '胸腹轻触地面后短暂抬手，重新建立支撑再推起。
双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ab990b3c-930b-5a68-ace7-c0d20b25a59e', '击掌俯卧撑', 'Clapping Push-up', '击掌俯卧撑', 'clapping push-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '轻柔落地，若无法控制冲击则改回普通俯卧撑。
双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('4ee96f98-6707-5dce-aaec-dabf266f8924', '爆发俯卧撑', 'Plyometric Push-up', '爆发俯卧撑', 'plyometric push-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('4bce10e9-e24c-5860-a6e5-dff1e84c7293', '蜘蛛俯卧撑', 'Spiderman Push-up', '蜘蛛俯卧撑', 'spiderman push-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '下降时一侧膝盖向同侧肘部靠近。
双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('bf7fc3b9-0402-526d-aa5e-8258e9fa8152', '旋转俯卧撑', 'Push-up Rotations', '旋转俯卧撑', 'push-up rotations', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', 'wger / Push-up rotations', 'https://wger.de/api/v2/exerciseinfo/985/', 'Miroslav Mazel (imported from Feeel)', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3bf1b4e2-c6ab-5889-a7ef-ed8eda82a497', '印式俯卧撑', 'Hindu Pushups', '印式俯卧撑', 'hindu pushups', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', 'wger / Hindu Pushups', 'https://wger.de/api/v2/exerciseinfo/1080/', 'Imobard', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9de7bfe9-6f7c-553b-a1e4-8779fb019dbe', '伪俄挺俯卧撑', 'Pseudo Planche Push-up', '伪俄挺俯卧撑', 'pseudo planche push-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '肩部略前移，先确认手腕耐受，不追求过大前倾。
双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', 'wger / Pseudo Planche Push-up', 'https://wger.de/api/v2/exerciseinfo/1284/', 'vdrb', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('496a8eca-7b6d-5997-adc4-490fcf66ab97', '墙面俯卧撑', 'Wall Pushup', '墙面俯卧撑', 'wall pushup', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', 'wger / Wall Pushup', 'https://wger.de/api/v2/exerciseinfo/713/', 'Dexter', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9647009a-cc86-5908-a6c3-c6d312bf60ac', '暂停俯卧撑', 'Paused Push-up', '暂停俯卧撑', 'paused push-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。
屈肘下降，肘部与躯干保持自然夹角。
通过手掌推开支撑面，身体整体上升。', '让胸部靠近支撑面，避免只伸头或下沉髋部。
根据能力选择适当支撑高度。', '塌腰、抬臀，或肘部向两侧过度张开。
下降失控，靠关节末端反弹。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('05d49008-f90b-5825-ae98-997d0dc4a0d4', '站姿杠铃推举', 'Overhead Press', '站姿杠铃推举', 'overhead press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', 'wger / Overhead Press', 'https://wger.de/api/v2/exerciseinfo/687/', 'Vazco, wger.de', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('95f9a210-748a-5b14-ab0b-41284c3ac4fc', '坐姿杠铃推举', 'Seated Barbell Shoulder Press', '坐姿杠铃推举', 'seated barbell shoulder press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6e533e1c-208c-5e9f-a4d5-9fd1a376dd7f', '站姿哑铃推举', 'Standing Dumbbell Shoulder Press', '站姿哑铃推举', 'standing dumbbell shoulder press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a31dd135-6dd7-54d0-a03e-02036a2748d5', '坐姿哑铃推举', 'Shoulder Press Dumbbells', '坐姿哑铃推举', 'shoulder press dumbbells', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', 'wger / Shoulder Press, Dumbbells', 'https://wger.de/api/v2/exerciseinfo/567/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('aad4f406-d177-59f8-ab00-ff39b3e23da8', '阿诺德推举', 'Arnold Shoulder Press', '阿诺德推举', 'arnold shoulder press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '由掌心朝向自己开始，平稳旋转并推起，避免强扭肩部。
从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', 'wger / Arnold Shoulder Press', 'https://wger.de/api/v2/exerciseinfo/20/', 'trzr23', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d9cc47fc-9ece-5c22-a0bb-aa99cb1ad118', '单臂哑铃推举', 'Single Arm Dumbbell Shoulder Press', '单臂哑铃推举', 'single arm dumbbell shoulder press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', 'wger / Single-arm dumbbell shoulder press', 'https://wger.de/api/v2/exerciseinfo/1968/', 'evtimovgeorg', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3feaa80e-ad34-5c51-a2af-f73ca0c15708', '交替哑铃推举', 'Alternating Dumbbell Shoulder Press', '交替哑铃推举', 'alternating dumbbell shoulder press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3cc438f5-92da-5fdc-a5c2-88af881aba2d', '对握哑铃推举', 'Neutral Grip Dumbbell Shoulder Press', '对握哑铃推举', 'neutral grip dumbbell shoulder press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9012dd4e-7fc6-5df6-a5c5-61d4d72d4d0f', 'Z字坐姿推举', 'Z Press', 'z字坐姿推举', 'z press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '坐在地面，双腿向前伸展，躯干保持直立。
从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6265d29c-9c1e-5c53-a707-1060c47a3391', '哑铃Z字推举', 'Dumbbell Z Press', '哑铃z字推举', 'dumbbell z press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e52faae0-6337-5a1c-a785-cd0c3bb01dfa', '史密斯坐姿推举', 'Shoulder Press on Multi Press', '史密斯坐姿推举', 'shoulder press on multi press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调好安全限位，空杆确认站位或凳位与固定轨迹相符。
从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', 'wger / Shoulder Press, on Multi Press', 'https://wger.de/api/v2/exerciseinfo/569/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a1324894-bdaf-56b2-a8ea-20e0c61930a4', '器械推肩', 'Shoulder Press on Machine', '器械推肩', 'shoulder press on machine', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', 'wger / Shoulder Press, on Machine', 'https://wger.de/api/v2/exerciseinfo/543/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('7c753d17-8e0e-594d-ac2a-11ff76c46544', '单臂器械推肩', 'Single Arm Machine Shoulder Press', '单臂器械推肩', 'single arm machine shoulder press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('f13d525c-4080-5e29-adf6-101010e6a579', '站姿绳索推肩', 'Standing Cable Shoulder Press', '站姿绳索推肩', 'standing cable shoulder press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1b00a21c-0743-55ab-a4b4-4162730595e4', '半跪姿绳索推肩', 'Half Kneeling Cable Shoulder Press', '半跪姿绳索推肩', 'half kneeling cable shoulder press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8f7d375a-8b9b-508f-a712-b44727da681c', '弹力带推肩', 'Resistance Band Shoulder Press', '弹力带推肩', 'resistance band shoulder press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('21b218e0-4a99-5689-a5bd-6081065b6528', '单臂壶铃推举', 'Single Kettlebell Press', '单臂壶铃推举', 'single kettlebell press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5ecddf19-f01f-5e3e-ab06-c6a68857e976', '双壶铃推举', 'Double Kettlebell Press', '双壶铃推举', 'double kettlebell press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('cae91026-2c91-5244-ace0-e71884b658a9', '壶铃底朝上推举', 'Bottoms Up Kettlebell Press', '壶铃底朝上推举', 'bottoms up kettlebell press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '壶铃底朝上，从很轻的负重开始保持手腕稳定。
从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e0d4e123-974c-566a-ac6e-0a37f9aa2d84', '半跪姿地雷架推举', 'Half Kneeling Landmine Press', '半跪姿地雷架推举', 'half kneeling landmine press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('38b9a613-a6c2-527f-a8ba-5e221f0eed57', '站姿地雷架推举', 'Landmine Press', '站姿地雷架推举', 'landmine press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', 'wger / Landmine press', 'https://wger.de/api/v2/exerciseinfo/346/', 'Torsten Linnecke, wger.de', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d850e165-86d4-5e17-a7df-2ac3916c2759', '双手地雷架推举', 'Two Hand Landmine Press', '双手地雷架推举', 'two hand landmine press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('90dca05f-7c1b-5385-addd-f7c25379ab92', '半跪姿哑铃推举', 'Half Kneeling Dumbbell Press', '半跪姿哑铃推举', 'half kneeling dumbbell press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。
沿可控制的轨迹向上推起，让前臂保持在负重下方。
接近伸直后平稳下放到肩部附近。', '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。
选择肩部无不适的握法与活动范围。', '靠大幅后仰或腰椎伸展推起负重。
手腕塌陷或头部前伸躲避器械。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d7aa6fca-c384-5a40-a268-73778c8e2814', '站姿哑铃侧平举', 'Lateral Raises', '站姿哑铃侧平举', 'lateral raises', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', 'wger / Lateral Raises', 'https://wger.de/api/v2/exerciseinfo/348/', 'wger.de, BFad07', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9e2aaa85-d464-5f54-aed1-5410d1312fdc', '坐姿哑铃侧平举', 'Seated Dumbbell Side Lateral', '坐姿哑铃侧平举', 'seated dumbbell side lateral', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', 'wger / Seated Dumbbell Side Lateral', 'https://wger.de/api/v2/exerciseinfo/918/', 'novadani', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2dd5d3e9-c535-5aad-aa33-e2d3f26a281c', '单臂哑铃侧平举', 'Single Arm Dumbbell Lateral Raise', '单臂哑铃侧平举', 'single arm dumbbell lateral raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b58574f7-3aab-5388-aeaa-4322ac1a0426', '侧卧哑铃侧平举', 'Side Lying Dumbbell Lateral Raise', '侧卧哑铃侧平举', 'side lying dumbbell lateral raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('311239a1-2de6-5a2a-a511-adb90b742e69', '倾身哑铃侧平举', 'Lean Away Dumbbell Lateral Raise', '倾身哑铃侧平举', 'lean away dumbbell lateral raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1a1a3206-4210-5ca2-a7a4-08fac4ce6b57', '单臂绳索侧平举', 'Cable Lateral Raises Single Arm', '单臂绳索侧平举', 'cable lateral raises single arm', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', 'wger / Cable Lateral Raises (Single Arm)', 'https://wger.de/api/v2/exerciseinfo/1378/', 'carlos3c', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1f5e2e40-4497-55b5-a45b-0136e5f518cb', '背后绳索侧平举', 'Behind Back Cable Lateral Raise', '背后绳索侧平举', 'behind back cable lateral raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8fd2688a-9fc2-5c68-a008-4f57616715cc', '仰卧绳索侧平举', 'Lying Cable Lateral Raise', '仰卧绳索侧平举', 'lying cable lateral raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('941d77dc-f3b3-55df-ae49-bd84e4623184', '器械侧平举', 'Machine Lateral Raise', '器械侧平举', 'machine lateral raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', 'wger / Machine Lateral Raise', 'https://wger.de/api/v2/exerciseinfo/1654/', 'roneydya', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d21783ea-33a8-541a-a318-05afdd57fa4e', '弹力带侧平举', 'Band Lateral Raise', '弹力带侧平举', 'band lateral raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1452ec8d-7ee7-594f-a600-7581d8aa57a6', '哑铃前平举', 'Front Raises', '哑铃前平举', 'front raises', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', 'wger / Front Raises', 'https://wger.de/api/v2/exerciseinfo/256/', 'Manu, wikipedia', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('13d2cd52-3bab-5718-a681-1db065271f0f', '交替哑铃前平举', 'Alternating Dumbbell Front Raise', '交替哑铃前平举', 'alternating dumbbell front raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('db710d4e-b542-5d4b-a9ec-8f49b9310091', '杠铃前平举', 'Barbell Front Raise', '杠铃前平举', 'barbell front raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('474b1ce4-8f76-522f-a713-4ede0752e85b', '杠铃片前平举', 'Front Raises with Plates', '杠铃片前平举', 'front raises with plates', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', 'wger / Front Raises with Plates', 'https://wger.de/api/v2/exerciseinfo/254/', 'Marius, wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a832d8f5-ce3e-5c6c-a77e-464b12ba2b91', '绳索前平举', 'Straight Bar Cable Front Raise', '绳索前平举', 'straight bar cable front raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', 'wger / Straight Bar Cable Front Raise', 'https://wger.de/api/v2/exerciseinfo/917/', 'novadani', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6d8c8dd3-6657-533b-aa46-e7a814db6f11', '绳索绳把前平举', 'Rope Cable Front Raise', '绳索绳把前平举', 'rope cable front raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c55f2a51-214f-5d79-ab35-da6e8244476b', '单臂绳索前平举', 'Single Arm Cable Front Raise', '单臂绳索前平举', 'single arm cable front raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a3fecc4d-d5de-5dfd-a7b5-347769fd7803', '弹力带前平举', 'Band Front Raise', '弹力带前平举', 'band front raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('db280e65-a071-5b39-a89e-30f6f4181b73', '哑铃斜向平举', 'Dumbbell Scaption', '哑铃斜向平举', 'dumbbell scaption', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', 'wger / Dumbbell Scaption', 'https://wger.de/api/v2/exerciseinfo/1602/', 'zdelko', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('4a6acb78-d043-5996-a01c-cf2bd3098dc8', '上斜俯卧Y字平举', 'Incline Prone Y Raise', '上斜俯卧y字平举', 'incline prone y raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '俯卧支撑，上臂沿Y字方向轻轻抬起，避免仰头。
训练凳设置为稳定的上斜角度；角度不应迫使肩部耸起或腰部过伸。
轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2d947f13-a088-5461-a5a4-c30a51066e35', '绳索Y字平举', 'Cable Y Raise', '绳索y字平举', 'cable y raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
轻握器械并稳定躯干，手肘略微弯曲。
由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。
在能够控制的位置停止，再慢慢下放。', '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。
轻负重下控制下降比抬高重量更重要。', '通过腰部摆动甩起负重。
抬臂时手腕过度弯折或肩部出现挤压感仍继续。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6f6dee5b-eaef-5e2e-aa65-da4e94f6da69', '俯身哑铃反向飞鸟', 'Bent-over Lateral Raises', '俯身哑铃反向飞鸟', 'bent-over lateral raises', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '让胸廓和骨盆保持稳定，双臂在身体前方自然下垂。
肘部略弯，以肩部带动双臂向两侧打开。
停在肩部能控制的位置，再缓慢合拢。', '保持后颈自然延长，动作以肩部水平外展为主。
胸部有支撑时不要靠抬胸增加幅度。', '用大幅屈肘把动作做成划船。
耸肩、甩动躯干或为了抬得更高而过度后伸。', 'wger / Bent-over Lateral Raises', 'https://wger.de/api/v2/exerciseinfo/82/', 'apeschel', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('4794fe6a-777c-5d5f-ac18-b1bfc1ec4eb7', '坐姿俯身哑铃飞鸟', 'Seated Rear Delt Raise', '坐姿俯身哑铃飞鸟', 'seated rear delt raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '让胸廓和骨盆保持稳定，双臂在身体前方自然下垂。
肘部略弯，以肩部带动双臂向两侧打开。
停在肩部能控制的位置，再缓慢合拢。', '保持后颈自然延长，动作以肩部水平外展为主。
胸部有支撑时不要靠抬胸增加幅度。', '用大幅屈肘把动作做成划船。
耸肩、甩动躯干或为了抬得更高而过度后伸。', 'wger / Seated rear delt rise', 'https://wger.de/api/v2/exerciseinfo/1098/', 'philip', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('33ad50b9-9bfb-5235-aa8d-86cbb73641fd', '上斜凳反向飞鸟', 'Incline Bench Reverse Fly', '上斜凳反向飞鸟', 'incline bench reverse fly', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '训练凳设置为稳定的上斜角度；角度不应迫使肩部耸起或腰部过伸。
让胸廓和骨盆保持稳定，双臂在身体前方自然下垂。
肘部略弯，以肩部带动双臂向两侧打开。
停在肩部能控制的位置，再缓慢合拢。', '保持后颈自然延长，动作以肩部水平外展为主。
胸部有支撑时不要靠抬胸增加幅度。', '用大幅屈肘把动作做成划船。
耸肩、甩动躯干或为了抬得更高而过度后伸。', 'wger / Incline Bench Reverse Fly', 'https://wger.de/api/v2/exerciseinfo/828/', 'cshep442', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a177e7f6-da28-5c46-a99c-40e254c5c043', '单臂哑铃反向飞鸟', 'Single Arm Dumbbell Reverse Fly', '单臂哑铃反向飞鸟', 'single arm dumbbell reverse fly', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
让胸廓和骨盆保持稳定，双臂在身体前方自然下垂。
肘部略弯，以肩部带动双臂向两侧打开。
停在肩部能控制的位置，再缓慢合拢。', '保持后颈自然延长，动作以肩部水平外展为主。
胸部有支撑时不要靠抬胸增加幅度。', '用大幅屈肘把动作做成划船。
耸肩、甩动躯干或为了抬得更高而过度后伸。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('0a60c8d1-1227-5751-a307-8af68aef61f7', '蝴蝶机反向飞鸟', 'Butterfly Reverse', '蝴蝶机反向飞鸟', 'butterfly reverse', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
让胸廓和骨盆保持稳定，双臂在身体前方自然下垂。
肘部略弯，以肩部带动双臂向两侧打开。
停在肩部能控制的位置，再缓慢合拢。', '保持后颈自然延长，动作以肩部水平外展为主。
胸部有支撑时不要靠抬胸增加幅度。', '用大幅屈肘把动作做成划船。
耸肩、甩动躯干或为了抬得更高而过度后伸。', 'wger / Butterfly Reverse', 'https://wger.de/api/v2/exerciseinfo/139/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('bcb70bfc-4d11-5ff6-adbe-988513735df4', '绳索反向飞鸟', 'Cable Rear Delt Fly', '绳索反向飞鸟', 'cable rear delt fly', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
让胸廓和骨盆保持稳定，双臂在身体前方自然下垂。
肘部略弯，以肩部带动双臂向两侧打开。
停在肩部能控制的位置，再缓慢合拢。', '保持后颈自然延长，动作以肩部水平外展为主。
胸部有支撑时不要靠抬胸增加幅度。', '用大幅屈肘把动作做成划船。
耸肩、甩动躯干或为了抬得更高而过度后伸。', 'wger / Cable Rear Delt Fly', 'https://wger.de/api/v2/exerciseinfo/822/', 'cshep442', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a5884291-0634-5564-a755-bf578f1a4681', '单臂绳索反向飞鸟', 'Single Arm Cable Reverse Fly', '单臂绳索反向飞鸟', 'single arm cable reverse fly', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
让胸廓和骨盆保持稳定，双臂在身体前方自然下垂。
肘部略弯，以肩部带动双臂向两侧打开。
停在肩部能控制的位置，再缓慢合拢。', '保持后颈自然延长，动作以肩部水平外展为主。
胸部有支撑时不要靠抬胸增加幅度。', '用大幅屈肘把动作做成划船。
耸肩、甩动躯干或为了抬得更高而过度后伸。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b1df2ae3-02a1-52e5-a522-cafee7045be0', '弹力带拉开', 'Band Pull-aparts', '弹力带拉开', 'band pull-aparts', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
让胸廓和骨盆保持稳定，双臂在身体前方自然下垂。
肘部略弯，以肩部带动双臂向两侧打开。
停在肩部能控制的位置，再缓慢合拢。', '保持后颈自然延长，动作以肩部水平外展为主。
胸部有支撑时不要靠抬胸增加幅度。', '用大幅屈肘把动作做成划船。
耸肩、甩动躯干或为了抬得更高而过度后伸。', 'wger / Band pull-aparts', 'https://wger.de/api/v2/exerciseinfo/1380/', 'schwolfar', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ab4bb45d-2435-5182-a341-23a0dcf13247', '悬吊反向飞鸟', 'TRX Reverse Fly', '悬吊反向飞鸟', 'trx reverse fly', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '让胸廓和骨盆保持稳定，双臂在身体前方自然下垂。
肘部略弯，以肩部带动双臂向两侧打开。
停在肩部能控制的位置，再缓慢合拢。', '保持后颈自然延长，动作以肩部水平外展为主。
胸部有支撑时不要靠抬胸增加幅度。', '用大幅屈肘把动作做成划船。
耸肩、甩动躯干或为了抬得更高而过度后伸。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8d6ba5da-90a9-5709-a7b7-03157130a806', '俯卧T字抬臂', 'Prone T Raise', '俯卧t字抬臂', 'prone t raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '让胸廓和骨盆保持稳定，双臂在身体前方自然下垂。
肘部略弯，以肩部带动双臂向两侧打开。
停在肩部能控制的位置，再缓慢合拢。', '保持后颈自然延长，动作以肩部水平外展为主。
胸部有支撑时不要靠抬胸增加幅度。', '用大幅屈肘把动作做成划船。
耸肩、甩动躯干或为了抬得更高而过度后伸。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d1777725-9021-55f7-a235-7d1b5d072a91', '杠铃直立划船', 'Barbell Upright Row', '杠铃直立划船', 'barbell upright row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳并握住身体前方的器械。
沿身体前方提拉，上臂向两侧抬起，负重保持靠近身体。
在肩部舒适的高度停止，缓慢下降。', '无需把手肘抬到很高，按自身肩关节可用范围调整。
保持手腕中立与躯干稳定。', '把杠铃硬拉到下巴，或以耸肩和后仰代偿。
出现肩部不适仍强求幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('535e19d3-24b5-575d-a365-6f706bd0c1f8', '曲杆直立划船', 'Upright Row SZ-bar', '曲杆直立划船', 'upright row sz-bar', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳并握住身体前方的器械。
沿身体前方提拉，上臂向两侧抬起，负重保持靠近身体。
在肩部舒适的高度停止，缓慢下降。', '无需把手肘抬到很高，按自身肩关节可用范围调整。
保持手腕中立与躯干稳定。', '把杠铃硬拉到下巴，或以耸肩和后仰代偿。
出现肩部不适仍强求幅度。', 'wger / Upright Row, SZ-bar', 'https://wger.de/api/v2/exerciseinfo/693/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d653eb6d-ea10-5b69-a832-c4d2f46aae88', '哑铃直立划船', 'Upright Row w Dumbbells', '哑铃直立划船', 'upright row w dumbbells', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳并握住身体前方的器械。
沿身体前方提拉，上臂向两侧抬起，负重保持靠近身体。
在肩部舒适的高度停止，缓慢下降。', '无需把手肘抬到很高，按自身肩关节可用范围调整。
保持手腕中立与躯干稳定。', '把杠铃硬拉到下巴，或以耸肩和后仰代偿。
出现肩部不适仍强求幅度。', 'wger / Upright Row w/ Dumbbells', 'https://wger.de/api/v2/exerciseinfo/694/', 'koreyhinton', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('35942ab8-e40c-589f-ad51-6402e0539e53', '史密斯直立划船', 'Upright Row on Multi Press', '史密斯直立划船', 'upright row on multi press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调好安全限位，空杆确认站位或凳位与固定轨迹相符。
站稳并握住身体前方的器械。
沿身体前方提拉，上臂向两侧抬起，负重保持靠近身体。
在肩部舒适的高度停止，缓慢下降。', '无需把手肘抬到很高，按自身肩关节可用范围调整。
保持手腕中立与躯干稳定。', '把杠铃硬拉到下巴，或以耸肩和后仰代偿。
出现肩部不适仍强求幅度。', 'wger / Upright Row, on Multi Press', 'https://wger.de/api/v2/exerciseinfo/691/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('77af7225-eaba-5738-ac94-478ccd6b6053', '绳索直立划船', 'Cable Upright Row', '绳索直立划船', 'cable upright row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
站稳并握住身体前方的器械。
沿身体前方提拉，上臂向两侧抬起，负重保持靠近身体。
在肩部舒适的高度停止，缓慢下降。', '无需把手肘抬到很高，按自身肩关节可用范围调整。
保持手腕中立与躯干稳定。', '把杠铃硬拉到下巴，或以耸肩和后仰代偿。
出现肩部不适仍强求幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('87bcd7f6-805b-5b57-ae5d-8fb6b7f10f24', '壶铃直立划船', 'Kettlebell Upright Row', '壶铃直立划船', 'kettlebell upright row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳并握住身体前方的器械。
沿身体前方提拉，上臂向两侧抬起，负重保持靠近身体。
在肩部舒适的高度停止，缓慢下降。', '无需把手肘抬到很高，按自身肩关节可用范围调整。
保持手腕中立与躯干稳定。', '把杠铃硬拉到下巴，或以耸肩和后仰代偿。
出现肩部不适仍强求幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('02897161-f198-5351-aac7-724fd448bd15', '杠铃俯身划船', 'Bent Over Rowing', '杠铃俯身划船', 'bent over rowing', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', 'wger / Bent Over Rowing', 'https://wger.de/api/v2/exerciseinfo/83/', 'wger.de, warchildmd', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('958500fb-83fa-5d44-ada4-75f9a2277f68', '反握杠铃划船', 'Bent Over Rowing Reverse', '反握杠铃划船', 'bent over rowing reverse', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', 'wger / Bent Over Rowing Reverse', 'https://wger.de/api/v2/exerciseinfo/84/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b112ac02-a8ac-52bd-a6d9-15c2206ab3bf', '潘德雷划船', 'Pendelay Rows', '潘德雷划船', 'pendelay rows', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '每次将杠铃放回地面，重新稳定躯干再拉起。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', 'wger / Pendelay Rows', 'https://wger.de/api/v2/exerciseinfo/448/', 'Nallitnas', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a724a341-97ab-5e0c-a563-e64305665875', '杠铃胸托划船', 'Barbell Seal Row', '杠铃胸托划船', 'barbell seal row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6980baab-fbe3-5513-a9c1-32da92ad73ad', '哑铃俯身划船', 'Bent Over Dumbbell Row', '哑铃俯身划船', 'bent over dumbbell row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('240165a9-1965-5b78-a48a-e9f0817ee4a9', '单臂哑铃划船', 'Bent Over Dumbbell Rows Single Arm', '单臂哑铃划船', 'bent over dumbbell rows single arm', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', 'wger / Bent Over Dumbbell Rows (Single Arm)', 'https://wger.de/api/v2/exerciseinfo/81/', 'sebk', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('45023628-297f-58a2-a64c-17d240f0c3f1', '上斜凳胸托哑铃划船', 'Incline Chest-Supported Dumbbell Row', '上斜凳胸托哑铃划船', 'incline chest-supported dumbbell row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '训练凳设置为稳定的上斜角度；角度不应迫使肩部耸起或腰部过伸。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', 'wger / Incline Chest-Supported Dumbbell Row', 'https://wger.de/api/v2/exerciseinfo/1283/', 'carlos3c', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5f33ab1b-cbe8-5db8-a177-64d8ee19b35d', '平凳俯卧哑铃划船', 'Dumbbell Seal Row', '平凳俯卧哑铃划船', 'dumbbell seal row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a9172a2d-79c4-5284-acc5-01b29956280e', '哑铃对握划船', 'Neutral Grip Dumbbell Row', '哑铃对握划船', 'neutral grip dumbbell row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a8378fc4-00f0-5e7c-a56f-f1365b40135f', '哑铃后束划船', 'Dumbbell Rear Delt Row', '哑铃后束划船', 'dumbbell rear delt row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '肘部向两侧打开，负重拉向上胸两侧。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', 'wger / Dumbbell rear delt row', 'https://wger.de/api/v2/exerciseinfo/1227/', 'Lynn_McIntyre', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('39a61edb-2df8-5d7a-a11c-e69085e9f46c', '海姆斯划船', 'Helms Row', '海姆斯划船', 'helms row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', 'wger / Helms Row', 'https://wger.de/api/v2/exerciseinfo/1303/', 'carlos3c', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('4a6ccc33-a12c-52a3-aa12-2c362bfe850b', 'T杠划船', 'Rowing T-bar', 't杠划船', 'rowing t-bar', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', 'wger / Rowing, T-bar', 'https://wger.de/api/v2/exerciseinfo/513/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2af50ee0-0b5f-5784-a52f-0742a5f5a4c9', '胸托T杠划船', 'Chest Supported T Bar Row', '胸托t杠划船', 'chest supported t bar row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b524f4a8-bf8f-5cc3-a719-74a3eb722dfd', '单臂地雷架划船', 'Single Arm Landmine Row', '单臂地雷架划船', 'single arm landmine row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('baa363c7-072b-5b5e-ad80-c79029e8425d', '梅多斯划船', 'Meadows Row', '梅多斯划船', 'meadows row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '侧向站在地雷架末端旁，髋部保持稳定。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', 'wger / Meadows Row', 'https://wger.de/api/v2/exerciseinfo/1304/', 'carlos3c', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('206bf972-c9b8-5d98-a74c-09c859cc72e8', '坐姿绳索划船', 'Seated Cable Row', '坐姿绳索划船', 'seated cable row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', 'wger / Seated Cable Row', 'https://wger.de/api/v2/exerciseinfo/1117/', 'Franpol', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5afc641d-e215-521f-ab92-c987bafdd50c', '窄握坐姿绳索划船', 'Long-Pulley Narrow', '窄握坐姿绳索划船', 'long-pulley narrow', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', 'wger / Long-Pulley, Narrow', 'https://wger.de/api/v2/exerciseinfo/395/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('142936fe-857e-5714-ac34-422fa363ff61', '宽握坐姿绳索划船', 'Wide Grip Cable Row', '宽握坐姿绳索划船', 'wide grip cable row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c9efb7e8-f2be-5fab-ade7-001d8aad72c7', '反握坐姿绳索划船', 'Underhand Seated Cable Row', '反握坐姿绳索划船', 'underhand seated cable row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5e4086aa-ef74-585e-aabf-0a2b22b467ee', '单臂坐姿绳索划船', 'Single Arm Seated Cable Row', '单臂坐姿绳索划船', 'single arm seated cable row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('7a080d99-aaad-585d-a7b6-324fc4556cca', '站姿单臂绳索划船', 'Standing Single Arm Cable Row', '站姿单臂绳索划船', 'standing single arm cable row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('da5bc7dc-6d6a-5ecd-a020-a15f7a7a2b2a', '半跪姿绳索划船', 'Half Kneeling Cable Row', '半跪姿绳索划船', 'half kneeling cable row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9eb112fa-3eb9-5971-a800-ad3dbd4b8f4e', '高位绳索划船', 'High Cable Row', '高位绳索划船', 'high cable row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9dc92722-5176-5bee-aad0-98a88838af63', '上斜胸托绳索划船', 'Incline Chest Supported Cable Row', '上斜胸托绳索划船', 'incline chest supported cable row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '训练凳设置为稳定的上斜角度；角度不应迫使肩部耸起或腰部过伸。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('557f27b2-52e7-5524-a469-6e5f7c2ecc97', '坐姿器械划船', 'Seated Machine Row', '坐姿器械划船', 'seated machine row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e870a03b-ba95-5f8f-af14-bb4f90157d9f', '单臂器械划船', 'Single Arm Machine Row', '单臂器械划船', 'single arm machine row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5edcf6c8-0c9e-5593-af14-4f454379f5bd', '高位器械划船', 'Machine High Row', '高位器械划船', 'machine high row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('26eaafe1-d582-580c-a033-db554443df22', '低位器械划船', 'Machine Low Row', '低位器械划船', 'machine low row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('cfe1d8c5-1ccd-5b81-ad2a-25e5e21b455b', '史密斯俯身划船', 'Smith Machine Bent Over Row', '史密斯俯身划船', 'smith machine bent over row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调好安全限位，空杆确认站位或凳位与固定轨迹相符。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3f9d913c-9ca2-5aa5-a4bf-f5108b28e59b', '反握史密斯划船', 'Reverse Grip Smith Row', '反握史密斯划船', 'reverse grip smith row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调好安全限位，空杆确认站位或凳位与固定轨迹相符。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('babc6c1d-0536-51d8-a02a-25b5d8ab19c6', '弹力带坐姿划船', 'Seated Band Row', '弹力带坐姿划船', 'seated band row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', 'wger / Seated Band Row', 'https://wger.de/api/v2/exerciseinfo/2635/', 'trs1800', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3c9a38d8-65c9-57ab-a192-a77a2a7ed4b1', '站姿弹力带划船', 'Standing Band Row', '站姿弹力带划船', 'standing band row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('4101be54-c8d5-5d8a-a99b-b9586dddfd6b', '单臂壶铃划船', 'Single Arm Kettlebell Row', '单臂壶铃划船', 'single arm kettlebell row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('4a344195-9c57-5c81-a15e-4392cfe35f2a', '双壶铃俯身划船', 'Double Kettlebell Row', '双壶铃俯身划船', 'double kettlebell row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '稳定脊柱和骨盆，肩部允许自然向前伸展。
以肘部向后移动带动器械靠近下胸或腰侧。
保持躯干位置，缓慢伸臂回到起点。', '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。
选择能保持躯干稳定的负重。', '反复起身、后仰或扭腰借力。
只用手腕卷起器械，忽略上臂的移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('7e9d60d3-2a47-5eb2-a8d7-9b55d3290c61', '宽握高位下拉', 'Wide-grip Pulldown', '宽握高位下拉', 'wide-grip pulldown', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
调节坐垫与压腿垫，稳住骨盆和躯干。
从手臂上举开始，让肘部向身体两侧或前侧下降。
把手靠近上胸后停住，控制手臂伸回上方。', '躯干只保留小幅自然后倾，保持胸廓稳定。
让上臂完成移动，不用手腕把把手卷向身体。', '向后大幅甩动，把下拉做成划船。
把横杆拉向颈后或用头部前伸迎接把手。', 'wger / Wide-grip Pulldown', 'https://wger.de/api/v2/exerciseinfo/723/', 'tuckerm', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('389b4fbf-528b-57cc-a6ba-4e2cdc3e83ae', '对握高位下拉', 'Neutral-grip Chest Pulldown', '对握高位下拉', 'neutral-grip chest pulldown', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
调节坐垫与压腿垫，稳住骨盆和躯干。
从手臂上举开始，让肘部向身体两侧或前侧下降。
把手靠近上胸后停住，控制手臂伸回上方。', '躯干只保留小幅自然后倾，保持胸廓稳定。
让上臂完成移动，不用手腕把把手卷向身体。', '向后大幅甩动，把下拉做成划船。
把横杆拉向颈后或用头部前伸迎接把手。', 'wger / Neutral-grip chest pulldown', 'https://wger.de/api/v2/exerciseinfo/1136/', 'Franpol', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1c1c47d1-4640-5f91-a4d6-dad39783dba4', '窄握高位下拉', 'Close-grip Lat Pull Down', '窄握高位下拉', 'close-grip lat pull down', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
调节坐垫与压腿垫，稳住骨盆和躯干。
从手臂上举开始，让肘部向身体两侧或前侧下降。
把手靠近上胸后停住，控制手臂伸回上方。', '躯干只保留小幅自然后倾，保持胸廓稳定。
让上臂完成移动，不用手腕把把手卷向身体。', '向后大幅甩动，把下拉做成划船。
把横杆拉向颈后或用头部前伸迎接把手。', 'wger / Close-grip Lat Pull Down', 'https://wger.de/api/v2/exerciseinfo/158/', 'tuckerm', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d5561ab6-ad58-5880-acdc-ac26d9638a88', '反握高位下拉', 'Underhand Lat Pull Down', '反握高位下拉', 'underhand lat pull down', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
调节坐垫与压腿垫，稳住骨盆和躯干。
从手臂上举开始，让肘部向身体两侧或前侧下降。
把手靠近上胸后停住，控制手臂伸回上方。', '躯干只保留小幅自然后倾，保持胸廓稳定。
让上臂完成移动，不用手腕把把手卷向身体。', '向后大幅甩动，把下拉做成划船。
把横杆拉向颈后或用头部前伸迎接把手。', 'wger / Underhand Lat Pull Down', 'https://wger.de/api/v2/exerciseinfo/684/', 'tuckerm', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('78a9d0ad-03a2-5137-aae2-b1821cb557b7', '单臂高位下拉', 'Single Arm Lat Pulldown', '单臂高位下拉', 'single arm lat pulldown', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
调节坐垫与压腿垫，稳住骨盆和躯干。
从手臂上举开始，让肘部向身体两侧或前侧下降。
把手靠近上胸后停住，控制手臂伸回上方。', '躯干只保留小幅自然后倾，保持胸廓稳定。
让上臂完成移动，不用手腕把把手卷向身体。', '向后大幅甩动，把下拉做成划船。
把横杆拉向颈后或用头部前伸迎接把手。', 'wger / Single-Arm Lat Pulldown', 'https://wger.de/api/v2/exerciseinfo/1972/', 'evtimovgeorg', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('0abd463f-71a6-5187-ab26-dbe8ac36fb7c', '半跪姿单臂下拉', 'Half Kneeling Single Arm Pulldown', '半跪姿单臂下拉', 'half kneeling single arm pulldown', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一膝跪地，保持骨盆朝前，避免侧屈借力。
一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
调节坐垫与压腿垫，稳住骨盆和躯干。
从手臂上举开始，让肘部向身体两侧或前侧下降。
把手靠近上胸后停住，控制手臂伸回上方。', '躯干只保留小幅自然后倾，保持胸廓稳定。
让上臂完成移动，不用手腕把把手卷向身体。', '向后大幅甩动，把下拉做成划船。
把横杆拉向颈后或用头部前伸迎接把手。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('29ed0f7d-a1d8-5ff9-a3bf-f118ff2aaacd', 'V把高位下拉', 'V-Bar Pulldown', 'v把高位下拉', 'v-bar pulldown', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
调节坐垫与压腿垫，稳住骨盆和躯干。
从手臂上举开始，让肘部向身体两侧或前侧下降。
把手靠近上胸后停住，控制手臂伸回上方。', '躯干只保留小幅自然后倾，保持胸廓稳定。
让上臂完成移动，不用手腕把把手卷向身体。', '向后大幅甩动，把下拉做成划船。
把横杆拉向颈后或用头部前伸迎接把手。', 'wger / V-Bar Pulldown', 'https://wger.de/api/v2/exerciseinfo/695/', 'apeschel', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('0101581e-4e5a-515d-a6a3-e885704b36e1', '绳把高位下拉', 'Rope Lat Pulldown', '绳把高位下拉', 'rope lat pulldown', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
调节坐垫与压腿垫，稳住骨盆和躯干。
从手臂上举开始，让肘部向身体两侧或前侧下降。
把手靠近上胸后停住，控制手臂伸回上方。', '躯干只保留小幅自然后倾，保持胸廓稳定。
让上臂完成移动，不用手腕把把手卷向身体。', '向后大幅甩动，把下拉做成划船。
把横杆拉向颈后或用头部前伸迎接把手。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a97f5b17-be34-5449-a9df-9a3f15f450b3', '器械高位下拉', 'Machine Lat Pulldown', '器械高位下拉', 'machine lat pulldown', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
调节坐垫与压腿垫，稳住骨盆和躯干。
从手臂上举开始，让肘部向身体两侧或前侧下降。
把手靠近上胸后停住，控制手臂伸回上方。', '躯干只保留小幅自然后倾，保持胸廓稳定。
让上臂完成移动，不用手腕把把手卷向身体。', '向后大幅甩动，把下拉做成划船。
把横杆拉向颈后或用头部前伸迎接把手。', 'wger / Machine Lat Pulldown', 'https://wger.de/api/v2/exerciseinfo/2631/', 'wger contributors', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c660b6ad-6dde-55d5-adb6-b855591dbcb3', '单臂器械高位下拉', 'Single Arm Machine Pulldown', '单臂器械高位下拉', 'single arm machine pulldown', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
调节坐垫与压腿垫，稳住骨盆和躯干。
从手臂上举开始，让肘部向身体两侧或前侧下降。
把手靠近上胸后停住，控制手臂伸回上方。', '躯干只保留小幅自然后倾，保持胸廓稳定。
让上臂完成移动，不用手腕把把手卷向身体。', '向后大幅甩动，把下拉做成划船。
把横杆拉向颈后或用头部前伸迎接把手。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('324b112e-1403-5aef-a031-d6919a5380be', '反向坐姿器械下拉', 'Reverse Seated Machine Pulldown', '反向坐姿器械下拉', 'reverse seated machine pulldown', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
调节坐垫与压腿垫，稳住骨盆和躯干。
从手臂上举开始，让肘部向身体两侧或前侧下降。
把手靠近上胸后停住，控制手臂伸回上方。', '躯干只保留小幅自然后倾，保持胸廓稳定。
让上臂完成移动，不用手腕把把手卷向身体。', '向后大幅甩动，把下拉做成划船。
把横杆拉向颈后或用头部前伸迎接把手。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('885f3454-0c2f-5d08-a392-e4a7a712e701', '弹力带高位下拉', 'Band Lat Pulldown', '弹力带高位下拉', 'band lat pulldown', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
调节坐垫与压腿垫，稳住骨盆和躯干。
从手臂上举开始，让肘部向身体两侧或前侧下降。
把手靠近上胸后停住，控制手臂伸回上方。', '躯干只保留小幅自然后倾，保持胸廓稳定。
让上臂完成移动，不用手腕把把手卷向身体。', '向后大幅甩动，把下拉做成划船。
把横杆拉向颈后或用头部前伸迎接把手。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('bf87005d-1e44-5690-a310-0bbee292b36e', '跪姿弹力带下拉', 'Kneeling Band Pulldown', '跪姿弹力带下拉', 'kneeling band pulldown', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
调节坐垫与压腿垫，稳住骨盆和躯干。
从手臂上举开始，让肘部向身体两侧或前侧下降。
把手靠近上胸后停住，控制手臂伸回上方。', '躯干只保留小幅自然后倾，保持胸廓稳定。
让上臂完成移动，不用手腕把把手卷向身体。', '向后大幅甩动，把下拉做成划船。
把横杆拉向颈后或用头部前伸迎接把手。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('37b4cceb-8d7f-5354-a4af-b46a598ccc2c', '上斜胸托高位下拉', 'Incline Bench Pulldown', '上斜胸托高位下拉', 'incline bench pulldown', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '训练凳设置为稳定的上斜角度；角度不应迫使肩部耸起或腰部过伸。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
调节坐垫与压腿垫，稳住骨盆和躯干。
从手臂上举开始，让肘部向身体两侧或前侧下降。
把手靠近上胸后停住，控制手臂伸回上方。', '躯干只保留小幅自然后倾，保持胸廓稳定。
让上臂完成移动，不用手腕把把手卷向身体。', '向后大幅甩动，把下拉做成划船。
把横杆拉向颈后或用头部前伸迎接把手。', 'wger / Incline bench pulldown', 'https://wger.de/api/v2/exerciseinfo/1138/', 'Franpol', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5c9be836-6d0e-5035-a2b2-4fdd1e0f7572', '正握引体向上', 'Pull-ups', '正握引体向上', 'pull-ups', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '握稳横杆，建立肩部主动支撑，躯干保持稳定。
让肘部向下移动，将身体拉近横杆。
控制下降至可保持肩部稳定的位置。', '保持下巴自然，不以伸颈来假装越过横杆。
先掌握可控制的动作，再增加负重或减少辅助。', '大幅摆腿或猛甩髋部。
从高位突然坠落，失去肩部控制。', 'wger / Pull-ups', 'https://wger.de/api/v2/exerciseinfo/475/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1b3252fe-472e-5983-a278-80540145c76c', '反握引体向上', 'Chin Up', '反握引体向上', 'chin up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '握稳横杆，建立肩部主动支撑，躯干保持稳定。
让肘部向下移动，将身体拉近横杆。
控制下降至可保持肩部稳定的位置。', '保持下巴自然，不以伸颈来假装越过横杆。
先掌握可控制的动作，再增加负重或减少辅助。', '大幅摆腿或猛甩髋部。
从高位突然坠落，失去肩部控制。', 'wger / Chin Up', 'https://wger.de/api/v2/exerciseinfo/152/', 'BFad07', 'CC0', 'https://creativecommons.org/publicdomain/zero/1.0/', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('218f973b-f25b-5c2e-a016-4d571a8f5176', '对握引体向上', 'Neutral Grip Pull-up', '对握引体向上', 'neutral grip pull-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '握稳横杆，建立肩部主动支撑，躯干保持稳定。
让肘部向下移动，将身体拉近横杆。
控制下降至可保持肩部稳定的位置。', '保持下巴自然，不以伸颈来假装越过横杆。
先掌握可控制的动作，再增加负重或减少辅助。', '大幅摆腿或猛甩髋部。
从高位突然坠落，失去肩部控制。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2b5f3f48-783f-5b0e-a646-364f6ba8e480', '宽握引体向上', 'Wide Grip Pull-up', '宽握引体向上', 'wide grip pull-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '握稳横杆，建立肩部主动支撑，躯干保持稳定。
让肘部向下移动，将身体拉近横杆。
控制下降至可保持肩部稳定的位置。', '保持下巴自然，不以伸颈来假装越过横杆。
先掌握可控制的动作，再增加负重或减少辅助。', '大幅摆腿或猛甩髋部。
从高位突然坠落，失去肩部控制。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e19f9c83-dbab-521a-ac47-698c4dc517bc', '吊环引体向上', 'Ring Pull-up', '吊环引体向上', 'ring pull-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '握稳横杆，建立肩部主动支撑，躯干保持稳定。
让肘部向下移动，将身体拉近横杆。
控制下降至可保持肩部稳定的位置。', '保持下巴自然，不以伸颈来假装越过横杆。
先掌握可控制的动作，再增加负重或减少辅助。', '大幅摆腿或猛甩髋部。
从高位突然坠落，失去肩部控制。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('48cc21b8-2b3f-59b5-a3bd-9ac88d0acc8c', '弹力带辅助引体向上', 'Band Assisted Pull-up', '弹力带辅助引体向上', 'band assisted pull-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'ASSISTED_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
握稳横杆，建立肩部主动支撑，躯干保持稳定。
让肘部向下移动，将身体拉近横杆。
控制下降至可保持肩部稳定的位置。', '保持下巴自然，不以伸颈来假装越过横杆。
先掌握可控制的动作，再增加负重或减少辅助。', '大幅摆腿或猛甩髋部。
从高位突然坠落，失去肩部控制。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b1e628c9-9d1d-5dbd-af92-cfab05a758a9', '器械辅助引体向上', 'Pull Ups on Machine', '器械辅助引体向上', 'pull ups on machine', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'ASSISTED_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
握稳横杆，建立肩部主动支撑，躯干保持稳定。
让肘部向下移动，将身体拉近横杆。
控制下降至可保持肩部稳定的位置。', '保持下巴自然，不以伸颈来假装越过横杆。
先掌握可控制的动作，再增加负重或减少辅助。', '大幅摆腿或猛甩髋部。
从高位突然坠落，失去肩部控制。', 'wger / Pull Ups on Machine', 'https://wger.de/api/v2/exerciseinfo/477/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('dd6183fd-2f11-5d3c-a283-1902c41f3a62', '负重引体向上', 'Weighted Pull-up', '负重引体向上', 'weighted pull-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '握稳横杆，建立肩部主动支撑，躯干保持稳定。
让肘部向下移动，将身体拉近横杆。
控制下降至可保持肩部稳定的位置。', '保持下巴自然，不以伸颈来假装越过横杆。
先掌握可控制的动作，再增加负重或减少辅助。', '大幅摆腿或猛甩髋部。
从高位突然坠落，失去肩部控制。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3f7e2760-2190-56b6-a8ce-76af46809c67', '负重反握引体向上', 'Weighted Chin-up', '负重反握引体向上', 'weighted chin-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '握稳横杆，建立肩部主动支撑，躯干保持稳定。
让肘部向下移动，将身体拉近横杆。
控制下降至可保持肩部稳定的位置。', '保持下巴自然，不以伸颈来假装越过横杆。
先掌握可控制的动作，再增加负重或减少辅助。', '大幅摆腿或猛甩髋部。
从高位突然坠落，失去肩部控制。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('20e0f104-7392-5942-a15d-0447751cbdaa', '离心引体向上', 'Negative Pull-up', '离心引体向上', 'negative pull-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '借助踏台到达高位，用可控制的速度下降。
握稳横杆，建立肩部主动支撑，躯干保持稳定。
让肘部向下移动，将身体拉近横杆。
控制下降至可保持肩部稳定的位置。', '保持下巴自然，不以伸颈来假装越过横杆。
先掌握可控制的动作，再增加负重或减少辅助。', '大幅摆腿或猛甩髋部。
从高位突然坠落，失去肩部控制。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3c102078-1652-50f9-af58-df4d07ed86d3', '暂停引体向上', 'Paused Pull-up', '暂停引体向上', 'paused pull-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '握稳横杆，建立肩部主动支撑，躯干保持稳定。
让肘部向下移动，将身体拉近横杆。
控制下降至可保持肩部稳定的位置。', '保持下巴自然，不以伸颈来假装越过横杆。
先掌握可控制的动作，再增加负重或减少辅助。', '大幅摆腿或猛甩髋部。
从高位突然坠落，失去肩部控制。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('21844a3c-5d28-5368-ac36-389f42f00d42', '胸触杠引体向上', 'Chest To Bar Pull-up', '胸触杠引体向上', 'chest to bar pull-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '握稳横杆，建立肩部主动支撑，躯干保持稳定。
让肘部向下移动，将身体拉近横杆。
控制下降至可保持肩部稳定的位置。', '保持下巴自然，不以伸颈来假装越过横杆。
先掌握可控制的动作，再增加负重或减少辅助。', '大幅摆腿或猛甩髋部。
从高位突然坠落，失去肩部控制。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8ede0f62-2593-5ee4-a6b5-5391f93b370b', '弓箭手引体向上', 'Archer Pull-up', '弓箭手引体向上', 'archer pull-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '握稳横杆，建立肩部主动支撑，躯干保持稳定。
让肘部向下移动，将身体拉近横杆。
控制下降至可保持肩部稳定的位置。', '保持下巴自然，不以伸颈来假装越过横杆。
先掌握可控制的动作，再增加负重或减少辅助。', '大幅摆腿或猛甩髋部。
从高位突然坠落，失去肩部控制。', 'wger / Archer Pull Up', 'https://wger.de/api/v2/exerciseinfo/1545/', 'Antsy6277', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('0ef1c4b5-0957-5396-a42c-cefe3cfa52b2', '侧身交替引体向上', 'Commando Pull-ups', '侧身交替引体向上', 'commando pull-ups', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '握稳横杆，建立肩部主动支撑，躯干保持稳定。
让肘部向下移动，将身体拉近横杆。
控制下降至可保持肩部稳定的位置。', '保持下巴自然，不以伸颈来假装越过横杆。
先掌握可控制的动作，再增加负重或减少辅助。', '大幅摆腿或猛甩髋部。
从高位突然坠落，失去肩部控制。', 'wger / commando pull-ups', 'https://wger.de/api/v2/exerciseinfo/980/', 'clafal', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('393ace11-630f-5d9c-aa90-9b9ac060ef10', '毛巾引体向上', 'Towel Pull-up', '毛巾引体向上', 'towel pull-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '握稳横杆，建立肩部主动支撑，躯干保持稳定。
让肘部向下移动，将身体拉近横杆。
控制下降至可保持肩部稳定的位置。', '保持下巴自然，不以伸颈来假装越过横杆。
先掌握可控制的动作，再增加负重或减少辅助。', '大幅摆腿或猛甩髋部。
从高位突然坠落，失去肩部控制。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b0535341-9b3b-5488-ab95-19db599f93c7', '反向划船', 'Inverted Rows', '反向划船', 'inverted rows', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '握住固定横杆或吊环，脚跟支撑，身体保持直线。
屈肘把胸部拉向支撑点。
慢慢伸臂，维持腹部张力与骨盆位置。', '身体越水平，难度通常越高；先用较直立的角度练习。
让肩胛随手臂移动。', '塌腰或用髋部突然上顶。
只把头伸向支撑点而胸部不移动。', 'wger / Inverted Rows', 'https://wger.de/api/v2/exerciseinfo/1198/', 'Gavru', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('53311f84-0791-573f-a17a-225a280fdd53', '反握反向划船', 'Underhand Inverted Row', '反握反向划船', 'underhand inverted row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '握住固定横杆或吊环，脚跟支撑，身体保持直线。
屈肘把胸部拉向支撑点。
慢慢伸臂，维持腹部张力与骨盆位置。', '身体越水平，难度通常越高；先用较直立的角度练习。
让肩胛随手臂移动。', '塌腰或用髋部突然上顶。
只把头伸向支撑点而胸部不移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e17af334-8117-531d-a14f-c2f965930e59', '脚抬高反向划船', 'Feet Elevated Inverted Row', '脚抬高反向划船', 'feet elevated inverted row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '握住固定横杆或吊环，脚跟支撑，身体保持直线。
屈肘把胸部拉向支撑点。
慢慢伸臂，维持腹部张力与骨盆位置。', '身体越水平，难度通常越高；先用较直立的角度练习。
让肩胛随手臂移动。', '塌腰或用髋部突然上顶。
只把头伸向支撑点而胸部不移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('eca22aaa-3ede-5c09-a893-a59e14c00066', '吊环划船', 'Ring Row', '吊环划船', 'ring row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '握住固定横杆或吊环，脚跟支撑，身体保持直线。
屈肘把胸部拉向支撑点。
慢慢伸臂，维持腹部张力与骨盆位置。', '身体越水平，难度通常越高；先用较直立的角度练习。
让肩胛随手臂移动。', '塌腰或用髋部突然上顶。
只把头伸向支撑点而胸部不移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6da732f7-562b-5df0-a16a-afbef60b24e1', '悬吊划船', 'TRX Rows', '悬吊划船', 'trx rows', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '握住固定横杆或吊环，脚跟支撑，身体保持直线。
屈肘把胸部拉向支撑点。
慢慢伸臂，维持腹部张力与骨盆位置。', '身体越水平，难度通常越高；先用较直立的角度练习。
让肩胛随手臂移动。', '塌腰或用髋部突然上顶。
只把头伸向支撑点而胸部不移动。', 'wger / TRX Rows', 'https://wger.de/api/v2/exerciseinfo/959/', 'clafal', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('be50a123-e636-5621-a5da-9bab691a5b94', '单臂悬吊划船', 'Single Arm Suspension Row', '单臂悬吊划船', 'single arm suspension row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
握住固定横杆或吊环，脚跟支撑，身体保持直线。
屈肘把胸部拉向支撑点。
慢慢伸臂，维持腹部张力与骨盆位置。', '身体越水平，难度通常越高；先用较直立的角度练习。
让肩胛随手臂移动。', '塌腰或用髋部突然上顶。
只把头伸向支撑点而胸部不移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('216c3a61-6f5f-5bb0-afc1-27467334eff0', '毛巾反向划船', 'Towel Inverted Row', '毛巾反向划船', 'towel inverted row', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '握住固定横杆或吊环，脚跟支撑，身体保持直线。
屈肘把胸部拉向支撑点。
慢慢伸臂，维持腹部张力与骨盆位置。', '身体越水平，难度通常越高；先用较直立的角度练习。
让肩胛随手臂移动。', '塌腰或用髋部突然上顶。
只把头伸向支撑点而胸部不移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('f01039ff-10aa-5bde-a583-1b2ee511777b', '哑铃直臂上拉', 'Pullover', '哑铃直臂上拉', 'pullover', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '稳定胸廓，手肘保留轻微弯曲。
让上臂沿肩关节可控制的弧线移动，带动负重从头顶方向回到躯干前方。
保持肘部角度，慢慢返回。', '动作主要发生在肩关节，不靠屈伸肘部完成。
避免肋骨上翻来追求过大的头顶幅度。', '腰部过度伸展或把负重快速甩过头顶。
肘部反复大幅弯曲，变成臂屈伸。', 'wger / Pullover', 'https://wger.de/api/v2/exerciseinfo/1273/', '3leh', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9be34fdc-dc2d-5fb6-a68c-890a15e59b1d', '横凳哑铃上拉', 'Cross-Bench Dumbbell Pullovers', '横凳哑铃上拉', 'cross-bench dumbbell pullovers', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '稳定胸廓，手肘保留轻微弯曲。
让上臂沿肩关节可控制的弧线移动，带动负重从头顶方向回到躯干前方。
保持肘部角度，慢慢返回。', '动作主要发生在肩关节，不靠屈伸肘部完成。
避免肋骨上翻来追求过大的头顶幅度。', '腰部过度伸展或把负重快速甩过头顶。
肘部反复大幅弯曲，变成臂屈伸。', 'wger / Cross-Bench Dumbbell Pullovers', 'https://wger.de/api/v2/exerciseinfo/161/', 'powerade69', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('84d74d19-6e17-583e-abe2-53e1f0d1a83d', '杠铃直臂上拉', 'Barbell Pullover', '杠铃直臂上拉', 'barbell pullover', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '稳定胸廓，手肘保留轻微弯曲。
让上臂沿肩关节可控制的弧线移动，带动负重从头顶方向回到躯干前方。
保持肘部角度，慢慢返回。', '动作主要发生在肩关节，不靠屈伸肘部完成。
避免肋骨上翻来追求过大的头顶幅度。', '腰部过度伸展或把负重快速甩过头顶。
肘部反复大幅弯曲，变成臂屈伸。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3b12f6d0-a91b-5bf7-abdc-0daee73c2fd8', '绳索直杆直臂下压', 'Straight-arm Pull Down bar Attachment', '绳索直杆直臂下压', 'straight-arm pull down bar attachment', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定胸廓，手肘保留轻微弯曲。
让上臂沿肩关节可控制的弧线移动，带动负重从头顶方向回到躯干前方。
保持肘部角度，慢慢返回。', '动作主要发生在肩关节，不靠屈伸肘部完成。
避免肋骨上翻来追求过大的头顶幅度。', '腰部过度伸展或把负重快速甩过头顶。
肘部反复大幅弯曲，变成臂屈伸。', 'wger / Straight-arm Pull Down (bar Attachment)', 'https://wger.de/api/v2/exerciseinfo/628/', 'tuckerm', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c6a3c2a9-ed2b-5528-a631-23d2fb8a7475', '绳索绳把直臂下压', 'Straight-arm Pull Down rope Attachment', '绳索绳把直臂下压', 'straight-arm pull down rope attachment', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定胸廓，手肘保留轻微弯曲。
让上臂沿肩关节可控制的弧线移动，带动负重从头顶方向回到躯干前方。
保持肘部角度，慢慢返回。', '动作主要发生在肩关节，不靠屈伸肘部完成。
避免肋骨上翻来追求过大的头顶幅度。', '腰部过度伸展或把负重快速甩过头顶。
肘部反复大幅弯曲，变成臂屈伸。', 'wger / Straight-arm Pull Down (rope Attachment)', 'https://wger.de/api/v2/exerciseinfo/629/', 'tuckerm', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('31aeb7dc-6c75-5112-a02a-095f2044e0a7', '单臂绳索直臂下压', 'Single Arm Straight Arm Pulldown', '单臂绳索直臂下压', 'single arm straight arm pulldown', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定胸廓，手肘保留轻微弯曲。
让上臂沿肩关节可控制的弧线移动，带动负重从头顶方向回到躯干前方。
保持肘部角度，慢慢返回。', '动作主要发生在肩关节，不靠屈伸肘部完成。
避免肋骨上翻来追求过大的头顶幅度。', '腰部过度伸展或把负重快速甩过头顶。
肘部反复大幅弯曲，变成臂屈伸。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a1ad2372-f0f2-528b-ad41-c67bb36314a1', '器械直臂上拉', 'Pullover Machine', '器械直臂上拉', 'pullover machine', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
稳定胸廓，手肘保留轻微弯曲。
让上臂沿肩关节可控制的弧线移动，带动负重从头顶方向回到躯干前方。
保持肘部角度，慢慢返回。', '动作主要发生在肩关节，不靠屈伸肘部完成。
避免肋骨上翻来追求过大的头顶幅度。', '腰部过度伸展或把负重快速甩过头顶。
肘部反复大幅弯曲，变成臂屈伸。', 'wger / Pullover Machine', 'https://wger.de/api/v2/exerciseinfo/1384/', 'Paul@Chemistry', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d2fea5e1-3596-5def-a072-5036eccd8ea4', '弹力带直臂下压', 'Band Straight Arm Pulldown', '弹力带直臂下压', 'band straight arm pulldown', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
稳定胸廓，手肘保留轻微弯曲。
让上臂沿肩关节可控制的弧线移动，带动负重从头顶方向回到躯干前方。
保持肘部角度，慢慢返回。', '动作主要发生在肩关节，不靠屈伸肘部完成。
避免肋骨上翻来追求过大的头顶幅度。', '腰部过度伸展或把负重快速甩过头顶。
肘部反复大幅弯曲，变成臂屈伸。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b8ae50f6-9aef-5f5b-a452-a51528299fcf', '站姿绳索面拉', 'Facepull', '站姿绳索面拉', 'facepull', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
把滑轮调整到脸部附近高度，双手握住绳把。
稳定躯干，将绳把拉向额头两侧，肘部自然向外打开。
缓慢伸臂回位，保持颈部放松。', '手与肘部配合移动，按肩部舒适程度加入外旋。
负重以能控制肩胛和上臂为准。', '后仰甩动或用头部迎向绳把。
过度耸肩、拱腰。', 'wger / Facepull', 'https://wger.de/api/v2/exerciseinfo/222/', 'abeworld', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a0ec8df3-bdcc-59f1-a489-ddd39f5a9f55', '坐姿绳索面拉', 'Seated Cable Face Pull', '坐姿绳索面拉', 'seated cable face pull', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
把滑轮调整到脸部附近高度，双手握住绳把。
稳定躯干，将绳把拉向额头两侧，肘部自然向外打开。
缓慢伸臂回位，保持颈部放松。', '手与肘部配合移动，按肩部舒适程度加入外旋。
负重以能控制肩胛和上臂为准。', '后仰甩动或用头部迎向绳把。
过度耸肩、拱腰。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a792c425-9ff0-516e-ad53-bf1fb7093227', '跪姿绳索面拉', 'Kneeling Cable Face Pull', '跪姿绳索面拉', 'kneeling cable face pull', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
把滑轮调整到脸部附近高度，双手握住绳把。
稳定躯干，将绳把拉向额头两侧，肘部自然向外打开。
缓慢伸臂回位，保持颈部放松。', '手与肘部配合移动，按肩部舒适程度加入外旋。
负重以能控制肩胛和上臂为准。', '后仰甩动或用头部迎向绳把。
过度耸肩、拱腰。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9f7fe597-acff-574a-aa16-88f3b92b7127', '弹力带面拉', 'Band Face Pull', '弹力带面拉', 'band face pull', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
把滑轮调整到脸部附近高度，双手握住绳把。
稳定躯干，将绳把拉向额头两侧，肘部自然向外打开。
缓慢伸臂回位，保持颈部放松。', '手与肘部配合移动，按肩部舒适程度加入外旋。
负重以能控制肩胛和上臂为准。', '后仰甩动或用头部迎向绳把。
过度耸肩、拱腰。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('30ac8bb7-f498-5e6a-affe-c4b951712b56', '悬吊面拉', 'TRX Face Pull', '悬吊面拉', 'trx face pull', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '把滑轮调整到脸部附近高度，双手握住绳把。
稳定躯干，将绳把拉向额头两侧，肘部自然向外打开。
缓慢伸臂回位，保持颈部放松。', '手与肘部配合移动，按肩部舒适程度加入外旋。
负重以能控制肩胛和上臂为准。', '后仰甩动或用头部迎向绳把。
过度耸肩、拱腰。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5cd66774-420d-5632-a877-8cb80d608a17', '哑铃耸肩', 'Shrugs Dumbbells', '哑铃耸肩', 'shrugs dumbbells', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '双脚站稳，手臂自然下垂，握紧负重。
肩胛向上抬起，手肘保持自然伸直。
停顿后慢慢放下肩部。', '以肩胛上提为主，颈部保持自然。
负重不要妨碍稳定握持。', '绕肩画圈，或前后猛甩肩部。
靠弯肘和颈部前伸增加幅度。', 'wger / Shrugs, Dumbbells', 'https://wger.de/api/v2/exerciseinfo/572/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('26863384-7f4d-57e2-a836-baa14897c1b8', '杠铃耸肩', 'Shrugs Barbells', '杠铃耸肩', 'shrugs barbells', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '双脚站稳，手臂自然下垂，握紧负重。
肩胛向上抬起，手肘保持自然伸直。
停顿后慢慢放下肩部。', '以肩胛上提为主，颈部保持自然。
负重不要妨碍稳定握持。', '绕肩画圈，或前后猛甩肩部。
靠弯肘和颈部前伸增加幅度。', 'wger / Shrugs, Barbells', 'https://wger.de/api/v2/exerciseinfo/571/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('bbde027f-baf6-5dc1-ad49-727c48c04ebd', '史密斯耸肩', 'Shrugs on Multipress', '史密斯耸肩', 'shrugs on multipress', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调好安全限位，空杆确认站位或凳位与固定轨迹相符。
双脚站稳，手臂自然下垂，握紧负重。
肩胛向上抬起，手肘保持自然伸直。
停顿后慢慢放下肩部。', '以肩胛上提为主，颈部保持自然。
负重不要妨碍稳定握持。', '绕肩画圈，或前后猛甩肩部。
靠弯肘和颈部前伸增加幅度。', 'wger / Shrugs on Multipress', 'https://wger.de/api/v2/exerciseinfo/575/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('19179123-b498-5e29-a4c5-92ff18b29366', '六角杠耸肩', 'Trap Bar Shrug', '六角杠耸肩', 'trap bar shrug', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '双脚站稳，手臂自然下垂，握紧负重。
肩胛向上抬起，手肘保持自然伸直。
停顿后慢慢放下肩部。', '以肩胛上提为主，颈部保持自然。
负重不要妨碍稳定握持。', '绕肩画圈，或前后猛甩肩部。
靠弯肘和颈部前伸增加幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('35dd3fe4-ba0c-5aca-a696-cf8dc3bf905e', '器械耸肩', 'Machine Shrug', '器械耸肩', 'machine shrug', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
双脚站稳，手臂自然下垂，握紧负重。
肩胛向上抬起，手肘保持自然伸直。
停顿后慢慢放下肩部。', '以肩胛上提为主，颈部保持自然。
负重不要妨碍稳定握持。', '绕肩画圈，或前后猛甩肩部。
靠弯肘和颈部前伸增加幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6992ffa1-0afc-5e51-a145-8e88693c9580', '绳索耸肩', 'Cable Shrug', '绳索耸肩', 'cable shrug', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
双脚站稳，手臂自然下垂，握紧负重。
肩胛向上抬起，手肘保持自然伸直。
停顿后慢慢放下肩部。', '以肩胛上提为主，颈部保持自然。
负重不要妨碍稳定握持。', '绕肩画圈，或前后猛甩肩部。
靠弯肘和颈部前伸增加幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e402ee17-9c59-544a-a92a-38508c81a864', '上斜凳俯卧耸肩', 'Incline Prone Dumbbell Shrug', '上斜凳俯卧耸肩', 'incline prone dumbbell shrug', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '训练凳设置为稳定的上斜角度；角度不应迫使肩部耸起或腰部过伸。
双脚站稳，手臂自然下垂，握紧负重。
肩胛向上抬起，手肘保持自然伸直。
停顿后慢慢放下肩部。', '以肩胛上提为主，颈部保持自然。
负重不要妨碍稳定握持。', '绕肩画圈，或前后猛甩肩部。
靠弯肘和颈部前伸增加幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('87cc4a3f-4f6c-542c-ad7a-2deddc4376bf', '坐姿绳索肩胛后缩', 'Seated Cable Mid Trap Shrug', '坐姿绳索肩胛后缩', 'seated cable mid trap shrug', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '保持肘部接近伸直，以肩胛前伸后收完成动作。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
双脚站稳，手臂自然下垂，握紧负重。
肩胛向上抬起，手肘保持自然伸直。
停顿后慢慢放下肩部。', '以肩胛上提为主，颈部保持自然。
负重不要妨碍稳定握持。', '绕肩画圈，或前后猛甩肩部。
靠弯肘和颈部前伸增加幅度。', 'wger / Seated Cable Mid Trap Shrug', 'https://wger.de/api/v2/exerciseinfo/922/', 'novadani', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('af21b056-e13a-5e08-a477-7af552d5a02f', '杠铃弯举', 'Biceps Curls With Barbell', '杠铃弯举', 'biceps curls with barbell', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', 'wger / Biceps Curls With Barbell', 'https://wger.de/api/v2/exerciseinfo/91/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('cd09f1e4-4b48-515b-a9b8-01b61763cf6f', '曲杆弯举', 'Biceps Curls With SZ-bar', '曲杆弯举', 'biceps curls with sz-bar', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', 'wger / Biceps Curls With SZ-bar', 'https://wger.de/api/v2/exerciseinfo/94/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('0c247bb7-0b62-5f0a-a2f6-ad69d113688b', '站姿哑铃弯举', 'Biceps Curls With Dumbbell', '站姿哑铃弯举', 'biceps curls with dumbbell', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', 'wger / Biceps Curls With Dumbbell', 'https://wger.de/api/v2/exerciseinfo/92/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('39e8ab3a-2e26-5ea6-a8fe-4012f1e8a5a0', '坐姿哑铃弯举', 'Seated Dumbbell Curls', '坐姿哑铃弯举', 'seated dumbbell curls', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', 'wger / Seated Dumbbell Curls', 'https://wger.de/api/v2/exerciseinfo/1289/', 'sTiKyt', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8da21e82-a754-5873-a955-c57360bf9af8', '交替哑铃弯举', 'Alternating Biceps Curls With Dumbbell', '交替哑铃弯举', 'alternating biceps curls with dumbbell', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', 'wger / Alternating Biceps Curls With Dumbbell', 'https://wger.de/api/v2/exerciseinfo/1192/', 'Franpol', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5a00d476-a574-599d-a680-4b1b27756802', '上斜哑铃弯举', 'Dumbbell Incline Curl', '上斜哑铃弯举', 'dumbbell incline curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '背部靠住上斜凳，让上臂自然垂向地面。
训练凳设置为稳定的上斜角度；角度不应迫使肩部耸起或腰部过伸。
握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', 'wger / Dumbbell Incline Curl', 'https://wger.de/api/v2/exerciseinfo/204/', 'ExRx', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ab244a7b-f87e-5d84-a7c7-fd040f291213', '哑铃集中弯举', 'Dumbbell Concentration Curl', '哑铃集中弯举', 'dumbbell concentration curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '上臂靠住大腿内侧，避免用大腿顶起负重。
握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', 'wger / Dumbbell Concentration Curl', 'https://wger.de/api/v2/exerciseinfo/202/', 'http://www.exrx.net/WeightExercises/Brachialis/DBC', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('f727898e-24d3-5785-a152-52a083442854', '哑铃拖拉弯举', 'Dumbbell Drag Curls', '哑铃拖拉弯举', 'dumbbell drag curls', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '手肘适度后移，使哑铃贴近躯干上升。
握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', 'wger / Dumbbell drag curls', 'https://wger.de/api/v2/exerciseinfo/1224/', 'Lynn_McIntyre', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c247b437-be3e-5d4a-a5a1-4c193439044c', '杠铃拖拉弯举', 'Barbell Drag Curl', '杠铃拖拉弯举', 'barbell drag curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1e2031e1-7961-5197-a2ed-12497ff7cb11', '蜘蛛弯举', 'Dumbbell Spider Curl', '蜘蛛弯举', 'dumbbell spider curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '胸部支撑在上斜凳上，让手臂垂直下垂。
握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ad06e7be-591e-5f8e-aaea-72d475b10c8e', '杠铃蜘蛛弯举', 'Barbell Spider Curl', '杠铃蜘蛛弯举', 'barbell spider curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('f374c9ae-6973-5f87-a257-dd5111a5e71b', '曲杆牧师凳弯举', 'Preacher Curls', '曲杆牧师凳弯举', 'preacher curls', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', 'wger / Preacher Curls', 'https://wger.de/api/v2/exerciseinfo/465/', 'cgoob883', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e6c23e4e-418a-5d66-ac7d-4c69f83e0491', '单臂牧师凳弯举', 'Single-arm Preacher Curl', '单臂牧师凳弯举', 'single-arm preacher curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', 'wger / Single-arm Preacher Curl', 'https://wger.de/api/v2/exerciseinfo/584/', 'tuckerm', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b6c0e832-d521-55d8-ad67-39fef226946f', '哑铃牧师凳弯举', 'Dumbbells on Scott Machine', '哑铃牧师凳弯举', 'dumbbells on scott machine', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', 'wger / Dumbbells on Scott Machine', 'https://wger.de/api/v2/exerciseinfo/208/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e48dfe37-983b-50e2-a37a-3d6e4555356a', '器械弯举', 'Biceps Curl Machine', '器械弯举', 'biceps curl machine', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', 'wger / Biceps Curl Machine', 'https://wger.de/api/v2/exerciseinfo/1424/', 'hpmbala@gmail.com', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ee497ed5-56d8-52f0-a478-85f84fe9f142', '绳索直杆弯举', 'Straight Bar Cable Curls', '绳索直杆弯举', 'straight bar cable curls', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', 'wger / Straight Bar Cable Curls', 'https://wger.de/api/v2/exerciseinfo/912/', 'novadani', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d3083889-981e-5fa3-acd9-9b9afdfb8ede', '绳索曲杆弯举', 'Cable EZ Bar Curl', '绳索曲杆弯举', 'cable ez bar curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('fe1a3cb6-b5c6-53ba-a3aa-ec97e98122f9', '单臂绳索弯举', 'Single Arm Cable Curl', '单臂绳索弯举', 'single arm cable curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d5e19d9e-dfed-5e82-ab55-e11455dd4fd0', '高位绳索弯举', 'High Cable Curl', '高位绳索弯举', 'high cable curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a92b81a0-437b-5545-a2de-3dc8a47ba759', '绳索集中弯举', 'Cable Concentration Curl', '绳索集中弯举', 'cable concentration curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', 'wger / Cable Concentration Curl', 'https://wger.de/api/v2/exerciseinfo/1109/', 'cshep442', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('44801993-6a89-59aa-a957-5d163e4f8114', '背后绳索弯举', 'Behind Back Cable Curl', '背后绳索弯举', 'behind back cable curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2cab5f1c-70ca-555e-a5c9-d604aa16750b', '仰卧绳索弯举', 'Lying Cable Curl', '仰卧绳索弯举', 'lying cable curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('38041d61-62e9-5549-ac89-79bb02ae6632', '绳索牧师凳弯举', 'Cable Preacher Curl', '绳索牧师凳弯举', 'cable preacher curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('cab4e275-6c3f-50c6-abe0-39a66c75437d', '弹力带弯举', 'Resistance Band Curl', '弹力带弯举', 'resistance band curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2e71c96d-6931-5daf-a214-076ba6370be1', '单臂壶铃弯举', 'One-handed Kettlebell Curls', '单臂壶铃弯举', 'one-handed kettlebell curls', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', 'wger / one-handed kettlebell curls', 'https://wger.de/api/v2/exerciseinfo/975/', 'clafal', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ad4b1c05-a5b0-5641-a848-9a48532086ad', '双手壶铃弯举', 'Curl With Kettlebell Two Hands', '双手壶铃弯举', 'curl with kettlebell two hands', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', 'wger / Curl with kettlebell two hands', 'https://wger.de/api/v2/exerciseinfo/974/', 'wger contributors', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a271e9d7-168e-5497-aaa0-f9611a04d809', '佐特曼弯举', 'Zottman Curl', '佐特曼弯举', 'zottman curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '掌心向上举起，顶部转为掌心向下后控制下降。
握稳负重，上臂保持在选定位置，躯干稳定。
以肘关节屈曲将负重举向肩部。
保持上臂位置，有控制地伸肘下降。', '保持手腕自然，不用屈腕代替弯举。
下降到能够主动控制的位置，不强行锁死肘部。', '摆腰、挺髋或耸肩甩起负重。
负重下降失控，上臂反复前后移动。', 'wger / Zottman curl', 'https://wger.de/api/v2/exerciseinfo/1683/', 'meldun', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('be1509b2-00c8-54af-a010-fcf69c17aec9', '哑铃锤式弯举', 'Hammer Curls', '哑铃锤式弯举', 'hammer curls', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '双掌相对握住负重，上臂靠近躯干或固定在支撑上。
屈肘抬起负重，保持拇指朝上的对握方向。
缓慢伸肘，回到起始位置。', '避免在抬起过程中屈腕或扭动手腕。
保持肘部位置与躯干稳定。', '甩动负重，或用肩部前举代替屈肘。
手腕松散，负重向两侧偏移。', 'wger / Hammer Curls', 'https://wger.de/api/v2/exerciseinfo/272/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e5a53e6b-ac73-5aac-abea-d2e4d4ae9141', '交替锤式弯举', 'Alternating Hammer Curl', '交替锤式弯举', 'alternating hammer curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '双掌相对握住负重，上臂靠近躯干或固定在支撑上。
屈肘抬起负重，保持拇指朝上的对握方向。
缓慢伸肘，回到起始位置。', '避免在抬起过程中屈腕或扭动手腕。
保持肘部位置与躯干稳定。', '甩动负重，或用肩部前举代替屈肘。
手腕松散，负重向两侧偏移。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c5649d9e-32b4-567a-a8b5-0b117dfb125c', '交叉锤式弯举', 'Cross Body Hammer Curl', '交叉锤式弯举', 'cross body hammer curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '双掌相对握住负重，上臂靠近躯干或固定在支撑上。
屈肘抬起负重，保持拇指朝上的对握方向。
缓慢伸肘，回到起始位置。', '避免在抬起过程中屈腕或扭动手腕。
保持肘部位置与躯干稳定。', '甩动负重，或用肩部前举代替屈肘。
手腕松散，负重向两侧偏移。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b95a46a2-cc2e-587b-acc8-c873f17108bd', '上斜锤式弯举', 'Incline Hammer Curl', '上斜锤式弯举', 'incline hammer curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '训练凳设置为稳定的上斜角度；角度不应迫使肩部耸起或腰部过伸。
双掌相对握住负重，上臂靠近躯干或固定在支撑上。
屈肘抬起负重，保持拇指朝上的对握方向。
缓慢伸肘，回到起始位置。', '避免在抬起过程中屈腕或扭动手腕。
保持肘部位置与躯干稳定。', '甩动负重，或用肩部前举代替屈肘。
手腕松散，负重向两侧偏移。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2e0d0ba7-1125-5627-a938-e6ee9136d4d4', '牧师凳锤式弯举', 'Preacher Hammer Curl', '牧师凳锤式弯举', 'preacher hammer curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '双掌相对握住负重，上臂靠近躯干或固定在支撑上。
屈肘抬起负重，保持拇指朝上的对握方向。
缓慢伸肘，回到起始位置。', '避免在抬起过程中屈腕或扭动手腕。
保持肘部位置与躯干稳定。', '甩动负重，或用肩部前举代替屈肘。
手腕松散，负重向两侧偏移。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('7d578cad-d610-56a3-ab3a-7af2985c03a2', '绳索锤式弯举', 'Hammercurls on Cable', '绳索锤式弯举', 'hammercurls on cable', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
双掌相对握住负重，上臂靠近躯干或固定在支撑上。
屈肘抬起负重，保持拇指朝上的对握方向。
缓慢伸肘，回到起始位置。', '避免在抬起过程中屈腕或扭动手腕。
保持肘部位置与躯干稳定。', '甩动负重，或用肩部前举代替屈肘。
手腕松散，负重向两侧偏移。', 'wger / Hammercurls on Cable', 'https://wger.de/api/v2/exerciseinfo/275/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6d4811ee-836e-559b-a8c1-d710c9342d29', '弹力带锤式弯举', 'Band Hammer Curl', '弹力带锤式弯举', 'band hammer curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
双掌相对握住负重，上臂靠近躯干或固定在支撑上。
屈肘抬起负重，保持拇指朝上的对握方向。
缓慢伸肘，回到起始位置。', '避免在抬起过程中屈腕或扭动手腕。
保持肘部位置与躯干稳定。', '甩动负重，或用肩部前举代替屈肘。
手腕松散，负重向两侧偏移。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d6b511fd-80aa-5317-a9f8-12fd2bf20b43', '杠铃反握弯举', 'Reverse Grip Barbell Curls', '杠铃反握弯举', 'reverse grip barbell curls', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '掌心向下握稳器械，上臂保持稳定。
屈肘抬起负重，手腕保持平直。
慢慢伸肘下降，不让负重把手腕压弯。', '使用比普通弯举更轻的重量，保持前臂控制。', '靠摆腰或翻腕完成动作。', 'wger / Reverse Grip Barbell Curls', 'https://wger.de/api/v2/exerciseinfo/1290/', 'sTiKyt', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('02deb710-9712-5627-aa03-ee328611d239', '曲杆反握弯举', 'Reverse EZ Bar Curl', '曲杆反握弯举', 'reverse ez bar curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '掌心向下握稳器械，上臂保持稳定。
屈肘抬起负重，手腕保持平直。
慢慢伸肘下降，不让负重把手腕压弯。', '使用比普通弯举更轻的重量，保持前臂控制。', '靠摆腰或翻腕完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('164ddc38-5418-591d-aaed-aad408b707f3', '哑铃反握弯举', 'Reverse Dumbbell Curl', '哑铃反握弯举', 'reverse dumbbell curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '掌心向下握稳器械，上臂保持稳定。
屈肘抬起负重，手腕保持平直。
慢慢伸肘下降，不让负重把手腕压弯。', '使用比普通弯举更轻的重量，保持前臂控制。', '靠摆腰或翻腕完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c5be6736-5902-537d-a6ee-16d6c1266a19', '绳索反握弯举', 'Overhand Cable Curl', '绳索反握弯举', 'overhand cable curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
掌心向下握稳器械，上臂保持稳定。
屈肘抬起负重，手腕保持平直。
慢慢伸肘下降，不让负重把手腕压弯。', '使用比普通弯举更轻的重量，保持前臂控制。', '靠摆腰或翻腕完成动作。', 'wger / Overhand Cable Curl', 'https://wger.de/api/v2/exerciseinfo/439/', 'ThisGirl0819', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6ab0f9ed-bb75-546a-a32d-52c13ad5433b', '牧师凳反握弯举', 'Reverse Preacher Curl', '牧师凳反握弯举', 'reverse preacher curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '掌心向下握稳器械，上臂保持稳定。
屈肘抬起负重，手腕保持平直。
慢慢伸肘下降，不让负重把手腕压弯。', '使用比普通弯举更轻的重量，保持前臂控制。', '靠摆腰或翻腕完成动作。', 'wger / Reverse Preacher Curl (Close Grip)', 'https://wger.de/api/v2/exerciseinfo/913/', 'novadani', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('7d79e325-f301-5a8b-ad60-3b15d63916ab', '坐姿双手哑铃颈后臂屈伸', 'Seated Dumbbell Overhead Triceps Extension', '坐姿双手哑铃颈后臂屈伸', 'seated dumbbell overhead triceps extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '握稳器械，固定上臂位置，肘部自然朝向前方。
屈肘让负重进入可控制的伸展位置。
伸肘推回起点，避免靠肩部摆动。', '肘部不必强行并拢，以肩肘舒适的路径为准。
下放阶段保持主动控制，避免负重压向头部。', '手肘反复大幅向外散开或上臂前后摆动。
锁死肘部反弹，或腰部过度后仰。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a33f4dec-3158-5e30-aafc-6301836bfcd3', '站姿双手哑铃臂屈伸', 'Standing Dumbbell Overhead Triceps Extension', '站姿双手哑铃臂屈伸', 'standing dumbbell overhead triceps extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '握稳器械，固定上臂位置，肘部自然朝向前方。
屈肘让负重进入可控制的伸展位置。
伸肘推回起点，避免靠肩部摆动。', '肘部不必强行并拢，以肩肘舒适的路径为准。
下放阶段保持主动控制，避免负重压向头部。', '手肘反复大幅向外散开或上臂前后摆动。
锁死肘部反弹，或腰部过度后仰。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('56f4817d-9728-5e23-a117-cf70d28e2256', '单臂哑铃颈后臂屈伸', 'Single Arm Dumbbell Overhead Extension', '单臂哑铃颈后臂屈伸', 'single arm dumbbell overhead extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
握稳器械，固定上臂位置，肘部自然朝向前方。
屈肘让负重进入可控制的伸展位置。
伸肘推回起点，避免靠肩部摆动。', '肘部不必强行并拢，以肩肘舒适的路径为准。
下放阶段保持主动控制，避免负重压向头部。', '手肘反复大幅向外散开或上臂前后摆动。
锁死肘部反弹，或腰部过度后仰。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a38b1811-6188-572f-aabd-c378709573f0', '仰卧哑铃臂屈伸', 'Skullcrusher Dumbbells', '仰卧哑铃臂屈伸', 'skullcrusher dumbbells', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '握稳器械，固定上臂位置，肘部自然朝向前方。
屈肘让负重进入可控制的伸展位置。
伸肘推回起点，避免靠肩部摆动。', '肘部不必强行并拢，以肩肘舒适的路径为准。
下放阶段保持主动控制，避免负重压向头部。', '手肘反复大幅向外散开或上臂前后摆动。
锁死肘部反弹，或腰部过度后仰。', 'wger / Skullcrusher Dumbbells', 'https://wger.de/api/v2/exerciseinfo/245/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('cb634316-9357-5f50-a177-0052c2c3cbbf', '仰卧曲杆臂屈伸', 'Skullcrusher SZ-bar', '仰卧曲杆臂屈伸', 'skullcrusher sz-bar', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '握稳器械，固定上臂位置，肘部自然朝向前方。
屈肘让负重进入可控制的伸展位置。
伸肘推回起点，避免靠肩部摆动。', '肘部不必强行并拢，以肩肘舒适的路径为准。
下放阶段保持主动控制，避免负重压向头部。', '手肘反复大幅向外散开或上臂前后摆动。
锁死肘部反弹，或腰部过度后仰。', 'wger / Skullcrusher SZ-bar', 'https://wger.de/api/v2/exerciseinfo/246/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('21d0bad4-2cb7-5855-a951-4d60f31814bc', '上斜凳臂屈伸', 'Incline Skull Crush', '上斜凳臂屈伸', 'incline skull crush', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '训练凳设置为稳定的上斜角度；角度不应迫使肩部耸起或腰部过伸。
握稳器械，固定上臂位置，肘部自然朝向前方。
屈肘让负重进入可控制的伸展位置。
伸肘推回起点，避免靠肩部摆动。', '肘部不必强行并拢，以肩肘舒适的路径为准。
下放阶段保持主动控制，避免负重压向头部。', '手肘反复大幅向外散开或上臂前后摆动。
锁死肘部反弹，或腰部过度后仰。', 'wger / Incline Skull Crush', 'https://wger.de/api/v2/exerciseinfo/911/', 'novadani', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ac140ab2-35e8-5a78-aa39-fc88a5072f37', '下斜凳臂屈伸', 'Decline Skullcrusher', '下斜凳臂屈伸', 'decline skullcrusher', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先固定双腿并确认上下凳方式，结束时安全回收负重。
握稳器械，固定上臂位置，肘部自然朝向前方。
屈肘让负重进入可控制的伸展位置。
伸肘推回起点，避免靠肩部摆动。', '肘部不必强行并拢，以肩肘舒适的路径为准。
下放阶段保持主动控制，避免负重压向头部。', '手肘反复大幅向外散开或上臂前后摆动。
锁死肘部反弹，或腰部过度后仰。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a6777965-ebc9-5dcc-a4ab-995a1d78907e', '仰卧绳索臂屈伸', 'Lying Cable Triceps Extension', '仰卧绳索臂屈伸', 'lying cable triceps extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
握稳器械，固定上臂位置，肘部自然朝向前方。
屈肘让负重进入可控制的伸展位置。
伸肘推回起点，避免靠肩部摆动。', '肘部不必强行并拢，以肩肘舒适的路径为准。
下放阶段保持主动控制，避免负重压向头部。', '手肘反复大幅向外散开或上臂前后摆动。
锁死肘部反弹，或腰部过度后仰。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('fc35370b-457b-5886-a94a-778bd03615b7', '绳索绳把过顶臂屈伸', 'Rope Overhead Cable Triceps Extension', '绳索绳把过顶臂屈伸', 'rope overhead cable triceps extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
握稳器械，固定上臂位置，肘部自然朝向前方。
屈肘让负重进入可控制的伸展位置。
伸肘推回起点，避免靠肩部摆动。', '肘部不必强行并拢，以肩肘舒适的路径为准。
下放阶段保持主动控制，避免负重压向头部。', '手肘反复大幅向外散开或上臂前后摆动。
锁死肘部反弹，或腰部过度后仰。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('fbdaa090-f52b-57d0-a49d-9681d6edc404', '绳索直杆过顶臂屈伸', 'Straight Bar Overhead Triceps Extension', '绳索直杆过顶臂屈伸', 'straight bar overhead triceps extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
握稳器械，固定上臂位置，肘部自然朝向前方。
屈肘让负重进入可控制的伸展位置。
伸肘推回起点，避免靠肩部摆动。', '肘部不必强行并拢，以肩肘舒适的路径为准。
下放阶段保持主动控制，避免负重压向头部。', '手肘反复大幅向外散开或上臂前后摆动。
锁死肘部反弹，或腰部过度后仰。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e7e3d643-5efb-5468-ac36-78b0bf2f3e57', '单臂绳索过顶臂屈伸', 'Single Arm Cable Overhead Extension', '单臂绳索过顶臂屈伸', 'single arm cable overhead extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
握稳器械，固定上臂位置，肘部自然朝向前方。
屈肘让负重进入可控制的伸展位置。
伸肘推回起点，避免靠肩部摆动。', '肘部不必强行并拢，以肩肘舒适的路径为准。
下放阶段保持主动控制，避免负重压向头部。', '手肘反复大幅向外散开或上臂前后摆动。
锁死肘部反弹，或腰部过度后仰。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('962ff0bc-79dd-5965-aeed-99b3edfc82aa', '坐姿器械臂屈伸', 'Triceps on Machine', '坐姿器械臂屈伸', 'triceps on machine', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
握稳器械，固定上臂位置，肘部自然朝向前方。
屈肘让负重进入可控制的伸展位置。
伸肘推回起点，避免靠肩部摆动。', '肘部不必强行并拢，以肩肘舒适的路径为准。
下放阶段保持主动控制，避免负重压向头部。', '手肘反复大幅向外散开或上臂前后摆动。
锁死肘部反弹，或腰部过度后仰。', 'wger / Triceps on Machine', 'https://wger.de/api/v2/exerciseinfo/661/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6b442b59-6753-53dc-ad45-5a2a9f389425', '弹力带过顶臂屈伸', 'Band Overhead Triceps Extension', '弹力带过顶臂屈伸', 'band overhead triceps extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
握稳器械，固定上臂位置，肘部自然朝向前方。
屈肘让负重进入可控制的伸展位置。
伸肘推回起点，避免靠肩部摆动。', '肘部不必强行并拢，以肩肘舒适的路径为准。
下放阶段保持主动控制，避免负重压向头部。', '手肘反复大幅向外散开或上臂前后摆动。
锁死肘部反弹，或腰部过度后仰。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1d5741a1-f0b3-5e40-acc3-d6797e4854f1', '地板哑铃臂屈伸', 'Dumbbell Floor Triceps Extension', '地板哑铃臂屈伸', 'dumbbell floor triceps extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '握稳器械，固定上臂位置，肘部自然朝向前方。
屈肘让负重进入可控制的伸展位置。
伸肘推回起点，避免靠肩部摆动。', '肘部不必强行并拢，以肩肘舒适的路径为准。
下放阶段保持主动控制，避免负重压向头部。', '手肘反复大幅向外散开或上臂前后摆动。
锁死肘部反弹，或腰部过度后仰。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('da6a78a5-2978-503a-af49-adbe62e1d48d', '滚动哑铃臂屈伸', 'Rolling Dumbbell Triceps Extension', '滚动哑铃臂屈伸', 'rolling dumbbell triceps extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先伸肘，再允许上臂小幅回位，不让哑铃撞向肩部。
握稳器械，固定上臂位置，肘部自然朝向前方。
屈肘让负重进入可控制的伸展位置。
伸肘推回起点，避免靠肩部摆动。', '肘部不必强行并拢，以肩肘舒适的路径为准。
下放阶段保持主动控制，避免负重压向头部。', '手肘反复大幅向外散开或上臂前后摆动。
锁死肘部反弹，或腰部过度后仰。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('13450695-6918-52c1-a83a-30295cc0fe9f', '直杆绳索下压', 'Triceps Extensions on Cable With Bar', '直杆绳索下压', 'triceps extensions on cable with bar', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
面对高位滑轮站稳，握住把手，上臂靠近躯干。
保持上臂不动，伸肘将把手压向大腿前方。
屈肘缓慢回位，避免肩部被向前拉动。', '保持手腕自然，末端轻轻伸直，不用身体重量压把手。', '耸肩、后仰或整条手臂前后摆动。', 'wger / Triceps Extensions on Cable With Bar', 'https://wger.de/api/v2/exerciseinfo/660/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('88e2288c-2503-5dee-ae51-178f3fc559bc', '绳把绳索下压', 'Tricep Pushdown on Cable', '绳把绳索下压', 'tricep pushdown on cable', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
面对高位滑轮站稳，握住把手，上臂靠近躯干。
保持上臂不动，伸肘将把手压向大腿前方。
屈肘缓慢回位，避免肩部被向前拉动。', '保持手腕自然，末端轻轻伸直，不用身体重量压把手。', '耸肩、后仰或整条手臂前后摆动。', 'wger / Tricep Pushdown on Cable', 'https://wger.de/api/v2/exerciseinfo/805/', 'cshep442', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1bb48598-0901-5e22-a255-3d1b55f0c082', 'V把绳索下压', 'V Bar Triceps Pushdown', 'v把绳索下压', 'v bar triceps pushdown', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
面对高位滑轮站稳，握住把手，上臂靠近躯干。
保持上臂不动，伸肘将把手压向大腿前方。
屈肘缓慢回位，避免肩部被向前拉动。', '保持手腕自然，末端轻轻伸直，不用身体重量压把手。', '耸肩、后仰或整条手臂前后摆动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('41a86959-6268-57b4-ac3a-b01ed9074c51', '单臂绳索下压', 'One Arm Triceps Extensions on Cable', '单臂绳索下压', 'one arm triceps extensions on cable', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
面对高位滑轮站稳，握住把手，上臂靠近躯干。
保持上臂不动，伸肘将把手压向大腿前方。
屈肘缓慢回位，避免肩部被向前拉动。', '保持手腕自然，末端轻轻伸直，不用身体重量压把手。', '耸肩、后仰或整条手臂前后摆动。', 'wger / One Arm Triceps Extensions on Cable', 'https://wger.de/api/v2/exerciseinfo/803/', 'wger.de', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('f33804fd-dad1-53ff-a3c5-01cbf2786e25', '反握绳索下压', 'Reverse Grip Triceps Pushdown', '反握绳索下压', 'reverse grip triceps pushdown', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
面对高位滑轮站稳，握住把手，上臂靠近躯干。
保持上臂不动，伸肘将把手压向大腿前方。
屈肘缓慢回位，避免肩部被向前拉动。', '保持手腕自然，末端轻轻伸直，不用身体重量压把手。', '耸肩、后仰或整条手臂前后摆动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3a5c800e-732c-5307-a1e7-cb14c376706e', '单臂交叉绳索下压', 'Cross Body Cable Triceps Extension', '单臂交叉绳索下压', 'cross body cable triceps extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
面对高位滑轮站稳，握住把手，上臂靠近躯干。
保持上臂不动，伸肘将把手压向大腿前方。
屈肘缓慢回位，避免肩部被向前拉动。', '保持手腕自然，末端轻轻伸直，不用身体重量压把手。', '耸肩、后仰或整条手臂前后摆动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e4a89ae1-d61f-5a31-a948-bd0b984daf5b', '弹力带下压', 'Band Triceps Pushdown', '弹力带下压', 'band triceps pushdown', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
面对高位滑轮站稳，握住把手，上臂靠近躯干。
保持上臂不动，伸肘将把手压向大腿前方。
屈肘缓慢回位，避免肩部被向前拉动。', '保持手腕自然，末端轻轻伸直，不用身体重量压把手。', '耸肩、后仰或整条手臂前后摆动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('07a814f9-8d50-5718-a80b-cab604f023c4', '单臂哑铃俯身臂屈伸', 'Tricep Dumbbell Kickback', '单臂哑铃俯身臂屈伸', 'tricep dumbbell kickback', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
躯干前倾并保持稳定，上臂抬至接近躯干方向。
保持上臂位置，向后伸直肘部。
控制屈肘回位，不让肩部前后摆动。', '使用轻重量，在伸肘末端短暂停住。', '甩动上臂或扭转躯干，负重下降失控。', 'wger / Tricep Dumbbell Kickback', 'https://wger.de/api/v2/exerciseinfo/655/', 'http://www.bodybuilding.com/', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('82705d6d-ab07-55ea-abc4-f5e81599379c', '双臂哑铃俯身臂屈伸', 'Double Dumbbell Triceps Kickback', '双臂哑铃俯身臂屈伸', 'double dumbbell triceps kickback', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '躯干前倾并保持稳定，上臂抬至接近躯干方向。
保持上臂位置，向后伸直肘部。
控制屈肘回位，不让肩部前后摆动。', '使用轻重量，在伸肘末端短暂停住。', '甩动上臂或扭转躯干，负重下降失控。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6d33c06b-9ffe-5566-a728-8170c663540d', '胸托哑铃臂屈伸', 'Chest Supported Triceps Kickback', '胸托哑铃臂屈伸', 'chest supported triceps kickback', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '躯干前倾并保持稳定，上臂抬至接近躯干方向。
保持上臂位置，向后伸直肘部。
控制屈肘回位，不让肩部前后摆动。', '使用轻重量，在伸肘末端短暂停住。', '甩动上臂或扭转躯干，负重下降失控。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('29a80417-fff3-5e8c-ac35-bf3fb2b85fc2', '绳索俯身臂屈伸', 'Cable Triceps Kickback', '绳索俯身臂屈伸', 'cable triceps kickback', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
躯干前倾并保持稳定，上臂抬至接近躯干方向。
保持上臂位置，向后伸直肘部。
控制屈肘回位，不让肩部前后摆动。', '使用轻重量，在伸肘末端短暂停住。', '甩动上臂或扭转躯干，负重下降失控。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('665931c3-7884-52d1-a2e6-c0c6e0d3a451', '弹力带俯身臂屈伸', 'Band Triceps Kickback', '弹力带俯身臂屈伸', 'band triceps kickback', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
躯干前倾并保持稳定，上臂抬至接近躯干方向。
保持上臂位置，向后伸直肘部。
控制屈肘回位，不让肩部前后摆动。', '使用轻重量，在伸肘末端短暂停住。', '甩动上臂或扭转躯干，负重下降失控。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c22be196-25af-562a-a47c-3d7d1e72c078', '双杠臂屈伸', 'Dips', '双杠臂屈伸', 'dips', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '握稳支撑，肩部保持主动控制，身体离开地面。
屈肘下降到肩部可承受的范围。
伸肘推起身体，保持动作平稳。', '下降幅度由肩部可用范围决定，不强求上臂低于水平。
先掌握支撑与下降，再增加负重。', '在底部反弹或肩部向前失去控制。
负重过大导致脚蹬地或摆动。', 'wger / Dips', 'https://wger.de/api/v2/exerciseinfo/194/', 'BFad07', 'CC0', 'https://creativecommons.org/publicdomain/zero/1.0/', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('629c39f7-5d57-5c86-a929-03f85ebe2196', '负重双杠臂屈伸', 'Weighted Dips', '负重双杠臂屈伸', 'weighted dips', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '握稳支撑，肩部保持主动控制，身体离开地面。
屈肘下降到肩部可承受的范围。
伸肘推起身体，保持动作平稳。', '下降幅度由肩部可用范围决定，不强求上臂低于水平。
先掌握支撑与下降，再增加负重。', '在底部反弹或肩部向前失去控制。
负重过大导致脚蹬地或摆动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b4a43c8d-06c6-5b4f-a288-70094b9f5671', '器械辅助双杠臂屈伸', 'Triceps Dips Assisted', '器械辅助双杠臂屈伸', 'triceps dips assisted', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'ASSISTED_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
握稳支撑，肩部保持主动控制，身体离开地面。
屈肘下降到肩部可承受的范围。
伸肘推起身体，保持动作平稳。', '下降幅度由肩部可用范围决定，不强求上臂低于水平。
先掌握支撑与下降，再增加负重。', '在底部反弹或肩部向前失去控制。
负重过大导致脚蹬地或摆动。', 'wger / Triceps Dips (Assisted)', 'https://wger.de/api/v2/exerciseinfo/1372/', 'matpn', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6d6b7084-efa0-50a1-a6a4-f7cf2c4786a2', '吊环臂屈伸', 'Ring Dips', '吊环臂屈伸', 'ring dips', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '握稳支撑，肩部保持主动控制，身体离开地面。
屈肘下降到肩部可承受的范围。
伸肘推起身体，保持动作平稳。', '下降幅度由肩部可用范围决定，不强求上臂低于水平。
先掌握支撑与下降，再增加负重。', '在底部反弹或肩部向前失去控制。
负重过大导致脚蹬地或摆动。', 'wger / Ring Dips', 'https://wger.de/api/v2/exerciseinfo/501/', 'Nash', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('48c80d86-d528-5622-a790-857ad59c72e7', '凳上臂屈伸', 'Bench Dips', '凳上臂屈伸', 'bench dips', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '双手支撑凳边，避免肩部过度后伸。
握稳支撑，肩部保持主动控制，身体离开地面。
屈肘下降到肩部可承受的范围。
伸肘推起身体，保持动作平稳。', '下降幅度由肩部可用范围决定，不强求上臂低于水平。
先掌握支撑与下降，再增加负重。', '在底部反弹或肩部向前失去控制。
负重过大导致脚蹬地或摆动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('0adba91b-53ac-5f94-a2fe-7e18a567731a', '器械坐姿下压', 'Seated Dip Machine', '器械坐姿下压', 'seated dip machine', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
握稳支撑，肩部保持主动控制，身体离开地面。
屈肘下降到肩部可承受的范围。
伸肘推起身体，保持动作平稳。', '下降幅度由肩部可用范围决定，不强求上臂低于水平。
先掌握支撑与下降，再增加负重。', '在底部反弹或肩部向前失去控制。
负重过大导致脚蹬地或摆动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c3fa88bc-498b-5898-a341-58f5cc8fc10b', '弹力带辅助双杠臂屈伸', 'Band Assisted Dips', '弹力带辅助双杠臂屈伸', 'band assisted dips', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'ASSISTED_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
握稳支撑，肩部保持主动控制，身体离开地面。
屈肘下降到肩部可承受的范围。
伸肘推起身体，保持动作平稳。', '下降幅度由肩部可用范围决定，不强求上臂低于水平。
先掌握支撑与下降，再增加负重。', '在底部反弹或肩部向前失去控制。
负重过大导致脚蹬地或摆动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('988c939d-7007-5f6f-a2b0-d9e8629cce6b', '杠铃高杠深蹲', 'High Bar Back Squat', '杠铃高杠深蹲', 'high bar back squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('501264cc-4a31-5da0-a359-ba80e56ecc37', '杠铃低杠深蹲', 'Low Bar Back Squat', '杠铃低杠深蹲', 'low bar back squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('09b849b3-4264-54f4-a6cc-aa2c756e1afd', '杠铃前蹲', 'Front Squats', '杠铃前蹲', 'front squats', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '杠铃稳定放在前三角肌附近，肘部抬起，不用手腕承重。
建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', 'wger / Front Squats', 'https://wger.de/api/v2/exerciseinfo/257/', 'sistab2', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6229f2a2-d040-5487-a7cf-0a685009ddc3', '高脚杯深蹲', 'Dumbbell Goblet Squat', '高脚杯深蹲', 'dumbbell goblet squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', 'wger / Dumbbell Goblet Squat', 'https://wger.de/api/v2/exerciseinfo/203/', 'ataraxie67', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('62beec26-b746-5930-ae7d-e6166d95131f', '壶铃高脚杯深蹲', 'Kettlebell Goblet Squat', '壶铃高脚杯深蹲', 'kettlebell goblet squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('809758b7-c812-516e-a1d8-233bac1015a9', '双哑铃前蹲', 'Double Dumbbell Front Squat', '双哑铃前蹲', 'double dumbbell front squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('13ef2a11-79f8-5c74-afb0-c1b7306018fd', '双壶铃前蹲', 'Double Kettlebell Front Squat', '双壶铃前蹲', 'double kettlebell front squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', 'wger / Double Kettlebell Front Squat', 'https://wger.de/api/v2/exerciseinfo/1361/', 'm4k3r', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('feb638d4-a814-5232-ac22-6ca8c317103b', '徒手深蹲', 'Bodyweight Squat', '徒手深蹲', 'bodyweight squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', 'wger / Squats', 'https://wger.de/api/v2/exerciseinfo/615/', 'wger.de, axel', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d9231bd3-0180-5dff-ae71-0492cf81e265', '相扑深蹲', 'Sumo Squats', '相扑深蹲', 'sumo squats', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '采用较宽站距，膝盖与脚尖保持一致方向。
建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', 'wger / Sumo Squats', 'https://wger.de/api/v2/exerciseinfo/632/', 'sophialj', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a1ee4170-f088-53f3-ad4f-1f4313dfdb89', '箱式深蹲', 'Box Squat', '箱式深蹲', 'box squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '轻触稳定箱面后起身，避免向后坐倒或完全放松。
建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', 'wger / Box squat', 'https://wger.de/api/v2/exerciseinfo/977/', 'clafal', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('babaf030-75a9-58cd-a455-4beccf8cf078', '暂停深蹲', 'Paused Squat', '暂停深蹲', 'paused squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('4f5c81d4-af39-5945-a62e-0709b3861b2f', '架上深蹲', 'Pin Squat', '架上深蹲', 'pin squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '安全杆设置在能稳定起身的高度，每次从静止建立张力。
建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', 'wger / Pin Squat', 'https://wger.de/api/v2/exerciseinfo/1437/', 'M9', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('11b93bd1-8517-5a98-ac1e-5d65a503ff7d', '史密斯深蹲', 'Squats on Multipress', '史密斯深蹲', 'squats on multipress', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调好安全限位，空杆确认站位或凳位与固定轨迹相符。
建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', 'wger / Squats on Multipress', 'https://wger.de/api/v2/exerciseinfo/341/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('49c24637-b793-5f83-a0f8-532d1486bbc9', '史密斯前蹲', 'Smith Machine Front Squat', '史密斯前蹲', 'smith machine front squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调好安全限位，空杆确认站位或凳位与固定轨迹相符。
建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5ce80d41-5dd9-5e50-a671-32ddeabf9934', '哈克深蹲', 'Hack Squats', '哈克深蹲', 'hack squats', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', 'wger / Hack Squats', 'https://wger.de/api/v2/exerciseinfo/1414/', 'hpmbala@gmail.com', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('0ca4fec0-9d8e-5759-a907-0c50fc005b94', '反向哈克深蹲', 'Reverse Hack Squat', '反向哈克深蹲', 'reverse hack squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '面向靠垫，按器械说明固定肩部与双脚。
按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('f0e557f9-f9d5-5454-acef-36f8754af430', '腰带深蹲', 'Belt Squat', '腰带深蹲', 'belt squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '腰带固定于骨盆附近，扶手仅用于平衡。
按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', 'wger / Belt Squat', 'https://wger.de/api/v2/exerciseinfo/1935/', 'wger contributors', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('10ead2f8-0efb-5b58-a8d8-8f2a0fe56e24', '摆式深蹲', 'Pendulum Squat', '摆式深蹲', 'pendulum squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', 'wger / Pendulum Squat', 'https://wger.de/api/v2/exerciseinfo/1527/', 'schweezer', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b3ad8d80-bf65-52d3-aee0-a81951497472', '杠铃哈克深蹲', 'Barbell Hack Squats', '杠铃哈克深蹲', 'barbell hack squats', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '杠铃位于双腿后方，先确认手臂与器械不会卡住。
建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', 'wger / Barbell Hack Squats', 'https://wger.de/api/v2/exerciseinfo/43/', 'BePieToday', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d57892e0-2a41-5985-a8c0-e76612ccaf16', '泽奇深蹲', 'Zercher Squat', '泽奇深蹲', 'zercher squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '杠铃放在肘窝，躯干收紧，不以圆背换取深度。
建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8cc9e312-9b54-5ea1-a301-a33405ece01a', '地雷架深蹲', 'Landmine Squat', '地雷架深蹲', 'landmine squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a9e71269-1b5c-584e-ad9d-66e7a4173b8c', '地雷架哈克深蹲', 'Landmine Hack Squat', '地雷架哈克深蹲', 'landmine hack squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('046583d3-184e-5f4d-a70a-c75136d7e9dc', '抱片深蹲', 'Plate Squat', '抱片深蹲', 'plate squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('fe6095eb-66a0-5cc8-acc6-3c435d2f2e51', '弹力带深蹲', 'Resistance Band Squat', '弹力带深蹲', 'resistance band squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('81907975-6b6f-5105-a0b0-371bea40d3b2', '西班牙深蹲', 'Spanish Squat', '西班牙深蹲', 'spanish squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '把弹力带可靠固定在身前并绕过双膝后侧，躯干较直立地下蹲，不让带体滑脱。
先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('7f5752b0-cabd-59ab-aaa7-579fb4153b4d', '弹力带辅助深蹲', 'Band Assisted Squat', '弹力带辅助深蹲', 'band assisted squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5663030b-7553-5601-aa74-71666c7f6bb0', '悬吊辅助深蹲', 'TRX Assisted Squat', '悬吊辅助深蹲', 'trx assisted squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2cadc3a2-1230-5303-ae38-f1c43ed611e2', '脚跟垫高深蹲', 'Heel Elevated Squat', '脚跟垫高深蹲', 'heel elevated squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '脚跟放在稳定斜台或薄垫上，避免松动堆叠。
建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5e48090c-8f76-5bec-a71b-2cd6ff795a60', '颈后安全杠深蹲', 'Safety Bar Squat', '颈后安全杠深蹲', 'safety bar squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ecfca1bf-1bc1-58ef-a959-40a73ca0670f', '西西深蹲', 'Sissy Squat', '西西深蹲', 'sissy squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '扶稳支撑，膝部逐渐前移，以能控制的范围练习。
建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ca731ebb-85c7-500f-ab66-94f6ee36af0e', '过顶深蹲', 'Overhead Squat', '过顶深蹲', 'overhead squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先确认肩踝活动度，保持负重位于稳定支撑范围。
建立稳定的全脚掌支撑，收紧躯干。
髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。
沿原路径站起，膝盖随脚尖方向移动。', '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。
负重深蹲使用合适的安全杆或保护架。', '脚跟抬起、膝盖突然内扣，或腰背失去控制。
在底部松掉张力，靠反弹完成动作。', 'wger / Overhead Squat', 'https://wger.de/api/v2/exerciseinfo/441/', 'geraldbaeck', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('85cabd5c-12f2-5e40-a60c-bb8ef8eecf38', '徒手分腿蹲', 'Bodyweight Split Squat', '徒手分腿蹲', 'bodyweight split squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '采用前后站姿，双脚之间保留横向间距，稳定骨盆。
屈髋屈膝垂直下降，后膝靠近地面但不撞击。
以前脚主动发力站起，两侧分别练习。', '前脚保持全脚掌支撑，步距以能稳定下降为准。
先建立平衡，再增加负重。', '双脚站成一条线、膝盖内扣或骨盆旋转。
靠后脚猛蹬把身体推向前方。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c759dd79-cf30-547d-a4d9-6ae537383ff5', '哑铃分腿蹲', 'Dumbbell Split Squat', '哑铃分腿蹲', 'dumbbell split squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '采用前后站姿，双脚之间保留横向间距，稳定骨盆。
屈髋屈膝垂直下降，后膝靠近地面但不撞击。
以前脚主动发力站起，两侧分别练习。', '前脚保持全脚掌支撑，步距以能稳定下降为准。
先建立平衡，再增加负重。', '双脚站成一条线、膝盖内扣或骨盆旋转。
靠后脚猛蹬把身体推向前方。', 'wger / Dumbbell Split Squat', 'https://wger.de/api/v2/exerciseinfo/1366/', 'Anastasious', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6c490ac4-0944-50e3-af8d-b7b4da450ae1', '杠铃分腿蹲', 'Barbell Split Squat', '杠铃分腿蹲', 'barbell split squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '采用前后站姿，双脚之间保留横向间距，稳定骨盆。
屈髋屈膝垂直下降，后膝靠近地面但不撞击。
以前脚主动发力站起，两侧分别练习。', '前脚保持全脚掌支撑，步距以能稳定下降为准。
先建立平衡，再增加负重。', '双脚站成一条线、膝盖内扣或骨盆旋转。
靠后脚猛蹬把身体推向前方。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c3454647-a15b-5051-aea7-f5e221d8ce6e', '壶铃前架分腿蹲', 'Kettlebell Front Rack Split Squat', '壶铃前架分腿蹲', 'kettlebell front rack split squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '采用前后站姿，双脚之间保留横向间距，稳定骨盆。
屈髋屈膝垂直下降，后膝靠近地面但不撞击。
以前脚主动发力站起，两侧分别练习。', '前脚保持全脚掌支撑，步距以能稳定下降为准。
先建立平衡，再增加负重。', '双脚站成一条线、膝盖内扣或骨盆旋转。
靠后脚猛蹬把身体推向前方。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('747927ba-a3c1-503f-a48c-09f73d307f30', '保加利亚分腿蹲', 'Bulgarian Split Squat', '保加利亚分腿蹲', 'bulgarian split squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '采用前后站姿，双脚之间保留横向间距，稳定骨盆。
屈髋屈膝垂直下降，后膝靠近地面但不撞击。
以前脚主动发力站起，两侧分别练习。', '前脚保持全脚掌支撑，步距以能稳定下降为准。
先建立平衡，再增加负重。', '双脚站成一条线、膝盖内扣或骨盆旋转。
靠后脚猛蹬把身体推向前方。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('96994061-8298-5d2a-a225-ca7106ee94e5', '徒手保加利亚分腿蹲', 'Bodyweight Bulgarian Split Squat', '徒手保加利亚分腿蹲', 'bodyweight bulgarian split squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '采用前后站姿，双脚之间保留横向间距，稳定骨盆。
屈髋屈膝垂直下降，后膝靠近地面但不撞击。
以前脚主动发力站起，两侧分别练习。', '前脚保持全脚掌支撑，步距以能稳定下降为准。
先建立平衡，再增加负重。', '双脚站成一条线、膝盖内扣或骨盆旋转。
靠后脚猛蹬把身体推向前方。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1d3763d5-8ef0-5679-a7eb-23f08485c524', '杠铃保加利亚分腿蹲', 'Barbell Bulgarian Split Squat', '杠铃保加利亚分腿蹲', 'barbell bulgarian split squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '采用前后站姿，双脚之间保留横向间距，稳定骨盆。
屈髋屈膝垂直下降，后膝靠近地面但不撞击。
以前脚主动发力站起，两侧分别练习。', '前脚保持全脚掌支撑，步距以能稳定下降为准。
先建立平衡，再增加负重。', '双脚站成一条线、膝盖内扣或骨盆旋转。
靠后脚猛蹬把身体推向前方。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('adf1eaa4-9cd2-5b67-a547-857447a18490', '史密斯保加利亚分腿蹲', 'Smith Machine Bulgarian Split Squat', '史密斯保加利亚分腿蹲', 'smith machine bulgarian split squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调好安全限位，空杆确认站位或凳位与固定轨迹相符。
采用前后站姿，双脚之间保留横向间距，稳定骨盆。
屈髋屈膝垂直下降，后膝靠近地面但不撞击。
以前脚主动发力站起，两侧分别练习。', '前脚保持全脚掌支撑，步距以能稳定下降为准。
先建立平衡，再增加负重。', '双脚站成一条线、膝盖内扣或骨盆旋转。
靠后脚猛蹬把身体推向前方。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c960e9fe-c9c1-5615-a6de-7a78471a508c', '史密斯分腿蹲', 'Smith Machine Split Squat', '史密斯分腿蹲', 'smith machine split squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调好安全限位，空杆确认站位或凳位与固定轨迹相符。
采用前后站姿，双脚之间保留横向间距，稳定骨盆。
屈髋屈膝垂直下降，后膝靠近地面但不撞击。
以前脚主动发力站起，两侧分别练习。', '前脚保持全脚掌支撑，步距以能稳定下降为准。
先建立平衡，再增加负重。', '双脚站成一条线、膝盖内扣或骨盆旋转。
靠后脚猛蹬把身体推向前方。', 'wger / Smith Machine Split Squat', 'https://wger.de/api/v2/exerciseinfo/1593/', 'workout@rooven.anonaddy.me', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('4fc3165d-8f05-5d7e-a736-75824398d2a4', '前脚抬高分腿蹲', 'Front Foot Elevated Split Squat', '前脚抬高分腿蹲', 'front foot elevated split squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '采用前后站姿，双脚之间保留横向间距，稳定骨盆。
屈髋屈膝垂直下降，后膝靠近地面但不撞击。
以前脚主动发力站起，两侧分别练习。', '前脚保持全脚掌支撑，步距以能稳定下降为准。
先建立平衡，再增加负重。', '双脚站成一条线、膝盖内扣或骨盆旋转。
靠后脚猛蹬把身体推向前方。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1973a48b-0c33-5e43-ae08-f0759cb6781e', '悬吊分腿蹲', 'TRX Split Squat', '悬吊分腿蹲', 'trx split squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '采用前后站姿，双脚之间保留横向间距，稳定骨盆。
屈髋屈膝垂直下降，后膝靠近地面但不撞击。
以前脚主动发力站起，两侧分别练习。', '前脚保持全脚掌支撑，步距以能稳定下降为准。
先建立平衡，再增加负重。', '双脚站成一条线、膝盖内扣或骨盆旋转。
靠后脚猛蹬把身体推向前方。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('57437f1c-324b-52fc-a3f8-56b677211adf', '地雷架分腿蹲', 'Landmine Split Squat', '地雷架分腿蹲', 'landmine split squat', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '采用前后站姿，双脚之间保留横向间距，稳定骨盆。
屈髋屈膝垂直下降，后膝靠近地面但不撞击。
以前脚主动发力站起，两侧分别练习。', '前脚保持全脚掌支撑，步距以能稳定下降为准。
先建立平衡，再增加负重。', '双脚站成一条线、膝盖内扣或骨盆旋转。
靠后脚猛蹬把身体推向前方。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('65d949a7-3571-5e98-ae13-cb597d8b743f', '徒手前弓步', 'Forward Lunge', '徒手前弓步', 'forward lunge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('74f402e3-60c7-5291-aa7a-802330846d22', '哑铃前弓步', 'Dumbbell Lunges Standing', '哑铃前弓步', 'dumbbell lunges standing', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', 'wger / Dumbbell Lunges Standing', 'https://wger.de/api/v2/exerciseinfo/205/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d6f8f539-782a-5103-aa05-2fb03ce7f07f', '杠铃前弓步', 'Barbell Lunges Standing', '杠铃前弓步', 'barbell lunges standing', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', 'wger / Barbell Lunges Standing', 'https://wger.de/api/v2/exerciseinfo/46/', 'Mikko Ruohola', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5952c7ad-b028-5fe5-a4ed-098f4f6bd236', '徒手后撤弓步', 'Reverse Lunges', '徒手后撤弓步', 'reverse lunges', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', 'wger / Reverse lunges', 'https://wger.de/api/v2/exerciseinfo/999/', 'Miroslav Mazel (imported from Feeel)', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('57be3067-0ed3-5e81-a83e-3f245a123822', '哑铃后撤弓步', 'Dumbbell Reverse Lunge', '哑铃后撤弓步', 'dumbbell reverse lunge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5227e56f-cebd-5d80-ae8f-a07a36fd4ab3', '杠铃后撤弓步', 'Barbell Reverse Lunge', '杠铃后撤弓步', 'barbell reverse lunge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ef36b485-92a5-5981-a823-04c7bf737af9', '哑铃行走弓步', 'Dumbbell Lunges Walking', '哑铃行走弓步', 'dumbbell lunges walking', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', 'wger / Dumbbell Lunges Walking', 'https://wger.de/api/v2/exerciseinfo/206/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('08c6de8b-9b26-59b8-a69f-365d2549a003', '杠铃行走弓步', 'Barbell Lunges Walking', '杠铃行走弓步', 'barbell lunges walking', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', 'wger / Barbell Lunges Walking', 'https://wger.de/api/v2/exerciseinfo/802/', 'wger.de', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d9db18b9-c195-5d59-a041-661920cbb2e0', '壶铃前架行走弓步', 'Kettlebell Front Rack Walking Lunge', '壶铃前架行走弓步', 'kettlebell front rack walking lunge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('7f1fc5a6-1531-5251-abd6-66280fdbec3c', '徒手侧弓步', 'Lateral Lunge', '徒手侧弓步', 'lateral lunge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5487f3e7-b9aa-5bbf-a711-ab0da98272ad', '哑铃侧弓步', 'Dumbbell Lateral Lunge', '哑铃侧弓步', 'dumbbell lateral lunge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e96cb17b-5c0a-54d9-ad8f-f97e7e779197', '高脚杯侧弓步', 'Goblet Lateral Lunge', '高脚杯侧弓步', 'goblet lateral lunge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3ae10bf4-38c7-5519-a35d-6be1e6bd10d0', '交叉后撤弓步', 'Curtsy Lunge', '交叉后撤弓步', 'curtsy lunge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '向后侧小幅迈步，不强求大幅交叉，保持膝部舒适。
站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('605e1412-8743-5ee7-aa61-b7ba3f37a9c7', '哑铃交叉后撤弓步', 'Dumbbell Curtsy Lunge', '哑铃交叉后撤弓步', 'dumbbell curtsy lunge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('60f78e2a-b692-56e7-a5bd-2423c52dfb59', '滑盘后撤弓步', 'Slider Reverse Lunge', '滑盘后撤弓步', 'slider reverse lunge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('f859b715-2c6e-5e62-add3-d6f908713474', '滑盘侧弓步', 'Slider Lateral Lunge', '滑盘侧弓步', 'slider lateral lunge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('fa5ca16d-f03b-5c6c-a85d-572e907fcc04', '地雷架后撤弓步', 'Landmine Reverse Lunge', '地雷架后撤弓步', 'landmine reverse lunge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('02390c49-c9c9-5b0b-ae53-229185df14a4', '史密斯后撤弓步', 'Smith Machine Reverse Lunge', '史密斯后撤弓步', 'smith machine reverse lunge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调好安全限位，空杆确认站位或凳位与固定轨迹相符。
站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('cf695bb4-4781-596f-af7e-c5308690f12b', '弹力带后撤弓步', 'Band Reverse Lunge', '弹力带后撤弓步', 'band reverse lunge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('536bfbb0-0884-59ad-a9f7-de49393ad4f4', '过顶行走弓步', 'Overhead Walking Lunge', '过顶行走弓步', 'overhead walking lunge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '保持负重稳定于头顶，无法保持躯干稳定时降低难度。
站稳，向指定方向迈步，落脚后建立全脚掌支撑。
屈髋屈膝下降，躯干与骨盆保持稳定。
推地回到起点或继续下一步，保持左右动作一致。', '先稳定落脚再下降，控制迈步距离。
侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。', '脚落地后立即失控下坠，或用后膝撞地。
膝盖内扣、躯干明显扭转。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c85bade4-140d-56bc-afaa-8811c5bb2ddc', '徒手登阶', 'Step-ups', '徒手登阶', 'step-ups', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '面对稳定踏台，将一只脚完整放上台面。
以前脚发力登上踏台，站稳后再移动另一只脚。
控制下台，不直接跳落，两侧分别练习。', '踏台高度以能保持骨盆水平、不需后脚猛蹬为准。', '只用脚尖踩台面，或下台时膝盖内扣。', 'wger / Step-ups', 'https://wger.de/api/v2/exerciseinfo/981/', 'Miroslav Mazel (imported from Feeel)', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ac1db81c-ed14-5165-abb5-49a44daee3f5', '哑铃登阶', 'Weighted Step-ups', '哑铃登阶', 'weighted step-ups', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '面对稳定踏台，将一只脚完整放上台面。
以前脚发力登上踏台，站稳后再移动另一只脚。
控制下台，不直接跳落，两侧分别练习。', '踏台高度以能保持骨盆水平、不需后脚猛蹬为准。', '只用脚尖踩台面，或下台时膝盖内扣。', 'wger / Weighted Step-ups', 'https://wger.de/api/v2/exerciseinfo/722/', 'jigglychipmunk', 'CC0', 'https://creativecommons.org/publicdomain/zero/1.0/', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('11a82ed6-ae70-5e47-a35f-8199126f1777', '杠铃登阶', 'Barbell Step-up', '杠铃登阶', 'barbell step-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '面对稳定踏台，将一只脚完整放上台面。
以前脚发力登上踏台，站稳后再移动另一只脚。
控制下台，不直接跳落，两侧分别练习。', '踏台高度以能保持骨盆水平、不需后脚猛蹬为准。', '只用脚尖踩台面，或下台时膝盖内扣。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('45a89f74-3490-5541-aa4f-410f0d424ceb', '壶铃登阶', 'Kettlebell Step-up', '壶铃登阶', 'kettlebell step-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '面对稳定踏台，将一只脚完整放上台面。
以前脚发力登上踏台，站稳后再移动另一只脚。
控制下台，不直接跳落，两侧分别练习。', '踏台高度以能保持骨盆水平、不需后脚猛蹬为准。', '只用脚尖踩台面，或下台时膝盖内扣。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2bcafaa6-4770-5dcf-abd3-2cc6d8756148', '侧向登阶', 'Lateral Step-up', '侧向登阶', 'lateral step-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '面对稳定踏台，将一只脚完整放上台面。
以前脚发力登上踏台，站稳后再移动另一只脚。
控制下台，不直接跳落，两侧分别练习。', '踏台高度以能保持骨盆水平、不需后脚猛蹬为准。', '只用脚尖踩台面，或下台时膝盖内扣。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('38b8bb9e-180d-5fce-aa6e-e82e76a6fc58', '哑铃侧向登阶', 'Dumbbell Lateral Step-up', '哑铃侧向登阶', 'dumbbell lateral step-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '面对稳定踏台，将一只脚完整放上台面。
以前脚发力登上踏台，站稳后再移动另一只脚。
控制下台，不直接跳落，两侧分别练习。', '踏台高度以能保持骨盆水平、不需后脚猛蹬为准。', '只用脚尖踩台面，或下台时膝盖内扣。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('4376c21f-c0ba-56b8-a806-835e0b09c8e1', '史密斯登阶', 'Smith Machine Step-up', '史密斯登阶', 'smith machine step-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调好安全限位，空杆确认站位或凳位与固定轨迹相符。
面对稳定踏台，将一只脚完整放上台面。
以前脚发力登上踏台，站稳后再移动另一只脚。
控制下台，不直接跳落，两侧分别练习。', '踏台高度以能保持骨盆水平、不需后脚猛蹬为准。', '只用脚尖踩台面，或下台时膝盖内扣。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('67b36ccb-467e-5b7a-aa3d-2a63578e5cb5', '控制下台阶', 'Step Down', '控制下台阶', 'step down', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '面对稳定踏台，将一只脚完整放上台面。
以前脚发力登上踏台，站稳后再移动另一只脚。
控制下台，不直接跳落，两侧分别练习。', '踏台高度以能保持骨盆水平、不需后脚猛蹬为准。', '只用脚尖踩台面，或下台时膝盖内扣。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('aa519802-ad63-57ed-a1d7-2c82e1e7ffa4', '四十五度腿举', 'Leg Press', '四十五度腿举', 'leg press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
调整座椅和靠背，背部及骨盆贴稳支撑面，双脚踩稳踏板。
屈膝下降到骨盆仍能贴住靠垫的位置。
推开踏板，膝盖接近伸直时停止，保留主动控制。', '先确认安全锁与限位装置，不以手部推膝帮助完成。
深度不要超过髋部能够控制的范围。', '底部骨盆卷起、腰背离垫。
膝盖突然锁死或双脚滑动。', 'wger / Leg Press', 'https://wger.de/api/v2/exerciseinfo/371/', 'BFad07', 'CC0', 'https://creativecommons.org/publicdomain/zero/1.0/', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6909f2c2-302c-5a4e-a291-282b351b2b77', '水平腿举', 'Horizontal Leg Press', '水平腿举', 'horizontal leg press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
调整座椅和靠背，背部及骨盆贴稳支撑面，双脚踩稳踏板。
屈膝下降到骨盆仍能贴住靠垫的位置。
推开踏板，膝盖接近伸直时停止，保留主动控制。', '先确认安全锁与限位装置，不以手部推膝帮助完成。
深度不要超过髋部能够控制的范围。', '底部骨盆卷起、腰背离垫。
膝盖突然锁死或双脚滑动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('0a81b59b-a35d-541e-a7f3-4c4f8e3e3c82', '单腿腿举', 'Single Leg Press', '单腿腿举', 'single leg press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
调整座椅和靠背，背部及骨盆贴稳支撑面，双脚踩稳踏板。
屈膝下降到骨盆仍能贴住靠垫的位置。
推开踏板，膝盖接近伸直时停止，保留主动控制。', '先确认安全锁与限位装置，不以手部推膝帮助完成。
深度不要超过髋部能够控制的范围。', '底部骨盆卷起、腰背离垫。
膝盖突然锁死或双脚滑动。', 'wger / Single leg press', 'https://wger.de/api/v2/exerciseinfo/2677/', 'qoxivi', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6fcf1529-bdc3-521b-ad91-4f91c06894b8', '垂直腿举', 'Vertical Leg Press', '垂直腿举', 'vertical leg press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
调整座椅和靠背，背部及骨盆贴稳支撑面，双脚踩稳踏板。
屈膝下降到骨盆仍能贴住靠垫的位置。
推开踏板，膝盖接近伸直时停止，保留主动控制。', '先确认安全锁与限位装置，不以手部推膝帮助完成。
深度不要超过髋部能够控制的范围。', '底部骨盆卷起、腰背离垫。
膝盖突然锁死或双脚滑动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d7bb5a1e-212a-596b-ab79-1366d677b7ea', '弹力带腿举', 'Resistance Band Leg Press', '弹力带腿举', 'resistance band leg press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '仰卧并稳固握住弹力带，两脚抵住带体，避免弹力带滑脱。
先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
调整座椅和靠背，背部及骨盆贴稳支撑面，双脚踩稳踏板。
屈膝下降到骨盆仍能贴住靠垫的位置。
推开踏板，膝盖接近伸直时停止，保留主动控制。', '先确认安全锁与限位装置，不以手部推膝帮助完成。
深度不要超过髋部能够控制的范围。', '底部骨盆卷起、腰背离垫。
膝盖突然锁死或双脚滑动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('56b10ace-e629-5951-ac95-0c43a7ec9984', '坐姿腿屈伸', 'Leg Extension', '坐姿腿屈伸', 'leg extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
调节座椅使膝关节接近器械转轴，滚垫位于小腿下端。
保持骨盆稳定，伸膝抬起滚垫。
平稳屈膝回位，不让配重片相撞。', '先轻负重确认膝部舒适，保持大腿贴住座面。', '抬臀借力，或快速踢起滚垫。', 'wger / Leg Extension', 'https://wger.de/api/v2/exerciseinfo/369/', 'BFad07', 'CC0', 'https://creativecommons.org/publicdomain/zero/1.0/', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6768a5ee-359a-50ed-ab17-ddf5d870da2f', '单腿腿屈伸', 'Single Leg Extension', '单腿腿屈伸', 'single leg extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
调节座椅使膝关节接近器械转轴，滚垫位于小腿下端。
保持骨盆稳定，伸膝抬起滚垫。
平稳屈膝回位，不让配重片相撞。', '先轻负重确认膝部舒适，保持大腿贴住座面。', '抬臀借力，或快速踢起滚垫。', 'wger / Single Leg Extension', 'https://wger.de/api/v2/exerciseinfo/71/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a14e6dd3-a64c-5c5d-ab9c-2cdc2f86063e', '绳索腿屈伸', 'Cable Leg Extension', '绳索腿屈伸', 'cable leg extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
调节座椅使膝关节接近器械转轴，滚垫位于小腿下端。
保持骨盆稳定，伸膝抬起滚垫。
平稳屈膝回位，不让配重片相撞。', '先轻负重确认膝部舒适，保持大腿贴住座面。', '抬臀借力，或快速踢起滚垫。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b72e3a4f-a4a5-5315-a3ce-a968f477fa31', '弹力带腿屈伸', 'Band Leg Extension', '弹力带腿屈伸', 'band leg extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
调节座椅使膝关节接近器械转轴，滚垫位于小腿下端。
保持骨盆稳定，伸膝抬起滚垫。
平稳屈膝回位，不让配重片相撞。', '先轻负重确认膝部舒适，保持大腿贴住座面。', '抬臀借力，或快速踢起滚垫。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('29eac661-c575-580a-a2b1-19bd78dc55bc', '反向北欧屈伸', 'Reverse Nordic Curl', '反向北欧屈伸', 'reverse nordic curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '双膝跪在软垫上，躯干与大腿成直线，小幅向后倾再回正。
调节座椅使膝关节接近器械转轴，滚垫位于小腿下端。
保持骨盆稳定，伸膝抬起滚垫。
平稳屈膝回位，不让配重片相撞。', '先轻负重确认膝部舒适，保持大腿贴住座面。', '抬臀借力，或快速踢起滚垫。', 'wger / Reverse Nordic Curl', 'https://wger.de/api/v2/exerciseinfo/909/', 'karly', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('57d072cb-95da-5bae-a576-0ecb0a99fc8a', '杠铃罗马尼亚硬拉', 'Romanian Deadlift', '杠铃罗马尼亚硬拉', 'romanian deadlift', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳并握住负重，收紧躯干，保持脊柱自然。
髋部向后移动，让负重贴近腿部下降，膝部保留适度弯曲。
脚掌推地并伸髋站起，顶部不向后折腰。', '以下降时能维持躯干和骨盆控制为准，不强求负重触地。
先练髋铰链动作，再增加负重。', '弯腰够地面，或让负重远离身体。
起身时过度后仰、耸肩。', 'wger / Romanian Deadlift', 'https://wger.de/api/v2/exerciseinfo/507/', 'pjwirth', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6b437ae3-c5d4-5e93-ad43-af5071a58f8b', '哑铃罗马尼亚硬拉', 'Dumbbell Romanian Deadlift', '哑铃罗马尼亚硬拉', 'dumbbell romanian deadlift', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳并握住负重，收紧躯干，保持脊柱自然。
髋部向后移动，让负重贴近腿部下降，膝部保留适度弯曲。
脚掌推地并伸髋站起，顶部不向后折腰。', '以下降时能维持躯干和骨盆控制为准，不强求负重触地。
先练髋铰链动作，再增加负重。', '弯腰够地面，或让负重远离身体。
起身时过度后仰、耸肩。', 'wger / Dumbbell Romanian Deadlift', 'https://wger.de/api/v2/exerciseinfo/1652/', 'AlucardEvil40', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a34a2187-b433-585b-ab7d-ce02054cdc14', '壶铃罗马尼亚硬拉', 'Kettlebell Romanian Deadlift', '壶铃罗马尼亚硬拉', 'kettlebell romanian deadlift', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳并握住负重，收紧躯干，保持脊柱自然。
髋部向后移动，让负重贴近腿部下降，膝部保留适度弯曲。
脚掌推地并伸髋站起，顶部不向后折腰。', '以下降时能维持躯干和骨盆控制为准，不强求负重触地。
先练髋铰链动作，再增加负重。', '弯腰够地面，或让负重远离身体。
起身时过度后仰、耸肩。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2823b0ad-d1dc-5368-a547-0d495defd332', '史密斯罗马尼亚硬拉', 'Smith Machine Romanian Deadlift', '史密斯罗马尼亚硬拉', 'smith machine romanian deadlift', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调好安全限位，空杆确认站位或凳位与固定轨迹相符。
站稳并握住负重，收紧躯干，保持脊柱自然。
髋部向后移动，让负重贴近腿部下降，膝部保留适度弯曲。
脚掌推地并伸髋站起，顶部不向后折腰。', '以下降时能维持躯干和骨盆控制为准，不强求负重触地。
先练髋铰链动作，再增加负重。', '弯腰够地面，或让负重远离身体。
起身时过度后仰、耸肩。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1f6878fd-5524-5a48-a35d-398a6525047b', '单腿罗马尼亚硬拉', 'Single Leg RDL', '单腿罗马尼亚硬拉', 'single leg rdl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '支撑腿微屈，骨盆保持朝向地面，后腿随髋部后移。
一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
站稳并握住负重，收紧躯干，保持脊柱自然。
髋部向后移动，让负重贴近腿部下降，膝部保留适度弯曲。
脚掌推地并伸髋站起，顶部不向后折腰。', '以下降时能维持躯干和骨盆控制为准，不强求负重触地。
先练髋铰链动作，再增加负重。', '弯腰够地面，或让负重远离身体。
起身时过度后仰、耸肩。', 'wger / Single Leg RDL', 'https://wger.de/api/v2/exerciseinfo/1388/', 'captive0592', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d866ccfe-5310-576b-aef8-d572eb645589', 'B字站姿罗马尼亚硬拉', 'B Stance Romanian Deadlift', 'b字站姿罗马尼亚硬拉', 'b stance romanian deadlift', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '后脚仅提供平衡，主要由前腿承担负重。
站稳并握住负重，收紧躯干，保持脊柱自然。
髋部向后移动，让负重贴近腿部下降，膝部保留适度弯曲。
脚掌推地并伸髋站起，顶部不向后折腰。', '以下降时能维持躯干和骨盆控制为准，不强求负重触地。
先练髋铰链动作，再增加负重。', '弯腰够地面，或让负重远离身体。
起身时过度后仰、耸肩。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('0df396bb-c024-5c6e-ad90-ac392df37e38', '杠铃早安式', 'Good Morning', '杠铃早安式', 'good morning', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '杠铃稳放肩背，膝微屈后主动把髋部向后送。
站稳并握住负重，收紧躯干，保持脊柱自然。
髋部向后移动，让负重贴近腿部下降，膝部保留适度弯曲。
脚掌推地并伸髋站起，顶部不向后折腰。', '以下降时能维持躯干和骨盆控制为准，不强求负重触地。
先练髋铰链动作，再增加负重。', '弯腰够地面，或让负重远离身体。
起身时过度后仰、耸肩。', 'wger / Good Morning', 'https://wger.de/api/v2/exerciseinfo/1392/', 'captive0592', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9669dd03-be76-5ae3-a570-d7495a8b4a44', '坐姿早安式', 'Seated Good Morning', '坐姿早安式', 'seated good morning', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳并握住负重，收紧躯干，保持脊柱自然。
髋部向后移动，让负重贴近腿部下降，膝部保留适度弯曲。
脚掌推地并伸髋站起，顶部不向后折腰。', '以下降时能维持躯干和骨盆控制为准，不强求负重触地。
先练髋铰链动作，再增加负重。', '弯腰够地面，或让负重远离身体。
起身时过度后仰、耸肩。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('64796d1e-1257-5642-af53-09d9a03b13b4', '弹力带早安式', 'Band Good Morning', '弹力带早安式', 'band good morning', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
站稳并握住负重，收紧躯干，保持脊柱自然。
髋部向后移动，让负重贴近腿部下降，膝部保留适度弯曲。
脚掌推地并伸髋站起，顶部不向后折腰。', '以下降时能维持躯干和骨盆控制为准，不强求负重触地。
先练髋铰链动作，再增加负重。', '弯腰够地面，或让负重远离身体。
起身时过度后仰、耸肩。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1a047fd4-cffb-5300-a93a-c25c01600e23', '安全杠早安式', 'Safety Bar Good Morning', '安全杠早安式', 'safety bar good morning', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站稳并握住负重，收紧躯干，保持脊柱自然。
髋部向后移动，让负重贴近腿部下降，膝部保留适度弯曲。
脚掌推地并伸髋站起，顶部不向后折腰。', '以下降时能维持躯干和骨盆控制为准，不强求负重触地。
先练髋铰链动作，再增加负重。', '弯腰够地面，或让负重远离身体。
起身时过度后仰、耸肩。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3b6b41ab-8d7c-517e-a198-17c32fc72217', '绳索拉穿', 'Cable Pull Through', '绳索拉穿', 'cable pull through', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '背对低位滑轮，双手从腿间握住绳把，以伸髋完成动作。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
站稳并握住负重，收紧躯干，保持脊柱自然。
髋部向后移动，让负重贴近腿部下降，膝部保留适度弯曲。
脚掌推地并伸髋站起，顶部不向后折腰。', '以下降时能维持躯干和骨盆控制为准，不强求负重触地。
先练髋铰链动作，再增加负重。', '弯腰够地面，或让负重远离身体。
起身时过度后仰、耸肩。', 'wger / Cable pull through', 'https://wger.de/api/v2/exerciseinfo/1751/', 'manuher89', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ddf44606-49c6-5e70-aee9-8a937d10a957', '弹力带拉穿', 'Band Pull Through', '弹力带拉穿', 'band pull through', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
站稳并握住负重，收紧躯干，保持脊柱自然。
髋部向后移动，让负重贴近腿部下降，膝部保留适度弯曲。
脚掌推地并伸髋站起，顶部不向后折腰。', '以下降时能维持躯干和骨盆控制为准，不强求负重触地。
先练髋铰链动作，再增加负重。', '弯腰够地面，或让负重远离身体。
起身时过度后仰、耸肩。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9e7cc5d1-7ec8-5f0a-a4a0-a01a3aff32c2', '传统杠铃硬拉', 'Deadlifts', '传统杠铃硬拉', 'deadlifts', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '让负重靠近身体，建立脚掌支撑和躯干张力。
收紧握持，脚掌推地，使髋与肩协调上升。
站直后控制屈髋屈膝，将负重平稳放回。', '负重尽量沿身体附近移动，起拉前先消除器械松动。
使用可保持腰背稳定的起始高度。', '猛拽器械、髋部先窜起，或起拉时弯曲手肘。
顶端大幅后仰，下降时失去控制。', 'wger / Deadlifts', 'https://wger.de/api/v2/exerciseinfo/184/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('4db3f535-effb-5c1d-a69c-0019cb9656d2', '相扑硬拉', 'Sumo Deadlift', '相扑硬拉', 'sumo deadlift', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '双脚站宽，膝盖与脚尖同向，双手位于双腿之间。
让负重靠近身体，建立脚掌支撑和躯干张力。
收紧握持，脚掌推地，使髋与肩协调上升。
站直后控制屈髋屈膝，将负重平稳放回。', '负重尽量沿身体附近移动，起拉前先消除器械松动。
使用可保持腰背稳定的起始高度。', '猛拽器械、髋部先窜起，或起拉时弯曲手肘。
顶端大幅后仰，下降时失去控制。', 'wger / Sumo Deadlift', 'https://wger.de/api/v2/exerciseinfo/630/', 'magdy', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('787260da-2acc-5e54-a092-c739406dc72d', '六角杠硬拉', 'Trap Bar Deadlift', '六角杠硬拉', 'trap bar deadlift', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '让负重靠近身体，建立脚掌支撑和躯干张力。
收紧握持，脚掌推地，使髋与肩协调上升。
站直后控制屈髋屈膝，将负重平稳放回。', '负重尽量沿身体附近移动，起拉前先消除器械松动。
使用可保持腰背稳定的起始高度。', '猛拽器械、髋部先窜起，或起拉时弯曲手肘。
顶端大幅后仰，下降时失去控制。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('bc1d4e5c-cf25-52d0-a395-44318b43092e', '哑铃硬拉', 'Dumbbell Deadlift', '哑铃硬拉', 'dumbbell deadlift', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '让负重靠近身体，建立脚掌支撑和躯干张力。
收紧握持，脚掌推地，使髋与肩协调上升。
站直后控制屈髋屈膝，将负重平稳放回。', '负重尽量沿身体附近移动，起拉前先消除器械松动。
使用可保持腰背稳定的起始高度。', '猛拽器械、髋部先窜起，或起拉时弯曲手肘。
顶端大幅后仰，下降时失去控制。', 'wger / Dumbbell Deadlift', 'https://wger.de/api/v2/exerciseinfo/1370/', 'Anastasious', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1a1aea14-53c7-581b-a15d-1a759f402bce', '壶铃硬拉', 'Kettlebell Deadlifts', '壶铃硬拉', 'kettlebell deadlifts', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '让负重靠近身体，建立脚掌支撑和躯干张力。
收紧握持，脚掌推地，使髋与肩协调上升。
站直后控制屈髋屈膝，将负重平稳放回。', '负重尽量沿身体附近移动，起拉前先消除器械松动。
使用可保持腰背稳定的起始高度。', '猛拽器械、髋部先窜起，或起拉时弯曲手肘。
顶端大幅后仰，下降时失去控制。', 'wger / Kettlebell deadlifts', 'https://wger.de/api/v2/exerciseinfo/1003/', 'Miroslav Mazel (imported from Feeel)', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('44dcef7f-2e39-5012-a641-2c1a82f8d357', '哑铃相扑硬拉', 'Dumbbell Sumo Deadlift', '哑铃相扑硬拉', 'dumbbell sumo deadlift', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '让负重靠近身体，建立脚掌支撑和躯干张力。
收紧握持，脚掌推地，使髋与肩协调上升。
站直后控制屈髋屈膝，将负重平稳放回。', '负重尽量沿身体附近移动，起拉前先消除器械松动。
使用可保持腰背稳定的起始高度。', '猛拽器械、髋部先窜起，或起拉时弯曲手肘。
顶端大幅后仰，下降时失去控制。', 'wger / Dumbbell sumo deadlift', 'https://wger.de/api/v2/exerciseinfo/1088/', 'philip', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b0783656-990f-552c-a286-9bd0e85a4367', '壶铃相扑硬拉', 'Kettlebell Sumo Deadlift', '壶铃相扑硬拉', 'kettlebell sumo deadlift', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '让负重靠近身体，建立脚掌支撑和躯干张力。
收紧握持，脚掌推地，使髋与肩协调上升。
站直后控制屈髋屈膝，将负重平稳放回。', '负重尽量沿身体附近移动，起拉前先消除器械松动。
使用可保持腰背稳定的起始高度。', '猛拽器械、髋部先窜起，或起拉时弯曲手肘。
顶端大幅后仰，下降时失去控制。', 'wger / kettlebell sumo deadlift', 'https://wger.de/api/v2/exerciseinfo/1612/', 'Tierrasverdes', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('64899b6d-3152-5370-afcc-cc7427e56899', '架上硬拉', 'Rack Deadlift', '架上硬拉', 'rack deadlift', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '将安全杆设在预定高度，不借助杠铃反弹。
让负重靠近身体，建立脚掌支撑和躯干张力。
收紧握持，脚掌推地，使髋与肩协调上升。
站直后控制屈髋屈膝，将负重平稳放回。', '负重尽量沿身体附近移动，起拉前先消除器械松动。
使用可保持腰背稳定的起始高度。', '猛拽器械、髋部先窜起，或起拉时弯曲手肘。
顶端大幅后仰，下降时失去控制。', 'wger / Rack Deadlift', 'https://wger.de/api/v2/exerciseinfo/484/', 'Mahoney', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('073925a7-edcd-5a9a-ac3d-21fe7a1124c4', '垫高硬拉', 'Block Pull', '垫高硬拉', 'block pull', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '把杠铃放在稳定垫台上，减少起始髋屈曲幅度。
让负重靠近身体，建立脚掌支撑和躯干张力。
收紧握持，脚掌推地，使髋与肩协调上升。
站直后控制屈髋屈膝，将负重平稳放回。', '负重尽量沿身体附近移动，起拉前先消除器械松动。
使用可保持腰背稳定的起始高度。', '猛拽器械、髋部先窜起，或起拉时弯曲手肘。
顶端大幅后仰，下降时失去控制。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b6ceea3a-7a81-564c-adc7-19b45c16d7a3', '站台硬拉', 'Deficit Deadlift', '站台硬拉', 'deficit deadlift', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '站在低而稳固的平台，增加幅度前先确认起始姿势可控。
让负重靠近身体，建立脚掌支撑和躯干张力。
收紧握持，脚掌推地，使髋与肩协调上升。
站直后控制屈髋屈膝，将负重平稳放回。', '负重尽量沿身体附近移动，起拉前先消除器械松动。
使用可保持腰背稳定的起始高度。', '猛拽器械、髋部先窜起，或起拉时弯曲手肘。
顶端大幅后仰，下降时失去控制。', 'wger / Deficit Deadlift', 'https://wger.de/api/v2/exerciseinfo/189/', 'bobbyprince89', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('17183e2d-3320-5aee-a9fe-fa9d84d79dc1', '暂停硬拉', 'Paused Deadlift', '暂停硬拉', 'paused deadlift', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '让负重靠近身体，建立脚掌支撑和躯干张力。
收紧握持，脚掌推地，使髋与肩协调上升。
站直后控制屈髋屈膝，将负重平稳放回。', '负重尽量沿身体附近移动，起拉前先消除器械松动。
使用可保持腰背稳定的起始高度。', '猛拽器械、髋部先窜起，或起拉时弯曲手肘。
顶端大幅后仰，下降时失去控制。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b03c9acb-9448-5bdb-ab4e-033e3a3263b2', '史密斯硬拉', 'Smith Machine Deadlift', '史密斯硬拉', 'smith machine deadlift', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调好安全限位，空杆确认站位或凳位与固定轨迹相符。
让负重靠近身体，建立脚掌支撑和躯干张力。
收紧握持，脚掌推地，使髋与肩协调上升。
站直后控制屈髋屈膝，将负重平稳放回。', '负重尽量沿身体附近移动，起拉前先消除器械松动。
使用可保持腰背稳定的起始高度。', '猛拽器械、髋部先窜起，或起拉时弯曲手肘。
顶端大幅后仰，下降时失去控制。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8651421a-16d5-54e2-ae98-cc5c3d5b2bc4', '杰斐逊硬拉', 'Jefferson Deadlift', '杰斐逊硬拉', 'jefferson deadlift', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '跨立杠铃，先用轻重量确认双侧髋部与躯干能稳定控制。
让负重靠近身体，建立脚掌支撑和躯干张力。
收紧握持，脚掌推地，使髋与肩协调上升。
站直后控制屈髋屈膝，将负重平稳放回。', '负重尽量沿身体附近移动，起拉前先消除器械松动。
使用可保持腰背稳定的起始高度。', '猛拽器械、髋部先窜起，或起拉时弯曲手肘。
顶端大幅后仰，下降时失去控制。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c7826950-9e12-5018-a7e6-97fa69511469', '俯卧腿弯举', 'Leg Curls laying', '俯卧腿弯举', 'leg curls laying', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
调整器械，使膝关节与转轴接近，骨盆保持稳定。
屈膝把滚垫拉近臀部方向。
慢慢伸膝回位，保持大腿和骨盆不抬离支撑。', '使用能在全程控制的重量，避免靠腰部伸展发力。', '抬臀、拱腰或用甩腿使配重移动。', 'wger / Leg Curls (laying)', 'https://wger.de/api/v2/exerciseinfo/365/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('853996cc-5dae-5f41-aa7e-4c5b71aae3e7', '坐姿腿弯举', 'Leg Curls sitting', '坐姿腿弯举', 'leg curls sitting', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
调整器械，使膝关节与转轴接近，骨盆保持稳定。
屈膝把滚垫拉近臀部方向。
慢慢伸膝回位，保持大腿和骨盆不抬离支撑。', '使用能在全程控制的重量，避免靠腰部伸展发力。', '抬臀、拱腰或用甩腿使配重移动。', 'wger / Leg Curls (sitting)', 'https://wger.de/api/v2/exerciseinfo/366/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('93172f54-0eda-5f86-ae18-86aa6ae9b00e', '站姿腿弯举', 'Leg Curls standing', '站姿腿弯举', 'leg curls standing', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
调整器械，使膝关节与转轴接近，骨盆保持稳定。
屈膝把滚垫拉近臀部方向。
慢慢伸膝回位，保持大腿和骨盆不抬离支撑。', '使用能在全程控制的重量，避免靠腰部伸展发力。', '抬臀、拱腰或用甩腿使配重移动。', 'wger / Leg Curls (standing)', 'https://wger.de/api/v2/exerciseinfo/367/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('41bfebd1-052a-54c4-a0bf-6cbe91a06275', '单腿器械腿弯举', 'Single-leg Hamstring Curl', '单腿器械腿弯举', 'single-leg hamstring curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
调整器械，使膝关节与转轴接近，骨盆保持稳定。
屈膝把滚垫拉近臀部方向。
慢慢伸膝回位，保持大腿和骨盆不抬离支撑。', '使用能在全程控制的重量，避免靠腰部伸展发力。', '抬臀、拱腰或用甩腿使配重移动。', 'wger / Single-leg hamstring curl', 'https://wger.de/api/v2/exerciseinfo/1294/', 'clafal', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('82f1d92c-f96f-5c38-afd7-94aac815ea38', '绳索站姿腿弯举', 'Standing Cable Leg Curl', '绳索站姿腿弯举', 'standing cable leg curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
调整器械，使膝关节与转轴接近，骨盆保持稳定。
屈膝把滚垫拉近臀部方向。
慢慢伸膝回位，保持大腿和骨盆不抬离支撑。', '使用能在全程控制的重量，避免靠腰部伸展发力。', '抬臀、拱腰或用甩腿使配重移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9c281b65-f7fc-5a3e-aa27-bc94f5c5e892', '弹力带俯卧腿弯举', 'Lying Band Leg Curl', '弹力带俯卧腿弯举', 'lying band leg curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
调整器械，使膝关节与转轴接近，骨盆保持稳定。
屈膝把滚垫拉近臀部方向。
慢慢伸膝回位，保持大腿和骨盆不抬离支撑。', '使用能在全程控制的重量，避免靠腰部伸展发力。', '抬臀、拱腰或用甩腿使配重移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('09950741-649e-5391-ae2b-952af5759c21', '健身球腿弯举', 'Stability Ball Leg Curl', '健身球腿弯举', 'stability ball leg curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '脚跟支撑在球上，抬髋并缓慢拉近球体。
调整器械，使膝关节与转轴接近，骨盆保持稳定。
屈膝把滚垫拉近臀部方向。
慢慢伸膝回位，保持大腿和骨盆不抬离支撑。', '使用能在全程控制的重量，避免靠腰部伸展发力。', '抬臀、拱腰或用甩腿使配重移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('0a45f161-cd42-5aed-a161-00f5f995b715', '滑盘腿弯举', 'Sliding Leg Curl', '滑盘腿弯举', 'sliding leg curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '调整器械，使膝关节与转轴接近，骨盆保持稳定。
屈膝把滚垫拉近臀部方向。
慢慢伸膝回位，保持大腿和骨盆不抬离支撑。', '使用能在全程控制的重量，避免靠腰部伸展发力。', '抬臀、拱腰或用甩腿使配重移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('367d11ad-a926-589b-a851-c1d308299de8', '悬吊腿弯举', 'TRX Hamstring Curl', '悬吊腿弯举', 'trx hamstring curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '调整器械，使膝关节与转轴接近，骨盆保持稳定。
屈膝把滚垫拉近臀部方向。
慢慢伸膝回位，保持大腿和骨盆不抬离支撑。', '使用能在全程控制的重量，避免靠腰部伸展发力。', '抬臀、拱腰或用甩腿使配重移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b0c665ae-b2a1-51ce-a4c2-7c1387a9bc7e', '北欧腿弯举', 'Nordic Curl', '北欧腿弯举', 'nordic curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '固定脚踝，膝部垫软垫，躯干与大腿成直线，必要时用双手接住身体。
调整器械，使膝关节与转轴接近，骨盆保持稳定。
屈膝把滚垫拉近臀部方向。
慢慢伸膝回位，保持大腿和骨盆不抬离支撑。', '使用能在全程控制的重量，避免靠腰部伸展发力。', '抬臀、拱腰或用甩腿使配重移动。', 'wger / Nordic Curl', 'https://wger.de/api/v2/exerciseinfo/910/', 'karly', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('63d466dc-d9a0-5012-ab30-135eca2e33af', '弹力带辅助北欧弯举', 'Band Assisted Nordic Curl', '弹力带辅助北欧弯举', 'band assisted nordic curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
调整器械，使膝关节与转轴接近，骨盆保持稳定。
屈膝把滚垫拉近臀部方向。
慢慢伸膝回位，保持大腿和骨盆不抬离支撑。', '使用能在全程控制的重量，避免靠腰部伸展发力。', '抬臀、拱腰或用甩腿使配重移动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('4e6935c8-5cc2-5f3a-a9cd-fecaa79d224b', '臀腿抬升', 'Glute Ham Raise', '臀腿抬升', 'glute ham raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
调整器械，使膝关节与转轴接近，骨盆保持稳定。
屈膝把滚垫拉近臀部方向。
慢慢伸膝回位，保持大腿和骨盆不抬离支撑。', '使用能在全程控制的重量，避免靠腰部伸展发力。', '抬臀、拱腰或用甩腿使配重移动。', 'wger / Glute-Ham Raise', 'https://wger.de/api/v2/exerciseinfo/2478/', 'wger contributors', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6639c98e-c348-5b6d-a6f5-abc01e111e25', '杠铃臀推', 'Hip Thrust', '杠铃臀推', 'hip thrust', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '肩背或上背稳定支撑，脚掌踩实地面，负重放在髋部折叠处并加垫保护。
通过伸髋抬起骨盆，顶部保持肋骨与骨盆相对稳定。
控制骨盆下降，再次伸髋抬起。', '顶部让小腿接近竖直，保持颈部自然。
不要通过腰部后折来代替髋部伸展。', '脚掌滑动、用脚尖推地，或头部过度后仰。
负重在髋部滚动。', 'wger / Hip Thrust', 'https://wger.de/api/v2/exerciseinfo/294/', 'Bret Contreras', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('f9d576af-e1d9-5ede-aa61-eee839d1ca1c', '哑铃臀推', 'Dumbbell Hip Thrust', '哑铃臀推', 'dumbbell hip thrust', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '肩背或上背稳定支撑，脚掌踩实地面，负重放在髋部折叠处并加垫保护。
通过伸髋抬起骨盆，顶部保持肋骨与骨盆相对稳定。
控制骨盆下降，再次伸髋抬起。', '顶部让小腿接近竖直，保持颈部自然。
不要通过腰部后折来代替髋部伸展。', '脚掌滑动、用脚尖推地，或头部过度后仰。
负重在髋部滚动。', 'wger / Dumbbell Hip Thrust', 'https://wger.de/api/v2/exerciseinfo/1642/', 'AlucardEvil40', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('0b73946b-2ff9-53e2-ac36-1c6e619e5bf4', '史密斯臀推', 'Smith Machine Hip Thrust', '史密斯臀推', 'smith machine hip thrust', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调好安全限位，空杆确认站位或凳位与固定轨迹相符。
肩背或上背稳定支撑，脚掌踩实地面，负重放在髋部折叠处并加垫保护。
通过伸髋抬起骨盆，顶部保持肋骨与骨盆相对稳定。
控制骨盆下降，再次伸髋抬起。', '顶部让小腿接近竖直，保持颈部自然。
不要通过腰部后折来代替髋部伸展。', '脚掌滑动、用脚尖推地，或头部过度后仰。
负重在髋部滚动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c366597b-f8c5-5a4d-ad52-50e6644f59f4', '器械臀推', 'Hip Thrust Machine', '器械臀推', 'hip thrust machine', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
肩背或上背稳定支撑，脚掌踩实地面，负重放在髋部折叠处并加垫保护。
通过伸髋抬起骨盆，顶部保持肋骨与骨盆相对稳定。
控制骨盆下降，再次伸髋抬起。', '顶部让小腿接近竖直，保持颈部自然。
不要通过腰部后折来代替髋部伸展。', '脚掌滑动、用脚尖推地，或头部过度后仰。
负重在髋部滚动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d066d13b-7bba-53ca-afa3-32da7ab177b6', '单腿臀推', 'Single Leg Hip Thrust', '单腿臀推', 'single leg hip thrust', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
肩背或上背稳定支撑，脚掌踩实地面，负重放在髋部折叠处并加垫保护。
通过伸髋抬起骨盆，顶部保持肋骨与骨盆相对稳定。
控制骨盆下降，再次伸髋抬起。', '顶部让小腿接近竖直，保持颈部自然。
不要通过腰部后折来代替髋部伸展。', '脚掌滑动、用脚尖推地，或头部过度后仰。
负重在髋部滚动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('fbd9a8de-09b8-505a-a601-53eb14523824', '哑铃单腿臀推', 'Dumbbell Single-leg Hip Thrust', '哑铃单腿臀推', 'dumbbell single-leg hip thrust', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
肩背或上背稳定支撑，脚掌踩实地面，负重放在髋部折叠处并加垫保护。
通过伸髋抬起骨盆，顶部保持肋骨与骨盆相对稳定。
控制骨盆下降，再次伸髋抬起。', '顶部让小腿接近竖直，保持颈部自然。
不要通过腰部后折来代替髋部伸展。', '脚掌滑动、用脚尖推地，或头部过度后仰。
负重在髋部滚动。', 'wger / Dumbbell Single-leg Hip Thrust', 'https://wger.de/api/v2/exerciseinfo/1234/', 'carlos3c', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('db42ae18-4cb8-548f-a528-2cfded2df92c', '弹力带臀推', 'Band Hip Thrust', '弹力带臀推', 'band hip thrust', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
肩背或上背稳定支撑，脚掌踩实地面，负重放在髋部折叠处并加垫保护。
通过伸髋抬起骨盆，顶部保持肋骨与骨盆相对稳定。
控制骨盆下降，再次伸髋抬起。', '顶部让小腿接近竖直，保持颈部自然。
不要通过腰部后折来代替髋部伸展。', '脚掌滑动、用脚尖推地，或头部过度后仰。
负重在髋部滚动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a9c68d7f-f01f-5b69-a218-4ed0bd00a5f8', 'B字站姿臀推', 'B Stance Hip Thrust', 'b字站姿臀推', 'b stance hip thrust', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '肩背或上背稳定支撑，脚掌踩实地面，负重放在髋部折叠处并加垫保护。
通过伸髋抬起骨盆，顶部保持肋骨与骨盆相对稳定。
控制骨盆下降，再次伸髋抬起。', '顶部让小腿接近竖直，保持颈部自然。
不要通过腰部后折来代替髋部伸展。', '脚掌滑动、用脚尖推地，或头部过度后仰。
负重在髋部滚动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5c7589f3-cd11-543a-a445-1fad44d74ba3', '地板杠铃臀桥', 'Barbell Glute Bridge', '地板杠铃臀桥', 'barbell glute bridge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '仰卧在地面，双脚稳定支撑，收紧腹部，负重版本先把负重垫稳在髋部。
脚掌推地、伸髋抬起骨盆，直到躯干与大腿接近直线。
控制回落，不通过腰部后折追求高度。', '顶部让小腿接近竖直，保持颈部自然。
不要通过腰部后折来代替髋部伸展。', '脚掌滑动、用脚尖推地，或头部过度后仰。
负重在髋部滚动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3426605d-ab98-549d-ae96-c8b9dfec90e5', '徒手臀桥', 'Glute Bridge', '徒手臀桥', 'glute bridge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '仰卧在地面，双脚稳定支撑，收紧腹部，负重版本先把负重垫稳在髋部。
脚掌推地、伸髋抬起骨盆，直到躯干与大腿接近直线。
控制回落，不通过腰部后折追求高度。', '顶部让小腿接近竖直，保持颈部自然。
不要通过腰部后折来代替髋部伸展。', '脚掌滑动、用脚尖推地，或头部过度后仰。
负重在髋部滚动。', 'wger / Glute Bridge', 'https://wger.de/api/v2/exerciseinfo/265/', 'tdprice12', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('82c6922d-66b1-5f35-af50-199648f031da', '单腿臀桥', 'Single Leg Glute Bridge', '单腿臀桥', 'single leg glute bridge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
仰卧在地面，双脚稳定支撑，收紧腹部，负重版本先把负重垫稳在髋部。
脚掌推地、伸髋抬起骨盆，直到躯干与大腿接近直线。
控制回落，不通过腰部后折追求高度。', '顶部让小腿接近竖直，保持颈部自然。
不要通过腰部后折来代替髋部伸展。', '脚掌滑动、用脚尖推地，或头部过度后仰。
负重在髋部滚动。', 'wger / Single Leg Glute Bridge', 'https://wger.de/api/v2/exerciseinfo/1740/', 'Happy', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('f1288e40-5a0c-5968-a2a8-d1ab346fd0a1', '弹力带臀桥', 'Band Glute Bridge', '弹力带臀桥', 'band glute bridge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
仰卧在地面，双脚稳定支撑，收紧腹部，负重版本先把负重垫稳在髋部。
脚掌推地、伸髋抬起骨盆，直到躯干与大腿接近直线。
控制回落，不通过腰部后折追求高度。', '顶部让小腿接近竖直，保持颈部自然。
不要通过腰部后折来代替髋部伸展。', '脚掌滑动、用脚尖推地，或头部过度后仰。
负重在髋部滚动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6f71495e-35b6-5691-a7ed-5efbb9e1d45c', '蛙式臀桥', 'Frog Pump', '蛙式臀桥', 'frog pump', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '脚底相对、膝部自然向外，动作幅度以臀部能发力为准。
仰卧在地面，双脚稳定支撑，收紧腹部，负重版本先把负重垫稳在髋部。
脚掌推地、伸髋抬起骨盆，直到躯干与大腿接近直线。
控制回落，不通过腰部后折追求高度。', '顶部让小腿接近竖直，保持颈部自然。
不要通过腰部后折来代替髋部伸展。', '脚掌滑动、用脚尖推地，或头部过度后仰。
负重在髋部滚动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8f3943db-256a-5275-adbe-16355e9f745e', '脚抬高臀桥', 'Feet Elevated Glute Bridge', '脚抬高臀桥', 'feet elevated glute bridge', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '肩背或上背稳定支撑，脚掌踩实地面，负重放在髋部折叠处并加垫保护。
通过伸髋抬起骨盆，顶部保持肋骨与骨盆相对稳定。
控制骨盆下降，再次伸髋抬起。', '顶部让小腿接近竖直，保持颈部自然。
不要通过腰部后折来代替髋部伸展。', '脚掌滑动、用脚尖推地，或头部过度后仰。
负重在髋部滚动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('58aff3ab-a41a-50a2-a83a-15927cb4b576', '绳索后踢腿', 'Cable Glute Extension', '绳索后踢腿', 'cable glute extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定骨盆和躯干，支撑腿保持平衡。
让训练侧大腿向身体后方移动，避免转动骨盆。
缓慢回位，两侧分别完成。', '动作来自髋部后伸，范围不需要很大。
先确认脚踝绑带或器械接触点牢固。', '通过拱腰或扭动骨盆把腿抬得更高。', 'wger / Cable glute extension', 'https://wger.de/api/v2/exerciseinfo/1131/', 'Franpol', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3a5da8da-1e84-5561-abd0-f14621b09bd1', '器械后踢腿', 'Machine Glute Extension', '器械后踢腿', 'machine glute extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
稳定骨盆和躯干，支撑腿保持平衡。
让训练侧大腿向身体后方移动，避免转动骨盆。
缓慢回位，两侧分别完成。', '动作来自髋部后伸，范围不需要很大。
先确认脚踝绑带或器械接触点牢固。', '通过拱腰或扭动骨盆把腿抬得更高。', 'wger / Machine glute extension', 'https://wger.de/api/v2/exerciseinfo/1132/', 'Franpol', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('bd5336b7-55d8-5437-ae78-58c9c175c73f', '弹力带站姿后踢腿', 'Standing Band Kickback', '弹力带站姿后踢腿', 'standing band kickback', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
稳定骨盆和躯干，支撑腿保持平衡。
让训练侧大腿向身体后方移动，避免转动骨盆。
缓慢回位，两侧分别完成。', '动作来自髋部后伸，范围不需要很大。
先确认脚踝绑带或器械接触点牢固。', '通过拱腰或扭动骨盆把腿抬得更高。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2b101de0-fccd-5f51-a680-c6f1b481b14c', '四点跪姿后踢腿', 'Kneeling Kickbacks', '四点跪姿后踢腿', 'kneeling kickbacks', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定骨盆和躯干，支撑腿保持平衡。
让训练侧大腿向身体后方移动，避免转动骨盆。
缓慢回位，两侧分别完成。', '动作来自髋部后伸，范围不需要很大。
先确认脚踝绑带或器械接触点牢固。', '通过拱腰或扭动骨盆把腿抬得更高。', 'wger / Kneeling kickbacks', 'https://wger.de/api/v2/exerciseinfo/990/', 'Miroslav Mazel (imported from Feeel), paolo.dev (imported from Feeel)', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8ef00075-576a-5ebe-a70a-843e486ff262', '屈膝后踢腿', 'Donkey Kick', '屈膝后踢腿', 'donkey kick', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定骨盆和躯干，支撑腿保持平衡。
让训练侧大腿向身体后方移动，避免转动骨盆。
缓慢回位，两侧分别完成。', '动作来自髋部后伸，范围不需要很大。
先确认脚踝绑带或器械接触点牢固。', '通过拱腰或扭动骨盆把腿抬得更高。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('0e53333e-49d6-5715-ade4-2fda7d15047c', '弹力带跪姿后踢腿', 'Quadruped Band Kickback', '弹力带跪姿后踢腿', 'quadruped band kickback', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
稳定骨盆和躯干，支撑腿保持平衡。
让训练侧大腿向身体后方移动，避免转动骨盆。
缓慢回位，两侧分别完成。', '动作来自髋部后伸，范围不需要很大。
先确认脚踝绑带或器械接触点牢固。', '通过拱腰或扭动骨盆把腿抬得更高。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('0ee622c4-846b-59db-a09a-c44b58166179', '反向挺身', 'Reverse Hyperextension', '反向挺身', 'reverse hyperextension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
稳定骨盆和躯干，支撑腿保持平衡。
让训练侧大腿向身体后方移动，避免转动骨盆。
缓慢回位，两侧分别完成。', '动作来自髋部后伸，范围不需要很大。
先确认脚踝绑带或器械接触点牢固。', '通过拱腰或扭动骨盆把腿抬得更高。', 'wger / Reverse Hyperextension', 'https://wger.de/api/v2/exerciseinfo/1809/', 'Croak6728', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('7c7e868b-455e-5c89-a82d-144ae8334c20', '俯卧凳上抬腿', 'Prone Bench Hip Extension', '俯卧凳上抬腿', 'prone bench hip extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定骨盆和躯干，支撑腿保持平衡。
让训练侧大腿向身体后方移动，避免转动骨盆。
缓慢回位，两侧分别完成。', '动作来自髋部后伸，范围不需要很大。
先确认脚踝绑带或器械接触点牢固。', '通过拱腰或扭动骨盆把腿抬得更高。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2dce9796-afd7-5ff3-a134-46b2c903022e', '坐姿器械髋外展', 'Seated Hip Abduction', '坐姿器械髋外展', 'seated hip abduction', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
稳定躯干和骨盆，训练腿保持自然伸展或按器械设置屈膝。
让大腿向身体外侧打开。
慢慢收回，保持骨盆不随腿摆动。', '把幅度控制在髋部能主动完成的范围内。', '侧倾、转动骨盆或甩腿。', 'wger / Seated Hip Abduction', 'https://wger.de/api/v2/exerciseinfo/1672/', 'Iko', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8cc55086-fee4-5795-aaa1-aeb4bf542239', '站姿绳索髋外展', 'Standing Cable Hip Abduction', '站姿绳索髋外展', 'standing cable hip abduction', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定躯干和骨盆，训练腿保持自然伸展或按器械设置屈膝。
让大腿向身体外侧打开。
慢慢收回，保持骨盆不随腿摆动。', '把幅度控制在髋部能主动完成的范围内。', '侧倾、转动骨盆或甩腿。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('01d25114-046f-5e3f-ac94-9e79b8b32356', '站姿弹力带髋外展', 'Standing Band Hip Abduction', '站姿弹力带髋外展', 'standing band hip abduction', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
稳定躯干和骨盆，训练腿保持自然伸展或按器械设置屈膝。
让大腿向身体外侧打开。
慢慢收回，保持骨盆不随腿摆动。', '把幅度控制在髋部能主动完成的范围内。', '侧倾、转动骨盆或甩腿。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('4b25c457-e31b-50c0-a5df-d133342367d7', '侧卧髋外展', 'Side Lying Hip Abduction', '侧卧髋外展', 'side lying hip abduction', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定躯干和骨盆，训练腿保持自然伸展或按器械设置屈膝。
让大腿向身体外侧打开。
慢慢收回，保持骨盆不随腿摆动。', '把幅度控制在髋部能主动完成的范围内。', '侧倾、转动骨盆或甩腿。', 'wger / Side Lying Hip Abduction', 'https://wger.de/api/v2/exerciseinfo/1202/', 'wakanda90', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e724068d-65fc-56ee-a2f4-29ecab6c86c0', '蚌式开合', 'Clamshell', '蚌式开合', 'clamshell', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '侧卧屈髋屈膝，脚跟相接，上侧膝盖向外打开。
稳定躯干和骨盆，训练腿保持自然伸展或按器械设置屈膝。
让大腿向身体外侧打开。
慢慢收回，保持骨盆不随腿摆动。', '把幅度控制在髋部能主动完成的范围内。', '侧倾、转动骨盆或甩腿。', 'wger / Clamshell', 'https://wger.de/api/v2/exerciseinfo/1823/', 'teus_ergaster', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('4fcbaf1f-1b1e-59af-a042-faaf802975d1', '弹力带蚌式开合', 'Banded Clamshell', '弹力带蚌式开合', 'banded clamshell', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
稳定躯干和骨盆，训练腿保持自然伸展或按器械设置屈膝。
让大腿向身体外侧打开。
慢慢收回，保持骨盆不随腿摆动。', '把幅度控制在髋部能主动完成的范围内。', '侧倾、转动骨盆或甩腿。', 'wger / Banded Clamshell', 'https://wger.de/api/v2/exerciseinfo/1842/', 'Croak6728', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8d919a78-9825-520f-a58a-edf355c89088', '四点跪姿消防栓', 'Fire Hydrant', '四点跪姿消防栓', 'fire hydrant', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '支撑三点稳定，训练侧屈膝向外打开。
稳定躯干和骨盆，训练腿保持自然伸展或按器械设置屈膝。
让大腿向身体外侧打开。
慢慢收回，保持骨盆不随腿摆动。', '把幅度控制在髋部能主动完成的范围内。', '侧倾、转动骨盆或甩腿。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6e3e126e-aca4-53bb-a5de-6d179e62b99a', '弹力带侧向行走', 'Lateral Band Walk', '弹力带侧向行走', 'lateral band walk', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '双脚保持弹力带张力，小步横向移动，避免膝内扣。
先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
稳定躯干和骨盆，训练腿保持自然伸展或按器械设置屈膝。
让大腿向身体外侧打开。
慢慢收回，保持骨盆不随腿摆动。', '把幅度控制在髋部能主动完成的范围内。', '侧倾、转动骨盆或甩腿。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b4a6b1e1-972c-5167-a831-88c62b667cd3', '弹力带怪兽行走', 'Monster Walk', '弹力带怪兽行走', 'monster walk', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '半蹲姿势斜向前后迈步，保持膝部朝向脚尖。
先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
稳定躯干和骨盆，训练腿保持自然伸展或按器械设置屈膝。
让大腿向身体外侧打开。
慢慢收回，保持骨盆不随腿摆动。', '把幅度控制在髋部能主动完成的范围内。', '侧倾、转动骨盆或甩腿。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a1f790b4-0177-53b9-a67e-be1864275430', '坐姿器械髋内收', 'Seated Hip Adduction', '坐姿器械髋内收', 'seated hip adduction', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
稳定骨盆，保持训练腿与躯干位置可控。
让大腿朝身体中线靠拢。
控制向外回位，不靠惯性甩动。', '从较小幅度开始，不强求大幅拉开双腿。', '躯干侧倒或骨盆旋转，借助惯性合腿。', 'wger / Seated Hip Adduction', 'https://wger.de/api/v2/exerciseinfo/12/', 'flori, Araaosf', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9d0084f0-a884-5f50-a520-015df0a1b72b', '站姿绳索髋内收', 'Standing Cable Hip Adduction', '站姿绳索髋内收', 'standing cable hip adduction', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定骨盆，保持训练腿与躯干位置可控。
让大腿朝身体中线靠拢。
控制向外回位，不靠惯性甩动。', '从较小幅度开始，不强求大幅拉开双腿。', '躯干侧倒或骨盆旋转，借助惯性合腿。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('304b53fc-9e47-5221-aaab-564815e0248d', '侧卧髋内收', 'Side Lying Hip Adduction', '侧卧髋内收', 'side lying hip adduction', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定骨盆，保持训练腿与躯干位置可控。
让大腿朝身体中线靠拢。
控制向外回位，不靠惯性甩动。', '从较小幅度开始，不强求大幅拉开双腿。', '躯干侧倒或骨盆旋转，借助惯性合腿。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('bdc6e502-b4b6-58ee-af46-bf7fea646f9a', '哥本哈根支撑', 'Copenhagen Plank', '哥本哈根支撑', 'copenhagen plank', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '上侧腿支撑在稳定凳面，抬起骨盆维持侧向支撑；先从屈膝短杠杆开始。
侧卧，用前臂支撑上半身，上侧腿放在稳定凳面。
先用屈膝短杠杆版本抬起骨盆，使身体形成稳定侧向支撑。
保持自然呼吸，不能稳定骨盆时缓慢落地。', '从较小幅度开始，不强求大幅拉开双腿。', '躯干侧倒或骨盆旋转，借助惯性合腿。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9bd75d99-0519-5b4a-a3f6-69949358e33c', '弹力带站姿髋内收', 'Standing Band Hip Adduction', '弹力带站姿髋内收', 'standing band hip adduction', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
稳定骨盆，保持训练腿与躯干位置可控。
让大腿朝身体中线靠拢。
控制向外回位，不靠惯性甩动。', '从较小幅度开始，不强求大幅拉开双腿。', '躯干侧倒或骨盆旋转，借助惯性合腿。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('90c10c40-0d93-57d3-a93a-bfd9613f4e7d', '罗马椅挺身', 'Hyperextensions', '罗马椅挺身', 'hyperextensions', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
把支撑垫调到髋部附近，固定双脚。
维持脊柱自然，以髋部折叠让躯干前倾。
伸髋回到躯干与腿大致成直线的位置。', '顶部不需要抬得超过身体直线，先用徒手掌握髋部运动。', '突然向后折腰或甩起上半身。', 'wger / Hyperextensions', 'https://wger.de/api/v2/exerciseinfo/301/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('cb30e9a4-9ff0-5c87-a158-966bb52abd19', '负重罗马椅挺身', 'Weighted Back Extension', '负重罗马椅挺身', 'weighted back extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
把支撑垫调到髋部附近，固定双脚。
维持脊柱自然，以髋部折叠让躯干前倾。
伸髋回到躯干与腿大致成直线的位置。', '顶部不需要抬得超过身体直线，先用徒手掌握髋部运动。', '突然向后折腰或甩起上半身。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ccd05a2b-8162-5ba0-a755-bb97ec6483bf', '水平凳背伸', 'Horizontal Back Extension', '水平凳背伸', 'horizontal back extension', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
把支撑垫调到髋部附近，固定双脚。
维持脊柱自然，以髋部折叠让躯干前倾。
伸髋回到躯干与腿大致成直线的位置。', '顶部不需要抬得超过身体直线，先用徒手掌握髋部运动。', '突然向后折腰或甩起上半身。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('90bd4a2e-e90a-5426-a6cf-e409266759d6', '坐姿器械背伸', 'Seated Back Extension Machine', '坐姿器械背伸', 'seated back extension machine', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
把支撑垫调到髋部附近，固定双脚。
维持脊柱自然，以髋部折叠让躯干前倾。
伸髋回到躯干与腿大致成直线的位置。', '顶部不需要抬得超过身体直线，先用徒手掌握髋部运动。', '突然向后折腰或甩起上半身。', 'wger / Seated Back Extension Machine', 'https://wger.de/api/v2/exerciseinfo/1143/', 'Franpol', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('512bc0c5-ad93-5a47-a1cc-458e50fa0fd2', '超人式', 'Superman', '超人式', 'superman', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '俯卧，小幅同时抬起手脚，避免用力抬头或过伸腰部。
把支撑垫调到髋部附近，固定双脚。
维持脊柱自然，以髋部折叠让躯干前倾。
伸髋回到躯干与腿大致成直线的位置。', '顶部不需要抬得超过身体直线，先用徒手掌握髋部运动。', '突然向后折腰或甩起上半身。', 'wger / Superman', 'https://wger.de/api/v2/exerciseinfo/636/', 'baldurmen', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('838817d3-3b2f-5d24-a96f-4623e26ae9f2', '交替超人式', 'Alternating Superman', '交替超人式', 'alternating superman', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '把支撑垫调到髋部附近，固定双脚。
维持脊柱自然，以髋部折叠让躯干前倾。
伸髋回到躯干与腿大致成直线的位置。', '顶部不需要抬得超过身体直线，先用徒手掌握髋部运动。', '突然向后折腰或甩起上半身。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1dbbea85-9d3f-5390-a637-36a168b0cddf', '站姿器械提踵', 'Standing Calf Raises', '站姿器械提踵', 'standing calf raises', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
前脚掌稳固支撑，脚踝在可控制的范围内下降。
通过踝关节跖屈抬起脚跟。
顶部停顿后缓慢下降，不让脚踝突然坠落。', '保持脚趾自然接触，脚踝不向内外明显翻折。
屈膝版本保持膝部角度，避免用大腿上下弹动。', '快速弹跳代替提踵，或只完成很短的顶部幅度。', 'wger / Standing Calf Raises', 'https://wger.de/api/v2/exerciseinfo/622/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('36373b03-d114-5e6f-a001-c1dd38328a3c', '坐姿提踵', 'Sitting Calf Raises', '坐姿提踵', 'sitting calf raises', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
前脚掌稳固支撑，脚踝在可控制的范围内下降。
通过踝关节跖屈抬起脚跟。
顶部停顿后缓慢下降，不让脚踝突然坠落。', '保持脚趾自然接触，脚踝不向内外明显翻折。
屈膝版本保持膝部角度，避免用大腿上下弹动。', '快速弹跳代替提踵，或只完成很短的顶部幅度。', 'wger / Sitting Calf Raises', 'https://wger.de/api/v2/exerciseinfo/590/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a4dee4a8-24c5-5869-a5bb-4a2cabdd0592', '腿举机提踵', 'Calf Press Using Leg Press Machine', '腿举机提踵', 'calf press using leg press machine', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
前脚掌稳固支撑，脚踝在可控制的范围内下降。
通过踝关节跖屈抬起脚跟。
顶部停顿后缓慢下降，不让脚踝突然坠落。', '保持脚趾自然接触，脚踝不向内外明显翻折。
屈膝版本保持膝部角度，避免用大腿上下弹动。', '快速弹跳代替提踵，或只完成很短的顶部幅度。', 'wger / Calf Press Using Leg Press Machine', 'https://wger.de/api/v2/exerciseinfo/146/', 'nate303303', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d30579c8-97ae-5a8b-ac9c-ec9be12d09f9', '哈克机提踵', 'Calf Raises on Hackenschmitt Machine', '哈克机提踵', 'calf raises on hackenschmitt machine', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
前脚掌稳固支撑，脚踝在可控制的范围内下降。
通过踝关节跖屈抬起脚跟。
顶部停顿后缓慢下降，不让脚踝突然坠落。', '保持脚趾自然接触，脚踝不向内外明显翻折。
屈膝版本保持膝部角度，避免用大腿上下弹动。', '快速弹跳代替提踵，或只完成很短的顶部幅度。', 'wger / Calf Raises on Hackenschmitt Machine', 'https://wger.de/api/v2/exerciseinfo/148/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('62e4a9f4-856d-575b-a6cf-8582d1c17e00', '史密斯站姿提踵', 'Smith Machine Calf Raise', '史密斯站姿提踵', 'smith machine calf raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调好安全限位，空杆确认站位或凳位与固定轨迹相符。
前脚掌稳固支撑，脚踝在可控制的范围内下降。
通过踝关节跖屈抬起脚跟。
顶部停顿后缓慢下降，不让脚踝突然坠落。', '保持脚趾自然接触，脚踝不向内外明显翻折。
屈膝版本保持膝部角度，避免用大腿上下弹动。', '快速弹跳代替提踵，或只完成很短的顶部幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('16e4f09c-33ed-5fdc-a8d5-fe35fac4a587', '哑铃站姿提踵', 'Dumbbell Calf Raise', '哑铃站姿提踵', 'dumbbell calf raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '前脚掌稳固支撑，脚踝在可控制的范围内下降。
通过踝关节跖屈抬起脚跟。
顶部停顿后缓慢下降，不让脚踝突然坠落。', '保持脚趾自然接触，脚踝不向内外明显翻折。
屈膝版本保持膝部角度，避免用大腿上下弹动。', '快速弹跳代替提踵，或只完成很短的顶部幅度。', 'wger / Dumbbell Calf Raise', 'https://wger.de/api/v2/exerciseinfo/2661/', 'wger contributors', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8bfd1e85-50b5-5ab0-a0d8-a9ea53ac028a', '单腿提踵', 'Single Leg Calf Raise', '单腿提踵', 'single leg calf raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
前脚掌稳固支撑，脚踝在可控制的范围内下降。
通过踝关节跖屈抬起脚跟。
顶部停顿后缓慢下降，不让脚踝突然坠落。', '保持脚趾自然接触，脚踝不向内外明显翻折。
屈膝版本保持膝部角度，避免用大腿上下弹动。', '快速弹跳代替提踵，或只完成很短的顶部幅度。', 'wger / Calf raises, one legged', 'https://wger.de/api/v2/exerciseinfo/702/', 'McMarcel13, wger.de', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1d8a1d26-e0c4-59ad-a43c-330d4cca6c87', '单腿哑铃提踵', 'Single Leg Dumbbell Calf Raise', '单腿哑铃提踵', 'single leg dumbbell calf raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
前脚掌稳固支撑，脚踝在可控制的范围内下降。
通过踝关节跖屈抬起脚跟。
顶部停顿后缓慢下降，不让脚踝突然坠落。', '保持脚趾自然接触，脚踝不向内外明显翻折。
屈膝版本保持膝部角度，避免用大腿上下弹动。', '快速弹跳代替提踵，或只完成很短的顶部幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('aeaedfaa-6aa3-52be-a542-7fe90f9cb8d0', '驴式提踵', 'Donkey Calf Raise', '驴式提踵', 'donkey calf raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
前脚掌稳固支撑，脚踝在可控制的范围内下降。
通过踝关节跖屈抬起脚跟。
顶部停顿后缓慢下降，不让脚踝突然坠落。', '保持脚趾自然接触，脚踝不向内外明显翻折。
屈膝版本保持膝部角度，避免用大腿上下弹动。', '快速弹跳代替提踵，或只完成很短的顶部幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3851d0e3-fa5a-5736-afb8-bc0444e0719e', '坐姿哑铃提踵', 'Seated Dumbbell Calf Raise', '坐姿哑铃提踵', 'seated dumbbell calf raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '前脚掌稳固支撑，脚踝在可控制的范围内下降。
通过踝关节跖屈抬起脚跟。
顶部停顿后缓慢下降，不让脚踝突然坠落。', '保持脚趾自然接触，脚踝不向内外明显翻折。
屈膝版本保持膝部角度，避免用大腿上下弹动。', '快速弹跳代替提踵，或只完成很短的顶部幅度。', 'wger / Seated Dumbbell Calf Raise', 'https://wger.de/api/v2/exerciseinfo/1620/', 'AlucardEvil40', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('85175ebf-e00c-5b1c-a9e6-7ff9832cdebc', '徒手双腿提踵', 'Double Leg Calf Raise', '徒手双腿提踵', 'double leg calf raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '前脚掌稳固支撑，脚踝在可控制的范围内下降。
通过踝关节跖屈抬起脚跟。
顶部停顿后缓慢下降，不让脚踝突然坠落。', '保持脚趾自然接触，脚踝不向内外明显翻折。
屈膝版本保持膝部角度，避免用大腿上下弹动。', '快速弹跳代替提踵，或只完成很短的顶部幅度。', 'wger / Double Leg Calf Raise', 'https://wger.de/api/v2/exerciseinfo/1243/', 'erikocobra', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('7aad3dcb-c0f8-5c4e-a85a-fcf33877e9c5', '弹力带跖屈', 'Exercise Band Plantarflexion', '弹力带跖屈', 'exercise band plantarflexion', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
前脚掌稳固支撑，脚踝在可控制的范围内下降。
通过踝关节跖屈抬起脚跟。
顶部停顿后缓慢下降，不让脚踝突然坠落。', '保持脚趾自然接触，脚踝不向内外明显翻折。
屈膝版本保持膝部角度，避免用大腿上下弹动。', '快速弹跳代替提踵，或只完成很短的顶部幅度。', 'wger / Exercise Band Plantarflexion', 'https://wger.de/api/v2/exerciseinfo/1242/', 'erikocobra', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('eef15c28-2c0f-5fe1-a069-08af50ba7748', '哑铃腕弯举', 'Wrist Curl Dumbbells', '哑铃腕弯举', 'wrist curl dumbbells', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '把前臂稳定支撑在大腿或凳面上，让手腕能够自由活动。
保持前臂不动，缓慢屈伸手腕。
在可控制的幅度内往返，避免突然甩动。', '屈腕时掌心向上，反向腕弯举时掌心向下。
使用轻重量并保持手指握持稳定。', '抬起整条前臂或用过大幅度甩腕。', 'wger / Wrist curl, dumbbells', 'https://wger.de/api/v2/exerciseinfo/1205/', 'wakanda90', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6ef1e23c-bca3-5d91-a293-1738d593de3d', '杠铃腕弯举', 'Barbell Wrist Curl', '杠铃腕弯举', 'barbell wrist curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '把前臂稳定支撑在大腿或凳面上，让手腕能够自由活动。
保持前臂不动，缓慢屈伸手腕。
在可控制的幅度内往返，避免突然甩动。', '屈腕时掌心向上，反向腕弯举时掌心向下。
使用轻重量并保持手指握持稳定。', '抬起整条前臂或用过大幅度甩腕。', 'wger / Barbell Wrist Curl', 'https://wger.de/api/v2/exerciseinfo/51/', 'burenl', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6903cbb9-422f-5f07-a150-9301f81b9311', '杠铃反向腕弯举', 'Barbell Reverse Wrist Curl', '杠铃反向腕弯举', 'barbell reverse wrist curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '把前臂稳定支撑在大腿或凳面上，让手腕能够自由活动。
保持前臂不动，缓慢屈伸手腕。
在可控制的幅度内往返，避免突然甩动。', '屈腕时掌心向上，反向腕弯举时掌心向下。
使用轻重量并保持手指握持稳定。', '抬起整条前臂或用过大幅度甩腕。', 'wger / Barbell Reverse Wrist Curl', 'https://wger.de/api/v2/exerciseinfo/48/', 'burenl', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2bea67db-4114-51e3-a35c-c8c1965a81ff', '哑铃反向腕弯举', 'Dumbbell Reverse Wrist Curl', '哑铃反向腕弯举', 'dumbbell reverse wrist curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '把前臂稳定支撑在大腿或凳面上，让手腕能够自由活动。
保持前臂不动，缓慢屈伸手腕。
在可控制的幅度内往返，避免突然甩动。', '屈腕时掌心向上，反向腕弯举时掌心向下。
使用轻重量并保持手指握持稳定。', '抬起整条前臂或用过大幅度甩腕。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d4d00ac8-e908-5e0e-a487-9d854631951f', '背后杠铃腕弯举', 'Behind Back Barbell Wrist Curl', '背后杠铃腕弯举', 'behind back barbell wrist curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '把前臂稳定支撑在大腿或凳面上，让手腕能够自由活动。
保持前臂不动，缓慢屈伸手腕。
在可控制的幅度内往返，避免突然甩动。', '屈腕时掌心向上，反向腕弯举时掌心向下。
使用轻重量并保持手指握持稳定。', '抬起整条前臂或用过大幅度甩腕。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('382ea50e-3b20-5c4c-a7d4-edb2f0f463c0', '绳索腕弯举', 'Cable Wrist Curl', '绳索腕弯举', 'cable wrist curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
把前臂稳定支撑在大腿或凳面上，让手腕能够自由活动。
保持前臂不动，缓慢屈伸手腕。
在可控制的幅度内往返，避免突然甩动。', '屈腕时掌心向上，反向腕弯举时掌心向下。
使用轻重量并保持手指握持稳定。', '抬起整条前臂或用过大幅度甩腕。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2d7d8ec7-d356-525e-a4c7-413bedc36f34', '绳索反向腕弯举', 'Cable Reverse Wrist Curl', '绳索反向腕弯举', 'cable reverse wrist curl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
把前臂稳定支撑在大腿或凳面上，让手腕能够自由活动。
保持前臂不动，缓慢屈伸手腕。
在可控制的幅度内往返，避免突然甩动。', '屈腕时掌心向上，反向腕弯举时掌心向下。
使用轻重量并保持手指握持稳定。', '抬起整条前臂或用过大幅度甩腕。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ba1dbec2-6f75-59be-a73c-62712ceb5dce', '哑铃前臂旋前旋后', 'Dumbbell Pronation Supination', '哑铃前臂旋前旋后', 'dumbbell pronation supination', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '肘部固定于身体侧面，转动前臂，不把动作变成手腕摆动。
把前臂稳定支撑在大腿或凳面上，让手腕能够自由活动。
保持前臂不动，缓慢屈伸手腕。
在可控制的幅度内往返，避免突然甩动。', '屈腕时掌心向上，反向腕弯举时掌心向下。
使用轻重量并保持手指握持稳定。', '抬起整条前臂或用过大幅度甩腕。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('64a2a097-eb5e-5887-a689-070ae9dd19ab', '哑铃腕部桡偏', 'Dumbbell Radial Deviation', '哑铃腕部桡偏', 'dumbbell radial deviation', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '拇指侧朝上，小幅向拇指方向抬起手部。
把前臂稳定支撑在大腿或凳面上，让手腕能够自由活动。
保持前臂不动，缓慢屈伸手腕。
在可控制的幅度内往返，避免突然甩动。', '屈腕时掌心向上，反向腕弯举时掌心向下。
使用轻重量并保持手指握持稳定。', '抬起整条前臂或用过大幅度甩腕。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1e5c6d60-c6d3-5175-a7fe-ea9d6c5454c5', '仰卧卷腹', 'Crunches', '仰卧卷腹', 'crunches', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定骨盆与呼吸，让肋骨朝骨盆方向靠近。
腹部主动发力使躯干卷起，不用手拉头。
控制下降，保持颈部自然。', '卷腹侧重躯干卷曲，不以起身高度作为唯一标准。
保持呼吸，不用憋气和甩动代替动作控制。', '用手拽颈、猛甩手臂，或起身时腰部出现不适。', 'wger / Crunches', 'https://wger.de/api/v2/exerciseinfo/167/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d5539a97-f2a6-5e8f-a142-727cb6122fe4', '屈膝抬腿卷腹', 'Crunches With Legs Up', '屈膝抬腿卷腹', 'crunches with legs up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定骨盆与呼吸，让肋骨朝骨盆方向靠近。
腹部主动发力使躯干卷起，不用手拉头。
控制下降，保持颈部自然。', '卷腹侧重躯干卷曲，不以起身高度作为唯一标准。
保持呼吸，不用憋气和甩动代替动作控制。', '用手拽颈、猛甩手臂，或起身时腰部出现不适。', 'wger / Crunches With Legs Up', 'https://wger.de/api/v2/exerciseinfo/174/', 'krisbbb', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('96a1fb80-f22e-5f2c-ada8-1fe1e4ba0c27', '健身球卷腹', 'Ball Crunches', '健身球卷腹', 'ball crunches', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定骨盆与呼吸，让肋骨朝骨盆方向靠近。
腹部主动发力使躯干卷起，不用手拉头。
控制下降，保持颈部自然。', '卷腹侧重躯干卷曲，不以起身高度作为唯一标准。
保持呼吸，不用憋气和甩动代替动作控制。', '用手拽颈、猛甩手臂，或起身时腰部出现不适。', 'wger / Ball crunches', 'https://wger.de/api/v2/exerciseinfo/165/', 'Konsumopfer', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('716ef16e-7851-5b93-a470-8f5de61cde79', '绳索跪姿卷腹', 'Crunches With Cable', '绳索跪姿卷腹', 'crunches with cable', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '固定髋部，以躯干卷曲拉动绳索，不仅是坐向脚跟。
先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
稳定骨盆与呼吸，让肋骨朝骨盆方向靠近。
腹部主动发力使躯干卷起，不用手拉头。
控制下降，保持颈部自然。', '卷腹侧重躯干卷曲，不以起身高度作为唯一标准。
保持呼吸，不用憋气和甩动代替动作控制。', '用手拽颈、猛甩手臂，或起身时腰部出现不适。', 'wger / Crunches With Cable', 'https://wger.de/api/v2/exerciseinfo/173/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('caadb788-132b-5f2a-a1c3-1c888757cb0b', '器械卷腹', 'Crunches on Machine', '器械卷腹', 'crunches on machine', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
稳定骨盆与呼吸，让肋骨朝骨盆方向靠近。
腹部主动发力使躯干卷起，不用手拉头。
控制下降，保持颈部自然。', '卷腹侧重躯干卷曲，不以起身高度作为唯一标准。
保持呼吸，不用憋气和甩动代替动作控制。', '用手拽颈、猛甩手臂，或起身时腰部出现不适。', 'wger / Crunches on Machine', 'https://wger.de/api/v2/exerciseinfo/172/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8127f341-49f1-559e-a9e0-8b58c9ed8975', '上斜卷腹', 'Incline Crunches', '上斜卷腹', 'incline crunches', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '训练凳设置为稳定的上斜角度；角度不应迫使肩部耸起或腰部过伸。
稳定骨盆与呼吸，让肋骨朝骨盆方向靠近。
腹部主动发力使躯干卷起，不用手拉头。
控制下降，保持颈部自然。', '卷腹侧重躯干卷曲，不以起身高度作为唯一标准。
保持呼吸，不用憋气和甩动代替动作控制。', '用手拽颈、猛甩手臂，或起身时腰部出现不适。', 'wger / Incline Crunches', 'https://wger.de/api/v2/exerciseinfo/171/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e26d3956-1be0-5194-a4aa-98040c3a9459', '负重卷腹', 'Dumbbell Crunches', '负重卷腹', 'dumbbell crunches', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '稳定骨盆与呼吸，让肋骨朝骨盆方向靠近。
腹部主动发力使躯干卷起，不用手拉头。
控制下降，保持颈部自然。', '卷腹侧重躯干卷曲，不以起身高度作为唯一标准。
保持呼吸，不用憋气和甩动代替动作控制。', '用手拽颈、猛甩手臂，或起身时腰部出现不适。', 'wger / Dumbbell Crunches', 'https://wger.de/api/v2/exerciseinfo/1415/', 'hpmbala@gmail.com', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5178ac7b-5da7-5197-a452-f00317e5165e', '反向卷腹', 'Reverse Crunch', '反向卷腹', 'reverse crunch', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '屈膝抬腿，用腹部带动骨盆轻轻卷离地面。
稳定骨盆与呼吸，让肋骨朝骨盆方向靠近。
腹部主动发力使躯干卷起，不用手拉头。
控制下降，保持颈部自然。', '卷腹侧重躯干卷曲，不以起身高度作为唯一标准。
保持呼吸，不用憋气和甩动代替动作控制。', '用手拽颈、猛甩手臂，或起身时腰部出现不适。', 'wger / Reverse crunch', 'https://wger.de/api/v2/exerciseinfo/1772/', 'eufvksruh', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('7c993c78-dc8e-5d5c-a589-5b09b8d01602', '仰卧起坐', 'Sit-ups', '仰卧起坐', 'sit-ups', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定骨盆与呼吸，让肋骨朝骨盆方向靠近。
腹部主动发力使躯干卷起，不用手拉头。
控制下降，保持颈部自然。', '卷腹侧重躯干卷曲，不以起身高度作为唯一标准。
保持呼吸，不用憋气和甩动代替动作控制。', '用手拽颈、猛甩手臂，或起身时腰部出现不适。', 'wger / Sit-ups', 'https://wger.de/api/v2/exerciseinfo/591/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1edecb54-eeca-573f-a98e-3e362cdbbfd7', '下斜仰卧起坐', 'Decline Sit-up', '下斜仰卧起坐', 'decline sit-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '先固定双腿并确认上下凳方式，结束时安全回收负重。
稳定骨盆与呼吸，让肋骨朝骨盆方向靠近。
腹部主动发力使躯干卷起，不用手拉头。
控制下降，保持颈部自然。', '卷腹侧重躯干卷曲，不以起身高度作为唯一标准。
保持呼吸，不用憋气和甩动代替动作控制。', '用手拽颈、猛甩手臂，或起身时腰部出现不适。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('dfc09214-8fc4-5d97-a1c3-b6e33f4619a9', 'V字两头起', 'V Up', 'v字两头起', 'v up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定骨盆与呼吸，让肋骨朝骨盆方向靠近。
腹部主动发力使躯干卷起，不用手拉头。
控制下降，保持颈部自然。', '卷腹侧重躯干卷曲，不以起身高度作为唯一标准。
保持呼吸，不用憋气和甩动代替动作控制。', '用手拽颈、猛甩手臂，或起身时腰部出现不适。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('51afbd4f-e2b8-5c40-ac6b-0d4224a0b07e', '屈膝两头起', 'Tuck Up', '屈膝两头起', 'tuck up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定骨盆与呼吸，让肋骨朝骨盆方向靠近。
腹部主动发力使躯干卷起，不用手拉头。
控制下降，保持颈部自然。', '卷腹侧重躯干卷曲，不以起身高度作为唯一标准。
保持呼吸，不用憋气和甩动代替动作控制。', '用手拽颈、猛甩手臂，或起身时腰部出现不适。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('61ee177d-35b8-5206-ac40-c4c8d9446b4d', '坐姿收膝', 'Seated Knee Tuck', '坐姿收膝', 'seated knee tuck', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定骨盆与呼吸，让肋骨朝骨盆方向靠近。
腹部主动发力使躯干卷起，不用手拉头。
控制下降，保持颈部自然。', '卷腹侧重躯干卷曲，不以起身高度作为唯一标准。
保持呼吸，不用憋气和甩动代替动作控制。', '用手拽颈、猛甩手臂，或起身时腰部出现不适。', 'wger / Seated Knee Tuck', 'https://wger.de/api/v2/exerciseinfo/1105/', 'utkb', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a90cacf2-ee77-5a03-ae46-8794de8c543d', '侧向卷腹', 'Side Crunch', '侧向卷腹', 'side crunch', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定骨盆与呼吸，让肋骨朝骨盆方向靠近。
腹部主动发力使躯干卷起，不用手拉头。
控制下降，保持颈部自然。', '卷腹侧重躯干卷曲，不以起身高度作为唯一标准。
保持呼吸，不用憋气和甩动代替动作控制。', '用手拽颈、猛甩手臂，或起身时腰部出现不适。', 'wger / Side Crunch', 'https://wger.de/api/v2/exerciseinfo/576/', 'kwrindy', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('dd970ff5-1d40-5da6-abaa-6448ba87e412', '自行车卷腹', 'Bicycle Crunches', '自行车卷腹', 'bicycle crunches', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定骨盆与呼吸，让肋骨朝骨盆方向靠近。
腹部主动发力使躯干卷起，不用手拉头。
控制下降，保持颈部自然。', '卷腹侧重躯干卷曲，不以起身高度作为唯一标准。
保持呼吸，不用憋气和甩动代替动作控制。', '用手拽颈、猛甩手臂，或起身时腰部出现不适。', 'wger / bicycle crunches', 'https://wger.de/api/v2/exerciseinfo/1412/', 'hpmbala@gmail.com', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c14da2cf-bb29-5433-a994-68f1df1c0bfc', '触踝卷腹', 'Heel Touches', '触踝卷腹', 'heel touches', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '保持肩部轻离地面，交替向两侧触及脚跟。
稳定骨盆与呼吸，让肋骨朝骨盆方向靠近。
腹部主动发力使躯干卷起，不用手拉头。
控制下降，保持颈部自然。', '卷腹侧重躯干卷曲，不以起身高度作为唯一标准。
保持呼吸，不用憋气和甩动代替动作控制。', '用手拽颈、猛甩手臂，或起身时腰部出现不适。', 'wger / Heel Touches', 'https://wger.de/api/v2/exerciseinfo/1411/', 'hpmbala@gmail.com', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2029f136-dc57-5454-a108-932706fbe1dd', '药球卷腹', 'Medicine Ball Crunch', '药球卷腹', 'medicine ball crunch', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '稳定骨盆与呼吸，让肋骨朝骨盆方向靠近。
腹部主动发力使躯干卷起，不用手拉头。
控制下降，保持颈部自然。', '卷腹侧重躯干卷曲，不以起身高度作为唯一标准。
保持呼吸，不用憋气和甩动代替动作控制。', '用手拽颈、猛甩手臂，或起身时腰部出现不适。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('4e33fd37-4d61-56d4-a77f-be8cdcad4631', '长臂卷腹', 'Long Arm Crunch', '长臂卷腹', 'long arm crunch', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定骨盆与呼吸，让肋骨朝骨盆方向靠近。
腹部主动发力使躯干卷起，不用手拉头。
控制下降，保持颈部自然。', '卷腹侧重躯干卷曲，不以起身高度作为唯一标准。
保持呼吸，不用憋气和甩动代替动作控制。', '用手拽颈、猛甩手臂，或起身时腰部出现不适。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('492cc91d-cdec-54a4-aab3-485c2caf8a5f', '仰卧举腿', 'Leg Raises Lying', '仰卧举腿', 'leg raises lying', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定躯干和骨盆，按支撑形式握稳器械或双手支撑地面。
抬腿或屈膝靠近躯干，避免腰部代偿。
缓慢降低双腿，腰部无法稳定时缩小幅度。', '抬腿时注意骨盆控制，不靠前后摆荡。
先从屈膝版本建立控制。', '身体大幅摆动，或下降时腰部明显拱起。', 'wger / Leg Raises, Lying', 'https://wger.de/api/v2/exerciseinfo/377/', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e3956558-46fa-539a-ab7b-662695891d41', '悬垂举腿', 'Hanging Leg Raises', '悬垂举腿', 'hanging leg raises', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定躯干和骨盆，按支撑形式握稳器械或双手支撑地面。
抬腿或屈膝靠近躯干，避免腰部代偿。
缓慢降低双腿，腰部无法稳定时缩小幅度。', '抬腿时注意骨盆控制，不靠前后摆荡。
先从屈膝版本建立控制。', '身体大幅摆动，或下降时腰部明显拱起。', 'wger / Hanging Leg Raises', 'https://wger.de/api/v2/exerciseinfo/283/', 'robhoyt', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c308c252-a82d-5f3f-a6ac-e6ff133486ca', '悬垂提膝', 'Hanging Knee Raise', '悬垂提膝', 'hanging knee raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定躯干和骨盆，按支撑形式握稳器械或双手支撑地面。
抬腿或屈膝靠近躯干，避免腰部代偿。
缓慢降低双腿，腰部无法稳定时缩小幅度。', '抬腿时注意骨盆控制，不靠前后摆荡。
先从屈膝版本建立控制。', '身体大幅摆动，或下降时腰部明显拱起。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('42925a29-5d2a-561a-a7d1-ad2d3469718c', '罗马椅举腿', 'Captain Chair Leg Raise', '罗马椅举腿', 'captain chair leg raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
稳定躯干和骨盆，按支撑形式握稳器械或双手支撑地面。
抬腿或屈膝靠近躯干，避免腰部代偿。
缓慢降低双腿，腰部无法稳定时缩小幅度。', '抬腿时注意骨盆控制，不靠前后摆荡。
先从屈膝版本建立控制。', '身体大幅摆动，或下降时腰部明显拱起。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9488bec3-9c15-5fbc-acf3-cbe556fecbc8', '罗马椅提膝', 'Captain Chair Knee Raise', '罗马椅提膝', 'captain chair knee raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
稳定躯干和骨盆，按支撑形式握稳器械或双手支撑地面。
抬腿或屈膝靠近躯干，避免腰部代偿。
缓慢降低双腿，腰部无法稳定时缩小幅度。', '抬腿时注意骨盆控制，不靠前后摆荡。
先从屈膝版本建立控制。', '身体大幅摆动，或下降时腰部明显拱起。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d15d535d-69d1-5c4b-a2de-6ed731df5917', '双杠举腿', 'Parallel Bar Leg Raise', '双杠举腿', 'parallel bar leg raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定躯干和骨盆，按支撑形式握稳器械或双手支撑地面。
抬腿或屈膝靠近躯干，避免腰部代偿。
缓慢降低双腿，腰部无法稳定时缩小幅度。', '抬腿时注意骨盆控制，不靠前后摆荡。
先从屈膝版本建立控制。', '身体大幅摆动，或下降时腰部明显拱起。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e850ed81-d11e-5bfc-a8cc-1ce5f9ba2e53', '悬吊收膝', 'TRX Knee Tuck', '悬吊收膝', 'trx knee tuck', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定躯干和骨盆，按支撑形式握稳器械或双手支撑地面。
抬腿或屈膝靠近躯干，避免腰部代偿。
缓慢降低双腿，腰部无法稳定时缩小幅度。', '抬腿时注意骨盆控制，不靠前后摆荡。
先从屈膝版本建立控制。', '身体大幅摆动，或下降时腰部明显拱起。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e6f5d1c6-a97e-5397-a807-0294afd10cd3', '交替打腿', 'Flutter Kicks', '交替打腿', 'flutter kicks', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定躯干和骨盆，按支撑形式握稳器械或双手支撑地面。
抬腿或屈膝靠近躯干，避免腰部代偿。
缓慢降低双腿，腰部无法稳定时缩小幅度。', '抬腿时注意骨盆控制，不靠前后摆荡。
先从屈膝版本建立控制。', '身体大幅摆动，或下降时腰部明显拱起。', 'wger / Flutter Kicks', 'https://wger.de/api/v2/exerciseinfo/235/', 'nate303303', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('08f22cc5-3e66-5aa8-a9f5-7407302d1a71', '剪刀腿', 'Scissors', '剪刀腿', 'scissors', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定躯干和骨盆，按支撑形式握稳器械或双手支撑地面。
抬腿或屈膝靠近躯干，避免腰部代偿。
缓慢降低双腿，腰部无法稳定时缩小幅度。', '抬腿时注意骨盆控制，不靠前后摆荡。
先从屈膝版本建立控制。', '身体大幅摆动，或下降时腰部明显拱起。', 'wger / Scissors', 'https://wger.de/api/v2/exerciseinfo/545/', 'vkylamba', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('f34a1d84-d49f-5bde-a68d-5189c427ae7c', '仰卧雨刷', 'Windshield Wiper', '仰卧雨刷', 'windshield wiper', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '双腿并拢，小幅向两侧转动，肩部贴地且腰部无不适。
稳定躯干和骨盆，按支撑形式握稳器械或双手支撑地面。
抬腿或屈膝靠近躯干，避免腰部代偿。
缓慢降低双腿，腰部无法稳定时缩小幅度。', '抬腿时注意骨盆控制，不靠前后摆荡。
先从屈膝版本建立控制。', '身体大幅摆动，或下降时腰部明显拱起。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('7275fe72-5735-5242-a5d4-9f8988fda825', '悬垂雨刷', 'Hanging Windshield Wiper', '悬垂雨刷', 'hanging windshield wiper', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '稳定躯干和骨盆，按支撑形式握稳器械或双手支撑地面。
抬腿或屈膝靠近躯干，避免腰部代偿。
缓慢降低双腿，腰部无法稳定时缩小幅度。', '抬腿时注意骨盆控制，不靠前后摆荡。
先从屈膝版本建立控制。', '身体大幅摆动，或下降时腰部明显拱起。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a74ca70f-7993-5b67-aab6-6a7f95b3e52b', '龙旗', 'Dragon Flag', '龙旗', 'dragon flag', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '抓稳凳面，躯干保持整体稳定，先练屈膝版本。
稳定躯干和骨盆，按支撑形式握稳器械或双手支撑地面。
抬腿或屈膝靠近躯干，避免腰部代偿。
缓慢降低双腿，腰部无法稳定时缩小幅度。', '抬腿时注意骨盆控制，不靠前后摆荡。
先从屈膝版本建立控制。', '身体大幅摆动，或下降时腰部明显拱起。', 'wger / Dragon-flag', 'https://wger.de/api/v2/exerciseinfo/1409/', 'clafal', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('07d34d00-5ddb-545f-a394-18fdad62f18e', '前臂平板支撑', 'Plank', '前臂平板支撑', 'plank', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '建立手掌或前臂与双脚的稳定支撑。
腹部和臀部保持张力，让头、躯干与骨盆稳定对齐。
持续自然呼吸，姿势开始失稳时结束本次保持。', '手肘或手掌位于肩部附近，不必追求过长保持时间。', '塌腰、抬臀或憋气硬撑。', 'wger / Plank', 'https://wger.de/api/v2/exerciseinfo/458/', 'YYCfit / BFad07', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('98c30d6a-ecfc-5392-a254-f46e07356489', '高位平板支撑', 'High Plank', '高位平板支撑', 'high plank', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '建立手掌或前臂与双脚的稳定支撑。
腹部和臀部保持张力，让头、躯干与骨盆稳定对齐。
持续自然呼吸，姿势开始失稳时结束本次保持。', '手肘或手掌位于肩部附近，不必追求过长保持时间。', '塌腰、抬臀或憋气硬撑。', 'wger / High plank', 'https://wger.de/api/v2/exerciseinfo/1001/', 'Miroslav Mazel (imported from Feeel)', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ac423ad9-311c-5f4b-a8b5-32b595888fab', '侧平板支撑', 'Side Plank', '侧平板支撑', 'side plank', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '建立手掌或前臂与双脚的稳定支撑。
腹部和臀部保持张力，让头、躯干与骨盆稳定对齐。
持续自然呼吸，姿势开始失稳时结束本次保持。', '手肘或手掌位于肩部附近，不必追求过长保持时间。', '塌腰、抬臀或憋气硬撑。', 'wger / Side Plank', 'https://wger.de/api/v2/exerciseinfo/580/', 'http://www.bodybuilding.com/', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5348e3e1-1469-5bc7-a6bd-7f35e6f98550', '屈膝侧平板支撑', 'Knee Side Plank', '屈膝侧平板支撑', 'knee side plank', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '建立手掌或前臂与双脚的稳定支撑。
腹部和臀部保持张力，让头、躯干与骨盆稳定对齐。
持续自然呼吸，姿势开始失稳时结束本次保持。', '手肘或手掌位于肩部附近，不必追求过长保持时间。', '塌腰、抬臀或憋气硬撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('98b2d355-416d-50ba-afd8-b6af8205574a', '反向平板支撑', 'Reverse Plank', '反向平板支撑', 'reverse plank', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '建立手掌或前臂与双脚的稳定支撑。
腹部和臀部保持张力，让头、躯干与骨盆稳定对齐。
持续自然呼吸，姿势开始失稳时结束本次保持。', '手肘或手掌位于肩部附近，不必追求过长保持时间。', '塌腰、抬臀或憋气硬撑。', 'wger / Reverse Plank', 'https://wger.de/api/v2/exerciseinfo/500/', 'spacetowaste', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b5b1b4c3-94ca-5f40-a38e-21a6fe9c7cd3', '长杠杆平板支撑', 'Long Lever Plank', '长杠杆平板支撑', 'long lever plank', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '手臂适度前移，若腰部失控则缩短支撑距离。
建立手掌或前臂与双脚的稳定支撑。
腹部和臀部保持张力，让头、躯干与骨盆稳定对齐。
持续自然呼吸，姿势开始失稳时结束本次保持。', '手肘或手掌位于肩部附近，不必追求过长保持时间。', '塌腰、抬臀或憋气硬撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('13647798-9fe2-53aa-a630-fe82edec982f', '单腿平板支撑', 'Single Leg Plank', '单腿平板支撑', 'single leg plank', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
建立手掌或前臂与双脚的稳定支撑。
腹部和臀部保持张力，让头、躯干与骨盆稳定对齐。
持续自然呼吸，姿势开始失稳时结束本次保持。', '手肘或手掌位于肩部附近，不必追求过长保持时间。', '塌腰、抬臀或憋气硬撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3876c8aa-53e7-5118-a1da-e97e3049329a', '单臂平板支撑', 'Single Arm Plank', '单臂平板支撑', 'single arm plank', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
建立手掌或前臂与双脚的稳定支撑。
腹部和臀部保持张力，让头、躯干与骨盆稳定对齐。
持续自然呼吸，姿势开始失稳时结束本次保持。', '手肘或手掌位于肩部附近，不必追求过长保持时间。', '塌腰、抬臀或憋气硬撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('69c2f7f8-775d-5e23-ac37-44cf22bde9d1', '负重平板支撑', 'Weighted Plank', '负重平板支撑', 'weighted plank', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_DURATION', '建立手掌或前臂与双脚的稳定支撑。
腹部和臀部保持张力，让头、躯干与骨盆稳定对齐。
持续自然呼吸，姿势开始失稳时结束本次保持。', '手肘或手掌位于肩部附近，不必追求过长保持时间。', '塌腰、抬臀或憋气硬撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('fa1691e7-dd1c-5af7-ae5a-82e2f799b6de', '健身球平板支撑', 'Stability Ball Plank', '健身球平板支撑', 'stability ball plank', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '建立手掌或前臂与双脚的稳定支撑。
腹部和臀部保持张力，让头、躯干与骨盆稳定对齐。
持续自然呼吸，姿势开始失稳时结束本次保持。', '手肘或手掌位于肩部附近，不必追求过长保持时间。', '塌腰、抬臀或憋气硬撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ce950d53-bb2a-51d3-a6db-fad59740e002', '悬吊平板支撑', 'TRX Plank', '悬吊平板支撑', 'trx plank', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '建立手掌或前臂与双脚的稳定支撑。
腹部和臀部保持张力，让头、躯干与骨盆稳定对齐。
持续自然呼吸，姿势开始失稳时结束本次保持。', '手肘或手掌位于肩部附近，不必追求过长保持时间。', '塌腰、抬臀或憋气硬撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('70900491-912d-50fb-a8ca-01f533d1d75e', '熊式静态支撑', 'Bear Plank', '熊式静态支撑', 'bear plank', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '四点跪姿下把双膝轻抬离地面，背部保持水平。
建立手掌或前臂与双脚的稳定支撑。
腹部和臀部保持张力，让头、躯干与骨盆稳定对齐。
持续自然呼吸，姿势开始失稳时结束本次保持。', '手肘或手掌位于肩部附近，不必追求过长保持时间。', '塌腰、抬臀或憋气硬撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('24265e06-aeae-58ec-a1a4-d570f32d1b0c', '死虫式静态保持', 'Dead Bug Hold', '死虫式静态保持', 'dead bug hold', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '建立手掌或前臂与双脚的稳定支撑。
腹部和臀部保持张力，让头、躯干与骨盆稳定对齐。
持续自然呼吸，姿势开始失稳时结束本次保持。', '手肘或手掌位于肩部附近，不必追求过长保持时间。', '塌腰、抬臀或憋气硬撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9e03355a-0b7e-522f-a530-289cc9a06645', '空心支撑', 'Hollow Hold', '空心支撑', 'hollow hold', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '腰部轻贴地面，双腿和手臂伸展程度以能稳定腰部为准。
建立手掌或前臂与双脚的稳定支撑。
腹部和臀部保持张力，让头、躯干与骨盆稳定对齐。
持续自然呼吸，姿势开始失稳时结束本次保持。', '手肘或手掌位于肩部附近，不必追求过长保持时间。', '塌腰、抬臀或憋气硬撑。', 'wger / Hollow Hold', 'https://wger.de/api/v2/exerciseinfo/297/', 'Behrooz', 'CC0', 'https://creativecommons.org/publicdomain/zero/1.0/', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ad552b6c-d127-5ae5-ae83-744f5b15f6c0', 'L字支撑', 'L Sit', 'l字支撑', 'l sit', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '建立手掌或前臂与双脚的稳定支撑。
腹部和臀部保持张力，让头、躯干与骨盆稳定对齐。
持续自然呼吸，姿势开始失稳时结束本次保持。', '手肘或手掌位于肩部附近，不必追求过长保持时间。', '塌腰、抬臀或憋气硬撑。', 'wger / L Hold', 'https://wger.de/api/v2/exerciseinfo/382/', 'bizyguy', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3a89be32-0995-52f1-a97e-1d82eb3ebd9a', '悬垂静态提膝', 'Hanging Knee Hold', '悬垂静态提膝', 'hanging knee hold', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '握稳固定单杠，先建立肩部控制。
在指定位置保持稳定：提膝时屈膝抬向身体，引体保持时屈肘拉近横杆，悬垂时双臂自然伸展。
持续呼吸，不摆动身体，结束时控制落地。', '手肘或手掌位于肩部附近，不必追求过长保持时间。', '塌腰、抬臀或憋气硬撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('718880ff-190e-5bf1-a5c9-d84ea1fb1672', '反握引体静态保持', 'Chin-up Isometric Hold', '反握引体静态保持', 'chin-up isometric hold', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '握稳固定单杠，先建立肩部控制。
在指定位置保持稳定：提膝时屈膝抬向身体，引体保持时屈肘拉近横杆，悬垂时双臂自然伸展。
持续呼吸，不摆动身体，结束时控制落地。', '手肘或手掌位于肩部附近，不必追求过长保持时间。', '塌腰、抬臀或憋气硬撑。', 'wger / Chin-up Isometric Hold', 'https://wger.de/api/v2/exerciseinfo/1282/', 'clafal', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('94b76c92-162a-5df5-a53f-fe4aef565a11', '单杠悬垂', 'Deadhang', '单杠悬垂', 'deadhang', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '肩部按舒适程度保持主动控制，不突然放松坠落。
握稳固定单杠，先建立肩部控制。
在指定位置保持稳定：提膝时屈膝抬向身体，引体保持时屈肘拉近横杆，悬垂时双臂自然伸展。
持续呼吸，不摆动身体，结束时控制落地。', '手肘或手掌位于肩部附近，不必追求过长保持时间。', '塌腰、抬臀或憋气硬撑。', 'wger / Deadhang', 'https://wger.de/api/v2/exerciseinfo/182/', '2dPREtEZP221u68Akf0JImv5L48', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('dd0bdb5a-9629-577a-ac6c-324e9649d79c', '死虫式', 'Deadbug', '死虫式', 'deadbug', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '仰卧抬起手脚，交替伸展对侧手臂和腿，腰部保持稳定。
先建立稳定躯干和支撑。
在保持骨盆位置的同时，缓慢移动指定手脚。
回到起点后换侧或重复，保持动作与呼吸协调。', '动作幅度与速度服从躯干稳定，不靠快速摆动完成。', '移动四肢时塌腰、扭动骨盆或丢失支撑。', 'wger / Deadbug', 'https://wger.de/api/v2/exerciseinfo/178/', 'Metin', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ee69ccbd-3efa-5f46-a29a-67f5d7118065', '鸟狗式', 'Quadriped Arm and Leg Raise', '鸟狗式', 'quadriped arm and leg raise', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '四点跪姿，伸出对侧手臂和腿，避免骨盆向一侧翻转。
先建立稳定躯干和支撑。
在保持骨盆位置的同时，缓慢移动指定手脚。
回到起点后换侧或重复，保持动作与呼吸协调。', '动作幅度与速度服从躯干稳定，不靠快速摆动完成。', '移动四肢时塌腰、扭动骨盆或丢失支撑。', 'wger / Quadriped Arm and Leg Raise', 'https://wger.de/api/v2/exerciseinfo/957/', 'utkb', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('16bfdf38-a80a-5104-a799-e2119f8e2744', '平板支撑触肩', 'Plank Shoulder Taps', '平板支撑触肩', 'plank shoulder taps', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '先建立稳定躯干和支撑。
在保持骨盆位置的同时，缓慢移动指定手脚。
回到起点后换侧或重复，保持动作与呼吸协调。', '动作幅度与速度服从躯干稳定，不靠快速摆动完成。', '移动四肢时塌腰、扭动骨盆或丢失支撑。', 'wger / Plank Shoulder Taps', 'https://wger.de/api/v2/exerciseinfo/1091/', 'clafal', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2ffc8c05-68aa-5ebb-a194-34b42427e9be', '平板支撑抬腿', 'Plank with Alternating Leg Lift', '平板支撑抬腿', 'plank with alternating leg lift', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '先建立稳定躯干和支撑。
在保持骨盆位置的同时，缓慢移动指定手脚。
回到起点后换侧或重复，保持动作与呼吸协调。', '动作幅度与速度服从躯干稳定，不靠快速摆动完成。', '移动四肢时塌腰、扭动骨盆或丢失支撑。', 'wger / Plank with Alternating Leg Lift', 'https://wger.de/api/v2/exerciseinfo/1410/', 'hpmbala@gmail.com', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9aa92d0a-292a-5b33-a439-bf127ded8abd', '平板支撑交替伸手', 'Plank Reach', '平板支撑交替伸手', 'plank reach', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '先建立稳定躯干和支撑。
在保持骨盆位置的同时，缓慢移动指定手脚。
回到起点后换侧或重复，保持动作与呼吸协调。', '动作幅度与速度服从躯干稳定，不靠快速摆动完成。', '移动四肢时塌腰、扭动骨盆或丢失支撑。', 'wger / Plank Reach', 'https://wger.de/api/v2/exerciseinfo/1766/', 'wger contributors', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('071186a0-0e7e-589d-a128-d6922f7757c1', '平板上下撑', 'Up Down Plank', '平板上下撑', 'up down plank', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '先建立稳定躯干和支撑。
在保持骨盆位置的同时，缓慢移动指定手脚。
回到起点后换侧或重复，保持动作与呼吸协调。', '动作幅度与速度服从躯干稳定，不靠快速摆动完成。', '移动四肢时塌腰、扭动骨盆或丢失支撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5a5ddbc7-f78d-5bd1-ac3c-a6c2fce3224b', '侧平板髋部抬落', 'Side Plank Hip Lift', '侧平板髋部抬落', 'side plank hip lift', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '先建立稳定躯干和支撑。
在保持骨盆位置的同时，缓慢移动指定手脚。
回到起点后换侧或重复，保持动作与呼吸协调。', '动作幅度与速度服从躯干稳定，不靠快速摆动完成。', '移动四肢时塌腰、扭动骨盆或丢失支撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('26ca73e3-83a0-5ad9-ab28-199e1ac76c8d', '侧平板穿针', 'Side Plank Reach Through', '侧平板穿针', 'side plank reach through', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '先建立稳定躯干和支撑。
在保持骨盆位置的同时，缓慢移动指定手脚。
回到起点后换侧或重复，保持动作与呼吸协调。', '动作幅度与速度服从躯干稳定，不靠快速摆动完成。', '移动四肢时塌腰、扭动骨盆或丢失支撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8ed8d3b1-606e-5947-a752-fe4e9fff205f', '平板开合跳', 'Plank Jack', '平板开合跳', 'plank jack', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '先建立稳定躯干和支撑。
在保持骨盆位置的同时，缓慢移动指定手脚。
回到起点后换侧或重复，保持动作与呼吸协调。', '动作幅度与速度服从躯干稳定，不靠快速摆动完成。', '移动四肢时塌腰、扭动骨盆或丢失支撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c7e406ca-ed0c-5a94-a945-4774974f4640', '熊式爬行', 'Bear Crawl', '熊式爬行', 'bear crawl', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '先建立稳定躯干和支撑。
在保持骨盆位置的同时，缓慢移动指定手脚。
回到起点后换侧或重复，保持动作与呼吸协调。', '动作幅度与速度服从躯干稳定，不靠快速摆动完成。', '移动四肢时塌腰、扭动骨盆或丢失支撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8a993112-381a-5506-ac16-f788c09c278b', '螃蟹爬行', 'Crab Walk', '螃蟹爬行', 'crab walk', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '先建立稳定躯干和支撑。
在保持骨盆位置的同时，缓慢移动指定手脚。
回到起点后换侧或重复，保持动作与呼吸协调。', '动作幅度与速度服从躯干稳定，不靠快速摆动完成。', '移动四肢时塌腰、扭动骨盆或丢失支撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('10960fa9-a9e3-55a6-a34b-54ee475797d8', '健身球搅拌', 'Stir The Pot', '健身球搅拌', 'stir the pot', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '前臂支撑球面，做小幅圆周运动，骨盆保持稳定。
先建立稳定躯干和支撑。
在保持骨盆位置的同时，缓慢移动指定手脚。
回到起点后换侧或重复，保持动作与呼吸协调。', '动作幅度与速度服从躯干稳定，不靠快速摆动完成。', '移动四肢时塌腰、扭动骨盆或丢失支撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('544dd2a5-0c21-5c50-ac7d-78a230d7cfa5', '健腹轮跪姿前推', 'Kneeling Ab Wheel Rollout', '健腹轮跪姿前推', 'kneeling ab wheel rollout', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '缓慢向前滚动，能保持腰部稳定时才继续伸展。
先建立稳定躯干和支撑。
在保持骨盆位置的同时，缓慢移动指定手脚。
回到起点后换侧或重复，保持动作与呼吸协调。', '动作幅度与速度服从躯干稳定，不靠快速摆动完成。', '移动四肢时塌腰、扭动骨盆或丢失支撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1a302372-8b8c-5b66-a399-d00c8e9f946b', '杠铃跪姿前推', 'Barbell Ab Rollout', '杠铃跪姿前推', 'barbell ab rollout', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定躯干和支撑。
在保持骨盆位置的同时，缓慢移动指定手脚。
回到起点后换侧或重复，保持动作与呼吸协调。', '动作幅度与速度服从躯干稳定，不靠快速摆动完成。', '移动四肢时塌腰、扭动骨盆或丢失支撑。', 'wger / Barbell Ab Rollout', 'https://wger.de/api/v2/exerciseinfo/41/', 'sevae', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c29e7c0f-3187-5564-ab7f-abdf22712c32', '悬吊前推', 'TRX Roll Out', '悬吊前推', 'trx roll out', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '先建立稳定躯干和支撑。
在保持骨盆位置的同时，缓慢移动指定手脚。
回到起点后换侧或重复，保持动作与呼吸协调。', '动作幅度与速度服从躯干稳定，不靠快速摆动完成。', '移动四肢时塌腰、扭动骨盆或丢失支撑。', 'wger / TRX roll out', 'https://wger.de/api/v2/exerciseinfo/1246/', 'cynomops', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('81530505-9918-51f8-a319-8e8c79b9238f', '健身球前推', 'Stability Ball Rollout', '健身球前推', 'stability ball rollout', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '先建立稳定躯干和支撑。
在保持骨盆位置的同时，缓慢移动指定手脚。
回到起点后换侧或重复，保持动作与呼吸协调。', '动作幅度与速度服从躯干稳定，不靠快速摆动完成。', '移动四肢时塌腰、扭动骨盆或丢失支撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('f7f44be5-18a6-5a61-a204-bc04c2b41250', '站姿健腹轮前推', 'Standing Ab Wheel Rollout', '站姿健腹轮前推', 'standing ab wheel rollout', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '先建立稳定躯干和支撑。
在保持骨盆位置的同时，缓慢移动指定手脚。
回到起点后换侧或重复，保持动作与呼吸协调。', '动作幅度与速度服从躯干稳定，不靠快速摆动完成。', '移动四肢时塌腰、扭动骨盆或丢失支撑。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6d5d11e6-14a8-59fd-a4c8-6beb20715830', '高位绳索伐木', 'Cable Woodchoppers', '高位绳索伐木', 'cable woodchoppers', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
建立稳定站姿或坐姿，双手握稳把手或负重。
用躯干主动旋转带动双手移动，骨盆按动作需要自然配合。
控制回程，不让阻力突然带走身体。', '不在负重下强求腰部大幅扭转，优先保持脊柱可控。', '只甩手臂，或用惯性让躯干快速扭摆。', 'wger / Cable Woodchoppers', 'https://wger.de/api/v2/exerciseinfo/145/', 'robhoyt', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('cd692590-b67f-5f04-a568-fb8430c866b5', '低位绳索伐木', 'Reverse Wood Chops', '低位绳索伐木', 'reverse wood chops', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
建立稳定站姿或坐姿，双手握稳把手或负重。
用躯干主动旋转带动双手移动，骨盆按动作需要自然配合。
控制回程，不让阻力突然带走身体。', '不在负重下强求腰部大幅扭转，优先保持脊柱可控。', '只甩手臂，或用惯性让躯干快速扭摆。', 'wger / Reverse Wood Chops', 'https://wger.de/api/v2/exerciseinfo/1433/', 'M9', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('55495a51-916d-5d19-a180-d885d9a807fd', '水平绳索转体', 'Trunk Rotation With Cable', '水平绳索转体', 'trunk rotation with cable', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
建立稳定站姿或坐姿，双手握稳把手或负重。
用躯干主动旋转带动双手移动，骨盆按动作需要自然配合。
控制回程，不让阻力突然带走身体。', '不在负重下强求腰部大幅扭转，优先保持脊柱可控。', '只甩手臂，或用惯性让躯干快速扭摆。', 'wger / Trunk Rotation With Cable', 'https://wger.de/api/v2/exerciseinfo/672/', 'Robertcoop', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('60793ab1-e7bd-59a1-a707-a7368ead7a38', '半跪姿绳索伐木', 'Half Kneeling Cable Chop', '半跪姿绳索伐木', 'half kneeling cable chop', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
建立稳定站姿或坐姿，双手握稳把手或负重。
用躯干主动旋转带动双手移动，骨盆按动作需要自然配合。
控制回程，不让阻力突然带走身体。', '不在负重下强求腰部大幅扭转，优先保持脊柱可控。', '只甩手臂，或用惯性让躯干快速扭摆。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8415f6ff-c37b-58fe-a918-7733fcb4581e', '跪姿绳索上举转体', 'Kneeling Cable Lift', '跪姿绳索上举转体', 'kneeling cable lift', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
建立稳定站姿或坐姿，双手握稳把手或负重。
用躯干主动旋转带动双手移动，骨盆按动作需要自然配合。
控制回程，不让阻力突然带走身体。', '不在负重下强求腰部大幅扭转，优先保持脊柱可控。', '只甩手臂，或用惯性让躯干快速扭摆。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('835baaf5-fc9b-512e-aeca-f29d753a8aee', '俄罗斯转体', 'Russian Twist', '俄罗斯转体', 'russian twist', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'BODYWEIGHT_REPS', '建立稳定站姿或坐姿，双手握稳把手或负重。
用躯干主动旋转带动双手移动，骨盆按动作需要自然配合。
控制回程，不让阻力突然带走身体。', '不在负重下强求腰部大幅扭转，优先保持脊柱可控。', '只甩手臂，或用惯性让躯干快速扭摆。', 'wger / Russian Twist', 'https://wger.de/api/v2/exerciseinfo/1193/', 'lion', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('242f8324-cbbe-5fff-ac72-54345091ac58', '药球俄罗斯转体', 'Medicine Ball Twist', '药球俄罗斯转体', 'medicine ball twist', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '建立稳定站姿或坐姿，双手握稳把手或负重。
用躯干主动旋转带动双手移动，骨盆按动作需要自然配合。
控制回程，不让阻力突然带走身体。', '不在负重下强求腰部大幅扭转，优先保持脊柱可控。', '只甩手臂，或用惯性让躯干快速扭摆。', 'wger / Medicine ball twist', 'https://wger.de/api/v2/exerciseinfo/1089/', 'clafal', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('28ca86a2-768c-5c9c-aa2d-68e83303d6ab', '器械转体', 'Rotary Torso Machine', '器械转体', 'rotary torso machine', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
建立稳定站姿或坐姿，双手握稳把手或负重。
用躯干主动旋转带动双手移动，骨盆按动作需要自然配合。
控制回程，不让阻力突然带走身体。', '不在负重下强求腰部大幅扭转，优先保持脊柱可控。', '只甩手臂，或用惯性让躯干快速扭摆。', 'wger / Rotary Torso Machine', 'https://wger.de/api/v2/exerciseinfo/1374/', '6LXBO', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2dce6520-9893-5f9e-a683-32bd766e02a1', '地雷架转体', 'Landmine Rotation', '地雷架转体', 'landmine rotation', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '建立稳定站姿或坐姿，双手握稳把手或负重。
用躯干主动旋转带动双手移动，骨盆按动作需要自然配合。
控制回程，不让阻力突然带走身体。', '不在负重下强求腰部大幅扭转，优先保持脊柱可控。', '只甩手臂，或用惯性让躯干快速扭摆。', 'wger / Landmine Rotation', 'https://wger.de/api/v2/exerciseinfo/1779/', 'aboksz', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('54709df9-2710-5cb4-a12e-beddef623998', '哑铃侧屈', 'Side Dumbbell Trunk Flexion', '哑铃侧屈', 'side dumbbell trunk flexion', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '保持骨盆稳定，躯干侧屈后回正，不前后摆动。
站稳并保持骨盆稳定，握住身体侧面的负重。
躯干在可控制范围内向一侧弯曲，避免前后旋转。
主动回到直立位置，两侧分别完成。', '不在负重下强求腰部大幅扭转，优先保持脊柱可控。', '只甩手臂，或用惯性让躯干快速扭摆。', 'wger / Side Dumbbell Trunk Flexion', 'https://wger.de/api/v2/exerciseinfo/577/', 'GiglioRosso', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c9b1319a-7431-5def-afd4-3f0ff324cf3f', '器械侧屈', 'Side Bends on Machine', '器械侧屈', 'side bends on machine', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
站稳并保持骨盆稳定，握住身体侧面的负重。
躯干在可控制范围内向一侧弯曲，避免前后旋转。
主动回到直立位置，两侧分别完成。', '不在负重下强求腰部大幅扭转，优先保持脊柱可控。', '只甩手臂，或用惯性让躯干快速扭摆。', 'wger / Side Bends on Machine', 'https://wger.de/api/v2/exerciseinfo/556/', 'klabautermann, wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('f26310de-c7ad-5ccf-aa8c-64f73f56f26f', '绳索侧屈', 'Cable Side Bend', '绳索侧屈', 'cable side bend', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
站稳并保持骨盆稳定，握住身体侧面的负重。
躯干在可控制范围内向一侧弯曲，避免前后旋转。
主动回到直立位置，两侧分别完成。', '不在负重下强求腰部大幅扭转，优先保持脊柱可控。', '只甩手臂，或用惯性让躯干快速扭摆。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c8f5fa5f-1338-5e05-adfe-4cff7bef24df', '站姿帕洛夫推', 'Pallof Press', '站姿帕洛夫推', 'pallof press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
侧对阻力方向站立或跪立，将把手置于胸前。
保持骨盆和胸廓朝前，双手向前推出。
抵抗阻力带来的旋转，停顿后把手收回胸前。', '先用小阻力确认能够维持身体朝向，左右侧都练习。', '推出时跟随滑轮旋转，或用后仰代偿。', 'wger / Pallof Press', 'https://wger.de/api/v2/exerciseinfo/1194/', 'prevail90', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('cd826f09-ffea-56a7-ad51-dca9eeaaebec', '半跪姿帕洛夫推', 'Half Kneeling Pallof Press', '半跪姿帕洛夫推', 'half kneeling pallof press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
侧对阻力方向站立或跪立，将把手置于胸前。
保持骨盆和胸廓朝前，双手向前推出。
抵抗阻力带来的旋转，停顿后把手收回胸前。', '先用小阻力确认能够维持身体朝向，左右侧都练习。', '推出时跟随滑轮旋转，或用后仰代偿。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('0e5c19a4-f8bc-54bc-aa44-00d679e290df', '高跪姿帕洛夫推', 'Tall Kneeling Pallof Press', '高跪姿帕洛夫推', 'tall kneeling pallof press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
侧对阻力方向站立或跪立，将把手置于胸前。
保持骨盆和胸廓朝前，双手向前推出。
抵抗阻力带来的旋转，停顿后把手收回胸前。', '先用小阻力确认能够维持身体朝向，左右侧都练习。', '推出时跟随滑轮旋转，或用后仰代偿。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('f2181b21-f069-5f13-a036-18c3f233b57c', '弹力带帕洛夫推', 'Band Pallof Press', '弹力带帕洛夫推', 'band pallof press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
侧对阻力方向站立或跪立，将把手置于胸前。
保持骨盆和胸廓朝前，双手向前推出。
抵抗阻力带来的旋转，停顿后把手收回胸前。', '先用小阻力确认能够维持身体朝向，左右侧都练习。', '推出时跟随滑轮旋转，或用后仰代偿。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9d59563c-7f9f-5cd0-a95d-bc05e1b59293', '帕洛夫过顶推举', 'Pallof Overhead Press', '帕洛夫过顶推举', 'pallof overhead press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
侧对阻力方向站立或跪立，将把手置于胸前。
保持骨盆和胸廓朝前，双手向前推出。
抵抗阻力带来的旋转，停顿后把手收回胸前。', '先用小阻力确认能够维持身体朝向，左右侧都练习。', '推出时跟随滑轮旋转，或用后仰代偿。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c8360f16-4ce1-5b10-af85-7a715ac8ee72', '哑铃农夫行走', 'Dumbbell Farmer''s Carry', '哑铃农夫行走', 'dumbbell farmer''s carry', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_DURATION', '安全提起负重，站稳后建立肩部与躯干张力。
用稳定小步行走，保持骨盆水平和自然呼吸。
到达终点后先站稳，再控制放下负重。', '转弯时降低速度；负重以能维持姿势和稳定握持为准。', '身体侧倒、耸肩或为追求速度跑动。', 'wger / Dumbbell farmer''s carry', 'https://wger.de/api/v2/exerciseinfo/1116/', 'philip', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('60aae0ac-53f1-509e-ab97-61abb8187aa3', '壶铃农夫行走', 'Kettlebell Farmers Carry', '壶铃农夫行走', 'kettlebell farmers carry', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_DURATION', '安全提起负重，站稳后建立肩部与躯干张力。
用稳定小步行走，保持骨盆水平和自然呼吸。
到达终点后先站稳，再控制放下负重。', '转弯时降低速度；负重以能维持姿势和稳定握持为准。', '身体侧倒、耸肩或为追求速度跑动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('fc033587-224d-5035-ae93-894e50ee93ce', '六角杠农夫行走', 'Trap Bar Farmers Carry', '六角杠农夫行走', 'trap bar farmers carry', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_DURATION', '安全提起负重，站稳后建立肩部与躯干张力。
用稳定小步行走，保持骨盆水平和自然呼吸。
到达终点后先站稳，再控制放下负重。', '转弯时降低速度；负重以能维持姿势和稳定握持为准。', '身体侧倒、耸肩或为追求速度跑动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('14bcd783-5c61-5103-a4a3-a72a513909c0', '单侧手提行走', 'Suitcase Carry', '单侧手提行走', 'suitcase carry', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_DURATION', '安全提起负重，站稳后建立肩部与躯干张力。
用稳定小步行走，保持骨盆水平和自然呼吸。
到达终点后先站稳，再控制放下负重。', '转弯时降低速度；负重以能维持姿势和稳定握持为准。', '身体侧倒、耸肩或为追求速度跑动。', 'wger / Suitcase Carry', 'https://wger.de/api/v2/exerciseinfo/1776/', 'aboksz', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6934eefc-a635-51cf-ace9-0764e9f76497', '壶铃前架行走', 'Kettlebell Front Rack Carry', '壶铃前架行走', 'kettlebell front rack carry', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_DURATION', '安全提起负重，站稳后建立肩部与躯干张力。
用稳定小步行走，保持骨盆水平和自然呼吸。
到达终点后先站稳，再控制放下负重。', '转弯时降低速度；负重以能维持姿势和稳定握持为准。', '身体侧倒、耸肩或为追求速度跑动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6ab84cdb-6dc8-515b-abb6-57d0413acd10', '双壶铃前架行走', 'Double Kettlebell Front Rack Carry', '双壶铃前架行走', 'double kettlebell front rack carry', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_DURATION', '安全提起负重，站稳后建立肩部与躯干张力。
用稳定小步行走，保持骨盆水平和自然呼吸。
到达终点后先站稳，再控制放下负重。', '转弯时降低速度；负重以能维持姿势和稳定握持为准。', '身体侧倒、耸肩或为追求速度跑动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8e783eb5-bbc3-55d8-aeae-6e97c1b02452', '单臂过顶行走', 'Single Arm Overhead Carry', '单臂过顶行走', 'single arm overhead carry', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_DURATION', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
安全提起负重，站稳后建立肩部与躯干张力。
用稳定小步行走，保持骨盆水平和自然呼吸。
到达终点后先站稳，再控制放下负重。', '转弯时降低速度；负重以能维持姿势和稳定握持为准。', '身体侧倒、耸肩或为追求速度跑动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('f7079e8a-6fc4-5602-ae2e-01cb3d447edc', '双臂过顶行走', 'Double Overhead Carry', '双臂过顶行走', 'double overhead carry', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_DURATION', '安全提起负重，站稳后建立肩部与躯干张力。
用稳定小步行走，保持骨盆水平和自然呼吸。
到达终点后先站稳，再控制放下负重。', '转弯时降低速度；负重以能维持姿势和稳定握持为准。', '身体侧倒、耸肩或为追求速度跑动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('25e7702b-94fa-58d0-ab7d-ee2aa4f45525', '壶铃底朝上行走', 'Bottoms Up Kettlebell Carry', '壶铃底朝上行走', 'bottoms up kettlebell carry', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_DURATION', '安全提起负重，站稳后建立肩部与躯干张力。
用稳定小步行走，保持骨盆水平和自然呼吸。
到达终点后先站稳，再控制放下负重。', '转弯时降低速度；负重以能维持姿势和稳定握持为准。', '身体侧倒、耸肩或为追求速度跑动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2a0965f3-3f6f-573d-a170-0032ba7f8f4c', '原地农夫保持', 'Farmers Hold', '原地农夫保持', 'farmers hold', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_DURATION', '站立保持，不需要迈步。
安全提起并握住负重，稳定站立。
保持躯干和肩部稳定，自然呼吸；握持开始松脱前结束。
控制放下负重，避免砸到双脚。', '转弯时降低速度；负重以能维持姿势和稳定握持为准。', '身体侧倒、耸肩或为追求速度跑动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('74e6cbaf-5c67-5676-abbe-6505d8a6e15b', '杠铃片捏握保持', 'Plate Pinch Hold', '杠铃片捏握保持', 'plate pinch hold', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_DURATION', '拇指和手指夹稳杠铃片，放在脚部不会被砸到的位置。
安全提起并握住负重，稳定站立。
保持躯干和肩部稳定，自然呼吸；握持开始松脱前结束。
控制放下负重，避免砸到双脚。', '转弯时降低速度；负重以能维持姿势和稳定握持为准。', '身体侧倒、耸肩或为追求速度跑动。', 'wger / Plate Pinch Hold', 'https://wger.de/api/v2/exerciseinfo/1430/', 'hpmbala@gmail.com', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3905acc3-667c-579f-a796-d7e3ad1f5a32', '毛巾悬垂保持', 'Towel Hang', '毛巾悬垂保持', 'towel hang', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_DURATION', '把结实毛巾可靠搭在固定单杠上，双手握稳两端。
建立肩部主动支撑后离地保持，自然呼吸。
握力或肩部控制下降时，先稳妥落脚再松手。', '转弯时降低速度；负重以能维持姿势和稳定握持为准。', '身体侧倒、耸肩或为追求速度跑动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c6729e97-3c4a-54a5-a310-532fe2723524', '双手壶铃摆荡', '2 Handed Kettlebell Swing', '双手壶铃摆荡', '2 handed kettlebell swing', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '以髋部折叠和伸展驱动壶铃，不把摆荡做成前平举。
先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', 'wger / 2 Handed Kettlebell Swing', 'https://wger.de/api/v2/exerciseinfo/9/', 'deusinvictus', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1fc5bd9c-6875-5f1c-a964-f025b1f89449', '单手壶铃摆荡', 'Single Arm Kettlebell Swing', '单手壶铃摆荡', 'single arm kettlebell swing', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('777caaf9-aee0-5216-a65f-4893ed852041', '交替换手壶铃摆荡', 'Alternating Kettlebell Swing', '交替换手壶铃摆荡', 'alternating kettlebell swing', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2f613711-e85e-5ad9-a032-b27df9c3f8b5', '壶铃高翻', 'Kettlebell Clean', '壶铃高翻', 'kettlebell clean', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '壶铃贴近身体绕到前臂外侧，避免撞击手腕。
先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('eae8b942-65fc-5e6f-a9d6-4c529be83978', '双壶铃高翻', 'Double Kettlebell Clean', '双壶铃高翻', 'double kettlebell clean', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d7c83bdd-3ebb-5c55-a728-48198da9b22a', '壶铃抓举', 'Kettlebell Snatch', '壶铃抓举', 'kettlebell snatch', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '在壶铃接近顶端时平稳穿手，避免砸向前臂。
先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d21e252c-b19f-5835-a165-74613877b62e', '壶铃高翻推举', 'Kettlebell Clean And Press', '壶铃高翻推举', 'kettlebell clean and press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('50737362-d65a-59c9-a34f-accbd4119608', '双壶铃高翻推举', 'Double Kettlebell Clean and Press', '双壶铃高翻推举', 'double kettlebell clean and press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', 'wger / Double Kettlebell Clean and Press', 'https://wger.de/api/v2/exerciseinfo/1360/', 'm4k3r', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('21919aae-67b5-58ba-a118-92621c48191c', '杠铃高翻', 'Power Clean', '杠铃高翻', 'power clean', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', 'wger / Power Clean', 'https://wger.de/api/v2/exerciseinfo/683/', 'wger.de, sistab2', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ea04ec21-45d2-5735-a34b-c6bc5e60fe11', '悬垂高翻', 'Hang Power Clean', '悬垂高翻', 'hang power clean', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2b2e84fb-99ae-5869-a130-9402f4b11dad', '哑铃高翻', 'Dumbbell Clean', '哑铃高翻', 'dumbbell clean', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e959902c-6f7b-5e46-a4a6-11400c99f349', '哑铃悬垂高翻', 'Dumbbell Hang Power Cleans', '哑铃悬垂高翻', 'dumbbell hang power cleans', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', 'wger / Dumbbell Hang Power Cleans', 'https://wger.de/api/v2/exerciseinfo/1087/', 'philip', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5afe7556-d1b0-5d1d-a098-9e058c707f40', '杠铃抓举', 'Snatch', '杠铃抓举', 'snatch', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', 'wger / Snatch', 'https://wger.de/api/v2/exerciseinfo/599/', 'Mens Fitness', 'CC0', 'https://creativecommons.org/publicdomain/zero/1.0/', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d9ba2832-ea3c-5bea-a6aa-9c872e9149a0', '悬垂抓举', 'Hang Snatch', '悬垂抓举', 'hang snatch', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('14e74a38-ed79-5966-a4fb-c91b3290f2bc', '单臂哑铃抓举', 'Single Arm Dumbbell Snatch', '单臂哑铃抓举', 'single arm dumbbell snatch', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('452d3e6a-3ebf-502b-a2b2-c53b284d1471', '杠铃借力推举', 'Push Press', '杠铃借力推举', 'push press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', 'wger / Push Press', 'https://wger.de/api/v2/exerciseinfo/478/', 'sistab2', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d04b05ef-41da-5431-a3c1-2145ae61c69e', '哑铃借力推举', 'Dumbbell Push Press', '哑铃借力推举', 'dumbbell push press', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('fc655fac-e4a3-5d8f-a5d5-83e7ceb7892f', '杠铃挺举', 'Clean And Jerk', '杠铃挺举', 'clean and jerk', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', 'wger / Clean and Jerk OL', 'https://wger.de/api/v2/exerciseinfo/1446/', 'M9', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('359f8f7d-c750-5a4f-a162-82e6ed207b5a', '杠铃箭步挺', 'Split Jerk', '杠铃箭步挺', 'split jerk', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('42489e64-b76e-548b-a386-a86228309a70', '杠铃深蹲推举', 'Thruster', '杠铃深蹲推举', 'thruster', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', 'wger / Thruster', 'https://wger.de/api/v2/exerciseinfo/650/', 'BeLikeWater', 'CC0', 'https://creativecommons.org/publicdomain/zero/1.0/', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('76af2a4d-c412-5133-a4f3-b82039d13e44', '哑铃深蹲推举', 'Dumbbell Thruster', '哑铃深蹲推举', 'dumbbell thruster', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', 'wger / Dumbbell Thruster', 'https://wger.de/api/v2/exerciseinfo/1684/', 'meldun', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('cf3f79fc-c6a9-5721-a3c6-915486d22b9c', '杠铃高拉', 'High Pull', '杠铃高拉', 'high pull', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', 'wger / High Pull', 'https://wger.de/api/v2/exerciseinfo/289/', 'Mahoney', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('aaa21b20-7783-59c5-abcc-c40407685765', '药球砸地', 'Medicine Ball Slam', '药球砸地', 'medicine ball slam', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '屈髋屈膝配合向下砸球，先确认球体不会强烈反弹。
先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('afda4d97-4a41-54d6-a0c6-70f6800dd174', '药球侧向抛墙', 'Rotational Medicine Ball Wall Throw', '药球侧向抛墙', 'rotational medicine ball wall throw', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e0c9b0bb-7301-5d8c-a922-d589cbc74c94', '药球蹲起抛墙', 'Wall Balls', '药球蹲起抛墙', 'wall balls', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', 'wger / Wall balls', 'https://wger.de/api/v2/exerciseinfo/1100/', 'philip', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('7d823c3d-81ed-5e6d-ad18-7e1ba7cb16ca', '药球胸前抛掷', 'Medicine Ball Chest Pass', '药球胸前抛掷', 'medicine ball chest pass', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('db5b9eb1-0761-5952-ac39-670ec026f498', '战绳交替波浪', 'Battle Rope Alternating Waves', '战绳交替波浪', 'battle rope alternating waves', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '握住已固定战绳的两端，双脚站稳并轻屈髋膝。
交替波浪时双臂交替上下摆动，双臂波浪与砸绳时两臂协调同向发力。
保持躯干稳定，逐渐减速后放下绳端。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('40323360-50e3-5de7-abcb-9cc7e36320ba', '战绳双臂波浪', 'Battle Rope Double Waves', '战绳双臂波浪', 'battle rope double waves', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '握住已固定战绳的两端，双脚站稳并轻屈髋膝。
交替波浪时双臂交替上下摆动，双臂波浪与砸绳时两臂协调同向发力。
保持躯干稳定，逐渐减速后放下绳端。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('38cce7fb-5738-5fd2-a008-98551a7e53b6', '战绳双臂砸绳', 'Battle Rope Slams', '战绳双臂砸绳', 'battle rope slams', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'DURATION', '握住已固定战绳的两端，双脚站稳并轻屈髋膝。
交替波浪时双臂交替上下摆动，双臂波浪与砸绳时两臂协调同向发力。
保持躯干稳定，逐渐减速后放下绳端。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2a5ae9c5-4a04-5452-a257-4fe56adf6033', '雪橇推', 'Sled Push', '雪橇推', 'sled push', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', 'wger / Sled Push', 'https://wger.de/api/v2/exerciseinfo/1523/', 'flanny', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('572e6d58-cc99-59de-a0de-ee21d19071e4', '雪橇后退拉', 'Backward Sled Drag', '雪橇后退拉', 'backward sled drag', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。
先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。
通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。
稳定接住或控制器械回位，再开始下一次。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a723598f-3b99-5314-a36b-3d1f51ef4afe', '土耳其起立', 'Turkish Get-Up', '土耳其起立', 'turkish get-up', 'SYSTEM', 'ACTIVE', 'STRENGTH', 'WEIGHT_REPS', '从仰卧开始依次支肘、支手、穿腿、半跪、站立，回程按相反顺序，不跳过稳定步骤。
仰卧并稳定单臂举起壶铃，同侧屈膝，另一侧手臂支撑。
依次支肘、支手、抬髋穿腿、半跪、站立，每一步都先保持平衡。
按相反顺序缓慢回到地面，眼睛与注意力持续跟随负重，另一侧重复。', '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。
头顶承重前确认肩部活动范围与支撑能力。', '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', 'wger / Turkish Get-Up', 'https://wger.de/api/v2/exerciseinfo/675/', 'dookie1481', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('cef711f8-21b5-5352-ae76-d02a99829da4', '跑步机步行', 'Treadmill Walking', '跑步机步行', 'treadmill walking', 'SYSTEM', 'ACTIVE', 'CARDIO', 'DISTANCE_DURATION', '调整器械并确认停止装置，先低强度开始。
维持稳定节奏与自然呼吸，根据自身能力逐步调整速度或阻力。
结束前降低强度，器械停止后再离开。', '保持可控制的节奏，不以扶住器械悬空身体的方式追求显示数值。', '未适应就突然提高强度，或器械仍在运动时跳下。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('57925ad0-27af-5c52-a89c-d222ce0703ff', '跑步机坡度走', 'Incline Treadmill Walk', '跑步机坡度走', 'incline treadmill walk', 'SYSTEM', 'ACTIVE', 'CARDIO', 'DISTANCE_DURATION', '调整器械并确认停止装置，先低强度开始。
维持稳定节奏与自然呼吸，根据自身能力逐步调整速度或阻力。
结束前降低强度，器械停止后再离开。', '保持可控制的节奏，不以扶住器械悬空身体的方式追求显示数值。', '未适应就突然提高强度，或器械仍在运动时跳下。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('63a10601-5852-58b7-abe8-3b922d165749', '跑步机慢跑', 'Run Treadmill', '跑步机慢跑', 'run treadmill', 'SYSTEM', 'ACTIVE', 'CARDIO', 'DISTANCE_DURATION', '调整器械并确认停止装置，先低强度开始。
维持稳定节奏与自然呼吸，根据自身能力逐步调整速度或阻力。
结束前降低强度，器械停止后再离开。', '保持可控制的节奏，不以扶住器械悬空身体的方式追求显示数值。', '未适应就突然提高强度，或器械仍在运动时跳下。', 'wger / Run - Treadmill', 'https://wger.de/api/v2/exerciseinfo/530/', 'foguinho.peruca', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3dfc68d4-9fb0-5f34-a9f3-a4d539be5ca7', '户外慢跑', 'Jogging', '户外慢跑', 'jogging', 'SYSTEM', 'ACTIVE', 'CARDIO', 'DISTANCE_DURATION', '调整器械并确认停止装置，先低强度开始。
维持稳定节奏与自然呼吸，根据自身能力逐步调整速度或阻力。
结束前降低强度，器械停止后再离开。', '保持可控制的节奏，不以扶住器械悬空身体的方式追求显示数值。', '未适应就突然提高强度，或器械仍在运动时跳下。', 'wger / Jogging', 'https://wger.de/api/v2/exerciseinfo/319/', 'Papazit', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a717f800-99a6-5fc9-aab8-8a03a25a957d', '户外快走', 'Walking', '户外快走', 'walking', 'SYSTEM', 'ACTIVE', 'CARDIO', 'DISTANCE_DURATION', '调整器械并确认停止装置，先低强度开始。
维持稳定节奏与自然呼吸，根据自身能力逐步调整速度或阻力。
结束前降低强度，器械停止后再离开。', '保持可控制的节奏，不以扶住器械悬空身体的方式追求显示数值。', '未适应就突然提高强度，或器械仍在运动时跳下。', 'wger / Walking', 'https://wger.de/api/v2/exerciseinfo/1104/', 'wger contributors', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8eebe204-1ead-5d11-a133-76c768f0db45', '动感单车', 'Stationary Bike', '动感单车', 'stationary bike', 'SYSTEM', 'ACTIVE', 'CARDIO', 'DISTANCE_DURATION', '调整器械并确认停止装置，先低强度开始。
维持稳定节奏与自然呼吸，根据自身能力逐步调整速度或阻力。
结束前降低强度，器械停止后再离开。', '保持可控制的节奏，不以扶住器械悬空身体的方式追求显示数值。', '未适应就突然提高强度，或器械仍在运动时跳下。', 'wger / Stationary Bike', 'https://wger.de/api/v2/exerciseinfo/624/', 'intelman', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('086845cd-4c60-53f8-aa40-490cdcb1261f', '卧式健身车', 'Recumbent Bike', '卧式健身车', 'recumbent bike', 'SYSTEM', 'ACTIVE', 'CARDIO', 'DISTANCE_DURATION', '调整器械并确认停止装置，先低强度开始。
维持稳定节奏与自然呼吸，根据自身能力逐步调整速度或阻力。
结束前降低强度，器械停止后再离开。', '保持可控制的节奏，不以扶住器械悬空身体的方式追求显示数值。', '未适应就突然提高强度，或器械仍在运动时跳下。', 'wger / Recumbent Bike', 'https://wger.de/api/v2/exerciseinfo/1376/', 'pera_perkan', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('0a6b98e4-01af-5554-a1fb-db9253329fec', '风阻单车', 'Air Bike', '风阻单车', 'air bike', 'SYSTEM', 'ACTIVE', 'CARDIO', 'DISTANCE_DURATION', '调整器械并确认停止装置，先低强度开始。
维持稳定节奏与自然呼吸，根据自身能力逐步调整速度或阻力。
结束前降低强度，器械停止后再离开。', '保持可控制的节奏，不以扶住器械悬空身体的方式追求显示数值。', '未适应就突然提高强度，或器械仍在运动时跳下。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('751d6e1a-f67a-5291-a922-12c882308891', '椭圆机', 'Elliptical', '椭圆机', 'elliptical', 'SYSTEM', 'ACTIVE', 'CARDIO', 'DISTANCE_DURATION', '调整器械并确认停止装置，先低强度开始。
维持稳定节奏与自然呼吸，根据自身能力逐步调整速度或阻力。
结束前降低强度，器械停止后再离开。', '保持可控制的节奏，不以扶住器械悬空身体的方式追求显示数值。', '未适应就突然提高强度，或器械仍在运动时跳下。', 'wger / Elliptical', 'https://wger.de/api/v2/exerciseinfo/962/', 'clafal', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('22e0668a-fa1b-573a-ad1a-828a1af0212d', '划船机', 'Rowing Machine', '划船机', 'rowing machine', 'SYSTEM', 'ACTIVE', 'CARDIO', 'DISTANCE_DURATION', '依次伸腿、开髋、拉臂；回程先伸臂再屈髋屈膝。
调整器械并确认停止装置，先低强度开始。
维持稳定节奏与自然呼吸，根据自身能力逐步调整速度或阻力。
结束前降低强度，器械停止后再离开。', '保持可控制的节奏，不以扶住器械悬空身体的方式追求显示数值。', '未适应就突然提高强度，或器械仍在运动时跳下。', 'wger / Rowing Machine', 'https://wger.de/api/v2/exerciseinfo/1093/', 'Boertie', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('32169ed3-77f0-5bcb-a2a9-f07f23adba41', '楼梯机', 'Stair Climber', '楼梯机', 'stair climber', 'SYSTEM', 'ACTIVE', 'CARDIO', 'DISTANCE_DURATION', '调整器械并确认停止装置，先低强度开始。
维持稳定节奏与自然呼吸，根据自身能力逐步调整速度或阻力。
结束前降低强度，器械停止后再离开。', '保持可控制的节奏，不以扶住器械悬空身体的方式追求显示数值。', '未适应就突然提高强度，或器械仍在运动时跳下。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('118b0e00-6fd4-5b68-a089-717020396881', '登山机', 'Vertical Climber', '登山机', 'vertical climber', 'SYSTEM', 'ACTIVE', 'CARDIO', 'DISTANCE_DURATION', '调整器械并确认停止装置，先低强度开始。
维持稳定节奏与自然呼吸，根据自身能力逐步调整速度或阻力。
结束前降低强度，器械停止后再离开。', '保持可控制的节奏，不以扶住器械悬空身体的方式追求显示数值。', '未适应就突然提高强度，或器械仍在运动时跳下。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('47bdb896-be8d-5136-a88c-09c49edcaefe', '滑雪机', 'Ski Erg', '滑雪机', 'ski erg', 'SYSTEM', 'ACTIVE', 'CARDIO', 'DISTANCE_DURATION', '调整器械并确认停止装置，先低强度开始。
维持稳定节奏与自然呼吸，根据自身能力逐步调整速度或阻力。
结束前降低强度，器械停止后再离开。', '保持可控制的节奏，不以扶住器械悬空身体的方式追求显示数值。', '未适应就突然提高强度，或器械仍在运动时跳下。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('32f3efe1-6fc6-545e-a9c0-8361ed239f8e', '手摇功率车', 'Arm Ergometer', '手摇功率车', 'arm ergometer', 'SYSTEM', 'ACTIVE', 'CARDIO', 'DISTANCE_DURATION', '调整器械并确认停止装置，先低强度开始。
维持稳定节奏与自然呼吸，根据自身能力逐步调整速度或阻力。
结束前降低强度，器械停止后再离开。', '保持可控制的节奏，不以扶住器械悬空身体的方式追求显示数值。', '未适应就突然提高强度，或器械仍在运动时跳下。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('5bd4b5c5-4c64-575f-aa70-e279309b9a83', '开合跳', 'Jumping Jacks', '开合跳', 'jumping jacks', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '自然站立，双臂置于身体两侧。
轻跳打开双脚，同时双臂从两侧上举。
轻柔落地后跳回并腿位置，屈髋屈膝缓冲。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', 'wger / Jumping Jacks', 'https://wger.de/api/v2/exerciseinfo/320/', 'student1234', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b074d961-aa91-575b-a06b-defd6a857377', '无跳跃开合步', 'Step Jack', '无跳跃开合步', 'step jack', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '自然站立。
一脚向侧面迈出，同时双臂向两侧上举。
收回后换另一侧，以步行节奏完成，不需要跳跃。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', 'wger / Step Jack', 'https://wger.de/api/v2/exerciseinfo/1962/', 'Anon#2', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('de888d05-d796-5c98-a4fd-6c33c1cda44b', '原地高抬腿', 'High Knees', '原地高抬腿', 'high knees', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '站直并收紧腹部。
交替抬起双膝，另一脚轻柔落地支撑。
双臂自然摆动，避免身体后仰。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', 'wger / High knees', 'https://wger.de/api/v2/exerciseinfo/983/', 'Miroslav Mazel (imported from Feeel)', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a2b65351-405b-5830-adc8-37d23d09e1ab', '后踢腿跑', 'Butt Kicks', '后踢腿跑', 'butt kicks', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '站直，保持身体重心稳定。
交替屈膝，让脚跟朝臀部方向移动。
轻柔落地并保持均匀节奏，不强求脚跟触臀。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3da2a735-8a8f-51c9-a278-eb16e80994b4', '登山跑', 'Mountain Climbers', '登山跑', 'mountain climbers', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '双手支撑在肩部附近，身体进入高位平板。
交替把膝盖朝胸部方向收近。
保持髋部高度和肩部稳定，再逐渐提高频率。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', 'wger / Mountain climbers', 'https://wger.de/api/v2/exerciseinfo/996/', 'Miroslav Mazel (imported from Feeel), mondstern (imported from Feeel)', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('575a906c-3a58-55c9-a2b3-cc30b0ee3572', '波比跳', 'Burpees', '波比跳', 'burpees', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '站立后屈髋屈膝，双手落地。
双脚后撤或后跳至平板位置，完成一次可控制的俯卧撑。
收回双脚并站起，小跳后屈膝轻柔落地。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', 'wger / Burpees', 'https://wger.de/api/v2/exerciseinfo/132/', 'er0355', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('396a36b8-8098-549b-a751-b2fd31be1056', '无俯卧撑波比', 'No Push-up Burpees', '无俯卧撑波比', 'no push-up burpees', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '屈髋屈膝，把双手放到地面。
双脚后移到高位平板，随后收回到双手附近。
站起或小跳，不包含俯卧撑。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', 'wger / No push-up burpees', 'https://wger.de/api/v2/exerciseinfo/998/', 'Miroslav Mazel (imported from Feeel), mondstern (imported from Feeel)', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('668b7d06-f67f-5723-ac4c-5ee34f62f796', '深蹲跳', 'Squat Jumps', '深蹲跳', 'squat jumps', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '脚掌踩稳，以可控制的深度下蹲。
髋膝踝协调伸展向上跳起。
屈髋屈膝轻柔落地，站稳后开始下一次。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', 'wger / Squat Jumps', 'https://wger.de/api/v2/exerciseinfo/614/', 'OGhTebfCxhexZXuf35mUxV9C--A', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('355a74ef-9ca4-5798-a711-1e028a3be646', '跳箱', 'Box Jumps', '跳箱', 'box jumps', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '选择能稳定落地的箱高，落地屈髋屈膝，再走下箱面。
站在稳定跳箱前，确认周围空间。
轻微屈髋屈膝后摆臂起跳，双脚落在箱面上。
站稳后走下，不为追求箱高而深蹲缩腿硬接。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', 'wger / box jumps', 'https://wger.de/api/v2/exerciseinfo/1373/', 'tekknokrat@gmx.de', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b3e4ee45-0763-55d6-a737-61985a97a219', '侧向滑冰跳', 'Skater Jump', '侧向滑冰跳', 'skater jump', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '单腿轻屈支撑，身体重心保持稳定。
向侧方小跳到另一只脚，落地时屈髋屈膝。
先稳住骨盆，再向反方向移动。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('590cf7d8-a242-5652-ae5b-4a2ca5b9bc8a', '原地小跳', 'Pogo Jump', '原地小跳', 'pogo jump', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '双脚自然分开，保持轻微屈膝。
通过踝关节连续完成小幅弹跳。
前脚掌轻柔落地，避免刻意僵直膝盖。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9b15c1f5-3993-5e3b-a282-c784e8b00709', '跳绳基础跳', 'Skipping Standard', '跳绳基础跳', 'skipping standard', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '调整绳长，双肘靠近身体。
主要用手腕带动绳体，小幅双脚起跳让绳从脚下通过。
保持均匀节奏和轻柔落地。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', 'wger / Skipping - Standard', 'https://wger.de/api/v2/exerciseinfo/595/', 'Cerin', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a2eec156-7cb4-5bf2-a616-10b1305d6038', '跳绳交替跳', 'Alternating Foot Jump Rope', '跳绳交替跳', 'alternating foot jump rope', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '握绳并保持肘部靠近身体。
交替以左右脚小幅跳起，让绳在脚下连续通过。
保持低跳高度，不向前大步跨越。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('c5c11c3a-0f32-54ee-a362-2bce1e6b564b', '跳绳双摇', 'Double Under', '跳绳双摇', 'double under', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '先用基础跳建立稳定节奏。
一次较高但可控制的起跳中，手腕连续摇绳两周。
落地缓冲后继续，不通过猛踢腿或耸肩加速。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('26830aba-b2b5-5c27-a2b9-ce8c5ba0dd93', '侧向并步', 'Lateral Shuffle', '侧向并步', 'lateral shuffle', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '屈髋屈膝，双脚自然分开。
向一侧迈步，另一只脚随后靠近但不交叉。
保持身体朝前，换方向时先减速。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('fd1cfb5a-afb4-5285-aa4c-9395620f195b', '手走式爬行', 'Inchworm', '手走式爬行', 'inchworm', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '站立并保持膝部自然微屈，双手落向地面。
双手逐步前移至高位平板位置。
双手逐步回收再站起，腰部不能稳定时缩短距离。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8e85e5b8-fbd1-5c43-ae4e-5335b627f85b', '蹲起提踵', 'Squat To Calf Raise', '蹲起提踵', 'squat to calf raise', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '完成一次可控制的徒手深蹲。
站起后让脚踝跖屈，抬起双侧脚跟。
脚跟平稳落地后再开始下次深蹲。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9c39f2f4-c2c0-5737-afe5-0edff92f376f', '肩部绕环', 'Arm Circles', '肩部绕环', 'arm circles', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '站稳，双臂自然伸向身体两侧。
以肩关节带动手臂做小圆周，逐渐扩大到舒适范围。
反向重复，避免耸肩或快速甩臂。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', 'wger / Forward arm circles', 'https://wger.de/api/v2/exerciseinfo/994/', 'Miroslav Mazel (imported from Feeel)', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('06fad555-5f97-5fa2-afcd-351635bc9346', '手臂交叉摆动', 'Arm Swings', '手臂交叉摆动', 'arm swings', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '双脚站稳，双臂在胸前自然伸展。
控制双臂向两侧打开，再交叉回到胸前。
交替改变上侧手臂，保持胸廓稳定。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('024ae016-5bfb-5996-a300-09e62d2debc0', '髋部绕环', 'Hip Circles', '髋部绕环', 'hip circles', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '扶稳支撑并单腿站立。
训练侧屈膝抬起，缓慢向外打开并向后移动。
骨盆保持稳定，在可控制范围画圈后换侧。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', 'wger / Hip Circles', 'https://wger.de/api/v2/exerciseinfo/1862/', 'Davidgj32', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('78ac662d-3152-5647-a37d-6a282a86baa2', '前后摆腿', 'Forward Leg Swing', '前后摆腿', 'forward leg swing', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '扶稳固定支撑，单腿站立。
另一侧腿在身体前后小幅摆动，骨盆保持朝前。
逐渐扩大到舒适幅度，不以腰部前后折叠代偿。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('46f29566-46f5-59e7-aa73-3ac95a61775b', '侧向摆腿', 'Lateral Leg Swing', '侧向摆腿', 'lateral leg swing', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '扶稳支撑，保持躯干朝前。
一腿在身体前方小幅横向摆动。
保持支撑腿稳定，完成后换侧。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('774c732b-b034-56a5-a4ed-e4f5b7ed15b6', '踝关节绕环', 'Ankle Circles', '踝关节绕环', 'ankle circles', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '坐姿或扶稳支撑，让一只脚离地。
用踝关节带动脚部缓慢画圈。
反向重复后换脚，避免整条腿跟着转动。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('12219380-355d-59de-ac85-57b4a44153dd', '徒手早安式', 'Bodyweight Good Morning', '徒手早安式', 'bodyweight good morning', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '双脚站稳，双手放在胸前或髋部。
膝部微屈，主动把髋部向后移，躯干随之向前倾。
保持脊柱自然，伸髋回到站立。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e987b464-ff0d-5959-a6ff-212099d44d98', '四点跪姿肩胛俯卧撑', 'Quadruped Scapular Push-up', '四点跪姿肩胛俯卧撑', 'quadruped scapular push-up', 'SYSTEM', 'ACTIVE', 'WARMUP', 'DURATION', '双手和双膝支撑地面，手掌位于肩下。
手肘保持伸直，让肩胛自然靠近。
推开地面，使肩胛向两侧前伸，不通过拱腰完成。', '热身以准备后续动作和逐渐升温为目的，不追求力竭。', '未经准备就快速甩动关节或突然跳到最大幅度。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e61ce116-4f00-510b-afc5-b28f2f180e8a', '猫牛式', 'Cat Cow', '猫牛式', 'cat cow', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '四点跪姿，缓慢交替屈曲与伸展脊柱，不突然甩头。
四点跪姿，手掌位于肩下、双膝位于髋下。
缓慢卷起背部，再按脊柱舒适范围逐渐伸展。
配合呼吸，不用力甩头或顶腰。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', 'wger / Yoga exercise: Cow-cat', 'https://wger.de/api/v2/exerciseinfo/1244/', 'damnlost', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b042ea15-ce62-54c0-a6e0-257f87091024', '四点跪姿胸椎旋转', 'Quadruped Thoracic Rotation', '四点跪姿胸椎旋转', 'quadruped thoracic rotation', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '一手放在头侧，以胸廓带动手肘打开，骨盆尽量稳定。
四点跪姿，一手轻放头侧。
以胸廓旋转带动手肘朝上方打开，骨盆保持稳定。
缓慢回落，换另一侧重复。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', 'wger / Quadruped thoracic rotation left', 'https://wger.de/api/v2/exerciseinfo/1028/', 'tinman', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('b2f4a824-8b26-5453-a465-b263ff667953', '侧卧开书式', 'Open Book', '侧卧开书式', 'open book', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '侧卧屈膝保持膝部相叠，上侧手臂随胸廓缓慢打开。
侧卧屈髋屈膝，双膝相叠，双手向前伸展。
上侧手臂沿弧线向后打开，胸廓随之旋转。
膝部保持相叠，在舒适范围停住后回位。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', 'wger / Open Book', 'https://wger.de/api/v2/exerciseinfo/1822/', 'teus_ergaster', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ccf1865d-66b0-5c54-a8fc-4ba0eec376c0', '泡沫轴胸椎伸展', 'Thoracic Extension On Foam Roller', '泡沫轴胸椎伸展', 'thoracic extension on foam roller', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '泡沫轴放在上背，双手支撑头部，小幅伸展，避免压在腰部。
坐在地面，把泡沫轴放在上背，双手支撑头部。
保持骨盆稳定，在轴上小幅伸展胸椎。
缓慢回正，不把轴压在颈部或腰部。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3895eb30-3b04-5f85-adfa-1ef3c8922f3d', '墙面肩部滑动', 'Wall Slides', '墙面肩部滑动', 'wall slides', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '背部靠墙，手臂沿墙面上移，避免肋骨上翻。
背部靠墙，双脚稍离墙面，保持自然呼吸。
屈肘把手臂放在墙面附近，缓慢向上滑动。
在不拱腰、不耸肩的范围内回落。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', 'wger / Wall Slides', 'https://wger.de/api/v2/exerciseinfo/716/', 'Whythebigpaws', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('600c53aa-57ad-5aaf-afbf-e200c337e2b4', '肩关节控制绕环', 'Shoulder CARs', '肩关节控制绕环', 'shoulder cars', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '站稳，保持胸廓和骨盆朝前。
单臂以缓慢速度从身前抬起，再向外向后画圈。
只使用肩部可主动控制的范围，换方向和换侧重复。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('4ac25068-abca-5891-a6a9-60308ad7f864', '弹力带肩部绕杆', 'Band Shoulder Pass Through', '弹力带肩部绕杆', 'band shoulder pass through', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'WEIGHT_REPS', '握距保持足够宽，不以弹力强拉肩关节越过卡点。
先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
双手宽握弹力带，手肘自然伸直。
从身体前方举过头顶，再在肩部舒适范围内向后移动。
沿原路径返回，卡住时放宽握距，不强行拉过。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', 'wger / Shoulder dislocates', 'https://wger.de/api/v2/exerciseinfo/1081/', 'tinman', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3732efd3-93f9-5f3d-acf1-79ec1f01653b', '髋关节九十度转换', '90 90 Hip Switch', '髋关节九十度转换', '90 90 hip switch', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '坐在地面，两侧髋膝自然弯曲。
双膝缓慢从一侧转向另一侧，形成前后腿九十度附近姿势。
必要时用双手支撑，不强压膝盖贴地。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2b25bc4d-2815-5a1b-a65b-4d2ca04d8f67', '坐姿九十度髋内旋', 'Seated 90 90 Hip Internal Rotation', '坐姿九十度髋内旋', 'seated 90 90 hip internal rotation', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '坐在地面，双腿形成舒适的九十度坐姿。
保持后侧膝部附近稳定，小幅抬起后侧脚部以练习髋内旋。
慢慢放回，不靠大幅侧倒身体抬脚。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('517c9045-6863-5b54-a773-8dafe4126568', '坐姿九十度髋外旋', 'Seated 90 90 Hip External Rotation', '坐姿九十度髋外旋', 'seated 90 90 hip external rotation', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '坐在地面，前后腿形成舒适九十度坐姿。
保持躯干稳定，尝试小幅抬起前腿脚踝以主动外旋髋部。
缓慢回落，无法抬起时先练轻度主动发力。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1252412f-aea6-565a-a451-245396ebc295', '髋飞机', 'Hip Airplane', '髋飞机', 'hip airplane', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '单腿支撑并扶稳固定物，小幅旋转骨盆，躯干与骨盆整体配合。
扶稳支撑，以一只脚站立并轻屈支撑膝。
髋部后移，保持躯干与骨盆整体，小幅打开再合拢骨盆。
回到站立后换侧，避免在膝部扭转。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', 'wger / Hip Airplane', 'https://wger.de/api/v2/exerciseinfo/2447/', 'TobiasFalk', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d9921d71-c919-5bae-abd1-705acd6f0171', '世界最伟大拉伸动态版', 'Worlds Greatest Stretch', '世界最伟大拉伸动态版', 'worlds greatest stretch', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '前弓步支撑，手肘向前脚内侧靠近，再缓慢旋转胸廓打开上臂。
进入前弓步，双手支撑前脚附近地面。
前腿同侧手肘向脚内侧轻轻靠近。
该侧手臂随胸廓向上打开，再缓慢回位换侧。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1c36a9d1-0366-564d-a4dd-5facf18aeee6', '半跪姿踝背屈', 'Half Kneeling Ankle Dorsiflexion', '半跪姿踝背屈', 'half kneeling ankle dorsiflexion', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '前脚脚跟不离地，让膝盖沿脚尖方向缓慢前移。
一膝跪地，前脚全脚掌踩稳。
前膝沿脚尖方向缓慢向前移动，脚跟始终着地。
回到起点并重复，不向内压膝。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('16900c53-0b85-5380-a2cf-21a8b8babb42', '深蹲撬髋', 'Prying Squat', '深蹲撬髋', 'prying squat', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '在舒适深蹲位轻移重心，不用肘部强行压膝。
在可控制深度进入徒手深蹲，必要时扶稳支撑。
脚掌踩稳，轻轻向左右移动重心。
回到中间站起，不用手肘强压膝部。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('4db6339e-a5af-520b-a43f-7117d04097ca', '哥萨克深蹲', 'Cossack Squat', '哥萨克深蹲', 'cossack squat', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '宽站距，重心移向一侧并下蹲，另一侧腿自然伸直。
宽站距站立，双手可扶支撑。
重心移向一侧，屈髋屈膝下蹲，另一侧腿自然伸直。
推地回中间后换侧，不强求极深幅度。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', 'wger / Cossack squat', 'https://wger.de/api/v2/exerciseinfo/1407/', 'clafal', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('69257475-818c-5ca0-a42f-0d979cd81f09', '肩胛引体', 'Scapula Pulls', '肩胛引体', 'scapula pulls', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '肘部保持伸直，以肩胛上提与下压带动身体小幅升降。
握稳单杠并建立肩部控制，手肘保持伸直。
通过肩胛向下移动使身体轻轻上升。
控制回到自然悬垂，不屈肘完成引体。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', 'wger / Scapula Pulls', 'https://wger.de/api/v2/exerciseinfo/1435/', 'M9', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('4cdfcf1a-1b38-511c-a7cf-aa5c77e86ad0', '肩胛俯卧撑', 'Scapular Push-up', '肩胛俯卧撑', 'scapular push-up', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '保持手肘伸直，以肩胛前伸后收移动胸廓。
双手支撑进入高位平板，躯干稳定。
保持肘部伸直，让胸廓在肩胛之间轻轻下降。
推开地面，使肩胛向两侧前伸。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6cadafdd-f961-5766-a4bd-a571d13eed33', '腕部前后移重心', 'Wrist Rock', '腕部前后移重心', 'wrist rock', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '四点跪姿，手掌稳定接触地面。
保持手指方向自然，躯干缓慢前后移动重心。
在手腕舒适范围内往返，不强行压到末端。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2aec976b-7663-5c8c-a514-9a3fc1d9314a', '弹力带肩外旋', 'Band External Rotation', '弹力带肩外旋', 'band external rotation', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
侧对弹力带固定点站立，肘部靠近躯干并屈曲约九十度。
保持上臂不动，前臂向身体外侧旋转。
控制回位，不转动躯干。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2f2958d1-5227-56a3-a0d1-d2bb0983ea75', '绳索肩外旋', 'Cable External Rotation', '绳索肩外旋', 'cable external rotation', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
滑轮置于肘部附近高度，训练侧远离滑轮。
屈肘并贴近躯干，前臂缓慢向外旋转。
维持上臂位置，控制回程。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', 'wger / Cable External Rotation', 'https://wger.de/api/v2/exerciseinfo/142/', 'lauroernesto', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ba98e055-696a-557b-aa4c-26039a5a3d84', '侧卧哑铃肩外旋', 'Side-lying External Rotation', '侧卧哑铃肩外旋', 'side-lying external rotation', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'WEIGHT_REPS', '侧卧，上侧肘部靠近躯干并屈曲，手握轻哑铃。
保持上臂稳定，将前臂从腹部方向旋转向上。
缓慢下降，不把肘部抬离身体。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', 'wger / Side-lying External Rotation', 'https://wger.de/api/v2/exerciseinfo/578/', 'apeschel', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('97c51bc7-d6cf-5344-aa8d-4b68c02bd4f0', '弹力带肩内旋', 'Band Internal Rotation', '弹力带肩内旋', 'band internal rotation', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
侧对固定点，训练侧靠近固定点，屈肘约九十度。
保持上臂靠近躯干，前臂转向腹部方向。
缓慢回位，躯干不跟随旋转。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('88bc82b1-ef22-5fbf-a4e4-6aceaae47a79', '绳索肩内旋', 'Cable Internal Rotation', '绳索肩内旋', 'cable internal rotation', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'WEIGHT_REPS', '先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。
滑轮置于肘部高度，训练侧靠近滑轮。
保持上臂稳定，将前臂缓慢旋转向腹部。
有控制地回位，避免耸肩。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d135fc3b-352e-5fe4-a1f7-0f114bc7c4c2', '靠墙胫骨前肌抬脚', 'Tibialis Raises', '靠墙胫骨前肌抬脚', 'tibialis raises', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '脚跟踩稳，脚尖向小腿方向抬起，控制回落。
背部靠墙，双脚稍向前，脚跟踩稳。
保持脚跟不动，把脚尖向小腿方向抬起。
慢慢降低脚尖，膝部不反复弹动。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', 'wger / Tibialis raises', 'https://wger.de/api/v2/exerciseinfo/1200/', 'cynomops', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('7e33b485-7544-5e60-a74d-ae1384115142', '弹力带踝背屈', 'Exercise Band Dorsiflexion', '弹力带踝背屈', 'exercise band dorsiflexion', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'WEIGHT_REPS', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
坐稳，把弹力带固定在脚前方并套于前脚掌。
脚跟保持支撑，脚尖主动向小腿方向抬起。
控制回程，不用整条腿拉带。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', 'wger / Exercise Band Dorsiflexion', 'https://wger.de/api/v2/exerciseinfo/1241/', 'erikocobra', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('de166d4d-8a45-5ce2-ae10-84f9263fb6d7', '俯卧反向雪天使', 'Reverse Snow Angel', '俯卧反向雪天使', 'reverse snow angel', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '俯卧小幅抬臂，在可控制范围从身体两侧移向头顶。
俯卧，额头可轻靠软垫，双臂置于身体两侧。
手臂轻轻离地，沿身体两侧向头顶方向缓慢移动。
保持颈腰自然，在可控制范围返回。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', 'wger / Reverse Snow Angel', 'https://wger.de/api/v2/exerciseinfo/1215/', 'mike6426', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('fcc11da2-6603-5651-a467-d42641ed9689', '俯卧YWT组合', 'YWTs', '俯卧ywt组合', 'ywts', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '俯卧，保持颈部自然。
双臂依次形成Y形、屈肘W形、横向T形，轻轻抬起再回落。
用肩胛和上臂主动控制，不仰头或抬胸借力。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', 'wger / YWTs', 'https://wger.de/api/v2/exerciseinfo/1083/', 'tinman', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9c08f73a-5d53-5692-af34-a5b2ce404c40', '婴儿式前后移重心', 'Child Pose Rock Back', '婴儿式前后移重心', 'child pose rock back', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '四点跪姿并保持手掌支撑。
髋部向脚跟方向缓慢后移，双臂自然向前伸展。
回到四点支撑，不强求臀部贴脚跟。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('499dcd4e-16da-5858-aa4e-197d677f1821', '四点跪姿内收肌后坐', 'Adductor Rock Back', '四点跪姿内收肌后坐', 'adductor rock back', 'SYSTEM', 'ACTIVE', 'MOBILITY', 'BODYWEIGHT_REPS', '四点跪姿，一腿向侧面伸直并以脚部支撑。
保持骨盆朝前，髋部缓慢向后移动。
感到轻度大腿内侧牵拉后回位，两侧分别完成。', '活动度练习以主动控制和无不适范围为准，幅度可以很小。', '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9933292a-11fd-5c3f-ac32-53962710177f', '门框胸肌拉伸', 'Doorway Chest Stretch', '门框胸肌拉伸', 'doorway chest stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '前臂轻靠门框，躯干小幅向前移动，不把肩部硬拉向后方。
站在门框旁，屈肘把前臂轻靠门框。
身体小幅前移或转离门框，保持肩部自然。
在胸前轻度牵拉处停留，再缓慢退出。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2459a0a2-9abe-55ec-adae-b81e279e04c5', '墙面单臂胸肌拉伸', 'Single Arm Wall Chest Stretch', '墙面单臂胸肌拉伸', 'single arm wall chest stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
侧对墙面，手掌或前臂轻靠墙。
身体缓慢转离墙面，保持肩部不过度后伸。
自然呼吸，缓慢退出后换侧。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('3b332411-19c6-582b-a05c-9426040741a1', '跪姿胸肩拉伸', 'Elevated Prayer Stretch', '跪姿胸肩拉伸', 'elevated prayer stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '双肘支撑凳面，髋部后移，保持腰部自然。
跪在稳定训练凳前，双肘放在凳面。
髋部向后移动，胸部在舒适范围内轻轻下降。
腰部保持自然，不用力压肩。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', 'wger / Elevated prayer stretch', 'https://wger.de/api/v2/exerciseinfo/1027/', 'tinman', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('1f311991-caf5-5dfc-a49e-3cfc6ae8aa81', '儿童式背部拉伸', 'Childs Pose', '儿童式背部拉伸', 'childs pose', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '跪姿并让臀部缓慢靠近脚跟。
双臂向前延伸，胸部自然下降。
保持舒适呼吸，必要时缩小屈膝幅度。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', 'wger / Child''s pose', 'https://wger.de/api/v2/exerciseinfo/1002/', 'Miroslav Mazel (imported from Feeel)', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('4d19b55b-26e0-5efa-ac1b-d46a84a1ccd6', '侧向儿童式拉伸', 'Side Childs Pose', '侧向儿童式拉伸', 'side childs pose', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '进入舒适的儿童式姿势。
双手缓慢向一侧移动，使另一侧躯干得到轻度伸展。
骨盆保持稳定，换另一侧重复。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('7e9da064-17ff-54a8-a024-d92b27a0012c', '单杠背阔肌拉伸', 'Lat Hang Stretch', '单杠背阔肌拉伸', 'lat hang stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '双手握住固定单杠，双脚可保留地面支撑。
缓慢降低骨盆，感受躯干侧后方轻度牵拉。
保持肩部舒适，先恢复脚部支撑再松手。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a76529e6-4932-5d6b-aec3-9d822c91dde5', '凳上背阔肌拉伸', 'Bench Lat Stretch', '凳上背阔肌拉伸', 'bench lat stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '跪在训练凳前，手掌或肘部放于凳面。
髋部向后移动，让肩部逐渐上举。
保持肋骨和骨盆稳定，不用塌腰增加幅度。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('f114f9ed-3110-515e-a6b8-6f885d8390b7', '横臂肩后侧拉伸', 'Cross Body Shoulder Stretch', '横臂肩后侧拉伸', 'cross body shoulder stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '一只手臂横过胸前，另一只手轻扶上臂，不压肘关节。
站立或坐稳，将一侧手臂横过胸前。
另一只手轻扶上臂，缓慢向胸前靠近。
肩部放松，不直接挤压肘关节。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6ca67c1f-c1f0-5752-a641-e582d66e010e', '肱三头肌过顶拉伸', 'Overhead Triceps Stretch', '肱三头肌过顶拉伸', 'overhead triceps stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '一只手臂上举并屈肘，手掌朝向背部。
另一只手轻扶上臂，使其在舒适范围接近头侧。
保持躯干稳定，不强拉肘部。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', 'wger / Triceps stretch left', 'https://wger.de/api/v2/exerciseinfo/1230/', 'Lynn_McIntyre', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e80ef44f-a833-5fc6-a971-838e3ac0f9ad', '站姿肱二头肌拉伸', 'Standing Biceps Stretch', '站姿肱二头肌拉伸', 'standing biceps stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '侧对墙面，将手臂轻轻向身后伸展并支撑。
保持手肘自然伸直，身体小幅转离支撑侧。
在上臂前侧轻度牵拉处停留。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', 'wger / Standing biceps stretch left', 'https://wger.de/api/v2/exerciseinfo/1232/', 'Lynn_McIntyre', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('50a18536-17f2-5fe7-aa2d-969c8586e2bf', '前臂屈肌拉伸', 'Wrist Flexor Stretch', '前臂屈肌拉伸', 'wrist flexor stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '手臂伸直，掌心向前，另一只手轻带手指后伸。
向前伸出手臂，手肘自然伸直，掌心朝前。
另一只手轻带手指向后，伸展前臂掌侧。
不强拉手指或把肘部锁死。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('df380bf9-28ba-5d49-a59c-fae9de62642f', '前臂伸肌拉伸', 'Wrist Extensor Stretch', '前臂伸肌拉伸', 'wrist extensor stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '手臂伸直，手背朝前，另一只手轻带手部屈曲。
向前伸出手臂，手背朝前。
另一只手轻轻带动手部屈曲，感受前臂背侧牵拉。
保持肩部放松，缓慢退出。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8dc5c23f-a6da-5317-a213-5f9cff053b25', '站姿体侧拉伸', 'Standing Side Stretch', '站姿体侧拉伸', 'standing side stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '双脚站稳，一只手臂举过头顶。
躯干小幅向对侧侧倾，骨盆保持稳定。
在体侧轻度牵拉处停留后换侧。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('ea15f8ef-ad4c-5ce3-a2bf-f21661401f37', '半跪姿髋屈肌拉伸', 'Half Kneeling Hip Flexor Stretch', '半跪姿髋屈肌拉伸', 'half kneeling hip flexor stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '轻收骨盆、收紧后侧臀部，再小幅向前移重心。
一膝跪在软垫上，另一脚向前支撑。
轻收骨盆并收紧后侧臀部，再小幅前移重心。
保持躯干直立，不用腰部后仰。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('38e673c7-ef59-5bee-a5cd-249e707d9839', '沙发式股四头肌拉伸', 'Couch Stretch', '沙发式股四头肌拉伸', 'couch stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '背对稳定凳面跪在软垫上，将一侧脚背靠在凳边。
另一脚向前支撑，缓慢使躯干立起。
在大腿前侧舒适牵拉处保持，不强求臀部贴脚跟。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', 'wger / Couch Stretch', 'https://wger.de/api/v2/exerciseinfo/2525/', 'Croak6728', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a0cc90cd-f9c3-540b-ad18-10657a189975', '站姿股四头肌拉伸', 'Standing Quadriceps Stretch', '站姿股四头肌拉伸', 'standing quadriceps stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '扶稳支撑，屈膝握脚踝，避免向后拱腰。
扶稳固定物，单腿站立。
另一侧屈膝，轻握脚踝使脚跟靠近臀部。
双膝保持自然接近，骨盆稳定，不向后拱腰。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a2025098-423d-574d-a81f-de22c32c8087', '侧卧股四头肌拉伸', 'Side Lying Quad Stretch', '侧卧股四头肌拉伸', 'side lying quad stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '侧卧并稳定下侧身体，上侧膝部弯曲。
上侧手轻握脚踝，使脚跟缓慢靠近臀部。
保持骨盆不向后翻转。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a6d03fa2-8d09-532f-a46f-f01fb86d7fd6', '跪姿股四头肌拉伸', 'Kneeling Quadriceps Stretch', '跪姿股四头肌拉伸', 'kneeling quadriceps stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '跪在软垫上并扶稳支撑。
在膝部舒适范围缓慢向后移重心，使大腿前侧轻度伸展。
保持躯干与骨盆稳定，不向后猛倒。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('109cf26d-70b3-572c-ac3a-591d74435bd7', '坐姿腘绳肌拉伸', 'Seated Hamstring Stretch', '坐姿腘绳肌拉伸', 'seated hamstring stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '以髋部前倾靠近伸直腿，不强行弯腰触脚。
坐稳并伸出一腿，另一腿保持舒适屈曲。
脊柱保持自然，以髋部前倾靠近伸直腿。
不强求触及脚尖，换侧重复。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('15624880-057b-5113-af43-fb280f6080d3', '仰卧腘绳肌拉伸', 'Supine Hamstring Stretch', '仰卧腘绳肌拉伸', 'supine hamstring stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '仰卧，双手托住一侧大腿后方。
把大腿靠近躯干，再在舒适范围逐渐伸膝。
骨盆保持稳定，不猛拉膝部。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2af0cf09-c304-5af8-adb9-32b50f2d63a6', '弹力带腘绳肌拉伸', 'Band Hamstring Stretch', '弹力带腘绳肌拉伸', 'band hamstring stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。
仰卧，把弹力带套于一侧前脚掌，双手握稳带端。
缓慢抬腿并在舒适范围伸膝。
只用带体辅助保持，不用弹力强拉。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('43035765-d2df-565e-a703-10ceb6727147', '站姿单腿腘绳肌拉伸', 'Standing Single Leg Hamstring Stretch', '站姿单腿腘绳肌拉伸', 'standing single leg hamstring stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。
扶稳支撑，一侧脚跟放在低而稳固的台面。
膝部自然伸展，髋部小幅向前折叠。
保持背部自然，不弯腰硬够脚尖。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', 'wger / Single Leg Hamstring Stretch', 'https://wger.de/api/v2/exerciseinfo/1393/', 'captive0592', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('2063d218-1e6f-5906-a07e-39a929d0bac0', '坐姿前屈拉伸', 'Sit And Reach', '坐姿前屈拉伸', 'sit and reach', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '坐在地面，双腿向前伸展，膝部可微屈。
从髋部缓慢前倾，双手向前移动到舒适距离。
不依赖甩动或他人按压增加幅度。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', 'wger / Sit & Reach', 'https://wger.de/api/v2/exerciseinfo/1394/', 'captive0592', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('187ffe63-456a-5bd7-aa17-572668e1e520', '仰卧四字臀肌拉伸', 'Supine Figure Four Stretch', '仰卧四字臀肌拉伸', 'supine figure four stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '仰卧，一侧脚踝轻放于另一侧大腿上。
双手托住下方大腿，缓慢靠近躯干。
保持骨盆稳定，不向下压上方膝盖。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6b5d9e69-444f-5bc8-aaaf-4f568925e84c', '坐姿四字臀肌拉伸', 'Seated Figure Four Stretch', '坐姿四字臀肌拉伸', 'seated figure four stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '坐在稳定凳面，一侧脚踝放在另一侧大腿。
保持脊柱自然，髋部小幅前倾。
在臀部轻度牵拉处停留，不压膝盖。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('9930a0fb-d8e8-5dab-a349-3b3894f064d9', '鸽式臀肌拉伸', 'Pigeon Stretch', '鸽式臀肌拉伸', 'pigeon stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '前腿放在舒适角度，不强求小腿横置，骨盆保持稳定。
从四点支撑进入一侧屈膝在前、另一腿向后的姿势。
前侧小腿角度以膝髋舒适为准，必要时垫高骨盆。
保持呼吸，不强求躯干贴地。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', 'wger / Pigeon Stretch', 'https://wger.de/api/v2/exerciseinfo/1872/', 'Davidgj32', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('7c66d608-e485-5d7e-a023-5f237494990f', '九十度臀肌拉伸', '90 90 Glute Stretch', '九十度臀肌拉伸', '90 90 glute stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '坐在地面，前后腿摆成舒适的九十度附近姿势。
保持骨盆稳定，躯干从髋部向前腿方向小幅前倾。
感到前侧臀部牵拉后停留，换侧重复。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d36e00d6-0b81-556a-ac3d-ed9b4d10e93f', '仰卧抱膝拉伸', 'Knee To Chest Stretch', '仰卧抱膝拉伸', 'knee to chest stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '仰卧，一侧腿保持舒适位置。
双手扶住另一侧大腿或小腿，将膝部缓慢靠近胸前。
不直接挤压膝盖，保持自然呼吸。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', 'wger / Knee to Chest Stretch', 'https://wger.de/api/v2/exerciseinfo/1452/', 'hpmbala@gmail.com', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('51a3c71a-6785-5e25-a569-e88831b5126f', '仰卧双膝抱胸', 'Double Knee To Chest Stretch', '仰卧双膝抱胸', 'double knee to chest stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '仰卧并屈曲双膝。
双手扶住双腿，使膝部缓慢靠近胸前。
在舒适范围保持，不用力拉头或晃动腰部。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('6734ad5e-1c30-577f-a1e4-e5c0849b8589', '蝴蝶式内收肌拉伸', 'Butterfly Groin Stretch', '蝴蝶式内收肌拉伸', 'butterfly groin stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '坐在地面，双脚脚底相对，双膝自然向外。
保持脊柱自然，轻轻前倾到舒适范围。
不以手肘强压膝盖。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('462b01c0-ff24-5864-ac54-cbb5631be09e', '蛙式内收肌拉伸', 'Frog Stretch', '蛙式内收肌拉伸', 'frog stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '四点支撑，双膝在软垫上逐渐分开。
前臂可支撑地面，骨盆小幅向后移动。
感到大腿内侧轻度牵拉后保持，不强行扩大膝距。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', 'wger / Frog Stretch', 'https://wger.de/api/v2/exerciseinfo/1844/', 'Croak6728', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('a1ce5f23-0a9f-5e5b-a938-5a0edf8a8868', '侧弓步内收肌拉伸', 'Side Lunge Adductor Stretch', '侧弓步内收肌拉伸', 'side lunge adductor stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '宽站距站立，扶稳支撑。
重心缓慢移到一侧，屈膝下沉，另一腿自然伸直。
保持脚掌与骨盆稳定，不弹震压腿。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('36172533-7dfe-56f3-a433-6147520de723', '站姿小腿拉伸', 'Standing Calf Stretch', '站姿小腿拉伸', 'standing calf stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '后腿伸直、脚跟踩稳，躯干缓慢前移。
双手扶墙，一腿向后伸出。
后腿保持自然伸直，脚跟踩稳地面，重心缓慢前移。
在后侧小腿轻度牵拉处停留后换侧。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', 'wger / Standing Calf Stretch', 'https://wger.de/api/v2/exerciseinfo/1239/', 'erikocobra', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('844cfb41-2bfb-5bce-a346-34d85605c13c', '屈膝比目鱼肌拉伸', 'Standing Soleus Stretch', '屈膝比目鱼肌拉伸', 'standing soleus stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '后膝轻屈，脚跟保持着地。
双手扶墙，一脚在后并保持脚跟着地。
后侧膝盖轻轻弯曲，身体缓慢前移。
保持踝部稳定，不向内塌陷。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', 'wger / Standing Soleus Stretch', 'https://wger.de/api/v2/exerciseinfo/1240/', 'erikocobra', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('295601d1-aa4c-51ae-a21b-3a247b3b87fa', '坐姿小腿拉伸', 'Sitting Calf Stretch Dorsiflexion', '坐姿小腿拉伸', 'sitting calf stretch dorsiflexion', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '坐稳，训练腿自然伸直。
用毛巾或双手轻带前脚掌向小腿方向移动。
保持脚踝自然，不向内外翻折。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', 'wger / Sitting Calf Stretch (Dorsiflexion)', 'https://wger.de/api/v2/exerciseinfo/1274/', 'erikocobra', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8ef6fe78-5b7a-5d60-af0d-43b4b9eef3ed', '脚背跖屈拉伸', 'Plantarflexion Stretch', '脚背跖屈拉伸', 'plantarflexion stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '坐稳或跪在软垫上，让脚背处于自然伸展位置。
轻轻增加踝部跖屈到舒适范围。
保持轻度牵拉，不把体重突然压到脚背。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('8c3bb79e-1010-5fe0-a5f7-66a3e7c52695', '侧卧躯干旋转拉伸', 'Supine Spinal Twist', '侧卧躯干旋转拉伸', 'supine spinal twist', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '双肩保持舒适支撑，屈膝小幅倒向一侧，不强扭腰部。
侧卧，双膝自然弯曲并保持相叠。
上侧肩部缓慢向后打开，让胸廓轻柔旋转。
在肩髋舒适范围保持，不强扭腰部。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('22c874d9-9b96-5243-a8fe-0a77434e60e0', '上斜方肌拉伸', 'Upper Trapezius Stretch', '上斜方肌拉伸', 'upper trapezius stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '肩部放松，头轻轻向一侧倾斜，不用手强拉。
坐直，一侧手可轻扶座面帮助肩部放松。
头部缓慢向另一侧倾斜。
在颈肩轻度牵拉处保持，不用手用力拽头。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', '迹动作库', 'https://github.com/DaYZ316/Ji/blob/main/scripts/exercises/definitions.mjs', '迹项目贡献者', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', '独立整理中文名称、分类及动作模式说明；英文名称用于检索', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('d87681e5-8aee-54a8-a3e4-ff418d52e790', '提肩胛肌拉伸', 'Levator Scapulae Stretch', '提肩胛肌拉伸', 'levator scapulae stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '坐稳并放松肩部，头轻转向一侧。
下巴小幅朝该侧腋下方向靠近。
保持舒适呼吸，缓慢回正后换侧。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', 'wger / Left levator scapulae stretch', 'https://wger.de/api/v2/exerciseinfo/1013/', 'Miroslav Mazel (imported from Feeel)', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z'),
('e580a28b-59fd-5f2a-a467-5e829682794d', '颈后侧轻柔拉伸', 'Back Neck Stretch', '颈后侧轻柔拉伸', 'back neck stretch', 'SYSTEM', 'ACTIVE', 'STRETCHING', 'DURATION', '轻收下巴并小幅低头，避免用手按压头部。
坐直，肩部放松。
轻收下巴，小幅低头。
停留在温和牵拉处，不用手按压头部。', '拉伸感应温和且可控制，不把疼痛作为有效标准。', '屏住呼吸、强压关节或依赖同伴突然加力。', 'wger / Back neck stretch', 'https://wger.de/api/v2/exerciseinfo/1010/', 'Miroslav Mazel (imported from Feeel)', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程', '2026-10-27T00:00:00Z', '2026-10-27T00:00:00Z');

insert into exercise_alias (id, exercise_id, name, normalized_name) values
('c3f74ef8-7ccd-5f6b-a915-4218a7a475cb', 'f71cbe4d-07ba-573f-a93a-afbcc7c85460', '平板杠铃卧推', '平板杠铃卧推'),
('011cd87a-b4dd-5fc3-ab85-e3818169da90', 'f71cbe4d-07ba-573f-a93a-afbcc7c85460', '平板卧推', '平板卧推'),
('85eccd21-1941-5f0f-afb2-8f12ad077963', 'ac0cb9e6-6655-5403-a4e7-2a6bf6017fa4', '上斜卧推', '上斜卧推'),
('f56da6e7-23b5-51b9-a083-d6b9632e8aeb', '14cbe4f9-871e-55f7-a770-d60993e4a1b9', '平板哑铃卧推', '平板哑铃卧推'),
('b69da063-c89d-590f-a0c7-c2c6a0fe4135', 'e6e4a642-d861-56a4-ae2e-e2404003ef47', '坐姿推胸', '坐姿推胸'),
('1785057c-5d94-5eec-a737-46ef7b501751', 'e6e4a642-d861-56a4-ae2e-e2404003ef47', '器械推胸', '器械推胸'),
('25400e57-f2b7-52c8-abba-3007279e6f2c', '3508bbfb-b9dc-5e61-a75d-dc699077d289', '龙门架高位夹胸', '龙门架高位夹胸'),
('45bc3416-f381-5f16-a808-9a4657ce2ef7', '0c21ff78-2ab0-5821-acfe-c162d77d7767', '龙门架低位夹胸', '龙门架低位夹胸'),
('2408f1a1-3e9f-58af-a275-46ba0b52b38c', '0ac44d63-2312-528d-a9d8-ae9b6948eb65', '龙门架平位夹胸', '龙门架平位夹胸'),
('3a02984f-ed9d-5703-a11a-9c75e1c916a7', '43fdf654-bca7-5dbf-ac79-5f95375c8b3c', '蝴蝶机飞鸟', '蝴蝶机飞鸟'),
('eaf27411-939c-5c9f-a2a2-540f08da1c46', '43fdf654-bca7-5dbf-ac79-5f95375c8b3c', '器械夹胸', '器械夹胸'),
('a9d5b7d5-907d-56d0-a414-5f29613ee2cb', '41c7a3f0-da47-5119-a67e-80102ef293be', 'Machine chest fly', 'machine chest fly'),
('e44aa9d9-5359-53b3-a319-90a1a039654d', 'b903958f-543c-561b-a74c-0fcf9a15d634', '俯卧撑', '俯卧撑'),
('dbff42c0-694f-567d-ac93-789160e06070', 'b903958f-543c-561b-a74c-0fcf9a15d634', '俯卧推撑', '俯卧推撑'),
('a718f6c3-fe23-56ed-acb3-15d981c06f22', 'b903958f-543c-561b-a74c-0fcf9a15d634', 'Push-Up', 'push-up'),
('95376240-05a7-5bc2-a919-3db4c23e1dd6', '814de74c-30e6-5d9c-a6cc-3256ad91a3f4', 'knee push-ups', 'knee push-ups'),
('1721e2f2-4a5d-5b1c-abef-a4058d0b64c7', 'd1b47fc4-4c81-50bc-a233-4797f1f5b1e4', 'Push-Ups | Incline', 'push-ups | incline'),
('cc7692e9-8d40-5171-a80c-af9b6bd61833', 'bd03dae5-4de2-5f7b-ac18-6b3ccbad2b41', 'Push-Ups | Decline', 'push-ups | decline'),
('7cb05bd3-0dda-5dff-ad94-4f66e2c147c4', '09731c50-a8ef-591b-a7ac-2a7025f685d9', 'Diamond push ups', 'diamond push ups'),
('8a4998e0-0c4c-5395-ae7d-2665cd50f4e0', '35ff187a-414f-524a-ada5-2a136c4abd6f', 'Push-Ups | Parallettes', 'push-ups | parallettes'),
('50eacc64-ad98-5b63-ac59-4f47d9005704', '8259b704-9c4b-5a01-a6bc-eb68dd96b601', 'One armed push-ups', 'one armed push-ups'),
('c0a52581-720e-5b88-a760-e6038e71249f', 'bf7fc3b9-0402-526d-aa5e-8258e9fa8152', 'Push-up rotations', 'push-up rotations'),
('d3affdbb-c4e0-5517-a376-ac41ab7b79d5', '05d49008-f90b-5825-ae98-997d0dc4a0d4', '杠铃肩上推举', '杠铃肩上推举'),
('583745f1-7388-542e-a1de-3df30490e39e', '05d49008-f90b-5825-ae98-997d0dc4a0d4', '杠铃实力推', '杠铃实力推'),
('893c6493-bc51-5afb-a2e8-b2de372f4b2e', 'a31dd135-6dd7-54d0-a03e-02036a2748d5', '坐姿哑铃推肩', '坐姿哑铃推肩'),
('f7c10ea4-d3cc-5471-a03b-d14b8f8ecb7a', 'a31dd135-6dd7-54d0-a03e-02036a2748d5', 'Shoulder Press, Dumbbells', 'shoulder press, dumbbells'),
('c355b05d-f59c-554d-a10c-1c4c398b5c73', 'aad4f406-d177-59f8-ab00-ff39b3e23da8', '阿诺德推肩', '阿诺德推肩'),
('f9b4d24b-8500-5efd-a72c-2c62bb85b586', 'd9cc47fc-9ece-5c22-a0bb-aa99cb1ad118', 'Single-arm dumbbell shoulder press', 'single-arm dumbbell shoulder press'),
('77ecb08e-7e17-5311-a7ca-d69b61f24173', 'e52faae0-6337-5a1c-a785-cd0c3bb01dfa', 'Shoulder Press, on Multi Press', 'shoulder press, on multi press'),
('95d82538-3fa1-55c3-a1e5-5ad2a3bc74f4', 'a1324894-bdaf-56b2-a8ea-20e0c61930a4', 'Shoulder Press, on Machine', 'shoulder press, on machine'),
('6ca53590-dcbd-5b44-a80e-e22ebbb9c6b6', '38b9a613-a6c2-527f-a8ba-5e221f0eed57', 'Landmine press', 'landmine press'),
('8d1f1b39-da22-501d-aaaa-58fda17b4aa4', 'd7aa6fca-c384-5a40-a268-73778c8e2814', '哑铃侧平举', '哑铃侧平举'),
('cba30c98-af33-5b96-a254-e0a8e52f4739', '1a1a3206-4210-5ca2-a7a4-08fac4ce6b57', '绳索侧平举', '绳索侧平举'),
('a8eaed24-9220-59f3-acdc-fe823a6e82d7', '1a1a3206-4210-5ca2-a7a4-08fac4ce6b57', 'Cable Lateral Raises (Single Arm)', 'cable lateral raises (single arm)'),
('e59085fd-91b2-5483-a39d-fbbcf7cd3c6b', '1452ec8d-7ee7-594f-a600-7581d8aa57a6', '哑铃前举', '哑铃前举'),
('964227d3-c463-5e13-a325-9b98f284c3a7', '6f6dee5b-eaef-5e2e-aa65-da4e94f6da69', '哑铃俯身飞鸟', '哑铃俯身飞鸟'),
('ed7474e7-ede7-5ae0-ad24-0fbb248d4a35', '6f6dee5b-eaef-5e2e-aa65-da4e94f6da69', '哑铃后束飞鸟', '哑铃后束飞鸟'),
('e158ba0a-6b19-5183-a72d-bae9545a3663', '4794fe6a-777c-5d5f-ac18-b1bfc1ec4eb7', 'Seated rear delt rise', 'seated rear delt rise'),
('69ef24c9-e756-5bed-adc7-e526c638ff26', '0a60c8d1-1227-5751-a307-8af68aef61f7', '器械反向飞鸟', '器械反向飞鸟'),
('f9caa577-0d1b-544b-a72c-8644df2b4e5f', '0a60c8d1-1227-5751-a307-8af68aef61f7', '器械后束飞鸟', '器械后束飞鸟'),
('1a8171a7-9dd5-5825-af23-77b58b1a73c3', 'b1df2ae3-02a1-52e5-a522-cafee7045be0', 'Band pull-aparts', 'band pull-aparts'),
('2a6b5f60-c7f7-5993-adfa-8a558c46bc94', '535e19d3-24b5-575d-a365-6f706bd0c1f8', 'Upright Row, SZ-bar', 'upright row, sz-bar'),
('ddc2047d-3e38-5fb6-a87f-11988c215847', 'd653eb6d-ea10-5b69-a832-c4d2f46aae88', 'Upright Row w/ Dumbbells', 'upright row w/ dumbbells'),
('0d42e49c-1fec-5504-a3ee-883467374679', '35942ab8-e40c-589f-ad51-6402e0539e53', 'Upright Row, on Multi Press', 'upright row, on multi press'),
('e75cf4f4-6324-54e4-aea0-e9cf13fd5ddc', '02897161-f198-5351-aac7-724fd448bd15', '杠铃划船', '杠铃划船'),
('e2a4179f-62b7-5958-a56c-3a04f9ed8e99', 'b112ac02-a8ac-52bd-a6d9-15c2206ab3bf', '彭德雷划船', '彭德雷划船'),
('4557b68d-7275-57e2-abf8-6838cd4d2807', '240165a9-1965-5b78-a48a-e9f0817ee4a9', '单手哑铃划船', '单手哑铃划船'),
('4c718490-b680-5d54-a18d-1f8a2c76cd75', '240165a9-1965-5b78-a48a-e9f0817ee4a9', 'Bent Over Dumbbell Rows (Single Arm)', 'bent over dumbbell rows (single arm)'),
('7f71abe8-2962-5e54-a008-fd22d5d7337f', 'a8378fc4-00f0-5e7c-a56f-f1365b40135f', 'Dumbbell rear delt row', 'dumbbell rear delt row'),
('9de060c9-3dd0-5a35-ae47-dc96a3769fbb', '4a6ccc33-a12c-52a3-aa12-2c362bfe850b', 'Rowing, T-bar', 'rowing, t-bar'),
('92b7fcdb-77f5-5b5f-ab0b-ce0a535a2e06', '206bf972-c9b8-5d98-a74c-09c859cc72e8', '坐姿划船', '坐姿划船'),
('fd5d7b13-7cb1-579d-a7fa-7e6c5bf47b68', '206bf972-c9b8-5d98-a74c-09c859cc72e8', '低位划船', '低位划船'),
('99e9be81-c19d-56f2-aeca-03d4a2cc4ebe', '5afc641d-e215-521f-ab92-c987bafdd50c', 'Long-Pulley, Narrow', 'long-pulley, narrow'),
('addc7fb9-adb1-5376-a3e6-167bbdd34f03', '7e9d60d3-2a47-5eb2-a8d7-9b55d3290c61', '高位下拉', '高位下拉'),
('5371129f-98ee-5f53-a20c-dfb900cf0f7a', '7e9d60d3-2a47-5eb2-a8d7-9b55d3290c61', '坐姿下拉', '坐姿下拉'),
('5d93bd43-4ffc-5dbe-ab31-783206f6bb78', '7e9d60d3-2a47-5eb2-a8d7-9b55d3290c61', '宽握下拉', '宽握下拉'),
('e829a268-e60e-52d8-a4c4-579e6d162953', '389b4fbf-528b-57cc-a6ba-4e2cdc3e83ae', 'Neutral-grip chest pulldown', 'neutral-grip chest pulldown'),
('abcf1e8b-a26a-54ca-a6e2-3b1d76c024f9', '78a9d0ad-03a2-5137-aae2-b1821cb557b7', 'Single-Arm Lat Pulldown', 'single-arm lat pulldown'),
('ca2c351a-f63d-567e-a9c4-fcf130b320d0', '29ed0f7d-a1d8-5ff9-a3bf-f118ff2aaacd', 'V杆下拉', 'v杆下拉'),
('9b4066b5-640f-5264-a8b0-090c5685eb0a', '37b4cceb-8d7f-5354-a4af-b46a598ccc2c', 'Incline bench pulldown', 'incline bench pulldown'),
('32d74936-3df3-5838-ad56-b25a20f2c9c0', '5c9be836-6d0e-5035-a2b2-4fdd1e0f7572', '引体向上', '引体向上'),
('2bc29dfa-e9be-58c4-a89a-2b44fc3a6af6', '1b3252fe-472e-5983-a278-80540145c76c', '反手引体向上', '反手引体向上'),
('ea0824c9-d628-5179-a32f-6daae1908cfb', '8ede0f62-2593-5ee4-a6b5-5391f93b370b', 'Archer Pull Up', 'archer pull up'),
('639a9909-b0b4-54ca-ab86-0ac39fb2fa37', '0ef1c4b5-0957-5396-a42c-cefe3cfa52b2', 'commando pull-ups', 'commando pull-ups'),
('6d1acfe8-53b0-58c7-ac7c-f110d8170fbf', 'b0535341-9b3b-5488-ab95-19db599f93c7', '澳式引体', '澳式引体'),
('3d8ce355-4939-511f-a627-cb05f2dd13bf', 'b0535341-9b3b-5488-ab95-19db599f93c7', '水平引体向上', '水平引体向上'),
('d90a2d47-8011-5f77-a7ac-257d702d76fc', '3b12f6d0-a91b-5bf7-abdc-0daee73c2fd8', 'Straight-arm Pull Down (bar Attachment)', 'straight-arm pull down (bar attachment)'),
('b4a2fe70-749c-5d00-a94e-5bc3dbeea4a7', 'c6a3c2a9-ed2b-5528-a631-23d2fb8a7475', 'Straight-arm Pull Down (rope Attachment)', 'straight-arm pull down (rope attachment)'),
('2cd96239-d7b7-58bd-a769-dbfff2da5590', 'b8ae50f6-9aef-5f5b-a452-a51528299fcf', '绳索面拉', '绳索面拉'),
('2ba4e36a-a485-5d8b-acae-72afcfb7c991', 'b8ae50f6-9aef-5f5b-a452-a51528299fcf', '面拉', '面拉'),
('43dc0102-62fd-5f0d-aa0e-4fa7e8ebb857', '5cd66774-420d-5632-a877-8cb80d608a17', 'Shrugs, Dumbbells', 'shrugs, dumbbells'),
('b0b36162-0b41-5855-abec-e434c2d3479d', '26863384-7f4d-57e2-a836-baa14897c1b8', 'Shrugs, Barbells', 'shrugs, barbells'),
('891abf58-a354-5b7b-a6be-f9659d375089', 'af21b056-e13a-5e08-a477-7af552d5a02f', '杠铃二头弯举', '杠铃二头弯举'),
('dd89a919-a617-5fbc-a3fc-de3cfa76cd43', 'cd09f1e4-4b48-515b-a9b8-01b61763cf6f', 'EZ杆弯举', 'ez杆弯举'),
('2576a4a9-1f39-57eb-a337-61e85c609767', 'ab244a7b-f87e-5d84-a7c7-fd040f291213', '哑铃专注弯举', '哑铃专注弯举'),
('a3f446ca-2c2a-5cbe-aaa5-72ebc6e45579', 'f727898e-24d3-5785-a152-52a083442854', 'Dumbbell drag curls', 'dumbbell drag curls'),
('f1a8a3f9-0449-5ffe-a7cb-02466aa66395', 'f374c9ae-6973-5f87-a257-dd5111a5e71b', '曲杆斜托弯举', '曲杆斜托弯举'),
('e7a71d74-157d-5825-aca9-c884d7e64b97', '2e71c96d-6931-5daf-a214-076ba6370be1', 'one-handed kettlebell curls', 'one-handed kettlebell curls'),
('aed6e5c3-8a22-5065-a93e-113497090179', 'ad4b1c05-a5b0-5641-a848-9a48532086ad', 'Curl with kettlebell two hands', 'curl with kettlebell two hands'),
('806a1b6c-769a-589b-a3d2-011f530a3d70', 'a271e9d7-168e-5497-aaa0-f9611a04d809', 'Zottman curl', 'zottman curl'),
('de676331-6deb-5073-a64d-71580b1e53ad', 'be1509b2-00c8-54af-a010-fcf69c17aec9', '锤式弯举', '锤式弯举'),
('02f710f7-4bc6-572f-a287-9a95866b59ac', '6ab0f9ed-bb75-546a-a32d-52c13ad5433b', 'Reverse Preacher Curl (Close Grip)', 'reverse preacher curl (close grip)'),
('4d41d333-f480-54f2-a90f-e21d4a3692a3', 'cb634316-9357-5f50-a177-0052c2c3cbbf', '碎颅者', '碎颅者'),
('c97aa2c9-6d49-51f3-a26e-f8ab389c1319', 'cb634316-9357-5f50-a177-0052c2c3cbbf', '曲杆仰卧臂屈伸', '曲杆仰卧臂屈伸'),
('02ea23b4-2feb-51c7-abe9-d8177c23a674', '13450695-6918-52c1-a83a-30295cc0fe9f', '直杆下压', '直杆下压'),
('ecc1fc1e-6c75-5cbc-aa50-72313e458fed', '88e2288c-2503-5dee-ae51-178f3fc559bc', '绳索下压', '绳索下压'),
('ef843d91-56cc-5f58-acd6-2d28cc8c3625', '88e2288c-2503-5dee-ae51-178f3fc559bc', '绳索三头下压', '绳索三头下压'),
('f7624e9a-b4de-5efa-a95b-93eb82477a32', 'b4a43c8d-06c6-5b4f-a288-70094b9f5671', 'Triceps Dips (Assisted)', 'triceps dips (assisted)'),
('b016b57a-d124-51f3-ad6a-84de9e1292d8', '988c939d-7007-5f6f-a2b0-d9e8629cce6b', '高杠深蹲', '高杠深蹲'),
('1fa60b1a-4a4a-556c-ab88-a6cc03fd304f', '501264cc-4a31-5da0-a359-ba80e56ecc37', '低杠深蹲', '低杠深蹲'),
('984cf361-d0ca-58fb-ac0f-cdeea581a2a5', '6229f2a2-d040-5487-a7cf-0a685009ddc3', '哑铃高脚杯深蹲', '哑铃高脚杯深蹲'),
('8b6894e8-27d1-5af9-a4b7-ba15643f561a', '6229f2a2-d040-5487-a7cf-0a685009ddc3', '酒杯深蹲', '酒杯深蹲'),
('d43d3347-f271-532c-a479-963dc598af1a', 'feb638d4-a814-5232-ac22-6ca8c317103b', 'Squats', 'squats'),
('cb19e49c-43eb-52bf-a2ab-839ed2cade86', 'a1ee4170-f088-53f3-ad4f-1f4313dfdb89', 'Box squat', 'box squat'),
('c82b4bd7-1d92-5f93-af22-f6feded61655', '747927ba-a3c1-503f-a48c-09f73d307f30', '哑铃保加利亚分腿蹲', '哑铃保加利亚分腿蹲'),
('de5087e4-414e-5c20-ada1-1c40b825a688', '747927ba-a3c1-503f-a48c-09f73d307f30', '后脚抬高分腿蹲', '后脚抬高分腿蹲'),
('a2ce490b-adfd-564d-ae96-0082a8720993', '5952c7ad-b028-5fe5-a4ed-098f4f6bd236', 'Reverse lunges', 'reverse lunges'),
('8987e196-06f1-5cee-a218-ba02e14c89fc', 'aa519802-ad63-57ed-a1d7-2c82e1e7ffa4', '45度腿举', '45度腿举'),
('4b3e5a09-254b-5997-a2b8-f7329ee8c0f6', 'aa519802-ad63-57ed-a1d7-2c82e1e7ffa4', '斜板腿举', '斜板腿举'),
('982f35c8-169a-5f29-a3a9-3037da6a70ed', '6909f2c2-302c-5a4e-a291-282b351b2b77', '坐姿器械蹬腿', '坐姿器械蹬腿'),
('06fa84bb-6d91-577b-a8dc-ed5cb40c34f3', '6909f2c2-302c-5a4e-a291-282b351b2b77', '坐姿腿举', '坐姿腿举'),
('c4d5f190-fa1c-571a-ac14-a9fc922d5696', '0a81b59b-a35d-541e-a7f3-4c4f8e3e3c82', 'Single leg press', 'single leg press'),
('d9606ec6-0119-5812-af2f-eb82c0274ddf', '56b10ace-e629-5951-ac95-0c43a7ec9984', '坐姿腿伸展', '坐姿腿伸展'),
('cb96ae9a-fd21-54e0-a9d9-fdc8e235a3ab', '56b10ace-e629-5951-ac95-0c43a7ec9984', '腿屈伸', '腿屈伸'),
('0b223e2e-5031-56ff-a08e-eb167005f457', '57d072cb-95da-5bae-a576-0ecb0a99fc8a', '罗马尼亚硬拉', '罗马尼亚硬拉'),
('5db3a0ff-f597-5d74-a0e7-ec9f4e7aa442', '57d072cb-95da-5bae-a576-0ecb0a99fc8a', 'RDL', 'rdl'),
('de2b45b1-955b-5e5c-a8dc-0c24376ea1f7', '0df396bb-c024-5c6e-ad90-ac392df37e38', '杠铃体前屈', '杠铃体前屈'),
('21009e54-39a2-5a1c-a632-4d1f15c5b333', '3b6b41ab-8d7c-517e-a198-17c32fc72217', '绳索胯下拉', '绳索胯下拉'),
('8b373e31-9883-5e50-ae1a-832bd33f79eb', '3b6b41ab-8d7c-517e-a198-17c32fc72217', 'Cable pull through', 'cable pull through'),
('da47d62f-a6d4-5dbb-aa2f-41e2c721d7d0', '9e7cc5d1-7ec8-5f0a-a4a0-a01a3aff32c2', '传统硬拉', '传统硬拉'),
('8740f7fe-bc89-564b-a418-3e2bcc2cef3b', '9e7cc5d1-7ec8-5f0a-a4a0-a01a3aff32c2', '杠铃硬拉', '杠铃硬拉'),
('af4a3a7d-8865-5066-ab71-19c071c1f068', '787260da-2acc-5e54-a092-c739406dc72d', '陷阱杠硬拉', '陷阱杠硬拉'),
('795ba809-9aba-50c3-abb3-0ed81e20a655', '1a1aea14-53c7-581b-a15d-1a759f402bce', 'Kettlebell deadlifts', 'kettlebell deadlifts'),
('28160517-5319-56a2-a074-df8a91a970c6', '44dcef7f-2e39-5012-a641-2c1a82f8d357', 'Dumbbell sumo deadlift', 'dumbbell sumo deadlift'),
('37502973-4a76-5d82-a7cc-0995a1527e59', 'b0783656-990f-552c-a286-9bd0e85a4367', 'kettlebell sumo deadlift', 'kettlebell sumo deadlift'),
('12a85146-d85e-50de-a53f-6c754d4b0156', 'c7826950-9e12-5018-a7e6-97fa69511469', '俯卧腿屈曲', '俯卧腿屈曲'),
('b105b457-5811-5746-a8cc-b0603162b544', 'c7826950-9e12-5018-a7e6-97fa69511469', 'Leg Curls (laying)', 'leg curls (laying)'),
('859a60f0-a0f2-5b2a-a03f-aaac765cd6a5', '853996cc-5dae-5f41-aa7e-4c5b71aae3e7', 'Leg Curls (sitting)', 'leg curls (sitting)'),
('9295bc68-0dc2-5828-ad37-859924c56c55', '93172f54-0eda-5f86-ae18-86aa6ae9b00e', 'Leg Curls (standing)', 'leg curls (standing)'),
('a757b8a0-2ed6-5f62-a1be-62e7d70d14e0', '41bfebd1-052a-54c4-a0bf-6cbe91a06275', 'Single-leg hamstring curl', 'single-leg hamstring curl'),
('4408cc8c-d008-5f46-a922-7ec1da497e10', '4e6935c8-5cc2-5f3a-a9cd-fecaa79d224b', 'Glute-Ham Raise', 'glute-ham raise'),
('489611ce-ffeb-5e60-a62b-bb6e9db2b095', '6639c98e-c348-5b6d-a6f5-abc01e111e25', '杠铃臀冲', '杠铃臀冲'),
('c9f027cd-2840-59fc-a737-cbc062f55982', '6639c98e-c348-5b6d-a6f5-abc01e111e25', '臀推', '臀推'),
('efbdef75-4238-5e3a-a14e-d04b50163b00', '3426605d-ab98-549d-ae96-c8b9dfec90e5', '臀桥', '臀桥'),
('dbf7ba5c-9bd9-5e96-acaa-526cacf4f76a', '58aff3ab-a41a-50a2-a83a-15927cb4b576', 'Cable glute extension', 'cable glute extension'),
('31d517a8-8657-5d5b-afd1-fa22d8461e0b', '3a5da8da-1e84-5561-abd0-f14621b09bd1', 'Machine glute extension', 'machine glute extension'),
('3ee2656b-25e0-55ec-a4b7-59ac9fffadb1', '2b101de0-fccd-5f51-a680-c6f1b481b14c', 'Kneeling kickbacks', 'kneeling kickbacks'),
('3d18eeee-fb2c-59a8-a5d4-f33885755344', '2dce9796-afd7-5ff3-a134-46b2c903022e', '坐姿髋外展', '坐姿髋外展'),
('aa948c84-7456-5d42-a8db-5fb57b1b29d9', '2dce9796-afd7-5ff3-a134-46b2c903022e', '髋外展机', '髋外展机'),
('a6197061-b305-5e83-a5c9-bb7275e26768', 'a1f790b4-0177-53b9-a67e-be1864275430', '坐姿髋内收', '坐姿髋内收'),
('01bd4e69-95ef-5f7b-a5ea-44a4a457e87e', 'a1f790b4-0177-53b9-a67e-be1864275430', '髋内收机', '髋内收机'),
('8bc6dcce-a211-5f23-ad6c-a17dca45b9ea', '90c10c40-0d93-57d3-a93a-bfd9613f4e7d', '山羊挺身', '山羊挺身'),
('64457be5-557a-576d-a28d-1d35213ff291', '90c10c40-0d93-57d3-a93a-bfd9613f4e7d', '背部伸展', '背部伸展'),
('8dadafbe-107f-5484-aca2-e004ec0879d9', '8bfd1e85-50b5-5ab0-a0d8-a9ea53ac028a', 'Calf raises, one legged', 'calf raises, one legged'),
('21daa9db-4bbb-56bf-ad41-be615e89ec95', 'eef15c28-2c0f-5fe1-a069-08af50ba7748', 'Wrist curl, dumbbells', 'wrist curl, dumbbells'),
('cb795bc6-0d26-5b3a-adf4-7d2002e3ded1', '1e5c6d60-c6d3-5175-a7fe-ea9d6c5454c5', '卷腹', '卷腹'),
('20bfc6b8-f699-5298-a72b-d11d280daa7d', '96a1fb80-f22e-5f2c-ada8-1fe1e4ba0c27', 'Ball crunches', 'ball crunches'),
('e1aba155-434c-5360-aede-24e4159ce14e', '5178ac7b-5da7-5197-a452-f00317e5165e', 'Reverse crunch', 'reverse crunch'),
('67157e02-fe15-5ded-a516-2681483c30a1', 'dd970ff5-1d40-5da6-abaa-6448ba87e412', 'bicycle crunches', 'bicycle crunches'),
('212ca6d2-4824-529c-ade0-ecd4abf5a2ba', '492cc91d-cdec-54a4-aab3-485c2caf8a5f', 'Leg Raises, Lying', 'leg raises, lying'),
('712f5c70-fabd-5f80-a783-f272c01ea1b2', 'e3956558-46fa-539a-ab7b-662695891d41', '悬吊举腿', '悬吊举腿'),
('acf67822-e811-5b92-a017-c91b1ce2830e', 'a74ca70f-7993-5b67-aab6-6a7f95b3e52b', 'Dragon-flag', 'dragon-flag'),
('3718b706-edf1-5cae-a38a-04acace50755', '07d34d00-5ddb-545f-a394-18fdad62f18e', '平板支撑', '平板支撑'),
('fcaba1b3-dd02-564b-a1e3-a355453f754d', '98c30d6a-ecfc-5392-a254-f46e07356489', 'High plank', 'high plank'),
('aa937627-5e37-53e4-a700-54c2fc104273', 'ad552b6c-d127-5ae5-ae83-744f5b15f6c0', 'L Hold', 'l hold'),
('c69f74eb-638b-5c5c-ab47-ab2200983104', 'c29e7c0f-3187-5564-ab7f-abdf22712c32', 'TRX roll out', 'trx roll out'),
('85ad0b56-b797-57ae-a847-e7c951064db8', '242f8324-cbbe-5fff-ac72-54345091ac58', 'Medicine ball twist', 'medicine ball twist'),
('55d96386-ea03-5258-aa33-1f2a332fd484', 'c8f5fa5f-1338-5e05-adfe-4cff7bef24df', '帕洛夫推', '帕洛夫推'),
('9e0b3f82-70f2-554e-ab1c-85c76dd4799e', 'c8f5fa5f-1338-5e05-adfe-4cff7bef24df', '抗旋转推', '抗旋转推'),
('2e5b9ca1-e664-5e39-a38f-1f330913d954', 'c8360f16-4ce1-5b10-af85-7a715ac8ee72', '哑铃农夫走', '哑铃农夫走'),
('d74df0be-27d5-590d-ad13-49b6eb32f61d', 'c8360f16-4ce1-5b10-af85-7a715ac8ee72', 'Dumbbell farmer''s carry', 'dumbbell farmer''s carry'),
('5f6985f6-48f4-5aff-adbc-2505cf177aa7', 'c6729e97-3c4a-54a5-a310-532fe2723524', '双手壶铃摆动', '双手壶铃摆动'),
('b520b332-790e-539e-a156-105132a8362a', 'c6729e97-3c4a-54a5-a310-532fe2723524', '俄罗斯壶铃摆荡', '俄罗斯壶铃摆荡'),
('35b6a8c2-968b-5c0a-ac28-7d1e0de25acd', 'fc655fac-e4a3-5d8f-a5d5-83e7ceb7892f', 'Clean and Jerk OL', 'clean and jerk ol'),
('a94b5846-ed34-5969-a2d9-62d87feafdb3', 'e0c9b0bb-7301-5d8c-a922-d589cbc74c94', 'Wall balls', 'wall balls'),
('705b7a5d-a47c-5c95-aad1-e31363da29ed', 'a723598f-3b99-5314-a36b-3d1f51ef4afe', '土耳其起身', '土耳其起身'),
('107b6c1a-d9cc-55d1-ad44-0ea9328bbf35', '63a10601-5852-58b7-abe8-3b922d165749', 'Run - Treadmill', 'run - treadmill'),
('e628a2c5-b127-5077-a8cd-5592d4cffb88', 'de888d05-d796-5c98-a4fd-6c33c1cda44b', 'High knees', 'high knees'),
('4addcc35-6b06-5aff-a04a-102f1801c269', '3da2a735-8a8f-51c9-a278-eb16e80994b4', 'Mountain climbers', 'mountain climbers'),
('6229c05a-2498-5906-a812-d35c848e2f7b', '396a36b8-8098-549b-a751-b2fd31be1056', 'No push-up burpees', 'no push-up burpees'),
('2c306973-cf3e-5d8f-a55a-665cb3e56a67', '355a74ef-9ca4-5798-a711-1e028a3be646', 'box jumps', 'box jumps'),
('b1fe4b9b-62a3-50b0-a9a7-ba5bb921fbc9', '9b15c1f5-3993-5e3b-a282-c784e8b00709', 'Skipping - Standard', 'skipping - standard'),
('e5fec812-c529-55d3-a5e2-1d4b88565420', '9c39f2f4-c2c0-5737-afe5-0edff92f376f', 'Forward arm circles', 'forward arm circles'),
('e3df36a3-e526-5bbb-a8b7-b805df0e9796', 'e61ce116-4f00-510b-afc5-b28f2f180e8a', 'Yoga exercise: Cow-cat', 'yoga exercise: cow-cat'),
('2b04cd19-8662-541c-a49a-6c4d16aeffee', 'b042ea15-ce62-54c0-a6e0-257f87091024', 'Quadruped thoracic rotation left', 'quadruped thoracic rotation left'),
('03b9657b-6423-5704-ac22-a407ac3a7355', '4ac25068-abca-5891-a6a9-60308ad7f864', 'Shoulder dislocates', 'shoulder dislocates'),
('5a0f2968-1388-562c-ab4c-1538f999f388', '4db6339e-a5af-520b-a43f-7117d04097ca', 'Cossack squat', 'cossack squat'),
('c7f206ae-e80d-5be4-a7b0-b40b768bdc11', 'd135fc3b-352e-5fe4-a1f7-0f114bc7c4c2', 'Tibialis raises', 'tibialis raises'),
('81529af7-6eee-5433-ad80-6b4719cc1464', '3b332411-19c6-582b-a05c-9426040741a1', 'Elevated prayer stretch', 'elevated prayer stretch'),
('5af35e9b-6ae0-545e-aa42-a2ab0ccf3c1b', '1f311991-caf5-5dfc-a49e-3cfc6ae8aa81', 'Child''s pose', 'child''s pose'),
('2a9ba837-69c1-5d3b-a35b-148b8c4b3e43', '6ca67c1f-c1f0-5752-a641-e582d66e010e', 'Triceps stretch left', 'triceps stretch left'),
('74ef9a4c-22f8-51e8-ab8f-3447bb3255b5', 'e80ef44f-a833-5fc6-a971-838e3ac0f9ad', 'Standing biceps stretch left', 'standing biceps stretch left'),
('7e0c8a1a-f246-5946-a40d-cf46e773b001', '43035765-d2df-565e-a703-10ceb6727147', 'Single Leg Hamstring Stretch', 'single leg hamstring stretch'),
('26d2919b-f630-52a5-a3db-afc46c31ad93', '2063d218-1e6f-5906-a07e-39a929d0bac0', 'Sit & Reach', 'sit & reach'),
('4bc54a46-5cb8-542a-a4e1-0ca2fd4a111d', 'd36e00d6-0b81-556a-ac3d-ed9b4d10e93f', 'Knee to Chest Stretch', 'knee to chest stretch'),
('b65479de-a62a-53d1-a031-c2fc340daf9f', '295601d1-aa4c-51ae-a21b-3a247b3b87fa', 'Sitting Calf Stretch (Dorsiflexion)', 'sitting calf stretch (dorsiflexion)'),
('49022c49-d249-5580-a5bd-11f1bd5be440', 'd87681e5-8aee-54a8-a3e4-ff418d52e790', 'Left levator scapulae stretch', 'left levator scapulae stretch'),
('8d71ef38-d0f9-5ff1-aece-70a06c0e6e7b', 'e580a28b-59fd-5f2a-a467-5e829682794d', 'Back neck stretch', 'back neck stretch');

insert into exercise_muscle (id, exercise_id, muscle, is_primary) values
('d72ade13-7d15-5d56-a59f-56f0d73d12e5', 'f71cbe4d-07ba-573f-a93a-afbcc7c85460', 'CHEST', 'true'),
('ef8f18d3-6e12-57cb-a836-9f7539c1cf75', 'f71cbe4d-07ba-573f-a93a-afbcc7c85460', 'TRICEPS', 'false'),
('1da3937f-f9ef-5eef-a553-9ee8455e3af2', 'f71cbe4d-07ba-573f-a93a-afbcc7c85460', 'SHOULDERS', 'false'),
('70e4a4fe-db7f-51a8-ace5-a283d6f42155', 'ac0cb9e6-6655-5403-a4e7-2a6bf6017fa4', 'CHEST', 'true'),
('2253bdb8-34c2-58ca-ad52-e35be831e231', 'ac0cb9e6-6655-5403-a4e7-2a6bf6017fa4', 'TRICEPS', 'false'),
('18a1e89a-8dc2-59b6-ac8a-077d2688ad81', 'ac0cb9e6-6655-5403-a4e7-2a6bf6017fa4', 'SHOULDERS', 'false'),
('e15af48b-5950-5bb6-ac61-4e895de56cfd', 'c54fa539-b87d-54a7-a2c6-ddc0705f4e99', 'CHEST', 'true'),
('6fb25d88-b71f-58d2-af1c-2e917134d559', 'c54fa539-b87d-54a7-a2c6-ddc0705f4e99', 'TRICEPS', 'false'),
('5a5b216c-820b-5b58-a391-fc4053e5b7e3', 'c54fa539-b87d-54a7-a2c6-ddc0705f4e99', 'SHOULDERS', 'false'),
('a21dff52-7ba6-502f-aaed-1d38842877e3', 'bff1ebaf-b8ea-524c-a7ff-62ecc349dced', 'CHEST', 'true'),
('247f9499-c58b-5122-abad-ef3930ec0f5d', 'bff1ebaf-b8ea-524c-a7ff-62ecc349dced', 'TRICEPS', 'false'),
('4d579ea5-5f0c-5756-ae1c-77e709e65222', 'bff1ebaf-b8ea-524c-a7ff-62ecc349dced', 'SHOULDERS', 'false'),
('8834a3a4-a525-513a-a3fc-6f33fa8e0ef9', 'f4e45219-7171-5356-a708-c6900aa91b55', 'CHEST', 'true'),
('81af5323-ea47-5a95-a0a4-1339ce46d141', 'f4e45219-7171-5356-a708-c6900aa91b55', 'TRICEPS', 'false'),
('20107b68-3e92-576c-a7e1-c82d58bae414', 'f4e45219-7171-5356-a708-c6900aa91b55', 'SHOULDERS', 'false'),
('48ad6b3b-710c-545e-af58-ad3dc05bd52f', '047b8054-dbd7-59e8-a0d6-9969a74fa67e', 'CHEST', 'true'),
('2839492b-8e5c-5bf4-af8c-41f0dc4252f3', '047b8054-dbd7-59e8-a0d6-9969a74fa67e', 'TRICEPS', 'false'),
('767c21dc-77c1-5e59-a1f0-7c59b5254825', '047b8054-dbd7-59e8-a0d6-9969a74fa67e', 'SHOULDERS', 'false'),
('613eed2e-de1a-5853-a573-3abd065fa570', '7dcf2c65-57ec-5e2a-a795-ecc3f6aaf816', 'CHEST', 'true'),
('49914315-4bda-59d0-aa3a-07e27ca8f708', '7dcf2c65-57ec-5e2a-a795-ecc3f6aaf816', 'TRICEPS', 'false'),
('5cd79ed4-e80b-5a77-a39f-5ad74f55c2bb', '7dcf2c65-57ec-5e2a-a795-ecc3f6aaf816', 'SHOULDERS', 'false'),
('bfddd239-63bb-5f87-a815-93e2acc5d3e7', '19966c16-fce8-5a32-af17-51d933fc55db', 'CHEST', 'true'),
('01a33d49-de51-5d64-adb4-ebdac63f8701', '19966c16-fce8-5a32-af17-51d933fc55db', 'TRICEPS', 'false'),
('dc54c994-68e6-5777-a032-7e0162f88df4', '19966c16-fce8-5a32-af17-51d933fc55db', 'SHOULDERS', 'false'),
('63383299-81c2-562f-a0ec-f5725c214c52', '14cbe4f9-871e-55f7-a770-d60993e4a1b9', 'CHEST', 'true'),
('2fb5e7e8-78d1-553d-ae7a-0577d60afe40', '14cbe4f9-871e-55f7-a770-d60993e4a1b9', 'TRICEPS', 'false'),
('186cad93-47af-5569-abf0-7a5eb36c64fe', '14cbe4f9-871e-55f7-a770-d60993e4a1b9', 'SHOULDERS', 'false'),
('d3340845-e398-5739-a904-3d52841abfe1', '92c257de-2878-5f5f-a5d1-9de5366eec7e', 'CHEST', 'true'),
('f26b653a-f78d-5ef9-a6b2-987f783ecc75', '92c257de-2878-5f5f-a5d1-9de5366eec7e', 'TRICEPS', 'false'),
('af524acc-b0cd-5baf-aaa3-89a202847c4e', '92c257de-2878-5f5f-a5d1-9de5366eec7e', 'SHOULDERS', 'false'),
('c3277bc9-b73e-54c9-a24a-3271a2ef646e', '750299ed-7b4f-581e-a84f-22a346008241', 'CHEST', 'true'),
('3d34eb96-24f5-5520-a92a-3a4746e6077c', '750299ed-7b4f-581e-a84f-22a346008241', 'TRICEPS', 'false'),
('f036bb0c-d8f1-5cb4-acbb-117d4d0d571d', '750299ed-7b4f-581e-a84f-22a346008241', 'SHOULDERS', 'false'),
('0b0f1d4a-2caa-579d-a27b-77da62bbc361', '0c2d9749-506d-52a3-a72b-5c0bb735775b', 'CHEST', 'true'),
('e28708ec-0f7d-56e7-ad39-9369714cc51f', '0c2d9749-506d-52a3-a72b-5c0bb735775b', 'TRICEPS', 'false'),
('2ff16839-00cf-5554-a7a4-c10e0081e1b0', '0c2d9749-506d-52a3-a72b-5c0bb735775b', 'SHOULDERS', 'false'),
('44b06ffb-66d5-5e61-a49a-6abc2932fa57', '294760b7-c7fe-59e5-a23d-27a2c24a0c2b', 'CHEST', 'true'),
('1f75b006-a408-5fd5-a331-12c109de1caf', '294760b7-c7fe-59e5-a23d-27a2c24a0c2b', 'TRICEPS', 'false'),
('321e529f-457d-5ff9-a3ee-75ef18b478e5', '294760b7-c7fe-59e5-a23d-27a2c24a0c2b', 'SHOULDERS', 'false'),
('2500a071-5cd1-5191-a42a-5917b1fc5d31', 'cd3b547c-5f2d-5b2f-ad85-d16ff26319b0', 'CHEST', 'true'),
('336a6cb6-7cea-54dc-a51e-031feaa9e347', 'cd3b547c-5f2d-5b2f-ad85-d16ff26319b0', 'TRICEPS', 'false'),
('21d8c41a-9f92-5114-ab03-934377d9a6ea', 'cd3b547c-5f2d-5b2f-ad85-d16ff26319b0', 'SHOULDERS', 'false'),
('e08ace6b-fdae-5e0b-a0e7-f8974555c848', '862172ff-4e02-51e9-abf4-55aa928f3c69', 'CHEST', 'true'),
('15bcd9bc-e217-554d-a174-1d0ebd50fdcf', '862172ff-4e02-51e9-abf4-55aa928f3c69', 'TRICEPS', 'false'),
('f577db7a-1709-5dab-a959-be8fe22ea6ba', '862172ff-4e02-51e9-abf4-55aa928f3c69', 'SHOULDERS', 'false'),
('2015efe7-41ed-5279-a3f9-d0c9b6a89b0e', 'a3abcb4a-fd0d-5bda-a95c-4787481877d8', 'CHEST', 'true'),
('c4dc5413-4aea-5176-aa5b-341be3d1262c', 'a3abcb4a-fd0d-5bda-a95c-4787481877d8', 'TRICEPS', 'false'),
('8f6d1e5a-f124-5cf8-ac93-58c2d749c03c', 'a3abcb4a-fd0d-5bda-a95c-4787481877d8', 'SHOULDERS', 'false'),
('031fe9ab-1ea9-54dd-a8d6-ed496aeecfb4', '1eb80f82-5e7c-5a41-abfe-f8e24bbd9b43', 'CHEST', 'true'),
('cb177b1a-1a3c-586c-a06e-910ed994fc44', '1eb80f82-5e7c-5a41-abfe-f8e24bbd9b43', 'TRICEPS', 'false'),
('39715c25-0df0-5900-ae4c-a9c3d3bfaafd', '1eb80f82-5e7c-5a41-abfe-f8e24bbd9b43', 'SHOULDERS', 'false'),
('87ce5626-3fa0-5456-a180-4dca08a914d7', 'c0861182-c035-5658-aacc-afedfafca585', 'CHEST', 'true'),
('8f386ed6-2cc1-5198-a653-59732598e3a9', 'c0861182-c035-5658-aacc-afedfafca585', 'TRICEPS', 'false'),
('5f976a9c-24a5-5e5a-a236-4b6b98b2baf1', 'c0861182-c035-5658-aacc-afedfafca585', 'SHOULDERS', 'false'),
('a3302603-3dcc-51db-a0f6-8879c4739692', 'c83ca844-682f-56d8-ad30-4e5a9a878530', 'CHEST', 'true'),
('d7159e3a-b1d3-53ed-a06a-7a6b6e6929cd', 'c83ca844-682f-56d8-ad30-4e5a9a878530', 'TRICEPS', 'false'),
('7cb5c5e8-2612-51dc-a670-756012da3cbf', 'c83ca844-682f-56d8-ad30-4e5a9a878530', 'SHOULDERS', 'false'),
('5a9c910f-78bb-5fa7-add7-8775e24702fb', '6b2781a2-d94e-56cd-ab4e-fa8073019311', 'CHEST', 'true'),
('782f9b17-c1e5-5017-a186-8dd8251bebee', '6b2781a2-d94e-56cd-ab4e-fa8073019311', 'TRICEPS', 'false'),
('09ac1a6f-5ede-5fad-a569-c724110dea2a', '6b2781a2-d94e-56cd-ab4e-fa8073019311', 'SHOULDERS', 'false'),
('73137fbd-213d-5ccf-ac04-97d31b20bc26', 'e6e4a642-d861-56a4-ae2e-e2404003ef47', 'CHEST', 'true'),
('522ffd2f-aff9-5af2-ada1-a5bc30eee387', 'e6e4a642-d861-56a4-ae2e-e2404003ef47', 'TRICEPS', 'false'),
('a87c3c2a-f6f6-5dfd-a5ff-1222d8392a40', 'e6e4a642-d861-56a4-ae2e-e2404003ef47', 'SHOULDERS', 'false'),
('5fe601ae-cb78-5afc-ac09-2f33ee02062d', '9cf49296-c528-52e4-a993-f5b296d68009', 'CHEST', 'true'),
('957869fb-5242-599d-a49a-251d05ab6ee5', '9cf49296-c528-52e4-a993-f5b296d68009', 'TRICEPS', 'false'),
('65aa3595-a250-52e8-ac45-66116dadceef', '9cf49296-c528-52e4-a993-f5b296d68009', 'SHOULDERS', 'false'),
('5f9bd301-a2d6-5d5e-a01f-f23a61ef1daa', 'efb1d8a1-4268-5e38-ae4c-3904f100497b', 'CHEST', 'true'),
('c65f2ae0-ff23-5751-ad5a-d04f567eeb34', 'efb1d8a1-4268-5e38-ae4c-3904f100497b', 'TRICEPS', 'false'),
('f7d675d0-511e-5220-a563-15dce9e7585e', 'efb1d8a1-4268-5e38-ae4c-3904f100497b', 'SHOULDERS', 'false'),
('ad715c5a-c297-5122-ad9a-bcf6f1eff766', 'f4f39eac-fd24-5b34-a714-92708cb43ae6', 'CHEST', 'true'),
('06e9c3d5-9e99-57fa-a38e-4c3cbbc3e824', 'f4f39eac-fd24-5b34-a714-92708cb43ae6', 'TRICEPS', 'false'),
('158eba3c-d276-590e-acab-37a0c377ac81', 'f4f39eac-fd24-5b34-a714-92708cb43ae6', 'SHOULDERS', 'false'),
('dc88a062-64b3-5820-a637-bfd3af19524f', '982fdc11-7ea5-5d26-a4b0-69a6c3598bd6', 'CHEST', 'true'),
('c618ce88-ba28-5280-a5d8-b10025a7cccb', '982fdc11-7ea5-5d26-a4b0-69a6c3598bd6', 'TRICEPS', 'false'),
('1b4463f1-1c7f-5246-a64d-22485d68bed9', '982fdc11-7ea5-5d26-a4b0-69a6c3598bd6', 'SHOULDERS', 'false'),
('608f9484-6781-5bf9-a17f-4b0f6ff1259d', '483c87f3-6278-507e-a2ba-2bc2667fcf26', 'CHEST', 'true'),
('464bff6c-369c-573e-a842-cd43e07c79ef', '483c87f3-6278-507e-a2ba-2bc2667fcf26', 'TRICEPS', 'false'),
('2758f23d-c22d-527f-abc3-1c5328d75367', '483c87f3-6278-507e-a2ba-2bc2667fcf26', 'SHOULDERS', 'false'),
('09d0f690-bb20-567c-a0e6-336a151e9584', '15f99f3a-c294-5302-a4ac-fd2abcebefa8', 'CHEST', 'true'),
('aa90bdcc-23c6-5d5d-ade5-68aafaeefb7b', '15f99f3a-c294-5302-a4ac-fd2abcebefa8', 'TRICEPS', 'false'),
('3633d75c-f31c-5540-a47e-deed0f2d949a', '15f99f3a-c294-5302-a4ac-fd2abcebefa8', 'SHOULDERS', 'false'),
('c0db5073-c448-5604-a5b0-448cdab43334', '81d74ab6-9c1c-5c27-aed4-bec2803193ef', 'CHEST', 'true'),
('88c00885-34b2-5fbc-a905-7669c34bfd5b', '81d74ab6-9c1c-5c27-aed4-bec2803193ef', 'TRICEPS', 'false'),
('269a8fe4-6153-5d9a-a08c-90164bc4bd19', '81d74ab6-9c1c-5c27-aed4-bec2803193ef', 'SHOULDERS', 'false'),
('f9ecd8d5-774f-5924-adb8-9055f136911d', 'ecef3745-2185-57ce-a303-ff1a899ca84b', 'CHEST', 'true'),
('90bfcf42-a8bf-583d-ad59-13c95951fa06', 'ecef3745-2185-57ce-a303-ff1a899ca84b', 'TRICEPS', 'false'),
('12837084-77d4-5434-a763-d3f1c317a744', 'ecef3745-2185-57ce-a303-ff1a899ca84b', 'SHOULDERS', 'false'),
('2f4f974c-5889-5d5f-a85b-076c05922d10', '8c2a867f-7dbf-5812-a147-ef52539c655d', 'CHEST', 'true'),
('ad925b7f-923b-5a88-a09c-0b506797ec57', '8c2a867f-7dbf-5812-a147-ef52539c655d', 'SHOULDERS', 'false'),
('379de5ab-d98b-5c30-aa01-28c177951ee0', 'a867971c-259d-5814-a3b6-f1589d3e48bc', 'CHEST', 'true'),
('3bccf4f7-b278-5ea8-a127-6e7aea5c6f63', 'a867971c-259d-5814-a3b6-f1589d3e48bc', 'SHOULDERS', 'false'),
('c606754d-5a27-562d-a0af-38ca91186414', '969b2e8b-dd27-5ab1-abe7-81bfc1707599', 'CHEST', 'true'),
('1beb5044-edfc-55f7-a290-e3840580cb51', '969b2e8b-dd27-5ab1-abe7-81bfc1707599', 'SHOULDERS', 'false'),
('4deae04a-b49c-5ac2-acf3-80ab55193cdd', '3508bbfb-b9dc-5e61-a75d-dc699077d289', 'CHEST', 'true'),
('94b49d1c-647d-5383-a243-009a43c27216', '3508bbfb-b9dc-5e61-a75d-dc699077d289', 'SHOULDERS', 'false'),
('d8a7d9b2-1065-572c-a148-89a346accc42', '0c21ff78-2ab0-5821-acfe-c162d77d7767', 'CHEST', 'true'),
('c4c03fa0-396e-5aee-a9cd-5c658910f7cd', '0c21ff78-2ab0-5821-acfe-c162d77d7767', 'SHOULDERS', 'false'),
('ad0c7968-acc6-59fa-ae3b-fbd9719d1529', '0ac44d63-2312-528d-a9d8-ae9b6948eb65', 'CHEST', 'true'),
('9c569249-d2c6-5584-a43c-8d717259d7f2', '0ac44d63-2312-528d-a9d8-ae9b6948eb65', 'SHOULDERS', 'false'),
('f9ed8d2e-acfc-515b-a3e8-2bd723240c4f', '767773d5-57ce-541a-aea7-07046fe4673f', 'CHEST', 'true'),
('cf1b533a-0091-540e-a4b5-8d26ce51e686', '767773d5-57ce-541a-aea7-07046fe4673f', 'SHOULDERS', 'false'),
('d3551685-c66d-5d4b-a10f-c7316a754337', '885909b5-571a-59fb-a1aa-1960cb939d77', 'CHEST', 'true'),
('a5bcb995-f2b7-59f9-a718-9db8402e7afa', '885909b5-571a-59fb-a1aa-1960cb939d77', 'SHOULDERS', 'false'),
('8d2f8655-8f62-5098-a8d8-ce24d825e43c', 'bf739e7f-93f1-52ff-a095-776cf6d0ed7b', 'CHEST', 'true'),
('124c6932-3c5b-5de1-ae6b-1fe118da9cb9', 'bf739e7f-93f1-52ff-a095-776cf6d0ed7b', 'SHOULDERS', 'false'),
('9ec23e24-9cb1-5c55-a058-8f313f01f4a8', '43fdf654-bca7-5dbf-ac79-5f95375c8b3c', 'CHEST', 'true'),
('83a17aa0-b2cc-5717-a052-03bd11e1d5dc', '43fdf654-bca7-5dbf-ac79-5f95375c8b3c', 'SHOULDERS', 'false'),
('068f8052-1fb3-5e77-aa06-9d7e5d0aae55', '41c7a3f0-da47-5119-a67e-80102ef293be', 'CHEST', 'true'),
('eda034ca-4b5a-5398-a293-17c2cb92c081', '41c7a3f0-da47-5119-a67e-80102ef293be', 'SHOULDERS', 'false'),
('f222adda-196b-5991-ab01-38412736a6d5', '1cfee3db-1053-53dc-a92e-58b5d1ba51c4', 'CHEST', 'true'),
('fa06c012-a89c-59e9-aaa0-5cda963ea311', '1cfee3db-1053-53dc-a92e-58b5d1ba51c4', 'SHOULDERS', 'false'),
('6c23e3dd-7495-5210-a2c4-6f48d8534230', 'a98eba79-34e0-5202-aa5c-60595541c485', 'CHEST', 'true'),
('fe71d7e2-fd7b-5fb6-a2f6-dfcfada9f769', 'a98eba79-34e0-5202-aa5c-60595541c485', 'SHOULDERS', 'false'),
('e5dfca1e-73b4-5283-af3c-39eaf4b4c69e', 'b903958f-543c-561b-a74c-0fcf9a15d634', 'CHEST', 'true'),
('3d6f5da0-df46-56f4-a22a-4fb3d1bee4c5', 'b903958f-543c-561b-a74c-0fcf9a15d634', 'TRICEPS', 'false'),
('2eae5493-fa66-5248-a24f-37751f6641ef', 'b903958f-543c-561b-a74c-0fcf9a15d634', 'SHOULDERS', 'false'),
('0075075f-80e8-5614-a423-d780824c64bb', 'b903958f-543c-561b-a74c-0fcf9a15d634', 'CORE', 'false'),
('b198163e-a47d-5279-a1d3-772d0d9c7ae4', '814de74c-30e6-5d9c-a6cc-3256ad91a3f4', 'CHEST', 'true'),
('37fb88b3-fddd-5cee-a644-8bed1ed9c0e6', '814de74c-30e6-5d9c-a6cc-3256ad91a3f4', 'TRICEPS', 'false'),
('3f1e6567-bcb8-524c-abbb-98e4083968b9', '814de74c-30e6-5d9c-a6cc-3256ad91a3f4', 'SHOULDERS', 'false'),
('69f941ae-951a-5287-a09c-df0aa804b1f4', '814de74c-30e6-5d9c-a6cc-3256ad91a3f4', 'CORE', 'false'),
('dce49697-5693-5e1f-ab20-63928bfbdb25', 'd1b47fc4-4c81-50bc-a233-4797f1f5b1e4', 'CHEST', 'true'),
('41645e01-e121-516d-ac3c-733f4b4a1047', 'd1b47fc4-4c81-50bc-a233-4797f1f5b1e4', 'TRICEPS', 'false'),
('58abdccf-9e4e-59b2-a632-e77e18009c3e', 'd1b47fc4-4c81-50bc-a233-4797f1f5b1e4', 'SHOULDERS', 'false'),
('3f7a60c8-3bae-5bc1-ac9c-1a360004c7ee', 'd1b47fc4-4c81-50bc-a233-4797f1f5b1e4', 'CORE', 'false'),
('86b39145-608a-5edc-a40d-c0eaf8ef91f1', 'bd03dae5-4de2-5f7b-ac18-6b3ccbad2b41', 'CHEST', 'true'),
('6c1e73d0-6378-5315-acef-4eaf05756526', 'bd03dae5-4de2-5f7b-ac18-6b3ccbad2b41', 'TRICEPS', 'false'),
('17ebe929-33db-54a7-aab2-ff6c097841e9', 'bd03dae5-4de2-5f7b-ac18-6b3ccbad2b41', 'SHOULDERS', 'false'),
('486172fd-0287-5493-ac71-cb6f504eae9b', 'bd03dae5-4de2-5f7b-ac18-6b3ccbad2b41', 'CORE', 'false'),
('b5537377-36ab-5ea6-a8e6-b7d649c0e173', '5ecf522b-298d-5413-a3c5-b8083ed9de24', 'CHEST', 'true'),
('3e6a2ed8-ce4a-5e7c-a04a-0fa8000f52bc', '5ecf522b-298d-5413-a3c5-b8083ed9de24', 'TRICEPS', 'false'),
('24f3b08d-621e-5300-a1ac-aa1723ce38d2', '5ecf522b-298d-5413-a3c5-b8083ed9de24', 'SHOULDERS', 'false'),
('e962f4f3-9010-58da-ae18-fa2b6dac2a85', '5ecf522b-298d-5413-a3c5-b8083ed9de24', 'CORE', 'false'),
('43a4b8ba-b1fa-54e1-a860-2b6fe2d18928', '09731c50-a8ef-591b-a7ac-2a7025f685d9', 'CHEST', 'true'),
('e254be0e-9a99-5e55-a8ab-fa5c33bf90d5', '09731c50-a8ef-591b-a7ac-2a7025f685d9', 'TRICEPS', 'false'),
('7cc3ea54-40f9-510d-a1e7-f36ad4887cd1', '09731c50-a8ef-591b-a7ac-2a7025f685d9', 'SHOULDERS', 'false'),
('bfa19282-0883-524a-ade9-e98dd9e317ef', '09731c50-a8ef-591b-a7ac-2a7025f685d9', 'CORE', 'false'),
('8d0f7d16-e947-5d32-aaf0-6d3312f18d12', 'abc8bfa9-69ea-5ea7-a66a-6db839d6da43', 'CHEST', 'true'),
('ed67e31c-2484-5e9e-a1ee-b279c74e4c55', 'abc8bfa9-69ea-5ea7-a66a-6db839d6da43', 'TRICEPS', 'false'),
('b0279087-7ebb-5d9a-a4bf-96a29ec97f32', 'abc8bfa9-69ea-5ea7-a66a-6db839d6da43', 'SHOULDERS', 'false'),
('f32882bb-1068-516e-a3d9-b9a0bba8c4d3', 'abc8bfa9-69ea-5ea7-a66a-6db839d6da43', 'CORE', 'false'),
('ec0c49bf-997c-5da5-a21d-4abfd333edf7', '35ff187a-414f-524a-ada5-2a136c4abd6f', 'CHEST', 'true'),
('7f9e1251-3dbc-5855-a5d0-db308eee55e1', '35ff187a-414f-524a-ada5-2a136c4abd6f', 'TRICEPS', 'false'),
('0d1e54b7-3b3b-5b84-adeb-e0fec1909628', '35ff187a-414f-524a-ada5-2a136c4abd6f', 'SHOULDERS', 'false'),
('f91e0931-adce-5219-a647-11558d129bb9', '35ff187a-414f-524a-ada5-2a136c4abd6f', 'CORE', 'false'),
('5751c74b-080f-576d-ae39-620574cf0a8d', '34595550-05f1-545b-a3f4-e83b85055a48', 'CHEST', 'true'),
('be16c2e4-ebc3-5690-a702-63ff90bd4096', '34595550-05f1-545b-a3f4-e83b85055a48', 'TRICEPS', 'false'),
('48522e7e-91d4-51ec-a08f-8a717b588cc8', '34595550-05f1-545b-a3f4-e83b85055a48', 'SHOULDERS', 'false'),
('d9903938-bb56-50a3-a0f0-1a9d9a677d5a', '34595550-05f1-545b-a3f4-e83b85055a48', 'CORE', 'false'),
('63324ca1-7b38-5ade-a2ab-eb6c8d2305a6', 'a7b5709f-5f0c-554b-a648-841ebc8f7910', 'CHEST', 'true'),
('d5567717-9f42-57f4-a1f7-7262dfbbbe7d', 'a7b5709f-5f0c-554b-a648-841ebc8f7910', 'TRICEPS', 'false'),
('24b4d36e-0278-52f8-a245-23a5755d3258', 'a7b5709f-5f0c-554b-a648-841ebc8f7910', 'SHOULDERS', 'false'),
('d4823db9-fa0b-5b44-a5bb-3e5dd8594f37', 'a7b5709f-5f0c-554b-a648-841ebc8f7910', 'CORE', 'false'),
('63cfdc89-f2f6-5c05-ad5a-0855bfdfc6e8', '0d6d0dba-f7b5-5bf9-a377-016993351e86', 'CHEST', 'true'),
('7dd33d05-0312-50bf-ad4f-8937e2fea676', '0d6d0dba-f7b5-5bf9-a377-016993351e86', 'TRICEPS', 'false'),
('170aa2b4-0329-5768-abf6-74b8e8336ba3', '0d6d0dba-f7b5-5bf9-a377-016993351e86', 'SHOULDERS', 'false'),
('eddf9b8c-537b-5638-af69-3202a99438b9', '0d6d0dba-f7b5-5bf9-a377-016993351e86', 'CORE', 'false'),
('f2d74a6e-ce75-561f-a295-cede298e12aa', '5b9a659b-d5b7-57aa-a451-57f31bccb37e', 'CHEST', 'true'),
('921cc741-ac67-5576-a4d4-ab16a23c61b8', '5b9a659b-d5b7-57aa-a451-57f31bccb37e', 'TRICEPS', 'false'),
('09f1d1b4-501e-5f9f-acde-841e39210ffe', '5b9a659b-d5b7-57aa-a451-57f31bccb37e', 'SHOULDERS', 'false'),
('cefa3c93-1ff1-5e88-ad2f-cedf0400d318', '5b9a659b-d5b7-57aa-a451-57f31bccb37e', 'CORE', 'false'),
('1f27a1dc-6bca-51eb-a1f5-90362ed979a1', '8259b704-9c4b-5a01-a6bc-eb68dd96b601', 'CHEST', 'true'),
('29e4b171-c8bf-59c9-a89f-79a60a75faef', '8259b704-9c4b-5a01-a6bc-eb68dd96b601', 'TRICEPS', 'false'),
('587610cb-e38c-5286-a9d1-545c6b0abab9', '8259b704-9c4b-5a01-a6bc-eb68dd96b601', 'SHOULDERS', 'false'),
('0284faae-3095-53f6-a949-58038acf64fb', '8259b704-9c4b-5a01-a6bc-eb68dd96b601', 'CORE', 'false'),
('86715b4c-83a3-543e-afad-89b2cb8bc30c', 'a514b400-5523-56f5-ae54-f2d27e502097', 'CHEST', 'true'),
('8eaafaf9-261c-5981-a843-a002c5a3b6f1', 'a514b400-5523-56f5-ae54-f2d27e502097', 'TRICEPS', 'false'),
('5efbb671-ca3d-50fa-ac16-67f30551095a', 'a514b400-5523-56f5-ae54-f2d27e502097', 'SHOULDERS', 'false'),
('8704b2f4-320c-5e1a-a6e3-2614a4cd422b', 'a514b400-5523-56f5-ae54-f2d27e502097', 'CORE', 'false'),
('69832d46-c2bd-5517-a04d-3dd1883377e5', '16abb731-5fa2-5341-a2c1-bcd4b6f12d01', 'CHEST', 'true'),
('ea5d4bd4-f8a3-57ba-a56e-569da680b45e', '16abb731-5fa2-5341-a2c1-bcd4b6f12d01', 'TRICEPS', 'false'),
('c238687a-5592-5f76-aba3-1ab7668312d1', '16abb731-5fa2-5341-a2c1-bcd4b6f12d01', 'SHOULDERS', 'false'),
('0b5b8793-3bbc-5602-aba2-e8f7977ee48e', '16abb731-5fa2-5341-a2c1-bcd4b6f12d01', 'CORE', 'false'),
('846a1b91-93a0-5d17-aa19-a91eabce09f6', 'a5d5d654-e8ca-581f-a9b6-9f6ece074a4c', 'CHEST', 'true'),
('c662c2de-6e48-5031-a431-dfb8a304638d', 'a5d5d654-e8ca-581f-a9b6-9f6ece074a4c', 'TRICEPS', 'false'),
('7d38d640-1ce9-5e8d-a9ca-74fd9a394ce9', 'a5d5d654-e8ca-581f-a9b6-9f6ece074a4c', 'SHOULDERS', 'false'),
('e2c7c119-6f80-5b01-a2e3-097362c6afc8', 'a5d5d654-e8ca-581f-a9b6-9f6ece074a4c', 'CORE', 'false'),
('255865db-139b-57f1-a093-d248be6022bf', 'ab990b3c-930b-5a68-ace7-c0d20b25a59e', 'CHEST', 'true'),
('21b3014f-bc48-5c56-ac18-091e75e3290e', 'ab990b3c-930b-5a68-ace7-c0d20b25a59e', 'TRICEPS', 'false'),
('cc7ecbb9-815a-5480-aa5b-7dea46bcd8c4', 'ab990b3c-930b-5a68-ace7-c0d20b25a59e', 'SHOULDERS', 'false'),
('d0dbcc28-a3a1-577e-a417-4014d4c4351f', 'ab990b3c-930b-5a68-ace7-c0d20b25a59e', 'CORE', 'false'),
('49b75b40-5877-5f15-aab1-bbd19f9821a5', '4ee96f98-6707-5dce-aaec-dabf266f8924', 'CHEST', 'true'),
('99c80c09-0b84-55ce-a63a-1a2c3a24a07a', '4ee96f98-6707-5dce-aaec-dabf266f8924', 'TRICEPS', 'false'),
('a7a963fe-4015-5b8d-abc2-ff9a257b709c', '4ee96f98-6707-5dce-aaec-dabf266f8924', 'SHOULDERS', 'false'),
('f9241f4e-909a-52c3-a1cd-16234f2aa473', '4ee96f98-6707-5dce-aaec-dabf266f8924', 'CORE', 'false'),
('0c26da38-d682-5c83-a8df-2483c762b42f', '4bce10e9-e24c-5860-a6e5-dff1e84c7293', 'CHEST', 'true'),
('72762941-ca08-575c-a9ba-63f758350cfc', '4bce10e9-e24c-5860-a6e5-dff1e84c7293', 'TRICEPS', 'false'),
('da222018-9df7-52ff-aed9-1186466b5eeb', '4bce10e9-e24c-5860-a6e5-dff1e84c7293', 'SHOULDERS', 'false'),
('04a97fe0-1d50-5a9d-afa7-ff349d30d756', '4bce10e9-e24c-5860-a6e5-dff1e84c7293', 'CORE', 'false'),
('5bbcef7f-ab78-5116-af96-1c061675f985', 'bf7fc3b9-0402-526d-aa5e-8258e9fa8152', 'CHEST', 'true'),
('84ecd051-e98d-5cf9-a642-9ecf6301a4a7', 'bf7fc3b9-0402-526d-aa5e-8258e9fa8152', 'TRICEPS', 'false'),
('6beef6c3-8c06-5b70-af85-0a3fa34c6ecf', 'bf7fc3b9-0402-526d-aa5e-8258e9fa8152', 'SHOULDERS', 'false'),
('fd9b67ff-b938-5cbd-ac00-b686c5f1a546', 'bf7fc3b9-0402-526d-aa5e-8258e9fa8152', 'CORE', 'false'),
('f629aea6-d0d5-569d-ac1b-d4141af27fd4', '3bf1b4e2-c6ab-5889-a7ef-ed8eda82a497', 'CHEST', 'true'),
('f1619c2a-c1d0-5d45-acdd-509939c37a12', '3bf1b4e2-c6ab-5889-a7ef-ed8eda82a497', 'TRICEPS', 'false'),
('9cdef0e9-ddfd-5edb-a550-539cc45f8583', '3bf1b4e2-c6ab-5889-a7ef-ed8eda82a497', 'SHOULDERS', 'false'),
('b8eeb718-5229-598e-ae1a-32bb1ec044ed', '3bf1b4e2-c6ab-5889-a7ef-ed8eda82a497', 'CORE', 'false'),
('0ae35da5-305b-5d64-afb4-2c864f9146c1', '9de7bfe9-6f7c-553b-a1e4-8779fb019dbe', 'CHEST', 'true'),
('bad62a15-9412-56b6-a68f-9ced0c5c1961', '9de7bfe9-6f7c-553b-a1e4-8779fb019dbe', 'TRICEPS', 'false'),
('33ddf2e9-1a19-5f36-a02e-8be4f60ab0b2', '9de7bfe9-6f7c-553b-a1e4-8779fb019dbe', 'SHOULDERS', 'false'),
('d2b6f1ec-7117-5052-a75f-254c50dd60f0', '9de7bfe9-6f7c-553b-a1e4-8779fb019dbe', 'CORE', 'false'),
('27ac2041-9c43-58a9-a8be-c18b1eb94fb5', '496a8eca-7b6d-5997-adc4-490fcf66ab97', 'CHEST', 'true'),
('b94c1e3b-5aff-565f-a206-7fefed9083cc', '496a8eca-7b6d-5997-adc4-490fcf66ab97', 'TRICEPS', 'false'),
('17dbd2dc-ddb8-5d37-a216-0d10e051b514', '496a8eca-7b6d-5997-adc4-490fcf66ab97', 'SHOULDERS', 'false'),
('c16a7658-a16d-5dcf-a540-22cc8ffc8c5e', '496a8eca-7b6d-5997-adc4-490fcf66ab97', 'CORE', 'false'),
('663ed255-3416-5beb-ad8e-c79ecf044a72', '9647009a-cc86-5908-a6c3-c6d312bf60ac', 'CHEST', 'true'),
('b6dcb6a3-2c53-57d7-a972-4eca28043003', '9647009a-cc86-5908-a6c3-c6d312bf60ac', 'TRICEPS', 'false'),
('429b7ac8-cbdf-5f36-addc-fa5ecda88d9a', '9647009a-cc86-5908-a6c3-c6d312bf60ac', 'SHOULDERS', 'false'),
('c641402a-4105-500e-a112-6b830de70a33', '9647009a-cc86-5908-a6c3-c6d312bf60ac', 'CORE', 'false'),
('0e7af42b-82a5-5441-a429-a7b47eda4e19', '05d49008-f90b-5825-ae98-997d0dc4a0d4', 'SHOULDERS', 'true'),
('e8bc5954-e987-5301-a1e4-e5b1b8ac7f58', '05d49008-f90b-5825-ae98-997d0dc4a0d4', 'TRICEPS', 'false'),
('947645ba-ee1c-5bcd-a624-7d07ac45ada7', '05d49008-f90b-5825-ae98-997d0dc4a0d4', 'CORE', 'false'),
('9bd4762d-f418-5e1e-a2b4-9e9f76d2726d', '95f9a210-748a-5b14-ab0b-41284c3ac4fc', 'SHOULDERS', 'true'),
('797c5351-eae8-52d4-ab77-cf315018600a', '95f9a210-748a-5b14-ab0b-41284c3ac4fc', 'TRICEPS', 'false'),
('98b703cf-0ce5-5cf6-af38-b817d8983c08', '95f9a210-748a-5b14-ab0b-41284c3ac4fc', 'CORE', 'false'),
('713f2a6c-4557-522f-a1cd-88f00e1cc1b7', '6e533e1c-208c-5e9f-a4d5-9fd1a376dd7f', 'SHOULDERS', 'true'),
('f516e924-98c6-5b20-a9a5-217fc7601344', '6e533e1c-208c-5e9f-a4d5-9fd1a376dd7f', 'TRICEPS', 'false'),
('57df6f03-b8dc-5129-ac80-d0dc7da61f60', '6e533e1c-208c-5e9f-a4d5-9fd1a376dd7f', 'CORE', 'false'),
('dd1da64c-8068-5501-aa96-294dd3feafe4', 'a31dd135-6dd7-54d0-a03e-02036a2748d5', 'SHOULDERS', 'true'),
('2e2c7e51-39ce-5cdd-a25f-6e3c0dcc4607', 'a31dd135-6dd7-54d0-a03e-02036a2748d5', 'TRICEPS', 'false'),
('88587bac-9455-595f-a641-28ea93d9e93d', 'a31dd135-6dd7-54d0-a03e-02036a2748d5', 'CORE', 'false'),
('c32a9bac-a1d7-5142-a161-2b2dbcac51ad', 'aad4f406-d177-59f8-ab00-ff39b3e23da8', 'SHOULDERS', 'true'),
('1fcf238d-84be-5f1d-a382-61510427bf54', 'aad4f406-d177-59f8-ab00-ff39b3e23da8', 'TRICEPS', 'false'),
('a5922e70-ce72-57ad-a22f-085be0a5fbf1', 'aad4f406-d177-59f8-ab00-ff39b3e23da8', 'CORE', 'false'),
('58ed6ff7-6b60-582f-aec4-0b8727e8b46e', 'd9cc47fc-9ece-5c22-a0bb-aa99cb1ad118', 'SHOULDERS', 'true'),
('234fbcd8-3716-58f2-a916-47fca77fcdd6', 'd9cc47fc-9ece-5c22-a0bb-aa99cb1ad118', 'TRICEPS', 'false'),
('6716e8ac-8594-5e9c-ac4c-0fc73995ad3e', 'd9cc47fc-9ece-5c22-a0bb-aa99cb1ad118', 'CORE', 'false'),
('701393b6-6de8-549d-ad1f-231e9018b5e5', '3feaa80e-ad34-5c51-a2af-f73ca0c15708', 'SHOULDERS', 'true'),
('d1f11637-6a5d-5ee1-ae06-d08f01b82c2f', '3feaa80e-ad34-5c51-a2af-f73ca0c15708', 'TRICEPS', 'false'),
('a4c74102-8a9f-5d67-aab7-ad1b38fbf871', '3feaa80e-ad34-5c51-a2af-f73ca0c15708', 'CORE', 'false'),
('e49c68b7-7d25-5151-a9e2-005b53d453ac', '3cc438f5-92da-5fdc-a5c2-88af881aba2d', 'SHOULDERS', 'true'),
('0d1c1955-0e39-54ec-a738-82bfc36101b9', '3cc438f5-92da-5fdc-a5c2-88af881aba2d', 'TRICEPS', 'false'),
('d70c5dc2-a201-5b13-ab05-49664f37bf6d', '3cc438f5-92da-5fdc-a5c2-88af881aba2d', 'CORE', 'false'),
('c60806a6-1463-5a6b-ac67-ddc71c9f136c', '9012dd4e-7fc6-5df6-a5c5-61d4d72d4d0f', 'SHOULDERS', 'true'),
('a660d6e2-bc66-5189-a185-490771101e0d', '9012dd4e-7fc6-5df6-a5c5-61d4d72d4d0f', 'TRICEPS', 'false'),
('e2a36183-90f3-5bc1-a64b-29f262eeb8f2', '9012dd4e-7fc6-5df6-a5c5-61d4d72d4d0f', 'CORE', 'false'),
('360832a1-a6df-5e53-af72-62bb19275a83', '6265d29c-9c1e-5c53-a707-1060c47a3391', 'SHOULDERS', 'true'),
('54bddb2c-0bbd-52d7-a5fd-9a2580dcd4df', '6265d29c-9c1e-5c53-a707-1060c47a3391', 'TRICEPS', 'false'),
('1397273a-1181-5361-aa63-92d80f261f26', '6265d29c-9c1e-5c53-a707-1060c47a3391', 'CORE', 'false'),
('dd9dd648-adf2-5dad-a73e-bf0f28001513', 'e52faae0-6337-5a1c-a785-cd0c3bb01dfa', 'SHOULDERS', 'true'),
('f2403c84-128c-59c0-a281-9a8425f14c05', 'e52faae0-6337-5a1c-a785-cd0c3bb01dfa', 'TRICEPS', 'false'),
('0d9243f6-5419-5594-a214-188ff271e14c', 'e52faae0-6337-5a1c-a785-cd0c3bb01dfa', 'CORE', 'false'),
('6b2e7a85-6bb9-59c5-a28d-a41d16332792', 'a1324894-bdaf-56b2-a8ea-20e0c61930a4', 'SHOULDERS', 'true'),
('2a8d9d9a-60d8-5118-acd0-f5e0c4da0106', 'a1324894-bdaf-56b2-a8ea-20e0c61930a4', 'TRICEPS', 'false'),
('942c99fe-a553-5b10-a795-dc09d9e0131e', 'a1324894-bdaf-56b2-a8ea-20e0c61930a4', 'CORE', 'false'),
('45f237b5-c3cb-5146-a60f-dd030e86adc7', '7c753d17-8e0e-594d-ac2a-11ff76c46544', 'SHOULDERS', 'true'),
('70ec7b8e-9d44-5e22-a84c-e704eb88303c', '7c753d17-8e0e-594d-ac2a-11ff76c46544', 'TRICEPS', 'false'),
('e5aa1f32-6593-5825-ab85-3db2c497b5c4', '7c753d17-8e0e-594d-ac2a-11ff76c46544', 'CORE', 'false'),
('eca7ccb6-eb87-5682-a7be-d9f3bc4a35a8', 'f13d525c-4080-5e29-adf6-101010e6a579', 'SHOULDERS', 'true'),
('c0c1192b-501c-5c32-a419-1fab4c415676', 'f13d525c-4080-5e29-adf6-101010e6a579', 'TRICEPS', 'false'),
('ff2c9daf-7b95-554c-a1c5-88c9ea1cefcf', 'f13d525c-4080-5e29-adf6-101010e6a579', 'CORE', 'false'),
('ae2749aa-98c2-51f7-a1dc-4c8e49e6e7fd', '1b00a21c-0743-55ab-a4b4-4162730595e4', 'SHOULDERS', 'true'),
('c68313fd-6534-58b6-a518-ebeb7341052b', '1b00a21c-0743-55ab-a4b4-4162730595e4', 'TRICEPS', 'false'),
('d9ef5f56-dbc1-5658-a810-6bc0b2fd0e33', '1b00a21c-0743-55ab-a4b4-4162730595e4', 'CORE', 'false'),
('4d90063b-1d91-5fa6-aa59-e150f01f8b44', '8f7d375a-8b9b-508f-a712-b44727da681c', 'SHOULDERS', 'true'),
('33310172-1587-5aeb-a513-45038499c92d', '8f7d375a-8b9b-508f-a712-b44727da681c', 'TRICEPS', 'false'),
('cd8a765e-0cb7-53c9-a63e-3ae85ead2113', '8f7d375a-8b9b-508f-a712-b44727da681c', 'CORE', 'false'),
('2dfd9630-5a2c-5314-a1da-4e8e9d3bd977', '21b218e0-4a99-5689-a5bd-6081065b6528', 'SHOULDERS', 'true'),
('f1501ff1-b869-55f8-a6d6-631a104cac89', '21b218e0-4a99-5689-a5bd-6081065b6528', 'TRICEPS', 'false'),
('2eddaa79-e746-5d06-ac9f-187d4c1d7d58', '21b218e0-4a99-5689-a5bd-6081065b6528', 'CORE', 'false'),
('e76ad346-cc86-5a55-a51d-c0dc0d5a476a', '5ecddf19-f01f-5e3e-ab06-c6a68857e976', 'SHOULDERS', 'true'),
('e2b2eb6f-d9ba-5498-a92a-951318ded094', '5ecddf19-f01f-5e3e-ab06-c6a68857e976', 'TRICEPS', 'false'),
('d7626e51-ac94-5fd3-abd6-32f7b4f0285c', '5ecddf19-f01f-5e3e-ab06-c6a68857e976', 'CORE', 'false'),
('0640d089-fa95-5cdb-a75d-afffa8e83ae0', 'cae91026-2c91-5244-ace0-e71884b658a9', 'SHOULDERS', 'true'),
('6c4d8580-e197-599b-aa79-b4d4be03361a', 'cae91026-2c91-5244-ace0-e71884b658a9', 'TRICEPS', 'false'),
('bd93b7b1-367d-5330-a0a8-d50557886371', 'cae91026-2c91-5244-ace0-e71884b658a9', 'CORE', 'false'),
('8ef134ea-b882-5ad7-a5e4-98610c5e05b0', 'e0d4e123-974c-566a-ac6e-0a37f9aa2d84', 'SHOULDERS', 'true'),
('530bd668-7b67-5df0-aa06-3848932d8d7f', 'e0d4e123-974c-566a-ac6e-0a37f9aa2d84', 'TRICEPS', 'false'),
('b83730ba-db90-5339-a0a4-52a694e46399', 'e0d4e123-974c-566a-ac6e-0a37f9aa2d84', 'CORE', 'false'),
('820f12b2-b236-58c2-a56d-8d7f7a7253e7', '38b9a613-a6c2-527f-a8ba-5e221f0eed57', 'SHOULDERS', 'true'),
('add893f6-a28f-5381-a3ed-30ecac3a7d0a', '38b9a613-a6c2-527f-a8ba-5e221f0eed57', 'TRICEPS', 'false'),
('41953238-3264-5455-a5cc-690ac1c24cd8', '38b9a613-a6c2-527f-a8ba-5e221f0eed57', 'CORE', 'false'),
('8ec3d458-b731-5eac-acf5-cec3b2bf2c35', 'd850e165-86d4-5e17-a7df-2ac3916c2759', 'SHOULDERS', 'true'),
('191d389f-87d2-5a6c-a92e-be6f626addae', 'd850e165-86d4-5e17-a7df-2ac3916c2759', 'TRICEPS', 'false'),
('d26c54ab-52d0-59a2-acd7-7f0dd331bf8e', 'd850e165-86d4-5e17-a7df-2ac3916c2759', 'CORE', 'false'),
('cc8e53b9-413f-5415-a987-dffaff3c3045', '90dca05f-7c1b-5385-addd-f7c25379ab92', 'SHOULDERS', 'true'),
('b1a23210-414e-5f50-a52a-6f6b4ab75128', '90dca05f-7c1b-5385-addd-f7c25379ab92', 'TRICEPS', 'false'),
('e0d2bc0c-384e-5794-a9db-d810c4b05e6c', '90dca05f-7c1b-5385-addd-f7c25379ab92', 'CORE', 'false'),
('7ac3627a-a501-5406-a801-573bae012e82', 'd7aa6fca-c384-5a40-a268-73778c8e2814', 'SHOULDERS', 'true'),
('a452f667-06a3-5c6c-aacf-3db7f7a22b4e', '9e2aaa85-d464-5f54-aed1-5410d1312fdc', 'SHOULDERS', 'true'),
('c40fee00-8cf8-53d5-a60f-3d7b18cb1acb', '2dd5d3e9-c535-5aad-aa33-e2d3f26a281c', 'SHOULDERS', 'true'),
('b3b067ee-4045-5da8-ac4f-dd2522b42ec0', 'b58574f7-3aab-5388-aeaa-4322ac1a0426', 'SHOULDERS', 'true'),
('3c040478-cd00-5464-affe-80cc9fa5eeb7', '311239a1-2de6-5a2a-a511-adb90b742e69', 'SHOULDERS', 'true'),
('f6fb9b0f-a794-523f-a5fd-e09f1e3304ef', '1a1a3206-4210-5ca2-a7a4-08fac4ce6b57', 'SHOULDERS', 'true'),
('54ef5951-4c30-5706-aecd-dca65e404ddb', '1f5e2e40-4497-55b5-a45b-0136e5f518cb', 'SHOULDERS', 'true'),
('0d4c17b3-43ef-5de5-a951-d0069c38e655', '8fd2688a-9fc2-5c68-a008-4f57616715cc', 'SHOULDERS', 'true'),
('48af2c94-df71-5592-a8bf-c3bfd7b2d9e4', '941d77dc-f3b3-55df-ae49-bd84e4623184', 'SHOULDERS', 'true'),
('0b37a07b-55e8-5cc6-a57d-a096f1d0d892', 'd21783ea-33a8-541a-a318-05afdd57fa4e', 'SHOULDERS', 'true'),
('4c2cbce0-07b5-5575-aff5-d5b703975681', '1452ec8d-7ee7-594f-a600-7581d8aa57a6', 'SHOULDERS', 'true'),
('05d96a9e-7e20-57bc-aaed-293e8b6526a1', '13d2cd52-3bab-5718-a681-1db065271f0f', 'SHOULDERS', 'true'),
('477cd88a-310b-5114-a48e-c00533ef9555', 'db710d4e-b542-5d4b-a9ec-8f49b9310091', 'SHOULDERS', 'true'),
('bca47a6e-c3ca-5939-a413-c4d45a99c1e5', '474b1ce4-8f76-522f-a713-4ede0752e85b', 'SHOULDERS', 'true'),
('09d5ee26-51ee-57ab-aed4-512b5060c77f', 'a832d8f5-ce3e-5c6c-a77e-464b12ba2b91', 'SHOULDERS', 'true'),
('5b837ec8-fd81-5a82-aecf-404eec95382d', '6d8c8dd3-6657-533b-aa46-e7a814db6f11', 'SHOULDERS', 'true'),
('2298cc39-9959-508e-adac-634d17dddcbc', 'c55f2a51-214f-5d79-ab35-da6e8244476b', 'SHOULDERS', 'true'),
('29c98f21-75a5-5d3b-a241-3ec8ee1e4d8d', 'a3fecc4d-d5de-5dfd-a7b5-347769fd7803', 'SHOULDERS', 'true'),
('a3eafc46-5e46-5372-abc1-9acd95e8be8a', 'db280e65-a071-5b39-a89e-30f6f4181b73', 'SHOULDERS', 'true'),
('1f7d98e5-adc0-57ac-abe7-8e6a26ad8a51', '4a6acb78-d043-5996-a01c-cf2bd3098dc8', 'SHOULDERS', 'true'),
('b3f9bceb-d537-53a3-a691-de51ebedb934', '2d947f13-a088-5461-a5a4-c30a51066e35', 'SHOULDERS', 'true'),
('c414c186-3d1f-5798-aa05-6be75b0ceaf7', '6f6dee5b-eaef-5e2e-aa65-da4e94f6da69', 'SHOULDERS', 'true'),
('85536d20-d8c8-59ee-a772-d59afde010b2', '6f6dee5b-eaef-5e2e-aa65-da4e94f6da69', 'BACK', 'false'),
('48d42c24-d732-5c6c-ac27-579f7707e85f', '4794fe6a-777c-5d5f-ac18-b1bfc1ec4eb7', 'SHOULDERS', 'true'),
('34777354-bb06-5da5-ae50-9ec4d3f8b8f8', '4794fe6a-777c-5d5f-ac18-b1bfc1ec4eb7', 'BACK', 'false'),
('24eb0bbf-f7ee-5cb3-a553-03f30f76cbb2', '33ad50b9-9bfb-5235-aa8d-86cbb73641fd', 'SHOULDERS', 'true'),
('9b3a143c-1b9e-54be-a550-c7602b0b3efb', '33ad50b9-9bfb-5235-aa8d-86cbb73641fd', 'BACK', 'false'),
('08c8a348-99fe-5b77-a68a-eb2795177c37', 'a177e7f6-da28-5c46-a99c-40e254c5c043', 'SHOULDERS', 'true'),
('a52ba559-0d02-5c11-a9ba-287a650cda37', 'a177e7f6-da28-5c46-a99c-40e254c5c043', 'BACK', 'false'),
('ab11c6db-c05e-5b1d-a878-9803c8344a43', '0a60c8d1-1227-5751-a307-8af68aef61f7', 'SHOULDERS', 'true'),
('326ee66a-769a-55b2-ab25-bc6c28ca6110', '0a60c8d1-1227-5751-a307-8af68aef61f7', 'BACK', 'false'),
('42503c26-7105-5ba6-a400-c498f9fb2fe2', 'bcb70bfc-4d11-5ff6-adbe-988513735df4', 'SHOULDERS', 'true'),
('4d1d7c3e-a429-5d79-a354-6440b9cd3095', 'bcb70bfc-4d11-5ff6-adbe-988513735df4', 'BACK', 'false'),
('6fc37d5e-334c-59fc-a0db-0d813296097c', 'a5884291-0634-5564-a755-bf578f1a4681', 'SHOULDERS', 'true'),
('2d9d4cb1-91f3-5973-a388-0787e866bfdd', 'a5884291-0634-5564-a755-bf578f1a4681', 'BACK', 'false'),
('8e6d44e9-43af-576d-a577-2471a0e0b779', 'b1df2ae3-02a1-52e5-a522-cafee7045be0', 'SHOULDERS', 'true'),
('202a3fa7-864c-5006-ac34-7d07818bae15', 'b1df2ae3-02a1-52e5-a522-cafee7045be0', 'BACK', 'false'),
('38cdbd06-aa9c-522c-a2eb-23b1fd64f54a', 'ab4bb45d-2435-5182-a341-23a0dcf13247', 'SHOULDERS', 'true'),
('16d03972-b02e-561b-a1c4-778d09dd50f0', 'ab4bb45d-2435-5182-a341-23a0dcf13247', 'BACK', 'false'),
('b38c2082-4572-582a-ae28-73c4e65d4cd3', '8d6ba5da-90a9-5709-a7b7-03157130a806', 'SHOULDERS', 'true'),
('84ad9e87-0736-5647-a248-b7ffbc4277a4', '8d6ba5da-90a9-5709-a7b7-03157130a806', 'BACK', 'false'),
('2b6eaeff-31ea-50fc-a26e-3361b85f99e2', 'd1777725-9021-55f7-a235-7d1b5d072a91', 'SHOULDERS', 'true'),
('7ea943c3-8157-55eb-a875-89ad1e1d230d', 'd1777725-9021-55f7-a235-7d1b5d072a91', 'BACK', 'false'),
('75131b89-ddea-5f1d-ae8f-9d774e8ca145', 'd1777725-9021-55f7-a235-7d1b5d072a91', 'BICEPS', 'false'),
('532739ac-f881-5b41-aab5-6bee4b435b55', '535e19d3-24b5-575d-a365-6f706bd0c1f8', 'SHOULDERS', 'true'),
('e80801ae-fd3f-5c02-af7e-261e16dccdb4', '535e19d3-24b5-575d-a365-6f706bd0c1f8', 'BACK', 'false'),
('94e3d98c-a6d5-5cd6-af81-e019e562e0ce', '535e19d3-24b5-575d-a365-6f706bd0c1f8', 'BICEPS', 'false'),
('23aa72d7-09c4-5fed-a582-85acda95536a', 'd653eb6d-ea10-5b69-a832-c4d2f46aae88', 'SHOULDERS', 'true'),
('8d4aa92b-1bf4-5d6f-ae72-d96433a7c51f', 'd653eb6d-ea10-5b69-a832-c4d2f46aae88', 'BACK', 'false'),
('d0e7bafe-cca4-57c3-a5d8-241349969547', 'd653eb6d-ea10-5b69-a832-c4d2f46aae88', 'BICEPS', 'false'),
('f274ee56-a849-54cd-a52f-4e15d570c8e7', '35942ab8-e40c-589f-ad51-6402e0539e53', 'SHOULDERS', 'true'),
('21b765db-0d38-5649-a029-0610b9d8a312', '35942ab8-e40c-589f-ad51-6402e0539e53', 'BACK', 'false'),
('c9f496e1-157b-5526-abd6-72316f1a2f10', '35942ab8-e40c-589f-ad51-6402e0539e53', 'BICEPS', 'false'),
('74a2f822-eb4a-5e6e-a5a9-6a945a39587c', '77af7225-eaba-5738-ac94-478ccd6b6053', 'SHOULDERS', 'true'),
('a28c5ae8-1c5e-52e5-a4d2-8bff01dbd888', '77af7225-eaba-5738-ac94-478ccd6b6053', 'BACK', 'false'),
('ab706f10-028b-5124-a297-54a69ba58913', '77af7225-eaba-5738-ac94-478ccd6b6053', 'BICEPS', 'false'),
('276c2217-6542-5f3f-ad4e-2a25060b3aaa', '87bcd7f6-805b-5b57-ae5d-8fb6b7f10f24', 'SHOULDERS', 'true'),
('2c488b6a-6287-5c88-a4bf-4b0c142c62e1', '87bcd7f6-805b-5b57-ae5d-8fb6b7f10f24', 'BACK', 'false'),
('ade2fd13-165b-52e3-ab7f-68a1085bd4fc', '87bcd7f6-805b-5b57-ae5d-8fb6b7f10f24', 'BICEPS', 'false'),
('838e19f3-e20b-5d21-a9b2-384bdf14ad4f', '02897161-f198-5351-aac7-724fd448bd15', 'BACK', 'true'),
('498dd3a7-3e1e-5848-ac38-5c368d45087a', '02897161-f198-5351-aac7-724fd448bd15', 'BICEPS', 'false'),
('8864118d-8542-5a42-a435-f6999b744b71', '02897161-f198-5351-aac7-724fd448bd15', 'SHOULDERS', 'false'),
('50fb3d4f-4f08-5678-af13-6f7032400d68', '958500fb-83fa-5d44-ada4-75f9a2277f68', 'BACK', 'true'),
('bbcc775a-49de-57b6-aece-474dd8ec1dfd', '958500fb-83fa-5d44-ada4-75f9a2277f68', 'BICEPS', 'false'),
('f7c2488b-fd96-5273-aed0-45a4c47bd034', '958500fb-83fa-5d44-ada4-75f9a2277f68', 'SHOULDERS', 'false'),
('ab4a69d1-db14-59b2-a198-299f8ae81bd7', 'b112ac02-a8ac-52bd-a6d9-15c2206ab3bf', 'BACK', 'true'),
('e3220d58-4724-5cce-abfd-d3b9573a543d', 'b112ac02-a8ac-52bd-a6d9-15c2206ab3bf', 'BICEPS', 'false'),
('39f0b156-83f4-531d-a321-b7f0872f3b02', 'b112ac02-a8ac-52bd-a6d9-15c2206ab3bf', 'SHOULDERS', 'false'),
('da90a171-84ad-54ce-a153-0f1d974aa9f5', 'a724a341-97ab-5e0c-a563-e64305665875', 'BACK', 'true'),
('4b966b73-a253-5e29-ae13-c4c3649cad43', 'a724a341-97ab-5e0c-a563-e64305665875', 'BICEPS', 'false'),
('44e5aeed-a87a-51f6-a344-2472d5bbea72', 'a724a341-97ab-5e0c-a563-e64305665875', 'SHOULDERS', 'false'),
('91ebe385-e048-55fe-a702-0da1854c4f67', '6980baab-fbe3-5513-a9c1-32da92ad73ad', 'BACK', 'true'),
('1ccfa9f7-1d32-5fd7-ac13-c3214d9cd20b', '6980baab-fbe3-5513-a9c1-32da92ad73ad', 'BICEPS', 'false'),
('e1f78b96-36d2-5c37-ad65-5fe99f84e9e5', '6980baab-fbe3-5513-a9c1-32da92ad73ad', 'SHOULDERS', 'false'),
('b8a0310c-cbe9-50a9-a82e-a319507500c0', '240165a9-1965-5b78-a48a-e9f0817ee4a9', 'BACK', 'true'),
('28473f71-0ae8-54e0-a019-3a9a6f00ede5', '240165a9-1965-5b78-a48a-e9f0817ee4a9', 'BICEPS', 'false'),
('e0eb8858-2445-5293-a4a7-c0c28495dc05', '240165a9-1965-5b78-a48a-e9f0817ee4a9', 'SHOULDERS', 'false'),
('5770f04a-d0a2-5f99-a111-f1a99099e0a0', '45023628-297f-58a2-a64c-17d240f0c3f1', 'BACK', 'true'),
('742f5dbc-a66a-5dc2-a0a0-eba97659dab9', '45023628-297f-58a2-a64c-17d240f0c3f1', 'BICEPS', 'false'),
('7e24ac09-7729-52f3-a53b-78c2422e5d1b', '45023628-297f-58a2-a64c-17d240f0c3f1', 'SHOULDERS', 'false'),
('86a4ef0d-6086-5d87-a34c-76fe97adf108', '5f33ab1b-cbe8-5db8-a177-64d8ee19b35d', 'BACK', 'true'),
('76de0d76-100c-52e2-ab02-ae31d5a8996a', '5f33ab1b-cbe8-5db8-a177-64d8ee19b35d', 'BICEPS', 'false'),
('21f2489f-e7e2-5378-a5a3-6aaab85178b1', '5f33ab1b-cbe8-5db8-a177-64d8ee19b35d', 'SHOULDERS', 'false'),
('a2527ca7-414e-58cb-a406-b2d91ea41254', 'a9172a2d-79c4-5284-acc5-01b29956280e', 'BACK', 'true'),
('73f0e399-17f4-5ceb-a1ad-a73c04aa9f7b', 'a9172a2d-79c4-5284-acc5-01b29956280e', 'BICEPS', 'false'),
('a6d92e6f-94c5-57d9-a2d5-908c75b3de41', 'a9172a2d-79c4-5284-acc5-01b29956280e', 'SHOULDERS', 'false'),
('c5e4128f-50ab-596f-af7a-db2ad4c2001a', 'a8378fc4-00f0-5e7c-a56f-f1365b40135f', 'BACK', 'true'),
('e3e6d6a3-93c9-596b-a583-a7723c74bcf0', 'a8378fc4-00f0-5e7c-a56f-f1365b40135f', 'BICEPS', 'false'),
('07f7997b-d937-5fca-a099-740fb8329c84', 'a8378fc4-00f0-5e7c-a56f-f1365b40135f', 'SHOULDERS', 'false'),
('785e731f-529d-5443-ab25-3cf4bbf90dba', '39a61edb-2df8-5d7a-a11c-e69085e9f46c', 'BACK', 'true'),
('4bdf16d3-b6f1-532a-a956-ef2af07ffafe', '39a61edb-2df8-5d7a-a11c-e69085e9f46c', 'BICEPS', 'false'),
('041bf3df-4553-5cb5-a74f-6135d9bcd979', '39a61edb-2df8-5d7a-a11c-e69085e9f46c', 'SHOULDERS', 'false'),
('27dac1b1-4b1a-504d-af50-680de1adad2c', '4a6ccc33-a12c-52a3-aa12-2c362bfe850b', 'BACK', 'true'),
('a3341478-4e36-51e0-a761-d8bd6ed7d807', '4a6ccc33-a12c-52a3-aa12-2c362bfe850b', 'BICEPS', 'false'),
('5b28a8e5-daf9-5c47-adf8-d13a0845a929', '4a6ccc33-a12c-52a3-aa12-2c362bfe850b', 'SHOULDERS', 'false'),
('59ad2553-cb0b-50e2-ad8a-03cf6b852afb', '2af50ee0-0b5f-5784-a52f-0742a5f5a4c9', 'BACK', 'true'),
('9d34f41c-6517-540f-a21f-019580100db8', '2af50ee0-0b5f-5784-a52f-0742a5f5a4c9', 'BICEPS', 'false'),
('bd537b2f-4d9b-5301-a7fc-de7a03becd1e', '2af50ee0-0b5f-5784-a52f-0742a5f5a4c9', 'SHOULDERS', 'false'),
('1e25f07e-7aa5-56a5-a0f6-147d9715c5e2', 'b524f4a8-bf8f-5cc3-a719-74a3eb722dfd', 'BACK', 'true'),
('33238a7d-3e98-5211-a5dc-82be1e5c560d', 'b524f4a8-bf8f-5cc3-a719-74a3eb722dfd', 'BICEPS', 'false'),
('d0c9926a-68ee-52a0-acd0-a57f6ba62ed3', 'b524f4a8-bf8f-5cc3-a719-74a3eb722dfd', 'SHOULDERS', 'false'),
('c757f3ff-e45a-5bf9-af16-3f3f7179b790', 'baa363c7-072b-5b5e-ad80-c79029e8425d', 'BACK', 'true'),
('ff4229b4-ba54-599a-ab45-5218004834b0', 'baa363c7-072b-5b5e-ad80-c79029e8425d', 'BICEPS', 'false'),
('2cccc3ac-0e33-5e1c-a37c-dadc6fd9cfeb', 'baa363c7-072b-5b5e-ad80-c79029e8425d', 'SHOULDERS', 'false'),
('2ef809d2-e366-55b1-a4d5-d9a0fa46f615', '206bf972-c9b8-5d98-a74c-09c859cc72e8', 'BACK', 'true'),
('3e579fb5-8ab6-505c-a0ca-c5c226e4b81e', '206bf972-c9b8-5d98-a74c-09c859cc72e8', 'BICEPS', 'false'),
('12fbdd68-b49b-55e6-ad55-d9e0e37b18ee', '206bf972-c9b8-5d98-a74c-09c859cc72e8', 'SHOULDERS', 'false'),
('213d8f28-90d6-5bb9-a585-a1122a67fcb3', '5afc641d-e215-521f-ab92-c987bafdd50c', 'BACK', 'true'),
('b108ea18-80db-59c0-a18d-690d0b53be4c', '5afc641d-e215-521f-ab92-c987bafdd50c', 'BICEPS', 'false'),
('9ec56689-f48a-59c3-a0c5-82242b64ba50', '5afc641d-e215-521f-ab92-c987bafdd50c', 'SHOULDERS', 'false'),
('67f60340-3b5c-599d-a59d-abd0c23523dc', '142936fe-857e-5714-ac34-422fa363ff61', 'BACK', 'true'),
('63a7e74b-b661-5cf5-a34c-cbd1f4083d0a', '142936fe-857e-5714-ac34-422fa363ff61', 'BICEPS', 'false'),
('c552461a-c378-55c5-a45b-1c9305ebabf4', '142936fe-857e-5714-ac34-422fa363ff61', 'SHOULDERS', 'false'),
('4d47629a-2663-5f1c-a827-ce396b21e7e9', 'c9efb7e8-f2be-5fab-ade7-001d8aad72c7', 'BACK', 'true'),
('fd0c9910-3a73-542a-a255-d1a8d72fe629', 'c9efb7e8-f2be-5fab-ade7-001d8aad72c7', 'BICEPS', 'false'),
('d6edda97-f279-5ef2-a5c2-f6791e406487', 'c9efb7e8-f2be-5fab-ade7-001d8aad72c7', 'SHOULDERS', 'false'),
('39b8db06-74c4-5123-a5b8-c1236386aac8', '5e4086aa-ef74-585e-aabf-0a2b22b467ee', 'BACK', 'true'),
('a85e1aaa-0ad7-5025-a4cc-4798fc67fdab', '5e4086aa-ef74-585e-aabf-0a2b22b467ee', 'BICEPS', 'false'),
('370e90fa-6524-5ff9-a79f-457853e9da2b', '5e4086aa-ef74-585e-aabf-0a2b22b467ee', 'SHOULDERS', 'false'),
('91b60e2a-93f0-576e-a44d-933d8ce13fe6', '7a080d99-aaad-585d-a7b6-324fc4556cca', 'BACK', 'true'),
('197525ba-491e-546e-aee2-32eafa0f1acf', '7a080d99-aaad-585d-a7b6-324fc4556cca', 'BICEPS', 'false'),
('1f7075d3-bf10-5e5d-a629-91e3ce1ed984', '7a080d99-aaad-585d-a7b6-324fc4556cca', 'SHOULDERS', 'false'),
('5827e542-b5a0-513b-a5a0-bb2c02e8473b', 'da5bc7dc-6d6a-5ecd-a020-a15f7a7a2b2a', 'BACK', 'true'),
('52df472f-3310-508a-acb8-67b20e872294', 'da5bc7dc-6d6a-5ecd-a020-a15f7a7a2b2a', 'BICEPS', 'false'),
('8a697795-1613-533d-a501-82ffe2283b4b', 'da5bc7dc-6d6a-5ecd-a020-a15f7a7a2b2a', 'SHOULDERS', 'false'),
('4a3bdd79-cff7-551e-a0b7-45c2b9de9593', '9eb112fa-3eb9-5971-a800-ad3dbd4b8f4e', 'BACK', 'true'),
('3fe859fc-a55e-5e72-a6c0-7fc636529eb5', '9eb112fa-3eb9-5971-a800-ad3dbd4b8f4e', 'BICEPS', 'false'),
('58f7f582-6ff3-55ed-ad4f-52d2b25befb6', '9eb112fa-3eb9-5971-a800-ad3dbd4b8f4e', 'SHOULDERS', 'false'),
('3bf838f9-6e84-5cd2-af3a-1a6f9ab7e5c2', '9dc92722-5176-5bee-aad0-98a88838af63', 'BACK', 'true'),
('55dfaced-46a0-5e06-a8ad-ae14a815f7f8', '9dc92722-5176-5bee-aad0-98a88838af63', 'BICEPS', 'false'),
('43a38422-16f5-56f5-adf8-5b2ef473de4c', '9dc92722-5176-5bee-aad0-98a88838af63', 'SHOULDERS', 'false'),
('21ebf195-48ce-5931-adf7-553e11ee9c90', '557f27b2-52e7-5524-a469-6e5f7c2ecc97', 'BACK', 'true'),
('ff7c3c5a-2888-5999-a8b8-be80557841be', '557f27b2-52e7-5524-a469-6e5f7c2ecc97', 'BICEPS', 'false'),
('7b66e187-f693-584f-ac12-cf08d83adc9e', '557f27b2-52e7-5524-a469-6e5f7c2ecc97', 'SHOULDERS', 'false'),
('11e1fbf1-a853-5623-aa5c-5a8bcea72c2e', 'e870a03b-ba95-5f8f-af14-bb4f90157d9f', 'BACK', 'true'),
('e57df6a7-2d78-5e79-a11a-846786c8f092', 'e870a03b-ba95-5f8f-af14-bb4f90157d9f', 'BICEPS', 'false'),
('fb677340-3019-59d3-ac3f-6e39b5a7cd30', 'e870a03b-ba95-5f8f-af14-bb4f90157d9f', 'SHOULDERS', 'false'),
('2fc2ace9-0706-582f-a448-12942617ee70', '5edcf6c8-0c9e-5593-af14-4f454379f5bd', 'BACK', 'true'),
('e49ed7ef-2c1e-592c-ae30-8c6d910db132', '5edcf6c8-0c9e-5593-af14-4f454379f5bd', 'BICEPS', 'false'),
('81210c42-7f82-5ba7-a2a5-c92c0204186d', '5edcf6c8-0c9e-5593-af14-4f454379f5bd', 'SHOULDERS', 'false'),
('5c6fe6ee-de7e-5705-a743-e118cb5e79ee', '26eaafe1-d582-580c-a033-db554443df22', 'BACK', 'true'),
('02af12e9-ea73-5ea9-a48b-afa38c6a8ce2', '26eaafe1-d582-580c-a033-db554443df22', 'BICEPS', 'false'),
('24b1771c-50a8-56e7-a1e3-438a31958df3', '26eaafe1-d582-580c-a033-db554443df22', 'SHOULDERS', 'false'),
('de1d0ea2-ba3a-5e9f-a34f-cf1eeb441985', 'cfe1d8c5-1ccd-5b81-ad2a-25e5e21b455b', 'BACK', 'true'),
('fe911807-0532-5033-a774-69d902575a59', 'cfe1d8c5-1ccd-5b81-ad2a-25e5e21b455b', 'BICEPS', 'false'),
('dc2f5e10-31f8-5a83-ae21-4600f1ad5e0c', 'cfe1d8c5-1ccd-5b81-ad2a-25e5e21b455b', 'SHOULDERS', 'false'),
('f2dca2c8-7ae6-598d-acea-911d98ddf480', '3f9d913c-9ca2-5aa5-a4bf-f5108b28e59b', 'BACK', 'true'),
('a44ea5b3-bb04-5274-ae74-2e654e8266f0', '3f9d913c-9ca2-5aa5-a4bf-f5108b28e59b', 'BICEPS', 'false'),
('6add7db0-e46f-5940-aa3b-6909a1f4905c', '3f9d913c-9ca2-5aa5-a4bf-f5108b28e59b', 'SHOULDERS', 'false'),
('eb862f01-534b-5fea-a319-6f2fcf58360e', 'babc6c1d-0536-51d8-a02a-25b5d8ab19c6', 'BACK', 'true'),
('41e23f2b-7066-56d8-a6b2-6d059ed29592', 'babc6c1d-0536-51d8-a02a-25b5d8ab19c6', 'BICEPS', 'false'),
('c17e8328-2988-5fff-ac0b-e494778455aa', 'babc6c1d-0536-51d8-a02a-25b5d8ab19c6', 'SHOULDERS', 'false'),
('63f257df-7587-5213-a2d6-a8d4541066ba', '3c9a38d8-65c9-57ab-a192-a77a2a7ed4b1', 'BACK', 'true'),
('257ab4b3-f62f-5a80-aed8-cc1bcccfb382', '3c9a38d8-65c9-57ab-a192-a77a2a7ed4b1', 'BICEPS', 'false'),
('6281cad1-192f-5c9d-af5b-a3097882ad3e', '3c9a38d8-65c9-57ab-a192-a77a2a7ed4b1', 'SHOULDERS', 'false'),
('3e573349-981a-5f1a-a013-a16135cbe8ae', '4101be54-c8d5-5d8a-a99b-b9586dddfd6b', 'BACK', 'true'),
('ad47d66d-7162-5748-ac6c-173caf4bd020', '4101be54-c8d5-5d8a-a99b-b9586dddfd6b', 'BICEPS', 'false'),
('69a90300-d9de-5049-a1d4-feb498ba6d5b', '4101be54-c8d5-5d8a-a99b-b9586dddfd6b', 'SHOULDERS', 'false'),
('52d5530b-ff89-5653-a6bd-8c99c5137685', '4a344195-9c57-5c81-a15e-4392cfe35f2a', 'BACK', 'true'),
('0885f834-213e-529e-a152-851ce1e0348e', '4a344195-9c57-5c81-a15e-4392cfe35f2a', 'BICEPS', 'false'),
('3bd8f9b7-4d70-5176-a691-2a87322db4e4', '4a344195-9c57-5c81-a15e-4392cfe35f2a', 'SHOULDERS', 'false'),
('3d223087-0eb7-5446-ad78-4eee94434027', '7e9d60d3-2a47-5eb2-a8d7-9b55d3290c61', 'BACK', 'true'),
('bd58c420-30f5-565d-a210-069b4336cfcf', '7e9d60d3-2a47-5eb2-a8d7-9b55d3290c61', 'BICEPS', 'false'),
('7647ec73-971f-57dd-a8c6-2dc0c882aaa1', '7e9d60d3-2a47-5eb2-a8d7-9b55d3290c61', 'FOREARMS', 'false'),
('518512ba-376d-5e8b-a69c-aa232d47045b', '389b4fbf-528b-57cc-a6ba-4e2cdc3e83ae', 'BACK', 'true'),
('c7cf6e28-a511-58d8-a2cb-1b07bdae0542', '389b4fbf-528b-57cc-a6ba-4e2cdc3e83ae', 'BICEPS', 'false'),
('84bbecba-e1bb-5012-a233-57e93347efd8', '389b4fbf-528b-57cc-a6ba-4e2cdc3e83ae', 'FOREARMS', 'false'),
('afd4f0d3-ffc7-58ee-a67e-08274db46e87', '1c1c47d1-4640-5f91-a4d6-dad39783dba4', 'BACK', 'true'),
('89fd77a3-4254-5699-a4da-4e6303778c5d', '1c1c47d1-4640-5f91-a4d6-dad39783dba4', 'BICEPS', 'false'),
('68258045-69c1-5682-aa6f-ace48444ae35', '1c1c47d1-4640-5f91-a4d6-dad39783dba4', 'FOREARMS', 'false'),
('1747d5e4-c998-5604-a88b-1787f30a643f', 'd5561ab6-ad58-5880-acdc-ac26d9638a88', 'BACK', 'true'),
('55370748-0fbb-5376-a570-24ec6ab6bfc6', 'd5561ab6-ad58-5880-acdc-ac26d9638a88', 'BICEPS', 'false'),
('875c4a72-5625-5dc8-ab92-ea6dafe58cd7', 'd5561ab6-ad58-5880-acdc-ac26d9638a88', 'FOREARMS', 'false'),
('436b0758-e318-57ff-ab41-bdb789507830', '78a9d0ad-03a2-5137-aae2-b1821cb557b7', 'BACK', 'true'),
('b2c382f2-bfa1-58a4-a9d6-9b536e23627d', '78a9d0ad-03a2-5137-aae2-b1821cb557b7', 'BICEPS', 'false'),
('46c09a38-bff5-5015-a1bb-16c4677be91e', '78a9d0ad-03a2-5137-aae2-b1821cb557b7', 'FOREARMS', 'false'),
('99a75c71-6864-56ff-ad53-f57b4d336e92', '0abd463f-71a6-5187-ab26-dbe8ac36fb7c', 'BACK', 'true'),
('147d2413-b014-59bc-aa78-e51e34ca8fa7', '0abd463f-71a6-5187-ab26-dbe8ac36fb7c', 'BICEPS', 'false'),
('160b5237-7fce-5157-a058-af41f1c99b87', '0abd463f-71a6-5187-ab26-dbe8ac36fb7c', 'FOREARMS', 'false'),
('fa39c400-301d-5ade-ab78-f06633c59034', '29ed0f7d-a1d8-5ff9-a3bf-f118ff2aaacd', 'BACK', 'true'),
('3b11a2bf-a9cd-54a8-a0ba-a5d49c0146f9', '29ed0f7d-a1d8-5ff9-a3bf-f118ff2aaacd', 'BICEPS', 'false'),
('bdb79e8b-3422-586a-a92a-6ed2fdb0f8ab', '29ed0f7d-a1d8-5ff9-a3bf-f118ff2aaacd', 'FOREARMS', 'false'),
('6448d8db-df51-5120-adab-68dc523a7e31', '0101581e-4e5a-515d-a6a3-e885704b36e1', 'BACK', 'true'),
('9e824fde-a6f5-5515-a36f-1c4b260a2b0d', '0101581e-4e5a-515d-a6a3-e885704b36e1', 'BICEPS', 'false'),
('b52e06b4-26bb-552e-a144-d0dd19684221', '0101581e-4e5a-515d-a6a3-e885704b36e1', 'FOREARMS', 'false'),
('ffae7da7-d2ca-5140-a2a2-8e1f2f95d4d1', 'a97f5b17-be34-5449-a9df-9a3f15f450b3', 'BACK', 'true'),
('53b80634-7730-539e-a036-d4b3b26d5706', 'a97f5b17-be34-5449-a9df-9a3f15f450b3', 'BICEPS', 'false'),
('3eea9b8f-6cc4-58f1-a5d1-a22297d13f5c', 'a97f5b17-be34-5449-a9df-9a3f15f450b3', 'FOREARMS', 'false'),
('041125ee-68e4-56ad-a885-871d12806121', 'c660b6ad-6dde-55d5-adb6-b855591dbcb3', 'BACK', 'true'),
('2770badb-749c-5f3e-afb9-3466396f4b1a', 'c660b6ad-6dde-55d5-adb6-b855591dbcb3', 'BICEPS', 'false'),
('98d332d1-643a-50af-a9b8-483c3b1efcd7', 'c660b6ad-6dde-55d5-adb6-b855591dbcb3', 'FOREARMS', 'false'),
('80fb97e1-9f06-5a44-a046-5482f0c33b9e', '324b112e-1403-5aef-a031-d6919a5380be', 'BACK', 'true'),
('dba59ddc-4931-5cf3-a9c4-1d6e9c926e62', '324b112e-1403-5aef-a031-d6919a5380be', 'BICEPS', 'false'),
('76abfc22-df8b-5bab-a123-fe17eb8e0d28', '324b112e-1403-5aef-a031-d6919a5380be', 'FOREARMS', 'false'),
('fc8200b4-e214-5484-a0e4-2c534812dd41', '885f3454-0c2f-5d08-a392-e4a7a712e701', 'BACK', 'true'),
('f0c9e278-b72d-5c76-aaf9-433cb482bf34', '885f3454-0c2f-5d08-a392-e4a7a712e701', 'BICEPS', 'false'),
('e28b54e3-b032-5aa6-a5fd-0521077264cf', '885f3454-0c2f-5d08-a392-e4a7a712e701', 'FOREARMS', 'false'),
('12cf1208-e1b2-519f-a5b3-586712b346bb', 'bf87005d-1e44-5690-a310-0bbee292b36e', 'BACK', 'true'),
('9a888c39-08fc-537b-ab59-335694a20f91', 'bf87005d-1e44-5690-a310-0bbee292b36e', 'BICEPS', 'false'),
('b99823c4-3a7e-548d-a800-63dd57109568', 'bf87005d-1e44-5690-a310-0bbee292b36e', 'FOREARMS', 'false'),
('0bdfcaf7-9e51-5b60-a370-94837a493abc', '37b4cceb-8d7f-5354-a4af-b46a598ccc2c', 'BACK', 'true'),
('96cfc9d9-23d6-5088-afb7-8fc1643c79f6', '37b4cceb-8d7f-5354-a4af-b46a598ccc2c', 'BICEPS', 'false'),
('a25f6a79-d7d9-52ad-af37-f5cf2256f080', '37b4cceb-8d7f-5354-a4af-b46a598ccc2c', 'FOREARMS', 'false'),
('8f243708-1489-5172-ae70-a9bcd53eb746', '5c9be836-6d0e-5035-a2b2-4fdd1e0f7572', 'BACK', 'true'),
('263ec24d-6e01-50ea-a278-a697f401113e', '5c9be836-6d0e-5035-a2b2-4fdd1e0f7572', 'BICEPS', 'false'),
('1e5c71cd-0961-5ca9-af71-affbbd7f7c55', '5c9be836-6d0e-5035-a2b2-4fdd1e0f7572', 'FOREARMS', 'false'),
('fed5cef8-39f4-5aa6-a630-444a343069b8', '5c9be836-6d0e-5035-a2b2-4fdd1e0f7572', 'CORE', 'false'),
('5d233e4a-fe50-5da6-a023-492ad6c88961', '1b3252fe-472e-5983-a278-80540145c76c', 'BACK', 'true'),
('b30b43a0-d4d5-563c-ade5-9859e647c8c2', '1b3252fe-472e-5983-a278-80540145c76c', 'BICEPS', 'false'),
('3fa506d6-4a46-5786-a1c0-e76fb85c6a72', '1b3252fe-472e-5983-a278-80540145c76c', 'FOREARMS', 'false'),
('0e198f19-a99f-584e-aab3-1645015f78c9', '1b3252fe-472e-5983-a278-80540145c76c', 'CORE', 'false'),
('91305275-6c71-5db6-a602-11db10847161', '218f973b-f25b-5c2e-a016-4d571a8f5176', 'BACK', 'true'),
('0ea49dc9-4586-5623-a666-d7e475007238', '218f973b-f25b-5c2e-a016-4d571a8f5176', 'BICEPS', 'false'),
('2ada79b4-f6dc-5778-ae97-aaaf48b1496b', '218f973b-f25b-5c2e-a016-4d571a8f5176', 'FOREARMS', 'false'),
('259e337d-d2c4-5b51-a406-78f36f47ac30', '218f973b-f25b-5c2e-a016-4d571a8f5176', 'CORE', 'false'),
('33bbea2f-0996-5341-ab41-07168501a191', '2b5f3f48-783f-5b0e-a646-364f6ba8e480', 'BACK', 'true'),
('380ccf5b-fed3-56a1-a452-760b8aa71ba1', '2b5f3f48-783f-5b0e-a646-364f6ba8e480', 'BICEPS', 'false'),
('fb9569e2-8d8b-5b3c-ab8a-bc78a12e8c90', '2b5f3f48-783f-5b0e-a646-364f6ba8e480', 'FOREARMS', 'false'),
('776eddcd-001e-56c1-a527-dedffab80e56', '2b5f3f48-783f-5b0e-a646-364f6ba8e480', 'CORE', 'false'),
('31eaf6ff-1045-5ada-a021-13ecfdb67a83', 'e19f9c83-dbab-521a-ac47-698c4dc517bc', 'BACK', 'true'),
('a01cd8d6-19ca-57f1-aeda-3c0c1869628c', 'e19f9c83-dbab-521a-ac47-698c4dc517bc', 'BICEPS', 'false'),
('3f65c644-c5be-522c-a68d-ba134412defd', 'e19f9c83-dbab-521a-ac47-698c4dc517bc', 'FOREARMS', 'false'),
('8664b91d-6070-56af-a4a2-1f67a5b7d110', 'e19f9c83-dbab-521a-ac47-698c4dc517bc', 'CORE', 'false'),
('8a7d678d-34e1-5d8e-a82c-2c519ffe8fc5', '48cc21b8-2b3f-59b5-a3bd-9ac88d0acc8c', 'BACK', 'true'),
('9d598a57-3fb0-5b3f-a8ab-a697fcfac361', '48cc21b8-2b3f-59b5-a3bd-9ac88d0acc8c', 'BICEPS', 'false'),
('49195e24-cdb8-5cd5-a87f-a23a72b9b913', '48cc21b8-2b3f-59b5-a3bd-9ac88d0acc8c', 'FOREARMS', 'false'),
('286770d7-2fc6-56ef-adc4-9a96c061a61f', '48cc21b8-2b3f-59b5-a3bd-9ac88d0acc8c', 'CORE', 'false'),
('5adc01c7-7b0a-57af-a359-e2bd7742318d', 'b1e628c9-9d1d-5dbd-af92-cfab05a758a9', 'BACK', 'true'),
('804e0843-3e81-5730-a87d-58dc17f049b0', 'b1e628c9-9d1d-5dbd-af92-cfab05a758a9', 'BICEPS', 'false'),
('8a46663e-4b1d-5d0c-a95a-3a83ce136aee', 'b1e628c9-9d1d-5dbd-af92-cfab05a758a9', 'FOREARMS', 'false'),
('99f358f4-ff12-5eb1-a71d-78698ea3b607', 'b1e628c9-9d1d-5dbd-af92-cfab05a758a9', 'CORE', 'false'),
('008929c2-7fde-51ae-a31d-ab7f50aa9655', 'dd6183fd-2f11-5d3c-a283-1902c41f3a62', 'BACK', 'true'),
('79a1758a-b46a-5117-ac6a-59404b4f32bc', 'dd6183fd-2f11-5d3c-a283-1902c41f3a62', 'BICEPS', 'false'),
('cf242191-d99b-58e3-a325-a9505c9fcdfa', 'dd6183fd-2f11-5d3c-a283-1902c41f3a62', 'FOREARMS', 'false'),
('1dc999cb-c7b6-5dcc-a4b3-20a308431cb6', 'dd6183fd-2f11-5d3c-a283-1902c41f3a62', 'CORE', 'false'),
('869dd78d-29df-5892-a09f-aca5f8d451af', '3f7e2760-2190-56b6-a8ce-76af46809c67', 'BACK', 'true'),
('55ab9e44-419d-5f1a-a9db-5ce6bb88f4ef', '3f7e2760-2190-56b6-a8ce-76af46809c67', 'BICEPS', 'false'),
('fad58f03-fc30-5fbb-ad84-f09e4b3277f6', '3f7e2760-2190-56b6-a8ce-76af46809c67', 'FOREARMS', 'false'),
('27b06a54-31cd-5592-a7df-0cb4c0cc0dfc', '3f7e2760-2190-56b6-a8ce-76af46809c67', 'CORE', 'false'),
('87d00f66-f48d-5286-acff-b956c4146f90', '20e0f104-7392-5942-a15d-0447751cbdaa', 'BACK', 'true'),
('352650f9-548b-592d-a08a-b982a795ff55', '20e0f104-7392-5942-a15d-0447751cbdaa', 'BICEPS', 'false'),
('25090638-1ac3-5994-a009-d6c7e3aa4b7a', '20e0f104-7392-5942-a15d-0447751cbdaa', 'FOREARMS', 'false'),
('c04e7f71-ad61-57a2-a411-c6b1f81eb15c', '20e0f104-7392-5942-a15d-0447751cbdaa', 'CORE', 'false'),
('569f8d3f-7193-50a7-a80d-8aa383cd9856', '3c102078-1652-50f9-af58-df4d07ed86d3', 'BACK', 'true'),
('3c347e24-4872-556c-ab7d-2073b29ae4ab', '3c102078-1652-50f9-af58-df4d07ed86d3', 'BICEPS', 'false'),
('53773a53-620b-5e2e-a474-49475c2855cc', '3c102078-1652-50f9-af58-df4d07ed86d3', 'FOREARMS', 'false'),
('14773551-9484-58c1-a1a0-14f897c3632d', '3c102078-1652-50f9-af58-df4d07ed86d3', 'CORE', 'false'),
('aa4bdd13-5b99-5c38-a437-ade865492f37', '21844a3c-5d28-5368-ac36-389f42f00d42', 'BACK', 'true'),
('3301c966-8ae7-5aa2-aa60-d1e14c10c079', '21844a3c-5d28-5368-ac36-389f42f00d42', 'BICEPS', 'false'),
('561ac7d0-bfbc-5b2a-a258-3b6e84cd6d00', '21844a3c-5d28-5368-ac36-389f42f00d42', 'FOREARMS', 'false'),
('c9f638d9-459a-5ccd-add3-277a48b94995', '21844a3c-5d28-5368-ac36-389f42f00d42', 'CORE', 'false'),
('cc80b0db-54bb-5d4f-af06-427f092f73ea', '8ede0f62-2593-5ee4-a6b5-5391f93b370b', 'BACK', 'true'),
('1bc61c71-8f81-556b-a46b-df3c7c67eb9b', '8ede0f62-2593-5ee4-a6b5-5391f93b370b', 'BICEPS', 'false'),
('94a2e38f-6172-5496-af8b-c5dc9b59314b', '8ede0f62-2593-5ee4-a6b5-5391f93b370b', 'FOREARMS', 'false'),
('46867bc8-6f05-5e05-a1fa-76ee3d787653', '8ede0f62-2593-5ee4-a6b5-5391f93b370b', 'CORE', 'false'),
('4158c1c0-dd47-578b-a41e-d26f16bd316f', '0ef1c4b5-0957-5396-a42c-cefe3cfa52b2', 'BACK', 'true'),
('fcd3ca8f-6576-567f-a09d-0c7e2a99831f', '0ef1c4b5-0957-5396-a42c-cefe3cfa52b2', 'BICEPS', 'false'),
('4130ac52-6a37-5ec4-a060-dd4a352e8f9b', '0ef1c4b5-0957-5396-a42c-cefe3cfa52b2', 'FOREARMS', 'false'),
('a7c45ba3-adfc-50d3-a952-88da05f25aff', '0ef1c4b5-0957-5396-a42c-cefe3cfa52b2', 'CORE', 'false'),
('8b7e1f45-eb81-5afc-a952-f3c0f82d50b8', '393ace11-630f-5d9c-aa90-9b9ac060ef10', 'BACK', 'true'),
('3ea49256-2f01-54b2-a65e-d872d6b31d7b', '393ace11-630f-5d9c-aa90-9b9ac060ef10', 'BICEPS', 'false'),
('0cf726ff-b122-5c71-a2de-f6679dc705e6', '393ace11-630f-5d9c-aa90-9b9ac060ef10', 'FOREARMS', 'false'),
('74134550-5472-5c68-afc8-99a5b4624f6f', '393ace11-630f-5d9c-aa90-9b9ac060ef10', 'CORE', 'false'),
('3d273d99-4ef4-577e-a292-6fcde36a1911', 'b0535341-9b3b-5488-ab95-19db599f93c7', 'BACK', 'true'),
('52a5a67c-bbc7-5732-a2ff-f0b913e40a20', 'b0535341-9b3b-5488-ab95-19db599f93c7', 'BICEPS', 'false'),
('aafd0794-3214-5882-a36e-d1ad89ccf6d3', 'b0535341-9b3b-5488-ab95-19db599f93c7', 'CORE', 'false'),
('fcd56155-a25f-5e8b-a945-9b610a99ef0f', '53311f84-0791-573f-a17a-225a280fdd53', 'BACK', 'true'),
('7bca147c-7abf-50a7-a765-818cb5dcfca1', '53311f84-0791-573f-a17a-225a280fdd53', 'BICEPS', 'false'),
('47855105-c7aa-58aa-af57-fcdf6d07161a', '53311f84-0791-573f-a17a-225a280fdd53', 'CORE', 'false'),
('da387a70-765c-5bfa-a944-dfefd1a63d5b', 'e17af334-8117-531d-a14f-c2f965930e59', 'BACK', 'true'),
('4a83bb99-3ca9-570d-a8de-1b1994d55d98', 'e17af334-8117-531d-a14f-c2f965930e59', 'BICEPS', 'false'),
('1c5981c0-1d59-5ddc-a94e-d33c1694d9e8', 'e17af334-8117-531d-a14f-c2f965930e59', 'CORE', 'false'),
('cfda689d-377e-5291-a466-22e8e113cba3', 'eca22aaa-3ede-5c09-a893-a59e14c00066', 'BACK', 'true'),
('07589410-0e08-5ee1-ad77-bf435190f0b2', 'eca22aaa-3ede-5c09-a893-a59e14c00066', 'BICEPS', 'false'),
('b341ba84-2f35-52bf-aa56-a21632522bb7', 'eca22aaa-3ede-5c09-a893-a59e14c00066', 'CORE', 'false'),
('2fb101e7-8daf-56ad-a156-f89bd3b9060a', '6da732f7-562b-5df0-a16a-afbef60b24e1', 'BACK', 'true'),
('fa871e12-ea32-5d84-aefa-71fed55d4012', '6da732f7-562b-5df0-a16a-afbef60b24e1', 'BICEPS', 'false'),
('694b79ce-5747-58b8-a1c6-ae38f9b94980', '6da732f7-562b-5df0-a16a-afbef60b24e1', 'CORE', 'false'),
('f9fd81a6-89b9-52a1-a4e0-d194de6163b0', 'be50a123-e636-5621-a5da-9bab691a5b94', 'BACK', 'true'),
('5f8bde04-3bd8-51a4-a136-5b1dc4b8615d', 'be50a123-e636-5621-a5da-9bab691a5b94', 'BICEPS', 'false'),
('1fc4afd7-447e-5dfb-ab90-31ec9f38a069', 'be50a123-e636-5621-a5da-9bab691a5b94', 'CORE', 'false'),
('48d18097-68c8-51b5-a202-16a75f853daf', '216c3a61-6f5f-5bb0-afc1-27467334eff0', 'BACK', 'true'),
('c9664fb7-73e8-56ca-a849-2eff73f41c93', '216c3a61-6f5f-5bb0-afc1-27467334eff0', 'BICEPS', 'false'),
('df7db38f-0113-53ca-a608-91abac6c1e19', '216c3a61-6f5f-5bb0-afc1-27467334eff0', 'CORE', 'false'),
('f881d44f-2fe1-584a-a6d5-c6cc27f97fbf', 'f01039ff-10aa-5bde-a583-1b2ee511777b', 'BACK', 'true'),
('2cabf10e-b2c2-509e-a3c0-da9ad0ddce74', 'f01039ff-10aa-5bde-a583-1b2ee511777b', 'CHEST', 'false'),
('db4ebb16-a34b-5856-a271-04111fa00126', 'f01039ff-10aa-5bde-a583-1b2ee511777b', 'TRICEPS', 'false'),
('f2c2cfc4-aaf4-58b1-ac08-82a9ee8e6a22', '9be34fdc-dc2d-5fb6-a68c-890a15e59b1d', 'BACK', 'true'),
('d3fe944a-1632-530e-a092-be4cbd000ae9', '9be34fdc-dc2d-5fb6-a68c-890a15e59b1d', 'CHEST', 'false'),
('e41c6516-241b-56f4-a285-e9f7957bfadf', '9be34fdc-dc2d-5fb6-a68c-890a15e59b1d', 'TRICEPS', 'false'),
('f1bcda78-182c-57aa-abc9-b49c5b83ea66', '84d74d19-6e17-583e-abe2-53e1f0d1a83d', 'BACK', 'true'),
('6b35de50-9cf4-5d4f-a4b5-f11a188dc0f7', '84d74d19-6e17-583e-abe2-53e1f0d1a83d', 'CHEST', 'false'),
('f64baa91-021a-5731-a8b3-c4fbec8f9003', '84d74d19-6e17-583e-abe2-53e1f0d1a83d', 'TRICEPS', 'false'),
('22514dd0-8d33-5ba9-a410-890b12b59866', '3b12f6d0-a91b-5bf7-abdc-0daee73c2fd8', 'BACK', 'true'),
('a83dbea4-74e2-508f-a6a0-b50fced6c31f', '3b12f6d0-a91b-5bf7-abdc-0daee73c2fd8', 'CHEST', 'false'),
('b6c719c4-7a15-5992-abf2-c01410a29945', '3b12f6d0-a91b-5bf7-abdc-0daee73c2fd8', 'TRICEPS', 'false'),
('8ec269eb-2f52-549a-a14d-b977a84f3e5e', 'c6a3c2a9-ed2b-5528-a631-23d2fb8a7475', 'BACK', 'true'),
('2f8c5e24-471b-54b5-aa3a-aa9e912925fd', 'c6a3c2a9-ed2b-5528-a631-23d2fb8a7475', 'CHEST', 'false'),
('c00aaaf0-0c5d-5aef-a3e5-4dad6ce370de', 'c6a3c2a9-ed2b-5528-a631-23d2fb8a7475', 'TRICEPS', 'false'),
('fc9e25c5-a948-5d8b-a1e9-424d8952f08b', '31aeb7dc-6c75-5112-a02a-095f2044e0a7', 'BACK', 'true'),
('c297ef21-80d0-5f83-a751-ed05f32f06d6', '31aeb7dc-6c75-5112-a02a-095f2044e0a7', 'CHEST', 'false'),
('cc25d8b2-1611-5834-af29-133b5dd9772e', '31aeb7dc-6c75-5112-a02a-095f2044e0a7', 'TRICEPS', 'false'),
('09112761-4e87-5f51-a16b-a1b40be0b6b6', 'a1ad2372-f0f2-528b-ad41-c67bb36314a1', 'BACK', 'true'),
('749ffabb-11fa-5004-a9ef-918d035ee06b', 'a1ad2372-f0f2-528b-ad41-c67bb36314a1', 'CHEST', 'false'),
('342cc3a7-2314-5bbd-af63-a040ed1b866f', 'a1ad2372-f0f2-528b-ad41-c67bb36314a1', 'TRICEPS', 'false'),
('c180393a-302c-52a2-a558-5a1658061563', 'd2fea5e1-3596-5def-a072-5036eccd8ea4', 'BACK', 'true'),
('fefe3ddd-f572-5795-a2f6-29126f06ac95', 'd2fea5e1-3596-5def-a072-5036eccd8ea4', 'CHEST', 'false'),
('2984115e-1ec1-5a67-a677-710fcfef71bb', 'd2fea5e1-3596-5def-a072-5036eccd8ea4', 'TRICEPS', 'false'),
('b5b6c8d9-ebb9-5f05-a122-e7d67e34d21e', 'b8ae50f6-9aef-5f5b-a452-a51528299fcf', 'SHOULDERS', 'true'),
('0f1dbac4-ec6e-5d7e-a202-6d1662f40be3', 'b8ae50f6-9aef-5f5b-a452-a51528299fcf', 'BACK', 'false'),
('9face0bf-34d8-560d-ae21-f4de02e6f91b', 'a0ec8df3-bdcc-59f1-a489-ddd39f5a9f55', 'SHOULDERS', 'true'),
('779fc5ff-979d-5ed6-a3b2-3074e74ed142', 'a0ec8df3-bdcc-59f1-a489-ddd39f5a9f55', 'BACK', 'false'),
('b957b067-c6f1-5ae5-a8e2-04b19777e209', 'a792c425-9ff0-516e-ad53-bf1fb7093227', 'SHOULDERS', 'true'),
('6a04abb2-b420-58fb-a065-ef5379200ea6', 'a792c425-9ff0-516e-ad53-bf1fb7093227', 'BACK', 'false'),
('8e247f2d-5d9e-52b5-a4b5-3245d36ef1f0', '9f7fe597-acff-574a-aa16-88f3b92b7127', 'SHOULDERS', 'true'),
('38af2537-e6aa-57da-a774-9881468fb5a2', '9f7fe597-acff-574a-aa16-88f3b92b7127', 'BACK', 'false'),
('89e2f7d1-9699-5bed-a0b4-013d8e210810', '30ac8bb7-f498-5e6a-affe-c4b951712b56', 'SHOULDERS', 'true'),
('704ca374-e632-5719-acca-0d1b15f7b1e6', '30ac8bb7-f498-5e6a-affe-c4b951712b56', 'BACK', 'false'),
('483a1782-86bb-529a-a9b5-d40813505ae0', '5cd66774-420d-5632-a877-8cb80d608a17', 'BACK', 'true'),
('1a4887e9-fcf1-579d-aa2c-9a90912831d6', '5cd66774-420d-5632-a877-8cb80d608a17', 'FOREARMS', 'false'),
('dd56d728-06e7-59a1-adb2-1bfc51275dfc', '26863384-7f4d-57e2-a836-baa14897c1b8', 'BACK', 'true'),
('ddd6d82c-38cc-5f06-a16e-5b3bcc928a7a', '26863384-7f4d-57e2-a836-baa14897c1b8', 'FOREARMS', 'false'),
('94fb950c-7888-5a7e-a954-74703b514415', 'bbde027f-baf6-5dc1-ad49-727c48c04ebd', 'BACK', 'true'),
('1a17fd6a-4f10-503a-ab11-e4619c62ae9e', 'bbde027f-baf6-5dc1-ad49-727c48c04ebd', 'FOREARMS', 'false'),
('e3717925-780b-56f4-a90b-deec62ec07b6', '19179123-b498-5e29-a4c5-92ff18b29366', 'BACK', 'true'),
('dd918d4a-2b35-5f1c-ad5d-7f6839e1b75d', '19179123-b498-5e29-a4c5-92ff18b29366', 'FOREARMS', 'false'),
('835d97a9-c40f-5d22-a494-719fee051dd3', '35dd3fe4-ba0c-5aca-a696-cf8dc3bf905e', 'BACK', 'true'),
('79ada8fd-4ce5-5ddf-a624-c09b5c0c026b', '35dd3fe4-ba0c-5aca-a696-cf8dc3bf905e', 'FOREARMS', 'false'),
('ec33a73a-91a3-5489-ac76-25ed33c9fd4b', '6992ffa1-0afc-5e51-a145-8e88693c9580', 'BACK', 'true'),
('53981f60-f826-54fc-abd3-498285667a44', '6992ffa1-0afc-5e51-a145-8e88693c9580', 'FOREARMS', 'false'),
('cf6d7a08-c23a-5919-a1aa-67da1275cc70', 'e402ee17-9c59-544a-a92a-38508c81a864', 'BACK', 'true'),
('20f7648c-ba84-5b72-ae35-49bc44508184', 'e402ee17-9c59-544a-a92a-38508c81a864', 'FOREARMS', 'false'),
('1c5cb461-68b5-5141-a01c-ba19b6545457', '87cc4a3f-4f6c-542c-ad7a-2deddc4376bf', 'BACK', 'true'),
('187fdac6-8e46-5d05-a0e8-172c3f85c8c2', '87cc4a3f-4f6c-542c-ad7a-2deddc4376bf', 'FOREARMS', 'false'),
('844e32de-5bd9-5cfd-ae0e-95422f0fb9e4', 'af21b056-e13a-5e08-a477-7af552d5a02f', 'BICEPS', 'true'),
('0998fb00-5720-51dd-ad6b-cc46bc79e81f', 'af21b056-e13a-5e08-a477-7af552d5a02f', 'FOREARMS', 'false'),
('8e6fb43e-5c87-5294-ace1-f00f9c5c5eb2', 'cd09f1e4-4b48-515b-a9b8-01b61763cf6f', 'BICEPS', 'true'),
('9944a2af-99b0-5ff2-a2ca-092c4258a803', 'cd09f1e4-4b48-515b-a9b8-01b61763cf6f', 'FOREARMS', 'false'),
('e3f83f71-5ab3-54ec-a7e8-229178555d80', '0c247bb7-0b62-5f0a-a2f6-ad69d113688b', 'BICEPS', 'true'),
('a50c9e02-5e11-5d3d-a63f-4d5fcb8692f3', '0c247bb7-0b62-5f0a-a2f6-ad69d113688b', 'FOREARMS', 'false'),
('210ea7bb-a3c3-5648-a2b3-dc84e905b254', '39e8ab3a-2e26-5ea6-a8fe-4012f1e8a5a0', 'BICEPS', 'true'),
('341dd8bd-0227-5e4b-a187-57c8f3dfb805', '39e8ab3a-2e26-5ea6-a8fe-4012f1e8a5a0', 'FOREARMS', 'false'),
('0c9a597d-6fc1-5846-a395-a52ddbe4ff02', '8da21e82-a754-5873-a955-c57360bf9af8', 'BICEPS', 'true'),
('ff59419d-5c9c-543e-afe8-0b58670905df', '8da21e82-a754-5873-a955-c57360bf9af8', 'FOREARMS', 'false'),
('b4627724-6e3d-5477-a13a-819489fcafcf', '5a00d476-a574-599d-a680-4b1b27756802', 'BICEPS', 'true'),
('06bb3190-5a1b-5bc4-ac5d-7fde7b89f46f', '5a00d476-a574-599d-a680-4b1b27756802', 'FOREARMS', 'false'),
('5f2355fd-1118-5865-ab09-0058bf274b9b', 'ab244a7b-f87e-5d84-a7c7-fd040f291213', 'BICEPS', 'true'),
('922ace87-d102-55c1-a76b-f23c8b630d3d', 'ab244a7b-f87e-5d84-a7c7-fd040f291213', 'FOREARMS', 'false'),
('88b5c038-b2cf-5689-af74-3d61cc941fdc', 'f727898e-24d3-5785-a152-52a083442854', 'BICEPS', 'true'),
('3f3b8d3c-16d3-5da8-a059-e570eb2b6e6f', 'f727898e-24d3-5785-a152-52a083442854', 'FOREARMS', 'false'),
('f56446ec-9fce-530c-aa1b-8b6107a43fbf', 'c247b437-be3e-5d4a-a5a1-4c193439044c', 'BICEPS', 'true'),
('0a0645d3-9147-54fc-abe9-f5bf471fc8a2', 'c247b437-be3e-5d4a-a5a1-4c193439044c', 'FOREARMS', 'false'),
('f39036df-d878-5e85-a79b-2b1523ff2ffe', '1e2031e1-7961-5197-a2ed-12497ff7cb11', 'BICEPS', 'true'),
('fc512c0e-e272-576a-abd0-e8cab4e464f6', '1e2031e1-7961-5197-a2ed-12497ff7cb11', 'FOREARMS', 'false'),
('d7a6e4f3-024f-5a2e-aafc-8b2267853724', 'ad06e7be-591e-5f8e-aaea-72d475b10c8e', 'BICEPS', 'true'),
('b6ab3be3-2eaf-55c2-a63d-0fbf560a63bc', 'ad06e7be-591e-5f8e-aaea-72d475b10c8e', 'FOREARMS', 'false'),
('6bbe890f-c64c-5899-a915-8673e2b7defc', 'f374c9ae-6973-5f87-a257-dd5111a5e71b', 'BICEPS', 'true'),
('6b85dcc7-caa0-5842-a9f9-e15a7ec4f7e5', 'f374c9ae-6973-5f87-a257-dd5111a5e71b', 'FOREARMS', 'false'),
('a21167bd-ae67-50e8-a27a-485c7c8250b3', 'e6c23e4e-418a-5d66-ac7d-4c69f83e0491', 'BICEPS', 'true'),
('4c26480c-4935-5265-ab3b-24922efcca27', 'e6c23e4e-418a-5d66-ac7d-4c69f83e0491', 'FOREARMS', 'false'),
('1e9fcc85-2473-5f44-a08c-3a7aa9f7a794', 'b6c0e832-d521-55d8-ad67-39fef226946f', 'BICEPS', 'true'),
('a9a121a7-aa12-53a6-a5b1-161689eed655', 'b6c0e832-d521-55d8-ad67-39fef226946f', 'FOREARMS', 'false'),
('fcf4bd1f-58e8-59a5-a909-39f98358cc97', 'e48dfe37-983b-50e2-a37a-3d6e4555356a', 'BICEPS', 'true'),
('237f2048-442a-505a-a662-85dd9fd5b452', 'e48dfe37-983b-50e2-a37a-3d6e4555356a', 'FOREARMS', 'false'),
('1f68c68a-5333-53ec-a49a-d131f1159a6b', 'ee497ed5-56d8-52f0-a478-85f84fe9f142', 'BICEPS', 'true'),
('6fc42d5b-e9ce-5dbe-a056-49dcac890f48', 'ee497ed5-56d8-52f0-a478-85f84fe9f142', 'FOREARMS', 'false'),
('0117a930-3386-5901-ab15-0be11d57f90f', 'd3083889-981e-5fa3-acd9-9b9afdfb8ede', 'BICEPS', 'true'),
('dd4ee4d1-18ee-51c5-a8f7-55cb672aba4a', 'd3083889-981e-5fa3-acd9-9b9afdfb8ede', 'FOREARMS', 'false'),
('c733af79-b048-510b-a632-2445087fbaf0', 'fe1a3cb6-b5c6-53ba-a3aa-ec97e98122f9', 'BICEPS', 'true'),
('3c0b98d6-e77c-51ae-a3eb-dfde14af545c', 'fe1a3cb6-b5c6-53ba-a3aa-ec97e98122f9', 'FOREARMS', 'false'),
('4d32fb38-b486-59c8-aec3-67e1db2d4a54', 'd5e19d9e-dfed-5e82-ab55-e11455dd4fd0', 'BICEPS', 'true'),
('306a22c9-6ce4-505c-a066-16838c3a08b6', 'd5e19d9e-dfed-5e82-ab55-e11455dd4fd0', 'FOREARMS', 'false'),
('4c721822-86ad-5c9a-a2b1-7744e9289fc2', 'a92b81a0-437b-5545-a2de-3dc8a47ba759', 'BICEPS', 'true'),
('f2e8cc30-a573-5d8e-a128-4932d08b8361', 'a92b81a0-437b-5545-a2de-3dc8a47ba759', 'FOREARMS', 'false'),
('1456e99b-3c4e-5af5-a874-a826ab703a55', '44801993-6a89-59aa-a957-5d163e4f8114', 'BICEPS', 'true'),
('9a86df62-dd41-5990-a854-c291c3f93326', '44801993-6a89-59aa-a957-5d163e4f8114', 'FOREARMS', 'false'),
('0839fadc-8f81-58e8-aa8f-5f50c05a479a', '2cab5f1c-70ca-555e-a5c9-d604aa16750b', 'BICEPS', 'true'),
('51139e95-4b48-54ea-a9e4-27356ef37ccc', '2cab5f1c-70ca-555e-a5c9-d604aa16750b', 'FOREARMS', 'false'),
('f66295fc-ba14-5f82-a7f7-e232cf4712f1', '38041d61-62e9-5549-ac89-79bb02ae6632', 'BICEPS', 'true'),
('e4d5588a-b2f6-5b0e-af39-ca1eef19a6ef', '38041d61-62e9-5549-ac89-79bb02ae6632', 'FOREARMS', 'false'),
('72c374f6-2ac9-5ec9-ae09-899a5f692db4', 'cab4e275-6c3f-50c6-abe0-39a66c75437d', 'BICEPS', 'true'),
('f17f02c6-6bca-5e57-a81d-ba555e0f36ec', 'cab4e275-6c3f-50c6-abe0-39a66c75437d', 'FOREARMS', 'false'),
('e7d6f5a2-68ce-5c3b-a6ec-2446a88b330c', '2e71c96d-6931-5daf-a214-076ba6370be1', 'BICEPS', 'true'),
('5ffc4b68-9855-51a0-addd-152374fd1eb7', '2e71c96d-6931-5daf-a214-076ba6370be1', 'FOREARMS', 'false'),
('f7735367-6ee7-5288-ac3a-0ea1bf4af16f', 'ad4b1c05-a5b0-5641-a848-9a48532086ad', 'BICEPS', 'true'),
('bc48ed94-868a-529d-a4db-1a3544f8e042', 'ad4b1c05-a5b0-5641-a848-9a48532086ad', 'FOREARMS', 'false'),
('5e39b7c6-f283-5765-ab83-d770c9ed1db3', 'a271e9d7-168e-5497-aaa0-f9611a04d809', 'BICEPS', 'true'),
('d23f188f-23b2-5597-a0ff-b58f6a8ebff7', 'a271e9d7-168e-5497-aaa0-f9611a04d809', 'FOREARMS', 'false'),
('8f01ccbd-2c32-5d47-a34d-b564688b4e1d', 'be1509b2-00c8-54af-a010-fcf69c17aec9', 'BICEPS', 'true'),
('7b4e0133-f359-5ab7-aafb-47ed8b6790b3', 'be1509b2-00c8-54af-a010-fcf69c17aec9', 'FOREARMS', 'false'),
('b87df9fa-1a57-5270-abfc-433589b27e24', 'e5a53e6b-ac73-5aac-abea-d2e4d4ae9141', 'BICEPS', 'true'),
('6e77b588-0f44-54b6-a04b-497bfdab9902', 'e5a53e6b-ac73-5aac-abea-d2e4d4ae9141', 'FOREARMS', 'false'),
('07114d7d-5e4e-5cc7-a1da-60b7b137df76', 'c5649d9e-32b4-567a-a8b5-0b117dfb125c', 'BICEPS', 'true'),
('edd207d5-ef5d-529b-a48c-d10bf4b927e7', 'c5649d9e-32b4-567a-a8b5-0b117dfb125c', 'FOREARMS', 'false'),
('c3f234d6-a3db-56f6-ae89-a277ec8b82cf', 'b95a46a2-cc2e-587b-acc8-c873f17108bd', 'BICEPS', 'true'),
('7b7d87f3-eb95-5fb3-a808-58bf9f1c620b', 'b95a46a2-cc2e-587b-acc8-c873f17108bd', 'FOREARMS', 'false'),
('525defef-248d-5e6e-a447-c7b6d5a30ece', '2e0d0ba7-1125-5627-a938-e6ee9136d4d4', 'BICEPS', 'true'),
('61d9b2aa-72d7-55d3-a56f-2d51ee71efff', '2e0d0ba7-1125-5627-a938-e6ee9136d4d4', 'FOREARMS', 'false'),
('c04b9fc8-675e-5710-a520-f416fd6d3fc7', '7d578cad-d610-56a3-ab3a-7af2985c03a2', 'BICEPS', 'true'),
('709ad834-9b51-535d-a4ee-b8605aac5078', '7d578cad-d610-56a3-ab3a-7af2985c03a2', 'FOREARMS', 'false'),
('9d5ce63c-e32c-5286-a8eb-2149ff1e23d8', '6d4811ee-836e-559b-a8c1-d710c9342d29', 'BICEPS', 'true'),
('c5ad075d-ee43-56a2-acf4-51b4566fcbe3', '6d4811ee-836e-559b-a8c1-d710c9342d29', 'FOREARMS', 'false'),
('930560da-4c6b-5e80-aebe-9e159777370d', 'd6b511fd-80aa-5317-a9f8-12fd2bf20b43', 'FOREARMS', 'true'),
('a05ec7dc-42a4-572b-a1c6-10492dabec5d', 'd6b511fd-80aa-5317-a9f8-12fd2bf20b43', 'BICEPS', 'false'),
('904df21f-45dd-5591-ae1c-494ee1662378', '02deb710-9712-5627-aa03-ee328611d239', 'FOREARMS', 'true'),
('f2a9e875-0587-5e55-a047-4c86f15aee95', '02deb710-9712-5627-aa03-ee328611d239', 'BICEPS', 'false'),
('fb913d3f-b20f-5b70-a58b-48147928f73b', '164ddc38-5418-591d-aaed-aad408b707f3', 'FOREARMS', 'true'),
('a0322a6a-612f-52c1-a5ce-486b1d2fb2a9', '164ddc38-5418-591d-aaed-aad408b707f3', 'BICEPS', 'false'),
('1a9913ad-57ac-51d5-a922-5c5f1ff39c3e', 'c5be6736-5902-537d-a6ee-16d6c1266a19', 'FOREARMS', 'true'),
('0d912227-fcc5-53b8-a402-5f79ba2138ba', 'c5be6736-5902-537d-a6ee-16d6c1266a19', 'BICEPS', 'false'),
('7454ffa9-9a79-53aa-a4e9-909c67b2b322', '6ab0f9ed-bb75-546a-a32d-52c13ad5433b', 'FOREARMS', 'true'),
('350118dd-4852-5db3-a378-b3997b6da13b', '6ab0f9ed-bb75-546a-a32d-52c13ad5433b', 'BICEPS', 'false'),
('10a936de-dfba-50d1-a520-c27658c3aef2', '7d79e325-f301-5a8b-ad60-3b15d63916ab', 'TRICEPS', 'true'),
('0294ced3-c5b3-58ea-a42a-70b268faee18', 'a33f4dec-3158-5e30-aafc-6301836bfcd3', 'TRICEPS', 'true'),
('50a566a8-ef79-56e8-a71e-183854d3ebbc', '56f4817d-9728-5e23-a117-cf70d28e2256', 'TRICEPS', 'true'),
('318b556a-22aa-54fd-aefa-9b109b7b9d21', 'a38b1811-6188-572f-aabd-c378709573f0', 'TRICEPS', 'true'),
('a05f4da6-e04a-55bc-a6cc-80bf77adc040', 'cb634316-9357-5f50-a177-0052c2c3cbbf', 'TRICEPS', 'true'),
('3a5096fc-46e8-51a4-af6a-80af7e619dfc', '21d0bad4-2cb7-5855-a951-4d60f31814bc', 'TRICEPS', 'true'),
('999cf76b-9abf-581b-a5f7-42eca550afcc', 'ac140ab2-35e8-5a78-aa39-fc88a5072f37', 'TRICEPS', 'true'),
('95b34c09-d0bc-506c-a9da-ae089c9547dc', 'a6777965-ebc9-5dcc-a4ab-995a1d78907e', 'TRICEPS', 'true'),
('ab90f71e-9182-5489-ac57-9a78a8c617b5', 'fc35370b-457b-5886-a94a-778bd03615b7', 'TRICEPS', 'true'),
('e8648c0c-1616-5c5c-a461-4df0a7689e71', 'fbdaa090-f52b-57d0-a49d-9681d6edc404', 'TRICEPS', 'true'),
('90e86a11-07aa-5812-a304-3a9e185b0f57', 'e7e3d643-5efb-5468-ac36-78b0bf2f3e57', 'TRICEPS', 'true'),
('4ab60c06-a8f1-5c4d-a439-34c1f3c42229', '962ff0bc-79dd-5965-aeed-99b3edfc82aa', 'TRICEPS', 'true'),
('a90ea7b4-d544-589d-a9fe-825338a93c8e', '6b442b59-6753-53dc-ad45-5a2a9f389425', 'TRICEPS', 'true'),
('a6844e10-0fc9-5d78-aafc-c48f317de92f', '1d5741a1-f0b3-5e40-acc3-d6797e4854f1', 'TRICEPS', 'true'),
('23114ddf-25cc-5314-a941-9d25ee5b5ff6', 'da6a78a5-2978-503a-af49-adbe62e1d48d', 'TRICEPS', 'true'),
('3b30fa10-6600-55c1-ab30-1c6dc2e6c412', '13450695-6918-52c1-a83a-30295cc0fe9f', 'TRICEPS', 'true'),
('ea2f82d0-a79d-5f6c-a959-de88f92b328c', '88e2288c-2503-5dee-ae51-178f3fc559bc', 'TRICEPS', 'true'),
('a0c554f0-f968-53bb-acde-e0c94cb8ab46', '1bb48598-0901-5e22-a255-3d1b55f0c082', 'TRICEPS', 'true'),
('d9e28be2-529f-5878-a918-a4a95844ba83', '41a86959-6268-57b4-ac3a-b01ed9074c51', 'TRICEPS', 'true'),
('58af7838-a3ec-584f-aa54-0caa3b1e096c', 'f33804fd-dad1-53ff-a3c5-01cbf2786e25', 'TRICEPS', 'true'),
('cb72e33f-ef9a-5f58-a02a-daf7acb4ac55', '3a5c800e-732c-5307-a1e7-cb14c376706e', 'TRICEPS', 'true'),
('bc0f8d15-16cb-55c0-a008-26994dcebc24', 'e4a89ae1-d61f-5a31-a948-bd0b984daf5b', 'TRICEPS', 'true'),
('9bf2921b-33fa-59c3-ad2a-a2bcd17a4b57', '07a814f9-8d50-5718-a80b-cab604f023c4', 'TRICEPS', 'true'),
('1827c3ea-4021-5ac2-a1ae-daadc0934339', '82705d6d-ab07-55ea-abc4-f5e81599379c', 'TRICEPS', 'true'),
('573e05de-efa0-514c-a42a-8c75c3d72075', '6d33c06b-9ffe-5566-a728-8170c663540d', 'TRICEPS', 'true'),
('712b9b30-367b-5186-a74f-8399f573d941', '29a80417-fff3-5e8c-ac35-bf3fb2b85fc2', 'TRICEPS', 'true'),
('ac370895-b498-5735-abdc-331531de3ca1', '665931c3-7884-52d1-a2e6-c0c6e0d3a451', 'TRICEPS', 'true'),
('f4bc1935-a21f-5d1e-a7b9-fa9ffcba90c2', 'c22be196-25af-562a-a47c-3d7d1e72c078', 'TRICEPS', 'true'),
('488df96f-6dec-56ee-a91c-c87cd358cc24', 'c22be196-25af-562a-a47c-3d7d1e72c078', 'CHEST', 'false'),
('49267f0f-71b0-5fda-a8e9-27fa93c297d6', 'c22be196-25af-562a-a47c-3d7d1e72c078', 'SHOULDERS', 'false'),
('955f9303-dda6-5fff-a27c-0d61f18737b3', '629c39f7-5d57-5c86-a929-03f85ebe2196', 'TRICEPS', 'true'),
('e6565cfd-e41b-5529-a774-1268a7a2477b', '629c39f7-5d57-5c86-a929-03f85ebe2196', 'CHEST', 'false'),
('605e46d0-a094-54d1-a6ef-7a7e26b73e0c', '629c39f7-5d57-5c86-a929-03f85ebe2196', 'SHOULDERS', 'false'),
('69e04c2a-1c59-5ecd-ad51-b32f42437643', 'b4a43c8d-06c6-5b4f-a288-70094b9f5671', 'TRICEPS', 'true'),
('8449d402-3697-583d-a6c7-d92bff8a76d3', 'b4a43c8d-06c6-5b4f-a288-70094b9f5671', 'CHEST', 'false'),
('67aaf569-d93f-5ecd-a342-ed7de3cbec9e', 'b4a43c8d-06c6-5b4f-a288-70094b9f5671', 'SHOULDERS', 'false'),
('dc97e32b-a25b-5a9a-aad7-0bc0546c7765', '6d6b7084-efa0-50a1-a6a4-f7cf2c4786a2', 'TRICEPS', 'true'),
('4bd74660-5bd4-5813-af78-93d3de7d85cb', '6d6b7084-efa0-50a1-a6a4-f7cf2c4786a2', 'CHEST', 'false'),
('4fc5cc55-0f03-5222-a886-d28c5a5bb5f3', '6d6b7084-efa0-50a1-a6a4-f7cf2c4786a2', 'SHOULDERS', 'false'),
('98ae775c-f715-5304-a49f-54cd57180342', '48c80d86-d528-5622-a790-857ad59c72e7', 'TRICEPS', 'true'),
('c45f4c60-e3a7-5f2d-a3aa-231aceac7825', '48c80d86-d528-5622-a790-857ad59c72e7', 'CHEST', 'false'),
('bbf60f83-7667-58f9-ae90-be74ea8219c1', '48c80d86-d528-5622-a790-857ad59c72e7', 'SHOULDERS', 'false'),
('bca655c9-3c58-567d-af3b-7a4c4bd8554f', '0adba91b-53ac-5f94-a2fe-7e18a567731a', 'TRICEPS', 'true'),
('701c6eff-4715-5ee8-a15c-8f3ed8394176', '0adba91b-53ac-5f94-a2fe-7e18a567731a', 'CHEST', 'false'),
('96e6e09c-5d9a-5356-a5fb-d5a887ef923f', '0adba91b-53ac-5f94-a2fe-7e18a567731a', 'SHOULDERS', 'false'),
('aad5b062-dcd7-5348-a5f0-a1d565870f72', 'c3fa88bc-498b-5898-a341-58f5cc8fc10b', 'TRICEPS', 'true'),
('103eddd8-3dc5-55f9-acf3-e1115d250291', 'c3fa88bc-498b-5898-a341-58f5cc8fc10b', 'CHEST', 'false'),
('da186ac8-a5e8-56ff-a146-ea6967a072b3', 'c3fa88bc-498b-5898-a341-58f5cc8fc10b', 'SHOULDERS', 'false'),
('a7883b74-657d-5655-a959-d04ea1b1ba4b', '988c939d-7007-5f6f-a2b0-d9e8629cce6b', 'QUADRICEPS', 'true'),
('29dcacc9-1cd8-5cc2-ace6-5644b54118b7', '988c939d-7007-5f6f-a2b0-d9e8629cce6b', 'GLUTES', 'true'),
('6caebb60-47b6-5fb0-af40-838b9877b5e1', '988c939d-7007-5f6f-a2b0-d9e8629cce6b', 'CORE', 'false'),
('0edf38f8-7a5e-532a-aca2-a0bef8b4cf81', '988c939d-7007-5f6f-a2b0-d9e8629cce6b', 'HAMSTRINGS', 'false'),
('1db52029-aa61-55d1-a033-92516a1722b7', '501264cc-4a31-5da0-a359-ba80e56ecc37', 'QUADRICEPS', 'true'),
('135715a6-acaf-5887-abc0-e384c8644b85', '501264cc-4a31-5da0-a359-ba80e56ecc37', 'GLUTES', 'true'),
('eb7a4f34-2185-547b-a0d7-eb3c0760528d', '501264cc-4a31-5da0-a359-ba80e56ecc37', 'CORE', 'false'),
('6c282938-6fe1-5da6-ae84-cd858c9a3e54', '501264cc-4a31-5da0-a359-ba80e56ecc37', 'HAMSTRINGS', 'false'),
('08f65c99-2b70-5bdb-a3d3-c34858cc044b', '09b849b3-4264-54f4-a6cc-aa2c756e1afd', 'QUADRICEPS', 'true'),
('1768314f-cb54-5069-af50-1e40c10b0894', '09b849b3-4264-54f4-a6cc-aa2c756e1afd', 'GLUTES', 'true'),
('1a07ba71-18fa-5546-ae50-0c359cbfa02f', '09b849b3-4264-54f4-a6cc-aa2c756e1afd', 'CORE', 'false'),
('7a9eadb4-02b6-5d44-a67e-d2aa4b176cc7', '09b849b3-4264-54f4-a6cc-aa2c756e1afd', 'HAMSTRINGS', 'false'),
('34696158-0b79-5671-aeae-1b06ebb77a7d', '6229f2a2-d040-5487-a7cf-0a685009ddc3', 'QUADRICEPS', 'true'),
('8107f658-0426-543e-a736-93494d20d4d7', '6229f2a2-d040-5487-a7cf-0a685009ddc3', 'GLUTES', 'true'),
('0353752c-7542-56c9-aad4-aec548e2570c', '6229f2a2-d040-5487-a7cf-0a685009ddc3', 'CORE', 'false'),
('37ad8f9d-e721-563e-a11a-52eda692a0a1', '6229f2a2-d040-5487-a7cf-0a685009ddc3', 'HAMSTRINGS', 'false'),
('40f01dbb-56ff-5ee5-a330-5bfdd7ffad11', '62beec26-b746-5930-ae7d-e6166d95131f', 'QUADRICEPS', 'true'),
('af86a244-c122-5004-aabc-c4341e35ef4e', '62beec26-b746-5930-ae7d-e6166d95131f', 'GLUTES', 'true'),
('f04653c1-4b76-5379-ad17-8cff9bd226d8', '62beec26-b746-5930-ae7d-e6166d95131f', 'CORE', 'false'),
('2bcaf9a6-b1c8-5f09-ad29-b0e4e9f60a72', '62beec26-b746-5930-ae7d-e6166d95131f', 'HAMSTRINGS', 'false'),
('fa80cf1e-564b-5c32-a6ef-a2db81e583d6', '809758b7-c812-516e-a1d8-233bac1015a9', 'QUADRICEPS', 'true'),
('0aa2f57b-3719-51aa-a54d-e6a4e329251c', '809758b7-c812-516e-a1d8-233bac1015a9', 'GLUTES', 'true'),
('9a02d050-213a-5842-a9fe-1902cde4ac77', '809758b7-c812-516e-a1d8-233bac1015a9', 'CORE', 'false'),
('fb59e505-f296-594e-a85d-e3047ab20f88', '809758b7-c812-516e-a1d8-233bac1015a9', 'HAMSTRINGS', 'false'),
('0bbca1ed-aec7-5e53-aed3-e5cd97df5bfc', '13ef2a11-79f8-5c74-afb0-c1b7306018fd', 'QUADRICEPS', 'true'),
('90befd46-0a9a-591e-aba4-e52937a2aff4', '13ef2a11-79f8-5c74-afb0-c1b7306018fd', 'GLUTES', 'true'),
('d0287f77-d18b-5e6b-a87a-d42d144d575b', '13ef2a11-79f8-5c74-afb0-c1b7306018fd', 'CORE', 'false'),
('4da4f660-fefc-5d6e-a331-4d7b544b37a0', '13ef2a11-79f8-5c74-afb0-c1b7306018fd', 'HAMSTRINGS', 'false'),
('4f539464-e270-5850-ae8e-1b07bc36bf0e', 'feb638d4-a814-5232-ac22-6ca8c317103b', 'QUADRICEPS', 'true'),
('86221e22-8ba3-57ff-a9ef-6b03dcda0fb0', 'feb638d4-a814-5232-ac22-6ca8c317103b', 'GLUTES', 'true'),
('463c5f34-ded2-546d-af2a-3fb289d4a92b', 'feb638d4-a814-5232-ac22-6ca8c317103b', 'CORE', 'false'),
('5f27d82d-9ad5-5ac8-a2fa-a0b6f9995d3a', 'feb638d4-a814-5232-ac22-6ca8c317103b', 'HAMSTRINGS', 'false'),
('5bf2185f-ccf1-5e43-aa18-0dbaf52ab8a8', 'd9231bd3-0180-5dff-ae71-0492cf81e265', 'QUADRICEPS', 'true'),
('a79f1536-2f1c-5354-a29d-94c31d399e23', 'd9231bd3-0180-5dff-ae71-0492cf81e265', 'GLUTES', 'true'),
('13044925-2773-5bbf-abf6-c658351f5856', 'd9231bd3-0180-5dff-ae71-0492cf81e265', 'CORE', 'false'),
('22c9225e-ff48-5585-a2a4-78a7fa632565', 'd9231bd3-0180-5dff-ae71-0492cf81e265', 'HAMSTRINGS', 'false'),
('d43ad354-8240-5fbe-a89b-65649f7789f3', 'a1ee4170-f088-53f3-ad4f-1f4313dfdb89', 'QUADRICEPS', 'true'),
('4621ce4b-9bd0-56cd-a1c6-0df9898d3064', 'a1ee4170-f088-53f3-ad4f-1f4313dfdb89', 'GLUTES', 'true'),
('a4caefcf-7c1a-5844-a384-df11694493bd', 'a1ee4170-f088-53f3-ad4f-1f4313dfdb89', 'CORE', 'false'),
('bb4b5e4a-2db2-5144-a4b0-7bd36985e0d7', 'a1ee4170-f088-53f3-ad4f-1f4313dfdb89', 'HAMSTRINGS', 'false'),
('148e93a9-2a17-55aa-a335-4e0f651b0a15', 'babaf030-75a9-58cd-a455-4beccf8cf078', 'QUADRICEPS', 'true'),
('6887d580-1860-57e0-aa7a-de61c76f6d3a', 'babaf030-75a9-58cd-a455-4beccf8cf078', 'GLUTES', 'true'),
('c2f97ac3-8727-5c8b-a31e-7f5f0b5a100a', 'babaf030-75a9-58cd-a455-4beccf8cf078', 'CORE', 'false'),
('d2b959cc-d795-5354-a0a6-185bd96758f9', 'babaf030-75a9-58cd-a455-4beccf8cf078', 'HAMSTRINGS', 'false'),
('26e73ddc-f79d-5879-a242-e08281b1b805', '4f5c81d4-af39-5945-a62e-0709b3861b2f', 'QUADRICEPS', 'true'),
('4c6ea1c7-ad69-547d-a332-fd4f369dcaa5', '4f5c81d4-af39-5945-a62e-0709b3861b2f', 'GLUTES', 'true'),
('ad4a4fff-e694-5628-a9df-0613b3da9218', '4f5c81d4-af39-5945-a62e-0709b3861b2f', 'CORE', 'false'),
('08cd8907-a475-5604-aca2-030f087fd6a5', '4f5c81d4-af39-5945-a62e-0709b3861b2f', 'HAMSTRINGS', 'false'),
('9917437f-6ac9-5121-af15-789ae3a58262', '11b93bd1-8517-5a98-ac1e-5d65a503ff7d', 'QUADRICEPS', 'true'),
('18c31722-bc1e-5031-ab4d-b0c52ca901c0', '11b93bd1-8517-5a98-ac1e-5d65a503ff7d', 'GLUTES', 'true'),
('98928568-d6cd-5502-ab06-af18ef8d0edb', '11b93bd1-8517-5a98-ac1e-5d65a503ff7d', 'CORE', 'false'),
('d0df354b-69d6-59ba-a6ff-67479fa274e6', '11b93bd1-8517-5a98-ac1e-5d65a503ff7d', 'HAMSTRINGS', 'false'),
('2679412c-742e-5e34-a0a2-01f8b2538ac3', '49c24637-b793-5f83-a0f8-532d1486bbc9', 'QUADRICEPS', 'true'),
('0af7c5fc-de9b-537a-a385-a4c07e397b9f', '49c24637-b793-5f83-a0f8-532d1486bbc9', 'GLUTES', 'true'),
('a94888f2-aa22-5824-a672-89913a1ca55f', '49c24637-b793-5f83-a0f8-532d1486bbc9', 'CORE', 'false'),
('b3a5a883-143e-518b-ad0a-8272d0422d5d', '49c24637-b793-5f83-a0f8-532d1486bbc9', 'HAMSTRINGS', 'false'),
('16531a54-2d79-5066-a0c6-745bed811eb0', '5ce80d41-5dd9-5e50-a671-32ddeabf9934', 'QUADRICEPS', 'true'),
('d9279115-5938-54fc-aec7-5d2b452e2154', '5ce80d41-5dd9-5e50-a671-32ddeabf9934', 'GLUTES', 'true'),
('c2c7af0b-61ac-5c52-a41c-b08573ffbd78', '5ce80d41-5dd9-5e50-a671-32ddeabf9934', 'CORE', 'false'),
('6ca2d8fa-73c9-504d-a893-4228978cb275', '5ce80d41-5dd9-5e50-a671-32ddeabf9934', 'HAMSTRINGS', 'false'),
('d1880942-b20b-5273-adb8-2aec164c64ad', '0ca4fec0-9d8e-5759-a907-0c50fc005b94', 'QUADRICEPS', 'true'),
('93a0b80f-1894-532c-ae49-c5b9c0a9d773', '0ca4fec0-9d8e-5759-a907-0c50fc005b94', 'GLUTES', 'true'),
('42ac8459-40ef-5378-ac7a-cb1f4f78f0f7', '0ca4fec0-9d8e-5759-a907-0c50fc005b94', 'CORE', 'false'),
('fb2c81b1-bcaf-54c9-abaf-b8ca1b25b019', '0ca4fec0-9d8e-5759-a907-0c50fc005b94', 'HAMSTRINGS', 'false'),
('4c5271b4-e247-51d7-a5ac-0f787bc2f3d2', 'f0e557f9-f9d5-5454-acef-36f8754af430', 'QUADRICEPS', 'true'),
('25edd187-de4d-5d43-ac52-e8dd8dd53b79', 'f0e557f9-f9d5-5454-acef-36f8754af430', 'GLUTES', 'true'),
('1e87300e-b97d-5e8d-a593-1bcb058eb6ee', 'f0e557f9-f9d5-5454-acef-36f8754af430', 'CORE', 'false'),
('3139097d-377d-5696-abb7-274b30c89ec1', 'f0e557f9-f9d5-5454-acef-36f8754af430', 'HAMSTRINGS', 'false'),
('d4d9f691-584e-59e1-a6c0-6c81dd9c89c6', '10ead2f8-0efb-5b58-a8d8-8f2a0fe56e24', 'QUADRICEPS', 'true'),
('b43ed661-7336-558d-ab73-3e2709e8f6c8', '10ead2f8-0efb-5b58-a8d8-8f2a0fe56e24', 'GLUTES', 'true'),
('ad9103fc-fbc0-593c-af54-23114a7b6ee3', '10ead2f8-0efb-5b58-a8d8-8f2a0fe56e24', 'CORE', 'false'),
('8c4051df-9a3c-57c9-abcb-7c50b0180518', '10ead2f8-0efb-5b58-a8d8-8f2a0fe56e24', 'HAMSTRINGS', 'false'),
('4b2bbd1a-65ae-58cc-ac06-04eeb53ad0ae', 'b3ad8d80-bf65-52d3-aee0-a81951497472', 'QUADRICEPS', 'true'),
('fb48b2a2-0a11-51c0-a6de-26abb6acbaa8', 'b3ad8d80-bf65-52d3-aee0-a81951497472', 'GLUTES', 'true'),
('310cfb1e-6b31-5ce8-a71d-def087c22f64', 'b3ad8d80-bf65-52d3-aee0-a81951497472', 'CORE', 'false'),
('d4b51d94-ec21-56f9-a9aa-34249b4e89ba', 'b3ad8d80-bf65-52d3-aee0-a81951497472', 'HAMSTRINGS', 'false'),
('6906330a-60df-5216-a8e1-46b6dd942b87', 'd57892e0-2a41-5985-a8c0-e76612ccaf16', 'QUADRICEPS', 'true'),
('ce31a834-dbab-51e9-ab18-8b97bf1c45e6', 'd57892e0-2a41-5985-a8c0-e76612ccaf16', 'GLUTES', 'true'),
('3c0a34cb-202b-5fb8-ae2c-f826034d8ecb', 'd57892e0-2a41-5985-a8c0-e76612ccaf16', 'CORE', 'false'),
('7d79bb59-7a40-57cb-ab6a-82c593be578e', 'd57892e0-2a41-5985-a8c0-e76612ccaf16', 'HAMSTRINGS', 'false'),
('6f7e4798-5f35-5624-a48b-1c0e3cc07b2c', '8cc9e312-9b54-5ea1-a301-a33405ece01a', 'QUADRICEPS', 'true'),
('da9f7179-bd08-5b7d-abc5-8065184f1cba', '8cc9e312-9b54-5ea1-a301-a33405ece01a', 'GLUTES', 'true'),
('fb7b7ce1-62a5-58f3-ae6b-7bd44928feee', '8cc9e312-9b54-5ea1-a301-a33405ece01a', 'CORE', 'false'),
('903356d0-1ae7-5a3b-a7e8-c99d4c7517d1', '8cc9e312-9b54-5ea1-a301-a33405ece01a', 'HAMSTRINGS', 'false'),
('2566e015-f91e-5e08-aec8-da47bce5d6ce', 'a9e71269-1b5c-584e-ad9d-66e7a4173b8c', 'QUADRICEPS', 'true'),
('b450f421-eec7-51da-a8a2-f833008b9076', 'a9e71269-1b5c-584e-ad9d-66e7a4173b8c', 'GLUTES', 'true'),
('02e2940a-2138-56c5-a7e1-d4b798e239cb', 'a9e71269-1b5c-584e-ad9d-66e7a4173b8c', 'CORE', 'false'),
('c3b5d0f3-9ea4-5481-a467-24129a997a05', 'a9e71269-1b5c-584e-ad9d-66e7a4173b8c', 'HAMSTRINGS', 'false'),
('e7d3ebbf-8fa3-58e5-a7bc-c90ee0d77262', '046583d3-184e-5f4d-a70a-c75136d7e9dc', 'QUADRICEPS', 'true'),
('d91ca761-802e-532a-a4cc-4960dff1f8a2', '046583d3-184e-5f4d-a70a-c75136d7e9dc', 'GLUTES', 'true'),
('127e3b96-abe4-5f46-a25d-64225eb4db15', '046583d3-184e-5f4d-a70a-c75136d7e9dc', 'CORE', 'false'),
('bc52aa77-5b8c-5acc-a581-1277648d00f7', '046583d3-184e-5f4d-a70a-c75136d7e9dc', 'HAMSTRINGS', 'false'),
('931ed00b-9fa6-5cf6-abae-d67d75363d1d', 'fe6095eb-66a0-5cc8-acc6-3c435d2f2e51', 'QUADRICEPS', 'true'),
('897b086d-3ada-5faa-a930-d2bed38276a9', 'fe6095eb-66a0-5cc8-acc6-3c435d2f2e51', 'GLUTES', 'true'),
('a7063c80-a1ee-5eaf-a0d1-f0fd6ec07a8d', 'fe6095eb-66a0-5cc8-acc6-3c435d2f2e51', 'CORE', 'false'),
('6778ba2b-8f4d-5644-a8ab-c3f7d0c27322', 'fe6095eb-66a0-5cc8-acc6-3c435d2f2e51', 'HAMSTRINGS', 'false'),
('2bad10d7-852d-5471-a397-46ff8eed58b0', '81907975-6b6f-5105-a0b0-371bea40d3b2', 'QUADRICEPS', 'true'),
('49acc60d-7b3d-5445-a36f-bd93d456bcfc', '81907975-6b6f-5105-a0b0-371bea40d3b2', 'GLUTES', 'true'),
('cc2d63c0-d065-5221-a397-edab7bf9f536', '81907975-6b6f-5105-a0b0-371bea40d3b2', 'CORE', 'false'),
('cc6cec59-baff-5aaf-af67-aba4132d4ae6', '81907975-6b6f-5105-a0b0-371bea40d3b2', 'HAMSTRINGS', 'false'),
('3c0c62a1-dc5f-540c-abec-0b8016541279', '7f5752b0-cabd-59ab-aaa7-579fb4153b4d', 'QUADRICEPS', 'true'),
('e3f824a7-e9c9-5ed6-afc4-5c896736d095', '7f5752b0-cabd-59ab-aaa7-579fb4153b4d', 'GLUTES', 'true'),
('c73998dd-111c-5997-a501-33c7f2d04686', '7f5752b0-cabd-59ab-aaa7-579fb4153b4d', 'CORE', 'false'),
('9380cfb7-2565-5843-af51-ee7099d6e1b3', '7f5752b0-cabd-59ab-aaa7-579fb4153b4d', 'HAMSTRINGS', 'false'),
('78fd69ee-7922-5ffb-a1d2-b6e457235b37', '5663030b-7553-5601-aa74-71666c7f6bb0', 'QUADRICEPS', 'true'),
('a931d210-849e-5a60-acf7-aae92112a3ca', '5663030b-7553-5601-aa74-71666c7f6bb0', 'GLUTES', 'true'),
('ce8b37fb-ea91-5833-abc5-b8bc4b2e5a48', '5663030b-7553-5601-aa74-71666c7f6bb0', 'CORE', 'false'),
('faa8dce5-0562-553e-a2d7-0aaee5000862', '5663030b-7553-5601-aa74-71666c7f6bb0', 'HAMSTRINGS', 'false'),
('5b5df395-4331-5d20-a87a-58fa1cbb6604', '2cadc3a2-1230-5303-ae38-f1c43ed611e2', 'QUADRICEPS', 'true'),
('84b4a535-05de-560a-a078-bed9101d82f0', '2cadc3a2-1230-5303-ae38-f1c43ed611e2', 'GLUTES', 'true'),
('73141816-7aa3-577b-a5bc-723f4e5cfc0f', '2cadc3a2-1230-5303-ae38-f1c43ed611e2', 'CORE', 'false'),
('506dff29-2f9d-5e87-ab63-d4637df9c42c', '2cadc3a2-1230-5303-ae38-f1c43ed611e2', 'HAMSTRINGS', 'false'),
('12455da0-1af5-55c6-a50e-304ad4624143', '5e48090c-8f76-5bec-a71b-2cd6ff795a60', 'QUADRICEPS', 'true'),
('d74e0ca8-39a5-5ee3-aa69-cf93f801be90', '5e48090c-8f76-5bec-a71b-2cd6ff795a60', 'GLUTES', 'true'),
('438c6548-46cd-5c83-a5bb-f7b2b99b64e9', '5e48090c-8f76-5bec-a71b-2cd6ff795a60', 'CORE', 'false'),
('0b4cbc57-40ec-59e8-ae16-7aec8d31591d', '5e48090c-8f76-5bec-a71b-2cd6ff795a60', 'HAMSTRINGS', 'false'),
('a1cfbc3c-97b5-5723-a1f2-29e5236f06f5', 'ecfca1bf-1bc1-58ef-a959-40a73ca0670f', 'QUADRICEPS', 'true'),
('3cdd2fc6-9d1d-5949-aae3-a11a2eee3da4', 'ecfca1bf-1bc1-58ef-a959-40a73ca0670f', 'GLUTES', 'true'),
('41fe2968-e551-5960-a6f7-7d56e0fa0635', 'ecfca1bf-1bc1-58ef-a959-40a73ca0670f', 'CORE', 'false'),
('e7d07f5e-b63d-5f2a-a1e7-33d2163a3344', 'ecfca1bf-1bc1-58ef-a959-40a73ca0670f', 'HAMSTRINGS', 'false'),
('601444da-cffd-5ed9-a991-5c16aa779031', 'ca731ebb-85c7-500f-ab66-94f6ee36af0e', 'QUADRICEPS', 'true'),
('b0d8f85d-f290-5678-acaa-a8c13ef39a01', 'ca731ebb-85c7-500f-ab66-94f6ee36af0e', 'GLUTES', 'true'),
('f15ec4e5-c86e-5f64-a058-4f63bcb1a1c3', 'ca731ebb-85c7-500f-ab66-94f6ee36af0e', 'CORE', 'false'),
('a7ee339d-7581-5db7-a3b5-3bc6fc27148b', 'ca731ebb-85c7-500f-ab66-94f6ee36af0e', 'HAMSTRINGS', 'false'),
('db889c2c-f7cf-5465-afea-1db5608ef9e2', '85cabd5c-12f2-5e40-a60c-bb8ef8eecf38', 'QUADRICEPS', 'true'),
('a87cc0c0-16e0-5947-a450-5ca53a339c62', '85cabd5c-12f2-5e40-a60c-bb8ef8eecf38', 'GLUTES', 'true'),
('fb57b6da-e361-52fa-a517-c1b6e8642c8f', '85cabd5c-12f2-5e40-a60c-bb8ef8eecf38', 'HAMSTRINGS', 'false'),
('10239297-0148-5801-a979-ba8c9024a7e3', '85cabd5c-12f2-5e40-a60c-bb8ef8eecf38', 'CORE', 'false'),
('d17dd943-5eb9-58f1-adfc-691196cd9a96', 'c759dd79-cf30-547d-a4d9-6ae537383ff5', 'QUADRICEPS', 'true'),
('66b22efa-edd8-50af-a882-139009110074', 'c759dd79-cf30-547d-a4d9-6ae537383ff5', 'GLUTES', 'true'),
('07a2bc5b-4404-5d4a-a615-a2f0b771875f', 'c759dd79-cf30-547d-a4d9-6ae537383ff5', 'HAMSTRINGS', 'false'),
('b1cb5e0e-861f-509e-ad52-2a1752c76ac3', 'c759dd79-cf30-547d-a4d9-6ae537383ff5', 'CORE', 'false'),
('d9e273e2-1eec-55dd-a834-f88b812b9cbc', '6c490ac4-0944-50e3-af8d-b7b4da450ae1', 'QUADRICEPS', 'true'),
('a5bd00e2-e62c-5d42-afc6-02b7cd4a546a', '6c490ac4-0944-50e3-af8d-b7b4da450ae1', 'GLUTES', 'true'),
('6552c580-f5b7-5f43-af9d-777fa925daa1', '6c490ac4-0944-50e3-af8d-b7b4da450ae1', 'HAMSTRINGS', 'false'),
('72c1edd7-8e81-5098-a97e-cf582debe26a', '6c490ac4-0944-50e3-af8d-b7b4da450ae1', 'CORE', 'false'),
('4b2e0f53-7222-5665-a24b-147d3441f5e9', 'c3454647-a15b-5051-aea7-f5e221d8ce6e', 'QUADRICEPS', 'true'),
('3d8bdfdd-1b8f-599e-a3f4-675987b838e2', 'c3454647-a15b-5051-aea7-f5e221d8ce6e', 'GLUTES', 'true'),
('b0e024db-927a-5067-a4b5-b51301b2d347', 'c3454647-a15b-5051-aea7-f5e221d8ce6e', 'HAMSTRINGS', 'false'),
('113af1be-4567-5f83-ae92-8c8614149b8d', 'c3454647-a15b-5051-aea7-f5e221d8ce6e', 'CORE', 'false'),
('124fa3b0-329c-5d50-a446-82f2fa62274a', '747927ba-a3c1-503f-a48c-09f73d307f30', 'QUADRICEPS', 'true'),
('8c258f53-921a-5427-a9aa-2c05937ad355', '747927ba-a3c1-503f-a48c-09f73d307f30', 'GLUTES', 'true'),
('3c4918dd-82ff-5607-ae5a-84a8ac8c651f', '747927ba-a3c1-503f-a48c-09f73d307f30', 'HAMSTRINGS', 'false'),
('dd51f165-5e00-59d4-ac4a-53b0dc24902b', '747927ba-a3c1-503f-a48c-09f73d307f30', 'CORE', 'false'),
('050ec8f7-98e9-5820-abbf-aed8eb9c626f', '96994061-8298-5d2a-a225-ca7106ee94e5', 'QUADRICEPS', 'true'),
('46be82b3-32b4-53fd-ad2d-a635b2086892', '96994061-8298-5d2a-a225-ca7106ee94e5', 'GLUTES', 'true'),
('e395fa86-9891-57a1-a99c-3a9a1ce6b2b7', '96994061-8298-5d2a-a225-ca7106ee94e5', 'HAMSTRINGS', 'false'),
('3e3c821d-5a64-5652-a685-57a6c36b0820', '96994061-8298-5d2a-a225-ca7106ee94e5', 'CORE', 'false'),
('cd6f8050-8263-511a-aa40-7dba195ee0a9', '1d3763d5-8ef0-5679-a7eb-23f08485c524', 'QUADRICEPS', 'true'),
('a8e53082-c43f-5af0-a81d-871bf40dcff3', '1d3763d5-8ef0-5679-a7eb-23f08485c524', 'GLUTES', 'true'),
('661cdf6a-b0db-55d2-a9d0-219112c35cdb', '1d3763d5-8ef0-5679-a7eb-23f08485c524', 'HAMSTRINGS', 'false'),
('f9447d24-19ba-5966-ac9b-6f4f9e31aea6', '1d3763d5-8ef0-5679-a7eb-23f08485c524', 'CORE', 'false'),
('bde785d4-3b80-5df0-a0f5-f237bc0bfb18', 'adf1eaa4-9cd2-5b67-a547-857447a18490', 'QUADRICEPS', 'true'),
('ecfa3b99-63f4-5375-afd8-5bb8dd9f5d8e', 'adf1eaa4-9cd2-5b67-a547-857447a18490', 'GLUTES', 'true'),
('97e8ad67-d157-5e0a-a410-8ed6087635d3', 'adf1eaa4-9cd2-5b67-a547-857447a18490', 'HAMSTRINGS', 'false'),
('55b3b3a4-cad9-5ecf-ade8-9fb6b3529dc7', 'adf1eaa4-9cd2-5b67-a547-857447a18490', 'CORE', 'false'),
('15375e47-fac7-5b1f-a56d-7f0ef8c35c5d', 'c960e9fe-c9c1-5615-a6de-7a78471a508c', 'QUADRICEPS', 'true'),
('5060ac9e-c903-56d0-ac4d-22e6b97a5113', 'c960e9fe-c9c1-5615-a6de-7a78471a508c', 'GLUTES', 'true'),
('150bf649-ae1f-5a86-ae17-7091e419206e', 'c960e9fe-c9c1-5615-a6de-7a78471a508c', 'HAMSTRINGS', 'false'),
('afe4ed6b-ded8-5aaa-a856-d7bad838ed53', 'c960e9fe-c9c1-5615-a6de-7a78471a508c', 'CORE', 'false'),
('35c979da-667c-563f-aea7-56122f605c2b', '4fc3165d-8f05-5d7e-a736-75824398d2a4', 'QUADRICEPS', 'true'),
('f85faf2d-0136-5f4c-a97f-969816c28081', '4fc3165d-8f05-5d7e-a736-75824398d2a4', 'GLUTES', 'true'),
('c232f945-6f62-50b4-a929-956bca939ee7', '4fc3165d-8f05-5d7e-a736-75824398d2a4', 'HAMSTRINGS', 'false'),
('0aa0c110-4ba6-5c87-afdf-46a258b8c72c', '4fc3165d-8f05-5d7e-a736-75824398d2a4', 'CORE', 'false'),
('2384705f-4e2f-5a10-a765-5e737d1598bb', '1973a48b-0c33-5e43-ae08-f0759cb6781e', 'QUADRICEPS', 'true'),
('61b74aae-83ac-5843-abf5-c86d56b49884', '1973a48b-0c33-5e43-ae08-f0759cb6781e', 'GLUTES', 'true'),
('530777a0-9f0d-53c0-a79f-e352cab9a6da', '1973a48b-0c33-5e43-ae08-f0759cb6781e', 'HAMSTRINGS', 'false'),
('b4de3d93-1a9d-5bba-a0cc-c5147e7ee62b', '1973a48b-0c33-5e43-ae08-f0759cb6781e', 'CORE', 'false'),
('9ccbbf8b-7728-52bf-ac79-0b4a94319742', '57437f1c-324b-52fc-a3f8-56b677211adf', 'QUADRICEPS', 'true'),
('764998e0-8aad-5369-a5b2-3a11121a4a0d', '57437f1c-324b-52fc-a3f8-56b677211adf', 'GLUTES', 'true'),
('8d8285f3-560f-5892-a7ba-8a19644dd578', '57437f1c-324b-52fc-a3f8-56b677211adf', 'HAMSTRINGS', 'false'),
('05bf6e7d-6496-5132-a52b-a2c1381ee97a', '57437f1c-324b-52fc-a3f8-56b677211adf', 'CORE', 'false'),
('2845ec1b-98b8-5b1b-aabb-705a48c6df07', '65d949a7-3571-5e98-ae13-cb597d8b743f', 'QUADRICEPS', 'true'),
('0adb1f0c-bbf3-57c5-a9c6-7dab22166fca', '65d949a7-3571-5e98-ae13-cb597d8b743f', 'GLUTES', 'true'),
('487d5b4d-3216-57d4-a9b1-7ff1ec629d0c', '65d949a7-3571-5e98-ae13-cb597d8b743f', 'HAMSTRINGS', 'false'),
('c87744e7-3007-5e02-a3c4-0bd08470637b', '65d949a7-3571-5e98-ae13-cb597d8b743f', 'CORE', 'false'),
('51a199bb-8709-52e1-a21a-d16221f847f7', '74f402e3-60c7-5291-aa7a-802330846d22', 'QUADRICEPS', 'true'),
('057ee84a-f677-5565-a99d-0a4418c6b451', '74f402e3-60c7-5291-aa7a-802330846d22', 'GLUTES', 'true'),
('015bbb94-4081-56bd-a8a5-512a04d7c762', '74f402e3-60c7-5291-aa7a-802330846d22', 'HAMSTRINGS', 'false'),
('a2d642f5-7d4e-59d4-aad2-b7d2527e6801', '74f402e3-60c7-5291-aa7a-802330846d22', 'CORE', 'false'),
('9a54994f-99a5-5de8-a13f-b6e59b075a05', 'd6f8f539-782a-5103-aa05-2fb03ce7f07f', 'QUADRICEPS', 'true'),
('be1c66ce-5b42-5c2e-a844-6164eeb62829', 'd6f8f539-782a-5103-aa05-2fb03ce7f07f', 'GLUTES', 'true'),
('0a7143ec-9ed7-5fcc-a52e-6a52746f0dbe', 'd6f8f539-782a-5103-aa05-2fb03ce7f07f', 'HAMSTRINGS', 'false'),
('9fb37bad-6597-5d57-a6fc-8f125b3bdd48', 'd6f8f539-782a-5103-aa05-2fb03ce7f07f', 'CORE', 'false'),
('58a46a42-8a1b-5161-ad54-6c8542c0fbef', '5952c7ad-b028-5fe5-a4ed-098f4f6bd236', 'QUADRICEPS', 'true'),
('6ca837a8-ffb6-5a43-a0d6-1327ffd94af7', '5952c7ad-b028-5fe5-a4ed-098f4f6bd236', 'GLUTES', 'true'),
('e3909d0a-3a06-5cc6-a9d1-ecc10413cc99', '5952c7ad-b028-5fe5-a4ed-098f4f6bd236', 'HAMSTRINGS', 'false'),
('41e5f741-59d4-57fe-a17b-f12bd2fae9f3', '5952c7ad-b028-5fe5-a4ed-098f4f6bd236', 'CORE', 'false'),
('72431a99-0080-5552-a811-e12fbf35f712', '57be3067-0ed3-5e81-a83e-3f245a123822', 'QUADRICEPS', 'true'),
('4f1e52ce-6765-5dd0-a076-c8d4a183719e', '57be3067-0ed3-5e81-a83e-3f245a123822', 'GLUTES', 'true'),
('3f51a7b9-80e6-55e5-aef3-2836a23ea32b', '57be3067-0ed3-5e81-a83e-3f245a123822', 'HAMSTRINGS', 'false'),
('2f28f8d5-dce6-5ca6-ac54-7d1d2a5f6949', '57be3067-0ed3-5e81-a83e-3f245a123822', 'CORE', 'false'),
('0447649f-53d0-59cf-af83-69f46a453d6b', '5227e56f-cebd-5d80-ae8f-a07a36fd4ab3', 'QUADRICEPS', 'true'),
('50a07705-ed99-5fd1-a30c-48e8aa3d7186', '5227e56f-cebd-5d80-ae8f-a07a36fd4ab3', 'GLUTES', 'true'),
('43dcf46c-0345-56d3-a68a-50ebb59e5943', '5227e56f-cebd-5d80-ae8f-a07a36fd4ab3', 'HAMSTRINGS', 'false'),
('a88514b7-2f4e-5bd0-ae6e-d4b6c6877367', '5227e56f-cebd-5d80-ae8f-a07a36fd4ab3', 'CORE', 'false'),
('2a2b3d1b-05cc-5c11-ad5a-10f4b53a688b', 'ef36b485-92a5-5981-a823-04c7bf737af9', 'QUADRICEPS', 'true'),
('e5e1df64-220d-55fa-a85d-735b994613ef', 'ef36b485-92a5-5981-a823-04c7bf737af9', 'GLUTES', 'true'),
('329b562f-f245-5c8c-a85b-bb0a5cb71ca3', 'ef36b485-92a5-5981-a823-04c7bf737af9', 'HAMSTRINGS', 'false'),
('68b283dd-ab7e-5261-a525-1ac6b57abcd5', 'ef36b485-92a5-5981-a823-04c7bf737af9', 'CORE', 'false'),
('dd2b923b-0404-52ec-a409-fa91afe2455c', '08c6de8b-9b26-59b8-a69f-365d2549a003', 'QUADRICEPS', 'true'),
('e4551fb9-e31b-5239-a275-73a3033ded1e', '08c6de8b-9b26-59b8-a69f-365d2549a003', 'GLUTES', 'true'),
('61aab5a5-1a4a-5eaf-af29-c39316967b4f', '08c6de8b-9b26-59b8-a69f-365d2549a003', 'HAMSTRINGS', 'false'),
('3e3ef31a-c265-5573-a1cf-00f582fe3683', '08c6de8b-9b26-59b8-a69f-365d2549a003', 'CORE', 'false'),
('ba1465c1-7745-5690-a039-d3537a569b2a', 'd9db18b9-c195-5d59-a041-661920cbb2e0', 'QUADRICEPS', 'true'),
('8e8b9594-91a2-57c8-a4e0-34449dec93fa', 'd9db18b9-c195-5d59-a041-661920cbb2e0', 'GLUTES', 'true'),
('6b8e1be5-1764-57fa-aed6-75d7a308cec5', 'd9db18b9-c195-5d59-a041-661920cbb2e0', 'HAMSTRINGS', 'false'),
('d6539808-4510-5ab7-a04a-d93f806a34a7', 'd9db18b9-c195-5d59-a041-661920cbb2e0', 'CORE', 'false'),
('5c06ac08-fd84-51e9-aaac-722cc2a938ff', '7f1fc5a6-1531-5251-abd6-66280fdbec3c', 'QUADRICEPS', 'true'),
('ca7558af-88ec-5fb9-a7dc-56791ed8c52b', '7f1fc5a6-1531-5251-abd6-66280fdbec3c', 'GLUTES', 'true'),
('f4e93798-5dc2-5768-a393-d9c126aa6c39', '7f1fc5a6-1531-5251-abd6-66280fdbec3c', 'HAMSTRINGS', 'false'),
('dac5149d-c6a4-5460-a294-7e514bbf1c4e', '7f1fc5a6-1531-5251-abd6-66280fdbec3c', 'CORE', 'false'),
('21852e44-a283-5aa1-a68f-7947ad3464b1', '5487f3e7-b9aa-5bbf-a711-ab0da98272ad', 'QUADRICEPS', 'true'),
('e4f95bc3-5648-546e-a8b3-e6d067234883', '5487f3e7-b9aa-5bbf-a711-ab0da98272ad', 'GLUTES', 'true'),
('1ad498ba-5641-5060-a682-86e367665212', '5487f3e7-b9aa-5bbf-a711-ab0da98272ad', 'HAMSTRINGS', 'false'),
('4b6a1f28-0c2e-526a-ad91-84d62be3e1d0', '5487f3e7-b9aa-5bbf-a711-ab0da98272ad', 'CORE', 'false'),
('ebb554fa-b209-5352-a685-91fe35f95f70', 'e96cb17b-5c0a-54d9-ad8f-f97e7e779197', 'QUADRICEPS', 'true'),
('74bc5a8b-4170-5c64-af90-d785615e5229', 'e96cb17b-5c0a-54d9-ad8f-f97e7e779197', 'GLUTES', 'true'),
('faa23196-267f-548f-a344-ccfe69dfda4d', 'e96cb17b-5c0a-54d9-ad8f-f97e7e779197', 'HAMSTRINGS', 'false'),
('c85fa9cc-f035-5501-a9ef-5164fdb00312', 'e96cb17b-5c0a-54d9-ad8f-f97e7e779197', 'CORE', 'false'),
('6f64effc-27d3-58da-a6f0-88618d4d944a', '3ae10bf4-38c7-5519-a35d-6be1e6bd10d0', 'QUADRICEPS', 'true'),
('68de7cf4-ac47-5e10-a095-ea2ba141305d', '3ae10bf4-38c7-5519-a35d-6be1e6bd10d0', 'GLUTES', 'true'),
('ba48b749-b86a-5db3-aeeb-b14ad020a5a0', '3ae10bf4-38c7-5519-a35d-6be1e6bd10d0', 'HAMSTRINGS', 'false'),
('4206ff8f-786b-508d-ab3e-d78df5b13b8a', '3ae10bf4-38c7-5519-a35d-6be1e6bd10d0', 'CORE', 'false'),
('cf5d57cc-2642-52cd-aab5-7cd3eae9d5cc', '605e1412-8743-5ee7-aa61-b7ba3f37a9c7', 'QUADRICEPS', 'true'),
('515fd469-e3ef-5d1d-a45f-ec058859fe93', '605e1412-8743-5ee7-aa61-b7ba3f37a9c7', 'GLUTES', 'true'),
('226618f5-e2b2-5dfa-a129-1dc52839a140', '605e1412-8743-5ee7-aa61-b7ba3f37a9c7', 'HAMSTRINGS', 'false'),
('0dab960e-e8cc-51c6-a726-2ceabf694312', '605e1412-8743-5ee7-aa61-b7ba3f37a9c7', 'CORE', 'false'),
('9d866b1a-6099-5b73-aec6-716bc031de8b', '60f78e2a-b692-56e7-a5bd-2423c52dfb59', 'QUADRICEPS', 'true'),
('a38c86ca-1f4b-5fc4-a12f-2f455d49c0f0', '60f78e2a-b692-56e7-a5bd-2423c52dfb59', 'GLUTES', 'true'),
('0ca01373-0ffc-5860-aeea-c55798d9f753', '60f78e2a-b692-56e7-a5bd-2423c52dfb59', 'HAMSTRINGS', 'false'),
('1dfef732-6bad-52e0-a473-58717e3cdcab', '60f78e2a-b692-56e7-a5bd-2423c52dfb59', 'CORE', 'false'),
('333d2093-2f22-5063-a6f3-41abba3cbce7', 'f859b715-2c6e-5e62-add3-d6f908713474', 'QUADRICEPS', 'true'),
('6a15682f-b937-5201-a5fe-99e2de2f29a0', 'f859b715-2c6e-5e62-add3-d6f908713474', 'GLUTES', 'true'),
('19d527dc-7ab4-545e-a293-a9ec9759e257', 'f859b715-2c6e-5e62-add3-d6f908713474', 'HAMSTRINGS', 'false'),
('fa2b7299-baa6-5c06-a536-97f8c544bda2', 'f859b715-2c6e-5e62-add3-d6f908713474', 'CORE', 'false'),
('dd53e017-ab8e-50e5-aee5-b608ce193325', 'fa5ca16d-f03b-5c6c-a85d-572e907fcc04', 'QUADRICEPS', 'true'),
('a1e1afb7-8693-5397-afbb-ee19ff24e5b0', 'fa5ca16d-f03b-5c6c-a85d-572e907fcc04', 'GLUTES', 'true'),
('b31de567-2723-5105-aca0-efecfbbf6199', 'fa5ca16d-f03b-5c6c-a85d-572e907fcc04', 'HAMSTRINGS', 'false'),
('277faa2e-fcd0-5cc2-ac62-1013b0b7639c', 'fa5ca16d-f03b-5c6c-a85d-572e907fcc04', 'CORE', 'false'),
('6176fed4-67e0-589c-a6bd-56bac290ab68', '02390c49-c9c9-5b0b-ae53-229185df14a4', 'QUADRICEPS', 'true'),
('0f5374b6-649d-593f-a808-afaa9b294866', '02390c49-c9c9-5b0b-ae53-229185df14a4', 'GLUTES', 'true'),
('44284304-3e21-592c-a170-5048c3ebc8a7', '02390c49-c9c9-5b0b-ae53-229185df14a4', 'HAMSTRINGS', 'false'),
('5f0d624c-171c-569a-a2df-39ca0540bbcd', '02390c49-c9c9-5b0b-ae53-229185df14a4', 'CORE', 'false'),
('daaebc7f-5031-5fe8-a9eb-b9d4a8834a0f', 'cf695bb4-4781-596f-af7e-c5308690f12b', 'QUADRICEPS', 'true'),
('a0afbe04-61c7-506e-a178-8970c54818d7', 'cf695bb4-4781-596f-af7e-c5308690f12b', 'GLUTES', 'true'),
('d319dc82-87bc-5035-ad6c-abe812d93ba5', 'cf695bb4-4781-596f-af7e-c5308690f12b', 'HAMSTRINGS', 'false'),
('1b0dff03-25c3-52ee-a676-98f567b45f7a', 'cf695bb4-4781-596f-af7e-c5308690f12b', 'CORE', 'false'),
('1cdfa507-11c0-503f-ae23-a865f6012b86', '536bfbb0-0884-59ad-a9f7-de49393ad4f4', 'QUADRICEPS', 'true'),
('85862062-30d2-5b07-a358-467b3a21cf51', '536bfbb0-0884-59ad-a9f7-de49393ad4f4', 'GLUTES', 'true'),
('0acc2377-6509-5b97-a6e3-4675a2556f9c', '536bfbb0-0884-59ad-a9f7-de49393ad4f4', 'HAMSTRINGS', 'false'),
('dac5c730-149a-5377-a844-01088bbdf63d', '536bfbb0-0884-59ad-a9f7-de49393ad4f4', 'CORE', 'false'),
('90f6d111-4a1c-5762-ad31-f8eebc6f9d3a', 'c85bade4-140d-56bc-afaa-8811c5bb2ddc', 'QUADRICEPS', 'true'),
('8718ee78-f698-545b-ab42-48ef02daf57b', 'c85bade4-140d-56bc-afaa-8811c5bb2ddc', 'GLUTES', 'true'),
('ee32fd81-fd33-541d-afd6-b27b0a46eab3', 'c85bade4-140d-56bc-afaa-8811c5bb2ddc', 'HAMSTRINGS', 'false'),
('f4ff5291-1c71-52de-a8ed-031695d2b50f', 'c85bade4-140d-56bc-afaa-8811c5bb2ddc', 'CORE', 'false'),
('ff656422-68d4-5c63-a558-cae4115c3631', 'ac1db81c-ed14-5165-abb5-49a44daee3f5', 'QUADRICEPS', 'true'),
('f12636f7-fc43-5d99-ab9c-6a610dfc590a', 'ac1db81c-ed14-5165-abb5-49a44daee3f5', 'GLUTES', 'true'),
('c33d0a74-7288-5dcb-ac85-d0c7714a59fe', 'ac1db81c-ed14-5165-abb5-49a44daee3f5', 'HAMSTRINGS', 'false'),
('51409a3d-8411-5dbc-a4a2-88174b8b9cb0', 'ac1db81c-ed14-5165-abb5-49a44daee3f5', 'CORE', 'false'),
('ce70e875-bb6f-551c-a3aa-ad2847d3f397', '11a82ed6-ae70-5e47-a35f-8199126f1777', 'QUADRICEPS', 'true'),
('2ddb1fa1-3098-5e40-a5b6-52aa025a48fb', '11a82ed6-ae70-5e47-a35f-8199126f1777', 'GLUTES', 'true'),
('e65a5a71-db92-5aed-a87a-b8f4f0e850db', '11a82ed6-ae70-5e47-a35f-8199126f1777', 'HAMSTRINGS', 'false'),
('60aa4513-ec3a-5834-a2c0-35fcab90aa35', '11a82ed6-ae70-5e47-a35f-8199126f1777', 'CORE', 'false'),
('401a363d-c67c-53ab-a9ad-e72c7f853143', '45a89f74-3490-5541-aa4f-410f0d424ceb', 'QUADRICEPS', 'true'),
('5f1ce4d7-8ea8-5f2c-a019-07e2db88b6bf', '45a89f74-3490-5541-aa4f-410f0d424ceb', 'GLUTES', 'true'),
('ade5e5cf-e66e-5522-a193-801687aa47d3', '45a89f74-3490-5541-aa4f-410f0d424ceb', 'HAMSTRINGS', 'false'),
('a2298c23-0a23-55f4-a164-2a93a4560210', '45a89f74-3490-5541-aa4f-410f0d424ceb', 'CORE', 'false'),
('3ad5240a-c509-57f4-a6c6-a3c6e637a650', '2bcafaa6-4770-5dcf-abd3-2cc6d8756148', 'QUADRICEPS', 'true'),
('7785147c-8d70-5c7e-a966-ed4b6096071b', '2bcafaa6-4770-5dcf-abd3-2cc6d8756148', 'GLUTES', 'true'),
('50f84f88-db6b-552d-a93b-c65eea61ebf7', '2bcafaa6-4770-5dcf-abd3-2cc6d8756148', 'HAMSTRINGS', 'false'),
('d1233e87-bc7d-5a7a-afc8-1c2fdeb5f328', '2bcafaa6-4770-5dcf-abd3-2cc6d8756148', 'CORE', 'false'),
('80a00a95-6dc4-5154-a8ad-de6d417ae225', '38b8bb9e-180d-5fce-aa6e-e82e76a6fc58', 'QUADRICEPS', 'true'),
('69bf9e2b-d6d1-5fcf-aa56-66f9648b7d82', '38b8bb9e-180d-5fce-aa6e-e82e76a6fc58', 'GLUTES', 'true'),
('d201cdbf-8960-5078-a18d-0836a7c7bf7c', '38b8bb9e-180d-5fce-aa6e-e82e76a6fc58', 'HAMSTRINGS', 'false'),
('df8b6fbb-b32d-5b48-a40f-48cbb9530b47', '38b8bb9e-180d-5fce-aa6e-e82e76a6fc58', 'CORE', 'false'),
('b3807be9-ed2d-573d-afea-b9a9882e4f31', '4376c21f-c0ba-56b8-a806-835e0b09c8e1', 'QUADRICEPS', 'true'),
('090b89de-a1fd-5435-acca-e31644621063', '4376c21f-c0ba-56b8-a806-835e0b09c8e1', 'GLUTES', 'true'),
('1b9b4deb-557f-55a8-a2d3-831f874e6dea', '4376c21f-c0ba-56b8-a806-835e0b09c8e1', 'HAMSTRINGS', 'false'),
('a12e9d9d-0008-538e-a0f7-e890f1e3df43', '4376c21f-c0ba-56b8-a806-835e0b09c8e1', 'CORE', 'false'),
('64e75684-bdba-5f62-ad70-c66cf233285e', '67b36ccb-467e-5b7a-aa3d-2a63578e5cb5', 'QUADRICEPS', 'true'),
('702cbad6-e5bb-5170-acb6-4c638f581ca5', '67b36ccb-467e-5b7a-aa3d-2a63578e5cb5', 'GLUTES', 'true'),
('b02be521-38d0-564e-a773-d38a947f035c', '67b36ccb-467e-5b7a-aa3d-2a63578e5cb5', 'HAMSTRINGS', 'false'),
('4c8d7cad-ad85-5307-aa50-d33a7b440b16', '67b36ccb-467e-5b7a-aa3d-2a63578e5cb5', 'CORE', 'false'),
('96efb963-351b-5e6a-a57d-99ed39abec9a', 'aa519802-ad63-57ed-a1d7-2c82e1e7ffa4', 'QUADRICEPS', 'true'),
('39cf72f2-bf35-55fe-a2a0-5e547ea34ebd', 'aa519802-ad63-57ed-a1d7-2c82e1e7ffa4', 'GLUTES', 'true'),
('1a22da31-b63f-5e52-ab8d-476432d02fdd', 'aa519802-ad63-57ed-a1d7-2c82e1e7ffa4', 'HAMSTRINGS', 'false'),
('af2e9935-9719-5c75-af2a-d650ccbf4629', '6909f2c2-302c-5a4e-a291-282b351b2b77', 'QUADRICEPS', 'true'),
('726ce8e9-957a-5ec2-a83f-99dd9c2bddf7', '6909f2c2-302c-5a4e-a291-282b351b2b77', 'GLUTES', 'true'),
('582ae20f-72bf-5767-abac-9641b49b81c4', '6909f2c2-302c-5a4e-a291-282b351b2b77', 'HAMSTRINGS', 'false'),
('564f1cf4-d4af-5cb8-a50b-b48855fe09fc', '0a81b59b-a35d-541e-a7f3-4c4f8e3e3c82', 'QUADRICEPS', 'true'),
('b012ef18-5800-50bb-a997-08e926d43057', '0a81b59b-a35d-541e-a7f3-4c4f8e3e3c82', 'GLUTES', 'true'),
('bb10d07e-9b0b-56f8-ac4e-d3556771e8e2', '0a81b59b-a35d-541e-a7f3-4c4f8e3e3c82', 'HAMSTRINGS', 'false'),
('e7c44e43-9f8e-5786-ab02-2336b093e27e', '6fcf1529-bdc3-521b-ad91-4f91c06894b8', 'QUADRICEPS', 'true'),
('cc84dc75-3f15-5abf-ab06-1f87a55ab9b2', '6fcf1529-bdc3-521b-ad91-4f91c06894b8', 'GLUTES', 'true'),
('43cdb396-3735-5d26-a740-244a4af18ed5', '6fcf1529-bdc3-521b-ad91-4f91c06894b8', 'HAMSTRINGS', 'false'),
('a7e3c385-2247-58b1-acd0-e980c962b027', 'd7bb5a1e-212a-596b-ab79-1366d677b7ea', 'QUADRICEPS', 'true'),
('a8772970-f855-55a1-a3be-ceb4e029f478', 'd7bb5a1e-212a-596b-ab79-1366d677b7ea', 'GLUTES', 'true'),
('a0893295-12e2-5441-af90-b32e0d64526f', 'd7bb5a1e-212a-596b-ab79-1366d677b7ea', 'HAMSTRINGS', 'false'),
('c419b3c5-3ba2-525c-aae6-721a7219c8b2', '56b10ace-e629-5951-ac95-0c43a7ec9984', 'QUADRICEPS', 'true'),
('22a41d6c-a9d2-5d74-a462-8252f766c70d', '6768a5ee-359a-50ed-ab17-ddf5d870da2f', 'QUADRICEPS', 'true'),
('5cdf7ed8-7674-5dd2-aa6a-8919caa3b07c', 'a14e6dd3-a64c-5c5d-ab9c-2cdc2f86063e', 'QUADRICEPS', 'true'),
('38c09a7f-049b-58a2-a844-61d2fbd874ec', 'b72e3a4f-a4a5-5315-a3ce-a968f477fa31', 'QUADRICEPS', 'true'),
('652861d5-58ea-5f6b-a81f-53059667ab04', '29eac661-c575-580a-a2b1-19bd78dc55bc', 'QUADRICEPS', 'true'),
('59af37a6-0062-5e8c-a178-3fc2cde73ef2', '57d072cb-95da-5bae-a576-0ecb0a99fc8a', 'HAMSTRINGS', 'true'),
('154ea209-f3f1-5ce8-a8cd-f1d035ec4788', '57d072cb-95da-5bae-a576-0ecb0a99fc8a', 'GLUTES', 'true'),
('f0015be9-a2bf-5efe-adb8-f09522c89e84', '57d072cb-95da-5bae-a576-0ecb0a99fc8a', 'BACK', 'false'),
('f35b286d-3abb-507e-a10b-fb2f2bc14fe0', '57d072cb-95da-5bae-a576-0ecb0a99fc8a', 'CORE', 'false'),
('e2b8fe9f-a7e0-5ead-a05d-a43f8fffc768', '6b437ae3-c5d4-5e93-ad43-af5071a58f8b', 'HAMSTRINGS', 'true'),
('35535d34-5328-5a0b-a20f-05c1ead7fd17', '6b437ae3-c5d4-5e93-ad43-af5071a58f8b', 'GLUTES', 'true'),
('1a7d36cb-7f79-50c6-a122-78bdc359307e', '6b437ae3-c5d4-5e93-ad43-af5071a58f8b', 'BACK', 'false'),
('2ff2002e-4478-56bc-ae1b-a6c626594a48', '6b437ae3-c5d4-5e93-ad43-af5071a58f8b', 'CORE', 'false'),
('4f19cecd-b17c-5197-a8db-73f21e309751', 'a34a2187-b433-585b-ab7d-ce02054cdc14', 'HAMSTRINGS', 'true'),
('8e801ff7-7fa6-5c9a-a332-42bd1cc33289', 'a34a2187-b433-585b-ab7d-ce02054cdc14', 'GLUTES', 'true'),
('612f50a1-54f0-5757-a56a-bac1c400ce5f', 'a34a2187-b433-585b-ab7d-ce02054cdc14', 'BACK', 'false'),
('a5ac294b-1f7a-5b36-aae4-c5cbafbad0d4', 'a34a2187-b433-585b-ab7d-ce02054cdc14', 'CORE', 'false'),
('b9261ede-a366-54c7-affd-1edc5236da68', '2823b0ad-d1dc-5368-a547-0d495defd332', 'HAMSTRINGS', 'true'),
('e2130681-b369-5983-a407-25c4acf71090', '2823b0ad-d1dc-5368-a547-0d495defd332', 'GLUTES', 'true'),
('0e291245-aefc-5053-aeee-3703c286438b', '2823b0ad-d1dc-5368-a547-0d495defd332', 'BACK', 'false'),
('8361047c-37f6-5ecf-add5-b5abf4e13a8a', '2823b0ad-d1dc-5368-a547-0d495defd332', 'CORE', 'false'),
('7908807a-afbb-522e-aa4b-618a483e49e0', '1f6878fd-5524-5a48-a35d-398a6525047b', 'HAMSTRINGS', 'true'),
('bdabcdb6-c911-5a6b-ad1a-e0fa2de79955', '1f6878fd-5524-5a48-a35d-398a6525047b', 'GLUTES', 'true'),
('527c9d2a-2f64-5969-a85b-16dbfee1eaa0', '1f6878fd-5524-5a48-a35d-398a6525047b', 'BACK', 'false'),
('bd401e31-9a94-563a-af69-96c378a37a9f', '1f6878fd-5524-5a48-a35d-398a6525047b', 'CORE', 'false'),
('86110701-b470-5696-a0fe-9b256a498c73', 'd866ccfe-5310-576b-aef8-d572eb645589', 'HAMSTRINGS', 'true'),
('c55ca0ca-64fe-56ee-a447-d487c92d6a10', 'd866ccfe-5310-576b-aef8-d572eb645589', 'GLUTES', 'true'),
('4939e816-b297-54b7-a7b5-b79454897feb', 'd866ccfe-5310-576b-aef8-d572eb645589', 'BACK', 'false'),
('34677f5a-97c3-52f5-a2ae-b51ee6255746', 'd866ccfe-5310-576b-aef8-d572eb645589', 'CORE', 'false'),
('71940dc4-6f6d-5431-a722-c79139d1c2f1', '0df396bb-c024-5c6e-ad90-ac392df37e38', 'HAMSTRINGS', 'true'),
('e426f31e-d7cb-504f-a212-f5cfc61c62c6', '0df396bb-c024-5c6e-ad90-ac392df37e38', 'GLUTES', 'true'),
('7c17f57b-77c7-594d-a305-0ba6bb21fdd1', '0df396bb-c024-5c6e-ad90-ac392df37e38', 'BACK', 'false'),
('54e37f02-f2f9-510b-a32c-a45deb2e7a79', '0df396bb-c024-5c6e-ad90-ac392df37e38', 'CORE', 'false'),
('88d27e04-558a-5e0f-ab48-cd8a6072de1e', '9669dd03-be76-5ae3-a570-d7495a8b4a44', 'HAMSTRINGS', 'true'),
('1d4ad837-0577-5ebb-a1a4-2b71ee9418d5', '9669dd03-be76-5ae3-a570-d7495a8b4a44', 'GLUTES', 'true'),
('bae7c561-6fce-5e63-a604-57ca1ed2df81', '9669dd03-be76-5ae3-a570-d7495a8b4a44', 'BACK', 'false'),
('854cea03-2b2f-5441-a1e7-4b71905ada89', '9669dd03-be76-5ae3-a570-d7495a8b4a44', 'CORE', 'false'),
('f3deda4e-2fcd-5e6b-a2a6-a342819db6dc', '64796d1e-1257-5642-af53-09d9a03b13b4', 'HAMSTRINGS', 'true'),
('23da64ed-ea61-588e-a1fc-50f1b77699de', '64796d1e-1257-5642-af53-09d9a03b13b4', 'GLUTES', 'true'),
('48a657b5-8a67-53d0-a2be-90c186e224bd', '64796d1e-1257-5642-af53-09d9a03b13b4', 'BACK', 'false'),
('0190a746-339b-5902-a778-fb1cd98e4a5c', '64796d1e-1257-5642-af53-09d9a03b13b4', 'CORE', 'false'),
('f0306ed3-4089-5fe6-ac38-6afdc7853a2e', '1a047fd4-cffb-5300-a93a-c25c01600e23', 'HAMSTRINGS', 'true'),
('66b7ec79-4d5d-5810-a86d-15e0001964e0', '1a047fd4-cffb-5300-a93a-c25c01600e23', 'GLUTES', 'true'),
('704e4024-d110-53b0-a748-50f0aed100bb', '1a047fd4-cffb-5300-a93a-c25c01600e23', 'BACK', 'false'),
('a049abcd-47e0-5c5c-a2b3-16ed7c8a6350', '1a047fd4-cffb-5300-a93a-c25c01600e23', 'CORE', 'false'),
('2930214c-15ad-5ef0-aa05-7172ae45e425', '3b6b41ab-8d7c-517e-a198-17c32fc72217', 'HAMSTRINGS', 'true'),
('94f7d02e-9fbb-53a0-a8c2-3d949237f8d6', '3b6b41ab-8d7c-517e-a198-17c32fc72217', 'GLUTES', 'true'),
('933099df-1c8d-5006-a93c-b2a115f12c3e', '3b6b41ab-8d7c-517e-a198-17c32fc72217', 'BACK', 'false'),
('bc4c1b34-7688-5d71-a493-0e728bbcd922', '3b6b41ab-8d7c-517e-a198-17c32fc72217', 'CORE', 'false'),
('e1844f86-4bf0-53db-ac2b-de57cc756e28', 'ddf44606-49c6-5e70-aee9-8a937d10a957', 'HAMSTRINGS', 'true'),
('e9ecc202-e602-566c-a159-0cfd246b4418', 'ddf44606-49c6-5e70-aee9-8a937d10a957', 'GLUTES', 'true'),
('d7efbc47-164a-518f-ad5e-0005d8d7dff4', 'ddf44606-49c6-5e70-aee9-8a937d10a957', 'BACK', 'false'),
('0bc95883-1bc8-5e1a-a35b-4f3d004ff8e7', 'ddf44606-49c6-5e70-aee9-8a937d10a957', 'CORE', 'false'),
('7faa2569-f248-59a1-ab43-5144f362a865', '9e7cc5d1-7ec8-5f0a-a4a0-a01a3aff32c2', 'GLUTES', 'true'),
('0b928a42-361f-51fc-a526-32b1e5efcbcf', '9e7cc5d1-7ec8-5f0a-a4a0-a01a3aff32c2', 'HAMSTRINGS', 'true'),
('99fbc562-dfbc-552b-ab41-6ef821e78901', '9e7cc5d1-7ec8-5f0a-a4a0-a01a3aff32c2', 'BACK', 'false'),
('be22dba0-0205-5699-a744-f689a539c116', '9e7cc5d1-7ec8-5f0a-a4a0-a01a3aff32c2', 'QUADRICEPS', 'false'),
('43cec637-7b50-51bc-a4e2-646516720c0c', '9e7cc5d1-7ec8-5f0a-a4a0-a01a3aff32c2', 'CORE', 'false'),
('a659b573-4dc8-53a7-ab63-013ce79beb34', '9e7cc5d1-7ec8-5f0a-a4a0-a01a3aff32c2', 'FOREARMS', 'false'),
('4fcf118e-e5b6-5b1e-a152-bdbe21b45bdd', '4db3f535-effb-5c1d-a69c-0019cb9656d2', 'GLUTES', 'true'),
('bd8c34a9-6a59-57d4-ae0c-e0a14b30483b', '4db3f535-effb-5c1d-a69c-0019cb9656d2', 'HAMSTRINGS', 'true'),
('fa053820-02ea-5b09-aae6-a9680149f871', '4db3f535-effb-5c1d-a69c-0019cb9656d2', 'BACK', 'false'),
('6d411d95-8082-5d9d-a690-76a2e0ec6707', '4db3f535-effb-5c1d-a69c-0019cb9656d2', 'QUADRICEPS', 'false'),
('1ca93503-028d-5a3b-a10f-e0f0f5c9c4fb', '4db3f535-effb-5c1d-a69c-0019cb9656d2', 'CORE', 'false'),
('c4e0ccdb-0763-5fb9-aedc-120cb5b21822', '4db3f535-effb-5c1d-a69c-0019cb9656d2', 'FOREARMS', 'false'),
('53b1d11f-3c32-5e23-a9f0-53a25f4cfe31', '787260da-2acc-5e54-a092-c739406dc72d', 'GLUTES', 'true'),
('91fcc2c9-0a9c-5801-a412-e46d0baeccbd', '787260da-2acc-5e54-a092-c739406dc72d', 'HAMSTRINGS', 'true'),
('1433779a-93d5-55d5-a837-b896169d597b', '787260da-2acc-5e54-a092-c739406dc72d', 'BACK', 'false'),
('f2aa85c6-7c40-523f-a0d6-7ec4ce147165', '787260da-2acc-5e54-a092-c739406dc72d', 'QUADRICEPS', 'false'),
('a82ab204-7794-53fb-a926-f7c381d64fe4', '787260da-2acc-5e54-a092-c739406dc72d', 'CORE', 'false'),
('d895cac7-9bf4-5719-a63e-1ce13b9b4f63', '787260da-2acc-5e54-a092-c739406dc72d', 'FOREARMS', 'false'),
('09bcab63-9c20-5d45-a31d-ff6f08fa908c', 'bc1d4e5c-cf25-52d0-a395-44318b43092e', 'GLUTES', 'true'),
('7275e144-16e7-5a34-aa93-e795995ca49f', 'bc1d4e5c-cf25-52d0-a395-44318b43092e', 'HAMSTRINGS', 'true'),
('aa3d8326-f6ab-55ff-afd1-356a74504390', 'bc1d4e5c-cf25-52d0-a395-44318b43092e', 'BACK', 'false'),
('d5324229-47c4-5b15-aab5-1dc5b5536b68', 'bc1d4e5c-cf25-52d0-a395-44318b43092e', 'QUADRICEPS', 'false'),
('a6e01651-0a91-5714-a756-2ae751ccde71', 'bc1d4e5c-cf25-52d0-a395-44318b43092e', 'CORE', 'false'),
('bff5cf34-5888-5621-a63a-5bad24e2d9da', 'bc1d4e5c-cf25-52d0-a395-44318b43092e', 'FOREARMS', 'false'),
('c3d8e038-10e6-5341-aa0f-8e6df4a4e3ef', '1a1aea14-53c7-581b-a15d-1a759f402bce', 'GLUTES', 'true'),
('570368fb-5ae4-5d5d-a826-4ca76fce4be1', '1a1aea14-53c7-581b-a15d-1a759f402bce', 'HAMSTRINGS', 'true'),
('b10564ee-49af-5211-a501-fd5c945c74b3', '1a1aea14-53c7-581b-a15d-1a759f402bce', 'BACK', 'false'),
('7b218a34-9833-5021-a987-eef7a0ae9eeb', '1a1aea14-53c7-581b-a15d-1a759f402bce', 'QUADRICEPS', 'false'),
('f662e62e-9ee7-562c-a579-49a5be4f6cde', '1a1aea14-53c7-581b-a15d-1a759f402bce', 'CORE', 'false'),
('ae400c57-7708-52d3-a014-4eb689a14ab4', '1a1aea14-53c7-581b-a15d-1a759f402bce', 'FOREARMS', 'false'),
('76f13f4a-2b33-5406-ab33-8c5d0de9aabb', '44dcef7f-2e39-5012-a641-2c1a82f8d357', 'GLUTES', 'true'),
('5d1d5daf-28d4-5844-aa6b-819171b5f20c', '44dcef7f-2e39-5012-a641-2c1a82f8d357', 'HAMSTRINGS', 'true'),
('f5400c93-82a9-58d3-ad2f-e2981f663dd5', '44dcef7f-2e39-5012-a641-2c1a82f8d357', 'BACK', 'false'),
('1c419c34-5a88-5a5b-ae3d-0629fdfc998c', '44dcef7f-2e39-5012-a641-2c1a82f8d357', 'QUADRICEPS', 'false'),
('fba0da0c-7e81-501b-ae32-8ae1941ff08d', '44dcef7f-2e39-5012-a641-2c1a82f8d357', 'CORE', 'false'),
('0aca4074-450f-534d-a8ce-c7a453caa8b6', '44dcef7f-2e39-5012-a641-2c1a82f8d357', 'FOREARMS', 'false'),
('dba5ec3e-cabe-577e-a713-00265b939068', 'b0783656-990f-552c-a286-9bd0e85a4367', 'GLUTES', 'true'),
('412d5430-98b6-5e50-a353-2ec16730933f', 'b0783656-990f-552c-a286-9bd0e85a4367', 'HAMSTRINGS', 'true'),
('a47230fa-8327-53b1-a039-88f9b7bb8101', 'b0783656-990f-552c-a286-9bd0e85a4367', 'BACK', 'false'),
('f2c09623-eb6e-5ca7-a3c8-016362e5b3bd', 'b0783656-990f-552c-a286-9bd0e85a4367', 'QUADRICEPS', 'false'),
('6138e170-37da-5304-a991-02cfd3a974f0', 'b0783656-990f-552c-a286-9bd0e85a4367', 'CORE', 'false'),
('8863b313-cc3e-5309-a85a-aa4d08c2ab51', 'b0783656-990f-552c-a286-9bd0e85a4367', 'FOREARMS', 'false'),
('dca34f70-4e4e-5e65-a5bc-2f9740a90dad', '64899b6d-3152-5370-afcc-cc7427e56899', 'GLUTES', 'true'),
('d3def53e-7005-5197-ae5f-060c50589b78', '64899b6d-3152-5370-afcc-cc7427e56899', 'HAMSTRINGS', 'true'),
('a6635c78-baab-5a25-ae12-289289d32a3b', '64899b6d-3152-5370-afcc-cc7427e56899', 'BACK', 'false'),
('4f33bb5a-06f0-528f-af2d-6d1202a42532', '64899b6d-3152-5370-afcc-cc7427e56899', 'QUADRICEPS', 'false'),
('71ac4fd9-09d3-5dc4-a9bb-c29a86c766ea', '64899b6d-3152-5370-afcc-cc7427e56899', 'CORE', 'false'),
('f1516951-4bd1-53db-ae0f-812d06ed6e0e', '64899b6d-3152-5370-afcc-cc7427e56899', 'FOREARMS', 'false'),
('5db0951c-cf2b-5d5c-a548-9d0014fcbe13', '073925a7-edcd-5a9a-ac3d-21fe7a1124c4', 'GLUTES', 'true'),
('956fbe30-3c08-527e-acd5-b7f0ead31827', '073925a7-edcd-5a9a-ac3d-21fe7a1124c4', 'HAMSTRINGS', 'true'),
('27f5d180-45e5-5a48-aa6a-2435f327eaf2', '073925a7-edcd-5a9a-ac3d-21fe7a1124c4', 'BACK', 'false'),
('4d209115-ee3e-58e9-a82b-eb95b1eee7fd', '073925a7-edcd-5a9a-ac3d-21fe7a1124c4', 'QUADRICEPS', 'false'),
('68ca23b3-23df-582c-aa26-9bb775045123', '073925a7-edcd-5a9a-ac3d-21fe7a1124c4', 'CORE', 'false'),
('e5cd6bc4-39a2-5903-abb0-09b38b76527e', '073925a7-edcd-5a9a-ac3d-21fe7a1124c4', 'FOREARMS', 'false'),
('1e60dc00-3cfc-5a22-aaaa-6c67e17e0bd7', 'b6ceea3a-7a81-564c-adc7-19b45c16d7a3', 'GLUTES', 'true'),
('020ca1eb-e3b9-50b4-acfe-869b9d2a2ee4', 'b6ceea3a-7a81-564c-adc7-19b45c16d7a3', 'HAMSTRINGS', 'true'),
('7e705099-c36f-54f6-a8a8-e4331647a1c0', 'b6ceea3a-7a81-564c-adc7-19b45c16d7a3', 'BACK', 'false'),
('d607e41e-64bc-5a65-af40-4d70232658f1', 'b6ceea3a-7a81-564c-adc7-19b45c16d7a3', 'QUADRICEPS', 'false'),
('3da56237-5ea9-5cdf-a64c-3130b3cf15e2', 'b6ceea3a-7a81-564c-adc7-19b45c16d7a3', 'CORE', 'false'),
('4e35712c-73c8-5b1d-a506-635b09ec9f36', 'b6ceea3a-7a81-564c-adc7-19b45c16d7a3', 'FOREARMS', 'false'),
('8aed90c1-a9a6-511a-aa54-54e0466ea3e6', '17183e2d-3320-5aee-a9fe-fa9d84d79dc1', 'GLUTES', 'true'),
('0a55b684-f35f-51a4-a047-e4b12325b79e', '17183e2d-3320-5aee-a9fe-fa9d84d79dc1', 'HAMSTRINGS', 'true'),
('11661636-6f65-59e8-a598-db1beea54d41', '17183e2d-3320-5aee-a9fe-fa9d84d79dc1', 'BACK', 'false'),
('6d53f1f0-4566-58a2-a5ea-522deb08a781', '17183e2d-3320-5aee-a9fe-fa9d84d79dc1', 'QUADRICEPS', 'false'),
('b85a2300-3016-52c6-ad07-86f39d332e29', '17183e2d-3320-5aee-a9fe-fa9d84d79dc1', 'CORE', 'false'),
('9c2187f3-8e3d-5ac6-a341-a386589df79b', '17183e2d-3320-5aee-a9fe-fa9d84d79dc1', 'FOREARMS', 'false'),
('db6294e4-f4bf-561f-aab4-9b76e7de9426', 'b03c9acb-9448-5bdb-ab4e-033e3a3263b2', 'GLUTES', 'true'),
('25e3655b-4fd6-59ca-a842-0f9fd50a9fbc', 'b03c9acb-9448-5bdb-ab4e-033e3a3263b2', 'HAMSTRINGS', 'true'),
('fdc77e74-3914-5b84-a07a-aeb8adb6b56d', 'b03c9acb-9448-5bdb-ab4e-033e3a3263b2', 'BACK', 'false'),
('6a469164-8009-5911-a989-79854d7538c0', 'b03c9acb-9448-5bdb-ab4e-033e3a3263b2', 'QUADRICEPS', 'false'),
('11c668a7-3016-524c-a521-d6732f6cc3d9', 'b03c9acb-9448-5bdb-ab4e-033e3a3263b2', 'CORE', 'false'),
('7454f91e-0021-55a5-a2da-4d945ca04d43', 'b03c9acb-9448-5bdb-ab4e-033e3a3263b2', 'FOREARMS', 'false'),
('d171208f-2232-59e5-a9a4-cb63a2b183c8', '8651421a-16d5-54e2-ae98-cc5c3d5b2bc4', 'GLUTES', 'true'),
('3db175d2-714e-5ae7-a56a-eacb35b5798c', '8651421a-16d5-54e2-ae98-cc5c3d5b2bc4', 'HAMSTRINGS', 'true'),
('ce0adde5-dc71-5d7f-a583-df75ff05e457', '8651421a-16d5-54e2-ae98-cc5c3d5b2bc4', 'BACK', 'false'),
('0d6b8643-1072-58da-a167-9b534e509690', '8651421a-16d5-54e2-ae98-cc5c3d5b2bc4', 'QUADRICEPS', 'false'),
('2fd063c1-114b-53be-aa0e-3c4cddeb77a2', '8651421a-16d5-54e2-ae98-cc5c3d5b2bc4', 'CORE', 'false'),
('febe2d9d-7c46-51ea-abf6-c3dd637e5dff', '8651421a-16d5-54e2-ae98-cc5c3d5b2bc4', 'FOREARMS', 'false'),
('83c53aa5-3d01-55bd-a28d-0c196ecb0dcd', 'c7826950-9e12-5018-a7e6-97fa69511469', 'HAMSTRINGS', 'true'),
('e165cc4f-e7ec-54eb-a4fd-976f83814bd5', 'c7826950-9e12-5018-a7e6-97fa69511469', 'CALVES', 'false'),
('8368a871-f30a-533c-a22a-39edd3470e4e', '853996cc-5dae-5f41-aa7e-4c5b71aae3e7', 'HAMSTRINGS', 'true'),
('ff0d4e51-a73f-5a7a-acf2-4a4730d45225', '853996cc-5dae-5f41-aa7e-4c5b71aae3e7', 'CALVES', 'false'),
('f833d4ba-0c97-5aa5-aeb8-490ab03ca4a4', '93172f54-0eda-5f86-ae18-86aa6ae9b00e', 'HAMSTRINGS', 'true'),
('8332625b-851a-5d18-a225-c6299141c0b7', '93172f54-0eda-5f86-ae18-86aa6ae9b00e', 'CALVES', 'false'),
('93ff0d35-9549-5476-a585-efe5346ef404', '41bfebd1-052a-54c4-a0bf-6cbe91a06275', 'HAMSTRINGS', 'true'),
('1a50df49-ea12-52aa-ae56-967d8446327a', '41bfebd1-052a-54c4-a0bf-6cbe91a06275', 'CALVES', 'false'),
('0894297b-cfcd-58bf-ab07-cd7e575fb6d1', '82f1d92c-f96f-5c38-afd7-94aac815ea38', 'HAMSTRINGS', 'true'),
('91be9f54-c2bc-5310-a0a0-4843b77b782b', '82f1d92c-f96f-5c38-afd7-94aac815ea38', 'CALVES', 'false'),
('f046a72f-21bb-5be2-addb-7272621af63d', '9c281b65-f7fc-5a3e-aa27-bc94f5c5e892', 'HAMSTRINGS', 'true'),
('966c3699-584b-5888-a779-18de22f940ed', '9c281b65-f7fc-5a3e-aa27-bc94f5c5e892', 'CALVES', 'false'),
('4050a5bd-3baf-5072-aa05-bb80f6ca2197', '09950741-649e-5391-ae2b-952af5759c21', 'HAMSTRINGS', 'true'),
('1eafe864-59ba-5f0f-a7cf-fadebb807d32', '09950741-649e-5391-ae2b-952af5759c21', 'CALVES', 'false'),
('639e8f79-b51a-5ba3-ae8b-c2c9544b6830', '0a45f161-cd42-5aed-a161-00f5f995b715', 'HAMSTRINGS', 'true'),
('85450cd3-b0a2-59df-a1e1-1b9f03a2736c', '0a45f161-cd42-5aed-a161-00f5f995b715', 'CALVES', 'false'),
('24ee932b-75f5-543a-aad6-4cc208fd1b9d', '367d11ad-a926-589b-a851-c1d308299de8', 'HAMSTRINGS', 'true'),
('ed7bff44-6294-59f8-af89-5a65e07719fc', '367d11ad-a926-589b-a851-c1d308299de8', 'CALVES', 'false'),
('ea4c908a-b4e9-5e93-a3a3-3b3efc319ca0', 'b0c665ae-b2a1-51ce-a4c2-7c1387a9bc7e', 'HAMSTRINGS', 'true'),
('074c6725-dd61-5367-a9d9-cba04f14d2db', 'b0c665ae-b2a1-51ce-a4c2-7c1387a9bc7e', 'CALVES', 'false'),
('2a068c84-eb14-5738-a58a-fdd1648d3ebf', '63d466dc-d9a0-5012-ab30-135eca2e33af', 'HAMSTRINGS', 'true'),
('aa79373d-b835-51aa-afe2-5fac7879050a', '63d466dc-d9a0-5012-ab30-135eca2e33af', 'CALVES', 'false'),
('8df4693a-00fa-5897-a483-f0288aba3c00', '4e6935c8-5cc2-5f3a-a9cd-fecaa79d224b', 'HAMSTRINGS', 'true'),
('c84cc1ac-275d-5f70-a481-2ac7918401c8', '4e6935c8-5cc2-5f3a-a9cd-fecaa79d224b', 'CALVES', 'false'),
('501747a9-9e2c-5b35-af91-c979246c009f', '6639c98e-c348-5b6d-a6f5-abc01e111e25', 'GLUTES', 'true'),
('1f5c46ab-38e6-549a-a2cf-52a01e41dc43', '6639c98e-c348-5b6d-a6f5-abc01e111e25', 'HAMSTRINGS', 'false'),
('4c3d5c4b-c400-5111-a4f2-c63f62b71097', '6639c98e-c348-5b6d-a6f5-abc01e111e25', 'CORE', 'false'),
('5e75a836-5135-548f-acea-02a5283e3ea2', 'f9d576af-e1d9-5ede-aa61-eee839d1ca1c', 'GLUTES', 'true'),
('267102ad-1cb4-522b-a1da-935996526ffc', 'f9d576af-e1d9-5ede-aa61-eee839d1ca1c', 'HAMSTRINGS', 'false'),
('e79f8ae2-fba2-5589-ac8d-75dc8ad02e9c', 'f9d576af-e1d9-5ede-aa61-eee839d1ca1c', 'CORE', 'false'),
('17246f37-5274-55c9-a5fd-5880d9d40810', '0b73946b-2ff9-53e2-ac36-1c6e619e5bf4', 'GLUTES', 'true'),
('5f224ef4-407b-5007-aa79-e52990e3a882', '0b73946b-2ff9-53e2-ac36-1c6e619e5bf4', 'HAMSTRINGS', 'false'),
('bab879e8-f418-5006-a966-963c74671156', '0b73946b-2ff9-53e2-ac36-1c6e619e5bf4', 'CORE', 'false'),
('128d74b3-8442-5d75-a395-da2a7c2273fb', 'c366597b-f8c5-5a4d-ad52-50e6644f59f4', 'GLUTES', 'true'),
('22c4590e-ab55-5885-a27d-6636a4dd90b3', 'c366597b-f8c5-5a4d-ad52-50e6644f59f4', 'HAMSTRINGS', 'false'),
('355d9a2d-505c-54b2-a5e5-84158a89325b', 'c366597b-f8c5-5a4d-ad52-50e6644f59f4', 'CORE', 'false'),
('de1f622d-c36a-5f05-a7aa-c5671e6b3fb1', 'd066d13b-7bba-53ca-afa3-32da7ab177b6', 'GLUTES', 'true'),
('809d5c15-6dc0-5932-aac1-7586994dcc83', 'd066d13b-7bba-53ca-afa3-32da7ab177b6', 'HAMSTRINGS', 'false'),
('587c07bd-c6f5-5c9e-a3de-f2ca5ab1357e', 'd066d13b-7bba-53ca-afa3-32da7ab177b6', 'CORE', 'false'),
('aa40deaa-d913-5566-a460-9ef4547b343d', 'fbd9a8de-09b8-505a-a601-53eb14523824', 'GLUTES', 'true'),
('2777f065-c024-5533-ac7a-826fd0c6ca82', 'fbd9a8de-09b8-505a-a601-53eb14523824', 'HAMSTRINGS', 'false'),
('33b61352-309b-5665-a006-ad6d0e98db5c', 'fbd9a8de-09b8-505a-a601-53eb14523824', 'CORE', 'false'),
('8cfe4641-1ff3-5ddb-a3b1-eec236835f18', 'db42ae18-4cb8-548f-a528-2cfded2df92c', 'GLUTES', 'true'),
('cbc91ffd-b94e-5019-a7fd-ffabfe835cc3', 'db42ae18-4cb8-548f-a528-2cfded2df92c', 'HAMSTRINGS', 'false'),
('db7bd5af-7d0f-5f0d-a128-5f805644ac54', 'db42ae18-4cb8-548f-a528-2cfded2df92c', 'CORE', 'false'),
('ab6a1871-84ed-57ef-a7e8-28aec295dc4d', 'a9c68d7f-f01f-5b69-a218-4ed0bd00a5f8', 'GLUTES', 'true'),
('77bfdfa8-1db3-575e-a806-46ceb3409c46', 'a9c68d7f-f01f-5b69-a218-4ed0bd00a5f8', 'HAMSTRINGS', 'false'),
('29f5546c-4be2-5e02-a509-61697a8e2701', 'a9c68d7f-f01f-5b69-a218-4ed0bd00a5f8', 'CORE', 'false'),
('e4404ce1-1e28-5bdb-a2ba-15a47c0f3b49', '5c7589f3-cd11-543a-a445-1fad44d74ba3', 'GLUTES', 'true'),
('2a49d89a-27e7-5395-a5a3-bbce58e56d2e', '5c7589f3-cd11-543a-a445-1fad44d74ba3', 'HAMSTRINGS', 'false'),
('6479c77b-c1b1-5f71-a863-cd748dfee092', '5c7589f3-cd11-543a-a445-1fad44d74ba3', 'CORE', 'false'),
('9b4716c8-41dd-5540-aa41-a4b8459dec11', '3426605d-ab98-549d-ae96-c8b9dfec90e5', 'GLUTES', 'true'),
('420e0640-5176-5f37-acdf-b32d4c1dc789', '3426605d-ab98-549d-ae96-c8b9dfec90e5', 'HAMSTRINGS', 'false'),
('82d54d76-b262-535d-a0f6-f300df515e75', '3426605d-ab98-549d-ae96-c8b9dfec90e5', 'CORE', 'false'),
('4fc903dd-d8e1-5369-a542-ad4a4e3a4bc6', '82c6922d-66b1-5f35-af50-199648f031da', 'GLUTES', 'true'),
('ebfd3a93-8ede-57b8-a974-c029263ae580', '82c6922d-66b1-5f35-af50-199648f031da', 'HAMSTRINGS', 'false'),
('eb1846c9-8975-5e7f-a71b-c3259e9605ca', '82c6922d-66b1-5f35-af50-199648f031da', 'CORE', 'false'),
('02218c42-4fe9-5d31-a5dc-8a21c9c02ac7', 'f1288e40-5a0c-5968-a2a8-d1ab346fd0a1', 'GLUTES', 'true'),
('df13eb36-7e6e-512b-a7f2-31980cb74280', 'f1288e40-5a0c-5968-a2a8-d1ab346fd0a1', 'HAMSTRINGS', 'false'),
('0597ea39-2cab-55d7-a6f7-38115db3167a', 'f1288e40-5a0c-5968-a2a8-d1ab346fd0a1', 'CORE', 'false'),
('c0ba5a16-292b-57fb-a6c5-5c5adf4bddde', '6f71495e-35b6-5691-a7ed-5efbb9e1d45c', 'GLUTES', 'true'),
('dd9dec0a-1fc6-58eb-a478-a1db0bd9e858', '6f71495e-35b6-5691-a7ed-5efbb9e1d45c', 'HAMSTRINGS', 'false'),
('0d8da1be-6345-540d-ae8f-531e630d95a3', '6f71495e-35b6-5691-a7ed-5efbb9e1d45c', 'CORE', 'false'),
('9c1127a1-aa89-59c6-a6ee-08bcdc77f4c0', '8f3943db-256a-5275-adbe-16355e9f745e', 'GLUTES', 'true'),
('80a39ff7-bf38-5e75-af0d-9b564f6ed4d3', '8f3943db-256a-5275-adbe-16355e9f745e', 'HAMSTRINGS', 'false'),
('5211a3ba-c74d-566e-a5f9-aedef81aa889', '8f3943db-256a-5275-adbe-16355e9f745e', 'CORE', 'false'),
('c3f44044-e909-58b2-a7be-3ffc12bce529', '58aff3ab-a41a-50a2-a83a-15927cb4b576', 'GLUTES', 'true'),
('f2415a43-64c4-5909-afa6-4b36944df95c', '58aff3ab-a41a-50a2-a83a-15927cb4b576', 'HAMSTRINGS', 'false'),
('d91e2183-4966-531b-a9a8-74624d09f819', '3a5da8da-1e84-5561-abd0-f14621b09bd1', 'GLUTES', 'true'),
('7e0cb027-4619-523d-a12d-842d42eaf961', '3a5da8da-1e84-5561-abd0-f14621b09bd1', 'HAMSTRINGS', 'false'),
('135329ed-e32d-55ca-a50a-881b5d4c54e6', 'bd5336b7-55d8-5437-ae78-58c9c175c73f', 'GLUTES', 'true'),
('1763fc2e-1009-5dbf-a2b3-6461b31fc95a', 'bd5336b7-55d8-5437-ae78-58c9c175c73f', 'HAMSTRINGS', 'false'),
('1ab6637e-6e94-54a8-a103-2f58fe88f7d8', '2b101de0-fccd-5f51-a680-c6f1b481b14c', 'GLUTES', 'true'),
('7bd60af4-bf18-5795-afa4-c8fee3250da1', '2b101de0-fccd-5f51-a680-c6f1b481b14c', 'HAMSTRINGS', 'false'),
('60a06a87-e65e-5315-a4ce-5dd7a79c209b', '8ef00075-576a-5ebe-a70a-843e486ff262', 'GLUTES', 'true'),
('ff08e6d8-4410-53c8-a079-cf733dd4c534', '8ef00075-576a-5ebe-a70a-843e486ff262', 'HAMSTRINGS', 'false'),
('9d751793-df85-5794-a4bf-5d285e9fb071', '0e53333e-49d6-5715-ade4-2fda7d15047c', 'GLUTES', 'true'),
('e5e8bdce-f454-5119-a564-91534c50aad5', '0e53333e-49d6-5715-ade4-2fda7d15047c', 'HAMSTRINGS', 'false'),
('91d700ce-4c69-520d-ab44-0ee5ef0c1721', '0ee622c4-846b-59db-a09a-c44b58166179', 'GLUTES', 'true'),
('15738460-e25a-52f5-a127-bd0f79ef2708', '0ee622c4-846b-59db-a09a-c44b58166179', 'HAMSTRINGS', 'false'),
('48043413-05a2-5978-af33-dde420945cdb', '7c7e868b-455e-5c89-a82d-144ae8334c20', 'GLUTES', 'true'),
('aaa613a8-9c47-5b4e-abed-15c4f313d90f', '7c7e868b-455e-5c89-a82d-144ae8334c20', 'HAMSTRINGS', 'false'),
('c3d7e8be-34f6-5b89-adfb-57d1c34f3108', '2dce9796-afd7-5ff3-a134-46b2c903022e', 'ABDUCTORS', 'true'),
('a586656f-96f7-5951-afbe-1be174835430', '2dce9796-afd7-5ff3-a134-46b2c903022e', 'GLUTES', 'true'),
('4d9885cf-ccd2-53f3-addd-4597936ab52b', '8cc55086-fee4-5795-aaa1-aeb4bf542239', 'ABDUCTORS', 'true'),
('a22a3e5d-3749-54c7-a0cb-e36edc185228', '8cc55086-fee4-5795-aaa1-aeb4bf542239', 'GLUTES', 'true'),
('ec7d4cb0-2801-5b89-a1c7-3712b3bcbb43', '01d25114-046f-5e3f-ac94-9e79b8b32356', 'ABDUCTORS', 'true'),
('c24841ce-9ae7-5098-a896-273677e13d14', '01d25114-046f-5e3f-ac94-9e79b8b32356', 'GLUTES', 'true'),
('ebf9c1af-7a95-5b6c-afcc-9846714a56d2', '4b25c457-e31b-50c0-a5df-d133342367d7', 'ABDUCTORS', 'true'),
('3fd85724-4a28-5a85-aa2e-2dc8f2f2c79b', '4b25c457-e31b-50c0-a5df-d133342367d7', 'GLUTES', 'true'),
('023a08b0-6e12-583f-a4f8-d5faaa745892', 'e724068d-65fc-56ee-a2f4-29ecab6c86c0', 'ABDUCTORS', 'true'),
('366c3ef6-0847-5936-ab2d-28e2ba5342a1', 'e724068d-65fc-56ee-a2f4-29ecab6c86c0', 'GLUTES', 'true'),
('646eb493-67ef-51e8-a486-b259942f4aa4', '4fcbaf1f-1b1e-59af-a042-faaf802975d1', 'ABDUCTORS', 'true'),
('cbd107e5-ebb6-5220-aa41-124214f0a372', '4fcbaf1f-1b1e-59af-a042-faaf802975d1', 'GLUTES', 'true'),
('9ab5536c-e5af-58b4-a161-fa105c374107', '8d919a78-9825-520f-a58a-edf355c89088', 'ABDUCTORS', 'true'),
('4edfecd0-5adf-5aa9-aac5-8048f389422f', '8d919a78-9825-520f-a58a-edf355c89088', 'GLUTES', 'true'),
('5fb4023d-c911-53e0-af17-91af873703cf', '6e3e126e-aca4-53bb-a5de-6d179e62b99a', 'ABDUCTORS', 'true'),
('0bf7b8a3-410b-5320-a54b-fda1584c11f1', '6e3e126e-aca4-53bb-a5de-6d179e62b99a', 'GLUTES', 'true'),
('3c024eb9-5bf8-5ec0-a39f-6bdc99707c50', 'b4a6b1e1-972c-5167-a831-88c62b667cd3', 'ABDUCTORS', 'true'),
('765d60c0-7035-5129-a068-b3a0968684cd', 'b4a6b1e1-972c-5167-a831-88c62b667cd3', 'GLUTES', 'true'),
('d28f2922-57a5-57b7-a786-ead2d990876a', 'a1f790b4-0177-53b9-a67e-be1864275430', 'ADDUCTORS', 'true'),
('9e78fe05-5184-5cb2-af20-e8b2a20d60e3', 'a1f790b4-0177-53b9-a67e-be1864275430', 'CORE', 'false'),
('f7423470-f024-551a-a6b4-df69729e37aa', '9d0084f0-a884-5f50-a520-015df0a1b72b', 'ADDUCTORS', 'true'),
('a16d91b6-aee8-507e-ade1-d77a77e2adf3', '9d0084f0-a884-5f50-a520-015df0a1b72b', 'CORE', 'false'),
('26c7db57-03c2-506a-a065-c3a2f9aabfe0', '304b53fc-9e47-5221-aaab-564815e0248d', 'ADDUCTORS', 'true'),
('3ddb231a-553b-547b-ac49-b0d776081614', '304b53fc-9e47-5221-aaab-564815e0248d', 'CORE', 'false'),
('3f8a38b2-27ac-5910-a8cd-3ab23a7f9473', 'bdc6e502-b4b6-58ee-af46-bf7fea646f9a', 'ADDUCTORS', 'true'),
('ec979a44-a400-58a8-ac3f-b688576f8a0f', 'bdc6e502-b4b6-58ee-af46-bf7fea646f9a', 'CORE', 'false'),
('4fa7f353-a920-5a4e-a26f-f9b5ebeba059', '9bd75d99-0519-5b4a-a3f6-69949358e33c', 'ADDUCTORS', 'true'),
('156ddb29-45d2-5a07-a0e3-35a75d04da2e', '9bd75d99-0519-5b4a-a3f6-69949358e33c', 'CORE', 'false'),
('ed7eae61-46a5-5ee4-ad79-cf53154ceb64', '90c10c40-0d93-57d3-a93a-bfd9613f4e7d', 'BACK', 'true'),
('8781ba78-9032-57b1-ada3-ced47ce838e4', '90c10c40-0d93-57d3-a93a-bfd9613f4e7d', 'GLUTES', 'true'),
('6a3ca3a8-216d-5c22-a743-5f1fbd19ac80', '90c10c40-0d93-57d3-a93a-bfd9613f4e7d', 'HAMSTRINGS', 'false'),
('ae6d8e9d-2a3a-5be7-a57f-c42479a88d11', 'cb30e9a4-9ff0-5c87-a158-966bb52abd19', 'BACK', 'true'),
('3adbc351-5efd-5a46-a9ad-8c4c58fea813', 'cb30e9a4-9ff0-5c87-a158-966bb52abd19', 'GLUTES', 'true'),
('182baab5-af77-5793-a85b-4880e684614f', 'cb30e9a4-9ff0-5c87-a158-966bb52abd19', 'HAMSTRINGS', 'false'),
('aa2d3f46-77f5-5312-a796-a560c681867b', 'ccd05a2b-8162-5ba0-a755-bb97ec6483bf', 'BACK', 'true'),
('1370b5b0-0254-54b5-aaf8-f0a589abf43a', 'ccd05a2b-8162-5ba0-a755-bb97ec6483bf', 'GLUTES', 'true'),
('0ef9a987-ef3e-5b6a-aaf8-5c18a04b8416', 'ccd05a2b-8162-5ba0-a755-bb97ec6483bf', 'HAMSTRINGS', 'false'),
('959fce29-d40e-5f24-aafc-179a861cbb97', '90bd4a2e-e90a-5426-a6cf-e409266759d6', 'BACK', 'true'),
('65393e3a-0121-5094-ace0-b4c3c3e5c409', '90bd4a2e-e90a-5426-a6cf-e409266759d6', 'GLUTES', 'true'),
('d764d7ab-ca09-5d49-a73c-944f41212b5f', '90bd4a2e-e90a-5426-a6cf-e409266759d6', 'HAMSTRINGS', 'false'),
('a708a899-08aa-5d81-a438-b90d2a3b5f14', '512bc0c5-ad93-5a47-a1cc-458e50fa0fd2', 'BACK', 'true'),
('c35c8a03-57a6-523b-a75d-085eef0ac40d', '512bc0c5-ad93-5a47-a1cc-458e50fa0fd2', 'GLUTES', 'true'),
('29a41a4e-659e-546f-a987-c04ecb1be4cf', '512bc0c5-ad93-5a47-a1cc-458e50fa0fd2', 'HAMSTRINGS', 'false'),
('6b83541c-0b4f-5192-ac29-c94243af7891', '838817d3-3b2f-5d24-a96f-4623e26ae9f2', 'BACK', 'true'),
('e13c5c11-1e05-51fc-a71a-891cdea4c308', '838817d3-3b2f-5d24-a96f-4623e26ae9f2', 'GLUTES', 'true'),
('20490157-d49a-5fbd-a4fe-c89b9074ac73', '838817d3-3b2f-5d24-a96f-4623e26ae9f2', 'HAMSTRINGS', 'false'),
('fe42c04f-646e-5203-ac70-28ea5e87ec00', '1dbbea85-9d3f-5390-a637-36a168b0cddf', 'CALVES', 'true'),
('33be61e3-a520-5e73-a2d1-f14ca6a99841', '36373b03-d114-5e6f-a001-c1dd38328a3c', 'CALVES', 'true'),
('004abd3e-aa06-5e15-a8c8-0d5bdca35674', 'a4dee4a8-24c5-5869-a5bb-4a2cabdd0592', 'CALVES', 'true'),
('56789b25-1428-58c5-ac40-52b3d2c1e09c', 'd30579c8-97ae-5a8b-ac9c-ec9be12d09f9', 'CALVES', 'true'),
('37fd839d-210f-564d-aa46-40b443be9c1a', '62e4a9f4-856d-575b-a6cf-8582d1c17e00', 'CALVES', 'true'),
('cde430b1-0c3a-5bd6-aa0d-24147f20e521', '16e4f09c-33ed-5fdc-a8d5-fe35fac4a587', 'CALVES', 'true'),
('69c1f238-995a-5abd-a440-403b7e22314e', '8bfd1e85-50b5-5ab0-a0d8-a9ea53ac028a', 'CALVES', 'true'),
('ba96b303-5433-52e2-a98d-5642f1e44293', '1d8a1d26-e0c4-59ad-a43c-330d4cca6c87', 'CALVES', 'true'),
('03a578ef-1f40-5117-aaf2-7c2fe4b6aa6c', 'aeaedfaa-6aa3-52be-a542-7fe90f9cb8d0', 'CALVES', 'true'),
('ca867a1d-bb52-5546-a322-d3472ce72a1a', '3851d0e3-fa5a-5736-afb8-bc0444e0719e', 'CALVES', 'true'),
('da01c485-a94b-5e8e-abbc-ef6acdd3580c', '85175ebf-e00c-5b1c-a9e6-7ff9832cdebc', 'CALVES', 'true'),
('f768e25c-dd7c-50d0-a338-15a47379aa35', '7aad3dcb-c0f8-5c4e-a85a-fcf33877e9c5', 'CALVES', 'true'),
('99c85e49-6774-5006-af17-3e35626a607c', 'eef15c28-2c0f-5fe1-a069-08af50ba7748', 'FOREARMS', 'true'),
('e1ddb3cb-b3c0-5c71-ad49-55021ec5ce3b', '6ef1e23c-bca3-5d91-a293-1738d593de3d', 'FOREARMS', 'true'),
('5fdadfbb-692d-5b23-a3bc-6fc2950ad4f3', '6903cbb9-422f-5f07-a150-9301f81b9311', 'FOREARMS', 'true'),
('e2c2b710-956b-566c-abbe-0fd2633f73d9', '2bea67db-4114-51e3-a35c-c8c1965a81ff', 'FOREARMS', 'true'),
('daa8bd74-f324-59cc-a8e8-c6034879987d', 'd4d00ac8-e908-5e0e-a487-9d854631951f', 'FOREARMS', 'true'),
('ee978c20-ce80-52df-aa43-33f4421f6e6a', '382ea50e-3b20-5c4c-a7d4-edb2f0f463c0', 'FOREARMS', 'true'),
('f1d47b70-64b0-5fd3-ac0d-10843a0c076e', '2d7d8ec7-d356-525e-a4c7-413bedc36f34', 'FOREARMS', 'true'),
('60db538b-7b5f-5c2d-a108-a5d7ad897e5e', 'ba1dbec2-6f75-59be-a73c-62712ceb5dce', 'FOREARMS', 'true'),
('b0b0d350-ca30-5abc-ae3d-af5389c0472d', '64a2a097-eb5e-5887-a689-070ae9dd19ab', 'FOREARMS', 'true'),
('16d4c05f-3184-575b-a9dd-cfc668c6d8e8', '1e5c6d60-c6d3-5175-a7fe-ea9d6c5454c5', 'CORE', 'true'),
('cabc06cf-e7bd-52cc-adad-bed31a34ecde', 'd5539a97-f2a6-5e8f-a142-727cb6122fe4', 'CORE', 'true'),
('d5be1d92-bb76-5f29-a8a0-d7247081aab8', '96a1fb80-f22e-5f2c-ada8-1fe1e4ba0c27', 'CORE', 'true'),
('6536885c-b78e-5052-afc9-5741d6e0629c', '716ef16e-7851-5b93-a470-8f5de61cde79', 'CORE', 'true'),
('f087a236-e7c9-5795-a717-6b04d3e7fe67', 'caadb788-132b-5f2a-a1c3-1c888757cb0b', 'CORE', 'true'),
('cc7a75b7-6527-5649-a021-a18661f070eb', '8127f341-49f1-559e-a9e0-8b58c9ed8975', 'CORE', 'true'),
('d6c8ea31-5807-569f-acda-d15ca0e3a31b', 'e26d3956-1be0-5194-a4aa-98040c3a9459', 'CORE', 'true'),
('71054ec6-e6e8-5c59-a487-fa7fd31953a5', '5178ac7b-5da7-5197-a452-f00317e5165e', 'CORE', 'true'),
('35327f94-e926-54b9-ac75-d6391fae0502', '7c993c78-dc8e-5d5c-a589-5b09b8d01602', 'CORE', 'true'),
('4e92c422-60f3-5a07-aa31-4e7355893cf6', '1edecb54-eeca-573f-a98e-3e362cdbbfd7', 'CORE', 'true'),
('1f23248e-ac4f-5ef8-ad43-d4903a70e031', 'dfc09214-8fc4-5d97-a1c3-b6e33f4619a9', 'CORE', 'true'),
('55ff92b2-de85-5c8f-a87b-f5e591720f13', '51afbd4f-e2b8-5c40-ac6b-0d4224a0b07e', 'CORE', 'true'),
('31f5fa06-f181-5dbe-aa45-837c20cdc026', '61ee177d-35b8-5206-ac40-c4c8d9446b4d', 'CORE', 'true'),
('d88e6f28-e899-5d7e-ac66-bae19be26158', 'a90cacf2-ee77-5a03-ae46-8794de8c543d', 'CORE', 'true'),
('4fc028c3-da70-5eb3-a127-cc5a93dbed94', 'dd970ff5-1d40-5da6-abaa-6448ba87e412', 'CORE', 'true'),
('b2f0a909-52e2-5404-abdf-859eec6e2e1a', 'c14da2cf-bb29-5433-a994-68f1df1c0bfc', 'CORE', 'true'),
('eba08e6d-97ad-5fe5-acd7-2945f4b5f481', '2029f136-dc57-5454-a108-932706fbe1dd', 'CORE', 'true'),
('bf4bf708-d127-527b-a61d-de2e252e2570', '4e33fd37-4d61-56d4-a77f-be8cdcad4631', 'CORE', 'true'),
('2d8d86d5-e3e8-56a8-aa9c-b3c193edea88', '492cc91d-cdec-54a4-aab3-485c2caf8a5f', 'CORE', 'true'),
('7c046649-7d37-564c-ad40-d2a065b32011', 'e3956558-46fa-539a-ab7b-662695891d41', 'CORE', 'true'),
('e6520d4b-2b88-5c60-a8c5-b57ceeeea675', 'c308c252-a82d-5f3f-a6ac-e6ff133486ca', 'CORE', 'true'),
('7b29fbfd-a29e-5787-a0db-89a5272932d6', '42925a29-5d2a-561a-a7d1-ad2d3469718c', 'CORE', 'true'),
('38a59fa2-72ce-5218-a8fb-1cecaaa714de', '9488bec3-9c15-5fbc-acf3-cbe556fecbc8', 'CORE', 'true'),
('be00b25b-e7d0-5fdb-ab66-2ced3bdf3725', 'd15d535d-69d1-5c4b-a2de-6ed731df5917', 'CORE', 'true'),
('43b05a16-6d18-59c7-a3da-1ac100cce7a1', 'e850ed81-d11e-5bfc-a8cc-1ce5f9ba2e53', 'CORE', 'true'),
('3c397111-a500-5ea7-a356-ba57d1c6ce7a', 'e6f5d1c6-a97e-5397-a807-0294afd10cd3', 'CORE', 'true'),
('aa396194-3156-5b08-a576-1f29b4ffc173', '08f22cc5-3e66-5aa8-a9f5-7407302d1a71', 'CORE', 'true'),
('0e34206c-4ce0-5441-ab76-5a2a8443a365', 'f34a1d84-d49f-5bde-a68d-5189c427ae7c', 'CORE', 'true'),
('5ef8712f-6326-50bf-ad80-976caa1b683d', '7275fe72-5735-5242-a5d4-9f8988fda825', 'CORE', 'true'),
('3b7d6789-f998-541a-a730-4dc6de1003d7', 'a74ca70f-7993-5b67-aab6-6a7f95b3e52b', 'CORE', 'true'),
('55ccfc9d-06fb-579c-a1da-24618009babc', '07d34d00-5ddb-545f-a394-18fdad62f18e', 'CORE', 'true'),
('7206a0c1-92ed-5749-ad95-1f80ce817da6', '07d34d00-5ddb-545f-a394-18fdad62f18e', 'SHOULDERS', 'false'),
('c913c074-4fc8-51f5-ab9a-7e65a586af7b', '07d34d00-5ddb-545f-a394-18fdad62f18e', 'GLUTES', 'false'),
('51f77ed4-e690-534b-a5e0-1152ec30443d', '98c30d6a-ecfc-5392-a254-f46e07356489', 'CORE', 'true'),
('94e8e746-8515-58ba-ab91-0f573647accc', '98c30d6a-ecfc-5392-a254-f46e07356489', 'SHOULDERS', 'false'),
('8f05bb85-e136-53a8-a181-76627cd35dd8', '98c30d6a-ecfc-5392-a254-f46e07356489', 'GLUTES', 'false'),
('a7764d1e-e436-5d65-ad66-15d3e56a41f8', 'ac423ad9-311c-5f4b-a8b5-32b595888fab', 'CORE', 'true'),
('4c662fb6-ec3e-5631-a548-a208ad563778', 'ac423ad9-311c-5f4b-a8b5-32b595888fab', 'SHOULDERS', 'false'),
('4ac6de3f-b057-51cf-a00b-030370b6e612', 'ac423ad9-311c-5f4b-a8b5-32b595888fab', 'GLUTES', 'false'),
('fd4271b3-92a0-51f0-af62-b8aeb41e6996', '5348e3e1-1469-5bc7-a6bd-7f35e6f98550', 'CORE', 'true'),
('e652d780-8901-5408-a670-503ec042b3db', '5348e3e1-1469-5bc7-a6bd-7f35e6f98550', 'SHOULDERS', 'false'),
('f488f40c-d9a1-5932-a56b-4125608103e6', '5348e3e1-1469-5bc7-a6bd-7f35e6f98550', 'GLUTES', 'false'),
('627b3e0d-3696-5239-a916-6949fc9fa7a2', '98b2d355-416d-50ba-afd8-b6af8205574a', 'CORE', 'true'),
('5592c2c4-1a9b-5111-a450-af4aee748a36', '98b2d355-416d-50ba-afd8-b6af8205574a', 'SHOULDERS', 'false'),
('7bf4523c-6fa1-5f0a-af0c-dd6a90d9b719', '98b2d355-416d-50ba-afd8-b6af8205574a', 'GLUTES', 'false'),
('544fa415-1f50-5e2a-acf3-d34219a4dbf5', 'b5b1b4c3-94ca-5f40-a38e-21a6fe9c7cd3', 'CORE', 'true'),
('ccae455b-f64a-56ee-a70e-d8cf665ab1c0', 'b5b1b4c3-94ca-5f40-a38e-21a6fe9c7cd3', 'SHOULDERS', 'false'),
('a0671086-00bb-5112-ac75-d82e0d4a128e', 'b5b1b4c3-94ca-5f40-a38e-21a6fe9c7cd3', 'GLUTES', 'false'),
('6e4f1f57-0c9c-540e-aeab-db73bda8b7de', '13647798-9fe2-53aa-a630-fe82edec982f', 'CORE', 'true'),
('b11571f4-4804-5a94-a185-fd8940467534', '13647798-9fe2-53aa-a630-fe82edec982f', 'SHOULDERS', 'false'),
('f48bacbe-2cfc-5d3b-a77a-bac75bb6c115', '13647798-9fe2-53aa-a630-fe82edec982f', 'GLUTES', 'false'),
('e2c128d0-4744-53bc-a1d8-84630af32ac6', '3876c8aa-53e7-5118-a1da-e97e3049329a', 'CORE', 'true'),
('588210f6-e9c6-5888-a68a-bcf2729ac890', '3876c8aa-53e7-5118-a1da-e97e3049329a', 'SHOULDERS', 'false'),
('18127cc1-d962-5c27-a6c4-b42557e2e97d', '3876c8aa-53e7-5118-a1da-e97e3049329a', 'GLUTES', 'false'),
('aad5c582-6f20-558a-aa2a-193e83d70b58', '69c2f7f8-775d-5e23-ac37-44cf22bde9d1', 'CORE', 'true'),
('21a4b7d6-f400-5296-ae21-b663aab7d28e', '69c2f7f8-775d-5e23-ac37-44cf22bde9d1', 'SHOULDERS', 'false'),
('ec37ab27-c54a-52e9-a1f5-01f5cd0ba183', '69c2f7f8-775d-5e23-ac37-44cf22bde9d1', 'GLUTES', 'false'),
('a89b3b93-552b-57c4-a6a1-5480b066f549', 'fa1691e7-dd1c-5af7-ae5a-82e2f799b6de', 'CORE', 'true'),
('83d85a8e-1074-5b83-ada9-31fb8b0aec2d', 'fa1691e7-dd1c-5af7-ae5a-82e2f799b6de', 'SHOULDERS', 'false'),
('01db0275-1f54-528b-a8ca-7bec0561d57d', 'fa1691e7-dd1c-5af7-ae5a-82e2f799b6de', 'GLUTES', 'false'),
('34f18980-d6ef-5edb-a91f-1fd3b9f8b411', 'ce950d53-bb2a-51d3-a6db-fad59740e002', 'CORE', 'true'),
('c6bce232-076b-5b76-a69d-e8a438456da4', 'ce950d53-bb2a-51d3-a6db-fad59740e002', 'SHOULDERS', 'false'),
('c626746b-b303-5e76-a800-c02c210cb72e', 'ce950d53-bb2a-51d3-a6db-fad59740e002', 'GLUTES', 'false'),
('35c6e93f-212b-569b-a769-12603642399a', '70900491-912d-50fb-a8ca-01f533d1d75e', 'CORE', 'true'),
('0b7cf2d0-872b-5f3c-a9ca-58f4a9ae126b', '70900491-912d-50fb-a8ca-01f533d1d75e', 'SHOULDERS', 'false'),
('2913380a-f699-53ad-a452-f166b14c09ea', '70900491-912d-50fb-a8ca-01f533d1d75e', 'GLUTES', 'false'),
('779e3082-78e4-552e-a578-c5a1037b7508', '24265e06-aeae-58ec-a1a4-d570f32d1b0c', 'CORE', 'true'),
('88b55e6b-ccb1-5187-a294-3b987c632cad', '24265e06-aeae-58ec-a1a4-d570f32d1b0c', 'SHOULDERS', 'false'),
('1b5099ea-adc0-5634-a1b6-7a4000cd2101', '24265e06-aeae-58ec-a1a4-d570f32d1b0c', 'GLUTES', 'false'),
('c67456d5-93e9-5341-a196-76fe5e28c386', '9e03355a-0b7e-522f-a530-289cc9a06645', 'CORE', 'true'),
('15be96b9-b4b4-5a6d-acc3-538455016efa', '9e03355a-0b7e-522f-a530-289cc9a06645', 'SHOULDERS', 'false'),
('aaa60fd9-1e8e-527f-a1bb-1ed336d58d5a', '9e03355a-0b7e-522f-a530-289cc9a06645', 'GLUTES', 'false'),
('b74dd04f-0b85-535a-a358-26d995aa4491', 'ad552b6c-d127-5ae5-ae83-744f5b15f6c0', 'CORE', 'true'),
('b68fd7a1-910a-58fe-aefe-f5a97b2d6353', 'ad552b6c-d127-5ae5-ae83-744f5b15f6c0', 'SHOULDERS', 'false'),
('b7cf3ae3-66a1-5a5d-a310-ae9a65a46836', 'ad552b6c-d127-5ae5-ae83-744f5b15f6c0', 'GLUTES', 'false'),
('becba94e-5f4d-5eb3-a907-7a5de9b50b24', '3a89be32-0995-52f1-a97e-1d82eb3ebd9a', 'CORE', 'true'),
('e95d6473-e687-5635-ad21-c3bfabc78f81', '3a89be32-0995-52f1-a97e-1d82eb3ebd9a', 'SHOULDERS', 'false'),
('62a4349b-7caf-558c-a7bc-6b379631e6e3', '3a89be32-0995-52f1-a97e-1d82eb3ebd9a', 'GLUTES', 'false'),
('3d1c06b5-12f1-551f-aa6c-f1d2769610d9', '718880ff-190e-5bf1-a5c9-d84ea1fb1672', 'CORE', 'true'),
('d5030c33-4653-5ab0-a634-7e470afdaddc', '718880ff-190e-5bf1-a5c9-d84ea1fb1672', 'SHOULDERS', 'false'),
('0a5b0e40-a7db-5f96-a0c1-a646d8465b55', '718880ff-190e-5bf1-a5c9-d84ea1fb1672', 'GLUTES', 'false'),
('b4941009-7b88-55a6-aa2a-e4293fc94970', '94b76c92-162a-5df5-a53f-fe4aef565a11', 'CORE', 'true'),
('f0f78ace-4c14-5394-ae49-04c78bbd7b1b', '94b76c92-162a-5df5-a53f-fe4aef565a11', 'SHOULDERS', 'false'),
('8871049e-b2ff-5c5f-ad41-1b63cea4513d', '94b76c92-162a-5df5-a53f-fe4aef565a11', 'GLUTES', 'false'),
('f2ce2250-c386-54e3-a561-0d8a96614658', 'dd0bdb5a-9629-577a-ac6c-324e9649d79c', 'CORE', 'true'),
('4b546c10-e03f-58af-a92d-fe618a1d7532', 'dd0bdb5a-9629-577a-ac6c-324e9649d79c', 'SHOULDERS', 'false'),
('5b9bb90c-aaa6-5de6-abfc-258d8c540ea8', 'ee69ccbd-3efa-5f46-a29a-67f5d7118065', 'CORE', 'true'),
('73ef2d86-3a6a-56b1-a0eb-c6d3b184f0f5', 'ee69ccbd-3efa-5f46-a29a-67f5d7118065', 'SHOULDERS', 'false'),
('bae14013-dc49-5157-a91e-544ed58e099d', '16bfdf38-a80a-5104-a799-e2119f8e2744', 'CORE', 'true'),
('74a88cd2-c6cb-5424-a7cd-b0ad02af2dda', '16bfdf38-a80a-5104-a799-e2119f8e2744', 'SHOULDERS', 'false'),
('51a8c56b-9724-5dce-adba-7c308deb62c5', '2ffc8c05-68aa-5ebb-a194-34b42427e9be', 'CORE', 'true'),
('37204cf4-129f-5821-aa2a-fe1be640fbab', '2ffc8c05-68aa-5ebb-a194-34b42427e9be', 'SHOULDERS', 'false'),
('6bbe57e8-4faa-5af1-aa7a-39511e854a61', '9aa92d0a-292a-5b33-a439-bf127ded8abd', 'CORE', 'true'),
('9e53b01e-e56e-53cb-aa4b-85d2ae89ac26', '9aa92d0a-292a-5b33-a439-bf127ded8abd', 'SHOULDERS', 'false'),
('fe4f53bc-e27a-57d9-a93a-1e66a02d22b9', '071186a0-0e7e-589d-a128-d6922f7757c1', 'CORE', 'true'),
('b04d0b9c-557b-5564-a278-5b0fc33acac3', '071186a0-0e7e-589d-a128-d6922f7757c1', 'SHOULDERS', 'false'),
('46c53c79-77d4-5fd8-a573-75d4bff82897', '5a5ddbc7-f78d-5bd1-ac3c-a6c2fce3224b', 'CORE', 'true'),
('d6c07dea-9620-5064-aa41-280ef04631a5', '5a5ddbc7-f78d-5bd1-ac3c-a6c2fce3224b', 'SHOULDERS', 'false'),
('27b73d4e-8fa4-5f19-a17c-2d3aeff77454', '26ca73e3-83a0-5ad9-ab28-199e1ac76c8d', 'CORE', 'true'),
('c97be2f1-07a2-5d7d-ad47-6876e6bb2b3e', '26ca73e3-83a0-5ad9-ab28-199e1ac76c8d', 'SHOULDERS', 'false'),
('b3966737-1ea6-54aa-acc6-47575c4c0dd2', '8ed8d3b1-606e-5947-a752-fe4e9fff205f', 'CORE', 'true'),
('d4814343-0d45-590e-a27c-a8933ffb679a', '8ed8d3b1-606e-5947-a752-fe4e9fff205f', 'SHOULDERS', 'false'),
('4ffdb178-29be-5c65-a1cd-b27d913d4e15', 'c7e406ca-ed0c-5a94-a945-4774974f4640', 'CORE', 'true'),
('944dd290-b3de-5c6f-abd6-adacb6a72314', 'c7e406ca-ed0c-5a94-a945-4774974f4640', 'SHOULDERS', 'false'),
('4b60860f-cb5c-5b99-a69e-6936d876fb77', '8a993112-381a-5506-ac16-f788c09c278b', 'CORE', 'true'),
('c4d62bbe-e639-504a-a42e-6d9975ce41c2', '8a993112-381a-5506-ac16-f788c09c278b', 'SHOULDERS', 'false'),
('dd12c9be-29eb-5f7e-a54b-656259b12db4', '10960fa9-a9e3-55a6-a34b-54ee475797d8', 'CORE', 'true'),
('8dad32ca-8905-5855-afc2-54e3bf78f437', '10960fa9-a9e3-55a6-a34b-54ee475797d8', 'SHOULDERS', 'false'),
('4d987cf6-4a0a-5379-a356-aab17764fd64', '544dd2a5-0c21-5c50-ac7d-78a230d7cfa5', 'CORE', 'true'),
('c3355565-901f-52b9-a487-5b5cd1257f91', '544dd2a5-0c21-5c50-ac7d-78a230d7cfa5', 'SHOULDERS', 'false'),
('e7fa8524-f827-5488-a98f-014428c4dde9', '1a302372-8b8c-5b66-a399-d00c8e9f946b', 'CORE', 'true'),
('ad2fe8c8-586b-5581-a96e-018547895540', '1a302372-8b8c-5b66-a399-d00c8e9f946b', 'SHOULDERS', 'false'),
('2679c81f-3070-5198-adc5-dcd2d3a467b4', 'c29e7c0f-3187-5564-ab7f-abdf22712c32', 'CORE', 'true'),
('8e5bbebf-75a4-5626-a2bd-71529ca9c193', 'c29e7c0f-3187-5564-ab7f-abdf22712c32', 'SHOULDERS', 'false'),
('8564fdeb-6576-589d-a915-559a297ed3a1', '81530505-9918-51f8-a319-8e8c79b9238f', 'CORE', 'true'),
('353fde48-9e3b-5a76-a3e5-9d0a57b7560b', '81530505-9918-51f8-a319-8e8c79b9238f', 'SHOULDERS', 'false'),
('fb9fe170-5bfd-506c-a8d9-91762010a1a0', 'f7f44be5-18a6-5a61-a204-bc04c2b41250', 'CORE', 'true'),
('f4eae5b7-e2be-503c-a22c-bcc447f7e0cf', 'f7f44be5-18a6-5a61-a204-bc04c2b41250', 'SHOULDERS', 'false'),
('1fb023c1-f3e2-54d1-a62f-94cdafb0e2a4', '6d5d11e6-14a8-59fd-a4c8-6beb20715830', 'CORE', 'true'),
('1c01a241-6643-5e4b-a784-0755cfbf2b5c', 'cd692590-b67f-5f04-a568-fb8430c866b5', 'CORE', 'true'),
('83f32a3e-b027-5309-abf5-2ca98d0addf6', '55495a51-916d-5d19-a180-d885d9a807fd', 'CORE', 'true'),
('fd4fcc57-c44a-53f8-aaec-f38c2399b17d', '60793ab1-e7bd-59a1-a707-a7368ead7a38', 'CORE', 'true'),
('17d20385-6fad-5c2c-ad83-51e5c0af3817', '8415f6ff-c37b-58fe-a918-7733fcb4581e', 'CORE', 'true'),
('12da17b6-0e8f-5caa-a1da-9c30b09ca6f5', '835baaf5-fc9b-512e-aeca-f29d753a8aee', 'CORE', 'true'),
('e07b7037-f9e3-5d0d-a355-fa1e30bf507f', '242f8324-cbbe-5fff-ac72-54345091ac58', 'CORE', 'true'),
('415bda1a-12f9-5d73-a5d7-2a21ca51a36b', '28ca86a2-768c-5c9c-aa2d-68e83303d6ab', 'CORE', 'true'),
('fedc59e7-07de-5ba6-a6d5-74cf52e7f823', '2dce6520-9893-5f9e-a683-32bd766e02a1', 'CORE', 'true'),
('cfe3464c-8b28-5d4b-a1bf-6b6a1f08acee', '54709df9-2710-5cb4-a12e-beddef623998', 'CORE', 'true'),
('5ed263dd-7972-511f-a57a-2205756c4884', 'c9b1319a-7431-5def-afd4-3f0ff324cf3f', 'CORE', 'true'),
('0caebce6-9fb2-5f1a-a002-4540448274d9', 'f26310de-c7ad-5ccf-aa8c-64f73f56f26f', 'CORE', 'true'),
('95c6aa8b-76d7-5237-ac66-896252d723ff', 'c8f5fa5f-1338-5e05-adfe-4cff7bef24df', 'CORE', 'true'),
('09bee2e7-52cf-59c7-a67f-70a3ef5f8ea0', 'cd826f09-ffea-56a7-ad51-dca9eeaaebec', 'CORE', 'true'),
('e2aff90f-40eb-5301-a871-57be9e4ba12e', '0e5c19a4-f8bc-54bc-aa44-00d679e290df', 'CORE', 'true'),
('4f5286db-1c0d-5d0a-a684-1f9cdc026eef', 'f2181b21-f069-5f13-a036-18c3f233b57c', 'CORE', 'true'),
('df0b914e-6eb0-5793-ac75-730a3d393610', '9d59563c-7f9f-5cd0-a95d-bc05e1b59293', 'CORE', 'true'),
('7ad949cd-050e-5bf4-ae2f-7029bd5c76f6', 'c8360f16-4ce1-5b10-af85-7a715ac8ee72', 'FOREARMS', 'true'),
('191b35d0-8423-582a-a16a-2ae5183361b6', 'c8360f16-4ce1-5b10-af85-7a715ac8ee72', 'CORE', 'true'),
('668081a2-ec9a-5fab-af52-2c15d37c9d97', 'c8360f16-4ce1-5b10-af85-7a715ac8ee72', 'BACK', 'false'),
('bf5a687f-0530-59b0-a5b5-9b96f454df97', 'c8360f16-4ce1-5b10-af85-7a715ac8ee72', 'SHOULDERS', 'false'),
('728d2210-bfd1-5f54-a51d-b941d8760a13', '60aae0ac-53f1-509e-ab97-61abb8187aa3', 'FOREARMS', 'true'),
('882c533a-c3b5-5f25-a1fb-b9d2f1b310cc', '60aae0ac-53f1-509e-ab97-61abb8187aa3', 'CORE', 'true'),
('7fed0c70-d140-5f99-a0ca-30f3f015f83f', '60aae0ac-53f1-509e-ab97-61abb8187aa3', 'BACK', 'false'),
('665354b1-e098-57e2-af85-e94015a0a69a', '60aae0ac-53f1-509e-ab97-61abb8187aa3', 'SHOULDERS', 'false'),
('aae81e23-c056-5dec-ac3d-ba558cd93526', 'fc033587-224d-5035-ae93-894e50ee93ce', 'FOREARMS', 'true'),
('e465ca82-ed23-56b2-af4e-5214f8158473', 'fc033587-224d-5035-ae93-894e50ee93ce', 'CORE', 'true'),
('ce8b5af6-693d-5ba7-a784-18b07bce4a89', 'fc033587-224d-5035-ae93-894e50ee93ce', 'BACK', 'false'),
('ee182b7c-95a1-532e-a70e-a232092a55a3', 'fc033587-224d-5035-ae93-894e50ee93ce', 'SHOULDERS', 'false'),
('28f985bf-a13c-5611-a762-1d11061e1172', '14bcd783-5c61-5103-a4a3-a72a513909c0', 'FOREARMS', 'true'),
('b44db1a1-1137-5bcd-ad23-3399359da9e9', '14bcd783-5c61-5103-a4a3-a72a513909c0', 'CORE', 'true'),
('eeade8e6-4c11-5271-a5ba-85b6bf44088e', '14bcd783-5c61-5103-a4a3-a72a513909c0', 'BACK', 'false'),
('01e93070-3bfe-5353-ab8f-0e2f76b3616f', '14bcd783-5c61-5103-a4a3-a72a513909c0', 'SHOULDERS', 'false'),
('b6f6791e-e0e5-5122-a2cb-aeae190f85e4', '6934eefc-a635-51cf-ace9-0764e9f76497', 'FOREARMS', 'true'),
('7a2881e0-7caf-52bc-a314-258d8c92e2cd', '6934eefc-a635-51cf-ace9-0764e9f76497', 'CORE', 'true'),
('2900290b-ef04-57fa-a0ea-6da3d3cbfe3c', '6934eefc-a635-51cf-ace9-0764e9f76497', 'BACK', 'false'),
('6fbaff44-2d2e-5862-a273-01dcdb051a6c', '6934eefc-a635-51cf-ace9-0764e9f76497', 'SHOULDERS', 'false'),
('a1c17995-33bd-52b9-afe2-0eebf1119325', '6ab84cdb-6dc8-515b-abb6-57d0413acd10', 'FOREARMS', 'true'),
('90db3837-116f-5799-a622-a555874a1b5d', '6ab84cdb-6dc8-515b-abb6-57d0413acd10', 'CORE', 'true'),
('963b5f55-b4cb-5290-a42e-d6a05d2c80dd', '6ab84cdb-6dc8-515b-abb6-57d0413acd10', 'BACK', 'false'),
('c90eaa4b-9fae-5eb4-ac7c-20184b8b6bb3', '6ab84cdb-6dc8-515b-abb6-57d0413acd10', 'SHOULDERS', 'false'),
('097340d8-b97c-5ab8-ad00-02942128f642', '8e783eb5-bbc3-55d8-aeae-6e97c1b02452', 'FOREARMS', 'true'),
('416b6882-415a-52a0-a1a2-ad1afe519463', '8e783eb5-bbc3-55d8-aeae-6e97c1b02452', 'CORE', 'true'),
('fb6bf750-6ae5-5a59-a7e4-3acffd24e83d', '8e783eb5-bbc3-55d8-aeae-6e97c1b02452', 'BACK', 'false'),
('fce34af6-5f83-52d6-acca-7648acc9a149', '8e783eb5-bbc3-55d8-aeae-6e97c1b02452', 'SHOULDERS', 'false'),
('fc30060c-495b-5a95-a312-78ca094d7c3b', 'f7079e8a-6fc4-5602-ae2e-01cb3d447edc', 'FOREARMS', 'true'),
('3b2bb69e-bf77-5392-a621-58beb3e3393b', 'f7079e8a-6fc4-5602-ae2e-01cb3d447edc', 'CORE', 'true'),
('9bded6aa-86f6-5999-a8a0-04263b073b71', 'f7079e8a-6fc4-5602-ae2e-01cb3d447edc', 'BACK', 'false'),
('8bfc1e63-ad5b-5081-a768-16e1dd4404a4', 'f7079e8a-6fc4-5602-ae2e-01cb3d447edc', 'SHOULDERS', 'false'),
('b3465115-8779-53b0-ae1f-0af2a678600c', '25e7702b-94fa-58d0-ab7d-ee2aa4f45525', 'FOREARMS', 'true'),
('404df95a-7aae-5abf-ab24-09f71d79d10f', '25e7702b-94fa-58d0-ab7d-ee2aa4f45525', 'CORE', 'true'),
('e26f4bf7-effe-5fb4-ad21-93d0adfa1697', '25e7702b-94fa-58d0-ab7d-ee2aa4f45525', 'BACK', 'false'),
('31a67c35-27e6-5067-acaa-740839c86dd2', '25e7702b-94fa-58d0-ab7d-ee2aa4f45525', 'SHOULDERS', 'false'),
('91d1c9ce-0d1c-5b97-acfa-f07d11b40a58', '2a0965f3-3f6f-573d-a170-0032ba7f8f4c', 'FOREARMS', 'true'),
('ecdd3e6a-6946-5d09-a6bd-bf8ad8000143', '2a0965f3-3f6f-573d-a170-0032ba7f8f4c', 'CORE', 'true'),
('ca4d6e6e-c0b3-5c00-a44b-20955aa4c7fc', '2a0965f3-3f6f-573d-a170-0032ba7f8f4c', 'BACK', 'false'),
('335f97ae-5b67-5410-a1fb-a2d81e530092', '2a0965f3-3f6f-573d-a170-0032ba7f8f4c', 'SHOULDERS', 'false'),
('c3c107c1-b412-5f66-a8a7-c822862dbfc2', '74e6cbaf-5c67-5676-abbe-6505d8a6e15b', 'FOREARMS', 'true'),
('9feb346e-d4cc-5d79-aa00-1efaf4c0d685', '74e6cbaf-5c67-5676-abbe-6505d8a6e15b', 'CORE', 'true'),
('9320594e-58ea-5f70-a3d7-ee6acdc74aff', '74e6cbaf-5c67-5676-abbe-6505d8a6e15b', 'BACK', 'false'),
('b3e21fe8-8857-5164-a778-bb29ec260e4f', '74e6cbaf-5c67-5676-abbe-6505d8a6e15b', 'SHOULDERS', 'false'),
('637be41e-ff44-5d30-a8f6-e0fd2c17ff62', '3905acc3-667c-579f-a796-d7e3ad1f5a32', 'FOREARMS', 'true'),
('8d319901-b015-5c9e-a2a6-2784f5136847', '3905acc3-667c-579f-a796-d7e3ad1f5a32', 'CORE', 'true'),
('68dbbd96-a438-53ae-ad4d-d81902874fa3', '3905acc3-667c-579f-a796-d7e3ad1f5a32', 'BACK', 'false'),
('7e10da8f-3d9b-5647-af46-57c9a6e5c40f', '3905acc3-667c-579f-a796-d7e3ad1f5a32', 'SHOULDERS', 'false'),
('e068a0e7-eb33-5dfe-a2c0-4a9c49baf33c', 'c6729e97-3c4a-54a5-a310-532fe2723524', 'FULL_BODY', 'true'),
('31b3896b-2154-53a0-ad62-5136747fcc96', 'c6729e97-3c4a-54a5-a310-532fe2723524', 'GLUTES', 'false'),
('5deb08c1-8c7a-5a72-a2f9-b4445e532bb5', 'c6729e97-3c4a-54a5-a310-532fe2723524', 'CORE', 'false'),
('e2577d00-46ac-580c-a736-30138b6f706c', 'c6729e97-3c4a-54a5-a310-532fe2723524', 'SHOULDERS', 'false'),
('5f3e7747-42a1-5c2f-a758-755a5e7c7670', '1fc5bd9c-6875-5f1c-a964-f025b1f89449', 'FULL_BODY', 'true'),
('849cfd26-0d50-5601-aa2b-4d75a6c60191', '1fc5bd9c-6875-5f1c-a964-f025b1f89449', 'GLUTES', 'false'),
('c3564648-e5f2-5c04-a1db-780b845ffee0', '1fc5bd9c-6875-5f1c-a964-f025b1f89449', 'CORE', 'false'),
('7d457027-c38b-59bb-a2fc-fdb9d52ce9c2', '1fc5bd9c-6875-5f1c-a964-f025b1f89449', 'SHOULDERS', 'false'),
('3c24b532-4578-538f-ad6f-45a8ab92d975', '777caaf9-aee0-5216-a65f-4893ed852041', 'FULL_BODY', 'true'),
('fa2fefe3-de27-5835-a1ca-23b53186f07b', '777caaf9-aee0-5216-a65f-4893ed852041', 'GLUTES', 'false'),
('1cc5200f-6c77-5958-a62e-ca4979edb101', '777caaf9-aee0-5216-a65f-4893ed852041', 'CORE', 'false'),
('2741f430-2d3f-52a2-ac84-08033c86a4f4', '777caaf9-aee0-5216-a65f-4893ed852041', 'SHOULDERS', 'false'),
('94a85c0e-c2e8-59e6-a674-c66c4f1d0132', '2f613711-e85e-5ad9-a032-b27df9c3f8b5', 'FULL_BODY', 'true'),
('7bbdc780-99ea-5e9d-ae15-27e6c6fb588a', '2f613711-e85e-5ad9-a032-b27df9c3f8b5', 'GLUTES', 'false'),
('b7729a13-79f6-5de9-a76e-9024bf6aeb09', '2f613711-e85e-5ad9-a032-b27df9c3f8b5', 'CORE', 'false'),
('e55fc8eb-7ffb-5b50-a9a5-a21fa3d06f31', '2f613711-e85e-5ad9-a032-b27df9c3f8b5', 'SHOULDERS', 'false'),
('03b06d40-af78-5912-a9c4-19cf4dec6c45', 'eae8b942-65fc-5e6f-a9d6-4c529be83978', 'FULL_BODY', 'true'),
('021ef6e6-7b85-5df1-acb8-2c95f8d2b53b', 'eae8b942-65fc-5e6f-a9d6-4c529be83978', 'GLUTES', 'false'),
('b87240a8-4454-50a4-a34a-1cffb3fb132f', 'eae8b942-65fc-5e6f-a9d6-4c529be83978', 'CORE', 'false'),
('b8049d43-67e4-5d58-ae9a-218f911604fe', 'eae8b942-65fc-5e6f-a9d6-4c529be83978', 'SHOULDERS', 'false'),
('15543fe2-b5be-5470-ada5-26b2177ccb62', 'd7c83bdd-3ebb-5c55-a728-48198da9b22a', 'FULL_BODY', 'true'),
('c01ecbfb-1602-50bf-a3cf-8d3ab308c87d', 'd7c83bdd-3ebb-5c55-a728-48198da9b22a', 'GLUTES', 'false'),
('33611718-ea6d-5f79-a0a6-43177f0b0fae', 'd7c83bdd-3ebb-5c55-a728-48198da9b22a', 'CORE', 'false'),
('1e7ba344-4b87-5553-a497-97b97c645107', 'd7c83bdd-3ebb-5c55-a728-48198da9b22a', 'SHOULDERS', 'false'),
('e7dade16-2737-5525-af72-b91c0af0a451', 'd21e252c-b19f-5835-a165-74613877b62e', 'FULL_BODY', 'true'),
('a8b210ec-9852-50ae-a2bd-27d754b38cf8', 'd21e252c-b19f-5835-a165-74613877b62e', 'GLUTES', 'false'),
('babeb84e-6394-5833-a18a-f3d5126d9cef', 'd21e252c-b19f-5835-a165-74613877b62e', 'CORE', 'false'),
('6920272a-a2e5-59af-a16d-8287d706f652', 'd21e252c-b19f-5835-a165-74613877b62e', 'SHOULDERS', 'false'),
('40f35851-f433-598c-a889-84f54a670b1d', '50737362-d65a-59c9-a34f-accbd4119608', 'FULL_BODY', 'true'),
('1050e7a6-3181-5a38-ae9f-c33fc4a67c22', '50737362-d65a-59c9-a34f-accbd4119608', 'GLUTES', 'false'),
('f2c99d0f-aa4e-52a6-ae97-fa6527959f31', '50737362-d65a-59c9-a34f-accbd4119608', 'CORE', 'false'),
('6b65a8a6-8a6b-5bb4-a1ad-e04f19c74c7c', '50737362-d65a-59c9-a34f-accbd4119608', 'SHOULDERS', 'false'),
('acd42810-57b6-53df-ae93-54c4533bbb8e', '21919aae-67b5-58ba-a118-92621c48191c', 'FULL_BODY', 'true'),
('a642bde9-e9f6-5223-a2fe-ba7a132b855c', '21919aae-67b5-58ba-a118-92621c48191c', 'GLUTES', 'false'),
('0c54e742-fbd8-59b6-acb9-fb442d7fa25b', '21919aae-67b5-58ba-a118-92621c48191c', 'CORE', 'false'),
('de309568-9beb-5bb7-aef7-fb56e048fcb6', '21919aae-67b5-58ba-a118-92621c48191c', 'SHOULDERS', 'false'),
('b5673524-c2b2-5fa2-a603-3b0b2bded7b6', 'ea04ec21-45d2-5735-a34b-c6bc5e60fe11', 'FULL_BODY', 'true'),
('9cdf30b1-95da-56fa-aa0e-32dacccaca5e', 'ea04ec21-45d2-5735-a34b-c6bc5e60fe11', 'GLUTES', 'false'),
('0c4fe56b-9890-57df-a066-c028aff4e272', 'ea04ec21-45d2-5735-a34b-c6bc5e60fe11', 'CORE', 'false'),
('4bde1547-0cf8-5ad0-a388-4530efbac424', 'ea04ec21-45d2-5735-a34b-c6bc5e60fe11', 'SHOULDERS', 'false'),
('4201cdc7-c264-5c76-a4d3-89293d860a70', '2b2e84fb-99ae-5869-a130-9402f4b11dad', 'FULL_BODY', 'true'),
('59cd8c18-31f7-5710-a276-f7760516df57', '2b2e84fb-99ae-5869-a130-9402f4b11dad', 'GLUTES', 'false'),
('013cde5d-4a44-514c-af8d-38ceac6d8d80', '2b2e84fb-99ae-5869-a130-9402f4b11dad', 'CORE', 'false'),
('16649eaa-10c7-5f6a-a935-97d29ed59c4f', '2b2e84fb-99ae-5869-a130-9402f4b11dad', 'SHOULDERS', 'false'),
('9e0e0244-2a46-5972-a7eb-9c925b2446f1', 'e959902c-6f7b-5e46-a4a6-11400c99f349', 'FULL_BODY', 'true'),
('9683ee19-977c-54ea-a3dd-c1e259a20942', 'e959902c-6f7b-5e46-a4a6-11400c99f349', 'GLUTES', 'false'),
('02929b2c-1b04-5ece-a36e-343f29939e0e', 'e959902c-6f7b-5e46-a4a6-11400c99f349', 'CORE', 'false'),
('fc5ddb98-445f-5a50-a350-dc0641b05787', 'e959902c-6f7b-5e46-a4a6-11400c99f349', 'SHOULDERS', 'false'),
('c36d80a1-3dd9-512d-a7e7-16a4ec7107af', '5afe7556-d1b0-5d1d-a098-9e058c707f40', 'FULL_BODY', 'true'),
('73627c41-b508-5953-a54a-a58545c000a2', '5afe7556-d1b0-5d1d-a098-9e058c707f40', 'GLUTES', 'false'),
('2cc610d3-f9cd-5d4b-a386-5a1075b7c906', '5afe7556-d1b0-5d1d-a098-9e058c707f40', 'CORE', 'false'),
('5a0e21ee-112e-5bcc-aab9-d07949bd4af3', '5afe7556-d1b0-5d1d-a098-9e058c707f40', 'SHOULDERS', 'false'),
('c3437192-a939-53d1-a633-419abaaca010', 'd9ba2832-ea3c-5bea-a6aa-9c872e9149a0', 'FULL_BODY', 'true'),
('8629329e-28da-5169-ac1c-5b5f4c92f7ef', 'd9ba2832-ea3c-5bea-a6aa-9c872e9149a0', 'GLUTES', 'false'),
('3dbc8d82-14cf-5c55-ab1b-64cc9b486f02', 'd9ba2832-ea3c-5bea-a6aa-9c872e9149a0', 'CORE', 'false'),
('f433b685-df25-5b63-a3bc-a3c8fc25a28d', 'd9ba2832-ea3c-5bea-a6aa-9c872e9149a0', 'SHOULDERS', 'false'),
('5419b601-808d-5b7e-a520-48683bc47683', '14e74a38-ed79-5966-a4fb-c91b3290f2bc', 'FULL_BODY', 'true'),
('761f7efe-24fd-5e22-a6b8-29b1e94dc390', '14e74a38-ed79-5966-a4fb-c91b3290f2bc', 'GLUTES', 'false'),
('0d2a1df2-1dc8-56b6-a8f6-d5a1afc57c7d', '14e74a38-ed79-5966-a4fb-c91b3290f2bc', 'CORE', 'false'),
('75e13ed9-9c62-5ae4-a004-37a2fc31a65e', '14e74a38-ed79-5966-a4fb-c91b3290f2bc', 'SHOULDERS', 'false'),
('a29d0047-5e55-5a0f-aa75-e9f4e2f8eef3', '452d3e6a-3ebf-502b-a2b2-c53b284d1471', 'FULL_BODY', 'true'),
('0e4832fa-7cb0-54ae-a92c-dc82e7098e7b', '452d3e6a-3ebf-502b-a2b2-c53b284d1471', 'GLUTES', 'false'),
('66580561-6c9d-5d1d-afe2-aba1d4f5a5dd', '452d3e6a-3ebf-502b-a2b2-c53b284d1471', 'CORE', 'false'),
('a344da69-069a-5201-abc9-3ee92a2fdb4e', '452d3e6a-3ebf-502b-a2b2-c53b284d1471', 'SHOULDERS', 'false'),
('748f8ed6-6fb5-577d-ab70-9a68684b4ce5', 'd04b05ef-41da-5431-a3c1-2145ae61c69e', 'FULL_BODY', 'true'),
('70f9d891-8f9f-5990-a0da-78b8585e53c5', 'd04b05ef-41da-5431-a3c1-2145ae61c69e', 'GLUTES', 'false'),
('16b2da86-7287-5d4f-aa56-996be7ecdc29', 'd04b05ef-41da-5431-a3c1-2145ae61c69e', 'CORE', 'false'),
('46c8ec92-3318-5285-a665-2be72f55384d', 'd04b05ef-41da-5431-a3c1-2145ae61c69e', 'SHOULDERS', 'false'),
('174c20bd-0f66-5669-a56b-1876a482399f', 'fc655fac-e4a3-5d8f-a5d5-83e7ceb7892f', 'FULL_BODY', 'true'),
('71be4c1f-a008-5b15-a4c5-3ea75b81142a', 'fc655fac-e4a3-5d8f-a5d5-83e7ceb7892f', 'GLUTES', 'false'),
('1ba52616-3560-57b1-a33a-5f2e9674a14c', 'fc655fac-e4a3-5d8f-a5d5-83e7ceb7892f', 'CORE', 'false'),
('c08320df-f331-5c0a-a0c9-d48445fd1923', 'fc655fac-e4a3-5d8f-a5d5-83e7ceb7892f', 'SHOULDERS', 'false'),
('e7b6ce29-133e-5988-afaa-6cec5532a90e', '359f8f7d-c750-5a4f-a162-82e6ed207b5a', 'FULL_BODY', 'true'),
('060f2ed8-e808-5b1f-acf4-16a9d6437bf5', '359f8f7d-c750-5a4f-a162-82e6ed207b5a', 'GLUTES', 'false'),
('d66eaeb9-b3a3-5ff3-a2dd-87b3762fe9b8', '359f8f7d-c750-5a4f-a162-82e6ed207b5a', 'CORE', 'false'),
('693b3f99-dbea-5aae-aa42-b0637006d1b4', '359f8f7d-c750-5a4f-a162-82e6ed207b5a', 'SHOULDERS', 'false'),
('07965d1f-adfc-5075-ad3b-172ef138c5c6', '42489e64-b76e-548b-a386-a86228309a70', 'FULL_BODY', 'true'),
('71a86230-802a-5c9c-a720-f1f6c56fec21', '42489e64-b76e-548b-a386-a86228309a70', 'GLUTES', 'false'),
('f3a852b6-3938-5482-acc9-a2ee9e58fdfa', '42489e64-b76e-548b-a386-a86228309a70', 'CORE', 'false'),
('0e9b6fee-0df6-5885-a04c-482ba21b9349', '42489e64-b76e-548b-a386-a86228309a70', 'SHOULDERS', 'false'),
('686dab12-552c-55f0-af45-42ebf271688f', '76af2a4d-c412-5133-a4f3-b82039d13e44', 'FULL_BODY', 'true'),
('fff595e7-77c9-5172-a9c0-3196e6c05c88', '76af2a4d-c412-5133-a4f3-b82039d13e44', 'GLUTES', 'false'),
('b2618d45-99b6-590d-ac72-0382ef392376', '76af2a4d-c412-5133-a4f3-b82039d13e44', 'CORE', 'false'),
('e1576a29-cb84-5ac5-af60-3ba4132f12ae', '76af2a4d-c412-5133-a4f3-b82039d13e44', 'SHOULDERS', 'false'),
('a591cc33-b5a2-501f-acd6-490d40caf2ec', 'cf3f79fc-c6a9-5721-a3c6-915486d22b9c', 'FULL_BODY', 'true'),
('4e51e700-60d6-58f8-a812-5c609c02b93e', 'cf3f79fc-c6a9-5721-a3c6-915486d22b9c', 'GLUTES', 'false'),
('9bece2af-8e47-5e04-a912-1a1d9d3207e0', 'cf3f79fc-c6a9-5721-a3c6-915486d22b9c', 'CORE', 'false'),
('311f47b2-dbda-5858-a3b5-47c112300962', 'cf3f79fc-c6a9-5721-a3c6-915486d22b9c', 'SHOULDERS', 'false'),
('4e82bbf5-282b-5627-a391-103e80855fa0', 'aaa21b20-7783-59c5-abcc-c40407685765', 'FULL_BODY', 'true'),
('987f88e6-6cd9-595d-ab41-c1b886267488', 'aaa21b20-7783-59c5-abcc-c40407685765', 'GLUTES', 'false'),
('f9c6fd2e-e0dc-53f5-a506-24e21e3c26e4', 'aaa21b20-7783-59c5-abcc-c40407685765', 'CORE', 'false'),
('77eead74-de85-5a5a-a715-c37edd38451d', 'aaa21b20-7783-59c5-abcc-c40407685765', 'SHOULDERS', 'false'),
('07ea4312-b8f4-51f0-a3f0-c45f625528a9', 'afda4d97-4a41-54d6-a0c6-70f6800dd174', 'FULL_BODY', 'true'),
('cca50e22-9dd6-5d94-ad5a-21123f4a6c50', 'afda4d97-4a41-54d6-a0c6-70f6800dd174', 'GLUTES', 'false'),
('b716c637-7e4b-5f8a-ad50-5039b4002ce5', 'afda4d97-4a41-54d6-a0c6-70f6800dd174', 'CORE', 'false'),
('f6b7667c-a8e5-557f-a55a-948a9b272cc3', 'afda4d97-4a41-54d6-a0c6-70f6800dd174', 'SHOULDERS', 'false'),
('893beee5-5ae6-5557-a1e5-c937c094fa91', 'e0c9b0bb-7301-5d8c-a922-d589cbc74c94', 'FULL_BODY', 'true'),
('914bafeb-b41e-5175-a984-6643f92db989', 'e0c9b0bb-7301-5d8c-a922-d589cbc74c94', 'GLUTES', 'false'),
('c40b2864-1a1e-5136-aeae-33528f49d420', 'e0c9b0bb-7301-5d8c-a922-d589cbc74c94', 'CORE', 'false'),
('c7f24158-e7a7-5348-ac0b-5480dc18fd6e', 'e0c9b0bb-7301-5d8c-a922-d589cbc74c94', 'SHOULDERS', 'false'),
('987adb08-b03b-5631-a82a-de6df7c21e96', '7d823c3d-81ed-5e6d-ad18-7e1ba7cb16ca', 'FULL_BODY', 'true'),
('2654a6b3-f406-5cb0-a9b4-aaceaa38b2af', '7d823c3d-81ed-5e6d-ad18-7e1ba7cb16ca', 'GLUTES', 'false'),
('59135663-2b16-59a7-ac42-6ba2e574b182', '7d823c3d-81ed-5e6d-ad18-7e1ba7cb16ca', 'CORE', 'false'),
('03f02fbb-4885-59ba-a8e5-f42c18372753', '7d823c3d-81ed-5e6d-ad18-7e1ba7cb16ca', 'SHOULDERS', 'false'),
('0eece3ec-e7fd-5466-ab63-d5f0b2b6270a', 'db5b9eb1-0761-5952-ac39-670ec026f498', 'FULL_BODY', 'true'),
('80e0d235-ab5b-512f-a04b-831d8072c6d8', 'db5b9eb1-0761-5952-ac39-670ec026f498', 'GLUTES', 'false'),
('5ea47944-9bf5-5c0c-a5d4-b52cf05abac2', 'db5b9eb1-0761-5952-ac39-670ec026f498', 'CORE', 'false'),
('f9c5945b-17b4-5cd0-ae4a-a03018f500c3', 'db5b9eb1-0761-5952-ac39-670ec026f498', 'SHOULDERS', 'false'),
('d5ebd784-19dd-5dfe-a019-540cebc8f624', '40323360-50e3-5de7-abcb-9cc7e36320ba', 'FULL_BODY', 'true'),
('96429828-789f-58df-a0e7-eb9607af4178', '40323360-50e3-5de7-abcb-9cc7e36320ba', 'GLUTES', 'false'),
('0d5827d5-90ed-55df-aa79-286ae8d2a4e7', '40323360-50e3-5de7-abcb-9cc7e36320ba', 'CORE', 'false'),
('ca4851fa-605b-5892-a81d-34e9bf0046c9', '40323360-50e3-5de7-abcb-9cc7e36320ba', 'SHOULDERS', 'false'),
('b9d2116d-a954-552b-a199-ade4b8bbf140', '38cce7fb-5738-5fd2-a008-98551a7e53b6', 'FULL_BODY', 'true'),
('50efece5-7b8c-5942-ac5f-a7e8287f54d9', '38cce7fb-5738-5fd2-a008-98551a7e53b6', 'GLUTES', 'false'),
('da574e0c-f00a-539e-aac2-82f71c23bb0e', '38cce7fb-5738-5fd2-a008-98551a7e53b6', 'CORE', 'false'),
('989e045e-6f10-5b40-ae26-e4ef0457174f', '38cce7fb-5738-5fd2-a008-98551a7e53b6', 'SHOULDERS', 'false'),
('da5157ea-78ad-5760-a184-bf756837d673', '2a5ae9c5-4a04-5452-a257-4fe56adf6033', 'FULL_BODY', 'true'),
('57cdc9c7-d3c9-5eda-acc6-fc664e33d6f0', '2a5ae9c5-4a04-5452-a257-4fe56adf6033', 'GLUTES', 'false'),
('d89a6781-917f-50a6-afc2-4f4d26dc528f', '2a5ae9c5-4a04-5452-a257-4fe56adf6033', 'CORE', 'false'),
('27af8dc6-a915-52c8-a637-69441b34c39f', '2a5ae9c5-4a04-5452-a257-4fe56adf6033', 'SHOULDERS', 'false'),
('580e445d-47c8-5b63-a7b5-d3f143f033c5', '572e6d58-cc99-59de-a0de-ee21d19071e4', 'FULL_BODY', 'true'),
('5d078895-fcec-5f4a-af53-bfce73c96254', '572e6d58-cc99-59de-a0de-ee21d19071e4', 'GLUTES', 'false'),
('64867d69-67ac-57ae-a235-d0b4753d5dd2', '572e6d58-cc99-59de-a0de-ee21d19071e4', 'CORE', 'false'),
('1fe0d0b3-043f-5353-a357-12e6864e910c', '572e6d58-cc99-59de-a0de-ee21d19071e4', 'SHOULDERS', 'false'),
('7fcce928-5485-5ad5-acfb-05e929e7c961', 'a723598f-3b99-5314-a36b-3d1f51ef4afe', 'FULL_BODY', 'true'),
('94d42e72-f81f-5797-ab74-997ed4d4b7a6', 'a723598f-3b99-5314-a36b-3d1f51ef4afe', 'GLUTES', 'false'),
('4fb16382-5834-5d73-a1f6-8dad771c5237', 'a723598f-3b99-5314-a36b-3d1f51ef4afe', 'CORE', 'false'),
('c519c3b5-c84f-5596-a70d-7c3f9531498b', 'a723598f-3b99-5314-a36b-3d1f51ef4afe', 'SHOULDERS', 'false'),
('ef507b03-bf5a-50ba-ac38-7773e58207dc', 'cef711f8-21b5-5352-ae76-d02a99829da4', 'FULL_BODY', 'true'),
('14aa14c4-080a-589f-a948-91d9be2c999b', 'cef711f8-21b5-5352-ae76-d02a99829da4', 'QUADRICEPS', 'false'),
('128fc6b4-4aed-56b9-a17d-057e05360805', 'cef711f8-21b5-5352-ae76-d02a99829da4', 'CALVES', 'false'),
('781c253d-2b1b-560c-acd7-f1d9114058a5', '57925ad0-27af-5c52-a89c-d222ce0703ff', 'FULL_BODY', 'true'),
('448cd455-cc7e-5703-a434-7ad0da110acb', '57925ad0-27af-5c52-a89c-d222ce0703ff', 'QUADRICEPS', 'false'),
('492d1357-e296-5e7f-a5e3-7cc608fa2c15', '57925ad0-27af-5c52-a89c-d222ce0703ff', 'CALVES', 'false'),
('eb1fecb7-e502-5be4-afcb-4cc6e0933f4c', '63a10601-5852-58b7-abe8-3b922d165749', 'FULL_BODY', 'true'),
('b536ddd0-311d-5a77-abb2-cbccc315fdb0', '63a10601-5852-58b7-abe8-3b922d165749', 'QUADRICEPS', 'false'),
('c3ed5158-a284-5d91-a71c-a502e01e3e5a', '63a10601-5852-58b7-abe8-3b922d165749', 'CALVES', 'false'),
('c31179a1-9450-5c1c-a98f-cf61b79c603c', '3dfc68d4-9fb0-5f34-a9f3-a4d539be5ca7', 'FULL_BODY', 'true'),
('54b6e9e6-e5b9-50bc-a0a7-fb5e30de9902', '3dfc68d4-9fb0-5f34-a9f3-a4d539be5ca7', 'QUADRICEPS', 'false'),
('427ee257-c504-5496-ab3b-0e1c4c49bb56', '3dfc68d4-9fb0-5f34-a9f3-a4d539be5ca7', 'CALVES', 'false'),
('a1916f03-2050-5256-a615-c344d858e7a1', 'a717f800-99a6-5fc9-aab8-8a03a25a957d', 'FULL_BODY', 'true'),
('99dd76ba-603c-527d-a748-f6a465185d58', 'a717f800-99a6-5fc9-aab8-8a03a25a957d', 'QUADRICEPS', 'false'),
('bb4c0db2-4e68-5f7b-a082-6411bddecf9e', 'a717f800-99a6-5fc9-aab8-8a03a25a957d', 'CALVES', 'false'),
('ab3fea43-1249-59de-ad70-306382711f3e', '8eebe204-1ead-5d11-a133-76c768f0db45', 'FULL_BODY', 'true'),
('cb840170-f980-5591-a71f-6824d475c6eb', '8eebe204-1ead-5d11-a133-76c768f0db45', 'QUADRICEPS', 'false'),
('2b8e2bdc-ae81-528d-acd5-c9fe18d74016', '8eebe204-1ead-5d11-a133-76c768f0db45', 'CALVES', 'false'),
('62dcb348-df86-511f-af15-a29035eeee2d', '086845cd-4c60-53f8-aa40-490cdcb1261f', 'FULL_BODY', 'true'),
('f12ea8cb-51ce-5d46-aae6-122247f4cd70', '086845cd-4c60-53f8-aa40-490cdcb1261f', 'QUADRICEPS', 'false'),
('b4bec137-b5a4-5002-ac00-d4385d27686b', '086845cd-4c60-53f8-aa40-490cdcb1261f', 'CALVES', 'false'),
('8a3e16d4-83f9-5600-ac76-63a947403ed1', '0a6b98e4-01af-5554-a1fb-db9253329fec', 'FULL_BODY', 'true'),
('d8ef1263-8038-5b5f-a9cd-0089a3bea1d8', '0a6b98e4-01af-5554-a1fb-db9253329fec', 'QUADRICEPS', 'false'),
('d37a9651-1235-5913-ace1-5ed6e1d0b0c3', '0a6b98e4-01af-5554-a1fb-db9253329fec', 'CALVES', 'false'),
('689ae8a5-9509-5765-a112-9a42d2d3928b', '751d6e1a-f67a-5291-a922-12c882308891', 'FULL_BODY', 'true'),
('fda834a8-ed25-5d00-a7c5-605f5de2a884', '751d6e1a-f67a-5291-a922-12c882308891', 'QUADRICEPS', 'false'),
('683efec7-027a-557a-ac99-304d8bd68853', '751d6e1a-f67a-5291-a922-12c882308891', 'CALVES', 'false'),
('485f52e7-34da-550e-a76b-6ff4d25deffd', '22e0668a-fa1b-573a-ad1a-828a1af0212d', 'FULL_BODY', 'true'),
('075aa10f-4dd1-5e99-a1b2-141a96340e3d', '22e0668a-fa1b-573a-ad1a-828a1af0212d', 'QUADRICEPS', 'false'),
('c0f2f631-9191-575a-af1f-3422754be838', '22e0668a-fa1b-573a-ad1a-828a1af0212d', 'CALVES', 'false'),
('fea61d2b-966a-5712-ab71-e70c1e1de24b', '32169ed3-77f0-5bcb-a2a9-f07f23adba41', 'FULL_BODY', 'true'),
('99423887-6824-592d-a7a5-519aeef5d09c', '32169ed3-77f0-5bcb-a2a9-f07f23adba41', 'QUADRICEPS', 'false'),
('f44284fd-58de-5ce4-a764-25d713b147fb', '32169ed3-77f0-5bcb-a2a9-f07f23adba41', 'CALVES', 'false'),
('8b497cd5-61e3-5933-aff5-6d829c1cbae5', '118b0e00-6fd4-5b68-a089-717020396881', 'FULL_BODY', 'true'),
('4b7dc3f4-81c4-56fb-a586-ecfa080227eb', '118b0e00-6fd4-5b68-a089-717020396881', 'QUADRICEPS', 'false'),
('edaf5c72-7c0d-5d98-a4e0-6982785838f5', '118b0e00-6fd4-5b68-a089-717020396881', 'CALVES', 'false'),
('ae3064ca-8ed4-5202-ad38-6e082eaef831', '47bdb896-be8d-5136-a88c-09c49edcaefe', 'FULL_BODY', 'true'),
('ea29d0e1-ca64-5206-a3f0-1c8b83d511a5', '47bdb896-be8d-5136-a88c-09c49edcaefe', 'QUADRICEPS', 'false'),
('4e5b85c5-cda4-51dc-af7c-b9bddfec35af', '47bdb896-be8d-5136-a88c-09c49edcaefe', 'CALVES', 'false'),
('0f710cab-55d4-57c5-aa0f-c6474b46d558', '32f3efe1-6fc6-545e-a9c0-8361ed239f8e', 'FULL_BODY', 'true'),
('451fddde-4d78-59d4-ab32-508fcc29f038', '32f3efe1-6fc6-545e-a9c0-8361ed239f8e', 'QUADRICEPS', 'false'),
('27d85397-8f82-5199-aaf8-3ee678428f19', '32f3efe1-6fc6-545e-a9c0-8361ed239f8e', 'CALVES', 'false'),
('05bc2646-9125-5e12-abc1-550f99c651e4', '5bd4b5c5-4c64-575f-aa70-e279309b9a83', 'FULL_BODY', 'true'),
('c52a22cf-570e-5caa-aa39-fa5a17160448', 'b074d961-aa91-575b-a06b-defd6a857377', 'FULL_BODY', 'true'),
('0aad49ba-0f51-5a91-ad34-249877223562', 'de888d05-d796-5c98-a4fd-6c33c1cda44b', 'FULL_BODY', 'true'),
('06e51838-349e-5e82-a60e-a853b38586dc', 'a2b65351-405b-5830-adc8-37d23d09e1ab', 'FULL_BODY', 'true'),
('d2692453-eccd-5ae1-a67d-9295fcc50a63', '3da2a735-8a8f-51c9-a278-eb16e80994b4', 'FULL_BODY', 'true'),
('c18ba7dc-d32a-5070-acb5-b2cead3456b1', '575a906c-3a58-55c9-a2b3-cc30b0ee3572', 'FULL_BODY', 'true'),
('a1d51fc8-d2c4-561e-ad42-b704751ba7a9', '396a36b8-8098-549b-a751-b2fd31be1056', 'FULL_BODY', 'true'),
('18f6969c-cbdc-58ae-a3ed-9b5c2ea432be', '668b7d06-f67f-5723-ac4c-5ee34f62f796', 'FULL_BODY', 'true'),
('7959d094-4920-52cf-aa6b-66f782f610c8', '355a74ef-9ca4-5798-a711-1e028a3be646', 'FULL_BODY', 'true'),
('64b0a12d-d940-529c-ad41-c4dfbef5255d', 'b3e4ee45-0763-55d6-a737-61985a97a219', 'FULL_BODY', 'true'),
('9f560532-645a-522f-a1e9-c644dc216879', '590cf7d8-a242-5652-ae5b-4a2ca5b9bc8a', 'FULL_BODY', 'true'),
('15716b4b-6c39-55cb-a294-f5f30d13d1bf', '9b15c1f5-3993-5e3b-a282-c784e8b00709', 'FULL_BODY', 'true'),
('c46b54c2-4f89-5b4d-adc6-e2ece4b8f924', 'a2eec156-7cb4-5bf2-a616-10b1305d6038', 'FULL_BODY', 'true'),
('ed0623e4-e47d-51c4-a28a-2114dca06d41', 'c5c11c3a-0f32-54ee-a362-2bce1e6b564b', 'FULL_BODY', 'true'),
('b1c2beac-3afe-5a60-af34-54cfeb666a84', '26830aba-b2b5-5c27-a2b9-ce8c5ba0dd93', 'FULL_BODY', 'true'),
('f2c5223e-b99f-5c90-acf4-214b6fdbe11c', 'fd1cfb5a-afb4-5285-aa4c-9395620f195b', 'CORE', 'true'),
('fede1d2f-77cf-50d6-a927-270a5d95e6b8', '8e85e5b8-fbd1-5c43-ae4e-5335b627f85b', 'FULL_BODY', 'true'),
('e2562987-15ff-5abe-afd0-6e051f2bc25e', '9c39f2f4-c2c0-5737-afe5-0edff92f376f', 'SHOULDERS', 'true'),
('3e2ef0c0-5a22-5405-ad45-3b8168120faf', '06fad555-5f97-5fa2-afcd-351635bc9346', 'FULL_BODY', 'true'),
('bf220554-bf33-5407-a264-10eaccabe503', '024ae016-5bfb-5996-a300-09e62d2debc0', 'GLUTES', 'true'),
('0288c51d-4607-5e30-a836-2c10cc1cc158', '78ac662d-3152-5647-a37d-6a282a86baa2', 'FULL_BODY', 'true'),
('cd05302e-9de4-56ce-a86b-4fa549494804', '46f29566-46f5-59e7-aa73-3ac95a61775b', 'FULL_BODY', 'true'),
('110f2822-3df6-5ba7-a382-13bb3337317a', '774c732b-b034-56a5-a4ed-e4f5b7ed15b6', 'CALVES', 'true'),
('e39e913b-187b-5253-afb5-e76e71fa5c76', '12219380-355d-59de-ac85-57b4a44153dd', 'HAMSTRINGS', 'true'),
('b521e7ec-6b28-59d2-aa33-8cab17ee4aac', 'e987b464-ff0d-5959-a6ff-212099d44d98', 'SHOULDERS', 'true'),
('be583a9d-4c03-5753-acc8-3d2071cd0858', 'e61ce116-4f00-510b-afc5-b28f2f180e8a', 'CORE', 'true'),
('e0a7431c-5a0b-5d32-a61d-bf796291ef35', 'b042ea15-ce62-54c0-a6e0-257f87091024', 'BACK', 'true'),
('6ebe46c9-40d0-59ec-a227-c1c81ce48911', 'b2f4a824-8b26-5453-a465-b263ff667953', 'FULL_BODY', 'true'),
('969757cb-152f-5801-aef4-12eb1f4190e3', 'ccf1865d-66b0-5c54-a8fc-4ba0eec376c0', 'BACK', 'true'),
('740aa3c6-fb4d-5d06-a998-f611ca437367', '3895eb30-3b04-5f85-adfa-1ef3c8922f3d', 'SHOULDERS', 'true'),
('0895cfb0-b183-5a2b-a86a-e46693b4c8de', '600c53aa-57ad-5aaf-afbf-e200c337e2b4', 'SHOULDERS', 'true'),
('443c4884-b7f9-5f19-a787-f36075f9cee0', '4ac25068-abca-5891-a6a9-60308ad7f864', 'SHOULDERS', 'true'),
('9d58ad85-351f-57a6-a866-87e321eaeb82', '3732efd3-93f9-5f3d-acf1-79ec1f01653b', 'GLUTES', 'true'),
('1ea0099a-d63a-5ad3-a4ff-ef6d16d22a87', '2b25bc4d-2815-5a1b-a65b-4d2ca04d8f67', 'GLUTES', 'true'),
('dc9a2de3-ceaa-5778-af17-cdb19bf7159c', '517c9045-6863-5b54-a773-8dafe4126568', 'GLUTES', 'true'),
('fd522de1-3dbb-5142-a6f5-ed47f85ea743', '1252412f-aea6-565a-a451-245396ebc295', 'GLUTES', 'true'),
('1d9cc514-861e-543e-acf3-37500a15051c', 'd9921d71-c919-5bae-abd1-705acd6f0171', 'FULL_BODY', 'true'),
('12d77f87-c908-55fa-a51c-65faf8670126', '1c36a9d1-0366-564d-a4dd-5facf18aeee6', 'CALVES', 'true'),
('5488c35d-d4c4-54ad-a7a8-18223aa7c559', '16900c53-0b85-5380-a2cf-21a8b8babb42', 'FULL_BODY', 'true'),
('ff67d9b2-4878-530c-a6b9-f81887a9c922', '4db6339e-a5af-520b-a43f-7117d04097ca', 'FULL_BODY', 'true'),
('11ee0297-d8fd-5fc5-aa8e-92176913682f', '69257475-818c-5ca0-a42f-0d979cd81f09', 'BACK', 'true'),
('d625e0b1-b456-5212-adbd-2f1e2667909b', '4cdfcf1a-1b38-511c-a7cf-aa5c77e86ad0', 'SHOULDERS', 'true'),
('b1648622-0ded-502c-aa6a-4fbb140eaa8b', '6cadafdd-f961-5766-a4bd-a571d13eed33', 'FOREARMS', 'true'),
('0c0a38cf-07ef-506e-a8a2-a1ce2c4f4f51', '2aec976b-7663-5c8c-a514-9a3fc1d9314a', 'SHOULDERS', 'true'),
('f7c96c23-e084-5a25-a8f5-65ddda909801', '2f2958d1-5227-56a3-a0d1-d2bb0983ea75', 'SHOULDERS', 'true'),
('2bf8407f-bbdb-5659-a1ab-ffd0bcd7e1c7', 'ba98e055-696a-557b-aa4c-26039a5a3d84', 'SHOULDERS', 'true'),
('27d8068a-aaf7-5bd5-a409-4e6ca47b0b61', '97c51bc7-d6cf-5344-aa8d-4b68c02bd4f0', 'SHOULDERS', 'true'),
('026057a2-9d66-5a0a-a0a0-b15f8a3d71e5', '88bc82b1-ef22-5fbf-a4e4-6aceaae47a79', 'SHOULDERS', 'true'),
('42671cb5-c7c9-54fd-a69b-5ef76d7fccab', 'd135fc3b-352e-5fe4-a1f7-0f114bc7c4c2', 'CALVES', 'true'),
('b76ca007-9e58-5958-a40a-bf55cc2a2d32', '7e33b485-7544-5e60-a74d-ae1384115142', 'CALVES', 'true'),
('188895e8-85ee-54e4-a362-6c244324fc38', 'de166d4d-8a45-5ce2-ae10-84f9263fb6d7', 'SHOULDERS', 'true'),
('b4be1936-7f3d-5f00-aab3-47298230909b', 'fcc11da2-6603-5651-a467-d42641ed9689', 'SHOULDERS', 'true'),
('91951626-7c47-5344-a02b-7c67a8f7e6b0', '9c08f73a-5d53-5692-af34-a5b2ce404c40', 'FULL_BODY', 'true'),
('b4e7dcaf-baef-5454-a19c-bc0daa7221ed', '499dcd4e-16da-5858-aa4e-197d677f1821', 'ADDUCTORS', 'true'),
('a60af58c-3b97-5052-ac5e-12c094bce099', '9933292a-11fd-5c3f-ac32-53962710177f', 'CHEST', 'true'),
('3820c62e-9807-5ba0-a6b6-337776c5f630', '2459a0a2-9abe-55ec-adae-b81e279e04c5', 'CHEST', 'true'),
('a310ea60-34a4-5e51-af2e-b7ab1775b212', '3b332411-19c6-582b-a05c-9426040741a1', 'CHEST', 'true'),
('8bec276f-76cf-569e-aae6-e46ec3d442a1', '1f311991-caf5-5dfc-a49e-3cfc6ae8aa81', 'BACK', 'true'),
('0e907af3-5f97-5f23-ad35-a6f907cd8656', '4d19b55b-26e0-5efa-ac1b-d46a84a1ccd6', 'FULL_BODY', 'true'),
('9669a7ae-67bb-5009-a22f-59b64d347e30', '7e9da064-17ff-54a8-a024-d92b27a0012c', 'BACK', 'true'),
('1ec60057-2b7e-5c90-ab43-c9a133f5b285', 'a76529e6-4932-5d6b-aec3-9d822c91dde5', 'BACK', 'true'),
('a671e435-7810-56c6-a399-55ad28cfcd68', 'f114f9ed-3110-515e-a6b8-6f885d8390b7', 'SHOULDERS', 'true'),
('a3a93118-b3df-57c0-a09b-6f12f6f6a88d', '6ca67c1f-c1f0-5752-a641-e582d66e010e', 'TRICEPS', 'true'),
('b3a9f5f8-b1af-59bb-ad63-637b1e52e780', 'e80ef44f-a833-5fc6-a971-838e3ac0f9ad', 'BICEPS', 'true'),
('a04c353e-493b-528f-a898-456ae537d415', '50a18536-17f2-5fe7-aa2d-969c8586e2bf', 'FOREARMS', 'true'),
('b15d48ec-a56a-5600-a37b-1f7bcdf434ac', 'df380bf9-28ba-5d49-a59c-fae9de62642f', 'FOREARMS', 'true'),
('e6e3b9c5-3f35-5bac-a72a-860f23ce4ec7', '8dc5c23f-a6da-5317-a213-5f9cff053b25', 'CORE', 'true'),
('7536dcb0-386f-5459-acbb-d5b30305e288', 'ea15f8ef-ad4c-5ce3-a2bf-f21661401f37', 'GLUTES', 'true'),
('1668506e-819c-51b5-a5f7-a9fa2d96eb49', '38e673c7-ef59-5bee-a5cd-249e707d9839', 'QUADRICEPS', 'true'),
('0215b92f-8574-5a3d-aeba-45b7a3d42911', 'a0cc90cd-f9c3-540b-ad18-10657a189975', 'QUADRICEPS', 'true'),
('e56f6a6d-f287-5639-a0a2-76ad2b6d80cd', 'a2025098-423d-574d-a81f-de22c32c8087', 'QUADRICEPS', 'true'),
('7dfc4371-88cb-55ab-aef8-db59b61f3848', 'a6d03fa2-8d09-532f-a46f-f01fb86d7fd6', 'QUADRICEPS', 'true'),
('5155a4e9-1373-54dd-a95c-d996e19fbba4', '109cf26d-70b3-572c-ac3a-591d74435bd7', 'HAMSTRINGS', 'true'),
('6906eb52-2e6e-5d94-a61e-3ce35b044dba', '15624880-057b-5113-af43-fb280f6080d3', 'HAMSTRINGS', 'true'),
('460c2ad5-4a69-5403-ae1f-991a1fb9031a', '2af0cf09-c304-5af8-adb9-32b50f2d63a6', 'HAMSTRINGS', 'true'),
('8af5f3c6-82ad-5bb4-a1c2-d2795eab283a', '43035765-d2df-565e-a703-10ceb6727147', 'HAMSTRINGS', 'true'),
('649ecf4d-87f7-52de-ab29-6e8f33d805c2', '2063d218-1e6f-5906-a07e-39a929d0bac0', 'HAMSTRINGS', 'true'),
('87319f47-4037-5b48-a90a-b836881855f0', '187ffe63-456a-5bd7-aa17-572668e1e520', 'GLUTES', 'true'),
('e2ac806f-e876-5d19-ad67-946de7836d4d', '6b5d9e69-444f-5bc8-aaaf-4f568925e84c', 'GLUTES', 'true'),
('dc5741b3-43ab-5976-a2f4-5547c7acd627', '9930a0fb-d8e8-5dab-a349-3b3894f064d9', 'GLUTES', 'true'),
('66738d90-9151-5f23-a070-f3bdfb570a43', '7c66d608-e485-5d7e-a023-5f237494990f', 'GLUTES', 'true'),
('f5c808f9-6683-5468-a247-46c6fe22b7b2', 'd36e00d6-0b81-556a-ac3d-ed9b4d10e93f', 'GLUTES', 'true'),
('140eb040-3c0a-5b42-a32f-f2e154f5d3b6', '51a3c71a-6785-5e25-a569-e88831b5126f', 'FULL_BODY', 'true'),
('726cb7dc-a7be-519f-a67c-2f723d1f919a', '6734ad5e-1c30-577f-a1e4-e5c0849b8589', 'ADDUCTORS', 'true'),
('e38a8dd6-6664-5915-a7a8-cb0f228101d2', '462b01c0-ff24-5864-ac54-cbb5631be09e', 'ADDUCTORS', 'true'),
('75097690-408e-55c9-a7ec-63702557517f', 'a1ce5f23-0a9f-5e5b-a938-5a0edf8a8868', 'ADDUCTORS', 'true'),
('52a48f6b-e0b3-5244-a8d7-5998241d38d6', '36172533-7dfe-56f3-a433-6147520de723', 'CALVES', 'true'),
('4b81939b-6ad3-5bf7-aac6-103b9bd8e36d', '844cfb41-2bfb-5bce-a346-34d85605c13c', 'CALVES', 'true'),
('b311116e-da61-5a1c-ac80-03ad7a6b2dcb', '295601d1-aa4c-51ae-a21b-3a247b3b87fa', 'CALVES', 'true'),
('68dd9745-0b31-54b8-a527-0d8a5e0d1f91', '8ef6fe78-5b7a-5d60-af0d-43b4b9eef3ed', 'CALVES', 'true'),
('0da1ecb7-07ed-52dd-a671-02d2b3fe4754', '8c3bb79e-1010-5fe0-a5f7-66a3e7c52695', 'CORE', 'true'),
('ac5c96ec-ea4f-5d42-a8e3-64fdc4c44708', '22c874d9-9b96-5243-a8fe-0a77434e60e0', 'SHOULDERS', 'true'),
('e3c229a6-96a3-541d-a298-049f1c725456', 'd87681e5-8aee-54a8-a3e4-ff418d52e790', 'SHOULDERS', 'true'),
('f042d36b-e7dd-5581-ab67-5b94934c1292', 'e580a28b-59fd-5f2a-a467-5e829682794d', 'SHOULDERS', 'true');

insert into exercise_equipment (id, exercise_id, equipment) values
('ddd50945-0b7e-53da-a9bc-f0962101bb69', 'f71cbe4d-07ba-573f-a93a-afbcc7c85460', 'BARBELL'),
('75589374-f4a0-5c88-aba9-806985ddf9db', 'f71cbe4d-07ba-573f-a93a-afbcc7c85460', 'BENCH'),
('a2d6a87f-0e48-51f2-a922-1c377cbc0341', 'ac0cb9e6-6655-5403-a4e7-2a6bf6017fa4', 'BARBELL'),
('d945abcc-e93a-5a19-acae-64be0bde3df9', 'ac0cb9e6-6655-5403-a4e7-2a6bf6017fa4', 'BENCH'),
('fc223d31-ae94-55c9-a97f-4a63bc30570d', 'c54fa539-b87d-54a7-a2c6-ddc0705f4e99', 'BARBELL'),
('f64f7cfe-c3f6-54d3-a64f-bc9cbaf74845', 'c54fa539-b87d-54a7-a2c6-ddc0705f4e99', 'BENCH'),
('030e66bc-09ec-5d31-a538-0c7daaf0e3ce', 'bff1ebaf-b8ea-524c-a7ff-62ecc349dced', 'BARBELL'),
('1f369abf-0c80-58f8-a212-6f9b021760c1', 'bff1ebaf-b8ea-524c-a7ff-62ecc349dced', 'BENCH'),
('4e3cc6c6-a387-5671-a157-7237e801f24b', 'f4e45219-7171-5356-a708-c6900aa91b55', 'BARBELL'),
('37c1aac9-dec3-5b03-afea-8c35fbc9914a', 'f4e45219-7171-5356-a708-c6900aa91b55', 'BENCH'),
('6e7606ba-7d36-5ca1-afda-961113c6437d', '047b8054-dbd7-59e8-a0d6-9969a74fa67e', 'BARBELL'),
('f9bf4e01-be09-5a42-a03b-a5affa5addf6', '047b8054-dbd7-59e8-a0d6-9969a74fa67e', 'BENCH'),
('53df214b-7b73-5ff5-a0c6-987ebfcba0e0', '7dcf2c65-57ec-5e2a-a795-ecc3f6aaf816', 'BARBELL'),
('fc3123b4-e88f-5941-a437-0fd5ea1a3bee', '19966c16-fce8-5a32-af17-51d933fc55db', 'BARBELL'),
('67e478a1-5063-5f46-a2ad-c70e57c80b85', '19966c16-fce8-5a32-af17-51d933fc55db', 'BENCH'),
('3468dbe6-d09c-5d1c-a016-549153d41cdf', '14cbe4f9-871e-55f7-a770-d60993e4a1b9', 'DUMBBELL'),
('59aeb084-5f09-50ad-a05e-ca9c25eda082', '14cbe4f9-871e-55f7-a770-d60993e4a1b9', 'BENCH'),
('cbeef5b7-e59b-58cc-a4e1-10b14dc82a5f', '92c257de-2878-5f5f-a5d1-9de5366eec7e', 'DUMBBELL'),
('c1122b74-1df1-5cff-ab4b-d496b9bc7801', '92c257de-2878-5f5f-a5d1-9de5366eec7e', 'BENCH'),
('8c627446-9c6c-53f6-a9fc-3f338bbd06a9', '750299ed-7b4f-581e-a84f-22a346008241', 'DUMBBELL'),
('5de4dd5e-5944-552d-a4fb-28ab55c0d8ee', '750299ed-7b4f-581e-a84f-22a346008241', 'BENCH'),
('eecd306f-0ce4-5000-ac5a-f655673eefea', '0c2d9749-506d-52a3-a72b-5c0bb735775b', 'DUMBBELL'),
('a514ec4c-7255-593e-a3de-57b00a2c4310', '294760b7-c7fe-59e5-a23d-27a2c24a0c2b', 'DUMBBELL'),
('98aeff88-349b-5566-a3b1-51e324283323', '294760b7-c7fe-59e5-a23d-27a2c24a0c2b', 'BENCH'),
('18d07684-b407-562d-ad64-cfa049416970', 'cd3b547c-5f2d-5b2f-ad85-d16ff26319b0', 'DUMBBELL'),
('f9c041e1-bc1a-55cd-afb4-fbfc33a601a2', 'cd3b547c-5f2d-5b2f-ad85-d16ff26319b0', 'BENCH'),
('db2ca88f-7164-5940-aad6-f37f1fb0b968', '862172ff-4e02-51e9-abf4-55aa928f3c69', 'DUMBBELL'),
('0bce2b1e-9059-557a-ab2d-fae129c6675c', '862172ff-4e02-51e9-abf4-55aa928f3c69', 'BENCH'),
('31d586c6-d699-566b-a3da-22a067c89c72', 'a3abcb4a-fd0d-5bda-a95c-4787481877d8', 'DUMBBELL'),
('518edd23-e22d-5b4f-a0cf-a58051bad624', 'a3abcb4a-fd0d-5bda-a95c-4787481877d8', 'BENCH'),
('1e747e64-9981-57fa-ab6d-3cdee5a93ea0', '1eb80f82-5e7c-5a41-abfe-f8e24bbd9b43', 'SMITH'),
('17becbeb-c7a3-5283-a0fd-c6e67bcd9c8a', '1eb80f82-5e7c-5a41-abfe-f8e24bbd9b43', 'BENCH'),
('0835e7a3-cfae-5a47-a54c-aab447603b1e', 'c0861182-c035-5658-aacc-afedfafca585', 'SMITH'),
('e43b1400-4325-551e-a449-0a1b0cee1e0c', 'c0861182-c035-5658-aacc-afedfafca585', 'BENCH'),
('8e74e0d1-311b-5452-a18d-2ae2c29d722e', 'c83ca844-682f-56d8-ad30-4e5a9a878530', 'SMITH'),
('0dd797e5-f00b-5f2a-a7a1-9f56efa6f2eb', 'c83ca844-682f-56d8-ad30-4e5a9a878530', 'BENCH'),
('ba49fbdf-6b15-524b-afa6-d2353515f567', '6b2781a2-d94e-56cd-ab4e-fa8073019311', 'SMITH'),
('665f4920-6742-5643-ad0d-37b182f88273', '6b2781a2-d94e-56cd-ab4e-fa8073019311', 'BENCH'),
('90fa1fbc-1b7b-5437-a704-663dccdeef20', 'e6e4a642-d861-56a4-ae2e-e2404003ef47', 'MACHINE'),
('600f0a58-057b-5c40-ab7f-c66313428dc5', '9cf49296-c528-52e4-a993-f5b296d68009', 'MACHINE'),
('03ce997c-ee8d-5ff9-ab3c-73ffcea958a0', 'efb1d8a1-4268-5e38-ae4c-3904f100497b', 'MACHINE'),
('151b4811-5fb6-5085-a889-baad6e0543b9', 'f4f39eac-fd24-5b34-a714-92708cb43ae6', 'MACHINE'),
('48b41506-0f7f-5650-a58a-26213ab6c7b8', '982fdc11-7ea5-5d26-a4b0-69a6c3598bd6', 'CABLE'),
('43d46e2e-c7e3-5a31-a073-769ea32e81ff', '483c87f3-6278-507e-a2ba-2bc2667fcf26', 'CABLE'),
('84949aec-76e6-5646-a116-b4ac0aaa3246', '15f99f3a-c294-5302-a4ac-fd2abcebefa8', 'CABLE'),
('3493e2f4-0fb7-5eb2-a506-ea5d83e577e6', '15f99f3a-c294-5302-a4ac-fd2abcebefa8', 'BENCH'),
('eae8ca76-6b37-5431-a499-775029c35d4b', '81d74ab6-9c1c-5c27-aed4-bec2803193ef', 'BAND'),
('e9ff1efe-7228-5b1b-adfc-ae46fc0e1a70', 'ecef3745-2185-57ce-a303-ff1a899ca84b', 'DUMBBELL'),
('b8ddf9f8-ebfd-5a28-a595-e71903d735df', 'ecef3745-2185-57ce-a303-ff1a899ca84b', 'STABILITY_BALL'),
('94370611-931c-5fec-abde-b0da246197bb', '8c2a867f-7dbf-5812-a147-ef52539c655d', 'DUMBBELL'),
('601887c9-2369-5abf-a4fd-656faaa72f6e', '8c2a867f-7dbf-5812-a147-ef52539c655d', 'BENCH'),
('6cb6bfc3-92fe-585b-ab62-408b6a6c85ca', 'a867971c-259d-5814-a3b6-f1589d3e48bc', 'DUMBBELL'),
('d141708d-0d59-596e-a6d6-e0c7c4746ce4', 'a867971c-259d-5814-a3b6-f1589d3e48bc', 'BENCH'),
('223af1c4-a298-5b6f-ac47-dfccbe0711d5', '969b2e8b-dd27-5ab1-abe7-81bfc1707599', 'DUMBBELL'),
('1d98feaa-5146-502f-a79d-2d21e1a49911', '969b2e8b-dd27-5ab1-abe7-81bfc1707599', 'BENCH'),
('f0acf968-4387-54e1-a7fe-9e137a2ef083', '3508bbfb-b9dc-5e61-a75d-dc699077d289', 'CABLE'),
('67b959e5-4d42-508e-a47a-715185c13f1d', '0c21ff78-2ab0-5821-acfe-c162d77d7767', 'CABLE'),
('2caae4a1-7ad9-55c5-a667-770498f8d2c7', '0ac44d63-2312-528d-a9d8-ae9b6948eb65', 'CABLE'),
('6c3b244a-ff80-59c5-afa8-18e41bce5046', '767773d5-57ce-541a-aea7-07046fe4673f', 'CABLE'),
('e39e43a2-9e7d-570d-a04a-a9c666fe2740', '885909b5-571a-59fb-a1aa-1960cb939d77', 'CABLE'),
('8e7602d3-540b-588b-a199-17fbf514c392', '885909b5-571a-59fb-a1aa-1960cb939d77', 'BENCH'),
('15026e68-47f1-5be5-a915-15973bf78539', 'bf739e7f-93f1-52ff-a095-776cf6d0ed7b', 'CABLE'),
('73dd3f6a-3efb-5fa1-a5aa-c616f9d3cd83', 'bf739e7f-93f1-52ff-a095-776cf6d0ed7b', 'BENCH'),
('7f58e916-4e7a-57ee-a804-285ddd06574d', '43fdf654-bca7-5dbf-ac79-5f95375c8b3c', 'MACHINE'),
('83ca43b2-b2f6-5c6b-acdb-838bde6bf1c6', '41c7a3f0-da47-5119-a67e-80102ef293be', 'MACHINE'),
('67c573d1-7cdc-5f9b-a533-15678d11a1b3', '1cfee3db-1053-53dc-a92e-58b5d1ba51c4', 'BAND'),
('c0f5954c-0cf6-5205-aeb7-715ea0b1b7f8', 'a98eba79-34e0-5202-aa5c-60595541c485', 'SUSPENSION'),
('d80241b5-c2cf-5ac1-a536-31e969eac3a3', 'b903958f-543c-561b-a74c-0fcf9a15d634', 'BODYWEIGHT'),
('54c6f596-273c-53a1-a894-b18126be5329', '814de74c-30e6-5d9c-a6cc-3256ad91a3f4', 'BODYWEIGHT'),
('306ad912-995c-5395-ad3b-d830615b1d8d', 'd1b47fc4-4c81-50bc-a233-4797f1f5b1e4', 'BODYWEIGHT'),
('1795cffd-6d9a-58bc-a8d4-a6d7371a990f', 'd1b47fc4-4c81-50bc-a233-4797f1f5b1e4', 'BENCH'),
('be7ac74b-d3cb-5894-afc5-932e9ffe39d8', 'bd03dae5-4de2-5f7b-ac18-6b3ccbad2b41', 'BODYWEIGHT'),
('a3b1c7dd-059b-5a40-a215-0249b86b7a46', 'bd03dae5-4de2-5f7b-ac18-6b3ccbad2b41', 'BENCH'),
('4b146cc0-469c-5bfe-ac40-223069b0841d', '5ecf522b-298d-5413-a3c5-b8083ed9de24', 'BODYWEIGHT'),
('17b8f604-59a6-5f52-aed9-7a00a29c6c49', '09731c50-a8ef-591b-a7ac-2a7025f685d9', 'BODYWEIGHT'),
('787d5a89-b8a1-5ed1-a36e-2fd624dd0967', 'abc8bfa9-69ea-5ea7-a66a-6db839d6da43', 'BODYWEIGHT'),
('db3377f4-845d-5429-a0e2-2b15376d9e55', '35ff187a-414f-524a-ada5-2a136c4abd6f', 'PARALLETTES'),
('5e7bdfb5-e90d-59d4-ab24-fba1341e2a05', '34595550-05f1-545b-a3f4-e83b85055a48', 'RINGS'),
('f661fdf4-35d5-5d74-a3db-feafd5df0838', 'a7b5709f-5f0c-554b-a648-841ebc8f7910', 'SUSPENSION'),
('49ea8b19-7465-5b21-a0f6-4ff2320abfe9', '0d6d0dba-f7b5-5bf9-a377-016993351e86', 'BAND'),
('a42d6b8f-f815-5b96-a0ed-a9d05b70b9be', '0d6d0dba-f7b5-5bf9-a377-016993351e86', 'BODYWEIGHT'),
('37718941-0494-573b-a175-8e761e0ec46e', '5b9a659b-d5b7-57aa-a451-57f31bccb37e', 'PLATE'),
('0c3fa84a-bec9-5738-ada2-0c4002049f34', '5b9a659b-d5b7-57aa-a451-57f31bccb37e', 'BODYWEIGHT'),
('4560c37d-1ea0-5e23-a256-f8ac3bd4be63', '8259b704-9c4b-5a01-a6bc-eb68dd96b601', 'BODYWEIGHT'),
('b2957ce8-dbb1-576b-a991-68f395ecc391', 'a514b400-5523-56f5-ae54-f2d27e502097', 'BODYWEIGHT'),
('51b4c328-c9ee-5126-a238-f55197d15c97', '16abb731-5fa2-5341-a2c1-bcd4b6f12d01', 'BODYWEIGHT'),
('acc3ca91-2e92-54ce-a942-90dc8a8f4a30', 'a5d5d654-e8ca-581f-a9b6-9f6ece074a4c', 'BODYWEIGHT'),
('01c27de9-0b42-56c3-ae00-98584b58541b', 'ab990b3c-930b-5a68-ace7-c0d20b25a59e', 'BODYWEIGHT'),
('c8a70e14-87b2-5d6b-a57d-a91a35e1158c', '4ee96f98-6707-5dce-aaec-dabf266f8924', 'BODYWEIGHT'),
('da0d7048-cf77-5280-a040-6817c1846afb', '4bce10e9-e24c-5860-a6e5-dff1e84c7293', 'BODYWEIGHT'),
('ce53a28c-e8c8-5c1f-a60c-b0860a902dd0', 'bf7fc3b9-0402-526d-aa5e-8258e9fa8152', 'BODYWEIGHT'),
('b18efd98-37b8-525c-ae97-7ecaba549ce9', '3bf1b4e2-c6ab-5889-a7ef-ed8eda82a497', 'BODYWEIGHT'),
('c81c3b0b-fe2d-577c-ac89-96255abed0db', '9de7bfe9-6f7c-553b-a1e4-8779fb019dbe', 'BODYWEIGHT'),
('d9e6b01a-9525-58c6-a8fb-087e1fd10e1e', '496a8eca-7b6d-5997-adc4-490fcf66ab97', 'BODYWEIGHT'),
('a5ff6d35-4dda-545c-af4c-36448f9bfff9', '9647009a-cc86-5908-a6c3-c6d312bf60ac', 'BODYWEIGHT'),
('420dc065-0c94-513f-a04f-4848c72d8b4a', '05d49008-f90b-5825-ae98-997d0dc4a0d4', 'BARBELL'),
('b882c2e4-7524-5c02-a0d2-6adcbc2b98db', '95f9a210-748a-5b14-ab0b-41284c3ac4fc', 'BARBELL'),
('6baaa118-2de0-5c06-a353-e13c30b9ab70', '95f9a210-748a-5b14-ab0b-41284c3ac4fc', 'BENCH'),
('6bed46bb-b6ff-58ed-aa7f-0135ee26f797', '6e533e1c-208c-5e9f-a4d5-9fd1a376dd7f', 'DUMBBELL'),
('08ad89d0-77c9-5437-a731-c1658aa9e21a', 'a31dd135-6dd7-54d0-a03e-02036a2748d5', 'DUMBBELL'),
('35731927-e907-5235-adab-b91af734f2ef', 'a31dd135-6dd7-54d0-a03e-02036a2748d5', 'BENCH'),
('e45913f7-4bc8-5bfa-ab48-a130219d040d', 'aad4f406-d177-59f8-ab00-ff39b3e23da8', 'DUMBBELL'),
('41114a95-0478-5747-a936-a0c3fa2be40b', 'aad4f406-d177-59f8-ab00-ff39b3e23da8', 'BENCH'),
('d70cdda9-5474-50b4-a270-c7ea8e2fac3c', 'd9cc47fc-9ece-5c22-a0bb-aa99cb1ad118', 'DUMBBELL'),
('fabaf1bf-054c-5358-a947-3dae1a672b08', '3feaa80e-ad34-5c51-a2af-f73ca0c15708', 'DUMBBELL'),
('9806ba10-e07e-558d-ac00-267be83d7020', '3cc438f5-92da-5fdc-a5c2-88af881aba2d', 'DUMBBELL'),
('1e94e011-325d-5575-a289-ef315c983745', '9012dd4e-7fc6-5df6-a5c5-61d4d72d4d0f', 'BARBELL'),
('8a9b0476-77e3-5e73-af3d-f642a3a26e48', '6265d29c-9c1e-5c53-a707-1060c47a3391', 'DUMBBELL'),
('43ea66c4-7529-5b8f-a4bd-acbfd9cb9953', 'e52faae0-6337-5a1c-a785-cd0c3bb01dfa', 'SMITH'),
('138adcbe-7d4a-58e5-a768-7f3e37cc90f4', 'e52faae0-6337-5a1c-a785-cd0c3bb01dfa', 'BENCH'),
('363a4deb-096e-5ab7-a0cd-c07e6666d940', 'a1324894-bdaf-56b2-a8ea-20e0c61930a4', 'MACHINE'),
('332b3a0a-b742-5ebf-aa88-1a4c5541c91e', '7c753d17-8e0e-594d-ac2a-11ff76c46544', 'MACHINE'),
('d955fe0d-9072-506f-a9bb-dcee98c89c99', 'f13d525c-4080-5e29-adf6-101010e6a579', 'CABLE'),
('bce4fb98-dbaa-55a3-a995-baa3e15198b6', '1b00a21c-0743-55ab-a4b4-4162730595e4', 'CABLE'),
('130d02ab-ab75-5c78-a385-f4fa85416891', '8f7d375a-8b9b-508f-a712-b44727da681c', 'BAND'),
('bcabc1f7-66a4-547e-ad8d-1e17a78443f8', '21b218e0-4a99-5689-a5bd-6081065b6528', 'KETTLEBELL'),
('dcd2bf75-83e9-5611-a74e-6e6fccd06a93', '5ecddf19-f01f-5e3e-ab06-c6a68857e976', 'KETTLEBELL'),
('4f759cc1-006d-5d80-abb5-399bd5ecbf83', 'cae91026-2c91-5244-ace0-e71884b658a9', 'KETTLEBELL'),
('60b85719-9542-5ff0-a2b3-89d2490b3ca4', 'e0d4e123-974c-566a-ac6e-0a37f9aa2d84', 'LANDMINE'),
('0aa4eaf2-c6e5-59c2-a311-1fe241666513', '38b9a613-a6c2-527f-a8ba-5e221f0eed57', 'LANDMINE'),
('97c74604-f3be-50a5-aebd-bf25005f4f69', 'd850e165-86d4-5e17-a7df-2ac3916c2759', 'LANDMINE'),
('18a16533-aef5-51d3-ac70-261afc6d18ed', '90dca05f-7c1b-5385-addd-f7c25379ab92', 'DUMBBELL'),
('9d2213ad-fb2c-5cf3-a07d-546739995ef5', 'd7aa6fca-c384-5a40-a268-73778c8e2814', 'DUMBBELL'),
('1826c8f0-25f0-55dc-a159-aad2ba449e5c', '9e2aaa85-d464-5f54-aed1-5410d1312fdc', 'DUMBBELL'),
('efe37c31-d74a-542c-ab87-6d187a441c72', '9e2aaa85-d464-5f54-aed1-5410d1312fdc', 'BENCH'),
('48251bf4-ce9a-5949-abf3-106767705b3a', '2dd5d3e9-c535-5aad-aa33-e2d3f26a281c', 'DUMBBELL'),
('5b040777-087c-5004-ab1e-b82b8159631a', 'b58574f7-3aab-5388-aeaa-4322ac1a0426', 'DUMBBELL'),
('e1fd4102-5b53-5bf8-a1c9-fd1adc63e553', 'b58574f7-3aab-5388-aeaa-4322ac1a0426', 'BENCH'),
('d9168c2e-c5d9-5bc5-a0fa-a3f7f2c28346', '311239a1-2de6-5a2a-a511-adb90b742e69', 'DUMBBELL'),
('cf1742fd-fc63-5a0d-a61f-fb72af2a7346', '1a1a3206-4210-5ca2-a7a4-08fac4ce6b57', 'CABLE'),
('1778e48b-23c8-5977-ac3c-7bd37aa265db', '1f5e2e40-4497-55b5-a45b-0136e5f518cb', 'CABLE'),
('d69d85b4-4302-5cfb-ac9b-7198fa045e2e', '8fd2688a-9fc2-5c68-a008-4f57616715cc', 'CABLE'),
('eacb0031-a162-5402-ac44-071a2caa7d98', '8fd2688a-9fc2-5c68-a008-4f57616715cc', 'BENCH'),
('4aaf0141-f25d-502a-a949-c5022a220e0c', '941d77dc-f3b3-55df-ae49-bd84e4623184', 'MACHINE'),
('aa1ede0b-f4f2-553f-a78d-58d7ba90641a', 'd21783ea-33a8-541a-a318-05afdd57fa4e', 'BAND'),
('1d76490d-ad96-5c4c-a0d9-a669d87de6b3', '1452ec8d-7ee7-594f-a600-7581d8aa57a6', 'DUMBBELL'),
('6376219a-88dd-5fc9-acee-a84dd3a55216', '13d2cd52-3bab-5718-a681-1db065271f0f', 'DUMBBELL'),
('43df0f6c-a566-5d67-a489-2f114f8c319d', 'db710d4e-b542-5d4b-a9ec-8f49b9310091', 'BARBELL'),
('b1059e58-4f47-5ce7-a75d-f713bceb9e6b', '474b1ce4-8f76-522f-a713-4ede0752e85b', 'PLATE'),
('98d1c726-bdb7-5814-af41-184d454f8f72', 'a832d8f5-ce3e-5c6c-a77e-464b12ba2b91', 'CABLE'),
('846249e1-840f-5ca7-a33c-459f76e21e6e', '6d8c8dd3-6657-533b-aa46-e7a814db6f11', 'CABLE'),
('1b09f74e-284f-5386-aed2-322c4147450c', 'c55f2a51-214f-5d79-ab35-da6e8244476b', 'CABLE'),
('cccc9929-1cf5-5a86-a33e-c2c51d49c5f0', 'a3fecc4d-d5de-5dfd-a7b5-347769fd7803', 'BAND'),
('c6521575-d198-562f-ad18-267e243e9cbd', 'db280e65-a071-5b39-a89e-30f6f4181b73', 'DUMBBELL'),
('5edc3b00-35a9-5d8c-a953-ba54ab5fd1a0', '4a6acb78-d043-5996-a01c-cf2bd3098dc8', 'DUMBBELL'),
('edf9d341-a4b5-5ca1-a462-422fcc87cbf5', '4a6acb78-d043-5996-a01c-cf2bd3098dc8', 'BENCH'),
('20a1639a-6a19-561a-a709-ddee594e2715', '2d947f13-a088-5461-a5a4-c30a51066e35', 'CABLE'),
('4c18bbdf-237f-5c8e-a552-a2f37e1dbcbc', '6f6dee5b-eaef-5e2e-aa65-da4e94f6da69', 'DUMBBELL'),
('d03c6e88-2a8e-552c-a799-d955c8331b2f', '4794fe6a-777c-5d5f-ac18-b1bfc1ec4eb7', 'DUMBBELL'),
('cb4758b0-3c65-51fe-a2ad-e349e6dcd6fe', '4794fe6a-777c-5d5f-ac18-b1bfc1ec4eb7', 'BENCH'),
('7534d112-d7f4-5f90-acb3-9963784f43ca', '33ad50b9-9bfb-5235-aa8d-86cbb73641fd', 'DUMBBELL'),
('6e9821de-04e0-5be9-a4ea-c2323e33b2b6', '33ad50b9-9bfb-5235-aa8d-86cbb73641fd', 'BENCH'),
('145b6593-0bc1-58bc-a339-76e9c4eddfc9', 'a177e7f6-da28-5c46-a99c-40e254c5c043', 'DUMBBELL'),
('f3f6b8cd-3447-50d2-a19f-1e7b1bd74a09', '0a60c8d1-1227-5751-a307-8af68aef61f7', 'MACHINE'),
('623510fe-8c8a-55f4-ab86-6fbe7f378d14', 'bcb70bfc-4d11-5ff6-adbe-988513735df4', 'CABLE'),
('0096f881-9aa2-548b-a7a8-6b7365c9ed85', 'a5884291-0634-5564-a755-bf578f1a4681', 'CABLE'),
('7338c566-9124-5d98-a459-5304fc6d0b10', 'b1df2ae3-02a1-52e5-a522-cafee7045be0', 'BAND'),
('835f88c3-ec84-55b9-ac35-712f23307aed', 'ab4bb45d-2435-5182-a341-23a0dcf13247', 'SUSPENSION'),
('1b7edd6b-70bb-5509-a520-78a4c08e2003', '8d6ba5da-90a9-5709-a7b7-03157130a806', 'BODYWEIGHT'),
('28d1c061-0552-5bfb-af90-e7ab23ed7e9e', '8d6ba5da-90a9-5709-a7b7-03157130a806', 'BENCH'),
('617ae025-acbb-5094-a1c7-47499128e70e', 'd1777725-9021-55f7-a235-7d1b5d072a91', 'BARBELL'),
('4dfaf806-65b0-56f6-a644-2ff4477edb55', '535e19d3-24b5-575d-a365-6f706bd0c1f8', 'BARBELL'),
('8a03d893-f72b-5292-a124-7996b1ad5f0a', 'd653eb6d-ea10-5b69-a832-c4d2f46aae88', 'DUMBBELL'),
('9363de66-f792-5cca-a640-b50a6766a1cc', '35942ab8-e40c-589f-ad51-6402e0539e53', 'SMITH'),
('e5a7c577-f68f-59e2-af57-6a86e523a390', '77af7225-eaba-5738-ac94-478ccd6b6053', 'CABLE'),
('87aba911-39c6-584e-a4de-9c787346d3e5', '87bcd7f6-805b-5b57-ae5d-8fb6b7f10f24', 'KETTLEBELL'),
('4d7c4b09-ea53-5681-ac92-6aa67a92ccf7', '02897161-f198-5351-aac7-724fd448bd15', 'BARBELL'),
('09c87da9-a07d-5b27-a59c-84ddea36d246', '958500fb-83fa-5d44-ada4-75f9a2277f68', 'BARBELL'),
('defce9aa-7131-5f28-a890-93fdeaad4c16', 'b112ac02-a8ac-52bd-a6d9-15c2206ab3bf', 'BARBELL'),
('bb23ff6b-a992-5e70-aeb7-c759da94826c', 'a724a341-97ab-5e0c-a563-e64305665875', 'BARBELL'),
('53ca43de-5224-5991-a1ad-d688e3169206', 'a724a341-97ab-5e0c-a563-e64305665875', 'BENCH'),
('714b3a4c-5520-5320-ad87-d2022f6e5973', '6980baab-fbe3-5513-a9c1-32da92ad73ad', 'DUMBBELL'),
('4f346714-4883-5ae7-ab1d-ef97797adb3d', '240165a9-1965-5b78-a48a-e9f0817ee4a9', 'DUMBBELL'),
('d53c2a9f-ea88-51cb-ac3f-83dafd4c5374', '240165a9-1965-5b78-a48a-e9f0817ee4a9', 'BENCH'),
('8142490b-edc8-5e0e-aee5-6cddf0aa63fa', '45023628-297f-58a2-a64c-17d240f0c3f1', 'DUMBBELL'),
('46c983c3-ef57-5703-a239-d3d3aa5350f6', '45023628-297f-58a2-a64c-17d240f0c3f1', 'BENCH'),
('0f396b67-9948-5558-aecb-c712df699845', '5f33ab1b-cbe8-5db8-a177-64d8ee19b35d', 'DUMBBELL'),
('d98dd581-8d4e-5beb-abc6-2cebc9598684', '5f33ab1b-cbe8-5db8-a177-64d8ee19b35d', 'BENCH'),
('4718648f-aa6b-537d-ae70-0cf70f56ca14', 'a9172a2d-79c4-5284-acc5-01b29956280e', 'DUMBBELL'),
('f3c3365b-5bb5-5596-abd5-72dbc01cc4d3', 'a8378fc4-00f0-5e7c-a56f-f1365b40135f', 'DUMBBELL'),
('e98b107f-f49d-5d79-ac37-f895b8e8d311', '39a61edb-2df8-5d7a-a11c-e69085e9f46c', 'DUMBBELL'),
('279d7214-9237-590c-a2eb-b3dc73d020f2', '39a61edb-2df8-5d7a-a11c-e69085e9f46c', 'BENCH'),
('f07ea429-5d38-5f23-a080-83ecaff1678a', '4a6ccc33-a12c-52a3-aa12-2c362bfe850b', 'LANDMINE'),
('747b5c2c-7e51-5a37-abb1-f35f5e4ee168', '2af50ee0-0b5f-5784-a52f-0742a5f5a4c9', 'MACHINE'),
('e0cf377a-7b33-5719-a3ba-8d7fc8c81c8c', 'b524f4a8-bf8f-5cc3-a719-74a3eb722dfd', 'LANDMINE'),
('184f5a0e-c535-595c-ac81-adcf329270fa', 'baa363c7-072b-5b5e-ad80-c79029e8425d', 'LANDMINE'),
('a8d3aa86-df34-5dfd-a7d7-328f7a3dfcac', '206bf972-c9b8-5d98-a74c-09c859cc72e8', 'CABLE'),
('e66b2cec-fd3d-5418-a3e5-edab90c182ad', '5afc641d-e215-521f-ab92-c987bafdd50c', 'CABLE'),
('653866c6-aba3-5637-a149-4133ecefa4b9', '142936fe-857e-5714-ac34-422fa363ff61', 'CABLE'),
('0c377a56-535e-59f7-ac70-d9d4dd11b845', 'c9efb7e8-f2be-5fab-ade7-001d8aad72c7', 'CABLE'),
('e1c010f1-92b0-5d59-a56b-c1376ad1decd', '5e4086aa-ef74-585e-aabf-0a2b22b467ee', 'CABLE'),
('217fb8ec-1549-5791-aa46-3da360be7326', '7a080d99-aaad-585d-a7b6-324fc4556cca', 'CABLE'),
('a5ba9839-5f92-5395-a075-391889c25635', 'da5bc7dc-6d6a-5ecd-a020-a15f7a7a2b2a', 'CABLE'),
('f9805505-b876-5ac3-a8ac-1908bad6e9e0', '9eb112fa-3eb9-5971-a800-ad3dbd4b8f4e', 'CABLE'),
('9f3fde96-b6f1-53c4-abe6-e5d3e58f137b', '9dc92722-5176-5bee-aad0-98a88838af63', 'CABLE'),
('920bf898-2364-5fe0-ab05-b9d032b68afb', '9dc92722-5176-5bee-aad0-98a88838af63', 'BENCH'),
('75f5bfb3-ae58-5578-af9a-0f0dd5678dbf', '557f27b2-52e7-5524-a469-6e5f7c2ecc97', 'MACHINE'),
('5954ee77-46f6-567c-ad14-f0c8dd7231d7', 'e870a03b-ba95-5f8f-af14-bb4f90157d9f', 'MACHINE'),
('b961f26d-49d1-5a5b-ae5f-2072080d064e', '5edcf6c8-0c9e-5593-af14-4f454379f5bd', 'MACHINE'),
('7ac2f7cb-356c-59d7-a61b-f5d7e05299a4', '26eaafe1-d582-580c-a033-db554443df22', 'MACHINE'),
('1e3350d3-d60a-5513-aacf-de4fef710363', 'cfe1d8c5-1ccd-5b81-ad2a-25e5e21b455b', 'SMITH'),
('112b36c5-9cc5-5f8a-a72e-2ea9cb500b63', '3f9d913c-9ca2-5aa5-a4bf-f5108b28e59b', 'SMITH'),
('00e34306-841b-5aea-ae39-53d6225197fa', 'babc6c1d-0536-51d8-a02a-25b5d8ab19c6', 'BAND'),
('ddb44672-f44f-54d2-a899-4df511d8ce80', '3c9a38d8-65c9-57ab-a192-a77a2a7ed4b1', 'BAND'),
('245fbb5b-e2be-5217-ae94-7b26199ebd93', '4101be54-c8d5-5d8a-a99b-b9586dddfd6b', 'KETTLEBELL'),
('4c30232a-ed52-5df9-ab08-ae61bb943459', '4a344195-9c57-5c81-a15e-4392cfe35f2a', 'KETTLEBELL'),
('50155ff1-7fbe-5928-ae45-f1eaf2d7382e', '7e9d60d3-2a47-5eb2-a8d7-9b55d3290c61', 'CABLE'),
('29473f36-7208-52d9-ac60-12f1854b6b74', '389b4fbf-528b-57cc-a6ba-4e2cdc3e83ae', 'CABLE'),
('02d4af59-7f6c-5fea-a286-edb6d9bdf064', '1c1c47d1-4640-5f91-a4d6-dad39783dba4', 'CABLE'),
('3ee8102b-b07f-5466-aaa6-df0a08092f72', 'd5561ab6-ad58-5880-acdc-ac26d9638a88', 'CABLE'),
('8d374027-073a-58d4-a091-f4fef8b34654', '78a9d0ad-03a2-5137-aae2-b1821cb557b7', 'CABLE'),
('bfd48525-a155-56df-a6b3-015f6a9428c2', '0abd463f-71a6-5187-ab26-dbe8ac36fb7c', 'CABLE'),
('6bd5d2f3-d8c4-52bd-adfd-d21bfd0ee95b', '29ed0f7d-a1d8-5ff9-a3bf-f118ff2aaacd', 'CABLE'),
('b81675af-de40-58b2-a1da-c3611b4ffe5a', '0101581e-4e5a-515d-a6a3-e885704b36e1', 'CABLE'),
('ecddad59-a2a0-5f28-a95f-0fc364bb1856', 'a97f5b17-be34-5449-a9df-9a3f15f450b3', 'MACHINE'),
('00853ac6-0c84-5f38-a219-c410cb7f22bc', 'c660b6ad-6dde-55d5-adb6-b855591dbcb3', 'MACHINE'),
('d9bffdc2-6b04-55c0-a655-968d9f5df71a', '324b112e-1403-5aef-a031-d6919a5380be', 'MACHINE'),
('681c0b71-1438-5fe1-a2ab-abff72a544d1', '885f3454-0c2f-5d08-a392-e4a7a712e701', 'BAND'),
('5270a70e-5f83-5f0f-a41c-3c87b9cf6731', 'bf87005d-1e44-5690-a310-0bbee292b36e', 'BAND'),
('5b84c493-5c10-5d3b-aedf-d95ae3dedd11', '37b4cceb-8d7f-5354-a4af-b46a598ccc2c', 'CABLE'),
('16f39c7d-ca01-58a0-abe0-8313dfa357ef', '37b4cceb-8d7f-5354-a4af-b46a598ccc2c', 'BENCH'),
('97f7e86b-9a40-5069-a039-7dde96adeebf', '5c9be836-6d0e-5035-a2b2-4fdd1e0f7572', 'PULL_UP_BAR'),
('c60ba778-4853-5723-a9fc-49b5a5ce6b35', '1b3252fe-472e-5983-a278-80540145c76c', 'PULL_UP_BAR'),
('29d81f48-d933-5bd5-ae76-73ec334285fa', '218f973b-f25b-5c2e-a016-4d571a8f5176', 'PULL_UP_BAR'),
('fc0f66bf-4e54-5aad-a85f-b17ec8c2cbef', '2b5f3f48-783f-5b0e-a646-364f6ba8e480', 'PULL_UP_BAR'),
('b2df2dcf-85dd-506d-a426-84579831b88c', 'e19f9c83-dbab-521a-ac47-698c4dc517bc', 'RINGS'),
('81a964af-648e-536c-a7e8-283ef897f411', '48cc21b8-2b3f-59b5-a3bd-9ac88d0acc8c', 'BAND'),
('f9304ead-abe4-5de5-ac5b-1ae663a0f393', '48cc21b8-2b3f-59b5-a3bd-9ac88d0acc8c', 'PULL_UP_BAR'),
('15dbe70d-1706-5203-af37-b91d7979a780', 'b1e628c9-9d1d-5dbd-af92-cfab05a758a9', 'MACHINE'),
('0c95def4-ab2b-5a3d-aa91-614847d219f9', 'dd6183fd-2f11-5d3c-a283-1902c41f3a62', 'PULL_UP_BAR'),
('4560aad1-a715-5d66-af13-1427d7a66d4c', 'dd6183fd-2f11-5d3c-a283-1902c41f3a62', 'PLATE'),
('ad838133-f55c-51e9-adec-ade32669318b', '3f7e2760-2190-56b6-a8ce-76af46809c67', 'PULL_UP_BAR'),
('d07a0610-d4f3-5c5d-ad00-d7a476bb3a67', '3f7e2760-2190-56b6-a8ce-76af46809c67', 'PLATE'),
('44a54715-a9e6-5b0d-aff4-79a723700ebd', '20e0f104-7392-5942-a15d-0447751cbdaa', 'PULL_UP_BAR'),
('3201d031-8e9c-58ad-a50e-9754d285f552', '3c102078-1652-50f9-af58-df4d07ed86d3', 'PULL_UP_BAR'),
('469a342b-f356-5645-a5a2-b924d4638280', '21844a3c-5d28-5368-ac36-389f42f00d42', 'PULL_UP_BAR'),
('952d8fa1-4016-5bc5-ad3b-0e2649a374d8', '8ede0f62-2593-5ee4-a6b5-5391f93b370b', 'PULL_UP_BAR'),
('bbbdf3f2-b4f8-5ccf-aa10-1f4c16d3d04a', '0ef1c4b5-0957-5396-a42c-cefe3cfa52b2', 'PULL_UP_BAR'),
('7db52100-0afa-5e92-ab4d-1c584261dae9', '393ace11-630f-5d9c-aa90-9b9ac060ef10', 'PULL_UP_BAR'),
('58cbdd10-67c9-5186-a763-b011cf638316', '393ace11-630f-5d9c-aa90-9b9ac060ef10', 'ROPE'),
('b9e726f4-98de-5ec7-a175-87dcbdb46b30', 'b0535341-9b3b-5488-ab95-19db599f93c7', 'BODYWEIGHT'),
('e91576cf-2d47-59c2-ab34-777c3c034421', 'b0535341-9b3b-5488-ab95-19db599f93c7', 'PULL_UP_BAR'),
('a5e114dd-53b4-5b57-a55a-f0b7e3d0ff87', '53311f84-0791-573f-a17a-225a280fdd53', 'BODYWEIGHT'),
('6b7b23be-dd15-530c-a42d-ed56aac326dd', '53311f84-0791-573f-a17a-225a280fdd53', 'PULL_UP_BAR'),
('e4da91f7-37a8-52c5-a7b7-d1d58da96107', 'e17af334-8117-531d-a14f-c2f965930e59', 'PULL_UP_BAR'),
('baa82dc4-6597-5f7a-af97-16caa702ffda', 'e17af334-8117-531d-a14f-c2f965930e59', 'BENCH'),
('b170b7ef-ced5-55fc-ac9b-dc52aa318a21', 'eca22aaa-3ede-5c09-a893-a59e14c00066', 'RINGS'),
('5e2ca41e-3617-53c2-a876-c41459d995fc', '6da732f7-562b-5df0-a16a-afbef60b24e1', 'SUSPENSION'),
('85b23fbc-4c1e-5569-a9b3-54b2911c62e9', 'be50a123-e636-5621-a5da-9bab691a5b94', 'SUSPENSION'),
('6dc1b44a-de2a-5d7f-aae3-87426596168e', '216c3a61-6f5f-5bb0-afc1-27467334eff0', 'PULL_UP_BAR'),
('f59f9c8b-56bf-56c2-a99f-8d1d20016301', '216c3a61-6f5f-5bb0-afc1-27467334eff0', 'ROPE'),
('21ccae90-11f6-5635-a54c-486e8488abb3', 'f01039ff-10aa-5bde-a583-1b2ee511777b', 'DUMBBELL'),
('186574a8-e6ab-5f8a-a7ee-e2b6be4356cf', 'f01039ff-10aa-5bde-a583-1b2ee511777b', 'BENCH'),
('a492e13e-9946-5211-a731-e88e62fa47b8', '9be34fdc-dc2d-5fb6-a68c-890a15e59b1d', 'DUMBBELL'),
('668c28ac-1dca-5a3b-a4b7-930791cbe630', '9be34fdc-dc2d-5fb6-a68c-890a15e59b1d', 'BENCH'),
('ad0ca1b3-930d-5768-a43a-2a75ad067064', '84d74d19-6e17-583e-abe2-53e1f0d1a83d', 'BARBELL'),
('56998f56-3749-5bf9-a03b-57800a15cc0a', '84d74d19-6e17-583e-abe2-53e1f0d1a83d', 'BENCH'),
('3b20ece7-a9eb-5642-a79a-03ed5b5b62b9', '3b12f6d0-a91b-5bf7-abdc-0daee73c2fd8', 'CABLE'),
('5bb7d39f-9d0f-54b4-aa37-f68c26b3262c', 'c6a3c2a9-ed2b-5528-a631-23d2fb8a7475', 'CABLE'),
('480041b8-02a8-5663-aad1-3faf09804727', '31aeb7dc-6c75-5112-a02a-095f2044e0a7', 'CABLE'),
('f821335b-e185-53f3-af09-806ae9846863', 'a1ad2372-f0f2-528b-ad41-c67bb36314a1', 'MACHINE'),
('0d7dfded-d8c7-51c4-a8b3-2e01105ba09b', 'd2fea5e1-3596-5def-a072-5036eccd8ea4', 'BAND'),
('3bc11b3e-2c6b-5670-a561-9a60273c07f4', 'b8ae50f6-9aef-5f5b-a452-a51528299fcf', 'CABLE'),
('0c5c86f5-f64e-5937-a008-18d121c8d4f8', 'a0ec8df3-bdcc-59f1-a489-ddd39f5a9f55', 'CABLE'),
('fa30d866-b257-551d-afe1-a2233fc99514', 'a0ec8df3-bdcc-59f1-a489-ddd39f5a9f55', 'BENCH'),
('4c0e8761-6d84-59f0-ab4d-9e8eed2cb33d', 'a792c425-9ff0-516e-ad53-bf1fb7093227', 'CABLE'),
('05708223-7bc8-5e2a-a808-8af3dd31063c', '9f7fe597-acff-574a-aa16-88f3b92b7127', 'BAND'),
('210df3ad-007a-5173-a911-0fc9c8d1e60f', '30ac8bb7-f498-5e6a-affe-c4b951712b56', 'SUSPENSION'),
('0031dfcf-93a8-597a-a507-08a51481d98c', '5cd66774-420d-5632-a877-8cb80d608a17', 'DUMBBELL'),
('8d8f8273-417f-526a-a121-c4d1dd66d088', '26863384-7f4d-57e2-a836-baa14897c1b8', 'BARBELL'),
('99ad0cdd-f047-53c8-a370-d02437a1ddef', 'bbde027f-baf6-5dc1-ad49-727c48c04ebd', 'SMITH'),
('cd4c2d6f-8c8e-515d-a215-de4a00a3833d', '19179123-b498-5e29-a4c5-92ff18b29366', 'TRAP_BAR'),
('d9cb9f59-7d4e-5738-ab5f-0a4527c7b6c1', '35dd3fe4-ba0c-5aca-a696-cf8dc3bf905e', 'MACHINE'),
('ac99141d-e911-5a8e-a3fb-f1bcfe5f6759', '6992ffa1-0afc-5e51-a145-8e88693c9580', 'CABLE'),
('0e165cd8-0bc6-5467-a56c-e645dc7613e8', 'e402ee17-9c59-544a-a92a-38508c81a864', 'DUMBBELL'),
('f27a1b08-2c85-5eb9-adbc-1c2274603ece', 'e402ee17-9c59-544a-a92a-38508c81a864', 'BENCH'),
('30cb6758-b915-5132-af38-048be2f28fbf', '87cc4a3f-4f6c-542c-ad7a-2deddc4376bf', 'CABLE'),
('894348bf-483a-5e9f-a069-d3e894f5f1e2', 'af21b056-e13a-5e08-a477-7af552d5a02f', 'BARBELL'),
('c25d769f-a537-5509-a42b-bfddf026e8dd', 'cd09f1e4-4b48-515b-a9b8-01b61763cf6f', 'BARBELL'),
('fcb54fc2-b921-53fa-a9f0-529bcaec763e', '0c247bb7-0b62-5f0a-a2f6-ad69d113688b', 'DUMBBELL'),
('491806a8-8899-55a1-a62f-a315506a6b78', '39e8ab3a-2e26-5ea6-a8fe-4012f1e8a5a0', 'DUMBBELL'),
('6cebc197-51d5-5881-a30d-6342d6d05ae0', '39e8ab3a-2e26-5ea6-a8fe-4012f1e8a5a0', 'BENCH'),
('66a39d04-4a53-56d5-ab46-05a0d3fd845b', '8da21e82-a754-5873-a955-c57360bf9af8', 'DUMBBELL'),
('b4aef4e3-aaff-520a-a35c-1d19767a3ec9', '5a00d476-a574-599d-a680-4b1b27756802', 'DUMBBELL'),
('56fadb91-6ce4-5d6c-aa2b-c7c14912e135', '5a00d476-a574-599d-a680-4b1b27756802', 'BENCH'),
('241d2ee9-e049-5a14-aea6-563839ee60ad', 'ab244a7b-f87e-5d84-a7c7-fd040f291213', 'DUMBBELL'),
('f8db0e2b-1481-5382-af50-fa343a1218ca', 'ab244a7b-f87e-5d84-a7c7-fd040f291213', 'BENCH'),
('e6bc797b-6d1e-541d-a73e-b1deeafe2dd8', 'f727898e-24d3-5785-a152-52a083442854', 'DUMBBELL'),
('0901cce2-c473-5fd8-a1e4-c8077e62d212', 'c247b437-be3e-5d4a-a5a1-4c193439044c', 'BARBELL'),
('06481956-e4e7-5b55-a5e9-9162d8f29703', '1e2031e1-7961-5197-a2ed-12497ff7cb11', 'DUMBBELL'),
('f2d47f3b-4819-5ee2-ad1d-8fc3d7be692c', '1e2031e1-7961-5197-a2ed-12497ff7cb11', 'BENCH'),
('e3caa509-b136-5392-a1ef-2c875f9bff32', 'ad06e7be-591e-5f8e-aaea-72d475b10c8e', 'BARBELL'),
('21ea48ad-179e-592d-ae73-58e1a9196bf7', 'ad06e7be-591e-5f8e-aaea-72d475b10c8e', 'BENCH'),
('494d78b3-de47-5389-a113-dfbd1b7d5c16', 'f374c9ae-6973-5f87-a257-dd5111a5e71b', 'BARBELL'),
('7b11d620-8b94-5dcb-aea8-3c4691d9cf17', 'f374c9ae-6973-5f87-a257-dd5111a5e71b', 'BENCH'),
('79288288-ec01-5ea4-a059-7d1ac68062df', 'e6c23e4e-418a-5d66-ac7d-4c69f83e0491', 'DUMBBELL'),
('4b8b9849-0d2d-594d-a3fb-e8ce01a6a47f', 'e6c23e4e-418a-5d66-ac7d-4c69f83e0491', 'BENCH'),
('2801fb23-7550-505e-afdc-50a992f7bff5', 'b6c0e832-d521-55d8-ad67-39fef226946f', 'DUMBBELL'),
('0a3ad593-119c-5612-ab0d-ce0e697abf2b', 'b6c0e832-d521-55d8-ad67-39fef226946f', 'BENCH'),
('cdf934d6-e92a-5978-ae57-3f04a3b1ecb2', 'e48dfe37-983b-50e2-a37a-3d6e4555356a', 'MACHINE'),
('c277221a-fadc-53f0-a291-2dfd46a56e64', 'ee497ed5-56d8-52f0-a478-85f84fe9f142', 'CABLE'),
('44d416d3-0cff-5d65-adfe-365eab3bfcf6', 'd3083889-981e-5fa3-acd9-9b9afdfb8ede', 'CABLE'),
('4d6d3e92-1666-5a8f-aaf8-6cc9f32381fa', 'fe1a3cb6-b5c6-53ba-a3aa-ec97e98122f9', 'CABLE'),
('0a3851fd-c91b-5e42-ad6e-60e9890f2920', 'd5e19d9e-dfed-5e82-ab55-e11455dd4fd0', 'CABLE'),
('531abb13-c81a-5b56-a207-4d45aaeb533d', 'a92b81a0-437b-5545-a2de-3dc8a47ba759', 'CABLE'),
('af93c812-d061-56a5-a416-620fbff1b960', '44801993-6a89-59aa-a957-5d163e4f8114', 'CABLE'),
('ba5b97d7-0ec9-5bfb-ad36-24fd66f22c74', '2cab5f1c-70ca-555e-a5c9-d604aa16750b', 'CABLE'),
('164429d2-458d-5d12-ace3-c5153f561b70', '2cab5f1c-70ca-555e-a5c9-d604aa16750b', 'BENCH'),
('8cd55c70-1540-54ea-a9b8-2b88698959df', '38041d61-62e9-5549-ac89-79bb02ae6632', 'CABLE'),
('aa0e956e-9492-5ffb-a243-f3a80eaa099c', '38041d61-62e9-5549-ac89-79bb02ae6632', 'BENCH'),
('55fb2674-1ba6-5566-a74f-cdda4f03bfdb', 'cab4e275-6c3f-50c6-abe0-39a66c75437d', 'BAND'),
('7d07dc1b-3184-56af-aab6-da22d0e5e805', '2e71c96d-6931-5daf-a214-076ba6370be1', 'KETTLEBELL'),
('4f7aa2e2-02f0-5b81-a2c4-992fb7afe70a', 'ad4b1c05-a5b0-5641-a848-9a48532086ad', 'KETTLEBELL'),
('5f80e4c3-ac6b-5235-a0fc-204cdafe1804', 'a271e9d7-168e-5497-aaa0-f9611a04d809', 'DUMBBELL'),
('0c22c0aa-f227-516b-aa44-d11e8e6d29a1', 'be1509b2-00c8-54af-a010-fcf69c17aec9', 'DUMBBELL'),
('03309935-aa61-5da4-a81e-d6e686bb81e8', 'e5a53e6b-ac73-5aac-abea-d2e4d4ae9141', 'DUMBBELL'),
('5277d7b8-137e-5ec7-a266-394ca71c5566', 'c5649d9e-32b4-567a-a8b5-0b117dfb125c', 'DUMBBELL'),
('5b4ad5c1-e4af-57be-a031-38e91569823a', 'b95a46a2-cc2e-587b-acc8-c873f17108bd', 'DUMBBELL'),
('ac52e59d-8325-5696-ac3c-d04e4608fe28', 'b95a46a2-cc2e-587b-acc8-c873f17108bd', 'BENCH'),
('28664e63-1b0c-5b22-a0ec-894ae1cdfc6b', '2e0d0ba7-1125-5627-a938-e6ee9136d4d4', 'DUMBBELL'),
('6250be2e-17a5-54fa-a04e-ef64331ed0d8', '2e0d0ba7-1125-5627-a938-e6ee9136d4d4', 'BENCH'),
('227ccedf-fd3f-5f09-a95c-0722a89234a6', '7d578cad-d610-56a3-ab3a-7af2985c03a2', 'CABLE'),
('b58f999f-8813-5af7-aee1-a4944c6a1455', '6d4811ee-836e-559b-a8c1-d710c9342d29', 'BAND'),
('77f605b7-45c5-500c-ac71-a8e735501211', 'd6b511fd-80aa-5317-a9f8-12fd2bf20b43', 'BARBELL'),
('1831a245-ce34-568b-aa9f-e1a7de1ff165', '02deb710-9712-5627-aa03-ee328611d239', 'BARBELL'),
('97735a8f-5cec-5908-a1c9-d7a53f98a0cb', '164ddc38-5418-591d-aaed-aad408b707f3', 'DUMBBELL'),
('0641f6df-14dd-5e2a-a42c-03cf4f77bd82', 'c5be6736-5902-537d-a6ee-16d6c1266a19', 'CABLE'),
('d0506792-4bea-5baa-accc-185089037df8', '6ab0f9ed-bb75-546a-a32d-52c13ad5433b', 'BARBELL'),
('49cedc6b-71ae-58f5-a67e-872190cb9426', '6ab0f9ed-bb75-546a-a32d-52c13ad5433b', 'BENCH'),
('052c6d3f-f85c-5a61-a43a-82191970890c', '7d79e325-f301-5a8b-ad60-3b15d63916ab', 'DUMBBELL'),
('3243cce4-b7fa-50ab-a196-8fdf5ae3ce39', '7d79e325-f301-5a8b-ad60-3b15d63916ab', 'BENCH'),
('dfef6d8b-6567-50bb-a37b-0a9ba7451847', 'a33f4dec-3158-5e30-aafc-6301836bfcd3', 'DUMBBELL'),
('d9416533-61fc-5722-a50d-baabb5e15dd4', '56f4817d-9728-5e23-a117-cf70d28e2256', 'DUMBBELL'),
('c2b0cd79-8818-59b2-a92e-ab0a94dfbbcf', 'a38b1811-6188-572f-aabd-c378709573f0', 'DUMBBELL'),
('fd67643a-5b68-5aa7-a46f-dbf0102dc704', 'a38b1811-6188-572f-aabd-c378709573f0', 'BENCH'),
('35d70867-ff00-5ddb-a809-234177a3dd58', 'cb634316-9357-5f50-a177-0052c2c3cbbf', 'BARBELL'),
('b7bd4409-8fc1-5425-af13-1ce4e93bfbe6', 'cb634316-9357-5f50-a177-0052c2c3cbbf', 'BENCH'),
('1afe322d-141e-50d2-a370-2badf6efc8a2', '21d0bad4-2cb7-5855-a951-4d60f31814bc', 'BARBELL'),
('0d95c717-5148-533c-a589-a74f328e1a91', '21d0bad4-2cb7-5855-a951-4d60f31814bc', 'BENCH'),
('22747c57-447d-5ce1-a92e-786a645495f6', 'ac140ab2-35e8-5a78-aa39-fc88a5072f37', 'BARBELL'),
('7c77bc6d-29c7-5e7c-a1d6-77b412781ce6', 'ac140ab2-35e8-5a78-aa39-fc88a5072f37', 'BENCH'),
('64786b5d-6bb2-547b-a395-ed729cea2a39', 'a6777965-ebc9-5dcc-a4ab-995a1d78907e', 'CABLE'),
('588197bb-91c3-51fe-a127-531326e5dba8', 'a6777965-ebc9-5dcc-a4ab-995a1d78907e', 'BENCH'),
('50744656-6da0-5eaf-a2b1-5396c7641168', 'fc35370b-457b-5886-a94a-778bd03615b7', 'CABLE'),
('c28e27bf-29fc-5990-a87e-7dc8f78f965b', 'fbdaa090-f52b-57d0-a49d-9681d6edc404', 'CABLE'),
('340ece3f-59d5-508f-a9a1-079273e7deb7', 'e7e3d643-5efb-5468-ac36-78b0bf2f3e57', 'CABLE'),
('5d9e712a-e4bd-5aae-aac4-b95e0bdfd292', '962ff0bc-79dd-5965-aeed-99b3edfc82aa', 'MACHINE'),
('9b84ffb5-d2e6-5d7e-abe5-c0381820ddf0', '6b442b59-6753-53dc-ad45-5a2a9f389425', 'BAND'),
('5731a1b4-8cd1-5ce2-ac77-bccc2abaa952', '1d5741a1-f0b3-5e40-acc3-d6797e4854f1', 'DUMBBELL'),
('17abdb9e-de90-50c1-ae3b-179a660f64dd', 'da6a78a5-2978-503a-af49-adbe62e1d48d', 'DUMBBELL'),
('93b64e2f-542d-5c70-a534-f4b496d9eb52', 'da6a78a5-2978-503a-af49-adbe62e1d48d', 'BENCH'),
('e3af9115-daa9-5a69-ae45-63a825205afa', '13450695-6918-52c1-a83a-30295cc0fe9f', 'CABLE'),
('f8b6d389-f759-5bb7-a858-8ccb54ebf86c', '88e2288c-2503-5dee-ae51-178f3fc559bc', 'CABLE'),
('b1c17255-75a5-50aa-a96f-391267c95041', '1bb48598-0901-5e22-a255-3d1b55f0c082', 'CABLE'),
('7548513e-8b82-5e90-a8af-c2a58fe61952', '41a86959-6268-57b4-ac3a-b01ed9074c51', 'CABLE'),
('fd87a9ad-6727-569d-ad62-417b1cd976a7', 'f33804fd-dad1-53ff-a3c5-01cbf2786e25', 'CABLE'),
('832d9ca5-68e6-57fb-a215-d04f6f9a7d9c', '3a5c800e-732c-5307-a1e7-cb14c376706e', 'CABLE'),
('b51bfc26-a9ed-5abf-a335-2c1b7fe01b23', 'e4a89ae1-d61f-5a31-a948-bd0b984daf5b', 'BAND'),
('b499e6a2-2133-5bc4-ad2f-08db71f677ee', '07a814f9-8d50-5718-a80b-cab604f023c4', 'DUMBBELL'),
('d1fe5d73-2a75-5d09-a871-82fecac162b9', '82705d6d-ab07-55ea-abc4-f5e81599379c', 'DUMBBELL'),
('71b381de-c3a0-5212-ada9-c81663905159', '6d33c06b-9ffe-5566-a728-8170c663540d', 'DUMBBELL'),
('d72b866d-7271-5c35-ab14-66ed411b5966', '6d33c06b-9ffe-5566-a728-8170c663540d', 'BENCH'),
('4582f008-6121-5e74-ad81-0597d21e73ae', '29a80417-fff3-5e8c-ac35-bf3fb2b85fc2', 'CABLE'),
('324c0caf-bd11-58c6-a77a-7229a1e0453b', '665931c3-7884-52d1-a2e6-c0c6e0d3a451', 'BAND'),
('822437d6-9f99-55eb-a294-73e9c92c3ec9', 'c22be196-25af-562a-a47c-3d7d1e72c078', 'PARALLETTES'),
('672fbbff-149f-5b5a-a137-e647f3d4ad5b', '629c39f7-5d57-5c86-a929-03f85ebe2196', 'PARALLETTES'),
('39a1543f-bbc2-5bf9-a623-0459cb0c1816', '629c39f7-5d57-5c86-a929-03f85ebe2196', 'PLATE'),
('99055298-613a-560b-a87d-93af81f2f7e2', 'b4a43c8d-06c6-5b4f-a288-70094b9f5671', 'MACHINE'),
('3c3fc30a-88e4-52d6-a7fb-b0aa29e0024f', '6d6b7084-efa0-50a1-a6a4-f7cf2c4786a2', 'RINGS'),
('47db5571-e354-55b5-ae21-221f7070d9f1', '48c80d86-d528-5622-a790-857ad59c72e7', 'BENCH'),
('5ae0726c-d18a-533e-a8ab-596089d3b795', '0adba91b-53ac-5f94-a2fe-7e18a567731a', 'MACHINE'),
('47982bd5-3edf-5adc-af90-cd39b5a8340c', 'c3fa88bc-498b-5898-a341-58f5cc8fc10b', 'BAND'),
('515eebe4-e176-535f-a6e1-46ccb3d43d8a', 'c3fa88bc-498b-5898-a341-58f5cc8fc10b', 'PARALLETTES'),
('8c08e9de-8ec9-5a2e-aaee-04c1a6306b63', '988c939d-7007-5f6f-a2b0-d9e8629cce6b', 'BARBELL'),
('506a3638-016e-506c-a088-9332f49a9f01', '501264cc-4a31-5da0-a359-ba80e56ecc37', 'BARBELL'),
('b7b6e79e-b994-504d-a3a6-b847f6bd8f44', '09b849b3-4264-54f4-a6cc-aa2c756e1afd', 'BARBELL'),
('512a58b7-5f67-5cb4-aaed-6ad24e3ccf63', '6229f2a2-d040-5487-a7cf-0a685009ddc3', 'DUMBBELL'),
('3c67cce6-c480-57f0-a47a-a7a22e83bf30', '62beec26-b746-5930-ae7d-e6166d95131f', 'KETTLEBELL'),
('62f795df-7d74-5df7-a6ef-b1774cef206b', '809758b7-c812-516e-a1d8-233bac1015a9', 'DUMBBELL'),
('ac7b45b3-a6a2-50df-a96f-98744c6cd5da', '13ef2a11-79f8-5c74-afb0-c1b7306018fd', 'KETTLEBELL'),
('7db82da8-455c-5a02-a1b7-9c581252dd87', 'feb638d4-a814-5232-ac22-6ca8c317103b', 'BODYWEIGHT'),
('e405488d-4acb-55ef-a75b-24377c25ce6a', 'd9231bd3-0180-5dff-ae71-0492cf81e265', 'DUMBBELL'),
('184220b7-547f-578c-ab22-2ef5691224d8', 'a1ee4170-f088-53f3-ad4f-1f4313dfdb89', 'BARBELL'),
('e63b17e1-bcc8-5fcf-abb4-5e1ff8343a2f', 'a1ee4170-f088-53f3-ad4f-1f4313dfdb89', 'BOX'),
('7513232c-a83b-5537-a982-ca042dcea4bd', 'babaf030-75a9-58cd-a455-4beccf8cf078', 'BARBELL'),
('056e21d0-9218-589a-a0e9-794535934098', '4f5c81d4-af39-5945-a62e-0709b3861b2f', 'BARBELL'),
('cf1d4e67-ea23-5637-aff4-967dd07c993e', '11b93bd1-8517-5a98-ac1e-5d65a503ff7d', 'SMITH'),
('a297a5e2-fa3a-56ec-a20c-9c04c711dc95', '49c24637-b793-5f83-a0f8-532d1486bbc9', 'SMITH'),
('47b65f23-d679-514a-a52c-1f140789cf00', '5ce80d41-5dd9-5e50-a671-32ddeabf9934', 'MACHINE'),
('118d8b4e-55bd-517e-a7bb-fec6e282c293', '0ca4fec0-9d8e-5759-a907-0c50fc005b94', 'MACHINE'),
('e2d4c39e-3e71-53aa-a355-0062110eba43', 'f0e557f9-f9d5-5454-acef-36f8754af430', 'MACHINE'),
('8b584e38-8e81-527b-aef0-e7e309cceaf0', '10ead2f8-0efb-5b58-a8d8-8f2a0fe56e24', 'MACHINE'),
('fd5f27f2-16e7-5684-ac21-604f1bbc4bc8', 'b3ad8d80-bf65-52d3-aee0-a81951497472', 'BARBELL'),
('6a81e6b4-9832-5685-ae42-739ec7027b40', 'd57892e0-2a41-5985-a8c0-e76612ccaf16', 'BARBELL'),
('18ce628b-6d0a-5149-a2c0-188aee5b880f', '8cc9e312-9b54-5ea1-a301-a33405ece01a', 'LANDMINE'),
('b7973aa5-7dcd-5baa-a2a0-5ec31ba6d082', 'a9e71269-1b5c-584e-ad9d-66e7a4173b8c', 'LANDMINE'),
('f1e2e3bc-a098-56e5-a12f-90daad0f3ac5', '046583d3-184e-5f4d-a70a-c75136d7e9dc', 'PLATE'),
('8fac0d49-4b03-56fa-abfc-611c36bcd9e1', 'fe6095eb-66a0-5cc8-acc6-3c435d2f2e51', 'BAND'),
('28d2cd9e-7773-5588-afc5-9833cb8067b9', '81907975-6b6f-5105-a0b0-371bea40d3b2', 'BAND'),
('3176406f-bdc9-5fdd-af77-5bd9547fd58f', '7f5752b0-cabd-59ab-aaa7-579fb4153b4d', 'BAND'),
('39d19484-6034-5e92-ac8b-c692d1c791a6', '7f5752b0-cabd-59ab-aaa7-579fb4153b4d', 'BODYWEIGHT'),
('14d1d11c-1d67-58c6-a1a1-93f58090327b', '5663030b-7553-5601-aa74-71666c7f6bb0', 'SUSPENSION'),
('1ebb5e08-7ea2-51c8-a7dc-6b9a5be1d1e2', '2cadc3a2-1230-5303-ae38-f1c43ed611e2', 'DUMBBELL'),
('a5260ebf-3e82-54c8-a05e-4b2a63f458f2', '2cadc3a2-1230-5303-ae38-f1c43ed611e2', 'PLATE'),
('be91bd8e-0d3c-55a2-ad57-33610dc3c439', '5e48090c-8f76-5bec-a71b-2cd6ff795a60', 'BARBELL'),
('e57bd9d1-0ad9-538c-af29-8ea63ee397b0', 'ecfca1bf-1bc1-58ef-a959-40a73ca0670f', 'BODYWEIGHT'),
('e1b1f391-5d58-53a2-a3ea-8680b5994a66', 'ca731ebb-85c7-500f-ab66-94f6ee36af0e', 'BARBELL'),
('0daf1e65-2902-5cdd-a7aa-d7acb9c69582', '85cabd5c-12f2-5e40-a60c-bb8ef8eecf38', 'BODYWEIGHT'),
('32387b3c-2d91-5ab4-ada7-6230673315e0', 'c759dd79-cf30-547d-a4d9-6ae537383ff5', 'DUMBBELL'),
('b93bc2d7-0d57-5b34-acfa-00a684f740af', '6c490ac4-0944-50e3-af8d-b7b4da450ae1', 'BARBELL'),
('d69656f9-f4d0-5690-aef9-edba9d4818f6', 'c3454647-a15b-5051-aea7-f5e221d8ce6e', 'KETTLEBELL'),
('f75cd6c5-1d55-57d6-a156-a906840b832c', '747927ba-a3c1-503f-a48c-09f73d307f30', 'DUMBBELL'),
('2114d67e-279c-5b15-a1f8-b683262a08d8', '747927ba-a3c1-503f-a48c-09f73d307f30', 'BENCH'),
('55bb941d-539f-5bcb-a0e7-09891cddd999', '96994061-8298-5d2a-a225-ca7106ee94e5', 'BODYWEIGHT'),
('783544a7-30f1-5cf9-ae0a-d97439673479', '96994061-8298-5d2a-a225-ca7106ee94e5', 'BENCH'),
('8612a660-4958-55b0-a3c7-be0b28273f7e', '1d3763d5-8ef0-5679-a7eb-23f08485c524', 'BARBELL'),
('c4c0fb8b-0509-53f4-a5a6-f1b234281ab2', '1d3763d5-8ef0-5679-a7eb-23f08485c524', 'BENCH'),
('0e5b19d5-9184-5816-a5a4-e961e9fc9425', 'adf1eaa4-9cd2-5b67-a547-857447a18490', 'SMITH'),
('897ae705-1fca-5cb3-a306-b5aec80e276a', 'adf1eaa4-9cd2-5b67-a547-857447a18490', 'BENCH'),
('b46f8f84-2176-5a57-a66d-4519b15a3583', 'c960e9fe-c9c1-5615-a6de-7a78471a508c', 'SMITH'),
('3ad6bdf2-3019-5123-ad3e-810ccdd24480', '4fc3165d-8f05-5d7e-a736-75824398d2a4', 'DUMBBELL'),
('44d53796-b4f3-59c3-a866-4d293e03ec8b', '4fc3165d-8f05-5d7e-a736-75824398d2a4', 'BOX'),
('7d835345-f5b9-5fea-aed9-fe56cf82eaec', '1973a48b-0c33-5e43-ae08-f0759cb6781e', 'SUSPENSION'),
('0c4b2a49-fcc0-552d-aa34-5d638f8ac7ea', '57437f1c-324b-52fc-a3f8-56b677211adf', 'LANDMINE'),
('b8f1394e-2bd8-5b05-a668-06d0cab8f774', '65d949a7-3571-5e98-ae13-cb597d8b743f', 'BODYWEIGHT'),
('c846dd7f-0c6f-5808-a8fe-1a88e8f1e124', '74f402e3-60c7-5291-aa7a-802330846d22', 'DUMBBELL'),
('4649b64e-ce86-5fd7-abea-575d0f44346c', 'd6f8f539-782a-5103-aa05-2fb03ce7f07f', 'BARBELL'),
('5b472f74-e860-57fb-a7a2-aa0e379ca101', '5952c7ad-b028-5fe5-a4ed-098f4f6bd236', 'BODYWEIGHT'),
('5f5ad6ee-fbba-5fb9-a226-45dd93581cde', '57be3067-0ed3-5e81-a83e-3f245a123822', 'DUMBBELL'),
('7c289779-6f0c-594f-a487-f1bd3cecdb59', '5227e56f-cebd-5d80-ae8f-a07a36fd4ab3', 'BARBELL'),
('22423bcc-10c2-5914-ae57-4c9534445ab3', 'ef36b485-92a5-5981-a823-04c7bf737af9', 'DUMBBELL'),
('706c2b19-7910-5c73-a27e-81c4d08049f9', '08c6de8b-9b26-59b8-a69f-365d2549a003', 'BARBELL'),
('cf20623c-2112-5fe2-a639-f5b8455afb5e', 'd9db18b9-c195-5d59-a041-661920cbb2e0', 'KETTLEBELL'),
('1a623d11-0e0b-5ed8-a0f2-453da13b5bca', '7f1fc5a6-1531-5251-abd6-66280fdbec3c', 'BODYWEIGHT'),
('5b38ea90-1b88-5bc1-a0b5-018ed2348102', '5487f3e7-b9aa-5bbf-a711-ab0da98272ad', 'DUMBBELL'),
('ce49b5d6-3847-56bf-a692-ba8b55d028e7', 'e96cb17b-5c0a-54d9-ad8f-f97e7e779197', 'KETTLEBELL'),
('1872437e-11f6-5413-a484-6ed962dca677', '3ae10bf4-38c7-5519-a35d-6be1e6bd10d0', 'BODYWEIGHT'),
('469ac9f9-59a3-5042-ac20-690e8d53fd0f', '605e1412-8743-5ee7-aa61-b7ba3f37a9c7', 'DUMBBELL'),
('632b4d6b-9f02-5784-a282-522c798aa26c', '60f78e2a-b692-56e7-a5bd-2423c52dfb59', 'BODYWEIGHT'),
('a410cd79-04f6-5537-a8ff-dfb8f34e60eb', 'f859b715-2c6e-5e62-add3-d6f908713474', 'BODYWEIGHT'),
('138fd4a1-1880-53fc-a59b-8eb89d7cbfc9', 'fa5ca16d-f03b-5c6c-a85d-572e907fcc04', 'LANDMINE'),
('f1bcc15e-fb08-5ce2-a736-540535363ea0', '02390c49-c9c9-5b0b-ae53-229185df14a4', 'SMITH'),
('53c7c811-d97f-5391-ab28-f60f4f3a0d46', 'cf695bb4-4781-596f-af7e-c5308690f12b', 'BAND'),
('c9550ab4-8fbe-5434-aebc-251337f97cbb', '536bfbb0-0884-59ad-a9f7-de49393ad4f4', 'PLATE'),
('c631b7b1-75c3-57d5-ab38-54e40284290d', 'c85bade4-140d-56bc-afaa-8811c5bb2ddc', 'BODYWEIGHT'),
('f11e02fd-d698-5677-afcf-1b05b85d7a60', 'c85bade4-140d-56bc-afaa-8811c5bb2ddc', 'BOX'),
('2f8b2d5c-780d-502f-ab0f-92de882d08c5', 'ac1db81c-ed14-5165-abb5-49a44daee3f5', 'DUMBBELL'),
('516dad99-5612-50ab-ab03-b6c35221413d', 'ac1db81c-ed14-5165-abb5-49a44daee3f5', 'BOX'),
('d1ea9d54-3401-5e47-a7fc-b087bcf93052', '11a82ed6-ae70-5e47-a35f-8199126f1777', 'BARBELL'),
('6f16d28e-4156-5ff6-aa9f-155fa77a1fa6', '11a82ed6-ae70-5e47-a35f-8199126f1777', 'BOX'),
('5e18abd5-723f-5a69-ae76-a91fe0e9944c', '45a89f74-3490-5541-aa4f-410f0d424ceb', 'KETTLEBELL'),
('aff4a872-1dc4-5768-af55-d0bbebe1bffa', '45a89f74-3490-5541-aa4f-410f0d424ceb', 'BOX'),
('4545f8f0-6a8c-5682-a653-a85757cf54a5', '2bcafaa6-4770-5dcf-abd3-2cc6d8756148', 'BODYWEIGHT'),
('9f996003-b9a3-553f-adb1-e020be81851b', '2bcafaa6-4770-5dcf-abd3-2cc6d8756148', 'BOX'),
('ed080c5e-a56d-5b9d-a134-237d608d4d1b', '38b8bb9e-180d-5fce-aa6e-e82e76a6fc58', 'DUMBBELL'),
('239d3546-a6d6-5cc0-a999-472dd8ae54d3', '38b8bb9e-180d-5fce-aa6e-e82e76a6fc58', 'BOX'),
('55dcbf48-342a-5852-ad37-30eec4836acd', '4376c21f-c0ba-56b8-a806-835e0b09c8e1', 'SMITH'),
('ed4e36ff-ddfa-5b4b-af95-6b1b23cfe898', '4376c21f-c0ba-56b8-a806-835e0b09c8e1', 'BOX'),
('da0c3fdb-0dfe-5ab1-a878-56242c7a9e8e', '67b36ccb-467e-5b7a-aa3d-2a63578e5cb5', 'BODYWEIGHT'),
('edfcec37-4c9f-5a29-ad9c-d2b5ccb0fd39', '67b36ccb-467e-5b7a-aa3d-2a63578e5cb5', 'BOX'),
('3d9d50fe-97e9-5557-ace0-8045e0529c76', 'aa519802-ad63-57ed-a1d7-2c82e1e7ffa4', 'MACHINE'),
('0e3cf0f7-7413-5260-aa46-4dac2199af55', '6909f2c2-302c-5a4e-a291-282b351b2b77', 'MACHINE'),
('fed0408e-d1a1-5b43-a276-ce8350efa720', '0a81b59b-a35d-541e-a7f3-4c4f8e3e3c82', 'MACHINE'),
('70ab00ec-a620-544e-aeae-82e35c15f4cb', '6fcf1529-bdc3-521b-ad91-4f91c06894b8', 'MACHINE'),
('9b52a0f9-e5c7-539a-a982-a91ff24a958d', 'd7bb5a1e-212a-596b-ab79-1366d677b7ea', 'BAND'),
('8cc605a9-46a5-5363-ae32-70096ec49573', '56b10ace-e629-5951-ac95-0c43a7ec9984', 'MACHINE'),
('24afdcc9-5d64-5bf5-a9da-ed677f5120b9', '6768a5ee-359a-50ed-ab17-ddf5d870da2f', 'MACHINE'),
('5c44e3bf-1ba8-517c-a2de-9bcb195c5d0a', 'a14e6dd3-a64c-5c5d-ab9c-2cdc2f86063e', 'CABLE'),
('69a31c9b-397a-50ad-a6ae-62dd34299793', 'a14e6dd3-a64c-5c5d-ab9c-2cdc2f86063e', 'BENCH'),
('5dc92b5f-b9b5-5efa-a03b-d7feaf85cc7b', 'b72e3a4f-a4a5-5315-a3ce-a968f477fa31', 'BAND'),
('e6848f40-a990-5d07-af18-334817e42917', 'b72e3a4f-a4a5-5315-a3ce-a968f477fa31', 'BENCH'),
('f0526c11-2891-5930-a226-47ea9cec13f9', '29eac661-c575-580a-a2b1-19bd78dc55bc', 'BODYWEIGHT'),
('ce1b786b-8307-5b6e-a156-a820f4370b82', '57d072cb-95da-5bae-a576-0ecb0a99fc8a', 'BARBELL'),
('26634325-03c4-5a4d-a2c0-763efe1011cd', '6b437ae3-c5d4-5e93-ad43-af5071a58f8b', 'DUMBBELL'),
('fa1c677b-b7c6-5b7b-a039-2be80cb3927c', 'a34a2187-b433-585b-ab7d-ce02054cdc14', 'KETTLEBELL'),
('0d28cf72-0d01-5f65-a476-c045975ba57a', '2823b0ad-d1dc-5368-a547-0d495defd332', 'SMITH'),
('fbbdfc81-d9db-5d7e-a767-c9e5653ef000', '1f6878fd-5524-5a48-a35d-398a6525047b', 'DUMBBELL'),
('96f6f87b-97fd-5a38-af1d-fbc3eadd2bf3', 'd866ccfe-5310-576b-aef8-d572eb645589', 'DUMBBELL'),
('cc582d0c-2938-505f-a750-e8108a5bc1b5', '0df396bb-c024-5c6e-ad90-ac392df37e38', 'BARBELL'),
('6a4e1b8a-3b68-570b-abb6-5275c344bc56', '9669dd03-be76-5ae3-a570-d7495a8b4a44', 'BARBELL'),
('124e2c2c-bc18-52cf-ac9e-478924e23974', '9669dd03-be76-5ae3-a570-d7495a8b4a44', 'BENCH'),
('5b6405f7-25b2-5e27-a04b-c66d08f94d2b', '64796d1e-1257-5642-af53-09d9a03b13b4', 'BAND'),
('e99b553e-c07d-56c5-afe7-62a37fe91cab', '1a047fd4-cffb-5300-a93a-c25c01600e23', 'BARBELL'),
('6f824adc-6b96-5554-a8b7-0bb7a256a6b3', '3b6b41ab-8d7c-517e-a198-17c32fc72217', 'CABLE'),
('80853250-0503-56db-a518-29f2cd1f1253', 'ddf44606-49c6-5e70-aee9-8a937d10a957', 'BAND'),
('e805061c-01ba-50cf-a010-52f5085d894a', '9e7cc5d1-7ec8-5f0a-a4a0-a01a3aff32c2', 'BARBELL'),
('5b087379-e60a-5693-a1bc-1027842f3a71', '4db3f535-effb-5c1d-a69c-0019cb9656d2', 'BARBELL'),
('b6a092b0-3056-59a0-aaaf-d3742883dea1', '787260da-2acc-5e54-a092-c739406dc72d', 'TRAP_BAR'),
('d304afa9-a057-5d20-a7cf-e037ebabaf97', 'bc1d4e5c-cf25-52d0-a395-44318b43092e', 'DUMBBELL'),
('9e3a5654-302a-5c78-a51a-d06911d8c601', '1a1aea14-53c7-581b-a15d-1a759f402bce', 'KETTLEBELL'),
('1ca7df97-fe9c-5eea-a34b-fe916a55e933', '44dcef7f-2e39-5012-a641-2c1a82f8d357', 'DUMBBELL'),
('948151cd-82b0-5cd1-a2a0-b6345597e082', 'b0783656-990f-552c-a286-9bd0e85a4367', 'KETTLEBELL'),
('e41dfec0-155d-5a2c-a5ae-ab346a46b923', '64899b6d-3152-5370-afcc-cc7427e56899', 'BARBELL'),
('9dc4a7e1-6079-52ef-af95-27b154314035', '073925a7-edcd-5a9a-ac3d-21fe7a1124c4', 'BARBELL'),
('ad148307-a8fa-5a63-a591-84566ccc1223', '073925a7-edcd-5a9a-ac3d-21fe7a1124c4', 'BOX'),
('0aa417f1-b49d-5697-af42-e4702a92925a', 'b6ceea3a-7a81-564c-adc7-19b45c16d7a3', 'BARBELL'),
('8c1cc14f-618b-5327-a19c-059f6bc2b51b', '17183e2d-3320-5aee-a9fe-fa9d84d79dc1', 'BARBELL'),
('5e6d2fd8-5ebf-56bd-a5e9-9db3a038bf96', 'b03c9acb-9448-5bdb-ab4e-033e3a3263b2', 'SMITH'),
('630ffa1d-95f5-59a8-a73b-42c17218103b', '8651421a-16d5-54e2-ae98-cc5c3d5b2bc4', 'BARBELL'),
('74dd93dd-e45b-5c5b-a03c-61bf34c4a680', 'c7826950-9e12-5018-a7e6-97fa69511469', 'MACHINE'),
('17169b9e-70a7-57ae-ae54-57304aa4a37c', '853996cc-5dae-5f41-aa7e-4c5b71aae3e7', 'MACHINE'),
('a6e2b42e-278a-528d-a4ce-bf98a3b849fe', '93172f54-0eda-5f86-ae18-86aa6ae9b00e', 'MACHINE'),
('7c89ebd4-b7bb-5cc6-a418-80e22bde2584', '41bfebd1-052a-54c4-a0bf-6cbe91a06275', 'MACHINE'),
('fea05837-1b48-56c4-aea4-f728419d223b', '82f1d92c-f96f-5c38-afd7-94aac815ea38', 'CABLE'),
('9d417c9b-65fc-5fe5-a4bc-37804806d24f', '9c281b65-f7fc-5a3e-aa27-bc94f5c5e892', 'BAND'),
('fef91136-42b0-5b63-afb2-319ff05bbcb7', '09950741-649e-5391-ae2b-952af5759c21', 'STABILITY_BALL'),
('8d863c66-f1ad-5398-a93b-a69d90976371', '0a45f161-cd42-5aed-a161-00f5f995b715', 'BODYWEIGHT'),
('cdbd394a-32db-597f-a0d3-0145607145f0', '367d11ad-a926-589b-a851-c1d308299de8', 'SUSPENSION'),
('8c001ecf-b752-5a73-a928-b5b6b2e87d4e', 'b0c665ae-b2a1-51ce-a4c2-7c1387a9bc7e', 'BODYWEIGHT'),
('6928563f-1f57-58f3-a167-392b4a0aeabb', '63d466dc-d9a0-5012-ab30-135eca2e33af', 'BAND'),
('8a2e84b2-95e3-53c4-acbf-2c41a3016c29', '63d466dc-d9a0-5012-ab30-135eca2e33af', 'BODYWEIGHT'),
('458958b2-a640-5519-a1a8-5f7afc1adfb0', '4e6935c8-5cc2-5f3a-a9cd-fecaa79d224b', 'MACHINE'),
('7094e258-7eca-5220-a906-eb46318432c9', '6639c98e-c348-5b6d-a6f5-abc01e111e25', 'BARBELL'),
('0e9dd213-79e3-56f3-a0f1-178d2d3a5e1b', '6639c98e-c348-5b6d-a6f5-abc01e111e25', 'BENCH'),
('8982de99-d0ef-5ffd-a246-7b2ffaec04be', 'f9d576af-e1d9-5ede-aa61-eee839d1ca1c', 'DUMBBELL'),
('deb89d17-7387-580e-ae7c-71c6cc0da38b', 'f9d576af-e1d9-5ede-aa61-eee839d1ca1c', 'BENCH'),
('c60321e2-bb86-53be-a838-6e5eacaeb5d6', '0b73946b-2ff9-53e2-ac36-1c6e619e5bf4', 'SMITH'),
('7c2f843c-e8f7-5a95-a5ec-332105ecf46c', '0b73946b-2ff9-53e2-ac36-1c6e619e5bf4', 'BENCH'),
('4588257f-4aed-501d-a591-29a193580073', 'c366597b-f8c5-5a4d-ad52-50e6644f59f4', 'MACHINE'),
('d58c55da-510d-5e0c-aadf-e548b49d1edd', 'd066d13b-7bba-53ca-afa3-32da7ab177b6', 'BODYWEIGHT'),
('7c6fb8f2-190f-54db-a2ab-165ac900c0c6', 'd066d13b-7bba-53ca-afa3-32da7ab177b6', 'BENCH'),
('964ba468-27f1-59fe-a153-0b202c43d162', 'fbd9a8de-09b8-505a-a601-53eb14523824', 'DUMBBELL'),
('baff0622-81a4-5322-a65f-bda5869db1f0', 'fbd9a8de-09b8-505a-a601-53eb14523824', 'BENCH'),
('625e0f49-ae6f-55aa-a41b-5b746048a580', 'db42ae18-4cb8-548f-a528-2cfded2df92c', 'BAND'),
('6beafb4c-8abe-512a-abac-f250b0445eee', 'db42ae18-4cb8-548f-a528-2cfded2df92c', 'BENCH'),
('c585fa4a-fa24-5081-a455-19ec5c3ed15a', 'a9c68d7f-f01f-5b69-a218-4ed0bd00a5f8', 'DUMBBELL'),
('dcfb6556-e24b-5ab9-ad08-c96e805deff2', 'a9c68d7f-f01f-5b69-a218-4ed0bd00a5f8', 'BENCH'),
('8fce9312-f75f-5b97-a946-727f4d26ba45', '5c7589f3-cd11-543a-a445-1fad44d74ba3', 'BARBELL'),
('a5a5f701-0d9f-5338-aa5e-ff751fe6f3c8', '3426605d-ab98-549d-ae96-c8b9dfec90e5', 'BODYWEIGHT'),
('69c5fb72-373e-5957-a1c9-1cb264490893', '82c6922d-66b1-5f35-af50-199648f031da', 'BODYWEIGHT'),
('6f0c4197-3584-5d8f-a1a3-628fa6a8ed56', 'f1288e40-5a0c-5968-a2a8-d1ab346fd0a1', 'BAND'),
('ea21cb21-8f7c-5b51-a1c8-3236bef69f9d', '6f71495e-35b6-5691-a7ed-5efbb9e1d45c', 'BODYWEIGHT'),
('681bf591-fc7a-5a60-a2cb-11b390f32d50', '8f3943db-256a-5275-adbe-16355e9f745e', 'BODYWEIGHT'),
('1ec6678d-e380-5ef0-af7d-5ac4ffb4b6c3', '8f3943db-256a-5275-adbe-16355e9f745e', 'BENCH'),
('0ecf6e30-086e-539f-a5a9-33716b044264', '58aff3ab-a41a-50a2-a83a-15927cb4b576', 'CABLE'),
('0d4b005d-3f23-528f-a577-23302d8d138b', '3a5da8da-1e84-5561-abd0-f14621b09bd1', 'MACHINE'),
('566bd971-9f7a-5e97-ae18-1a5db484acaa', 'bd5336b7-55d8-5437-ae78-58c9c175c73f', 'BAND'),
('097ca921-df93-56f8-aa40-2b6ec030ce70', '2b101de0-fccd-5f51-a680-c6f1b481b14c', 'BODYWEIGHT'),
('de9ac416-0ab3-5e0e-aa12-648a2eb7157f', '8ef00075-576a-5ebe-a70a-843e486ff262', 'BODYWEIGHT'),
('5779a88f-e28d-5bb3-a19e-47d5e0249b96', '0e53333e-49d6-5715-ade4-2fda7d15047c', 'BAND'),
('20bde59d-eb01-5641-a3bb-a74a41552a92', '0ee622c4-846b-59db-a09a-c44b58166179', 'MACHINE'),
('002ee9bd-6c3f-549b-a4e3-1d76f8208632', '7c7e868b-455e-5c89-a82d-144ae8334c20', 'BENCH'),
('766bcd8b-cb41-589f-ae5a-7156189d9ecf', '7c7e868b-455e-5c89-a82d-144ae8334c20', 'BODYWEIGHT'),
('3aaa529f-c702-5bb1-a286-bbd32219d68d', '2dce9796-afd7-5ff3-a134-46b2c903022e', 'MACHINE'),
('4e599319-8e9d-5a5e-a2b4-4d67deb77e20', '8cc55086-fee4-5795-aaa1-aeb4bf542239', 'CABLE'),
('31958d10-cc6b-5a94-a612-47fc35dd4729', '01d25114-046f-5e3f-ac94-9e79b8b32356', 'BAND'),
('fb09a105-8843-5b27-a429-ee39b61a19fd', '4b25c457-e31b-50c0-a5df-d133342367d7', 'BODYWEIGHT'),
('ad77d187-9b00-537c-a01b-eca01f7fa7e6', 'e724068d-65fc-56ee-a2f4-29ecab6c86c0', 'BODYWEIGHT'),
('f2225487-9a69-5b69-a4fd-0b42d6d513b9', '4fcbaf1f-1b1e-59af-a042-faaf802975d1', 'BAND'),
('467c2f75-94e0-5fb5-a402-23c723fcf657', '8d919a78-9825-520f-a58a-edf355c89088', 'BODYWEIGHT'),
('527b403c-1ee5-5e7b-a27f-6ea0f9b8c768', '6e3e126e-aca4-53bb-a5de-6d179e62b99a', 'BAND'),
('438099be-d55e-5d79-aea5-94b9457a8332', 'b4a6b1e1-972c-5167-a831-88c62b667cd3', 'BAND'),
('5e86afc9-63b7-5828-a9ae-0609dcc55450', 'a1f790b4-0177-53b9-a67e-be1864275430', 'MACHINE'),
('2bbd22bb-b1e4-58d8-ae39-0e819e6a907b', '9d0084f0-a884-5f50-a520-015df0a1b72b', 'CABLE'),
('15defef7-519f-578c-a5e7-21e85f28c6fb', '304b53fc-9e47-5221-aaab-564815e0248d', 'BODYWEIGHT'),
('12067254-b8b5-5b4a-a57e-30a92a9dd347', 'bdc6e502-b4b6-58ee-af46-bf7fea646f9a', 'BODYWEIGHT'),
('ad3a6954-8729-5c1a-a9c7-43a8827db349', 'bdc6e502-b4b6-58ee-af46-bf7fea646f9a', 'BENCH'),
('1f287ad4-6f2c-5bb5-a518-1f95e4b0108d', '9bd75d99-0519-5b4a-a3f6-69949358e33c', 'BAND'),
('1c10b253-0e62-59fb-a23d-7c3d531722f7', '90c10c40-0d93-57d3-a93a-bfd9613f4e7d', 'MACHINE'),
('1a8da8c0-4c5c-5ea2-aaac-51aba3e0ea9c', 'cb30e9a4-9ff0-5c87-a158-966bb52abd19', 'MACHINE'),
('2b4a069e-22e5-5bd1-a2a9-5103672948d6', 'cb30e9a4-9ff0-5c87-a158-966bb52abd19', 'PLATE'),
('911759d3-ddd3-5c19-a2ab-32e925f41954', 'ccd05a2b-8162-5ba0-a755-bb97ec6483bf', 'MACHINE'),
('70eafac7-13c4-5e6f-a294-1a0196f918b4', '90bd4a2e-e90a-5426-a6cf-e409266759d6', 'MACHINE'),
('a909beac-f64c-5af6-a472-0d65fe868c21', '512bc0c5-ad93-5a47-a1cc-458e50fa0fd2', 'BODYWEIGHT'),
('8afe5ab3-d10e-5ad6-ab43-fb057293a5d3', '838817d3-3b2f-5d24-a96f-4623e26ae9f2', 'BODYWEIGHT'),
('ab3d0e48-50f4-5b7f-a055-9d88abf02310', '1dbbea85-9d3f-5390-a637-36a168b0cddf', 'MACHINE'),
('40e4e2b9-8359-5af0-a3ee-7cf75f898660', '36373b03-d114-5e6f-a001-c1dd38328a3c', 'MACHINE'),
('7eaa991c-38b5-5d66-a1d2-5702ba0e78bc', 'a4dee4a8-24c5-5869-a5bb-4a2cabdd0592', 'MACHINE'),
('dc51d076-bc34-5c3d-af7b-aa3be25281ac', 'd30579c8-97ae-5a8b-ac9c-ec9be12d09f9', 'MACHINE'),
('c5a5f7e5-1f6d-593a-a522-f2ce12b7f655', '62e4a9f4-856d-575b-a6cf-8582d1c17e00', 'SMITH'),
('d1ab08aa-f857-56e2-a9cd-b509f7ec9407', '16e4f09c-33ed-5fdc-a8d5-fe35fac4a587', 'DUMBBELL'),
('d9f51577-8c3a-57b4-a565-d77e413eeee9', '8bfd1e85-50b5-5ab0-a0d8-a9ea53ac028a', 'BODYWEIGHT'),
('12fcd838-63d2-5d00-a645-491061bcfbcd', '1d8a1d26-e0c4-59ad-a43c-330d4cca6c87', 'DUMBBELL'),
('4438f0f7-bcdc-507a-ab48-cb8fd13951d6', 'aeaedfaa-6aa3-52be-a542-7fe90f9cb8d0', 'MACHINE'),
('199b8092-fde8-5595-a6a2-314051f16232', '3851d0e3-fa5a-5736-afb8-bc0444e0719e', 'DUMBBELL'),
('ed5a6716-4df4-583c-a65b-4292db089df9', '3851d0e3-fa5a-5736-afb8-bc0444e0719e', 'BENCH'),
('618568e8-687b-5aee-ac94-88e44d0d40fd', '85175ebf-e00c-5b1c-a9e6-7ff9832cdebc', 'BODYWEIGHT'),
('22075dba-4d35-5e8f-a1ba-baed86f114c0', '7aad3dcb-c0f8-5c4e-a85a-fcf33877e9c5', 'BAND'),
('bb6f7b5b-c542-5832-ad1b-d3f0211a0e5b', 'eef15c28-2c0f-5fe1-a069-08af50ba7748', 'DUMBBELL'),
('37966f8d-380f-52c3-ae98-19dedab410d8', '6ef1e23c-bca3-5d91-a293-1738d593de3d', 'BARBELL'),
('d18987c5-abba-579c-a61d-b98ee15ced6a', '6903cbb9-422f-5f07-a150-9301f81b9311', 'BARBELL'),
('ee1c6dfb-d29c-5bbe-a8b4-aaf1a59cbd82', '2bea67db-4114-51e3-a35c-c8c1965a81ff', 'DUMBBELL'),
('b4f80ef1-2255-55e6-a2fc-4c558f3a62f8', 'd4d00ac8-e908-5e0e-a487-9d854631951f', 'BARBELL'),
('64b88c71-d86b-584c-a077-9db72cc95894', '382ea50e-3b20-5c4c-a7d4-edb2f0f463c0', 'CABLE'),
('1027c6a9-3b6b-585d-acd7-f902edd5109a', '2d7d8ec7-d356-525e-a4c7-413bedc36f34', 'CABLE'),
('17df53ed-b51d-5442-aa67-76dccff0f388', 'ba1dbec2-6f75-59be-a73c-62712ceb5dce', 'DUMBBELL'),
('8aaf43ef-e537-532f-ae7d-269764a7927b', '64a2a097-eb5e-5887-a689-070ae9dd19ab', 'DUMBBELL'),
('1a68ac69-0319-5bb8-abe2-3a348e54b77f', '1e5c6d60-c6d3-5175-a7fe-ea9d6c5454c5', 'BODYWEIGHT'),
('3b3645c7-6bf5-5a3d-a576-934eb2af6e08', 'd5539a97-f2a6-5e8f-a142-727cb6122fe4', 'BODYWEIGHT'),
('319c56f2-1da1-59ed-a5af-fea075dbe308', '96a1fb80-f22e-5f2c-ada8-1fe1e4ba0c27', 'STABILITY_BALL'),
('a85efc3c-6e3f-59e8-a76e-c830ce58f6e1', '716ef16e-7851-5b93-a470-8f5de61cde79', 'CABLE'),
('ba2d60ed-ab88-5827-a7f8-ef029445b4b7', 'caadb788-132b-5f2a-a1c3-1c888757cb0b', 'MACHINE'),
('7cf98d78-b8d0-5ba7-aae4-034da33cfccf', '8127f341-49f1-559e-a9e0-8b58c9ed8975', 'BENCH'),
('2b1a67b1-a37d-5116-a43b-ea7d594b6aab', 'e26d3956-1be0-5194-a4aa-98040c3a9459', 'DUMBBELL'),
('3297490c-7b8f-58b4-afd1-b0faffb3bad8', '5178ac7b-5da7-5197-a452-f00317e5165e', 'BODYWEIGHT'),
('aeb3cf82-fa9c-5ee6-ad27-558e06f4e9f1', '7c993c78-dc8e-5d5c-a589-5b09b8d01602', 'BODYWEIGHT'),
('85c2648f-8857-5169-afd1-44811c338710', '1edecb54-eeca-573f-a98e-3e362cdbbfd7', 'BENCH'),
('300f9994-87ca-5f78-a89f-6ebaa14f62cc', 'dfc09214-8fc4-5d97-a1c3-b6e33f4619a9', 'BODYWEIGHT'),
('62b33303-86af-5013-af40-6431ba2b6bd9', '51afbd4f-e2b8-5c40-ac6b-0d4224a0b07e', 'BODYWEIGHT'),
('89d61298-facc-53cd-a52d-36efb396267b', '61ee177d-35b8-5206-ac40-c4c8d9446b4d', 'BENCH'),
('4ff7df17-e4d8-5079-ac4b-7da1c203e0ff', 'a90cacf2-ee77-5a03-ae46-8794de8c543d', 'BODYWEIGHT'),
('3ae2b15d-1f01-5fa4-a753-07980fa5c7c9', 'dd970ff5-1d40-5da6-abaa-6448ba87e412', 'BODYWEIGHT'),
('a4b343bf-6fc7-5fce-a505-b55c921ed8cd', 'c14da2cf-bb29-5433-a994-68f1df1c0bfc', 'BODYWEIGHT'),
('32ffe899-6c30-5b74-a6e5-b45f59cd565f', '2029f136-dc57-5454-a108-932706fbe1dd', 'MEDICINE_BALL'),
('715e4299-0ca3-5630-ab5f-4771d9648f66', '4e33fd37-4d61-56d4-a77f-be8cdcad4631', 'BODYWEIGHT'),
('7e2dd253-4664-56e7-ae6f-215b28ea9f22', '492cc91d-cdec-54a4-aab3-485c2caf8a5f', 'BODYWEIGHT'),
('62aa55de-aad2-5307-ab7f-3848a530d71c', 'e3956558-46fa-539a-ab7b-662695891d41', 'PULL_UP_BAR'),
('ae2e6055-b74c-5ee5-a372-b04d4c58a323', 'c308c252-a82d-5f3f-a6ac-e6ff133486ca', 'PULL_UP_BAR'),
('f862b6e4-25aa-54ea-aff5-e992ea7d0806', '42925a29-5d2a-561a-a7d1-ad2d3469718c', 'MACHINE'),
('ff5672cb-e056-55ee-a0f8-21c6cf0b8892', '9488bec3-9c15-5fbc-acf3-cbe556fecbc8', 'MACHINE'),
('2d0bb313-5289-5ef3-ac9b-979e38dc96b5', 'd15d535d-69d1-5c4b-a2de-6ed731df5917', 'PARALLETTES'),
('3e0aa634-c080-56d8-a91a-fa737b053307', 'e850ed81-d11e-5bfc-a8cc-1ce5f9ba2e53', 'SUSPENSION'),
('2dd82419-7d9b-52fb-ae3f-4a2c806ff37b', 'e6f5d1c6-a97e-5397-a807-0294afd10cd3', 'BODYWEIGHT'),
('116b3303-c6b2-5aad-ab5f-a4184a18bcbd', '08f22cc5-3e66-5aa8-a9f5-7407302d1a71', 'BODYWEIGHT'),
('bd09da2f-b08c-5452-aa50-fc7488c3145b', 'f34a1d84-d49f-5bde-a68d-5189c427ae7c', 'BODYWEIGHT'),
('7a668190-693a-5412-a43a-abb09b5ac9db', '7275fe72-5735-5242-a5d4-9f8988fda825', 'PULL_UP_BAR'),
('0cb25b37-6bd5-5743-a88d-4d9f2595b681', 'a74ca70f-7993-5b67-aab6-6a7f95b3e52b', 'BENCH'),
('c3dc3b76-0d14-57bb-a595-3405cac19fff', '07d34d00-5ddb-545f-a394-18fdad62f18e', 'BODYWEIGHT'),
('0092b4dc-1878-5f6b-aaf3-014629bb66ad', '98c30d6a-ecfc-5392-a254-f46e07356489', 'BODYWEIGHT'),
('afc4ecdf-1eef-5bbf-ae3b-f4cbb9b5c010', 'ac423ad9-311c-5f4b-a8b5-32b595888fab', 'BODYWEIGHT'),
('a01ac7c0-91fb-5f56-a94b-63cb0075f278', '5348e3e1-1469-5bc7-a6bd-7f35e6f98550', 'BODYWEIGHT'),
('4847fce5-aefa-5c0b-a23d-5d27c32bb978', '98b2d355-416d-50ba-afd8-b6af8205574a', 'BODYWEIGHT'),
('8e628608-f8f7-5c5a-ac15-7ae3e8338f77', 'b5b1b4c3-94ca-5f40-a38e-21a6fe9c7cd3', 'BODYWEIGHT'),
('fa524737-4847-5b5e-aa88-7e2a8a45ca58', '13647798-9fe2-53aa-a630-fe82edec982f', 'BODYWEIGHT'),
('51ab2fb2-aaa5-5d99-ab8c-f9f59cb3d951', '3876c8aa-53e7-5118-a1da-e97e3049329a', 'BODYWEIGHT'),
('a2b1d7f3-08d7-58b9-af7f-d0f87935f830', '69c2f7f8-775d-5e23-ac37-44cf22bde9d1', 'BODYWEIGHT'),
('99f14c26-6af0-5447-ad3c-eb09e0a4b03e', '69c2f7f8-775d-5e23-ac37-44cf22bde9d1', 'PLATE'),
('de7adff7-d06b-53e5-ae53-538d57e89fd4', 'fa1691e7-dd1c-5af7-ae5a-82e2f799b6de', 'STABILITY_BALL'),
('632f49ff-c1c1-55e1-a114-3410ee538730', 'ce950d53-bb2a-51d3-a6db-fad59740e002', 'SUSPENSION'),
('e7acd223-5a3f-5837-a0b5-abf8e8b7cf9e', '70900491-912d-50fb-a8ca-01f533d1d75e', 'BODYWEIGHT'),
('b3893092-39c2-541e-a645-cbf66740aecb', '24265e06-aeae-58ec-a1a4-d570f32d1b0c', 'BODYWEIGHT'),
('d7131bba-817a-55ae-ae3f-a9e046863608', '9e03355a-0b7e-522f-a530-289cc9a06645', 'BODYWEIGHT'),
('9e4e721f-7a64-5177-a3b5-d64b7675fbcc', 'ad552b6c-d127-5ae5-ae83-744f5b15f6c0', 'PARALLETTES'),
('55692ef8-c4fb-5d4d-a022-609867f5d9d6', '3a89be32-0995-52f1-a97e-1d82eb3ebd9a', 'PULL_UP_BAR'),
('4647b4b9-c6e4-505b-adf9-a4cdd111100e', '718880ff-190e-5bf1-a5c9-d84ea1fb1672', 'PULL_UP_BAR'),
('4915fb0d-25cc-5287-a9c1-4247e36da583', '94b76c92-162a-5df5-a53f-fe4aef565a11', 'PULL_UP_BAR'),
('0055528d-06a7-5345-aa4d-c980f7cdd9d1', 'dd0bdb5a-9629-577a-ac6c-324e9649d79c', 'BODYWEIGHT'),
('3272ddd2-9194-52e3-ad97-81b999d993fb', 'ee69ccbd-3efa-5f46-a29a-67f5d7118065', 'BODYWEIGHT'),
('55d34927-5c0e-5e20-a770-b0c9cf8f1c3e', '16bfdf38-a80a-5104-a799-e2119f8e2744', 'BODYWEIGHT'),
('c09e54de-f258-5fc5-a52c-56b9969abe08', '2ffc8c05-68aa-5ebb-a194-34b42427e9be', 'BODYWEIGHT'),
('6646ccb0-460c-5b21-aee4-521ee7e9daa4', '9aa92d0a-292a-5b33-a439-bf127ded8abd', 'BODYWEIGHT'),
('7e53fe72-4edb-5ee8-aac0-9052744ba5ad', '071186a0-0e7e-589d-a128-d6922f7757c1', 'BODYWEIGHT'),
('8eeceb6d-042f-5664-a5a0-c71868593d85', '5a5ddbc7-f78d-5bd1-ac3c-a6c2fce3224b', 'BODYWEIGHT'),
('b3c7c974-bd6a-58da-a818-af289d8bba6e', '26ca73e3-83a0-5ad9-ab28-199e1ac76c8d', 'BODYWEIGHT'),
('9a55c0a6-ca0c-581e-a677-7b725115fa7a', '8ed8d3b1-606e-5947-a752-fe4e9fff205f', 'BODYWEIGHT'),
('10c68dc6-6e1e-5a25-a284-4eba41e8e99a', 'c7e406ca-ed0c-5a94-a945-4774974f4640', 'BODYWEIGHT'),
('0856e26e-ad72-54ce-a053-5e7af927407b', '8a993112-381a-5506-ac16-f788c09c278b', 'BODYWEIGHT'),
('ace58687-3d06-5c9f-a9eb-3c55a26c2bba', '10960fa9-a9e3-55a6-a34b-54ee475797d8', 'STABILITY_BALL'),
('7ad9184e-72b7-5981-aa7c-ed4627dc52f7', '544dd2a5-0c21-5c50-ac7d-78a230d7cfa5', 'AB_WHEEL'),
('a8b9f537-8c9d-51e7-a739-7985a7f4b145', '1a302372-8b8c-5b66-a399-d00c8e9f946b', 'BARBELL'),
('6dfe752b-e9c2-58ce-a2d4-12e396c2eadb', 'c29e7c0f-3187-5564-ab7f-abdf22712c32', 'SUSPENSION'),
('8fa2ea12-cf99-5418-a81c-0dff444db3bb', '81530505-9918-51f8-a319-8e8c79b9238f', 'STABILITY_BALL'),
('e988bcc8-0c09-5daa-a5ad-2ea832c28eae', 'f7f44be5-18a6-5a61-a204-bc04c2b41250', 'AB_WHEEL'),
('b4de2106-7405-53d4-a7a8-c0c32933a997', '6d5d11e6-14a8-59fd-a4c8-6beb20715830', 'CABLE'),
('88e0d1e3-f6ab-5ef5-ac98-953474a6262b', 'cd692590-b67f-5f04-a568-fb8430c866b5', 'CABLE'),
('1074a189-29f1-55eb-a949-9831460f4a42', '55495a51-916d-5d19-a180-d885d9a807fd', 'CABLE'),
('4e5710a0-7de4-5d9c-a32e-00ef69642ffd', '60793ab1-e7bd-59a1-a707-a7368ead7a38', 'CABLE'),
('fab8fd12-7ef7-53d5-aac4-a5ad68da6f61', '8415f6ff-c37b-58fe-a918-7733fcb4581e', 'CABLE'),
('59f15136-f210-53f5-a43d-a801db8402bc', '835baaf5-fc9b-512e-aeca-f29d753a8aee', 'BODYWEIGHT'),
('953796ae-28cb-55d9-a802-0819eb940be7', '242f8324-cbbe-5fff-ac72-54345091ac58', 'MEDICINE_BALL'),
('a39d2f33-3965-57c7-af96-8c730bac3a21', '28ca86a2-768c-5c9c-aa2d-68e83303d6ab', 'MACHINE'),
('4db4cd80-2445-5c0f-a6fd-6ec257082d63', '2dce6520-9893-5f9e-a683-32bd766e02a1', 'LANDMINE'),
('a0bf345e-6085-595d-ad40-1f367fe6a45d', '54709df9-2710-5cb4-a12e-beddef623998', 'DUMBBELL'),
('22dc3238-d511-5048-a971-8b7c42d867a7', 'c9b1319a-7431-5def-afd4-3f0ff324cf3f', 'MACHINE'),
('6dd36013-ba71-5160-a6c6-2b3f5c197b3b', 'f26310de-c7ad-5ccf-aa8c-64f73f56f26f', 'CABLE'),
('6502d25b-adca-5dbc-a9a8-07120cc86894', 'c8f5fa5f-1338-5e05-adfe-4cff7bef24df', 'CABLE'),
('2f67054a-be0a-5092-a36a-8987eb93260d', 'cd826f09-ffea-56a7-ad51-dca9eeaaebec', 'CABLE'),
('4ee11230-d3b3-5f90-a89c-c0b5606d7c7c', '0e5c19a4-f8bc-54bc-aa44-00d679e290df', 'CABLE'),
('225f331f-6b43-52c6-a449-8b3a3a497dca', 'f2181b21-f069-5f13-a036-18c3f233b57c', 'BAND'),
('1880e5e1-8c12-5455-a8a9-33adfe8616e0', '9d59563c-7f9f-5cd0-a95d-bc05e1b59293', 'CABLE'),
('9d4b6b36-23ca-545e-a5ba-1e62f99891d6', 'c8360f16-4ce1-5b10-af85-7a715ac8ee72', 'DUMBBELL'),
('a8cc4ada-333c-56c1-a0e4-1e47761d7893', '60aae0ac-53f1-509e-ab97-61abb8187aa3', 'KETTLEBELL'),
('c866ddaa-0f80-5787-ae02-f8f8dd5d2298', 'fc033587-224d-5035-ae93-894e50ee93ce', 'TRAP_BAR'),
('7a622574-acf8-536f-a4ec-46791a45bf5c', '14bcd783-5c61-5103-a4a3-a72a513909c0', 'DUMBBELL'),
('249f61a5-9635-56d7-ac44-b1715ee47b24', '6934eefc-a635-51cf-ace9-0764e9f76497', 'KETTLEBELL'),
('34c0cf51-c217-5482-a0ec-8db47ec8ef7d', '6ab84cdb-6dc8-515b-abb6-57d0413acd10', 'KETTLEBELL'),
('f4b76d1e-8180-5e6d-a4d1-83c0c9a10b9b', '8e783eb5-bbc3-55d8-aeae-6e97c1b02452', 'DUMBBELL'),
('a82f2632-0ee4-5fa3-a946-30f4bdc4481e', 'f7079e8a-6fc4-5602-ae2e-01cb3d447edc', 'DUMBBELL'),
('e2b0ff88-c513-5e86-a233-ee5a33ba0b71', '25e7702b-94fa-58d0-ab7d-ee2aa4f45525', 'KETTLEBELL'),
('aa5a8f72-1e32-5c5e-aee9-2f13ed0974ef', '2a0965f3-3f6f-573d-a170-0032ba7f8f4c', 'DUMBBELL'),
('0b3149ab-29a9-5b8b-a570-80d733aff1b6', '74e6cbaf-5c67-5676-abbe-6505d8a6e15b', 'PLATE'),
('7e340e0d-c566-59b1-a641-88e223a1c5a3', '3905acc3-667c-579f-a796-d7e3ad1f5a32', 'PULL_UP_BAR'),
('b8f01f2b-c834-5405-a7a5-92198af605b2', '3905acc3-667c-579f-a796-d7e3ad1f5a32', 'ROPE'),
('19f27590-94db-5544-afbf-f50837ddfcc6', 'c6729e97-3c4a-54a5-a310-532fe2723524', 'KETTLEBELL'),
('04030da9-97a5-5c67-a48b-020b8601c859', '1fc5bd9c-6875-5f1c-a964-f025b1f89449', 'KETTLEBELL'),
('30ad4b81-1bbc-596d-a4ab-c8d89df7c4ee', '777caaf9-aee0-5216-a65f-4893ed852041', 'KETTLEBELL'),
('3e781d50-077a-528e-a6f9-cf12bc6c0a44', '2f613711-e85e-5ad9-a032-b27df9c3f8b5', 'KETTLEBELL'),
('74ed1e37-044a-5c2f-a9bf-9a6fbd53ec46', 'eae8b942-65fc-5e6f-a9d6-4c529be83978', 'KETTLEBELL'),
('f8a6af34-1f06-52d6-a5c5-989907cd83e0', 'd7c83bdd-3ebb-5c55-a728-48198da9b22a', 'KETTLEBELL'),
('4cabad96-95bc-541a-a6de-cf4fad3a62ff', 'd21e252c-b19f-5835-a165-74613877b62e', 'KETTLEBELL'),
('88ca14a3-89b9-5c59-aabe-4ef20b063c63', '50737362-d65a-59c9-a34f-accbd4119608', 'KETTLEBELL'),
('d94516af-e17b-5823-a262-36ccce741af5', '21919aae-67b5-58ba-a118-92621c48191c', 'BARBELL'),
('39c49e7c-7e15-5d6b-ac24-c840925e286f', 'ea04ec21-45d2-5735-a34b-c6bc5e60fe11', 'BARBELL'),
('924a32d7-612b-5406-a3d0-63d4ab727b9e', '2b2e84fb-99ae-5869-a130-9402f4b11dad', 'DUMBBELL'),
('3c81e5c0-948e-54d8-a6e7-a708c846b68b', 'e959902c-6f7b-5e46-a4a6-11400c99f349', 'DUMBBELL'),
('d1c7b2aa-a083-5c34-a153-5e5a1cab2af6', '5afe7556-d1b0-5d1d-a098-9e058c707f40', 'BARBELL'),
('7b2686b6-067a-5f38-a1af-f67701b44537', 'd9ba2832-ea3c-5bea-a6aa-9c872e9149a0', 'BARBELL'),
('24552ed1-cc53-538c-a7de-9e0540c2d41e', '14e74a38-ed79-5966-a4fb-c91b3290f2bc', 'DUMBBELL'),
('4238bd5d-ce59-5ba8-abe4-cfd7ee76bab8', '452d3e6a-3ebf-502b-a2b2-c53b284d1471', 'BARBELL'),
('0dc01541-ed5b-50f1-ab62-805ca91feeba', 'd04b05ef-41da-5431-a3c1-2145ae61c69e', 'DUMBBELL'),
('eebea944-7b00-56b4-a6af-0b38936a88c7', 'fc655fac-e4a3-5d8f-a5d5-83e7ceb7892f', 'BARBELL'),
('e8309585-dfa4-53e4-a91a-114cc7093a49', '359f8f7d-c750-5a4f-a162-82e6ed207b5a', 'BARBELL'),
('37f09dff-adcf-5ca4-acfb-96be40259009', '42489e64-b76e-548b-a386-a86228309a70', 'BARBELL'),
('190a00ee-7693-5a74-a708-e1f36a293b16', '76af2a4d-c412-5133-a4f3-b82039d13e44', 'DUMBBELL'),
('84d51a91-c485-5e25-afdb-36d6f9ed4e4e', 'cf3f79fc-c6a9-5721-a3c6-915486d22b9c', 'BARBELL'),
('7e708046-5448-56d7-a840-5502a608375b', 'aaa21b20-7783-59c5-abcc-c40407685765', 'MEDICINE_BALL'),
('ecb92ef3-c940-5fb8-acaa-3ee2a438f233', 'afda4d97-4a41-54d6-a0c6-70f6800dd174', 'MEDICINE_BALL'),
('081bb975-360e-544a-acf2-cdb3aeb8803d', 'e0c9b0bb-7301-5d8c-a922-d589cbc74c94', 'MEDICINE_BALL'),
('e7fa6236-8bc9-5371-a0e2-a9614803c171', '7d823c3d-81ed-5e6d-ad18-7e1ba7cb16ca', 'MEDICINE_BALL'),
('e3e66b69-ee74-503f-a5c0-1ed824ddef65', 'db5b9eb1-0761-5952-ac39-670ec026f498', 'ROPE'),
('33207534-3784-5aff-a427-fc12f67909c9', '40323360-50e3-5de7-abcb-9cc7e36320ba', 'ROPE'),
('09e1fae7-fbb5-57d1-a435-f4f326cb9c96', '38cce7fb-5738-5fd2-a008-98551a7e53b6', 'ROPE'),
('496d0cc5-fec7-54ce-a28f-8c0b65304e40', '2a5ae9c5-4a04-5452-a257-4fe56adf6033', 'MACHINE'),
('75504a2a-86d9-568e-a845-7ca925522d3b', '572e6d58-cc99-59de-a0de-ee21d19071e4', 'MACHINE'),
('1a1f013b-d36b-55c0-afb2-0ec4138daa2d', 'a723598f-3b99-5314-a36b-3d1f51ef4afe', 'KETTLEBELL'),
('7863f77f-2094-5bc6-ab62-1f08a40d6819', 'cef711f8-21b5-5352-ae76-d02a99829da4', 'CARDIO_MACHINE'),
('b4a7d565-4fea-5585-ad28-d11831a40dc8', '57925ad0-27af-5c52-a89c-d222ce0703ff', 'CARDIO_MACHINE'),
('5348e923-342a-5c17-aeaa-c08a95cf9a63', '63a10601-5852-58b7-abe8-3b922d165749', 'CARDIO_MACHINE'),
('2630ee12-b178-5ec0-aa5a-f1a975d47199', '3dfc68d4-9fb0-5f34-a9f3-a4d539be5ca7', 'BODYWEIGHT'),
('8abf67ec-7da7-52b7-aacd-40a3c6c94284', 'a717f800-99a6-5fc9-aab8-8a03a25a957d', 'BODYWEIGHT'),
('643d4d66-5771-5d15-aa8d-69ba943cc84d', '8eebe204-1ead-5d11-a133-76c768f0db45', 'CARDIO_MACHINE'),
('a9603e70-6af7-538a-a501-55124e0e9d45', '086845cd-4c60-53f8-aa40-490cdcb1261f', 'CARDIO_MACHINE'),
('5578db1f-37c1-5a5e-abe5-5122f9190628', '0a6b98e4-01af-5554-a1fb-db9253329fec', 'CARDIO_MACHINE'),
('cef4ed10-79af-5d00-afa2-aeedbace4e4f', '751d6e1a-f67a-5291-a922-12c882308891', 'CARDIO_MACHINE'),
('e5e43b90-ff52-5b04-ac7d-5f34de71b4eb', '22e0668a-fa1b-573a-ad1a-828a1af0212d', 'CARDIO_MACHINE'),
('0cdba100-89af-55c2-aeb2-8f70aba82c13', '32169ed3-77f0-5bcb-a2a9-f07f23adba41', 'CARDIO_MACHINE'),
('a8bd9b1e-4ccc-595e-a7ae-e61d5f5c4c1f', '118b0e00-6fd4-5b68-a089-717020396881', 'CARDIO_MACHINE'),
('9cba528f-c0c4-5d2e-adba-ae91012da17b', '47bdb896-be8d-5136-a88c-09c49edcaefe', 'CARDIO_MACHINE'),
('1b4d872c-d657-5d43-a80d-8a8b3a3c72b3', '32f3efe1-6fc6-545e-a9c0-8361ed239f8e', 'CARDIO_MACHINE'),
('e24ab9a2-c732-5c0b-ab23-af23881792cb', '5bd4b5c5-4c64-575f-aa70-e279309b9a83', 'BODYWEIGHT'),
('f3d2aef6-909f-5af8-a454-ce90e8b4d8a0', 'b074d961-aa91-575b-a06b-defd6a857377', 'BODYWEIGHT'),
('ba5b6bc7-cc9f-577d-a8c5-e99eaa6bdfa5', 'de888d05-d796-5c98-a4fd-6c33c1cda44b', 'BODYWEIGHT'),
('48d856bf-99e1-5560-a49d-832ab931f303', 'a2b65351-405b-5830-adc8-37d23d09e1ab', 'BODYWEIGHT'),
('fc276724-e44d-5c50-a43e-43f8a42cc623', '3da2a735-8a8f-51c9-a278-eb16e80994b4', 'BODYWEIGHT'),
('a5c68d68-f532-50c3-a290-99d77ea1b946', '575a906c-3a58-55c9-a2b3-cc30b0ee3572', 'BODYWEIGHT'),
('08044044-a074-5798-a900-6963c6ec3488', '396a36b8-8098-549b-a751-b2fd31be1056', 'BODYWEIGHT'),
('05c67d59-7f5c-5b87-aa9d-943c6f5ac388', '668b7d06-f67f-5723-ac4c-5ee34f62f796', 'BODYWEIGHT'),
('8c09a2ea-7699-53e1-ab4a-9b4f49512e41', '355a74ef-9ca4-5798-a711-1e028a3be646', 'BOX'),
('486f3401-86c3-58e3-aa4e-c7f024676b9c', 'b3e4ee45-0763-55d6-a737-61985a97a219', 'BODYWEIGHT'),
('b293beef-4705-54c8-af84-43bd6fd427a5', '590cf7d8-a242-5652-ae5b-4a2ca5b9bc8a', 'BODYWEIGHT'),
('ed856c40-bf6b-55c4-a356-807d5e5615bd', '9b15c1f5-3993-5e3b-a282-c784e8b00709', 'ROPE'),
('ff8a7053-83f5-50f2-a72b-64fb72ba2e95', 'a2eec156-7cb4-5bf2-a616-10b1305d6038', 'ROPE'),
('07040742-a323-5548-aa45-df46b97dd2a9', 'c5c11c3a-0f32-54ee-a362-2bce1e6b564b', 'ROPE'),
('465f12d8-8dde-598e-a5aa-95e5254c300b', '26830aba-b2b5-5c27-a2b9-ce8c5ba0dd93', 'BODYWEIGHT'),
('ad9a8605-34b7-52f6-a20b-4d7a7bdaaf67', 'fd1cfb5a-afb4-5285-aa4c-9395620f195b', 'BODYWEIGHT'),
('864220ee-233f-504c-aca9-e1848186bfa8', '8e85e5b8-fbd1-5c43-ae4e-5335b627f85b', 'BODYWEIGHT'),
('467e8864-dbe9-50bd-a185-595aa07b4252', '9c39f2f4-c2c0-5737-afe5-0edff92f376f', 'BODYWEIGHT'),
('446ec0df-faa2-585c-acdd-7d50ac585583', '06fad555-5f97-5fa2-afcd-351635bc9346', 'BODYWEIGHT'),
('2f3c1ee4-5c17-5ac2-a2ef-517498d81235', '024ae016-5bfb-5996-a300-09e62d2debc0', 'BODYWEIGHT'),
('ca77e40f-3233-545f-ad3d-da9bd52149cb', '78ac662d-3152-5647-a37d-6a282a86baa2', 'BODYWEIGHT'),
('d4d6fc3a-3434-57d7-a5d6-f46ecc939457', '46f29566-46f5-59e7-aa73-3ac95a61775b', 'BODYWEIGHT'),
('2778bc3c-3445-59d5-a21a-5e9a91e93658', '774c732b-b034-56a5-a4ed-e4f5b7ed15b6', 'BODYWEIGHT'),
('b3387756-c038-5808-a3b0-3a4ecf00614f', '12219380-355d-59de-ac85-57b4a44153dd', 'BODYWEIGHT'),
('c26f4100-bacc-5b41-a0f5-c1b91857513c', 'e987b464-ff0d-5959-a6ff-212099d44d98', 'BODYWEIGHT'),
('f690702e-101e-5188-a183-738f56c20741', 'e61ce116-4f00-510b-afc5-b28f2f180e8a', 'BODYWEIGHT'),
('07fded00-3e6d-5540-a541-3d2f53d7f662', 'b042ea15-ce62-54c0-a6e0-257f87091024', 'BODYWEIGHT'),
('02ec5222-a82d-5bfa-a9a7-d51b72e5a83f', 'b2f4a824-8b26-5453-a465-b263ff667953', 'BODYWEIGHT'),
('8daa7529-2f7e-5504-a596-31f76122d17a', 'ccf1865d-66b0-5c54-a8fc-4ba0eec376c0', 'FOAM_ROLLER'),
('25a45da4-1ce0-5914-a52d-7b30de0ca7f5', '3895eb30-3b04-5f85-adfa-1ef3c8922f3d', 'BODYWEIGHT'),
('a3af059b-1251-5c7c-ae26-f0d9d88d8c53', '600c53aa-57ad-5aaf-afbf-e200c337e2b4', 'BODYWEIGHT'),
('7ad136e5-b063-505e-aea2-5e684f415807', '4ac25068-abca-5891-a6a9-60308ad7f864', 'BAND'),
('87cd5f74-5177-5cf9-adb0-30c4f8698810', '3732efd3-93f9-5f3d-acf1-79ec1f01653b', 'BODYWEIGHT'),
('dbf426f4-0865-5b51-ad87-e9184624243a', '2b25bc4d-2815-5a1b-a65b-4d2ca04d8f67', 'BODYWEIGHT'),
('00e25df9-de7a-57a2-a4ac-c09be7758476', '517c9045-6863-5b54-a773-8dafe4126568', 'BODYWEIGHT'),
('eb5bf62a-929b-5241-a6e1-0ede0254bbf4', '1252412f-aea6-565a-a451-245396ebc295', 'BODYWEIGHT'),
('4af6a7f2-d61a-5bbb-a288-25a8d83bdcfa', 'd9921d71-c919-5bae-abd1-705acd6f0171', 'BODYWEIGHT'),
('b5efee0f-e1db-5aac-a500-d126ba128d8f', '1c36a9d1-0366-564d-a4dd-5facf18aeee6', 'BODYWEIGHT'),
('786e7297-a436-5f5b-ae89-196113fc2b65', '16900c53-0b85-5380-a2cf-21a8b8babb42', 'BODYWEIGHT'),
('5cd5d538-bd68-5ce2-a462-03db509ee9df', '4db6339e-a5af-520b-a43f-7117d04097ca', 'BODYWEIGHT'),
('ceea305b-13e5-5175-af7c-2831b4594cec', '69257475-818c-5ca0-a42f-0d979cd81f09', 'PULL_UP_BAR'),
('4df142ff-90c6-562e-aae1-9535c6e57ac8', '4cdfcf1a-1b38-511c-a7cf-aa5c77e86ad0', 'BODYWEIGHT'),
('8e185ce7-c487-5f4d-ae65-a5bc28063b2d', '6cadafdd-f961-5766-a4bd-a571d13eed33', 'BODYWEIGHT'),
('0d54e91c-8088-5a26-ae49-a7792d02ae30', '2aec976b-7663-5c8c-a514-9a3fc1d9314a', 'BAND'),
('e9fca8b8-a814-56e9-a34e-38abbf31385d', '2f2958d1-5227-56a3-a0d1-d2bb0983ea75', 'CABLE'),
('6c39d134-9152-5de1-af17-cd50fe057165', 'ba98e055-696a-557b-aa4c-26039a5a3d84', 'DUMBBELL'),
('307bf6a0-e027-504d-aac7-af1ecf2d49a9', '97c51bc7-d6cf-5344-aa8d-4b68c02bd4f0', 'BAND'),
('87cd94b0-cee7-5807-ae32-6d29e28fce10', '88bc82b1-ef22-5fbf-a4e4-6aceaae47a79', 'CABLE'),
('339b274c-4ef2-525c-a5b4-b416fb31b3fc', 'd135fc3b-352e-5fe4-a1f7-0f114bc7c4c2', 'BODYWEIGHT'),
('9e73b7e4-431f-5134-af5c-5f4423a9a294', '7e33b485-7544-5e60-a74d-ae1384115142', 'BAND'),
('f70da711-0125-5d06-acb2-49a00ea33e55', 'de166d4d-8a45-5ce2-ae10-84f9263fb6d7', 'BODYWEIGHT'),
('f9e1f025-9173-55f3-afcf-5bebb155ff99', 'fcc11da2-6603-5651-a467-d42641ed9689', 'BODYWEIGHT'),
('1ef1e8e6-7299-58f6-a04e-665233460bbb', '9c08f73a-5d53-5692-af34-a5b2ce404c40', 'BODYWEIGHT'),
('69834b12-91f8-5b63-a422-ad52c4f7ea30', '499dcd4e-16da-5858-aa4e-197d677f1821', 'BODYWEIGHT'),
('a560dcdc-1a38-502e-a011-f0aac553669b', '9933292a-11fd-5c3f-ac32-53962710177f', 'BODYWEIGHT'),
('8e65e22d-9a05-5dfd-aa88-7b8d2fef3a36', '2459a0a2-9abe-55ec-adae-b81e279e04c5', 'BODYWEIGHT'),
('8071538c-2d9a-5c5d-af7d-f25e0aaf76c8', '3b332411-19c6-582b-a05c-9426040741a1', 'BENCH'),
('4b34f126-a552-5fdf-a927-8787aeacc906', '1f311991-caf5-5dfc-a49e-3cfc6ae8aa81', 'BODYWEIGHT'),
('4477b820-907f-5b04-ae14-befac5b79b82', '4d19b55b-26e0-5efa-ac1b-d46a84a1ccd6', 'BODYWEIGHT'),
('56760ff9-0104-5780-a485-2d0097802983', '7e9da064-17ff-54a8-a024-d92b27a0012c', 'PULL_UP_BAR'),
('9d7fffdf-6491-5eba-aba7-c3e9927199e0', 'a76529e6-4932-5d6b-aec3-9d822c91dde5', 'BENCH'),
('e6127a65-3996-59a8-a1a7-c3920467dfbc', 'f114f9ed-3110-515e-a6b8-6f885d8390b7', 'BODYWEIGHT'),
('988fa614-d658-5d3b-ae17-0cc48f9b7f77', '6ca67c1f-c1f0-5752-a641-e582d66e010e', 'BODYWEIGHT'),
('3b8a439b-4b0a-53af-aa38-d11c6a9c25f1', 'e80ef44f-a833-5fc6-a971-838e3ac0f9ad', 'BODYWEIGHT'),
('b0e702d2-fb5e-5fbe-a5e1-3a0a0f99f4d5', '50a18536-17f2-5fe7-aa2d-969c8586e2bf', 'BODYWEIGHT'),
('0e085f03-a64a-5f5d-a35c-efc90748b2f7', 'df380bf9-28ba-5d49-a59c-fae9de62642f', 'BODYWEIGHT'),
('ae72d26a-fa09-5e29-a8ac-dd9c30ee5313', '8dc5c23f-a6da-5317-a213-5f9cff053b25', 'BODYWEIGHT'),
('910f5a6a-3ceb-5d44-a27f-b757e758b8f9', 'ea15f8ef-ad4c-5ce3-a2bf-f21661401f37', 'BODYWEIGHT'),
('a5775d53-bde0-506f-a4af-edb31adf7100', '38e673c7-ef59-5bee-a5cd-249e707d9839', 'BENCH'),
('f793e667-b09f-55a6-abb5-f9792881e8e7', 'a0cc90cd-f9c3-540b-ad18-10657a189975', 'BODYWEIGHT'),
('822c793c-e3c3-5c29-a297-83f63735e413', 'a2025098-423d-574d-a81f-de22c32c8087', 'BODYWEIGHT'),
('ed7e670f-efb2-5682-a1d7-3326567e5868', 'a6d03fa2-8d09-532f-a46f-f01fb86d7fd6', 'BODYWEIGHT'),
('d37cb187-2d75-5547-a0da-b75b7ef76392', '109cf26d-70b3-572c-ac3a-591d74435bd7', 'BODYWEIGHT'),
('4e0505cd-e596-582d-a9f9-d87fb3e445ca', '15624880-057b-5113-af43-fb280f6080d3', 'BODYWEIGHT'),
('0ae02622-870d-51ea-ace5-2ee955b8014f', '2af0cf09-c304-5af8-adb9-32b50f2d63a6', 'BAND'),
('9e19285e-0f79-5aee-a6b8-f22921fe8a05', '43035765-d2df-565e-a703-10ceb6727147', 'BODYWEIGHT'),
('6986c4dc-c7ba-5606-a748-d4adaf605dbe', '2063d218-1e6f-5906-a07e-39a929d0bac0', 'BODYWEIGHT'),
('b358597f-db97-54c2-a678-ca0d686e0481', '187ffe63-456a-5bd7-aa17-572668e1e520', 'BODYWEIGHT'),
('f4528a6a-9ce2-5587-a1d9-d5cf9c15f6f3', '6b5d9e69-444f-5bc8-aaaf-4f568925e84c', 'BENCH'),
('0133265e-2504-5038-a912-047e27c3eda4', '9930a0fb-d8e8-5dab-a349-3b3894f064d9', 'BODYWEIGHT'),
('aa049f6d-82c6-5796-a19b-9aed365d8925', '7c66d608-e485-5d7e-a023-5f237494990f', 'BODYWEIGHT'),
('09c3c3cc-9524-5d64-ab91-55cb335dfac5', 'd36e00d6-0b81-556a-ac3d-ed9b4d10e93f', 'BODYWEIGHT'),
('f5f618f6-3900-5d4e-ae13-b2ee83d38843', '51a3c71a-6785-5e25-a569-e88831b5126f', 'BODYWEIGHT'),
('328202ac-1e8d-53dd-a191-02435ea33f6c', '6734ad5e-1c30-577f-a1e4-e5c0849b8589', 'BODYWEIGHT'),
('89c3e0f2-2b73-58a9-afed-988dc892e96c', '462b01c0-ff24-5864-ac54-cbb5631be09e', 'BODYWEIGHT'),
('b2c5f139-78ac-5582-a69d-2a09326474c9', 'a1ce5f23-0a9f-5e5b-a938-5a0edf8a8868', 'BODYWEIGHT'),
('e869e4b9-460c-5278-ad7c-0b5cbb4f9ef2', '36172533-7dfe-56f3-a433-6147520de723', 'BODYWEIGHT'),
('933809cd-35db-5c25-a76c-79b01a8d19cd', '844cfb41-2bfb-5bce-a346-34d85605c13c', 'BODYWEIGHT'),
('07c76349-7db6-5029-a668-c517e5e85614', '295601d1-aa4c-51ae-a21b-3a247b3b87fa', 'BODYWEIGHT'),
('16379efb-d183-584a-a2b4-87ad0995085a', '8ef6fe78-5b7a-5d60-af0d-43b4b9eef3ed', 'BODYWEIGHT'),
('26ca7b58-d8cd-5d9d-a560-706fc6b46083', '8c3bb79e-1010-5fe0-a5f7-66a3e7c52695', 'BODYWEIGHT'),
('311d8db7-ab6e-5362-aba4-93418adf8f2c', '22c874d9-9b96-5243-a8fe-0a77434e60e0', 'BODYWEIGHT'),
('c96de657-50cd-5027-ab92-851ae122d17b', 'd87681e5-8aee-54a8-a3e4-ff418d52e790', 'BODYWEIGHT'),
('4f4dc509-6bbc-563d-ae2e-f47a5447f46b', 'e580a28b-59fd-5f2a-a467-5e829682794d', 'BODYWEIGHT');

insert into exercise_media (id, exercise_id, position, path, caption, source_name, source_url, author, license, license_url, changes) values
('6e55c09e-c062-54f8-ad12-151371b4eec4', 'f71cbe4d-07ba-573f-a93a-afbcc7c85460', '0', '/exercise-media/wger-68.webp', '杠铃卧推 · 动作示意', 'wger / Bench Press', 'https://wger.de/media/exercise-images/192/Bench-press-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('842fe24f-627a-59c9-afaa-53a00bd98b86', 'f71cbe4d-07ba-573f-a93a-afbcc7c85460', '1', '/exercise-media/wger-70.webp', '杠铃卧推 · 动作示意', 'wger / Bench Press', 'https://wger.de/media/exercise-images/192/Bench-press-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('4292b3d5-fa71-54c1-ac56-d994f2922ac5', 'ac0cb9e6-6655-5403-a4e7-2a6bf6017fa4', '0', '/exercise-media/wger-129.webp', '上斜杠铃卧推 · 动作示意', 'wger / Incline Bench Press - Barbell', 'https://wger.de/media/exercise-images/41/Incline-bench-press-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('fddc18f4-cc57-5cd7-a397-f28482c786f0', 'ac0cb9e6-6655-5403-a4e7-2a6bf6017fa4', '1', '/exercise-media/wger-130.webp', '上斜杠铃卧推 · 动作示意', 'wger / Incline Bench Press - Barbell', 'https://wger.de/media/exercise-images/41/Incline-bench-press-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('56f6f7fd-7887-5d94-a001-287b585795d7', 'c54fa539-b87d-54a7-a2c6-ddc0705f4e99', '0', '/exercise-media/wger-115.webp', '下斜杠铃卧推 · 动作示意', 'wger / Decline Bench Press Barbell', 'https://wger.de/media/exercise-images/100/Decline-bench-press-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('d5e86881-d4a2-5641-a566-0052836703cf', 'c54fa539-b87d-54a7-a2c6-ddc0705f4e99', '1', '/exercise-media/wger-116.webp', '下斜杠铃卧推 · 动作示意', 'wger / Decline Bench Press Barbell', 'https://wger.de/media/exercise-images/100/Decline-bench-press-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('bf132e83-3263-5616-a4c3-317fcd47fdf5', 'bff1ebaf-b8ea-524c-a7ff-62ecc349dced', '0', '/exercise-media/wger-15.webp', '窄握杠铃卧推 · 动作示意', 'wger / Bench Press Narrow Grip', 'https://wger.de/media/exercise-images/88/Narrow-grip-bench-press-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('55634c42-d2dc-5615-a513-e195da664601', '14cbe4f9-871e-55f7-a770-d60993e4a1b9', '0', '/exercise-media/wger-113.webp', '哑铃卧推 · 动作示意', 'wger / Benchpress Dumbbells', 'https://wger.de/media/exercise-images/97/Dumbbell-bench-press-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('f0336058-c834-5db8-a843-b2c747cbd71c', '14cbe4f9-871e-55f7-a770-d60993e4a1b9', '1', '/exercise-media/wger-114.webp', '哑铃卧推 · 动作示意', 'wger / Benchpress Dumbbells', 'https://wger.de/media/exercise-images/97/Dumbbell-bench-press-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('5e629451-8d3e-5888-a914-cd7695881219', '92c257de-2878-5f5f-a5d1-9de5366eec7e', '0', '/exercise-media/wger-105.webp', '上斜哑铃卧推 · 动作示意', 'wger / Incline Bench Press - Dumbbell', 'https://wger.de/media/exercise-images/16/Incline-press-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('72ba5319-b7e5-5908-a7e4-1fde0c12db60', '92c257de-2878-5f5f-a5d1-9de5366eec7e', '1', '/exercise-media/wger-457.webp', '上斜哑铃卧推 · 动作示意', 'wger / Incline Dumbbell Press', 'https://wger.de/media/exercise-images/537/9f3c7817-3e3d-417d-8b08-2c0a1aa5fe03.jpg', 'erikocobra', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('94a876ed-deeb-5e7b-acb9-8c23397acf60', 'c0861182-c035-5658-aacc-afedfafca585', '0', '/exercise-media/wger-107.webp', '史密斯上斜卧推 · 动作示意', 'wger / Incline Bench Press - MP', 'https://wger.de/media/exercise-images/61/Close-grip-bench-press-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('4c1f1f71-501d-5404-a087-ea16cdf2b927', 'c0861182-c035-5658-aacc-afedfafca585', '1', '/exercise-media/wger-108.webp', '史密斯上斜卧推 · 动作示意', 'wger / Incline Bench Press - MP', 'https://wger.de/media/exercise-images/61/Close-grip-bench-press-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('54f532e2-99ab-564b-ae92-a9854d732329', 'e6e4a642-d861-56a4-ae2e-e2404003ef47', '0', '/exercise-media/wger-593.webp', '坐姿器械推胸 · 动作示意', 'wger / machine chess press', 'https://wger.de/media/exercise-images/129/b263c968-e067-4750-916a-d8758a7df23e.webp', 'roneydya', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('bf1274f6-2b95-570b-a798-48b2884c0053', '8c2a867f-7dbf-5812-a147-ef52539c655d', '0', '/exercise-media/wger-212.webp', '平板哑铃飞鸟 · 动作示意', 'wger / Fly With Dumbbells', 'https://wger.de/media/exercise-images/238/2fc242d3-5bdd-4f97-99bd-678adb8c96fc.png', 'cshep442', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('1111a6bd-4e7b-556a-accf-12342ede53ff', '8c2a867f-7dbf-5812-a147-ef52539c655d', '1', '/exercise-media/wger-213.webp', '平板哑铃飞鸟 · 动作示意', 'wger / Fly With Dumbbells', 'https://wger.de/media/exercise-images/238/c6464fb3-1924-4ff1-adfa-fd36da9b5d13.png', 'cshep442', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('6452e05a-8648-5fea-a3ec-efca4eb0f0d4', '3508bbfb-b9dc-5e61-a75d-dc699077d289', '0', '/exercise-media/wger-127.webp', '高位绳索夹胸 · 动作示意', 'wger / Cable Cross-over', 'https://wger.de/media/exercise-images/71/Cable-crossover-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('b0b23520-7e0e-5b59-ae0e-d95d267c007a', '3508bbfb-b9dc-5e61-a75d-dc699077d289', '1', '/exercise-media/wger-128.webp', '高位绳索夹胸 · 动作示意', 'wger / Cable Cross-over', 'https://wger.de/media/exercise-images/71/Cable-crossover-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('400883d7-affb-58d5-aa69-c69f6259cec6', '0ac44d63-2312-528d-a9d8-ae9b6948eb65', '0', '/exercise-media/wger-119.webp', '中位绳索夹胸 · 动作示意', 'wger / Fly With Cable', 'https://wger.de/media/exercise-images/122/Incline-cable-flyes-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('852c8c94-9321-5cf2-aeab-7da32355fe6e', '0ac44d63-2312-528d-a9d8-ae9b6948eb65', '1', '/exercise-media/wger-120.webp', '中位绳索夹胸 · 动作示意', 'wger / Fly With Cable', 'https://wger.de/media/exercise-images/122/Incline-cable-flyes-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('e0fd46dd-d31f-5e94-ad23-a8f75dc486ab', '43fdf654-bca7-5dbf-ac79-5f95375c8b3c', '0', '/exercise-media/wger-111.webp', '蝴蝶机夹胸 · 动作示意', 'wger / Butterfly', 'https://wger.de/media/exercise-images/98/Butterfly-machine-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('1224a845-328e-5ceb-a865-90efd9b48fff', '43fdf654-bca7-5dbf-ac79-5f95375c8b3c', '1', '/exercise-media/wger-112.webp', '蝴蝶机夹胸 · 动作示意', 'wger / Butterfly', 'https://wger.de/media/exercise-images/98/Butterfly-machine-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('c3505651-1800-5ae6-aec0-004d3d474737', 'bd03dae5-4de2-5f7b-ac18-6b3ccbad2b41', '0', '/exercise-media/wger-357.webp', '下斜俯卧撑 · 动作示意', 'wger / Push-Ups | Decline', 'https://wger.de/media/exercise-images/1112/81f40bee-4adf-4317-8476-1a87706e3031.png', 'anon1337', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('76a88e71-24f3-5b91-a910-bb67b0ea27d1', '5ecf522b-298d-5413-a3c5-b8083ed9de24', '0', '/exercise-media/wger-326.webp', '窄距俯卧撑 · 动作示意', 'wger / Close-grip Press-ups', 'https://wger.de/media/exercise-images/1086/b2ee8d9b-0480-4992-8494-c223b37c2696.jpg', 'philip', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('52800f27-3ed6-57d7-a1c0-3c50b52c798a', '3bf1b4e2-c6ab-5889-a7ef-ed8eda82a497', '0', '/exercise-media/wger-322.webp', '印式俯卧撑 · 动作示意', 'wger / Hindu Pushups', 'https://wger.de/media/exercise-images/1080/c4bf7ba1-6058-4d14-928f-7187885d5d57.webp', 'Imobard', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('936357b2-ff03-5673-a443-e90d1bf80dec', 'a31dd135-6dd7-54d0-a03e-02036a2748d5', '0', '/exercise-media/wger-173.webp', '坐姿哑铃推举 · 动作示意', 'wger / Shoulder Press, Dumbbells', 'https://wger.de/media/exercise-images/123/dumbbell-shoulder-press-large-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('17ca9005-d8e3-56bd-ab76-d139d402c8da', 'a31dd135-6dd7-54d0-a03e-02036a2748d5', '1', '/exercise-media/wger-174.webp', '坐姿哑铃推举 · 动作示意', 'wger / Shoulder Press, Dumbbells', 'https://wger.de/media/exercise-images/123/dumbbell-shoulder-press-large-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('58224ed6-1c9b-5352-aa7f-5b2dcdbe41ac', 'a1324894-bdaf-56b2-a8ea-20e0c61930a4', '0', '/exercise-media/wger-195.webp', '器械推肩 · 动作示意', 'wger / Shoulder Press, on Machine', 'https://wger.de/media/exercise-images/53/Shoulder-press-machine-2.png', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('30e64d9a-ef04-54f3-a4dd-bd5a76e8574e', 'a1324894-bdaf-56b2-a8ea-20e0c61930a4', '1', '/exercise-media/wger-196.webp', '器械推肩 · 动作示意', 'wger / Shoulder Press, on Machine', 'https://wger.de/media/exercise-images/53/Shoulder-press-machine-1.png', 'wger.de', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('e8cd44e7-4d05-564e-a47a-631dcc81074d', 'd7aa6fca-c384-5a40-a268-73778c8e2814', '0', '/exercise-media/wger-177.webp', '站姿哑铃侧平举 · 动作示意', 'wger / Lateral Raises', 'https://wger.de/media/exercise-images/148/lateral-dumbbell-raises-large-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('a2835990-486a-5d78-a76f-00985477537b', 'd7aa6fca-c384-5a40-a268-73778c8e2814', '1', '/exercise-media/wger-178.webp', '站姿哑铃侧平举 · 动作示意', 'wger / Lateral Raises', 'https://wger.de/media/exercise-images/148/lateral-dumbbell-raises-large-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('8a4413b5-c1ad-5736-a88e-5e6c08b02e85', '1a1a3206-4210-5ca2-a7a4-08fac4ce6b57', '0', '/exercise-media/wger-514.webp', '单臂绳索侧平举 · 动作示意', 'wger / Girl doing one arm shoulder raise', 'https://wger.de/media/exercise-images/1378/7c1fcf34-fb7e-45e7-a0c1-51f296235315.jpg', 'carlos3c', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('925ae4ed-0fb2-5626-ae27-fdd5faa7c177', '941d77dc-f3b3-55df-ae49-bd84e4623184', '0', '/exercise-media/wger-592.webp', '器械侧平举 · 动作示意', 'wger / Lateral wise', 'https://wger.de/media/exercise-images/1654/aa724a58-b3b5-4522-b278-1155416236a5.jpg', 'roneydya', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('e96f5ad7-cdf7-5dbf-a4ca-ed322ee1cd63', '1452ec8d-7ee7-594f-a600-7581d8aa57a6', '0', '/exercise-media/wger-337.webp', '哑铃前平举 · 动作示意', 'wger / Front Raises', 'https://wger.de/media/exercise-images/256/b7def5bc-2352-499b-b9e5-fff741003831.png', 'philip', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('ec77c289-3732-5b7e-a211-34dc966f29d0', '4794fe6a-777c-5d5f-ac18-b1bfc1ec4eb7', '0', '/exercise-media/wger-342.webp', '坐姿俯身哑铃飞鸟 · 动作示意', 'wger / Seated rear delt rise', 'https://wger.de/media/exercise-images/1098/fa5328a2-64cb-4afb-a283-b3d948ddaf3f.jpg', 'philip', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('dd869d30-4bc0-522e-a06d-08eddb0e72a1', '33ad50b9-9bfb-5235-aa8d-86cbb73641fd', '0', '/exercise-media/wger-214.webp', '上斜凳反向飞鸟 · 动作示意', 'wger / Incline Bench Reverse Fly', 'https://wger.de/media/exercise-images/828/2e959dab-f39b-4c7c-9063-eb43064ab5eb.png', 'cshep442', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('0e73b6e4-3a1c-546d-a4f2-7e294595eacd', 'bcb70bfc-4d11-5ff6-adbe-988513735df4', '0', '/exercise-media/wger-216.webp', '绳索反向飞鸟 · 动作示意', 'wger / Cable Rear Delt Fly', 'https://wger.de/media/exercise-images/822/74affc0d-03b6-4f33-b5f4-a822a2615f68.png', 'cshep442', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('10026c8d-d8f8-51e3-a826-1ebd3cec8b7f', 'bcb70bfc-4d11-5ff6-adbe-988513735df4', '1', '/exercise-media/wger-217.webp', '绳索反向飞鸟 · 动作示意', 'wger / Cable Rear Delt Fly', 'https://wger.de/media/exercise-images/822/6a770e5d-cd62-4754-a18c-eebe2103d7c5.png', 'cshep442', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('4f4ebfa3-a000-5de1-a27f-d685ff825edd', 'd653eb6d-ea10-5b69-a832-c4d2f46aae88', '0', '/exercise-media/wger-220.webp', '哑铃直立划船 · 动作示意', 'wger / Upright Row w/ Dumbbells', 'https://wger.de/media/exercise-images/694/119e6823-6960-4341-a9e1-aaf78d7fb57c.png', 'cshep442', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('8a76560a-5fa5-55c4-a9f2-deaea6b27745', 'd653eb6d-ea10-5b69-a832-c4d2f46aae88', '1', '/exercise-media/wger-221.webp', '哑铃直立划船 · 动作示意', 'wger / Upright Row w/ Dumbbells', 'https://wger.de/media/exercise-images/694/2e69c005-b241-4806-8557-fc5a4d5ee44d.png', 'cshep442', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('e0becc12-4537-50fd-afed-7aa448ece589', '02897161-f198-5351-aac7-724fd448bd15', '0', '/exercise-media/wger-84.webp', '杠铃俯身划船 · 动作示意', 'wger / Bent Over Rowing', 'https://wger.de/media/exercise-images/109/Barbell-rear-delt-row-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('de82aa55-d42a-57da-a98d-85c482debcf7', '02897161-f198-5351-aac7-724fd448bd15', '1', '/exercise-media/wger-90.webp', '杠铃俯身划船 · 动作示意', 'wger / Bent Over Rowing', 'https://wger.de/media/exercise-images/109/Barbell-rear-delt-row-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('25f1026d-597c-5393-a0e9-5b9cbf713c6a', '958500fb-83fa-5d44-ada4-75f9a2277f68', '0', '/exercise-media/wger-91.webp', '反握杠铃划船 · 动作示意', 'wger / Bent Over Rowing Reverse', 'https://wger.de/media/exercise-images/110/Reverse-grip-bent-over-rows-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('1bd289da-70f1-55cd-a0a2-4d11b76b9197', '958500fb-83fa-5d44-ada4-75f9a2277f68', '1', '/exercise-media/wger-92.webp', '反握杠铃划船 · 动作示意', 'wger / Bent Over Rowing Reverse', 'https://wger.de/media/exercise-images/110/Reverse-grip-bent-over-rows-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('939516bc-9427-5c8f-ac11-4194630bdffd', '240165a9-1965-5b78-a48a-e9f0817ee4a9', '0', '/exercise-media/wger-410.webp', '单臂哑铃划船 · 动作示意', 'wger / Bent Over Dumbbell Rows (Single Arm)', 'https://wger.de/media/exercise-images/81/a751a438-ae2d-4751-8d61-cef0e9292174.png', 'Franpol', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('8516ea18-38c7-5417-a81c-6533ec2a5562', '45023628-297f-58a2-a64c-17d240f0c3f1', '0', '/exercise-media/wger-459.webp', '上斜凳胸托哑铃划船 · 动作示意', 'wger / Incline Chest-Supported Dumbbell Row', 'https://wger.de/media/exercise-images/1283/e7262f70-7512-408a-8d00-4c499ef632fc.jpg', 'carlos3c', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('267102ae-f511-551c-a00d-d185c6c49f94', '4a6ccc33-a12c-52a3-aa12-2c362bfe850b', '0', '/exercise-media/wger-77.webp', 'T杠划船 · 动作示意', 'wger / Rowing, T-bar', 'https://wger.de/media/exercise-images/106/T-bar-row-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('926b44f1-f35a-5350-a83e-d1f7cbde4b72', '4a6ccc33-a12c-52a3-aa12-2c362bfe850b', '1', '/exercise-media/wger-79.webp', 'T杠划船 · 动作示意', 'wger / Rowing, T-bar', 'https://wger.de/media/exercise-images/106/T-bar-row-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('2ea0fd54-f1d7-52fc-ae97-e28f5bd83483', '206bf972-c9b8-5d98-a74c-09c859cc72e8', '0', '/exercise-media/wger-370.webp', '坐姿绳索划船 · 动作示意', 'wger / Seated Cable Row', 'https://wger.de/media/exercise-images/1117/2555c4c3-a84d-47db-b83b-cbf721f12e45.png', 'Franpol', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('662b98a1-7363-553b-aee5-8685d0428846', '206bf972-c9b8-5d98-a74c-09c859cc72e8', '1', '/exercise-media/wger-374.webp', '坐姿绳索划船 · 动作示意', 'wger / Seated Cable Row', 'https://wger.de/media/exercise-images/1117/e74255c0-67a0-4309-b78d-2d79e6ff8c11.png', 'Franpol', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('ea80d335-804e-5550-a71e-84eda60751b5', '389b4fbf-528b-57cc-a6ba-4e2cdc3e83ae', '0', '/exercise-media/wger-402.webp', '对握高位下拉 · 动作示意', 'wger / Neutral-grip chest pulldown', 'https://wger.de/media/exercise-images/1136/5778a8e9-c606-4843-89c8-9d9469eeb6e4.PNG', 'Franpol', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('ab009153-fe95-51b9-a9ed-6af6454f8bc4', '1c1c47d1-4640-5f91-a4d6-dad39783dba4', '0', '/exercise-media/wger-391.webp', '窄握高位下拉 · 动作示意', 'wger / Close-grip Lat Pull Down', 'https://wger.de/media/exercise-images/158/0d51a0f2-622f-434b-beb8-1a003c54712a.png', 'Franpol', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('7af0e3e6-7351-53cf-a79b-6c7ffb96b93c', '37b4cceb-8d7f-5354-a4af-b46a598ccc2c', '0', '/exercise-media/wger-404.webp', '上斜胸托高位下拉 · 动作示意', 'wger / Incline bench pulldown', 'https://wger.de/media/exercise-images/1138/6c35fd79-ef35-4cf3-abf5-9c969457b8d4.PNG', 'Franpol', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('7c3d5e49-00d8-534a-a420-7e110894f5cf', '5c9be836-6d0e-5035-a2b2-4fdd1e0f7572', '0', '/exercise-media/wger-323.webp', '正握引体向上 · 动作示意', 'wger / Pull-ups', 'https://wger.de/media/exercise-images/475/b0554016-16fd-4dbe-be47-a2a17d16ae0e.jpg', 'Imobard', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('cc9f1a00-d2bb-5d8f-aefa-24fedcee6275', '1b3252fe-472e-5983-a278-80540145c76c', '0', '/exercise-media/wger-73.webp', '反握引体向上 · 动作示意', 'wger / Chin Up', 'https://wger.de/media/exercise-images/152/6c1a7459-266d-491a-bd50-7cbaea2bc771.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('97a705b9-3967-5ffb-a00e-a1ce339239c7', '1b3252fe-472e-5983-a278-80540145c76c', '1', '/exercise-media/wger-75.webp', '反握引体向上 · 动作示意', 'wger / Chin Up', 'https://wger.de/media/exercise-images/152/b2c5a9f9-8beb-41f7-841c-9664d22a427e.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('caa713ed-6dfb-5799-a9d1-73099842a45a', 'b0535341-9b3b-5488-ab95-19db599f93c7', '0', '/exercise-media/wger-428.webp', '反向划船 · 动作示意', 'wger / Inverted Rows', 'https://wger.de/media/exercise-images/1198/864906ac-4ac7-4e52-a886-c6bb97950a9f.jpg', 'Gavru', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('a4ec338a-cd0f-5e81-a3ac-57769f40aef9', '6da732f7-562b-5df0-a16a-afbef60b24e1', '0', '/exercise-media/wger-272.webp', '悬吊划船 · 动作示意', 'wger / TRX Rows', 'https://wger.de/media/exercise-images/959/53a5e008-bc31-4ee0-9463-69a858c2ec18.png', 'clafal', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('9564b577-4f17-5fed-a505-1c60b1db37f5', '5cd66774-420d-5632-a877-8cb80d608a17', '0', '/exercise-media/wger-39.webp', '哑铃耸肩 · 动作示意', 'wger / Shrugs, Dumbbells', 'https://wger.de/media/exercise-images/151/Dumbbell-shrugs-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('4ff4dac3-2c58-547b-adaf-bb68581c2411', '5cd66774-420d-5632-a877-8cb80d608a17', '1', '/exercise-media/wger-585.webp', '哑铃耸肩 · 动作示意', 'wger / Shrugs, Dumbbells', 'https://wger.de/media/exercise-images/572/9e730259-1dcd-4b5e-b4cc-9ebc0cfda75c.webp', 'AlucardEvil40', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('0df9ff58-f29e-5972-acec-c0d85a7e3c49', '26863384-7f4d-57e2-a836-baa14897c1b8', '0', '/exercise-media/wger-43.webp', '杠铃耸肩 · 动作示意', 'wger / Shrugs, Barbells', 'https://wger.de/media/exercise-images/150/Barbell-shrugs-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('ae510b31-5877-5c11-a055-deb13f9544a1', '26863384-7f4d-57e2-a836-baa14897c1b8', '1', '/exercise-media/wger-44.webp', '杠铃耸肩 · 动作示意', 'wger / Shrugs, Barbells', 'https://wger.de/media/exercise-images/150/Barbell-shrugs-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('4e6f4457-5cf9-5040-af08-a516c0797357', 'af21b056-e13a-5e08-a477-7af552d5a02f', '0', '/exercise-media/wger-27.webp', '杠铃弯举 · 动作示意', 'wger / Biceps Curls With Barbell', 'https://wger.de/media/exercise-images/74/Bicep-curls-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('129be739-b110-5b13-a1a2-11eba65bbdef', 'af21b056-e13a-5e08-a477-7af552d5a02f', '1', '/exercise-media/wger-28.webp', '杠铃弯举 · 动作示意', 'wger / Biceps Curls With Barbell', 'https://wger.de/media/exercise-images/74/Bicep-curls-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('43f88660-073b-56ec-a388-d7b98b7ed7f2', '0c247bb7-0b62-5f0a-a2f6-ad69d113688b', '0', '/exercise-media/wger-23.webp', '站姿哑铃弯举 · 动作示意', 'wger / Biceps Curls With Dumbbell', 'https://wger.de/media/exercise-images/81/Biceps-curl-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('a1f4e829-7d41-55b4-a8a5-e686c8f6402f', '0c247bb7-0b62-5f0a-a2f6-ad69d113688b', '1', '/exercise-media/wger-24.webp', '站姿哑铃弯举 · 动作示意', 'wger / Biceps Curls With Dumbbell', 'https://wger.de/media/exercise-images/81/Biceps-curl-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('dc8f9f4b-bf01-54f7-afec-24ff120b3f45', '8da21e82-a754-5873-a955-c57360bf9af8', '0', '/exercise-media/wger-425.webp', '交替哑铃弯举 · 动作示意', 'wger / Alternating Biceps Curls With Dumbbell', 'https://wger.de/media/exercise-images/1192/651a4535-8210-4dbd-8f06-61d95fdd9963.png', 'Franpol', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('de7cf8f3-57a3-520b-a009-318c49b83d89', 'f374c9ae-6973-5f87-a257-dd5111a5e71b', '0', '/exercise-media/wger-93.webp', '曲杆牧师凳弯举 · 动作示意', 'wger / Preacher Curls', 'https://wger.de/media/exercise-images/193/Preacher-curl-3-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('21ba2d1c-9471-5ee8-a288-49e72b436904', 'f374c9ae-6973-5f87-a257-dd5111a5e71b', '1', '/exercise-media/wger-94.webp', '曲杆牧师凳弯举 · 动作示意', 'wger / Preacher Curls', 'https://wger.de/media/exercise-images/193/Preacher-curl-3-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('b8977f45-fafa-500c-a61f-111eb188b47f', 'a92b81a0-437b-5545-a2de-3dc8a47ba759', '0', '/exercise-media/wger-378.webp', '绳索集中弯举 · 动作示意', 'wger / Cable Concentration Curl', 'https://wger.de/media/exercise-images/1109/00b0a0bf-c14a-4f13-bb14-62c09030a1aa.png', 'Franpol', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('f79c8464-b5d0-56f3-ab06-c81af8fd5cec', 'be1509b2-00c8-54af-a010-fcf69c17aec9', '0', '/exercise-media/wger-47.webp', '哑铃锤式弯举 · 动作示意', 'wger / Hammer Curls', 'https://wger.de/media/exercise-images/86/Bicep-hammer-curl-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('db69c8bd-13b7-5300-ab1f-1fe034d977b7', 'be1509b2-00c8-54af-a010-fcf69c17aec9', '1', '/exercise-media/wger-48.webp', '哑铃锤式弯举 · 动作示意', 'wger / Hammer Curls', 'https://wger.de/media/exercise-images/86/Bicep-hammer-curl-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('5d6b9751-4828-52c1-a41a-09810d0f8262', '7d578cad-d610-56a3-ab3a-7af2985c03a2', '0', '/exercise-media/wger-51.webp', '绳索锤式弯举 · 动作示意', 'wger / Hammercurls on Cable', 'https://wger.de/media/exercise-images/138/Hammer-curls-with-rope-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('65a81606-b0bf-5ba5-ad13-2cfeedbe1f15', '7d578cad-d610-56a3-ab3a-7af2985c03a2', '1', '/exercise-media/wger-52.webp', '绳索锤式弯举 · 动作示意', 'wger / Hammercurls on Cable', 'https://wger.de/media/exercise-images/138/Hammer-curls-with-rope-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('b4c454e5-9ee7-500d-a9f6-5eb1590e38e0', 'd6b511fd-80aa-5317-a9f8-12fd2bf20b43', '0', '/exercise-media/wger-423.webp', '杠铃反握弯举 · 动作示意', 'wger / Reverse Grip Barbell Curls', 'https://wger.de/media/exercise-images/1290/c05818bf-1c81-46df-9f24-42e354265388.png', 'Franpol', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('465a82fb-a147-51e9-a61d-5633274e8a67', 'cb634316-9357-5f50-a177-0052c2c3cbbf', '0', '/exercise-media/wger-60.webp', '仰卧曲杆臂屈伸 · 动作示意', 'wger / Skullcrusher SZ-bar', 'https://wger.de/media/exercise-images/84/Lying-close-grip-triceps-press-to-chin-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('8d805412-f5dc-5c13-aa0d-3c479f48ead8', 'cb634316-9357-5f50-a177-0052c2c3cbbf', '1', '/exercise-media/wger-61.webp', '仰卧曲杆臂屈伸 · 动作示意', 'wger / Skullcrusher SZ-bar', 'https://wger.de/media/exercise-images/84/Lying-close-grip-triceps-press-to-chin-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('0e71d674-613d-5e5b-a259-db06c4b87b20', 'c22be196-25af-562a-a47c-3d7d1e72c078', '0', '/exercise-media/wger-211.webp', '双杠臂屈伸 · 动作示意', 'wger / Dips', 'https://wger.de/media/exercise-images/194/34600351-8b0b-4cb0-8daa-583537be15b0.png', 'cshep442', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('7be344fb-61ea-5c7d-ae23-f927d9911aba', '09b849b3-4264-54f4-a6cc-aa2c756e1afd', '0', '/exercise-media/wger-149.webp', '杠铃前蹲 · 动作示意', 'wger / Front Squats', 'https://wger.de/media/exercise-images/191/Front-squat-1-857x1024.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('7ccbb955-22a5-5c6e-ae03-35643b6ca3dd', '09b849b3-4264-54f4-a6cc-aa2c756e1afd', '1', '/exercise-media/wger-150.webp', '杠铃前蹲 · 动作示意', 'wger / Front Squats', 'https://wger.de/media/exercise-images/191/Front-squat-2-857x1024.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('413b4073-7f2c-511c-a516-ec7b1dfbde81', '6229f2a2-d040-5487-a7cf-0a685009ddc3', '0', '/exercise-media/wger-328.webp', '高脚杯深蹲 · 动作示意', 'wger / Dumbbell Goblet Squat', 'https://wger.de/media/exercise-images/203/1c052351-2af0-4227-aeb0-244008e4b0a8.jpeg', 'philip', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('145aaf18-b661-5f10-a6b3-b34407414c3c', '6229f2a2-d040-5487-a7cf-0a685009ddc3', '1', '/exercise-media/wger-329.webp', '高脚杯深蹲 · 动作示意', 'wger / Dumbbell Goblet Squat', 'https://wger.de/media/exercise-images/203/2ab30113-4e08-4d39-9d23-d901ce2c0971.jpeg', 'philip', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('5a967713-b3e6-59b3-ae37-a1e03a8119f0', '5952c7ad-b028-5fe5-a4ed-098f4f6bd236', '0', '/exercise-media/wger-335.webp', '徒手后撤弓步 · 动作示意', 'wger / Reverse lunges', 'https://wger.de/media/exercise-images/999/d0931eb3-8db0-4049-bb08-aa4036072056.jfif', 'philip', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('eed9be96-2c05-5f7e-a7b8-2b14ef7b04aa', '5952c7ad-b028-5fe5-a4ed-098f4f6bd236', '1', '/exercise-media/wger-336.webp', '徒手后撤弓步 · 动作示意', 'wger / Reverse lunges', 'https://wger.de/media/exercise-images/999/8548b2d2-004d-48b4-95fd-b1b25f4e53d0.jfif', 'philip', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('b13c745f-5d1a-565c-a30c-8be2f85df7df', 'ef36b485-92a5-5981-a823-04c7bf737af9', '0', '/exercise-media/wger-121.webp', '哑铃行走弓步 · 动作示意', 'wger / Dumbbell Lunges Walking', 'https://wger.de/media/exercise-images/113/Walking-lunges-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('2fb53cab-1e90-538f-a02c-68a58232fa7e', 'ef36b485-92a5-5981-a823-04c7bf737af9', '1', '/exercise-media/wger-652.webp', '哑铃行走弓步 · 动作示意', 'wger / Dumbbell Lunges Walking', 'https://wger.de/media/exercise-images/206/6ec66efd-e74f-4142-bed1-0a0ac74e3294.png', 'nishant0712', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('7327f4cf-1aa4-5a63-a604-2bb91c4ac4a2', '56b10ace-e629-5951-ac95-0c43a7ec9984', '0', '/exercise-media/wger-386.webp', '坐姿腿屈伸 · 动作示意', 'wger / Leg Extension', 'https://wger.de/media/exercise-images/369/78c915d1-e46d-4d30-8124-65d68664c3ef.png', 'Franpol', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('37ac67de-bd32-5aa0-a76c-326e65ba9a80', '6b437ae3-c5d4-5e93-ad43-af5071a58f8b', '0', '/exercise-media/wger-590.webp', '哑铃罗马尼亚硬拉 · 动作示意', 'wger / Dumbbell Romanian Deadlift', 'https://wger.de/media/exercise-images/1652/0306c8c0-70cc-45d4-92de-6fa72ceaa834.webp', 'AlucardEvil40', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('726bb2d9-4ad1-5b3c-af2a-abfd060fe615', '0df396bb-c024-5c6e-ad90-ac392df37e38', '0', '/exercise-media/wger-66.webp', '杠铃早安式 · 动作示意', 'wger / Good Morning', 'https://wger.de/media/exercise-images/1392/a02c9c7d-f42d-43e0-9946-1b99b014daee.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('8a49fa79-7b42-5143-ad11-87444d889101', '0df396bb-c024-5c6e-ad90-ac392df37e38', '1', '/exercise-media/wger-67.webp', '杠铃早安式 · 动作示意', 'wger / Good Morning', 'https://wger.de/media/exercise-images/1392/af848376-3db3-4b16-a056-4aa936d49da4.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('538d0159-43e0-58f0-ae48-f099f061acfd', '9e7cc5d1-7ec8-5f0a-a4a0-a01a3aff32c2', '0', '/exercise-media/wger-332.webp', '传统杠铃硬拉 · 动作示意', 'wger / Deadlifts', 'https://wger.de/media/exercise-images/184/1709c405-620a-4d07-9658-fade2b66a2df.jpeg', 'philip', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('13fda08b-4da8-5b78-af4f-dd9ca8971961', '44dcef7f-2e39-5012-a641-2c1a82f8d357', '0', '/exercise-media/wger-330.webp', '哑铃相扑硬拉 · 动作示意', 'wger / Dumbbell sumo deadlift', 'https://wger.de/media/exercise-images/1088/9f66b288-ce8f-4154-ba80-78fee267263c.jpg', 'philip', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('a3e56315-2b45-5e3b-a267-3f02d07477da', '64899b6d-3152-5370-afcc-cc7427e56899', '0', '/exercise-media/wger-145.webp', '架上硬拉 · 动作示意', 'wger / Rack Deadlift', 'https://wger.de/media/exercise-images/161/Dead-lifts-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('3fe45df8-90d9-5a04-a0f1-99648398762f', '64899b6d-3152-5370-afcc-cc7427e56899', '1', '/exercise-media/wger-146.webp', '架上硬拉 · 动作示意', 'wger / Rack Deadlift', 'https://wger.de/media/exercise-images/161/Dead-lifts-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('ac334186-62be-5eb5-a38e-17d0f6992bc0', 'c7826950-9e12-5018-a7e6-97fa69511469', '0', '/exercise-media/wger-179.webp', '俯卧腿弯举 · 动作示意', 'wger / Leg Curls (laying)', 'https://wger.de/media/exercise-images/154/lying-leg-curl-machine-large-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('8a0d9cdf-5717-5718-a6dd-c2ef71bb8f99', 'c7826950-9e12-5018-a7e6-97fa69511469', '1', '/exercise-media/wger-180.webp', '俯卧腿弯举 · 动作示意', 'wger / Leg Curls (laying)', 'https://wger.de/media/exercise-images/154/lying-leg-curl-machine-large-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('e6fbec80-9074-5f86-af9a-242b43c9365e', '853996cc-5dae-5f41-aa7e-4c5b71aae3e7', '0', '/exercise-media/wger-181.webp', '坐姿腿弯举 · 动作示意', 'wger / Leg Curls (sitting)', 'https://wger.de/media/exercise-images/117/seated-leg-curl-large-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('d9940e23-fb1e-5a06-a79e-e0303cf409ce', '853996cc-5dae-5f41-aa7e-4c5b71aae3e7', '1', '/exercise-media/wger-182.webp', '坐姿腿弯举 · 动作示意', 'wger / Leg Curls (sitting)', 'https://wger.de/media/exercise-images/117/seated-leg-curl-large-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('ff16c0e8-6e0a-5ce1-a1e8-acd5000aeaaa', '93172f54-0eda-5f86-ae18-86aa6ae9b00e', '0', '/exercise-media/wger-183.webp', '站姿腿弯举 · 动作示意', 'wger / Leg Curls (standing)', 'https://wger.de/media/exercise-images/118/standing-leg-curls-large-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('eaacb468-a150-5e6c-a0a0-c55846878951', '93172f54-0eda-5f86-ae18-86aa6ae9b00e', '1', '/exercise-media/wger-184.webp', '站姿腿弯举 · 动作示意', 'wger / Leg Curls (standing)', 'https://wger.de/media/exercise-images/118/standing-leg-curls-large-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('039626fb-e6d1-592a-ab2c-aadab8673590', 'f9d576af-e1d9-5ede-aa61-eee839d1ca1c', '0', '/exercise-media/wger-582.webp', '哑铃臀推 · 动作示意', 'wger / Dumbbell Hip Thrust', 'https://wger.de/media/exercise-images/1642/a81ad922-caf5-47f8-99b4-640cb0717436.webp', 'AlucardEvil40', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('a2ada1d3-9fbf-58e9-aa80-fc96a15619be', '58aff3ab-a41a-50a2-a83a-15927cb4b576', '0', '/exercise-media/wger-397.webp', '绳索后踢腿 · 动作示意', 'wger / Cable glute extension', 'https://wger.de/media/exercise-images/1131/3bcf3024-2dcc-4995-9694-55aa2c2e4a9a.png', 'Franpol', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('88722eb4-bc2f-5dc6-ad25-3ec389eff43b', '90c10c40-0d93-57d3-a93a-bfd9613f4e7d', '0', '/exercise-media/wger-11.webp', '罗马椅挺身 · 动作示意', 'wger / Hyperextensions', 'https://wger.de/media/exercise-images/128/Hyperextensions-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('b3d29fb8-e43f-5cd3-abbb-bc1099131802', '90c10c40-0d93-57d3-a93a-bfd9613f4e7d', '1', '/exercise-media/wger-12.webp', '罗马椅挺身 · 动作示意', 'wger / Hyperextensions', 'https://wger.de/media/exercise-images/128/Hyperextensions-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('3d5812a9-ea84-5a62-ac75-c9fd5f3fd606', '90bd4a2e-e90a-5426-a6cf-e409266759d6', '0', '/exercise-media/wger-412.webp', '坐姿器械背伸 · 动作示意', 'wger / Seated Back Extension Machine', 'https://wger.de/media/exercise-images/1143/6e21cb6c-da09-4bcd-b9d2-1ef75237b763.png', 'Franpol', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('989d5e15-5c60-5ceb-ac0b-0b01a4a02413', '1dbbea85-9d3f-5390-a637-36a168b0cddf', '0', '/exercise-media/wger-437.webp', '站姿器械提踵 · 动作示意', 'wger / Standing Calf Raises', 'https://wger.de/media/exercise-images/622/9a429bd0-afd3-4ad0-8043-e9beec901c81.jpeg', 'clafal', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('d82d68b5-a67d-58dd-aa91-7160b559c485', '1dbbea85-9d3f-5390-a637-36a168b0cddf', '1', '/exercise-media/wger-438.webp', '站姿器械提踵 · 动作示意', 'wger / Standing Calf Raises', 'https://wger.de/media/exercise-images/622/d6d57067-97de-462e-a8bb-15228d730323.jpeg', 'clafal', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('8c3e732b-dde4-5831-a32a-e28ca706f249', '3851d0e3-fa5a-5736-afb8-bc0444e0719e', '0', '/exercise-media/wger-560.webp', '坐姿哑铃提踵 · 动作示意', 'wger / seated-dumbbell-calf-raise', 'https://wger.de/media/exercise-images/1620/edd40e39-e337-4460-a8dd-6127d40ddd16.jpeg', 'AlucardEvil40', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('65cf4807-8f7c-5c5c-ad6b-7c87ae05f46e', '85175ebf-e00c-5b1c-a9e6-7ff9832cdebc', '0', '/exercise-media/wger-453.webp', '徒手双腿提踵 · 动作示意', 'wger / Double Leg Calf Raise', 'https://wger.de/media/exercise-images/1243/53d4fabe-c994-4907-873f-8d82813a9832.png', 'erikocobra', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('47f26c1b-0aa1-5e12-a543-6acead4f9133', '1e5c6d60-c6d3-5175-a7fe-ea9d6c5454c5', '0', '/exercise-media/wger-4.webp', '仰卧卷腹 · 动作示意', 'wger / Crunches', 'https://wger.de/media/exercise-images/91/Crunches-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('f80eb4a8-6740-594b-a821-2d253ba314eb', '8127f341-49f1-559e-a9e0-8b58c9ed8975', '0', '/exercise-media/wger-135.webp', '上斜卷腹 · 动作示意', 'wger / Incline Crunches', 'https://wger.de/media/exercise-images/56/Decline-crunch-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('7f2549ad-6e14-56d4-a141-f46deeca42d3', '8127f341-49f1-559e-a9e0-8b58c9ed8975', '1', '/exercise-media/wger-136.webp', '上斜卷腹 · 动作示意', 'wger / Incline Crunches', 'https://wger.de/media/exercise-images/56/Decline-crunch-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('a12314e6-5c1b-515d-a90b-11216a1dc532', '61ee177d-35b8-5206-ac40-c4c8d9446b4d', '0', '/exercise-media/wger-344.webp', '坐姿收膝 · 动作示意', 'wger / Seated Knee Tuck', 'https://wger.de/media/exercise-images/1105/36776818-799a-40bf-9eca-aebb3aa5008f.png', 'utkb', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('d542aa76-5015-539f-a0e1-eab13a7a1cb1', 'a90cacf2-ee77-5a03-ae46-8794de8c543d', '0', '/exercise-media/wger-147.webp', '侧向卷腹 · 动作示意', 'wger / Side Crunch', 'https://wger.de/media/exercise-images/176/Cross-body-crunch-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('4a864b78-5aa4-5bcd-a3c9-f1140efc7d3f', 'a90cacf2-ee77-5a03-ae46-8794de8c543d', '1', '/exercise-media/wger-148.webp', '侧向卷腹 · 动作示意', 'wger / Side Crunch', 'https://wger.de/media/exercise-images/176/Cross-body-crunch-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('ff64bb3e-205b-524a-aaab-4624398b871e', '492cc91d-cdec-54a4-aab3-485c2caf8a5f', '0', '/exercise-media/wger-139.webp', '仰卧举腿 · 动作示意', 'wger / Leg Raises, Lying', 'https://wger.de/media/exercise-images/125/Leg-raises-2.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('f9a1d61c-191c-58bb-af16-7d65a7f4c09b', '492cc91d-cdec-54a4-aab3-485c2caf8a5f', '1', '/exercise-media/wger-140.webp', '仰卧举腿 · 动作示意', 'wger / Leg Raises, Lying', 'https://wger.de/media/exercise-images/125/Leg-raises-1.png', 'Everkinetic', 'CC-BY-SA 3', 'https://creativecommons.org/licenses/by-sa/3.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('706b6efd-ebfb-584d-a6ac-b275e36c45ee', '07d34d00-5ddb-545f-a394-18fdad62f18e', '0', '/exercise-media/wger-346.webp', '前臂平板支撑 · 动作示意', 'wger / Plank', 'https://wger.de/media/exercise-images/458/b7bd9c28-9f1d-4647-bd17-ab6a3adf5770.png', 'utkb', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('ce4fc3ce-1912-5c6a-abd1-fe0dd934f0be', '07d34d00-5ddb-545f-a394-18fdad62f18e', '1', '/exercise-media/wger-347.webp', '前臂平板支撑 · 动作示意', 'wger / Plank', 'https://wger.de/media/exercise-images/458/902e6836-394e-458b-b94e-101d714294e2.png', 'utkb', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('a7f9c04c-18f5-5f33-aa4a-564ebd5b008c', 'ee69ccbd-3efa-5f46-a29a-67f5d7118065', '0', '/exercise-media/wger-271.webp', '鸟狗式 · 动作示意', 'wger / Quadriped Arm and Leg Raise', 'https://wger.de/media/exercise-images/957/0fd94587-6021-4763-856e-7227f5fcba2a.png', 'utkb', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('f3d57888-b86d-5af6-a89b-3ced5302e493', '16bfdf38-a80a-5104-a799-e2119f8e2744', '0', '/exercise-media/wger-334.webp', '平板支撑触肩 · 动作示意', 'wger / Plank Shoulder Taps', 'https://wger.de/media/exercise-images/1091/50c8912d-54ef-46c9-99d1-633b6196aa1e.jpg', 'clafal', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('fd7819e4-6fa4-5613-ac31-335712311a56', '835baaf5-fc9b-512e-aeca-f29d753a8aee', '0', '/exercise-media/wger-426.webp', '俄罗斯转体 · 动作示意', 'wger / Russian Twist', 'https://wger.de/media/exercise-images/1193/70ca5d80-3847-4a8c-8882-c6e9e485e29e.png', 'lion', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('aa3d17c1-5433-596d-ab34-c5160b82d2a6', '242f8324-cbbe-5fff-ac72-54345091ac58', '0', '/exercise-media/wger-333.webp', '药球俄罗斯转体 · 动作示意', 'wger / Medicine ball twist', 'https://wger.de/media/exercise-images/1089/49f51716-535d-41dd-aeb5-cff5bb906bc1.jpeg', 'clafal', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('610ab076-2ed8-5eb3-af5f-ee7bc2a3a437', 'c8f5fa5f-1338-5e05-adfe-4cff7bef24df', '0', '/exercise-media/wger-427.webp', '站姿帕洛夫推 · 动作示意', 'wger / Pallof Press', 'https://wger.de/media/exercise-images/1194/074e1766-4208-4a67-a211-9721772d99b0.png', 'prevail90', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('8313b245-f6b2-5ce1-a74b-1a542f589612', 'e959902c-6f7b-5e46-a4a6-11400c99f349', '0', '/exercise-media/wger-327.webp', '哑铃悬垂高翻 · 动作示意', 'wger / Dumbbell Hang Power Cleans', 'https://wger.de/media/exercise-images/1087/d85f4e02-b20c-457c-bdfb-0b00e2d14150.jpg', 'philip', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('3305d74f-56a7-5b7c-a017-323e66961c80', '452d3e6a-3ebf-502b-a2b2-c53b284d1471', '0', '/exercise-media/wger-331.webp', '杠铃借力推举 · 动作示意', 'wger / Push Press', 'https://wger.de/media/exercise-images/478/70a2d72c-a822-45f3-8de2-54ea85951b84.jpg', 'philip', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('f1540f79-f15d-5eb1-aa3f-d1e704835a57', 'e0c9b0bb-7301-5d8c-a922-d589cbc74c94', '0', '/exercise-media/wger-343.webp', '药球蹲起抛墙 · 动作示意', 'wger / Wall balls', 'https://wger.de/media/exercise-images/1100/ab203e0c-8220-4537-987c-871eb259d687.jpg', 'philip', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('a4a8870a-9f47-5b0c-ab0d-8139211528f6', '024ae016-5bfb-5996-a300-09e62d2debc0', '0', '/exercise-media/wger-630.webp', '髋部绕环 · 动作示意', 'wger / Hip Circles', 'https://wger.de/media/exercise-images/1862/93d993f8-1d8c-4e21-99c6-08b2fe424a17.png', 'Davidgj32', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('e56fd05a-8507-51be-ad03-80e79d83a061', '9930a0fb-d8e8-5dab-a349-3b3894f064d9', '0', '/exercise-media/wger-640.webp', '鸽式臀肌拉伸 · 动作示意', 'wger / Pigeon Stretch', 'https://wger.de/media/exercise-images/1872/df982df1-512a-4eb9-acd9-68cc1c265df6.png', 'Davidgj32', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势'),
('2631e0a2-d75c-5585-ad2c-0528092a1bc7', 'd36e00d6-0b81-556a-ac3d-ed9b4d10e93f', '0', '/exercise-media/wger-639.webp', '仰卧抱膝拉伸 · 动作示意', 'wger / Knee to Chest Stretch', 'https://wger.de/media/exercise-images/1452/85a6b9de-4eec-445b-8ebb-f1950b076aba.png', 'Davidgj32', 'CC-BY-SA 4', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en', '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势');

