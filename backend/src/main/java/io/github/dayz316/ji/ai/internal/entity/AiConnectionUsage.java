package io.github.dayz316.ji.ai.internal.entity;
import com.baomidou.mybatisplus.annotation.*;
import java.util.UUID;
import java.time.*;
@TableName("ai_connection_usage")
public class AiConnectionUsage {
    @TableId(type = IdType.INPUT)
    public UUID userId;
    public LocalDate usageDate;
    public Integer source;
    public String connectionKey;
    public UUID connectionId;
    public String connectionName;
    public String provider;
    public String model;
    public Integer requestKind;
    public Long attempts;
    public Long successes;
    public Long failures;
    public Long inputTokens;
    public Long outputTokens;
    public Long unknownTokens;
    public Boolean deleted;
}
