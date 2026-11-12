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
import java.net.URI;
import java.time.*;
import java.util.*;
import static io.github.dayz316.ji.ai.internal.service.AiModels.*;

@Service
public class AiService {
    private static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    private final AiConnectionMapper connections;
    private final AiSelectionMapper selections;
    private final AiDailyUsageMapper usage;
    private final AiConnectionUsageMapper connectionUsage;
    private final AiDailyBudgetMapper budgets;
    private final UserDirectory users;
    private final MembershipQueries membership;
    private final Environment env;
    private final Clock clock;
    private final TransactionTemplate tx;
    private final AiUpstream upstream;
    private final AiQuotaService quotas;
    public AiService(AiConnectionMapper connections, AiSelectionMapper selections, AiDailyUsageMapper usage,
                     AiConnectionUsageMapper connectionUsage, AiDailyBudgetMapper budgets, UserDirectory users,
                     MembershipQueries membership, Environment env, Clock clock, PlatformTransactionManager manager,
                     AiUpstream upstream, AiQuotaService quotas) {
        this.connections=connections; this.selections=selections; this.usage=usage; this.connectionUsage=connectionUsage;
        this.budgets=budgets; this.users=users; this.membership=membership; this.env=env; this.clock=clock;
        this.tx=new TransactionTemplate(manager); this.upstream=upstream; this.quotas=quotas;
    }
    static ApiProblem problem(int status, String code) { return new ApiProblem(status, code, "problem.ai."+code); }
    private CredentialCipher cipher() {
        try { return new CredentialCipher(env.getProperty("AI_ENCRYPTION_KEY", "")); }
        catch (IllegalStateException e) { throw problem(503,"AI_KEY_UNAVAILABLE"); }
    }
    private String value(String key) { return env.getProperty(key,"").strip(); }
    private boolean allowLocal() { return env.getProperty("AI_ALLOW_LOCAL_API", Boolean.class, false); }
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
    private static Protocol protocol(AiConnection c) {
        if(c.protocol==null) return Protocol.CHAT_COMPLETIONS;
        try { return Protocol.from(c.protocol); } catch(IllegalArgumentException e) { return Protocol.CHAT_COMPLETIONS; }
    }
    private Connection view(AiConnection c) {
        return new Connection(c.id,c.name,c.baseUrl,c.model,true,c.checkedAt,c.checkedModel,c.checkDurationMs,c.iconData,
            c.provider==null?"custom":c.provider,protocol(c),c.modelCatalogUrl);
    }
    public Settings settings(UUID user) {
        var s=selections.selectOne(new QueryWrapper<AiSelection>().eq("user_id",user));
        return new Settings(s==null ? new Selection(Source.BUILTIN,null)
            : new Selection(s.source==0 ? Source.BUILTIN : Source.BYOK,s.connectionId),
            new Builtin(builtinEnabled(),env.getProperty("AI_BUILTIN_NAME","迹内置 AI"),value("AI_BUILTIN_MODEL")),
            connections.selectList(new QueryWrapper<AiConnection>().eq("user_id",user).orderByAsc("created_at")).stream().map(this::view).toList(),
            AiPresets.all().stream().map(p -> new Preset(p.id(),p.provider(),p.name(),p.baseUrl(),p.protocol(),p.catalogUrl())).toList());
    }
    private URI endpoint(String text) {
        try { return PublicEndpoint.parse(text, allowLocal()); }
        catch(IllegalArgumentException e) { throw problem(400,"AI_ENDPOINT_INVALID"); }
    }
    private static String normalized(URI uri) { return uri.toString().replaceAll("/+$",""); }
    private static int port(URI uri) {
        if(uri.getPort()!=-1) return uri.getPort();
        return "https".equalsIgnoreCase(uri.getScheme())?443:80;
    }
    private static boolean sameOrigin(URI left,URI right) {
        return left.getScheme().equalsIgnoreCase(right.getScheme())
            && left.getHost().equalsIgnoreCase(right.getHost()) && port(left)==port(right);
    }
    /** The catalog is either the default sibling of the API prefix or an explicitly supplied same-origin URL. */
    private String catalogUrl(URI base,String override) {
        if(override==null||override.isBlank()) return AiPresets.catalogUrl(normalized(base));
        var catalog=endpoint(override.strip());
        if(!sameOrigin(base,catalog)) throw problem(400,"AI_ENDPOINT_INVALID");
        return normalized(catalog);
    }
    private static String key(String apiKey) {
        String text=apiKey==null?"":apiKey.strip();
        if(text.chars().anyMatch(ch -> ch < 33 || ch > 126)) throw problem(400,"AI_INVALID");
        return text;
    }
    /** Saves the connection, then looks up the provider logo for a new or moved endpoint. */
    public Connection save(UUID user, UUID id, Input input) {
        var base=endpoint(AiPresets.apiBaseUrl(input.baseUrl()));
        String url=normalized(base);
        String key=key(input.apiKey());
        Protocol protocol=input.protocol()==null?Protocol.CHAT_COMPLETIONS:input.protocol();
        String provider=AiPresets.provider(input.provider());
        String requestedCatalog=input.modelCatalogUrl()==null||input.modelCatalogUrl().isBlank()
            ? null : catalogUrl(base,input.modelCatalogUrl());
        String catalog=requestedCatalog!=null&&requestedCatalog.equals(url+"/models")?null:requestedCatalog;
        var saved=tx.execute(status -> {
            users.lockExisting(user);
            var c=id==null ? new AiConnection() : owned(user,id);
            boolean addressChanged=id==null || !url.equals(c.baseUrl);
            boolean protocolChanged=id!=null && protocol.code()!=protocol(c).code();
            boolean catalogChanged=!Objects.equals(catalog,c.modelCatalogUrl);
            if(addressChanged && key.isEmpty()) throw problem(400,"AI_KEY_REQUIRED");
            var crypt=cipher();
            if(id==null) { c.id=UUID.randomUUID(); c.userId=user; c.createdAt=clock.instant(); }
            String model=AiPresets.model(url,input.model());
            boolean changed=addressChanged || !model.equals(c.model) || !key.isEmpty()
                || protocolChanged || catalogChanged;
            c.name=input.name().strip(); c.baseUrl=url; c.model=model; c.updatedAt=clock.instant();
            c.provider=provider; c.protocol=protocol.code(); c.modelCatalogUrl=catalog;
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
                .set(addressChanged,"icon_data",null).set("model_catalog_url",catalog));
            return new Saved(c,addressChanged);
        });
        quotas.invalidate(user,saved.row().id);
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
            connectionUsage.update(null,new UpdateWrapper<AiConnectionUsage>()
                .eq("user_id",user).eq("connection_id",id).set("deleted",true));
            connections.delete(new QueryWrapper<AiConnection>().eq("user_id",user).eq("id",id));
        });
        quotas.invalidate(user,id);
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
    /** The connection/model attribution captured before the outbound request starts. */
    private record UsageTarget(String key,UUID connectionId,String name,String provider,String model,
                               RequestKind kind) {}
    private UsageTarget targetOf(Resolved resolved,RequestKind kind) {
        var connection=resolved.connection();
        String model=kind==RequestKind.MODELS?MODEL_QUERY:resolved.model();
        if(connection!=null)
            return new UsageTarget(connection.id.toString(),connection.id,connection.name,
                connection.provider==null?"custom":connection.provider,model,kind);
        return new UsageTarget("builtin",null,value("AI_BUILTIN_NAME"),"builtin",model,kind);
    }
    private QueryWrapper<AiConnectionUsage> detailQuery(UUID user,LocalDate date,Source source,UsageTarget target) {
        return new QueryWrapper<AiConnectionUsage>().eq("user_id",user).eq("usage_date",date)
            .eq("source",source.code()).eq("connection_key",target.key()).eq("model",target.model())
            .eq("request_kind",target.kind().code());
    }
    private QueryWrapper<AiConnectionUsage> detailQuery(AiConnectionUsage row) {
        return new QueryWrapper<AiConnectionUsage>().eq("user_id",row.userId).eq("usage_date",row.usageDate)
            .eq("source",row.source).eq("connection_key",row.connectionKey).eq("model",row.model)
            .eq("request_kind",row.requestKind);
    }
    private void reserveDetail(UUID user,LocalDate date,Source source,UsageTarget target) {
        var row=connectionUsage.selectOne(detailQuery(user,date,source,target));
        if(row==null) {
            row=new AiConnectionUsage(); row.userId=user; row.usageDate=date; row.source=source.code();
            row.connectionKey=target.key(); row.connectionId=target.connectionId(); row.connectionName=target.name();
            row.provider=target.provider(); row.model=target.model(); row.requestKind=target.kind().code();
            row.attempts=1L; row.successes=0L; row.failures=0L; row.unknownTokens=0L; row.deleted=false;
            connectionUsage.insert(row);
        } else connectionUsage.update(null,new UpdateWrapper<AiConnectionUsage>()
            .eq("user_id",user).eq("usage_date",date).eq("source",source.code())
            .eq("connection_key",target.key()).eq("model",target.model()).eq("request_kind",target.kind().code())
            .set("attempts",row.attempts+1).set("connection_name",target.name()).set("provider",target.provider())
            .set(target.connectionId()!=null,"connection_id",target.connectionId()));
    }
    private void finishDetail(UUID user,Source source,LocalDate date,boolean ok,Long input,Long output,
                              UsageTarget target) {
        var row=connectionUsage.selectOne(detailQuery(user,date,source,target));
        if(row==null) return;
        var update=new UpdateWrapper<AiConnectionUsage>().eq("user_id",user).eq("usage_date",date)
            .eq("source",source.code()).eq("connection_key",target.key()).eq("model",target.model())
            .eq("request_kind",target.kind().code())
            .set("successes",row.successes+(ok?1:0)).set("failures",row.failures+(ok?0:1));
        if(input!=null) update.set("input_tokens",(row.inputTokens==null?0:row.inputTokens)+input);
        if(output!=null) update.set("output_tokens",(row.outputTokens==null?0:row.outputTokens)+output);
        if(input==null||output==null) update.set("unknown_tokens",(row.unknownTokens==null?0:row.unknownTokens)+1);
        connectionUsage.update(null,update);
    }
    private LocalDate reserve(UUID user,Source source,UsageTarget target) {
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
            reserveDetail(user,date,source,target);
        });
        return date;
    }
    private void finish(UUID user,Source source,LocalDate date,boolean ok,Long input,Long output,UsageTarget target) {
        tx.executeWithoutResult(s -> {
            users.lockExisting(user); var row=usage.selectOne(usageQuery(user,source,date));
            if(row!=null) {
                var update=new UpdateWrapper<AiDailyUsage>().eq("user_id",user).eq("source",source.code()).eq("usage_date",date)
                    .set("successes",row.successes+(ok?1:0)).set("failures",row.failures+(ok?0:1));
                if(input!=null) update.set("input_tokens",(row.inputTokens==null?0:row.inputTokens)+input);
                if(output!=null) update.set("output_tokens",(row.outputTokens==null?0:row.outputTokens)+output);
                usage.update(null,update);
            }
            finishDetail(user,source,date,ok,input,output,target);
        });
    }
    private record Resolved(String url,String key,String model,Protocol protocol,String catalogUrl,
                            boolean catalogOverride,AiConnection connection) {
        @Override public String toString() { return "AI target [redacted]"; }
    }
    private Protocol builtinProtocol() {
        String text=value("AI_BUILTIN_PROTOCOL");
        if(text.isEmpty()) return Protocol.CHAT_COMPLETIONS;
        for(var p:Protocol.values()) if(p.name().equalsIgnoreCase(text)||String.valueOf(p.code()).equals(text)) return p;
        throw problem(503,"AI_NOT_CONFIGURED");
    }
    private Resolved resolve(UUID user,Target target) {
        if(target.source()==Source.BUILTIN) {
            if(target.connectionId()!=null) throw problem(400,"AI_INVALID");
            if(!builtinEnabled()) throw problem(503,"AI_NOT_CONFIGURED");
            String base=AiPresets.apiBaseUrl(value("AI_BUILTIN_BASE_URL"));
            String override=value("AI_BUILTIN_MODEL_CATALOG_URL");
            return new Resolved(base,value("AI_BUILTIN_API_KEY"),value("AI_BUILTIN_MODEL"),builtinProtocol(),
                catalogUrl(endpoint(base),override),!override.isEmpty(),null);
        }
        var c=owned(user,target.connectionId());
        try { return new Resolved(AiPresets.apiBaseUrl(c.baseUrl),cipher().decrypt(user,c.id,new CredentialCipher.Encrypted(c.keyVersion,c.keyNonce,c.keyCiphertext)),
            c.model,protocol(c),c.modelCatalogUrl==null?AiPresets.catalogUrl(c.baseUrl):c.modelCatalogUrl,
            c.modelCatalogUrl!=null,c); }
        catch(IllegalStateException e) { throw problem(503,"AI_KEY_UNAVAILABLE"); }
    }
    public List<String> models(UUID user,Target target) {
        long deadline=System.nanoTime()+6_000_000_000L;
        var resolved=resolve(user,target); upstream.validate(resolved.url,deadline);
        if(resolved.catalogOverride()) upstream.validate(resolved.catalogUrl(),deadline);
        var usageTarget=targetOf(resolved,RequestKind.MODELS);
        var date=reserve(user,target.source(),usageTarget);
        AiUpstream.Result result;
        try {
            result=(!resolved.catalogOverride()&&resolved.protocol()==Protocol.CHAT_COMPLETIONS)
                ? upstream.call(resolved.url,resolved.key,resolved.model,false,deadline)
                : new AiUpstream.Result(upstream.catalog(resolved.catalogUrl,resolved.key,resolved.protocol,deadline)
                    .stream().map(AiUpstream.ModelEntry::id).toList(),null,null);
        }
        catch(RuntimeException e) { finish(user,target.source(),date,false,null,null,usageTarget); throw e; }
        finish(user,target.source(),date,true,null,null,usageTarget);
        return result.models();
    }
    /** Discovers models for a configuration that has not been saved yet; temporary keys are never stored. */
    public ModelPreview preview(UUID user,PreviewInput input) {
        var base=endpoint(AiPresets.apiBaseUrl(input.baseUrl()));
        Protocol protocol=input.protocol()==null?Protocol.CHAT_COMPLETIONS:input.protocol();
        String key=key(input.apiKey());
        if(key.isEmpty()) {
            if(input.connectionId()==null) throw problem(400,"AI_KEY_REQUIRED");
            var saved=owned(user,input.connectionId());
            if(!sameOrigin(endpoint(saved.baseUrl),base)) throw problem(400,"AI_KEY_REQUIRED");
            try { key=cipher().decrypt(user,saved.id,new CredentialCipher.Encrypted(saved.keyVersion,saved.keyNonce,saved.keyCiphertext)); }
            catch(IllegalStateException e) { throw problem(503,"AI_KEY_UNAVAILABLE"); }
        }
        String catalog=catalogUrl(base,input.modelCatalogUrl());
        long deadline=System.nanoTime()+10_000_000_000L;
        upstream.validate(base.toString(),deadline); upstream.validate(catalog,deadline);
        var usageTarget=new UsageTarget("unsaved",null,"","custom",MODEL_QUERY,RequestKind.MODELS);
        var date=reserve(user,Source.BYOK,usageTarget);
        List<AiUpstream.ModelEntry> entries;
        try { entries=upstream.catalog(catalog,key,protocol,deadline); }
        catch(RuntimeException e) { finish(user,Source.BYOK,date,false,null,null,usageTarget); throw e; }
        finish(user,Source.BYOK,date,true,null,null,usageTarget);
        return new ModelPreview(entries.stream().map(entry -> {
            var hint=AiPresets.hint(base.toString(),entry.id());
            return new ModelOption(entry.id(),entry.name(),
                hint.map(AiPresets.ModelHint::protocol).orElse(null),
                hint.map(AiPresets.ModelHint::baseUrl).orElse(null));
        }).toList(),base.toString(),catalog);
    }
    public Check check(UUID user,Target target) {
        var resolved=resolve(user,target);
        long deadline=System.nanoTime()+(resolved.url.regionMatches(true,0,"http://",0,7)?120_000_000_000L:20_000_000_000L);
        upstream.validate(resolved.url,deadline);
        var usageTarget=targetOf(resolved,RequestKind.CHECK);
        var date=reserve(user,target.source(),usageTarget); long start=System.nanoTime();
        AiUpstream.Result result;
        try {
            result=AiPresets.isOpenCode(resolved.url)
                ? upstream.call(resolved.url,resolved.key,resolved.model,resolved.protocol,true,deadline,session(user,target,null))
                : resolved.protocol()==Protocol.CHAT_COMPLETIONS
                ? upstream.call(resolved.url,resolved.key,resolved.model,true,deadline)
                : upstream.call(resolved.url,resolved.key,resolved.model,resolved.protocol,true,deadline);
        }
        catch(RuntimeException e) { finish(user,target.source(),date,false,null,null,usageTarget); throw e; }
        finish(user,target.source(),date,true,result.input(),result.output(),usageTarget);
        long duration=(System.nanoTime()-start)/1_000_000; var now=clock.instant();
        if(resolved.connection!=null) tx.executeWithoutResult(s -> {
            users.lockExisting(user); var c=resolved.connection;
            var guard=new UpdateWrapper<AiConnection>().eq("id",c.id).eq("user_id",user)
                .eq("key_nonce",c.keyNonce).eq("base_url",c.baseUrl).eq("model",c.model)
                .eq("protocol",c.protocol==null?0:c.protocol);
            if(c.modelCatalogUrl==null) guard.isNull("model_catalog_url"); else guard.eq("model_catalog_url",c.modelCatalogUrl);
            connections.update(null,guard.set("checked_at",now).set("checked_model",c.model).set("check_duration_ms",duration));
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
        return generate(user,target,messages,deadline,decode,null);
    }
    public <T> T generate(UUID user,Target target,List<AiUpstream.Message> messages,long deadline,
        java.util.function.Function<String,T> decode,UUID conversation) {
        var resolved=resolve(user,target);
        upstream.validate(resolved.url,deadline);
        var usageTarget=targetOf(resolved,RequestKind.GENERATE);
        var date=reserve(user,target.source(),usageTarget);
        AiUpstream.Completion reply=null;
        try {
            reply=AiPresets.isOpenCode(resolved.url)
                ? upstream.complete(resolved.url,resolved.key,resolved.model,resolved.protocol,messages,deadline,session(user,target,conversation))
                : resolved.protocol()==Protocol.CHAT_COMPLETIONS
                ? upstream.complete(resolved.url,resolved.key,resolved.model,messages,deadline)
                : upstream.complete(resolved.url,resolved.key,resolved.model,resolved.protocol,messages,deadline);
            T result=decode.apply(reply.content());
            finish(user,target.source(),date,true,reply.input(),reply.output(),usageTarget);
            return result;
        } catch(RuntimeException e) {
            finish(user,target.source(),date,false,reply==null?null:reply.input(),reply==null?null:reply.output(),usageTarget);
            throw e;
        }
    }
    public AiUpstream.AgentCompletion agentGenerate(UUID user,Target target,List<java.util.Map<String,Object>> messages,List<Object> tools,long deadline) {
        return agentGenerate(user,target,messages,tools,deadline,null);
    }
    public AiUpstream.AgentCompletion agentGenerate(UUID user,Target target,List<java.util.Map<String,Object>> messages,List<Object> tools,long deadline,java.util.function.Consumer<String> text) {
        return agentGenerate(user,target,messages,tools,deadline,text,null);
    }
    public AiUpstream.AgentCompletion agentGenerate(UUID user,Target target,List<java.util.Map<String,Object>> messages,List<Object> tools,long deadline,java.util.function.Consumer<String> text,UUID conversation) {
        var resolved=resolve(user,target);
        upstream.validate(resolved.url,deadline);
        var usageTarget=targetOf(resolved,RequestKind.AGENT);
        var date=reserve(user,target.source(),usageTarget);
        AiUpstream.AgentCompletion reply=null;
        try {
            if(AiPresets.isOpenCode(resolved.url)) {
                String session=session(user,target,conversation);
                reply=text==null?upstream.agentComplete(resolved.url,resolved.key,resolved.model,resolved.protocol,messages,tools,deadline,session)
                    :upstream.agentStream(resolved.url,resolved.key,resolved.model,resolved.protocol,messages,tools,deadline,text,session);
            } else if(resolved.protocol()==Protocol.CHAT_COMPLETIONS) {
                reply=text==null?upstream.agentComplete(resolved.url,resolved.key,resolved.model,messages,tools,deadline)
                    :upstream.agentStream(resolved.url,resolved.key,resolved.model,messages,tools,deadline,text);
            } else {
                reply=text==null?upstream.agentComplete(resolved.url,resolved.key,resolved.model,resolved.protocol,messages,tools,deadline)
                    :upstream.agentStream(resolved.url,resolved.key,resolved.model,resolved.protocol,messages,tools,deadline,text);
            }
            finish(user,target.source(),date,true,reply.input(),reply.output(),usageTarget); return reply;
        } catch(RuntimeException ex) {
            finish(user,target.source(),date,false,reply==null?null:reply.input(),reply==null?null:reply.output(),usageTarget); throw ex;
        }
    }

    /** Stable across turns, tool rounds and auxiliary requests; never exposes a user identifier. */
    static String session(UUID user,Target target,UUID conversation) {
        Object context=conversation!=null?conversation:target.connectionId()!=null?target.connectionId():"builtin";
        return UUID.nameUUIDFromBytes(("Ji:ai:"+user+":"+context).getBytes(java.nio.charset.StandardCharsets.UTF_8)).toString();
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
            var detailRows=connectionUsage.selectList(new QueryWrapper<AiConnectionUsage>()
                .lt("usage_date",cutoff).last("LIMIT 500 FOR UPDATE SKIP LOCKED"));
            for(var row:detailRows) connectionUsage.delete(detailQuery(row));
            var days=budgets.selectList(new QueryWrapper<AiDailyBudget>().lt("usage_date",cutoff).last("LIMIT 500 FOR UPDATE SKIP LOCKED"));
            for(var row:days) budgets.delete(new QueryWrapper<AiDailyBudget>().eq("usage_date",row.usageDate));
        });
    }
}
