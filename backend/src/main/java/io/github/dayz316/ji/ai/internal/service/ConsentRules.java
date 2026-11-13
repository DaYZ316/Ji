package io.github.dayz316.ji.ai.internal.service;

import java.util.regex.Pattern;

import static io.github.dayz316.ji.ai.internal.service.AgentModels.Consent;
import static io.github.dayz316.ji.ai.internal.service.AgentModels.ConsentReply;
import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/**
 * The classifier is advisory: short ambiguous, conditional, negative or questioning text cannot approve a write.
 */
final class ConsentRules {
    private static final Pattern APPROVAL = Pattern.compile("同意|确认|执行|就这样|按.{0,80}(改|调整|方案)|^(好|好的|可以|行|没问题|yes|ok|okay|sure)[。！!\\s]*$", Pattern.CASE_INSENSITIVE);
    private static final Pattern QUALIFIER = Pattern.compile("[?？]|吗|是否|能否|如果|但是|不过|先别|不要|不用|取消|拒绝|不(同意|接受|改)|再(少|多|改)|还要|同意(先)?(讨论|考虑|创建一个|新建一个)|可以(先)?(看看|找|创建一个)");
    private static final Pattern REJECTION = Pattern.compile("不要|不用|取消|拒绝|停止|不(同意|接受|要|用|改)|别(改|执行)|^(no|reject|cancel)[。！!\\s]*$", Pattern.CASE_INSENSITIVE);

    static ConsentReply grounded(ConsentReply reply, String message) {
        if (!message.equals(reply.evidence())) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
        boolean approve = reply.decision() == Consent.ACCEPT && (!APPROVAL.matcher(message.strip()).find() || QUALIFIER.matcher(message).find());
        boolean reject = reply.decision() == Consent.REJECT && !REJECTION.matcher(message.strip()).find();
        return approve || reject ? new ConsentReply(Consent.UNCLEAR, message, "这项操作尚未执行。请确认是否按上方的具体方案执行，或告诉我需要怎样修改") : reply;
    }
}
