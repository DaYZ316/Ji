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
import java.util.function.Consumer;
import java.util.regex.*;
import io.github.dayz316.ji.ai.internal.service.AiModels.Protocol;
import io.github.dayz316.ji.shared.api.ApiProblem;
import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

@Component
public class AiUpstream {
    private final Environment env;
    public AiUpstream(Environment env) { this.env=env; }
    private static final JsonMapper JSON=JsonMapper.builder().build();
    private static final ExecutorService WORKERS=Executors.newVirtualThreadPerTaskExecutor();
    private static final String ANTHROPIC_VERSION="2023-06-01";
    public record Result(List<String> models,Long input,Long output) {}
    public enum Auth { BEARER, RAW }
    public record QuotaResponse(int status,byte[] body) {}
    public record Message(String role,String content) {}
    public record Completion(String content,Long input,Long output) {}
    public record FunctionCall(String name,String arguments) {}
    public record ToolCall(String id,String type,FunctionCall function) {}
    public record Reasoning(String text,String kind,String state) {}
    public record AgentCompletion(String content,List<ToolCall> toolCalls,Long input,Long output,
        Reasoning reasoning,Map<String,Object> continuation) {
        public AgentCompletion(String content,List<ToolCall> toolCalls,Long input,Long output) {
            this(content,toolCalls,input,output,null,Map.of());
        }
    }
    public record ModelEntry(String id,String name) {}

    public AgentCompletion agentStream(String baseUrl,String key,String model,List<Map<String,Object>> messages,
        List<Object> tools,long deadline,Consumer<String> text) {
        return agentStream(baseUrl,key,model,Protocol.CHAT_COMPLETIONS,messages,tools,deadline,text);
    }

    public AgentCompletion agentStream(String baseUrl,String key,String model,Protocol protocol,
        List<Map<String,Object>> messages,List<Object> tools,long deadline,Consumer<String> text) {
        return agentStream(baseUrl,key,model,protocol,messages,tools,deadline,text,null);
    }

    public AgentCompletion agentStream(String baseUrl,String key,String model,Protocol protocol,
        List<Map<String,Object>> messages,List<Object> tools,long deadline,Consumer<String> text,String sessionId) {
        if(deadline<=System.nanoTime()) throw problem(504,"AI_UPSTREAM_TIMEOUT");
        int seconds=seconds(deadline);
        var future=WORKERS.submit(()->{
            var uri=endpointUri(baseUrl,protocol);
            var body=agentBody(protocol,AiPresets.model(baseUrl,model),messages,tools,true,8192);
            try(var client=client(uri,seconds)) {
                var request=http(client).post().uri(uri).contentType(MediaType.APPLICATION_JSON);
                request=authorize(request,protocol,key,sessionId);
                return request.body(body).exchange((req,response)->{
                    int status=response.getStatusCode().value();
                    if(status<200||status>=300) throw httpError(status,response.getBody().readNBytes(1_048_577));
                    var type=response.getHeaders().getContentType();
                    if(type==null||!MediaType.TEXT_EVENT_STREAM.isCompatibleWith(type)) throw problem(502,"AI_STREAM_UNSUPPORTED");
                    return AiProtocolStreams.read(protocol,response.getBody(),text);
                });
            } catch(io.github.dayz316.ji.shared.api.ApiProblem ex) { throw ex; }
            catch(Exception ex) { throw problem(502,"AI_UPSTREAM_FAILED"); }
        });
        return await(future,deadline);
    }

    public AgentCompletion agentComplete(String baseUrl,String key,String model,List<Map<String,Object>> messages,
        List<Object> tools,long deadline) {
        return agentComplete(baseUrl,key,model,Protocol.CHAT_COMPLETIONS,messages,tools,deadline);
    }

    public AgentCompletion agentComplete(String baseUrl,String key,String model,Protocol protocol,
        List<Map<String,Object>> messages,List<Object> tools,long deadline) {
        return agentComplete(baseUrl,key,model,protocol,messages,tools,deadline,null);
    }

    public AgentCompletion agentComplete(String baseUrl,String key,String model,Protocol protocol,
        List<Map<String,Object>> messages,List<Object> tools,long deadline,String sessionId) {
        if(deadline<=System.nanoTime()) throw problem(504,"AI_UPSTREAM_TIMEOUT");
        int seconds=seconds(deadline);
        var future=WORKERS.submit(()->{
            var uri=endpointUri(baseUrl,protocol);
            var body=agentBody(protocol,AiPresets.model(baseUrl,model),messages,tools,false,8192);
            try(var client=client(uri,seconds)) {
                var request=http(client).post().uri(uri).contentType(MediaType.APPLICATION_JSON);
                request=authorize(request,protocol,key,sessionId);
                return request.body(body).accept(MediaType.APPLICATION_JSON)
                    .exchange((req,response)->decodeAgent(protocol,response.getStatusCode().value(),
                        response.getBody().readNBytes(1_048_577)));
            } catch(io.github.dayz316.ji.shared.api.ApiProblem ex) { throw ex; }
            catch(Exception ex) { throw problem(502,"AI_UPSTREAM_FAILED"); }
        });
        return await(future,deadline);
    }

    static AgentCompletion decodeAgent(int status,byte[] bytes) {
        return decodeAgent(Protocol.CHAT_COMPLETIONS,status,bytes);
    }

    static AgentCompletion decodeAgent(Protocol protocol,int status,byte[] bytes) {
        if(status<200||status>=300) throw httpError(status,bytes);
        if(bytes.length>1_048_576) throw problem(502,"AI_RESPONSE_INVALID");
        return switch(protocol) {
            case CHAT_COMPLETIONS -> decodeChatAgent(bytes);
            case RESPONSES -> decodeResponsesAgent(bytes);
            case ANTHROPIC_MESSAGES -> decodeAnthropicAgent(bytes);
        };
    }

    private static AgentCompletion decodeChatAgent(byte[] bytes) {
        try {
            var root=JSON.readTree(bytes); var choices=root.path("choices");
            if(!choices.isArray()||choices.isEmpty()) throw problem(502,"AI_TOOLS_UNSUPPORTED");
            var choice=choices.get(0); var message=choice.path("message");
            if("length".equals(choice.path("finish_reason").asString())||!message.isObject()) throw problem(502,"AI_RESPONSE_INVALID");
            var calls=new ArrayList<ToolCall>(); var ids=new HashSet<String>();
            if(message.has("tool_calls")&&!message.path("tool_calls").isNull()&&!message.path("tool_calls").isArray()) throw problem(502,"AI_TOOLS_UNSUPPORTED");
            for(var node:message.path("tool_calls")) {
                var call=JSON.treeToValue(node,ToolCall.class);
                validateCall(call.id(),call.type(),call.function()==null?null:call.function().name(),
                    call.function()==null?null:call.function().arguments(),ids);
                calls.add(call);
            }
            var content=message.path("content").isString()?message.path("content").asString():"";
            if(content.isBlank()&&calls.isEmpty()) throw problem(502,"AI_TOOLS_UNSUPPORTED");
            return new AgentCompletion(content,List.copyOf(calls),
                tokens(root.path("usage").path("prompt_tokens")),tokens(root.path("usage").path("completion_tokens")),
                message.path("reasoning_content").asString("").isEmpty()?null:new Reasoning(message.path("reasoning_content").asString(),"THINKING","COMPLETE"),
                message.path("reasoning_content").isString()?Map.of("reasoning_content",message.path("reasoning_content").asString()):Map.of());
        } catch(io.github.dayz316.ji.shared.api.ApiProblem ex) { throw ex; }
        catch(RuntimeException ex) { throw problem(502,"AI_RESPONSE_INVALID"); }
    }

    private static AgentCompletion decodeResponsesAgent(byte[] bytes) {
        try {
            var root=JSON.readTree(bytes);
            ensureCompletedResponse(root);
            var calls=responseCalls(root); var text=responseText(root);
            if(text.isBlank()&&calls.isEmpty()) throw problem(502,"AI_TOOLS_UNSUPPORTED");
            var usage=root.path("usage");
            var trace=new AgentReasoning.Trace(null);
            for(var item:root.path("output")) if("reasoning".equals(item.path("type").asString()))
                for(var part:item.path("summary")) trace.append(part.path("text").asString(""),"SUMMARY");
            return new AgentCompletion(text,List.copyOf(calls),tokens(usage.path("input_tokens")),tokens(usage.path("output_tokens")),
                trace.value(),Map.of("responses_output",root.path("output")));
        } catch(io.github.dayz316.ji.shared.api.ApiProblem ex) { throw ex; }
        catch(RuntimeException ex) { throw problem(502,"AI_RESPONSE_INVALID"); }
    }

    private static AgentCompletion decodeAnthropicAgent(byte[] bytes) {
        try {
            var root=JSON.readTree(bytes);
            ensureAnthropicCompleted(root);
            var calls=new ArrayList<ToolCall>(); var ids=new HashSet<String>(); var text=new StringBuilder();
            for(var block:root.path("content")) {
                var type=block.path("type").asString();
                if("text".equals(type)&&block.path("text").isString()) text.append(block.path("text").asString());
                else if("tool_use".equals(type)) {
                    var id=block.path("id").asString(""); var name=block.path("name").asString("");
                    var input=block.path("input");
                    if(!input.isObject()) throw problem(502,"AI_RESPONSE_INVALID");
                    var arguments=JSON.writeValueAsString(input);
                    validateCall(id,"function",name,arguments,ids);
                    calls.add(new ToolCall(id,"function",new FunctionCall(name,arguments)));
                }
            }
            if(text.toString().isBlank()&&calls.isEmpty()) throw problem(502,"AI_TOOLS_UNSUPPORTED");
            var usage=root.path("usage");
            var trace=new AgentReasoning.Trace(null);
            for(var block:root.path("content")) if("thinking".equals(block.path("type").asString())) trace.append(block.path("thinking").asString(""),"THINKING");
            return new AgentCompletion(text.toString(),List.copyOf(calls),tokens(usage.path("input_tokens")),tokens(usage.path("output_tokens")),
                trace.value(),Map.of("anthropic_content",root.path("content")));
        } catch(io.github.dayz316.ji.shared.api.ApiProblem ex) { throw ex; }
        catch(RuntimeException ex) { throw problem(502,"AI_RESPONSE_INVALID"); }
    }

    public Completion complete(String baseUrl,String key,String model,List<Message> messages,long deadline) {
        return complete(baseUrl,key,model,Protocol.CHAT_COMPLETIONS,messages,deadline);
    }

    public Completion complete(String baseUrl,String key,String model,Protocol protocol,List<Message> messages,long deadline) {
        return complete(baseUrl,key,model,protocol,messages,deadline,null);
    }

    public Completion complete(String baseUrl,String key,String model,Protocol protocol,List<Message> messages,long deadline,String sessionId) {
        if(deadline<=System.nanoTime()) throw problem(504,"AI_UPSTREAM_TIMEOUT");
        int seconds=seconds(deadline);
        var future=WORKERS.submit(()->{
            var uri=endpointUri(baseUrl,protocol);
            var body=agentBody(protocol,AiPresets.model(baseUrl,model),plainMessages(messages),null,false,8192);
            try(var client=client(uri,seconds)) {
                var request=http(client).post().uri(uri).contentType(MediaType.APPLICATION_JSON);
                request=authorize(request,protocol,key,sessionId);
                return request.body(body).accept(MediaType.APPLICATION_JSON)
                    .exchange((req,response)->decodeCompletion(protocol,response.getStatusCode().value(),
                        response.getBody().readNBytes(1_048_577)));
            } catch(io.github.dayz316.ji.shared.api.ApiProblem ex) { throw ex; }
            catch(Exception ex) { throw problem(502,"AI_UPSTREAM_FAILED"); }
        });
        return await(future,deadline);
    }

    static Completion decodeCompletion(int status,byte[] bytes) {
        return decodeCompletion(Protocol.CHAT_COMPLETIONS,status,bytes);
    }

    static Completion decodeCompletion(Protocol protocol,int status,byte[] bytes) {
        if(status<200||status>=300) throw httpError(status,bytes);
        if(bytes.length>1_048_576) throw problem(502,"AI_RESPONSE_INVALID");
        try {
            var root=JSON.readTree(bytes);
            return switch(protocol) {
                case CHAT_COMPLETIONS -> {
                    if("length".equals(root.path("choices").path(0).path("finish_reason").asString()))
                        throw problem(502,"AI_RESPONSE_INVALID");
                    yield new Completion(root.path("choices").path(0).path("message").path("content").asString(),
                        tokens(root.path("usage").path("prompt_tokens")),tokens(root.path("usage").path("completion_tokens")));
                }
                case RESPONSES -> {
                    ensureCompletedResponse(root);
                    var usage=root.path("usage");
                    yield new Completion(responseText(root),tokens(usage.path("input_tokens")),tokens(usage.path("output_tokens")));
                }
                case ANTHROPIC_MESSAGES -> {
                    ensureAnthropicCompleted(root);
                    var usage=root.path("usage");
                    yield new Completion(anthropicText(root),tokens(usage.path("input_tokens")),tokens(usage.path("output_tokens")));
                }
            };
        } catch(io.github.dayz316.ji.shared.api.ApiProblem ex) { throw ex; }
        catch(RuntimeException ex) { throw problem(502,"AI_RESPONSE_INVALID"); }
    }

    private static final int ICON_BYTES=98304;
    private static final int ICON_CHARS=200000;
    private static final String ICON_ACCEPT="image/png,image/jpeg,image/webp,image/gif,image/x-icon,image/vnd.microsoft.icon";
    private static final Pattern ICON_LINK=Pattern.compile(
        "<link\\b[^>]*\\brel\\s*=\\s*['\"]?[^'\">]*\\bicon\\b[^'\">]*['\"]?[^>]*>",Pattern.CASE_INSENSITIVE);
    private static final Pattern ICON_HREF=Pattern.compile("\\bhref\\s*=\\s*(['\"])(.*?)\\1",Pattern.CASE_INSENSITIVE);
    /** API domains without a site of their own, resolved to the provider's brand domain. */
    private static final Map<String,String> BRAND_ALIASES=Map.of("aliyuncs.com","aliyun.com");

    /** Looks up the provider's own logo at save time; any failure leaves the connection without one. */
    public String fetchIcon(String baseUrl) {
        var future=WORKERS.submit(() -> extractIcon(baseUrl));
        try { return future.get(3,TimeUnit.SECONDS); }
        catch(Exception ex) { future.cancel(true); return null; }
    }
    private String extractIcon(String baseUrl) {
        try {
            boolean allowLocal=env.getProperty("AI_ALLOW_LOCAL_API",Boolean.class,false);
            var endpoint=PublicEndpoint.parse(baseUrl,allowLocal);
            String origin=endpoint.getScheme()+"://"+endpoint.getAuthority();
            String icon=siteIcon(origin);
            String host=endpoint.getHost();
            if(icon==null && host!=null) {
                String parent=parentHost(host);
                if(parent!=null) {
                    parent=BRAND_ALIASES.getOrDefault(parent,parent);
                    if(!parent.equalsIgnoreCase(host)) icon=siteIcon(endpoint.getScheme()+"://"+parent);
                }
            }
            return icon;
        } catch(Exception ex) { return null; }
    }
    /** The site's favicon, then the icon its home page links to. */
    private String siteIcon(String origin) {
        String icon=readIcon(URI.create(origin+"/favicon.ico"));
        if(icon!=null) return icon;
        String href=iconHref(origin);
        if(href==null) return null;
        try { return readIcon(URI.create(origin+"/").resolve(href)); }
        catch(IllegalArgumentException ignored) { return null; }
    }
    private record Reply(int status,String location,byte[] body,MediaType type) {}
    private String readIcon(URI target) {
        var reply=follow(target,ICON_ACCEPT,ICON_BYTES);
        if(reply==null || reply.status()!=200 || reply.body().length>ICON_BYTES) return null;
        return iconDataUri(reply.body());
    }
    private String iconHref(String origin) {
        var reply=follow(URI.create(origin+"/"),"text/html",65536);
        if(reply==null || reply.status()!=200) return null;
        if(reply.type()!=null && !MediaType.TEXT_HTML.isCompatibleWith(reply.type())) return null;
        var link=ICON_LINK.matcher(new String(reply.body(),java.nio.charset.StandardCharsets.UTF_8));
        if(!link.find()) return null;
        var href=ICON_HREF.matcher(link.group());
        return href.find() ? href.group(2) : null;
    }
    /** Follows up to three redirects, re-validating every hop before it is requested. */
    private Reply follow(URI start,String accept,int maxBytes) {
        boolean allowLocal=env.getProperty("AI_ALLOW_LOCAL_API",Boolean.class,false);
        URI uri=start;
        for(int hop=0;hop<4;hop++) {
            var reply=request(uri,accept,maxBytes);
            if(reply==null) return null;
            if(reply.status()<300 || reply.status()>=400 || reply.location()==null) return reply;
            try { uri=PublicEndpoint.parse(uri.resolve(reply.location()).toString(),allowLocal); }
            catch(IllegalArgumentException ex) { return null; }
        }
        return null;
    }
    private Reply request(URI target,String accept,int maxBytes) {
        try {
            boolean allowLocal=env.getProperty("AI_ALLOW_LOCAL_API",Boolean.class,false);
            var uri=PublicEndpoint.parse(target.toString(),allowLocal);
            try(var client=smallClient(uri)) {
                return RestClient.builder().requestFactory(new HttpComponentsClientHttpRequestFactory(client)).build()
                    .get().uri(uri).header("Accept",accept)
                    .exchange((req,response)->new Reply(response.getStatusCode().value(),
                        response.getHeaders().getFirst("Location"),
                        response.getBody().readNBytes(maxBytes+1),
                        response.getHeaders().getContentType()));
            }
        } catch(Exception ex) { return null; }
    }
    private org.apache.hc.client5.http.impl.classic.CloseableHttpClient smallClient(URI uri) {
        var manager=PoolingHttpClientConnectionManagerBuilder.create().setDnsResolver(resolver(uri))
            .setDefaultConnectionConfig(org.apache.hc.client5.http.config.ConnectionConfig.custom()
                .setConnectTimeout(Timeout.ofMilliseconds(800)).setSocketTimeout(Timeout.ofMilliseconds(1200)).build()).build();
        var config=RequestConfig.custom().setResponseTimeout(Timeout.ofMilliseconds(1200))
            .setConnectionRequestTimeout(Timeout.ofMilliseconds(800)).build();
        return HttpClients.custom().setConnectionManager(manager).setDefaultRequestConfig(config)
            .disableRedirectHandling().disableAutomaticRetries().disableCookieManagement().build();
    }
    static String iconDataUri(byte[] bytes) {
        String mime;
        if(bytes.length>8 && (bytes[0]&255)==0x89 && bytes[1]=='P' && bytes[2]=='N' && bytes[3]=='G') mime="image/png";
        else if(bytes.length>3 && (bytes[0]&255)==0xFF && (bytes[1]&255)==0xD8 && (bytes[2]&255)==0xFF) mime="image/jpeg";
        else if(bytes.length>6 && bytes[0]=='G' && bytes[1]=='I' && bytes[2]=='F' && bytes[3]=='8') mime="image/gif";
        else if(bytes.length>12 && bytes[0]=='R' && bytes[1]=='I' && bytes[2]=='F' && bytes[3]=='F'
            && bytes[8]=='W' && bytes[9]=='E' && bytes[10]=='B' && bytes[11]=='P') mime="image/webp";
        else if(bytes.length>4 && bytes[0]==0 && bytes[1]==0 && bytes[2]==1 && bytes[3]==0) mime="image/x-icon";
        else return null;
        String data="data:"+mime+";base64,"+Base64.getEncoder().encodeToString(bytes);
        return data.length()<=ICON_CHARS ? data : null;
    }
    static String parentHost(String host) {
        String h=host.toLowerCase(Locale.ROOT);
        if(h.contains(":") || localName(h)) return null;
        String[] parts=h.split("\\.");
        if(parts.length<3) return null;
        boolean countryCode=parts[parts.length-1].length()==2;
        boolean sharedSecond=countryCode && Set.of("com","net","org","gov","edu","co").contains(parts[parts.length-2]);
        int keep=sharedSecond ? 3 : 2;
        return parts.length==keep ? null : String.join(".",Arrays.copyOfRange(parts,parts.length-keep,parts.length));
    }
    private static boolean localName(String host) {
        return host.equals("localhost") || host.endsWith(".localhost") || host.equals("0.0.0.0")
            || host.equals("::1") || host.equals("host.docker.internal") || host.startsWith("127.")
            || host.startsWith("10.") || host.startsWith("192.168.")
            || host.matches("^172\\.(1[6-9]|2\\d|3[01])\\..*")
            || host.endsWith(".local") || host.endsWith(".lan") || host.endsWith(".internal");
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

    /** Fixed supplier quota endpoints; the caller has already matched the provider by host and path. */
    public QuotaResponse quota(String url,String key,Auth auth,long deadline) {
        if(deadline<=System.nanoTime()) throw problem(504,"AI_UPSTREAM_TIMEOUT");
        var future=WORKERS.submit(()->{
            final URI uri;
            try { uri=PublicEndpoint.parse(url,env.getProperty("AI_ALLOW_LOCAL_API",Boolean.class,false)); }
            catch(IllegalArgumentException ex) { throw problem(400,"AI_ENDPOINT_INVALID"); }
            try(var client=client(uri,6)) {
                var request=http(client).get().uri(uri).accept(MediaType.APPLICATION_JSON)
                    .header("Authorization",auth==Auth.RAW?key:"Bearer "+key);
                if("api.kimi.com".equalsIgnoreCase(uri.getHost())||"api.kimi.ai".equalsIgnoreCase(uri.getHost()))
                    request=request.header("X-Msh-Platform","kimi_code_cli");
                return request.exchange((req,response)->new QuotaResponse(response.getStatusCode().value(),
                    response.getBody().readNBytes(1_048_577)));
            } catch(io.github.dayz316.ji.shared.api.ApiProblem ex) { throw ex; }
            catch(Exception ex) { throw problem(502,"AI_UPSTREAM_FAILED"); }
        });
        return await(future,deadline);
    }

    public List<ModelEntry> catalog(String catalogUrl,String key,Protocol protocol,long deadline) {
        if(deadline<=System.nanoTime()) throw problem(504,"AI_UPSTREAM_TIMEOUT");
        int seconds=(int)Math.max(1,Math.min(10,TimeUnit.NANOSECONDS.toSeconds(deadline-System.nanoTime())+1));
        var future=WORKERS.submit(()->{
            final URI uri;
            try { uri=PublicEndpoint.parse(catalogUrl,env.getProperty("AI_ALLOW_LOCAL_API",Boolean.class,false)); }
            catch(IllegalArgumentException ex) { throw problem(400,"AI_ENDPOINT_INVALID"); }
            try(var client=client(uri,seconds)) {
                var request=http(client).get().uri(uri);
                request=authorize(request,protocol,key);
                return request.accept(MediaType.APPLICATION_JSON)
                    .exchange((req,response)->decodeModels(protocol,response.getStatusCode().value(),
                        response.getBody().readNBytes(1_048_577)));
            } catch(io.github.dayz316.ji.shared.api.ApiProblem ex) { throw ex; }
            catch(Exception ex) { throw problem(502,"AI_UPSTREAM_FAILED"); }
        });
        return await(future,deadline);
    }

    static List<ModelEntry> decodeModels(Protocol protocol,int status,byte[] bytes) {
        if(status<200||status>=300) throw httpError(status,bytes);
        if(bytes.length>1_048_576) throw problem(502,"AI_RESPONSE_INVALID");
        try {
            var root=JSON.readTree(bytes); var data=root.path("data");
            if(!data.isArray()) throw problem(502,"AI_PROTOCOL_UNSUPPORTED");
            var models=new LinkedHashMap<String,ModelEntry>();
            for(var item:data) {
                var id=item.path("id");
                if(!id.isString()||id.asString().isBlank()||id.asString().length()>255) continue;
                String name=id.asString();
                var label=protocol==Protocol.ANTHROPIC_MESSAGES ? item.path("display_name") : item.path("name");
                if(label.isString()&&!label.asString().isBlank()&&label.asString().length()<=255) name=label.asString();
                models.putIfAbsent(id.asString(),new ModelEntry(id.asString(),name));
            }
            return models.values().stream().sorted(Comparator.comparing(ModelEntry::id)).toList();
        } catch(io.github.dayz316.ji.shared.api.ApiProblem ex) { throw ex; }
        catch(RuntimeException ex) { throw problem(502,"AI_RESPONSE_INVALID"); }
    }

    public Result call(String baseUrl,String key,String model,boolean check,long deadline) {
        return call(baseUrl,key,model,Protocol.CHAT_COMPLETIONS,check,deadline);
    }

    public Result call(String baseUrl,String key,String model,Protocol protocol,boolean check,long deadline) {
        return call(baseUrl,key,model,protocol,check,deadline,null);
    }

    public Result call(String baseUrl,String key,String model,Protocol protocol,boolean check,long deadline,String sessionId) {
        int seconds=check?(baseUrl.regionMatches(true,0,"http://",0,7)?120:20):6;
        if(deadline<=System.nanoTime()) throw problem(504,"AI_UPSTREAM_TIMEOUT");
        var future=WORKERS.submit(() -> exchange(baseUrl,key,model,protocol,check,seconds,sessionId));
        return await(future,deadline);
    }
    private Result exchange(String baseUrl,String key,String model,Protocol protocol,boolean check,int seconds,String sessionId) {
        final URI uri;
        try { uri=PublicEndpoint.parse(check ? endpoint(baseUrl,protocol)
            : AiPresets.catalogUrl(baseUrl),env.getProperty("AI_ALLOW_LOCAL_API", Boolean.class, false)); }
        catch(IllegalArgumentException e) { throw problem(400,"AI_ENDPOINT_INVALID"); }
        try(var client=client(uri,seconds)) {
            var http=http(client);
            if(!check) {
                var request=http.get().uri(uri);
                request=authorize(request,protocol,key);
                return request.accept(MediaType.APPLICATION_JSON)
                    .exchange((req,response)->decode(protocol,response.getStatusCode().value(),
                        response.getBody().readNBytes(1_048_577),false));
            }
            var messages=plainMessages(List.of(new Message("user","Reply with OK.")));
            var body=agentBody(protocol,AiPresets.model(baseUrl,model),messages,null,false,"http".equalsIgnoreCase(uri.getScheme())?512:32);
            var request=http.post().uri(uri).contentType(MediaType.APPLICATION_JSON);
            request=authorize(request,protocol,key,sessionId);
            return request.body(body).accept(MediaType.APPLICATION_JSON)
                .exchange((req,response)->decode(protocol,response.getStatusCode().value(),
                    response.getBody().readNBytes(1_048_577),true));
        } catch(io.github.dayz316.ji.shared.api.ApiProblem e) { throw e; }
        catch(Exception e) { throw problem(502,"AI_UPSTREAM_FAILED"); }
    }

    static Result decode(int status,byte[] bytes,boolean check) {
        return decode(Protocol.CHAT_COMPLETIONS,status,bytes,check);
    }

    static Result decode(Protocol protocol,int status,byte[] bytes,boolean check) {
        if(!check) {
            var entries=decodeModels(protocol,status,bytes);
            return new Result(entries.stream().map(ModelEntry::id).toList(),null,null);
        }
        if(status<200||status>=300) throw httpError(status,bytes);
        if(bytes.length>1_048_576) throw problem(502,"AI_RESPONSE_INVALID");
        try {
            var root=JSON.readTree(bytes);
            return switch(protocol) {
                case CHAT_COMPLETIONS -> {
                    if(!root.path("choices").isArray() || root.path("choices").isEmpty()
                        || !root.path("choices").get(0).path("message").isObject()) throw problem(502,"AI_RESPONSE_INVALID");
                    var message=root.path("choices").get(0).path("message");
                    if(!message.path("content").isString() || message.path("content").asString().isBlank())
                        throw problem(502,"AI_MODEL_UNAVAILABLE");
                    yield new Result(List.of(),tokens(root.path("usage").path("prompt_tokens")),
                        tokens(root.path("usage").path("completion_tokens")));
                }
                case RESPONSES -> {
                    ensureCompletedResponse(root);
                    if(responseText(root).isBlank()) throw problem(502,"AI_MODEL_UNAVAILABLE");
                    var usage=root.path("usage");
                    yield new Result(List.of(),tokens(usage.path("input_tokens")),tokens(usage.path("output_tokens")));
                }
                case ANTHROPIC_MESSAGES -> {
                    ensureAnthropicCompleted(root);
                    if(anthropicText(root).isBlank()) throw problem(502,"AI_MODEL_UNAVAILABLE");
                    var usage=root.path("usage");
                    yield new Result(List.of(),tokens(usage.path("input_tokens")),tokens(usage.path("output_tokens")));
                }
            };
        } catch(io.github.dayz316.ji.shared.api.ApiProblem ex) { throw ex; }
        catch(RuntimeException ex) { throw problem(502,"AI_RESPONSE_INVALID"); }
    }

    static String endpoint(String baseUrl,Protocol protocol) {
        String base=AiPresets.apiBaseUrl(baseUrl);
        return base+switch(protocol) {
            case CHAT_COMPLETIONS -> "/chat/completions";
            case RESPONSES -> "/responses";
            case ANTHROPIC_MESSAGES -> "/messages";
        };
    }
    private URI endpointUri(String baseUrl,Protocol protocol) {
        try { return PublicEndpoint.parse(endpoint(baseUrl,protocol),env.getProperty("AI_ALLOW_LOCAL_API",Boolean.class,false)); }
        catch(IllegalArgumentException ex) { throw problem(400,"AI_ENDPOINT_INVALID"); }
    }

    private static int seconds(long deadline) {
        return (int)Math.max(1,Math.min(120,TimeUnit.NANOSECONDS.toSeconds(deadline-System.nanoTime())+1));
    }
    private static <T> T await(Future<T> future,long deadline) {
        try { return future.get(Math.max(1,deadline-System.nanoTime()),TimeUnit.NANOSECONDS); }
        catch(TimeoutException ex) { future.cancel(true); throw problem(504,"AI_UPSTREAM_TIMEOUT"); }
        catch(InterruptedException ex) { future.cancel(true); Thread.currentThread().interrupt(); throw problem(502,"AI_UPSTREAM_FAILED"); }
        catch(ExecutionException ex) {
            if(ex.getCause() instanceof io.github.dayz316.ji.shared.api.ApiProblem p) throw p;
            throw problem(502,"AI_UPSTREAM_FAILED");
        }
    }
    private static RestClient http(org.apache.hc.client5.http.impl.classic.CloseableHttpClient client) {
        return RestClient.builder().requestFactory(new HttpComponentsClientHttpRequestFactory(client))
            .defaultHeader("User-Agent","Ji/1").build();
    }
    private org.apache.hc.client5.http.impl.classic.CloseableHttpClient client(URI uri,int seconds) {
        var manager=PoolingHttpClientConnectionManagerBuilder.create().setDnsResolver(resolver(uri))
            .setDefaultConnectionConfig(org.apache.hc.client5.http.config.ConnectionConfig.custom()
                .setConnectTimeout(Timeout.ofSeconds(seconds)).setSocketTimeout(Timeout.ofSeconds(seconds)).build()).build();
        var config=RequestConfig.custom().setResponseTimeout(Timeout.ofSeconds(seconds))
            .setConnectionRequestTimeout(Timeout.ofSeconds(seconds)).build();
        return HttpClients.custom().setConnectionManager(manager).setDefaultRequestConfig(config)
            .disableRedirectHandling().disableAutomaticRetries().disableCookieManagement().build();
    }
    private static RestClient.RequestBodySpec authorize(RestClient.RequestBodySpec request,Protocol protocol,String key) {
        return (RestClient.RequestBodySpec)(protocol==Protocol.ANTHROPIC_MESSAGES
            ? request.header("x-api-key",key).header("anthropic-version",ANTHROPIC_VERSION)
            : request.header("Authorization","Bearer "+key));
    }
    private static RestClient.RequestBodySpec authorize(RestClient.RequestBodySpec request,Protocol protocol,String key,String sessionId) {
        request=authorize(request,protocol,key);
        return sessionId==null?request:request.header("x-opencode-session",sessionId);
    }
    private static RestClient.RequestHeadersSpec<?> authorize(RestClient.RequestHeadersSpec<?> request,Protocol protocol,String key) {
        return protocol==Protocol.ANTHROPIC_MESSAGES
            ? request.header("x-api-key",key).header("anthropic-version",ANTHROPIC_VERSION)
            : request.header("Authorization","Bearer "+key);
    }

    private static List<Map<String,Object>> plainMessages(List<Message> messages) {
        var result=new ArrayList<Map<String,Object>>();
        for(var message:messages) {
            var row=new LinkedHashMap<String,Object>(); row.put("role",message.role()); row.put("content",message.content());
            result.add(row);
        }
        return result;
    }

    private static Map<String,Object> agentBody(Protocol protocol,String model,List<Map<String,Object>> messages,
        List<Object> tools,boolean stream,int maxTokens) {
        return switch(protocol) {
            case CHAT_COMPLETIONS -> {
                var body=new LinkedHashMap<String,Object>();
                body.put("model",model); body.put("messages",messages.stream().map(message->{
                    var filtered=new LinkedHashMap<String,Object>();
                    for(String field:List.of("role","content","tool_calls","tool_call_id","reasoning_content"))
                        if(message.containsKey(field)) filtered.put(field,message.get(field));
                    return filtered;
                }).toList());
                if(tools!=null&&!tools.isEmpty()) { body.put("tools",tools); body.put("tool_choice","auto"); }
                body.put("stream",stream); body.put("max_tokens",maxTokens); yield body;
            }
            case RESPONSES -> {
                var instructions=new StringBuilder(); var input=new ArrayList<Object>();
                responsesInput(messages,instructions,input);
                var body=new LinkedHashMap<String,Object>();
                body.put("model",model); body.put("input",input); body.put("store",false);
                if(!instructions.isEmpty()) body.put("instructions",instructions.toString());
                if(tools!=null&&!tools.isEmpty()) { body.put("tools",responsesTools(tools)); body.put("tool_choice","auto"); }
                body.put("stream",stream); body.put("max_output_tokens",maxTokens); yield body;
            }
            case ANTHROPIC_MESSAGES -> {
                var system=new StringBuilder(); var converted=anthropicMessages(messages,system);
                var body=new LinkedHashMap<String,Object>();
                body.put("model",model); body.put("max_tokens",maxTokens);
                if(!system.isEmpty()) body.put("system",system.toString());
                body.put("messages",converted);
                if(tools!=null&&!tools.isEmpty()) { body.put("tools",anthropicTools(tools)); body.put("tool_choice",Map.of("type","auto")); }
                body.put("stream",stream); yield body;
            }
        };
    }

    /** Converts the stored chat transcript to Responses input items without relying on server-side state. */
    static void responsesInput(List<Map<String,Object>> messages,StringBuilder instructions,List<Object> input) {
        for(var message:messages) {
            String role=Objects.toString(message.get("role"),"");
            String content=Objects.toString(message.get("content"),"");
            switch(role) {
                case "system" -> { if(!content.isBlank()) { if(!instructions.isEmpty()) instructions.append("\n\n"); instructions.append(content); } }
                case "user" -> input.add(Map.of("role","user","content",content));
                case "assistant" -> {
                    if(message.containsKey("responses_output")) {
                        var nativeItems=JSON.valueToTree(message.get("responses_output"));
                        for(var item:nativeItems) input.add(item);
                        break;
                    }
                    if(!content.isBlank()) input.add(Map.of("role","assistant","content",content));
                    for(var call:toolCalls(message)) input.add(Map.of("type","function_call","call_id",call.id(),
                        "name",call.function().name(),"arguments",call.function().arguments()));
                }
                case "tool" -> input.add(Map.of("type","function_call_output",
                    "call_id",Objects.toString(message.get("tool_call_id"),""),"output",content));
                default -> { }
            }
        }
    }

    /** Converts the stored chat transcript to alternating Anthropic Messages turns. */
    static List<Object> anthropicMessages(List<Map<String,Object>> messages,StringBuilder system) {
        var turns=new ArrayList<Object>();
        var roles=new ArrayList<String>();
        var blocks=new ArrayList<Object>();
        for(var message:messages) {
            String role=Objects.toString(message.get("role"),"");
            String content=Objects.toString(message.get("content"),"");
            if("system".equals(role)) {
                if(!content.isBlank()) { if(!system.isEmpty()) system.append("\n\n"); system.append(content); }
                continue;
            }
            String target="tool".equals(role)?"user":role;
            if(!target.equals("user")&&!target.equals("assistant")) continue;
            var converted=new ArrayList<Object>();
            if("tool".equals(role)) converted.add(Map.of("type","tool_result",
                "tool_use_id",Objects.toString(message.get("tool_call_id"),""),
                "content",List.of(Map.of("type","text","text",content))));
            else if(!content.isBlank()) converted.add(Map.of("type","text","text",content));
            if("assistant".equals(role)) for(var call:toolCalls(message)) {
                JsonNode parsed;
                try { parsed=JSON.readTree(call.function().arguments()); }
                catch(RuntimeException ex) { throw problem(502,"AI_RESPONSE_INVALID"); }
                converted.add(Map.of("type","tool_use","id",call.id(),"name",call.function().name(),"input",parsed));
            }
            if("assistant".equals(role)&&message.containsKey("anthropic_content")) {
                converted.clear();
                for(var block:JSON.valueToTree(message.get("anthropic_content"))) converted.add(block);
            }
            int last=roles.size()-1;
            if(last>=0&&roles.get(last).equals(target)&&"assistant".equals(target)) {
                @SuppressWarnings("unchecked") var existing=(List<Object>)blocks.get(last); existing.addAll(converted);
            } else if(last>=0&&roles.get(last).equals(target)&&"user".equals(target)) {
                // Tool results and follow-up text belong to the same user turn.
                @SuppressWarnings("unchecked") var existing=(List<Object>)blocks.get(last); existing.addAll(converted);
            } else {
                roles.add(target); blocks.add(converted);
            }
        }
        for(int i=0;i<roles.size();i++) turns.add(Map.of("role",roles.get(i),"content",blocks.get(i)));
        return turns;
    }

    static List<Object> responsesTools(List<Object> tools) {
        var result=new ArrayList<Object>();
        for(var tool:tools) {
            var mapped=functionTool(tool);
            if(mapped==null) continue;
            result.add(mapped);
        }
        return result;
    }
    static List<Object> anthropicTools(List<Object> tools) {
        var result=new ArrayList<Object>();
        for(var tool:tools) {
            var mapped=functionTool(tool);
            if(mapped==null) continue;
            var item=new LinkedHashMap<String,Object>();
            item.put("name",mapped.get("name"));
            if(mapped.get("description")!=null) item.put("description",mapped.get("description"));
            item.put("input_schema",mapped.get("parameters"));
            result.add(item);
        }
        return result;
    }
    private static Map<String,Object> functionTool(Object tool) {
        if(!(tool instanceof Map<?,?> outer)) return null;
        if(!(outer.get("function") instanceof Map<?,?> function)) return null;
        var mapped=new LinkedHashMap<String,Object>();
        mapped.put("type","function");
        mapped.put("name",function.get("name"));
        if(function.get("description")!=null) mapped.put("description",function.get("description"));
        mapped.put("parameters",function.get("parameters"));
        return mapped;
    }

    private static List<ToolCall> toolCalls(Map<String,Object> message) {
        if(!(message.get("tool_calls") instanceof List<?> list)) return List.of();
        var calls=new ArrayList<ToolCall>();
        for(var item:list) {
            if(!(item instanceof Map<?,?> call)) continue;
            var function=call.get("function");
            if(!(function instanceof Map<?,?> body)) continue;
            calls.add(new ToolCall(Objects.toString(call.get("id"),""),
                Objects.toString(call.get("type"),"function"),
                new FunctionCall(Objects.toString(body.get("name"),""),Objects.toString(body.get("arguments"),"{}"))));
        }
        return calls;
    }

    static void validateCall(String id,String type,String name,String arguments,Set<String> ids) {
        if(id==null||id.isBlank()||id.length()>200||!ids.add(id)||!"function".equals(type)
            ||name==null||name.isBlank()||name.length()>80||arguments==null
            ||!JSON.readTree(arguments).isObject()) throw problem(502,"AI_RESPONSE_INVALID");
    }

    static boolean incomplete(JsonNode root) {
        var details=root.path("incomplete_details");
        return "incomplete".equals(root.path("status").asString())
            || (!details.isMissingNode()&&!details.isNull());
    }
    static void ensureCompletedResponse(JsonNode root) {
        if(!root.path("output").isArray()) throw problem(502,"AI_RESPONSE_INVALID");
        var status=root.path("status").asString();
        if(incomplete(root)||"max_output_tokens".equals(root.path("incomplete_details").path("reason").asString()))
            throw problem(502,"AI_RESPONSE_INVALID");
        if("failed".equals(status)||"cancelled".equals(status)) throw problem(502,"AI_UPSTREAM_FAILED");
    }
    static String responseText(JsonNode root) {
        var text=new StringBuilder();
        for(var item:root.path("output")) {
            if(!"message".equals(item.path("type").asString())) continue;
            for(var part:item.path("content"))
                if("output_text".equals(part.path("type").asString())&&part.path("text").isString())
                    text.append(part.path("text").asString());
        }
        return text.toString();
    }
    static List<ToolCall> responseCalls(JsonNode root) {
        var calls=new ArrayList<ToolCall>(); var ids=new HashSet<String>();
        for(var item:root.path("output")) {
            if(!"function_call".equals(item.path("type").asString())) continue;
            var id=item.path("call_id").asString(item.path("id").asString(""));
            var name=item.path("name").asString(""); var arguments=item.path("arguments").asString("{}");
            validateCall(id,"function",name,arguments,ids);
            calls.add(new ToolCall(id,"function",new FunctionCall(name,arguments)));
        }
        return calls;
    }
    static void ensureAnthropicCompleted(JsonNode root) {
        if("error".equals(root.path("type").asString())) throw problem(502,"AI_UPSTREAM_FAILED");
        if("max_tokens".equals(root.path("stop_reason").asString())) throw problem(502,"AI_RESPONSE_INVALID");
        if(!root.path("content").isArray()) throw problem(502,"AI_RESPONSE_INVALID");
    }
    static String anthropicText(JsonNode root) {
        var text=new StringBuilder();
        for(var block:root.path("content"))
            if("text".equals(block.path("type").asString())&&block.path("text").isString())
                text.append(block.path("text").asString());
        return text.toString();
    }

    static Long tokens(JsonNode node) { return node.isIntegralNumber() && node.canConvertToLong() && node.asLong()>=0 ? node.asLong() : null; }

    static ApiProblem httpError(int status,byte[] bytes) {
        return switch(status) {
            case 401 -> problem(502,"AI_UPSTREAM_AUTH_FAILED");
            case 403 -> problem(502,"AI_UPSTREAM_PERMISSION_DENIED");
            case 404,405 -> problem(502,"AI_PROTOCOL_UNSUPPORTED");
            case 408,504 -> problem(504,"AI_UPSTREAM_TIMEOUT");
            case 429,529 -> problem(502,"AI_UPSTREAM_RATE_LIMITED");
            case 400,422 -> requestError(bytes);
            default -> problem(502,"AI_UPSTREAM_FAILED");
        };
    }
    private static ApiProblem requestError(byte[] bytes) {
        String type="",code="",param="",message="";
        try {
            var root=JSON.readTree(bytes); var error=root.path("error");
            if(error.isObject()) {
                type=error.path("type").asString(""); code=error.path("code").asString("");
                param=error.path("param").asString(""); message=error.path("message").asString("");
            } else {
                type=root.path("type").asString(""); code=root.path("code").asString("");
                param=root.path("param").asString(""); message=root.path("message").asString("");
            }
        } catch(RuntimeException ignored) { /* A non-JSON error body only affects classification. */ }
        return classify(type,code,param,message);
    }
    static ApiProblem classify(String type,String code,String param,String message) {
        String all=(type+" "+code+" "+param+" "+message).toLowerCase(Locale.ROOT);
        if(all.contains("authentication")||all.contains("invalid_api_key")||all.contains("unauthorized"))
            return problem(502,"AI_UPSTREAM_AUTH_FAILED");
        if(all.contains("permission")||all.contains("insufficient_quota")||all.contains("billing")
            ||all.contains("credit balance")||all.contains("quota"))
            return problem(502,"AI_UPSTREAM_PERMISSION_DENIED");
        if(code.contains("model_not_found")||all.contains("model_not_found")||all.contains("model_not_supported")
            ||(all.contains("model")&&(all.contains("not found")||all.contains("does not exist")
                ||all.contains("not available")||all.contains("unsupported")||all.contains("invalid model"))))
            return problem(502,"AI_MODEL_UNAVAILABLE");
        if((all.contains("stream")||all.contains("sse"))&&(all.contains("unsupported")||all.contains("not supported")))
            return problem(502,"AI_STREAM_UNSUPPORTED");
        if((all.contains("tool")||all.contains("function"))&&(all.contains("unsupported")||all.contains("not supported")))
            return problem(502,"AI_TOOLS_UNSUPPORTED");
        return problem(502,"AI_REQUEST_INVALID");
    }
    static ApiProblem streamError(JsonNode error) {
        if(error==null||!error.isObject()) return problem(502,"AI_UPSTREAM_FAILED");
        return classify(error.path("type").asString(""),error.path("code").asString(""),
            error.path("param").asString(""),error.path("message").asString(""));
    }
}
