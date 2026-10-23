package io.github.dayz316.ji.identity.internal.mapper;

import io.github.dayz316.ji.identity.internal.entity.UserAccount;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface UserMapper extends BaseMapper<UserAccount> {}
