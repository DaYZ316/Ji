package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.ai.internal.service.*;
import io.github.dayz316.ji.identity.internal.service.IdentityService;
import io.github.dayz316.ji.identity.internal.service.UserProfileService;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import io.github.dayz316.ji.training.api.*;
import io.github.dayz316.ji.training.internal.service.ExerciseService;
import io.github.dayz316.ji.training.internal.service.TrainingService;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import javax.sql.DataSource;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import static io.github.dayz316.ji.ai.internal.service.TaskModels.*;
import static io.github.dayz316.ji.ai.internal.service.PlanningModels.*;
import static io.github.dayz316.ji.training.api.TrainingModels.*;
import static io.github.dayz316.ji.training.api.ExerciseModels.*;
import static io.github.dayz316.ji.training.api.TrainingAdjustments.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;

@ActiveProfiles("dev")
@TestPropertySource(properties={
    "AI_ENCRYPTION_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
    "AI_BUILTIN_ENABLED=true","AI_BUILTIN_BASE_URL=https://example.com/v1",
    "AI_BUILTIN_API_KEY=planning-test-secret","AI_BUILTIN_MODEL=planning-model",
    "AI_LIMIT_FREE_BUILTIN=20"
})
class JioTaskTests extends InfrastructureTestSupport {
    @Autowired TaskService tasks;
    @Autowired TaskRunner runner;
    @Autowired AiMemoryService memories;
    @Autowired PlanningService planning;
    @Autowired IdentityService identity;
    @Autowired UserProfileService profiles;
    @Autowired ExerciseService exercises;
    @Autowired TrainingService training;
    @Autowired DataSource dataSource;
    @Autowired jakarta.validation.Validator validator;
    @MockitoBean AiUpstream upstream;

    private static final String REQUEST="以后主要目标改成增肌，请记住。训练经验是初学者，30分钟，在家自重，没有动作限制。长期偏好先练俯卧撑。";
    @BeforeEach void prepare() { reset(upstream); }
    private UUID user() { return identity.createAccount("jio_"+UUID.randomUUID().toString().replace("-","").substring(0,12),"jio-test-password-123").id; }
    private Task create(UUID user) { return tasks.create(user,new Create(UUID.randomUUID(),0,TaskType.TRAINING_PLAN,null,null,null)); }
    private Detail exercise(UUID user) {
        return exercises.save(user,null,new Input("小迹自重动作",null,List.of(),List.of(Muscle.CHEST),List.of(),List.of(Equipment.BODYWEIGHT),
            Category.STRENGTH,RecordType.BODYWEIGHT_REPS,"自重教学","","",null));
    }
    private Assessment assessment() {
        return new Assessment(Map.of("goal",new Fact("增肌","主要目标改成增肌"),"experience",new Fact("初学者","训练经验是初学者"),
            "time",new Fact("30分钟","30分钟"),"equipment",new Fact("家里","在家自重"),"limitations",new Fact("无","没有动作限制")),
            List.of(),List.of(Muscle.CHEST),List.of(Equipment.BODYWEIGHT),List.of());
    }
    private TrainingPlanning.Draft draft(UUID exercise,int sets) {
        return new TrainingPlanning.Draft("居家训练","",List.of(new PlanItemInput(exercise,RecordType.BODYWEIGHT_REPS,60,"",
            java.util.stream.IntStream.range(0,sets).mapToObj(i->new Target(new Values(8,null,null,null),60)).toList())));
    }
    private AiUpstream.Completion completion(Object value) { return new AiUpstream.Completion(jsonMapper.writeValueAsString(value),10L,5L); }
    private Task generate(UUID user,Task task,UUID exercise,List<MemoryProposal> proposed) {
        when(upstream.complete(anyString(),anyString(),anyString(),anyList(),anyLong())).thenReturn(completion(assessment()),completion(new Proposal(List.of(),draft(exercise,3),"根据本次条件编排",proposed)));
        var input=new TurnInput(UUID.randomUUID(),task.version(),REQUEST);
        var queued=tasks.submit(user,task.id(),input);
        assertTrue(queued.processing());
        runner.run(user,task.id(),input.operationId(),input.message());
        return tasks.get(user,task.id());
    }
    private TrainingModels.Session workout(UUID user,UUID exercise) {
        var d=draft(exercise,3);
        var plan=training.createPlan(user,new PlanInput(UUID.randomUUID(),Instant.now(),0,d.name(),d.notes(),d.exercises()));
        return training.start(user,new StartInput(UUID.randomUUID(),Instant.now(),plan.id(),plan.version()));
    }
    private Adjustment adjustment(TrainingModels.Session w) {
        return new Adjustment(w.version(),w.exercises().stream().map(e->new AdjustedItem(e.id(),e.exerciseId(),e.recordType(),e.restSeconds(),e.notes(),
            e.sets().stream().limit(2).map(s->new AdjustedSet(s.id(),new Target(s.status()==SetStatus.PENDING?new Values(6,null,null,null):s.target(),s.status()==SetStatus.PENDING?45:s.restSeconds()))).toList())).toList());
    }

    @Test void multipleTasksAreIndependentAndHistoryIsOwnerScopedAndKeptLongTerm() throws Exception {
        UUID owner=user(),other=user(); var a=create(owner); var b=create(owner);
        assertNotEquals(a.id(),b.id()); assertEquals(2,tasks.list(owner,"OPEN",0).totalElements());
        assertEquals(404,assertThrows(ApiProblem.class,()->tasks.get(other,a.id())).status);
        assertThrows(ApiProblem.class,()->tasks.entries(other,a.id(),0));
        try(var c=dataSource.getConnection();var update=c.prepareStatement("update ai_task set updated_at=? where id=?")) {
            update.setObject(1,java.sql.Timestamp.from(Instant.now().minus(Duration.ofDays(120)))); update.setObject(2,a.id()); update.executeUpdate();
        }
        planning.cleanup(); assertEquals(a.id(),tasks.get(owner,a.id()).id());
        verifyNoInteractions(upstream);
    }

    @Test void asyncTurnIsNotReplayedAndManualDraftIsVersionedBeforeTheNextTurn() {
        UUID owner=user(); var e=exercise(owner); var ready=generate(owner,create(owner),e.id(),List.of());
        assertTrue(ready.canApply()); assertEquals(1,tasks.artifacts(owner,ready.id(),0).totalElements());
        var manual=draft(e.id(),2);
        var edit=new DraftUpdate(UUID.randomUUID(),ready.version(),manual,null);
        var changed=tasks.draft(owner,ready.id(),edit);
        assertEquals(changed.version(),tasks.draft(owner,ready.id(),edit).version());
        assertEquals(2,tasks.artifacts(owner,ready.id(),0).totalElements());
        when(upstream.complete(anyString(),anyString(),anyString(),anyList(),anyLong())).thenReturn(completion(assessment()),completion(new Proposal(List.of(),manual,"保留手动组数")));
        var next=new TurnInput(UUID.randomUUID(),changed.version(),"保持我刚才手动修改的两组安排");
        tasks.submit(owner,ready.id(),next); runner.run(owner,ready.id(),next.operationId(),next.message());
        var done=tasks.get(owner,ready.id());
        assertEquals(done.version(),tasks.submit(owner,ready.id(),next).version());
        verify(upstream,times(4)).complete(anyString(),anyString(),anyString(),anyList(),anyLong());
        assertTrue(tasks.entries(owner,ready.id(),0).items().stream().anyMatch(entry->entry.kind().equals("EDIT")));
        var apply=new Apply(UUID.randomUUID(),done.version(),done.artifactRevisionId());
        var saved=tasks.apply(owner,done.id(),apply);
        assertEquals(saved.savedPlanId(),tasks.apply(owner,done.id(),apply).savedPlanId());
        assertEquals(1,training.plans(owner).size());
        tasks.delete(owner,done.id(),new TaskModels.Delete(UUID.randomUUID(),saved.version(),false));
        assertNotNull(training.plan(owner,saved.savedPlanId()));
    }

    @Test void memoryRequiresConfirmationAndCanonicalProfileIsUpdatedWithoutDuplicatingIt() {
        UUID owner=user(); var e=exercise(owner);
        var ready=generate(owner,create(owner),e.id(),List.of(
            new MemoryProposal("goal","trainingGoal","增肌","以后主要目标改成增肌，请记住"),
            new MemoryProposal("order","preference","先练俯卧撑","长期偏好先练俯卧撑")));
        assertTrue(memories.list(owner).isEmpty()); assertNull(profiles.trainingProfile(owner).trainingGoal());
        var entry=tasks.entries(owner,ready.id(),0).items().stream().filter(v->"ASSISTANT".equals(v.kind())).findFirst().orElseThrow();
        var confirmed=tasks.memoryDecision(owner,ready.id(),new MemoryDecision(UUID.randomUUID(),ready.version(),entry.id(),"goal",true));
        assertEquals("增肌",profiles.trainingProfile(owner).trainingGoal()); assertTrue(memories.list(owner).isEmpty());
        confirmed=tasks.memoryDecision(owner,ready.id(),new MemoryDecision(UUID.randomUUID(),confirmed.version(),entry.id(),"order",true));
        assertEquals("先练俯卧撑",memories.list(owner).getFirst().content()); assertTrue(memories.list(user()).isEmpty());
        tasks.delete(owner,ready.id(),new TaskModels.Delete(UUID.randomUUID(),confirmed.version(),false));
        assertNull(memories.list(owner).getFirst().sourceTaskId());
        var memory=memories.list(owner).getFirst(); memories.delete(owner,memory.id(),new PlanningModels.Mutation(UUID.randomUUID(),memory.version()));
        assertTrue(memories.list(owner).isEmpty());
    }

    @Test void conflictingProfileUpdateAndRejectedMemoryDoNotOverwriteUserData() {
        UUID owner=user(); var e=exercise(owner); var ready=generate(owner,create(owner),e.id(),List.of(new MemoryProposal("goal","trainingGoal","增肌","以后主要目标改成增肌，请记住")));
        var entry=tasks.entries(owner,ready.id(),0).items().stream().filter(v->"ASSISTANT".equals(v.kind())).findFirst().orElseThrow();
        profiles.patch(owner,Map.of("trainingGoal","耐力"),validator,jsonMapper);
        assertEquals(409,assertThrows(ApiProblem.class,()->tasks.memoryDecision(owner,ready.id(),new MemoryDecision(UUID.randomUUID(),ready.version(),entry.id(),"goal",true))).status);
        tasks.memoryDecision(owner,ready.id(),new MemoryDecision(UUID.randomUUID(),ready.version(),entry.id(),"goal",false));
        assertEquals("耐力",profiles.trainingProfile(owner).trainingGoal()); assertTrue(memories.list(owner).isEmpty());
    }

    @Test void workoutAdjustmentPreservesCompletedSetsAndTemplateAndAppliesOnce() {
        UUID owner=user(); var e=exercise(owner); var w=workout(owner,e.id());
        UUID first=w.exercises().getFirst().sets().getFirst().id();
        w=training.command(owner,w.id(),new Command(UUID.randomUUID(),Instant.now(),w.version(),Action.START_SET,first,null,null,null,null,null));
        w=training.command(owner,w.id(),new Command(UUID.randomUUID(),Instant.now(),w.version(),Action.COMPLETE_SET,first,null,new Values(7,null,null,null),null,null,null));
        var proposal=adjustment(w);
        var preview=training.previewAdjustment(owner,w.id(),proposal);
        assertEquals(3,preview.before().exercises().getFirst().sets().size()); assertEquals(2,preview.after().exercises().getFirst().sets().size());
        UUID operation=UUID.randomUUID(); var applied=training.applyAdjustment(owner,w.id(),operation,Instant.now(),proposal);
        assertEquals(applied.version(),training.applyAdjustment(owner,w.id(),operation,Instant.now(),proposal).version());
        assertEquals(7,applied.exercises().getFirst().sets().getFirst().actual().reps());
        assertEquals(6,applied.exercises().getFirst().sets().get(1).target().reps());
        assertEquals(3,training.plan(owner,w.planId()).exercises().getFirst().sets().size());
        assertEquals(409,assertThrows(ApiProblem.class,()->training.applyAdjustment(owner,applied.id(),UUID.randomUUID(),Instant.now(),proposal)).status);
    }

    @Test void invalidAdjustmentRollsBackAndFinishedWorkoutCannotBeModified() {
        UUID owner=user(); var e=exercise(owner); var w=workout(owner,e.id());
        UUID first=w.exercises().getFirst().sets().getFirst().id();
        w=training.command(owner,w.id(),new Command(UUID.randomUUID(),Instant.now(),w.version(),Action.START_SET,first,null,null,null,null,null));
        var item=w.exercises().getFirst(); var remaining=item.sets().subList(1,3).stream().map(s->new AdjustedSet(s.id(),new Target(s.target(),s.restSeconds()))).toList();
        var bad=new Adjustment(w.version(),List.of(new AdjustedItem(item.id(),e.id(),item.recordType(),60,"",remaining)));
        UUID id=w.id(); long version=w.version();
        assertThrows(ApiProblem.class,()->training.applyAdjustment(owner,id,UUID.randomUUID(),Instant.now(),bad));
        assertEquals(version,training.session(owner,id).version()); assertEquals(3,training.session(owner,id).exercises().getFirst().sets().size());
        var finished=training.command(owner,id,new Command(UUID.randomUUID(),Instant.now(),version,Action.END_EARLY,null,null,null,null,null,null));
        assertThrows(ApiProblem.class,()->tasks.create(owner,new Create(UUID.randomUUID(),0,TaskType.WORKOUT_ADJUSTMENT,finished.id(),null,null)));
    }

    @Test void cancellationAndDeletionPreventLateModelResultsFromRecreatingTasks() throws Exception {
        UUID owner=user(); var task=create(owner); var entered=new CountDownLatch(1); var release=new CountDownLatch(1);
        when(upstream.complete(anyString(),anyString(),anyString(),anyList(),anyLong())).thenAnswer(call->{ entered.countDown(); assertTrue(release.await(10,TimeUnit.SECONDS)); return completion(new Assessment(Map.of(),List.of(),List.of(),List.of(),List.of())); });
        var turn=new TurnInput(UUID.randomUUID(),task.version(),"帮我规划"); var queued=tasks.submit(owner,task.id(),turn);
        try(var executor=Executors.newVirtualThreadPerTaskExecutor()) {
            var running=executor.submit(()->runner.run(owner,task.id(),turn.operationId(),turn.message()));
            assertTrue(entered.await(10,TimeUnit.SECONDS));
            tasks.delete(owner,task.id(),new TaskModels.Delete(UUID.randomUUID(),queued.version(),false));
            release.countDown(); running.get(10,TimeUnit.SECONDS);
        } finally { release.countDown(); }
        assertThrows(ApiProblem.class,()->tasks.get(owner,task.id()));
    }

    @Test void expiredExecutionRequiresExplicitRetryAndDoesNotCallTheModelAgain() throws Exception {
        UUID owner=user(); var task=create(owner);
        var turn=new TurnInput(UUID.randomUUID(),task.version(),"帮我规划"); tasks.submit(owner,task.id(),turn);
        try(var c=dataSource.getConnection();var update=c.prepareStatement("update ai_task set processing_until=? where id=?")) {
            update.setObject(1,java.sql.Timestamp.from(Instant.now().minusSeconds(1))); update.setObject(2,task.id()); update.executeUpdate();
        }
        runner.recover(); var failed=tasks.get(owner,task.id());
        assertEquals("FAILED",failed.displayState()); assertFalse(failed.processing()); verifyNoInteractions(upstream);
        assertThrows(ApiProblem.class,()->tasks.submit(owner,task.id(),turn));
        when(upstream.complete(anyString(),anyString(),anyString(),anyList(),anyLong())).thenReturn(completion(new Assessment(Map.of(),List.of(),List.of(),List.of(),List.of())));
        var retry=new TurnInput(UUID.randomUUID(),failed.version(),"帮我规划");
        tasks.submit(owner,task.id(),retry); runner.run(owner,task.id(),retry.operationId(),retry.message());
        verify(upstream,times(1)).complete(anyString(),anyString(),anyString(),anyList(),anyLong());
    }

    @Test void adjustmentTaskRequiresAFreshPreviewAfterWorkoutProgressChanges() {
        UUID owner=user(); var e=exercise(owner); var w=workout(owner,e.id());
        var task=tasks.create(owner,new Create(UUID.randomUUID(),0,TaskType.WORKOUT_ADJUSTMENT,w.id(),null,null));
        when(upstream.complete(anyString(),anyString(),anyString(),anyList(),anyLong())).thenReturn(completion(new AdjustmentProposal(List.of(),adjustment(w),"缩短剩余训练",null,List.of())));
        var turn=new TurnInput(UUID.randomUUID(),task.version(),"只剩20分钟，请减少一组");
        tasks.submit(owner,task.id(),turn); runner.run(owner,task.id(),turn.operationId(),turn.message());
        var ready=tasks.get(owner,task.id()); assertTrue(ready.canApply());
        var progressed=training.command(owner,w.id(),new Command(UUID.randomUUID(),Instant.now(),w.version(),Action.START_SET,w.exercises().getFirst().sets().getFirst().id(),null,null,null,null,null));
        assertEquals(409,assertThrows(ApiProblem.class,()->tasks.apply(owner,task.id(),new Apply(UUID.randomUUID(),ready.version(),ready.artifactRevisionId()))).status);
        assertEquals("OPEN",tasks.get(owner,task.id()).status());
        when(upstream.complete(anyString(),anyString(),anyString(),anyList(),anyLong())).thenReturn(completion(new AdjustmentProposal(List.of(),adjustment(progressed),"根据最新进度重新预览",null,List.of())));
        var retry=new TurnInput(UUID.randomUUID(),ready.version(),"根据最新进度重新预览");
        tasks.submit(owner,task.id(),retry); runner.run(owner,task.id(),retry.operationId(),retry.message());
        var fresh=tasks.get(owner,task.id()); assertTrue(fresh.canApply());
        assertEquals("COMPLETED",tasks.apply(owner,task.id(),new Apply(UUID.randomUUID(),fresh.version(),fresh.artifactRevisionId())).status());
        assertEquals(SetStatus.RUNNING,training.session(owner,w.id()).exercises().getFirst().sets().getFirst().status());
    }

    @Test void v23UpgradePreservesTaskAndOperationIdsAndOnlyImportsExistingSnapshots() throws Exception {
        String schema="jio_migration_"+UUID.randomUUID().toString().replace("-","");
        org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("23").load().migrate();
        UUID user=UUID.randomUUID(),task=UUID.randomUUID(),operation=UUID.randomUUID();
        try(var c=dataSource.getConnection();var sql=c.createStatement()) {
            String original=c.getSchema();
            try {
                c.setSchema(schema);
                sql.executeUpdate("insert into app_user(id,username,normalized_username,password_hash,created_at) values('"+user+"','owner','owner','hash',now())");
                sql.executeUpdate("insert into ai_plan_session(id,user_id,preview,created_at,updated_at) values('"+task+"','"+user+"','{\"name\":\"保留原方案\",\"exercises\":[]}',now(),now())");
                sql.executeUpdate("insert into ai_plan_operation(id,user_id,session_id,kind,request_hash,status,message,response,created_at,completed_at) values('"+operation+"','"+user+"','"+task+"','TURN',repeat('a',64),1,'原始需求','{\"questions\":[],\"draft\":null,\"rationale\":\"原始答复\"}',now(),now())");
                var flyway=org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).load();
                flyway.migrate(); flyway.migrate(); flyway.validate();
                try(var rows=sql.executeQuery("select id,current_artifact_id,last_turn_operation_id from ai_task")) {
                    assertTrue(rows.next()); assertEquals(task,rows.getObject(1)); assertEquals(task,rows.getObject(2)); assertEquals(operation,rows.getObject(3));
                }
                try(var rows=sql.executeQuery("select count(*) from ai_artifact_revision")) { assertTrue(rows.next()); assertEquals(1,rows.getInt(1)); }
                try(var rows=sql.executeQuery("select count(*) from ai_task_entry")) { assertTrue(rows.next()); assertEquals(2,rows.getInt(1)); }
                sql.executeUpdate("insert into ai_task(id,user_id,created_at,updated_at) values(gen_random_uuid(),'"+user+"',now(),now())");
                sql.executeUpdate("delete from ai_task where id='"+task+"'");
            } finally { c.setSchema(original); sql.execute("drop schema "+schema+" cascade"); }
        }
    }
}
