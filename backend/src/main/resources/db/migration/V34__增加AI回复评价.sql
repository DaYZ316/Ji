set local lock_timeout = '5s';
set local statement_timeout = '30s';

alter table ai_task_entry
    ADD COLUMN feedback smallint NOT NULL DEFAULT 0,
    ADD CONSTRAINT ai_task_entry_feedback_valid CHECK (
        feedback IN (0, 1, 2) AND (kind = 'ASSISTANT' OR feedback = 0)
    );
