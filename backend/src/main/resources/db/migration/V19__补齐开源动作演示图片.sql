-- 固定来源版本的本地图片补空；不覆盖已有素材，不修改动作、翻译或个人数据。
set local lock_timeout = '5s';
set local statement_timeout = '60s';
select pg_advisory_xact_lock(106731, 16);
lock table exercise_media in share row exclusive mode;

with incoming as (
    select value->>'sourceId' as source_id,value->'images' as images
    from jsonb_array_elements('[
  {
    "sourceId": "3_4_Sit-Up",
    "images": [
      "/exercise-media/free-exercise-db/3_4_Sit-Up-0.webp",
      "/exercise-media/free-exercise-db/3_4_Sit-Up-1.webp"
    ]
  },
  {
    "sourceId": "90_90_Hamstring",
    "images": [
      "/exercise-media/free-exercise-db/90_90_Hamstring-0.webp",
      "/exercise-media/free-exercise-db/90_90_Hamstring-1.webp"
    ]
  },
  {
    "sourceId": "Ab_Crunch_Machine",
    "images": [
      "/exercise-media/free-exercise-db/Ab_Crunch_Machine-0.webp",
      "/exercise-media/free-exercise-db/Ab_Crunch_Machine-1.webp"
    ]
  },
  {
    "sourceId": "Ab_Roller",
    "images": [
      "/exercise-media/free-exercise-db/Ab_Roller-0.webp",
      "/exercise-media/free-exercise-db/Ab_Roller-1.webp"
    ]
  },
  {
    "sourceId": "Adductor",
    "images": [
      "/exercise-media/free-exercise-db/Adductor-0.webp",
      "/exercise-media/free-exercise-db/Adductor-1.webp"
    ]
  },
  {
    "sourceId": "Adductor_Groin",
    "images": [
      "/exercise-media/free-exercise-db/Adductor_Groin-0.webp",
      "/exercise-media/free-exercise-db/Adductor_Groin-1.webp"
    ]
  },
  {
    "sourceId": "Advanced_Kettlebell_Windmill",
    "images": [
      "/exercise-media/free-exercise-db/Advanced_Kettlebell_Windmill-0.webp",
      "/exercise-media/free-exercise-db/Advanced_Kettlebell_Windmill-1.webp"
    ]
  },
  {
    "sourceId": "Air_Bike",
    "images": [
      "/exercise-media/free-exercise-db/Air_Bike-0.webp",
      "/exercise-media/free-exercise-db/Air_Bike-1.webp"
    ]
  },
  {
    "sourceId": "All_Fours_Quad_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/All_Fours_Quad_Stretch-0.webp",
      "/exercise-media/free-exercise-db/All_Fours_Quad_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Alternate_Hammer_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Alternate_Hammer_Curl-0.webp",
      "/exercise-media/free-exercise-db/Alternate_Hammer_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Alternate_Heel_Touchers",
    "images": [
      "/exercise-media/free-exercise-db/Alternate_Heel_Touchers-0.webp",
      "/exercise-media/free-exercise-db/Alternate_Heel_Touchers-1.webp"
    ]
  },
  {
    "sourceId": "Alternate_Incline_Dumbbell_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Alternate_Incline_Dumbbell_Curl-0.webp",
      "/exercise-media/free-exercise-db/Alternate_Incline_Dumbbell_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Alternate_Leg_Diagonal_Bound",
    "images": [
      "/exercise-media/free-exercise-db/Alternate_Leg_Diagonal_Bound-0.webp",
      "/exercise-media/free-exercise-db/Alternate_Leg_Diagonal_Bound-1.webp"
    ]
  },
  {
    "sourceId": "Alternating_Cable_Shoulder_Press",
    "images": [
      "/exercise-media/free-exercise-db/Alternating_Cable_Shoulder_Press-0.webp",
      "/exercise-media/free-exercise-db/Alternating_Cable_Shoulder_Press-1.webp"
    ]
  },
  {
    "sourceId": "Alternating_Deltoid_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Alternating_Deltoid_Raise-0.webp",
      "/exercise-media/free-exercise-db/Alternating_Deltoid_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Alternating_Floor_Press",
    "images": [
      "/exercise-media/free-exercise-db/Alternating_Floor_Press-0.webp",
      "/exercise-media/free-exercise-db/Alternating_Floor_Press-1.webp"
    ]
  },
  {
    "sourceId": "Alternating_Hang_Clean",
    "images": [
      "/exercise-media/free-exercise-db/Alternating_Hang_Clean-0.webp",
      "/exercise-media/free-exercise-db/Alternating_Hang_Clean-1.webp"
    ]
  },
  {
    "sourceId": "Alternating_Kettlebell_Press",
    "images": [
      "/exercise-media/free-exercise-db/Alternating_Kettlebell_Press-0.webp",
      "/exercise-media/free-exercise-db/Alternating_Kettlebell_Press-1.webp"
    ]
  },
  {
    "sourceId": "Alternating_Kettlebell_Row",
    "images": [
      "/exercise-media/free-exercise-db/Alternating_Kettlebell_Row-0.webp",
      "/exercise-media/free-exercise-db/Alternating_Kettlebell_Row-1.webp"
    ]
  },
  {
    "sourceId": "Alternating_Renegade_Row",
    "images": [
      "/exercise-media/free-exercise-db/Alternating_Renegade_Row-0.webp",
      "/exercise-media/free-exercise-db/Alternating_Renegade_Row-1.webp"
    ]
  },
  {
    "sourceId": "Ankle_Circles",
    "images": [
      "/exercise-media/free-exercise-db/Ankle_Circles-0.webp",
      "/exercise-media/free-exercise-db/Ankle_Circles-1.webp"
    ]
  },
  {
    "sourceId": "Ankle_On_The_Knee",
    "images": [
      "/exercise-media/free-exercise-db/Ankle_On_The_Knee-0.webp",
      "/exercise-media/free-exercise-db/Ankle_On_The_Knee-1.webp"
    ]
  },
  {
    "sourceId": "Anterior_Tibialis-SMR",
    "images": [
      "/exercise-media/free-exercise-db/Anterior_Tibialis-SMR-0.webp",
      "/exercise-media/free-exercise-db/Anterior_Tibialis-SMR-1.webp"
    ]
  },
  {
    "sourceId": "Anti-Gravity_Press",
    "images": [
      "/exercise-media/free-exercise-db/Anti-Gravity_Press-0.webp",
      "/exercise-media/free-exercise-db/Anti-Gravity_Press-1.webp"
    ]
  },
  {
    "sourceId": "Arm_Circles",
    "images": [
      "/exercise-media/free-exercise-db/Arm_Circles-0.webp",
      "/exercise-media/free-exercise-db/Arm_Circles-1.webp"
    ]
  },
  {
    "sourceId": "Arnold_Dumbbell_Press",
    "images": [
      "/exercise-media/free-exercise-db/Arnold_Dumbbell_Press-0.webp",
      "/exercise-media/free-exercise-db/Arnold_Dumbbell_Press-1.webp"
    ]
  },
  {
    "sourceId": "Around_The_Worlds",
    "images": [
      "/exercise-media/free-exercise-db/Around_The_Worlds-0.webp",
      "/exercise-media/free-exercise-db/Around_The_Worlds-1.webp"
    ]
  },
  {
    "sourceId": "Atlas_Stone_Trainer",
    "images": [
      "/exercise-media/free-exercise-db/Atlas_Stone_Trainer-0.webp",
      "/exercise-media/free-exercise-db/Atlas_Stone_Trainer-1.webp"
    ]
  },
  {
    "sourceId": "Atlas_Stones",
    "images": [
      "/exercise-media/free-exercise-db/Atlas_Stones-0.webp",
      "/exercise-media/free-exercise-db/Atlas_Stones-1.webp"
    ]
  },
  {
    "sourceId": "Axle_Deadlift",
    "images": [
      "/exercise-media/free-exercise-db/Axle_Deadlift-0.webp",
      "/exercise-media/free-exercise-db/Axle_Deadlift-1.webp"
    ]
  },
  {
    "sourceId": "Back_Flyes_-_With_Bands",
    "images": [
      "/exercise-media/free-exercise-db/Back_Flyes_-_With_Bands-0.webp",
      "/exercise-media/free-exercise-db/Back_Flyes_-_With_Bands-1.webp"
    ]
  },
  {
    "sourceId": "Backward_Drag",
    "images": [
      "/exercise-media/free-exercise-db/Backward_Drag-0.webp",
      "/exercise-media/free-exercise-db/Backward_Drag-1.webp"
    ]
  },
  {
    "sourceId": "Backward_Medicine_Ball_Throw",
    "images": [
      "/exercise-media/free-exercise-db/Backward_Medicine_Ball_Throw-0.webp",
      "/exercise-media/free-exercise-db/Backward_Medicine_Ball_Throw-1.webp"
    ]
  },
  {
    "sourceId": "Balance_Board",
    "images": [
      "/exercise-media/free-exercise-db/Balance_Board-0.webp",
      "/exercise-media/free-exercise-db/Balance_Board-1.webp"
    ]
  },
  {
    "sourceId": "Ball_Leg_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Ball_Leg_Curl-0.webp",
      "/exercise-media/free-exercise-db/Ball_Leg_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Band_Assisted_Pull-Up",
    "images": [
      "/exercise-media/free-exercise-db/Band_Assisted_Pull-Up-0.webp",
      "/exercise-media/free-exercise-db/Band_Assisted_Pull-Up-1.webp"
    ]
  },
  {
    "sourceId": "Band_Good_Morning",
    "images": [
      "/exercise-media/free-exercise-db/Band_Good_Morning-0.webp",
      "/exercise-media/free-exercise-db/Band_Good_Morning-1.webp"
    ]
  },
  {
    "sourceId": "Band_Good_Morning_Pull_Through",
    "images": [
      "/exercise-media/free-exercise-db/Band_Good_Morning_Pull_Through-0.webp",
      "/exercise-media/free-exercise-db/Band_Good_Morning_Pull_Through-1.webp"
    ]
  },
  {
    "sourceId": "Band_Hip_Adductions",
    "images": [
      "/exercise-media/free-exercise-db/Band_Hip_Adductions-0.webp",
      "/exercise-media/free-exercise-db/Band_Hip_Adductions-1.webp"
    ]
  },
  {
    "sourceId": "Band_Pull_Apart",
    "images": [
      "/exercise-media/free-exercise-db/Band_Pull_Apart-0.webp",
      "/exercise-media/free-exercise-db/Band_Pull_Apart-1.webp"
    ]
  },
  {
    "sourceId": "Band_Skull_Crusher",
    "images": [
      "/exercise-media/free-exercise-db/Band_Skull_Crusher-0.webp",
      "/exercise-media/free-exercise-db/Band_Skull_Crusher-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Ab_Rollout",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Ab_Rollout-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Ab_Rollout-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Ab_Rollout_-_On_Knees",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Ab_Rollout_-_On_Knees-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Ab_Rollout_-_On_Knees-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Bench_Press_-_Medium_Grip",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Bench_Press_-_Medium_Grip-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Bench_Press_-_Medium_Grip-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Curl-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Curls_Lying_Against_An_Incline",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Curls_Lying_Against_An_Incline-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Curls_Lying_Against_An_Incline-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Deadlift",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Deadlift-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Deadlift-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Full_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Full_Squat-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Full_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Glute_Bridge",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Glute_Bridge-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Glute_Bridge-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Guillotine_Bench_Press",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Guillotine_Bench_Press-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Guillotine_Bench_Press-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Hack_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Hack_Squat-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Hack_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Hip_Thrust",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Hip_Thrust-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Hip_Thrust-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Incline_Bench_Press_-_Medium_Grip",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Incline_Bench_Press_-_Medium_Grip-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Incline_Bench_Press_-_Medium_Grip-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Incline_Shoulder_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Incline_Shoulder_Raise-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Incline_Shoulder_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Lunge",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Lunge-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Lunge-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Rear_Delt_Row",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Rear_Delt_Row-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Rear_Delt_Row-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Rollout_from_Bench",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Rollout_from_Bench-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Rollout_from_Bench-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Seated_Calf_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Seated_Calf_Raise-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Seated_Calf_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Shoulder_Press",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Shoulder_Press-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Shoulder_Press-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Shrug",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Shrug-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Shrug-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Shrug_Behind_The_Back",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Shrug_Behind_The_Back-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Shrug_Behind_The_Back-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Side_Bend",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Side_Bend-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Side_Bend-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Side_Split_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Side_Split_Squat-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Side_Split_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Squat-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Squat_To_A_Bench",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Squat_To_A_Bench-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Squat_To_A_Bench-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Step_Ups",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Step_Ups-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Step_Ups-1.webp"
    ]
  },
  {
    "sourceId": "Barbell_Walking_Lunge",
    "images": [
      "/exercise-media/free-exercise-db/Barbell_Walking_Lunge-0.webp",
      "/exercise-media/free-exercise-db/Barbell_Walking_Lunge-1.webp"
    ]
  },
  {
    "sourceId": "Battling_Ropes",
    "images": [
      "/exercise-media/free-exercise-db/Battling_Ropes-0.webp",
      "/exercise-media/free-exercise-db/Battling_Ropes-1.webp"
    ]
  },
  {
    "sourceId": "Bear_Crawl_Sled_Drags",
    "images": [
      "/exercise-media/free-exercise-db/Bear_Crawl_Sled_Drags-0.webp",
      "/exercise-media/free-exercise-db/Bear_Crawl_Sled_Drags-1.webp"
    ]
  },
  {
    "sourceId": "Behind_Head_Chest_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Behind_Head_Chest_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Behind_Head_Chest_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Bench_Dips",
    "images": [
      "/exercise-media/free-exercise-db/Bench_Dips-0.webp",
      "/exercise-media/free-exercise-db/Bench_Dips-1.webp"
    ]
  },
  {
    "sourceId": "Bench_Jump",
    "images": [
      "/exercise-media/free-exercise-db/Bench_Jump-0.webp",
      "/exercise-media/free-exercise-db/Bench_Jump-1.webp"
    ]
  },
  {
    "sourceId": "Bench_Press_-_Powerlifting",
    "images": [
      "/exercise-media/free-exercise-db/Bench_Press_-_Powerlifting-0.webp",
      "/exercise-media/free-exercise-db/Bench_Press_-_Powerlifting-1.webp"
    ]
  },
  {
    "sourceId": "Bench_Press_-_With_Bands",
    "images": [
      "/exercise-media/free-exercise-db/Bench_Press_-_With_Bands-0.webp",
      "/exercise-media/free-exercise-db/Bench_Press_-_With_Bands-1.webp"
    ]
  },
  {
    "sourceId": "Bench_Press_with_Chains",
    "images": [
      "/exercise-media/free-exercise-db/Bench_Press_with_Chains-0.webp",
      "/exercise-media/free-exercise-db/Bench_Press_with_Chains-1.webp"
    ]
  },
  {
    "sourceId": "Bench_Sprint",
    "images": [
      "/exercise-media/free-exercise-db/Bench_Sprint-0.webp",
      "/exercise-media/free-exercise-db/Bench_Sprint-1.webp"
    ]
  },
  {
    "sourceId": "Bent-Arm_Barbell_Pullover",
    "images": [
      "/exercise-media/free-exercise-db/Bent-Arm_Barbell_Pullover-0.webp",
      "/exercise-media/free-exercise-db/Bent-Arm_Barbell_Pullover-1.webp"
    ]
  },
  {
    "sourceId": "Bent-Arm_Dumbbell_Pullover",
    "images": [
      "/exercise-media/free-exercise-db/Bent-Arm_Dumbbell_Pullover-0.webp",
      "/exercise-media/free-exercise-db/Bent-Arm_Dumbbell_Pullover-1.webp"
    ]
  },
  {
    "sourceId": "Bent-Knee_Hip_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Bent-Knee_Hip_Raise-0.webp",
      "/exercise-media/free-exercise-db/Bent-Knee_Hip_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Bent_Over_Barbell_Row",
    "images": [
      "/exercise-media/free-exercise-db/Bent_Over_Barbell_Row-0.webp",
      "/exercise-media/free-exercise-db/Bent_Over_Barbell_Row-1.webp"
    ]
  },
  {
    "sourceId": "Bent_Over_Dumbbell_Rear_Delt_Raise_With_Head_On_Bench",
    "images": [
      "/exercise-media/free-exercise-db/Bent_Over_Dumbbell_Rear_Delt_Raise_With_Head_On_Bench-0.webp",
      "/exercise-media/free-exercise-db/Bent_Over_Dumbbell_Rear_Delt_Raise_With_Head_On_Bench-1.webp"
    ]
  },
  {
    "sourceId": "Bent_Over_Low-Pulley_Side_Lateral",
    "images": [
      "/exercise-media/free-exercise-db/Bent_Over_Low-Pulley_Side_Lateral-0.webp",
      "/exercise-media/free-exercise-db/Bent_Over_Low-Pulley_Side_Lateral-1.webp"
    ]
  },
  {
    "sourceId": "Bent_Over_One-Arm_Long_Bar_Row",
    "images": [
      "/exercise-media/free-exercise-db/Bent_Over_One-Arm_Long_Bar_Row-0.webp",
      "/exercise-media/free-exercise-db/Bent_Over_One-Arm_Long_Bar_Row-1.webp"
    ]
  },
  {
    "sourceId": "Bent_Over_Two-Arm_Long_Bar_Row",
    "images": [
      "/exercise-media/free-exercise-db/Bent_Over_Two-Arm_Long_Bar_Row-0.webp",
      "/exercise-media/free-exercise-db/Bent_Over_Two-Arm_Long_Bar_Row-1.webp"
    ]
  },
  {
    "sourceId": "Bent_Over_Two-Dumbbell_Row",
    "images": [
      "/exercise-media/free-exercise-db/Bent_Over_Two-Dumbbell_Row-0.webp",
      "/exercise-media/free-exercise-db/Bent_Over_Two-Dumbbell_Row-1.webp"
    ]
  },
  {
    "sourceId": "Bent_Over_Two-Dumbbell_Row_With_Palms_In",
    "images": [
      "/exercise-media/free-exercise-db/Bent_Over_Two-Dumbbell_Row_With_Palms_In-0.webp",
      "/exercise-media/free-exercise-db/Bent_Over_Two-Dumbbell_Row_With_Palms_In-1.webp"
    ]
  },
  {
    "sourceId": "Bent_Press",
    "images": [
      "/exercise-media/free-exercise-db/Bent_Press-0.webp",
      "/exercise-media/free-exercise-db/Bent_Press-1.webp"
    ]
  },
  {
    "sourceId": "Bicycling",
    "images": [
      "/exercise-media/free-exercise-db/Bicycling-0.webp",
      "/exercise-media/free-exercise-db/Bicycling-1.webp"
    ]
  },
  {
    "sourceId": "Bicycling_Stationary",
    "images": [
      "/exercise-media/free-exercise-db/Bicycling_Stationary-0.webp",
      "/exercise-media/free-exercise-db/Bicycling_Stationary-1.webp"
    ]
  },
  {
    "sourceId": "Board_Press",
    "images": [
      "/exercise-media/free-exercise-db/Board_Press-0.webp",
      "/exercise-media/free-exercise-db/Board_Press-1.webp"
    ]
  },
  {
    "sourceId": "Body-Up",
    "images": [
      "/exercise-media/free-exercise-db/Body-Up-0.webp",
      "/exercise-media/free-exercise-db/Body-Up-1.webp"
    ]
  },
  {
    "sourceId": "Body_Tricep_Press",
    "images": [
      "/exercise-media/free-exercise-db/Body_Tricep_Press-0.webp",
      "/exercise-media/free-exercise-db/Body_Tricep_Press-1.webp"
    ]
  },
  {
    "sourceId": "Bodyweight_Flyes",
    "images": [
      "/exercise-media/free-exercise-db/Bodyweight_Flyes-0.webp",
      "/exercise-media/free-exercise-db/Bodyweight_Flyes-1.webp"
    ]
  },
  {
    "sourceId": "Bodyweight_Mid_Row",
    "images": [
      "/exercise-media/free-exercise-db/Bodyweight_Mid_Row-0.webp",
      "/exercise-media/free-exercise-db/Bodyweight_Mid_Row-1.webp"
    ]
  },
  {
    "sourceId": "Bodyweight_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Bodyweight_Squat-0.webp",
      "/exercise-media/free-exercise-db/Bodyweight_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Bodyweight_Walking_Lunge",
    "images": [
      "/exercise-media/free-exercise-db/Bodyweight_Walking_Lunge-0.webp",
      "/exercise-media/free-exercise-db/Bodyweight_Walking_Lunge-1.webp"
    ]
  },
  {
    "sourceId": "Bosu_Ball_Cable_Crunch_With_Side_Bends",
    "images": [
      "/exercise-media/free-exercise-db/Bosu_Ball_Cable_Crunch_With_Side_Bends-0.webp",
      "/exercise-media/free-exercise-db/Bosu_Ball_Cable_Crunch_With_Side_Bends-1.webp"
    ]
  },
  {
    "sourceId": "Bottoms-Up_Clean_From_The_Hang_Position",
    "images": [
      "/exercise-media/free-exercise-db/Bottoms-Up_Clean_From_The_Hang_Position-0.webp",
      "/exercise-media/free-exercise-db/Bottoms-Up_Clean_From_The_Hang_Position-1.webp"
    ]
  },
  {
    "sourceId": "Bottoms_Up",
    "images": [
      "/exercise-media/free-exercise-db/Bottoms_Up-0.webp",
      "/exercise-media/free-exercise-db/Bottoms_Up-1.webp"
    ]
  },
  {
    "sourceId": "Box_Jump_Multiple_Response",
    "images": [
      "/exercise-media/free-exercise-db/Box_Jump_Multiple_Response-0.webp",
      "/exercise-media/free-exercise-db/Box_Jump_Multiple_Response-1.webp"
    ]
  },
  {
    "sourceId": "Box_Skip",
    "images": [
      "/exercise-media/free-exercise-db/Box_Skip-0.webp",
      "/exercise-media/free-exercise-db/Box_Skip-1.webp"
    ]
  },
  {
    "sourceId": "Box_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Box_Squat-0.webp",
      "/exercise-media/free-exercise-db/Box_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Box_Squat_with_Bands",
    "images": [
      "/exercise-media/free-exercise-db/Box_Squat_with_Bands-0.webp",
      "/exercise-media/free-exercise-db/Box_Squat_with_Bands-1.webp"
    ]
  },
  {
    "sourceId": "Box_Squat_with_Chains",
    "images": [
      "/exercise-media/free-exercise-db/Box_Squat_with_Chains-0.webp",
      "/exercise-media/free-exercise-db/Box_Squat_with_Chains-1.webp"
    ]
  },
  {
    "sourceId": "Brachialis-SMR",
    "images": [
      "/exercise-media/free-exercise-db/Brachialis-SMR-0.webp",
      "/exercise-media/free-exercise-db/Brachialis-SMR-1.webp"
    ]
  },
  {
    "sourceId": "Bradford_Rocky_Presses",
    "images": [
      "/exercise-media/free-exercise-db/Bradford_Rocky_Presses-0.webp",
      "/exercise-media/free-exercise-db/Bradford_Rocky_Presses-1.webp"
    ]
  },
  {
    "sourceId": "Butt-Ups",
    "images": [
      "/exercise-media/free-exercise-db/Butt-Ups-0.webp",
      "/exercise-media/free-exercise-db/Butt-Ups-1.webp"
    ]
  },
  {
    "sourceId": "Butt_Lift_Bridge",
    "images": [
      "/exercise-media/free-exercise-db/Butt_Lift_Bridge-0.webp",
      "/exercise-media/free-exercise-db/Butt_Lift_Bridge-1.webp"
    ]
  },
  {
    "sourceId": "Butterfly",
    "images": [
      "/exercise-media/free-exercise-db/Butterfly-0.webp",
      "/exercise-media/free-exercise-db/Butterfly-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Chest_Press",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Chest_Press-0.webp",
      "/exercise-media/free-exercise-db/Cable_Chest_Press-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Crossover",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Crossover-0.webp",
      "/exercise-media/free-exercise-db/Cable_Crossover-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Crunch",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Crunch-0.webp",
      "/exercise-media/free-exercise-db/Cable_Crunch-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Deadlifts",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Deadlifts-0.webp",
      "/exercise-media/free-exercise-db/Cable_Deadlifts-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Hammer_Curls_-_Rope_Attachment",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Hammer_Curls_-_Rope_Attachment-0.webp",
      "/exercise-media/free-exercise-db/Cable_Hammer_Curls_-_Rope_Attachment-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Hip_Adduction",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Hip_Adduction-0.webp",
      "/exercise-media/free-exercise-db/Cable_Hip_Adduction-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Incline_Pushdown",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Incline_Pushdown-0.webp",
      "/exercise-media/free-exercise-db/Cable_Incline_Pushdown-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Incline_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Incline_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Cable_Incline_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Internal_Rotation",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Internal_Rotation-0.webp",
      "/exercise-media/free-exercise-db/Cable_Internal_Rotation-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Iron_Cross",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Iron_Cross-0.webp",
      "/exercise-media/free-exercise-db/Cable_Iron_Cross-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Judo_Flip",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Judo_Flip-0.webp",
      "/exercise-media/free-exercise-db/Cable_Judo_Flip-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Lying_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Lying_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Cable_Lying_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Cable_One_Arm_Tricep_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Cable_One_Arm_Tricep_Extension-0.webp",
      "/exercise-media/free-exercise-db/Cable_One_Arm_Tricep_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Preacher_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Preacher_Curl-0.webp",
      "/exercise-media/free-exercise-db/Cable_Preacher_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Rear_Delt_Fly",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Rear_Delt_Fly-0.webp",
      "/exercise-media/free-exercise-db/Cable_Rear_Delt_Fly-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Reverse_Crunch",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Reverse_Crunch-0.webp",
      "/exercise-media/free-exercise-db/Cable_Reverse_Crunch-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Rope_Overhead_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Rope_Overhead_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Cable_Rope_Overhead_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Rope_Rear-Delt_Rows",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Rope_Rear-Delt_Rows-0.webp",
      "/exercise-media/free-exercise-db/Cable_Rope_Rear-Delt_Rows-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Russian_Twists",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Russian_Twists-0.webp",
      "/exercise-media/free-exercise-db/Cable_Russian_Twists-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Seated_Crunch",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Seated_Crunch-0.webp",
      "/exercise-media/free-exercise-db/Cable_Seated_Crunch-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Seated_Lateral_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Seated_Lateral_Raise-0.webp",
      "/exercise-media/free-exercise-db/Cable_Seated_Lateral_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Shoulder_Press",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Shoulder_Press-0.webp",
      "/exercise-media/free-exercise-db/Cable_Shoulder_Press-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Shrugs",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Shrugs-0.webp",
      "/exercise-media/free-exercise-db/Cable_Shrugs-1.webp"
    ]
  },
  {
    "sourceId": "Cable_Wrist_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Cable_Wrist_Curl-0.webp",
      "/exercise-media/free-exercise-db/Cable_Wrist_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Calf-Machine_Shoulder_Shrug",
    "images": [
      "/exercise-media/free-exercise-db/Calf-Machine_Shoulder_Shrug-0.webp",
      "/exercise-media/free-exercise-db/Calf-Machine_Shoulder_Shrug-1.webp"
    ]
  },
  {
    "sourceId": "Calf_Press",
    "images": [
      "/exercise-media/free-exercise-db/Calf_Press-0.webp",
      "/exercise-media/free-exercise-db/Calf_Press-1.webp"
    ]
  },
  {
    "sourceId": "Calf_Press_On_The_Leg_Press_Machine",
    "images": [
      "/exercise-media/free-exercise-db/Calf_Press_On_The_Leg_Press_Machine-0.webp",
      "/exercise-media/free-exercise-db/Calf_Press_On_The_Leg_Press_Machine-1.webp"
    ]
  },
  {
    "sourceId": "Calf_Raise_On_A_Dumbbell",
    "images": [
      "/exercise-media/free-exercise-db/Calf_Raise_On_A_Dumbbell-0.webp",
      "/exercise-media/free-exercise-db/Calf_Raise_On_A_Dumbbell-1.webp"
    ]
  },
  {
    "sourceId": "Calf_Raises_-_With_Bands",
    "images": [
      "/exercise-media/free-exercise-db/Calf_Raises_-_With_Bands-0.webp",
      "/exercise-media/free-exercise-db/Calf_Raises_-_With_Bands-1.webp"
    ]
  },
  {
    "sourceId": "Calf_Stretch_Elbows_Against_Wall",
    "images": [
      "/exercise-media/free-exercise-db/Calf_Stretch_Elbows_Against_Wall-0.webp",
      "/exercise-media/free-exercise-db/Calf_Stretch_Elbows_Against_Wall-1.webp"
    ]
  },
  {
    "sourceId": "Calf_Stretch_Hands_Against_Wall",
    "images": [
      "/exercise-media/free-exercise-db/Calf_Stretch_Hands_Against_Wall-0.webp",
      "/exercise-media/free-exercise-db/Calf_Stretch_Hands_Against_Wall-1.webp"
    ]
  },
  {
    "sourceId": "Calves-SMR",
    "images": [
      "/exercise-media/free-exercise-db/Calves-SMR-0.webp",
      "/exercise-media/free-exercise-db/Calves-SMR-1.webp"
    ]
  },
  {
    "sourceId": "Car_Deadlift",
    "images": [
      "/exercise-media/free-exercise-db/Car_Deadlift-0.webp",
      "/exercise-media/free-exercise-db/Car_Deadlift-1.webp"
    ]
  },
  {
    "sourceId": "Car_Drivers",
    "images": [
      "/exercise-media/free-exercise-db/Car_Drivers-0.webp",
      "/exercise-media/free-exercise-db/Car_Drivers-1.webp"
    ]
  },
  {
    "sourceId": "Carioca_Quick_Step",
    "images": [
      "/exercise-media/free-exercise-db/Carioca_Quick_Step-0.webp",
      "/exercise-media/free-exercise-db/Carioca_Quick_Step-1.webp"
    ]
  },
  {
    "sourceId": "Cat_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Cat_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Cat_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Catch_and_Overhead_Throw",
    "images": [
      "/exercise-media/free-exercise-db/Catch_and_Overhead_Throw-0.webp",
      "/exercise-media/free-exercise-db/Catch_and_Overhead_Throw-1.webp"
    ]
  },
  {
    "sourceId": "Chain_Handle_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Chain_Handle_Extension-0.webp",
      "/exercise-media/free-exercise-db/Chain_Handle_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Chain_Press",
    "images": [
      "/exercise-media/free-exercise-db/Chain_Press-0.webp",
      "/exercise-media/free-exercise-db/Chain_Press-1.webp"
    ]
  },
  {
    "sourceId": "Chair_Leg_Extended_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Chair_Leg_Extended_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Chair_Leg_Extended_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Chair_Lower_Back_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Chair_Lower_Back_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Chair_Lower_Back_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Chair_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Chair_Squat-0.webp",
      "/exercise-media/free-exercise-db/Chair_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Chair_Upper_Body_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Chair_Upper_Body_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Chair_Upper_Body_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Chest_And_Front_Of_Shoulder_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Chest_And_Front_Of_Shoulder_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Chest_And_Front_Of_Shoulder_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Chest_Push_from_3_point_stance",
    "images": [
      "/exercise-media/free-exercise-db/Chest_Push_from_3_point_stance-0.webp",
      "/exercise-media/free-exercise-db/Chest_Push_from_3_point_stance-1.webp"
    ]
  },
  {
    "sourceId": "Chest_Push_multiple_response",
    "images": [
      "/exercise-media/free-exercise-db/Chest_Push_multiple_response-0.webp",
      "/exercise-media/free-exercise-db/Chest_Push_multiple_response-1.webp"
    ]
  },
  {
    "sourceId": "Chest_Push_single_response",
    "images": [
      "/exercise-media/free-exercise-db/Chest_Push_single_response-0.webp",
      "/exercise-media/free-exercise-db/Chest_Push_single_response-1.webp"
    ]
  },
  {
    "sourceId": "Chest_Push_with_Run_Release",
    "images": [
      "/exercise-media/free-exercise-db/Chest_Push_with_Run_Release-0.webp",
      "/exercise-media/free-exercise-db/Chest_Push_with_Run_Release-1.webp"
    ]
  },
  {
    "sourceId": "Chest_Stretch_on_Stability_Ball",
    "images": [
      "/exercise-media/free-exercise-db/Chest_Stretch_on_Stability_Ball-0.webp",
      "/exercise-media/free-exercise-db/Chest_Stretch_on_Stability_Ball-1.webp"
    ]
  },
  {
    "sourceId": "Childs_Pose",
    "images": [
      "/exercise-media/free-exercise-db/Childs_Pose-0.webp",
      "/exercise-media/free-exercise-db/Childs_Pose-1.webp"
    ]
  },
  {
    "sourceId": "Chin-Up",
    "images": [
      "/exercise-media/free-exercise-db/Chin-Up-0.webp",
      "/exercise-media/free-exercise-db/Chin-Up-1.webp"
    ]
  },
  {
    "sourceId": "Chin_To_Chest_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Chin_To_Chest_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Chin_To_Chest_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Circus_Bell",
    "images": [
      "/exercise-media/free-exercise-db/Circus_Bell-0.webp",
      "/exercise-media/free-exercise-db/Circus_Bell-1.webp"
    ]
  },
  {
    "sourceId": "Clean",
    "images": [
      "/exercise-media/free-exercise-db/Clean-0.webp",
      "/exercise-media/free-exercise-db/Clean-1.webp"
    ]
  },
  {
    "sourceId": "Clean_Deadlift",
    "images": [
      "/exercise-media/free-exercise-db/Clean_Deadlift-0.webp",
      "/exercise-media/free-exercise-db/Clean_Deadlift-1.webp"
    ]
  },
  {
    "sourceId": "Clean_Pull",
    "images": [
      "/exercise-media/free-exercise-db/Clean_Pull-0.webp",
      "/exercise-media/free-exercise-db/Clean_Pull-1.webp"
    ]
  },
  {
    "sourceId": "Clean_Shrug",
    "images": [
      "/exercise-media/free-exercise-db/Clean_Shrug-0.webp",
      "/exercise-media/free-exercise-db/Clean_Shrug-1.webp"
    ]
  },
  {
    "sourceId": "Clean_and_Jerk",
    "images": [
      "/exercise-media/free-exercise-db/Clean_and_Jerk-0.webp",
      "/exercise-media/free-exercise-db/Clean_and_Jerk-1.webp"
    ]
  },
  {
    "sourceId": "Clean_and_Press",
    "images": [
      "/exercise-media/free-exercise-db/Clean_and_Press-0.webp",
      "/exercise-media/free-exercise-db/Clean_and_Press-1.webp"
    ]
  },
  {
    "sourceId": "Clean_from_Blocks",
    "images": [
      "/exercise-media/free-exercise-db/Clean_from_Blocks-0.webp",
      "/exercise-media/free-exercise-db/Clean_from_Blocks-1.webp"
    ]
  },
  {
    "sourceId": "Clock_Push-Up",
    "images": [
      "/exercise-media/free-exercise-db/Clock_Push-Up-0.webp",
      "/exercise-media/free-exercise-db/Clock_Push-Up-1.webp"
    ]
  },
  {
    "sourceId": "Close-Grip_Barbell_Bench_Press",
    "images": [
      "/exercise-media/free-exercise-db/Close-Grip_Barbell_Bench_Press-0.webp",
      "/exercise-media/free-exercise-db/Close-Grip_Barbell_Bench_Press-1.webp"
    ]
  },
  {
    "sourceId": "Close-Grip_Dumbbell_Press",
    "images": [
      "/exercise-media/free-exercise-db/Close-Grip_Dumbbell_Press-0.webp",
      "/exercise-media/free-exercise-db/Close-Grip_Dumbbell_Press-1.webp"
    ]
  },
  {
    "sourceId": "Close-Grip_EZ-Bar_Curl_with_Band",
    "images": [
      "/exercise-media/free-exercise-db/Close-Grip_EZ-Bar_Curl_with_Band-0.webp",
      "/exercise-media/free-exercise-db/Close-Grip_EZ-Bar_Curl_with_Band-1.webp"
    ]
  },
  {
    "sourceId": "Close-Grip_EZ-Bar_Press",
    "images": [
      "/exercise-media/free-exercise-db/Close-Grip_EZ-Bar_Press-0.webp",
      "/exercise-media/free-exercise-db/Close-Grip_EZ-Bar_Press-1.webp"
    ]
  },
  {
    "sourceId": "Close-Grip_EZ_Bar_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Close-Grip_EZ_Bar_Curl-0.webp",
      "/exercise-media/free-exercise-db/Close-Grip_EZ_Bar_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Close-Grip_Front_Lat_Pulldown",
    "images": [
      "/exercise-media/free-exercise-db/Close-Grip_Front_Lat_Pulldown-0.webp",
      "/exercise-media/free-exercise-db/Close-Grip_Front_Lat_Pulldown-1.webp"
    ]
  },
  {
    "sourceId": "Close-Grip_Push-Up_off_of_a_Dumbbell",
    "images": [
      "/exercise-media/free-exercise-db/Close-Grip_Push-Up_off_of_a_Dumbbell-0.webp",
      "/exercise-media/free-exercise-db/Close-Grip_Push-Up_off_of_a_Dumbbell-1.webp"
    ]
  },
  {
    "sourceId": "Close-Grip_Standing_Barbell_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Close-Grip_Standing_Barbell_Curl-0.webp",
      "/exercise-media/free-exercise-db/Close-Grip_Standing_Barbell_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Cocoons",
    "images": [
      "/exercise-media/free-exercise-db/Cocoons-0.webp",
      "/exercise-media/free-exercise-db/Cocoons-1.webp"
    ]
  },
  {
    "sourceId": "Conans_Wheel",
    "images": [
      "/exercise-media/free-exercise-db/Conans_Wheel-0.webp",
      "/exercise-media/free-exercise-db/Conans_Wheel-1.webp"
    ]
  },
  {
    "sourceId": "Concentration_Curls",
    "images": [
      "/exercise-media/free-exercise-db/Concentration_Curls-0.webp",
      "/exercise-media/free-exercise-db/Concentration_Curls-1.webp"
    ]
  },
  {
    "sourceId": "Cross-Body_Crunch",
    "images": [
      "/exercise-media/free-exercise-db/Cross-Body_Crunch-0.webp",
      "/exercise-media/free-exercise-db/Cross-Body_Crunch-1.webp"
    ]
  },
  {
    "sourceId": "Cross_Body_Hammer_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Cross_Body_Hammer_Curl-0.webp",
      "/exercise-media/free-exercise-db/Cross_Body_Hammer_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Cross_Over_-_With_Bands",
    "images": [
      "/exercise-media/free-exercise-db/Cross_Over_-_With_Bands-0.webp",
      "/exercise-media/free-exercise-db/Cross_Over_-_With_Bands-1.webp"
    ]
  },
  {
    "sourceId": "Crossover_Reverse_Lunge",
    "images": [
      "/exercise-media/free-exercise-db/Crossover_Reverse_Lunge-0.webp",
      "/exercise-media/free-exercise-db/Crossover_Reverse_Lunge-1.webp"
    ]
  },
  {
    "sourceId": "Crucifix",
    "images": [
      "/exercise-media/free-exercise-db/Crucifix-0.webp",
      "/exercise-media/free-exercise-db/Crucifix-1.webp"
    ]
  },
  {
    "sourceId": "Crunch_-_Hands_Overhead",
    "images": [
      "/exercise-media/free-exercise-db/Crunch_-_Hands_Overhead-0.webp",
      "/exercise-media/free-exercise-db/Crunch_-_Hands_Overhead-1.webp"
    ]
  },
  {
    "sourceId": "Crunch_-_Legs_On_Exercise_Ball",
    "images": [
      "/exercise-media/free-exercise-db/Crunch_-_Legs_On_Exercise_Ball-0.webp",
      "/exercise-media/free-exercise-db/Crunch_-_Legs_On_Exercise_Ball-1.webp"
    ]
  },
  {
    "sourceId": "Crunches",
    "images": [
      "/exercise-media/free-exercise-db/Crunches-0.webp",
      "/exercise-media/free-exercise-db/Crunches-1.webp"
    ]
  },
  {
    "sourceId": "Cuban_Press",
    "images": [
      "/exercise-media/free-exercise-db/Cuban_Press-0.webp",
      "/exercise-media/free-exercise-db/Cuban_Press-1.webp"
    ]
  },
  {
    "sourceId": "Dancers_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Dancers_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Dancers_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Dead_Bug",
    "images": [
      "/exercise-media/free-exercise-db/Dead_Bug-0.webp",
      "/exercise-media/free-exercise-db/Dead_Bug-1.webp"
    ]
  },
  {
    "sourceId": "Deadlift_with_Bands",
    "images": [
      "/exercise-media/free-exercise-db/Deadlift_with_Bands-0.webp",
      "/exercise-media/free-exercise-db/Deadlift_with_Bands-1.webp"
    ]
  },
  {
    "sourceId": "Deadlift_with_Chains",
    "images": [
      "/exercise-media/free-exercise-db/Deadlift_with_Chains-0.webp",
      "/exercise-media/free-exercise-db/Deadlift_with_Chains-1.webp"
    ]
  },
  {
    "sourceId": "Decline_Barbell_Bench_Press",
    "images": [
      "/exercise-media/free-exercise-db/Decline_Barbell_Bench_Press-0.webp",
      "/exercise-media/free-exercise-db/Decline_Barbell_Bench_Press-1.webp"
    ]
  },
  {
    "sourceId": "Decline_Close-Grip_Bench_To_Skull_Crusher",
    "images": [
      "/exercise-media/free-exercise-db/Decline_Close-Grip_Bench_To_Skull_Crusher-0.webp",
      "/exercise-media/free-exercise-db/Decline_Close-Grip_Bench_To_Skull_Crusher-1.webp"
    ]
  },
  {
    "sourceId": "Decline_Crunch",
    "images": [
      "/exercise-media/free-exercise-db/Decline_Crunch-0.webp",
      "/exercise-media/free-exercise-db/Decline_Crunch-1.webp"
    ]
  },
  {
    "sourceId": "Decline_Dumbbell_Bench_Press",
    "images": [
      "/exercise-media/free-exercise-db/Decline_Dumbbell_Bench_Press-0.webp",
      "/exercise-media/free-exercise-db/Decline_Dumbbell_Bench_Press-1.webp"
    ]
  },
  {
    "sourceId": "Decline_Dumbbell_Flyes",
    "images": [
      "/exercise-media/free-exercise-db/Decline_Dumbbell_Flyes-0.webp",
      "/exercise-media/free-exercise-db/Decline_Dumbbell_Flyes-1.webp"
    ]
  },
  {
    "sourceId": "Decline_Dumbbell_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Decline_Dumbbell_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Decline_Dumbbell_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Decline_EZ_Bar_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Decline_EZ_Bar_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Decline_EZ_Bar_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Decline_Oblique_Crunch",
    "images": [
      "/exercise-media/free-exercise-db/Decline_Oblique_Crunch-0.webp",
      "/exercise-media/free-exercise-db/Decline_Oblique_Crunch-1.webp"
    ]
  },
  {
    "sourceId": "Decline_Push-Up",
    "images": [
      "/exercise-media/free-exercise-db/Decline_Push-Up-0.webp",
      "/exercise-media/free-exercise-db/Decline_Push-Up-1.webp"
    ]
  },
  {
    "sourceId": "Decline_Reverse_Crunch",
    "images": [
      "/exercise-media/free-exercise-db/Decline_Reverse_Crunch-0.webp",
      "/exercise-media/free-exercise-db/Decline_Reverse_Crunch-1.webp"
    ]
  },
  {
    "sourceId": "Decline_Smith_Press",
    "images": [
      "/exercise-media/free-exercise-db/Decline_Smith_Press-0.webp",
      "/exercise-media/free-exercise-db/Decline_Smith_Press-1.webp"
    ]
  },
  {
    "sourceId": "Deficit_Deadlift",
    "images": [
      "/exercise-media/free-exercise-db/Deficit_Deadlift-0.webp",
      "/exercise-media/free-exercise-db/Deficit_Deadlift-1.webp"
    ]
  },
  {
    "sourceId": "Depth_Jump_Leap",
    "images": [
      "/exercise-media/free-exercise-db/Depth_Jump_Leap-0.webp",
      "/exercise-media/free-exercise-db/Depth_Jump_Leap-1.webp"
    ]
  },
  {
    "sourceId": "Dip_Machine",
    "images": [
      "/exercise-media/free-exercise-db/Dip_Machine-0.webp",
      "/exercise-media/free-exercise-db/Dip_Machine-1.webp"
    ]
  },
  {
    "sourceId": "Dips_-_Chest_Version",
    "images": [
      "/exercise-media/free-exercise-db/Dips_-_Chest_Version-0.webp",
      "/exercise-media/free-exercise-db/Dips_-_Chest_Version-1.webp"
    ]
  },
  {
    "sourceId": "Dips_-_Triceps_Version",
    "images": [
      "/exercise-media/free-exercise-db/Dips_-_Triceps_Version-0.webp",
      "/exercise-media/free-exercise-db/Dips_-_Triceps_Version-1.webp"
    ]
  },
  {
    "sourceId": "Donkey_Calf_Raises",
    "images": [
      "/exercise-media/free-exercise-db/Donkey_Calf_Raises-0.webp",
      "/exercise-media/free-exercise-db/Donkey_Calf_Raises-1.webp"
    ]
  },
  {
    "sourceId": "Double_Kettlebell_Alternating_Hang_Clean",
    "images": [
      "/exercise-media/free-exercise-db/Double_Kettlebell_Alternating_Hang_Clean-0.webp",
      "/exercise-media/free-exercise-db/Double_Kettlebell_Alternating_Hang_Clean-1.webp"
    ]
  },
  {
    "sourceId": "Double_Kettlebell_Jerk",
    "images": [
      "/exercise-media/free-exercise-db/Double_Kettlebell_Jerk-0.webp",
      "/exercise-media/free-exercise-db/Double_Kettlebell_Jerk-1.webp"
    ]
  },
  {
    "sourceId": "Double_Kettlebell_Push_Press",
    "images": [
      "/exercise-media/free-exercise-db/Double_Kettlebell_Push_Press-0.webp",
      "/exercise-media/free-exercise-db/Double_Kettlebell_Push_Press-1.webp"
    ]
  },
  {
    "sourceId": "Double_Kettlebell_Snatch",
    "images": [
      "/exercise-media/free-exercise-db/Double_Kettlebell_Snatch-0.webp",
      "/exercise-media/free-exercise-db/Double_Kettlebell_Snatch-1.webp"
    ]
  },
  {
    "sourceId": "Double_Kettlebell_Windmill",
    "images": [
      "/exercise-media/free-exercise-db/Double_Kettlebell_Windmill-0.webp",
      "/exercise-media/free-exercise-db/Double_Kettlebell_Windmill-1.webp"
    ]
  },
  {
    "sourceId": "Double_Leg_Butt_Kick",
    "images": [
      "/exercise-media/free-exercise-db/Double_Leg_Butt_Kick-0.webp",
      "/exercise-media/free-exercise-db/Double_Leg_Butt_Kick-1.webp"
    ]
  },
  {
    "sourceId": "Downward_Facing_Balance",
    "images": [
      "/exercise-media/free-exercise-db/Downward_Facing_Balance-0.webp",
      "/exercise-media/free-exercise-db/Downward_Facing_Balance-1.webp"
    ]
  },
  {
    "sourceId": "Drag_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Drag_Curl-0.webp",
      "/exercise-media/free-exercise-db/Drag_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Drop_Push",
    "images": [
      "/exercise-media/free-exercise-db/Drop_Push-0.webp",
      "/exercise-media/free-exercise-db/Drop_Push-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Alternate_Bicep_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Alternate_Bicep_Curl-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Alternate_Bicep_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Bench_Press",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Bench_Press-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Bench_Press-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Bench_Press_with_Neutral_Grip",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Bench_Press_with_Neutral_Grip-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Bench_Press_with_Neutral_Grip-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Bicep_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Bicep_Curl-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Bicep_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Clean",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Clean-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Clean-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Floor_Press",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Floor_Press-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Floor_Press-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Flyes",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Flyes-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Flyes-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Incline_Row",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Incline_Row-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Incline_Row-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Incline_Shoulder_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Incline_Shoulder_Raise-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Incline_Shoulder_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Lunges",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Lunges-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Lunges-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Lying_One-Arm_Rear_Lateral_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Lying_One-Arm_Rear_Lateral_Raise-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Lying_One-Arm_Rear_Lateral_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Lying_Pronation",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Lying_Pronation-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Lying_Pronation-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Lying_Rear_Lateral_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Lying_Rear_Lateral_Raise-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Lying_Rear_Lateral_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Lying_Supination",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Lying_Supination-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Lying_Supination-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_One-Arm_Shoulder_Press",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_One-Arm_Shoulder_Press-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_One-Arm_Shoulder_Press-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_One-Arm_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_One-Arm_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_One-Arm_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_One-Arm_Upright_Row",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_One-Arm_Upright_Row-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_One-Arm_Upright_Row-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Prone_Incline_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Prone_Incline_Curl-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Prone_Incline_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Raise-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Rear_Lunge",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Rear_Lunge-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Rear_Lunge-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Scaption",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Scaption-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Scaption-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Seated_Box_Jump",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Seated_Box_Jump-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Seated_Box_Jump-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Seated_One-Leg_Calf_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Seated_One-Leg_Calf_Raise-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Seated_One-Leg_Calf_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Shoulder_Press",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Shoulder_Press-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Shoulder_Press-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Shrug",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Shrug-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Shrug-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Side_Bend",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Side_Bend-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Side_Bend-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Squat-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Squat_To_A_Bench",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Squat_To_A_Bench-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Squat_To_A_Bench-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Step_Ups",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Step_Ups-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Step_Ups-1.webp"
    ]
  },
  {
    "sourceId": "Dumbbell_Tricep_Extension_-Pronated_Grip",
    "images": [
      "/exercise-media/free-exercise-db/Dumbbell_Tricep_Extension_-Pronated_Grip-0.webp",
      "/exercise-media/free-exercise-db/Dumbbell_Tricep_Extension_-Pronated_Grip-1.webp"
    ]
  },
  {
    "sourceId": "Dynamic_Back_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Dynamic_Back_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Dynamic_Back_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Dynamic_Chest_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Dynamic_Chest_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Dynamic_Chest_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "EZ-Bar_Curl",
    "images": [
      "/exercise-media/free-exercise-db/EZ-Bar_Curl-0.webp",
      "/exercise-media/free-exercise-db/EZ-Bar_Curl-1.webp"
    ]
  },
  {
    "sourceId": "EZ-Bar_Skullcrusher",
    "images": [
      "/exercise-media/free-exercise-db/EZ-Bar_Skullcrusher-0.webp",
      "/exercise-media/free-exercise-db/EZ-Bar_Skullcrusher-1.webp"
    ]
  },
  {
    "sourceId": "Elbow_Circles",
    "images": [
      "/exercise-media/free-exercise-db/Elbow_Circles-0.webp",
      "/exercise-media/free-exercise-db/Elbow_Circles-1.webp"
    ]
  },
  {
    "sourceId": "Elbow_to_Knee",
    "images": [
      "/exercise-media/free-exercise-db/Elbow_to_Knee-0.webp",
      "/exercise-media/free-exercise-db/Elbow_to_Knee-1.webp"
    ]
  },
  {
    "sourceId": "Elbows_Back",
    "images": [
      "/exercise-media/free-exercise-db/Elbows_Back-0.webp",
      "/exercise-media/free-exercise-db/Elbows_Back-1.webp"
    ]
  },
  {
    "sourceId": "Elevated_Back_Lunge",
    "images": [
      "/exercise-media/free-exercise-db/Elevated_Back_Lunge-0.webp",
      "/exercise-media/free-exercise-db/Elevated_Back_Lunge-1.webp"
    ]
  },
  {
    "sourceId": "Elevated_Cable_Rows",
    "images": [
      "/exercise-media/free-exercise-db/Elevated_Cable_Rows-0.webp",
      "/exercise-media/free-exercise-db/Elevated_Cable_Rows-1.webp"
    ]
  },
  {
    "sourceId": "Elliptical_Trainer",
    "images": [
      "/exercise-media/free-exercise-db/Elliptical_Trainer-0.webp",
      "/exercise-media/free-exercise-db/Elliptical_Trainer-1.webp"
    ]
  },
  {
    "sourceId": "Exercise_Ball_Crunch",
    "images": [
      "/exercise-media/free-exercise-db/Exercise_Ball_Crunch-0.webp",
      "/exercise-media/free-exercise-db/Exercise_Ball_Crunch-1.webp"
    ]
  },
  {
    "sourceId": "Exercise_Ball_Pull-In",
    "images": [
      "/exercise-media/free-exercise-db/Exercise_Ball_Pull-In-0.webp",
      "/exercise-media/free-exercise-db/Exercise_Ball_Pull-In-1.webp"
    ]
  },
  {
    "sourceId": "Extended_Range_One-Arm_Kettlebell_Floor_Press",
    "images": [
      "/exercise-media/free-exercise-db/Extended_Range_One-Arm_Kettlebell_Floor_Press-0.webp",
      "/exercise-media/free-exercise-db/Extended_Range_One-Arm_Kettlebell_Floor_Press-1.webp"
    ]
  },
  {
    "sourceId": "External_Rotation",
    "images": [
      "/exercise-media/free-exercise-db/External_Rotation-0.webp",
      "/exercise-media/free-exercise-db/External_Rotation-1.webp"
    ]
  },
  {
    "sourceId": "External_Rotation_with_Band",
    "images": [
      "/exercise-media/free-exercise-db/External_Rotation_with_Band-0.webp",
      "/exercise-media/free-exercise-db/External_Rotation_with_Band-1.webp"
    ]
  },
  {
    "sourceId": "External_Rotation_with_Cable",
    "images": [
      "/exercise-media/free-exercise-db/External_Rotation_with_Cable-0.webp",
      "/exercise-media/free-exercise-db/External_Rotation_with_Cable-1.webp"
    ]
  },
  {
    "sourceId": "Face_Pull",
    "images": [
      "/exercise-media/free-exercise-db/Face_Pull-0.webp",
      "/exercise-media/free-exercise-db/Face_Pull-1.webp"
    ]
  },
  {
    "sourceId": "Farmers_Walk",
    "images": [
      "/exercise-media/free-exercise-db/Farmers_Walk-0.webp",
      "/exercise-media/free-exercise-db/Farmers_Walk-1.webp"
    ]
  },
  {
    "sourceId": "Fast_Skipping",
    "images": [
      "/exercise-media/free-exercise-db/Fast_Skipping-0.webp",
      "/exercise-media/free-exercise-db/Fast_Skipping-1.webp"
    ]
  },
  {
    "sourceId": "Finger_Curls",
    "images": [
      "/exercise-media/free-exercise-db/Finger_Curls-0.webp",
      "/exercise-media/free-exercise-db/Finger_Curls-1.webp"
    ]
  },
  {
    "sourceId": "Flat_Bench_Cable_Flyes",
    "images": [
      "/exercise-media/free-exercise-db/Flat_Bench_Cable_Flyes-0.webp",
      "/exercise-media/free-exercise-db/Flat_Bench_Cable_Flyes-1.webp"
    ]
  },
  {
    "sourceId": "Flat_Bench_Leg_Pull-In",
    "images": [
      "/exercise-media/free-exercise-db/Flat_Bench_Leg_Pull-In-0.webp",
      "/exercise-media/free-exercise-db/Flat_Bench_Leg_Pull-In-1.webp"
    ]
  },
  {
    "sourceId": "Flat_Bench_Lying_Leg_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Flat_Bench_Lying_Leg_Raise-0.webp",
      "/exercise-media/free-exercise-db/Flat_Bench_Lying_Leg_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Flexor_Incline_Dumbbell_Curls",
    "images": [
      "/exercise-media/free-exercise-db/Flexor_Incline_Dumbbell_Curls-0.webp",
      "/exercise-media/free-exercise-db/Flexor_Incline_Dumbbell_Curls-1.webp"
    ]
  },
  {
    "sourceId": "Floor_Glute-Ham_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Floor_Glute-Ham_Raise-0.webp",
      "/exercise-media/free-exercise-db/Floor_Glute-Ham_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Floor_Press",
    "images": [
      "/exercise-media/free-exercise-db/Floor_Press-0.webp",
      "/exercise-media/free-exercise-db/Floor_Press-1.webp"
    ]
  },
  {
    "sourceId": "Floor_Press_with_Chains",
    "images": [
      "/exercise-media/free-exercise-db/Floor_Press_with_Chains-0.webp",
      "/exercise-media/free-exercise-db/Floor_Press_with_Chains-1.webp"
    ]
  },
  {
    "sourceId": "Flutter_Kicks",
    "images": [
      "/exercise-media/free-exercise-db/Flutter_Kicks-0.webp",
      "/exercise-media/free-exercise-db/Flutter_Kicks-1.webp"
    ]
  },
  {
    "sourceId": "Foot-SMR",
    "images": [
      "/exercise-media/free-exercise-db/Foot-SMR-0.webp",
      "/exercise-media/free-exercise-db/Foot-SMR-1.webp"
    ]
  },
  {
    "sourceId": "Forward_Drag_with_Press",
    "images": [
      "/exercise-media/free-exercise-db/Forward_Drag_with_Press-0.webp",
      "/exercise-media/free-exercise-db/Forward_Drag_with_Press-1.webp"
    ]
  },
  {
    "sourceId": "Frankenstein_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Frankenstein_Squat-0.webp",
      "/exercise-media/free-exercise-db/Frankenstein_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Freehand_Jump_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Freehand_Jump_Squat-0.webp",
      "/exercise-media/free-exercise-db/Freehand_Jump_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Frog_Hops",
    "images": [
      "/exercise-media/free-exercise-db/Frog_Hops-0.webp",
      "/exercise-media/free-exercise-db/Frog_Hops-1.webp"
    ]
  },
  {
    "sourceId": "Frog_Sit-Ups",
    "images": [
      "/exercise-media/free-exercise-db/Frog_Sit-Ups-0.webp",
      "/exercise-media/free-exercise-db/Frog_Sit-Ups-1.webp"
    ]
  },
  {
    "sourceId": "Front_Barbell_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Front_Barbell_Squat-0.webp",
      "/exercise-media/free-exercise-db/Front_Barbell_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Front_Barbell_Squat_To_A_Bench",
    "images": [
      "/exercise-media/free-exercise-db/Front_Barbell_Squat_To_A_Bench-0.webp",
      "/exercise-media/free-exercise-db/Front_Barbell_Squat_To_A_Bench-1.webp"
    ]
  },
  {
    "sourceId": "Front_Box_Jump",
    "images": [
      "/exercise-media/free-exercise-db/Front_Box_Jump-0.webp",
      "/exercise-media/free-exercise-db/Front_Box_Jump-1.webp"
    ]
  },
  {
    "sourceId": "Front_Cable_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Front_Cable_Raise-0.webp",
      "/exercise-media/free-exercise-db/Front_Cable_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Front_Cone_Hops_or_hurdle_hops",
    "images": [
      "/exercise-media/free-exercise-db/Front_Cone_Hops_or_hurdle_hops-0.webp",
      "/exercise-media/free-exercise-db/Front_Cone_Hops_or_hurdle_hops-1.webp"
    ]
  },
  {
    "sourceId": "Front_Dumbbell_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Front_Dumbbell_Raise-0.webp",
      "/exercise-media/free-exercise-db/Front_Dumbbell_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Front_Incline_Dumbbell_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Front_Incline_Dumbbell_Raise-0.webp",
      "/exercise-media/free-exercise-db/Front_Incline_Dumbbell_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Front_Leg_Raises",
    "images": [
      "/exercise-media/free-exercise-db/Front_Leg_Raises-0.webp",
      "/exercise-media/free-exercise-db/Front_Leg_Raises-1.webp"
    ]
  },
  {
    "sourceId": "Front_Plate_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Front_Plate_Raise-0.webp",
      "/exercise-media/free-exercise-db/Front_Plate_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Front_Raise_And_Pullover",
    "images": [
      "/exercise-media/free-exercise-db/Front_Raise_And_Pullover-0.webp",
      "/exercise-media/free-exercise-db/Front_Raise_And_Pullover-1.webp"
    ]
  },
  {
    "sourceId": "Front_Squat_Clean_Grip",
    "images": [
      "/exercise-media/free-exercise-db/Front_Squat_Clean_Grip-0.webp",
      "/exercise-media/free-exercise-db/Front_Squat_Clean_Grip-1.webp"
    ]
  },
  {
    "sourceId": "Front_Squats_With_Two_Kettlebells",
    "images": [
      "/exercise-media/free-exercise-db/Front_Squats_With_Two_Kettlebells-0.webp",
      "/exercise-media/free-exercise-db/Front_Squats_With_Two_Kettlebells-1.webp"
    ]
  },
  {
    "sourceId": "Front_Two-Dumbbell_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Front_Two-Dumbbell_Raise-0.webp",
      "/exercise-media/free-exercise-db/Front_Two-Dumbbell_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Full_Range-Of-Motion_Lat_Pulldown",
    "images": [
      "/exercise-media/free-exercise-db/Full_Range-Of-Motion_Lat_Pulldown-0.webp",
      "/exercise-media/free-exercise-db/Full_Range-Of-Motion_Lat_Pulldown-1.webp"
    ]
  },
  {
    "sourceId": "Gironda_Sternum_Chins",
    "images": [
      "/exercise-media/free-exercise-db/Gironda_Sternum_Chins-0.webp",
      "/exercise-media/free-exercise-db/Gironda_Sternum_Chins-1.webp"
    ]
  },
  {
    "sourceId": "Glute_Ham_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Glute_Ham_Raise-0.webp",
      "/exercise-media/free-exercise-db/Glute_Ham_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Glute_Kickback",
    "images": [
      "/exercise-media/free-exercise-db/Glute_Kickback-0.webp",
      "/exercise-media/free-exercise-db/Glute_Kickback-1.webp"
    ]
  },
  {
    "sourceId": "Goblet_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Goblet_Squat-0.webp",
      "/exercise-media/free-exercise-db/Goblet_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Good_Morning",
    "images": [
      "/exercise-media/free-exercise-db/Good_Morning-0.webp",
      "/exercise-media/free-exercise-db/Good_Morning-1.webp"
    ]
  },
  {
    "sourceId": "Good_Morning_off_Pins",
    "images": [
      "/exercise-media/free-exercise-db/Good_Morning_off_Pins-0.webp",
      "/exercise-media/free-exercise-db/Good_Morning_off_Pins-1.webp"
    ]
  },
  {
    "sourceId": "Gorilla_Chin_Crunch",
    "images": [
      "/exercise-media/free-exercise-db/Gorilla_Chin_Crunch-0.webp",
      "/exercise-media/free-exercise-db/Gorilla_Chin_Crunch-1.webp"
    ]
  },
  {
    "sourceId": "Groin_and_Back_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Groin_and_Back_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Groin_and_Back_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Groiners",
    "images": [
      "/exercise-media/free-exercise-db/Groiners-0.webp",
      "/exercise-media/free-exercise-db/Groiners-1.webp"
    ]
  },
  {
    "sourceId": "Hack_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Hack_Squat-0.webp",
      "/exercise-media/free-exercise-db/Hack_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Hammer_Curls",
    "images": [
      "/exercise-media/free-exercise-db/Hammer_Curls-0.webp",
      "/exercise-media/free-exercise-db/Hammer_Curls-1.webp"
    ]
  },
  {
    "sourceId": "Hammer_Grip_Incline_DB_Bench_Press",
    "images": [
      "/exercise-media/free-exercise-db/Hammer_Grip_Incline_DB_Bench_Press-0.webp",
      "/exercise-media/free-exercise-db/Hammer_Grip_Incline_DB_Bench_Press-1.webp"
    ]
  },
  {
    "sourceId": "Hamstring-SMR",
    "images": [
      "/exercise-media/free-exercise-db/Hamstring-SMR-0.webp",
      "/exercise-media/free-exercise-db/Hamstring-SMR-1.webp"
    ]
  },
  {
    "sourceId": "Hamstring_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Hamstring_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Hamstring_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Handstand_Push-Ups",
    "images": [
      "/exercise-media/free-exercise-db/Handstand_Push-Ups-0.webp",
      "/exercise-media/free-exercise-db/Handstand_Push-Ups-1.webp"
    ]
  },
  {
    "sourceId": "Hang_Clean",
    "images": [
      "/exercise-media/free-exercise-db/Hang_Clean-0.webp",
      "/exercise-media/free-exercise-db/Hang_Clean-1.webp"
    ]
  },
  {
    "sourceId": "Hang_Clean_-_Below_the_Knees",
    "images": [
      "/exercise-media/free-exercise-db/Hang_Clean_-_Below_the_Knees-0.webp",
      "/exercise-media/free-exercise-db/Hang_Clean_-_Below_the_Knees-1.webp"
    ]
  },
  {
    "sourceId": "Hang_Snatch",
    "images": [
      "/exercise-media/free-exercise-db/Hang_Snatch-0.webp",
      "/exercise-media/free-exercise-db/Hang_Snatch-1.webp"
    ]
  },
  {
    "sourceId": "Hang_Snatch_-_Below_Knees",
    "images": [
      "/exercise-media/free-exercise-db/Hang_Snatch_-_Below_Knees-0.webp",
      "/exercise-media/free-exercise-db/Hang_Snatch_-_Below_Knees-1.webp"
    ]
  },
  {
    "sourceId": "Hanging_Bar_Good_Morning",
    "images": [
      "/exercise-media/free-exercise-db/Hanging_Bar_Good_Morning-0.webp",
      "/exercise-media/free-exercise-db/Hanging_Bar_Good_Morning-1.webp"
    ]
  },
  {
    "sourceId": "Hanging_Leg_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Hanging_Leg_Raise-0.webp",
      "/exercise-media/free-exercise-db/Hanging_Leg_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Hanging_Pike",
    "images": [
      "/exercise-media/free-exercise-db/Hanging_Pike-0.webp",
      "/exercise-media/free-exercise-db/Hanging_Pike-1.webp"
    ]
  },
  {
    "sourceId": "Heaving_Snatch_Balance",
    "images": [
      "/exercise-media/free-exercise-db/Heaving_Snatch_Balance-0.webp",
      "/exercise-media/free-exercise-db/Heaving_Snatch_Balance-1.webp"
    ]
  },
  {
    "sourceId": "Heavy_Bag_Thrust",
    "images": [
      "/exercise-media/free-exercise-db/Heavy_Bag_Thrust-0.webp",
      "/exercise-media/free-exercise-db/Heavy_Bag_Thrust-1.webp"
    ]
  },
  {
    "sourceId": "High_Cable_Curls",
    "images": [
      "/exercise-media/free-exercise-db/High_Cable_Curls-0.webp",
      "/exercise-media/free-exercise-db/High_Cable_Curls-1.webp"
    ]
  },
  {
    "sourceId": "Hip_Circles_prone",
    "images": [
      "/exercise-media/free-exercise-db/Hip_Circles_prone-0.webp",
      "/exercise-media/free-exercise-db/Hip_Circles_prone-1.webp"
    ]
  },
  {
    "sourceId": "Hip_Extension_with_Bands",
    "images": [
      "/exercise-media/free-exercise-db/Hip_Extension_with_Bands-0.webp",
      "/exercise-media/free-exercise-db/Hip_Extension_with_Bands-1.webp"
    ]
  },
  {
    "sourceId": "Hip_Flexion_with_Band",
    "images": [
      "/exercise-media/free-exercise-db/Hip_Flexion_with_Band-0.webp",
      "/exercise-media/free-exercise-db/Hip_Flexion_with_Band-1.webp"
    ]
  },
  {
    "sourceId": "Hip_Lift_with_Band",
    "images": [
      "/exercise-media/free-exercise-db/Hip_Lift_with_Band-0.webp",
      "/exercise-media/free-exercise-db/Hip_Lift_with_Band-1.webp"
    ]
  },
  {
    "sourceId": "Hug_A_Ball",
    "images": [
      "/exercise-media/free-exercise-db/Hug_A_Ball-0.webp",
      "/exercise-media/free-exercise-db/Hug_A_Ball-1.webp"
    ]
  },
  {
    "sourceId": "Hug_Knees_To_Chest",
    "images": [
      "/exercise-media/free-exercise-db/Hug_Knees_To_Chest-0.webp",
      "/exercise-media/free-exercise-db/Hug_Knees_To_Chest-1.webp"
    ]
  },
  {
    "sourceId": "Hurdle_Hops",
    "images": [
      "/exercise-media/free-exercise-db/Hurdle_Hops-0.webp",
      "/exercise-media/free-exercise-db/Hurdle_Hops-1.webp"
    ]
  },
  {
    "sourceId": "Hyperextensions_Back_Extensions",
    "images": [
      "/exercise-media/free-exercise-db/Hyperextensions_Back_Extensions-0.webp",
      "/exercise-media/free-exercise-db/Hyperextensions_Back_Extensions-1.webp"
    ]
  },
  {
    "sourceId": "Hyperextensions_With_No_Hyperextension_Bench",
    "images": [
      "/exercise-media/free-exercise-db/Hyperextensions_With_No_Hyperextension_Bench-0.webp",
      "/exercise-media/free-exercise-db/Hyperextensions_With_No_Hyperextension_Bench-1.webp"
    ]
  },
  {
    "sourceId": "IT_Band_and_Glute_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/IT_Band_and_Glute_Stretch-0.webp",
      "/exercise-media/free-exercise-db/IT_Band_and_Glute_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Iliotibial_Tract-SMR",
    "images": [
      "/exercise-media/free-exercise-db/Iliotibial_Tract-SMR-0.webp",
      "/exercise-media/free-exercise-db/Iliotibial_Tract-SMR-1.webp"
    ]
  },
  {
    "sourceId": "Inchworm",
    "images": [
      "/exercise-media/free-exercise-db/Inchworm-0.webp",
      "/exercise-media/free-exercise-db/Inchworm-1.webp"
    ]
  },
  {
    "sourceId": "Incline_Barbell_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Incline_Barbell_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Incline_Barbell_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Incline_Bench_Pull",
    "images": [
      "/exercise-media/free-exercise-db/Incline_Bench_Pull-0.webp",
      "/exercise-media/free-exercise-db/Incline_Bench_Pull-1.webp"
    ]
  },
  {
    "sourceId": "Incline_Cable_Chest_Press",
    "images": [
      "/exercise-media/free-exercise-db/Incline_Cable_Chest_Press-0.webp",
      "/exercise-media/free-exercise-db/Incline_Cable_Chest_Press-1.webp"
    ]
  },
  {
    "sourceId": "Incline_Cable_Flye",
    "images": [
      "/exercise-media/free-exercise-db/Incline_Cable_Flye-0.webp",
      "/exercise-media/free-exercise-db/Incline_Cable_Flye-1.webp"
    ]
  },
  {
    "sourceId": "Incline_Dumbbell_Bench_With_Palms_Facing_In",
    "images": [
      "/exercise-media/free-exercise-db/Incline_Dumbbell_Bench_With_Palms_Facing_In-0.webp",
      "/exercise-media/free-exercise-db/Incline_Dumbbell_Bench_With_Palms_Facing_In-1.webp"
    ]
  },
  {
    "sourceId": "Incline_Dumbbell_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Incline_Dumbbell_Curl-0.webp",
      "/exercise-media/free-exercise-db/Incline_Dumbbell_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Incline_Dumbbell_Flyes",
    "images": [
      "/exercise-media/free-exercise-db/Incline_Dumbbell_Flyes-0.webp",
      "/exercise-media/free-exercise-db/Incline_Dumbbell_Flyes-1.webp"
    ]
  },
  {
    "sourceId": "Incline_Dumbbell_Flyes_-_With_A_Twist",
    "images": [
      "/exercise-media/free-exercise-db/Incline_Dumbbell_Flyes_-_With_A_Twist-0.webp",
      "/exercise-media/free-exercise-db/Incline_Dumbbell_Flyes_-_With_A_Twist-1.webp"
    ]
  },
  {
    "sourceId": "Incline_Dumbbell_Press",
    "images": [
      "/exercise-media/free-exercise-db/Incline_Dumbbell_Press-0.webp",
      "/exercise-media/free-exercise-db/Incline_Dumbbell_Press-1.webp"
    ]
  },
  {
    "sourceId": "Incline_Hammer_Curls",
    "images": [
      "/exercise-media/free-exercise-db/Incline_Hammer_Curls-0.webp",
      "/exercise-media/free-exercise-db/Incline_Hammer_Curls-1.webp"
    ]
  },
  {
    "sourceId": "Incline_Inner_Biceps_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Incline_Inner_Biceps_Curl-0.webp",
      "/exercise-media/free-exercise-db/Incline_Inner_Biceps_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Incline_Push-Up",
    "images": [
      "/exercise-media/free-exercise-db/Incline_Push-Up-0.webp",
      "/exercise-media/free-exercise-db/Incline_Push-Up-1.webp"
    ]
  },
  {
    "sourceId": "Incline_Push-Up_Close-Grip",
    "images": [
      "/exercise-media/free-exercise-db/Incline_Push-Up_Close-Grip-0.webp",
      "/exercise-media/free-exercise-db/Incline_Push-Up_Close-Grip-1.webp"
    ]
  },
  {
    "sourceId": "Incline_Push-Up_Depth_Jump",
    "images": [
      "/exercise-media/free-exercise-db/Incline_Push-Up_Depth_Jump-0.webp",
      "/exercise-media/free-exercise-db/Incline_Push-Up_Depth_Jump-1.webp"
    ]
  },
  {
    "sourceId": "Incline_Push-Up_Medium",
    "images": [
      "/exercise-media/free-exercise-db/Incline_Push-Up_Medium-0.webp",
      "/exercise-media/free-exercise-db/Incline_Push-Up_Medium-1.webp"
    ]
  },
  {
    "sourceId": "Incline_Push-Up_Reverse_Grip",
    "images": [
      "/exercise-media/free-exercise-db/Incline_Push-Up_Reverse_Grip-0.webp",
      "/exercise-media/free-exercise-db/Incline_Push-Up_Reverse_Grip-1.webp"
    ]
  },
  {
    "sourceId": "Incline_Push-Up_Wide",
    "images": [
      "/exercise-media/free-exercise-db/Incline_Push-Up_Wide-0.webp",
      "/exercise-media/free-exercise-db/Incline_Push-Up_Wide-1.webp"
    ]
  },
  {
    "sourceId": "Intermediate_Groin_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Intermediate_Groin_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Intermediate_Groin_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Intermediate_Hip_Flexor_and_Quad_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Intermediate_Hip_Flexor_and_Quad_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Intermediate_Hip_Flexor_and_Quad_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Internal_Rotation_with_Band",
    "images": [
      "/exercise-media/free-exercise-db/Internal_Rotation_with_Band-0.webp",
      "/exercise-media/free-exercise-db/Internal_Rotation_with_Band-1.webp"
    ]
  },
  {
    "sourceId": "Inverted_Row",
    "images": [
      "/exercise-media/free-exercise-db/Inverted_Row-0.webp",
      "/exercise-media/free-exercise-db/Inverted_Row-1.webp"
    ]
  },
  {
    "sourceId": "Inverted_Row_with_Straps",
    "images": [
      "/exercise-media/free-exercise-db/Inverted_Row_with_Straps-0.webp",
      "/exercise-media/free-exercise-db/Inverted_Row_with_Straps-1.webp"
    ]
  },
  {
    "sourceId": "Iron_Cross",
    "images": [
      "/exercise-media/free-exercise-db/Iron_Cross-0.webp",
      "/exercise-media/free-exercise-db/Iron_Cross-1.webp"
    ]
  },
  {
    "sourceId": "Iron_Crosses_stretch",
    "images": [
      "/exercise-media/free-exercise-db/Iron_Crosses_stretch-0.webp",
      "/exercise-media/free-exercise-db/Iron_Crosses_stretch-1.webp"
    ]
  },
  {
    "sourceId": "Isometric_Chest_Squeezes",
    "images": [
      "/exercise-media/free-exercise-db/Isometric_Chest_Squeezes-0.webp",
      "/exercise-media/free-exercise-db/Isometric_Chest_Squeezes-1.webp"
    ]
  },
  {
    "sourceId": "Isometric_Neck_Exercise_-_Front_And_Back",
    "images": [
      "/exercise-media/free-exercise-db/Isometric_Neck_Exercise_-_Front_And_Back-0.webp",
      "/exercise-media/free-exercise-db/Isometric_Neck_Exercise_-_Front_And_Back-1.webp"
    ]
  },
  {
    "sourceId": "Isometric_Neck_Exercise_-_Sides",
    "images": [
      "/exercise-media/free-exercise-db/Isometric_Neck_Exercise_-_Sides-0.webp",
      "/exercise-media/free-exercise-db/Isometric_Neck_Exercise_-_Sides-1.webp"
    ]
  },
  {
    "sourceId": "Isometric_Wipers",
    "images": [
      "/exercise-media/free-exercise-db/Isometric_Wipers-0.webp",
      "/exercise-media/free-exercise-db/Isometric_Wipers-1.webp"
    ]
  },
  {
    "sourceId": "JM_Press",
    "images": [
      "/exercise-media/free-exercise-db/JM_Press-0.webp",
      "/exercise-media/free-exercise-db/JM_Press-1.webp"
    ]
  },
  {
    "sourceId": "Jackknife_Sit-Up",
    "images": [
      "/exercise-media/free-exercise-db/Jackknife_Sit-Up-0.webp",
      "/exercise-media/free-exercise-db/Jackknife_Sit-Up-1.webp"
    ]
  },
  {
    "sourceId": "Janda_Sit-Up",
    "images": [
      "/exercise-media/free-exercise-db/Janda_Sit-Up-0.webp",
      "/exercise-media/free-exercise-db/Janda_Sit-Up-1.webp"
    ]
  },
  {
    "sourceId": "Jefferson_Squats",
    "images": [
      "/exercise-media/free-exercise-db/Jefferson_Squats-0.webp",
      "/exercise-media/free-exercise-db/Jefferson_Squats-1.webp"
    ]
  },
  {
    "sourceId": "Jerk_Balance",
    "images": [
      "/exercise-media/free-exercise-db/Jerk_Balance-0.webp",
      "/exercise-media/free-exercise-db/Jerk_Balance-1.webp"
    ]
  },
  {
    "sourceId": "Jerk_Dip_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Jerk_Dip_Squat-0.webp",
      "/exercise-media/free-exercise-db/Jerk_Dip_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Jogging_Treadmill",
    "images": [
      "/exercise-media/free-exercise-db/Jogging_Treadmill-0.webp",
      "/exercise-media/free-exercise-db/Jogging_Treadmill-1.webp"
    ]
  },
  {
    "sourceId": "Keg_Load",
    "images": [
      "/exercise-media/free-exercise-db/Keg_Load-0.webp",
      "/exercise-media/free-exercise-db/Keg_Load-1.webp"
    ]
  },
  {
    "sourceId": "Kettlebell_Arnold_Press",
    "images": [
      "/exercise-media/free-exercise-db/Kettlebell_Arnold_Press-0.webp",
      "/exercise-media/free-exercise-db/Kettlebell_Arnold_Press-1.webp"
    ]
  },
  {
    "sourceId": "Kettlebell_Dead_Clean",
    "images": [
      "/exercise-media/free-exercise-db/Kettlebell_Dead_Clean-0.webp",
      "/exercise-media/free-exercise-db/Kettlebell_Dead_Clean-1.webp"
    ]
  },
  {
    "sourceId": "Kettlebell_Figure_8",
    "images": [
      "/exercise-media/free-exercise-db/Kettlebell_Figure_8-0.webp",
      "/exercise-media/free-exercise-db/Kettlebell_Figure_8-1.webp"
    ]
  },
  {
    "sourceId": "Kettlebell_Hang_Clean",
    "images": [
      "/exercise-media/free-exercise-db/Kettlebell_Hang_Clean-0.webp",
      "/exercise-media/free-exercise-db/Kettlebell_Hang_Clean-1.webp"
    ]
  },
  {
    "sourceId": "Kettlebell_One-Legged_Deadlift",
    "images": [
      "/exercise-media/free-exercise-db/Kettlebell_One-Legged_Deadlift-0.webp",
      "/exercise-media/free-exercise-db/Kettlebell_One-Legged_Deadlift-1.webp"
    ]
  },
  {
    "sourceId": "Kettlebell_Pass_Between_The_Legs",
    "images": [
      "/exercise-media/free-exercise-db/Kettlebell_Pass_Between_The_Legs-0.webp",
      "/exercise-media/free-exercise-db/Kettlebell_Pass_Between_The_Legs-1.webp"
    ]
  },
  {
    "sourceId": "Kettlebell_Pirate_Ships",
    "images": [
      "/exercise-media/free-exercise-db/Kettlebell_Pirate_Ships-0.webp",
      "/exercise-media/free-exercise-db/Kettlebell_Pirate_Ships-1.webp"
    ]
  },
  {
    "sourceId": "Kettlebell_Pistol_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Kettlebell_Pistol_Squat-0.webp",
      "/exercise-media/free-exercise-db/Kettlebell_Pistol_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Kettlebell_Seated_Press",
    "images": [
      "/exercise-media/free-exercise-db/Kettlebell_Seated_Press-0.webp",
      "/exercise-media/free-exercise-db/Kettlebell_Seated_Press-1.webp"
    ]
  },
  {
    "sourceId": "Kettlebell_Seesaw_Press",
    "images": [
      "/exercise-media/free-exercise-db/Kettlebell_Seesaw_Press-0.webp",
      "/exercise-media/free-exercise-db/Kettlebell_Seesaw_Press-1.webp"
    ]
  },
  {
    "sourceId": "Kettlebell_Sumo_High_Pull",
    "images": [
      "/exercise-media/free-exercise-db/Kettlebell_Sumo_High_Pull-0.webp",
      "/exercise-media/free-exercise-db/Kettlebell_Sumo_High_Pull-1.webp"
    ]
  },
  {
    "sourceId": "Kettlebell_Thruster",
    "images": [
      "/exercise-media/free-exercise-db/Kettlebell_Thruster-0.webp",
      "/exercise-media/free-exercise-db/Kettlebell_Thruster-1.webp"
    ]
  },
  {
    "sourceId": "Kettlebell_Turkish_Get-Up_Lunge_style",
    "images": [
      "/exercise-media/free-exercise-db/Kettlebell_Turkish_Get-Up_Lunge_style-0.webp",
      "/exercise-media/free-exercise-db/Kettlebell_Turkish_Get-Up_Lunge_style-1.webp"
    ]
  },
  {
    "sourceId": "Kettlebell_Turkish_Get-Up_Squat_style",
    "images": [
      "/exercise-media/free-exercise-db/Kettlebell_Turkish_Get-Up_Squat_style-0.webp",
      "/exercise-media/free-exercise-db/Kettlebell_Turkish_Get-Up_Squat_style-1.webp"
    ]
  },
  {
    "sourceId": "Kettlebell_Windmill",
    "images": [
      "/exercise-media/free-exercise-db/Kettlebell_Windmill-0.webp",
      "/exercise-media/free-exercise-db/Kettlebell_Windmill-1.webp"
    ]
  },
  {
    "sourceId": "Kipping_Muscle_Up",
    "images": [
      "/exercise-media/free-exercise-db/Kipping_Muscle_Up-0.webp",
      "/exercise-media/free-exercise-db/Kipping_Muscle_Up-1.webp"
    ]
  },
  {
    "sourceId": "Knee_Across_The_Body",
    "images": [
      "/exercise-media/free-exercise-db/Knee_Across_The_Body-0.webp",
      "/exercise-media/free-exercise-db/Knee_Across_The_Body-1.webp"
    ]
  },
  {
    "sourceId": "Knee_Circles",
    "images": [
      "/exercise-media/free-exercise-db/Knee_Circles-0.webp",
      "/exercise-media/free-exercise-db/Knee_Circles-1.webp"
    ]
  },
  {
    "sourceId": "Knee_Hip_Raise_On_Parallel_Bars",
    "images": [
      "/exercise-media/free-exercise-db/Knee_Hip_Raise_On_Parallel_Bars-0.webp",
      "/exercise-media/free-exercise-db/Knee_Hip_Raise_On_Parallel_Bars-1.webp"
    ]
  },
  {
    "sourceId": "Knee_Tuck_Jump",
    "images": [
      "/exercise-media/free-exercise-db/Knee_Tuck_Jump-0.webp",
      "/exercise-media/free-exercise-db/Knee_Tuck_Jump-1.webp"
    ]
  },
  {
    "sourceId": "Kneeling_Arm_Drill",
    "images": [
      "/exercise-media/free-exercise-db/Kneeling_Arm_Drill-0.webp",
      "/exercise-media/free-exercise-db/Kneeling_Arm_Drill-1.webp"
    ]
  },
  {
    "sourceId": "Kneeling_Cable_Crunch_With_Alternating_Oblique_Twists",
    "images": [
      "/exercise-media/free-exercise-db/Kneeling_Cable_Crunch_With_Alternating_Oblique_Twists-0.webp",
      "/exercise-media/free-exercise-db/Kneeling_Cable_Crunch_With_Alternating_Oblique_Twists-1.webp"
    ]
  },
  {
    "sourceId": "Kneeling_Cable_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Kneeling_Cable_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Kneeling_Cable_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Kneeling_Forearm_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Kneeling_Forearm_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Kneeling_Forearm_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Kneeling_High_Pulley_Row",
    "images": [
      "/exercise-media/free-exercise-db/Kneeling_High_Pulley_Row-0.webp",
      "/exercise-media/free-exercise-db/Kneeling_High_Pulley_Row-1.webp"
    ]
  },
  {
    "sourceId": "Kneeling_Hip_Flexor",
    "images": [
      "/exercise-media/free-exercise-db/Kneeling_Hip_Flexor-0.webp",
      "/exercise-media/free-exercise-db/Kneeling_Hip_Flexor-1.webp"
    ]
  },
  {
    "sourceId": "Kneeling_Jump_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Kneeling_Jump_Squat-0.webp",
      "/exercise-media/free-exercise-db/Kneeling_Jump_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Kneeling_Single-Arm_High_Pulley_Row",
    "images": [
      "/exercise-media/free-exercise-db/Kneeling_Single-Arm_High_Pulley_Row-0.webp",
      "/exercise-media/free-exercise-db/Kneeling_Single-Arm_High_Pulley_Row-1.webp"
    ]
  },
  {
    "sourceId": "Kneeling_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Kneeling_Squat-0.webp",
      "/exercise-media/free-exercise-db/Kneeling_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Landmine_180s",
    "images": [
      "/exercise-media/free-exercise-db/Landmine_180s-0.webp",
      "/exercise-media/free-exercise-db/Landmine_180s-1.webp"
    ]
  },
  {
    "sourceId": "Landmine_Linear_Jammer",
    "images": [
      "/exercise-media/free-exercise-db/Landmine_Linear_Jammer-0.webp",
      "/exercise-media/free-exercise-db/Landmine_Linear_Jammer-1.webp"
    ]
  },
  {
    "sourceId": "Lateral_Bound",
    "images": [
      "/exercise-media/free-exercise-db/Lateral_Bound-0.webp",
      "/exercise-media/free-exercise-db/Lateral_Bound-1.webp"
    ]
  },
  {
    "sourceId": "Lateral_Box_Jump",
    "images": [
      "/exercise-media/free-exercise-db/Lateral_Box_Jump-0.webp",
      "/exercise-media/free-exercise-db/Lateral_Box_Jump-1.webp"
    ]
  },
  {
    "sourceId": "Lateral_Cone_Hops",
    "images": [
      "/exercise-media/free-exercise-db/Lateral_Cone_Hops-0.webp",
      "/exercise-media/free-exercise-db/Lateral_Cone_Hops-1.webp"
    ]
  },
  {
    "sourceId": "Lateral_Raise_-_With_Bands",
    "images": [
      "/exercise-media/free-exercise-db/Lateral_Raise_-_With_Bands-0.webp",
      "/exercise-media/free-exercise-db/Lateral_Raise_-_With_Bands-1.webp"
    ]
  },
  {
    "sourceId": "Latissimus_Dorsi-SMR",
    "images": [
      "/exercise-media/free-exercise-db/Latissimus_Dorsi-SMR-0.webp",
      "/exercise-media/free-exercise-db/Latissimus_Dorsi-SMR-1.webp"
    ]
  },
  {
    "sourceId": "Leg-Over_Floor_Press",
    "images": [
      "/exercise-media/free-exercise-db/Leg-Over_Floor_Press-0.webp",
      "/exercise-media/free-exercise-db/Leg-Over_Floor_Press-1.webp"
    ]
  },
  {
    "sourceId": "Leg-Up_Hamstring_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Leg-Up_Hamstring_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Leg-Up_Hamstring_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Leg_Extensions",
    "images": [
      "/exercise-media/free-exercise-db/Leg_Extensions-0.webp",
      "/exercise-media/free-exercise-db/Leg_Extensions-1.webp"
    ]
  },
  {
    "sourceId": "Leg_Lift",
    "images": [
      "/exercise-media/free-exercise-db/Leg_Lift-0.webp",
      "/exercise-media/free-exercise-db/Leg_Lift-1.webp"
    ]
  },
  {
    "sourceId": "Leg_Press",
    "images": [
      "/exercise-media/free-exercise-db/Leg_Press-0.webp",
      "/exercise-media/free-exercise-db/Leg_Press-1.webp"
    ]
  },
  {
    "sourceId": "Leg_Pull-In",
    "images": [
      "/exercise-media/free-exercise-db/Leg_Pull-In-0.webp",
      "/exercise-media/free-exercise-db/Leg_Pull-In-1.webp"
    ]
  },
  {
    "sourceId": "Leverage_Chest_Press",
    "images": [
      "/exercise-media/free-exercise-db/Leverage_Chest_Press-0.webp",
      "/exercise-media/free-exercise-db/Leverage_Chest_Press-1.webp"
    ]
  },
  {
    "sourceId": "Leverage_Deadlift",
    "images": [
      "/exercise-media/free-exercise-db/Leverage_Deadlift-0.webp",
      "/exercise-media/free-exercise-db/Leverage_Deadlift-1.webp"
    ]
  },
  {
    "sourceId": "Leverage_Decline_Chest_Press",
    "images": [
      "/exercise-media/free-exercise-db/Leverage_Decline_Chest_Press-0.webp",
      "/exercise-media/free-exercise-db/Leverage_Decline_Chest_Press-1.webp"
    ]
  },
  {
    "sourceId": "Leverage_High_Row",
    "images": [
      "/exercise-media/free-exercise-db/Leverage_High_Row-0.webp",
      "/exercise-media/free-exercise-db/Leverage_High_Row-1.webp"
    ]
  },
  {
    "sourceId": "Leverage_Incline_Chest_Press",
    "images": [
      "/exercise-media/free-exercise-db/Leverage_Incline_Chest_Press-0.webp",
      "/exercise-media/free-exercise-db/Leverage_Incline_Chest_Press-1.webp"
    ]
  },
  {
    "sourceId": "Leverage_Iso_Row",
    "images": [
      "/exercise-media/free-exercise-db/Leverage_Iso_Row-0.webp",
      "/exercise-media/free-exercise-db/Leverage_Iso_Row-1.webp"
    ]
  },
  {
    "sourceId": "Leverage_Shoulder_Press",
    "images": [
      "/exercise-media/free-exercise-db/Leverage_Shoulder_Press-0.webp",
      "/exercise-media/free-exercise-db/Leverage_Shoulder_Press-1.webp"
    ]
  },
  {
    "sourceId": "Leverage_Shrug",
    "images": [
      "/exercise-media/free-exercise-db/Leverage_Shrug-0.webp",
      "/exercise-media/free-exercise-db/Leverage_Shrug-1.webp"
    ]
  },
  {
    "sourceId": "Linear_3-Part_Start_Technique",
    "images": [
      "/exercise-media/free-exercise-db/Linear_3-Part_Start_Technique-0.webp",
      "/exercise-media/free-exercise-db/Linear_3-Part_Start_Technique-1.webp"
    ]
  },
  {
    "sourceId": "Linear_Acceleration_Wall_Drill",
    "images": [
      "/exercise-media/free-exercise-db/Linear_Acceleration_Wall_Drill-0.webp",
      "/exercise-media/free-exercise-db/Linear_Acceleration_Wall_Drill-1.webp"
    ]
  },
  {
    "sourceId": "Linear_Depth_Jump",
    "images": [
      "/exercise-media/free-exercise-db/Linear_Depth_Jump-0.webp",
      "/exercise-media/free-exercise-db/Linear_Depth_Jump-1.webp"
    ]
  },
  {
    "sourceId": "Log_Lift",
    "images": [
      "/exercise-media/free-exercise-db/Log_Lift-0.webp",
      "/exercise-media/free-exercise-db/Log_Lift-1.webp"
    ]
  },
  {
    "sourceId": "London_Bridges",
    "images": [
      "/exercise-media/free-exercise-db/London_Bridges-0.webp",
      "/exercise-media/free-exercise-db/London_Bridges-1.webp"
    ]
  },
  {
    "sourceId": "Looking_At_Ceiling",
    "images": [
      "/exercise-media/free-exercise-db/Looking_At_Ceiling-0.webp",
      "/exercise-media/free-exercise-db/Looking_At_Ceiling-1.webp"
    ]
  },
  {
    "sourceId": "Low_Cable_Crossover",
    "images": [
      "/exercise-media/free-exercise-db/Low_Cable_Crossover-0.webp",
      "/exercise-media/free-exercise-db/Low_Cable_Crossover-1.webp"
    ]
  },
  {
    "sourceId": "Low_Cable_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Low_Cable_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Low_Cable_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Low_Pulley_Row_To_Neck",
    "images": [
      "/exercise-media/free-exercise-db/Low_Pulley_Row_To_Neck-0.webp",
      "/exercise-media/free-exercise-db/Low_Pulley_Row_To_Neck-1.webp"
    ]
  },
  {
    "sourceId": "Lower_Back-SMR",
    "images": [
      "/exercise-media/free-exercise-db/Lower_Back-SMR-0.webp",
      "/exercise-media/free-exercise-db/Lower_Back-SMR-1.webp"
    ]
  },
  {
    "sourceId": "Lower_Back_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Lower_Back_Curl-0.webp",
      "/exercise-media/free-exercise-db/Lower_Back_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Lunge_Pass_Through",
    "images": [
      "/exercise-media/free-exercise-db/Lunge_Pass_Through-0.webp",
      "/exercise-media/free-exercise-db/Lunge_Pass_Through-1.webp"
    ]
  },
  {
    "sourceId": "Lunge_Sprint",
    "images": [
      "/exercise-media/free-exercise-db/Lunge_Sprint-0.webp",
      "/exercise-media/free-exercise-db/Lunge_Sprint-1.webp"
    ]
  },
  {
    "sourceId": "Lying_Bent_Leg_Groin",
    "images": [
      "/exercise-media/free-exercise-db/Lying_Bent_Leg_Groin-0.webp",
      "/exercise-media/free-exercise-db/Lying_Bent_Leg_Groin-1.webp"
    ]
  },
  {
    "sourceId": "Lying_Cable_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Lying_Cable_Curl-0.webp",
      "/exercise-media/free-exercise-db/Lying_Cable_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Lying_Cambered_Barbell_Row",
    "images": [
      "/exercise-media/free-exercise-db/Lying_Cambered_Barbell_Row-0.webp",
      "/exercise-media/free-exercise-db/Lying_Cambered_Barbell_Row-1.webp"
    ]
  },
  {
    "sourceId": "Lying_Close-Grip_Bar_Curl_On_High_Pulley",
    "images": [
      "/exercise-media/free-exercise-db/Lying_Close-Grip_Bar_Curl_On_High_Pulley-0.webp",
      "/exercise-media/free-exercise-db/Lying_Close-Grip_Bar_Curl_On_High_Pulley-1.webp"
    ]
  },
  {
    "sourceId": "Lying_Close-Grip_Barbell_Triceps_Extension_Behind_The_Head",
    "images": [
      "/exercise-media/free-exercise-db/Lying_Close-Grip_Barbell_Triceps_Extension_Behind_The_Head-0.webp",
      "/exercise-media/free-exercise-db/Lying_Close-Grip_Barbell_Triceps_Extension_Behind_The_Head-1.webp"
    ]
  },
  {
    "sourceId": "Lying_Close-Grip_Barbell_Triceps_Press_To_Chin",
    "images": [
      "/exercise-media/free-exercise-db/Lying_Close-Grip_Barbell_Triceps_Press_To_Chin-0.webp",
      "/exercise-media/free-exercise-db/Lying_Close-Grip_Barbell_Triceps_Press_To_Chin-1.webp"
    ]
  },
  {
    "sourceId": "Lying_Crossover",
    "images": [
      "/exercise-media/free-exercise-db/Lying_Crossover-0.webp",
      "/exercise-media/free-exercise-db/Lying_Crossover-1.webp"
    ]
  },
  {
    "sourceId": "Lying_Dumbbell_Tricep_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Lying_Dumbbell_Tricep_Extension-0.webp",
      "/exercise-media/free-exercise-db/Lying_Dumbbell_Tricep_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Lying_Face_Down_Plate_Neck_Resistance",
    "images": [
      "/exercise-media/free-exercise-db/Lying_Face_Down_Plate_Neck_Resistance-0.webp",
      "/exercise-media/free-exercise-db/Lying_Face_Down_Plate_Neck_Resistance-1.webp"
    ]
  },
  {
    "sourceId": "Lying_Face_Up_Plate_Neck_Resistance",
    "images": [
      "/exercise-media/free-exercise-db/Lying_Face_Up_Plate_Neck_Resistance-0.webp",
      "/exercise-media/free-exercise-db/Lying_Face_Up_Plate_Neck_Resistance-1.webp"
    ]
  },
  {
    "sourceId": "Lying_Glute",
    "images": [
      "/exercise-media/free-exercise-db/Lying_Glute-0.webp",
      "/exercise-media/free-exercise-db/Lying_Glute-1.webp"
    ]
  },
  {
    "sourceId": "Lying_Hamstring",
    "images": [
      "/exercise-media/free-exercise-db/Lying_Hamstring-0.webp",
      "/exercise-media/free-exercise-db/Lying_Hamstring-1.webp"
    ]
  },
  {
    "sourceId": "Lying_High_Bench_Barbell_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Lying_High_Bench_Barbell_Curl-0.webp",
      "/exercise-media/free-exercise-db/Lying_High_Bench_Barbell_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Lying_Leg_Curls",
    "images": [
      "/exercise-media/free-exercise-db/Lying_Leg_Curls-0.webp",
      "/exercise-media/free-exercise-db/Lying_Leg_Curls-1.webp"
    ]
  },
  {
    "sourceId": "Lying_Machine_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Lying_Machine_Squat-0.webp",
      "/exercise-media/free-exercise-db/Lying_Machine_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Lying_One-Arm_Lateral_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Lying_One-Arm_Lateral_Raise-0.webp",
      "/exercise-media/free-exercise-db/Lying_One-Arm_Lateral_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Lying_Prone_Quadriceps",
    "images": [
      "/exercise-media/free-exercise-db/Lying_Prone_Quadriceps-0.webp",
      "/exercise-media/free-exercise-db/Lying_Prone_Quadriceps-1.webp"
    ]
  },
  {
    "sourceId": "Lying_Rear_Delt_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Lying_Rear_Delt_Raise-0.webp",
      "/exercise-media/free-exercise-db/Lying_Rear_Delt_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Lying_Supine_Dumbbell_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Lying_Supine_Dumbbell_Curl-0.webp",
      "/exercise-media/free-exercise-db/Lying_Supine_Dumbbell_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Lying_T-Bar_Row",
    "images": [
      "/exercise-media/free-exercise-db/Lying_T-Bar_Row-0.webp",
      "/exercise-media/free-exercise-db/Lying_T-Bar_Row-1.webp"
    ]
  },
  {
    "sourceId": "Lying_Triceps_Press",
    "images": [
      "/exercise-media/free-exercise-db/Lying_Triceps_Press-0.webp",
      "/exercise-media/free-exercise-db/Lying_Triceps_Press-1.webp"
    ]
  },
  {
    "sourceId": "Machine_Bench_Press",
    "images": [
      "/exercise-media/free-exercise-db/Machine_Bench_Press-0.webp",
      "/exercise-media/free-exercise-db/Machine_Bench_Press-1.webp"
    ]
  },
  {
    "sourceId": "Machine_Bicep_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Machine_Bicep_Curl-0.webp",
      "/exercise-media/free-exercise-db/Machine_Bicep_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Machine_Preacher_Curls",
    "images": [
      "/exercise-media/free-exercise-db/Machine_Preacher_Curls-0.webp",
      "/exercise-media/free-exercise-db/Machine_Preacher_Curls-1.webp"
    ]
  },
  {
    "sourceId": "Machine_Shoulder_Military_Press",
    "images": [
      "/exercise-media/free-exercise-db/Machine_Shoulder_Military_Press-0.webp",
      "/exercise-media/free-exercise-db/Machine_Shoulder_Military_Press-1.webp"
    ]
  },
  {
    "sourceId": "Machine_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Machine_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Machine_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Medicine_Ball_Chest_Pass",
    "images": [
      "/exercise-media/free-exercise-db/Medicine_Ball_Chest_Pass-0.webp",
      "/exercise-media/free-exercise-db/Medicine_Ball_Chest_Pass-1.webp"
    ]
  },
  {
    "sourceId": "Medicine_Ball_Full_Twist",
    "images": [
      "/exercise-media/free-exercise-db/Medicine_Ball_Full_Twist-0.webp",
      "/exercise-media/free-exercise-db/Medicine_Ball_Full_Twist-1.webp"
    ]
  },
  {
    "sourceId": "Medicine_Ball_Scoop_Throw",
    "images": [
      "/exercise-media/free-exercise-db/Medicine_Ball_Scoop_Throw-0.webp",
      "/exercise-media/free-exercise-db/Medicine_Ball_Scoop_Throw-1.webp"
    ]
  },
  {
    "sourceId": "Middle_Back_Shrug",
    "images": [
      "/exercise-media/free-exercise-db/Middle_Back_Shrug-0.webp",
      "/exercise-media/free-exercise-db/Middle_Back_Shrug-1.webp"
    ]
  },
  {
    "sourceId": "Middle_Back_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Middle_Back_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Middle_Back_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Mixed_Grip_Chin",
    "images": [
      "/exercise-media/free-exercise-db/Mixed_Grip_Chin-0.webp",
      "/exercise-media/free-exercise-db/Mixed_Grip_Chin-1.webp"
    ]
  },
  {
    "sourceId": "Monster_Walk",
    "images": [
      "/exercise-media/free-exercise-db/Monster_Walk-0.webp",
      "/exercise-media/free-exercise-db/Monster_Walk-1.webp"
    ]
  },
  {
    "sourceId": "Mountain_Climbers",
    "images": [
      "/exercise-media/free-exercise-db/Mountain_Climbers-0.webp",
      "/exercise-media/free-exercise-db/Mountain_Climbers-1.webp"
    ]
  },
  {
    "sourceId": "Moving_Claw_Series",
    "images": [
      "/exercise-media/free-exercise-db/Moving_Claw_Series-0.webp",
      "/exercise-media/free-exercise-db/Moving_Claw_Series-1.webp"
    ]
  },
  {
    "sourceId": "Muscle_Snatch",
    "images": [
      "/exercise-media/free-exercise-db/Muscle_Snatch-0.webp",
      "/exercise-media/free-exercise-db/Muscle_Snatch-1.webp"
    ]
  },
  {
    "sourceId": "Muscle_Up",
    "images": [
      "/exercise-media/free-exercise-db/Muscle_Up-0.webp",
      "/exercise-media/free-exercise-db/Muscle_Up-1.webp"
    ]
  },
  {
    "sourceId": "Narrow_Stance_Hack_Squats",
    "images": [
      "/exercise-media/free-exercise-db/Narrow_Stance_Hack_Squats-0.webp",
      "/exercise-media/free-exercise-db/Narrow_Stance_Hack_Squats-1.webp"
    ]
  },
  {
    "sourceId": "Narrow_Stance_Leg_Press",
    "images": [
      "/exercise-media/free-exercise-db/Narrow_Stance_Leg_Press-0.webp",
      "/exercise-media/free-exercise-db/Narrow_Stance_Leg_Press-1.webp"
    ]
  },
  {
    "sourceId": "Narrow_Stance_Squats",
    "images": [
      "/exercise-media/free-exercise-db/Narrow_Stance_Squats-0.webp",
      "/exercise-media/free-exercise-db/Narrow_Stance_Squats-1.webp"
    ]
  },
  {
    "sourceId": "Natural_Glute_Ham_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Natural_Glute_Ham_Raise-0.webp",
      "/exercise-media/free-exercise-db/Natural_Glute_Ham_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Neck-SMR",
    "images": [
      "/exercise-media/free-exercise-db/Neck-SMR-0.webp",
      "/exercise-media/free-exercise-db/Neck-SMR-1.webp"
    ]
  },
  {
    "sourceId": "Neck_Press",
    "images": [
      "/exercise-media/free-exercise-db/Neck_Press-0.webp",
      "/exercise-media/free-exercise-db/Neck_Press-1.webp"
    ]
  },
  {
    "sourceId": "Oblique_Crunches",
    "images": [
      "/exercise-media/free-exercise-db/Oblique_Crunches-0.webp",
      "/exercise-media/free-exercise-db/Oblique_Crunches-1.webp"
    ]
  },
  {
    "sourceId": "Oblique_Crunches_-_On_The_Floor",
    "images": [
      "/exercise-media/free-exercise-db/Oblique_Crunches_-_On_The_Floor-0.webp",
      "/exercise-media/free-exercise-db/Oblique_Crunches_-_On_The_Floor-1.webp"
    ]
  },
  {
    "sourceId": "Olympic_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Olympic_Squat-0.webp",
      "/exercise-media/free-exercise-db/Olympic_Squat-1.webp"
    ]
  },
  {
    "sourceId": "On-Your-Back_Quad_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/On-Your-Back_Quad_Stretch-0.webp",
      "/exercise-media/free-exercise-db/On-Your-Back_Quad_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "On_Your_Side_Quad_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/On_Your_Side_Quad_Stretch-0.webp",
      "/exercise-media/free-exercise-db/On_Your_Side_Quad_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Dumbbell_Row",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Dumbbell_Row-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Dumbbell_Row-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Flat_Bench_Dumbbell_Flye",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Flat_Bench_Dumbbell_Flye-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Flat_Bench_Dumbbell_Flye-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_High-Pulley_Cable_Side_Bends",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_High-Pulley_Cable_Side_Bends-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_High-Pulley_Cable_Side_Bends-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Incline_Lateral_Raise",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Incline_Lateral_Raise-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Incline_Lateral_Raise-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Kettlebell_Clean",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Clean-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Clean-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Kettlebell_Clean_and_Jerk",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Clean_and_Jerk-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Clean_and_Jerk-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Kettlebell_Floor_Press",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Floor_Press-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Floor_Press-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Kettlebell_Jerk",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Jerk-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Jerk-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Kettlebell_Military_Press_To_The_Side",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Military_Press_To_The_Side-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Military_Press_To_The_Side-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Kettlebell_Para_Press",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Para_Press-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Para_Press-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Kettlebell_Push_Press",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Push_Press-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Push_Press-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Kettlebell_Row",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Row-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Row-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Kettlebell_Snatch",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Snatch-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Snatch-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Kettlebell_Split_Jerk",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Split_Jerk-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Split_Jerk-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Kettlebell_Split_Snatch",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Split_Snatch-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Split_Snatch-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Kettlebell_Swings",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Swings-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Kettlebell_Swings-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Long_Bar_Row",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Long_Bar_Row-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Long_Bar_Row-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Medicine_Ball_Slam",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Medicine_Ball_Slam-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Medicine_Ball_Slam-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Open_Palm_Kettlebell_Clean",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Open_Palm_Kettlebell_Clean-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Open_Palm_Kettlebell_Clean-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Overhead_Kettlebell_Squats",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Overhead_Kettlebell_Squats-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Overhead_Kettlebell_Squats-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Side_Deadlift",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Side_Deadlift-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Side_Deadlift-1.webp"
    ]
  },
  {
    "sourceId": "One-Arm_Side_Laterals",
    "images": [
      "/exercise-media/free-exercise-db/One-Arm_Side_Laterals-0.webp",
      "/exercise-media/free-exercise-db/One-Arm_Side_Laterals-1.webp"
    ]
  },
  {
    "sourceId": "One-Legged_Cable_Kickback",
    "images": [
      "/exercise-media/free-exercise-db/One-Legged_Cable_Kickback-0.webp",
      "/exercise-media/free-exercise-db/One-Legged_Cable_Kickback-1.webp"
    ]
  },
  {
    "sourceId": "One_Arm_Against_Wall",
    "images": [
      "/exercise-media/free-exercise-db/One_Arm_Against_Wall-0.webp",
      "/exercise-media/free-exercise-db/One_Arm_Against_Wall-1.webp"
    ]
  },
  {
    "sourceId": "One_Arm_Chin-Up",
    "images": [
      "/exercise-media/free-exercise-db/One_Arm_Chin-Up-0.webp",
      "/exercise-media/free-exercise-db/One_Arm_Chin-Up-1.webp"
    ]
  },
  {
    "sourceId": "One_Arm_Dumbbell_Bench_Press",
    "images": [
      "/exercise-media/free-exercise-db/One_Arm_Dumbbell_Bench_Press-0.webp",
      "/exercise-media/free-exercise-db/One_Arm_Dumbbell_Bench_Press-1.webp"
    ]
  },
  {
    "sourceId": "One_Arm_Dumbbell_Preacher_Curl",
    "images": [
      "/exercise-media/free-exercise-db/One_Arm_Dumbbell_Preacher_Curl-0.webp",
      "/exercise-media/free-exercise-db/One_Arm_Dumbbell_Preacher_Curl-1.webp"
    ]
  },
  {
    "sourceId": "One_Arm_Floor_Press",
    "images": [
      "/exercise-media/free-exercise-db/One_Arm_Floor_Press-0.webp",
      "/exercise-media/free-exercise-db/One_Arm_Floor_Press-1.webp"
    ]
  },
  {
    "sourceId": "One_Arm_Lat_Pulldown",
    "images": [
      "/exercise-media/free-exercise-db/One_Arm_Lat_Pulldown-0.webp",
      "/exercise-media/free-exercise-db/One_Arm_Lat_Pulldown-1.webp"
    ]
  },
  {
    "sourceId": "One_Arm_Pronated_Dumbbell_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/One_Arm_Pronated_Dumbbell_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/One_Arm_Pronated_Dumbbell_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "One_Arm_Supinated_Dumbbell_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/One_Arm_Supinated_Dumbbell_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/One_Arm_Supinated_Dumbbell_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "One_Half_Locust",
    "images": [
      "/exercise-media/free-exercise-db/One_Half_Locust-0.webp",
      "/exercise-media/free-exercise-db/One_Half_Locust-1.webp"
    ]
  },
  {
    "sourceId": "One_Handed_Hang",
    "images": [
      "/exercise-media/free-exercise-db/One_Handed_Hang-0.webp",
      "/exercise-media/free-exercise-db/One_Handed_Hang-1.webp"
    ]
  },
  {
    "sourceId": "One_Knee_To_Chest",
    "images": [
      "/exercise-media/free-exercise-db/One_Knee_To_Chest-0.webp",
      "/exercise-media/free-exercise-db/One_Knee_To_Chest-1.webp"
    ]
  },
  {
    "sourceId": "One_Leg_Barbell_Squat",
    "images": [
      "/exercise-media/free-exercise-db/One_Leg_Barbell_Squat-0.webp",
      "/exercise-media/free-exercise-db/One_Leg_Barbell_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Open_Palm_Kettlebell_Clean",
    "images": [
      "/exercise-media/free-exercise-db/Open_Palm_Kettlebell_Clean-0.webp",
      "/exercise-media/free-exercise-db/Open_Palm_Kettlebell_Clean-1.webp"
    ]
  },
  {
    "sourceId": "Otis-Up",
    "images": [
      "/exercise-media/free-exercise-db/Otis-Up-0.webp",
      "/exercise-media/free-exercise-db/Otis-Up-1.webp"
    ]
  },
  {
    "sourceId": "Overhead_Cable_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Overhead_Cable_Curl-0.webp",
      "/exercise-media/free-exercise-db/Overhead_Cable_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Overhead_Lat",
    "images": [
      "/exercise-media/free-exercise-db/Overhead_Lat-0.webp",
      "/exercise-media/free-exercise-db/Overhead_Lat-1.webp"
    ]
  },
  {
    "sourceId": "Overhead_Slam",
    "images": [
      "/exercise-media/free-exercise-db/Overhead_Slam-0.webp",
      "/exercise-media/free-exercise-db/Overhead_Slam-1.webp"
    ]
  },
  {
    "sourceId": "Overhead_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Overhead_Squat-0.webp",
      "/exercise-media/free-exercise-db/Overhead_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Overhead_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Overhead_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Overhead_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Overhead_Triceps",
    "images": [
      "/exercise-media/free-exercise-db/Overhead_Triceps-0.webp",
      "/exercise-media/free-exercise-db/Overhead_Triceps-1.webp"
    ]
  },
  {
    "sourceId": "Pallof_Press",
    "images": [
      "/exercise-media/free-exercise-db/Pallof_Press-0.webp",
      "/exercise-media/free-exercise-db/Pallof_Press-1.webp"
    ]
  },
  {
    "sourceId": "Pallof_Press_With_Rotation",
    "images": [
      "/exercise-media/free-exercise-db/Pallof_Press_With_Rotation-0.webp",
      "/exercise-media/free-exercise-db/Pallof_Press_With_Rotation-1.webp"
    ]
  },
  {
    "sourceId": "Palms-Down_Dumbbell_Wrist_Curl_Over_A_Bench",
    "images": [
      "/exercise-media/free-exercise-db/Palms-Down_Dumbbell_Wrist_Curl_Over_A_Bench-0.webp",
      "/exercise-media/free-exercise-db/Palms-Down_Dumbbell_Wrist_Curl_Over_A_Bench-1.webp"
    ]
  },
  {
    "sourceId": "Palms-Down_Wrist_Curl_Over_A_Bench",
    "images": [
      "/exercise-media/free-exercise-db/Palms-Down_Wrist_Curl_Over_A_Bench-0.webp",
      "/exercise-media/free-exercise-db/Palms-Down_Wrist_Curl_Over_A_Bench-1.webp"
    ]
  },
  {
    "sourceId": "Palms-Up_Barbell_Wrist_Curl_Over_A_Bench",
    "images": [
      "/exercise-media/free-exercise-db/Palms-Up_Barbell_Wrist_Curl_Over_A_Bench-0.webp",
      "/exercise-media/free-exercise-db/Palms-Up_Barbell_Wrist_Curl_Over_A_Bench-1.webp"
    ]
  },
  {
    "sourceId": "Palms-Up_Dumbbell_Wrist_Curl_Over_A_Bench",
    "images": [
      "/exercise-media/free-exercise-db/Palms-Up_Dumbbell_Wrist_Curl_Over_A_Bench-0.webp",
      "/exercise-media/free-exercise-db/Palms-Up_Dumbbell_Wrist_Curl_Over_A_Bench-1.webp"
    ]
  },
  {
    "sourceId": "Parallel_Bar_Dip",
    "images": [
      "/exercise-media/free-exercise-db/Parallel_Bar_Dip-0.webp",
      "/exercise-media/free-exercise-db/Parallel_Bar_Dip-1.webp"
    ]
  },
  {
    "sourceId": "Pelvic_Tilt_Into_Bridge",
    "images": [
      "/exercise-media/free-exercise-db/Pelvic_Tilt_Into_Bridge-0.webp",
      "/exercise-media/free-exercise-db/Pelvic_Tilt_Into_Bridge-1.webp"
    ]
  },
  {
    "sourceId": "Peroneals-SMR",
    "images": [
      "/exercise-media/free-exercise-db/Peroneals-SMR-0.webp",
      "/exercise-media/free-exercise-db/Peroneals-SMR-1.webp"
    ]
  },
  {
    "sourceId": "Peroneals_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Peroneals_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Peroneals_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Physioball_Hip_Bridge",
    "images": [
      "/exercise-media/free-exercise-db/Physioball_Hip_Bridge-0.webp",
      "/exercise-media/free-exercise-db/Physioball_Hip_Bridge-1.webp"
    ]
  },
  {
    "sourceId": "Pin_Presses",
    "images": [
      "/exercise-media/free-exercise-db/Pin_Presses-0.webp",
      "/exercise-media/free-exercise-db/Pin_Presses-1.webp"
    ]
  },
  {
    "sourceId": "Piriformis-SMR",
    "images": [
      "/exercise-media/free-exercise-db/Piriformis-SMR-0.webp",
      "/exercise-media/free-exercise-db/Piriformis-SMR-1.webp"
    ]
  },
  {
    "sourceId": "Plank",
    "images": [
      "/exercise-media/free-exercise-db/Plank-0.webp",
      "/exercise-media/free-exercise-db/Plank-1.webp"
    ]
  },
  {
    "sourceId": "Plate_Pinch",
    "images": [
      "/exercise-media/free-exercise-db/Plate_Pinch-0.webp",
      "/exercise-media/free-exercise-db/Plate_Pinch-1.webp"
    ]
  },
  {
    "sourceId": "Plate_Twist",
    "images": [
      "/exercise-media/free-exercise-db/Plate_Twist-0.webp",
      "/exercise-media/free-exercise-db/Plate_Twist-1.webp"
    ]
  },
  {
    "sourceId": "Platform_Hamstring_Slides",
    "images": [
      "/exercise-media/free-exercise-db/Platform_Hamstring_Slides-0.webp",
      "/exercise-media/free-exercise-db/Platform_Hamstring_Slides-1.webp"
    ]
  },
  {
    "sourceId": "Plie_Dumbbell_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Plie_Dumbbell_Squat-0.webp",
      "/exercise-media/free-exercise-db/Plie_Dumbbell_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Plyo_Kettlebell_Pushups",
    "images": [
      "/exercise-media/free-exercise-db/Plyo_Kettlebell_Pushups-0.webp",
      "/exercise-media/free-exercise-db/Plyo_Kettlebell_Pushups-1.webp"
    ]
  },
  {
    "sourceId": "Plyo_Push-up",
    "images": [
      "/exercise-media/free-exercise-db/Plyo_Push-up-0.webp",
      "/exercise-media/free-exercise-db/Plyo_Push-up-1.webp"
    ]
  },
  {
    "sourceId": "Posterior_Tibialis_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Posterior_Tibialis_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Posterior_Tibialis_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Power_Clean",
    "images": [
      "/exercise-media/free-exercise-db/Power_Clean-0.webp",
      "/exercise-media/free-exercise-db/Power_Clean-1.webp"
    ]
  },
  {
    "sourceId": "Power_Clean_from_Blocks",
    "images": [
      "/exercise-media/free-exercise-db/Power_Clean_from_Blocks-0.webp",
      "/exercise-media/free-exercise-db/Power_Clean_from_Blocks-1.webp"
    ]
  },
  {
    "sourceId": "Power_Jerk",
    "images": [
      "/exercise-media/free-exercise-db/Power_Jerk-0.webp",
      "/exercise-media/free-exercise-db/Power_Jerk-1.webp"
    ]
  },
  {
    "sourceId": "Power_Partials",
    "images": [
      "/exercise-media/free-exercise-db/Power_Partials-0.webp",
      "/exercise-media/free-exercise-db/Power_Partials-1.webp"
    ]
  },
  {
    "sourceId": "Power_Snatch",
    "images": [
      "/exercise-media/free-exercise-db/Power_Snatch-0.webp",
      "/exercise-media/free-exercise-db/Power_Snatch-1.webp"
    ]
  },
  {
    "sourceId": "Power_Snatch_from_Blocks",
    "images": [
      "/exercise-media/free-exercise-db/Power_Snatch_from_Blocks-0.webp",
      "/exercise-media/free-exercise-db/Power_Snatch_from_Blocks-1.webp"
    ]
  },
  {
    "sourceId": "Power_Stairs",
    "images": [
      "/exercise-media/free-exercise-db/Power_Stairs-0.webp",
      "/exercise-media/free-exercise-db/Power_Stairs-1.webp"
    ]
  },
  {
    "sourceId": "Preacher_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Preacher_Curl-0.webp",
      "/exercise-media/free-exercise-db/Preacher_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Preacher_Hammer_Dumbbell_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Preacher_Hammer_Dumbbell_Curl-0.webp",
      "/exercise-media/free-exercise-db/Preacher_Hammer_Dumbbell_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Press_Sit-Up",
    "images": [
      "/exercise-media/free-exercise-db/Press_Sit-Up-0.webp",
      "/exercise-media/free-exercise-db/Press_Sit-Up-1.webp"
    ]
  },
  {
    "sourceId": "Prone_Manual_Hamstring",
    "images": [
      "/exercise-media/free-exercise-db/Prone_Manual_Hamstring-0.webp",
      "/exercise-media/free-exercise-db/Prone_Manual_Hamstring-1.webp"
    ]
  },
  {
    "sourceId": "Prowler_Sprint",
    "images": [
      "/exercise-media/free-exercise-db/Prowler_Sprint-0.webp",
      "/exercise-media/free-exercise-db/Prowler_Sprint-1.webp"
    ]
  },
  {
    "sourceId": "Pull_Through",
    "images": [
      "/exercise-media/free-exercise-db/Pull_Through-0.webp",
      "/exercise-media/free-exercise-db/Pull_Through-1.webp"
    ]
  },
  {
    "sourceId": "Pullups",
    "images": [
      "/exercise-media/free-exercise-db/Pullups-0.webp",
      "/exercise-media/free-exercise-db/Pullups-1.webp"
    ]
  },
  {
    "sourceId": "Push-Up_Wide",
    "images": [
      "/exercise-media/free-exercise-db/Push-Up_Wide-0.webp",
      "/exercise-media/free-exercise-db/Push-Up_Wide-1.webp"
    ]
  },
  {
    "sourceId": "Push-Ups_-_Close_Triceps_Position",
    "images": [
      "/exercise-media/free-exercise-db/Push-Ups_-_Close_Triceps_Position-0.webp",
      "/exercise-media/free-exercise-db/Push-Ups_-_Close_Triceps_Position-1.webp"
    ]
  },
  {
    "sourceId": "Push-Ups_With_Feet_Elevated",
    "images": [
      "/exercise-media/free-exercise-db/Push-Ups_With_Feet_Elevated-0.webp",
      "/exercise-media/free-exercise-db/Push-Ups_With_Feet_Elevated-1.webp"
    ]
  },
  {
    "sourceId": "Push-Ups_With_Feet_On_An_Exercise_Ball",
    "images": [
      "/exercise-media/free-exercise-db/Push-Ups_With_Feet_On_An_Exercise_Ball-0.webp",
      "/exercise-media/free-exercise-db/Push-Ups_With_Feet_On_An_Exercise_Ball-1.webp"
    ]
  },
  {
    "sourceId": "Push_Press",
    "images": [
      "/exercise-media/free-exercise-db/Push_Press-0.webp",
      "/exercise-media/free-exercise-db/Push_Press-1.webp"
    ]
  },
  {
    "sourceId": "Push_Press_-_Behind_the_Neck",
    "images": [
      "/exercise-media/free-exercise-db/Push_Press_-_Behind_the_Neck-0.webp",
      "/exercise-media/free-exercise-db/Push_Press_-_Behind_the_Neck-1.webp"
    ]
  },
  {
    "sourceId": "Push_Up_to_Side_Plank",
    "images": [
      "/exercise-media/free-exercise-db/Push_Up_to_Side_Plank-0.webp",
      "/exercise-media/free-exercise-db/Push_Up_to_Side_Plank-1.webp"
    ]
  },
  {
    "sourceId": "Pushups",
    "images": [
      "/exercise-media/free-exercise-db/Pushups-0.webp",
      "/exercise-media/free-exercise-db/Pushups-1.webp"
    ]
  },
  {
    "sourceId": "Pushups_Close_and_Wide_Hand_Positions",
    "images": [
      "/exercise-media/free-exercise-db/Pushups_Close_and_Wide_Hand_Positions-0.webp",
      "/exercise-media/free-exercise-db/Pushups_Close_and_Wide_Hand_Positions-1.webp"
    ]
  },
  {
    "sourceId": "Pyramid",
    "images": [
      "/exercise-media/free-exercise-db/Pyramid-0.webp",
      "/exercise-media/free-exercise-db/Pyramid-1.webp"
    ]
  },
  {
    "sourceId": "Quad_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Quad_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Quad_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Quadriceps-SMR",
    "images": [
      "/exercise-media/free-exercise-db/Quadriceps-SMR-0.webp",
      "/exercise-media/free-exercise-db/Quadriceps-SMR-1.webp"
    ]
  },
  {
    "sourceId": "Quick_Leap",
    "images": [
      "/exercise-media/free-exercise-db/Quick_Leap-0.webp",
      "/exercise-media/free-exercise-db/Quick_Leap-1.webp"
    ]
  },
  {
    "sourceId": "Rack_Delivery",
    "images": [
      "/exercise-media/free-exercise-db/Rack_Delivery-0.webp",
      "/exercise-media/free-exercise-db/Rack_Delivery-1.webp"
    ]
  },
  {
    "sourceId": "Rack_Pull_with_Bands",
    "images": [
      "/exercise-media/free-exercise-db/Rack_Pull_with_Bands-0.webp",
      "/exercise-media/free-exercise-db/Rack_Pull_with_Bands-1.webp"
    ]
  },
  {
    "sourceId": "Rack_Pulls",
    "images": [
      "/exercise-media/free-exercise-db/Rack_Pulls-0.webp",
      "/exercise-media/free-exercise-db/Rack_Pulls-1.webp"
    ]
  },
  {
    "sourceId": "Rear_Leg_Raises",
    "images": [
      "/exercise-media/free-exercise-db/Rear_Leg_Raises-0.webp",
      "/exercise-media/free-exercise-db/Rear_Leg_Raises-1.webp"
    ]
  },
  {
    "sourceId": "Recumbent_Bike",
    "images": [
      "/exercise-media/free-exercise-db/Recumbent_Bike-0.webp",
      "/exercise-media/free-exercise-db/Recumbent_Bike-1.webp"
    ]
  },
  {
    "sourceId": "Return_Push_from_Stance",
    "images": [
      "/exercise-media/free-exercise-db/Return_Push_from_Stance-0.webp",
      "/exercise-media/free-exercise-db/Return_Push_from_Stance-1.webp"
    ]
  },
  {
    "sourceId": "Reverse_Band_Bench_Press",
    "images": [
      "/exercise-media/free-exercise-db/Reverse_Band_Bench_Press-0.webp",
      "/exercise-media/free-exercise-db/Reverse_Band_Bench_Press-1.webp"
    ]
  },
  {
    "sourceId": "Reverse_Band_Box_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Reverse_Band_Box_Squat-0.webp",
      "/exercise-media/free-exercise-db/Reverse_Band_Box_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Reverse_Band_Deadlift",
    "images": [
      "/exercise-media/free-exercise-db/Reverse_Band_Deadlift-0.webp",
      "/exercise-media/free-exercise-db/Reverse_Band_Deadlift-1.webp"
    ]
  },
  {
    "sourceId": "Reverse_Band_Power_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Reverse_Band_Power_Squat-0.webp",
      "/exercise-media/free-exercise-db/Reverse_Band_Power_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Reverse_Band_Sumo_Deadlift",
    "images": [
      "/exercise-media/free-exercise-db/Reverse_Band_Sumo_Deadlift-0.webp",
      "/exercise-media/free-exercise-db/Reverse_Band_Sumo_Deadlift-1.webp"
    ]
  },
  {
    "sourceId": "Reverse_Barbell_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Reverse_Barbell_Curl-0.webp",
      "/exercise-media/free-exercise-db/Reverse_Barbell_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Reverse_Barbell_Preacher_Curls",
    "images": [
      "/exercise-media/free-exercise-db/Reverse_Barbell_Preacher_Curls-0.webp",
      "/exercise-media/free-exercise-db/Reverse_Barbell_Preacher_Curls-1.webp"
    ]
  },
  {
    "sourceId": "Reverse_Cable_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Reverse_Cable_Curl-0.webp",
      "/exercise-media/free-exercise-db/Reverse_Cable_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Reverse_Crunch",
    "images": [
      "/exercise-media/free-exercise-db/Reverse_Crunch-0.webp",
      "/exercise-media/free-exercise-db/Reverse_Crunch-1.webp"
    ]
  },
  {
    "sourceId": "Reverse_Flyes",
    "images": [
      "/exercise-media/free-exercise-db/Reverse_Flyes-0.webp",
      "/exercise-media/free-exercise-db/Reverse_Flyes-1.webp"
    ]
  },
  {
    "sourceId": "Reverse_Flyes_With_External_Rotation",
    "images": [
      "/exercise-media/free-exercise-db/Reverse_Flyes_With_External_Rotation-0.webp",
      "/exercise-media/free-exercise-db/Reverse_Flyes_With_External_Rotation-1.webp"
    ]
  },
  {
    "sourceId": "Reverse_Grip_Bent-Over_Rows",
    "images": [
      "/exercise-media/free-exercise-db/Reverse_Grip_Bent-Over_Rows-0.webp",
      "/exercise-media/free-exercise-db/Reverse_Grip_Bent-Over_Rows-1.webp"
    ]
  },
  {
    "sourceId": "Reverse_Grip_Triceps_Pushdown",
    "images": [
      "/exercise-media/free-exercise-db/Reverse_Grip_Triceps_Pushdown-0.webp",
      "/exercise-media/free-exercise-db/Reverse_Grip_Triceps_Pushdown-1.webp"
    ]
  },
  {
    "sourceId": "Reverse_Hyperextension",
    "images": [
      "/exercise-media/free-exercise-db/Reverse_Hyperextension-0.webp",
      "/exercise-media/free-exercise-db/Reverse_Hyperextension-1.webp"
    ]
  },
  {
    "sourceId": "Reverse_Machine_Flyes",
    "images": [
      "/exercise-media/free-exercise-db/Reverse_Machine_Flyes-0.webp",
      "/exercise-media/free-exercise-db/Reverse_Machine_Flyes-1.webp"
    ]
  },
  {
    "sourceId": "Reverse_Plate_Curls",
    "images": [
      "/exercise-media/free-exercise-db/Reverse_Plate_Curls-0.webp",
      "/exercise-media/free-exercise-db/Reverse_Plate_Curls-1.webp"
    ]
  },
  {
    "sourceId": "Reverse_Triceps_Bench_Press",
    "images": [
      "/exercise-media/free-exercise-db/Reverse_Triceps_Bench_Press-0.webp",
      "/exercise-media/free-exercise-db/Reverse_Triceps_Bench_Press-1.webp"
    ]
  },
  {
    "sourceId": "Rhomboids-SMR",
    "images": [
      "/exercise-media/free-exercise-db/Rhomboids-SMR-0.webp",
      "/exercise-media/free-exercise-db/Rhomboids-SMR-1.webp"
    ]
  },
  {
    "sourceId": "Rickshaw_Carry",
    "images": [
      "/exercise-media/free-exercise-db/Rickshaw_Carry-0.webp",
      "/exercise-media/free-exercise-db/Rickshaw_Carry-1.webp"
    ]
  },
  {
    "sourceId": "Rickshaw_Deadlift",
    "images": [
      "/exercise-media/free-exercise-db/Rickshaw_Deadlift-0.webp",
      "/exercise-media/free-exercise-db/Rickshaw_Deadlift-1.webp"
    ]
  },
  {
    "sourceId": "Ring_Dips",
    "images": [
      "/exercise-media/free-exercise-db/Ring_Dips-0.webp",
      "/exercise-media/free-exercise-db/Ring_Dips-1.webp"
    ]
  },
  {
    "sourceId": "Rocket_Jump",
    "images": [
      "/exercise-media/free-exercise-db/Rocket_Jump-0.webp",
      "/exercise-media/free-exercise-db/Rocket_Jump-1.webp"
    ]
  },
  {
    "sourceId": "Rocking_Standing_Calf_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Rocking_Standing_Calf_Raise-0.webp",
      "/exercise-media/free-exercise-db/Rocking_Standing_Calf_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Rocky_Pull-Ups_Pulldowns",
    "images": [
      "/exercise-media/free-exercise-db/Rocky_Pull-Ups_Pulldowns-0.webp",
      "/exercise-media/free-exercise-db/Rocky_Pull-Ups_Pulldowns-1.webp"
    ]
  },
  {
    "sourceId": "Romanian_Deadlift",
    "images": [
      "/exercise-media/free-exercise-db/Romanian_Deadlift-0.webp",
      "/exercise-media/free-exercise-db/Romanian_Deadlift-1.webp"
    ]
  },
  {
    "sourceId": "Romanian_Deadlift_from_Deficit",
    "images": [
      "/exercise-media/free-exercise-db/Romanian_Deadlift_from_Deficit-0.webp",
      "/exercise-media/free-exercise-db/Romanian_Deadlift_from_Deficit-1.webp"
    ]
  },
  {
    "sourceId": "Rope_Climb",
    "images": [
      "/exercise-media/free-exercise-db/Rope_Climb-0.webp",
      "/exercise-media/free-exercise-db/Rope_Climb-1.webp"
    ]
  },
  {
    "sourceId": "Rope_Crunch",
    "images": [
      "/exercise-media/free-exercise-db/Rope_Crunch-0.webp",
      "/exercise-media/free-exercise-db/Rope_Crunch-1.webp"
    ]
  },
  {
    "sourceId": "Rope_Jumping",
    "images": [
      "/exercise-media/free-exercise-db/Rope_Jumping-0.webp",
      "/exercise-media/free-exercise-db/Rope_Jumping-1.webp"
    ]
  },
  {
    "sourceId": "Rope_Straight-Arm_Pulldown",
    "images": [
      "/exercise-media/free-exercise-db/Rope_Straight-Arm_Pulldown-0.webp",
      "/exercise-media/free-exercise-db/Rope_Straight-Arm_Pulldown-1.webp"
    ]
  },
  {
    "sourceId": "Round_The_World_Shoulder_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Round_The_World_Shoulder_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Round_The_World_Shoulder_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Rowing_Stationary",
    "images": [
      "/exercise-media/free-exercise-db/Rowing_Stationary-0.webp",
      "/exercise-media/free-exercise-db/Rowing_Stationary-1.webp"
    ]
  },
  {
    "sourceId": "Runners_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Runners_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Runners_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Running_Treadmill",
    "images": [
      "/exercise-media/free-exercise-db/Running_Treadmill-0.webp",
      "/exercise-media/free-exercise-db/Running_Treadmill-1.webp"
    ]
  },
  {
    "sourceId": "Russian_Twist",
    "images": [
      "/exercise-media/free-exercise-db/Russian_Twist-0.webp",
      "/exercise-media/free-exercise-db/Russian_Twist-1.webp"
    ]
  },
  {
    "sourceId": "Sandbag_Load",
    "images": [
      "/exercise-media/free-exercise-db/Sandbag_Load-0.webp",
      "/exercise-media/free-exercise-db/Sandbag_Load-1.webp"
    ]
  },
  {
    "sourceId": "Scapular_Pull-Up",
    "images": [
      "/exercise-media/free-exercise-db/Scapular_Pull-Up-0.webp",
      "/exercise-media/free-exercise-db/Scapular_Pull-Up-1.webp"
    ]
  },
  {
    "sourceId": "Scissor_Kick",
    "images": [
      "/exercise-media/free-exercise-db/Scissor_Kick-0.webp",
      "/exercise-media/free-exercise-db/Scissor_Kick-1.webp"
    ]
  },
  {
    "sourceId": "Scissors_Jump",
    "images": [
      "/exercise-media/free-exercise-db/Scissors_Jump-0.webp",
      "/exercise-media/free-exercise-db/Scissors_Jump-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Band_Hamstring_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Band_Hamstring_Curl-0.webp",
      "/exercise-media/free-exercise-db/Seated_Band_Hamstring_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Barbell_Military_Press",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Barbell_Military_Press-0.webp",
      "/exercise-media/free-exercise-db/Seated_Barbell_Military_Press-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Barbell_Twist",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Barbell_Twist-0.webp",
      "/exercise-media/free-exercise-db/Seated_Barbell_Twist-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Bent-Over_One-Arm_Dumbbell_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Bent-Over_One-Arm_Dumbbell_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Seated_Bent-Over_One-Arm_Dumbbell_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Bent-Over_Rear_Delt_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Bent-Over_Rear_Delt_Raise-0.webp",
      "/exercise-media/free-exercise-db/Seated_Bent-Over_Rear_Delt_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Bent-Over_Two-Arm_Dumbbell_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Bent-Over_Two-Arm_Dumbbell_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Seated_Bent-Over_Two-Arm_Dumbbell_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Biceps",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Biceps-0.webp",
      "/exercise-media/free-exercise-db/Seated_Biceps-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Cable_Rows",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Cable_Rows-0.webp",
      "/exercise-media/free-exercise-db/Seated_Cable_Rows-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Cable_Shoulder_Press",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Cable_Shoulder_Press-0.webp",
      "/exercise-media/free-exercise-db/Seated_Cable_Shoulder_Press-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Calf_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Calf_Raise-0.webp",
      "/exercise-media/free-exercise-db/Seated_Calf_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Calf_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Calf_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Seated_Calf_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Close-Grip_Concentration_Barbell_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Close-Grip_Concentration_Barbell_Curl-0.webp",
      "/exercise-media/free-exercise-db/Seated_Close-Grip_Concentration_Barbell_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Dumbbell_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Dumbbell_Curl-0.webp",
      "/exercise-media/free-exercise-db/Seated_Dumbbell_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Dumbbell_Inner_Biceps_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Dumbbell_Inner_Biceps_Curl-0.webp",
      "/exercise-media/free-exercise-db/Seated_Dumbbell_Inner_Biceps_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Dumbbell_Palms-Down_Wrist_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Dumbbell_Palms-Down_Wrist_Curl-0.webp",
      "/exercise-media/free-exercise-db/Seated_Dumbbell_Palms-Down_Wrist_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Dumbbell_Palms-Up_Wrist_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Dumbbell_Palms-Up_Wrist_Curl-0.webp",
      "/exercise-media/free-exercise-db/Seated_Dumbbell_Palms-Up_Wrist_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Dumbbell_Press",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Dumbbell_Press-0.webp",
      "/exercise-media/free-exercise-db/Seated_Dumbbell_Press-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Flat_Bench_Leg_Pull-In",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Flat_Bench_Leg_Pull-In-0.webp",
      "/exercise-media/free-exercise-db/Seated_Flat_Bench_Leg_Pull-In-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Floor_Hamstring_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Floor_Hamstring_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Seated_Floor_Hamstring_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Front_Deltoid",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Front_Deltoid-0.webp",
      "/exercise-media/free-exercise-db/Seated_Front_Deltoid-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Glute",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Glute-0.webp",
      "/exercise-media/free-exercise-db/Seated_Glute-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Good_Mornings",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Good_Mornings-0.webp",
      "/exercise-media/free-exercise-db/Seated_Good_Mornings-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Hamstring",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Hamstring-0.webp",
      "/exercise-media/free-exercise-db/Seated_Hamstring-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Hamstring_and_Calf_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Hamstring_and_Calf_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Seated_Hamstring_and_Calf_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Head_Harness_Neck_Resistance",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Head_Harness_Neck_Resistance-0.webp",
      "/exercise-media/free-exercise-db/Seated_Head_Harness_Neck_Resistance-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Leg_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Leg_Curl-0.webp",
      "/exercise-media/free-exercise-db/Seated_Leg_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Leg_Tucks",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Leg_Tucks-0.webp",
      "/exercise-media/free-exercise-db/Seated_Leg_Tucks-1.webp"
    ]
  },
  {
    "sourceId": "Seated_One-Arm_Dumbbell_Palms-Down_Wrist_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Seated_One-Arm_Dumbbell_Palms-Down_Wrist_Curl-0.webp",
      "/exercise-media/free-exercise-db/Seated_One-Arm_Dumbbell_Palms-Down_Wrist_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Seated_One-Arm_Dumbbell_Palms-Up_Wrist_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Seated_One-Arm_Dumbbell_Palms-Up_Wrist_Curl-0.webp",
      "/exercise-media/free-exercise-db/Seated_One-Arm_Dumbbell_Palms-Up_Wrist_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Seated_One-arm_Cable_Pulley_Rows",
    "images": [
      "/exercise-media/free-exercise-db/Seated_One-arm_Cable_Pulley_Rows-0.webp",
      "/exercise-media/free-exercise-db/Seated_One-arm_Cable_Pulley_Rows-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Overhead_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Overhead_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Seated_Overhead_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Palm-Up_Barbell_Wrist_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Palm-Up_Barbell_Wrist_Curl-0.webp",
      "/exercise-media/free-exercise-db/Seated_Palm-Up_Barbell_Wrist_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Palms-Down_Barbell_Wrist_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Palms-Down_Barbell_Wrist_Curl-0.webp",
      "/exercise-media/free-exercise-db/Seated_Palms-Down_Barbell_Wrist_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Side_Lateral_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Side_Lateral_Raise-0.webp",
      "/exercise-media/free-exercise-db/Seated_Side_Lateral_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Triceps_Press",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Triceps_Press-0.webp",
      "/exercise-media/free-exercise-db/Seated_Triceps_Press-1.webp"
    ]
  },
  {
    "sourceId": "Seated_Two-Arm_Palms-Up_Low-Pulley_Wrist_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Seated_Two-Arm_Palms-Up_Low-Pulley_Wrist_Curl-0.webp",
      "/exercise-media/free-exercise-db/Seated_Two-Arm_Palms-Up_Low-Pulley_Wrist_Curl-1.webp"
    ]
  },
  {
    "sourceId": "See-Saw_Press_Alternating_Side_Press",
    "images": [
      "/exercise-media/free-exercise-db/See-Saw_Press_Alternating_Side_Press-0.webp",
      "/exercise-media/free-exercise-db/See-Saw_Press_Alternating_Side_Press-1.webp"
    ]
  },
  {
    "sourceId": "Shotgun_Row",
    "images": [
      "/exercise-media/free-exercise-db/Shotgun_Row-0.webp",
      "/exercise-media/free-exercise-db/Shotgun_Row-1.webp"
    ]
  },
  {
    "sourceId": "Shoulder_Circles",
    "images": [
      "/exercise-media/free-exercise-db/Shoulder_Circles-0.webp",
      "/exercise-media/free-exercise-db/Shoulder_Circles-1.webp"
    ]
  },
  {
    "sourceId": "Shoulder_Press_-_With_Bands",
    "images": [
      "/exercise-media/free-exercise-db/Shoulder_Press_-_With_Bands-0.webp",
      "/exercise-media/free-exercise-db/Shoulder_Press_-_With_Bands-1.webp"
    ]
  },
  {
    "sourceId": "Shoulder_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Shoulder_Raise-0.webp",
      "/exercise-media/free-exercise-db/Shoulder_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Shoulder_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Shoulder_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Shoulder_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Side-Lying_Floor_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Side-Lying_Floor_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Side-Lying_Floor_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Side_Bridge",
    "images": [
      "/exercise-media/free-exercise-db/Side_Bridge-0.webp",
      "/exercise-media/free-exercise-db/Side_Bridge-1.webp"
    ]
  },
  {
    "sourceId": "Side_Hop-Sprint",
    "images": [
      "/exercise-media/free-exercise-db/Side_Hop-Sprint-0.webp",
      "/exercise-media/free-exercise-db/Side_Hop-Sprint-1.webp"
    ]
  },
  {
    "sourceId": "Side_Jackknife",
    "images": [
      "/exercise-media/free-exercise-db/Side_Jackknife-0.webp",
      "/exercise-media/free-exercise-db/Side_Jackknife-1.webp"
    ]
  },
  {
    "sourceId": "Side_Lateral_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Side_Lateral_Raise-0.webp",
      "/exercise-media/free-exercise-db/Side_Lateral_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Side_Laterals_to_Front_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Side_Laterals_to_Front_Raise-0.webp",
      "/exercise-media/free-exercise-db/Side_Laterals_to_Front_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Side_Leg_Raises",
    "images": [
      "/exercise-media/free-exercise-db/Side_Leg_Raises-0.webp",
      "/exercise-media/free-exercise-db/Side_Leg_Raises-1.webp"
    ]
  },
  {
    "sourceId": "Side_Lying_Groin_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Side_Lying_Groin_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Side_Lying_Groin_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Side_Neck_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Side_Neck_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Side_Neck_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Side_Standing_Long_Jump",
    "images": [
      "/exercise-media/free-exercise-db/Side_Standing_Long_Jump-0.webp",
      "/exercise-media/free-exercise-db/Side_Standing_Long_Jump-1.webp"
    ]
  },
  {
    "sourceId": "Side_To_Side_Chins",
    "images": [
      "/exercise-media/free-exercise-db/Side_To_Side_Chins-0.webp",
      "/exercise-media/free-exercise-db/Side_To_Side_Chins-1.webp"
    ]
  },
  {
    "sourceId": "Side_Wrist_Pull",
    "images": [
      "/exercise-media/free-exercise-db/Side_Wrist_Pull-0.webp",
      "/exercise-media/free-exercise-db/Side_Wrist_Pull-1.webp"
    ]
  },
  {
    "sourceId": "Side_to_Side_Box_Shuffle",
    "images": [
      "/exercise-media/free-exercise-db/Side_to_Side_Box_Shuffle-0.webp",
      "/exercise-media/free-exercise-db/Side_to_Side_Box_Shuffle-1.webp"
    ]
  },
  {
    "sourceId": "Single-Arm_Cable_Crossover",
    "images": [
      "/exercise-media/free-exercise-db/Single-Arm_Cable_Crossover-0.webp",
      "/exercise-media/free-exercise-db/Single-Arm_Cable_Crossover-1.webp"
    ]
  },
  {
    "sourceId": "Single-Arm_Linear_Jammer",
    "images": [
      "/exercise-media/free-exercise-db/Single-Arm_Linear_Jammer-0.webp",
      "/exercise-media/free-exercise-db/Single-Arm_Linear_Jammer-1.webp"
    ]
  },
  {
    "sourceId": "Single-Arm_Push-Up",
    "images": [
      "/exercise-media/free-exercise-db/Single-Arm_Push-Up-0.webp",
      "/exercise-media/free-exercise-db/Single-Arm_Push-Up-1.webp"
    ]
  },
  {
    "sourceId": "Single-Cone_Sprint_Drill",
    "images": [
      "/exercise-media/free-exercise-db/Single-Cone_Sprint_Drill-0.webp",
      "/exercise-media/free-exercise-db/Single-Cone_Sprint_Drill-1.webp"
    ]
  },
  {
    "sourceId": "Single-Leg_High_Box_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Single-Leg_High_Box_Squat-0.webp",
      "/exercise-media/free-exercise-db/Single-Leg_High_Box_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Single-Leg_Hop_Progression",
    "images": [
      "/exercise-media/free-exercise-db/Single-Leg_Hop_Progression-0.webp",
      "/exercise-media/free-exercise-db/Single-Leg_Hop_Progression-1.webp"
    ]
  },
  {
    "sourceId": "Single-Leg_Lateral_Hop",
    "images": [
      "/exercise-media/free-exercise-db/Single-Leg_Lateral_Hop-0.webp",
      "/exercise-media/free-exercise-db/Single-Leg_Lateral_Hop-1.webp"
    ]
  },
  {
    "sourceId": "Single-Leg_Leg_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Single-Leg_Leg_Extension-0.webp",
      "/exercise-media/free-exercise-db/Single-Leg_Leg_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Single-Leg_Stride_Jump",
    "images": [
      "/exercise-media/free-exercise-db/Single-Leg_Stride_Jump-0.webp",
      "/exercise-media/free-exercise-db/Single-Leg_Stride_Jump-1.webp"
    ]
  },
  {
    "sourceId": "Single_Dumbbell_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Single_Dumbbell_Raise-0.webp",
      "/exercise-media/free-exercise-db/Single_Dumbbell_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Single_Leg_Butt_Kick",
    "images": [
      "/exercise-media/free-exercise-db/Single_Leg_Butt_Kick-0.webp",
      "/exercise-media/free-exercise-db/Single_Leg_Butt_Kick-1.webp"
    ]
  },
  {
    "sourceId": "Single_Leg_Glute_Bridge",
    "images": [
      "/exercise-media/free-exercise-db/Single_Leg_Glute_Bridge-0.webp",
      "/exercise-media/free-exercise-db/Single_Leg_Glute_Bridge-1.webp"
    ]
  },
  {
    "sourceId": "Single_Leg_Push-off",
    "images": [
      "/exercise-media/free-exercise-db/Single_Leg_Push-off-0.webp",
      "/exercise-media/free-exercise-db/Single_Leg_Push-off-1.webp"
    ]
  },
  {
    "sourceId": "Sit-Up",
    "images": [
      "/exercise-media/free-exercise-db/Sit-Up-0.webp",
      "/exercise-media/free-exercise-db/Sit-Up-1.webp"
    ]
  },
  {
    "sourceId": "Sit_Squats",
    "images": [
      "/exercise-media/free-exercise-db/Sit_Squats-0.webp",
      "/exercise-media/free-exercise-db/Sit_Squats-1.webp"
    ]
  },
  {
    "sourceId": "Skating",
    "images": [
      "/exercise-media/free-exercise-db/Skating-0.webp",
      "/exercise-media/free-exercise-db/Skating-1.webp"
    ]
  },
  {
    "sourceId": "Sled_Drag_-_Harness",
    "images": [
      "/exercise-media/free-exercise-db/Sled_Drag_-_Harness-0.webp",
      "/exercise-media/free-exercise-db/Sled_Drag_-_Harness-1.webp"
    ]
  },
  {
    "sourceId": "Sled_Overhead_Backward_Walk",
    "images": [
      "/exercise-media/free-exercise-db/Sled_Overhead_Backward_Walk-0.webp",
      "/exercise-media/free-exercise-db/Sled_Overhead_Backward_Walk-1.webp"
    ]
  },
  {
    "sourceId": "Sled_Overhead_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Sled_Overhead_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Sled_Overhead_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Sled_Push",
    "images": [
      "/exercise-media/free-exercise-db/Sled_Push-0.webp",
      "/exercise-media/free-exercise-db/Sled_Push-1.webp"
    ]
  },
  {
    "sourceId": "Sled_Reverse_Flye",
    "images": [
      "/exercise-media/free-exercise-db/Sled_Reverse_Flye-0.webp",
      "/exercise-media/free-exercise-db/Sled_Reverse_Flye-1.webp"
    ]
  },
  {
    "sourceId": "Sled_Row",
    "images": [
      "/exercise-media/free-exercise-db/Sled_Row-0.webp",
      "/exercise-media/free-exercise-db/Sled_Row-1.webp"
    ]
  },
  {
    "sourceId": "Sledgehammer_Swings",
    "images": [
      "/exercise-media/free-exercise-db/Sledgehammer_Swings-0.webp",
      "/exercise-media/free-exercise-db/Sledgehammer_Swings-1.webp"
    ]
  },
  {
    "sourceId": "Smith_Incline_Shoulder_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Smith_Incline_Shoulder_Raise-0.webp",
      "/exercise-media/free-exercise-db/Smith_Incline_Shoulder_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Smith_Machine_Behind_the_Back_Shrug",
    "images": [
      "/exercise-media/free-exercise-db/Smith_Machine_Behind_the_Back_Shrug-0.webp",
      "/exercise-media/free-exercise-db/Smith_Machine_Behind_the_Back_Shrug-1.webp"
    ]
  },
  {
    "sourceId": "Smith_Machine_Bench_Press",
    "images": [
      "/exercise-media/free-exercise-db/Smith_Machine_Bench_Press-0.webp",
      "/exercise-media/free-exercise-db/Smith_Machine_Bench_Press-1.webp"
    ]
  },
  {
    "sourceId": "Smith_Machine_Bent_Over_Row",
    "images": [
      "/exercise-media/free-exercise-db/Smith_Machine_Bent_Over_Row-0.webp",
      "/exercise-media/free-exercise-db/Smith_Machine_Bent_Over_Row-1.webp"
    ]
  },
  {
    "sourceId": "Smith_Machine_Calf_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Smith_Machine_Calf_Raise-0.webp",
      "/exercise-media/free-exercise-db/Smith_Machine_Calf_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Smith_Machine_Close-Grip_Bench_Press",
    "images": [
      "/exercise-media/free-exercise-db/Smith_Machine_Close-Grip_Bench_Press-0.webp",
      "/exercise-media/free-exercise-db/Smith_Machine_Close-Grip_Bench_Press-1.webp"
    ]
  },
  {
    "sourceId": "Smith_Machine_Decline_Press",
    "images": [
      "/exercise-media/free-exercise-db/Smith_Machine_Decline_Press-0.webp",
      "/exercise-media/free-exercise-db/Smith_Machine_Decline_Press-1.webp"
    ]
  },
  {
    "sourceId": "Smith_Machine_Hang_Power_Clean",
    "images": [
      "/exercise-media/free-exercise-db/Smith_Machine_Hang_Power_Clean-0.webp",
      "/exercise-media/free-exercise-db/Smith_Machine_Hang_Power_Clean-1.webp"
    ]
  },
  {
    "sourceId": "Smith_Machine_Hip_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Smith_Machine_Hip_Raise-0.webp",
      "/exercise-media/free-exercise-db/Smith_Machine_Hip_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Smith_Machine_Incline_Bench_Press",
    "images": [
      "/exercise-media/free-exercise-db/Smith_Machine_Incline_Bench_Press-0.webp",
      "/exercise-media/free-exercise-db/Smith_Machine_Incline_Bench_Press-1.webp"
    ]
  },
  {
    "sourceId": "Smith_Machine_Leg_Press",
    "images": [
      "/exercise-media/free-exercise-db/Smith_Machine_Leg_Press-0.webp",
      "/exercise-media/free-exercise-db/Smith_Machine_Leg_Press-1.webp"
    ]
  },
  {
    "sourceId": "Smith_Machine_One-Arm_Upright_Row",
    "images": [
      "/exercise-media/free-exercise-db/Smith_Machine_One-Arm_Upright_Row-0.webp",
      "/exercise-media/free-exercise-db/Smith_Machine_One-Arm_Upright_Row-1.webp"
    ]
  },
  {
    "sourceId": "Smith_Machine_Overhead_Shoulder_Press",
    "images": [
      "/exercise-media/free-exercise-db/Smith_Machine_Overhead_Shoulder_Press-0.webp",
      "/exercise-media/free-exercise-db/Smith_Machine_Overhead_Shoulder_Press-1.webp"
    ]
  },
  {
    "sourceId": "Smith_Machine_Pistol_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Smith_Machine_Pistol_Squat-0.webp",
      "/exercise-media/free-exercise-db/Smith_Machine_Pistol_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Smith_Machine_Reverse_Calf_Raises",
    "images": [
      "/exercise-media/free-exercise-db/Smith_Machine_Reverse_Calf_Raises-0.webp",
      "/exercise-media/free-exercise-db/Smith_Machine_Reverse_Calf_Raises-1.webp"
    ]
  },
  {
    "sourceId": "Smith_Machine_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Smith_Machine_Squat-0.webp",
      "/exercise-media/free-exercise-db/Smith_Machine_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Smith_Machine_Stiff-Legged_Deadlift",
    "images": [
      "/exercise-media/free-exercise-db/Smith_Machine_Stiff-Legged_Deadlift-0.webp",
      "/exercise-media/free-exercise-db/Smith_Machine_Stiff-Legged_Deadlift-1.webp"
    ]
  },
  {
    "sourceId": "Smith_Machine_Upright_Row",
    "images": [
      "/exercise-media/free-exercise-db/Smith_Machine_Upright_Row-0.webp",
      "/exercise-media/free-exercise-db/Smith_Machine_Upright_Row-1.webp"
    ]
  },
  {
    "sourceId": "Smith_Single-Leg_Split_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Smith_Single-Leg_Split_Squat-0.webp",
      "/exercise-media/free-exercise-db/Smith_Single-Leg_Split_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Snatch",
    "images": [
      "/exercise-media/free-exercise-db/Snatch-0.webp",
      "/exercise-media/free-exercise-db/Snatch-1.webp"
    ]
  },
  {
    "sourceId": "Snatch_Balance",
    "images": [
      "/exercise-media/free-exercise-db/Snatch_Balance-0.webp",
      "/exercise-media/free-exercise-db/Snatch_Balance-1.webp"
    ]
  },
  {
    "sourceId": "Snatch_Deadlift",
    "images": [
      "/exercise-media/free-exercise-db/Snatch_Deadlift-0.webp",
      "/exercise-media/free-exercise-db/Snatch_Deadlift-1.webp"
    ]
  },
  {
    "sourceId": "Snatch_Pull",
    "images": [
      "/exercise-media/free-exercise-db/Snatch_Pull-0.webp",
      "/exercise-media/free-exercise-db/Snatch_Pull-1.webp"
    ]
  },
  {
    "sourceId": "Snatch_Shrug",
    "images": [
      "/exercise-media/free-exercise-db/Snatch_Shrug-0.webp",
      "/exercise-media/free-exercise-db/Snatch_Shrug-1.webp"
    ]
  },
  {
    "sourceId": "Snatch_from_Blocks",
    "images": [
      "/exercise-media/free-exercise-db/Snatch_from_Blocks-0.webp",
      "/exercise-media/free-exercise-db/Snatch_from_Blocks-1.webp"
    ]
  },
  {
    "sourceId": "Speed_Band_Overhead_Triceps",
    "images": [
      "/exercise-media/free-exercise-db/Speed_Band_Overhead_Triceps-0.webp",
      "/exercise-media/free-exercise-db/Speed_Band_Overhead_Triceps-1.webp"
    ]
  },
  {
    "sourceId": "Speed_Box_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Speed_Box_Squat-0.webp",
      "/exercise-media/free-exercise-db/Speed_Box_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Speed_Squats",
    "images": [
      "/exercise-media/free-exercise-db/Speed_Squats-0.webp",
      "/exercise-media/free-exercise-db/Speed_Squats-1.webp"
    ]
  },
  {
    "sourceId": "Spell_Caster",
    "images": [
      "/exercise-media/free-exercise-db/Spell_Caster-0.webp",
      "/exercise-media/free-exercise-db/Spell_Caster-1.webp"
    ]
  },
  {
    "sourceId": "Spider_Crawl",
    "images": [
      "/exercise-media/free-exercise-db/Spider_Crawl-0.webp",
      "/exercise-media/free-exercise-db/Spider_Crawl-1.webp"
    ]
  },
  {
    "sourceId": "Spider_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Spider_Curl-0.webp",
      "/exercise-media/free-exercise-db/Spider_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Spinal_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Spinal_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Spinal_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Split_Clean",
    "images": [
      "/exercise-media/free-exercise-db/Split_Clean-0.webp",
      "/exercise-media/free-exercise-db/Split_Clean-1.webp"
    ]
  },
  {
    "sourceId": "Split_Jerk",
    "images": [
      "/exercise-media/free-exercise-db/Split_Jerk-0.webp",
      "/exercise-media/free-exercise-db/Split_Jerk-1.webp"
    ]
  },
  {
    "sourceId": "Split_Jump",
    "images": [
      "/exercise-media/free-exercise-db/Split_Jump-0.webp",
      "/exercise-media/free-exercise-db/Split_Jump-1.webp"
    ]
  },
  {
    "sourceId": "Split_Snatch",
    "images": [
      "/exercise-media/free-exercise-db/Split_Snatch-0.webp",
      "/exercise-media/free-exercise-db/Split_Snatch-1.webp"
    ]
  },
  {
    "sourceId": "Split_Squat_with_Dumbbells",
    "images": [
      "/exercise-media/free-exercise-db/Split_Squat_with_Dumbbells-0.webp",
      "/exercise-media/free-exercise-db/Split_Squat_with_Dumbbells-1.webp"
    ]
  },
  {
    "sourceId": "Split_Squats",
    "images": [
      "/exercise-media/free-exercise-db/Split_Squats-0.webp",
      "/exercise-media/free-exercise-db/Split_Squats-1.webp"
    ]
  },
  {
    "sourceId": "Squat_Jerk",
    "images": [
      "/exercise-media/free-exercise-db/Squat_Jerk-0.webp",
      "/exercise-media/free-exercise-db/Squat_Jerk-1.webp"
    ]
  },
  {
    "sourceId": "Squat_with_Bands",
    "images": [
      "/exercise-media/free-exercise-db/Squat_with_Bands-0.webp",
      "/exercise-media/free-exercise-db/Squat_with_Bands-1.webp"
    ]
  },
  {
    "sourceId": "Squat_with_Chains",
    "images": [
      "/exercise-media/free-exercise-db/Squat_with_Chains-0.webp",
      "/exercise-media/free-exercise-db/Squat_with_Chains-1.webp"
    ]
  },
  {
    "sourceId": "Squat_with_Plate_Movers",
    "images": [
      "/exercise-media/free-exercise-db/Squat_with_Plate_Movers-0.webp",
      "/exercise-media/free-exercise-db/Squat_with_Plate_Movers-1.webp"
    ]
  },
  {
    "sourceId": "Squats_-_With_Bands",
    "images": [
      "/exercise-media/free-exercise-db/Squats_-_With_Bands-0.webp",
      "/exercise-media/free-exercise-db/Squats_-_With_Bands-1.webp"
    ]
  },
  {
    "sourceId": "Stairmaster",
    "images": [
      "/exercise-media/free-exercise-db/Stairmaster-0.webp",
      "/exercise-media/free-exercise-db/Stairmaster-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Alternating_Dumbbell_Press",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Alternating_Dumbbell_Press-0.webp",
      "/exercise-media/free-exercise-db/Standing_Alternating_Dumbbell_Press-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Barbell_Calf_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Barbell_Calf_Raise-0.webp",
      "/exercise-media/free-exercise-db/Standing_Barbell_Calf_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Barbell_Press_Behind_Neck",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Barbell_Press_Behind_Neck-0.webp",
      "/exercise-media/free-exercise-db/Standing_Barbell_Press_Behind_Neck-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Bent-Over_One-Arm_Dumbbell_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Bent-Over_One-Arm_Dumbbell_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Standing_Bent-Over_One-Arm_Dumbbell_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Bent-Over_Two-Arm_Dumbbell_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Bent-Over_Two-Arm_Dumbbell_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Standing_Bent-Over_Two-Arm_Dumbbell_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Biceps_Cable_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Biceps_Cable_Curl-0.webp",
      "/exercise-media/free-exercise-db/Standing_Biceps_Cable_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Biceps_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Biceps_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Standing_Biceps_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Bradford_Press",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Bradford_Press-0.webp",
      "/exercise-media/free-exercise-db/Standing_Bradford_Press-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Cable_Chest_Press",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Cable_Chest_Press-0.webp",
      "/exercise-media/free-exercise-db/Standing_Cable_Chest_Press-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Cable_Lift",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Cable_Lift-0.webp",
      "/exercise-media/free-exercise-db/Standing_Cable_Lift-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Cable_Wood_Chop",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Cable_Wood_Chop-0.webp",
      "/exercise-media/free-exercise-db/Standing_Cable_Wood_Chop-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Calf_Raises",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Calf_Raises-0.webp",
      "/exercise-media/free-exercise-db/Standing_Calf_Raises-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Concentration_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Concentration_Curl-0.webp",
      "/exercise-media/free-exercise-db/Standing_Concentration_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Dumbbell_Calf_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Dumbbell_Calf_Raise-0.webp",
      "/exercise-media/free-exercise-db/Standing_Dumbbell_Calf_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Dumbbell_Press",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Dumbbell_Press-0.webp",
      "/exercise-media/free-exercise-db/Standing_Dumbbell_Press-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Dumbbell_Reverse_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Dumbbell_Reverse_Curl-0.webp",
      "/exercise-media/free-exercise-db/Standing_Dumbbell_Reverse_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Dumbbell_Straight-Arm_Front_Delt_Raise_Above_Head",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Dumbbell_Straight-Arm_Front_Delt_Raise_Above_Head-0.webp",
      "/exercise-media/free-exercise-db/Standing_Dumbbell_Straight-Arm_Front_Delt_Raise_Above_Head-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Dumbbell_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Dumbbell_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Standing_Dumbbell_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Dumbbell_Upright_Row",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Dumbbell_Upright_Row-0.webp",
      "/exercise-media/free-exercise-db/Standing_Dumbbell_Upright_Row-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Elevated_Quad_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Elevated_Quad_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Standing_Elevated_Quad_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Front_Barbell_Raise_Over_Head",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Front_Barbell_Raise_Over_Head-0.webp",
      "/exercise-media/free-exercise-db/Standing_Front_Barbell_Raise_Over_Head-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Gastrocnemius_Calf_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Gastrocnemius_Calf_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Standing_Gastrocnemius_Calf_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Hamstring_and_Calf_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Hamstring_and_Calf_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Standing_Hamstring_and_Calf_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Hip_Circles",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Hip_Circles-0.webp",
      "/exercise-media/free-exercise-db/Standing_Hip_Circles-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Hip_Flexors",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Hip_Flexors-0.webp",
      "/exercise-media/free-exercise-db/Standing_Hip_Flexors-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Inner-Biceps_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Inner-Biceps_Curl-0.webp",
      "/exercise-media/free-exercise-db/Standing_Inner-Biceps_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Lateral_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Lateral_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Standing_Lateral_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Leg_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Leg_Curl-0.webp",
      "/exercise-media/free-exercise-db/Standing_Leg_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Long_Jump",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Long_Jump-0.webp",
      "/exercise-media/free-exercise-db/Standing_Long_Jump-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Low-Pulley_Deltoid_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Low-Pulley_Deltoid_Raise-0.webp",
      "/exercise-media/free-exercise-db/Standing_Low-Pulley_Deltoid_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Low-Pulley_One-Arm_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Low-Pulley_One-Arm_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Standing_Low-Pulley_One-Arm_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Military_Press",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Military_Press-0.webp",
      "/exercise-media/free-exercise-db/Standing_Military_Press-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Olympic_Plate_Hand_Squeeze",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Olympic_Plate_Hand_Squeeze-0.webp",
      "/exercise-media/free-exercise-db/Standing_Olympic_Plate_Hand_Squeeze-1.webp"
    ]
  },
  {
    "sourceId": "Standing_One-Arm_Cable_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Standing_One-Arm_Cable_Curl-0.webp",
      "/exercise-media/free-exercise-db/Standing_One-Arm_Cable_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Standing_One-Arm_Dumbbell_Curl_Over_Incline_Bench",
    "images": [
      "/exercise-media/free-exercise-db/Standing_One-Arm_Dumbbell_Curl_Over_Incline_Bench-0.webp",
      "/exercise-media/free-exercise-db/Standing_One-Arm_Dumbbell_Curl_Over_Incline_Bench-1.webp"
    ]
  },
  {
    "sourceId": "Standing_One-Arm_Dumbbell_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Standing_One-Arm_Dumbbell_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Standing_One-Arm_Dumbbell_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Overhead_Barbell_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Overhead_Barbell_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Standing_Overhead_Barbell_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Palm-In_One-Arm_Dumbbell_Press",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Palm-In_One-Arm_Dumbbell_Press-0.webp",
      "/exercise-media/free-exercise-db/Standing_Palm-In_One-Arm_Dumbbell_Press-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Palms-In_Dumbbell_Press",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Palms-In_Dumbbell_Press-0.webp",
      "/exercise-media/free-exercise-db/Standing_Palms-In_Dumbbell_Press-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Palms-Up_Barbell_Behind_The_Back_Wrist_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Palms-Up_Barbell_Behind_The_Back_Wrist_Curl-0.webp",
      "/exercise-media/free-exercise-db/Standing_Palms-Up_Barbell_Behind_The_Back_Wrist_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Pelvic_Tilt",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Pelvic_Tilt-0.webp",
      "/exercise-media/free-exercise-db/Standing_Pelvic_Tilt-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Rope_Crunch",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Rope_Crunch-0.webp",
      "/exercise-media/free-exercise-db/Standing_Rope_Crunch-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Soleus_And_Achilles_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Soleus_And_Achilles_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Standing_Soleus_And_Achilles_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Toe_Touches",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Toe_Touches-0.webp",
      "/exercise-media/free-exercise-db/Standing_Toe_Touches-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Towel_Triceps_Extension",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Towel_Triceps_Extension-0.webp",
      "/exercise-media/free-exercise-db/Standing_Towel_Triceps_Extension-1.webp"
    ]
  },
  {
    "sourceId": "Standing_Two-Arm_Overhead_Throw",
    "images": [
      "/exercise-media/free-exercise-db/Standing_Two-Arm_Overhead_Throw-0.webp",
      "/exercise-media/free-exercise-db/Standing_Two-Arm_Overhead_Throw-1.webp"
    ]
  },
  {
    "sourceId": "Star_Jump",
    "images": [
      "/exercise-media/free-exercise-db/Star_Jump-0.webp",
      "/exercise-media/free-exercise-db/Star_Jump-1.webp"
    ]
  },
  {
    "sourceId": "Step-up_with_Knee_Raise",
    "images": [
      "/exercise-media/free-exercise-db/Step-up_with_Knee_Raise-0.webp",
      "/exercise-media/free-exercise-db/Step-up_with_Knee_Raise-1.webp"
    ]
  },
  {
    "sourceId": "Step_Mill",
    "images": [
      "/exercise-media/free-exercise-db/Step_Mill-0.webp",
      "/exercise-media/free-exercise-db/Step_Mill-1.webp"
    ]
  },
  {
    "sourceId": "Stiff-Legged_Barbell_Deadlift",
    "images": [
      "/exercise-media/free-exercise-db/Stiff-Legged_Barbell_Deadlift-0.webp",
      "/exercise-media/free-exercise-db/Stiff-Legged_Barbell_Deadlift-1.webp"
    ]
  },
  {
    "sourceId": "Stiff-Legged_Dumbbell_Deadlift",
    "images": [
      "/exercise-media/free-exercise-db/Stiff-Legged_Dumbbell_Deadlift-0.webp",
      "/exercise-media/free-exercise-db/Stiff-Legged_Dumbbell_Deadlift-1.webp"
    ]
  },
  {
    "sourceId": "Stiff_Leg_Barbell_Good_Morning",
    "images": [
      "/exercise-media/free-exercise-db/Stiff_Leg_Barbell_Good_Morning-0.webp",
      "/exercise-media/free-exercise-db/Stiff_Leg_Barbell_Good_Morning-1.webp"
    ]
  },
  {
    "sourceId": "Stomach_Vacuum",
    "images": [
      "/exercise-media/free-exercise-db/Stomach_Vacuum-0.webp",
      "/exercise-media/free-exercise-db/Stomach_Vacuum-1.webp"
    ]
  },
  {
    "sourceId": "Straight-Arm_Dumbbell_Pullover",
    "images": [
      "/exercise-media/free-exercise-db/Straight-Arm_Dumbbell_Pullover-0.webp",
      "/exercise-media/free-exercise-db/Straight-Arm_Dumbbell_Pullover-1.webp"
    ]
  },
  {
    "sourceId": "Straight-Arm_Pulldown",
    "images": [
      "/exercise-media/free-exercise-db/Straight-Arm_Pulldown-0.webp",
      "/exercise-media/free-exercise-db/Straight-Arm_Pulldown-1.webp"
    ]
  },
  {
    "sourceId": "Straight_Bar_Bench_Mid_Rows",
    "images": [
      "/exercise-media/free-exercise-db/Straight_Bar_Bench_Mid_Rows-0.webp",
      "/exercise-media/free-exercise-db/Straight_Bar_Bench_Mid_Rows-1.webp"
    ]
  },
  {
    "sourceId": "Straight_Raises_on_Incline_Bench",
    "images": [
      "/exercise-media/free-exercise-db/Straight_Raises_on_Incline_Bench-0.webp",
      "/exercise-media/free-exercise-db/Straight_Raises_on_Incline_Bench-1.webp"
    ]
  },
  {
    "sourceId": "Stride_Jump_Crossover",
    "images": [
      "/exercise-media/free-exercise-db/Stride_Jump_Crossover-0.webp",
      "/exercise-media/free-exercise-db/Stride_Jump_Crossover-1.webp"
    ]
  },
  {
    "sourceId": "Sumo_Deadlift",
    "images": [
      "/exercise-media/free-exercise-db/Sumo_Deadlift-0.webp",
      "/exercise-media/free-exercise-db/Sumo_Deadlift-1.webp"
    ]
  },
  {
    "sourceId": "Sumo_Deadlift_with_Bands",
    "images": [
      "/exercise-media/free-exercise-db/Sumo_Deadlift_with_Bands-0.webp",
      "/exercise-media/free-exercise-db/Sumo_Deadlift_with_Bands-1.webp"
    ]
  },
  {
    "sourceId": "Sumo_Deadlift_with_Chains",
    "images": [
      "/exercise-media/free-exercise-db/Sumo_Deadlift_with_Chains-0.webp",
      "/exercise-media/free-exercise-db/Sumo_Deadlift_with_Chains-1.webp"
    ]
  },
  {
    "sourceId": "Superman",
    "images": [
      "/exercise-media/free-exercise-db/Superman-0.webp",
      "/exercise-media/free-exercise-db/Superman-1.webp"
    ]
  },
  {
    "sourceId": "Supine_Chest_Throw",
    "images": [
      "/exercise-media/free-exercise-db/Supine_Chest_Throw-0.webp",
      "/exercise-media/free-exercise-db/Supine_Chest_Throw-1.webp"
    ]
  },
  {
    "sourceId": "Supine_One-Arm_Overhead_Throw",
    "images": [
      "/exercise-media/free-exercise-db/Supine_One-Arm_Overhead_Throw-0.webp",
      "/exercise-media/free-exercise-db/Supine_One-Arm_Overhead_Throw-1.webp"
    ]
  },
  {
    "sourceId": "Supine_Two-Arm_Overhead_Throw",
    "images": [
      "/exercise-media/free-exercise-db/Supine_Two-Arm_Overhead_Throw-0.webp",
      "/exercise-media/free-exercise-db/Supine_Two-Arm_Overhead_Throw-1.webp"
    ]
  },
  {
    "sourceId": "Suspended_Fallout",
    "images": [
      "/exercise-media/free-exercise-db/Suspended_Fallout-0.webp",
      "/exercise-media/free-exercise-db/Suspended_Fallout-1.webp"
    ]
  },
  {
    "sourceId": "Suspended_Push-Up",
    "images": [
      "/exercise-media/free-exercise-db/Suspended_Push-Up-0.webp",
      "/exercise-media/free-exercise-db/Suspended_Push-Up-1.webp"
    ]
  },
  {
    "sourceId": "Suspended_Reverse_Crunch",
    "images": [
      "/exercise-media/free-exercise-db/Suspended_Reverse_Crunch-0.webp",
      "/exercise-media/free-exercise-db/Suspended_Reverse_Crunch-1.webp"
    ]
  },
  {
    "sourceId": "Suspended_Row",
    "images": [
      "/exercise-media/free-exercise-db/Suspended_Row-0.webp",
      "/exercise-media/free-exercise-db/Suspended_Row-1.webp"
    ]
  },
  {
    "sourceId": "Suspended_Split_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Suspended_Split_Squat-0.webp",
      "/exercise-media/free-exercise-db/Suspended_Split_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Svend_Press",
    "images": [
      "/exercise-media/free-exercise-db/Svend_Press-0.webp",
      "/exercise-media/free-exercise-db/Svend_Press-1.webp"
    ]
  },
  {
    "sourceId": "T-Bar_Row_with_Handle",
    "images": [
      "/exercise-media/free-exercise-db/T-Bar_Row_with_Handle-0.webp",
      "/exercise-media/free-exercise-db/T-Bar_Row_with_Handle-1.webp"
    ]
  },
  {
    "sourceId": "Tate_Press",
    "images": [
      "/exercise-media/free-exercise-db/Tate_Press-0.webp",
      "/exercise-media/free-exercise-db/Tate_Press-1.webp"
    ]
  },
  {
    "sourceId": "The_Straddle",
    "images": [
      "/exercise-media/free-exercise-db/The_Straddle-0.webp",
      "/exercise-media/free-exercise-db/The_Straddle-1.webp"
    ]
  },
  {
    "sourceId": "Thigh_Abductor",
    "images": [
      "/exercise-media/free-exercise-db/Thigh_Abductor-0.webp",
      "/exercise-media/free-exercise-db/Thigh_Abductor-1.webp"
    ]
  },
  {
    "sourceId": "Thigh_Adductor",
    "images": [
      "/exercise-media/free-exercise-db/Thigh_Adductor-0.webp",
      "/exercise-media/free-exercise-db/Thigh_Adductor-1.webp"
    ]
  },
  {
    "sourceId": "Tire_Flip",
    "images": [
      "/exercise-media/free-exercise-db/Tire_Flip-0.webp",
      "/exercise-media/free-exercise-db/Tire_Flip-1.webp"
    ]
  },
  {
    "sourceId": "Toe_Touchers",
    "images": [
      "/exercise-media/free-exercise-db/Toe_Touchers-0.webp",
      "/exercise-media/free-exercise-db/Toe_Touchers-1.webp"
    ]
  },
  {
    "sourceId": "Torso_Rotation",
    "images": [
      "/exercise-media/free-exercise-db/Torso_Rotation-0.webp",
      "/exercise-media/free-exercise-db/Torso_Rotation-1.webp"
    ]
  },
  {
    "sourceId": "Trail_Running_Walking",
    "images": [
      "/exercise-media/free-exercise-db/Trail_Running_Walking-0.webp",
      "/exercise-media/free-exercise-db/Trail_Running_Walking-1.webp"
    ]
  },
  {
    "sourceId": "Trap_Bar_Deadlift",
    "images": [
      "/exercise-media/free-exercise-db/Trap_Bar_Deadlift-0.webp",
      "/exercise-media/free-exercise-db/Trap_Bar_Deadlift-1.webp"
    ]
  },
  {
    "sourceId": "Tricep_Dumbbell_Kickback",
    "images": [
      "/exercise-media/free-exercise-db/Tricep_Dumbbell_Kickback-0.webp",
      "/exercise-media/free-exercise-db/Tricep_Dumbbell_Kickback-1.webp"
    ]
  },
  {
    "sourceId": "Tricep_Side_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Tricep_Side_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Tricep_Side_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Triceps_Overhead_Extension_with_Rope",
    "images": [
      "/exercise-media/free-exercise-db/Triceps_Overhead_Extension_with_Rope-0.webp",
      "/exercise-media/free-exercise-db/Triceps_Overhead_Extension_with_Rope-1.webp"
    ]
  },
  {
    "sourceId": "Triceps_Pushdown",
    "images": [
      "/exercise-media/free-exercise-db/Triceps_Pushdown-0.webp",
      "/exercise-media/free-exercise-db/Triceps_Pushdown-1.webp"
    ]
  },
  {
    "sourceId": "Triceps_Pushdown_-_Rope_Attachment",
    "images": [
      "/exercise-media/free-exercise-db/Triceps_Pushdown_-_Rope_Attachment-0.webp",
      "/exercise-media/free-exercise-db/Triceps_Pushdown_-_Rope_Attachment-1.webp"
    ]
  },
  {
    "sourceId": "Triceps_Pushdown_-_V-Bar_Attachment",
    "images": [
      "/exercise-media/free-exercise-db/Triceps_Pushdown_-_V-Bar_Attachment-0.webp",
      "/exercise-media/free-exercise-db/Triceps_Pushdown_-_V-Bar_Attachment-1.webp"
    ]
  },
  {
    "sourceId": "Triceps_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Triceps_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Triceps_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Tuck_Crunch",
    "images": [
      "/exercise-media/free-exercise-db/Tuck_Crunch-0.webp",
      "/exercise-media/free-exercise-db/Tuck_Crunch-1.webp"
    ]
  },
  {
    "sourceId": "Two-Arm_Dumbbell_Preacher_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Two-Arm_Dumbbell_Preacher_Curl-0.webp",
      "/exercise-media/free-exercise-db/Two-Arm_Dumbbell_Preacher_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Two-Arm_Kettlebell_Clean",
    "images": [
      "/exercise-media/free-exercise-db/Two-Arm_Kettlebell_Clean-0.webp",
      "/exercise-media/free-exercise-db/Two-Arm_Kettlebell_Clean-1.webp"
    ]
  },
  {
    "sourceId": "Two-Arm_Kettlebell_Jerk",
    "images": [
      "/exercise-media/free-exercise-db/Two-Arm_Kettlebell_Jerk-0.webp",
      "/exercise-media/free-exercise-db/Two-Arm_Kettlebell_Jerk-1.webp"
    ]
  },
  {
    "sourceId": "Two-Arm_Kettlebell_Military_Press",
    "images": [
      "/exercise-media/free-exercise-db/Two-Arm_Kettlebell_Military_Press-0.webp",
      "/exercise-media/free-exercise-db/Two-Arm_Kettlebell_Military_Press-1.webp"
    ]
  },
  {
    "sourceId": "Two-Arm_Kettlebell_Row",
    "images": [
      "/exercise-media/free-exercise-db/Two-Arm_Kettlebell_Row-0.webp",
      "/exercise-media/free-exercise-db/Two-Arm_Kettlebell_Row-1.webp"
    ]
  },
  {
    "sourceId": "Underhand_Cable_Pulldowns",
    "images": [
      "/exercise-media/free-exercise-db/Underhand_Cable_Pulldowns-0.webp",
      "/exercise-media/free-exercise-db/Underhand_Cable_Pulldowns-1.webp"
    ]
  },
  {
    "sourceId": "Upper_Back-Leg_Grab",
    "images": [
      "/exercise-media/free-exercise-db/Upper_Back-Leg_Grab-0.webp",
      "/exercise-media/free-exercise-db/Upper_Back-Leg_Grab-1.webp"
    ]
  },
  {
    "sourceId": "Upper_Back_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Upper_Back_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Upper_Back_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Upright_Barbell_Row",
    "images": [
      "/exercise-media/free-exercise-db/Upright_Barbell_Row-0.webp",
      "/exercise-media/free-exercise-db/Upright_Barbell_Row-1.webp"
    ]
  },
  {
    "sourceId": "Upright_Cable_Row",
    "images": [
      "/exercise-media/free-exercise-db/Upright_Cable_Row-0.webp",
      "/exercise-media/free-exercise-db/Upright_Cable_Row-1.webp"
    ]
  },
  {
    "sourceId": "Upright_Row_-_With_Bands",
    "images": [
      "/exercise-media/free-exercise-db/Upright_Row_-_With_Bands-0.webp",
      "/exercise-media/free-exercise-db/Upright_Row_-_With_Bands-1.webp"
    ]
  },
  {
    "sourceId": "Upward_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Upward_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Upward_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "V-Bar_Pulldown",
    "images": [
      "/exercise-media/free-exercise-db/V-Bar_Pulldown-0.webp",
      "/exercise-media/free-exercise-db/V-Bar_Pulldown-1.webp"
    ]
  },
  {
    "sourceId": "V-Bar_Pullup",
    "images": [
      "/exercise-media/free-exercise-db/V-Bar_Pullup-0.webp",
      "/exercise-media/free-exercise-db/V-Bar_Pullup-1.webp"
    ]
  },
  {
    "sourceId": "Vertical_Swing",
    "images": [
      "/exercise-media/free-exercise-db/Vertical_Swing-0.webp",
      "/exercise-media/free-exercise-db/Vertical_Swing-1.webp"
    ]
  },
  {
    "sourceId": "Walking_Treadmill",
    "images": [
      "/exercise-media/free-exercise-db/Walking_Treadmill-0.webp",
      "/exercise-media/free-exercise-db/Walking_Treadmill-1.webp"
    ]
  },
  {
    "sourceId": "Weighted_Ball_Hyperextension",
    "images": [
      "/exercise-media/free-exercise-db/Weighted_Ball_Hyperextension-0.webp",
      "/exercise-media/free-exercise-db/Weighted_Ball_Hyperextension-1.webp"
    ]
  },
  {
    "sourceId": "Weighted_Ball_Side_Bend",
    "images": [
      "/exercise-media/free-exercise-db/Weighted_Ball_Side_Bend-0.webp",
      "/exercise-media/free-exercise-db/Weighted_Ball_Side_Bend-1.webp"
    ]
  },
  {
    "sourceId": "Weighted_Bench_Dip",
    "images": [
      "/exercise-media/free-exercise-db/Weighted_Bench_Dip-0.webp",
      "/exercise-media/free-exercise-db/Weighted_Bench_Dip-1.webp"
    ]
  },
  {
    "sourceId": "Weighted_Crunches",
    "images": [
      "/exercise-media/free-exercise-db/Weighted_Crunches-0.webp",
      "/exercise-media/free-exercise-db/Weighted_Crunches-1.webp"
    ]
  },
  {
    "sourceId": "Weighted_Jump_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Weighted_Jump_Squat-0.webp",
      "/exercise-media/free-exercise-db/Weighted_Jump_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Weighted_Pull_Ups",
    "images": [
      "/exercise-media/free-exercise-db/Weighted_Pull_Ups-0.webp",
      "/exercise-media/free-exercise-db/Weighted_Pull_Ups-1.webp"
    ]
  },
  {
    "sourceId": "Weighted_Sissy_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Weighted_Sissy_Squat-0.webp",
      "/exercise-media/free-exercise-db/Weighted_Sissy_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Weighted_Sit-Ups_-_With_Bands",
    "images": [
      "/exercise-media/free-exercise-db/Weighted_Sit-Ups_-_With_Bands-0.webp",
      "/exercise-media/free-exercise-db/Weighted_Sit-Ups_-_With_Bands-1.webp"
    ]
  },
  {
    "sourceId": "Weighted_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Weighted_Squat-0.webp",
      "/exercise-media/free-exercise-db/Weighted_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Wide-Grip_Barbell_Bench_Press",
    "images": [
      "/exercise-media/free-exercise-db/Wide-Grip_Barbell_Bench_Press-0.webp",
      "/exercise-media/free-exercise-db/Wide-Grip_Barbell_Bench_Press-1.webp"
    ]
  },
  {
    "sourceId": "Wide-Grip_Decline_Barbell_Bench_Press",
    "images": [
      "/exercise-media/free-exercise-db/Wide-Grip_Decline_Barbell_Bench_Press-0.webp",
      "/exercise-media/free-exercise-db/Wide-Grip_Decline_Barbell_Bench_Press-1.webp"
    ]
  },
  {
    "sourceId": "Wide-Grip_Decline_Barbell_Pullover",
    "images": [
      "/exercise-media/free-exercise-db/Wide-Grip_Decline_Barbell_Pullover-0.webp",
      "/exercise-media/free-exercise-db/Wide-Grip_Decline_Barbell_Pullover-1.webp"
    ]
  },
  {
    "sourceId": "Wide-Grip_Lat_Pulldown",
    "images": [
      "/exercise-media/free-exercise-db/Wide-Grip_Lat_Pulldown-0.webp",
      "/exercise-media/free-exercise-db/Wide-Grip_Lat_Pulldown-1.webp"
    ]
  },
  {
    "sourceId": "Wide-Grip_Pulldown_Behind_The_Neck",
    "images": [
      "/exercise-media/free-exercise-db/Wide-Grip_Pulldown_Behind_The_Neck-0.webp",
      "/exercise-media/free-exercise-db/Wide-Grip_Pulldown_Behind_The_Neck-1.webp"
    ]
  },
  {
    "sourceId": "Wide-Grip_Rear_Pull-Up",
    "images": [
      "/exercise-media/free-exercise-db/Wide-Grip_Rear_Pull-Up-0.webp",
      "/exercise-media/free-exercise-db/Wide-Grip_Rear_Pull-Up-1.webp"
    ]
  },
  {
    "sourceId": "Wide-Grip_Standing_Barbell_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Wide-Grip_Standing_Barbell_Curl-0.webp",
      "/exercise-media/free-exercise-db/Wide-Grip_Standing_Barbell_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Wide_Stance_Barbell_Squat",
    "images": [
      "/exercise-media/free-exercise-db/Wide_Stance_Barbell_Squat-0.webp",
      "/exercise-media/free-exercise-db/Wide_Stance_Barbell_Squat-1.webp"
    ]
  },
  {
    "sourceId": "Wide_Stance_Stiff_Legs",
    "images": [
      "/exercise-media/free-exercise-db/Wide_Stance_Stiff_Legs-0.webp",
      "/exercise-media/free-exercise-db/Wide_Stance_Stiff_Legs-1.webp"
    ]
  },
  {
    "sourceId": "Wind_Sprints",
    "images": [
      "/exercise-media/free-exercise-db/Wind_Sprints-0.webp",
      "/exercise-media/free-exercise-db/Wind_Sprints-1.webp"
    ]
  },
  {
    "sourceId": "Windmills",
    "images": [
      "/exercise-media/free-exercise-db/Windmills-0.webp",
      "/exercise-media/free-exercise-db/Windmills-1.webp"
    ]
  },
  {
    "sourceId": "Worlds_Greatest_Stretch",
    "images": [
      "/exercise-media/free-exercise-db/Worlds_Greatest_Stretch-0.webp",
      "/exercise-media/free-exercise-db/Worlds_Greatest_Stretch-1.webp"
    ]
  },
  {
    "sourceId": "Wrist_Circles",
    "images": [
      "/exercise-media/free-exercise-db/Wrist_Circles-0.webp",
      "/exercise-media/free-exercise-db/Wrist_Circles-1.webp"
    ]
  },
  {
    "sourceId": "Wrist_Roller",
    "images": [
      "/exercise-media/free-exercise-db/Wrist_Roller-0.webp",
      "/exercise-media/free-exercise-db/Wrist_Roller-1.webp"
    ]
  },
  {
    "sourceId": "Wrist_Rotations_with_Straight_Bar",
    "images": [
      "/exercise-media/free-exercise-db/Wrist_Rotations_with_Straight_Bar-0.webp",
      "/exercise-media/free-exercise-db/Wrist_Rotations_with_Straight_Bar-1.webp"
    ]
  },
  {
    "sourceId": "Yoke_Walk",
    "images": [
      "/exercise-media/free-exercise-db/Yoke_Walk-0.webp",
      "/exercise-media/free-exercise-db/Yoke_Walk-1.webp"
    ]
  },
  {
    "sourceId": "Zercher_Squats",
    "images": [
      "/exercise-media/free-exercise-db/Zercher_Squats-0.webp",
      "/exercise-media/free-exercise-db/Zercher_Squats-1.webp"
    ]
  },
  {
    "sourceId": "Zottman_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Zottman_Curl-0.webp",
      "/exercise-media/free-exercise-db/Zottman_Curl-1.webp"
    ]
  },
  {
    "sourceId": "Zottman_Preacher_Curl",
    "images": [
      "/exercise-media/free-exercise-db/Zottman_Preacher_Curl-0.webp",
      "/exercise-media/free-exercise-db/Zottman_Preacher_Curl-1.webp"
    ]
  }
]'::jsonb)
), filled as (
    insert into exercise_media (id,exercise_id,position,path,caption,source_name,source_url,author,license,license_url,changes)
    select md5(source.exercise_id::text || ':free-exercise-db:media:' || (image.position-1)::text)::uuid,
        source.exercise_id,(image.position-1)::integer,image.path,
        '动作示范 ' || image.position::text,'free-exercise-db / ' || source.source_id,
        'https://raw.githubusercontent.com/yuhonas/free-exercise-db/f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5/exercises/' || source.source_id || '/' || (image.position-1)::text || '.jpg',
        'free-exercise-db contributors / wrkout','Unlicense','https://unlicense.org/',
        '等比缩放至最长边 640px，转换为 WebP；未裁切或修改动作姿势'
    from incoming join exercise_source source on source.source='free-exercise-db'
        and source.source_id=incoming.source_id and source.revision='f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5'
    join exercise exercise on exercise.id=source.exercise_id and exercise.origin=0 and exercise.owner_id is null
    cross join lateral jsonb_array_elements_text(incoming.images) with ordinality as image(path,position)
    where not exists (select 1 from exercise_media existing where existing.exercise_id=source.exercise_id)
    order by source.exercise_id,image.position
    on conflict do nothing
    returning exercise_id
)
select count(*) as exercise_images_filled,count(distinct exercise_id) as exercises_with_images_filled from filled;
