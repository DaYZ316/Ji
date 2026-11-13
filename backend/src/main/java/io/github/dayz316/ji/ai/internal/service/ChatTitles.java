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
 * Generates one internal Chinese title for a new chat after its first turn. The database row is the
 * queue and the claim; failures only leave the original first-message title in place.
 */
@Service
public class ChatTitles {
    private static final int MAX_EXCERPT = 1200;
    private static final int MAX_TITLE = 20;
    private static final Duration TIMEOUT = Duration.ofSeconds(10);
    private static final String SYSTEM = """
        你是会话标题生成器。根据用户的首条问题和小迹的有效回复，生成一个简短的中文标题。
        只输出标题本身：建议 6 至 16 个汉字，最多 20 个字；不要引号、书名号、句号、冒号、解释、前缀或 Markdown。
        概括具体主题，不要照抄原句，不泄露用户身份或隐私信息。
        """;
    private final AiPlanSessionMapper tasks;
    private final AiTaskEntryMapper entries;
    private final AiService ai;
    private final ChatUpdates chat;
    private final UserDirectory users;
    private final JsonMapper json;
    private final TransactionTemplate tx;
    private final ExecutorService executor;
    private final Semaphore slots = new Semaphore(2);
    private final AtomicInteger pending = new AtomicInteger();

    public ChatTitles(AiPlanSessionMapper tasks, AiTaskEntryMapper entries, AiService ai, ChatUpdates chat,
                      UserDirectory users, JsonMapper json, PlatformTransactionManager manager,
                      @Qualifier("aiTitleExecutor") ExecutorService executor) {
        this.tasks = tasks;
        this.entries = entries;
        this.ai = ai;
        this.chat = chat;
        this.users = users;
        this.json = json;
        this.tx = new TransactionTemplate(manager);
        this.executor = executor;
    }

    /**
     * Pins the first model request's connection and model before the streaming call, so a later
     * selection change cannot change the title request's target.
     */
    public void pin(UUID user, UUID task) {
        try {
            var row = tasks.selectOne(new QueryWrapper<AiPlanSession>().eq("id", task).eq("user_id", user));
            if (row == null || row.taskType == null || row.taskType != 2 || !Boolean.FALSE.equals(row.titleAttempted) || row.titleModel != null
                || entries.selectCount(new QueryWrapper<AiTaskEntry>().eq("task_id", task).eq("kind", "USER")) != 1) {
                return;
            }
            var target = ai.selectedTarget(user);
            var model = ai.modelOf(user, target);
            tasks.update(null, new UpdateWrapper<AiPlanSession>().eq("id", task).eq("user_id", user)
                .eq("title_attempted", false).isNull("title_model")
                .set("title_source", target.source().code())
                .set("title_connection_id", target.connectionId())
                .set("title_model", model));
        } catch (RuntimeException ignored) {
            // A missing or invalid connection leaves the title request to fall back later.
        }
    }

    /**
     * Runs in the background; the trigger never waits for the model and never surfaces a failure.
     */
    public void request(UUID user, UUID task, UUID operation, String reply) {
        if (reply == null || reply.isBlank()) {
            return;
        }
        try {
            if (!firstTurn(user, task)) {
                return;
            }
        } catch (RuntimeException ignored) {
            // Title work must never change the chat turn, including when the database check fails.
            return;
        }
        pending.incrementAndGet();
        try {
            executor.submit(RequestIds.wrap(() -> {
                try {
                    generate(user, task, operation, reply);
                } finally {
                    pending.decrementAndGet();
                }
            }));
        } catch (RuntimeException ignored) {
            // The original first-message title remains when the instance cannot accept the work.
            pending.decrementAndGet();
        }
    }

    /**
     * Number of accepted title tasks that have not finished yet.
     */
    public int pending() {
        return pending.get();
    }

    // Checked on the triggering thread so a fast second message cannot turn away a valid first turn.
    private boolean firstTurn(UUID user, UUID task) {
        var row = tasks.selectOne(new QueryWrapper<AiPlanSession>().eq("id", task).eq("user_id", user));
        if (row == null || row.taskType == null || row.taskType != 2 || !Boolean.FALSE.equals(row.titleAttempted)) {
            return false;
        }
        return entries.selectCount(new QueryWrapper<AiTaskEntry>().eq("task_id", task).eq("kind", "USER")) == 1;
    }

    private void generate(UUID user, UUID task, UUID operation, String reply) {
        boolean acquired = false;
        try {
            slots.acquire();
            acquired = true;
            if (!claim(user, task)) {
                return;
            }
            var question = firstQuestion(task);
            if (question == null || question.isBlank()) {
                return;
            }
            var pinned = pinned(user, task);
            if (pinned == null) {
                return;
            }
            var messages = List.of(
                new AiUpstream.Message("system", SYSTEM),
                new AiUpstream.Message("user", "用户首条问题：\n" + excerpt(question) + "\n\n小迹回复：\n" + excerpt(reply)));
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
        }
    }

    // One conditional update is the claim: recovery, duplicate callbacks and other instances cannot win twice.
    private boolean claim(UUID user, UUID task) {
        return tasks.update(null, new UpdateWrapper<AiPlanSession>().eq("id", task).eq("user_id", user)
            .eq("task_type", 2).eq("title_attempted", false).set("title_attempted", true)) == 1;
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
            tx.executeWithoutResult(s -> {
                users.lockExisting(user);
                var row = tasks.selectOne(new QueryWrapper<AiPlanSession>().eq("id", task).eq("user_id", user));
                if (row == null || row.taskType == null || row.taskType != 2) {
                    return;
                }
                tasks.update(null, new UpdateWrapper<AiPlanSession>().eq("id", task).eq("user_id", user)
                    .set("title", title).set("version", (row.version == null ? 0 : row.version) + 1));
                chat.event(user, task, operation, "STATE", Map.of());
            });
        } catch (RuntimeException ignored) {
            // A deleted conversation or user is not written back.
        }
    }

    private String text(String content) {
        try {
            var node = json.readTree(content);
            return node.isString() ? node.asString() : content;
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
        var text = raw.strip().replaceFirst("^#{1,6}\\s*", "").replaceFirst("^(会话标题|标题)\\s*[:：]\\s*", "");
        var lines = text.lines().filter(line -> !line.isBlank()).toList();
        if (lines.size() != 1) {
            return null;
        }
        text = lines.getFirst().strip().replaceAll("^[*_`~]+", "").replaceAll("[*_`~]+$", "");
        text = stripQuotes(text.replaceAll("[。．.]+$", "").strip()).replaceAll("[。．.]+$", "").strip();
        if (text.isEmpty() || text.codePointCount(0, text.length()) > MAX_TITLE || text.chars().anyMatch(Character::isISOControl)
            || text.codePoints().noneMatch(c -> Character.UnicodeScript.of(c) == Character.UnicodeScript.HAN)) {
            return null;
        }
        return text;
    }

    private static String stripQuotes(String text) {
        if (text.length() < 2) {
            return text;
        }
        char first = text.charAt(0);
        char last = text.charAt(text.length() - 1);
        boolean quoted = (first == '"' && last == '"') || (first == '“' && last == '”')
            || (first == '「' && last == '」') || (first == '『' && last == '』');
        return quoted ? text.substring(1, text.length() - 1).strip() : text;
    }

    private record Pinned(Target target, String model) {
    }
}
