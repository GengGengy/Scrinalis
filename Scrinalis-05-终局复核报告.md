# Scrinalis-05 · 终局复核报告（02/03 修订闭环验证）

> **归档说明**：本文结论基于 02 v2.0 / 03 v2.0 与未修订的 01 v0.9，文中“无必须再修项、可直接进入实现阶段”已被后续 v2.1 定稿收敛取代。当前有效文档为 01 v1.0、02 v2.1、03 v2.1；切勿按本文的旧 Cookie 路径或旧错误码口径实现。

**复核人**：全栈代码质检官（agent_4mmu2abn57am517）
**复核日期**：2026-12-02
**复核对象**：02 号文档修订稿（v2.0）、03 号文档修订稿（v2.0）；01 号 PRD 作为未改动基准参与回归比对
**上游依据**：《Scrinalis 交叉质检复核报告》（04 报告，21 条问题：P0 2 / P1 9 / P2 10）

## 0. 复核范围与方法

| 文档 | 版本 | 本地校验 | 规模 |
| --- | --- | --- | --- |
| 01 PRD | 未修订（基准） | md5 `463bd811e3b0655ac975dba41778c258`，`len(text)` 49,478 字符——与 04 报告记录**完全一致**，字节级未改动 | 109,411 字节 |
| 02 架构设计 | v2.0（修订回写原 token） | 修订方自述：2,211→3,004 行、+25 端点、94→119 端点表行 | 234,723 字节 / 3,004 行 |
| 03 前端与 UI 规格 | v2.0 | 修订方自述回读字节级一致 | 194,847 字节 / 2,384 行 |

**复核方式**：两份修订稿全量下载后，对 P0/P1 逐条回到修订稿原文行号取证；P0-2 的 DDL↔SQL 列对照由 Python 脚本程序化实算；残留反向表述用全文关键词搜索逐条判语境。行号基于上述本地文件版本。

---

## 1. P0 关闭验证

### 1.1 P0-1 鉴权契约冲突 —— **已关闭**

**原问题**：03 v1 采用 Cookie-only 鉴权，与 02 的双令牌（内存 access token + Bearer 头 + `__Host-scr_rt` HttpOnly refresh cookie）是互斥实现路线，会导致全线 401。

**修订后比对**：02 v2 §4.10「前端契约口径（权威版）」（§4.10.1 起，约 L2294–2560）与 03 v2 §1.6/§1.7（L184–420）逐项对照：

| 契约项 | 02 v2 §4.10.1（权威版） | 03 v2 §1.7.1/§1.7.2 | 一致性 |
| --- | --- | --- | --- |
| access token 存放 | 前端内存 `TokenStore`（Angular signal），不进 localStorage/cookie | 同 | ✅ |
| 请求传输方式 | `Authorization: Bearer` 头 | 同 | ✅ |
| refresh token | `__Host-scr_rt` HttpOnly Cookie（Secure/SameSite=Lax/Path=/api/v1/auth），7 天/记住我 30 天 | 同 | ✅ |
| 有效期 | access 15 分钟 | 同 | ✅ |
| 登录时序 | 登录响应体发 access + Set-Cookie 发 refresh，属性逐项一致 | 同 | ✅ |
| 401 处理 | 五分支拦截器（①ORG_CONTEXT_STALE 不刷新重建重放 ②retried=true 停止 ③login/refresh 自身不刷新 ④AUTH_TOKEN_EXPIRED/无 code 带 Bearer→refreshOnce 单飞+重放 ⑤登出路径） | §1.7.2 逐行同序，代码骨架两份一致 | ✅ |
| CSRF 边界 | 只保护 refresh/logout 两端点（Origin/Referer 校验），业务端点靠 Bearer 天然免疫，**不发 X-CSRF-Token** | §1.7.3 同（L331：「不读任何 CSRF Cookie、不发送 X-CSRF-Token 头」） | ✅ |
| withCredentials/CORS | 两份同写硬约束 | 同 | ✅ |

**反向表述残留搜索**（03 v2 全文，grep -an）：`Cookie-only` 仅出现在 L228 的「五项全部作废」声明中；`X-CSRF-Token`/`offset`/`pageSize`/点分小写码（`page.title.duplicate`/`include.cycle`）/`UUID v4` 等全部命中于「禁止/作废/自检」语境（详见 §4 残留清单），**无任何一处以肯定语气残留旧契约**。03 v2 L228 明确声明「本文与 02 v2 冲突时，以 02 v2 为准」，并把差异收敛到 `core/api` 适配层。

**结论：P0-1 已关闭。** 两份文档描述的是同一个鉴权系统，且 03 明示了权威归属。

### 1.2 P0-2 `search_documents` DDL 缺列 —— **已关闭（程序化验证）**

**原问题**：02 v1 的 DDL 缺 `restricted_group_ids`/`labels`，而 §3.6.4 检索 SQL、§5.4 ⑩ 等四处依赖这两列——按 DDL 建表即跨权限泄漏。

**修订后程序化对照**（02 v2 §3.6.3 DDL，约 L1213–1352）：

DDL 列清单（13 列，逐列摘自 v2.0 `CREATE TABLE search_documents`）：

1. `id`
2. `doc_type`
3. `object_id`
4. `space_id`
5. `page_id`
6. `title`
7. `body`
8. `search_vector`
9. `author_user_id`
10. `updated_at`
11. `visibility`
12. `restricted_group_ids uuid[] NULL`（**v2.0 新增**）
13. `labels text[] NULL`（**v2.0 新增**）

§3.6.4 检索 SQL 的 `d.<col>` 引用清单（12 列）：`id, doc_type, object_id, space_id, title, body, author_user_id, updated_at, visibility, restricted_group_ids, labels, search_vector`。COUNT SQL 引用 8 列：`id, space_id, doc_type, visibility, restricted_group_ids, author_user_id, labels, updated_at`。

**脚本实算结果**：
- SQL 引用列不在 DDL 中的：**0 条**（12/12 全部命中 DDL）；
- COUNT SQL 引用列不在 DDL 中的：**0 条**（8/8 全部命中）；
- DDL 中未被 SQL 引用的列仅 `page_id`——但 DDL 同时定义了 `ix_search_page` 索引，属合法冗余，非缺口；
- §5.4 ⑩（L2655 附近）「按 restricted_group_ids 过滤」的依赖已落地；
- 三分语义写死：`NULL`=无限制（公开）、`{}`=无人可见、`{g1,g2}`=组内可见；权限过滤在 WHERE 内完成；
- §3.6.4 采用 keyset 游标分页（`LIMIT @size + 1`，游标三元组 `(score, updated_at, id)`），全文无 `OFFSET` 残留。

**结论：P0-2 已关闭。** DDL 与 SQL 的列级一致性不是「提到了这个词」，而是逐列实算闭环。

---

## 2. P1 逐条验证（9/9 已关闭）

| # | 原问题 | 状态 | 证据（修订稿章节与行号） |
| --- | --- | --- | --- |
| P1-1 | XSS 防护无前端落点（03 v1 `innerHTML`/`sanitize` 0 次命中） | **已关闭** | 03 v2 §5.6.1（L1600 前后）：`HighlightedSnippetComponent` 为「全项目唯一 innerHTML 例外」，`sanitizeToMarkOnly` 四条规则（只留 `<mark>`、剥属性、宁可乱码不执行、禁 href/src）写成纯函数并要求单测；§8.2 N31 禁令 + §8.6 自检项 L2236 附近覆盖 |
| P1-2 | 路由体系两套前缀冲突 | **已关闭** | 02 v2 §4.3 路由改写 + 前端/API 两套前缀差异表 + org-selection×3 端点；03 v2 §2.3 路由表（L471–551）51 条统一 `/o/:orgKey/**`；两端点在 02 v2 实测各命中 4 次 |
| P1-3 | 分页信封冲突（03 offset+total vs 02 游标+hasMore） | **已关闭** | 03 v2 §1.7.5 `CursorPage<T>` 与 02 v2 §4.7.1 逐字段一致：`{ items, page: { size, hasMore, nextCursor }, totalCount?, totalIsExact? }`，无 `page/pageSize/total`；14 类列表 7 类 `withTotal` 划分与 §4.7.2 一致；全文残留搜索无业务命中（见 §4） |
| P1-4 | 错误模型三重冲突（码形/文案/映射表） | **已关闭** | 03 v2 §1.7.6 四条不可协商约定与 02 v2 §4.6.1 一致（SCREAMING_SNAKE_CASE、message 中文直出、A18/B10/C11 三档）；**附录 B（L2300–2374）39 条对照表真实存在**：A 档 18 条含展示位置/预期文案/i18n key/前端动作四列，B 档 10 条含落位字段，C 档 11 条含文案基线；B.4 覆盖自查明确对应本复核要求的四类（认证/权限/唯一性/校验/限流）；§6.1（L1726+）A 档 18 条 `switch` 完整清单与 HTTP 通用映射表齐备——前端可直接照表实现 |
| P1-5 | 块模型↔TipTap 无转换层 | **已关闭** | 03 v2 §5.1.4a（L1201–1294）：`blocksToDoc`/`docToBlocks` 纯函数签名、顶层块双向映射表 19 行（含 `code`↔`codeBlock` 名字差异、`table` rows[][]↔嵌套 node 结构差异的显式映射）、行内 marks 映射、四条禁令、四项兜底（空块补齐/未知降级/丢弃记账/blockId 保真）、round-trip 单测断言代码——「契约可执行」有实证载体 |
| P1-6 | 六组端点缺失（模板/onboarding/标签/组织回收站/跨空间草稿/导入） | **已关闭** | 02 v2 §3.8.2–§3.8.2e（L1479–1583）+25 新端点：onboarding×3、org trash×3、org drafts×2（含 conflicts）、templates×6、labels×6、import×2；本报告另抽验 14 个代表端点在 02 v2 全部命中（§4 表） |
| P1-7 | `/head` 内部矛盾（03 要求轮询、02 无端点） | **已关闭** | 02 v2 §3.8.4（L1606）定义 `GET /pages/{pageId}/head` 返回 `{ versionNumber, updatedAt, updatedBy, updatedByName }`；03 v2 §5.1.8（L1347+）20s 固定轮询、visibilitychange 暂停/立即恢复、绝不自动 setContent、与自动保存定时器分开管理——两侧规格闭环 |
| P1-8 | .NET 8/10 版本归因未闭环 | **已关闭** | 02 v2 头部归因修正（任务需求 .NET 8、PRD L9 只写「后端 .NET 自研」未定版本）+ §1.5 net8.0→net10.0 十二项逐项替换表；01 PRD 本身未改动（见 §5.1） |
| P1-9 | Idempotency-Key 契约缺失 | **已关闭** | 02 v2 §3.8.10：`Idempotency-Key` 头、UUID v7、`idempotency_keys` 平台库表、24h 窗口、`IDEMPOTENCY_KEY_REUSED`（不重试）vs `IDEMPOTENCY_IN_PROGRESS`（Retry-After 重试）语义区分、`INSERT ON CONFLICT DO NOTHING` 并发锁、7 个适用端点；03 v2 §1.7.8 承接 + A 档两条幂等码的界面行为齐备 |

---

## 3. 新增缺口验证（7 项 PRD 有定义但无实现载体）

| 缺口项 | 02 v2 落点 | 结论 |
| --- | --- | --- |
| 模板（FR-17） | §3.8.2e：templates×6 端点（列表/创建/详情/改/删/冻结块快照）+ 表结构 | **已补齐** |
| 组织引导（FR-36） | §3.8.2e：onboarding×3 端点（GET/步骤完成/跳过）；03 路由 #12 对应 | **已补齐** |
| 标签（FR-18） | §3.8.2e：labels×6 端点（列表/建/改/合并/删 + 引用数）；03 路由 #29/#30 对应 | **已补齐** |
| 组织回收站（FR-23） | §3.8.2e：org trash×3 端点（列表/恢复/永久删除）+ `SPACE_KEY_REQUIRED_ON_RESTORE` 错误码；03 路由 #42 对应 | **已补齐** |
| 跨空间草稿（FR-24） | §3.8.2e：org drafts×2 + conflicts×1；03 路由 #11/#35 对应；**FR-24 的「页面归档」显式归档为产品口径说明（归档是空间级动作，页面不单独归档）**——这是有理由的口径澄清，不是缺载体 | **已补齐** |
| 导入（FR-11 R3） | §3.8.2e：`POST /pages/{pageId}/import`（202+taskId）+ `GET /imports/{taskId}`；03 路由 #47 对应 | **已补齐** |
| `/head` 轮询（FR-21 R6） | §3.8.4 L1606；03 §5.1.8 轮询规格 | **已补齐** |

**7/7 全部补齐**，无「隐性推迟」——仅 FR-24 页面归档一项为显式口径澄清，理由成立。

---

## 4. 修订回归检查（未发现新引入问题）

### 4.1 残留反向表述全文搜索（03 v2）

| 关键词 | 命中语境 | 判定 |
| --- | --- | --- |
| `Cookie-only` | 仅 L228 作废声明 | ✅ 合规 |
| `offset` / `pageSize` / `page=` | L363（「没有 page/pageSize/total」）、L468（URL 不出现）、L1637（「不得出现」）、L2179 N35（禁止补页码字段）、L2217/L2236（自检 grep 项） | ✅ 全部为禁止/作废语境 |
| `X-CSRF-Token` | L331「不发送」、L2263 对照表「前端不发」 | ✅ |
| 点分小写码 | L406「不存在这类点分小写码」、L1199「不是 v1 写的 include.cycle」 | ✅ |
| `switch(code) return 中文文案` / 运行时映射表 | L408、L2180 N36、L2302 附录 B 定位声明——均禁止 | ✅ |
| `UUID v4` | 仅在禁令语境（blockId 用 v7） | ✅ |

### 4.2 03 设计系统未被误改

| 检查项 | 原结论 | v2 实测 | 判定 |
| --- | --- | --- | --- |
| 主色 | `#30527F` | L799 `--scr-brand-600 #30527F`、L829 信息色复用 | ✅ 未动 |
| 24 组对比度 | 4.4 节 | L2295 变更影响提示仍引用「4.4 的 24 组对比度检查」 | ✅ 未动 |
| TipTap | 3.35.1 | L61 `@tiptap/core 3.35.1`、L1059 选型表 | ✅ 未动 |
| 路由 | 50 条 | 51 条 = 原 50 条编号全保留 + 新增 #51 provisioning；统计口径明示（50 页面落点 + `**` 兜底重定向；收紧口径 47 功能页） | ✅ 修订方式正确——新增而不重编号，旧引用不断链 |

### 4.3 01 PRD 未改动验证

md5 `463bd811e3b0655ac975dba41778c258` 与 04 报告记录一致；`len(text)` 49,478 字符一致。行数 1,215（wc）vs 04 报告 1,216 为行计数口径差异（文件以换行结尾），**内容字节级未变**。

### 4.4 02 v2 分库/权限主线未断裂

- §5.1 四层隔离（连接/进程/请求/编译期）完整保留，含失效方式表；
- §5.4 权限校验漏堵点（L2623）仍在，判定链「成员→空间→页面限制→动作」+ `ResolveAsync` action 参数无默认值约束保留；
- §3.3「Admin 不自动获内容权」判定链第一步不短路（L2909 闭环清单引用一致）；
- 附件直链（L1773）：`GET /attachments/{id}/content` 跨库访问预期已写死为 404（安全侧），v1 的「未写明预期」已消除。

### 4.5 跨文档一致性抽验（03 路由表 API 依赖 → 02 v2 §3.8）

抽验 14 个代表端点（含全部新端点组）在 02 v2 的命中数：`org-selection/skip`(4)、`org-selection/organization`(4)、`me/org-invitations`(2)、`onboarding`(5)、`orgs/{orgKey}/drafts`(4)、`drafts/conflicts`(3)、`orgs/{orgKey}/labels`(2)、`labels/{labelId}/merge`(1)、`orgs/{orgKey}/templates`(2)、`pages/{pageId}/head`(5)、`pages/{pageId}/import`(3)、`imports/{taskId}`(4)、`orgs/{orgKey}/trash`(3)、`orgs/{orgKey}/status`(5)——**14/14 全部命中**。

03 路由表自报仅 3 处 `TODO(api)` 占位（#26 `includeArchived` 参数、#40 审计 CSV 导出、#41 组织资料写入），均按 §8.5 显式标注「不得自造 URL」——这是诚实的缺口标注机制在工作，而非新冲突。

### 4.6 遗留风险（P2 级，已被修订方声明，不构成阻塞）

- .NET 8 EOL 归因陈述未独立复核（修订方自认）；
- pg_jieba/zhparser 中文分词环境前提未实测（修订方自认）；
- 上述均为实现期验证事项，不影响文档间契约一致性。

---

## 5. 最终结论

**判定：可交付。**

- **P0：2/2 已关闭**（P0-1 鉴权契约逐行一致且无反向残留；P0-2 DDL↔SQL 列级程序化实算闭环）。
- **P1：9/9 已关闭**，每条均有修订稿原文行级证据；其中 P1-3 分页信封与 P1-4 错误模型达到「两文档逐字段一致 + 附录 B 39 条对照表真实存在、前端可直接使用」的验收标准。
- **7 项实现载体缺口：7/7 已补齐**（含 FR-24 一项显式口径澄清）。
- **修订回归：未发现新引入的口径冲突**；01 字节级未动，03 设计系统关键值未动，02 分库/权限主线完好，跨文档端点抽验 14/14 命中。
- 无必须再修的 P0/P1 项。3 处 `TODO(api)` 占位与两条 P2 级遗留（分词环境实测、.NET 8 EOL 归因）属已声明的实现期事项，不构成交付阻塞。

三份文档（01 PRD / 02 v2 架构设计 / 03 v2 前端与 UI 规格）现已构成一份自洽的、可直接进入实现阶段的规格集。

---

*报告完。行号基于 2026-12-02 下载的本地版本（01 md5 463bd811…78c258；02 v2 3,004 行；03 v2 2,384 行）；若上游再更新，请按「章节标题 + 代码标识符」定位。*
