package io.github.dayz316.ji.ai.internal.service;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.function.Consumer;
import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/**
 * Reads the native SSE streams of the supported protocols into the same internal completion shape.
 * Tool arguments may arrive in arbitrary fragments; nothing is exposed besides user-visible text.
 */
final class AiProtocolStreams {
    private AiProtocolStreams() {}
    private static final JsonMapper JSON=JsonMapper.builder().build();
    private interface Handler { void accept(String event,JsonNode data); }
    private static final class Call {
        String id,name;
        final StringBuilder arguments=new StringBuilder();
    }

    static AiUpstream.AgentCompletion read(AiModels.Protocol protocol,InputStream body,Consumer<String> text) throws IOException {
        return switch(protocol) {
            case CHAT_COMPLETIONS -> AgentStreamDecoder.read(body,text);
            case RESPONSES -> responses(body,text);
            case ANTHROPIC_MESSAGES -> anthropic(body,text);
        };
    }

    private static AiUpstream.AgentCompletion responses(InputStream body,Consumer<String> text) throws IOException {
        var calls=new LinkedHashMap<String,Call>(); var content=new StringBuilder();
        var usage=new Long[2]; var completed=new boolean[1];
        readSse(body,(event,data)->{
            String type=data.path("type").asString(event);
            switch(type) {
                case "response.output_text.delta" -> {
                    if(data.path("delta").isString()) {
                        String delta=data.path("delta").asString();
                        content.append(delta); if(!delta.isEmpty()) text.accept(delta);
                    }
                }
                case "response.output_item.added" -> {
                    var item=data.path("item");
                    if("function_call".equals(item.path("type").asString())) {
                        var call=calls.computeIfAbsent(item.path("id").asString(item.path("call_id").asString("")),k->new Call());
                        if(!item.path("call_id").asString("").isBlank()) call.id=item.path("call_id").asString();
                        if(!item.path("name").asString("").isBlank()) call.name=item.path("name").asString();
                    }
                }
                case "response.function_call_arguments.delta" -> {
                    if(data.path("delta").isString()) {
                        var call=calls.computeIfAbsent(data.path("item_id").asString(""),k->new Call());
                        call.arguments.append(data.path("delta").asString());
                    }
                }
                case "response.output_item.done" -> {
                    var item=data.path("item");
                    if("function_call".equals(item.path("type").asString())) {
                        var call=calls.computeIfAbsent(item.path("id").asString(item.path("call_id").asString("")),k->new Call());
                        if(call.id==null||call.id.isBlank()) call.id=item.path("call_id").asString("");
                        if(call.name==null||call.name.isBlank()) call.name=item.path("name").asString("");
                        if(call.arguments.isEmpty()&&item.path("arguments").isString())
                            call.arguments.append(item.path("arguments").asString());
                    }
                }
                case "response.completed" -> {
                    completed[0]=true;
                    var response=data.path("response");
                    var tokens=response.path("usage");
                    usage[0]=AiUpstream.tokens(tokens.path("input_tokens"));
                    usage[1]=AiUpstream.tokens(tokens.path("output_tokens"));
                    if(calls.isEmpty()) for(var call:AiUpstream.responseCalls(response)) {
                        var fallback=new Call(); fallback.id=call.id(); fallback.name=call.function().name();
                        fallback.arguments.append(call.function().arguments());
                        calls.put(call.id(),fallback);
                    }
                    if(content.isEmpty()&&response.path("output").isArray()) content.append(AiUpstream.responseText(response));
                }
                case "response.incomplete" -> throw problem(502,"AI_RESPONSE_INVALID");
                case "response.failed" -> throw AiUpstream.streamError(data.path("response").path("error"));
                case "error" -> throw AiUpstream.streamError(data.path("error").isObject()?data.path("error"):data);
                default -> { }
            }
        });
        if(!completed[0]) throw problem(502,"AI_RESPONSE_INVALID");
        var wire=new ArrayList<AiUpstream.ToolCall>(); var ids=new HashSet<String>();
        for(var call:calls.values()) {
            String arguments=call.arguments.isEmpty()?"{}":call.arguments.toString();
            AiUpstream.validateCall(call.id,"function",call.name,arguments,ids);
            wire.add(new AiUpstream.ToolCall(call.id,"function",new AiUpstream.FunctionCall(call.name,arguments)));
        }
        if(content.toString().isBlank()&&wire.isEmpty()) throw problem(502,"AI_TOOLS_UNSUPPORTED");
        return new AiUpstream.AgentCompletion(content.toString(),List.copyOf(wire),usage[0],usage[1]);
    }

    private static AiUpstream.AgentCompletion anthropic(InputStream body,Consumer<String> text) throws IOException {
        var calls=new TreeMap<Integer,Call>(); var content=new StringBuilder();
        var usage=new Long[2]; var stopped=new boolean[1]; var stopReason=new String[1];
        readSse(body,(event,data)->{
            String type=data.path("type").asString(event);
            switch(type) {
                case "message_start" -> usage[0]=AiUpstream.tokens(data.path("message").path("usage").path("input_tokens"));
                case "content_block_start" -> {
                    var block=data.path("content_block");
                    if("tool_use".equals(block.path("type").asString())) {
                        var call=new Call(); call.id=block.path("id").asString(""); call.name=block.path("name").asString("");
                        calls.put(data.path("index").asInt(),call);
                    }
                }
                case "content_block_delta" -> {
                    var delta=data.path("delta");
                    if("text_delta".equals(delta.path("type").asString())) {
                        String value=delta.path("text").asString("");
                        content.append(value); if(!value.isEmpty()) text.accept(value);
                    } else if("input_json_delta".equals(delta.path("type").asString())) {
                        var call=calls.computeIfAbsent(data.path("index").asInt(),k->new Call());
                        call.arguments.append(delta.path("partial_json").asString(""));
                    }
                }
                case "message_delta" -> {
                    var output=AiUpstream.tokens(data.path("usage").path("output_tokens"));
                    if(output!=null) usage[1]=output;
                    if(data.path("delta").path("stop_reason").isString()) stopReason[0]=data.path("delta").path("stop_reason").asString();
                }
                case "message_stop" -> stopped[0]=true;
                case "error" -> throw AiUpstream.streamError(data.path("error"));
                default -> { }
            }
        });
        if(!stopped[0]) throw problem(502,"AI_RESPONSE_INVALID");
        if("max_tokens".equals(stopReason[0])) throw problem(502,"AI_RESPONSE_INVALID");
        var wire=new ArrayList<AiUpstream.ToolCall>(); var ids=new HashSet<String>();
        for(var call:calls.values()) {
            String arguments=call.arguments.isEmpty()?"{}":call.arguments.toString();
            AiUpstream.validateCall(call.id,"function",call.name,arguments,ids);
            wire.add(new AiUpstream.ToolCall(call.id,"function",new AiUpstream.FunctionCall(call.name,arguments)));
        }
        if(content.toString().isBlank()&&wire.isEmpty()) throw problem(502,"AI_TOOLS_UNSUPPORTED");
        return new AiUpstream.AgentCompletion(content.toString(),List.copyOf(wire),usage[0],usage[1]);
    }

    /** SSE frames may label their payload with an event name, a payload type, or both. */
    private static void readSse(InputStream body,Handler handler) throws IOException {
        var bounded=new FilterInputStream(body) {
            int count;
            private void add(int size) { count+=Math.max(0,size); if(count>1_048_576) throw problem(502,"AI_RESPONSE_INVALID"); }
            @Override public int read() throws IOException { int value=in.read(); add(value<0?0:1); return value; }
            @Override public int read(byte[] b,int off,int len) throws IOException { int n=in.read(b,off,len); add(n); return n; }
        };
        var reader=new BufferedReader(new InputStreamReader(bounded,StandardCharsets.UTF_8));
        String event=""; var data=new StringBuilder(); String line;
        while((line=reader.readLine())!=null) {
            if(line.isEmpty()) {
                if(!data.isEmpty()) { dispatch(event,data.toString(),handler); event=""; data.setLength(0); }
                continue;
            }
            if(line.startsWith(":")) continue;
            if(line.startsWith("event:")) event=line.substring(6).strip();
            else if(line.startsWith("data:")) {
                if(!data.isEmpty()) data.append('\n');
                data.append(line.substring(5).stripLeading());
            }
        }
        if(!data.isEmpty()) dispatch(event,data.toString(),handler);
    }
    private static void dispatch(String event,String data,Handler handler) {
        if("[DONE]".equals(data)) return;
        try {
            var node=JSON.readTree(data);
            if(node!=null) handler.accept(event,node);
        } catch(io.github.dayz316.ji.shared.api.ApiProblem ex) { throw ex; }
        catch(RuntimeException ex) { throw problem(502,"AI_RESPONSE_INVALID"); }
    }
}
