package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.LocalDate;
import java.util.UUID;

@TableName("ai_research_daily_usage")
public class AiResearchUsage {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public LocalDate usageDate;
    public Long attempts;
}
