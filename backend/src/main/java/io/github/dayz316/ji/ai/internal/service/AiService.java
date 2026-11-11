package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import io.github.dayz316.ji.ai.internal.entity.*;
import io.github.dayz316.ji.ai.internal.mapper.*;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.membership.api.MembershipQueries;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.dao.DataIntegrityViolationException;
import java.time.*;
import java.util.*;
import static io.github.dayz316.ji.ai.internal.service.AiModels.*;

@Service
public class AiService {
    private static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    private final AiConnectionMapper connections;
    private final AiSelectionMapper selections;
    private final AiDailyUsageMapper usage;
    private final AiDailyBudgetMapper budgets;
    private final UserDirectory users;
    private final MembershipQueries membership;
    private final Environment env;
    private final Clock clock;
    private final TransactionTemplate tx;
    private final AiUpstream upstream;
    public AiService(AiConnectionMapper connections, AiSelectionMapper selections, AiDailyUsageMapper usage,
                     AiDailyBudgetMapper budgets, UserDirectory users, MembershipQueries membership, Environment env,
                     Clock clock, PlatformTransactionManager manager, AiUpstream upstream) {
        this.connections=connections; this.selections=selections; this.usage=usage; this.budgets=budgets;
        this.users=users; this.membership=membership; this.env=env; this.clock=clock;
        this.tx=new TransactionTemplate(manager); this.upstream=upstream;
    }
    static ApiProblem problem(int status, String code) { return new ApiProblem(status, code, "problem.ai."+code); }
    private CredentialCipher cipher() {
        try { return new CredentialCipher(env.getProperty("AI_ENCRYPTION_KEY", "")); }
        catch (IllegalStateException e) { throw problem(503,"AI_KEY_UNAVAILABLE"); }
    }
    private String value(String key) { return env.getProperty(key,"").strip(); }
    private boolean builtinEnabled() {
        return env.getProperty("AI_BUILTIN_ENABLED", Boolean.class, false)
            && !value("AI_BUILTIN_BASE_URL").isEmpty() && !value("AI_BUILTIN_API_KEY").isEmpty()
            && !value("AI_BUILTIN_MODEL").isEmpty();
    }
    private AiConnection owned(UUID user, UUID id) {
        if (id == null) throw problem(400,"AI_INVALID");
        var c=connections.selectOne(new QueryWrapper<AiConnection>().eq("user_id",user).eq("id",id));
        if(c==null) throw problem(404,"AI_CONNECTION_NOT_FOUND");
        return c;
    }
    private Connection view(AiConnection c) {
        return new Connection(c.id,c.name,c.baseUrl,c.model,true,c.checkedAt,c.checkedModel,c.checkDurationMs,c.iconData);
    }
    public Settings settings(UUID user) {
        var s=selections.selectOne(new QueryWrapper<AiSelection>().eq("user_id",user));
        return new Settings(s==null ? new Selection(Source.BUILTIN,null)
            : new Selection(s.source==0 ? Source.BUILTIN : Source.BYOK,s.connectionId),
            new Builtin(builtinEnabled(),env.getProperty("AI_BUILTIN_NAME","迹内置 AI"),value("AI_BUILTIN_MODEL")),
            connections.selectList(new QueryWrapper<AiConnection>().eq("user_id",user).orderByAsc("created_at")).stream().map(this::view).toList(),
            List.of(new Preset("deepseek","DeepSeek","https://api.deepseek.com"),new Preset("custom","自定义","")));
    }
    /** Saves the connection, then looks up the provider logo for a new or moved endpoint. */
    public Connection save(UUID user, UUID id, Input input) {
        String url;
        try { url=PublicEndpoint.parse(input.baseUrl().strip(), env.getProperty("AI_ALLOW_LOCAL_API", Boolean.class, false)).normalize().toString().replaceAll("/+$",""); }
        catch(IllegalArgumentException e) { throw problem(400,"AI_ENDPOINT_INVALID"); }
        String key=input.apiKey()==null ? "" : input.apiKey().strip();
        if(key.chars().anyMatch(ch -> ch < 33 || ch > 126)) throw problem(400,"AI_INVALID");
        var saved=tx.execute(status -> {
            users.lockExisting(user);
            var c=id==null ? new AiConnection() : owned(user,id);
            boolean addressChanged=id==null || !url.equals(c.baseUrl);
            if(addressChanged && key.isEmpty()) throw problem(400,"AI_KEY_REQUIRED");
            var crypt=cipher();
            if(id==null) { c.id=UUID.randomUUID(); c.userId=user; c.createdAt=clock.instant(); }
            boolean changed=addressChanged || !input.model().strip().equals(c.model) || !key.isEmpty();
            c.name=input.name().strip(); c.baseUrl=url; c.model=input.model().strip(); c.updatedAt=clock.instant();
            if(addressChanged) c.iconData=null;
            if(c.name.isEmpty() || c.model.isEmpty()) throw problem(400,"AI_INVALID");
            if(!key.isEmpty()) {
                var encrypted=crypt.encrypt(user,c.id,key);
                c.keyVersion=encrypted.version(); c.keyNonce=encrypted.nonce(); c.keyCiphertext=encrypted.ciphertext();
            }
            if(changed) { c.checkedAt=null; c.checkedModel=null; c.checkDurationMs=null; }
            if(id==null) connections.insert(c);
            else connections.update(c,new UpdateWrapper<AiConnection>().eq("user_id",user).eq("id",id)
                .set(changed,"checked_at",null).set(changed,"checked_model",null).set(changed,"check_duration_ms",null)
                .set(addressChanged,"icon_data",null));
            return new Saved(c,addressChanged);
        });
        // The lookup stays outside the transaction and a failure only leaves the connection without a logo.
        if(saved.refreshIcon()) {
            String icon=upstream.fetchIcon(url);
            if(icon!=null) {
                tx.executeWithoutResult(status -> connections.update(null,new UpdateWrapper<AiConnection>()
                    .eq("user_id",user).eq("id",saved.row().id).set("icon_data",icon)));
                saved.row().iconData=icon;
            }
        }
        return view(saved.row());
    }
    private record Saved(AiConnection row,boolean refreshIcon) {}
    /** Fills a missing logo for an existing connection; the settings page calls this once per load. */
    public Icon refreshIcon(UUID user,UUID id) {
        var c=owned(user,id);
        String icon=upstream.fetchIcon(c.baseUrl);
        if(icon!=null) tx.executeWithoutResult(status -> connections.update(null,new UpdateWrapper<AiConnection>()
            .eq("user_id",user).eq("id",id).set("icon_data",icon)));
        return new Icon(icon);
    }
    public void delete(UUID user,UUID id) {
        tx.executeWithoutResult(status -> {
            users.lockExisting(user); owned(user,id);
            selections.update(null,new UpdateWrapper<AiSelection>().eq("user_id",user).eq("connection_id",id)
                .set("source",0).set("connection_id",null));
            connections.delete(new QueryWrapper<AiConnection>().eq("user_id",user).eq("id",id));
        });
    }
    public void select(UUID user,Selection selection) {
        tx.executeWithoutResult(status -> {
            users.lockExisting(user);
            if(selection.source()==Source.BYOK) owned(user,selection.connectionId());
            else if(selection.connectionId()!=null) throw problem(400,"AI_INVALID");
            var row=selections.selectOne(new QueryWrapper<AiSelection>().eq("user_id",user));
            if(row==null) { row=new AiSelection(); row.userId=user; row.source=selection.source().code(); row.connectionId=selection.connectionId(); selections.insert(row); }
            else selections.update(null,new UpdateWrapper<AiSelection>().eq("user_id",user)
                .set("source",selection.source().code()).set("connection_id",selection.connectionId()));
        });
    }
    private Long limit(String key) {
        String text=value(key); if(text.isEmpty()) return null;
        try { long n=Long.parseLong(text); if(n<0) throw new NumberFormatException(); return n; }
        catch(NumberFormatException e) { throw problem(503,"AI_LIMIT_INVALID"); }
    }
    private Long limit(UUID user,Source source) {
        Long personal=limit("AI_LIMIT_USER_"+user.toString().replace('-','_').toUpperCase(Locale.ROOT)+"_"+source);
        return personal!=null ? personal : limit("AI_LIMIT_"+membership.current(user).tier()+"_"+source);
    }
    private LocalDate today() { return LocalDate.now(clock.withZone(ZONE)); }
    private QueryWrapper<AiDailyUsage> usageQuery(UUID user,Source source,LocalDate date) {
        return new QueryWrapper<AiDailyUsage>().eq("user_id",user).eq("source",source.code()).eq("usage_date",date);
    }
    private LocalDate reserve(UUID user,Source source) {
        LocalDate date=today(); Long userLimit=limit(user,source);
        Long globalLimit=source==Source.BUILTIN ? limit("AI_LIMIT_BUILTIN_GLOBAL") : null;
        if(source==Source.BUILTIN) {
            try { tx.executeWithoutResult(s -> {
                if(budgets.selectCount(new QueryWrapper<AiDailyBudget>().eq("usage_date",date))==0) {
                    var b=new AiDailyBudget(); b.usageDate=date; b.attempts=0L; budgets.insert(b);
                }
            }); } catch(DataIntegrityViolationException ignored) { /* Another instance created this day's counter. */ }
        }
        tx.executeWithoutResult(s -> {
            AiDailyBudget b=null;
            if(source==Source.BUILTIN) {
                b=budgets.selectOne(new QueryWrapper<AiDailyBudget>().eq("usage_date",date).last("FOR UPDATE"));
                if(globalLimit!=null && b.attempts>=globalLimit) throw problem(429,"AI_QUOTA_EXCEEDED");
            }
            users.lockExisting(user);
            var row=usage.selectOne(usageQuery(user,source,date));
            long attempts=row==null ? 0 : row.attempts;
            if(userLimit!=null && attempts>=userLimit) throw problem(429,"AI_QUOTA_EXCEEDED");
            if(row==null) {
                row=new AiDailyUsage(); row.userId=user; row.source=source.code(); row.usageDate=date;
                row.attempts=1L; row.successes=0L; row.failures=0L; usage.insert(row);
            } else usage.update(null,new UpdateWrapper<AiDailyUsage>().eq("user_id",user).eq("source",source.code())
                .eq("usage_date",date).set("attempts",attempts+1));
            if(b!=null) budgets.update(null,new UpdateWrapper<AiDailyBudget>().eq("usage_date",date).set("attempts",b.attempts+1));
        });
        return date;
    }
    private void finish(UUID user,Source source,LocalDate date,boolean ok,Long input,Long output) {
        tx.executeWithoutResult(s -> {
            users.lockExisting(user); var row=usage.selectOne(usageQuery(user,source,date));
            if(row==null) return;
            var update=new UpdateWrapper<AiDailyUsage>().eq("user_id",user).eq("source",source.code()).eq("usage_date",date)
                .set("successes",row.successes+(ok?1:0)).set("failures",row.failures+(ok?0:1));
            if(input!=null) update.set("input_tokens",(row.inputTokens==null?0:row.inputTokens)+input);
            if(output!=null) update.set("output_tokens",(row.outputTokens==null?0:row.outputTokens)+output);
            usage.update(null,update);
        });
    }
    private record Resolved(String url,String key,String model,AiConnection connection) {
        @Override public String toString() { return "AI target [redacted]"; }
    }
    private Resolved resolve(UUID user,Target target) {
        if(target.source()==Source.BUILTIN) {
            if(target.connectionId()!=null) throw problem(400,"AI_INVALID");
            if(!builtinEnabled()) throw problem(503,"AI_NOT_CONFIGURED");
            return new Resolved(value("AI_BUILTIN_BASE_URL").replaceAll("/+$",""),value("AI_BUILTIN_API_KEY"),value("AI_BUILTIN_MODEL"),null);
        }
        var c=owned(user,target.connectionId());
        try { return new Resolved(c.baseUrl,cipher().decrypt(user,c.id,new CredentialCipher.Encrypted(c.keyVersion,c.keyNonce,c.keyCiphertext)),c.model,c); }
        catch(IllegalStateException e) { throw problem(503,"AI_KEY_UNAVAILABLE"); }
    }
    public List<String> models(UUID user,Target target) {
        long deadline=System.nanoTime()+6_000_000_000L;
        var resolved=resolve(user,target); upstream.validate(resolved.url,deadline);
        var date=reserve(user,target.source());
        AiUpstream.Result result;
        try { result=upstream.call(resolved.url,resolved.key,resolved.model,false,deadline); }
        catch(RuntimeException e) { finish(user,target.source(),date,false,null,null); throw e; }
        finish(user,target.source(),date,true,null,null);
        return result.models();
    }
    public Check check(UUID user,Target target) {
        var resolved=resolve(user,target);
        long deadline=System.nanoTime()+(resolved.url.regionMatches(true,0,"http://",0,7)?120_000_000_000L:20_000_000_000L);
        upstream.validate(resolved.url,deadline);
        var date=reserve(user,target.source()); long start=System.nanoTime();
        AiUpstream.Result result;
        try { result=upstream.call(resolved.url,resolved.key,resolved.model,true,deadline); }
        catch(RuntimeException e) { finish(user,target.source(),date,false,null,null); throw e; }
        finish(user,target.source(),date,true,result.input(),result.output());
        long duration=(System.nanoTime()-start)/1_000_000; var now=clock.instant();
        if(resolved.connection!=null) tx.executeWithoutResult(s -> {
            users.lockExisting(user); var c=resolved.connection;
            connections.update(null,new UpdateWrapper<AiConnection>().eq("id",c.id).eq("user_id",user)
                .eq("key_nonce",c.keyNonce).eq("base_url",c.baseUrl).eq("model",c.model)
                .set("checked_at",now).set("checked_model",c.model).set("check_duration_ms",duration));
        });
        return new Check(resolved.model,duration,now);
    }

    public Target selectedTarget(UUID user) {
        var s=settings(user).selection();
        return new Target(s.source(),s.connectionId());
    }

    /** Every actual generation is charged once; decoding failures also retain the attempt. */
    public <T> T generate(UUID user,Target target,List<AiUpstream.Message> messages,long deadline,
        java.util.function.Function<String,T> decode) {
        var resolved=resolve(user,target);
        upstream.validate(resolved.url,deadline);
        var date=reserve(user,target.source());
        AiUpstream.Completion reply=null;
        try {
            reply=upstream.complete(resolved.url,resolved.key,resolved.model,messages,deadline);
            T result=decode.apply(reply.content());
            finish(user,target.source(),date,true,reply.input(),reply.output());
            return result;
        } catch(RuntimeException e) {
            finish(user,target.source(),date,false,reply==null?null:reply.input(),reply==null?null:reply.output());
            throw e;
        }
    }
    public AiUpstream.AgentCompletion agentGenerate(UUID user,Target target,List<java.util.Map<String,Object>> messages,List<Object> tools,long deadline) {
        return agentGenerate(user,target,messages,tools,deadline,null);
    }
    public AiUpstream.AgentCompletion agentGenerate(UUID user,Target target,List<java.util.Map<String,Object>> messages,List<Object> tools,long deadline,java.util.function.Consumer<String> text) {
        var resolved=resolve(user,target);
        upstream.validate(resolved.url,deadline);
        var date=reserve(user,target.source());
        AiUpstream.AgentCompletion reply=null;
        try {
            reply=text==null?upstream.agentComplete(resolved.url,resolved.key,resolved.model,messages,tools,deadline):upstream.agentStream(resolved.url,resolved.key,resolved.model,messages,tools,deadline,text);
            finish(user,target.source(),date,true,reply.input(),reply.output()); return reply;
        } catch(RuntimeException ex) {
            finish(user,target.source(),date,false,reply==null?null:reply.input(),reply==null?null:reply.output()); throw ex;
        }
    }

    public List<Usage> usage(UUID user) {
        var date=today(); var resets=date.plusDays(1).atStartOfDay(ZONE).toInstant();
        Long globalLimit=limit("AI_LIMIT_BUILTIN_GLOBAL");
        var budget=budgets.selectOne(new QueryWrapper<AiDailyBudget>().eq("usage_date",date));
        return Arrays.stream(Source.values()).map(source -> {
            var row=usage.selectOne(usageQuery(user,source,date));
            return new Usage(source,row==null?0:row.attempts,row==null?0:row.successes,row==null?0:row.failures,
                row==null?null:row.inputTokens,row==null?null:row.outputTokens,limit(user,source),
                source==Source.BUILTIN?globalLimit:null,source==Source.BUILTIN?(budget==null?0L:budget.attempts):null,resets);
        }).toList();
    }
    public void cleanup() {
        LocalDate cutoff=today().minusDays(90);
        tx.executeWithoutResult(s -> {
            var rows=usage.selectList(new QueryWrapper<AiDailyUsage>().lt("usage_date",cutoff).last("LIMIT 500 FOR UPDATE SKIP LOCKED"));
            for(var row:rows) usage.delete(usageQuery(row.userId,row.source==0?Source.BUILTIN:Source.BYOK,row.usageDate));
            var days=budgets.selectList(new QueryWrapper<AiDailyBudget>().lt("usage_date",cutoff).last("LIMIT 500 FOR UPDATE SKIP LOCKED"));
            for(var row:days) budgets.delete(new QueryWrapper<AiDailyBudget>().eq("usage_date",row.usageDate));
        });
    }
}
