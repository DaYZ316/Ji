package io.github.dayz316.ji.ai.internal.entity;
import com.baomidou.mybatisplus.annotation.*;
import java.util.UUID;
import java.time.*;
@TableName("ai_selection")
public class AiSelection {
    @TableId(type = IdType.INPUT)
    public UUID userId;
    public Integer source;
    public UUID connectionId;
}
