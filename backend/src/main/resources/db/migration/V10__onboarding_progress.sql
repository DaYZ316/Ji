ALTER TABLE app_user ADD COLUMN onboarding_step text NOT NULL DEFAULT 'COMPLETED'
    CHECK (onboarding_step IN ('IDENTITY', 'BODY', 'COMPLETED'));
ALTER TABLE app_user ALTER COLUMN onboarding_step SET DEFAULT 'IDENTITY';
