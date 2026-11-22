set local lock_timeout = '5s';
set local statement_timeout = '30s';

create table nutrition_profile (
    user_id uuid primary key references app_user(id) on delete restrict,
    goal smallint not null default 1,
    target_calories_kcal integer not null,
    target_protein_g numeric(7,1) not null,
    target_carbs_g numeric(7,1) not null,
    target_fat_g numeric(7,1) not null,
    training_day_bonus_enabled boolean not null default true,
    version bigint not null default 1,
    created_at timestamptz not null,
    updated_at timestamptz not null,
    constraint nutrition_profile_goal_check check (goal between 0 and 2),
    constraint nutrition_profile_calories_check check (target_calories_kcal between 800 and 10000),
    constraint nutrition_profile_protein_check check (target_protein_g >= 0 and target_protein_g <= 1000),
    constraint nutrition_profile_carbs_check check (target_carbs_g >= 0 and target_carbs_g <= 2000),
    constraint nutrition_profile_fat_check check (target_fat_g >= 0 and target_fat_g <= 1000),
    constraint nutrition_profile_version_check check (version >= 1)
);

create table personal_meal_template (
    id uuid primary key,
    user_id uuid not null references app_user(id) on delete restrict,
    name text not null,
    default_meal_type smallint not null default 1,
    oil_level smallint not null default 1,
    calories_kcal numeric(8,1) not null default 0,
    protein_g numeric(7,1) not null default 0,
    carbs_g numeric(7,1) not null default 0,
    fat_g numeric(7,1) not null default 0,
    use_count integer not null default 0,
    last_used_at timestamptz,
    version bigint not null default 1,
    created_at timestamptz not null,
    updated_at timestamptz not null,
    constraint personal_meal_template_name_check check (char_length(btrim(name)) between 1 and 100),
    constraint personal_meal_template_meal_type_check check (default_meal_type between 0 and 4),
    constraint personal_meal_template_oil_check check (oil_level between 0 and 2),
    constraint personal_meal_template_nutrients_check check (
        calories_kcal >= 0 and calories_kcal <= 20000
        and protein_g >= 0 and protein_g <= 2000
        and carbs_g >= 0 and carbs_g <= 2000
        and fat_g >= 0 and fat_g <= 2000),
    constraint personal_meal_template_use_count_check check (use_count >= 0),
    constraint personal_meal_template_version_check check (version >= 1)
);
create index personal_meal_template_user_idx
    on personal_meal_template (user_id, last_used_at desc nulls last, updated_at desc, id);

create table personal_meal_template_item (
    id uuid primary key,
    template_id uuid not null references personal_meal_template(id) on delete cascade,
    position smallint not null,
    name text not null,
    estimated_grams numeric(7,1) not null default 0,
    portion_label text,
    calories_kcal numeric(8,1) not null default 0,
    protein_g numeric(7,1) not null default 0,
    carbs_g numeric(7,1) not null default 0,
    fat_g numeric(7,1) not null default 0,
    base_calories_kcal numeric(8,1) not null default 0,
    base_fat_g numeric(7,1) not null default 0,
    constraint personal_meal_template_item_position_check check (position between 0 and 29),
    constraint personal_meal_template_item_name_check check (char_length(btrim(name)) between 1 and 100),
    constraint personal_meal_template_item_grams_check check (estimated_grams >= 0 and estimated_grams <= 5000),
    constraint personal_meal_template_item_portion_check check (portion_label is null or char_length(portion_label) <= 40),
    constraint personal_meal_template_item_nutrients_check check (
        calories_kcal >= 0 and calories_kcal <= 20000
        and protein_g >= 0 and protein_g <= 2000
        and carbs_g >= 0 and carbs_g <= 2000
        and fat_g >= 0 and fat_g <= 2000),
    constraint personal_meal_template_item_base_check check (
        base_calories_kcal >= 0 and base_calories_kcal <= 20000 and base_fat_g >= 0 and base_fat_g <= 2000),
    constraint personal_meal_template_item_position_unique unique (template_id, position)
);

create table meal_entry (
    id uuid primary key,
    user_id uuid not null references app_user(id) on delete restrict,
    meal_date date not null,
    meal_type smallint not null,
    title text not null,
    oil_level smallint not null default 1,
    source smallint not null default 0,
    confidence smallint,
    raw_input_snapshot text,
    workout_id uuid references workout(id) on delete set null,
    template_id uuid references personal_meal_template(id) on delete set null,
    calories_kcal numeric(8,1) not null default 0,
    protein_g numeric(7,1) not null default 0,
    carbs_g numeric(7,1) not null default 0,
    fat_g numeric(7,1) not null default 0,
    notes text not null default '',
    version bigint not null default 1,
    eaten_at timestamptz not null,
    created_at timestamptz not null,
    updated_at timestamptz not null,
    constraint meal_entry_meal_type_check check (meal_type between 0 and 4),
    constraint meal_entry_oil_check check (oil_level between 0 and 2),
    constraint meal_entry_source_check check (source between 0 and 4),
    constraint meal_entry_confidence_check check (confidence is null or confidence between 0 and 2),
    constraint meal_entry_title_check check (char_length(btrim(title)) between 1 and 100),
    constraint meal_entry_raw_input_check check (raw_input_snapshot is null or char_length(raw_input_snapshot) <= 2000),
    constraint meal_entry_notes_check check (char_length(notes) <= 500),
    constraint meal_entry_nutrients_check check (
        calories_kcal >= 0 and calories_kcal <= 20000
        and protein_g >= 0 and protein_g <= 2000
        and carbs_g >= 0 and carbs_g <= 2000
        and fat_g >= 0 and fat_g <= 2000),
    constraint meal_entry_version_check check (version >= 1)
);
create index meal_entry_user_date_idx on meal_entry (user_id, meal_date, eaten_at, id);
create index meal_entry_workout_idx on meal_entry (workout_id) where workout_id is not null;
create index meal_entry_template_idx on meal_entry (template_id) where template_id is not null;

create table meal_entry_item (
    id uuid primary key,
    meal_entry_id uuid not null references meal_entry(id) on delete cascade,
    position smallint not null,
    name text not null,
    estimated_grams numeric(7,1) not null default 0,
    portion_label text,
    calories_kcal numeric(8,1) not null default 0,
    protein_g numeric(7,1) not null default 0,
    carbs_g numeric(7,1) not null default 0,
    fat_g numeric(7,1) not null default 0,
    base_calories_kcal numeric(8,1) not null default 0,
    base_fat_g numeric(7,1) not null default 0,
    constraint meal_entry_item_position_check check (position between 0 and 29),
    constraint meal_entry_item_name_check check (char_length(btrim(name)) between 1 and 100),
    constraint meal_entry_item_grams_check check (estimated_grams >= 0 and estimated_grams <= 5000),
    constraint meal_entry_item_portion_check check (portion_label is null or char_length(portion_label) <= 40),
    constraint meal_entry_item_nutrients_check check (
        calories_kcal >= 0 and calories_kcal <= 20000
        and protein_g >= 0 and protein_g <= 2000
        and carbs_g >= 0 and carbs_g <= 2000
        and fat_g >= 0 and fat_g <= 2000),
    constraint meal_entry_item_base_check check (
        base_calories_kcal >= 0 and base_calories_kcal <= 20000 and base_fat_g >= 0 and base_fat_g <= 2000),
    constraint meal_entry_item_position_unique unique (meal_entry_id, position)
);

create table nutrition_operation (
    id uuid primary key, user_id uuid not null references app_user(id) on delete restrict,
    resource_id uuid not null, kind text not null, request_hash text not null,
    occurred_at timestamptz not null, received_at timestamptz not null,
    constraint nutrition_operation_kind_check check (char_length(btrim(kind)) between 1 and 80),
    constraint nutrition_operation_hash_check check (length(request_hash)=64)
);
create index nutrition_operation_user_idx on nutrition_operation(user_id);
