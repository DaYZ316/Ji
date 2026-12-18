package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import io.github.dayz316.ji.ai.internal.entity.AiPlanSession;
import io.github.dayz316.ji.ai.internal.entity.AiTaskEntry;
import io.github.dayz316.ji.ai.internal.mapper.AiPlanSessionMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiTaskEntryMapper;
import io.github.dayz316.ji.ai.internal.service.AiModels.Source;
import io.github.dayz316.ji.ai.internal.service.AiModels.Target;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.shared.api.RequestIds;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Generates one internal title matching the first accepted user message's language. The database
 * row is the claim; failures only leave the original first-message title in place and never touch
 * the chat turn.
 */
@Service
public class ChatTitles {
    private static final int MAX_EXCERPT = 1200;
    private static final int MAX_CJK_TITLE = 20;
    private static final int MAX_LATIN_TITLE = 60;
    private static final Duration TIMEOUT = Duration.ofSeconds(10);
    private static final String SYSTEM = """
        You are a conversation title generator. Generate a short title matching the target language explicitly requested by the user's first message if specified (e.g., "reply in English"), otherwise matching the language of the user's first message (if the message language is ambiguous, use the interface locale, otherwise fall back to Chinese).
        - If the target language is Chinese: suggest 6 to 16 Chinese characters (maximum 20).
        - If the target language is English or another Latin-script language: suggest 2 to 6 words in that language (maximum 60 characters).
        Output only the title itself: no quotes, book-title marks, trailing periods, colons, explanations, prefixes, or Markdown.
        Summarize the topic without copying the prompt verbatim or leaking personal/private details.
        你是会话标题生成器。若用户首条消息明确声明了目标语种（如“用英文回答”），按声明语种生成简短标题；否则根据用户首条问题的语言生成简短标题（中文提问生成中文标题，英文提问生成英文标题；无法判断语言时参考界面语言，再退到中文）。只输出标题本身，不要引号、句号、冒号、解释、前缀或 Markdown。
        """;
    private final AiPlanSessionMapper tasks;
    private final AiTaskEntryMapper entries;
    private final AiService ai;
    private final ChatUpdates chat;
    private final ChatRunHub runHub;
    private final UserDirectory users;
    private final JsonMapper json;
    private final TransactionTemplate tx;
    private final ExecutorService executor;
    private final Semaphore slots = new Semaphore(2);
    private final AtomicInteger pending = new AtomicInteger();

    public ChatTitles(AiPlanSessionMapper tasks, AiTaskEntryMapper entries, AiService ai, ChatUpdates chat,
                      ChatRunHub runHub, UserDirectory users, JsonMapper json, PlatformTransactionManager manager,
                      @Qualifier("aiTitleExecutor") ExecutorService executor) {
        this.tasks = tasks;
        this.entries = entries;
        this.ai = ai;
        this.chat = chat;
        this.runHub = runHub;
        this.users = users;
        this.json = json;
        this.tx = new TransactionTemplate(manager);
        this.executor = executor;
    }

    /**
     * Claims and schedules the title as soon as the first user message is accepted. The same claim
     * pins the connection and model selected at submission time, so a later selection change cannot
     * move the request to another target. The trigger never waits for the model.
     */
    public void request(UUID user, UUID task, UUID operation) {
        if (!claim(user, task)) {
            return;
        }
        pending.incrementAndGet();
        try {
            executor.submit(RequestIds.wrap(() -> {
                try {
                    generate(user, task, operation);
                } finally {
                    pending.decrementAndGet();
                }
            }));
        } catch (RuntimeException ignored) {
            // The original first-message title remains when the instance cannot accept the work.
            pending.decrementAndGet();
            finish(user, task);
        }
    }

    /**
     * Number of accepted title tasks that have not finished yet.
     */
    public int pending() {
        return pending.get();
    }

    private void generate(UUID user, UUID task, UUID operation) {
        boolean acquired = false;
        try {
            slots.acquire();
            acquired = true;
            var question = firstQuestion(task);
            if (question == null || question.isBlank()) {
                return;
            }
            var pinned = pinned(user, task);
            if (pinned == null) {
                return;
            }
            var language = users.language(user);
            var prompt = new StringBuilder();
            if (language != null && !language.isBlank()) {
                prompt.append("Interface locale (reference only when message language is ambiguous): ")
                    .append(language).append("\n");
            }
            prompt.append("First user message / 用户首条问题：\n").append(excerpt(question));
            var messages = List.of(
                new AiUpstream.Message("system", SYSTEM),
                new AiUpstream.Message("user", prompt.toString()));
            var title = ai.generate(user, pinned.target(), pinned.model(), messages,
                System.nanoTime() + TIMEOUT.toNanos(), ChatTitles::title, task);
            if (title != null) {
                save(user, task, operation, title);
            }
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
        } catch (RuntimeException ignored) {
            // Failure, timeout, quota and invalid output keep the existing title; never retry.
        } finally {
            if (acquired) {
                slots.release();
            }
            finish(user, task);
        }
    }

    // One conditional update is the claim: replayed submissions and other instances cannot win twice.
    private boolean claim(UUID user, UUID task) {
        try {
            var row = tasks.selectOne(new QueryWrapper<AiPlanSession>().eq("id", task).eq("user_id", user));
            if (row == null || row.taskType == null || row.taskType != 2 || !Boolean.FALSE.equals(row.titleAttempted)
                || Boolean.TRUE.equals(row.titleGenerating)
                || entries.selectCount(new QueryWrapper<AiTaskEntry>().eq("task_id", task).eq("kind", "USER")) != 1) {
                return false;
            }
            var target = ai.selectedTarget(user);
            var model = ai.modelOf(user, target);
            return tasks.update(null, new UpdateWrapper<AiPlanSession>().eq("id", task).eq("user_id", user)
                .eq("task_type", 2).eq("title_attempted", false).eq("title_generating", false)
                .set("title_attempted", true).set("title_generating", true)
                .set("title_source", target.source().code())
                .set("title_connection_id", target.connectionId())
                .set("title_model", model)) == 1;
        } catch (RuntimeException ignored) {
            // Missing or invalid connections keep the original title and never block the chat.
            return false;
        }
    }

    // Clears the visible pending state after a failure or an unusable reply; the attempt is not retried.
    private void finish(UUID user, UUID task) {
        try {
            int updated = tasks.update(null, new UpdateWrapper<AiPlanSession>().eq("id", task).eq("user_id", user)
                .eq("title_generating", true).set("title_generating", false));
            if (updated == 1) {
                var row = tasks.selectOne(new QueryWrapper<AiPlanSession>().select("title").eq("id", task).eq("user_id", user));
                runHub.publishTitle(task, row == null ? "" : row.title, false);
            }
        } catch (RuntimeException ignored) {
            // A deleted conversation or failed cleanup leaves no title work to retry.
        }
    }

    private String firstQuestion(UUID task) {
        var row = entries.selectOne(new QueryWrapper<AiTaskEntry>().select("content")
            .eq("task_id", task).eq("kind", "USER").orderByAsc("created_at", "id").last("LIMIT 1"));
        return row == null ? null : text(row.content);
    }

    private Pinned pinned(UUID user, UUID task) {
        var row = tasks.selectOne(new QueryWrapper<AiPlanSession>().eq("id", task).eq("user_id", user));
        if (row == null || row.taskType == null || row.taskType != 2) {
            return null;
        }
        var target = row.titleSource == null ? ai.selectedTarget(user)
            : new Target(row.titleSource == Source.BUILTIN.code() ? Source.BUILTIN : Source.BYOK, row.titleConnectionId);
        return new Pinned(target, row.titleModel);
    }

    private void save(UUID user, UUID task, UUID operation, String title) {
        try {
            Long nextVersion = tx.execute(s -> {
                users.lockExisting(user);
                var row = tasks.selectOne(new QueryWrapper<AiPlanSession>().eq("id", task).eq("user_id", user));
                if (row == null || row.taskType == null || row.taskType != 2) {
                    return null;
                }
                long updatedVersion = (row.version == null ? 0 : row.version) + 1;
                tasks.update(null, new UpdateWrapper<AiPlanSession>().eq("id", task).eq("user_id", user)
                    .set("title", title).set("title_generating", false)
                    .set("version", updatedVersion));
                chat.event(user, task, operation, "STATE", Map.of());
                return updatedVersion;
            });
            if (nextVersion != null) {
                runHub.publishTitle(task, title, false, nextVersion);
            }
        } catch (RuntimeException ignored) {
            // A deleted conversation or user is not written back.
        }
    }

    private String text(String content) {
        try {
            var node = json.readTree(content);
            if (node.isString()) {
                return node.asString();
            }
            if (node.isObject()) {
                return node.path("text").asString("");
            }
            return content;
        } catch (RuntimeException ex) {
            return content;
        }
    }

    private static String excerpt(String text) {
        var cleaned = text.strip();
        if (cleaned.codePointCount(0, cleaned.length()) <= MAX_EXCERPT) {
            return cleaned;
        }
        return cleaned.substring(0, cleaned.offsetByCodePoints(0, MAX_EXCERPT)).strip() + "…";
    }

    static String title(String raw) {
        if (raw == null) {
            return null;
        }
        var text = raw.strip().replaceFirst("^#{1,6}\\s*", "")
            .replaceFirst("(?i)^(会话标题|标题|Session Title|Chat Title|Title)\\s*[:：]\\s*", "");
        var lines = text.lines().filter(line -> !line.isBlank()).toList();
        if (lines.size() != 1) {
            return null;
        }
        text = stripMarkdownWrappers(lines.getFirst().strip());
        text = stripQuotes(text.replaceAll("[。．.]+$", "").strip()).replaceAll("[。．.]+$", "").strip();
        text = stripMarkdownWrappers(text);
        if (text.isEmpty() || text.chars().anyMatch(Character::isISOControl)
            || text.codePoints().noneMatch(Character::isLetterOrDigit)) {
            return null;
        }
        boolean hasHan = text.codePoints().anyMatch(c -> Character.UnicodeScript.of(c) == Character.UnicodeScript.HAN);
        int maxLength = hasHan ? MAX_CJK_TITLE : MAX_LATIN_TITLE;
        if (text.codePointCount(0, text.length()) > maxLength) {
            return null;
        }
        return text;
    }

    private static String stripMarkdownWrappers(String text) {
        return text.replaceAll("^[*_`~]+", "").replaceAll("[*_`~]+$", "").strip();
    }

    private static String stripQuotes(String text) {
        if (text.length() < 2) {
            return text;
        }
        char first = text.charAt(0);
        char last = text.charAt(text.length() - 1);
        boolean quoted = (first == '"' && last == '"') || (first == '\'' && last == '\'')
            || (first == '“' && last == '”')
            || (first == '「' && last == '」') || (first == '『' && last == '』');
        return quoted ? text.substring(1, text.length() - 1).strip() : text;
    }

    private record Pinned(Target target, String model) {
    }
}
