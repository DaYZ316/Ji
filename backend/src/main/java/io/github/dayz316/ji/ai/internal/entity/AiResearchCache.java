package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;

@TableName("ai_research_cache")
public class AiResearchCache {
    @TableId(type = IdType.INPUT)
    public String urlHash;
    public String url;
    public String snapshot;
    public String contentHash;
    public Instant retrievedAt;
    public Instant expiresAt;
}
