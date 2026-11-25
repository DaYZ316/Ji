package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.LocalDate;
import java.util.UUID;

@TableName("ai_daily_usage")
public class AiDailyUsage {
    @TableId(type = IdType.INPUT)
    public UUID userId;
    public LocalDate usageDate;
    public Integer source;
    public Long attempts;
    public Long successes;
    public Long failures;
    public Long inputTokens;
    public Long outputTokens;
    public Long points;
    public Long fastAttempts;
}
