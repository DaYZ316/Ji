package io.github.dayz316.ji.ai.internal.entity;
import com.baomidou.mybatisplus.annotation.*;
import java.util.UUID;
import java.time.*;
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
}
