package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.LocalDate;

@TableName("ai_daily_budget")
public class AiDailyBudget {
    @TableId(type = IdType.INPUT)
    public LocalDate usageDate;
    public Long attempts;
}
