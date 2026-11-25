package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.util.UUID;

@TableName("ai_selection")
public class AiSelection {
    @TableId(type = IdType.INPUT)
    public UUID userId;
    public Integer source;
    public UUID connectionId;
    public Integer fastSource;
    public UUID fastConnectionId;
}
