-- V11 上只读巡检；同一会话先设置 search_path，所有计数须为 0。
BEGIN
TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '30s';
SELECT 'app_user.role' AS field, count(*) AS invalid_count
FROM app_user
WHERE role IS NOT NULL
  AND role NOT IN ('USER', 'ADMIN')
UNION ALL
SELECT 'app_user.status' AS field, count(*) AS invalid_count
FROM app_user
WHERE status IS NOT NULL
  AND status NOT IN ('ACTIVE', 'DISABLED')
UNION ALL
SELECT 'app_user.onboarding_step' AS field, count(*) AS invalid_count
FROM app_user
WHERE onboarding_step IS NOT NULL
  AND onboarding_step NOT IN ('IDENTITY', 'BODY', 'COMPLETED')
UNION ALL
SELECT 'user_profile.gender' AS field, count(*) AS invalid_count
FROM user_profile
WHERE gender IS NOT NULL
  AND gender NOT IN ('MALE', 'FEMALE', 'OTHER')
UNION ALL
SELECT 'user_status_change.previous_status' AS field, count(*) AS invalid_count
FROM user_status_change
WHERE previous_status IS NOT NULL
  AND previous_status NOT IN ('ACTIVE', 'DISABLED')
UNION ALL
SELECT 'user_status_change.status' AS field, count(*) AS invalid_count
FROM user_status_change
WHERE status IS NOT NULL
  AND status NOT IN ('ACTIVE', 'DISABLED')
UNION ALL
SELECT 'oauth_flow.purpose' AS field, count(*) AS invalid_count
FROM oauth_flow
WHERE purpose IS NOT NULL
  AND purpose NOT IN ('LOGIN', 'BIND', 'PASSWORD_SETUP')
UNION ALL
SELECT 'oauth_flow.stage' AS field, count(*) AS invalid_count
FROM oauth_flow
WHERE stage IS NOT NULL
  AND stage NOT IN ('AUTHORIZING', 'EXCHANGING', 'PENDING')
UNION ALL
SELECT 'membership_subscription.tier' AS field, count(*) AS invalid_count
FROM membership_subscription
WHERE tier IS NOT NULL
  AND tier NOT IN ('MEMBER', 'PREMIUM')
UNION ALL
SELECT 'exercise.origin' AS field, count(*) AS invalid_count
FROM exercise
WHERE origin IS NOT NULL
  AND origin NOT IN ('SYSTEM', 'CUSTOM')
UNION ALL
SELECT 'exercise.status' AS field, count(*) AS invalid_count
FROM exercise
WHERE status IS NOT NULL
  AND status NOT IN ('DRAFT', 'ACTIVE', 'ARCHIVED')
UNION ALL
SELECT 'exercise.category' AS field, count(*) AS invalid_count
FROM exercise
WHERE category IS NOT NULL
  AND category NOT IN ('STRENGTH', 'CARDIO', 'WARMUP', 'MOBILITY', 'STRETCHING')
UNION ALL
SELECT 'exercise.record_type' AS field, count(*) AS invalid_count
FROM exercise
WHERE record_type IS NOT NULL
  AND record_type NOT IN
      ('WEIGHT_REPS', 'BODYWEIGHT_REPS', 'ASSISTED_REPS', 'DURATION', 'WEIGHT_DURATION', 'DISTANCE_DURATION')
UNION ALL
SELECT 'exercise_muscle.muscle' AS field, count(*) AS invalid_count
FROM exercise_muscle
WHERE muscle IS NOT NULL
  AND muscle NOT IN
      ('CHEST', 'BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS', 'FOREARMS', 'GLUTES', 'QUADRICEPS', 'HAMSTRINGS', 'CALVES',
       'CORE', 'ADDUCTORS', 'ABDUCTORS', 'FULL_BODY')
UNION ALL
SELECT 'exercise_equipment.equipment' AS field, count(*) AS invalid_count
FROM exercise_equipment
WHERE equipment IS NOT NULL
  AND equipment NOT IN
      ('BARBELL', 'DUMBBELL', 'CABLE', 'SMITH', 'MACHINE', 'BODYWEIGHT', 'KETTLEBELL', 'BAND', 'BENCH', 'PULL_UP_BAR',
       'PARALLETTES', 'RINGS', 'SUSPENSION', 'MEDICINE_BALL', 'STABILITY_BALL', 'AB_WHEEL', 'FOAM_ROLLER', 'BOX',
       'CARDIO_MACHINE', 'ROPE', 'LANDMINE', 'TRAP_BAR', 'PLATE')
ORDER BY field;
COMMIT;
