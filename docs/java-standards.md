# 后端 Java 规范与检查项

本文汇总 backend Java 代码的格式、可读性与静态检查约定，供新增或修改代码时直接遵守。检查来源为 IntelliJ Ali-Check（阿里规约）与 Qodana / IDEA 检查；构建和测试入口见[测试说明](testing.md)，架构约束见[架构约定](architecture.md)。

## 格式与控制结构

- 使用 4 空格缩进和 K&R 大括号（`if (condition) {`），`else` 与前一右括号同行。
- `if / else / for / while / do` 即使只有一条语句也必须使用大括号，禁止 `if (condition) statement;`。
- 覆写方法必须加 `@Override`；同时存在其他注解时放在最前面，例如 `@Override` 在 `@Transactional` 之上。
- 泛型构造器使用菱形 `new ArrayList<>()`，不重复声明类型实参。
- 单行控制语句展开后按现有层级缩进；批量改写后必须重新编译并运行相关测试。

## 空值与条件

- 字符串常量放在 `equals` / `equalsIgnoreCase` 调用方：`"literal".equals(value)`，避免 `value` 为 null 时抛出 NPE。
- 可能为 null 的值先存入局部变量并完成判空，再复用同一结果（JWT claim、`getAudience()`、`reasoning.value()` 等）。
- 覆写 `@NullMarked` 父类型的方法时，参数显式标注 JSpecify `@NonNull`；确实允许 null 的参数使用 `@Nullable`。`org.jspecify:jspecify` 以 `provided` 作用域引入。
- 不保留会被后续赋值覆盖的初始值；不在已知 `id == null` 的分支里重复判断 `id == null`。
- 条件已被 Bean Validation 范围注解静态证明时，不重复手写相同范围检查；删除始终为真/假的条件。
- `String.strip().isEmpty()` 使用 `isBlank()`；删除冗余 cast、冗余 `public`（Java 25 的 `main` 方法）和完全相同的 `catch` 分支。

## 集合、API 与语言特性

- `Map` / `Set` 的自定义键必须重写 `equals` / `hashCode`；record 也要显式实现，以满足 Ali-Check。可使用记录模式解构：`other instanceof Key(UUID userId, UUID connectionId)`。
- 使用 Java 21+ 的 `Math.clamp(value, min, max)` 替换 `Math.max(min, Math.min(max, value))`；若上界可能小于下界，先用 `Math.max(min, ...)` 保证边界，避免 `IllegalArgumentException`。
- 不使用已弃用 API：Jackson 3 的 `JsonNode.asText()` 改用 `asString()`；MyBatis-Plus 的 `selectBatchIds` 改用 `selectByIds`。
- 简单 lambda 优先方法引用，例如 `Media::path`、`RedisConnection::ping`。
- 只有不可变字段和构造器的 `final class` 优先声明为 `record`（如实现接口的轻量包装类）。
- 重复的条件表达式或键名提取为私有辅助方法，避免 DuplicateExpressions。
- 长方法按检查建议提取只有一个输出变量的私有方法（如读取 `reader`、生成 `notes`）。

## 并发与可靠性

- 不在循环内调用 `Thread.sleep()`（BusyWait）；使用 `wait` / `notify`，或把有限重试放到循环外。
- 不对局部变量或方法参数加锁；在状态对象内提供专用 `private final Object lock`。
- 内部类不引用外部实例时声明为 `static`。
- 合并完全相同的 `catch` 分支；子类异常已被父类捕获时删除冗余分支。

## 可见性与框架约定

- public API 的签名不能暴露可见性更低的类型；需要对外使用的嵌套 record / class 应提升为 `public`，或移动到公开类型。
- MyBatis `@EnumValue` 字段由框架反射读取，代码内没有本地读取；这类 `private final int code` 使用 `@SuppressWarnings("FieldCanBeLocal")` 并注明原因，不要改成局部变量或删除。
- 校验注解在 API 边界执行，服务层不重复实现相同的范围检查。

## 自动格式化与重构边界

- 已执行的 Flyway 迁移禁止格式化或改写：任何字节变化都会改变校验和，导致部署校验失败；只新增迁移。IDE 的“格式化代码”或保存时自动格式化可能再次改回 SQL，提交前用 `git status -- backend/src/main/resources/db/migration backend/src/test/resources/exercises` 核对，必要时从 HEAD 恢复这些文件后再构建。测试用 SQL 夹具也会被格式化器拆分 `->` / `->>`，导致测试报 `syntax error at or near ">"`。
- 批量重排代码时检查静态初始化顺序：`static {}` 与静态字段初始化按文本顺序执行，移动位置会改变运行结果（例如 `AiPresets` 的模型提示列表）。
- 格式化或重构后至少执行 `./mvnw verify`；本地 prod 测试需临时移开 `backend/.env`，避免 `AUTH_COOKIE_SECURE=false` 覆盖默认值，方法见[测试说明](testing.md)。

## 检查结果提取

- IntelliJ 导出的 HTML 报告包含 `file:///...java#行号` 与问题摘要，可直接解析文件、行号和 inspection 名称。
- 本地 Qodana 报告的问题数据位于 `/api/qodana/resources/?file=result-allProblems.json`，请求需要页面会话 Cookie；也可用无头 Chrome 打开报告后从网络日志获取。
- 修复后按 `inspectionName` 逐项复核，不能以编译通过代替静态检查通过。
