ALTER TABLE ai_agent_preference
    ADD COLUMN disabled_tools TEXT NOT NULL DEFAULT '[]';
