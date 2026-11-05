package io.github.dayz316.ji.ai.internal.service;

import org.springframework.stereotype.Component;
import org.springframework.core.env.Environment;
import org.springframework.web.client.RestClient;
import org.springframework.http.client.HttpComponentsClientHttpRequestFactory;
import org.springframework.http.MediaType;
import org.apache.hc.client5.http.impl.classic.HttpClients;
import org.apache.hc.client5.http.impl.io.PoolingHttpClientConnectionManagerBuilder;
import org.apache.hc.client5.http.DnsResolver;
import org.apache.hc.client5.http.config.RequestConfig;
import org.apache.hc.core5.util.Timeout;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.JsonNode;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

@Component
public class AiUpstream {
    private final Environment env;
    public AiUpstream(Environment env) { this.env=env; }
    private static final JsonMapper JSON=JsonMapper.builder().build();
    private static final ExecutorService WORKERS=Executors.newVirtualThreadPerTaskExecutor();
    public record Result(List<String> models,Long input,Long output) {}
    public record Message(String role,String content) {}
    public record Completion(String content,Long input,Long output) {}
    public record FunctionCall(String name,String arguments) {}
    public record ToolCall(String id,String type,FunctionCall function) {}
    public record AgentCompletion(String content,List<ToolCall> toolCalls,Long input,Long output) {}

    public AgentCompletion agentStream(String baseUrl,String key,String model,List<Map<String,Object>> messages,List<Object> tools,long deadline,java.util.function.Consumer<String> text) {
        if(deadline<=System.nanoTime()) throw problem(504,"AI_UPSTREAM_TIMEOUT");
        int seconds=(int)Math.max(1,Math.min(120,TimeUnit.NANOSECONDS.toSeconds(deadline-System.nanoTime())+1));
        var future=WORKERS.submit(()->{
            final URI uri;
            try { uri=PublicEndpoint.parse(baseUrl+"/chat/completions",env.getProperty("AI_ALLOW_LOCAL_API",Boolean.class,false)); }
            catch(IllegalArgumentException ex) { throw problem(400,"AI_ENDPOINT_INVALID"); }
            var manager=PoolingHttpClientConnectionManagerBuilder.create().setDnsResolver(resolver(uri))
                .setDefaultConnectionConfig(org.apache.hc.client5.http.config.ConnectionConfig.custom()
                    .setConnectTimeout(Timeout.ofSeconds(seconds)).setSocketTimeout(Timeout.ofSeconds(seconds)).build()).build();
            var config=RequestConfig.custom().setResponseTimeout(Timeout.ofSeconds(seconds)).setConnectionRequestTimeout(Timeout.ofSeconds(seconds)).build();
            try(var client=HttpClients.custom().setConnectionManager(manager).setDefaultRequestConfig(config)
                .disableRedirectHandling().disableAutomaticRetries().disableCookieManagement().build()) {
                return RestClient.builder().requestFactory(new HttpComponentsClientHttpRequestFactory(client)).build()
                    .post().uri(uri).contentType(MediaType.APPLICATION_JSON).header("Authorization","Bearer "+key)
                    .body(Map.of("model",model,"messages",messages,"tools",tools,"tool_choice","auto","stream",true,"max_tokens",8192))
                    .exchange((req,response)->{
                        int status=response.getStatusCode().value();
                        if(status==400||status==422) throw problem(502,"AI_STREAM_UNSUPPORTED");
                        if(status<200||status>=300) return decodeAgent(status,response.getBody().readNBytes(1_048_577));
                        var type=response.getHeaders().getContentType();
                        if(type==null||!MediaType.TEXT_EVENT_STREAM.isCompatibleWith(type)) throw problem(502,"AI_STREAM_UNSUPPORTED");
                        return AgentStreamDecoder.read(response.getBody(),text);
                    });
            } catch(io.github.dayz316.ji.shared.api.ApiProblem ex) { throw ex; }
            catch(Exception ex) { throw problem(502,"AI_UPSTREAM_FAILED"); }
        });
        try { return future.get(Math.max(1,deadline-System.nanoTime()),TimeUnit.NANOSECONDS); }
        catch(TimeoutException ex) { future.cancel(true); throw problem(504,"AI_UPSTREAM_TIMEOUT"); }
        catch(InterruptedException ex) { future.cancel(true); Thread.currentThread().interrupt(); throw problem(502,"AI_UPSTREAM_FAILED"); }
        catch(ExecutionException ex) {
            if(ex.getCause() instanceof io.github.dayz316.ji.shared.api.ApiProblem p) throw p;
            throw problem(502,"AI_UPSTREAM_FAILED");
        }
    }

    public AgentCompletion agentComplete(String baseUrl,String key,String model,List<Map<String,Object>> messages,List<Object> tools,long deadline) {
        if(deadline<=System.nanoTime()) throw problem(504,"AI_UPSTREAM_TIMEOUT");
        int seconds=(int)Math.max(1,Math.min(120,TimeUnit.NANOSECONDS.toSeconds(deadline-System.nanoTime())+1));
        var future=WORKERS.submit(()->{
            final URI uri;
            try { uri=PublicEndpoint.parse(baseUrl+"/chat/completions",env.getProperty("AI_ALLOW_LOCAL_API",Boolean.class,false)); }
            catch(IllegalArgumentException ex) { throw problem(400,"AI_ENDPOINT_INVALID"); }
            var manager=PoolingHttpClientConnectionManagerBuilder.create().setDnsResolver(resolver(uri))
                .setDefaultConnectionConfig(org.apache.hc.client5.http.config.ConnectionConfig.custom()
                    .setConnectTimeout(Timeout.ofSeconds(seconds)).setSocketTimeout(Timeout.ofSeconds(seconds)).build()).build();
            var config=RequestConfig.custom().setResponseTimeout(Timeout.ofSeconds(seconds)).setConnectionRequestTimeout(Timeout.ofSeconds(seconds)).build();
            try(var client=HttpClients.custom().setConnectionManager(manager).setDefaultRequestConfig(config)
                .disableRedirectHandling().disableAutomaticRetries().disableCookieManagement().build()) {
                return RestClient.builder().requestFactory(new HttpComponentsClientHttpRequestFactory(client)).build()
                    .post().uri(uri).contentType(MediaType.APPLICATION_JSON).header("Authorization","Bearer "+key)
                    .body(Map.of("model",model,"messages",messages,"tools",tools,"tool_choice","auto","stream",false,"max_tokens",8192))
                    .exchange((req,response)->decodeAgent(response.getStatusCode().value(),response.getBody().readNBytes(1_048_577)));
            } catch(io.github.dayz316.ji.shared.api.ApiProblem ex) { throw ex; }
            catch(Exception ex) { throw problem(502,"AI_UPSTREAM_FAILED"); }
        });
        try { return future.get(Math.max(1,deadline-System.nanoTime()),TimeUnit.NANOSECONDS); }
        catch(TimeoutException ex) { future.cancel(true); throw problem(504,"AI_UPSTREAM_TIMEOUT"); }
        catch(InterruptedException ex) { future.cancel(true); Thread.currentThread().interrupt(); throw problem(502,"AI_UPSTREAM_FAILED"); }
        catch(ExecutionException ex) {
            if(ex.getCause() instanceof io.github.dayz316.ji.shared.api.ApiProblem p) throw p;
            throw problem(502,"AI_UPSTREAM_FAILED");
        }
    }

    static AgentCompletion decodeAgent(int status,byte[] bytes) {
        if(status==400||status==422) throw problem(502,"AI_TOOLS_UNSUPPORTED");
        // Reuse transport and body guards without requiring text for a tool-only completion.
        if(status<200||status>=300) { decode(status,bytes,true); throw problem(502,"AI_UPSTREAM_FAILED"); }
        if(bytes.length>1_048_576) throw problem(502,"AI_RESPONSE_INVALID");
        try {
            var root=JSON.readTree(bytes); var choices=root.path("choices");
            if(!choices.isArray()||choices.isEmpty()) throw problem(502,"AI_TOOLS_UNSUPPORTED");
            var choice=choices.get(0); var message=choice.path("message");
            if("length".equals(choice.path("finish_reason").asString())||!message.isObject()) throw problem(502,"AI_RESPONSE_INVALID");
            var calls=new ArrayList<ToolCall>(); var ids=new HashSet<String>();
            if(message.has("tool_calls")&&!message.path("tool_calls").isNull()&&!message.path("tool_calls").isArray()) throw problem(502,"AI_TOOLS_UNSUPPORTED");
            for(var node:message.path("tool_calls")) {
                var call=JSON.treeToValue(node,ToolCall.class);
                if(call.id()==null||call.id().isBlank()||call.id().length()>200||!ids.add(call.id())||!"function".equals(call.type())
                    ||call.function()==null||call.function().name()==null||call.function().name().isBlank()||call.function().name().length()>80||call.function().arguments()==null
                    ||!JSON.readTree(call.function().arguments()).isObject()) throw problem(502,"AI_RESPONSE_INVALID");
                calls.add(call);
            }
            var content=message.path("content").isString()?message.path("content").asString():"";
            if(content.isBlank()&&calls.isEmpty()) throw problem(502,"AI_TOOLS_UNSUPPORTED");
            return new AgentCompletion(content,List.copyOf(calls),tokens(root.path("usage").path("prompt_tokens")),tokens(root.path("usage").path("completion_tokens")));
        } catch(io.github.dayz316.ji.shared.api.ApiProblem ex) { throw ex; }
        catch(RuntimeException ex) { throw problem(502,"AI_RESPONSE_INVALID"); }
    }

    public Completion complete(String baseUrl,String key,String model,List<Message> messages,long deadline) {
        if(deadline<=System.nanoTime()) throw problem(504,"AI_UPSTREAM_TIMEOUT");
        int seconds=(int)Math.max(1,Math.min(120,TimeUnit.NANOSECONDS.toSeconds(deadline-System.nanoTime())+1));
        var future=WORKERS.submit(()->completionExchange(baseUrl,key,model,messages,seconds));
        try { return future.get(Math.max(1,deadline-System.nanoTime()),TimeUnit.NANOSECONDS); }
        catch(TimeoutException e) { future.cancel(true); throw problem(504,"AI_UPSTREAM_TIMEOUT"); }
        catch(InterruptedException e) { future.cancel(true); Thread.currentThread().interrupt(); throw problem(502,"AI_UPSTREAM_FAILED"); }
        catch(ExecutionException e) {
            if(e.getCause() instanceof io.github.dayz316.ji.shared.api.ApiProblem p) throw p;
            throw problem(502,"AI_UPSTREAM_FAILED");
        }
    }

    private Completion completionExchange(String baseUrl,String key,String model,List<Message> messages,int seconds) {
        final URI uri;
        try { uri=PublicEndpoint.parse(baseUrl+"/chat/completions",env.getProperty("AI_ALLOW_LOCAL_API",Boolean.class,false)); }
        catch(IllegalArgumentException e) { throw problem(400,"AI_ENDPOINT_INVALID"); }
        var manager=PoolingHttpClientConnectionManagerBuilder.create().setDnsResolver(resolver(uri))
            .setDefaultConnectionConfig(org.apache.hc.client5.http.config.ConnectionConfig.custom()
                .setConnectTimeout(Timeout.ofSeconds(seconds)).setSocketTimeout(Timeout.ofSeconds(seconds)).build()).build();
        var config=RequestConfig.custom().setResponseTimeout(Timeout.ofSeconds(seconds))
            .setConnectionRequestTimeout(Timeout.ofSeconds(seconds)).build();
        try(var client=HttpClients.custom().setConnectionManager(manager).setDefaultRequestConfig(config)
                .disableRedirectHandling().disableAutomaticRetries().disableCookieManagement().build()) {
            var http=RestClient.builder().requestFactory(new HttpComponentsClientHttpRequestFactory(client)).build();
            return http.post().uri(uri).contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("model",model,"messages",messages,"stream",false,"max_tokens",8192))
                .header("Authorization","Bearer "+key).accept(MediaType.APPLICATION_JSON)
                .exchange((req,response)->decodeCompletion(response.getStatusCode().value(),response.getBody().readNBytes(1_048_577)));
        } catch(io.github.dayz316.ji.shared.api.ApiProblem e) { throw e; }
        catch(Exception e) { throw problem(502,"AI_UPSTREAM_FAILED"); }
    }

    static Completion decodeCompletion(int status,byte[] bytes) {
        var usage=decode(status,bytes,true);
        var node=JSON.readTree(bytes);
        if("length".equals(node.path("choices").get(0).path("finish_reason").asString()))
            throw problem(502,"AI_RESPONSE_INVALID");
        return new Completion(node.path("choices").get(0).path("message").path("content").asString(),usage.input(),usage.output());
    }
    static final DnsResolver PUBLIC_DNS=new DnsResolver() {
        @Override public InetAddress[] resolve(String host) throws UnknownHostException {
            var addresses=InetAddress.getAllByName(host);
            if(addresses.length==0 || Arrays.stream(addresses).anyMatch(a -> !PublicEndpoint.isPublic(a)))
                throw new UnknownHostException("AI endpoint is not public");
            return addresses;
        }
        @Override public String resolveCanonicalHostname(String host) throws UnknownHostException {
            resolve(host); return host;
        }
    };
    private DnsResolver resolver(URI uri) {
        boolean allowLocal=env.getProperty("AI_ALLOW_LOCAL_API", Boolean.class, false);
        if(!allowLocal) return PUBLIC_DNS;
        boolean localOnly="http".equalsIgnoreCase(uri.getScheme());
        return new DnsResolver() {
            @Override public InetAddress[] resolve(String host) throws UnknownHostException {
                var addresses=InetAddress.getAllByName(host);
                if(addresses.length==0 || Arrays.stream(addresses).anyMatch(a ->
                    localOnly ? !allowLocal || !PublicEndpoint.isLocal(a)
                        : !PublicEndpoint.isPublic(a) && !(allowLocal && PublicEndpoint.isLocal(a))))
                    throw new UnknownHostException("AI endpoint address is not allowed");
                return addresses;
            }
            @Override public String resolveCanonicalHostname(String host) throws UnknownHostException {
                resolve(host); return host;
            }
        };
    }
    public void validate(String baseUrl,long deadline) {
        final URI uri;
        try { uri=PublicEndpoint.parse(baseUrl,env.getProperty("AI_ALLOW_LOCAL_API", Boolean.class, false)); }
        catch(IllegalArgumentException e) { throw problem(400,"AI_ENDPOINT_INVALID"); }
        var lookup=WORKERS.submit(() -> resolver(uri).resolve(uri.getHost().replace("[","").replace("]","")));
        try { lookup.get(Math.max(1,deadline-System.nanoTime()),TimeUnit.NANOSECONDS); }
        catch(TimeoutException e) { lookup.cancel(true); throw problem(504,"AI_UPSTREAM_TIMEOUT"); }
        catch(InterruptedException e) { lookup.cancel(true); Thread.currentThread().interrupt(); throw problem(502,"AI_UPSTREAM_FAILED"); }
        catch(ExecutionException e) { throw problem(400,"AI_ENDPOINT_INVALID"); }
    }
    public Result call(String baseUrl,String key,String model,boolean check,long deadline) {
        int seconds=check?(baseUrl.regionMatches(true,0,"http://",0,7)?120:20):6;
        if(deadline<=System.nanoTime()) throw problem(504,"AI_UPSTREAM_TIMEOUT");
        var future=WORKERS.submit(() -> exchange(baseUrl,key,model,check,seconds));
        try { return future.get(Math.max(1,deadline-System.nanoTime()),TimeUnit.NANOSECONDS); }
        catch(TimeoutException e) { future.cancel(true); throw problem(504,"AI_UPSTREAM_TIMEOUT"); }
        catch(InterruptedException e) { future.cancel(true); Thread.currentThread().interrupt(); throw problem(502,"AI_UPSTREAM_FAILED"); }
        catch(ExecutionException e) {
            if(e.getCause() instanceof io.github.dayz316.ji.shared.api.ApiProblem p) throw p;
            throw problem(502,"AI_UPSTREAM_FAILED");
        }
    }
    private Result exchange(String baseUrl,String key,String model,boolean check,int seconds) {
        final URI uri;
        try { uri=PublicEndpoint.parse(baseUrl+(check?"/chat/completions":"/models"),env.getProperty("AI_ALLOW_LOCAL_API", Boolean.class, false)); }
        catch(IllegalArgumentException e) { throw problem(400,"AI_ENDPOINT_INVALID"); }
        var manager=PoolingHttpClientConnectionManagerBuilder.create().setDnsResolver(resolver(uri))
            .setDefaultConnectionConfig(org.apache.hc.client5.http.config.ConnectionConfig.custom()
                .setConnectTimeout(Timeout.ofSeconds(seconds)).setSocketTimeout(Timeout.ofSeconds(seconds)).build()).build();
        var config=RequestConfig.custom().setResponseTimeout(Timeout.ofSeconds(seconds))
            .setConnectionRequestTimeout(Timeout.ofSeconds(seconds)).build();
        try(var client=HttpClients.custom().setConnectionManager(manager).setDefaultRequestConfig(config)
                .disableRedirectHandling().disableAutomaticRetries().disableCookieManagement().build()) {
            var factory=new HttpComponentsClientHttpRequestFactory(client);
            var http=RestClient.builder().requestFactory(factory).build();
            var request=check ? http.post().uri(uri).contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("model",model,"messages",List.of(Map.of("role","user","content","Reply with OK.")),
                    "stream",false,"max_tokens","http".equalsIgnoreCase(uri.getScheme())?512:32)) : http.get().uri(uri);
            return request.header("Authorization","Bearer "+key).accept(MediaType.APPLICATION_JSON)
                .exchange((req,response) -> decode(response.getStatusCode().value(), response.getBody().readNBytes(1_048_577), check));
        } catch(io.github.dayz316.ji.shared.api.ApiProblem e) { throw e; }
        catch(Exception e) { throw problem(502,"AI_UPSTREAM_FAILED"); }
    }
    static Result decode(int status,byte[] bytes,boolean check) {
        if(status==401 || status==403) throw problem(502,"AI_UPSTREAM_AUTH_FAILED");
        if(status==404 || status==405) throw problem(502,"AI_PROTOCOL_UNSUPPORTED");
        if(status==429) throw problem(502,"AI_UPSTREAM_RATE_LIMITED");
        if(status<200 || status>=300) throw problem(502,"AI_UPSTREAM_FAILED");
        if(bytes.length>1_048_576) throw problem(502,"AI_RESPONSE_INVALID");
        JsonNode node;
        try { node=JSON.readTree(bytes); } catch(RuntimeException e) { throw problem(502,"AI_RESPONSE_INVALID"); }
        if(node==null) throw problem(502,"AI_RESPONSE_INVALID");
        if(!check) {
            if(!node.path("data").isArray()) throw problem(502,"AI_PROTOCOL_UNSUPPORTED");
            var models=new ArrayList<String>();
            for(var item:node.path("data")) {
                var id=item.path("id");
                if(id.isString() && !id.asString().isBlank() && id.asString().length()<=255) models.add(id.asString());
            }
            return new Result(models.stream().distinct().sorted().toList(),null,null);
        }
        if(!node.path("choices").isArray() || node.path("choices").isEmpty()
            || !node.path("choices").get(0).path("message").isObject()) throw problem(502,"AI_RESPONSE_INVALID");
        var message=node.path("choices").get(0).path("message");
        if(!message.path("content").isString() || message.path("content").asString().isBlank())
            throw problem(502,"AI_MODEL_UNAVAILABLE");
        return new Result(List.of(),tokens(node.path("usage").path("prompt_tokens")),tokens(node.path("usage").path("completion_tokens")));
    }
    private static Long tokens(JsonNode node) { return node.isIntegralNumber() && node.canConvertToLong() && node.asLong()>=0 ? node.asLong() : null; }
}
