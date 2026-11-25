package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.util.UUID;

@TableName("ai_official_selection")
public class AiOfficialSelection {
    @TableId(type = IdType.INPUT)
    public Integer id;
    public Boolean configured;
    public UUID channelId;
    public UUID fastChannelId;
}
