package io.github.dayz316.ji.identity.internal.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import io.github.dayz316.ji.identity.internal.entity.OAuthIdentity;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface OAuthIdentityMapper extends BaseMapper<OAuthIdentity> {
}
