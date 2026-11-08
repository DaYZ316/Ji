package io.github.dayz316.ji.training.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.internal.entity.*;
import io.github.dayz316.ji.training.internal.mapper.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.*;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import static io.github.dayz316.ji.training.api.TrainingModels.*;
import static io.github.dayz316.ji.training.api.ExerciseModels.*;
import static io.github.dayz316.ji.training.api.TrainingAdjustments.*;

@Service
@Transactional
public class TrainingService implements io.github.dayz316.ji.training.api.TrainingPlanning, io.github.dayz316.ji.training.api.TrainingAdjustments, io.github.dayz316.ji.training.api.TrainingAgentAccess {
    private final TrainingPlanMapper plans;
    private final TrainingPlanExerciseMapper planExercises;
    private final TrainingPlanSetMapper planSets;
    private final WorkoutMapper workouts;
    private final WorkoutExerciseMapper workoutExercises;
    private final WorkoutSetMapper workoutSets;
    private final WorkoutRestMapper rests;
    private final WorkoutPauseMapper pauses;
    private final TrainingOperationMapper operations;
    private final UserDirectory users;
    private final ExerciseService catalog;
    private final ExerciseStorage storage;
    private final Clock clock;
    private final JsonMapper json;

    public TrainingService(TrainingPlanMapper plans, TrainingPlanExerciseMapper planExercises,
        TrainingPlanSetMapper planSets, WorkoutMapper workouts, WorkoutExerciseMapper workoutExercises,
        WorkoutSetMapper workoutSets, WorkoutRestMapper rests, WorkoutPauseMapper pauses,
        TrainingOperationMapper operations, UserDirectory users, ExerciseService catalog,
        ExerciseStorage storage, Clock clock, JsonMapper json) {
        this.plans=plans; this.planExercises=planExercises; this.planSets=planSets; this.workouts=workouts;
        this.workoutExercises=workoutExercises; this.workoutSets=workoutSets; this.rests=rests;
        this.pauses=pauses; this.operations=operations; this.users=users; this.catalog=catalog;
        this.storage=storage; this.clock=clock; this.json=json;
    }

    @Transactional(readOnly=true)
    public List<PlanSummary> plans(UUID user) {
        var found=plans.selectList(Wrappers.lambdaQuery(TrainingPlan.class).eq(TrainingPlan::getUserId,user)
            .orderByDesc(TrainingPlan::getUpdatedAt).orderByAsc(TrainingPlan::getId));
        if(found.isEmpty()) return List.of();
        var counts=planExercises.selectList(Wrappers.lambdaQuery(TrainingPlanExercise.class)
            .in(TrainingPlanExercise::getPlanId,found.stream().map(p->p.id).toList())).stream()
            .collect(Collectors.groupingBy(p->p.planId,Collectors.counting()));
        return found.stream().map(p->new PlanSummary(p.id,p.name,p.notes,p.version,p.updatedAt,counts.getOrDefault(p.id,0L).intValue())).toList();
    }

    @Transactional(readOnly=true)
    public Plan plan(UUID user, UUID id) {
        var p=ownedPlan(user,id);
        var items=planItems(id);
        var sets=targetSets(items);
        return new Plan(p.id,p.name,p.notes,p.version,p.updatedAt,items.stream().map(e->
            new PlanItem(e.id,e.exerciseId,e.name,e.recordType,e.restSeconds,e.notes,
                snapshot(e.snapshot),sets.getOrDefault(e.id,List.of()).stream().map(this::target).toList())).toList());
    }

    public Plan savePlan(UUID user, UUID id, PlanInput input) {
        users.lockExisting(user);
        String kind=id==null?"CREATE_PLAN":"UPDATE_PLAN:"+id;
        var replay=replay(user,input.operationId(),kind,input);
        if(replay!=null) return plan(user,replay.resourceId);
        eventTime(input.occurredAt(),null);
        TrainingPlan p;
        if(id==null) {
            capacity(user);
            p=new TrainingPlan(); p.id=UUID.randomUUID(); p.userId=user; p.version=0L; p.createdAt=clock.instant();
        } else { p=ownedPlan(user,id); version(p.version,input.version()); p.version++; }
        var previous=id==null?List.<TrainingPlanExercise>of():planItems(id);
        var old=previous.stream().collect(Collectors.toMap(e->e.exerciseId,Function.identity(),(a,b)->a));
        var resolved=resolveAll(user,input.exercises(),old);
        p.name=input.name().strip(); p.notes=clean(input.notes()); p.updatedAt=clock.instant();
        if(p.name.isEmpty()) throw invalid();
        if(id==null) plans.insert(p); else plans.updateById(p);
        planExercises.delete(Wrappers.lambdaQuery(TrainingPlanExercise.class).eq(TrainingPlanExercise::getPlanId,p.id));
        for(int i=0;i<input.exercises().size();i++) addPlanExercise(p.id,i,input.exercises().get(i),resolved.get(i));
        remember(user,input.operationId(),kind,input,p.id,input.occurredAt());
        return plan(user,p.id);
    }

    @Override
    public Plan createPlan(UUID user, PlanInput input) {
        users.lockExisting(user);
        for(var id:input.exercises().stream().map(PlanItemInput::exerciseId).distinct().sorted().toList()) storage.lock(id);
        for(var item:input.exercises()) requireActive(user,item.exerciseId(),item.recordType());
        return savePlan(user, null, input);
    }

    @Override
    @Transactional(readOnly=true)
    public Plan previewPlan(UUID user, Draft draft) {
        if(draft.exercises().isEmpty() || draft.exercises().size()>50) throw invalid();
        var items=new ArrayList<PlanItem>();
        for(var item:draft.exercises()) {
            var detail=catalog.detail(user,item.exerciseId());
            if(detail.status()!=Status.ACTIVE) throw conflict("TRAINING_EXERCISE_UNAVAILABLE","problem.trainingExerciseUnavailable");
            if(detail.recordType()!=item.recordType()) throw conflict("TRAINING_TYPE_CHANGED","problem.trainingTypeChanged");
            if(item.sets().isEmpty() || item.sets().size()>30) throw invalid();
            for(var target:item.sets()) validateValues(item.recordType(),target.values(),false);
            items.add(new PlanItem(UUID.randomUUID(),detail.id(),detail.name(),detail.recordType(),
                item.restSeconds(),clean(item.notes()),detail,item.sets().stream()
                    .map(target->new Target(values(target.values()),target.restSeconds())).toList()));
        }
        return new Plan(null,draft.name().strip(),clean(draft.notes()),0,clock.instant(),items);
    }

    @Override
    @Transactional(readOnly=true)
    public List<HistoryEntry> planningHistory(UUID user) {
        var rows=workouts.selectList(Wrappers.lambdaQuery(Workout.class).eq(Workout::getUserId,user)
            .in(Workout::getStatus,WorkoutStatus.COMPLETED,WorkoutStatus.ENDED_EARLY)
            .ge(Workout::getStartedAt,clock.instant().minus(Duration.ofDays(90)))
            .orderByDesc(Workout::getStartedAt).orderByAsc(Workout::getId).last("LIMIT 10"));
        if(rows.isEmpty()) return List.of();
        var items=workoutExercises.selectList(Wrappers.lambdaQuery(WorkoutExercise.class)
            .in(WorkoutExercise::getWorkoutId,rows.stream().map(w->w.id).toList()).orderByAsc(WorkoutExercise::getPosition));
        var sets=actualSets(items);
        var grouped=items.stream().collect(Collectors.groupingBy(e->e.workoutId));
        return rows.stream().map(w->new HistoryEntry(w.id,w.name,w.status,w.startedAt,w.endedAt,
            grouped.getOrDefault(w.id,List.of()).stream().map(e->{
                var all=sets.getOrDefault(e.id,List.of());
                var completed=all.stream().filter(s->s.status==SetStatus.COMPLETED).toList();
                var last=completed.isEmpty()?null:completed.getLast();
                return new HistoryExercise(e.exerciseId,e.name,e.recordType,completed.size(),all.size(),
                    last==null?null:new Values(last.reps,last.weight,last.durationSeconds,last.distanceMeters),
                    last==null?null:last.completedAt);
            }).toList())).toList();
    }

    public Plan copyPlan(UUID user, UUID id, Mutation input) {
        users.lockExisting(user);
        String kind="COPY_PLAN:"+id;
        var replay=replay(user,input.operationId(),kind,input);
        if(replay!=null) return plan(user,replay.resourceId);
        eventTime(input.occurredAt(),null); capacity(user);
        var original=ownedPlan(user,id); version(original.version,input.version());
        var p=new TrainingPlan(); p.id=UUID.randomUUID(); p.userId=user;
        p.name=original.name.length()>95?original.name.substring(0,95)+" 副本":original.name+" 副本";
        p.notes=original.notes; p.version=0L; p.createdAt=clock.instant(); p.updatedAt=p.createdAt; plans.insert(p);
        var items=planItems(id); var targets=targetSets(items);
        for(var item:items) {
            var e=new TrainingPlanExercise(); e.id=UUID.randomUUID(); e.planId=p.id; e.exerciseId=item.exerciseId;
            e.position=item.position; e.name=item.name; e.recordType=item.recordType; e.snapshot=item.snapshot;
            e.restSeconds=item.restSeconds; e.notes=item.notes; planExercises.insert(e);
            for(var source:targets.getOrDefault(item.id,List.of())) {
                var s=new TrainingPlanSet(); s.id=UUID.randomUUID(); s.planExerciseId=e.id; s.position=source.position;
                s.reps=source.reps; s.weight=source.weight; s.durationSeconds=source.durationSeconds;
                s.distanceMeters=source.distanceMeters; s.restSeconds=source.restSeconds; planSets.insert(s);
            }
        }
        remember(user,input.operationId(),kind,input,p.id,input.occurredAt());
        return plan(user,p.id);
    }

    public void deletePlan(UUID user, UUID id, Mutation input) {
        users.lockExisting(user);
        String kind="DELETE_PLAN:"+id;
        if(replay(user,input.operationId(),kind,input)!=null) return;
        eventTime(input.occurredAt(),null);
        var p=ownedPlan(user,id); version(p.version,input.version()); plans.deleteById(id);
        remember(user,input.operationId(),kind,input,id,input.occurredAt());
    }

    public Session start(UUID user, StartInput input) {
        users.lockExisting(user);
        var replay=replay(user,input.operationId(),"START_WORKOUT",input);
        if(replay!=null) return session(user,replay.resourceId);
        eventTime(input.occurredAt(),null);
        if(currentRow(user)!=null) throw conflict("TRAINING_ALREADY_ACTIVE","problem.trainingAlreadyActive");
        var p=ownedPlan(user,input.planId()); version(p.version,input.planVersion());
        var items=planItems(p.id);
        if(items.isEmpty()) throw conflict("TRAINING_EMPTY_PLAN","problem.trainingEmptyPlan");
        var targets=targetSets(items);
        // Lock in UUID order and recheck availability/type before starting the immutable execution snapshot.
        for(var id:items.stream().map(e->e.exerciseId).distinct().sorted().toList()) storage.lock(id);
        for(var item:items) requireActive(user,item.exerciseId,item.recordType);
        var w=new Workout(); w.id=UUID.randomUUID(); w.userId=user; w.planId=p.id;
        w.name=p.name; w.notes=p.notes; w.status=WorkoutStatus.IN_PROGRESS; w.version=0L;
        w.startedAt=input.occurredAt(); w.lastEventAt=w.startedAt; w.receivedAt=clock.instant(); workouts.insert(w);
        for(var item:items) {
            var e=new WorkoutExercise(); e.id=UUID.randomUUID(); e.workoutId=w.id; e.exerciseId=item.exerciseId;
            e.position=item.position; e.name=item.name; e.recordType=item.recordType; e.snapshot=item.snapshot;
            e.restSeconds=item.restSeconds; e.notes=item.notes; workoutExercises.insert(e);
            for(var source:targets.getOrDefault(item.id,List.of())) addWorkoutSet(e,source.position,target(source));
        }
        remember(user,input.operationId(),"START_WORKOUT",input,w.id,input.occurredAt());
        return session(user,w.id);
    }

    @Transactional(readOnly=true)
    public Session current(UUID user) { var w=currentRow(user); return w==null?null:session(user,w.id); }

    @Transactional(readOnly=true)
    public Session session(UUID user, UUID id) {
        var w=ownedWorkout(user,id); var items=workoutItems(id); var sets=actualSets(items);
        return new Session(w.id,w.planId,w.name,w.notes,w.status,w.version,w.startedAt,w.endedAt,clock.instant(),
            items.stream().map(e->new WorkoutItem(e.id,e.exerciseId,e.name,e.recordType,e.restSeconds,e.notes,snapshot(e.snapshot),
                sets.getOrDefault(e.id,List.of()).stream().map(s->new SetView(s.id,s.position,s.status,
                    new Values(s.targetReps,s.targetWeight,s.targetDurationSeconds,s.targetDistanceMeters),
                    new Values(s.reps,s.weight,s.durationSeconds,s.distanceMeters),s.restSeconds,s.startedAt,s.completedAt)).toList())).toList(),
            restRows(id).stream().map(r->new Rest(r.id,r.afterSetId,r.beforeSetId,r.targetSeconds,r.startedAt,r.endedAt,r.actualSeconds)).toList(),
            pauseRows(id).stream().map(p->new Pause(p.id,p.startedAt,p.endedAt)).toList());
    }

    @Transactional(readOnly=true)
    public History history(UUID user,int page,int size) {
        return history(user,page,size,null,null);
    }

    @Transactional(readOnly=true)
    public History history(UUID user,int page,int size,String date,String timeZone) {
        if(page<0||size<1||size>100||(long)page*size>Integer.MAX_VALUE) throw invalid();
        if((date==null)!=(timeZone==null)) throw invalid();
        var filter=Wrappers.lambdaQuery(Workout.class).eq(Workout::getUserId,user).in(Workout::getStatus,
            WorkoutStatus.COMPLETED,WorkoutStatus.ENDED_EARLY,WorkoutStatus.ABANDONED);
        if(date!=null) {
            try {
                if(!date.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")||date.startsWith("0000")) throw invalid();
                var day=LocalDate.parse(date); var zone=historyZone(timeZone);
                filter.ge(Workout::getStartedAt,day.atStartOfDay(zone).toInstant())
                    .lt(Workout::getStartedAt,day.plusDays(1).atStartOfDay(zone).toInstant());
            } catch(DateTimeException ex) { throw invalid(); }
        }
        var found=workouts.selectPage(new com.baomidou.mybatisplus.extension.plugins.pagination.Page<Workout>((long)page+1,size),
            filter.orderByDesc(Workout::getStartedAt).orderByAsc(Workout::getId));
        var ids=found.getRecords().stream().map(w->w.id).toList();
        Map<UUID,Long> counts=new HashMap<>();
        Map<UUID,Long> setCounts=new HashMap<>();
        if(!ids.isEmpty()) {
            var items=workoutExercises.selectList(Wrappers.lambdaQuery(WorkoutExercise.class).in(WorkoutExercise::getWorkoutId,ids));
            var parent=items.stream().collect(Collectors.toMap(e->e.id,e->e.workoutId));
            if(!items.isEmpty()) {
                var foundSets=workoutSets.selectList(Wrappers.lambdaQuery(WorkoutSet.class).in(WorkoutSet::getWorkoutExerciseId,parent.keySet()));
                counts=foundSets.stream().filter(s->s.status==SetStatus.COMPLETED)
                    .collect(Collectors.groupingBy(s->parent.get(s.workoutExerciseId),Collectors.counting()));
                setCounts=foundSets.stream().collect(Collectors.groupingBy(s->parent.get(s.workoutExerciseId),Collectors.counting()));
            }
        }
        var totals=counts;
        var allTotals=setCounts;
        return new History(found.getRecords().stream().map(w->new WorkoutSummary(w.id,w.name,w.status,w.startedAt,w.endedAt,
            totals.getOrDefault(w.id,0L).intValue(),allTotals.getOrDefault(w.id,0L).intValue())).toList(),page,size,found.getTotal(),(int)found.getPages());
    }

    @Transactional(readOnly=true)
    public HistoryCalendar calendar(UUID user,String month,String timeZone) {
        try {
            if(month==null||!month.matches("[0-9]{4}-[0-9]{2}")||month.startsWith("0000")) throw invalid();
            var value=YearMonth.parse(month); var zone=historyZone(timeZone);
            var start=value.atDay(1).atStartOfDay(zone).toInstant();
            var end=value.plusMonths(1).atDay(1).atStartOfDay(zone).toInstant();
            return new HistoryCalendar(month,timeZone,workouts.calendar(user,start,end,zone.getId()));
        } catch(DateTimeException ex) { throw invalid(); }
    }

    private ZoneId historyZone(String value) {
        if(value==null||!ZoneId.getAvailableZoneIds().contains(value)) throw invalid();
        return ZoneId.of(value);
    }

    public void deleteWorkout(UUID user,UUID id,Mutation input) {
        users.lockExisting(user);
        String kind="DELETE_WORKOUT:"+id;
        if(replay(user,input.operationId(),kind,input)!=null) return;
        var w=ownedWorkout(user,id);
        if(w.status.open()) throw conflict("TRAINING_DELETE_ACTIVE","problem.trainingDeleteActive");
        version(w.version,input.version());
        eventTime(input.occurredAt(),null);
        workouts.deleteById(id);
        remember(user,input.operationId(),kind,input,id,input.occurredAt());
    }

    public Session command(UUID user,UUID id,Command input) {
        users.lockExisting(user);
        String kind="WORKOUT:"+id;
        if(replay(user,input.operationId(),kind,input)!=null) return session(user,id);
        var w=ownedWorkout(user,id); version(w.version,input.version());
        if(!w.status.open()) throw conflict("TRAINING_FINISHED","problem.trainingFinished");
        eventTime(input.occurredAt(),w.lastEventAt);
        if(w.status==WorkoutStatus.PAUSED && !Set.of(Action.RESUME,Action.END_EARLY,Action.ABANDON,Action.NOTES).contains(input.action()))
            throw conflict("TRAINING_PAUSED","problem.trainingPaused");
        var items=workoutItems(id); var grouped=actualSets(items);
        var all=items.stream().flatMap(e->grouped.getOrDefault(e.id,List.of()).stream()).toList();
        Instant at=input.occurredAt();
        previewCommand(user,id,input);
        switch(input.action()) {
            case START_SET -> {
                var s=findSet(all,input.setId());
                if(s.status!=SetStatus.PENDING || all.stream().anyMatch(x->x.status==SetStatus.RUNNING)) throw invalid();
                var next=all.stream().filter(x->x.status==SetStatus.PENDING).findFirst().orElseThrow(TrainingService::invalid);
                if(!next.id.equals(s.id)) throw invalid();
                closeRest(w,at,s.id); s.status=SetStatus.RUNNING; s.startedAt=at; workoutSets.updateById(s);
            }
            case COMPLETE_SET -> {
                var s=findSet(all,input.setId()); if(s.status!=SetStatus.RUNNING) throw invalid();
                var e=items.stream().filter(x->x.id.equals(s.workoutExerciseId)).findFirst().orElseThrow(TrainingService::invalid);
                validateValues(e.recordType,input.values(),true);
                s.reps=input.values().reps(); s.weight=input.values().weight(); s.durationSeconds=input.values().durationSeconds();
                s.distanceMeters=input.values().distanceMeters(); s.status=SetStatus.COMPLETED; s.completedAt=at; workoutSets.updateById(s);
                if(all.stream().anyMatch(x->x.status==SetStatus.PENDING)) {
                    var r=new WorkoutRest(); r.id=UUID.randomUUID(); r.workoutId=id; r.afterSetId=s.id;
                    r.targetSeconds=s.restSeconds; r.startedAt=at; rests.insert(r);
                }
            }
            case SKIP_SET, SKIP_EXERCISE -> {
                UUID parent=input.exerciseId();
                if(input.action()==Action.SKIP_EXERCISE && items.stream().noneMatch(e->e.id.equals(parent))) throw invalid();
                var selected=input.action()==Action.SKIP_SET?List.of(findSet(all,input.setId())):
                    all.stream().filter(s->s.workoutExerciseId.equals(parent)).filter(s->s.status==SetStatus.PENDING||s.status==SetStatus.RUNNING).toList();
                for(var s:selected) {
                    if(s.status!=SetStatus.PENDING && s.status!=SetStatus.RUNNING) throw invalid();
                    s.status=SetStatus.SKIPPED; s.completedAt=at; workoutSets.updateById(s);
                }
                if(all.stream().noneMatch(s->s.status==SetStatus.PENDING||s.status==SetStatus.RUNNING)) closeRest(w,at,null);
            }
            case ADD_EXERCISE -> {
                if(items.size()>=50 || input.exercise()==null) throw invalid();
                var detail=resolve(user,input.exercise(),null);
                var e=new WorkoutExercise(); e.id=UUID.randomUUID(); e.workoutId=id; e.exerciseId=detail.id();
                e.position=items.size(); e.name=detail.name(); e.recordType=detail.recordType(); e.snapshot=json.writeValueAsString(detail);
                e.restSeconds=input.exercise().restSeconds(); e.notes=clean(input.exercise().notes()); workoutExercises.insert(e);
                for(int i=0;i<input.exercise().sets().size();i++) addWorkoutSet(e,i,input.exercise().sets().get(i));
            }
            case ADD_SET -> {
                var e=findItem(items,input.exerciseId()); var sets=grouped.getOrDefault(e.id,List.of());
                if(sets.size()>=30||input.target()==null) throw invalid();
                validateValues(e.recordType,input.target().values(),false);
                addWorkoutSet(e,sets.size(),input.target());
            }
            case REMOVE_SET -> {
                var s=findSet(all,input.setId()); var sets=grouped.get(s.workoutExerciseId);
                if(s.status!=SetStatus.PENDING||sets.size()<=1) throw invalid();
                workoutSets.deleteById(s.id);
                for(var later:sets) if(later.position>s.position) { later.position--; workoutSets.updateById(later); }
                if(all.stream().filter(x->!x.id.equals(s.id)).noneMatch(x->x.status==SetStatus.PENDING||x.status==SetStatus.RUNNING)) closeRest(w,at,null);
            }
            case REMOVE_EXERCISE -> {
                var e=findItem(items,input.exerciseId());
                if(grouped.getOrDefault(e.id,List.of()).stream().anyMatch(s->s.status!=SetStatus.PENDING)) throw invalid();
                workoutExercises.deleteById(e.id);
                for(var later:items) if(later.position>e.position) { later.position--; workoutExercises.updateById(later); }
                if(all.stream().filter(s->!s.workoutExerciseId.equals(e.id)).noneMatch(s->s.status==SetStatus.PENDING||s.status==SetStatus.RUNNING)) closeRest(w,at,null);
            }
            case PAUSE -> {
                if(w.status!=WorkoutStatus.IN_PROGRESS) throw invalid();
                var p=new WorkoutPause(); p.id=UUID.randomUUID(); p.workoutId=id; p.startedAt=at; pauses.insert(p);
                w.status=WorkoutStatus.PAUSED;
            }
            case RESUME -> {
                if(w.status!=WorkoutStatus.PAUSED) throw invalid();
                closePause(w,at); w.status=WorkoutStatus.IN_PROGRESS;
            }
            case FINISH, END_EARLY, ABANDON -> {
                if(input.action()==Action.FINISH && all.stream().anyMatch(s->s.status==SetStatus.PENDING||s.status==SetStatus.RUNNING))
                    throw conflict("TRAINING_INCOMPLETE","problem.trainingIncomplete");
                closePause(w,at); closeRest(w,at,null);
                for(var s:all) if(s.status==SetStatus.RUNNING) { s.status=SetStatus.UNFINISHED; workoutSets.updateById(s); }
                w.endedAt=at;
                w.status=input.action()==Action.FINISH?WorkoutStatus.COMPLETED:
                    input.action()==Action.ABANDON?WorkoutStatus.ABANDONED:WorkoutStatus.ENDED_EARLY;
            }
            case NOTES -> w.notes=clean(input.notes());
        }
        w.version++; w.lastEventAt=at; w.receivedAt=clock.instant(); workouts.updateById(w);
        remember(user,input.operationId(),kind,input,id,at);
        return session(user,id);
    }

    @Override
    @Transactional(readOnly=true)
    public Object previewCommand(UUID user,UUID id,Command input) {
        var w=ownedWorkout(user,id); version(w.version,input.version());
        if(!w.status.open()) throw conflict("TRAINING_FINISHED","problem.trainingFinished");
        if(w.status==WorkoutStatus.PAUSED && !Set.of(Action.RESUME,Action.END_EARLY,Action.ABANDON,Action.NOTES).contains(input.action()))
            throw conflict("TRAINING_PAUSED","problem.trainingPaused");
        var items=workoutItems(id); var grouped=actualSets(items);
        var all=items.stream().flatMap(e->grouped.getOrDefault(e.id,List.of()).stream()).toList();
        switch(input.action()) {
            case START_SET -> {
                var selected=findSet(all,input.setId());
                if(selected.status!=SetStatus.PENDING||all.stream().anyMatch(s->s.status==SetStatus.RUNNING)
                    ||!all.stream().filter(s->s.status==SetStatus.PENDING).findFirst().orElseThrow(TrainingService::invalid).id.equals(selected.id)) throw invalid();
            }
            case COMPLETE_SET -> {
                var s=findSet(all,input.setId()); if(s.status!=SetStatus.RUNNING) throw invalid();
                validateValues(findItem(items,s.workoutExerciseId).recordType,input.values(),true);
            }
            case SKIP_SET -> { var s=findSet(all,input.setId()); if(s.status!=SetStatus.PENDING&&s.status!=SetStatus.RUNNING) throw invalid(); }
            case SKIP_EXERCISE -> findItem(items,input.exerciseId());
            case REMOVE_SET -> { var s=findSet(all,input.setId()); if(s.status!=SetStatus.PENDING||grouped.get(s.workoutExerciseId).size()<=1) throw invalid(); }
            case REMOVE_EXERCISE -> { var e=findItem(items,input.exerciseId()); if(grouped.getOrDefault(e.id,List.of()).stream().anyMatch(s->s.status!=SetStatus.PENDING)) throw invalid(); }
            case ADD_SET -> { var e=findItem(items,input.exerciseId()); if(input.target()==null||grouped.getOrDefault(e.id,List.of()).size()>=30) throw invalid(); validateValues(e.recordType,input.target().values(),false); }
            case ADD_EXERCISE -> { if(items.size()>=50||input.exercise()==null) throw invalid(); resolve(user,input.exercise(),null); }
            case PAUSE -> { if(w.status!=WorkoutStatus.IN_PROGRESS) throw invalid(); }
            case RESUME -> { if(w.status!=WorkoutStatus.PAUSED) throw invalid(); }
            case FINISH -> { if(all.stream().anyMatch(s->s.status==SetStatus.PENDING||s.status==SetStatus.RUNNING)) throw conflict("TRAINING_INCOMPLETE","problem.trainingIncomplete"); }
            default -> { }
        }
        return Map.of("before",session(user,id),"command",input);
    }

    @Override
    @Transactional(readOnly=true)
    public Session adjustmentContext(UUID user,UUID workout) { return session(user,workout); }

    @Override
    @Transactional(readOnly=true)
    public Plan planningContext(UUID user,UUID plan) { return plan(user,plan); }

    @Override
    @Transactional(readOnly=true)
    public Preview previewAdjustment(UUID user,UUID workout,Adjustment input) {
        if(input==null||input.exercises()==null||input.exercises().size()>50) throw invalid();
        var before=session(user,workout);
        version(before.version(),input.workoutVersion());
        if(!before.status().open()) throw conflict("TRAINING_FINISHED","problem.trainingFinished");
        var original=before.exercises().stream().collect(Collectors.toMap(WorkoutItem::id,Function.identity()));
        var seenItems=new HashSet<UUID>(); var seenSets=new HashSet<UUID>();
        var after=new ArrayList<WorkoutItem>();
        int previousPosition=-1; boolean added=false;
        for(var item:input.exercises()) {
            if(item==null||item.exerciseId()==null||item.recordType()==null||item.restSeconds()<0||item.restSeconds()>3600
                ||item.sets()==null||item.sets().isEmpty()||item.sets().size()>30||item.notes()!=null&&item.notes().length()>1000) throw invalid();
            var old=item.workoutExerciseId()==null?null:original.get(item.workoutExerciseId());
            if(item.workoutExerciseId()!=null && (old==null||!seenItems.add(item.workoutExerciseId()))) throw invalid();
            if(old==null) added=true;
            else {
                int position=before.exercises().indexOf(old);
                if(added||position<=previousPosition) throw invalid();
                previousPosition=position;
            }
            boolean protectedItem=old!=null&&old.sets().stream().anyMatch(s->s.status()!=SetStatus.PENDING);
            boolean same=old!=null&&old.exerciseId().equals(item.exerciseId())&&old.recordType()==item.recordType();
            if(protectedItem && (!same||old.restSeconds()!=item.restSeconds()||!Objects.equals(old.notes(),clean(item.notes())))) throw invalid();
            var detail=same?old.snapshot():resolve(user,new PlanItemInput(item.exerciseId(),item.recordType(),item.restSeconds(),item.notes(),
                item.sets().stream().map(AdjustedSet::target).toList()),null);
            var sets=new ArrayList<SetView>(); int previousSet=-1; boolean newSet=false;
            for(var proposed:item.sets()) {
                if(proposed==null||proposed.target()==null) throw invalid();
                var existing=old==null||proposed.setId()==null?null:old.sets().stream().filter(s->s.id().equals(proposed.setId())).findFirst().orElseThrow(TrainingService::invalid);
                if(proposed.setId()!=null && (existing==null||!seenSets.add(proposed.setId()))) throw invalid();
                if(existing==null) newSet=true;
                else {
                    if(newSet||existing.position()<=previousSet) throw invalid(); previousSet=existing.position();
                }
                var v=values(proposed.target().values());
                int rest=proposed.target().restSeconds()==null?item.restSeconds():proposed.target().restSeconds();
                if(rest<0||rest>3600) throw invalid();
                validateValues(item.recordType(),v,false);
                if(existing!=null&&existing.status()!=SetStatus.PENDING) {
                    if(!sameValues(v,existing.target())||rest!=existing.restSeconds()) throw invalid();
                    sets.add(new SetView(existing.id(),sets.size(),existing.status(),existing.target(),existing.actual(),existing.restSeconds(),existing.startedAt(),existing.completedAt()));
                } else sets.add(new SetView(proposed.setId(),sets.size(),SetStatus.PENDING,v,values(null),rest,null,null));
            }
            if(old!=null&&old.sets().stream().anyMatch(s->s.status()!=SetStatus.PENDING&&!seenSets.contains(s.id()))) throw invalid();
            after.add(new WorkoutItem(item.workoutExerciseId(),item.exerciseId(),detail.name(),item.recordType(),item.restSeconds(),clean(item.notes()),detail,List.copyOf(sets)));
        }
        if(before.exercises().stream().anyMatch(e->!seenItems.contains(e.id())&&e.sets().stream().anyMatch(s->s.status()!=SetStatus.PENDING))) throw invalid();
        return new Preview(before,new Session(before.id(),before.planId(),before.name(),before.notes(),before.status(),before.version(),before.startedAt(),
            before.endedAt(),before.serverNow(),List.copyOf(after),before.rests(),before.pauses()));
    }

    @Override
    public Session applyAdjustment(UUID user,UUID workout,UUID operation,Instant at,Adjustment input) {
        users.lockExisting(user);
        String kind="ADJUST:"+workout;
        if(replay(user,operation,kind,input)!=null) return session(user,workout);
        var preview=previewAdjustment(user,workout,input);
        for(var id:input.exercises().stream().map(AdjustedItem::exerciseId).distinct().sorted().toList()) storage.lock(id);
        for(var item:input.exercises()) requireActive(user,item.exerciseId(),item.recordType());
        var w=ownedWorkout(user,workout); eventTime(at,w.lastEventAt);
        var items=workoutItems(workout); var grouped=actualSets(items);
        var keptItems=input.exercises().stream().map(AdjustedItem::workoutExerciseId).filter(Objects::nonNull).collect(Collectors.toSet());
        var keptSets=input.exercises().stream().flatMap(e->e.sets().stream()).map(AdjustedSet::setId).filter(Objects::nonNull).collect(Collectors.toSet());
        for(var e:items) {
            if(!keptItems.contains(e.id)) workoutExercises.deleteById(e.id);
            else for(var s:grouped.getOrDefault(e.id,List.of())) if(!keptSets.contains(s.id)) workoutSets.deleteById(s.id);
        }
        for(int i=0;i<preview.after().exercises().size();i++) {
            var proposed=preview.after().exercises().get(i);
            var e=proposed.id()==null?new WorkoutExercise():findItem(items,proposed.id());
            boolean fresh=e.id==null;
            if(fresh) { e.id=UUID.randomUUID(); e.workoutId=workout; }
            e.exerciseId=proposed.exerciseId(); e.position=i; e.name=proposed.name(); e.recordType=proposed.recordType();
            e.restSeconds=proposed.restSeconds(); e.notes=proposed.notes(); e.snapshot=json.writeValueAsString(proposed.snapshot());
            if(fresh) workoutExercises.insert(e); else workoutExercises.updateById(e);
            var oldSets=grouped.getOrDefault(e.id,List.of());
            for(var target:proposed.sets()) {
                if(target.id()==null) addWorkoutSet(e,target.position(),new Target(target.target(),target.restSeconds()));
                else {
                    var s=findSet(oldSets,target.id()); s.position=target.position();
                    if(s.status==SetStatus.PENDING) {
                        var v=target.target();
                        workoutSets.update(null,Wrappers.lambdaUpdate(WorkoutSet.class).eq(WorkoutSet::getId,s.id)
                            .set(WorkoutSet::getPosition,s.position).set(WorkoutSet::getTargetReps,v.reps()).set(WorkoutSet::getTargetWeight,v.weight())
                            .set(WorkoutSet::getTargetDurationSeconds,v.durationSeconds()).set(WorkoutSet::getTargetDistanceMeters,v.distanceMeters())
                            .set(WorkoutSet::getRestSeconds,target.restSeconds()));
                    } else workoutSets.updateById(s);
                }
            }
        }
        if(preview.after().exercises().stream().flatMap(e->e.sets().stream()).noneMatch(s->s.status()==SetStatus.PENDING||s.status()==SetStatus.RUNNING)) closeRest(w,at,null);
        w.version++; w.lastEventAt=at; w.receivedAt=clock.instant(); workouts.updateById(w);
        remember(user,operation,kind,input,workout,at);
        return session(user,workout);
    }

    private void capacity(UUID user) {
        if(plans.selectCount(Wrappers.lambdaQuery(TrainingPlan.class).eq(TrainingPlan::getUserId,user))>=10)
            throw conflict("TRAINING_PLAN_LIMIT","problem.trainingPlanLimit");
    }
    private TrainingPlan ownedPlan(UUID user,UUID id) {
        var p=plans.selectOne(Wrappers.lambdaQuery(TrainingPlan.class).eq(TrainingPlan::getId,id).eq(TrainingPlan::getUserId,user));
        if(p==null) throw missing(); return p;
    }
    private Workout ownedWorkout(UUID user,UUID id) {
        var w=workouts.selectOne(Wrappers.lambdaQuery(Workout.class).eq(Workout::getId,id).eq(Workout::getUserId,user));
        if(w==null) throw missing(); return w;
    }
    private Workout currentRow(UUID user) {
        return workouts.selectOne(Wrappers.lambdaQuery(Workout.class).eq(Workout::getUserId,user)
            .in(Workout::getStatus,WorkoutStatus.IN_PROGRESS,WorkoutStatus.PAUSED));
    }
    private List<TrainingPlanExercise> planItems(UUID id) {
        return planExercises.selectList(Wrappers.lambdaQuery(TrainingPlanExercise.class).eq(TrainingPlanExercise::getPlanId,id).orderByAsc(TrainingPlanExercise::getPosition));
    }
    private Map<UUID,List<TrainingPlanSet>> targetSets(List<TrainingPlanExercise> items) {
        if(items.isEmpty()) return Map.of();
        return planSets.selectList(Wrappers.lambdaQuery(TrainingPlanSet.class).in(TrainingPlanSet::getPlanExerciseId,items.stream().map(e->e.id).toList())
            .orderByAsc(TrainingPlanSet::getPosition)).stream().collect(Collectors.groupingBy(s->s.planExerciseId));
    }
    private List<WorkoutExercise> workoutItems(UUID id) {
        return workoutExercises.selectList(Wrappers.lambdaQuery(WorkoutExercise.class).eq(WorkoutExercise::getWorkoutId,id).orderByAsc(WorkoutExercise::getPosition));
    }
    private Map<UUID,List<WorkoutSet>> actualSets(List<WorkoutExercise> items) {
        if(items.isEmpty()) return Map.of();
        return workoutSets.selectList(Wrappers.lambdaQuery(WorkoutSet.class).in(WorkoutSet::getWorkoutExerciseId,items.stream().map(e->e.id).toList())
            .orderByAsc(WorkoutSet::getPosition)).stream().collect(Collectors.groupingBy(s->s.workoutExerciseId));
    }
    private List<WorkoutRest> restRows(UUID id) { return rests.selectList(Wrappers.lambdaQuery(WorkoutRest.class).eq(WorkoutRest::getWorkoutId,id).orderByAsc(WorkoutRest::getStartedAt)); }
    private List<WorkoutPause> pauseRows(UUID id) { return pauses.selectList(Wrappers.lambdaQuery(WorkoutPause.class).eq(WorkoutPause::getWorkoutId,id).orderByAsc(WorkoutPause::getStartedAt)); }
    private List<Detail> resolveAll(UUID user,List<PlanItemInput> inputs,Map<UUID,TrainingPlanExercise> old) {
        if(inputs.size()>50) throw invalid();
        for(var id:inputs.stream().map(PlanItemInput::exerciseId).distinct().sorted().toList()) storage.lock(id);
        return inputs.stream().map(i->resolve(user,i,old.get(i.exerciseId()))).toList();
    }
    private Detail resolve(UUID user,PlanItemInput input,TrainingPlanExercise old) {
        var current=catalog.planningDetail(user,input.exerciseId());
        if(current.isEmpty()&&old==null) throw conflict("TRAINING_EXERCISE_UNAVAILABLE","problem.trainingExerciseUnavailable");
        var detail=current.orElseGet(()->snapshot(old.snapshot));
        if(detail.recordType()!=input.recordType()) throw conflict("TRAINING_TYPE_CHANGED","problem.trainingTypeChanged");
        if(input.sets().isEmpty()||input.sets().size()>30) throw invalid();
        for(var target:input.sets()) validateValues(input.recordType(),target.values(),false);
        return detail;
    }
    private void requireActive(UUID user,UUID id,RecordType type) {
        Detail d;
        try { d=catalog.detail(user,id); } catch(ApiProblem ex) {
            if(ex.status!=404) throw ex; throw conflict("TRAINING_EXERCISE_UNAVAILABLE","problem.trainingExerciseUnavailable");
        }
        if(d.status()!=Status.ACTIVE) throw conflict("TRAINING_EXERCISE_UNAVAILABLE","problem.trainingExerciseUnavailable");
        if(d.recordType()!=type) throw conflict("TRAINING_TYPE_CHANGED","problem.trainingTypeChanged");
    }
    private void addPlanExercise(UUID plan,int position,PlanItemInput input,Detail detail) {
        var e=new TrainingPlanExercise(); e.id=UUID.randomUUID(); e.planId=plan; e.exerciseId=input.exerciseId(); e.position=position;
        e.name=detail.name(); e.recordType=input.recordType(); e.snapshot=json.writeValueAsString(detail); e.restSeconds=input.restSeconds(); e.notes=clean(input.notes());
        planExercises.insert(e);
        for(int i=0;i<input.sets().size();i++) {
            var target=input.sets().get(i); var values=values(target.values());
            var s=new TrainingPlanSet(); s.id=UUID.randomUUID(); s.planExerciseId=e.id; s.position=i;
            s.reps=values.reps(); s.weight=values.weight(); s.durationSeconds=values.durationSeconds(); s.distanceMeters=values.distanceMeters();
            s.restSeconds=target.restSeconds(); planSets.insert(s);
        }
    }
    private void addWorkoutSet(WorkoutExercise e,int position,Target target) {
        var v=values(target.values()); var s=new WorkoutSet(); s.id=UUID.randomUUID(); s.workoutExerciseId=e.id; s.position=position;
        s.status=SetStatus.PENDING; s.targetReps=v.reps(); s.targetWeight=v.weight(); s.targetDurationSeconds=v.durationSeconds();
        s.targetDistanceMeters=v.distanceMeters(); s.restSeconds=target.restSeconds()==null?e.restSeconds:target.restSeconds(); workoutSets.insert(s);
    }
    private Target target(TrainingPlanSet s) { return new Target(new Values(s.reps,s.weight,s.durationSeconds,s.distanceMeters),s.restSeconds); }
    private Detail snapshot(String value) { return json.readValue(value,Detail.class); }
    private static Values values(Values v) { return v==null?new Values(null,null,null,null):v; }
    private static boolean sameValues(Values left,Values right) {
        return Objects.equals(left.reps(),right.reps())&&sameNumber(left.weight(),right.weight())
            &&sameNumber(left.durationSeconds(),right.durationSeconds())&&sameNumber(left.distanceMeters(),right.distanceMeters());
    }
    private static boolean sameNumber(BigDecimal left,BigDecimal right) { return left==null?right==null:right!=null&&left.compareTo(right)==0; }
    static void validateValues(RecordType type,Values input,boolean actual) {
        var v=values(input);
        boolean reps=Set.of(RecordType.WEIGHT_REPS,RecordType.BODYWEIGHT_REPS,RecordType.ASSISTED_REPS).contains(type);
        boolean weight=Set.of(RecordType.WEIGHT_REPS,RecordType.ASSISTED_REPS,RecordType.WEIGHT_DURATION).contains(type);
        boolean duration=Set.of(RecordType.DURATION,RecordType.WEIGHT_DURATION,RecordType.DISTANCE_DURATION).contains(type);
        boolean distance=type==RecordType.DISTANCE_DURATION;
        if((!reps&&v.reps()!=null)||(!weight&&v.weight()!=null)||(!duration&&v.durationSeconds()!=null)||(!distance&&v.distanceMeters()!=null)
            ||(actual&&((reps&&v.reps()==null)||(weight&&v.weight()==null)||(duration&&v.durationSeconds()==null)||(distance&&v.distanceMeters()==null)))) throw invalid();
        if(v.reps()!=null&&(v.reps()<1||v.reps()>100000)) throw invalid();
        if(v.weight()!=null&&(v.weight().signum()<0||v.weight().compareTo(new BigDecimal("100000"))>0||v.weight().scale()>3)) throw invalid();
        if(v.durationSeconds()!=null&&(v.durationSeconds().signum()<=0||v.durationSeconds().compareTo(new BigDecimal("604800"))>0||v.durationSeconds().scale()>3)) throw invalid();
        if(v.distanceMeters()!=null&&(v.distanceMeters().signum()<=0||v.distanceMeters().compareTo(new BigDecimal("10000000"))>0||v.distanceMeters().scale()>3)) throw invalid();
    }
    private static WorkoutSet findSet(List<WorkoutSet> all,UUID id) { return all.stream().filter(s->s.id.equals(id)).findFirst().orElseThrow(TrainingService::invalid); }
    private static WorkoutExercise findItem(List<WorkoutExercise> all,UUID id) { return all.stream().filter(e->e.id.equals(id)).findFirst().orElseThrow(TrainingService::invalid); }
    private void closePause(Workout w,Instant at) {
        for(var p:pauseRows(w.id)) if(p.endedAt==null) { p.endedAt=at; pauses.updateById(p); }
    }
    private void closeRest(Workout w,Instant at,UUID next) {
        for(var r:restRows(w.id)) if(r.endedAt==null) {
            r.endedAt=at; r.beforeSetId=next;
            r.actualSeconds=activeSeconds(r.startedAt,at,pauseRows(w.id).stream().map(p->new Pause(p.id,p.startedAt,p.endedAt)).toList());
            rests.updateById(r);
        }
    }
    static BigDecimal activeSeconds(Instant start,Instant end,List<Pause> pauses) {
        long millis=Duration.between(start,end).toMillis();
        for(var p:pauses) {
            Instant left=p.startedAt().isAfter(start)?p.startedAt():start;
            Instant right=p.endedAt()==null||p.endedAt().isAfter(end)?end:p.endedAt();
            if(right.isAfter(left)) millis-=Duration.between(left,right).toMillis();
        }
        return BigDecimal.valueOf(Math.max(0,millis),3);
    }
    private void eventTime(Instant at,Instant previous) {
        if(at==null||at.isAfter(clock.instant().plusSeconds(5))||(previous!=null&&at.isBefore(previous)))
            throw conflict("TRAINING_TIME_INVALID","problem.trainingTimeInvalid");
    }
    private static void version(long current,long expected) {
        if(current!=expected) throw conflict("TRAINING_VERSION_CONFLICT","problem.trainingVersionConflict");
    }
    private TrainingOperation replay(UUID user,UUID id,String kind,Object input) {
        var op=operations.selectById(id);
        if(op!=null&&(!op.userId.equals(user)||!op.kind.equals(kind)||!op.requestHash.equals(hash(input))))
            throw conflict("TRAINING_OPERATION_CONFLICT","problem.trainingOperationConflict");
        return op;
    }
    private void remember(UUID user,UUID id,String kind,Object input,UUID resource,Instant at) {
        var op=new TrainingOperation(); op.id=id; op.userId=user; op.kind=kind; op.resourceId=resource;
        op.requestHash=hash(input); op.occurredAt=at; op.receivedAt=clock.instant(); operations.insert(op);
    }
    private String hash(Object input) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(json.writeValueAsString(input).getBytes(StandardCharsets.UTF_8))); }
        catch(NoSuchAlgorithmException ex) { throw new IllegalStateException(ex); }
    }
    private static String clean(String s) { return s==null?"":s.strip(); }
    private static ApiProblem missing() { return new ApiProblem(404,"TRAINING_NOT_FOUND","problem.trainingNotFound"); }
    private static ApiProblem invalid() { return new ApiProblem(400,"TRAINING_INVALID","problem.trainingInvalid"); }
    private static ApiProblem conflict(String code,String key) { return new ApiProblem(409,code,key); }
}
