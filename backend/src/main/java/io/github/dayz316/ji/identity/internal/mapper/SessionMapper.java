package io.github.dayz316.ji.identity.internal.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import io.github.dayz316.ji.identity.internal.entity.LoginSession;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface SessionMapper extends BaseMapper<LoginSession> {
}
