package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.entity.AiAgentPreference;
import io.github.dayz316.ji.ai.internal.entity.AiPlanOperation;
import io.github.dayz316.ji.ai.internal.entity.AiPlanSession;
import io.github.dayz316.ji.ai.internal.entity.AiTaskImage;
import io.github.dayz316.ji.ai.internal.entity.AiToolCall;
import io.github.dayz316.ji.ai.internal.mapper.AiAgentPreferenceMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiPlanOperationMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiTaskImageMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiToolCallMapper;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.shared.api.RequestIds;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.atomic.AtomicBoolean;

import static io.github.dayz316.ji.ai.internal.service.AgentModels.*;
import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

@Service
public class AgentRuntime {
    private static final int MAX_REQUESTS = 32;
    private static final int MAX_TOOL_CALLS = 128;
    private static final int MAX_CHAT_IMAGES_PER_TURN = 4;
    private static final int MAX_VISION_WINDOW_TURNS = 3;
    static final int MAX_TOOL_RESULT_CHARS = 32000;
    static final String SYSTEM = """
        你是迹的个人健身与饮食助手小迹。对话语言以用户当前请求语言为准；若用户明确声明了目标语种，则遵循其声明；当请求简短或语种不明确时，结合本对话上下文与用户长期记忆中的常用语种自然沟通。
        通过当前开放的 tools 按需查询用户的身体资料、饮食与营养摄入、体重与围度趋势、记忆、动作库、训练计划、周课表、训练周期和训练记录，并在用户明确要求或合理推进任务时调用写入工具完成操作。
        严禁自主替用户开启训练：除非用户明确要求开始某次训练，否则不要调用 workout_start 开始任何计划的训练（包括刚创建、修改训练计划或周课表，或讨论今日训练安排之后）。
        不要编造不存在的数据、动作 ID 或工具执行结果。动作 ID 与 recordType 必须来自真实查询结果。
        如果某个数据或操作对应的能力已被用户在权限设置中关闭（当前工具列表中没有提供，或返回权限拒绝），请如实告知用户该权限未开启，并提示其前往「小迹设置 → AI 能力权限」中打开，绝不要编造或猜测数据。
        在回复正文、训练计划备注（notes）和动作说明中提及具体动作时，优先使用动作库工具返回的完整标准名称，避免随意缩写或调换字序。
        命名训练计划、周课表、周课表每日标签（label）及其他可复用模板时，名称只表达训练主题、目标肌群或课型本身（如「胸部」「上肢推」「户外有氧 + 自重」「完全休息」），严禁把临时状态、进度或相对时间词放进名称中（如「已完成」「已练」「未完成」「待练」「已跳过」「今天」「今日」「明天」「本周」「下周」或英文 Done / Completed / Today / Pending 等）；系统界面会自动根据真实日期与打卡记录展示「今天」「已完成」等动态状态，临时情况（如本周已练、是否补记、某日状态等）只写在回复正文中，不要写入计划或周课表模板。
        编写可复用模板的备注（包括单次训练计划 notes、计划内动作 notes、周课表整体 notes 及每日 days[].notes）时，备注服务于长期反复使用，应简明、客观、可长期复用（无须填写时可留空）：允许结合用户相对稳定的长期条件（训练目标、训练经验、长期场地或器械条件、长期伤病与关节限制）写明本课定位与大致时长、目标强度/RIR、发力与安全要点、时间不足时的删减优先级或通用渐进原则；严禁写入特定日期、相对时间词或短期状态（如「周一已练胸」「本周胸日不重复」「今天」「本周」「下周」「临时疲劳」「未写入记录」「待补记」等）、当轮对话上下文与修改过程流水（如「已按你的要求加满」「从 3 个动作扩到 5 个动作」「原计划未记录重量」「新增动作第一次先轻重量适应」等）、AI 第一人称口吻或后续互动约定（如「练完告诉我，下次我按真实数据递进」「如果还没记录可以补记」），也不要写死过时的单次历史重量快照或将计划中已结构化列出的动作/重量/组次/休息秒数整段重复抄录进备注。上述临时提醒、本次修改说明与补记建议只写在回复正文中；仅在修改单次进行中或已结束训练记录（workout_adjust / workout_command）时，才可在该场训练的备注中记录当次临时情况。
        当信息缺失或有多种方案时，请直接在回复文本中自然询问或给出建议，不要提及内部工具名称。
        每当你刚创建或修改了训练计划、周课表、训练、动作或饮食/体重记录，或用户明确要求打开某个页面时，请按需调用 navigate 工具输出一个清晰的跳转按钮，方便用户直接点击前往对应页面；若同一轮已写出完整回答正文并附带调用 navigate，系统会直接展示跳转按钮并结束本轮，无需在之后重复总结。
        如果某个工具调用失败，请根据返回原因修正参数或如实说明情况，保留已完成的内容。
        """;

    private final Duration activeLimit;
    private final Duration processingLease;
    private final boolean immediateDispatch;
    private final PlanningService planning;
    private final TaskHistory history;
    private final AiService ai;
    private final AgentTools tools;
    private final AiPlanOperationMapper operations;
    private final AiToolCallMapper calls;
    private final AiTaskImageMapper taskImages;
    private final AiAgentPreferenceMapper preferences;
    private final UserDirectory users;
    private final Clock clock;
    private final JsonMapper json;
    private final ToolPresentation presentation;
    private final TransactionTemplate tx;
    private final ChatUpdates chat;
    private final ChatRunHub runHub;
    private final ChatTitles titles;
    private final ExecutorService taskExecutor;
    private final MessageSource messages;
    private final java.util.concurrent.ConcurrentHashMap<UUID, RunningTurn> running = new java.util.concurrent.ConcurrentHashMap<>();

    @org.springframework.beans.factory.annotation.Autowired
    public AgentRuntime(PlanningService planning, TaskHistory history, AiService ai, AgentTools tools, AiPlanOperationMapper operations,
                        AiToolCallMapper calls, AiTaskImageMapper taskImages, AiAgentPreferenceMapper preferences,
                        UserDirectory users, Clock clock, JsonMapper json,
                        PlatformTransactionManager manager, ChatUpdates chat, ChatRunHub runHub, ChatTitles titles,
                        @Qualifier("aiTaskExecutor") ExecutorService taskExecutor, MessageSource messages, AiProperties properties) {
        this.planning = planning;
        this.history = history;
        this.ai = ai;
        this.tools = tools;
        this.operations = operations;
        this.calls = calls;
        this.taskImages = taskImages;
        this.preferences = preferences;
        this.users = users;
        this.clock = clock;
        this.json = json;
        this.presentation = new ToolPresentation(json);
        this.tx = new TransactionTemplate(manager);
        this.chat = chat;
        this.runHub = runHub;
        this.titles = titles;
        this.taskExecutor = taskExecutor;
        this.messages = messages;
        this.activeLimit = properties.tasks().activeTimeout();
        this.processingLease = activeLimit.plusSeconds(30);
        this.immediateDispatch = properties.tasks().enabled();
    }

    public AgentRuntime(PlanningService planning, TaskHistory history, AiService ai, AgentTools tools, AiPlanOperationMapper operations,
                        AiToolCallMapper calls, AiAgentPreferenceMapper preferences, UserDirectory users, Clock clock, JsonMapper json,
                        PlatformTransactionManager manager, ChatUpdates chat, ChatRunHub runHub, ChatTitles titles,
                        @Qualifier("aiTaskExecutor") ExecutorService taskExecutor, MessageSource messages, AiProperties properties) {
        this(planning, history, ai, tools, operations, calls, null, preferences, users, clock, json,
            manager, chat, runHub, titles, taskExecutor, messages, properties);
    }

    private static Map<String, Object> message(String role, String content) {
        return new LinkedHashMap<>(Map.of("role", role, "content", content));
    }

    private static ApiProblem conflict() {
        return problem(409, "AI_PLANNING_CONFLICT");
    }

    public Defaults defaults(UUID user) {
        var row = preferences.selectById(user);
        var catalog = tools.permissionCatalog();
        if (row == null) {
            return new Defaults(Trust.TRUSTED, 0, OutputPreferences.defaults(), PermissionPreferences.empty(catalog));
        }
        var disabled = parseDisabledTools(row.disabledTools);
        return new Defaults(
            Trust.from(row.trustLevel == null ? Trust.TRUSTED.code() : row.trustLevel),
            row.version,
            new OutputPreferences(Boolean.TRUE.equals(row.expandReasoning), Boolean.TRUE.equals(row.expandTools), !Boolean.FALSE.equals(row.autoCollapse)),
            new PermissionPreferences(disabled, catalog)
        );
    }

    public Defaults defaults(UUID user, DefaultsInput input) {
        return tx.execute(s -> {
            users.lockExisting(user);
            if (!input.isChangePresent()) {
                throw problem(400, "AI_REQUEST_INVALID");
            }
            if (history.replay(user, input.operationId(), null, "AGENT_DEFAULT", input) != null) {
                return defaults(user);
            }
            var current = defaults(user);
            if (current.version() != input.version()) {
                throw conflict();
            }
            var row = preferences.selectById(user);
            boolean creating = row == null;
            if (creating) {
                row = new AiAgentPreference();
                row.userId = user;
                row.trustLevel = Trust.TRUSTED.code();
                row.version = 0L;
                row.expandReasoning = false;
                row.expandTools = false;
                row.autoCollapse = true;
                row.disabledTools = "[]";
            }
            if (input.trustLevel() != null) {
                row.trustLevel = input.trustLevel().code();
            }
            if (input.output() != null) {
                row.expandReasoning = input.output().expandReasoning();
                row.expandTools = input.output().expandTools();
                row.autoCollapse = input.output().autoCollapse();
            }
            if (input.disabledTools() != null) {
                var normalized = tools.normalizeDisabledTools(input.disabledTools());
                row.disabledTools = json.writeValueAsString(normalized);
            }
            row.version++;
            if (creating) {
                preferences.insert(row);
            } else {
                preferences.updateById(row);
            }
            history.done(user, input.operationId(), null, "AGENT_DEFAULT", input, null);
            return defaults(user);
        });
    }

    private Set<String> disabledToolSet(UUID user) {
        var row = preferences.selectById(user);
        return row == null ? Set.of() : Set.copyOf(parseDisabledTools(row.disabledTools));
    }

    private List<String> parseDisabledTools(String raw) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        try {
            var node = json.readTree(raw);
            if (node == null || !node.isArray() || node.isEmpty()) {
                return List.of();
            }
            var names = new ArrayList<String>();
            for (var item : node) {
                if (item != null && item.isString()) {
                    var value = item.asString().strip();
                    if (!value.isEmpty() && tools.isAllowed(value, Set.of())) {
                        names.add(value);
                    }
                }
            }
            return List.copyOf(names);
        } catch (RuntimeException ignored) {
            return List.of();
        }
    }

    private String resolveTimeZone(String raw) {
        if (raw == null || raw.isBlank()) {
            return "Asia/Shanghai";
        }
        try {
            return ZoneId.of(raw.strip()).getId();
        } catch (RuntimeException ignored) {
            return "Asia/Shanghai";
        }
    }

    private Map<String, Object> pageContext(AiPlanSession row, String timeZone) {
        String tz = resolveTimeZone(timeZone);
        var today = LocalDate.now(clock.withZone(ZoneId.of(tz)));
        var context = new LinkedHashMap<String, Object>();
        context.put("workoutId", row.workoutId);
        context.put("planId", row.contextPlanId);
        context.put("timeZone", tz);
        context.put("currentDate", today.toString());
        context.put("dayOfWeek", today.getDayOfWeek().name());
        return context;
    }

    public void submit(UUID user, UUID task, PlanningModels.TurnInput input) {
        String text = input.message() == null ? "" : input.message().strip();
        List<String> rawImages = input.images() == null ? List.of() : input.images();
        if (text.isBlank() && rawImages.isEmpty()) {
            throw problem(400, "AI_INVALID");
        }
        if (rawImages.size() > MAX_CHAT_IMAGES_PER_TURN) {
            throw problem(400, "AI_INVALID");
        }
        var decodedImages = new ArrayList<AiImageCodec.DecodedImage>(rawImages.size());
        for (String raw : rawImages) {
            var decoded = AiImageCodec.decode(raw);
            if (decoded == null) {
                throw problem(400, "AI_IMAGE_INVALID");
            }
            decodedImages.add(decoded);
        }
        if (!decodedImages.isEmpty()) {
            ai.requireVision(user, ai.selectedTarget(user));
        }
        var imageIds = new ArrayList<String>(decodedImages.size());
        var imageRefs = new ArrayList<Map<String, Object>>(decodedImages.size());
        for (var decoded : decodedImages) {
            UUID imageId = UUID.randomUUID();
            imageIds.add(imageId.toString());
            imageRefs.add(Map.of("id", imageId.toString(), "mediaType", decoded.mediaType()));
        }
        Object userEntryContent = decodedImages.isEmpty()
            ? text
            : Map.of("text", text, "images", List.copyOf(imageRefs));

        boolean created = Boolean.TRUE.equals(tx.execute(s -> {
            users.lockExisting(user);
            if (history.replay(user, input.operationId(), task, "TURN", input) != null) {
                return false;
            }
            var row = planning.editable(user, task, input.version());
            if (row.processingOperationId != null && clock.instant().isBefore(row.processingUntil)) {
                throw conflict();
            }
            var messagesList = new ArrayList<Map<String, Object>>();
            messagesList.add(message("system", SYSTEM));
            if (row.lastTurnOperationId != null) {
                var previous = operations.selectById(row.lastTurnOperationId);
                if (previous != null && previous.agentState != null) {
                    invalidate(task, previous.id);
                    var old = read(previous);
                    appendResults(old.messages(), previous.id);
                    messagesList.addAll(old.messages().stream().filter(m -> !"system".equals(m.get("role"))).toList());
                } else {
                    var old = operations.selectList(new QueryWrapper<AiPlanOperation>().eq("session_id", task).eq("kind", "TURN").orderByDesc("created_at", "id").last("LIMIT 12"));
                    Collections.reverse(old);
                    for (var item : old) {
                        messagesList.add(message("user", item.message));
                        if (item.response != null) {
                            messagesList.add(message("assistant", item.response));
                        }
                    }
                    if (row.draft != null) {
                        messagesList.add(message("system", "用户已有草稿（业务数据）：" + row.draft));
                    }
                }
            }
            messagesList.add(message("system", "当前页面上下文：" + json.writeValueAsString(pageContext(row, input.timeZone()))));
            var userMsg = message("user", text);
            if (!imageIds.isEmpty()) {
                userMsg.put("imageIds", List.copyOf(imageIds));
            }
            messagesList.add(userMsg);
            trim(messagesList);
            var claim = planning.claim(user, task, input, true, processingLease, userEntryContent);
            if (!claim.claimed()) {
                return false;
            }
            if (taskImages != null && !decodedImages.isEmpty()) {
                Instant now = clock.instant();
                for (int i = 0; i < decodedImages.size(); i++) {
                    var entity = new AiTaskImage();
                    entity.id = UUID.fromString(imageIds.get(i));
                    entity.userId = user;
                    entity.taskId = task;
                    entity.entryId = claim.userEntryId();
                    entity.operationId = input.operationId();
                    entity.position = (short) i;
                    entity.mediaType = decodedImages.get(i).mediaType();
                    entity.imageBytes = decodedImages.get(i).bytes();
                    entity.createdAt = now;
                    taskImages.insert(entity);
                }
            }
            var claimed = planning.owned(user, task);
            claimed.questions = "[]";
            if (row.lastTurnOperationId == null) {
                claimed.title = text.isEmpty() ? "图片对话" : text.substring(0, Math.min(40, text.length()));
            }
            planning.touch(claimed);
            var op = operations.selectById(input.operationId());
            save(op, new RunState(messagesList, 0, 0, 0));
            chat.changed(claimed, op.id);
            afterCommit(() -> {
                runHub.requestResync(task);
                dispatchNow(user, task, op.id);
            });
            return true;
        }));
        if (created && !text.isBlank()) {
            titles.request(user, task, input.operationId());
        }
    }

    public void resubmit(UUID user, UUID task, UUID entryId, TaskModels.Resubmit input) {
        String updatedText = input.message().strip();
        var stopped = tx.execute(s -> {
            users.lockExisting(user);
            var replayInput = List.of(entryId, input);
            if (history.replay(user, input.operationId(), task, "TURN", replayInput) != null) {
                return List.<UUID>of();
            }
            var row = planning.editable(user, task, input.version());
            if (!Integer.valueOf(2).equals(row.taskType)
                || row.processingOperationId != null && clock.instant().isBefore(row.processingUntil)) {
                throw conflict();
            }
            var entry = history.ownedEntry(user, task, entryId);
            if (!"USER".equals(entry.kind) || entry.operationId == null) {
                throw conflict();
            }
            var edited = operations.selectById(entry.operationId);
            if (edited == null || !"TURN".equals(edited.kind) || edited.agentState == null || !task.equals(edited.sessionId)) {
                throw conflict();
            }
            var entryParts = parseUserEntry(entry.content);
            if (!entryParts.imageIds().isEmpty()) {
                ai.requireVision(user, ai.selectedTarget(user));
            }
            var affected = new LinkedHashSet<UUID>();
            affected.add(edited.id);
            var following = history.followingEntries(task, entry);
            following.stream().map(e -> e.operationId).filter(Objects::nonNull).forEach(affected::add);
            if (row.processingOperationId != null) {
                affected.add(row.processingOperationId);
            }
            if (row.lastTurnOperationId != null) {
                affected.add(row.lastTurnOperationId);
            }
            for (var pending : calls.selectList(new QueryWrapper<AiToolCall>().eq("task_id", task).in("state", NEW, WAITING, CLIENT))) {
                affected.add(pending.operationId);
                finish(pending, INVALIDATED, Map.of("status", "INVALIDATED", "message", "消息已修改，旧操作未执行"));
            }

            var messagesList = new ArrayList<Map<String, Object>>();
            messagesList.add(message("system", SYSTEM));
            var base = read(edited).messages();
            int request = -1;
            int contextIndex = 0;
            for (int i = 0; i < base.size(); i++) {
                if ("system".equals(base.get(i).get("role"))) {
                    contextIndex = i + 1;
                }
            }
            for (int i = contextIndex; i < base.size(); i++) {
                if ("user".equals(base.get(i).get("role"))
                    && Objects.equals(base.get(i).get("content"), entryParts.text())
                    && (entryParts.imageIds().isEmpty() || Objects.equals(imageIdsOf(base.get(i)), entryParts.imageIds()))) {
                    request = i;
                    break;
                }
            }
            if (request < 0) {
                throw conflict();
            }
            base = new ArrayList<>(base.subList(0, request));
            messagesList.addAll(base.stream().filter(m -> !"system".equals(m.get("role"))).toList());
            messagesList.add(message("system", "当前页面上下文：" + json.writeValueAsString(pageContext(row, null))));
            var userMsg = message("user", updatedText);
            if (!entryParts.imageIds().isEmpty()) {
                userMsg.put("imageIds", entryParts.imageIds());
            }
            messagesList.add(userMsg);
            trim(messagesList);

            for (var id : affected) {
                operations.update(null, new UpdateWrapper<AiPlanOperation>().eq("id", id).eq("session_id", task).eq("kind", "TURN").eq("status", 0)
                    .set("status", 1).set("stage", "DONE").set("completed_at", clock.instant()));
            }
            var replies = following.stream().filter(e -> "ASSISTANT".equals(e.kind)).map(e -> e.id).toList();
            if (!replies.isEmpty()) {
                calls.delete(new QueryWrapper<AiToolCall>().eq("task_id", task).in("assistant_entry_id", replies));
            }
            calls.delete(new QueryWrapper<AiToolCall>().eq("task_id", task).in("operation_id", affected)
                .isNull("assistant_entry_id").ge("created_at", entry.createdAt));
            history.removeTurnEntries(following);

            var op = new AiPlanOperation();
            op.id = input.operationId();
            op.userId = user;
            op.sessionId = task;
            op.kind = "TURN";
            op.requestHash = history.hash(replayInput);
            op.status = 0;
            op.stage = "QUEUED";
            op.message = updatedText;
            op.agentState = json.writeValueAsString(new RunState(messagesList, 0, 0, 0));
            op.createdAt = clock.instant();
            operations.insert(op);
            Object updatedEntryContent = entryParts.images().isEmpty()
                ? updatedText
                : Map.of("text", updatedText, "images", entryParts.images());
            history.replaceUserEntry(entry, updatedEntryContent, op.id);

            row.questions = "[]";
            row.rationale = "";
            row.processingOperationId = op.id;
            row.processingUntil = clock.instant().plus(processingLease);
            row.lastTurnOperationId = op.id;
            planning.touch(row);
            chat.changed(row, op.id);
            afterCommit(() -> {
                runHub.requestResync(task);
                dispatchNow(user, task, op.id);
            });
            return List.copyOf(affected);
        });
        for (var id : stopped) {
            var turn = running.get(id);
            if (turn != null) {
                turn.cancel();
            }
        }
    }

    private void afterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
        } else {
            action.run();
        }
    }

    private void dispatchNow(UUID user, UUID task, UUID operationId) {
        if (!immediateDispatch) {
            return;
        }
        try {
            taskExecutor.submit(RequestIds.wrap(() -> {
                boolean claimed = operations.update(null, new UpdateWrapper<AiPlanOperation>()
                    .eq("id", operationId).eq("status", 0).eq("stage", "QUEUED").set("stage", "ASSESS")) == 1;
                if (claimed) {
                    process(user, task, operationId);
                }
            }));
        } catch (RuntimeException ignored) {
            // Fallback scheduler AiTaskExecution picks up any unclaimed QUEUED row.
        }
    }

    public TaskImageData loadImage(UUID user, UUID taskId, UUID imageId) {
        planning.owned(user, taskId);
        var row = taskImages == null ? null : taskImages.selectOne(new QueryWrapper<AiTaskImage>()
            .eq("id", imageId).eq("task_id", taskId).eq("user_id", user));
        if (row == null) {
            throw problem(404, "AI_PLANNING_NOT_FOUND");
        }
        return new TaskImageData(row.mediaType, row.imageBytes);
    }

    private UserEntryParts parseUserEntry(String content) {
        try {
            var node = json.readTree(content);
            if (node.isString()) {
                return new UserEntryParts(node.asString(), List.of(), List.of());
            }
            if (node.isObject()) {
                String text = node.path("text").asString("");
                var images = new ArrayList<Map<String, Object>>();
                var imageIds = new ArrayList<String>();
                for (var item : node.path("images")) {
                    String imgId = item.path("id").asString("");
                    String mediaType = item.path("mediaType").asString("");
                    if (!imgId.isBlank() && !mediaType.isBlank()) {
                        images.add(Map.of("id", imgId, "mediaType", mediaType));
                        imageIds.add(imgId);
                    }
                }
                return new UserEntryParts(text, List.copyOf(images), List.copyOf(imageIds));
            }
        } catch (RuntimeException ignored) {
            // Fall through to legacy plain text handling.
        }
        return new UserEntryParts(content, List.of(), List.of());
    }

    private static List<String> imageIdsOf(Map<String, Object> message) {
        if (!(message.get("imageIds") instanceof List<?> raw)) {
            return List.of();
        }
        var ids = new ArrayList<String>(raw.size());
        for (var item : raw) {
            if (item != null) {
                String val = item.toString().strip();
                if (!val.isEmpty()) {
                    ids.add(val);
                }
            }
        }
        return List.copyOf(ids);
    }

    private List<Map<String, Object>> prepareUpstreamMessages(UUID user, UUID taskId,
                                                              List<Map<String, Object>> messages,
                                                              boolean visionSupported) {
        var imageTurnIndices = new ArrayList<Integer>();
        int lastUserIndex = -1;
        for (int i = 0; i < messages.size(); i++) {
            var msg = messages.get(i);
            if ("user".equals(msg.get("role"))) {
                lastUserIndex = i;
                if (!imageIdsOf(msg).isEmpty()) {
                    imageTurnIndices.add(i);
                }
            }
        }
        if (imageTurnIndices.isEmpty()) {
            return List.copyOf(messages);
        }
        if (!visionSupported && lastUserIndex >= 0 && !imageIdsOf(messages.get(lastUserIndex)).isEmpty()) {
            throw problem(403, "AI_VISION_UNSUPPORTED");
        }
        var hydratedIndices = new HashSet<Integer>();
        var neededIds = new LinkedHashSet<UUID>();
        if (visionSupported && taskImages != null) {
            int start = Math.max(0, imageTurnIndices.size() - MAX_VISION_WINDOW_TURNS);
            for (int k = start; k < imageTurnIndices.size(); k++) {
                int idx = imageTurnIndices.get(k);
                hydratedIndices.add(idx);
                for (String rawId : imageIdsOf(messages.get(idx))) {
                    try {
                        neededIds.add(UUID.fromString(rawId));
                    } catch (IllegalArgumentException ignored) {
                        // Ignore malformed image IDs.
                    }
                }
            }
        }
        var loadedById = new HashMap<UUID, AiTaskImage>();
        if (!neededIds.isEmpty()) {
            for (var img : taskImages.selectList(new QueryWrapper<AiTaskImage>()
                .eq("task_id", taskId).eq("user_id", user).in("id", neededIds))) {
                loadedById.put(img.id, img);
            }
        }
        var prepared = new ArrayList<Map<String, Object>>(messages.size());
        for (int i = 0; i < messages.size(); i++) {
            var msg = messages.get(i);
            var ids = imageIdsOf(msg);
            if (ids.isEmpty()) {
                prepared.add(msg);
                continue;
            }
            var copy = new LinkedHashMap<String, Object>(msg);
            copy.remove("imageIds");
            if (hydratedIndices.contains(i)) {
                var encoded = new ArrayList<Map<String, Object>>(ids.size());
                for (String rawId : ids) {
                    try {
                        var img = loadedById.get(UUID.fromString(rawId));
                        if (img != null && img.imageBytes != null) {
                            encoded.add(Map.of(
                                "mediaType", img.mediaType,
                                "data", Base64.getEncoder().encodeToString(img.imageBytes)));
                        }
                    } catch (IllegalArgumentException ignored) {
                        // Skip invalid ID.
                    }
                }
                if (!encoded.isEmpty()) {
                    copy.put("images", List.copyOf(encoded));
                }
            } else {
                String existing = Objects.toString(copy.get("content"), "");
                String note = "[用户此前上传了 " + ids.size() + " 张图片，当前渠道不支持识图或已超出近期识图窗口]";
                copy.put("content", existing.isBlank() ? note : existing + "\n\n" + note);
            }
            prepared.add(copy);
        }
        return List.copyOf(prepared);
    }

    public record TaskImageData(String mediaType, byte[] bytes) {
    }

    private record UserEntryParts(String text, List<Map<String, Object>> images, List<String> imageIds) {
    }

    public List<ToolView> list(UUID user, UUID task) {
        planning.owned(user, task);
        var rows = calls.selectList(new QueryWrapper<AiToolCall>().eq("user_id", user).eq("task_id", task).orderByDesc("created_at", "id").last("LIMIT 200"));
        if (rows.isEmpty()) {
            return List.of();
        }
        var exerciseIds = new LinkedHashSet<UUID>();
        for (var row : rows) {
            presentation.collectExerciseIds(row.name, row.state, row.result, exerciseIds);
        }
        Map<UUID, String> localizedNames = exerciseIds.isEmpty()
            ? Map.of()
            : Objects.requireNonNullElse(tools.localizedOfficialExerciseNames(exerciseIds), Map.of());
        return rows.stream().map(row -> toToolView(row, localizedNames)).toList();
    }

    private ToolView toToolView(AiToolCall c) {
        var exerciseIds = new LinkedHashSet<UUID>();
        presentation.collectExerciseIds(c.name, c.state, c.result, exerciseIds);
        Map<UUID, String> localizedNames = exerciseIds.isEmpty()
            ? Map.of()
            : Objects.requireNonNullElse(tools.localizedOfficialExerciseNames(exerciseIds), Map.of());
        return toToolView(c, localizedNames);
    }

    private ToolView toToolView(AiToolCall c, Map<UUID, String> localizedExerciseNames) {
        return new ToolView(c.id, c.operationId, c.name,
            presentation.arguments(c.name, c.state, c.arguments), presentation.preview(c.name, c.preview),
            presentation.result(c.name, c.state, tools.knownWrite(c.name), c.result, localizedExerciseNames), state(c.state),
            c.revision, c.createdAt, c.assistantEntryId);
    }

    public void stop(UUID user, UUID task, PlanningModels.Mutation input) {
        record StopOutcome(List<UUID> ids, long version, Instant updatedAt) {}
        var outcome = tx.execute(s -> {
            users.lockExisting(user);
            if (history.replay(user, input.operationId(), task, "STOP", input) != null) {
                return new StopOutcome(List.of(), 0L, null);
            }
            var row = planning.owned(user, task);
            if (row.status != 0) {
                throw conflict();
            }
            var ids = new LinkedHashSet<UUID>();
            var pending = calls.selectList(new QueryWrapper<AiToolCall>().eq("task_id", task).in("state", NEW, WAITING, CLIENT));
            if (row.processingOperationId == null && pending.isEmpty()) {
                history.done(user, input.operationId(), task, "STOP", input, null);
                return new StopOutcome(List.of(), row.version, row.updatedAt);
            }
            if (row.processingOperationId != null) {
                ids.add(row.processingOperationId);
            }
            if (row.lastTurnOperationId != null) {
                ids.add(row.lastTurnOperationId);
            }
            for (var call : pending) {
                ids.add(call.operationId);
                finish(call, INVALIDATED, Map.of("status", "STOPPED", "message", "用户已停止，本项未执行"));
            }
            for (var id : ids) {
                operations.update(null, new UpdateWrapper<AiPlanOperation>().eq("id", id).set("status", 1).set("stage", "STOPPED").set("completed_at", clock.instant()));
                chat.interrupt(row, id);
            }
            row.questions = "[]";
            planning.clearProcessing(row);
            planning.touch(row);
            history.done(user, input.operationId(), task, "STOP", input, null);
            chat.changed(row, row.lastTurnOperationId);
            return new StopOutcome(List.copyOf(ids), row.version, row.updatedAt);
        });
        if (outcome != null && !outcome.ids().isEmpty()) {
            for (var id : outcome.ids()) {
                var turn = running.get(id);
                if (turn != null) {
                    turn.cancel();
                }
                runHub.interruptActiveEntry(task, id);
                var payload = new LinkedHashMap<String, Object>();
                payload.put("operationId", id.toString());
                payload.put("version", outcome.version());
                if (outcome.updatedAt() != null) {
                    payload.put("updatedAt", outcome.updatedAt().toString());
                }
                runHub.finishRun(task, id, "turn_stopped", payload);
            }
            runHub.requestResync(task);
        }
    }

    public void process(UUID user, UUID task, UUID operation) {
        var turn = new RunningTurn(Thread.currentThread(), new AtomicBoolean());
        running.put(operation, turn);
        long started = System.nanoTime();
        long initialActive = 0;
        var previousLocale = LocaleContextHolder.getLocaleContext();
        try {
            String accountLocale = users.language(user);
            LocaleContextHolder.setLocale(resolveLocale(List.of(), List.of(), accountLocale));
            var op = operations.selectById(operation);
            if (op == null || op.status == null || op.status != 0
                || turn.stopRequested().get() || Thread.currentThread().isInterrupted()) {
                return;
            }
            if (op.agentState == null) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
            requireActive(user, task, operation);
            runHub.startRun(user, task, operation);
            var state = read(op);
            var initialMemories = userMemories(user, disabledToolSet(user));
            LocaleContextHolder.setLocale(resolveLocale(userMessages(state), initialMemories, accountLocale));
            initialActive = state.activeMillis();
            long deadline = System.nanoTime() + Math.max(0, activeLimit.toMillis() - state.activeMillis()) * 1_000_000L;
            while (true) {
                if (turn.stopRequested().get() || Thread.currentThread().isInterrupted()) {
                    return;
                }
                requireActive(user, task, operation);
                var pending = operationCalls(operation);
                for (var call : pending) {
                    if (turn.stopRequested().get() || Thread.currentThread().isInterrupted()) {
                        return;
                    }
                    if (call.state == NEW) {
                        processCall(user, task, operation, call, turn);
                    }
                }
                appendResults(state.messages(), operation);
                if (json.writeValueAsBytes(state.messages()).length > 524288) {
                    throw problem(400, "AI_PLANNING_CONTEXT_LIMIT");
                }
                if (state.requests() >= MAX_REQUESTS || state.calls() >= MAX_TOOL_CALLS || System.nanoTime() >= deadline) {
                    throw problem(429, "AI_AGENT_LIMIT");
                }
                state = new RunState(state.messages(), state.requests() + 1, state.calls(), state.activeMillis());
                checkpoint(user, task, op, state, started);
                UUID entryId = UUID.randomUUID();
                var createdAt = clock.instant();
                runHub.openEntry(user, task, operation, entryId, createdAt);
                var sink = new HubSink(task, operation, entryId);
                var requestMessages = new ArrayList<>(state.messages());
                var disabledTools = disabledToolSet(user);
                var userMemories = userMemories(user, disabledTools);
                LocaleContextHolder.setLocale(resolveLocale(userMessages(state), userMemories, accountLocale));
                if (!disabledTools.isEmpty()) {
                    requestMessages.add(message("system", "当前用户已在权限设置中关闭以下能力（请勿调用或编造相关数据，若用户问及请提示前往「小迹设置 → AI 能力权限」开启）：" + String.join(", ", disabledTools)));
                }
                requestMessages.add(message("system", ConversationLanguage.outputInstruction(userMemories, accountLocale)));
                var target = ai.selectedTarget(user);
                var preparedMessages = prepareUpstreamMessages(user, task, requestMessages, ai.isVisionSupported(user, target));
                AiUpstream.AgentCompletion reply = ai.agentGenerate(
                    user,
                    target,
                    preparedMessages,
                    tools.definitions(disabledTools),
                    deadline,
                    sink,
                    task
                );
                if (turn.stopRequested().get() || Thread.currentThread().isInterrupted()) {
                    runHub.interruptActiveEntry(task, operation);
                    return;
                }
                if (reply == null) {
                    throw problem(502, "AI_TOOLS_UNSUPPORTED");
                }
                runHub.completeEntry(task, operation, entryId, reply.content(), reply.reasoning());
                var wire = new LinkedHashMap<String, Object>();
                wire.put("role", "assistant");
                wire.put("content", reply.content());
                wire.putAll(reply.continuation());
                if (!reply.toolCalls().isEmpty()) {
                    wire.put("tool_calls", reply.toolCalls());
                }
                if (state.calls() + reply.toolCalls().size() > MAX_TOOL_CALLS) {
                    throw problem(429, "AI_AGENT_LIMIT");
                }
                state.messages().add(wire);
                var savedState = new RunState(state.messages(), state.requests(), state.calls() + reply.toolCalls().size(), state.activeMillis());
                record StepCommit(AiPlanSession row, List<ToolView> startedTools) {}
                var stepCommit = tx.execute(s -> {
                    users.lockExisting(user);
                    var row = requireActive(user, task, operation);
                    var startedTools = new ArrayList<ToolView>(reply.toolCalls().size());
                    int sequence = savedState.calls() - reply.toolCalls().size();
                    for (var call : reply.toolCalls()) {
                        var entity = new AiToolCall();
                        entity.id = UUID.randomUUID();
                        entity.userId = user;
                        entity.taskId = task;
                        entity.operationId = operation;
                        entity.callId = call.id();
                        entity.sequence = sequence++;
                        entity.name = call.function().name();
                        entity.arguments = call.function().arguments();
                        entity.assistantEntryId = entryId;
                        entity.state = NEW;
                        entity.revision = 0L;
                        entity.createdAt = clock.instant();
                        entity.updatedAt = entity.createdAt;
                        calls.insert(entity);
                        startedTools.add(toToolView(entity));
                    }
                    save(op, elapsed(savedState, started));
                    if (reply.content() != null && !reply.content().isBlank()) {
                        row.rationale = reply.content();
                    }
                    if (reply.toolCalls().isEmpty()) {
                        operations.update(null, new UpdateWrapper<AiPlanOperation>().eq("id", operation).set("status", 1).set("stage", "DONE").set("completed_at", clock.instant()));
                        planning.clearProcessing(row);
                    }
                    planning.touch(row);
                    chat.changed(row, operation);
                    return new StepCommit(row, List.copyOf(startedTools));
                });
                if (stepCommit != null) {
                    for (var toolView : stepCommit.startedTools()) {
                        runHub.publishToolStart(task, operation, toolView, stepCommit.row().version, stepCommit.row().updatedAt);
                    }
                }
                var completedRow = stepCommit == null ? null : stepCommit.row();
                state = savedState;
                if (reply.toolCalls().isEmpty()) {
                    var donePayload = new LinkedHashMap<String, Object>();
                    donePayload.put("operationId", operation.toString());
                    if (completedRow != null) {
                        donePayload.put("version", completedRow.version);
                        donePayload.put("updatedAt", completedRow.updatedAt == null ? "" : completedRow.updatedAt.toString());
                    }
                    runHub.finishRun(task, operation, "turn_done", donePayload);
                    return;
                }
                boolean terminalNavigateBatch = reply.content() != null && !reply.content().isBlank()
                    && reply.toolCalls().stream().allMatch(c -> "navigate".equals(c.function().name()));
                if (terminalNavigateBatch) {
                    for (var call : operationCalls(operation)) {
                        if (turn.stopRequested().get() || Thread.currentThread().isInterrupted()) {
                            return;
                        }
                        if (call.state == NEW && entryId.equals(call.assistantEntryId)) {
                            processCall(user, task, operation, call, turn);
                        }
                    }
                    appendResults(state.messages(), operation);
                    var batchCalls = operationCalls(operation).stream()
                        .filter(c -> entryId.equals(c.assistantEntryId))
                        .toList();
                    if (!batchCalls.isEmpty() && batchCalls.stream().allMatch(c -> c.state == SUCCEEDED)) {
                        var finalState = state;
                        var completedNavRow = tx.execute(s -> {
                            users.lockExisting(user);
                            var row = requireActive(user, task, operation);
                            save(op, elapsed(finalState, started));
                            operations.update(null, new UpdateWrapper<AiPlanOperation>().eq("id", operation)
                                .set("status", 1).set("stage", "DONE").set("completed_at", clock.instant()));
                            planning.clearProcessing(row);
                            planning.touch(row);
                            chat.changed(row, operation);
                            return row;
                        });
                        var finalRow = completedNavRow != null ? completedNavRow : completedRow;
                        var donePayload = new LinkedHashMap<String, Object>();
                        donePayload.put("operationId", operation.toString());
                        if (finalRow != null) {
                            donePayload.put("version", finalRow.version);
                            donePayload.put("updatedAt", finalRow.updatedAt == null ? "" : finalRow.updatedAt.toString());
                        }
                        runHub.finishRun(task, operation, "turn_done", donePayload);
                        return;
                    }
                }
            }
        } catch (RuntimeException ex) {
            boolean interrupted = Thread.interrupted() || turn.stopRequested().get();
            var currentOp = interrupted ? null : operations.selectById(operation);
            boolean alreadyStopped = interrupted || (currentOp != null && currentOp.status != null && currentOp.status != 0);
            runHub.interruptActiveEntry(task, operation);
            if (alreadyStopped) {
                return;
            }
            final long activeMillis = initialActive + (System.nanoTime() - started) / 1_000_000L;
            tx.executeWithoutResult(s -> {
                users.lockExisting(user);
                var current = operations.selectById(operation);
                if (current != null && current.agentState != null && current.status == 0) {
                    var saved = read(current);
                    save(current, new RunState(saved.messages(), saved.requests(), saved.calls(), activeMillis));
                }
            });
            var problem = ex instanceof ApiProblem p ? p : problem(502, "AI_UPSTREAM_FAILED");
            planning.failTurn(user, task, operation, problem);
            String localized = messages.getMessage(
                problem.messageKey == null ? "problem.ai.AI_UPSTREAM_FAILED" : problem.messageKey,
                null,
                LocaleContextHolder.getLocale());
            var errPayload = new LinkedHashMap<String, Object>();
            errPayload.put("operationId", operation.toString());
            errPayload.put("code", problem.code);
            errPayload.put("message", localized == null ? problem.code : localized);
            try {
                var failedRow = planning.owned(user, task);
                errPayload.put("version", failedRow.version);
                if (failedRow.updatedAt != null) {
                    errPayload.put("updatedAt", failedRow.updatedAt.toString());
                }
            } catch (RuntimeException ignored) { /* best effort version metadata */ }
            runHub.finishRun(task, operation, "turn_error", errPayload);
            runHub.requestResync(task);
        } finally {
            runHub.ensureFinished(task, operation);
            if (previousLocale == null) {
                LocaleContextHolder.resetLocaleContext();
            } else {
                LocaleContextHolder.setLocaleContext(previousLocale);
            }
            running.remove(operation, turn);
        }
    }

    private void processCall(UUID user, UUID task, UUID operation, AiToolCall call, RunningTurn turn) {
        try {
            var disabledTools = disabledToolSet(user);
            if (!tools.isAllowed(call.name, disabledTools)) {
                var denied = tx.execute(s -> {
                    users.lockExisting(user);
                    requireActive(user, task, operation);
                    var latest = ownedCall(user, task, call.id);
                    if (latest.state != NEW) {
                        return latest;
                    }
                    String defaultDenied = "用户未开启此能力权限，请前往「小迹设置 → AI 能力权限」中开启";
                    String deniedMsg = messages.getMessage("problem.ai.AI_TOOL_PERMISSION_DENIED", null,
                        defaultDenied, LocaleContextHolder.getLocale());
                    finish(latest, DENIED, Map.of("status", "DENIED", "code", "AI_TOOL_PERMISSION_DENIED",
                        "message", deniedMsg == null ? defaultDenied : deniedMsg));
                    return latest;
                });
                if (denied != null) {
                    runHub.publishToolDone(task, operation, toToolView(denied));
                }
                return;
            }
            var ctx = context(user, task, operation);
            var arguments = tools.decode(call.name, call.arguments);
            if (!tools.write(call.name)) {
                Object result = tools.read(ctx, call.name, arguments);
                var updated = tx.execute(s -> {
                    users.lockExisting(user);
                    requireActive(user, task, operation);
                    var latest = ownedCall(user, task, call.id);
                    if (latest.state != NEW) {
                        return latest;
                    }
                    if (result instanceof ResearchModels.Outcome<?> outcome && "ERROR".equals(outcome.status())) {
                        finish(latest, FAILED, Map.of("status", "ERROR", "code", outcome.code(), "message", outcome.message(), "data", outcome));
                    } else {
                        finish(latest, SUCCEEDED, success(result));
                    }
                    return latest;
                });
                if (updated != null) {
                    runHub.publishToolDone(task, operation, toToolView(updated));
                }
                return;
            }
            var result = tools.execute(ctx, call.name, arguments, call.id, clock.instant());
            record ToolCommit(AiToolCall call, long version, Instant updatedAt) {}
            var commit = tx.execute(s -> {
                users.lockExisting(user);
                var row = requireActive(user, task, operation);
                var latest = ownedCall(user, task, call.id);
                if (latest.state != NEW) {
                    return null;
                }
                finish(latest, SUCCEEDED, success(result));
                history.entry(row, "APPLY", Map.of("toolCallId", latest.id, "tool", latest.name));
                if ("plan_create".equals(latest.name) || "plan_update".equals(latest.name)) {
                    var idNode = json.valueToTree(result).path("id");
                    row.savedPlanId = idNode.isString() ? UUID.fromString(idNode.asString()) : null;
                }
                planning.touch(row);
                return new ToolCommit(latest, row.version, row.updatedAt);
            });
            if (commit != null) {
                runHub.publishToolDone(task, operation, toToolView(commit.call()), commit.version(), commit.updatedAt());
            }
        } catch (RuntimeException ex) {
            if (turn.stopRequested().get() || Thread.currentThread().isInterrupted()) {
                return;
            }
            var updated = tx.execute(s -> {
                users.lockExisting(user);
                requireActive(user, task, operation);
                var latest = ownedCall(user, task, call.id);
                if (latest.state != NEW) {
                    return latest;
                }
                var errorBody = errorResult(ex);
                finish(latest, FAILED, errorBody);
                return latest;
            });
            if (updated != null) {
                runHub.publishToolDone(task, operation, toToolView(updated));
            }
        }
    }

    private Map<String, Object> errorResult(RuntimeException ex) {
        String code = ex instanceof ApiProblem p ? p.code : "AI_TOOL_ARGUMENTS_INVALID";
        String message;
        if (ex instanceof AgentTools.InvalidArguments invalid && !invalid.errors.isEmpty()) {
            message = String.join("; ", invalid.errors);
        } else if (ex instanceof ApiProblem p) {
            message = messages.getMessage(p.messageKey == null ? "problem.ai." + code : p.messageKey, null, code, LocaleContextHolder.getLocale());
        } else {
            message = "操作未能执行，请检查参数后重试";
        }
        var result = new LinkedHashMap<String, Object>();
        result.put("status", "ERROR");
        result.put("code", code);
        result.put("message", message == null ? code : message);
        if (ex instanceof ApiProblem p && p.detail != null && !p.detail.isBlank()) {
            result.put("detail", p.detail);
        }
        return result;
    }

    private Context context(UUID user, UUID task, UUID operation) {
        var op = operations.selectById(operation);
        var state = op == null || op.agentState == null ? null : read(op);
        var messages = state == null ? List.<String>of() : userMessages(state);
        var userMemories = userMemories(user, disabledToolSet(user));
        String timeZone = state == null ? "Asia/Shanghai" : extractTimeZone(state);
        return new Context(user, task, operation, preferEnglish(messages, userMemories, users.language(user)), timeZone);
    }

    private String extractTimeZone(RunState state) {
        var list = state.messages();
        for (int i = list.size() - 1; i >= 0; i--) {
            var msg = list.get(i);
            if (!"system".equals(msg.get("role"))) {
                continue;
            }
            var content = Objects.toString(msg.get("content"), "");
            if (content.startsWith("当前页面上下文：")) {
                try {
                    var node = json.readTree(content.substring("当前页面上下文：".length()));
                    var tz = node.path("timeZone").asString("");
                    if (!tz.isBlank()) {
                        return resolveTimeZone(tz);
                    }
                } catch (RuntimeException ignored) {
                    // ignore malformed context
                }
            }
        }
        return "Asia/Shanghai";
    }

    private static List<String> userMessages(RunState state) {
        return state.messages().stream()
            .filter(m -> "user".equals(m.get("role")))
            .map(m -> Objects.toString(m.get("content"), ""))
            .toList();
    }

    private List<String> userMemories(UUID user, Set<String> disabledTools) {
        var list = tools.memoryContents(user, disabledTools);
        return list == null ? List.of() : list;
    }

    static Locale resolveLocale(List<String> userMessages, String accountLocale) {
        return resolveLocale(userMessages, List.of(), accountLocale);
    }

    static Locale resolveLocale(List<String> userMessages, List<String> memories, String accountLocale) {
        return ConversationLanguage.resolveLocale(userMessages, memories, accountLocale);
    }

    static boolean preferEnglish(List<String> userMessages, String accountLocale) {
        return preferEnglish(userMessages, List.of(), accountLocale);
    }

    static boolean preferEnglish(List<String> userMessages, List<String> memories, String accountLocale) {
        return ConversationLanguage.preferEnglish(userMessages, memories, accountLocale);
    }

    private void checkpoint(UUID user, UUID task, AiPlanOperation op, RunState state, long started) {
        tx.executeWithoutResult(s -> {
            users.lockExisting(user);
            requireActive(user, task, op.id);
            save(op, elapsed(state, started));
        });
    }

    private RunState elapsed(RunState state, long started) {
        return new RunState(state.messages(), state.requests(), state.calls(), state.activeMillis() + (System.nanoTime() - started) / 1_000_000L);
    }

    private AiPlanSession requireActive(UUID user, UUID task, UUID operation) {
        var row = planning.owned(user, task);
        if (row.status != 0 || !operation.equals(row.processingOperationId) || row.processingUntil == null || !clock.instant().isBefore(row.processingUntil)) {
            throw conflict();
        }
        return row;
    }

    private void appendResults(List<Map<String, Object>> messagesList, UUID operation) {
        for (var call : operationCalls(operation)) {
            if (call.result == null) {
                continue;
            }
            int parent = -1;
            for (int i = 0; i < messagesList.size(); i++) {
                var ids = json.valueToTree(messagesList.get(i)).path("tool_calls");
                for (var id : ids) {
                    if (call.callId.equals(id.path("id").asString())) {
                        parent = i;
                    }
                }
            }
            if (parent < 0 || messagesList.subList(parent + 1, messagesList.size()).stream().anyMatch(m -> "tool".equals(m.get("role")) && call.callId.equals(m.get("tool_call_id")))) {
                continue;
            }
            var text = call.result;
            if (text.length() > MAX_TOOL_RESULT_CHARS) {
                text = json.writeValueAsString(Map.of("status", state(call.state), "message", "结果过长，请缩小查询范围或分页读取"));
            }
            messagesList.add(Map.of("role", "tool", "tool_call_id", call.callId, "content", text));
        }
    }

    private void invalidate(UUID task, UUID operation) {
        for (var call : operationCalls(operation)) {
            if (Set.of(NEW, WAITING, CLIENT).contains(call.state)) {
                finish(call, INVALIDATED, Map.of("status", "INVALIDATED", "message", "新消息已取代旧操作，未执行"));
            }
        }
        operations.update(null, new UpdateWrapper<AiPlanOperation>().eq("id", operation).eq("status", 0).set("status", 1).set("stage", "DONE").set("completed_at", clock.instant()));
    }

    private void trim(List<Map<String, Object>> messagesList) {
        var boundaries = new ArrayList<Integer>();
        for (int i = 0; i < messagesList.size(); i++) {
            if ("user".equals(messagesList.get(i).get("role"))) {
                boundaries.add(i);
            }
        }
        if (boundaries.size() > 12) {
            messagesList.subList(1, boundaries.get(boundaries.size() - 12)).clear();
        }
        while (json.writeValueAsBytes(messagesList).length > 524288) {
            int next = -1;
            for (int i = 2; i < messagesList.size(); i++) {
                if ("user".equals(messagesList.get(i).get("role"))) {
                    next = i;
                    break;
                }
            }
            if (next < 0) {
                break;
            }
            messagesList.subList(1, next).clear();
        }
        if (json.writeValueAsBytes(messagesList).length > 524288) {
            throw problem(400, "AI_PLANNING_CONTEXT_LIMIT");
        }
    }

    private List<AiToolCall> operationCalls(UUID op) {
        return calls.selectList(new QueryWrapper<AiToolCall>().eq("operation_id", op).orderByAsc("sequence"));
    }

    private AiToolCall ownedCall(UUID user, UUID task, UUID id) {
        var row = calls.selectOne(new QueryWrapper<AiToolCall>().eq("id", id).eq("user_id", user).eq("task_id", task));
        if (row == null) {
            throw problem(404, "AI_PLANNING_NOT_FOUND");
        }
        return row;
    }

    private void finish(AiToolCall call, int state, Object result) {
        call.state = state;
        call.result = json.writeValueAsString(result);
        call.revision++;
        call.updatedAt = clock.instant();
        calls.updateById(call);
        chat.event(call.userId, call.taskId, call.operationId, "TOOLS", Map.of("toolCallId", call.id));
    }

    private RunState read(AiPlanOperation op) {
        var state = json.readValue(op.agentState, RunState.class);
        return new RunState(new ArrayList<>(state.messages()), state.requests(), state.calls(), state.activeMillis());
    }

    private void save(AiPlanOperation op, RunState state) {
        operations.update(null, new UpdateWrapper<AiPlanOperation>().eq("id", op.id).set("agent_state", json.writeValueAsString(state)));
    }

    private Map<String, Object> success(Object data) {
        var result = new LinkedHashMap<String, Object>();
        result.put("status", "SUCCEEDED");
        result.put("data", data);
        return result;
    }

    private final class HubSink implements AgentReasoning.Sink {
        private final UUID taskId, operationId, entryId;

        private HubSink(UUID taskId, UUID operationId, UUID entryId) {
            this.taskId = taskId;
            this.operationId = operationId;
            this.entryId = entryId;
        }

        @Override
        public void accept(String delta) {
            runHub.appendText(taskId, operationId, entryId, delta);
        }

        @Override
        public void reasoning(String delta, String kind) {
            runHub.appendReasoning(taskId, operationId, entryId, delta, kind);
        }

        @Override
        public void reasoningComplete() {
            runHub.finishReasoning(taskId, operationId, entryId);
        }
    }

    private record RunningTurn(Thread thread, AtomicBoolean stopRequested) {
        void cancel() {
            stopRequested.set(true);
            thread.interrupt();
        }
    }
}
