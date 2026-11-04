package io.github.dayz316.ji.ai.internal.config;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import io.github.dayz316.ji.ai.internal.entity.AiPlanOperation;
import io.github.dayz316.ji.ai.internal.mapper.AiPlanOperationMapper;
import io.github.dayz316.ji.ai.internal.service.TaskRunner;
import org.springframework.context.annotation.*;
import org.springframework.scheduling.annotation.*;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import java.util.concurrent.*;

@Configuration
@EnableScheduling
@Profile("!identity-cli & !membership-cli")
@ConditionalOnProperty(name="app.ai.tasks.enabled",havingValue="true",matchIfMissing=true)
public class AiTaskExecution implements AutoCloseable {
    private final AiPlanOperationMapper operations;
    private final TaskRunner runner;
    private final ExecutorService executor=Executors.newVirtualThreadPerTaskExecutor();
    private final Semaphore slots=new Semaphore(4);
    public AiTaskExecution(AiPlanOperationMapper operations,TaskRunner runner) { this.operations=operations; this.runner=runner; }
    @Scheduled(initialDelay=1000,fixedDelay=1000)
    public void dispatch() {
        runner.recover();
        for(var op:operations.selectList(new QueryWrapper<AiPlanOperation>().eq("status",0).eq("stage","QUEUED").orderByAsc("created_at","id").last("LIMIT 4"))) {
            if(!slots.tryAcquire()) break;
            if(operations.update(null,new UpdateWrapper<AiPlanOperation>().eq("id",op.id).eq("status",0).eq("stage","QUEUED").set("stage","ASSESS"))!=1) { slots.release(); continue; }
            executor.submit(()->{ try { runner.run(op.userId,op.sessionId,op.id,op.message); } finally { slots.release(); } });
        }
    }
    @Override public void close() { executor.shutdownNow(); }
}
