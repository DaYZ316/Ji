package io.github.dayz316.ji.ai.internal.entity;
import com.baomidou.mybatisplus.annotation.*;
import java.util.UUID;
@TableName("ai_agent_preference")
public class AiAgentPreference {
    @TableId(type=IdType.INPUT) public UUID userId;
    public Integer trustLevel;
    public Long version;
    public Boolean expandReasoning;
    public Boolean expandTools;
    public Boolean autoCollapse;
}
