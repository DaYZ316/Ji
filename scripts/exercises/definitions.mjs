// 逐条整理的动作目录；每行是一种明确的动作，不按左右侧或器械品牌拆条。
// 中文说明按动作模式编写，生成时叠加器械、角度与单侧设置提示。
export const groups = []

function group(key, primary, secondary, equipment, category, recordType, instructions, tips, mistakes, rows) {
  groups.push({
    key,
    primary: primary.split(','),
    secondary: secondary ? secondary.split(',') : [],
    equipment,
    category,
    recordType,
    instructions,
    tips,
    mistakes,
    rows: rows.trim().split('\n').map((row) => {
      const [name, englishName, device, sourceId = '', note = ''] = row.split('|');
      return {
        name,
        englishName,
        equipment: (device || equipment).split(','),
        sourceId: Number(sourceId) || null,
        note: note.trim()
      }
    })
  })
}

const strength = (key, primary, secondary, equipment, instructions, tips, mistakes, rows, record = 'WEIGHT_REPS') => group(key, primary, secondary, equipment, 'STRENGTH', record, instructions, tips, mistakes, rows)

strength('chest-press', 'CHEST', 'TRICEPS,SHOULDERS', 'BARBELL,BENCH',
  '调整支撑，使双脚稳定接触地面，肩胛与躯干保持稳定。\n握稳器械，将负重有控制地降向胸部两侧，前臂尽量对准阻力方向。\n推起至手臂接近伸直，再缓慢回到起始位置。',
  '保持手腕与前臂对齐，下降深度以肩部能够稳定控制为准。\n先用轻重量确认器械轨迹与支撑位置。',
  '用胸部反弹负重，或在推起时明显耸肩。\n手腕后折、身体失去支撑，仍继续增加重量。', `
杠铃卧推|Bench Press|BARBELL,BENCH|73|杠铃降向胸部中下段，使用保护架或保护人员。
上斜杠铃卧推|Incline Bench Press - Barbell|BARBELL,BENCH|538
下斜杠铃卧推|Decline Bench Press Barbell|BARBELL,BENCH|185|先固定双腿，再解杠和回杠。
窄握杠铃卧推|Bench Press Narrow Grip|BARBELL,BENCH|76|双手略窄于常规卧推，肘部靠近躯干。
反握杠铃卧推|Reverse Grip Bench Press|BARBELL,BENCH|498|使用封闭握法和保护人员，先确认手腕能稳定控制。
暂停卧推|Pause Bench|BARBELL,BENCH|445|杠铃到达底部后主动停住，保持张力再推起。
地板杠铃卧推|Barbell Floor Press|BARBELL||上臂轻触地面即停止下降，不在地面弹起。
架上卧推|Pin Bench Press BB|BARBELL,BENCH|1436|把安全杆调到预定起始高度，每次从静止状态推起。
哑铃卧推|Benchpress Dumbbells|DUMBBELL,BENCH|75
上斜哑铃卧推|Incline Bench Press - Dumbbell|DUMBBELL,BENCH|537
下斜哑铃卧推|Decline Bench Press Dumbbell|DUMBBELL,BENCH|186
哑铃地板卧推|Dumbbell Floor Press|DUMBBELL|1084
单臂哑铃卧推|Single Arm Dumbbell Bench Press|DUMBBELL,BENCH||另一侧肩背保持贴凳，避免躯干被负重带动旋转。
交替哑铃卧推|Alternating Dumbbell Bench Press|DUMBBELL,BENCH||一侧推举时，另一侧保持稳定，按相同幅度交替。
哑铃对握卧推|Neutral Grip Dumbbell Bench Press|DUMBBELL,BENCH||双掌相对，前臂保持在哑铃下方。
哑铃挤压卧推|Dumbbell Hex Press|DUMBBELL,BENCH|1353|两只哑铃轻轻相抵，不以失控挤压换取负重。
史密斯卧推|Smith Press|SMITH,BENCH|916
史密斯上斜卧推|Incline Bench Press - MP|SMITH,BENCH|539
史密斯下斜卧推|Smith Machine Decline Bench Press|SMITH,BENCH
史密斯窄握卧推|Smith Machine Close-grip Bench Press|SMITH,BENCH|598
坐姿器械推胸|Chest Press|MACHINE|129|调节座椅，使把手位于胸部附近。
上斜器械推胸|Incline Machine Chest Press|MACHINE
下斜器械推胸|Decline Machine Chest Press|MACHINE
单臂器械推胸|Single Arm Machine Chest Press|MACHINE
站姿绳索推胸|Standing Cable Chest Press|CABLE||采用前后站姿，避免被滑轮拉向后方。
单臂绳索推胸|Single Arm Cable Chest Press|CABLE
仰卧绳索推胸|Lying Cable Chest Press|CABLE,BENCH
弹力带推胸|Resistance Band Chest Press|BAND||将弹力带可靠固定在身后胸部高度，先检查是否磨损。
健身球哑铃卧推|Stability Ball Dumbbell Chest Press|DUMBBELL,STABILITY_BALL||肩背支撑在球上，先用轻负重确认球体不会滑动。
`)
strength('chest-fly', 'CHEST', 'SHOULDERS', 'DUMBBELL,BENCH',
  '稳定躯干，手臂向两侧打开，肘部保留轻微弯曲。\n以肩关节的水平内收带动手臂向身体前方合拢。\n保持肘部角度基本不变，有控制地打开。',
  '想象用上臂抱拢，避免把飞鸟做成屈肘推举。\n打开幅度以肩部无不适且能够主动控制为准。',
  '为了拉伸感而让肩部过度后伸。\n借助甩动或大幅屈肘完成动作。', `
平板哑铃飞鸟|Fly With Dumbbells|DUMBBELL,BENCH|238
上斜哑铃飞鸟|Incline Dumbbell Fly|DUMBBELL,BENCH|308
下斜哑铃飞鸟|Fly With Dumbbells, Decline Bench|DUMBBELL,BENCH|239
高位绳索夹胸|Cable Cross-over|CABLE|323|滑轮设在肩部上方，双手向前下方合拢。
低位绳索夹胸|Low Pulley Cable Fly|CABLE|1270|滑轮设在低位，双手向前上方合拢。
中位绳索夹胸|Fly With Cable|CABLE|237|滑轮接近肩部高度，沿胸前弧线合拢。
单臂绳索夹胸|Single Arm Cable Fly|CABLE
仰卧绳索飞鸟|Lying Cable Fly|CABLE,BENCH
上斜绳索飞鸟|Incline Cable Fly|CABLE,BENCH
蝴蝶机夹胸|Butterfly|MACHINE|135|调整座椅，让上臂与器械转轴高度相符。
直臂器械夹胸|Machine Chest Fly|MACHINE|926
弹力带夹胸|Resistance Band Chest Fly|BAND
悬吊飞鸟|Suspension Chest Fly|SUSPENSION||从较直立的身体角度开始，保持全身稳定。
`)
strength('push-up', 'CHEST', 'TRICEPS,SHOULDERS,CORE', 'BODYWEIGHT',
  '双手支撑身体，收紧腹部，使头、躯干与支撑点形成稳定直线。\n屈肘下降，肘部与躯干保持自然夹角。\n通过手掌推开支撑面，身体整体上升。',
  '让胸部靠近支撑面，避免只伸头或下沉髋部。\n根据能力选择适当支撑高度。',
  '塌腰、抬臀，或肘部向两侧过度张开。\n下降失控，靠关节末端反弹。', `
标准俯卧撑|Push-up
跪姿俯卧撑|Knee Push-ups||1218|膝盖着地，膝至肩保持稳定直线。
上斜俯卧撑|Push-Ups Incline|BODYWEIGHT,BENCH|1111|双手放在稳定的抬高支撑面上。
下斜俯卧撑|Push-Ups Decline|BODYWEIGHT,BENCH|1112|双脚放在稳定支撑面，保持骨盆水平。
窄距俯卧撑|Close-grip Press-ups||1086
钻石俯卧撑|Diamond Push Ups||386|双手靠近但不强求手指接触，以手腕舒适为准。
宽距俯卧撑|Wide Grip Push-up
支架俯卧撑|Push-Ups Parallettes|PARALLETTES|1113|握紧稳定支架，下降不超过肩部可控制幅度。
吊环俯卧撑|Ring Push-up|RINGS
悬吊俯卧撑|Suspension Push-up|SUSPENSION
弹力带俯卧撑|Banded Push-up|BAND,BODYWEIGHT||弹力带绕过背部并稳固压在双手下方。
负重俯卧撑|Weighted Push-up|PLATE,BODYWEIGHT||由同伴稳定负重，避免杠铃片滑向颈部。
单臂俯卧撑|One Armed Push-ups||1293|扩大双脚支撑，避免旋转躯干来缩短动作。
弓箭手俯卧撑|Archer Push-up
交替侧移俯卧撑|Side to Side Push Ups||583
释放双手俯卧撑|Hand Release Push-up|| |胸腹轻触地面后短暂抬手，重新建立支撑再推起。
击掌俯卧撑|Clapping Push-up|| |轻柔落地，若无法控制冲击则改回普通俯卧撑。
爆发俯卧撑|Plyometric Push-up
蜘蛛俯卧撑|Spiderman Push-up|| |下降时一侧膝盖向同侧肘部靠近。
旋转俯卧撑|Push-up Rotations||985
印式俯卧撑|Hindu Pushups||1080
伪俄挺俯卧撑|Pseudo Planche Push-up||1284|肩部略前移，先确认手腕耐受，不追求过大前倾。
墙面俯卧撑|Wall Pushup||713
暂停俯卧撑|Paused Push-up
`, 'BODYWEIGHT_REPS')
strength('vertical-press', 'SHOULDERS', 'TRICEPS,CORE', 'DUMBBELL',
  '从肩部附近持稳负重，腹部收紧，避免肋骨过度上翻。\n沿可控制的轨迹向上推起，让前臂保持在负重下方。\n接近伸直后平稳下放到肩部附近。',
  '让肩胛随手臂自然向上转动，不强行把肩膀一直压下。\n选择肩部无不适的握法与活动范围。',
  '靠大幅后仰或腰椎伸展推起负重。\n手腕塌陷或头部前伸躲避器械。', `
站姿杠铃推举|Overhead Press|BARBELL|687
坐姿杠铃推举|Seated Barbell Shoulder Press|BARBELL,BENCH
站姿哑铃推举|Standing Dumbbell Shoulder Press
坐姿哑铃推举|Shoulder Press Dumbbells|DUMBBELL,BENCH|567
阿诺德推举|Arnold Shoulder Press|DUMBBELL,BENCH|20|由掌心朝向自己开始，平稳旋转并推起，避免强扭肩部。
单臂哑铃推举|Single Arm Dumbbell Shoulder Press
交替哑铃推举|Alternating Dumbbell Shoulder Press
对握哑铃推举|Neutral Grip Dumbbell Shoulder Press
Z字坐姿推举|Z Press|BARBELL||坐在地面，双腿向前伸展，躯干保持直立。
哑铃Z字推举|Dumbbell Z Press
史密斯坐姿推举|Shoulder Press on Multi Press|SMITH,BENCH|569
器械推肩|Shoulder Press on Machine|MACHINE|543
单臂器械推肩|Single Arm Machine Shoulder Press|MACHINE
站姿绳索推肩|Standing Cable Shoulder Press|CABLE
半跪姿绳索推肩|Half Kneeling Cable Shoulder Press|CABLE
弹力带推肩|Resistance Band Shoulder Press|BAND
单臂壶铃推举|Single Kettlebell Press|KETTLEBELL
双壶铃推举|Double Kettlebell Press|KETTLEBELL
壶铃底朝上推举|Bottoms Up Kettlebell Press|KETTLEBELL||壶铃底朝上，从很轻的负重开始保持手腕稳定。
半跪姿地雷架推举|Half Kneeling Landmine Press|LANDMINE
站姿地雷架推举|Landmine Press|LANDMINE|346
双手地雷架推举|Two Hand Landmine Press|LANDMINE
半跪姿哑铃推举|Half Kneeling Dumbbell Press
`)
strength('shoulder-raise', 'SHOULDERS', '', 'DUMBBELL',
  '轻握器械并稳定躯干，手肘略微弯曲。\n由肩部带动上臂抬起，保持负重远离躯干但不过度耸肩。\n在能够控制的位置停止，再慢慢下放。',
  '侧平举沿身体两侧略向前的平面抬起，前平举沿身体前方抬起。\n轻负重下控制下降比抬高重量更重要。',
  '通过腰部摆动甩起负重。\n抬臂时手腕过度弯折或肩部出现挤压感仍继续。', `
站姿哑铃侧平举|Lateral Raises||348
坐姿哑铃侧平举|Seated Dumbbell Side Lateral|DUMBBELL,BENCH|918
单臂哑铃侧平举|Single Arm Dumbbell Lateral Raise
侧卧哑铃侧平举|Side Lying Dumbbell Lateral Raise|DUMBBELL,BENCH
倾身哑铃侧平举|Lean Away Dumbbell Lateral Raise
单臂绳索侧平举|Cable Lateral Raises Single Arm|CABLE|1378
背后绳索侧平举|Behind Back Cable Lateral Raise|CABLE
仰卧绳索侧平举|Lying Cable Lateral Raise|CABLE,BENCH
器械侧平举|Machine Lateral Raise|MACHINE
弹力带侧平举|Band Lateral Raise|BAND
哑铃前平举|Front Raises||256
交替哑铃前平举|Alternating Dumbbell Front Raise
杠铃前平举|Barbell Front Raise|BARBELL
杠铃片前平举|Front Raises with Plates|PLATE|254
绳索前平举|Straight Bar Cable Front Raise|CABLE|917
绳索绳把前平举|Rope Cable Front Raise|CABLE
单臂绳索前平举|Single Arm Cable Front Raise|CABLE
弹力带前平举|Band Front Raise|BAND
哑铃斜向平举|Dumbbell Scaption
上斜俯卧Y字平举|Incline Prone Y Raise|DUMBBELL,BENCH||俯卧支撑，上臂沿Y字方向轻轻抬起，避免仰头。
绳索Y字平举|Cable Y Raise|CABLE
`)
strength('rear-delt', 'SHOULDERS', 'BACK', 'DUMBBELL',
  '让胸廓和骨盆保持稳定，双臂在身体前方自然下垂。\n肘部略弯，以肩部带动双臂向两侧打开。\n停在肩部能控制的位置，再缓慢合拢。',
  '保持后颈自然延长，动作以肩部水平外展为主。\n胸部有支撑时不要靠抬胸增加幅度。',
  '用大幅屈肘把动作做成划船。\n耸肩、甩动躯干或为了抬得更高而过度后伸。', `
俯身哑铃反向飞鸟|Bent-over Lateral Raises||82
坐姿俯身哑铃飞鸟|Seated Rear Delt Raise|DUMBBELL,BENCH|1098
上斜凳反向飞鸟|Incline Bench Reverse Fly|DUMBBELL,BENCH|828
单臂哑铃反向飞鸟|Single Arm Dumbbell Reverse Fly
蝴蝶机反向飞鸟|Butterfly Reverse|MACHINE|139
绳索反向飞鸟|Cable Rear Delt Fly|CABLE|822
单臂绳索反向飞鸟|Single Arm Cable Reverse Fly|CABLE
弹力带拉开|Band Pull-aparts|BAND|1380
悬吊反向飞鸟|TRX Reverse Fly|SUSPENSION
俯卧T字抬臂|Prone T Raise|BODYWEIGHT,BENCH
`)
strength('upright-row', 'SHOULDERS', 'BACK,BICEPS', 'BARBELL',
  '站稳并握住身体前方的器械。\n沿身体前方提拉，上臂向两侧抬起，负重保持靠近身体。\n在肩部舒适的高度停止，缓慢下降。',
  '无需把手肘抬到很高，按自身肩关节可用范围调整。\n保持手腕中立与躯干稳定。',
  '把杠铃硬拉到下巴，或以耸肩和后仰代偿。\n出现肩部不适仍强求幅度。', `
杠铃直立划船|Barbell Upright Row
曲杆直立划船|Upright Row SZ-bar|BARBELL|693
哑铃直立划船|Upright Row w Dumbbells|DUMBBELL|694
史密斯直立划船|Upright Row on Multi Press|SMITH|691
绳索直立划船|Cable Upright Row|CABLE
壶铃直立划船|Kettlebell Upright Row|KETTLEBELL
`)
strength('row', 'BACK', 'BICEPS,SHOULDERS', 'BARBELL',
  '稳定脊柱和骨盆，肩部允许自然向前伸展。\n以肘部向后移动带动器械靠近下胸或腰侧。\n保持躯干位置，缓慢伸臂回到起点。',
  '让肩胛随动作自然前伸、后收，不靠大幅耸肩提拉。\n选择能保持躯干稳定的负重。',
  '反复起身、后仰或扭腰借力。\n只用手腕卷起器械，忽略上臂的移动。', `
杠铃俯身划船|Bent Over Rowing||83
反握杠铃划船|Bent Over Rowing Reverse||84
潘德雷划船|Pendelay Rows||448|每次将杠铃放回地面，重新稳定躯干再拉起。
杠铃胸托划船|Barbell Seal Row|BARBELL,BENCH
哑铃俯身划船|Bent Over Dumbbell Row|DUMBBELL
单臂哑铃划船|Bent Over Dumbbell Rows Single Arm|DUMBBELL,BENCH|81
上斜凳胸托哑铃划船|Incline Chest-Supported Dumbbell Row|DUMBBELL,BENCH|1283
平凳俯卧哑铃划船|Dumbbell Seal Row|DUMBBELL,BENCH
哑铃对握划船|Neutral Grip Dumbbell Row|DUMBBELL
哑铃后束划船|Dumbbell Rear Delt Row|DUMBBELL|1227|肘部向两侧打开，负重拉向上胸两侧。
海姆斯划船|Helms Row|DUMBBELL,BENCH|1303
T杠划船|Rowing T-bar|LANDMINE|513
胸托T杠划船|Chest Supported T Bar Row|MACHINE
单臂地雷架划船|Single Arm Landmine Row|LANDMINE
梅多斯划船|Meadows Row|LANDMINE|1304|侧向站在地雷架末端旁，髋部保持稳定。
坐姿绳索划船|Seated Cable Row|CABLE|1117
窄握坐姿绳索划船|Long-Pulley Narrow|CABLE|395
宽握坐姿绳索划船|Wide Grip Cable Row|CABLE
反握坐姿绳索划船|Underhand Seated Cable Row|CABLE
单臂坐姿绳索划船|Single Arm Seated Cable Row|CABLE
站姿单臂绳索划船|Standing Single Arm Cable Row|CABLE
半跪姿绳索划船|Half Kneeling Cable Row|CABLE
高位绳索划船|High Cable Row|CABLE
上斜胸托绳索划船|Incline Chest Supported Cable Row|CABLE,BENCH
坐姿器械划船|Seated Machine Row|MACHINE
单臂器械划船|Single Arm Machine Row|MACHINE
高位器械划船|Machine High Row|MACHINE
低位器械划船|Machine Low Row|MACHINE
史密斯俯身划船|Smith Machine Bent Over Row|SMITH
反握史密斯划船|Reverse Grip Smith Row|SMITH
弹力带坐姿划船|Seated Band Row|BAND
站姿弹力带划船|Standing Band Row|BAND
单臂壶铃划船|Single Arm Kettlebell Row|KETTLEBELL
双壶铃俯身划船|Double Kettlebell Row|KETTLEBELL
`)
strength('pulldown', 'BACK', 'BICEPS,FOREARMS', 'CABLE',
  '调节坐垫与压腿垫，稳住骨盆和躯干。\n从手臂上举开始，让肘部向身体两侧或前侧下降。\n把手靠近上胸后停住，控制手臂伸回上方。',
  '躯干只保留小幅自然后倾，保持胸廓稳定。\n让上臂完成移动，不用手腕把把手卷向身体。',
  '向后大幅甩动，把下拉做成划船。\n把横杆拉向颈后或用头部前伸迎接把手。', `
宽握高位下拉|Wide-grip Pulldown||723
对握高位下拉|Neutral-grip Chest Pulldown||1136
窄握高位下拉|Close-grip Lat Pull Down||158
反握高位下拉|Underhand Lat Pull Down||684
单臂高位下拉|Single Arm Lat Pulldown
半跪姿单臂下拉|Half Kneeling Single Arm Pulldown|| |一膝跪地，保持骨盆朝前，避免侧屈借力。
V把高位下拉|V-Bar Pulldown||695
绳把高位下拉|Rope Lat Pulldown
器械高位下拉|Machine Lat Pulldown|MACHINE
单臂器械高位下拉|Single Arm Machine Pulldown|MACHINE
反向坐姿器械下拉|Reverse Seated Machine Pulldown|MACHINE
弹力带高位下拉|Band Lat Pulldown|BAND
跪姿弹力带下拉|Kneeling Band Pulldown|BAND
上斜胸托高位下拉|Incline Bench Pulldown|CABLE,BENCH|1138
`)
strength('pull-up', 'BACK', 'BICEPS,FOREARMS,CORE', 'PULL_UP_BAR',
  '握稳横杆，建立肩部主动支撑，躯干保持稳定。\n让肘部向下移动，将身体拉近横杆。\n控制下降至可保持肩部稳定的位置。',
  '保持下巴自然，不以伸颈来假装越过横杆。\n先掌握可控制的动作，再增加负重或减少辅助。',
  '大幅摆腿或猛甩髋部。\n从高位突然坠落，失去肩部控制。', `
正握引体向上|Pull-ups||475
反握引体向上|Chin Up||152
对握引体向上|Neutral Grip Pull-up
宽握引体向上|Wide Grip Pull-up
吊环引体向上|Ring Pull-up|RINGS
弹力带辅助引体向上|Band Assisted Pull-up|BAND,PULL_UP_BAR
器械辅助引体向上|Pull Ups on Machine|MACHINE|477
负重引体向上|Weighted Pull-up|PULL_UP_BAR,PLATE
负重反握引体向上|Weighted Chin-up|PULL_UP_BAR,PLATE
离心引体向上|Negative Pull-up|| |借助踏台到达高位，用可控制的速度下降。
暂停引体向上|Paused Pull-up
胸触杠引体向上|Chest To Bar Pull-up
弓箭手引体向上|Archer Pull-up
侧身交替引体向上|Commando Pull-ups||980
毛巾引体向上|Towel Pull-up|PULL_UP_BAR,ROPE
`, 'BODYWEIGHT_REPS')
strength('inverted-row', 'BACK', 'BICEPS,CORE', 'BODYWEIGHT,PULL_UP_BAR',
  '握住固定横杆或吊环，脚跟支撑，身体保持直线。\n屈肘把胸部拉向支撑点。\n慢慢伸臂，维持腹部张力与骨盆位置。',
  '身体越水平，难度通常越高；先用较直立的角度练习。\n让肩胛随手臂移动。',
  '塌腰或用髋部突然上顶。\n只把头伸向支撑点而胸部不移动。', `
反向划船|Inverted Rows||1198
反握反向划船|Underhand Inverted Row
脚抬高反向划船|Feet Elevated Inverted Row|PULL_UP_BAR,BENCH
吊环划船|Ring Row|RINGS
悬吊划船|TRX Rows|SUSPENSION|959
单臂悬吊划船|Single Arm Suspension Row|SUSPENSION
毛巾反向划船|Towel Inverted Row|PULL_UP_BAR,ROPE
`, 'BODYWEIGHT_REPS')
strength('pullover', 'BACK', 'CHEST,TRICEPS', 'DUMBBELL,BENCH',
  '稳定胸廓，手肘保留轻微弯曲。\n让上臂沿肩关节可控制的弧线移动，带动负重从头顶方向回到躯干前方。\n保持肘部角度，慢慢返回。',
  '动作主要发生在肩关节，不靠屈伸肘部完成。\n避免肋骨上翻来追求过大的头顶幅度。',
  '腰部过度伸展或把负重快速甩过头顶。\n肘部反复大幅弯曲，变成臂屈伸。', `
哑铃直臂上拉|Pullover||1273
横凳哑铃上拉|Cross-Bench Dumbbell Pullovers||161
杠铃直臂上拉|Barbell Pullover|BARBELL,BENCH
绳索直杆直臂下压|Straight-arm Pull Down bar Attachment|CABLE|628
绳索绳把直臂下压|Straight-arm Pull Down rope Attachment|CABLE|629
单臂绳索直臂下压|Single Arm Straight Arm Pulldown|CABLE
器械直臂上拉|Pullover Machine|MACHINE|1384
弹力带直臂下压|Band Straight Arm Pulldown|BAND
`)
strength('face-pull', 'SHOULDERS', 'BACK', 'CABLE',
  '把滑轮调整到脸部附近高度，双手握住绳把。\n稳定躯干，将绳把拉向额头两侧，肘部自然向外打开。\n缓慢伸臂回位，保持颈部放松。',
  '手与肘部配合移动，按肩部舒适程度加入外旋。\n负重以能控制肩胛和上臂为准。',
  '后仰甩动或用头部迎向绳把。\n过度耸肩、拱腰。', `
站姿绳索面拉|Facepull||222
坐姿绳索面拉|Seated Cable Face Pull|CABLE,BENCH
跪姿绳索面拉|Kneeling Cable Face Pull
弹力带面拉|Band Face Pull|BAND
悬吊面拉|TRX Face Pull|SUSPENSION
`)
strength('shrug', 'BACK', 'FOREARMS', 'DUMBBELL',
  '双脚站稳，手臂自然下垂，握紧负重。\n肩胛向上抬起，手肘保持自然伸直。\n停顿后慢慢放下肩部。',
  '以肩胛上提为主，颈部保持自然。\n负重不要妨碍稳定握持。',
  '绕肩画圈，或前后猛甩肩部。\n靠弯肘和颈部前伸增加幅度。', `
哑铃耸肩|Shrugs Dumbbells||572
杠铃耸肩|Shrugs Barbells|BARBELL|571
史密斯耸肩|Shrugs on Multipress|SMITH|575
六角杠耸肩|Trap Bar Shrug|TRAP_BAR
器械耸肩|Machine Shrug|MACHINE
绳索耸肩|Cable Shrug|CABLE
上斜凳俯卧耸肩|Incline Prone Dumbbell Shrug|DUMBBELL,BENCH
坐姿绳索肩胛后缩|Seated Cable Mid Trap Shrug|CABLE|922|保持肘部接近伸直，以肩胛前伸后收完成动作。
`)
strength('curl', 'BICEPS', 'FOREARMS', 'DUMBBELL',
  '握稳负重，上臂保持在选定位置，躯干稳定。\n以肘关节屈曲将负重举向肩部。\n保持上臂位置，有控制地伸肘下降。',
  '保持手腕自然，不用屈腕代替弯举。\n下降到能够主动控制的位置，不强行锁死肘部。',
  '摆腰、挺髋或耸肩甩起负重。\n负重下降失控，上臂反复前后移动。', `
杠铃弯举|Biceps Curls With Barbell|BARBELL|91
曲杆弯举|Biceps Curls With SZ-bar|BARBELL|94
站姿哑铃弯举|Biceps Curls With Dumbbell||92
坐姿哑铃弯举|Seated Dumbbell Curls|DUMBBELL,BENCH|1289
交替哑铃弯举|Alternating Biceps Curls With Dumbbell||1192
上斜哑铃弯举|Dumbbell Incline Curl|DUMBBELL,BENCH|204|背部靠住上斜凳，让上臂自然垂向地面。
哑铃集中弯举|Dumbbell Concentration Curl|DUMBBELL,BENCH|202|上臂靠住大腿内侧，避免用大腿顶起负重。
哑铃拖拉弯举|Dumbbell Drag Curls||1224|手肘适度后移，使哑铃贴近躯干上升。
杠铃拖拉弯举|Barbell Drag Curl|BARBELL
蜘蛛弯举|Dumbbell Spider Curl|DUMBBELL,BENCH||胸部支撑在上斜凳上，让手臂垂直下垂。
杠铃蜘蛛弯举|Barbell Spider Curl|BARBELL,BENCH
曲杆牧师凳弯举|Preacher Curls|BARBELL,BENCH|465
单臂牧师凳弯举|Single-arm Preacher Curl|DUMBBELL,BENCH|584
哑铃牧师凳弯举|Dumbbells on Scott Machine|DUMBBELL,BENCH|208
器械弯举|Biceps Curl Machine|MACHINE|1424
绳索直杆弯举|Straight Bar Cable Curls|CABLE|912
绳索曲杆弯举|Cable EZ Bar Curl|CABLE
单臂绳索弯举|Single Arm Cable Curl|CABLE
高位绳索弯举|High Cable Curl|CABLE
绳索集中弯举|Cable Concentration Curl|CABLE|1109
背后绳索弯举|Behind Back Cable Curl|CABLE
仰卧绳索弯举|Lying Cable Curl|CABLE,BENCH
绳索牧师凳弯举|Cable Preacher Curl|CABLE,BENCH
弹力带弯举|Resistance Band Curl|BAND
单臂壶铃弯举|One-handed Kettlebell Curls|KETTLEBELL|975
双手壶铃弯举|Curl With Kettlebell Two Hands|KETTLEBELL|974
佐特曼弯举|Zottman Curl|| |掌心向上举起，顶部转为掌心向下后控制下降。
`)
strength('hammer-curl', 'BICEPS', 'FOREARMS', 'DUMBBELL',
  '双掌相对握住负重，上臂靠近躯干或固定在支撑上。\n屈肘抬起负重，保持拇指朝上的对握方向。\n缓慢伸肘，回到起始位置。',
  '避免在抬起过程中屈腕或扭动手腕。\n保持肘部位置与躯干稳定。',
  '甩动负重，或用肩部前举代替屈肘。\n手腕松散，负重向两侧偏移。', `
哑铃锤式弯举|Hammer Curls||272
交替锤式弯举|Alternating Hammer Curl
交叉锤式弯举|Cross Body Hammer Curl
上斜锤式弯举|Incline Hammer Curl|DUMBBELL,BENCH
牧师凳锤式弯举|Preacher Hammer Curl|DUMBBELL,BENCH
绳索锤式弯举|Hammercurls on Cable|CABLE|275
弹力带锤式弯举|Band Hammer Curl|BAND
`)
strength('reverse-curl', 'FOREARMS', 'BICEPS', 'BARBELL',
  '掌心向下握稳器械，上臂保持稳定。\n屈肘抬起负重，手腕保持平直。\n慢慢伸肘下降，不让负重把手腕压弯。',
  '使用比普通弯举更轻的重量，保持前臂控制。',
  '靠摆腰或翻腕完成动作。', `
杠铃反握弯举|Reverse Grip Barbell Curls||1290
曲杆反握弯举|Reverse EZ Bar Curl
哑铃反握弯举|Reverse Dumbbell Curl|DUMBBELL
绳索反握弯举|Overhand Cable Curl|CABLE|439
牧师凳反握弯举|Reverse Preacher Curl|BARBELL,BENCH|913
`)
strength('triceps-extension', 'TRICEPS', '', 'DUMBBELL',
  '握稳器械，固定上臂位置，肘部自然朝向前方。\n屈肘让负重进入可控制的伸展位置。\n伸肘推回起点，避免靠肩部摆动。',
  '肘部不必强行并拢，以肩肘舒适的路径为准。\n下放阶段保持主动控制，避免负重压向头部。',
  '手肘反复大幅向外散开或上臂前后摆动。\n锁死肘部反弹，或腰部过度后仰。', `
坐姿双手哑铃颈后臂屈伸|Seated Dumbbell Overhead Triceps Extension|DUMBBELL,BENCH
站姿双手哑铃臂屈伸|Standing Dumbbell Overhead Triceps Extension
单臂哑铃颈后臂屈伸|Single Arm Dumbbell Overhead Extension
仰卧哑铃臂屈伸|Skullcrusher Dumbbells|DUMBBELL,BENCH|245
仰卧曲杆臂屈伸|Skullcrusher SZ-bar|BARBELL,BENCH|246
上斜凳臂屈伸|Incline Skull Crush|BARBELL,BENCH|911
下斜凳臂屈伸|Decline Skullcrusher|BARBELL,BENCH
仰卧绳索臂屈伸|Lying Cable Triceps Extension|CABLE,BENCH
绳索绳把过顶臂屈伸|Rope Overhead Cable Triceps Extension|CABLE
绳索直杆过顶臂屈伸|Straight Bar Overhead Triceps Extension|CABLE
单臂绳索过顶臂屈伸|Single Arm Cable Overhead Extension|CABLE
坐姿器械臂屈伸|Triceps on Machine|MACHINE|661
弹力带过顶臂屈伸|Band Overhead Triceps Extension|BAND
地板哑铃臂屈伸|Dumbbell Floor Triceps Extension
滚动哑铃臂屈伸|Rolling Dumbbell Triceps Extension|DUMBBELL,BENCH||先伸肘，再允许上臂小幅回位，不让哑铃撞向肩部。
`)
strength('pushdown', 'TRICEPS', '', 'CABLE',
  '面对高位滑轮站稳，握住把手，上臂靠近躯干。\n保持上臂不动，伸肘将把手压向大腿前方。\n屈肘缓慢回位，避免肩部被向前拉动。',
  '保持手腕自然，末端轻轻伸直，不用身体重量压把手。',
  '耸肩、后仰或整条手臂前后摆动。', `
直杆绳索下压|Triceps Extensions on Cable With Bar||660
绳把绳索下压|Tricep Pushdown on Cable||805
V把绳索下压|V Bar Triceps Pushdown
单臂绳索下压|One Arm Triceps Extensions on Cable||803
反握绳索下压|Reverse Grip Triceps Pushdown
单臂交叉绳索下压|Cross Body Cable Triceps Extension
弹力带下压|Band Triceps Pushdown|BAND
`)
strength('kickback', 'TRICEPS', '', 'DUMBBELL',
  '躯干前倾并保持稳定，上臂抬至接近躯干方向。\n保持上臂位置，向后伸直肘部。\n控制屈肘回位，不让肩部前后摆动。',
  '使用轻重量，在伸肘末端短暂停住。',
  '甩动上臂或扭转躯干，负重下降失控。', `
单臂哑铃俯身臂屈伸|Tricep Dumbbell Kickback||655
双臂哑铃俯身臂屈伸|Double Dumbbell Triceps Kickback
胸托哑铃臂屈伸|Chest Supported Triceps Kickback|DUMBBELL,BENCH
绳索俯身臂屈伸|Cable Triceps Kickback|CABLE
弹力带俯身臂屈伸|Band Triceps Kickback|BAND
`)
strength('dip', 'TRICEPS', 'CHEST,SHOULDERS', 'PARALLETTES',
  '握稳支撑，肩部保持主动控制，身体离开地面。\n屈肘下降到肩部可承受的范围。\n伸肘推起身体，保持动作平稳。',
  '下降幅度由肩部可用范围决定，不强求上臂低于水平。\n先掌握支撑与下降，再增加负重。',
  '在底部反弹或肩部向前失去控制。\n负重过大导致脚蹬地或摆动。', `
双杠臂屈伸|Dips||194
负重双杠臂屈伸|Weighted Dips|PARALLETTES,PLATE
器械辅助双杠臂屈伸|Triceps Dips Assisted|MACHINE|1372
吊环臂屈伸|Ring Dips|RINGS|501
凳上臂屈伸|Bench Dips|BENCH||双手支撑凳边，避免肩部过度后伸。
器械坐姿下压|Seated Dip Machine|MACHINE
弹力带辅助双杠臂屈伸|Band Assisted Dips|BAND,PARALLETTES
`, 'BODYWEIGHT_REPS')
strength('squat', 'QUADRICEPS,GLUTES', 'CORE,HAMSTRINGS', 'BARBELL',
  '建立稳定的全脚掌支撑，收紧躯干。\n髋与膝共同弯曲，下蹲至能够保持平衡和脊柱控制的深度。\n沿原路径站起，膝盖随脚尖方向移动。',
  '深度以个人活动范围与控制能力为准，脚跟保持稳定接触。\n负重深蹲使用合适的安全杆或保护架。',
  '脚跟抬起、膝盖突然内扣，或腰背失去控制。\n在底部松掉张力，靠反弹完成动作。', `
杠铃高杠深蹲|High Bar Back Squat
杠铃低杠深蹲|Low Bar Back Squat
杠铃前蹲|Front Squats||257|杠铃稳定放在前三角肌附近，肘部抬起，不用手腕承重。
高脚杯深蹲|Dumbbell Goblet Squat|DUMBBELL|203
壶铃高脚杯深蹲|Kettlebell Goblet Squat|KETTLEBELL
双哑铃前蹲|Double Dumbbell Front Squat|DUMBBELL
双壶铃前蹲|Double Kettlebell Front Squat|KETTLEBELL|1361
徒手深蹲|Bodyweight Squat|BODYWEIGHT|615
相扑深蹲|Sumo Squats|DUMBBELL|632|采用较宽站距，膝盖与脚尖保持一致方向。
箱式深蹲|Box Squat|BARBELL,BOX|977|轻触稳定箱面后起身，避免向后坐倒或完全放松。
暂停深蹲|Paused Squat
架上深蹲|Pin Squat||1437|安全杆设置在能稳定起身的高度，每次从静止建立张力。
史密斯深蹲|Squats on Multipress|SMITH|341
史密斯前蹲|Smith Machine Front Squat|SMITH
哈克深蹲|Hack Squats|MACHINE|1414
反向哈克深蹲|Reverse Hack Squat|MACHINE||面向靠垫，按器械说明固定肩部与双脚。
腰带深蹲|Belt Squat|MACHINE||腰带固定于骨盆附近，扶手仅用于平衡。
摆式深蹲|Pendulum Squat|MACHINE
杠铃哈克深蹲|Barbell Hack Squats||43|杠铃位于双腿后方，先确认手臂与器械不会卡住。
泽奇深蹲|Zercher Squat|| |杠铃放在肘窝，躯干收紧，不以圆背换取深度。
地雷架深蹲|Landmine Squat|LANDMINE
地雷架哈克深蹲|Landmine Hack Squat|LANDMINE
抱片深蹲|Plate Squat|PLATE
弹力带深蹲|Resistance Band Squat|BAND
西班牙深蹲|Spanish Squat|BAND||把弹力带可靠固定在身前并绕过双膝后侧，躯干较直立地下蹲，不让带体滑脱。
弹力带辅助深蹲|Band Assisted Squat|BAND,BODYWEIGHT
悬吊辅助深蹲|TRX Assisted Squat|SUSPENSION
脚跟垫高深蹲|Heel Elevated Squat|DUMBBELL,PLATE||脚跟放在稳定斜台或薄垫上，避免松动堆叠。
颈后安全杠深蹲|Safety Bar Squat|BARBELL
西西深蹲|Sissy Squat|BODYWEIGHT||扶稳支撑，膝部逐渐前移，以能控制的范围练习。
过顶深蹲|Overhead Squat|BARBELL|441|先确认肩踝活动度，保持负重位于稳定支撑范围。
`)
strength('split-squat', 'QUADRICEPS,GLUTES', 'HAMSTRINGS,CORE', 'DUMBBELL',
  '采用前后站姿，双脚之间保留横向间距，稳定骨盆。\n屈髋屈膝垂直下降，后膝靠近地面但不撞击。\n以前脚主动发力站起，两侧分别练习。',
  '前脚保持全脚掌支撑，步距以能稳定下降为准。\n先建立平衡，再增加负重。',
  '双脚站成一条线、膝盖内扣或骨盆旋转。\n靠后脚猛蹬把身体推向前方。', `
徒手分腿蹲|Bodyweight Split Squat|BODYWEIGHT
哑铃分腿蹲|Dumbbell Split Squat||1366
杠铃分腿蹲|Barbell Split Squat|BARBELL
壶铃前架分腿蹲|Kettlebell Front Rack Split Squat|KETTLEBELL
保加利亚分腿蹲|Bulgarian Split Squat|DUMBBELL,BENCH
徒手保加利亚分腿蹲|Bodyweight Bulgarian Split Squat|BODYWEIGHT,BENCH
杠铃保加利亚分腿蹲|Barbell Bulgarian Split Squat|BARBELL,BENCH
史密斯保加利亚分腿蹲|Smith Machine Bulgarian Split Squat|SMITH,BENCH
史密斯分腿蹲|Smith Machine Split Squat|SMITH
前脚抬高分腿蹲|Front Foot Elevated Split Squat|DUMBBELL,BOX
悬吊分腿蹲|TRX Split Squat|SUSPENSION
地雷架分腿蹲|Landmine Split Squat|LANDMINE
`)
strength('lunge', 'QUADRICEPS,GLUTES', 'HAMSTRINGS,CORE', 'DUMBBELL',
  '站稳，向指定方向迈步，落脚后建立全脚掌支撑。\n屈髋屈膝下降，躯干与骨盆保持稳定。\n推地回到起点或继续下一步，保持左右动作一致。',
  '先稳定落脚再下降，控制迈步距离。\n侧弓步时让迈出侧的髋部向后移动，另一侧腿自然伸展。',
  '脚落地后立即失控下坠，或用后膝撞地。\n膝盖内扣、躯干明显扭转。', `
徒手前弓步|Forward Lunge|BODYWEIGHT
哑铃前弓步|Dumbbell Lunges Standing||205
杠铃前弓步|Barbell Lunges Standing|BARBELL|46
徒手后撤弓步|Reverse Lunges|BODYWEIGHT|999
哑铃后撤弓步|Dumbbell Reverse Lunge
杠铃后撤弓步|Barbell Reverse Lunge|BARBELL
哑铃行走弓步|Dumbbell Lunges Walking||206
杠铃行走弓步|Barbell Lunges Walking|BARBELL|802
壶铃前架行走弓步|Kettlebell Front Rack Walking Lunge|KETTLEBELL
徒手侧弓步|Lateral Lunge|BODYWEIGHT
哑铃侧弓步|Dumbbell Lateral Lunge
高脚杯侧弓步|Goblet Lateral Lunge|KETTLEBELL
交叉后撤弓步|Curtsy Lunge|BODYWEIGHT||向后侧小幅迈步，不强求大幅交叉，保持膝部舒适。
哑铃交叉后撤弓步|Dumbbell Curtsy Lunge
滑盘后撤弓步|Slider Reverse Lunge|BODYWEIGHT
滑盘侧弓步|Slider Lateral Lunge|BODYWEIGHT
地雷架后撤弓步|Landmine Reverse Lunge|LANDMINE
史密斯后撤弓步|Smith Machine Reverse Lunge|SMITH
弹力带后撤弓步|Band Reverse Lunge|BAND
过顶行走弓步|Overhead Walking Lunge|PLATE||保持负重稳定于头顶，无法保持躯干稳定时降低难度。
`)
strength('step-up', 'QUADRICEPS,GLUTES', 'HAMSTRINGS,CORE', 'DUMBBELL,BOX',
  '面对稳定踏台，将一只脚完整放上台面。\n以前脚发力登上踏台，站稳后再移动另一只脚。\n控制下台，不直接跳落，两侧分别练习。',
  '踏台高度以能保持骨盆水平、不需后脚猛蹬为准。',
  '只用脚尖踩台面，或下台时膝盖内扣。', `
徒手登阶|Step-ups|BODYWEIGHT,BOX|981
哑铃登阶|Weighted Step-ups||722
杠铃登阶|Barbell Step-up|BARBELL,BOX
壶铃登阶|Kettlebell Step-up|KETTLEBELL,BOX
侧向登阶|Lateral Step-up|BODYWEIGHT,BOX
哑铃侧向登阶|Dumbbell Lateral Step-up
史密斯登阶|Smith Machine Step-up|SMITH,BOX
控制下台阶|Step Down|BODYWEIGHT,BOX
`)
strength('leg-press', 'QUADRICEPS,GLUTES', 'HAMSTRINGS', 'MACHINE',
  '调整座椅和靠背，背部及骨盆贴稳支撑面，双脚踩稳踏板。\n屈膝下降到骨盆仍能贴住靠垫的位置。\n推开踏板，膝盖接近伸直时停止，保留主动控制。',
  '先确认安全锁与限位装置，不以手部推膝帮助完成。\n深度不要超过髋部能够控制的范围。',
  '底部骨盆卷起、腰背离垫。\n膝盖突然锁死或双脚滑动。', `
四十五度腿举|Leg Press||371
水平腿举|Horizontal Leg Press
单腿腿举|Single Leg Press
垂直腿举|Vertical Leg Press
弹力带腿举|Resistance Band Leg Press|BAND||仰卧并稳固握住弹力带，两脚抵住带体，避免弹力带滑脱。
`)
strength('leg-extension', 'QUADRICEPS', '', 'MACHINE',
  '调节座椅使膝关节接近器械转轴，滚垫位于小腿下端。\n保持骨盆稳定，伸膝抬起滚垫。\n平稳屈膝回位，不让配重片相撞。',
  '先轻负重确认膝部舒适，保持大腿贴住座面。',
  '抬臀借力，或快速踢起滚垫。', `
坐姿腿屈伸|Leg Extension||369
单腿腿屈伸|Single Leg Extension||71
绳索腿屈伸|Cable Leg Extension|CABLE,BENCH
弹力带腿屈伸|Band Leg Extension|BAND,BENCH
反向北欧屈伸|Reverse Nordic Curl|BODYWEIGHT|909|双膝跪在软垫上，躯干与大腿成直线，小幅向后倾再回正。
`)
strength('hinge', 'HAMSTRINGS,GLUTES', 'BACK,CORE', 'BARBELL',
  '站稳并握住负重，收紧躯干，保持脊柱自然。\n髋部向后移动，让负重贴近腿部下降，膝部保留适度弯曲。\n脚掌推地并伸髋站起，顶部不向后折腰。',
  '以下降时能维持躯干和骨盆控制为准，不强求负重触地。\n先练髋铰链动作，再增加负重。',
  '弯腰够地面，或让负重远离身体。\n起身时过度后仰、耸肩。', `
杠铃罗马尼亚硬拉|Romanian Deadlift||507
哑铃罗马尼亚硬拉|Dumbbell Romanian Deadlift|DUMBBELL
壶铃罗马尼亚硬拉|Kettlebell Romanian Deadlift|KETTLEBELL
史密斯罗马尼亚硬拉|Smith Machine Romanian Deadlift|SMITH
单腿罗马尼亚硬拉|Single Leg RDL|DUMBBELL|1388|支撑腿微屈，骨盆保持朝向地面，后腿随髋部后移。
B字站姿罗马尼亚硬拉|B Stance Romanian Deadlift|DUMBBELL||后脚仅提供平衡，主要由前腿承担负重。
杠铃早安式|Good Morning||1392|杠铃稳放肩背，膝微屈后主动把髋部向后送。
坐姿早安式|Seated Good Morning|BARBELL,BENCH
弹力带早安式|Band Good Morning|BAND
安全杠早安式|Safety Bar Good Morning|BARBELL
绳索拉穿|Cable Pull Through|CABLE||背对低位滑轮，双手从腿间握住绳把，以伸髋完成动作。
弹力带拉穿|Band Pull Through|BAND
`)
strength('deadlift', 'GLUTES,HAMSTRINGS', 'BACK,QUADRICEPS,CORE,FOREARMS', 'BARBELL',
  '让负重靠近身体，建立脚掌支撑和躯干张力。\n收紧握持，脚掌推地，使髋与肩协调上升。\n站直后控制屈髋屈膝，将负重平稳放回。',
  '负重尽量沿身体附近移动，起拉前先消除器械松动。\n使用可保持腰背稳定的起始高度。',
  '猛拽器械、髋部先窜起，或起拉时弯曲手肘。\n顶端大幅后仰，下降时失去控制。', `
传统杠铃硬拉|Deadlifts||184
相扑硬拉|Sumo Deadlift||630|双脚站宽，膝盖与脚尖同向，双手位于双腿之间。
六角杠硬拉|Trap Bar Deadlift|TRAP_BAR
哑铃硬拉|Dumbbell Deadlift|DUMBBELL|1370
壶铃硬拉|Kettlebell Deadlifts|KETTLEBELL|1003
哑铃相扑硬拉|Dumbbell Sumo Deadlift|DUMBBELL|1088
壶铃相扑硬拉|Kettlebell Sumo Deadlift|KETTLEBELL
架上硬拉|Rack Deadlift||484|将安全杆设在预定高度，不借助杠铃反弹。
垫高硬拉|Block Pull|BARBELL,BOX| |把杠铃放在稳定垫台上，减少起始髋屈曲幅度。
站台硬拉|Deficit Deadlift||189|站在低而稳固的平台，增加幅度前先确认起始姿势可控。
暂停硬拉|Paused Deadlift
史密斯硬拉|Smith Machine Deadlift|SMITH
杰斐逊硬拉|Jefferson Deadlift|BARBELL||跨立杠铃，先用轻重量确认双侧髋部与躯干能稳定控制。
`)
strength('leg-curl', 'HAMSTRINGS', 'CALVES', 'MACHINE',
  '调整器械，使膝关节与转轴接近，骨盆保持稳定。\n屈膝把滚垫拉近臀部方向。\n慢慢伸膝回位，保持大腿和骨盆不抬离支撑。',
  '使用能在全程控制的重量，避免靠腰部伸展发力。',
  '抬臀、拱腰或用甩腿使配重移动。', `
俯卧腿弯举|Leg Curls laying||365
坐姿腿弯举|Leg Curls sitting||366
站姿腿弯举|Leg Curls standing||367
单腿器械腿弯举|Single-leg Hamstring Curl||1294
绳索站姿腿弯举|Standing Cable Leg Curl|CABLE
弹力带俯卧腿弯举|Lying Band Leg Curl|BAND
健身球腿弯举|Stability Ball Leg Curl|STABILITY_BALL||脚跟支撑在球上，抬髋并缓慢拉近球体。
滑盘腿弯举|Sliding Leg Curl|BODYWEIGHT
悬吊腿弯举|TRX Hamstring Curl|SUSPENSION
北欧腿弯举|Nordic Curl|BODYWEIGHT|910|固定脚踝，膝部垫软垫，躯干与大腿成直线，必要时用双手接住身体。
弹力带辅助北欧弯举|Band Assisted Nordic Curl|BAND,BODYWEIGHT
臀腿抬升|Glute Ham Raise|MACHINE
`)
strength('hip-thrust', 'GLUTES', 'HAMSTRINGS,CORE', 'BARBELL,BENCH',
  '肩背或上背稳定支撑，脚掌踩实地面，负重放在髋部折叠处并加垫保护。\n通过伸髋抬起骨盆，顶部保持肋骨与骨盆相对稳定。\n控制骨盆下降，再次伸髋抬起。',
  '顶部让小腿接近竖直，保持颈部自然。\n不要通过腰部后折来代替髋部伸展。',
  '脚掌滑动、用脚尖推地，或头部过度后仰。\n负重在髋部滚动。', `
杠铃臀推|Hip Thrust||294
哑铃臀推|Dumbbell Hip Thrust|DUMBBELL,BENCH
史密斯臀推|Smith Machine Hip Thrust|SMITH,BENCH
器械臀推|Hip Thrust Machine|MACHINE
单腿臀推|Single Leg Hip Thrust|BODYWEIGHT,BENCH
哑铃单腿臀推|Dumbbell Single-leg Hip Thrust|DUMBBELL,BENCH|1234
弹力带臀推|Band Hip Thrust|BAND,BENCH
B字站姿臀推|B Stance Hip Thrust|DUMBBELL,BENCH
地板杠铃臀桥|Barbell Glute Bridge|BARBELL
徒手臀桥|Glute Bridge|BODYWEIGHT|265
单腿臀桥|Single Leg Glute Bridge|BODYWEIGHT
弹力带臀桥|Band Glute Bridge|BAND
蛙式臀桥|Frog Pump|BODYWEIGHT||脚底相对、膝部自然向外，动作幅度以臀部能发力为准。
脚抬高臀桥|Feet Elevated Glute Bridge|BODYWEIGHT,BENCH
`)
strength('hip-extension', 'GLUTES', 'HAMSTRINGS', 'CABLE',
  '稳定骨盆和躯干，支撑腿保持平衡。\n让训练侧大腿向身体后方移动，避免转动骨盆。\n缓慢回位，两侧分别完成。',
  '动作来自髋部后伸，范围不需要很大。\n先确认脚踝绑带或器械接触点牢固。',
  '通过拱腰或扭动骨盆把腿抬得更高。', `
绳索后踢腿|Cable Glute Extension||1131
器械后踢腿|Machine Glute Extension|MACHINE|1132
弹力带站姿后踢腿|Standing Band Kickback|BAND
四点跪姿后踢腿|Kneeling Kickbacks|BODYWEIGHT|990
屈膝后踢腿|Donkey Kick|BODYWEIGHT
弹力带跪姿后踢腿|Quadruped Band Kickback|BAND
反向挺身|Reverse Hyperextension|MACHINE
俯卧凳上抬腿|Prone Bench Hip Extension|BENCH,BODYWEIGHT
`)
strength('abduction', 'ABDUCTORS,GLUTES', '', 'BAND',
  '稳定躯干和骨盆，训练腿保持自然伸展或按器械设置屈膝。\n让大腿向身体外侧打开。\n慢慢收回，保持骨盆不随腿摆动。',
  '把幅度控制在髋部能主动完成的范围内。',
  '侧倾、转动骨盆或甩腿。', `
坐姿器械髋外展|Seated Hip Abduction|MACHINE
站姿绳索髋外展|Standing Cable Hip Abduction|CABLE
站姿弹力带髋外展|Standing Band Hip Abduction
侧卧髋外展|Side Lying Hip Abduction|BODYWEIGHT|1202
蚌式开合|Clamshell|BODYWEIGHT||侧卧屈髋屈膝，脚跟相接，上侧膝盖向外打开。
弹力带蚌式开合|Banded Clamshell
四点跪姿消防栓|Fire Hydrant|BODYWEIGHT||支撑三点稳定，训练侧屈膝向外打开。
弹力带侧向行走|Lateral Band Walk|| |双脚保持弹力带张力，小步横向移动，避免膝内扣。
弹力带怪兽行走|Monster Walk|| |半蹲姿势斜向前后迈步，保持膝部朝向脚尖。
`)
strength('adduction', 'ADDUCTORS', 'CORE', 'MACHINE',
  '稳定骨盆，保持训练腿与躯干位置可控。\n让大腿朝身体中线靠拢。\n控制向外回位，不靠惯性甩动。',
  '从较小幅度开始，不强求大幅拉开双腿。',
  '躯干侧倒或骨盆旋转，借助惯性合腿。', `
坐姿器械髋内收|Seated Hip Adduction||12
站姿绳索髋内收|Standing Cable Hip Adduction|CABLE
侧卧髋内收|Side Lying Hip Adduction|BODYWEIGHT
哥本哈根支撑|Copenhagen Plank|BODYWEIGHT,BENCH||上侧腿支撑在稳定凳面，抬起骨盆维持侧向支撑；先从屈膝短杠杆开始。
弹力带站姿髋内收|Standing Band Hip Adduction|BAND
`)
strength('back-extension', 'BACK,GLUTES', 'HAMSTRINGS', 'MACHINE',
  '把支撑垫调到髋部附近，固定双脚。\n维持脊柱自然，以髋部折叠让躯干前倾。\n伸髋回到躯干与腿大致成直线的位置。',
  '顶部不需要抬得超过身体直线，先用徒手掌握髋部运动。',
  '突然向后折腰或甩起上半身。', `
罗马椅挺身|Hyperextensions||301
负重罗马椅挺身|Weighted Back Extension|MACHINE,PLATE
水平凳背伸|Horizontal Back Extension
坐姿器械背伸|Seated Back Extension Machine||1143
超人式|Superman|BODYWEIGHT|636|俯卧，小幅同时抬起手脚，避免用力抬头或过伸腰部。
交替超人式|Alternating Superman|BODYWEIGHT
`)
strength('calf', 'CALVES', '', 'MACHINE',
  '前脚掌稳固支撑，脚踝在可控制的范围内下降。\n通过踝关节跖屈抬起脚跟。\n顶部停顿后缓慢下降，不让脚踝突然坠落。',
  '保持脚趾自然接触，脚踝不向内外明显翻折。\n屈膝版本保持膝部角度，避免用大腿上下弹动。',
  '快速弹跳代替提踵，或只完成很短的顶部幅度。', `
站姿器械提踵|Standing Calf Raises||622
坐姿提踵|Sitting Calf Raises||590
腿举机提踵|Calf Press Using Leg Press Machine||146
哈克机提踵|Calf Raises on Hackenschmitt Machine||148
史密斯站姿提踵|Smith Machine Calf Raise|SMITH
哑铃站姿提踵|Dumbbell Calf Raise|DUMBBELL
单腿提踵|Single Leg Calf Raise|BODYWEIGHT|702
单腿哑铃提踵|Single Leg Dumbbell Calf Raise|DUMBBELL
驴式提踵|Donkey Calf Raise
坐姿哑铃提踵|Seated Dumbbell Calf Raise|DUMBBELL,BENCH
徒手双腿提踵|Double Leg Calf Raise|BODYWEIGHT|1243
弹力带跖屈|Exercise Band Plantarflexion|BAND|1242
`)
strength('wrist', 'FOREARMS', '', 'DUMBBELL',
  '把前臂稳定支撑在大腿或凳面上，让手腕能够自由活动。\n保持前臂不动，缓慢屈伸手腕。\n在可控制的幅度内往返，避免突然甩动。',
  '屈腕时掌心向上，反向腕弯举时掌心向下。\n使用轻重量并保持手指握持稳定。',
  '抬起整条前臂或用过大幅度甩腕。', `
哑铃腕弯举|Wrist Curl Dumbbells||1205
杠铃腕弯举|Barbell Wrist Curl|BARBELL|51
杠铃反向腕弯举|Barbell Reverse Wrist Curl|BARBELL|48
哑铃反向腕弯举|Dumbbell Reverse Wrist Curl
背后杠铃腕弯举|Behind Back Barbell Wrist Curl|BARBELL
绳索腕弯举|Cable Wrist Curl|CABLE
绳索反向腕弯举|Cable Reverse Wrist Curl|CABLE
哑铃前臂旋前旋后|Dumbbell Pronation Supination|| |肘部固定于身体侧面，转动前臂，不把动作变成手腕摆动。
哑铃腕部桡偏|Dumbbell Radial Deviation|| |拇指侧朝上，小幅向拇指方向抬起手部。
`)
strength('core-flexion', 'CORE', '', 'BODYWEIGHT',
  '稳定骨盆与呼吸，让肋骨朝骨盆方向靠近。\n腹部主动发力使躯干卷起，不用手拉头。\n控制下降，保持颈部自然。',
  '卷腹侧重躯干卷曲，不以起身高度作为唯一标准。\n保持呼吸，不用憋气和甩动代替动作控制。',
  '用手拽颈、猛甩手臂，或起身时腰部出现不适。', `
仰卧卷腹|Crunches||167
屈膝抬腿卷腹|Crunches With Legs Up||174
健身球卷腹|Ball Crunches|STABILITY_BALL|165
绳索跪姿卷腹|Crunches With Cable|CABLE|173|固定髋部，以躯干卷曲拉动绳索，不仅是坐向脚跟。
器械卷腹|Crunches on Machine|MACHINE|172
上斜卷腹|Incline Crunches|BENCH|171
负重卷腹|Dumbbell Crunches|DUMBBELL|1415
反向卷腹|Reverse Crunch|| |屈膝抬腿，用腹部带动骨盆轻轻卷离地面。
仰卧起坐|Sit-ups||591
下斜仰卧起坐|Decline Sit-up|BENCH
V字两头起|V Up
屈膝两头起|Tuck Up
坐姿收膝|Seated Knee Tuck|BENCH|1105
侧向卷腹|Side Crunch||576
自行车卷腹|Bicycle Crunches||1412
触踝卷腹|Heel Touches||1411|保持肩部轻离地面，交替向两侧触及脚跟。
药球卷腹|Medicine Ball Crunch|MEDICINE_BALL
长臂卷腹|Long Arm Crunch
`, 'BODYWEIGHT_REPS')
strength('leg-raise', 'CORE', '', 'BODYWEIGHT',
  '稳定躯干和骨盆，按支撑形式握稳器械或双手支撑地面。\n抬腿或屈膝靠近躯干，避免腰部代偿。\n缓慢降低双腿，腰部无法稳定时缩小幅度。',
  '抬腿时注意骨盆控制，不靠前后摆荡。\n先从屈膝版本建立控制。',
  '身体大幅摆动，或下降时腰部明显拱起。', `
仰卧举腿|Leg Raises Lying||377
悬垂举腿|Hanging Leg Raises|PULL_UP_BAR|283
悬垂提膝|Hanging Knee Raise|PULL_UP_BAR
罗马椅举腿|Captain Chair Leg Raise|MACHINE
罗马椅提膝|Captain Chair Knee Raise|MACHINE
双杠举腿|Parallel Bar Leg Raise|PARALLETTES
悬吊收膝|TRX Knee Tuck|SUSPENSION
交替打腿|Flutter Kicks||235
剪刀腿|Scissors||545
仰卧雨刷|Windshield Wiper|| |双腿并拢，小幅向两侧转动，肩部贴地且腰部无不适。
悬垂雨刷|Hanging Windshield Wiper|PULL_UP_BAR
龙旗|Dragon Flag|BENCH|1409|抓稳凳面，躯干保持整体稳定，先练屈膝版本。
`, 'BODYWEIGHT_REPS')
strength('plank', 'CORE', 'SHOULDERS,GLUTES', 'BODYWEIGHT',
  '建立手掌或前臂与双脚的稳定支撑。\n腹部和臀部保持张力，让头、躯干与骨盆稳定对齐。\n持续自然呼吸，姿势开始失稳时结束本次保持。',
  '手肘或手掌位于肩部附近，不必追求过长保持时间。',
  '塌腰、抬臀或憋气硬撑。', `
前臂平板支撑|Plank||458
高位平板支撑|High Plank||1001
侧平板支撑|Side Plank||580
屈膝侧平板支撑|Knee Side Plank
反向平板支撑|Reverse Plank||500
长杠杆平板支撑|Long Lever Plank|| |手臂适度前移，若腰部失控则缩短支撑距离。
单腿平板支撑|Single Leg Plank
单臂平板支撑|Single Arm Plank
负重平板支撑|Weighted Plank|BODYWEIGHT,PLATE
健身球平板支撑|Stability Ball Plank|STABILITY_BALL
悬吊平板支撑|TRX Plank|SUSPENSION
熊式静态支撑|Bear Plank|| |四点跪姿下把双膝轻抬离地面，背部保持水平。
死虫式静态保持|Dead Bug Hold
空心支撑|Hollow Hold||297|腰部轻贴地面，双腿和手臂伸展程度以能稳定腰部为准。
L字支撑|L Sit|PARALLETTES|382
悬垂静态提膝|Hanging Knee Hold|PULL_UP_BAR
反握引体静态保持|Chin-up Isometric Hold|PULL_UP_BAR|1282
单杠悬垂|Deadhang|PULL_UP_BAR|182|肩部按舒适程度保持主动控制，不突然放松坠落。
`, 'DURATION')
strength('dynamic-core', 'CORE', 'SHOULDERS', 'BODYWEIGHT',
  '先建立稳定躯干和支撑。\n在保持骨盆位置的同时，缓慢移动指定手脚。\n回到起点后换侧或重复，保持动作与呼吸协调。',
  '动作幅度与速度服从躯干稳定，不靠快速摆动完成。',
  '移动四肢时塌腰、扭动骨盆或丢失支撑。', `
死虫式|Deadbug||178|仰卧抬起手脚，交替伸展对侧手臂和腿，腰部保持稳定。
鸟狗式|Quadriped Arm and Leg Raise||957|四点跪姿，伸出对侧手臂和腿，避免骨盆向一侧翻转。
平板支撑触肩|Plank Shoulder Taps||1091
平板支撑抬腿|Plank with Alternating Leg Lift||1410
平板支撑交替伸手|Plank Reach
平板上下撑|Up Down Plank
侧平板髋部抬落|Side Plank Hip Lift
侧平板穿针|Side Plank Reach Through
平板开合跳|Plank Jack
熊式爬行|Bear Crawl
螃蟹爬行|Crab Walk
健身球搅拌|Stir The Pot|STABILITY_BALL||前臂支撑球面，做小幅圆周运动，骨盆保持稳定。
健腹轮跪姿前推|Kneeling Ab Wheel Rollout|AB_WHEEL||缓慢向前滚动，能保持腰部稳定时才继续伸展。
杠铃跪姿前推|Barbell Ab Rollout|BARBELL|41
悬吊前推|TRX Roll Out|SUSPENSION|1246
健身球前推|Stability Ball Rollout|STABILITY_BALL
站姿健腹轮前推|Standing Ab Wheel Rollout|AB_WHEEL
`, 'BODYWEIGHT_REPS')
strength('rotation', 'CORE', '', 'CABLE',
  '建立稳定站姿或坐姿，双手握稳把手或负重。\n用躯干主动旋转带动双手移动，骨盆按动作需要自然配合。\n控制回程，不让阻力突然带走身体。',
  '不在负重下强求腰部大幅扭转，优先保持脊柱可控。',
  '只甩手臂，或用惯性让躯干快速扭摆。', `
高位绳索伐木|Cable Woodchoppers||145
低位绳索伐木|Reverse Wood Chops||1433
水平绳索转体|Trunk Rotation With Cable||672
半跪姿绳索伐木|Half Kneeling Cable Chop
跪姿绳索上举转体|Kneeling Cable Lift
俄罗斯转体|Russian Twist|BODYWEIGHT|1193
药球俄罗斯转体|Medicine Ball Twist|MEDICINE_BALL|1089
器械转体|Rotary Torso Machine|MACHINE|1374
地雷架转体|Landmine Rotation|LANDMINE
哑铃侧屈|Side Dumbbell Trunk Flexion|DUMBBELL|577|保持骨盆稳定，躯干侧屈后回正，不前后摆动。
器械侧屈|Side Bends on Machine|MACHINE|556
绳索侧屈|Cable Side Bend|CABLE
`)
strength('anti-rotation', 'CORE', '', 'CABLE',
  '侧对阻力方向站立或跪立，将把手置于胸前。\n保持骨盆和胸廓朝前，双手向前推出。\n抵抗阻力带来的旋转，停顿后把手收回胸前。',
  '先用小阻力确认能够维持身体朝向，左右侧都练习。',
  '推出时跟随滑轮旋转，或用后仰代偿。', `
站姿帕洛夫推|Pallof Press||1194
半跪姿帕洛夫推|Half Kneeling Pallof Press
高跪姿帕洛夫推|Tall Kneeling Pallof Press
弹力带帕洛夫推|Band Pallof Press|BAND
帕洛夫过顶推举|Pallof Overhead Press
`)
strength('carry', 'FOREARMS,CORE', 'BACK,SHOULDERS', 'DUMBBELL',
  '安全提起负重，站稳后建立肩部与躯干张力。\n用稳定小步行走，保持骨盆水平和自然呼吸。\n到达终点后先站稳，再控制放下负重。',
  '转弯时降低速度；负重以能维持姿势和稳定握持为准。',
  '身体侧倒、耸肩或为追求速度跑动。', `
哑铃农夫行走|Dumbbell Farmer's Carry||1116
壶铃农夫行走|Kettlebell Farmers Carry|KETTLEBELL
六角杠农夫行走|Trap Bar Farmers Carry|TRAP_BAR
单侧手提行走|Suitcase Carry
壶铃前架行走|Kettlebell Front Rack Carry|KETTLEBELL
双壶铃前架行走|Double Kettlebell Front Rack Carry|KETTLEBELL
单臂过顶行走|Single Arm Overhead Carry
双臂过顶行走|Double Overhead Carry
壶铃底朝上行走|Bottoms Up Kettlebell Carry|KETTLEBELL
原地农夫保持|Farmers Hold|| |站立保持，不需要迈步。
杠铃片捏握保持|Plate Pinch Hold|PLATE|1430|拇指和手指夹稳杠铃片，放在脚部不会被砸到的位置。
毛巾悬垂保持|Towel Hang|PULL_UP_BAR,ROPE
`, 'WEIGHT_DURATION')
strength('ballistic', 'FULL_BODY', 'GLUTES,CORE,SHOULDERS', 'KETTLEBELL',
  '先建立稳定站姿、握持和躯干张力，用轻负重练习完整轨迹。\n通过髋膝协调发力带动器械，不以手臂硬拽取代下肢发力。\n稳定接住或控制器械回位，再开始下一次。',
  '爆发动作先练动作技术和制动，疲劳后不能稳定接住器械时结束。\n头顶承重前确认肩部活动范围与支撑能力。',
  '器械远离身体、接住时失去平衡，或用腰部过伸完成锁定。', `
双手壶铃摆荡|2 Handed Kettlebell Swing||9|以髋部折叠和伸展驱动壶铃，不把摆荡做成前平举。
单手壶铃摆荡|Single Arm Kettlebell Swing
交替换手壶铃摆荡|Alternating Kettlebell Swing
壶铃高翻|Kettlebell Clean|| |壶铃贴近身体绕到前臂外侧，避免撞击手腕。
双壶铃高翻|Double Kettlebell Clean
壶铃抓举|Kettlebell Snatch|| |在壶铃接近顶端时平稳穿手，避免砸向前臂。
壶铃高翻推举|Kettlebell Clean And Press
双壶铃高翻推举|Double Kettlebell Clean and Press||1360
杠铃高翻|Power Clean|BARBELL|683
悬垂高翻|Hang Power Clean|BARBELL
哑铃高翻|Dumbbell Clean|DUMBBELL
哑铃悬垂高翻|Dumbbell Hang Power Cleans|DUMBBELL|1087
杠铃抓举|Snatch|BARBELL|599
悬垂抓举|Hang Snatch|BARBELL
单臂哑铃抓举|Single Arm Dumbbell Snatch|DUMBBELL
杠铃借力推举|Push Press|BARBELL|478
哑铃借力推举|Dumbbell Push Press|DUMBBELL
杠铃挺举|Clean And Jerk|BARBELL|1446
杠铃箭步挺|Split Jerk|BARBELL
杠铃深蹲推举|Thruster|BARBELL|650
哑铃深蹲推举|Dumbbell Thruster|DUMBBELL
杠铃高拉|High Pull|BARBELL|289
药球砸地|Medicine Ball Slam|MEDICINE_BALL||屈髋屈膝配合向下砸球，先确认球体不会强烈反弹。
药球侧向抛墙|Rotational Medicine Ball Wall Throw|MEDICINE_BALL
药球蹲起抛墙|Wall Balls|MEDICINE_BALL|1100
药球胸前抛掷|Medicine Ball Chest Pass|MEDICINE_BALL
战绳交替波浪|Battle Rope Alternating Waves|ROPE
战绳双臂波浪|Battle Rope Double Waves|ROPE
战绳双臂砸绳|Battle Rope Slams|ROPE
雪橇推|Sled Push|MACHINE
雪橇后退拉|Backward Sled Drag|MACHINE
土耳其起立|Turkish Get-Up|KETTLEBELL|675|从仰卧开始依次支肘、支手、穿腿、半跪、站立，回程按相反顺序，不跳过稳定步骤。
`)
group('cardio', 'FULL_BODY', 'QUADRICEPS,CALVES', 'CARDIO_MACHINE', 'CARDIO', 'DISTANCE_DURATION',
  '调整器械并确认停止装置，先低强度开始。\n维持稳定节奏与自然呼吸，根据自身能力逐步调整速度或阻力。\n结束前降低强度，器械停止后再离开。',
  '保持可控制的节奏，不以扶住器械悬空身体的方式追求显示数值。',
  '未适应就突然提高强度，或器械仍在运动时跳下。', `
跑步机步行|Treadmill Walking
跑步机坡度走|Incline Treadmill Walk
跑步机慢跑|Run Treadmill||530
户外慢跑|Jogging|BODYWEIGHT|319
户外快走|Walking|BODYWEIGHT|1104
动感单车|Stationary Bike||624
卧式健身车|Recumbent Bike||1376
风阻单车|Air Bike
椭圆机|Elliptical||962
划船机|Rowing Machine||1093|依次伸腿、开髋、拉臂；回程先伸臂再屈髋屈膝。
楼梯机|Stair Climber
登山机|Vertical Climber
滑雪机|Ski Erg
手摇功率车|Arm Ergometer
`)
group('warmup', 'FULL_BODY', '', 'BODYWEIGHT', 'WARMUP', 'DURATION',
  '在足够空间内站稳，从小幅度、低速度开始。\n让动作节奏与呼吸协调，保持落地或支撑稳定。\n逐步增加到适合本次训练的幅度，失去控制时降低强度。',
  '热身以准备后续动作和逐渐升温为目的，不追求力竭。',
  '未经准备就快速甩动关节或突然跳到最大幅度。', `
开合跳|Jumping Jacks||320
无跳跃开合步|Step Jack
原地高抬腿|High Knees||983
后踢腿跑|Butt Kicks
登山跑|Mountain Climbers||996
波比跳|Burpees||132
无俯卧撑波比|No Push-up Burpees||998
深蹲跳|Squat Jumps||614
跳箱|Box Jumps|BOX|1373|选择能稳定落地的箱高，落地屈髋屈膝，再走下箱面。
侧向滑冰跳|Skater Jump
原地小跳|Pogo Jump
跳绳基础跳|Skipping Standard|ROPE|595
跳绳交替跳|Alternating Foot Jump Rope|ROPE
跳绳双摇|Double Under|ROPE
侧向并步|Lateral Shuffle
手走式爬行|Inchworm
蹲起提踵|Squat To Calf Raise
肩部绕环|Arm Circles||994
手臂交叉摆动|Arm Swings
髋部绕环|Hip Circles
前后摆腿|Forward Leg Swing
侧向摆腿|Lateral Leg Swing
踝关节绕环|Ankle Circles
徒手早安式|Bodyweight Good Morning
四点跪姿肩胛俯卧撑|Quadruped Scapular Push-up
`)
group('mobility', 'FULL_BODY', '', 'BODYWEIGHT', 'MOBILITY', 'BODYWEIGHT_REPS',
  '先建立舒适支撑，保持自然呼吸。\n以缓慢、可控制的速度探索目标关节的活动范围。\n回到起点，保持动作连贯，不以惯性强压。',
  '活动度练习以主动控制和无不适范围为准，幅度可以很小。',
  '为追求角度而挤压关节，或用腰部代偿其他关节的活动。', `
猫牛式|Cat Cow||1244|四点跪姿，缓慢交替屈曲与伸展脊柱，不突然甩头。
四点跪姿胸椎旋转|Quadruped Thoracic Rotation||1028|一手放在头侧，以胸廓带动手肘打开，骨盆尽量稳定。
侧卧开书式|Open Book|| |侧卧屈膝保持膝部相叠，上侧手臂随胸廓缓慢打开。
泡沫轴胸椎伸展|Thoracic Extension On Foam Roller|FOAM_ROLLER||泡沫轴放在上背，双手支撑头部，小幅伸展，避免压在腰部。
墙面肩部滑动|Wall Slides||716|背部靠墙，手臂沿墙面上移，避免肋骨上翻。
肩关节控制绕环|Shoulder CARs
弹力带肩部绕杆|Band Shoulder Pass Through|BAND|1081|握距保持足够宽，不以弹力强拉肩关节越过卡点。
髋关节九十度转换|90 90 Hip Switch
坐姿九十度髋内旋|Seated 90 90 Hip Internal Rotation
坐姿九十度髋外旋|Seated 90 90 Hip External Rotation
髋飞机|Hip Airplane|| |单腿支撑并扶稳固定物，小幅旋转骨盆，躯干与骨盆整体配合。
世界最伟大拉伸动态版|Worlds Greatest Stretch|| |前弓步支撑，手肘向前脚内侧靠近，再缓慢旋转胸廓打开上臂。
半跪姿踝背屈|Half Kneeling Ankle Dorsiflexion|| |前脚脚跟不离地，让膝盖沿脚尖方向缓慢前移。
深蹲撬髋|Prying Squat|| |在舒适深蹲位轻移重心，不用肘部强行压膝。
哥萨克深蹲|Cossack Squat||1407|宽站距，重心移向一侧并下蹲，另一侧腿自然伸直。
肩胛引体|Scapula Pulls|PULL_UP_BAR|1435|肘部保持伸直，以肩胛上提与下压带动身体小幅升降。
肩胛俯卧撑|Scapular Push-up|| |保持手肘伸直，以肩胛前伸后收移动胸廓。
腕部前后移重心|Wrist Rock
弹力带肩外旋|Band External Rotation|BAND
绳索肩外旋|Cable External Rotation|CABLE|142
侧卧哑铃肩外旋|Side-lying External Rotation|DUMBBELL|578
弹力带肩内旋|Band Internal Rotation|BAND
绳索肩内旋|Cable Internal Rotation|CABLE
靠墙胫骨前肌抬脚|Tibialis Raises||1200|脚跟踩稳，脚尖向小腿方向抬起，控制回落。
弹力带踝背屈|Exercise Band Dorsiflexion|BAND|1241
俯卧反向雪天使|Reverse Snow Angel||1215|俯卧小幅抬臂，在可控制范围从身体两侧移向头顶。
俯卧YWT组合|YWTs||1083
婴儿式前后移重心|Child Pose Rock Back
四点跪姿内收肌后坐|Adductor Rock Back
`)
group('stretch', 'FULL_BODY', '', 'BODYWEIGHT', 'STRETCHING', 'DURATION',
  '缓慢进入目标姿势，使用稳定支撑保持平衡。\n停留在轻度拉伸、没有关节不适的位置，自然呼吸。\n缓慢退出，左右侧分别完成，不通过弹震增加幅度。',
  '拉伸感应温和且可控制，不把疼痛作为有效标准。',
  '屏住呼吸、强压关节或依赖同伴突然加力。', `
门框胸肌拉伸|Doorway Chest Stretch|| |前臂轻靠门框，躯干小幅向前移动，不把肩部硬拉向后方。
墙面单臂胸肌拉伸|Single Arm Wall Chest Stretch
跪姿胸肩拉伸|Elevated Prayer Stretch|BENCH|1027|双肘支撑凳面，髋部后移，保持腰部自然。
儿童式背部拉伸|Childs Pose||1002
侧向儿童式拉伸|Side Childs Pose
单杠背阔肌拉伸|Lat Hang Stretch|PULL_UP_BAR
凳上背阔肌拉伸|Bench Lat Stretch|BENCH
横臂肩后侧拉伸|Cross Body Shoulder Stretch|| |一只手臂横过胸前，另一只手轻扶上臂，不压肘关节。
肱三头肌过顶拉伸|Overhead Triceps Stretch||1230
站姿肱二头肌拉伸|Standing Biceps Stretch||1232
前臂屈肌拉伸|Wrist Flexor Stretch|| |手臂伸直，掌心向前，另一只手轻带手指后伸。
前臂伸肌拉伸|Wrist Extensor Stretch|| |手臂伸直，手背朝前，另一只手轻带手部屈曲。
站姿体侧拉伸|Standing Side Stretch
半跪姿髋屈肌拉伸|Half Kneeling Hip Flexor Stretch|| |轻收骨盆、收紧后侧臀部，再小幅向前移重心。
沙发式股四头肌拉伸|Couch Stretch|BENCH
站姿股四头肌拉伸|Standing Quadriceps Stretch|| |扶稳支撑，屈膝握脚踝，避免向后拱腰。
侧卧股四头肌拉伸|Side Lying Quad Stretch
跪姿股四头肌拉伸|Kneeling Quadriceps Stretch
坐姿腘绳肌拉伸|Seated Hamstring Stretch|| |以髋部前倾靠近伸直腿，不强行弯腰触脚。
仰卧腘绳肌拉伸|Supine Hamstring Stretch
弹力带腘绳肌拉伸|Band Hamstring Stretch|BAND
站姿单腿腘绳肌拉伸|Standing Single Leg Hamstring Stretch||1393
坐姿前屈拉伸|Sit And Reach||1394
仰卧四字臀肌拉伸|Supine Figure Four Stretch
坐姿四字臀肌拉伸|Seated Figure Four Stretch|BENCH
鸽式臀肌拉伸|Pigeon Stretch|| |前腿放在舒适角度，不强求小腿横置，骨盆保持稳定。
九十度臀肌拉伸|90 90 Glute Stretch
仰卧抱膝拉伸|Knee To Chest Stretch
仰卧双膝抱胸|Double Knee To Chest Stretch
蝴蝶式内收肌拉伸|Butterfly Groin Stretch
蛙式内收肌拉伸|Frog Stretch
侧弓步内收肌拉伸|Side Lunge Adductor Stretch
站姿小腿拉伸|Standing Calf Stretch||1239|后腿伸直、脚跟踩稳，躯干缓慢前移。
屈膝比目鱼肌拉伸|Standing Soleus Stretch||1240|后膝轻屈，脚跟保持着地。
坐姿小腿拉伸|Sitting Calf Stretch Dorsiflexion||1274
脚背跖屈拉伸|Plantarflexion Stretch
侧卧躯干旋转拉伸|Supine Spinal Twist|| |双肩保持舒适支撑，屈膝小幅倒向一侧，不强扭腰部。
上斜方肌拉伸|Upper Trapezius Stretch|| |肩部放松，头轻轻向一侧倾斜，不用手强拉。
提肩胛肌拉伸|Levator Scapulae Stretch||1013
颈后侧轻柔拉伸|Back Neck Stretch||1010|轻收下巴并小幅低头，避免用手按压头部。
`)
