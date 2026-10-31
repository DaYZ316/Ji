package io.github.dayz316.ji.ai.internal.entity;
import com.baomidou.mybatisplus.annotation.*;
import java.util.UUID;
import java.time.*;
@TableName("ai_daily_budget")
public class AiDailyBudget {
    @TableId(type = IdType.INPUT)
    public LocalDate usageDate;
    public Long attempts;
}
