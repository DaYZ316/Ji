create table exercise (
    id uuid primary key,
    name text not null check (length(trim(name)) between 1 and 100),
    english_name text not null default '',
    normalized_name text not null,
    normalized_english_name text not null default '',
    origin text not null check (origin in ('SYSTEM', 'CUSTOM')),
    owner_id uuid references app_user(id),
    status text not null check (status in ('DRAFT', 'ACTIVE', 'ARCHIVED')),
    category text not null check (category in ('STRENGTH', 'CARDIO', 'WARMUP', 'MOBILITY', 'STRETCHING')),
    record_type text not null check (record_type in ('WEIGHT_REPS', 'BODYWEIGHT_REPS', 'ASSISTED_REPS', 'DURATION', 'WEIGHT_DURATION', 'DISTANCE_DURATION')),
    instructions text not null default '',
    tips text not null default '',
    mistakes text not null default '',
    source_name text not null default '',
    source_url text not null default '',
    author text not null default '',
    license text not null default '',
    license_url text not null default '',
    changes text not null default '',
    created_at timestamptz not null,
    updated_at timestamptz not null,
    check ((origin = 'SYSTEM' and owner_id is null) or (origin = 'CUSTOM' and owner_id is not null and status <> 'DRAFT'))
);
create index exercise_owner_status_idx on exercise(owner_id, status);
create index exercise_public_idx on exercise(status, normalized_name, id) where origin = 'SYSTEM';

create table exercise_alias (
    id uuid primary key,
    exercise_id uuid not null references exercise(id) on delete cascade,
    name text not null,
    normalized_name text not null,
    unique(exercise_id, normalized_name)
);
create table exercise_muscle (
    id uuid primary key,
    exercise_id uuid not null references exercise(id) on delete cascade,
    muscle text not null check (muscle in ('CHEST','BACK','SHOULDERS','BICEPS','TRICEPS','FOREARMS','GLUTES','QUADRICEPS','HAMSTRINGS','CALVES','CORE','ADDUCTORS','ABDUCTORS','FULL_BODY')),
    is_primary boolean not null,
    unique(exercise_id, muscle)
);
create index exercise_muscle_filter_idx on exercise_muscle(muscle, exercise_id);
create table exercise_equipment (
    id uuid primary key,
    exercise_id uuid not null references exercise(id) on delete cascade,
    equipment text not null check (equipment in ('BARBELL','DUMBBELL','CABLE','SMITH','MACHINE','BODYWEIGHT','KETTLEBELL','BAND','BENCH','PULL_UP_BAR','PARALLETTES','RINGS','SUSPENSION','MEDICINE_BALL','STABILITY_BALL','AB_WHEEL','FOAM_ROLLER','BOX','CARDIO_MACHINE','ROPE','LANDMINE','TRAP_BAR','PLATE')),
    unique(exercise_id, equipment)
);
create index exercise_equipment_filter_idx on exercise_equipment(equipment, exercise_id);
create table exercise_media (
    id uuid primary key,
    exercise_id uuid not null references exercise(id) on delete cascade,
    position integer not null check (position >= 0),
    path text not null check (path like '/exercise-media/%'),
    caption text not null,
    source_name text not null,
    source_url text not null,
    author text not null,
    license text not null,
    license_url text not null,
    changes text not null default '',
    unique(exercise_id, position)
);
create table exercise_favorite (
    id uuid primary key,
    user_id uuid not null references app_user(id),
    exercise_id uuid not null references exercise(id) on delete cascade,
    created_at timestamptz not null,
    unique(user_id, exercise_id)
);
create index exercise_favorite_exercise_idx on exercise_favorite(exercise_id);
