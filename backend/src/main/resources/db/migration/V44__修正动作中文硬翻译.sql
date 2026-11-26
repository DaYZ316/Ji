set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- 修正动作库中文硬翻译：名称按《动作名称问题清单.csv》逐条替换；
-- 步骤文本只做精确句替换，避免误伤其他动作。V18 已执行，不修改历史迁移。

with incoming(source_id, name) as (
    values
    ('Standing_Dumbbell_Reverse_Curl', '站姿哑铃反握弯举'),
    ('Lying_Cambered_Barbell_Row', '俯卧弧形杆划船'),
    ('High_Cable_Curls', '高位绳索弯举'),
    ('Prone_Manual_Hamstring', '俯卧搭档抗阻腘绳肌弯举'),
    ('Neck_Press', '颈部推举（杠铃落至颈部）'),
    ('Step_Mill', '爬楼机'),
    ('Leverage_Chest_Press', '器械胸部推举'),
    ('Leverage_Deadlift', '器械硬拉'),
    ('Leverage_Decline_Chest_Press', '器械下斜胸部推举'),
    ('Leverage_High_Row', '器械高位划船'),
    ('Leverage_Incline_Chest_Press', '器械上斜胸部推举'),
    ('Leverage_Iso_Row', '器械划船'),
    ('Leverage_Shoulder_Press', '器械肩上推举'),
    ('Leverage_Shrug', '器械耸肩'),
    ('Barbell_Curls_Lying_Against_An_Incline', '上斜俯卧杠铃弯举'),
    ('Seated_Bent-Over_Rear_Delt_Raise', '坐姿俯身后束飞鸟'),
    ('Seated_Bent-Over_One-Arm_Dumbbell_Triceps_Extension', '坐姿俯身单臂哑铃臂屈伸'),
    ('Seated_Bent-Over_Two-Arm_Dumbbell_Triceps_Extension', '坐姿俯身双臂哑铃臂屈伸'),
    ('Barbell_Ab_Rollout', '杠铃腹肌轮前推'),
    ('Barbell_Ab_Rollout_-_On_Knees', '杠铃腹肌轮前推（跪姿）'),
    ('EZ-Bar_Skullcrusher', '曲杆仰卧臂屈伸'),
    ('Circus_Bell', '马戏团哑铃'),
    ('Shotgun_Row', '单把手低位绳索划船'),
    ('Crucifix', '十字架支撑'),
    ('Deficit_Deadlift', '赤字硬拉'),
    ('Car_Drivers', '杠铃片方向盘转体'),
    ('Keg_Load', '木桶装台'),
    ('Hyperextensions_Back_Extensions', '山羊挺身（背屈伸）'),
    ('Inverted_Row', '反向划船'),
    ('Jerk_Dip_Squat', '上挺预蹲'),
    ('Isometric_Wipers', '俯卧撑左右重心转移'),
    ('Dips_-_Chest_Version', '胸部主导双杠臂屈伸'),
    ('Dips_-_Triceps_Version', '肱三头肌主导双杠臂屈伸'),
    ('Barbell_Side_Split_Squat', '杠铃侧弓步'),
    ('Barbell_Squat_To_A_Bench', '杠铃箱式深蹲'),
    ('Depth_Jump_Leap', '跳深接跳箱'),
    ('Box_Jump_Multiple_Response', '连续跳箱'),
    ('Chest_Push_multiple_response', '跪姿胸前推球（连续）'),
    ('Chest_Push_single_response', '跪姿胸前推球（单次）'),
    ('Chest_Push_from_3_point_stance', '三点支撑胸前推球'),
    ('Chest_Push_with_Run_Release', '胸前推球接冲刺'),
    ('Low_Pulley_Row_To_Neck', '低位滑轮划船至颈'),
    ('Seated_Good_Mornings', '坐姿早安式躬身'),
    ('Squat_with_Plate_Movers', '踩杠铃片滑步深蹲'),
    ('Standing_Olympic_Plate_Hand_Squeeze', '站姿杠铃片捏握'),
    ('Weighted_Sissy_Squat', '负重西西蹲'),
    ('Fast_Skipping', '快速跳步'),
    ('Calf_Raise_On_A_Dumbbell', '脚踩哑铃提踵'),
    ('Dumbbell_Step_Ups', '哑铃登箱'),
    ('Lateral_Cone_Hops', '侧向跳越标志桶'),
    ('Clean_Pull', '高翻拉'),
    ('Snatch_Pull', '抓举拉'),
    ('Clean_from_Blocks', '垫块高翻'),
    ('Snatch_from_Blocks', '垫块抓举'),
    ('Band_Good_Morning_Pull_Through', '弹力带早安式躬身（穿腿后拉）'),
    ('Kettlebell_Pirate_Ships', '壶铃绕体摆荡'),
    ('Barbell_Rollout_from_Bench', '凳上杠铃滚轮'),
    ('Chair_Leg_Extended_Stretch', '坐姿伸腿拉伸'),
    ('Chair_Lower_Back_Stretch', '坐姿下背拉伸'),
    ('Chair_Upper_Body_Stretch', '坐姿上半身拉伸'),
    ('Calf-Machine_Shoulder_Shrug', '提踵机耸肩'),
    ('Butt_Lift_Bridge', '臀桥'),
    ('Rope_Crunch', '绳索卷腹'),
    ('Seated_One-arm_Cable_Pulley_Rows', '坐姿单臂绳索划船'),
    ('Cable_Hammer_Curls_-_Rope_Attachment', '绳索锤式弯举'),
    ('Triceps_Pushdown_-_Rope_Attachment', '肱三头肌下压（绳索把手）'),
    ('Triceps_Pushdown_-_V-Bar_Attachment', '肱三头肌下压（V型杆把手）'),
    ('Low_Cable_Crossover', '低位绳索夹胸'),
    ('Rickshaw_Carry', '框架负重行走'),
    ('Rickshaw_Deadlift', '框架硬拉')
), corrected as (
    update exercise_translation as t
    set name = incoming.name
    from incoming
    join exercise_source s on s.source = 'free-exercise-db' and s.source_id = incoming.source_id
    where t.exercise_id = s.exercise_id
      and t.locale = 'zh-CN'
    returning t.exercise_id
)
select count(*) as names_corrected from corrected;

with incoming(source_id, old_text, new_text) as (
    values
    ('Car_Drivers', '使用像把方向盘转向一侧那样的动作。', '像转方向盘一样转向一侧。'),
    ('Crucifix', '在十字架项目中，你将重量向两侧伸出，静力保持一段时间。', '十字架支撑要求双臂侧平举持重，静止保持规定时间。'),
    ('Deficit_Deadlift', '开始时准备好一个平台或杠铃片供你站立，通常高1-3英寸。', '站在一块垫板或杠铃片上，垫高1-3英寸。'),
    ('Depth_Jump_Leap', '像跳深一样略离箱缘。', '脚跟略悬于箱缘，与跳深相同。'),
    ('Hyperextensions_Back_Extensions', '俯卧在背屈伸凳上，脚踝牢牢卡在踏板垫下方。', '俯卧在山羊挺身凳上，脚踝牢牢卡在踏板垫下方。'),
    ('Isometric_Chest_Squeezes', '双手互相推挤。', '双手掌根互推。'),
    ('Keg_Load', '装运木桶时，将所需数量的木桶放在离装运台一段距离处', '装载木桶时，将所需数量的木桶放在离装载台一段距离处'),
    ('Low_Pulley_Row_To_Neck', '将绳索拉向颈部。', '将绳索拉至颈前。'),
    ('Lying_Cambered_Barbell_Row', '将曲杆放在健身凳下方。', '将弧形杆放在凳下。'),
    ('Overhead_Cable_Curl', '按训练计划规定的建议次数重复。', '按计划次数完成。'),
    ('Rope_Crunch', '跪在绳索系统前方1-2英尺处', '跪在绳索器械前1-2英尺处'),
    ('Seated_Bent-Over_Rear_Delt_Raise', '把一对哑铃放在平板凳前方，面朝前方。', '将一对哑铃放在平板凳前，凳面朝前。'),
    ('Seated_Good_Mornings', '尝试把杠铃在肩上“弯”起来。', '想象把杠铃向两侧掰弯。'),
    ('Shotgun_Row', '反转手，边拉边把掌心向上转。', '前臂旋后，掌心转向上。')
), corrected as (
    update exercise_translation as t
    set instructions = replace(t.instructions, incoming.old_text, incoming.new_text)
    from incoming
    join exercise_source s on s.source = 'free-exercise-db' and s.source_id = incoming.source_id
    where t.exercise_id = s.exercise_id
      and t.locale = 'zh-CN'
      and position(incoming.old_text in t.instructions) > 0
    returning t.exercise_id
)
select count(*) as instructions_corrected from corrected;

-- 统一同义术语：仅限官方动作的中文步骤，不触碰个人动作与英文字段。
-- 只统一“初始位置→起始姿势”。“钢索”“配重片”在器械语境下是正确叫法
-- （如“钢索塔”“配重片架/配重片堆”指器械配重，不是杠铃片），不做全局替换。
update exercise_translation
set instructions = replace(instructions, '初始位置', '起始姿势')
where locale = 'zh-CN'
  and exercise_id in (select exercise_id from exercise_source where source = 'free-exercise-db')
  and position('初始位置' in instructions) > 0;
