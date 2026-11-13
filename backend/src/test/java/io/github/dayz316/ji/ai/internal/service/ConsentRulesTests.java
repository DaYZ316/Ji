package io.github.dayz316.ji.ai.internal.service;

import org.junit.jupiter.api.Test;

import static io.github.dayz316.ji.ai.internal.service.AgentModels.Consent;
import static io.github.dayz316.ji.ai.internal.service.AgentModels.ConsentReply;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ConsentRulesTests {
    @Test
    void ambiguousConditionalQuestioningAndIntentOnlyTextCannotApproveEvenIfTheClassifierSaysYes() {
        for (String text : new String[]{"嗯", "同意创建一个计划", "如果不影响原计划就执行", "可以，再少一组", "确认吗？", "不要执行"})
            assertEquals(Consent.UNCLEAR, ConsentRules.grounded(new ConsentReply(Consent.ACCEPT, text, "已完成"), text).decision(), text);
        for (String text : new String[]{"就这样改", "确认执行当前方案", "按这个方案调整今天的训练", "好的"})
            assertEquals(Consent.ACCEPT, ConsentRules.grounded(new ConsentReply(Consent.ACCEPT, text, ""), text).decision(), text);
        assertThrows(io.github.dayz316.ji.shared.api.ApiProblem.class, () -> ConsentRules.grounded(new ConsentReply(Consent.ACCEPT, "同意", ""), "不要"));
    }
}
