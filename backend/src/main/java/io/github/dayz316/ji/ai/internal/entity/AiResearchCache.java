package io.github.dayz316.ji.ai.internal.entity;
import com.baomidou.mybatisplus.annotation.*;
import java.time.Instant;
@TableName("ai_research_cache")
public class AiResearchCache {
    @TableId(type=IdType.INPUT) public String urlHash;
    public String url;
    public String snapshot;
    public String contentHash;
    public Instant retrievedAt;
    public Instant expiresAt;
}
