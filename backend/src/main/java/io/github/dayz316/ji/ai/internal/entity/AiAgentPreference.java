package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.util.UUID;

@TableName("ai_agent_preference")
public class AiAgentPreference {
    @TableId(type = IdType.INPUT)
    public UUID userId;
    public Integer trustLevel;
    public Long version;
    public Boolean expandReasoning;
    public Boolean expandTools;
    public Boolean autoCollapse;
    public String disabledTools;
}
