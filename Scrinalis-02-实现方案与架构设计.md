# Scrinalis 实现方案与架构设计

| 项目 | 内容 |
| --- | --- |
| 文档编号 | 02 |
| 文档名称 | Scrinalis 实现方案与架构设计 |
| 上游输入 | 《Scrinalis 功能产品设计需求文档》v0.9（36 个功能域 / 163 条验收） |
| 下游文档 | 03 面向 AI 的前端与 UI 设计规格 |
| 目标读者 | 后端研发（主要）、前端研发、测试、运维 |
| 版本 | **v2.5**（**产品简化定稿**：移除评审/审批流程、移除附件管理页、评论收敛为「无已解决状态」；前端同步见 03 附注与 FRONTEND-README；本节摘要为权威口径） |
| 修订依据 | 《Scrinalis 三份交付文档交叉质检与一致性复核报告》（token `BF3xbPyxeohHjIxYXGbchkBvn3c`），归属本文的 P0／P1／P2 逐条处置见**附录 C** |
| 日期 | 2026-12-02 |

**本文的边界**：后端部分写到"可照着写代码"的深度——分层、表结构、连接路由、权限判定、端点清单；前端部分写到"集成契约"深度——版本、目录、路由、状态、认证流、错误码、分页、实时更新建议与**前端契约口径**，具体组件与视觉规格归 03 号文档。

**本文是前后端契约的权威方。** v1.0 与 03 号文档在鉴权、分页、错误模型、路由、块模型五个维度上各自成体系且互不兼容（复核报告 P0-1、P1-2/3/4/5）。v2.0 把这三组口径收敛到 **§4.10「前端契约口径（权威版）」**：鉴权、分页、错误模型的最终结论都在那里，03 号文档按该节对齐，**不再另行定义，也不再把它们写成"待 02 确认的假设"**。凡是 §4.10 与 03 冲突的地方，以 §4.10 为准。

**两条必须先说清的前提**：

1. **运行时版本：已定稿 .NET 10（`net10.0`）——产品决策，不再是待确认项。** 用户已确认采用 .NET 10；PRD 第 9 行只写"后端 .NET 自研"未指定版本，v1.0 把"任务需求"写成"PRD 指定"是归因错误（此处保留更正记录）。.NET 8 已于 2026-11-10 结束支持（不再接收安全补丁），.NET 10 是当前 LTS（支持到 2028-11-14）。**本文按 .NET 10 / ASP.NET Core 10 / EF Core 10 / C# 14 编写，锁定 `<TargetFramework>net10.0</TargetFramework>`（`Directory.Build.props` 一处统一）。** v1.5 曾保留的 net8.0 回退表降级为历史备查（§1.5），不再作为可选项维护。
2. **PRD 是唯一功能基线。** 本文每个设计点尽量标注它兑现了哪条 FR/AC，便于测试反查。凡 PRD 未定义、由本文补的技术细节（表字段、缓存键、错误码），都属实现自由，测试以 PRD 的可观察结果为准。

**v2.5 变更摘要（产品简化定稿，凡旧章节与本摘要冲突处以本摘要为准，共 7 项）**：

1. **移除评审/审批/流程（全局）**：页面状态机简化为 `draft → published → deprecated` 三态（`review/评审中` 状态删除，不再出现于状态徽标、版本状态、任何端点响应枚举）。**发布即产生新版本**（`POST /pages/{pageId}/publish` 直接从当前草稿创建版本并置 published），无审批、无工作流、无评审任务。相关 UI 文案（"评审中/发布前请确认检查清单/审批"）全部移除。
2. **移除附件管理页（路由 #20）**：`GET/DELETE /pages/{pageId}/attachments` 与「附件列表页」不再构成前端功能（分片上传契约 `attachments/init|complete` 保留在 §3.8.6 作为后端演进参考，前端暂用简化直传）。**附件策略改为：图片经编辑器上传后以 `<img>` 直接内联正文**（点击全屏浏览，lightbox），**文件以 `download` 链接插入正文**（不提供在线浏览）。
3. **新增简化直传端点**：`POST /attachments/upload`（multipart/form-data，字段 `file`，单文件 100MB 上限、类型/魔数校验沿用 §3.8.6）→ `200 { url, fileName, fileId, sizeBytes }`；文件落对象存储/本地 `uploads/{yyyyMMdd}/{fileId}{ext}`，经静态路径 `/uploads/...` 提供访问。实现参考 `Scrinalis-server/Program.cs`（开发期 Minimal API 版本）。
4. **行内评论契约收敛**：`POST /pages/{pageId}/comments { body, anchorText }` 中 `anchorText` 非空即**行内评论**（前端以 `span[data-comment-id]` 锚点高亮正文、点击评论卡片定位闪烁）；`anchorText` 为空即页面级评论。**评论无「已解决/重新打开」状态**：`PUT /pages/{pageId}/comments/{commentId}`（resolve）从契约中删除，`Comment.state` 字段废弃；评论无复制链接；**删除评论仅限评论作者本人或系统管理员**（服务端按 JWT 身份强校验，403 `COMMENT_DELETE_FORBIDDEN`）。新增**@提及**：评论 body 中的 `@名字` 由前端从组织成员列表选择插入，后端只需原样存储（提及通知为后续可选增强，暂不做）。
5. **评论统一写入**：页面级评论与行内评论共用同一端点与表（`comments.anchor_text`）；前端查看页是唯一添加入口（编辑器内不添加评论，仅展示锚点与只读侧栏）。
6. **路由 56 → 55 条**（#20 附件管理删除，编号不复用）；端点 138 行 − 4（附件列表/删除/resolve 评论 + org-selection 已在 v2.3 处理）+ 1（`POST /attachments/upload`）= **135 行**。
7. **前端编辑器基线**：TipTap 3.x 全功能（表格/任务列表/图片/对齐/文字色/字号字体/上下标/高亮/撤销重做）+ 自定义块（提示框 callout 四变体/状态标签/折叠块 details/目录 toc/Include 引用块/页面链接 mark/评论锚点 mark）；工具栏分组流式排布、无折叠态；块类型完整清单见 §3.6 与 `src/app/features/space.pages.ts`（P[17] 段注释）。

**v2.2 变更摘要（只两项，其余不动）**：

1. **移除「存储用量 / 配额」产品能力。** 删除组织存储配额、用量统计、阈值预警、超配额拦截与单页附件总量限制；保留**单文件 100 MB（可配 10–500 MB）+ 类型/魔数校验**。`storage_usage` 表、`organizations` 的两个配额列、`GET /orgs/{orgKey}/storage`、`QUOTA_EXCEEDED`、`ORG_QUOTA_WARNING`、`org.quotaWarning` 事件、路由 #39、`org_metrics_daily.storage_bytes` 一并删除。容量规划改按**压测后的附件增长预估**预留，产品界面不提供用量视图。
2. **新增平台级「系统管理员」。** 唯一事实源为 `platform_admins`，跨全部组织拥有 View/Edit/Comment/Manage 与组织/用户状态管理等全部功能权限；通过 `/sys` 控制台进入，**不写 `org_memberships`、不进成员列表、不接通知、不能被分配页面权限**。系统管理员绕过的是**权限判定**，不是**组织生命周期**（Provisioning 仍不可用；ReadOnly/Suspended 可读、写拒绝，须先恢复状态）。所有写操作、进入组织、打开页面正文均写 `platform_audit_logs`；平台审计与组织内 `audit_logs` 分库存放、**不做跨库联邦查询**。

**v2.3 变更摘要（注册落点收敛为"默认组织 + 默认空间"，共 8 项）**：

1. **注册即入默认组织（C1）**：`POST /auth/verify-email` 成功后，在**同一事务**内 upsert `org_memberships`（默认组织取 `organizations.is_default_org = true`，当前为 `scrinalis_everyone`，`role=Member`、`is_default=true`），返回 `{ next: "default-home" }`。**注册流程中不再有组织选择分支**，也没有"已激活但无组织"的持久化状态。
2. **删除两个端点（C2）**：`POST /org-selection/skip` 与 `POST /org-selection/organization` 从契约中删除（**不保留兼容别名**）；创建组织统一走 `POST /orgs`。`FinalizeOrgSelectionAsync` 拆为 `EnsureDefaultMembershipAsync(userId)` 与"邀请接受 / 创建组织"两条独立入口，后两者**都不改用户默认组织**。
3. **默认空间（C3）**：组织库 `spaces` 增 `is_default boolean NOT NULL DEFAULT false` + 部分唯一索引 `ux_space_default`（每组织库内唯一）。`scrinalis_everyone` 预置 `space_key='everyone'`「公共知识区」+ 3 个预置页面；新组织 Provisioning 时创建 `general`「通用」默认空间。
4. **默认组织可改（C4）**：平台默认组织 = `organizations.is_default_org`，系统管理员用 `POST /sys/orgs/{orgKey}/set-default` 修改（原因必填、写平台审计、同事务迁移唯一标记）；用户默认组织 = `org_memberships.is_default`，用户用 `PATCH /me { defaultOrgKey }` 修改（必须 Active 成员，否则 403 `NOT_A_MEMBER`）。
5. **入口收敛（C5）**：`GET /me` 增 `defaultOrgKey`；新增 `GET /me/home` → `{ orgKey, orgName, spaceKey, spaceName }`（`spaceKey` 可为 null）；登录、根路径、兜底重定向都据此跳转，无默认空间时回退组织主页。
6. **默认空间的读写契约（C6）**：`GET /orgs/{orgKey}` 响应增 `defaultSpaceKey`；新增 `POST /orgs/{orgKey}/spaces/{spaceKey}/set-default`（需空间 Manage）。
7. **两条新保护（C7）**：移除/退出最后一条成员关系 → `409 LAST_ORG_MEMBERSHIP`；删除默认空间 → `409 DEFAULT_SPACE_PROTECTED`（先 `set-default` 到其它空间）。错误码 B 档 10→12，**A20 / B12 / C9 = 41**。
8. **计数与版本（C8）**：端点 **138 行**（137 − 2 + 3），路由仍 **56 条**，文档版本 **v2.3**。

---

## 关键技术决策速览

先给结论，理由见各章。

| 决策点 | 结论 | 一句话理由 | 详见 |
| --- | --- | --- | --- |
| 组织分库 | **每组织一个独立 PostgreSQL 数据库 + 一个平台主库**；不做 schema-per-org | schema 隔离在权限、备份、恢复、迁移上都弱于独立库，且"单库故障只影响本组织"无法兑现 | §2 |
| 连接路由 | 组织上下文由 **JWT 的 `org_id` 声明 + 平台库成员关系校验**解析，绝不读前端传参；`PooledDbContextFactory` 按组织缓存 | 满足 AC-28-3（伪造 org 参数不生效），同时避免每次请求重建 options | §2.4 |
| 富文本存储 | **结构化 JSON（块模型）存 `jsonb`**，不存 HTML | 块的增删改可精确定位，diff 与评论锚点才有稳定依据；HTML 无法区分"改了这个块"还是"整段重排" | §3.5 |
| 版本与 diff | **每版本存全量快照 + 块级内容哈希**，diff 在读取时按块序列计算 | 快照保证回滚绝对可靠；哈希让 diff 不必做文本级比对，且能识别块的移动 | §3.5 |
| 全文检索 | **MVP 用 PostgreSQL 全文索引（`tsvector` + GIN + 中文分词扩展）**，不引入 Elasticsearch | 分库已天然完成索引分区与权限边界；≤60 秒时效可同步兑现；少一套要运维、要备份、要双写的系统 | §3.6 |
| 附件存储 | **`IFileStore` 抽象 + 本地磁盘（MVP）/ S3 兼容对象存储（演进）**，按组织前缀隔离，下载走鉴权接口 | 兑现 NFR-S4 ④（不用公开直链）；本地盘让 MVP 零外部依赖 | §3.7 |
| 实时更新 | **MVP 用"编辑态轮询 + 版本号比对"**，WebSocket/SSE 留到 FR-12a | 乐观锁方案下轮询 15 秒一次足够；WebSocket 在分库场景要处理组织切换与连接归属，成本不匹配收益 | §4.6 |
| 前端状态 | **Angular v22 + Signals 为主，不引入 NgRx** | 组织级上下文是唯一全局态，其余都是页面局部态；NgRx 的样板成本在这里没有回报 | §4.3 |
| 默认落点（v2.3） | **验证即入平台默认组织（`organizations.is_default_org`），登录按 `GET /me/home` 直达该组织的默认空间** | 去掉"组织选择"这一中间态，就没有"已激活但无组织"的窗口；默认组织/空间都可改，但注册链路只有一个去处 | §2.5 |

---


## 一、总体架构

### 1.1 形态定位

前后端彻底分离的两段式架构：Angular SPA 静态托管（CDN/Nginx），ASP.NET Core 提供纯 JSON REST API，无服务端渲染、无 BFF 层。理由：

- PRD 的移动端要求是"只读 + 评论"（§4.5），不需要 SSR 做首屏优化；
- 编辑器是重客户端能力（块模型、拖拽、行内评论锚点），SSR 反而会让编辑态与只读态走两套渲染路径；
- 分库下的组织上下文必须由服务端从会话解析（NFR-S4 ①），BFF 层只会多一个需要单独加固的信任边界。

```
┌──────────────────────────────────────────────────────────────┐
│  Browser (Angular v22 SPA)                                   │
│  ├─ 读/写全部走 REST /api/v1/*                                │
│  └─ 只持有 access token（内存）+ refresh token（HttpOnly Cookie）│
└───────────────────────────┬──────────────────────────────────┘
                            │ HTTPS
┌───────────────────────────▼──────────────────────────────────┐
│  ASP.NET Core 10 (Kestrel)  —— Scrinalis.Api                 │
│  ├─ 认证中间件        → JWT 校验、组织上下文解析                 │
│  ├─ 组织上下文中间件   → 校验成员关系、绑定 org_id                │
│  ├─ 权限中间件/资源守卫 → 空间→页面→动作判定                     │
│  ├─ 限流中间件        → 按 账号/组织/IP 三档                     │
│  └─ 应用服务层        → 领域服务 + 基础设施                    │
└──────┬──────────────────────────────┬────────────────────────┘
       │                              │
┌──────▼───────────────┐   ┌──────────▼───────────────────────┐
│ 平台主库 platform_db   │   │ 组织业务库 org_<org_key>  (N 个)     │
│ ├─ users             │   │ ├─ spaces / pages / page_versions │
│ ├─ organizations     │   │ ├─ comments / attachments         │
│ ├─ org_memberships   │   │ ├─ permissions / groups           │
│ ├─ org_invitations   │   │ ├─ notifications / audit_logs     │
│ ├─ org_provisioning  │   │ └─ search_documents (tsvector)    │
│ └─ user_sessions     │   │                                   │
└──────────────────────┘   └───────────────────────────────────┘
       │                              │
┌──────▼──────────────────────────────▼────────────────────────┐
│  File Store（本地磁盘 MVP / S3 演进）                          │
│  路径约定：  /<org_key>/<space_id>/<page_id>/<attachment_id>   │
└──────────────────────────────────────────────────────────────┘
       │
┌──────▼───────────────────────────────────────────────────────┐
│  后台任务执行器（Hangfire / Quartz.NET，同进程内嵌起步）         │
│  索引同步、清理任务、导出、复制、通知补偿                       │
└──────────────────────────────────────────────────────────────┘
```

### 1.2 最小可部署单元

MVP 只为**一个进程 + 一个数据库实例**，不做微服务拆分。这与 SOUL 里"能用单体解决的不上微服务"一致，也符合 NFR-P7 的规模（单组织同时在线 ≤500、峰值写 ≤50 QPS、≤20 万页）。

**单元 A（必需）：`Scrinalis.Api`** —— 单个 ASP.NET Core 进程，同时承载：

- REST API；
- 后台任务执行器（Hangfire 内嵌，共用连接池，任务队列在平台主库的 `hangfire` schema）；
- 附件本地文件写入（MVP）。

**单元 B（必需）：PostgreSQL 实例** —— 一个实例上放 `platform_db` + N 个 `org_*` 库。分库是逻辑隔离，物理同实例，MVP 不做"一组织一实例"。

**单元 C（可选）：反向代理 / 静态托管** —— Nginx 或云厂商 CDN，负责 SPA 静态文件 + TLS + 上传体积上限（`client_max_body_size` 与 FR-20 的 100 MB 对齐，需留 10 MB 余量给分片包体）。

**最小部署清单（MVP 上线所需）**：

| 组件 | 规格建议 | 说明 |
| --- | --- | --- |
| API 实例 | 2 核 4 GB × 1~2 副本 | NFR-P7 规模下 1 副本够用，2 副本为了发版不断服 |
| PostgreSQL | 4 核 8 GB，独立磁盘 | 平台库与组织库同实例；`shared_buffers` 建议 25% 内存 |
| 对象存储/本地盘 | 按**压测后的附件增长预估**预留；产品不提供用量界面 | MVP 用本地盘时必须在 API 实例做持久卷，且**不可横向扩副本**（见 §6 风险 R4）；容量监控属运维指标，不进产品 |
| 邮件发送 | SMTP 或第三方 API | FR-01 验证邮件、FR-03 邀请邮件；MVP 只这两类 + 密码重置 |
| 日志聚合 | 文件 + 结构化 JSON 输出即可 | 可观测性见 §3.10 |

**演进路径**（何时该拆，而不是"以后再说"）：

| 触发条件 | 拆分动作 |
| --- | --- |
| 附件量超过单机磁盘可行范围，或 API 需要横向扩多副本 | 把 `IFileStore` 实现从 `LocalFileStore` 切到 `S3FileStore`；API 变无状态 |
| 后台任务影响 API 延迟（导出/复制排队挤占 CPU） | Hangfire 拆成独立 worker 进程，共用同一平台库队列 |
| 单组织页面量接近 20 万且搜索 P95 破 1 s | 搜索从"库内 tsvector"切到独立检索服务（§3.6 给了切换点设计） |
| 某组织成为大客户，需要独立 SLA | 把该组织的库迁到独立 PostgreSQL 实例（分库设计已天然支持，只改连接串映射） |
| 组织数 > 200，连接池紧张 | 引入 PgBouncer（transaction 模式），或在路由层做库级连接池分组 |

### 1.3 请求处理主干（一次页面读取的完整链路）

以 `GET /api/v1/spaces/{spaceId}/pages/{pageId}` 为例，说明中间件顺序与每层职责。这个顺序不能随意调换，它是 AC-28-3 / AC-13-1 / AC-13-4 能否通过的骨架。

```
1. CorrelationId       ← 生成 trace_id，塞进日志作用域与响应头 X-Trace-Id（NFR-O1）
2. RateLimiter         ← 账号/IP 两档；未认证请求按 IP
3. Authentication      ← 校验 access token；解析 sub(user_id)、org_id、org_ver
4. OrgContext          ← 【关键】校验 org_id 对应的成员关系仍在有效期内；
                         从平台库加载 org 元信息（状态、库名、连接串键）；
                         解析失败 → 401/403 + 引导到默认组织入口（`/auth/welcome`，v2.3）
5. Authorization       ← 端点级：该端点要求的最小动作（此处 View）
6. Endpoint            ← 应用服务：加载页面 → 资源级权限判定（空间→页面继承链）→ 组装响应
```

第 6 步的"资源级权限判定"是**不能下沉到数据库视图、也不能靠前端隐藏**的部分。它必须在返回任何正文之前完成，失败时响应体里不得出现页面标题（AC-13-1 明确要求）。

### 1.4 数据所有权划分（一句话规则）

**凡是"跨组织的、账号级的、组织生命周期的"数据在平台主库；凡是"组织内的内容与协作"数据在组织业务库。**

这条规则决定了后面每一次"这张表放哪"的判断。落到具体表：

| 数据 | 归属 | 理由 |
| --- | --- | --- |
| User（邮箱、密码哈希、显示名、状态） | 平台库 | 一个账号跨多个组织，必须全局唯一（PRD §2.4） |
| 用户的登录会话 / refresh token | 平台库 | 会话是账号级的，且要支持"移出组织后该组织上下文立即失效"（NFR-S12） |
| Organization（org_key、名称、状态、库标识） | 平台库 | 组织注册表，是所有路由的入口 |
| OrgMembership（用户 × 组织 × 角色 × 状态） | 平台库 | 跨组织的关系，且每个请求都要校验；放平台库才能"一次查询定上下文" |
| 组织邀请（待接受/已过期） | 平台库 | 邀请对象可能尚未加入组织，此时他还没有访问目标组织库的资格 |
| 组织库开通进度（建库/迁移状态） | 平台库 | 建库动作是跨库运维，必须在有全局视图的地方记账 |
| 平台系统管理员身份（`platform_admins`） | 平台库 | 平台级、跨全部组织的身份；唯一事实源，不写进任何组织库（§2.2a） |
| 平台审计（`platform_audit_logs`） | 平台库 | 记录平台级与跨组织动作；组织内业务审计仍在组织库，两者不混（§2.2a.2） |
| 空间、页面、版本、评论、附件元数据 | 组织库 | 组织内内容 |
| 组、权限授予记录、通知、审计、标签、模板 | 组织库 | 组织内协作对象 |
| 搜索索引（tsvector 列） | 组织库 | 与内容同库，天然分区（NFR-S4 ③） |
| 附件二进制 | 文件存储 | 按 `org_key` 前缀隔离 |

**唯一允许"跨库"的地方是平台库→组织库的"路由"动作**，即根据平台库的成员关系决定"打开哪个组织库"，这在应用层完成，不在 SQL 层做 join（NFR-S4 ③ 明确禁止跨库 join）。

### 1.5 运行时版本决策与 net8.0 替换表（**历史备查 —— v2.4 已定稿 net10.0，本节不再作为可选项维护**）

本文示例全部按 `net10.0` 写。这个决策需要显式记录而不是藏在评论里：**任务需求是 .NET 8，PRD 未指定版本**，而 .NET 8 已于 2026-11-10 结束支持（不再接收安全补丁）。因此本文选 .NET 10 LTS（支持至 2028-11-14），架构与代码结构不变。

若部署环境锁死 .NET 8（企业内常见），下面是**逐项替换表**，不是"高比例兼容"的口头承诺。每一项都能在代码里定位到：

| 项 | net10.0 写法 | net8.0 改法 | 是否影响架构 |
| --- | --- | --- | --- |
| 目标框架 | `<TargetFramework>net10.0</TargetFramework>` | 改为 `net8.0`（`Directory.Build.props` 一处改全部项目） | 否 |
| EF Core 包版本 | `Microsoft.EntityFrameworkCore` 10.x | 降到 8.x（含 `Npgsql.EntityFrameworkCore.PostgreSQL` 8.x 对齐版本） | 否 |
| `PooledDbContextFactory` | EF Core 10 内置 | EF Core 8 **已内置**（`Microsoft.EntityFrameworkCore` 6.0 起提供），无需改代码 | 否 |
| Minimal API 用法 | `app.MapGet(...)`、`TypedResults` | net8.0 全部可用，无需改 | 否 |
| `AddJwtBearer` | `Microsoft.AspNetCore.Authentication.JwtBearer` 10.x | 降到 8.x | 否 |
| 限流中间件 | `RateLimiter`（内置） | net8.0 已有内置 `Microsoft.AspNetCore.RateLimiting`（.NET 7 引入），无需换包 | 否 |
| `IProblemDetailsService` | 内置 | net8.0 已有（.NET 7 引入） | 否 |
| OpenTelemetry | `OpenTelemetry.Extensions.Hosting` 1.9+ | 同一 NuGet 包，net8.0 兼容 | 否 |
| `System.Text.Json` 源生成器 | `JsonSerializerContext` | net8.0 支持；**注意 camelCase 必须显式配置**（见 §3.8.0），两个版本都一样 | 否 |
| `HybridCache`（若采用） | .NET 9 引入 | net8.0 **不可用**，需改用 `IMemoryCache` + `IDistributedCache` 组合 | 否（本文缓存方案未依赖它） |
| `TimeProvider` | .NET 8 起提供 | 可用 | 否 |
| 后台任务 | `BackgroundService` | 两版本一致 | 否 |

**结论（v2.4 更新）**：已定稿 .NET 10，本节仅作历史备查，不再维护。其中一行从"备查"转为"采用"：`HybridCache`（.NET 9+ 内置、net10.0 可用）已纳入缓存基础设施（见 §2.4 缓存实现要点）；其余各行失效。

---


## 二、多组织分库设计（核心章节）

这一章是整个架构里最容易出安全问题的地方，也是 PRD FR-28 和 NFR-S4 逐条盯着的地方。设计原则只有一句：

> **组织上下文只能从服务端可信状态推导，任何来自客户端的组织标识都只能用于"比对"，不能用于"选择"。**

### 2.1 库的划分

**平台主库 `platform_db`**（唯一，固定）

```
users                    账号
user_sessions            会话与 refresh token（含每组织的上下文版本号）
organizations            组织注册表
org_memberships          用户-组织映射（含角色、状态）
org_invitations          邀请记录
org_provisioning         组织库开通/迁移的任务台账
platform_admins          平台系统管理员身份（唯一事实源，§2.2a）
platform_audit_logs      平台级与跨组织审计（不进组织库，§2.2a）
```

**组织业务库 `org_<key_slug>`**（每组织一个）

```
spaces / pages / page_versions / page_blocks
comments / comment_reactions
attachments
groups / group_members
permissions
notifications / watches
labels / page_labels
templates
trash_entries
audit_logs
search_documents
drafts
```

**命名规则**：`org_` + `org_key` 中连字符转下划线。`org_key` 限制为 3–32 位小写字母/数字/连字符（PRD §2.2），转换后是合法且不会超长的 Postgres 标识符（`org_` 前缀 4 字符 + 32 = 36 < 63 上限）。**`org_key` 创建后不可改**（PRD FR-02 R2），这条产品规则在这里变成了一条硬性架构便利：库名不需要跟着改名。

**为什么不用 schema-per-org**：

| 维度 | 独立库（本文） | 同库不同 schema |
| --- | --- | --- |
| 权限隔离 | 可给每个库单独建 DB 用户，最小权限直达 | Postgres 的 schema 权限模型更绕，`search_path` 一旦被注入就是跨组织事故 |
| 备份/恢复 | 单库备份、单库恢复（NFR-A2 要求按组织恢复） | 逻辑备份要按 schema 挑，恢复时容易带进别的组织 |
| 故障影响面 | 单组织库损坏不影响他人（NFR-A1 的承诺） | 同库，共享 WAL、共享磁盘满、共享锁竞争 |
| 迁移大客户 | `pg_dump` 单库搬走即可 | 要抽 schema，容易漏外键 |
| 代价 | 组织数多时实例内库数多，需注意 `max_connections` | 实例数少 |

代价是真实的（§6 详述），但 NFR-A1 明确写了"单库故障只影响该组织"是**必须兑现的产品承诺**，schema 方案做不到。

### 2.2 组织注册表（`organizations`）字段设计要点

```sql
CREATE TABLE organizations (
    id              uuid PRIMARY KEY,
    org_key         varchar(32)  NOT NULL,          -- 登录后路由用，不可改
    display_name    varchar(64)  NOT NULL,
    description     text,                           -- 【v2.1】组织简介，PATCH /orgs/{orgKey} 可写
    default_permission_baseline jsonb,              -- 【v2.1】默认权限基线，如 {"actions":["View"]}
    retention_days  int,                            -- 【v2.1】回收站/审计保留天数
    status          smallint     NOT NULL,          -- 10=Provisioning 20=Active 30=ReadOnly 40=Suspended 50=Purging
    db_name         varchar(64)  NOT NULL,          -- org_xxx，创建时确定
    db_secret_ref   varchar(64)  NOT NULL,          -- 指向密钥管理里的连接串键，不存明文
    is_default_org  boolean      NOT NULL DEFAULT false,  -- 平台默认组织；当前唯一为 true 的是 scrinalis_everyone
    created_by      uuid         REFERENCES users(id),
    created_at      timestamptz  NOT NULL,
    suspended_at    timestamptz,
    purge_after     timestamptz,                    -- 解散冷静期结束时间（FR-30）
    row_version     bigint       NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX ux_org_key ON organizations (lower(org_key));
CREATE UNIQUE INDEX ux_one_default ON organizations (is_default_org) WHERE is_default_org;
```

四个要点：

1. **`status` 用 smallint 而不是 enum**：Postgres 加枚举值要 `ALTER TYPE`，跨版本迁移时容易卡；smallint + 应用层常量更稳。状态机的约束见 §2.6。
2. **`db_secret_ref` 不存连接串**：连接串里有密码，落库等于把库凭据复制到另一个库（NFR-S8）。实际连接串由配置中心/密钥管理按 `db_secret_ref` 取。
3. **`is_default_org` 用部分唯一索引而不是普通唯一约束**：`ux_one_default` 保证"最多一个平台默认组织"，同时允许通过"先清旧、再置新"在**同一事务**内迁移标记（§2.2a.3）。**它是"注册后自动加入哪个组织"的唯一事实源**（§2.5.3），不是前端可传参数；读取时只认 `is_default_org = true AND status IN (20,30)`（Active / ReadOnly），`Provisioning`、`Suspended`、`Purging` 一律不可作为默认组织。
4. **v2.2 起组织表不含任何配额字段**：`storage_quota_bytes` / `quota_warning_thresholds` 已删除，`PATCH /orgs/{orgKey}` 也不再接受这两个字段。产品不提供存储用量与配额，容量按压测后的附件增长预估在基础设施层预留（§6）。

### 2.2a 平台系统管理员与平台审计（**v2.2 新增**）

#### 2.2a.1 `platform_admins`：系统管理员身份的唯一事实源

```sql
CREATE TABLE platform_admins (
    user_id      uuid PRIMARY KEY REFERENCES users(id),
    status       smallint    NOT NULL,             -- 10=Active 20=Revoked
    granted_by   uuid        NOT NULL REFERENCES users(id),  -- 引导时可为系统内置账号自身
    granted_at   timestamptz NOT NULL,
    reason       text        NOT NULL,             -- 授予原因（引导时为 "bootstrap"）
    revoked_by   uuid        REFERENCES users(id),
    revoked_at   timestamptz
);
CREATE INDEX ix_platform_admin_status ON platform_admins (status);
```

**这是系统管理员身份的唯一事实源。** 判定"某人是不是系统管理员"只允许查询这张表的 `status = 10`。Active 系统管理员拥有**全部功能权限**：全部组织 / 空间 / 页面的 View / Edit / Comment / Manage，以及组织状态（停用/恢复）、用户状态（禁用/启用/撤销会话）、平台审计查询/导出、系统管理员名单管理。具体约束：

- **不在 `users` 表加 `is_system_admin` / `is_admin` 之类的冗余布尔列**。冗余列会产生"两处都能改、两处可能不一致"的第二事实源，而系统管理员是平台最高权限，不允许存在这种歧义。
- 系统管理员**不写 `org_memberships`**：他不属于任何组织的成员列表，任何"成员列表 / 组 / @提及候选"的 SQL 都只查 `org_memberships` 或组织库 `group_members`，因此天然不会出现系统管理员。
- 系统管理员**不接组织通知**：`notifications.recipient_user_id` 永远不会写入系统管理员的 `user_id`（除非他本来就是该组织成员——此时他收到的是成员身份的通知，与系统管理员身份无关）。

**身份引导（bootstrap）**：部署配置提供 `SCR_BOOTSTRAP_SYSADMIN_EMAIL`。应用启动时执行一次**幂等 upsert**：

```sql
-- 启动引导：按邮箱找到已存在的用户，授予 Active 系统管理员
INSERT INTO platform_admins (user_id, status, granted_by, granted_at, reason)
SELECT u.id, 10, u.id, now(), 'bootstrap'
FROM users u
WHERE lower(u.email) = lower(@bootstrapEmail)
ON CONFLICT (user_id) DO UPDATE
SET status = 10, granted_by = EXCLUDED.granted_by, granted_at = now(),
    reason = 'bootstrap', revoked_by = NULL, revoked_at = NULL;
```

- 邮箱对应用户不存在时**不创建用户**，只记录一条警告日志；待该邮箱完成注册后的下一次启动再授予。
- 引导是幂等的：重复启动不会产生重复行。**注意**：`ON CONFLICT` 会把配置中该邮箱对应的已撤销管理员重新置为 10——这是"配置仍保留该邮箱"的显式意图；若运维不希望复活，应从配置中移除该邮箱，而不是改代码。
- **不得**把引导逻辑写成"每次启动重置所有管理员"，只处理配置中指定的那一个邮箱。

**撤销与保护规则**：

| 规则 | 行为 | 错误码 |
| --- | --- | --- |
| 撤销最后一个 Active 系统管理员 | 拒绝；事务内先 `SELECT user_id FROM platform_admins WHERE status = 10 FOR UPDATE`，再判断行数是否 ≤ 1（聚合不能直接 `FOR UPDATE`，必须先锁行再计数） | `409 LAST_SYSADMIN_REMOVAL` |
| 系统管理员撤销自己 | 拒绝（防止误操作把平台锁死） | `409 SYSADMIN_SELF_REVOKE` |
| 撤销他人 | 置 `status=20`、写 `revoked_by/revoked_at`，并把该用户 `user_sessions.token_version` 自增 | 成功，写平台审计 |

`platform_admins` 的写操作只允许经由 `POST /sys/admins` 与 `DELETE /sys/admins/{userId}`（§3.8.10），两者都要求操作者本身是 Active 系统管理员。

#### 2.2a.2 `platform_audit_logs`：平台级与跨组织审计

```sql
CREATE TABLE platform_audit_logs (
    id               uuid PRIMARY KEY,
    org_id           uuid,                    -- 平台级动作可为 NULL
    org_key          varchar(32),             -- 冗余存 key，便于按 org 检索与展示（组织删除后仍可读）
    actor_user_id    uuid        NOT NULL,
    actor_is_sysadmin boolean    NOT NULL,
    action           varchar(80) NOT NULL,    -- "sysadmin.orgSuspend" / "sysadmin.pageOpen" / ...
    target_type      varchar(40),             -- "org" | "user" | "page" | "space" | "admin"
    target_id        uuid,
    ip               inet,
    user_agent       text,
    details          jsonb       NOT NULL DEFAULT '{}'::jsonb,
    occurred_at      timestamptz NOT NULL
);
CREATE INDEX ix_pal_occurred ON platform_audit_logs (occurred_at DESC);
CREATE INDEX ix_pal_org_occurred ON platform_audit_logs (org_id, occurred_at DESC);
CREATE INDEX ix_pal_actor_occurred ON platform_audit_logs (actor_user_id, occurred_at DESC);
```

**边界（必须写进实现与评审清单）**：

1. **组织内业务审计仍在各组织库的 `audit_logs`**（§3.4.7）。页面发布、权限变更、成员移除等仍由组织库审计记录，不复制到平台库。
2. **平台审计只记平台级与跨组织动作**：进入组织、打开页面正文、系统管理员的一切写操作（停用/恢复组织、禁用/启用用户、撤销会话、授予/撤销系统管理员）、以及 `sysadmin.permissionBypass`（§3.3.2 第 ⓪ 步）。
3. **不做跨库联邦查询**：`/sys/audit-logs` 只查本表；要看某组织的业务审计，必须进入该组织走 `GET /orgs/{orgKey}/audit-logs`。平台库与组织库之间没有 `dblink` / `postgres_fdw`，也不允许为审计专门开跨库连接。
4. **访问合并**：同一系统管理员对同一页面的"打开正文"记录，**5 分钟内合并为一条**（按 `(actor_user_id, target_id, action)` 在内存/Redis 去重后再落库），避免轮询或连续刷新把审计表撑爆。合并只针对 `sysadmin.pageOpen`，写操作与进入组织**不得合并**。

#### 2.2a.3 平台默认组织的迁移（`POST /sys/orgs/{orgKey}/set-default`，**v2.3 新增**）

平台默认组织是"注册后自动加入哪个组织"的唯一事实源（§2.5.3），因此改它是一次**平台级配置变更**，不是组织内管理动作。

| 维度 | 约定 |
| --- | --- |
| 权限 | 仅 Active 系统管理员（`platform_admins.status = 10`）；组织 Admin 调用返回 `403 SYSADMIN_REQUIRED` |
| 入参 | `{ "reason": "..." }`，`reason` 必填、≤500 字；缺失或空白 → `400` + `fieldErrors.reason`（不新增错误码） |
| 校验 | 目标组织必须存在且 `status ∈ {20 Active, 30 ReadOnly}`。`Provisioning` / `Suspended` / `Purging` → **`403 ORG_UNAVAILABLE`** + `details.state` + `details.reason="CANNOT_BE_DEFAULT"`（复用 §2.6 的"组织不可用"码，**不新增错误码**，以保证错误码计数稳定；不用 422 是为了不让同一个 code 对应两个 HTTP 状态） |
| 事务 | 单事务内：`UPDATE organizations SET is_default_org = false WHERE is_default_org AND id <> @target` → `UPDATE organizations SET is_default_org = true, row_version = row_version + 1 WHERE id = @target`。顺序不可颠倒，否则中间态会撞 `ux_one_default`；两行都 `SELECT ... FOR UPDATE` 先锁 |
| 审计 | 同事务写 `platform_audit_logs`：`action = "sysadmin.defaultOrgChanged"`，`target_type = "org"`，`details = { fromOrgKey, toOrgKey, reason }`；**审计与标记迁移同提交或同回滚** |
| 缓存 | 提交后清 `defaultorg` 缓存键（注册链路只读该缓存，TTL 60s，变更时主动删） |
| 边界 | 只写 `platform_db`，**不打开目标组织库**；不改任何 `org_memberships`（已注册用户的默认组织由用户自己的 `is_default` 决定，不受本次变更影响） |
| 响应 | `200 { "orgKey": "eng", "isDefaultOrg": true, "updatedAt": "..." }` |

**"平台默认组织变更"为什么不改存量用户的默认成员关系**：`organizations.is_default_org` 决定的是**新注册用户**落到哪里；存量用户的落点由 `org_memberships.is_default` 表达（§2.3），二者是不同的两个概念。把前者变更级联到后者，等于系统管理员一次操作就把所有用户的默认首页改掉——这是产品语义上不成立的越权。需要"让某用户默认进新组织"，走用户自己的 `PATCH /me { defaultOrgKey }`（§3.8.1）。

### 2.3 `org_memberships`：一次查询定上下文

```sql
CREATE TABLE org_memberships (
    id           uuid PRIMARY KEY,
    user_id      uuid NOT NULL REFERENCES users(id),
    org_id       uuid NOT NULL REFERENCES organizations(id),
    role         smallint NOT NULL,        -- 10=Admin 20=Member
    status       smallint NOT NULL,        -- 10=Active 20=Removed 30=Left
    is_default   boolean NOT NULL DEFAULT false,  -- 该用户的默认组织（FR-02 R5）
    joined_at    timestamptz NOT NULL,
    removed_at   timestamptz,
    last_active_at timestamptz
);
CREATE UNIQUE INDEX ux_membership_user_org ON org_memberships (user_id, org_id);
CREATE INDEX ix_membership_org ON org_memberships (org_id, status);
CREATE UNIQUE INDEX ux_user_default ON org_memberships (user_id) WHERE is_default AND status = 10;
```

`ux_membership_user_org` 兑现 PRD R3（同一邮箱对同一组织只能有一条有效成员关系——用"唯一索引 + 状态字段"表达；**重复接受邀请命中唯一键 → 409 `MEMBERSHIP_EXISTS`，v2.1 统一口径，不再静默按"已在组织中"成功**）。

`ux_user_default` 保证一个用户只有一个默认组织，且 `WHERE status = 10` 让它只在有效成员关系上生效。

**`is_default` 的写入只允许两条路径（v2.3 固化）**：① 注册验证时由 `EnsureDefaultMembershipAsync` 写入（§2.5.3）；② 用户本人调用 `PATCH /me { defaultOrgKey }` 切换（§3.8.1）。**接受邀请与创建组织都不写 `is_default`**——它们只增加成员关系，不改落点。切换时先校验目标成员关系 `status = 10`，否则 `403 NOT_A_MEMBER`；同一事务内"清旧默认 + 置新默认"，依赖 `ux_user_default` 防空。

**最后一条成员关系的保护（v2.3，`409 LAST_ORG_MEMBERSHIP`）**：任何把成员关系置为 `20 Removed` / `30 Left` 的路径（`DELETE /orgs/{orgKey}/members/{userId}`、用户主动退出、账号注销的跨组织清理）都必须在事务内先锁该用户全部成员关系行再计数：**变更后若 Active 成员关系为 0，则拒绝**并返回 `409 LAST_ORG_MEMBERSHIP`。理由是它与 `GET /me/home` 的可用性直接挂钩——没有任何成员关系时，登录只能返回 `next: "default-home"` 而无处可落（§2.5.3 的兜底）。**注意这不等于"不能退出组织"**：用户有 ≥2 个组织时可自由退出；只有最后一条才被拒，提示"至少保留一个组织，可先加入或创建组织"。

**这张表是"普通用户"连接路由的唯一依据**（系统管理员无成员关系，走 §2.4.6 的独立分支），也是"移出组织立即失效"（NFR-S12）的落点：成员被移除时把 `status` 改为 20，同时把该用户 `user_sessions` 里所有 `org_id` 为该组织的上下文的 `org_ver` 自增，让旧 token 里带的版本号对不上（§2.4）。

### 2.4 连接路由策略（本章最关键的一节）

#### 2.4.1 路由的信息来源：JWT 声明

access token 里带三类声明：

```json
{
  "sub": "user-uuid",
  "email": "a@b.com",
  "org_id": "org-uuid",          // 当前活跃组织
  "org_ver": 7,                  // 该用户在该组织上下文里的版本号
  "roles": ["member"],           // 仅组织级粗粒度角色，不携带空间/页面权限
  "sys_adm": true,              // 【v2.2】仅 Active 系统管理员签发；普通用户不出现该声明
  "iat": 1764...,
  "exp": 1764...,
  "jti": "..."
}
```

`sys_adm` 是**平台级身份的唯一令牌表达**：签发时查询 `platform_admins.status = 10`，为真才写入；为假时不写该声明（而不是写 `false`，避免前端把"有声明"当成管理员）。系统管理员进入某组织时，`org_id` 仍指向目标组织，但**不要求存在 `org_memberships` 行**（§2.4.6）。

关键取舍：**`org_id` 放进 token，而不是放在 URL 或请求头里由前端传。**

为什么？PRD NFR-S4 ① 明确要求"不接受前端传入的 org/tenant 参数作为数据源选择依据"。如果放在 URL（`/api/v1/orgs/{orgKey}/...`）里，那么每个端点都要做一次"URL 里的 org 是否等于会话里的 org"的比对——比对漏一个端点就是一个越权漏洞，而且这个比对很容易在新增端点时被忘掉。放进 token 后，路由信息天然只有一处来源，URL 里出现的 `orgKey` 只用于**生成人类可读链接和做 404 前的合法性检查**，不参与选库。

前端仍需要在 URL 里带组织标识（PRD FR-28 R2 要求"页面 URL 含组织标识"），这是为了可分享性和用户心智，但它不是安全边界。服务端收到 `/api/v1/orgs/acme/pages/xxx` 时，先比较 URL 中的 `acme` 与 token 里的 `org_id` 对应组织的 `org_key`，不一致直接 403（AC-28-2 的语义），一致才继续。

#### 2.4.2 `org_ver` 为什么必要

只校验"token 里的 org_id 是否存在"不够。考虑这个场景：

1. 用户在组织 A 有 token（`org_ver = 7`）；
2. 管理员把该用户移出组织 A；
3. 如果服务端只校验"该用户是否在 A 的成员表里"，那确实能拒绝——但这需要每个请求都查一次 `org_memberships`（本来也要查，见下）；
4. 真正的问题是**权限变更**：用户被降级、被撤销权限，token 里的 `roles` 是旧的。

所以 `org_ver` 承担两件事：① 让"成员关系/角色变更"后旧 token 里的粗粒度角色立刻作废；② 让服务端可以用**一次缓存命中**判断"这枚 token 的组织上下文还有效"，不必每次都重建整个上下文。校验规则：

```
token.org_ver 必须等于 user_sessions 中 (user_id, org_id) 这条记录当前的 org_ver
不一致 → 401 + code = ORG_CONTEXT_STALE（前端调 `POST /auth/org-context` 重建组织上下文，仍不一致则回默认组织入口 `/auth/welcome`，由 `GET /me/home` 重新决定落点）
```

这里有个细节：如果每个请求都查平台库的 `user_sessions`，那就等于每个请求要打两次库（平台库 + 组织库）。所以 `org_ver` 的校验结果按 `(user_id, org_id)` 缓存 60 秒，缓存失效时回源。**60 秒的延迟意味着"移出组织"最多 60 秒后生效**——PRD AC-03-5 要求"立即 403"，所以移除成员的动作必须**主动清除该 key 的缓存**（写路径主动失效，而不是等 TTL）。这是"缓存 + 主动失效"而不是"纯 TTL"的原因。

#### 2.4.3 DbContext 与连接串的实现方式

用 EF Core 的 `PooledDbContextFactory<T>`，而不是 `DbContext` 直接注入。原因：分库场景下每次请求要按组织拿到不同连接串，`PooledDbContextFactory` 允许"按连接串键缓存一组已配置好的 options"，避免每次 new `DbContextOptionsBuilder` 并重新构建模型元数据（后者在 EF Core 里是显著的 CPU 开销，尤其模型大时）。

```csharp
// Infrastructure/Persistence/OrgDbContextFactory.cs
public sealed class OrgDbContextFactory : IOrgDbContextFactory
{
    private readonly IOrganizationRegistry _registry;   // 读平台库的 organizations
    private readonly IConnectionStringProvider _conn;   // 按 db_secret_ref 取连接串
    private readonly ConcurrentDictionary<string, PooledDbContextFactory<OrgDbContext>> _pools = new();

    public async Task<OrgDbContext> CreateAsync(Guid orgId, CancellationToken ct)
    {
        var org = await _registry.GetAsync(orgId, ct)
            ?? throw new OrgNotFoundException(orgId);

        // 只有 Active / ReadOnly 允许建上下文；Suspended/Purging 一律拒绝
        if (org.Status is not (OrgStatus.Active or OrgStatus.ReadOnly))
            throw new OrgUnavailableException(org.Status);

        var pool = _pools.GetOrAdd(org.DbName, _ => BuildPool(org.DbName));
        return await pool.CreateDbContextAsync(ct);
    }

    private PooledDbContextFactory<OrgDbContext> BuildPool(string dbName)
    {
        var cs = _conn.ForDatabase(dbName);   // 组装好的连接串，含连接池参数
        var opts = new DbContextOptionsBuilder<OrgDbContext>()
            .UseNpgsql(cs, npg =>
            {
                npg.MigrationsHistoryTable("__ef_migrations_org");
                npg.EnableRetryOnFailure(3, TimeSpan.FromSeconds(2), null); // 瞬时故障重试
            })
            .UseSnakeCaseNamingConvention()
            .Options;
        return new PooledDbContextFactory<OrgDbContext>(opts);
    }
}
```

要点说明：

- **`_pools` 的键是 `db_name`，不是 `orgId`**：同一组织只有一个库，但组织可能被删后重建（`org_key` 释放后新组织复用同名库名），那时库已被重建，pool 的 options 其实没变（连接串只跟库名有关），所以按库名缓存是对的。
- **`EnableRetryOnFailure` 只重试瞬时错误**，不能重试业务错误。分库场景下"库不存在"是配置错误，必须快速失败而不是重试三次。
- **池大小**：Npgsql 的连接池是按连接串隔离的，所以每个组织库各有一个池。默认 `MaxPoolSize=100` 对单组织够用，但要防止"组织多时总连接数爆掉"——`MaxPoolSize` 应设为 `min(50, 组织数 × 20)` 量级，并在 `organizations` 上配置 `max_pool_size` 字段，由运维按实例容量分配。

#### 2.4.4 组织上下文的载体：`OrgScope`

不在中间件里直接注入 `DbContext`（那会让"每个请求都建库连接"，包括健康检查和静态资源请求）。改为注入一个**廉价的、惰性建连接的上下文对象**：

```csharp
public interface IOrgScope
{
    Guid OrgId { get; }
    string OrgKey { get; }
    OrgStatus Status { get; }
    Task<OrgDbContext> GetDbContextAsync(CancellationToken ct);   // 首次调用才建
}
```

`OrgScope` 用 `Scoped` 注册，由 `OrgContextMiddleware` 填充。应用服务通过 `IOrgScope` 拿库，这样：

- 只读端点在没有访问库之前不会占用连接（对健康检查、`OPTIONS` 请求友好）；
- 一个请求内多次使用同一个 `DbContext` 实例，保证事务边界清晰；
- 测试时可以替换 `IOrgScope` 的假实现。

#### 2.4.5 中间件实现（伪代码级）

```csharp
public sealed class OrgContextMiddleware
{
    public async Task InvokeAsync(HttpContext ctx, IOrgContextResolver resolver)
    {
        // 1. 不需要组织上下文的端点显式跳过（登录、注册、验证、/me、/me/home、
        //    组织列表、健康检查、/sys/*）
        //    【v2.3】/me/home 必须在白名单里：它本身就是"决定进哪个组织"的端点，
        //    若要求 org_id 就形成先有鸡还是先有蛋的死锁。
        //    /sys/* 只有平台上下文，绝不打开组织库；系统管理员要读组织内容必须先进 /o/{orgKey}
        var endpoint = ctx.GetEndpoint();
        if (endpoint?.Metadata.GetMetadata<SkipOrgContextAttribute>() is not null)
        { await _next(ctx); return; }

        // 2. 从已认证的 principal 取 org_id；取不到说明 token 不合规 → 401
        var claim = ctx.User.FindFirst("org_id")?.Value;
        if (!Guid.TryParse(claim, out var orgId))
        { await WriteProblem(ctx, 401, "ORG_CONTEXT_MISSING"); return; }

        // 3. 解析并校验上下文（内部含 60s 缓存 + 主动失效）
        var result = await resolver.ResolveAsync(
            userId: ctx.User.GetUserId(),
            orgId:  orgId,
            tokenOrgVer: ctx.User.GetOrgVer(),
            isSysAdmin: ctx.User.HasClaim("sys_adm", "true"),   // 【v2.2】系统管理员分支
            ct: ctx.RequestAborted);

        switch (result.Outcome)
        {
            case ResolutionOutcome.Ok:
                ctx.RequestServices.GetRequiredService<OrgScopeHolder>().Set(result.Scope);
                break;
            case ResolutionOutcome.Stale:      // org_ver 对不上
                await WriteProblem(ctx, 401, "ORG_CONTEXT_STALE"); return;
            case ResolutionOutcome.NotMember:  // 已移出 / 从未加入
                await WriteProblem(ctx, 403, "NOT_A_MEMBER"); return;
            case ResolutionOutcome.OrgUnavailable: // Provisioning / ReadOnly / Suspended / Purging
                // v2.1：一个 code + details.state，不再拆 ORG_DISABLED / ORG_READONLY / ORG_PROVISIONING
                await WriteProblem(ctx, 403, "ORG_UNAVAILABLE",
                    new { state = result.OrgState }); // PROVISIONING | DISABLED | READONLY，见 §2.6
                return;
        }

        // 4. 若 URL 里带了 orgKey，做一次一致性比对（不参与选库）
        var urlOrgKey = ctx.Request.RouteValues["orgKey"] as string;
        if (urlOrgKey is not null &&
            !string.Equals(urlOrgKey, result.Scope.OrgKey, StringComparison.OrdinalIgnoreCase))
        {
            await WriteProblem(ctx, 403, "ORG_MISMATCH");   // AC-28-2
            return;
        }

        await _next(ctx);
    }
}
```

`IOrgContextResolver.ResolveAsync` 的缓存实现要点：

```csharp
// 缓存键：orgctx:{userId}:{orgId}:{isSysAdmin}
// 缓存值：{ orgKey, status, role, orgVer, isMember, isSystemAdmin }
//
// 【v2.4 缓存基础设施定稿】所有此类"短 TTL + 主动失效"缓存统一用 .NET 9+ 内置的
// HybridCache（Microsoft.Extensions.Caching.Hybrid，net10.0 可用）：
//   - L1 进程内内存（必选）+ L2 可选 Redis（多实例部署时开启，同一序列化配置）；
//   - 上述 defaultorg / orgctx 等键全部走同一个 IHybridCache 实例（按 key 前缀分区）；
//   - 主动失效用 RemoveAsync(key)（写路径已有，语义不变）；
//   - 不再各自 new IMemoryCache / IDistributedCache，避免多实例部署时 L1 失效不同步。
// 单实例部署可以不配 L2；配置差异只在 Program.cs 一处 AddHybridCache。
// TTL 60s；成员移除 / 角色变更 / 组织状态变更 / 系统管理员撤销时显式 Remove
var cached = await _cache.GetAsync<OrgContextSnapshot>(key);
if (cached is not null)
{
    if (cached.OrgVer != tokenOrgVer) return ResolutionOutcome.Stale;
    return cached.ToResult();
}
// 回源：一次 join 拿 organizations + org_memberships
var row = await _platformDb.QuerySingleAsync<OrgContextRow>(sql, new { userId, orgId });
if (row is null) return ResolutionOutcome.NotMember;

// 【v2.2】系统管理员分支：非成员也可解析，role=SystemAdmin、isMember=false
if (sysAdmClaim && row.IsActiveSystemAdmin)
    return OrgContextResult.ForSystemAdmin(row.OrgKey, row.Status, orgVer: 0);
if (row.MembershipStatus != Active) return ResolutionOutcome.NotMember;
...
```

**这一段是整个架构的安全心脏**，实现时必须遵守三条：

1. 缓存值里的 `orgVer` 必须来自平台库的**权威**字段，不能来自 token；
2. 组织状态变更（`Active → Suspended`）必须主动清缓存，不能只靠 TTL；
3. `_platformDb` 的查询必须是参数化的（NFR-S5），且这里的 SQL 不接受任何拼接的组织名。

#### 2.4.6 系统管理员分支（**v2.2 新增**）

普通用户的上下文来自 `org_memberships`，系统管理员没有这条记录，因此 `IOrgContextResolver` 必须增加一个**显式分支**，而不是把"非成员"一律拒绝：

```csharp
// IOrgContextResolver.ResolveAsync —— 系统管理员分支
public async Task<OrgContextResult> ResolveAsync(
    Guid userId, Guid orgId, int tokenOrgVer, bool isSysAdmin, CancellationToken ct)
{
    var cacheKey = $"orgctx:{userId}:{orgId}:{isSysAdmin}";   // 缓存键必须带 isSysAdmin 维度

    var org = await _registry.GetAsync(orgId, ct);
    if (org is null) return OrgContextResult.NotFound();

    if (isSysAdmin && await _platformAdmins.IsActiveAsync(userId, ct))
    {
        // 非成员也可解析出组织库；成员关系字段明确为 false
        return OrgContextResult.Ok(new OrgScopeSnapshot {
            OrgId = org.Id, OrgKey = org.OrgKey, DbName = org.DbName,
            Status = org.Status,               // 状态照常返回，由生命周期中间件处理（§2.6）
            Role = OrgRole.SystemAdmin,
            IsMember = false,
            IsSystemAdmin = true,
            OrgVer = 0                          // 系统管理员不参与 org_ver 失效机制
        });
    }

    // 普通成员：沿用 2.4.5 的成员关系校验
    return await ResolveMemberAsync(userId, orgId, tokenOrgVer, ct);
}
```

四条必须遵守的约束：

1. **按 `orgKey` 解析**：系统管理员在 `/sys/orgs/:orgKey` 点"进入组织"时，前端调用 `POST /auth/org-context { orgKey }`；后端先按 `orgKey` 查 `organizations` 得到 `org_id`，再签一枚 `org_id` 指向该组织、`sys_adm=true` 的 access token。此后的 `/o/{orgKey}/...` 请求仍走本解析器，**URL 的 `orgKey` 只做一致性比对**（§2.4.5）。
2. **缓存键加入 `isSysAdmin` 维度**：同一用户可能同时是组织 A 的普通成员、又是平台系统管理员；两个身份的 `role/isMember` 不同，不能共用缓存。撤销系统管理员时必须删除 `orgctx:{userId}:*:*` 的全部键。
3. **组织状态仍返回**：解析成功不等于放行。`Provisioning` / `Purging` 一律 `403 ORG_UNAVAILABLE`；`ReadOnly` / `Suspended` 允许读、拒绝写（§2.6 的 `SystemAdminLifecycleFilter`）。"绕过权限判定"**不等于**"绕过生命周期"。
4. **绝不产生 `org_memberships` 行**：系统管理员进入组织只写 `platform_audit_logs`（`action = "sysadmin.orgEnter"`），不写成员表。成员列表、组、@提及候选的 SQL 都只查 `org_memberships` / `group_members`，因此**任何列表都不会包含系统管理员**；页面权限授予也不接受 `SystemAdmin` 作为主体（§3.3.2）。

### 2.5 注册与默认组织的数据流

PRD §2.4 定义了 5 步主流程和 R1（不允许出现无组织的已激活用户）。v2.3 起这条链路收敛为**"注册 → 验证 → 同事务入默认组织 → 直达默认空间"**：注册过程中不存在"选不选组织"的分叉，也没有"已激活但无组织"的状态窗口。

#### 2.5.1 注册（创建账号，不选组织）

```
POST /api/v1/auth/register
body: { email, password, displayName, termsVersion }
→ 校验邮箱唯一（users 表唯一索引）
→ 创建 users（status = 20 PendingVerification）
→ 写 terms_acceptances（条款版本 + 时间，FR-35 R1）
→ 发验证邮件（token 存 users.email_verify_token，24h 有效，FR-01 R2）
→ 返回 201 + { verificationRequired: true }
```

此时**该用户还没有任何组织**，但也没有激活，所以 R1 未被违反。请求体里**没有 `orgKey` / `orgChoice` 之类的字段**（v2.3 删除），前端注册表单也不应有组织选择控件。

#### 2.5.2 邮箱验证 → 同事务写入默认组织成员关系

```
GET/POST /api/v1/auth/verify-email?token=xxx
→ 事务开始
  ① 校验 token 未过期、未使用 → 锁定 users 行（SELECT ... FOR UPDATE）
  ② users.status = 30 Active、清 email_verify_token
  ③ EnsureDefaultMembershipAsync(userId)   // §2.5.3，写 org_memberships（role=Member, is_default=true）
  事务提交
→ 返回 200 + { next: "default-home" }
   // 协议值，不是路由；前端据此跳 /auth/welcome（路由 #4），再由 GET /me/home 决定落点
```

**验证成功即在同一个事务里落地成员关系**，这是 v2.3 与 v2.2 的关键差异：

- **不再返回"去组织选择"的协议值**。`verify-email` 只返回 `{ next: "default-home" }`，前端没有第二选择，也没有"组织选择页"这个中间态。
- **② 与 ③ 必须同事务**。如果先提交 `users.status = 30` 再写成员关系，中间崩溃就会留下"已激活但无组织"的行——这正是 PRD R1 要禁止的持久化状态。回滚时 token 仍可用，用户重试即可。
- **③ 失败（默认组织不存在 / 不可用）→ 整个事务回滚**，返回 `500` 并告警。这是平台级配置错误（默认组织被误删/误停用），不能退化成"让用户自己选"。
- **重复点击验证链接**：token 已被清空 → `400` + `fieldErrors.token`（“链接已失效或已使用”，不新增错误码）。若 token 仍在有效期内被并发提交两次，`EnsureDefaultMembershipAsync` 的幂等分支（§2.5.3）保证只产生一条成员关系，两次都返回 `next: "default-home"`。


#### 2.5.3 注册后默认组织收口（`EnsureDefaultMembershipAsync`）

**注册后只有一个去处：平台默认组织。** 邀请接受与创建组织是**注册完成之后的独立入口**，不属于注册流程，也不改用户默认组织。

```
唯一收口（注册链路）
GET  /api/v1/me/org-invitations           → 我的邀请列表（按邮箱匹配，含邀请人、有效期）
POST /api/v1/auth/verify-email            → 验证成功 → EnsureDefaultMembershipAsync（§2.5.2）

注册后的两个独立入口（都不写 is_default）
POST /api/v1/org-invitations/{id}/accept  → 接受邀请，仅新增一条成员关系
POST /api/v1/orgs                         → 创建组织，仅新增一条成员关系（status=Provisioning）
```

```csharp
// Platform/Application/DefaultMembershipService.cs
public async Task<Guid> EnsureDefaultMembershipAsync(Guid userId, CancellationToken ct)
{
    // 幂等：已有默认成员关系直接返回（重复请求、并发重复点击都不产生第二行）
    var existing = await _platformDb.GetDefaultMembershipAsync(userId, ct);
    if (existing is not null) return existing.OrgId;

    // 默认组织 = organizations.is_default_org = true 且状态可用的那一条（§2.2 要点 3）
    // 读 defaultorg 缓存（TTL 60s，set-default 时主动失效），miss 则回源平台库
    var org = await _defaultOrgProvider.GetAsync(ct)
        ?? throw new PlatformConfigurationException("平台默认组织未配置或不可用");

    // upsert：命中 (user_id, org_id) 唯一键时视为成功，不报错、不重复插
    await _platformDb.ExecuteAsync("""
        INSERT INTO org_memberships (id, user_id, org_id, role, status, is_default, joined_at)
        VALUES (@id, @userId, @orgId, 20, 10, true, now())
        ON CONFLICT (user_id, org_id) DO UPDATE
           SET status = 10, is_default = true, removed_at = NULL
    """, new { id = Guid.CreateVersion7(), userId, orgId = org.Id }, ct);

    return org.Id;
}
```

> 这里的 `ON CONFLICT ... DO UPDATE` **不会**撞 `ux_user_default`：函数开头的早返回已保证"该用户当前没有默认行"，所以本次置 `true` 是唯一一行。若并发两个请求同时通过早返回，第二条会在 `ux_user_default` 上失败——由调用方的验证事务整体回滚并重试（幂等重放），不会产生两条默认行。

**四个必须写进代码的约束**：

1. **幂等优先于分支**。函数第一件事是查"已有默认成员关系"，命中即返回。这让"验证邮件被点两次""前端重试"都不会产生第二条 `is_default` 行，也不需要调用方做去重。
2. **默认组织不可硬编码 `scrinalis_everyone`**。只允许读 `is_default_org = true` 的那一行——运维/系统管理员换默认组织（§2.2a.3）后，注册链路无需改代码、无需重启。`scrinalis_everyone` 是"当前预置值"，不是常量。
3. **幂等冲突走 `ON CONFLICT DO UPDATE`，不是 `DO NOTHING`**。前者能把"该行已被置为 `status=20/30`（被移出默认组织后又重新加入）"的用户正确恢复为 Active；后者会留下一条 `status=20` 的行却让注册看起来成功，用户随后所有请求都 403。
4. **不在这里写任何组织库数据**。成员关系在平台库；默认空间由组织库的 `spaces.is_default` 表达（§3.4.1），登录入口通过 `GET /me/home` 读取（§3.8.1）。**注册链路只碰平台库，不打开组织库**——否则注册会被某个组织库的可用性绑架。

**邀请接受与创建组织为什么不算"注册流程"**：

| 入口 | 做什么 | 是否改 `org_memberships.is_default` | 是否改 `organizations.is_default_org` |
| --- | --- | --- | --- |
| `POST /org-invitations/{id}/accept` | 新增一条成员关系（`role` 取邀请里的角色，`status=10`） | **否**（用户默认组织保持不变） | 否 |
| `POST /orgs` | 新增组织（`status=Provisioning`）+ 新增一条 `role=Admin` 的成员关系 | **否** | 否 |
| `PATCH /me { defaultOrgKey }` | 用户显式切换默认组织 | 是（清旧置新，同事务） | 否 |

**创建组织后如何进新组织（二选一，本文采 A）**：

- **A（采用）客户端显式切换**：`POST /orgs` 返回 `{ orgKey, status: "Provisioning" }` 后，前端在 Provisioning 完成页（#51）等待 `GET /orgs/{orgKey}/status` 变 `Active`，再调用 `PATCH /me { defaultOrgKey: "<新组织>" }`，然后 `POST /auth/org-context { orgKey }` 换 token 进入。**优点**：语义单一，"创建"与"设为默认"是两个可见动作，用户可拒绝；服务端不需要为创建组织开一条隐式改默认的旁路。
- B（不采用）服务端隐式设为默认：`POST /orgs` 内部顺手写 `is_default=true`。**否决理由**：创建组织是"加一个组织"，不是"换一个家"；隐式改默认会让"我建了个临时组织试试"把用户首页永久改掉，且与 C1 的"注册落点唯一"产生两个写入口。

**删除的端点（不要再保留兼容别名）**：

| 已删除 | 原语义 | 现状 |
| --- | --- | --- |
| `POST /org-selection/skip` | 组织选择页「暂不选择」→ 入默认组织 | **删除**。默认组织已在验证时写入，没有"跳过"这个动作 |
| `POST /org-selection/organization` | 组织选择页「创建组织」→ 复用 `POST /orgs` | **删除**。创建组织统一走 `POST /orgs`，不再有第二个路径 |

两个端点**不做 301/308 重定向、不留别名、不在 OpenAPI 里标注 `deprecated`**——它们从未上线给真实用户（v2.2 及以前只存在于本文与 03 的契约里）。保留"兼容别名"会让前端生成 AI 继续产出对它们的调用，等于把已删除的分支复活。

**建组织仍是异步建库**：`POST /orgs` 只写平台库（`status = Provisioning`、`db_name = org_xxx`）并把建库任务入队，后台 job 执行 `CREATE DATABASE` + 迁移 + 种子数据后置为 `Active`。所以创建组织的响应**不得**声称"已可进入"，前端展示 #51 初始化页并 3s 轮询 `GET /orgs/{orgKey}/status`；在 `Active` 之前对该组织发任何业务请求都是 `403 ORG_UNAVAILABLE`（`details.state=PROVISIONING`）。

#### 2.5.4 建库流程（组织生命周期起点）

```
1. 事务 A（平台库）：insert organizations(status=Provisioning, db_name=org_xxx, is_default_org=false)
                     insert org_provisioning(org_id, step='created')
                     insert org_memberships(org_id, 创建者, role=Admin, status=10, is_default=false)
2. 后台 job（幂等，按 org_id 加 advisory lock）：
   a. 若库已存在且 org_provisioning 记录显示已完成 → 直接返回（可重入）
   b. CREATE DATABASE org_xxx（用管理员连接，非应用连接）
   c. 在 org_xxx 上跑 EF Core 迁移（迁移程序集为 OrgMigrations）
   d. 建库级 owner/role，授权给应用 DB 用户（最小权限）
   e. 插入系统数据：内置组 org-admins / all-members、6 类内置模板、
      空间默认权限基线（all-members 有 View）
   f. 创建默认空间：spaces(space_key='general', name='通用', type=10, is_default=true)
      + 生成该空间主页（home_page_id 回填）+ 1 个预置引导页「开始使用」
      e/f 必须在同一个组织库事务内，保证"组织 Active 时必有且只有一个默认空间"
   g. 回写平台库：organizations.status=Active, org_provisioning.step='ready'
3. 失败处理：org_provisioning.step='failed' + error；重试 3 次后置 Suspended 并告警
```

第 2 步的 e 值得强调：**每个组织库都要有系统内置数据**（PRD FR-04 R4 的 `org-admins` / `all-members`，FR-17 R2 的 6 类模板）。这些数据必须在建库时一次性写入，不能靠"第一次访问时懒初始化"——懒初始化会让并发首次访问产生重复记录，而"组名组织内唯一"的唯一索引会把它变成随机 500。

**第 f 步的默认空间（v2.3 新增）**：

```sql
-- 新组织建库种子（OrgMigrations 的 SeedDefaultSpace）
INSERT INTO spaces (id, space_key, name, type, status, is_default, created_at)
VALUES (@spaceId, 'general', '通用', 10, 10, true, now());

INSERT INTO pages (id, space_id, parent_id, title, status, path, depth, sort_order, created_by, created_at)
VALUES (@homePageId, @spaceId, NULL, '开始使用', 20, @homePath, 0, 0, @creatorId, now());

UPDATE spaces SET home_page_id = @homePageId WHERE id = @spaceId;
```

- **`is_default` 每库只有一行为 true**，由 `ux_space_default` 部分唯一索引保证（§3.4.1）。种子重复执行时命中索引冲突 → 视为已就绪，不报错。
- **默认空间名与 key 是"每个新组织"的固定种子**：`space_key='general'`、`name='通用'`。用户建组织后立刻有一个可写页面，不必先"新建空间"——这是"注册即可用"的另一半（前半是默认组织）。
- **与 `scrinalis_everyone` 的预置不同**：后者是平台预置组织，初始化 SQL 创建 `space_key='everyone'`、`name='公共知识区'` 的默认空间 + **3 个预置页面**。理由很直接：`everyone` 是所有人的第一落点，需要有内容可读；新组织是用户自己的地盘，只给一个空壳起点，不塞平台文案。

**`scrinalis_everyone` 的初始化 SQL（平台初始化脚本，幂等）**：

```sql
-- ① 平台库：默认组织（ux_one_default 保证唯一）
INSERT INTO organizations (id, org_key, display_name, status, db_name, db_secret_ref,
                           is_default_org, created_at)
VALUES ('00000000-0000-0000-0000-000000000001', 'scrinalis_everyone', '所有成员', 20,
        'org_scrinalis_everyone', 'secret://org/scrinalis_everyone', true, now())
ON CONFLICT (lower(org_key)) DO UPDATE SET is_default_org = true, status = 20;

-- ② 组织库 org_scrinalis_everyone：默认空间（每库唯一）
INSERT INTO spaces (id, space_key, name, type, status, is_default, created_at)
VALUES (@everyoneSpaceId, 'everyone', '公共知识区', 10, 10, true, now())
ON CONFLICT (lower(space_key)) WHERE deleted_at IS NULL DO NOTHING;

-- ③ 组织库：3 个预置页面（同级标题唯一，用 ON CONFLICT 兜底幂等）
--    parent_id 均为 NULL，按 sort_order 10 / 20 / 30 排列
INSERT INTO pages (id, space_id, parent_id, title, status, path, depth, sort_order, created_by, created_at)
VALUES (@p1, @everyoneSpaceId, NULL, '欢迎来到 Scrinalis',   20, @l1, 0, 10, @sysUser, now()),
       (@p2, @everyoneSpaceId, NULL, '如何创建你的第一个页面', 20, @l2, 0, 20, @sysUser, now()),
       (@p3, @everyoneSpaceId, NULL, '权限与协作说明',         20, @l3, 0, 30, @sysUser, now())
ON CONFLICT (coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(title))
  WHERE deleted_at IS NULL DO NOTHING;

-- ④ 回填空间主页指向第 1 个预置页
UPDATE spaces SET home_page_id = @p1 WHERE id = @everyoneSpaceId AND home_page_id IS NULL;
```

`created_by` 指向系统内置账号（`SCR_BOOTSTRAP_SYSADMIN_EMAIL` 对应的用户，§2.2a.1）；若该用户尚未创建，用该组织首位 Admin 的真实用户补写，**不要留 NULL**（`pages.created_by` 用于"创建者"展示与审计）。


### 2.6 组织生命周期状态机

```
          ┌──────────────┐
          │ Provisioning │  (建库进行中，拒绝业务请求)
          └──────┬───────┘
                 │ 建库+迁移+系统数据完成
                 ▼
          ┌──────────────┐   ◄──── 撤销解散（FR-30 冷静期内）
          │    Active    │
          └──┬───────┬───┘
   解散冷静期 │       │ 系统管理员停用（欠费/违规）
             ▼       ▼
      ┌──────────┐ ┌───────────┐
      │ ReadOnly │ │ Suspended │  (Suspended 也拒绝登录该组织)
      └────┬─────┘ └─────┬─────┘
   冷静期结束 │           │ 恢复
           ▼           └──────► Active
      ┌──────────┐
      │ Purging  │  (物理删库，不可逆)
      └──────────┘
```

各状态的**行为约束**（这张表要写进代码常量，测试按它写断言）：

| 状态 | 允许登录该组织 | 允许读 | 允许写 | 允许导出 | 说明 |
| --- | --- | --- | --- | --- | --- |
| Provisioning | 否 | 否 | 否 | 否 | 前端显示初始化进度页 |
| Active | 是 | 是 | 是 | 是 | 正常 |
| ReadOnly | 是 | 是 | 否 | 是 | 解散冷静期用（FR-30 R2：只读、可导出） |
| Suspended | 否 | 否 | 否 | 否 | 欠费/违规；管理员可申诉恢复 |
| Purging | 否 | 否 | 否 | 否 | 删除任务执行中，防止半删状态被访问（FR-30 异常要求） |

**状态 → API `details.state` 映射（v2.1 定稿，03 同步）**：组织不可用时统一返回 **`403 ORG_UNAVAILABLE`**，用 `details.state` 区分，不再拆成 `ORG_DISABLED` / `ORG_READONLY` / `ORG_PROVISIONING` 三个码。`ApiError.details` 形态为 `{ "state": "PROVISIONING" | "DISABLED" | "READONLY" }`。

| DB `organizations.status` | API `details.state` | 前端动作 |
| --- | --- | --- |
| `10 Provisioning` | `PROVISIONING` | 初始化等待页 + 3s 轮询 `/orgs/{orgKey}/status`（路由 #51） |
| `30 ReadOnly` | `READONLY` | 只读横幅；写操作禁用，允许读与导出 |
| `40 Suspended` | `DISABLED` | 只读横幅 + 写操作全禁用 + 提示联系管理员 |
| `50 Purging` | `DISABLED` | 同上（删除任务执行中，防止半删状态被访问） |
| `20 Active` | 不返回该错误 | 正常放行 |

**平台默认组织的状态约束（v2.3 新增）**：`organizations.is_default_org = true` 的那一行**不能处于 `Provisioning` / `Suspended` / `Purging`**。约束落在两个写入口，不靠"约定"，且**全部复用既有错误码，不新增码**：

| 写入口 | 规则 | 违反时 |
| --- | --- | --- |
| `POST /sys/orgs/{orgKey}/set-default` | 目标组织 `status ∈ {20 Active, 30 ReadOnly}`；`SELECT ... FOR UPDATE` 先锁目标行再判状态 | **`403 ORG_UNAVAILABLE`** + `details.state`（`PROVISIONING` / `DISABLED`）+ `details.reason="CANNOT_BE_DEFAULT"`。**全文统一用这一个码**（该码在 §2.6 固定为 403；不用 422，避免同一个 code 对应两个 HTTP 状态导致前端分支失效） |
| `POST /sys/orgs/{orgKey}/suspend`（目标是当前默认组织） | **不阻断，改为同事务自动迁移**：把 `is_default_org` 迁移到"最早创建的 Active 组织"，写平台审计 `sysadmin.defaultOrgAutoMigrated`，再置 `Suspended` | 若平台已无任何 Active/ReadOnly 组织 → `403 ORG_UNAVAILABLE` + `details.reason="NO_OTHER_DEFAULT_ORG"`（仍不新增码），并提示先恢复/创建组织 |

> 第二行是**确定口径**：`suspend` 不做"先切走才能停"的硬阻断（那会让停用一个出问题的默认组织反而被卡住），而是同事务自动迁移标记并留痕。这保证"平台默认组织永不处于 Suspended"这条不变量在任何时刻成立。

**默认组织失效时用户的回退规则（v2.3 新增，必须与前端一致）**：

| 情形 | 服务端行为 | 前端行为 |
| --- | --- | --- |
| 用户默认组织（`org_memberships.is_default`）变为非 Active 成员（被移出） | `GET /me` 的 `defaultOrgKey` **返回 null**；`orgs[]` 仍列出该组织及其状态 | 不跳错误页；按 `orgs[]` 里第一个可用组织进入，无可用组织时停在 `/auth/welcome` |
| 用户默认组织被 `Suspended` | 请求该组织一律 `403 ORG_UNAVAILABLE`（`details.state=DISABLED`）；`GET /me/home` 按下方顺序回退到其他可用组织 | 展示"该组织已停用"横幅并提示切换，**不自动改** `is_default` |
| 平台默认组织被停用 | 由 `suspend` 的同事务自动迁移兜底，**正常情况下不会出现** | 无需处理 |
| 用户没有任何 Active 成员关系 | 正常路径被 `409 LAST_ORG_MEMBERSHIP` 阻断而不可达；若因数据修复等旁路出现，`GET /me/home` 返回 `403 NOT_A_MEMBER` | 跳 `/auth/welcome`（该页在无邀请时展示"创建组织"入口） |

**`GET /me/home` 的解析顺序（唯一实现，禁止各处自写）**：

```
1. 取 org_memberships WHERE user_id = @u AND status = 10
   ORDER BY is_default DESC, joined_at ASC
2. 若首条 is_default = true 且组织 status ∈ {20,30} → 用它
3. 否则取第一条 status = 10 且组织 status ∈ {20,30} 的成员关系
   （回退到"最早加入的可用组织"）
4. 在该组织库读 spaces WHERE is_default AND deleted_at IS NULL → { spaceKey, spaceName }
   若不存在（历史组织/数据修复）→ spaceKey / spaceName 返回 null，前端落组织主页
5. 无任何可用成员关系 → 403 NOT_A_MEMBER
```

第 3 步的"回退"是必要的：用户默认组织被停用后若直接报错，用户会卡在登录页而无法进入自己仍有效的其他组织。**回退只影响本次落点，不回写 `is_default`**——落点可以兜底，偏好不能擅改。

**系统管理员的生命周期语义（v2.2 新增，与 §2.4.6 配套）**：系统管理员**只绕过权限判定，不绕过组织生命周期**。上表的"允许登录/允许读/允许写"对系统管理员重新解释如下：

| 组织状态 | 系统管理员能否进入 `/o/{orgKey}/...` | 读（GET/HEAD） | 写（POST/PUT/PATCH/DELETE） | 说明 |
| --- | --- | --- | --- | --- |
| Provisioning | 否 | 否 | 否 | `403 ORG_UNAVAILABLE` + `details.state=PROVISIONING`；库可能尚未建好 |
| Active | 是 | 是 | 是 | 正常；写操作全部留平台审计 |
| ReadOnly | 是 | **是** | 否 | 写操作 `403 ORG_UNAVAILABLE` + `details.state=READONLY`，提示先恢复 |
| Suspended | 是 | **是** | 否 | 写操作 `403 ORG_UNAVAILABLE` + `details.state=DISABLED`，提示先恢复 |
| Purging | 否 | 否 | 否 | `403 ORG_UNAVAILABLE` + `details.state=DISABLED`；不得在删库过程中读 |

**恢复写能力的唯一通道**：`ReadOnly` / `Suspended` 组织不能通过"系统管理员绕过"直接写，必须先调用 **`POST /sys/orgs/{orgKey}/restore`**（body `{ reason }`）把状态改为 `Active`，或由运维直接把 `organizations.status` 改为 Active。该端点本身写平台审计（`sysadmin.orgRestore`），并清 `orgctx` 缓存。这样"停用/只读"始终是一个**可恢复的组织状态**，而不是一条可以被高权限悄悄穿透的软约束。

实现上用一个独立的 `SystemAdminLifecycleFilter`（在 `OrgContextMiddleware` 之后、`PermissionResolver` 之前）：仅当 `IsSystemAdmin = true` 时启用"读放行、写拒绝"的分支；普通成员仍按原表执行（`Suspended` 连读都不允许）。

**组织停用的实现**：`Suspended` 不改库、不删数据，只改平台库状态 + 清 `orgctx` 缓存 + 把该组织所有会话的 `org_ver` 自增。这样"停用"是可恢复的，符合"能恢复的优于不能恢复的"。

**组织解散的实现**（FR-30，S 级但架构要预留）：双 Admin 确认 → 状态置 `ReadOnly` + 写 `purge_after = now + 7d` → 冷静期内允许撤销（回 Active）→ 到期后状态置 `Purging` → 后台任务 `DROP DATABASE` → 平台库删成员关系与组织记录，只留一条不含内容的删除审计。**`Purging` 状态必须在 `DROP DATABASE` 之前写入并提交**，否则任务失败重跑时无法区分"没开始删"和"删了一半"。

### 2.7 跨组织查询的禁止边界（逐条落地 NFR-S4 / FR-28）

这一节把 PRD 的约束翻译成"代码里怎么挡住"，每条都给出检测手段。

| 边界 | 禁止什么 | 实现手段 | 如何验证 |
| --- | --- | --- | --- |
| B1 选库 | 用请求参数/头/URL 选库 | 只有 `IOrgContextResolver` 能决定 `org_id`，它只读 token；其他代码拿不到 `IConnectionStringProvider`（该接口注册在内部 DI 容器，只在 Infrastructure 层可见） | 静态检查：`IConnectionStringProvider` 在 Api 项目里无引用；AC-28-3 |
| B2 跨库 join | 在一个 SQL 里查两个库 | 物理上不可能（不同 `DbContext`、不同连接）；跨库只能应用层两次查询再内存关联 | 代码评审 + 禁止 `dblink`/`postgres_fdw` 扩展（建库时不给应用用户该权限） |
| B3 URL 组织标识 | 用 URL 的 orgKey 选库 | 只比对不选库（§2.4.5 第 4 步） | AC-28-2 |
| B4 搜索 | 跨组织检索 | 索引在组织库内，搜索 SQL 只连当前组织库 | AC-28-1 |
| B5 附件直链 | 公开可访问的文件 URL | 下载走 `GET /api/v1/attachments/{id}/content`，必须过组织上下文 + 页面 View 权限；存储层不对外暴露 | AC-28-4 |
| B6 提及/邀请候选 | 其他组织成员出现在候选 | 候选查询只查当前组织库的 `groups`/`org_memberships`（后者在平台库但按 org_id 过滤）；**系统管理员不写 `org_memberships`，因此不会出现在任何成员/组/@提及候选里**（§2.4.6） | AC-28-5 |
| B7 通知 | 跨组织混显 | 通知表在组织库；切组织即换库，物理上不混 | AC-21-4 |
| B8 后台任务 | 任务把 A 组织数据写进 B | 每个任务显式携带 `org_id`，任务体第一行就是 `CreateAsync(orgId)` | AC-28-6 |

**B1 的工程保障**值得单独说：靠"代码规范"挡不住越权。做法是把 `IConnectionStringProvider` 和 `IOrgDbContextFactory` 注册在 Infrastructure 的**内部 DI 容器**里（`AddInfrastructure()` 内部 `services.AddSingleton` 且接口声明为 `internal`），Api 项目只暴露 `IOrgScope`。这样 Api 层的 Controller 想绕过去，编译期就过不了。这是分层带来的真实安全收益，不是形式主义。

### 2.8 分库下的"组织内唯一"约束落地

PRD §2.5 要求所有唯一性都是"组织内唯一"。分库的天然好处是：**组织内唯一 = 库内唯一 = 普通唯一索引**，不需要在索引里再带 `org_id` 列。

```sql
-- 空间标识：库内唯一（不用带 org_id）
CREATE UNIQUE INDEX ux_space_key ON spaces (lower(space_key)) WHERE deleted_at IS NULL;
-- 空间名：库内唯一
CREATE UNIQUE INDEX ux_space_name ON spaces (lower(name)) WHERE deleted_at IS NULL;
-- 同级页面标题唯一：同父级下标题唯一，不同父级可同名（FR-07 R4）
CREATE UNIQUE INDEX ux_page_sibling_title
  ON pages (coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(title))
  WHERE deleted_at IS NULL;
```

注意 `ux_page_sibling_title` 用了 `coalesce(parent_id, uuid_nil)`：Postgres 的唯一索引里 NULL 不参与去重，如果直接对 `(parent_id, lower(title))` 建唯一索引，**顶层页面（parent_id 为 NULL）的标题唯一性会失效**。这是个很容易踩的坑，AC-07-2 测的正是"同一父级下重复标题被拒"，顶层页面的情况会被漏掉。

`ux_space_key` 上的 `WHERE deleted_at IS NULL` 是为了满足 AC-05-5：已删除空间的 `space_key` 在保留期内**不占用**标识（PRD 说恢复时若标识被新空间占用则阻断恢复——这意味着删除后标识可以被新空间使用，所以唯一索引必须排除软删除行）。

---


## 三、后端设计（.NET 10 / ASP.NET Core）

> 本章是给"自己动手实现后端"的人看的。每节尽量给出可执行的判断：用什么、为什么不用另一个、容易踩的坑在哪。

### 3.1 解决方案分层与项目结构

四层 + 两个横切项目。分层不是为了好看，是为了让"业务规则"和"数据库/HTTP"解耦——分库场景下这点尤其重要，因为组织路由逻辑必须集中在一处。

```
Scrinalis.sln
├─ src/
│  ├─ Scrinalis.Domain/                领域模型（无外部依赖，纯 POCO + 领域规则）
│  │   ├─ Organizations/               组织、成员关系（值对象 OrgKey）
│  │   ├─ Spaces/                      Space、SpaceKey
│  │   ├─ Pages/                       Page、PageVersion、Block 模型、BlockDiff
│  │   ├─ Permissions/                 PermissionSubject、PermissionAction、PermissionResolver
│  │   ├─ Comments/                    Comment、Anchor
│  │   ├─ Attachments/
│  │   ├─ Notifications/
│  │   └─ Common/                      Entity、ValueObject、DomainException
│  │
│  ├─ Scrinalis.Application/           应用服务（用例编排，事务边界）
│  │   ├─ Auth/                        Register、Login、Refresh、OrgSelection
│  │   ├─ Organizations/               CreateOrg、SwitchOrg、SuspendOrg
│  │   ├─ Spaces/                      CreateSpace、ListDirectory、ArchiveSpace
│  │   ├─ Pages/                       CreatePage、Publish、Move、Copy、Restore
│  │   ├─ Comments/                    CreateInline、Resolve、Mention
│  │   ├─ Search/                      SearchPages、Suggest
│  │   ├─ Attachments/                 InitUpload、CompleteUpload、Download
│  │   ├─ Permissions/                 Grant、Revoke、ExplainSources
│  │   └─ Abstractions/                IOrgScope、IUnitOfWork、IClock、INotifier
│  │
│  ├─ Scrinalis.Infrastructure/        基础设施（EF Core、连接路由、文件、邮件、缓存）
│  │   ├─ Platform/                    PlatformDbContext + 平台库迁移
│  │   ├─ Organizations/               OrgDbContext、OrgDbContextFactory、MigrationRunner
│  │   ├─ Persistence/                 两个 DbContext 的实体映射
│  │   ├─ Files/                       IFileStore、LocalFileStore、S3FileStore
│  │   ├─ Search/                      SearchIndexer、TsVectorSql
│  │   ├─ Email/                       IEmailSender
│  │   ├─ Caching/                     ICache、RedisCache、MemoryCache
│  │   └─ Jobs/                        Hangfire 任务
│  │
│  ├─ Scrinalis.Api/                   表现层
│  │   ├─ Middleware/                  CorrelationId、OrgContext、ProblemDetails
│  │   ├─ Auth/                        JwtIssuer、TokenService、Cookie 处理
│  │   ├─ Endpoints/                   Minimal API 端点（按模块分文件）
│  │   ├─ Contracts/                   请求/响应 DTO（前端契约的唯一来源）
│  │   ├─ Filters/                     资源级权限过滤器
│  │   └─ Program.cs
│  │
│  └─ Scrinalis.Migrations.Org/        组织库迁移（独立项目，供建库任务调用）
│
├─ tests/
│  ├─ Scrinalis.Domain.Tests/          权限判定、块模型、diff 的纯单元测试
│  ├─ Scrinalis.Application.Tests/     用例测试（用假 IOrgScope）
│  ├─ Scrinalis.Api.Tests/             契约测试 + 越权用例（AC-28 / AC-13）
│  └─ Scrinalis.Integration.Tests/     真库测试（Testcontainers 起两个库模拟分库）
└─ deploy/
   ├─ docker-compose.yml
   └─ migrations/                      平台库迁移（与组织库分开执行）
```

**依赖方向**：`Api → Application → Domain`，`Infrastructure → Application → Domain`，`Api → Infrastructure` 只允许在 `Program.cs` 的组装处引用。Domain 不引用 EF Core、不引用 ASP.NET Core。

**两个迁移项目的理由**（这是最容易做错的地方）：平台库和组织库的 schema 不同，且组织库要在**运行时**对每个组织执行迁移。如果把两者放同一个迁移项目，EF Core 会生成一份含全部上下文的迁移历史，导致"给组织库跑迁移时把平台库表也建出来"。分开后：

- 平台库：部署时执行一次 `dotnet ef database update --context PlatformDbContext`；
- 组织库：由 `MigrationRunner` 在建库任务里对每个新库执行，`MigrationsAssembly("Scrinalis.Migrations.Org")`。

**Minimal API vs Controller**：本文用 Minimal API + 端点分组（`MapGroup`），因为端点数量多（7 个模块）但每个端点的逻辑都在应用服务里，Controller 的模型绑定与过滤器带来的抽象在这个规模下不划算。资源级权限过滤器仍然要写（`IEndpointFilter` 实现）。

### 3.2 认证与会话

#### 3.2.1 双 token 模型

| 令牌 | 载体 | 有效期 | 内容 | 说明 |
| --- | --- | --- | --- | --- |
| access token | 内存（JS 变量） | 15 分钟（系统管理员同 15 分钟） | `sub`、`org_id`、`org_ver`、`roles`、`sys_adm`（仅系统管理员） | **不落 localStorage**，避免 XSS 直接窃取 |
| refresh token | HttpOnly + Secure + SameSite=Lax Cookie | 7 天（记住我 30 天）；**系统管理员会话绝对上限 8 小时** | 随机 32 字节，服务端 `user_sessions` 存哈希 | 兑现 PRD FR-01 R5、NFR-S2 |

**系统管理员的会话上限（v2.2 新增）**：access token 仍为 15 分钟，refresh 每次轮换，但整条 refresh 链**累计不得超过 8 小时**。实现上 `user_sessions` 增加 `chain_started_at`：首次登录写入，refresh 时若 `now - chain_started_at > 8h` 则拒绝刷新（`401 AUTH_REFRESH_INVALID`），要求重新登录。这比"每个 refresh 7 天"更严格，因为平台级权限的暴露窗口必须可控。

**撤销系统管理员时的会话失效**：`DELETE /sys/admins/{userId}` 或后台撤销时，在**同一事务**里：① `platform_admins.status = 20`；② `user_sessions.token_version = token_version + 1`。JWT 校验阶段比对 `token_version` 声明：该值按 `user_id` 缓存 60 秒（撤销时主动删缓存），不一致即 `401 AUTH_TOKEN_EXPIRED`。**因此实际失效时间 ≤ 60 秒缓存窗口，满足"5 分钟内全端失效"的承诺**；access token 自身的 15 分钟过期只是兜底，不是撤销生效的依赖。

```sql
-- v2.2 对既有 user_sessions 的增量迁移（平台库）
ALTER TABLE user_sessions
    ADD COLUMN token_version    int         NOT NULL DEFAULT 0,  -- 全端失效的版本号；每次签发写入 JWT
    ADD COLUMN chain_started_at timestamptz;                     -- 系统管理员 8h 绝对上限的起点
```

PRD FR-01 R5 说"会话默认有效期 7 天，可记住我延长至 30 天"——这指的是**整体会话**，所以 refresh token 是 7/30 天，access token 短效换安全。这是常见做法但必须说清：refresh 失效 = 会话结束，即使用户一直在线。

`SameSite=Lax` 而不是 `Strict`：Strict 会导致从邮件链接点进来（跨站导航）时 Cookie 不带，用户点邀请邮件链接会看到登录页（PRD FR-32 R5 要求"未登录点击 → 登录后跳转原目标"）。Lax 允许顶层 GET 导航携带 Cookie，正好满足这个场景。

#### 3.2.2 登录流程与限流

```
POST /api/v1/auth/login  { email, password }
1. 限流：按 (email + IP) 组合计数，5 次失败锁 15 分钟（FR-01 R4、AC-01-4）
2. 校验密码（Argon2id，NFR-S1）；校验 users.status = Active
3. 生成 refresh token → 写 user_sessions(user_id, token_hash, expires_at, ip, ua)
4. 解析默认组织：org_memberships where user_id and is_default and status=10
   - 若该组织不可用（Suspended / Purging）→ 按 §2.6 的回退顺序取"最早加入的可用组织"；
     仍无可用组织 → 不发放 org_id，返回 { next: "default-home" }，前端跳 /auth/welcome
     （AC-01-6 / FR-01 R6）
   - 【v2.2】若用户是 Active 系统管理员且无任何成员关系 → 仍可登录：签发不含 org_id 的
     access token（sys_adm=true），返回 { next: "sys-console" }，前端跳 /sys
5. 生成 access token（有组织时含 org_id + org_ver；系统管理员另含 sys_adm）
   → 返回 { accessToken, expiresIn, user, orgs[], defaultOrgKey, next? }
   // next 取值只有 "default-home" | "sys-console"；v2.3 起不再有 "org-selection"
6. 写审计 login（FR-29 R1，若审计模块已启用）
```

**"5 次失败锁定"的计数键为什么是 email+IP 组合**：只用 email，攻击者可以从多个 IP 撞一个账号（这是 IP 限流本来的目的）；只用 IP，同一出口 NAT 后的同事会互相拖累。PRD 明确写了"按账号+IP 组合计数"，照做。实现上用滑动窗口（`IRateLimiter` + Redis/内存），窗口内失败数 ≥5 则 `user_login_locks` 记一条 `locked_until`。

#### 3.2.3 Refresh 与"组织切换"共用一条通道

```csharp
// POST /api/v1/auth/refresh
// body 可为空；若带 { orgId } 则表示"切换到该组织"
public async Task<AuthResult> RefreshAsync(string? refreshCookie, Guid? targetOrgId, ...)
{
    var session = await ValidateRefreshAsync(refreshCookie);        // 哈希比对 + 过期检查
    var orgId = targetOrgId ?? session.CurrentOrgId;

    // 切组织时重新校验成员关系（不能只信 session 里的旧组织）
    // 【v2.2】系统管理员可切到非成员组织；普通用户仍必须命中 org_memberships
    var isSysAdmin = await _platformAdmins.IsActiveAsync(session.UserId, ct);
    var membership = await _platformDb.GetActiveMembershipAsync(session.UserId, orgId);
    if (membership is null && !isSysAdmin) throw new NotAMemberException();

    await _platformDb.UpdateSessionOrgAsync(session.Id, orgId, incrementVer: false);

    return IssueTokens(
        userId: session.UserId,
        orgId:  orgId,
        orgVer: await GetCurrentOrgVerAsync(session.UserId, orgId));
}
```

**组织切换不回滚 refresh token**：切组织只改 session 的 `current_org_id`，refresh token 本身不变。这样多标签页里一个标签切了组织，另一个标签刷新时会被拉到新组织——这是可接受的（PRD R4 说切换后"所有列表、搜索、通知均限定在新组织内"），但前端要在切换后主动 reload 而不是靠这个机制隐式生效。

#### 3.2.4 JWT 配置要点

```csharp
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.TokenValidationParameters = new()
        {
            ValidateIssuer = true, ValidIssuer = cfg.Jwt.Issuer,
            ValidateAudience = true, ValidAudience = cfg.Jwt.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(cfg.Jwt.SigningKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(30),   // 默认 5 分钟太松
            NameClaimType = "sub"
        };
        o.MapInboundClaims = false;                  // 保留原始 claim 名（sub/org_id 不被重命名）
    });
```

`MapInboundClaims = false` 是个容易漏的点：不开这个，`sub` 会被映射成 `ClaimTypes.NameIdentifier` 长 URI，后面所有 `FindFirst("org_id")` 都拿不到值。

#### 3.2.5 系统管理员身份的签发与查询（**v2.2 新增**）

签发 access token 时（登录、refresh、`/auth/org-context` 三条路径共用同一个 `IssueTokens`）：

```csharp
var isSysAdmin = await _platformAdmins.IsActiveAsync(userId, ct);   // 只查 platform_admins.status = 10
var claims = new List<Claim>
{
    new("sub", userId.ToString()),
    new("token_version", tokenVersion.ToString())
};
if (orgId is not null)                                             // 系统管理员可无组织登录，此时不写 org_id
{
    claims.Add(new Claim("org_id", orgId.Value.ToString()));
    claims.Add(new Claim("org_ver", orgVer.ToString()));
}
if (isSysAdmin) claims.Add(new Claim("sys_adm", "true"));           // 为假时不写该声明
```

- **只对 Active 系统管理员签发 `sys_adm`**；`status=20` 的已撤销者即使旧 token 还在 15 分钟窗口内，`token_version` 已自增，下一次请求即被拒。
- `GET /me` 返回 `isSystemAdmin`（布尔），供前端决定是否显示 `/sys` 入口：

```json
{
  "id": "u-1", "email": "ops@example.com", "displayName": "平台运维",
  "isSystemAdmin": true,
  "orgs": [ { "orgKey": "eng", "role": "Admin", "isDefault": true } ]
}
```

- **`isSystemAdmin` 不是组织角色**：它不出现在任何组织的成员列表、`org_memberships` 或 `roles` 数组里。前端只应把它用于"是否显示 `/sys` 入口"和"是否显示平台控制台导航"，**不得**据此在前端推断页面权限（页面权限仍以后端判定为准）。

**access token 不放在响应体之外的任何地方**，且不写 Cookie。前端拿到后放内存，页面刷新时用 refresh cookie 静默换取新 access token（见 §4.4）。

### 3.3 权限模型

这是后端最容易写错、也最难被测出问题的模块。PRD FR-13 给了判定顺序（R4）和继承规则（R3），§8.1 给了角色×动作矩阵，验收 AC-13-1~9 逐条测。实现必须严格按顺序，不能"先查页面权限再查空间权限"。

#### 3.3.1 模型抽象

```
主体 Subject   = User(userId) | Group(groupId) | AllMembers(org-wide)
动作 Action    = View | Edit | Comment | Manage
对象 Scope     = Organization | Space(spaceId) | Page(pageId, 含子树)
授予 Grant     = (Subject, Action, Scope, Effect=Allow, Source)
```

**`SystemAdmin` 不是 Subject**：系统管理员不能作为 `permissions` 的授予主体，也不能被写入任何页面的权限表；他的全部权限来自 §3.3.2 第 ⓪ 步的平台级短路，而不是某条 `Grant`。这条区分保证"撤销系统管理员"只需改 `platform_admins.status`，不必去 N 个组织库里清理权限行。

**没有显式 Deny，只有"收窄"**：PRD FR-13 R3 说页面限制"向下继承，子页面可追加更严格限制，不允许放宽父级限制"。用"白名单收窄"语义比"Allow/Deny 覆盖"语义更贴合，也更简单——Deny 需要处理"两个 Deny 一个 Allow 谁赢"，而收窄只需要交集。

#### 3.3.2 判定顺序（严格按 FR-13 R4）

```csharp
public sealed class PermissionResolver
{
    public async Task<PermissionDecision> ResolveAsync(
        PermissionRequest req,   // userId, orgRole, spaceId, pageId, action, isSystemAdmin
        CancellationToken ct)
    {
        // ⓪ 平台系统管理员：绕过权限判定，但受组织生命周期约束（§2.6），且必须留痕
        if (req.IsSystemAdmin) {
            await _audit.WriteAsync(new PlatformAuditEntry {
                OrgId = req.OrgId, ActorUserId = req.UserId,
                ActorIsSysAdmin = true, Action = "sysadmin.permissionBypass",
                TargetType = req.PageId is null ? "space" : "page",
                TargetId = req.PageId ?? req.SpaceId,
                Details = new { action = req.Action.ToString() }
            }, ct);
            return Allow(via: "platform-admin");
        }

        // ① 组织成员身份（前置门槛）
        //    非成员 → 全拒绝。组织 Admin 也在此处，但注意 R6：
        //    Admin 身份不自动带来内容读权，所以这里只判"是不是成员"
        if (!req.IsOrgMember) return Deny("NOT_A_MEMBER");

        // ② 空间级权限
        var spacePerm = await GetSpacePermissionAsync(req.SpaceId, req.UserId, ct);
        if (!spacePerm.Grants(req.Action))
             return Deny("SPACE_PERMISSION");

        // ③ 页面级限制：自顶向下，逐级收窄
        if (req.PageId is not null)
        {
            var chain = await GetAncestorChainAsync(req.PageId, ct);   // 父→子顺序
            foreach (var node in chain)                                 // 含目标页自身
            {
                var restriction = await GetPageRestrictionAsync(node.Id, ct);
                if (restriction is null) continue;

                // 子页面限制只能比父级更严；若某级限制不允许该动作 → 立即拒绝
                // 【v2.0 改，复核报告 P1-4④】拒绝原因用固定码，受限节点 ID 走 details，
                // 不拼进 code（前端无法对 "PAGE_RESTRICTION@<uuid>" 做 switch）
                if (!restriction.Allows(req.UserId, req.Action))
                    return Deny("PAGE_RESTRICTION_DENIED", restrictedNodeId: node.Id);
            }
        }

        // ④ 动作校验：Edit 是否包含 Comment？是否包含创建子页？
        //    见 3.3.3 的动作蕴含关系
        return Allow(...);
    }
}
```

三个必须写死的规则（v2.2 增补第 0 步后仍是三条，但第 1 条扩写）：

**第 ⓪ 步的审计归一（写在 `PlatformAuditWriter` 里，不在 Controller 里）**：`req.Action == View && req.PageId != null` 时，把 `sysadmin.permissionBypass` 归一为 `sysadmin.pageOpen`，并按 `(actor_user_id, target_id, action)` **5 分钟合并**；其余动作（Edit/Comment/Manage、空间级 View）保留 `sysadmin.permissionBypass` 并**逐条写入**。这样既保持"所有绕过只有一个入口"，又避免页面轮询/连续刷新把审计表撑爆（§2.2a.2 第 4 条）。

1. **第 ⓪ 步只对系统管理员生效；组织 Admin 永远走 ①②③，不短路。** PRD FR-13 R6 与 §8.1 的注释都强调了这个：Admin 能管成员、管组织，但看页面要"按授权"。所以 `req.OrgRole == Admin` 只在"管理类动作"（管成员、管组、看审计）上短路通过，内容动作照走 ②③。系统管理员是**平台级身份**（`platform_admins.status = 10`），不是组织 Admin；两者的判定路径不能混：`req.IsSystemAdmin` 才进第 ⓪ 步，`req.OrgRole == Admin` 永远不进。
2. **第 ③ 步的 chain 是父→子顺序，且包含目标页自身**。AC-13-2 测的是"父页面限制 → 子页面未设置 → 拒绝"，如果 chain 只取父级不含自身，就会漏掉"本页也设了限制"的情况。
3. **任一层拒绝即拒绝，不继续往下找"有没有更宽松的授予"**。这是 AC-13-3（子页面给组 H 授权不能突破父级限制）的判定基础。

**第 ⓪ 步为什么必须集中在一处**：如果允许各 Controller 写 `if (isSysAdmin) return Ok(...)`，那么每新增一个端点就多一个"忘记写审计"或"顺手绕过生命周期"的机会。统一入口保证：① 每次绕过都写 `platform_audit_logs`；② 生命周期过滤在它之前执行（§2.6）；③ 前端拿到的 `DecisionStep.Source` 恒为 `platform-admin`，权限面板能解释"这是平台管理员权限"。**禁止在任何 Controller / 应用服务里散落 `if (isSysAdmin)` 的放行分支**（§5.4 ⑪）。

#### 3.3.3 动作蕴含关系

PRD 的 §8.1 矩阵里有两处需要明确蕴含，否则实现会各写各的：

| 关系 | 结论 | 依据 |
| --- | --- | --- |
| `Manage ⊃ Edit ⊃ Comment ⊃ View` | 高权限包含低权限 | §8.1 里空间 Manage 一行全部为"有" |
| `Edit` 是否包含"创建子页" | **包含** | FR-13 R1 明确写"Edit（编辑，含新建子页）" |
| `Comment` 与 `View` | Comment 必须同时有 View | 没看过页面不可能评论；实现上 `Comment` 判定前先隐式判定 `View` |
| `Manage` 与"删除页面" | 删除页面仅空间 Manage | §8.1 明确：删除页面 行里只有空间 Manage 为"有"，编辑者无 |

代码里用一个显式的蕴含表，而不是散落在各处的 `if (action >= Action.Edit)` 比较：

```csharp
private static readonly Dictionary<PermissionAction, PermissionAction[]> _implies = new()
{
    [PermissionAction.Manage]  = [Edit, Comment, View],
    [PermissionAction.Edit]    = [Comment, View],
    [PermissionAction.Comment] = [View],
    [PermissionAction.View]    = []
};
```

#### 3.3.4 两个"防呆"校验（AC-13-6 / AC-13-7）

这两条不是简单的权限判定，而是**权限变更操作本身的前置检查**：

- **AC-13-6 不能移除自己最后的 Manage**：在 `GrantAsync`/`RevokeAsync` 的事务里，先算出"变更后该空间还有多少个主体持有 Manage（含通过组间接持有的）"，若为 0 则抛 `LastManagerRemovalException`。
- **AC-13-7 不能把自己锁在门外**：页面限制保存前，用**变更后的**权限状态对"当前操作者"跑一次 `ResolveAsync(Edit)`，若结果为拒绝则阻断并返回"你将自己失去编辑权"。

第二条的实现细节：不能直接改库再判定（回滚麻烦），要在内存里构造"拟应用的权限集"再判定。所以 `PermissionResolver` 要支持传入一个"权限覆盖层"（overlay），这是把纯判定逻辑做成可测试单元的价值所在。

#### 3.3.5 权限来源解释（AC-13-5）

权限面板要显示"此项来自空间默认 / 继承自父页面 X / 本页设置"。实现上 `PermissionResolver` 除了返回 Allow/Deny，还要返回**决策链**：

```csharp
public sealed record PermissionDecision(
    bool Allowed,
    PermissionAction Action,
    IReadOnlyList<DecisionStep> Steps);   // 每步：层（Org/Space/Page）、对象、来源、结果、授予主体

public sealed record DecisionStep(
    PermissionLayer Layer, Guid? ScopeId, string? ScopeName,
    string Source,        // "space-default" | "inherited-from-parent" | "page-own" | "platform-admin"
    bool Granted, string? GrantedVia);   // GrantedVia = "user:xxx" | "group:xxx" | "all-members" | "platform-admin"
```

这个返回结构直接喂给前端权限面板。**别在前端再算一遍来源**——前端拿到的权限状态是"最终布尔值"，它无法还原是哪一层给的。这是前后端契约里必须定清的一条（见 §3.3.5）。**v2.2 起 `DecisionStep.Source` 新增枚举值 `platform-admin`**：当第 ⓪ 步短路时，返回单步决策链 `Layer=Organization, Source="platform-admin", Granted=true, GrantedVia="platform-admin"`，前端据此显示"平台管理员权限"而不是"空间授权"。

#### 3.3.6 默认组织／默认空间的权限口径（v2.3 新增）

"改默认"是两个不同作用域的偏好写入，**不是**内容动作，不能借用内容权限：

| 动作 | 端点 | 要求 | 拒绝时 |
| --- | --- | --- | --- |
| 切换**用户**默认组织 | `PATCH /me { defaultOrgKey }` | 本人；且目标组织有一条 `status = 10` 的成员关系 | `403 NOT_A_MEMBER`（不是成员）；`422` + `fieldErrors.defaultOrgKey`（`orgKey` 不存在） |
| 切换**组织**默认空间 | `POST /orgs/{orgKey}/spaces/{spaceKey}/set-default` | **该空间上的 `Manage`**（判定走 §3.3.2 完整链：①成员 → ②空间权限，页面级限制不适用） | `403 RESOURCE_FORBIDDEN`（成员但无 Manage）；`404 RESOURCE_NOT_FOUND`（空间不存在/已删除） |
| 切换**平台**默认组织 | `POST /sys/orgs/{orgKey}/set-default` | **Active 系统管理员**（`platform_admins.status = 10`） | `403 SYSADMIN_REQUIRED`（与 `RESOURCE_FORBIDDEN` 严格区分，§4.6.2） |

三条补充：

1. **组织 Admin 不因"是 Admin"自动获得空间 Manage**（FR-13 R6）：Admin 能管成员与组织设置，但把某个空间设为默认属于"空间管理动作"，仍按空间权限判定。若 Admin 需要一个可管理的默认空间，应由空间 Manage 显式授予（或用建组织时的 `general` 种子空间，创建者天然是 `org-admins` 成员并持有 Manage）。
2. **`Manage` 的隐含关系照常生效**：`Manage ⊃ Edit ⊃ Comment ⊃ View`（§3.3.3），因此"有 Manage"必然"有 View"，不需要额外判定。
3. **不允许"隐式默认"**：`set-default` 必须显式调用；任何"创建空间自动变默认""第一个空间自动变默认"的捷径都会让默认空间的归属不可预期，且与 `ux_space_default` 的唯一性语义冲突（并发创建两个空间时谁赢不确定）。


### 3.4 数据库设计（字段级要点）

只列关键表与关键字段的**设计意图**，完整 DDL 由迁移生成。所有表共用约定：`id uuid`（应用侧生成，便于前端乐观更新与幂等）、`created_at/updated_at timestamptz`、`row_version bigint`（乐观锁，`xmin` 之外显式加一列便于 API 暴露）、软删除用 `deleted_at`。

#### 3.4.1 空间 `spaces`

```sql
id uuid PK
space_key      varchar(64)   -- 组织内唯一，URL 用；创建后不可改
name           varchar(100)
type           smallint      -- 10=Team 20=Personal
description    text
owner_user_id  uuid NULL     -- 负责人可为空（FR-05 R1）
home_page_id   uuid NULL     -- 空间主页，创建空间时一并生成（FR-05 R4）
status         smallint      -- 10=Active 20=Archived 30=Deleted
is_default     boolean NOT NULL DEFAULT false  -- 【v2.3】该组织的默认空间，每库唯一
deleted_at     timestamptz NULL
archived_at    timestamptz NULL
row_version    bigint
```

```sql
-- 【v2.3】默认空间：每组织库内唯一
-- 谓词只写 is_default（不带 deleted_at 条件）：默认空间不允许被删除（409 DEFAULT_SPACE_PROTECTED），
-- 因此不存在"软删除行占着 true"的情况；若未来允许删除默认空间，必须先把标记切走。
CREATE UNIQUE INDEX ux_space_default ON spaces (is_default) WHERE is_default;
```

要点：`home_page_id` 是可空的、且与 `pages.space_id` 形成环（空间指向主页，主页属于空间）。建表时**不要加外键约束到 `pages`**，否则插空间时主页还不存在，必须先插空间再更新——这就变成"一次业务操作两个事务"。做法是先插空间（`home_page_id = null`），再插主页，再 `UPDATE` 回填，全在一个事务里，外键在 `pages.space_id → spaces.id` 单向建立即可。

**默认空间的三条规则（v2.3）**：

1. **唯一性与初始化**：`ux_space_default` 是 `(is_default) WHERE is_default` 的部分唯一索引——每库最多一行 `true`。`scrinalis_everyone` 预置 `space_key='everyone'`「公共知识区」，新组织由 Provisioning 种子创建 `space_key='general'`「通用」（§2.5.4）。**不要求每个组织库都有默认空间**（历史组织可能没有），`GET /me/home` 的 `spaceKey` 允许为 `null`，前端回退组织主页。
2. **切换要显式**：`POST /orgs/{orgKey}/spaces/{spaceKey}/set-default`（需空间 Manage，§3.8.3）。实现上是单事务内"清旧 + 置新"，两行都要 `FOR UPDATE`，顺序不可颠倒（否则中间态撞唯一索引）。被软删除的空间**不可**被设为默认（`404 RESOURCE_NOT_FOUND`）。
3. **默认空间不可直接删除**：`DELETE /orgs/{orgKey}/spaces/{spaceKey}` 在目标 `is_default = true` 时返回 **`409 DEFAULT_SPACE_PROTECTED`**，提示"请先将其他空间设为默认"。**消除该冲突的唯一路径是先把默认标记切到另一个空间**，然后删除。`DEFAULT_SPACE_PROTECTED` 是确定性错误码（B 档第 12 条），不与其他 409 复用——复用会让前端无法给出"去切换默认空间"的准确引导。


#### 3.4.2 页面与页面树 `pages`

```sql
id uuid PK
space_id        uuid NOT NULL FK
parent_id       uuid NULL          -- NULL = 空间顶层（注意 2.8 的唯一索引坑）
title           varchar(255)
status          smallint           -- 10=Draft 20=Published 30=Archived 40=Trashed
path            ltree NULL         -- 物化路径，用于"子树查询"与"祖先链"
depth           smallint
sort_order      numeric(18,6)      -- 拖拽排序用小数间隔，避免整树重排
current_version int NOT NULL DEFAULT 0
created_by      uuid
deleted_at      timestamptz NULL
trash_batch_id  uuid NULL          -- 同一次级联删除共享一个批次号（FR-08 R4 的"影响清单"依据）
```

两个关键设计：

**`path ltree`**：PRD FR-07 R2 说层级不限深度，FR-13 R3 要"自顶向下逐级收窄"，AC-07-5 要"只加载前 3 层"。用 `ltree` 物化路径（如 `1a2b.3c4d.5e6f`）可以：

- 取子树：`WHERE path <@ '1a2b'`（一条 SQL）；
- 取祖先链：按 path 拆段反查，或存 `ancestor_ids uuid[]`；建议**两者都存**——`ltree` 给子树查询，`ancestor_ids` 数组给权限判定（可以一次 `WHERE id = ANY($1)` 拿到全部祖先）。

移动子树时 `path` 与 `ancestor_ids` 要级联更新，这是 `Move` 用例里必须包在一个事务里的原因。AC-07-3（不能拖到自己的后代下）用 `path` 判定极简：`newParent.path <@ movingNode.path` 即拒绝。

**`sort_order numeric`**：拖拽排序如果用一个整数 `sort_order`，插入到中间就要重排后续所有行。用 `numeric` 并取"前后两值的中间值"，单次移动只改一行；当精度耗尽（两次插入在同一位置反复操作）再触发一次稀疏化重排。这是拖拽排序的标准解法。

**`trash_batch_id`**：FR-08 R4 要求删除父页面时展示"将被影响的子页面数量与清单"，确认后整批进回收站、恢复时整批回来（FR-23 R2）。用批次号让"恢复整批"成为一条 `WHERE trash_batch_id = ?` 的更新。

#### 3.4.3 页面版本 `page_versions`

```sql
id uuid PK
page_id          uuid NOT NULL FK
version_number   int NOT NULL            -- 单调递增，库内 (page_id, version_number) 唯一
content_json     jsonb NOT NULL          -- 块模型全量快照
content_hash     bytea NOT NULL          -- 整体内容哈希，用于"内容未变则不建版本"
block_index      jsonb NOT NULL          -- [{id, type, hash}] 块级索引，diff 用
title            varchar(255)            -- 版本时的标题（回滚要恢复标题）
editor_user_id   uuid
editor_name_snap varchar(100)            -- 快照：成员被移除后仍能显示"已离职成员"
change_note      varchar(200) NULL       -- 版本备注（FR-16 R2）
word_count       int
created_at       timestamptz
```

要点：

- **`content_json` 存全量快照，不存增量**。增量存储（每个版本只存 diff）在回滚时需要"从 v1 累加到 vN"，一旦中间某个补丁损坏，之后所有版本都不可读。全量快照的代价是存储，但 FR-16 R5 说 MVP"全量保留所有版本（按保留期与运维容量约束）"，且 §5.2 已把"版本清理策略"列为 S——所以 MVP 接受存储成本，换取回滚的绝对可靠。
- **`editor_name_snap`** 是反范式的一列，故意冗余。AC-03-5 要求移出组织的成员创建的页面"创建者显示为已离职成员"；版本列表也要显示编辑者。若只存 `editor_user_id`，成员被移除后要显示什么？快照名字解决了这个问题，且审计要求（FR-29 R5）也倾向快照。
- **`block_index`** 是 diff 的加速结构。见 §3.5.3。

#### 3.4.3a 草稿 `drafts`（**v2.1 新增**）

```sql
CREATE TABLE drafts (
    id            uuid PRIMARY KEY,
    user_id       uuid NOT NULL,              -- 草稿归属用户；UNIQUE 键第一部分
    page_id       uuid NOT NULL,              -- 目标页面（已有页；未保存的新页不落库）
    space_id      uuid NOT NULL,              -- 冗余：供跨空间草稿聚合一次查完，不 join pages
    base_version  int NOT NULL,               -- 打开编辑器时页面的 current_version，冲突判定基准
    blocks_json   jsonb NOT NULL,             -- 与 content_json 同构的块模型全量快照（§3.5.2）
    conflict      boolean NOT NULL DEFAULT false,  -- 派生：base_version < 页面当前 current_version
    updated_at    timestamptz NOT NULL,
    created_at    timestamptz NOT NULL,
    CONSTRAINT ux_drafts_user_page UNIQUE (user_id, page_id)
);
CREATE INDEX ix_drafts_user_updated ON drafts (user_id, updated_at DESC);
CREATE INDEX ix_drafts_space       ON drafts (space_id);
```

要点：

- **唯一键 `(user_id, page_id)`**：一个用户在一个页面上只有一份草稿，`PUT /pages/{pageId}/draft` 的自动保存就是 `INSERT ... ON CONFLICT (user_id, page_id) DO UPDATE`，与 §3.8.4 的幂等契约一致；`GET /pages/{pageId}/drafts` 返回单条数组或 null。
- **草稿仅本人可见**：所有读写路径强制带 `user_id = currentUserId`——包括 `GET /pages/{pageId}/drafts`、`GET /orgs/{orgKey}/drafts`、`GET /orgs/{orgKey}/drafts/conflicts`。即使有页面 Manage 权也不能读他人草稿（草稿可能含未发布的敏感内容），组织 Admin 同样不例外（对齐 FR-13 R6）。
- **冲突由 `base_version` 落后判定，不是内容比对**：编辑器打开时记下 `base_version`；发布时后端校验它是否等于页面当前 `current_version`，不等则 `409 PAGE_VERSION_CONFLICT`（§4.6.5）。`conflict` 是派生列：草稿写入时刷新一次，页面发布时把该页所有草稿的 `conflict` 批量置 `true`（低频后台动作），供「我的草稿」页标红（§3.8.2a）。
- `space_id` 是冗余列，随页面移动（§3.8.4 `POST /pages/{pageId}/move`）同步更新；作用是让跨空间草稿聚合一条 `WHERE user_id = @me` 就够，不必 join `pages`。
- 草稿不生成版本、不进搜索索引、不触发通知。`DELETE /pages/{pageId}/draft` 物理删除 `drafts` 行，同时在 `trash_entries` 留一条 `object_type = 'draft'` 的回收站条目（§3.8.2a 的组织回收站按 `objectType` 可筛）。

#### 3.4.4 评论 `comments`

```sql
id uuid PK
page_id          uuid NOT NULL
parent_comment_id uuid NULL              -- 两层扁平：仅允许一级回复（FR-14 R1）
body_json        jsonb NOT NULL          -- 评论正文，同块模型的行内子集
anchor_type      smallint                -- 10=PageLevel 20=Inline 30=Block
anchor_data      jsonb NULL              -- 行内：{blockId, startOffset, endOffset, quotedText}
                                          -- 块级：{blockId}
status           smallint                -- 10=Open 20=Resolved 30=Orphaned(失效锚点)
resolved_by      uuid NULL
resolved_at      timestamptz NULL
author_user_id   uuid
author_name_snap varchar(100)
deleted_at       timestamptz NULL
```

`anchor_data` 里同时存 `startOffset/endOffset` 与 `quotedText`：文本编辑后偏移会漂移，用 `quotedText` 在新内容里做一次重新定位（FR-14 R5 要求"锚点按新内容重新定位，定位失败转失效"）。这是"位置 + 内容指纹"双保险，只存偏移在编辑后必然失效。

#### 3.4.5 权限表 `permissions`

```sql
id uuid PK
scope_type       smallint     -- 10=Org 20=Space 30=Page
scope_id         uuid         -- 对应 spaces.id / pages.id / NULL(org)
subject_type     smallint     -- 10=User 20=Group 30=AllMembers
subject_id       uuid NULL    -- AllMembers 时为 NULL
actions          int          -- 位掩码：View=1 Edit=2 Comment=4 Manage=8
restriction_kind smallint     -- NULL=普通授权；10=ViewRestriction 20=EditRestriction（页面限制）
granted_by       uuid
granted_at       timestamptz
```

**为什么用位掩码 `actions` 而不是一行一个动作**：一个主体对一个对象通常同时有多个动作（编辑者 = View+Edit+Comment），位掩码让"取该主体在该对象的全部权限"变成一次读取 + 位运算，且唯一索引可以落在 `(scope_type, scope_id, subject_type, subject_id, restriction_kind)` 上（同一主体同一对象只有一行）。若一行一个动作，读权限要聚合，且"更新一个动作"要 upsert 多个行。

位掩码的代价是**不可直接按动作查**（`WHERE actions & 8 > 0` 无法走索引）。但实际上权限查询总是"按对象+主体查"，不按动作查，所以这个代价不成立。

**`restriction_kind` 区分普通授权与页面限制**：FR-13 R3 的"页面限制"是收窄语义，与"页面级授权"不是一回事。AC-13-4 测的正是"空间没给 View，页面给了 View 也无效"——说明页面级授权**不能突破空间级**，只是叠加。把它们放在同一张表用 `restriction_kind` 区分，判定逻辑清晰：普通授权参与"是否有权"，限制参与"是否被收窄"。

#### 3.4.6 附件 `attachments`

```sql
id uuid PK
page_id           uuid NOT NULL
file_name         varchar(255)      -- 规范化后的显示名
storage_key       varchar(512)      -- <org_key>/<space_id>/<page_id>/<id>
content_type      varchar(100)
size_bytes        bigint
checksum_sha256   bytea
version_number    int               -- 同名重传 → +1（FR-20 R5）
replaced_by_id    uuid NULL         -- 版本链
upload_status     smallint          -- 10=Initiated 20=Uploading 30=Completed 40=Quarantined
uploaded_by       uuid
```

**`storage_key` 不含原始文件名**，且必须以 `org_key` 开头。原因：原始文件名可能含 `../`、`\0`、超长 Unicode，直接拼路径就是路径穿越（NFR-S6）。文件名只作为显示字段存库，物理路径用 ID 构成。

#### 3.4.7 其他表要点（简）

| 表 | 关键字段与要点 |
| --- | --- |
| `groups` | `name` 库内唯一；`is_system` 标记 `org-admins`/`all-members`（不可删、成员表不可改，FR-04 R4） |
| `group_members` | `(group_id, user_id)` 唯一；成员变动要写 `notifications` 之外还要**清权限缓存**（FR-04 R3 即时生效） |
| `notifications` | `recipient_user_id`、`type`、`payload jsonb`、`read_at`、`aggregate_key`（10 分钟聚合用，FR-21 R4） |
| `watches` | `(user_id, scope_type, scope_id, include_children)`；关注粒度三档（FR-21 R2） |
| `labels` / `page_labels` | 标签库内归一（FR-18 R2）；`page_labels` 上加 `(page_id, label_id)` 唯一 |
| `templates` | `level`（System/Org/Space）+ `space_id` 可空；系统模板 `is_system` 保护 |
| `trash_entries` | `object_type`、`object_id`、`trash_batch_id`、`purge_after`；清理任务按 `purge_after` 扫描 |
| `audit_logs` | 只追加；`actor_user_id`、`action`、`object_ref`（不存正文，FR-29 R5）、`result`、`ip`、`created_at`；按月分区。**组织内业务审计只在本表，不复制到平台库**（§2.2a.2） |
| `search_documents` | 见 §3.6 |

---


### 3.5 富文本存储格式与版本 diff

#### 3.5.1 选型：结构化 JSON 块模型（不是 HTML，也不是 Markdown）

PRD FR-09 R1/R2 定义了完整的块与行内标记清单（14 类块、10 种行内标记）。三个候选的真实差异：

| 方案 | 版本 diff 能力 | 评论锚点稳定性 | 渲染/XSS 控制 | 结论 |
| --- | --- | --- | --- | --- |
| HTML | 文本级 diff，改一个单词会因标签重排产生大片噪音 | 用文本偏移，编辑后漂移 | 白名单清洗，但 `<span>` 嵌套任意 | 不选 |
| Markdown | diff 可读性好 | 偏移漂移 | 需解析器 + 白名单 | 不选（无法表达表格合并、面板块） |
| **结构化 JSON（块模型）** | **按块比对，能识别块移动** | **锚定到 blockId 内部的文本范围** | **渲染时只认白名单块类型，未知块降级为纯文本** | **选** |

决定性理由是 AC-10-5 和 AC-09-6 这两条验收：

- AC-10-5 要求 Include 一个"读者无权的源页面"时，**响应体里不能出现源页面标题或正文文本**。如果正文是 HTML 字符串，服务端必须在渲染前把它切成 token 再剔除——这是不可靠的（正则清洗永远有漏）。如果是结构化块，Include 是一个 `{type:"include", pageId:"..."}` 节点，服务端在**序列化响应时按权限决定是否内联内容**，不内联时只返回节点占位，物理上不可能泄漏。
- AC-09-6 要求"未知块类型以纯文本只读展示，不崩溃"。结构化模型里未知 `type` 是一个数据分支；HTML 里未知标签会被浏览器尽力渲染，可能出奇怪结果。

#### 3.5.2 块模型 schema（这是前后端的核心契约）

```json
{
  "version": 1,
  "blocks": [
    { "id": "b1", "type": "heading", "level": 2, "text": "背景" },
    { "id": "b2", "type": "paragraph", "content": [
        {"type":"text","text":"这是一段"},
        {"type":"text","text":"加粗","marks":["bold"]},
        {"type":"text","text":"说明，见"},
        {"type":"link","href":"https://x","text":"文档"},
        {"type":"mention","userId":"u-1","text":"@张三"}
    ]},
    { "id": "b3", "type": "table", "rows": [[...cells...]] },
    { "id": "b4", "type": "image", "attachmentId": "a-1", "alt": "架构图" },
    { "id": "b5", "type": "include", "pageId": "p-9", "blockRange": {"from":"b1","to":"b4"} },
    { "id": "b6", "type": "code", "language": "csharp", "code": "..." }
  ]
}
```

四条硬约定：

1. **`id` 由客户端生成，统一用 UUID v7**（不依赖服务端分配）。这样离线编辑、自动保存、块级评论锚点在客户端插入时就有稳定 ID，不需要等一次往返。服务端只校验唯一性与格式。
   **为什么是 v7 而不是 v4**（复核报告 P2-2 指 02 与 03 一处 v7 一处 v4）：v7 是**时间有序**的 UUID，按 `id` 排序等价于按创建时间排序，块的索引局部性更好，块序列可按 ID 追溯时间；v4 全随机，排序键与时间无关。**前端注意**：浏览器原生 `crypto.randomUUID()` 生成的是 **v4**，不能用；v7 需用 `uuid` 包的 `v7()`。这条要在 03 号文档统一改过来。
2. **`type` 是封闭枚举**，服务端有一个 `BlockTypeRegistry` 把 type 映射到"是否允许、需要什么字段"。未注册的 type 在**保存时拒绝**（避免存进垃圾），在**读取时降级**（历史数据兼容，AC-09-6）。
3. **文本一律存纯文本 + marks 数组，不存 HTML 片段**。这是 XSS 的根治手段：渲染时由前端按 marks 生成 DOM，服务端不产生任何 HTML。
4. **`include` 是一个引用节点，不是内联副本**。AC-10-2 要求"源页面更新后，含它的页面显示最新内容"，只有引用才能做到。

**反向声明（v2.0 新增，P1-5 的后端侧责任）：** 本文的 `blocks[]` 是**唯一持久化格式**。TipTap 的 `doc` JSON（ProseMirror 树）只在**前端内存中存在**，进出边界必须经转换函数 `blocksToDoc` / `docToBlocks`。

- `PUT /pages/{pageId}/draft`、`POST /pages/{pageId}/publish` 只接受 `{ version, blocks: [...] }`，**不接受 TipTap `doc` JSON，也不接受 HTML 字符串**；收到不合规的 body 返回 `422 BLOCK_MODEL_INVALID`（带 `details.path` 指向违规块）。
- 前端**禁止**用 `editor.getHTML()` 提交，也**禁止**把 TipTap JSON 直接提交。
- 转换层的规格（双向映射表、marks 映射、空块补齐、未知类型降级）由 03 号文档承担（03 需新增一节，本文在 §4.10.6 给出了组件契约与禁令作锚点），本文只定"边界在哪"与"什么格式合规"。

**`status` 块是块级还是行内**：03 号文档把状态徽标标注为"inline 型，非块"，而本条硬约定 2 的 `BlockTypeRegistry` 按块校验。**v2.0 定稿：`status` 是块级**（`type: "status"`，带 `text` / `color` 属性），理由是按块才能参与 `block_index` 哈希与 diff，行内节点做不到块级 diff。03 需改为块级 `StatusBlockExt`。

#### 3.5.3 版本 diff：块级哈希 + 序列比对

PRD AC-16-2 要求"按块展示新增/删除/修改，未修改的大段折叠为'…（未修改 N 段）'，N 与实际未变段数一致"。实现分两步：

**第一步：存版本时算块级索引**

```csharp
// 发布时（PublishPageCommand）
var blocks = doc.Blocks;
var index = blocks.Select((b, i) => new BlockIndexEntry(
    Id:    b.Id,
    Type:  b.Type,
    Hash:  Sha256(CanonicalJson(b)),      // 规范化后再哈希，避免字段顺序影响
    Order: i
)).ToArray();

version.BlockIndex = JsonSerializer.SerializeToNode(index);
version.ContentHash = Sha256(CanonicalJson(doc));
```

**规范化 JSON** 是这一步的前提：同一份内容因为序列化时属性顺序不同会产生不同哈希，导致 diff 假阳性。要么在存储前统一 `JsonSerializerOptions`（字典键排序、忽略 null），要么用稳定的 canonical 形式。这是"看起来小事、上线后天天出假 diff"的坑。

**第二步：读取时算 diff（不落库）**

```csharp
public BlockDiffResult Diff(PageVersion left, PageVersion right)
{
    var l = left.BlockIndex;   // [{id,type,hash,order}]
    var r = right.BlockIndex;

    // 1. 哈希相同 → 未修改；按 order 对齐，连续未修改段合并成"未修改 N 段"
    // 2. 哈希不同但 id 相同 → 修改（modified）
    // 3. id 只在左 → 删除（removed）
    // 4. id 只在右 → 新增（added）
    // 5. 剩余（id 都变但内容相同）→ 视为"块被重新创建"，按移动/重建标记

    // 关键：不逐字符比对文本，只比块级哈希；
    // 只有"修改"的块才需要下钻到块内文本 diff（给前端展示高亮）
}
```

为什么不落库存 diff？因为 diff 是**读操作**，且"哪两个版本比"是用户任意选的（AC-16-2 是 v1 vs v3）。预先计算所有两两组合是 O(n²) 存储。读取时算，成本是两次 `block_index` 读取 + 内存比对，对 200 块级别的页面是毫秒级。

**"未修改 N 段"的 N 怎么算才准**（AC-16-2 明确要求 N 与实际一致）：N 必须是**连续未修改块的个数**，而不是"总块数减变更块数"。如果变更块分散在中间，会产生多段"未修改 N 段"。实现上按 `order` 顺序扫描，遇到哈希相同的连续区间就累计，遇到变更就结算一段。验收测试会用"改了中间 1 块"的页面来测 N 是否等于前后的分段数——单段还是两段，这个细节测试会抓。

#### 3.5.4 回滚

PRD AC-16-3：回滚 v1 生成 v4（内容等于 v1），v2/v3 保留。实现极简：

```csharp
// 回滚 = 把目标版本的内容作为新版本内容发布
var target = await GetVersionAsync(pageId, versionNumber);
var newVersion = CreateVersion(
    content: target.ContentJson,     // 全量快照直接用
    title:   target.Title,
    note:    $"回滚自 v{versionNumber} / {reason}");   // FR-16 R4 要求填回滚备注
```

因为存了全量快照，回滚不需要"反向应用 diff"，也就不会出现"回滚失败因为中间版本缺失"。

### 3.6 全文搜索：MVP 用 PostgreSQL 全文索引

#### 3.6.1 结论与理由

**用 `tsvector` + GIN 索引 + 中文分词扩展，不引入 Elasticsearch。** 三个理由，按重要性排：

1. **分库已经把搜索最难的三个问题解决了**。PRD FR-15 R5 要求"权限过滤在检索阶段完成"，FR-28 R4 要求"检索永远限定单组织"。分库天然满足：搜索 SQL 只连当前组织库，物理上不可能跨组织；索引就在内容表旁边，不存在"内容更新了但索引没更新"的双写漂移（这是 Elasticsearch 方案最大的运维负担）。
2. **FR-15 R7 的"≤60 秒"很好兑现**。用同库触发器或应用层同步更新 `tsvector` 列，延迟是毫秒级，远好于 60 秒。反过来，如果引入 ES，要保证"删除后 60 秒内从索引移除"，这需要处理删除事件、重建文档、处理重试——复杂度和收益不成比例。
3. **规模匹配**。NFR-P7 是单组织 ≤20 万页、搜索 P95 ≤1 s。Postgres GIN 在 20 万文档级别完全够用（这个量级下 `ts_rank` 排序是毫秒到几十毫秒）。Elasticsearch 的价值在千万级文档、复杂聚合、跨字段相关性调优——这些都不在 MVP 范围。

**什么时候该换到 Elasticsearch（这是设计里预留的切换点，不是"以后再说"）**：单组织文档数超过 50 万且 GIN 索引写入放大影响发布延迟，或者出现"跨字段相关性调优 + 同义词库 + 多语言"需求。切换点的设计见 §3.6.5。

#### 3.6.2 中文分词是这条路线的唯一硬门槛

Postgres 内置的 `to_tsvector('simple'|'english')` **不做中文分词**，它会把整段中文当一个 token（因为中文没有空格）。所以必须装分词扩展：

| 扩展 | 说明 | 选用建议 |
| --- | --- | --- |
| **`pg_jieba` / `jiebacfg`** | 基于 cppjieba，提供 `jiebacfg`（Mix 词典+HMM）等配置，对未登录词（人名、新词）识别更好 | **本文权威（v2.1 定稿）**：DDL 的 `search_vector` 直接写死 `to_tsvector('jiebacfg', ...)`，全文只用这一个配置 |
| `zhparser` | 基于 SCWS 的中文分词，发行版支持更广 | 兼容备选：仅当实例确实装不了 `pg_jieba` 时使用，需把 DDL 与查询里的配置名整体替换 |

**为什么以 `jiebacfg` 为权威**：DDL 的 `GENERATED ALWAYS AS ... STORED` 已经把配置名固化进建表语句，若说明段再写"zhparser 首选"，实现者会按说明改 DDL，两套配置名漂移后索引与查询对不上，搜索结果直接为空。**DDL 用到的就是权威口径，本文不再并列两个首选。**

两条共同的坑：

1. **`shared_preload_libraries` 必须包含该扩展并重启实例**——`pg_jieba` 是预加载插件，漏了这步 `CREATE EXTENSION` 会成功但查询报配置不存在。
2. **`to_tsquery` 对非法输入会直接报错**（用户输入 `日志|&堆积` 就炸），必须用 `plainto_tsquery` 或 `websearch_to_tsquery` 构造查询。用户输入永远不可信（NFR-S5）。

如果目标环境确实装不了分词扩展，**兜底方案**是：`pg_trgm` + `GIN (text gin_trgm_ops)` 做模糊匹配。`pg_trgm` 对中文按三元组分词（"数据库" → "数据"+"据库"），可用但召回质量明显差于真分词。本文把它作为"扩展不可用时的降级"，并**在 DDL 里同时建好两种索引**（§3.6.3 的 `ix_search_title_trgm` / `ix_search_body_trgm`），运行时按配置选 `search_vector @@ @q` 或 `ILIKE` 路径。**v2.1 已把兜底索引补进 DDL**——此前只写在说明里，按 DDL 建表的环境在降级路径上会全表扫描。

#### 3.6.3 `search_documents` 表与索引

```sql
CREATE TABLE search_documents (
    id            uuid PRIMARY KEY,
    doc_type      smallint NOT NULL,     -- 10=Page 20=Attachment 30=Comment
    object_id     uuid NOT NULL,
    space_id      uuid NOT NULL,
    page_id       uuid NULL,
    title         varchar(255),
    body          text,
    -- 标题权重 A、正文权重 B（FR-15 R2：标题命中 > 正文命中）
    search_vector tsvector GENERATED ALWAYS AS (
        setweight(to_tsvector('jiebacfg', coalesce(title,'')), 'A') ||
        setweight(to_tsvector('jiebacfg', coalesce(body,'')),  'B')
    ) STORED,
    author_user_id uuid,
    updated_at    timestamptz,
    visibility    smallint NOT NULL,      -- 冗余：是否可用于检索（归档/回收站标记）

    -- 【v2.0 新增，v2.1 改名，P0-2】页面级收窄条件展开；NULL = 该页无页面限制
    -- 元素编码 kind+id：user:<uuid> | group:<uuid> | all-members（对齐 PRD FR-13 R3）
    restricted_subjects text[] NULL,
    -- 【v2.0 新增，P0-2】标签归一后的 label_key 数组，供 /search 的 labels[] 在 SQL 内过滤
    labels              text[] NULL
);

CREATE INDEX ix_search_vector ON search_documents USING GIN (search_vector);
CREATE INDEX ix_search_space  ON search_documents (space_id, doc_type);
CREATE INDEX ix_search_page   ON search_documents (page_id);
-- 【v2.0 新增】两列各自建 GIN，供数组包含/重叠判断
CREATE INDEX ix_search_restricted ON search_documents USING GIN (restricted_subjects);
CREATE INDEX ix_search_labels     ON search_documents USING GIN (labels);
-- 【v2.0 新增】keyset 分页的排序键复合索引（score 为运行时计算，故按 updated_at/id 提供局部性）
CREATE INDEX ix_search_order ON search_documents (updated_at DESC, id DESC);
-- 【v2.1 新增】pg_trgm 兜底索引：分词扩展不可用时的降级路径，平时不参与主查询
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX ix_search_title_trgm ON search_documents USING GIN (title gin_trgm_ops);
CREATE INDEX ix_search_body_trgm  ON search_documents USING GIN (body gin_trgm_ops);
```

**`GENERATED ALWAYS AS ... STORED`** 是关键：让 `tsvector` 由数据库自动维护，插入/更新时自动重算，应用层不需要写"更新内容时同步更新索引"的逻辑，也就不存在漏更新。这是"用同库方案"的最大红利。

**`setweight A/B`** 直接把 FR-15 R2 的"标题权重 > 正文"变成索引结构，排序时用 `ts_rank_cd` 会自然体现。

#### 3.6.3a 两列新增列的语义与维护责任（P0-2 的落地约束）

v1.0 的 DDL 缺页面收窄列与 `labels` 两列，但 §3.6.4 的说明段、§5.4 ⑩、§7.6 顺序约束、§六 风险表四处都依赖它——**同一份文档里说明段与建表段不一致，按 DDL 建表会直接导致跨权限内容泄漏**（复核报告 P0-2）。v2.0 补齐，**v2.1 把收窄列从"只能表达组"的 `restricted_group_ids uuid[]` 改名为 `restricted_subjects text[]`，以对齐 PRD FR-13 R3「限制主体可以是用户、组或全体成员」**：

| 列 | 写入方 | 写入时机 | 取值语义 |
| --- | --- | --- | --- |
| `restricted_subjects` | 权限模块 | 页面限制（`restriction_kind`）创建/变更/删除时；页面发布时重算一次 | 元素编码 **`kind:id`**：`user:<uuid>`（指定用户）、`group:<uuid>`（指定组）、`all-members`（全体成员）。`NULL` = **无页面限制**（所有空间可见成员可见）；`{}`（空数组）= **无人可见**（继承来的极端收窄）；`{group:g1,user:u2}` = 仅这些主体可见；`{all-members}` = 全体成员可见 |
| `labels` | 标签模块 | 标签挂载/解绑/重命名/合并时 | `NULL` = 无标签；`{k1,k2}` = 归一后的 `label_key` 数组（不含 `label_id`，避免重命名后索引失效） |

**编码规则（v2.1 定稿）**：`kind` 小写固定三值 `user` / `group` / `all-members`，分隔符 `:`；`all-members` 不带 id，写成完整字符串 `all-members`。权限表的 `subject_type` 仍用 smallint（10/20/30），**写入搜索索引时按 §3.8.0a 的映射表转成上述字符串键**——这样搜索侧不依赖枚举顺序，也能表达"指定用户可见"这种原来无法表达的限制。

**`NULL` 与 `{}` 必须严格区分——这是本表的空数组陷阱**，与 §2.8「组织内唯一约束的 NULL 陷阱」同源：若把"无限制"也写成空数组，`&&` 判断会把所有受限页面误判为"无人可见"，搜索结果全空；反之若把空数组写成 `NULL`，则"继承极端收窄"的页面会漏出去。实现上约定：**写入路径只允许两种值——`NULL` 或非空数组；`{}` 只由"收窄到零可见主体"这一种合法业务情形产生，且必须来自页面向下继承的交集计算结果，不允许作为默认值出现。**

**维护成本落在低频路径上**：权限变更、标签变更都是低频操作；检索侧只做一次数组判断。权限变更触发批量刷新受影响页面的索引行（后台任务，按 `page_id` 范围分批，幂等可重入）。**这条约束写进 §7.6 的顺序依赖**：页面级权限必须先于全文检索交付，否则本列无从维护。

**索引修复任务也要校验这两列**：除了比对 `pages.status=Published` 与 `visibility`（§3.6.5），还要比对"页面实际限制主体集"与 `restricted_subjects`、"页面实际标签集"与 `labels`，不一致则重建该行。这是 §5.4 ⑧「缓存/派生数据必须有主动失效」在搜索索引上的具体落法。

#### 3.6.4 检索 SQL（含权限过滤，v2.0 改为游标分页）

FR-15 R5 要求"权限过滤在检索阶段完成，不得先返回再裁剪"。实现是把权限条件放进 `WHERE`。**v2.0 的改动**：① 补页面级限制与标签过滤（与 §3.6.3 DDL 的 `restricted_subjects` / `labels` 一一对应）；② `LIMIT/OFFSET` 改 keyset 游标（v1.0 此处违反本文 §4.7 自家规则，复核报告 P2-1）。**v2.1 的改动**：收窄列支持用户/组/全员三类主体，过滤参数从 `@myGroupIds uuid[]` 改为 `@mySubjectIds text[]`（元素 `user:<id>` / `group:<id>` / `all-members`）。

```sql
-- 参数：
--   @q tsquery, @userId, @mySubjectIds text[], @spaceFilter uuid[], @labelFilter text[],
--   @authorUserId uuid, @from, @to, @size int,
--   @lastScore float, @lastUpdatedAt timestamptz, @lastId uuid   -- 首页传 NULL
WITH visible AS (
    -- 候选集：当前用户在哪些空间有 View
    SELECT s.id FROM spaces s
    WHERE s.status = 10
      AND EXISTS (SELECT 1 FROM permissions p
                  WHERE p.scope_type = 20 AND p.scope_id = s.id
                    AND (p.actions & 1) <> 0               -- View
                    AND ((p.subject_type = 30)              -- all-members
                         OR (p.subject_type = 10 AND p.subject_id = @userId)
                         OR (p.subject_type = 20 AND p.subject_id IN (
                              SELECT gm.group_id FROM group_members gm WHERE gm.user_id = @userId))))
)
SELECT d.id, d.object_id, d.title,
       ts_headline('jiebacfg', d.body, @q,
                   'StartSel=<mark>, StopSel=</mark>, MaxWords=40, MinWords=20') AS snippet,
       ts_rank_cd(d.search_vector, @q) AS score,
       d.updated_at
FROM search_documents d
JOIN visible v ON v.id = d.space_id
WHERE d.search_vector @@ @q
  AND d.visibility = 1
  AND d.doc_type = 10
  AND (@spaceFilter IS NULL OR d.space_id = ANY(@spaceFilter))
  AND (@from IS NULL OR d.updated_at >= @from)
  AND (@to   IS NULL OR d.updated_at <= @to)
  -- 【v2.0 新增】`author` 过滤（§3.8.6 的 `author` 参数落到 DDL 的 author_user_id 列）
  AND (@authorUserId IS NULL OR d.author_user_id = @authorUserId)
  -- 【v2.0 新增 / v2.1 扩展，对应 DDL 的 restricted_subjects】页面级主体收窄：
  --   NULL = 无页面限制 → 通过；非 NULL = 用户主体集与限制集有交集才通过
  AND (d.restricted_subjects IS NULL
       OR d.restricted_subjects && @mySubjectIds)
  -- 【v2.0 新增，对应 DDL 的 labels】标签过滤在 SQL 内完成，不回表事后过滤：
  --   text[] 重叠判断；@labelFilter 为 NULL 表示不按标签筛
  AND (@labelFilter IS NULL OR d.labels && @labelFilter)
  -- 【v2.0 改，P2-1】keyset 游标：用 (score, updated_at, id) 三元组的严格小于判断
  AND (@lastId IS NULL
       OR (ts_rank_cd(d.search_vector, @q) < @lastScore)
       OR (ts_rank_cd(d.search_vector, @q) = @lastScore AND d.updated_at < @lastUpdatedAt)
       OR (ts_rank_cd(d.search_vector, @q) = @lastScore AND d.updated_at = @lastUpdatedAt AND d.id < @lastId))
ORDER BY score DESC, d.updated_at DESC, d.id DESC
LIMIT @size + 1;            -- 多取一条：返回 @size 条，若多出第 @size+1 条则 hasMore=true
```

**`restricted_subjects && @mySubjectIds` 这一条**（这是 P0-2 的核心修复点，v2.1 扩展为主体）：`@mySubjectIds` 是**当前用户在本组织内的主体键集合**——`user:<自己>` + 所属全部组的 `group:<id>`（由 `group_members` 按 `user_id` 查，走 `ix_group_members_user`）+ 固定键 `all-members`。**由权限模块在中间件里一次性取好并编码成 `text[]`，不要在 SQL 里再嵌套子查询**——那会让每个候选行都跑一次 `EXISTS`。语义上：

- `restricted_subjects IS NULL` → 该页无页面限制，空间可见即可见（放行）；
- `restricted_subjects = {}` → 无人可见（由于 `{} && @mySubjectIds` 恒为 false，自然过滤掉，**这正是空数组语义必须区分的原因**）；
- `restricted_subjects && @mySubjectIds` → 用户是限制集中任一主体（本人、所属组或全体成员），放行。

**比对的是完整字符串键，不是数字 ID**：`group:0193...` 与 `user:0193...` 即使 UUID 相同也不会误命中，这正是改用 `text[]` encoding 而非两个 `uuid[]` 的原因。

**为什么标签过滤必须在 SQL 内做**：`/search` 接受 `labels[]` 参数（§3.8.6），若 `labels` 列不存在（v1.0 的 DDL 就是这样），标签过滤只能"先查回所有命中再应用层筛"——这直接破坏"权限过滤在检索阶段完成"的同一条原则（§5.4 ⑤ 点名这是最容易漏的地方），且标签过滤与权限过滤必须共用同一个 `WHERE` 才能保证 `totalCount` 正确。

**关于 `ts_headline`**：它直接生成高亮片段，`MaxWords/MinWords` 控制片段长度，正好对齐 AC-15-1 的"前后各约 40 字"。**但它是本文唯一的"服务端产出标记"点**：`StartSel/StopSel` 之外的标签必须由 `ts_headline` 自身转义，且前端必须用专用组件插入（见 §5.3 与 §4.10.6 的 `HighlightedSnippet` 契约），不得 `innerHTML` 直塞。

**页面级限制（收窄）怎么处理**：v1.0 的说明段已经提出了页面收窄冗余列，但 DDL 没写——v2.0 已补齐（§3.6.3），v2.1 改名为 `restricted_subjects` 并支持三类主体，此处直接使用。维护成本落在"权限变更"这个低频操作上，检索侧只做一次数组重叠判断。代价是权限变更时要批量刷新受影响页面的索引行（后台任务，见 §3.6.3a）。

**计数与总数（`totalCount`）**：AC-15-2 要求"结果计数中也不包含无权限页面"。所以 `COUNT(*)` 必须**复用与列表完全相同的 `WHERE`**（含上述四条新增条件），不能用一个简化查询算总数：

```sql
SELECT COUNT(*) FROM search_documents d
JOIN visible v ON v.id = d.space_id
WHERE d.search_vector @@ @q
  AND d.visibility = 1 AND d.doc_type = 10
  AND (@spaceFilter IS NULL OR d.space_id = ANY(@spaceFilter))
  AND (@from IS NULL OR d.updated_at >= @from)
  AND (@to   IS NULL OR d.updated_at <= @to)
  AND (@authorUserId IS NULL OR d.author_user_id = @authorUserId)                 -- 同一条件，不可省
  AND (d.restricted_subjects IS NULL OR d.restricted_subjects && @mySubjectIds)   -- 同一条件，不可省
  AND (@labelFilter IS NULL OR d.labels && @labelFilter);                        -- 同一条件，不可省
```

**只在 `?withTotal=true` 时执行这条 `COUNT`**（分页口径见 §4.10.3）。两次查询必须抽成同一个 SQL 片段常量（`SearchWhereClause` + `VisibleCte`），避免两处条件漂移——这是 §5.4 ⑤ 的落地方式。

**排序的"更新时间衰减"（FR-15 R2）**：`ORDER BY score DESC, updated_at DESC, id DESC` 是"相关度优先，同分再按时间，最后按 id 保证全序"。`id` 作为第三排序键不是装饰：**没有它，同分同时间的两行顺序不稳定，keyset 游标会漏项或重项**——这是 keyset 分页的必要条件。若要做真正的衰减（`score * decay(updated_at)`），用表达式排序，且该表达式必须同时出现在 `ORDER BY`、游标比较与 `ix_search_order` 的可用范围里，否则索引失效。

#### 3.6.5 索引同步与 Elasticsearch 切换点

**同步策略（MVP）**：`search_documents` 由应用层在"页面发布"这个动作里 upsert。为什么不全靠数据库触发器？因为搜索文档的内容来自块模型 JSON，需要应用层把它 flatten 成纯文本（触发器里做这件事要用 PL/pgSQL 解析 JSON，难写难维护）。所以：发布事务内 upsert 搜索行，与版本写入同一事务——保证"发布成功即可搜"。

**异步补偿**：AC-15-4 要求发布后 60 秒可搜、删除后 60 秒不可搜。事务内同步已满足"发布即可搜"；删除走软删除 + `visibility=0`，也是同事务。所以 60 秒要求有大量余量。但仍需要一个**索引修复任务**：定期比对 `pages.status=Published` 与 `search_documents.visibility`，修掉任何漂移（比如历史数据迁移后）。

**切换到 Elasticsearch 的抽象**：在 Application 层定义

```csharp
public interface ISearchService
{
    Task<SearchResult> SearchAsync(SearchQuery q, CancellationToken ct);
    Task IndexAsync(SearchDocument doc, CancellationToken ct);
    Task RemoveAsync(string docType, Guid objectId, CancellationToken ct);
}
```

MVP 实现 `PostgresSearchService`；换 ES 时实现 `ElasticsearchSearchService`，并在组织建库时不再建 `search_documents`（迁移脚本按功能开关跳过）。**关键约束**：ES 索引名必须以组织为维度（`org_<key>_pages`），这样"跨组织检索"仍然物理上不可能（FR-28 R4）。这条约束要在接口文档里写明，否则换实现的人很容易做成单一大索引 + 组织字段过滤——那就把分库的安全红利丢了。

### 3.7 附件存储

#### 3.7.1 抽象

```csharp
public interface IFileStore
{
    Task<FileWriteResult> WriteAsync(string storageKey, Stream content, string contentType, CancellationToken ct);
    Task<Stream> OpenReadAsync(string storageKey, CancellationToken ct);
    Task DeleteAsync(string storageKey, CancellationToken ct);
    Task<bool> ExistsAsync(string storageKey, CancellationToken ct);
    Task<Uri?> GetPresignedUrlAsync(string storageKey, TimeSpan ttl, CancellationToken ct); // 仅 S3 实现返回值
}
```

**`GetPresignedUrlAsync` 在本地盘实现里返回 `null`**，调用方必须处理 `null` 并回落到"经 API 流式转发"。这是刻意的设计：不写死"一定有直链"，这样切到 S3 时才有真正的能力提升，而不是"本地盘假装有直链"。

#### 3.7.2 本地磁盘（MVP）

```
{IStorageRoot}/{org_key}/{space_id}/{page_id}/{attachment_id}.bin
```

- 路径**全部由服务端生成的 ID 构成**，不含用户输入的任何片段（防路径穿越，NFR-S6）。原始文件名只存库、只用于 `Content-Disposition`。
- `Content-Disposition` 的文件名要做 RFC 5987 编码（`filename*=UTF-8''...`），否则中文文件名在部分浏览器下载后变乱码。
- 目录按 `org_key` 分区，好处是：备份/迁移可以按组织打包；删除组织时可以 `rm -rf` 整个前缀。

**本地盘的部署约束**（必须写进部署文档）：本地盘意味着 API 实例**不能横向扩多副本**（多副本之间看不到彼此的文件）。所以 MVP 若要用本地盘，只能是"单副本 + 持久卷"。一旦需要 2 副本，就必须先切 S3。这个约束在 §1.2 的最小部署单元里已经标了。

#### 3.7.3 分片上传（FR-20 R3 / AC-20-3）

>10 MB 走分片，5 MB/片、并发 3 片（NFR-P5 给了这个参数）。

**单文件上限**：默认 100 MB，配置键 `Attachments:MaxFileSizeBytes`，允许范围 10–500 MB；超过返回 `413 PAYLOAD_TOO_LARGE`（这不是组织级容量拦截——v2.2 已无组织级容量限制，这是单文件物理上限）。Nginx 的 `client_max_body_size` 必须 ≥ 该值 + 10 MB（分片包体余量，§1.2）。

```
POST /api/v1/attachments/init
  { pageId, fileName, contentType, sizeBytes, checksumSha256? }
  → 服务端校验：页面 Edit 权限、单文件大小上限（100 MB，可配 10–500 MB）、
                类型白名单（扩展名 + 后续魔数）
  → 返回 { attachmentId, uploadId, chunkSize: 5MB, partCount }

PUT /api/v1/attachments/{id}/parts/{partNumber}
  body: 分片二进制
  → 服务端把分片写临时目录 {root}/_tmp/{uploadId}/{partNumber}
  → 记录 uploaded_parts（幂等：同 partNumber 重传覆盖）

POST /api/v1/attachments/{id}/complete
  { parts: [1..N] }
  → 校验 parts 齐全 → 合并 → 在合并流上算 SHA256
  → 与 init 时给的 checksum 比对（不一致则拒绝，AC-20-1 的"字节一致"）
  → 魔数检测（NFR-S6：不信扩展名）
  → 移动到正式 storage_key → upload_status=Completed
```

**断点续传**靠 `uploaded_parts` 表 + `GET /api/v1/attachments/{id}/parts` 返回已传清单，前端只补缺的片。这不依赖任何额外协议。

**魔数检测**在 `complete` 阶段做而不是 `init` 阶段：`init` 时还没有文件内容，只有文件名和声明的 contentType——都不可信（AC-20-4 明确测"把 .exe 改名 .png 后仍拒绝"）。实现用文件头字节判断真实类型，与声明的 `contentType` 和扩展名三方比对，任一不符即拒绝。

---


### 3.8 关键 API 清单

**v2.1 定稿增量**：本节端点表在 v2.0 的 119 行之外新增 **4 个端点**——`POST /auth/org-context`、`PATCH /orgs/{orgKey}`、`POST /orgs/{orgKey}/audit-logs/export`、`GET /pages/{pageId}/diff/tasks/{taskId}`；另为 `GET /orgs/{orgKey}/spaces/{spaceKey}/tree` 补 `?includeArchived=true` 参数变体（不新增行数）。**03 侧遗留的三处 `TODO(api)`（组织设置、审计导出、归档树读取）已在 v2.1 全部定义，不再是占位**；前端按本节实现即可，无需再等后端补口径。

**v2.2 增量**：新增 **§3.8.10 平台控制台端点**（15 个 `/sys/*` 端点，全部要求系统管理员）；删除 `GET /orgs/{orgKey}/storage` 1 个端点；`PATCH /orgs/{orgKey}` 删除 `quotaWarningThresholds` 字段（不减行）。原 §3.8.10–3.8.12 顺延为 **§3.8.11–3.8.13**（幂等键、附件直链、202 边界），**内容不变，仅编号后移**，便于插入平台控制台一节。

**v2.3 增量**：删除 **2** 个端点（`POST /org-selection/skip`、`POST /org-selection/organization`），新增 **3** 个端点（`GET /me/home`、`POST /orgs/{orgKey}/spaces/{spaceKey}/set-default`、`POST /sys/orgs/{orgKey}/set-default`），净 +1 → **138 行**；`GET /me` 响应增 `defaultOrgKey`、`PATCH /me` 请求体增 `defaultOrgKey`、`GET /orgs/{orgKey}` 响应增 `defaultSpaceKey`（均不减行）。§3.8.0a 增 4 组 JSON 契约（⑫–⑮）。


约定（前后端都按这个来，03 号文档不应另行定义）：

- 基址 ` /api/v1`；资源名复数；路径参数用 `{id}`（**页面用 pageId 而不是 title**，AC-08-1 要求改标题不改 URL）。
- 组织标识出现在 URL 里只用于可读与一致性校验，**不参与选库**（§2.4.1）：`/api/v1/orgs/{orgKey}/...`。
- 成功返回 2xx + 资源体；列表统一返回 `{ items, page: { size, hasMore, nextCursor }, totalCount?, totalIsExact? }`（分页约定见 §4.10.3，**这是 v2.0 的权威口径**）。
- 失败统一 `application/problem+json`，带 `code` 字段（业务码，**大写下划线**，见 §4.10.4 与 §4.6）。
- 写操作凡可能超 10 秒的一律返回 202 + `taskId`（NFR-A5）。
- **创建类写操作接受 `Idempotency-Key` 请求头**（见 §3.8.11）。

#### 3.8.0 JSON 序列化约定（复核报告 P2-9）

所有 API 请求体与响应体统一 **camelCase**，由全局 `JsonOptions` **显式配置**，不依赖框架默认：

```csharp
builder.Services.ConfigureHttpJsonOptions(o =>
{
    // System.Text.Json 自身默认保留属性原名（PascalCase）；
    // ASP.NET Core 的 MVC/Minimal API 默认管线恰好设了 camelCase，但那是框架行为，不是 STJ 的默认。
    // 手工 JsonSerializer.Serialize 到响应体（导出、202 任务体、SignalR 载荷）不会经过该默认管线，
    // 所以必须显式设定，否则这些路径会漏出 PascalCase 字段，前端取不到值。
    o.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    o.SerializerOptions.DictionaryKeyPolicy  = JsonNamingPolicy.CamelCase;
    o.SerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
});
```

- **契约测试**：任取 3 个端点（`GET /me`、`GET /orgs/{orgKey}/spaces`、`GET /pages/{pageId}`）断言响应 JSON 顶层字段名为小写首字母；另取一条**手工序列化路径**（`GET /exports/{taskId}` 的 202 体）同样断言 —— 后者最容易漏。
- **数据库列名不受此约束**：DB 用下划线（`org_key`），API 用 camelCase（`orgKey`），二者本来分属不同命名域，不需要强行统一。03 号文档 §1.7 把 camelCase 归因为"`System.Text.Json` 默认行为"是错的，应改为"由后端 `JsonOptions` 统一配置"。

#### 3.8.0a 核心端点请求/响应 JSON 契约（**v2.1 新增**）

**本节给 03 与前端生成 AI 可直接照抄的字段级契约**：§3.8.1–3.8.13 的要点表仍保留为端点清单，这里只补"请求/响应长什么样"。**所有字段名 camelCase，所有枚举在 JSON 里是字符串**（映射表见本节末），错误体统一按 §4.6.1。示例里的 `blocks` 一律是 §3.5.2 的块模型，TipTap `doc` / HTML 一律拒收（`422 BLOCK_MODEL_INVALID`）。

**① 创建页面** `POST /spaces/{spaceId}/pages`（`Idempotency-Key` 必带）

```json
// → 201
// REQ
{ "title": "季度规划", "parentId": null, "templateId": null }
// RES
{ "id": "0193...", "spaceId": "0193...", "parentId": null,
  "title": "季度规划", "status": "Draft", "currentVersion": 0,
  "permissionsSummary": ["View", "Edit", "Comment", "Manage"] }
```

**② 移动页面** `POST /pages/{pageId}/move`

```json
// REQ
{ "targetSpaceId": "0193...", "targetParentId": null, "beforeId": null, "afterId": "0193..." }
// RES 200（跨空间时目标空间权限已判定，源页面级限制按 §5.4④ 丢弃）
{ "id": "...", "spaceId": "...", "parentId": null, "path": "1a2b.9c8d",
  "depth": 2, "sortOrder": 1048576, "affectedCount": 7,
  "warnings": ["PAGE_RESTRICTIONS_RESET"] }
```

**③ 复制页面** `POST /pages/{pageId}/copy`

```json
// REQ
{ "targetSpaceId": "0193...", "targetParentId": null, "title": "季度规划（副本）", "includeChildren": true }
// RES 201（同步完成）或 202（超时转异步，NFR-A5）
{ "id": "0193...", "title": "季度规划（副本）", "copiedPageCount": 7,
  "warnings": ["PAGE_RESTRICTIONS_RESET"] }
// 202 时：{ "taskId": "...", "status": "Queued" }
// 注：任务状态端点按 §3.8.13「各模块自有任务端点」约定；超大 diff 统一用 §3.8.4 的 .../diff/tasks/{taskId}。
```

**④ 权限 PUT**（空间与页面同形）`PUT /orgs/{orgKey}/spaces/{spaceKey}/permissions`、`PUT /pages/{pageId}/permissions`

```json
// REQ —— subject.kind 三选一；AllMembers 时省略 id
{ "entries": [
    { "subject": { "kind": "User",  "id": "u-1" }, "actions": ["View", "Edit", "Comment"] },
    { "subject": { "kind": "Group", "id": "g-1" }, "actions": ["View"] },
    { "subject": { "kind": "AllMembers" },         "actions": ["View"],
      "restrictionKind": "ViewRestriction" }
  ] }
// RES 200 —— effective 给出来源链（§3.3.5）；自锁/最后 Manage 被拒 → 409 + fieldErrors
{ "entries": [ { "subject": { "kind": "User", "id": "u-1" },
                 "actions": ["View", "Edit", "Comment"], "source": "direct" } ],
  "inherited": [ { "subject": { "kind": "Group", "id": "g-1" }, "actions": ["View"],
                   "source": "parentPage", "sourceId": "0193..." } ] }
```

**⑤ 草稿 PUT** `PUT /pages/{pageId}/draft`（`Idempotency-Key` 必带，§3.8.11）

```json
// REQ
{ "baseVersion": 41, "blocks": { "version": 1, "blocks": [ /* §3.5.2 */ ] } }
// RES 200（幂等重放返回同一 savedAt 与 versionNumber）
{ "pageId": "...", "baseVersion": 41, "savedAt": "2026-12-02T10:30:00Z",
  "conflict": false, "versionNumber": 41 }
// 落 drafts 表（唯一键 user_id+page_id，§3.4.3a）；conflict=true 表示 base_version 已落后
```

**⑥ 发布** `POST /pages/{pageId}/publish`（`Idempotency-Key` 必带）

```json
// REQ
{ "baseVersion": 41, "title": "季度规划", "blocks": { "version": 1, "blocks": [ /* ... */ ] },
  "changeNote": "补充里程碑" }
// RES 201
{ "pageId": "...", "versionNumber": 42, "status": "Published",
  "publishedAt": "2026-12-02T10:31:00Z", "wordCount": 1834 }
// 409 PAGE_VERSION_CONFLICT 的 details 必须含 blockDiff，见 §4.6.5：
//   { "serverVersionId": "...", "serverVersionNumber": 42, "serverUpdatedAt": "...",
//     "serverUpdatedBy": { "id": "...", "name": "..." },
//     "blockDiff": { "added": [], "removed": [], "changed": [] } }
```

**⑦ 创建评论** `POST /pages/{pageId}/comments`（`Idempotency-Key` 必带）

```json
// REQ —— anchorType: PageLevel | Inline | Block；mentions 由服务端展开并去重
{ "body": { "version": 1, "blocks": [ /* 行内子集 */ ] },
  "anchorType": "Block", "anchorData": { "blockId": "b2" }, "mentions": ["u-1"] }
// RES 201
{ "id": "...", "pageId": "...", "author": { "id": "u-2", "name": "李四" },
  "anchorType": "Block", "anchorData": { "blockId": "b2" },
  "status": "Open", "createdAt": "2026-12-02T10:32:00Z" }
```

**⑧ 附件 init / complete**（分片上传，§3.7.3）

```json
// POST /pages/{pageId}/attachments/init → 201
// REQ
{ "fileName": "架构图.png", "contentType": "image/png", "sizeBytes": 5242880,
  "checksumSha256": "base64...", "partSize": 1048576 }
// RES
{ "id": "...", "uploadId": "...", "uploadStatus": "Initiated",
  "partSize": 1048576, "parts": [], "expiresAt": "2026-12-03T10:32:00Z" }

// POST /attachments/{id}/complete → 200（哈希 + 魔数校验失败 → 422 UPLOAD_CHECKSUM_MISMATCH）
// REQ
{ "parts": [ { "n": 1, "etag": "\"a1b2...\"" }, { "n": 2, "etag": "\"c3d4...\"" } ] }
// RES
{ "id": "...", "uploadStatus": "Completed", "versionNumber": 1,
  "checksumSha256": "base64...", "downloadUrl": "/api/v1/attachments/.../content" }
```

**⑨ 搜索** `GET /orgs/{orgKey}/search`（游标分页，`labels[]` 在 SQL 内过滤）

```json
// → 200（GET 的 query：q, spaceIds[], author, from, to, labels[], types[], sort, cursor, size, withTotal）
{ "items": [ { "id": "...", "objectId": "...", "docType": "Page", "title": "季度规划",
               "snippet": "完成 <mark>里程碑</mark> 拆解", "score": 12.7,
               "spaceKey": "eng", "updatedAt": "2026-12-02T10:31:00Z" } ],
  "page": { "size": 20, "hasMore": true, "nextCursor": "eyJ..." },
  "totalCount": 137, "totalIsExact": true,
  "appliedFilters": { "spaceIds": [], "labels": [], "types": ["Page"], "author": null } }
```

**⑩ 组织设置 PATCH** `PATCH /orgs/{orgKey}`（v2.1 新增，03 #41）

```json
// REQ —— 部分更新：只传要改的字段；未传字段保持原值
{ "name": "工程研发", "description": "研发协作空间",
  "defaultPermissionBaseline": { "actions": ["View"] },
  "retentionDays": 365 }
// RES 200
{ "orgKey": "eng", "name": "工程研发", "description": "研发协作空间",
  "defaultPermissionBaseline": { "actions": ["View"] }, "retentionDays": 365,
  "rowVersion": 17 }
```

**⑪ 审计导出** `POST /orgs/{orgKey}/audit-logs/export`（v2.1 新增，03 #40）

```json
// REQ —— 过滤参数与 GET /audit-logs 一致
{ "from": "2026-11-01T00:00:00Z", "to": "2026-12-01T00:00:00Z",
  "actions": ["page.publish", "member.invite"], "actorIds": [], "objectType": "Page" }
// RES 202（NFR-A5）
{ "taskId": "...", "status": "Queued",
  "pollUrl": "/api/v1/exports/{taskId}", "expiresIn": 86400 }
```

**⑫ 我的默认落点** `GET /me/home`（**v2.3 新增**）

```json
// → 200（跨库读：平台库 1 次 + 单个组织库 1 次，禁止扇出）
{
  "orgKey": "scrinalis_everyone",
  "orgName": "所有成员",
  "spaceKey": "everyone",          // 该组织无默认空间时为 null
  "spaceName": "公共知识区"          // 同上
}
// 前端跳转：spaceKey != null → /o/{orgKey}/spaces/{spaceKey}
//           spaceKey == null  → /o/{orgKey}/home（组织主页）
// 无任何可用成员关系 → 403 NOT_A_MEMBER（前端落 /auth/welcome）
```

**⑬ 切换组织默认空间** `POST /orgs/{orgKey}/spaces/{spaceKey}/set-default`（**v2.3 新增**，需空间 Manage）

```json
// REQ：无请求体（空间由路径确定）；可带 Idempotency-Key，重复调用幂等成功
// RES 200
{ "orgKey": "eng", "spaceKey": "general", "isDefault": true,
  "previousDefaultSpaceKey": "archive-old",   // 原本没有默认空间时为 null
  "updatedAt": "2026-12-02T11:00:00Z" }

// 403 RESOURCE_FORBIDDEN —— 是成员但该空间无 Manage
// 404 RESOURCE_NOT_FOUND —— 空间不存在 / 已删除 / 跨组织
// 409 DEFAULT_SPACE_PROTECTED 只在删除默认空间时返回，本端点不会返回它
```

**⑭ 切换平台默认组织** `POST /sys/orgs/{orgKey}/set-default`（**v2.3 新增**，需系统管理员）

```json
// REQ —— reason 必填，≤500 字
{ "reason": "2026 年起对外统一使用 eng 作为默认落点" }
// RES 200
{ "orgKey": "eng", "isDefaultOrg": true,
  "previousDefaultOrgKey": "scrinalis_everyone",
  "updatedAt": "2026-12-02T11:05:00Z" }

// 403 SYSADMIN_REQUIRED —— 非 Active 系统管理员
// 403 ORG_UNAVAILABLE    —— 目标组织处于 Provisioning/Suspended/Purging
//                           details: { "state": "PROVISIONING", "reason": "CANNOT_BE_DEFAULT" }
// 400 + fieldErrors.reason —— reason 缺失/空白（不新增错误码）
// 只写 platform_db，不打开目标组织库，不改任何 org_memberships
```

**⑮ 切换我的默认组织** `PATCH /me`（**v2.3** 请求体增 `defaultOrgKey`；与显示名等字段可同时提交）

```json
// REQ —— 部分更新：只传要改的字段
{ "displayName": "李四", "defaultOrgKey": "eng" }
// RES 200
{ "id": "u-2", "displayName": "李四",
  "defaultOrgKey": "eng",
  "orgs": [ { "orgKey": "eng", "name": "工程研发", "role": "Member", "status": "Active", "isDefault": true },
            { "orgKey": "scrinalis_everyone", "name": "所有成员", "role": "Member", "status": "Active", "isDefault": false } ] }

// 事务：清旧 is_default → 置新 is_default（同一事务，ux_user_default 兜底）
// 403 NOT_A_MEMBER       —— defaultOrgKey 指向的组织没有 status=10 的成员关系
// 422 + fieldErrors.defaultOrgKey —— orgKey 不存在
// 注意：切换默认组织不重签 access token；进入该组织仍需 POST /auth/org-context { orgKey }
```

**枚举序列化映射表（API JSON ↔ DB）**

**API JSON 一律字符串枚举**；DB 为节省空间可用 `smallint` / 位掩码 `int`，但**必须按表映射**，由 `JsonStringEnumConverter` 与领域层转换器双向保证。禁止把 DB 数值直接序列化进 API（前端写 `role === 'Admin'` 会随枚举顺序调整而静默失效，§4.10.7）。

| 字段 | DB 值（smallint / int） | API JSON 字符串 | 说明 |
| --- | --- | --- | --- |
| `spaces.type` | `10` | `"Team"` | 20 = `"Personal"` |
| `spaces.type` | `20` | `"Personal"` | — |
| `spaces.status` | `10` / `20` / `30` | `"Active"` / `"Archived"` / `"Deleted"` | §3.4.1 |
| `pages.status` | `10` | `"Draft"` | §3.4.2 |
| `pages.status` | `20` | `"Published"` | — |
| `pages.status` | `30` | `"Archived"` | 随空间整体归档（§3.8.2e） |
| `pages.status` | `40` | `"Trashed"` | 回收站 |
| `permissions.actions`（位掩码 `View=1 Edit=2 Comment=4 Manage=8`） | `1` / `2` / `4` / `8` | `"View"` / `"Edit"` / `"Comment"` / `"Manage"` | **API 用字符串数组** `["View","Edit"]`，不用数字、不用 `"View|Edit"` 拼串；DB 按位或写回 |
| `permissions.subject_type`（`subject.kind`） | `10` / `20` / `30` | `"User"` / `"Group"` / `"AllMembers"` | 与 `restricted_subjects` 的 `user:` / `group:` / `all-members` 编码区分：前者是 JSON 枚举，后者是搜索索引的文本键（§3.6.3a） |
| `permissions.restriction_kind` | `NULL` / `10` / `20` | `null` / `"ViewRestriction"` / `"EditRestriction"` | — |

#### 3.8.1 认证与账号（`/auth`、`/me`）

| 方法 | 端点 | 要点 |
| --- | --- | --- |
| POST | `/auth/register` | 邮箱/密码/显示名/条款版本；返回 201 + 待验证（FR-01） |
| POST | `/auth/verify-email` | token 校验；置 Active；**同一事务内** upsert 默认组织成员关系（§2.5.2）；返回 `next: "default-home"` |
| POST | `/auth/resend-verification` | 60 秒间隔限制（FR-01 R2） |
| POST | `/auth/login` | 5 次失败锁 15 分钟；无可用组织时返回 `next: "default-home"`（AC-01-6）；返回体含 `defaultOrgKey`（**v2.3**，可为 null） |
| POST | `/auth/refresh` | 读 HttpOnly cookie；可带 `orgId` 表示切组织 |
| POST | `/auth/org-context` | **【v2.1 新增】** 重建组织上下文：入参 `{ orgKey }`；服务端重新校验平台库成员关系、按当前 `org_ver` 重签 access token，返回 `{ accessToken, expiresIn }`。**系统管理员（v2.2）也用它进入非成员组织**：`sys_adm=true` 且 `platform_admins.status=10` 时不要求成员关系，仍按 `orgKey` 解析组织并签发 `org_id` 指向该组织的 token（§2.4.6）。**专供 `ORG_CONTEXT_STALE`（401）的恢复路径**（§4.10.1 的 401 拦截器第 ① 分支），不再让前端自造 token 或靠 refresh 蒙混过关；`/auth/refresh` 本身不重算组织上下文（§3.2.3）。**入参 `orgKey` 只指定要重建哪个组织的上下文，后端仍以平台库成员关系（或系统管理员身份）校验为准、不据此选库**（§2.4.1、§4.9 第 1 条） |
| POST | `/auth/logout` | 使 session 失效（AC-01-5） |
| POST | `/auth/forgot-password` | 一次性令牌 30 分钟（FR-01 异常） |
| POST | `/auth/reset-password` | 同上 |
| GET | `/me` | 账号信息 + 我的组织列表（含各自角色、是否默认）+ **`defaultOrgKey`（v2.3，用户默认组织；无可用默认组织时为 `null`）** + **`isSystemAdmin`（v2.2，`platform_admins.status = 10` 时为 true）**；该布尔只用于决定是否显示 `/sys` 入口，不代表组织角色 |
| GET | `/me/home` | **【v2.3 新增】** 默认落点解析：`{ orgKey, orgName, spaceKey, spaceName }`（`spaceKey` 可为 null）。**只读平台库 1 次 + 目标组织库 1 次，禁止遍历组织**（§2.6 解析顺序）；**它本身不要求 `org_id` 上下文**（正是用来决定进哪个组织的），属 `OrgContextMiddleware` 的白名单端点，仅要求已认证；登录 / 根路径 / `**` 兜底重定向都调它 |
| PATCH | `/me` | 显示名等；**【v2.3】接受 `defaultOrgKey`** 切换用户默认组织：必须存在 `status=10` 的成员关系，否则 `403 NOT_A_MEMBER`；同事务清旧置新（§3.3.6） |
| GET | `/me/org-invitations` | 我的待接受邀请（FR-03）；`/auth/welcome` 据此决定是否显示"加入邀请"区块 |
| POST | `/me/data-export` | 个人数据导出（FR-35 R3） |
| DELETE | `/me` | 注销（7 天冷静期，最后 Admin 拦截，FR-35 R4） |

#### 3.8.2 组织管理（`/orgs`）

| 方法 | 端点 | 要点 |
| --- | --- | --- |
| GET | `/orgs` | 我加入的组织（只显示 `status != Purging`） |
| POST | `/orgs` | 创建；`orgKey` 唯一校验 + 24h/5 次限流（AC-02-3/4）；返回 `status: Provisioning`；**v2.3：只新增成员关系，不改用户默认组织**（进新组织需 `PATCH /me { defaultOrgKey }`，§2.5.3） |
| GET | `/orgs/{orgKey}/status` | 建库进度（前端初始化页轮询） |
| GET | `/orgs/{orgKey}` | 组织元信息（名称、描述、状态、**`defaultSpaceKey`（v2.3，该组织默认空间的 key；无默认空间时为 `null`）**；**v2.2 起不含存储用量**） |
| PATCH | `/orgs/{orgKey}` | **【v2.1 新增】** 组织资料写入（仅 Admin）：`{ name, description, defaultPermissionBaseline, retentionDays }`；`name/description` 落到 `organizations.display_name` 等列（§2.2）。**v2.2 删除了 `quotaWarningThresholds`**，不得再传该字段（未知字段按 400 + `fieldErrors` 拒绝，不静默忽略）。供 03 #41「组织设置」页使用，返回更新后的组织元信息 |
| POST | `/orgs/{orgKey}/switch` | 等价于 refresh 带 orgId 的便捷别名；返回新 token。**与 `/auth/refresh` 共用实现，不另立会话逻辑**（§3.2.3） |
| POST | `/org-invitations/{id}/accept` | **【v2.0 补充，v2.3 改口径】** 接受邀请 → 写一条 `org_memberships`（`role` 取邀请值、`status=10`）；**不再置 `is_default=true`**（用户默认组织不变，需要时由用户自己 `PATCH /me`）；**重复接受 → 409 `MEMBERSHIP_EXISTS`** |
| GET | `/orgs/{orgKey}/members` | 成员列表，支持按姓名/邮箱/角色/状态筛选（FR-03 R5） |
| POST | `/orgs/{orgKey}/members/invite` | 单个/批量；逐条返回结果（AC-03-6） |
| DELETE | `/orgs/{orgKey}/members/{userId}` | 移出；需清缓存 + 失效该组织上下文（AC-03-5）；**移除后该用户 Active 成员关系为 0 → 409 `LAST_ORG_MEMBERSHIP`**（v2.3，§2.3） |
| PATCH | `/orgs/{orgKey}/members/{userId}` | 改角色；最后 Admin 保护（AC-03-4） |
| GET | `/orgs/{orgKey}/invitations` | 管理员视角的邀请列表与状态 |
| DELETE | `/orgs/{orgKey}/invitations/{id}` | 撤销邀请 |
| GET | `/orgs/{orgKey}/groups` | 组列表 |
| POST | `/orgs/{orgKey}/groups` | 创建组（库内唯一） |
| PATCH | `/orgs/{orgKey}/groups/{id}` | 改名/描述；禁止改系统组（AC-04-4） |
| DELETE | `/orgs/{orgKey}/groups/{id}` | 删除前检查引用并阻断（AC-04-3） |
| POST | `/orgs/{orgKey}/groups/{id}/members` | 加成员（权限即时生效，AC-04-1） |
| DELETE | `/orgs/{orgKey}/groups/{id}/members/{userId}` | 移成员 |
| GET | `/orgs/{orgKey}/audit-logs` | 审计查询（S 级，FR-29） |
| POST | `/orgs/{orgKey}/audit-logs/export` | **【v2.1 新增】** CSV 导出审计日志：入参 `{ from, to, actions[], actorIds[], objectType }`（与 `GET /audit-logs` 同过滤参数）；返回 **202 + `taskId`**（NFR-A5），下载链接经 `GET /exports/{taskId}` 获取；仅 Admin / 审计角色（FR-29）。供 03 #40 的 CSV 导出按钮使用 |
| POST | `/orgs/{orgKey}/dissolution` | 发起解散（双 Admin，FR-30） |
| DELETE | `/orgs/{orgKey}/dissolution` | 冷静期内撤销 |
| GET | `/orgs/{orgKey}/onboarding` | **【v2.0 新增，P1-6】** 组织引导进度：`{ steps: [{ key, title, status, completedAt }], currentStep, skippable }`；steps **固定 4 步**：`create-space` / `invite-members` / `set-permissions` / `create-first-page`（FR-36；PRD 与 03 已同步为 4 步，早期"三步引导"表述作废——列的是 4 个 key 就必须是 4 步） |
| POST | `/orgs/{orgKey}/onboarding/{step}/complete` | **【v2.0 新增】** 标记某步完成（幂等）；返回更新后的进度（FR-36） |
| POST | `/orgs/{orgKey}/onboarding/skip` | **【v2.0 新增】** 跳过整个引导；写 `onboarding_skipped_at`，之后不再提示（FR-36） |

#### 3.8.2a 组织级回收站与跨空间草稿（**v2.0 新增，P1-6**）

v1.0 只有空间级回收站（`/spaces/{spaceKey}/trash`）与页面级草稿（`/pages/{pageId}/drafts`），而 03 有「组织回收站」(#42) 与「跨空间草稿聚合」(#35) 两个 M 级页面——打开即 404。v2.0 补齐：

| 方法 | 端点 | 要点 |
| --- | --- | --- |
| GET | `/orgs/{orgKey}/trash` | **组织级回收站**：跨全部空间聚合；参数 `objectType`（`page`/`space`/`attachment`）、`spaceId`、`from/to`、分页；返回项含 `objectType`、`objectId`、`name`、`spaceKey`、`deletedAt`、`deletedBy`、`purgeAfter`、`trashBatchId`（FR-23） |
| POST | `/orgs/{orgKey}/trash/{objectType}/{objectId}/restore` | 恢复；页面恢复沿用 AC-23-2/3/4（父级不存在→顶层、同名→加"（已恢复）"）；空间恢复校验 `spaceKey` 占用（AC-05-5） |
| DELETE | `/orgs/{orgKey}/trash/{objectType}/{objectId}` | 彻底删除（不可恢复）；需 `?confirm=true`；**权限：空间 Manage 或组织 Admin 的管理动作**（注意：Admin 的"管理动作"不等于内容读权，此处只操作回收站条目元数据） |
| GET | `/orgs/{orgKey}/drafts` | **跨空间草稿聚合**：`{ items: [{ pageId, pageTitle, spaceKey, spaceName, updatedAt, wordCount, conflict: bool }] }`；仅返回**当前用户本人**的草稿（AC-11-2 的"仅本人可见"语义），分页（FR-11 R3） |
| GET | `/orgs/{orgKey}/drafts/conflicts` | **草稿冲突清单**：`baseVersion` 已落后于页面当前版本的草稿，供「我的草稿」页标红；`{ items: [{ pageId, draftUpdatedAt, baseVersion, currentVersion }] }` |

**为什么不复用 `trash_entries` 之外的表**：`trash_entries`（§3.4.7）已含 `object_type` / `object_id` / `trash_batch_id` / `purge_after`，组织级回收站只是把查询范围从"单空间"放宽到"整库"，**不需要新表**。这正是分库带来的好处——组织内所有空间在同一个库，一条 `WHERE` 就能聚合。

#### 3.8.2b 页面模板（**v2.0 新增，P1-6**）

v1.0 只有 `templates` 表（§3.4.7）与 `POST /spaces/{spaceId}/pages` 的 `templateId` 参数，**没有任何模板 CRUD 端点**，而 03 有模板库页面（#24、#28）两个 M 级入口：

| 方法 | 端点 | 要点 |
| --- | --- | --- |
| GET | `/orgs/{orgKey}/templates` | 模板库列表：`?level=System\|Org\|Space`、`?spaceId=`、`?q=`、分页；系统模板恒可见（FR-17） |
| POST | `/orgs/{orgKey}/templates` | 从现有页面创建模板：`{ pageId, level: Org\|Space, spaceId?, name, description }`；**落库时冻结块内容快照**（模板不随源页变更） |
| GET | `/templates/{templateId}` | 模板详情：返回 `blocks` 块模型（与页面同构，可直接灌入编辑器） |
| PATCH | `/templates/{templateId}` | 改名/描述；**系统模板（`is_system=true`）拒绝**（FR-17 R2 的保护） |
| DELETE | `/templates/{templateId}` | 删除；系统模板拒绝；被引用中的模板只解绑不删（软删） |
**对既有端点的语义补充**（不是新端点）：`POST /spaces/{spaceId}/pages`（§3.8.4）的 `templateId` 参数，语义是**创建时把模板 `blocks` 深拷贝进新页 `content_json`**——块 ID 全部重新生成（不共享），模板后续变更不影响已创建页面。这是 §7.2 验收里「用模板建页后页面内容与模板源不共享块 ID」的落点。

#### 3.8.2c 标签管理（**v2.0 新增，P1-6**）

v1.0 只有 `labels` / `page_labels` 表（§3.4.7）与 `/search` 的 `labels[]` 参数，**没有标签 CRUD**，而 03 有标签管理页（#29、#30）：

| 方法 | 端点 | 要点 |
| --- | --- | --- |
| GET | `/orgs/{orgKey}/labels` | 标签库：返回 `{ items: [{ id, labelKey, name, pageCount, color }] }`；`labelKey` 是归一后的稳定键，`name` 可改（FR-18 R2） |
| POST | `/orgs/{orgKey}/labels` | 新建：`{ name, color }`；服务端归一 `name` → `labelKey`（大小写、全半角、首尾空白统一），`labelKey` 库内唯一（AC-18-x） |
| PATCH | `/labels/{labelId}` | 改名：**只改 `name`，`labelKey` 不变**——这样 `search_documents.labels` 里的数组不需要重建（§3.6.3a 的维护契约） |
| POST | `/labels/{labelId}/merge` | 并入另一标签：`{ targetLabelId }`；把 `page_labels` 中所有引用改写为目标标签，再删源标签；**同时刷新受影响页面的 `search_documents.labels`**（低频批量任务） |
| DELETE | `/labels/{labelId}` | 删除标签：解绑所有 `page_labels`，同时刷新 `search_documents.labels` |
| PUT | `/pages/{pageId}/labels` | 设置页面标签集：`{ labelIds: [] }`；整体覆盖（不做增量），返回更新结果并同步 `search_documents.labels` |

**标签删除的影响面要显式提示**：`DELETE /labels/{labelId}` 在返回体里带 `affectedPageCount`，前端才能告知"将解除 N 个页面的该标签"（与 FR-08 R4 的"影响清单"是同一 UX 模式）。

#### 3.8.2d 页面导入（**v2.0 新增，P1-6**）

v1.0 全文无 import 端点，而 03 有导入路由（#47），FR-26 为 S 级：

| 方法 | 端点 | 要点 |
| --- | --- | --- |
| POST | `/pages/{pageId}/import` | 导入 docx / md / html → **服务端解析为块模型并写为新版本**；`Content-Type: multipart/form-data`；`mode`: `replace` \| `append`；返回 202 + `taskId`（大文件超 10 秒，NFR-A5）；需页面 Edit |
| GET | `/imports/{taskId}` | 任务状态：`{ status, progress, resultPageId, warnings: [{ code, message, blockIndex }] }`；解析告警逐条返回（哪些块降级为纯文本），**不允许静默丢弃内容**（AC-09-6 的同一原则） |

**导入的权限与安全边界**：导入产出的块必须过 `BlockTypeRegistry` 的同一套校验（§3.5.2 硬约定 2），未知类型降级为纯文本 + 记 warning；**绝不允许把源 HTML 直接存进 `content_json`** —— 这是把 XSS 面从"书写时"重新引回"导入时"的通道，必须显式封堵。

#### 3.8.2e 关于"7 项载体缺口"的推迟说明

复核报告 §2.2 列出 7 项"PRD 有定义但无实现载体"。**注意两处枚举略有出入**：任务描述版列的是「模板、组织引导、标签、组织回收站、跨空间草稿、导入、`/head` 轮询」，报告 §2.2 版列的是「模板、引导、标签、组织回收站、**页面归档视图**、跨空间草稿、`/head`」。本节按**并集**处置（共 8 项，导入与归档都算），v2.0 的结论是**全部补齐，无一项推迟**：

| PRD 条目 | 级别 | v2.0 落点 | 处置 |
| --- | --- | --- | --- |
| FR-17 页面模板与模板库 | M | §3.8.2b（5 个新端点 + 1 条既有端点补充） | **本轮补齐** |
| FR-36 组织初始化与引导 | M | §3.8.2（3 个端点） | **本轮补齐** |
| FR-18 标签管理 | S | §3.8.2c（6 个端点） | **本轮补齐** |
| FR-23 组织级回收站 | M | §3.8.2a（3 个端点） | **本轮补齐** |
| FR-11 R3 跨空间草稿聚合 | M | §3.8.2a（2 个端点） | **本轮补齐** |
| FR-26 页面导入 | S | §3.8.2d（2 个端点） | **本轮补齐** |
| FR-12 R4 编辑态提示（`/head`） | M | §3.8.4（补 `GET /pages/{pageId}/head`，见 P1-7） | **本轮补齐** |
| FR-24 页面归档视图 | S | 已有 `/spaces/{spaceKey}/archive`，补 S 级页面归档端点清单（`POST/DELETE /pages/{pageId}/archive`） | **S 级契约已补齐，M 级不实现（见下）** |

**FR-24 的补充说明（v2.1 与 PRD v1.0 对齐）**：PRD v1.0 已明确拆分——**空间归档 / 取消归档为 M**（并入 FR-05 R7，页面随空间整体归档）；**页面（含子树）归档与归档视图为 S**。本期 M 级只实现空间级归档端点，页面级归档不在 MVP 范围，但 S 级契约须预留：`POST /pages/{pageId}/archive`（含子树）、`DELETE /pages/{pageId}/archive`、`pages.status=30`（Archived）。S 阶段启用后再挂到页面更多菜单；M 级 UI 不显示该入口，避免“有页面无接口”。

**为什么全部补齐而不是推迟**：这 7 项里 5 项是 M 级，且 03 已按 M 级给出页面；后端不给端点，等于让 03 生成一堆 404 页面。更关键的是其中"组织级回收站"直接关系 PRD FR-23 的可恢复性目标——绕开它意味着"已删空间无法恢复"，与"能恢复的优于不能恢复的"这条底线冲突。**唯一有理由推迟的是导入（S 级、可先用"复制粘贴 + 手工排版"过渡），但它的实现成本很低（解析器复用 + 一个异步任务），一并补齐反而减少一次返工。**

#### 3.8.3 空间（`/spaces`）

| 方法 | 端点 | 要点 |
| --- | --- | --- |
| GET | `/orgs/{orgKey}/spaces` | 空间目录：只返回有 View 权的（AC-06-1）；支持名称搜索、类型过滤、排序 |
| POST | `/orgs/{orgKey}/spaces` | 创建；`spaceKey` 库内唯一（AC-05-2）；自动建主页 |
| GET | `/orgs/{orgKey}/spaces/{spaceKey}` | 空间详情 + 我的角色 + 归档状态 |
| PATCH | `/orgs/{orgKey}/spaces/{spaceKey}` | 改名/描述/图标；`spaceKey` 不可改 |
| POST | `/orgs/{orgKey}/spaces/{spaceKey}/archive` | 归档（FR-24）；**归档是空间级动作，页面随空间整体归档，不单独归档页面**（见 §3.8.2e 的 FR-24 说明） |
| DELETE | `/orgs/{orgKey}/spaces/{spaceKey}/archive` | 取消归档 |
| DELETE | `/orgs/{orgKey}/spaces/{spaceKey}` | 两阶段：`?confirm=true` 校验名称（AC-05-3）→ 进回收站；**目标是默认空间时 `409 DEFAULT_SPACE_PROTECTED`**（v2.3，先 `set-default` 到其它空间，§3.4.1） |
| POST | `/orgs/{orgKey}/spaces/{spaceKey}/set-default` | **【v2.3 新增】** 设为该组织的默认空间：无请求体，返回 `{ orgKey, spaceKey, isDefault, previousDefaultSpaceKey, updatedAt }`；**需该空间 `Manage`**（§3.3.6）；单事务"清旧置新"，命中 `ux_space_default`；已删除空间 → `404 RESOURCE_NOT_FOUND` |
| POST | `/orgs/{orgKey}/spaces/{spaceKey}/restore` | 恢复；`spaceKey` 占用时阻断（AC-05-5） |
| GET | `/orgs/{orgKey}/spaces/{spaceKey}/permissions` | 权限面板（含来源解释，AC-13-5） |
| PUT | `/orgs/{orgKey}/spaces/{spaceKey}/permissions` | 授权/收权；最后 Manage 保护（AC-13-6） |
| GET | `/orgs/{orgKey}/spaces/{spaceKey}/tree` | 页面树，支持 `?depth=3`、`?parentId=` 懒加载（AC-07-5）；**`?includeArchived=true` 时一并返回已归档子树**（供 03 #26「归档页面视图」——归档是空间级动作、页面随空间整体归档，此处只提供"看得到归档内容"的读取视图，不新增单页归档入口，§3.8.2e） |
| GET | `/orgs/{orgKey}/spaces/{spaceKey}/trash` | 空间回收站（FR-23） |

#### 3.8.4 页面（`/pages`）

| 方法 | 端点 | 要点 |
| --- | --- | --- |
| POST | `/spaces/{spaceId}/pages` | 创建：父级可空；同级标题唯一（AC-07-2）；可选 `templateId` |
| GET | `/pages/{pageId}` | 读页面：返回块内容 + 当前版本 + 我的权限；**同组织内存在但无权 → 403 `RESOURCE_FORBIDDEN`；不存在 / 跨组织 / 已删除 → 404 `RESOURCE_NOT_FOUND`**，两者响应体都不含标题（AC-13-1、§5.4 ⑥） |
| GET | `/pages/{pageId}/head` | **【v2.0 新增，P1-7】** 轻量头信息：`{ versionNumber, updatedAt, updatedBy, updatedByName }`；**不返回任何内容**，供编辑态 20s 轮询（§4.8）与「有新版本」提示；权限同 `GET /pages/{pageId}` 的 View 判定：**同组织内无权时 403 `RESOURCE_FORBIDDEN`，不存在 / 跨组织 / 已删除时 404 `RESOURCE_NOT_FOUND`**（§5.4 ⑥），且两种情况都不返回标题 |
| GET | `/pages/{pageId}/render` | 只读渲染视图（含 Include 被内联后的内容；无权源页只给占位，AC-10-5） |
| PATCH | `/pages/{pageId}` | 改标题（URL 不变，AC-08-1） |
| PUT | `/pages/{pageId}/draft` | 自动保存草稿（幂等，AC-11-6）；带 `baseVersion`；**接受 `Idempotency-Key`**（§3.8.11） |
| POST | `/pages/{pageId}/publish` | 发布 → 生成新版本；冲突时 409 + 差异摘要（AC-12-2） |
| POST | `/pages/{pageId}/move` | 同空间/跨空间移动；环检测（AC-07-3）；跨空间需目标 Create |
| POST | `/pages/{pageId}/copy` | 复制；标题追加"（副本）"（AC-08-5）；超时转异步（AC-08-6） |
| DELETE | `/pages/{pageId}` | 删除；需先 `GET /pages/{id}/delete-impact` 拿到子页清单（AC-08-4） |
| GET | `/pages/{pageId}/delete-impact` | 级联影响清单：子页数量 + 前 10 条 |
| POST | `/pages/{pageId}/restore` | 恢复；父级不存在→顶层；同名→加"（已恢复）"（AC-23-2/3/4） |
| GET | `/pages/{pageId}/versions` | 版本列表 |
| GET | `/pages/{pageId}/versions/{v}` | 单版本内容 |
| GET | `/pages/{pageId}/diff?from=v1&to=v3` | 块级 diff（AC-16-2）；小 diff 同步返回 |
| GET | `/pages/{pageId}/diff/tasks/{taskId}` | **【v2.1 新增】** 超大 diff 的异步任务端点（全文档统一用这一条，不再用 `/jobs/{taskId}` 泛指）：超过阈值时由同一端点 `GET /pages/{pageId}/diff` 返回 202 + `taskId`（不新增触发端点），用本端点轮询；返回 `{ status, progress, result: { blockDiff } }`，完成后 `result` 与同步 diff 同形（§3.5.3）。**本文所有"异步 diff"只引用本端点** |
| POST | `/pages/{pageId}/rollback` | 回滚生成新版本（AC-16-3）；需 note |
| GET | `/pages/{pageId}/permissions` | 页面限制 + 来源链 |
| PUT | `/pages/{pageId}/permissions` | 设置/收窄；不得放宽父级（AC-13-3）；不得自锁（AC-13-7） |
| GET | `/pages/{pageId}/drafts` | 我的草稿（仅本人可见，AC-11-2） |
| DELETE | `/pages/{pageId}/draft` | 删除草稿（进回收站） |

#### 3.8.5 评论（`/comments`）

| 方法 | 端点 | 要点 |
| --- | --- | --- |
| GET | `/pages/{pageId}/comments` | 页面评论 + 行内评论；含失效锚点（AC-14-5） |
| POST | `/pages/{pageId}/comments` | 创建；`anchorType` + `anchorData`；@提及展开（AC-14-2） |
| PATCH | `/comments/{id}` | 编辑正文（限作者） |
| POST | `/comments/{id}/replies` | 回复（仅两级，AC-14-1） |
| POST | `/comments/{id}/resolve` | 解决；记解决人（AC-14-4） |
| POST | `/comments/{id}/reopen` | 重开 |
| DELETE | `/comments/{id}` | 软删除；权限：作者/页面 Manage/组织 Admin（AC-14-7） |
| POST | `/comments/{id}/reactions` | "有用"反应（PRD §5.3 的 MVP 取舍） |

#### 3.8.6 搜索（`/search`）

| 方法 | 端点 | 要点 |
| --- | --- | --- |
| GET | `/orgs/{orgKey}/search` | 参数：`q`、`spaceIds[]`、`author`、`from/to`、`labels[]`、`types[]`、`sort`、`cursor`、`size`（≤100）、`withTotal`；返回 `{ items, page: { size, hasMore, nextCursor }, totalCount?, totalIsExact? }` + 生效过滤条件（AC-15-3）；**游标分页，`labels[]` 在 SQL 内过滤**（§3.6.4） |
| GET | `/orgs/{orgKey}/search/suggest` | `q` ≥2 字符给标题补全（FR-15 R6）；返回 `{ items }`，**不分页、上限 10 条** |
| GET | `/orgs/{orgKey}/search/recent` | 空查询时的浏览态（AC-15-6）；返回 `{ items }`，**不分页、上限 20 条**（"最近"语义本就有限集合，不需要游标） |

#### 3.8.7 附件（`/attachments`）

| 方法 | 端点 | 要点 |
| --- | --- | --- |
| POST | `/pages/{pageId}/attachments/init` | 初始化上传；校验权限、单文件大小上限（100 MB，可配 10–500 MB）、类型（AC-20-2/4） |
| PUT | `/attachments/{id}/parts/{n}` | 上传分片；幂等 |
| GET | `/attachments/{id}/parts` | 已传分片清单（断点续传，AC-20-3） |
| POST | `/attachments/{id}/complete` | 合并 + 哈希校验 + 魔数检测 |
| GET | `/attachments/{id}/content` | **受鉴权下载**（AC-20-5 的关键）；支持 Range |
| GET | `/pages/{pageId}/attachments` | 附件列表（编辑器附件宏用） |
| DELETE | `/attachments/{id}` | 删除前提示被引用位置（AC-20-7） |

#### 3.8.8 通知、收藏、导出（`/notifications`、`/stars`、`/exports`）

| 方法 | 端点 | 要点 |
| --- | --- | --- |
| GET | `/notifications` | 分组：全部/未读/提及我/待处理；按组织隔离（AC-21-4） |
| POST | `/notifications/{id}/read` | 单条已读 |
| POST | `/notifications/read-all` | 批量已读 |
| GET/PUT | `/me/notification-preferences` | 按事件类型开关 + 汇总模式（FR-21 R6）；**字段见 §3.8.8a** |
| POST | `/pages/{pageId}/watch` | 关注/取消（含子页面粒度） |
| GET | `/me/stars` | 我的收藏（无权时占位，AC-19-5） |
| POST | `/stars` | 收藏页面/空间 |
| DELETE | `/stars/{id}` | 取消收藏 |
| GET | `/me/recents` | 最近访问（50 条，AC-19-2） |
| GET | `/me/recent-edits` | 最近编辑（30 条） |
| POST | `/pages/{pageId}/exports/pdf` | 返回 202 + taskId（AC-25-5） |
| GET | `/exports/{taskId}` | 任务状态 + 下载链接（24h 有效） |

#### 3.8.8a 通知偏好字段（**v2.0 补充，P2-4**）

v1.0 只有一行"按事件类型开关"，03 #44 页面要求「按事件类型开关 + 精简模式」两项，但没给枚举——AI 只能编造。v2.0 定稿：

```json
// GET /me/notification-preferences → 200
// PUT /me/notification-preferences  （整体覆盖，非增量）
{
  "events": {
    "comment.reply": true,              // 我的评论被回复
    "comment.mention": true,            // 我在正文/评论中被 @
    "page.updated": false,              // 我关注/收藏的页面被更新
    "page.permissionChanged": true,     // 我可见的页面权限变更
    "page.moved": false,                // 我关注的页面被移动
    "org.invitation": true,             // 收到组织邀请
    "org.memberJoined": false,          // 组织有新成员加入（仅 Admin 收到）
    "org.roleChanged": true,            // 我的角色被变更
    "comment.resolved": false           // 我参与的评论被解决
  },
  "digestMode": "immediate"             // immediate | hourly | daily
}
```

三条约定：

1. **事件键一律"域.事件"点分小写**，与错误码的"大写下划线"不同——事件键是**配置数据的键**（要落到 JSONB、要被前端按字符串索引），点分小写可读性更好且与 i18n key 同形；错误码是**协议值**（要 switch 分支），大写下划线便于常量命名。**两套命名不冲突，因为它们服务于两个不同用途，不要为了"统一"把其中一个改掉**（见 §4.10.4 的说明）。
2. **`digestMode` 是 03 的「精简模式」的契约表达**：`immediate` = 每条即时、`hourly` / `daily` = 汇总（对应 FR-21 R4 的"10 分钟聚合"是 immediate 模式下的内部聚合窗口，不是这个字段）。
3. **仅 Admin 可见的事件**（`org.memberJoined`）对非 Admin 返回时应省略而非 `false`——省略能让前端区分"不适用"与"已关闭"。

#### 3.8.9 组织内唯一的错误码补充说明

`spaceKey` / `orgKey` 冲突都返回 `409` + 具体 `code`（`SPACE_KEY_TAKEN` / `ORG_KEY_TAKEN`），不静默加后缀（AC-02-3、FR-05 异常）。**唯一性冲突必须能被前端区分**，否则前端无法提示"改标识"还是"改名"。这是把"数据库唯一索引抛的异常"翻译成业务码的地方，实现上在应用层先查一次 + 兜底捕获 `PostgresException.SqlState == "23505"` 并映射。

**唯一性错误码的完整清单**（v2.0 补全，含 03 号文档举过例但 02 未定义的 `PAGE_TITLE_TAKEN`）：

| code | HTTP | 触发条件 | 前端行为 |
| --- | --- | --- | --- |
| `ORG_KEY_TAKEN` | 409 | 创建组织时 `orgKey` 已被占用（`ux_org_key`） | 组织标识字段级错误，提示换一个 |
| `SPACE_KEY_TAKEN` | 409 | 创建空间时 `spaceKey` 已被占用 | 空间标识字段级错误 |
| `PAGE_TITLE_TAKEN` | 409 | 同一父级下已有同名页面（`ux_page_sibling_title`，含 `coalesce(parent_id)` 那个 NULL 陷阱）；移动/恢复导致撞名也用它 | 标题字段级错误，提示改名或选择"保留两者（自动加（副本））" |
| `GROUP_NAME_TAKEN` | 409 | 组名库内重复（`groups.name` 唯一） | 组名字段级错误 |
| `LABEL_KEY_TAKEN` | 409 | 标签归一后 `labelKey` 冲突 | 提示"已有同名标签"，建议改为合并而非新建（指向 `POST /labels/{id}/merge`） |
| `EMAIL_TAKEN` | 409 | 注册邮箱已存在 | 注册表单字段级错误 |
| `MEMBERSHIP_EXISTS` | 409 | 重复接受邀请、重复邀请已在组织的成员 | **返回 409**，前端行级提示"已在组织中"，不阻断整表提交；管理端批量邀请时作为逐条结果返回。**v2.1 统一口径：不再写"幂等成功"** |
| `LAST_ADMIN_REMOVAL` | 409 | 移出/降级最后一个 Admin（AC-03-4） | 阻断操作，提示先转让管理员 |
| `LAST_MANAGER_REMOVAL` | 409 | 移除空间最后一个 Manage（AC-13-6） | 阻断操作，提示先授予他人 Manage |
| `SPACE_KEY_REQUIRED_ON_RESTORE` | 409 | 恢复空间时 `spaceKey` 被新空间占用（AC-05-5） | 弹窗要求先改名再恢复 |

**命名规则（这也是给 03 的对齐基准）**：大写下划线、名词短语、主语是"被占用的对象"，冲突类一律 `X_TAKEN`、约束类一律 `X_REQUIRED` / `X_FORBIDDEN`。**唯一性错误必须携带 `fieldErrors`**（如 `{ "title": "同级下已有同名页面" }`），前端才能定位到具体字段而不是弹全局 toast。

#### 3.8.10 平台控制台端点（系统管理员）（**v2.2 新增，v2.3 增 `set-default`**）

本节是 `/sys/*` 的完整契约。**权限口径**：全部端点要求 `platform_admins.status = 10` 的 Active 系统管理员；非系统管理员（含组织 Admin）统一 `403 SYSADMIN_REQUIRED`，**不返回** `RESOURCE_FORBIDDEN`（两者区别见 §4.6.2）。前端 `/sys` 入口由 `GET /me` 的 `isSystemAdmin` 控制，但**前端隐藏不是安全边界**，后端必须逐端点校验。

**三条数据边界**（实现时必须遵守）：

1. `/sys/*` **只查 `platform_db`**（`organizations`、`users`、`user_sessions`、`org_memberships`、`platform_admins`、`platform_audit_logs`、`org_metrics_daily`），**不打开任何组织业务库**；
2. **不做跨库联邦列表**：跨组织的内容（页面、评论、附件）不在 `/sys` 聚合；要浏览某组织内容，必须先选定 `orgKey` 进入 `/o/{orgKey}/...`；
3. `GET /sys/orgs` 的页面数/空间数来自 `org_metrics_daily`，**标注 T+1**（`dataAsOf` + `isEstimate: true`），不得实时遍历组织库。

**端点清单**：

| 方法 | 端点 | 权限 | 要点 |
| --- | --- | --- | --- |
| GET | `/sys/overview` | 系统管理员 | 组织/用户按状态计数 + 页面总量；页面数 **T+1**；返回 `dataAsOf` / `isEstimate` |
| GET | `/sys/orgs` | 系统管理员 | `query`（orgKey/名称）、`status`、`cursor`、`size`、`withTotal`；游标分页 |
| GET | `/sys/orgs/{orgKey}` | 系统管理员 | 组织元信息 + 统计（T+1）+ **最近 20 条平台审计**（只查 `platform_audit_logs`） |
| POST | `/sys/orgs/{orgKey}/suspend` | 系统管理员 | body `{ reason }`；置 `Suspended` + `suspended_at=now()`；写平台审计；清 `orgctx` 缓存；自增该组织会话 `org_ver` |
| POST | `/sys/orgs/{orgKey}/restore` | 系统管理员 | body `{ reason }`；置 `Active`；写平台审计；清缓存；这是 ReadOnly/Suspended 恢复写能力的唯一通道（§2.6） |
| POST | `/sys/orgs/{orgKey}/set-default` | 系统管理员 | **【v2.3 新增】** body `{ reason }`（必填）；把该组织设为平台默认组织（`organizations.is_default_org`）；`status` 必须为 Active/ReadOnly，否则 `403 ORG_UNAVAILABLE` + `details.reason="CANNOT_BE_DEFAULT"`；同事务迁移唯一标记 + 写 `platform_audit_logs`（`sysadmin.defaultOrgChanged`）+ 清 `defaultorg` 缓存；**只写平台库，不改任何 `org_memberships`**（§2.2a.3） |
| GET | `/sys/users` | 系统管理员 | `query`（邮箱/显示名）、`status`、`cursor`、`size`、`withTotal` |
| GET | `/sys/users/{userId}` | 系统管理员 | 账号信息 + 所属组织（只查平台库 `org_memberships`）+ 是否系统管理员 |
| POST | `/sys/users/{userId}/disable` | 系统管理员 | body `{ reason }`；置 `users.status=40`；自增 `token_version`；写平台审计 |
| POST | `/sys/users/{userId}/enable` | 系统管理员 | body `{ reason }`；置 `users.status=30`；写平台审计 |
| POST | `/sys/users/{userId}/revoke-sessions` | 系统管理员 | body `{ reason }`；自增 `token_version`，5 分钟内全端失效；写平台审计 |
| GET | `/sys/audit-logs` | 系统管理员 | `orgKey`、`actorUserId`、`action`、`from`、`to`、`cursor`、`size`、`withTotal`；只查 `platform_audit_logs` |
| POST | `/sys/audit-logs/export` | 系统管理员 | 与 GET 同过滤条件；返回 **202 + taskId**，下载走 `GET /exports/{taskId}` |
| GET | `/sys/admins` | 系统管理员 | 名单（Active + Revoked），含 `grantedBy/grantedAt/reason` |
| POST | `/sys/admins` | 系统管理员 | body `{ userId, reason }`；幂等：已是 Active 则返回现有记录（200） |
| DELETE | `/sys/admins/{userId}` | 系统管理员 | body `{ reason }`；最后一个 → `409 LAST_SYSADMIN_REMOVAL`；自己 → `409 SYSADMIN_SELF_REVOKE` |

**统一分页信封**：`{ items, page: { size, hasMore, nextCursor }, totalCount?, totalIsExact? }`（§4.7.1）。`size` 默认 20、上限 100；`cursor` 是不透明字符串，非法游标返回 `400 INVALID_CURSOR`。`withTotal=true` 时才返回 `totalCount`，且 `totalIsExact` 对 T+1 指标一律为 `false`。

**① 平台总览** `GET /sys/overview`

```json
// → 200
{
  "orgs": { "total": 42, "byStatus": { "Provisioning": 1, "Active": 36, "ReadOnly": 2, "Suspended": 3, "Purging": 0 } },
  "users": { "total": 813, "byStatus": { "PendingVerification": 21, "Active": 780, "Disabled": 12 } },
  "pages": { "total": 128934 },
  "dataAsOf": "2026-12-01T00:00:00Z",
  "isEstimate": true
}
```

`orgs` / `users` 来自平台库实时计数（量级小，可精确）；`pages` 来自 `org_metrics_daily` 的昨日汇总，因此整包标 `isEstimate: true`。前端必须显示"数据截至 2026-12-01"，**不得**把它当成实时值。

**② 组织列表** `GET /sys/orgs?query=eng&status=Active&cursor=&size=20&withTotal=true`

```json
// → 200
{
  "items": [
    { "orgKey": "eng", "displayName": "工程研发", "status": "Active",
      "spaceCount": 12, "pageCount": 8421, "memberCount": 37,
      "createdAt": "2026-01-08T03:11:00Z", "dataAsOf": "2026-12-01T00:00:00Z" }
  ],
  "page": { "size": 20, "hasMore": true, "nextCursor": "eyJvIjoiZW5nIn0" },
  "totalCount": 36, "totalIsExact": true
}
```

`status` 取值固定为 `Provisioning | Active | ReadOnly | Suspended | Purging`（与 §2.6 的 DB 值映射）。`spaceCount/pageCount` 是 T+1 值（带 `dataAsOf`），`memberCount` 来自平台库 `org_memberships` 的实时计数（精确）；`totalCount` 只统计平台库组织行，因此 `totalIsExact: true`。

**③ 组织详情** `GET /sys/orgs/{orgKey}`

```json
// → 200
{
  "org": { "orgKey": "eng", "displayName": "工程研发", "status": "Suspended",
           "dbName": "org_eng", "isDefaultOrg": false,
           "createdAt": "2026-01-08T03:11:00Z", "suspendedAt": "2026-11-30T08:00:00Z" },
  "metrics": { "spaceCount": 12, "pageCount": 8421, "activeUserCount": 31,
               "dataAsOf": "2026-12-01T00:00:00Z", "isEstimate": true },
  "recentPlatformAudit": [
    { "id": "pa-1", "action": "sysadmin.orgSuspend", "actorUserId": "u-9",
      "actorIsSysadmin": true, "occurredAt": "2026-11-30T08:00:00Z",
      "details": { "reason": "欠费" } }
  ]
}
```

`recentPlatformAudit` **固定最近 20 条**，只来自 `platform_audit_logs WHERE org_id = ...`；不含组织库 `audit_logs`。要看组织内业务审计，进入组织后调用 `GET /orgs/{orgKey}/audit-logs`。

**④ 停用 / 恢复组织**

```json
// POST /sys/orgs/eng/suspend
{ "reason": "欠费超过 30 天" }
// → 200
{ "orgKey": "eng", "status": "Suspended", "updatedAt": "2026-12-02T09:00:00Z" }

// POST /sys/orgs/eng/restore
{ "reason": "已补缴" }
// → 200
{ "orgKey": "eng", "status": "Active", "updatedAt": "2026-12-02T09:05:00Z" }
```

两个端点都写 `platform_audit_logs`（`sysadmin.orgSuspend` / `sysadmin.orgRestore`），并清 `orgctx` 缓存。`restore` 对 `Provisioning` / `Purging` 返回 `403 ORG_UNAVAILABLE`（带 `details.state`，与 §2.6 一致）；对已 `Active` 的组织是幂等成功（200 + 当前状态），不重复写审计。**`suspend` 若命中当前平台默认组织，同事务把 `is_default_org` 迁移到最早创建的 Active 组织并写 `sysadmin.defaultOrgAutoMigrated`（§2.6），保证"默认组织永不处于 Suspended"。**

**④b 设为平台默认组织（v2.3）**

```json
// POST /sys/orgs/eng/set-default
{ "reason": "2026 年起对外统一使用 eng 作为默认落点" }
// → 200
{ "orgKey": "eng", "isDefaultOrg": true,
  "previousDefaultOrgKey": "scrinalis_everyone",
  "updatedAt": "2026-12-02T11:05:00Z" }

// 目标不可用 → 403（复用 ORG_UNAVAILABLE，不新增码）
{ "status": 403, "code": "ORG_UNAVAILABLE",
  "message": "该组织当前状态不可设为默认组织",
  "details": { "state": "PROVISIONING", "reason": "CANNOT_BE_DEFAULT" } }
```

事务顺序固定为"先清旧、再置新"（§2.2a.3）：反序会在中间态撞 `ux_one_default`。审计与本事务同提交，缓存失效在提交之后执行。**该端点不改变已有用户的默认组织**——用户落点由 `org_memberships.is_default` 决定，需要变更走 `PATCH /me`。


**⑤ 用户列表 / 详情**

```json
// GET /sys/users?query=li&status=Active&size=20
{
  "items": [
    { "id": "u-2", "email": "li@example.com", "displayName": "李四",
      "status": "Active", "isSystemAdmin": false,
      "orgCount": 2, "lastActiveAt": "2026-12-02T08:40:00Z" }
  ],
  "page": { "size": 20, "hasMore": false, "nextCursor": null }
}

// GET /sys/users/u-2 → 200
{
  "id": "u-2", "email": "li@example.com", "displayName": "李四", "status": "Active",
  "isSystemAdmin": false, "createdAt": "2026-03-01T00:00:00Z",
  "orgs": [ { "orgKey": "eng", "role": "Member", "status": "Active", "isDefault": true } ]
}
```

`orgs` 只来自平台库 `org_memberships`，**不包含**"以系统管理员身份可进入但非成员"的组织；系统管理员身份由 `isSystemAdmin` 单独表达。

**⑥ 用户状态与会话**

```json
// POST /sys/users/u-2/disable
{ "reason": "账号被盗，临时停用" }
// → 200 { "id": "u-2", "status": "Disabled", "sessionsRevoked": true }

// POST /sys/users/u-2/enable
{ "reason": "身份核验完成" }
// → 200 { "id": "u-2", "status": "Active" }

// POST /sys/users/u-2/revoke-sessions
{ "reason": "强制重新登录" }
// → 202 { "taskId": "task-9f2", "status": "Queued", "effectiveWithinSeconds": 300 }
```

`disable` / `revoke-sessions` 都会自增该用户全部 `user_sessions.token_version`，**5 分钟内全端失效**（§3.2.1）。`disable` 同时禁止登录（`401 AUTH_INVALID_CREDENTIALS`，不暴露"账号被停用"的具体原因）。对已经是目标状态的用户，`disable` / `enable` 幂等返回 200。**若 `userId` 是 Active 系统管理员，`disable` 视同撤销其平台身份**，必须套用 §2.2a 的两条保护：`409 LAST_SYSADMIN_REMOVAL`（禁用后 Active 数为 0）与 `409 SYSADMIN_SELF_REVOKE`（禁用自己）。

**⑦ 平台审计查询与导出**

```json
// GET /sys/audit-logs?orgKey=eng&action=sysadmin.orgSuspend&from=2026-11-01T00:00:00Z&to=2026-12-01T00:00:00Z&size=20&withTotal=true
{
  "items": [
    { "id": "pa-1", "orgId": "org-uuid", "orgKey": "eng",
      "actorUserId": "u-9", "actorIsSysadmin": true,
      "action": "sysadmin.orgSuspend", "targetType": "org", "targetId": "org-uuid",
      "ip": "10.0.0.8", "userAgent": "Mozilla/5.0 ...",
      "details": { "reason": "欠费超过 30 天" },
      "occurredAt": "2026-11-30T08:00:00Z" }
  ],
  "page": { "size": 20, "hasMore": false, "nextCursor": null },
  "totalCount": 1, "totalIsExact": true
}

// POST /sys/audit-logs/export
{ "orgKey": "eng", "from": "2026-11-01T00:00:00Z", "to": "2026-12-01T00:00:00Z",
  "actions": ["sysadmin.orgSuspend", "sysadmin.orgRestore"], "actorUserId": null }
// → 202
{ "taskId": "task-a71", "status": "Queued", "pollUrl": "/api/v1/exports/task-a71" }
```

**只查 `platform_audit_logs`**。`orgKey` 是过滤条件，不是"切库"指令；即使传了 `orgKey` 也不会去读 `org_eng` 的 `audit_logs`。导出走既有 `GET /exports/{taskId}`，24 小时有效。

**⑧ 系统管理员名单**

```json
// GET /sys/admins → 200
{
  "items": [
    { "userId": "u-9", "email": "ops@example.com", "displayName": "平台运维",
      "status": "Active", "grantedBy": "u-9", "grantedAt": "2026-01-01T00:00:00Z",
      "reason": "bootstrap", "revokedBy": null, "revokedAt": null }
  ]
}

// POST /sys/admins
{ "userId": "u-10", "reason": "新增平台值班管理员" }
// → 201
{ "userId": "u-10", "status": "Active", "grantedAt": "2026-12-02T09:10:00Z" }

// DELETE /sys/admins/u-10
{ "reason": "轮岗结束" }
// → 200 { "userId": "u-10", "status": "Revoked", "revokedAt": "2026-12-02T09:20:00Z" }
```

授予/撤销都写平台审计（`sysadmin.grant` / `sysadmin.revoke`），撤销时同一事务内自增该用户 `token_version` 并清 `orgctx` 缓存。**错误码**：`409 LAST_SYSADMIN_REMOVAL`（撤销后 Active 数为 0）、`409 SYSADMIN_SELF_REVOKE`（`userId == 当前操作者`）、`404 RESOURCE_NOT_FOUND`（用户不存在）。重复授予按幂等处理：已是 Active 则返回 200 与现有记录，不重复写审计；**不新增 `SYSADMIN_ALREADY_ACTIVE` 之类的错误码**。

**统一错误体（非系统管理员访问 `/sys/*`）**：

```json
// 403 —— 所有 /sys/* 端点的统一拒绝体（§4.6.1）
{
  "type": "https://scrinalis.example/problems/sysadmin-required",
  "title": "Forbidden",
  "status": 403,
  "code": "SYSADMIN_REQUIRED",
  "message": "该操作需要平台系统管理员权限",
  "traceId": "0af7651916cd43dd8448eb211c80319c"
}
```

注意：这里**不返回** `RESOURCE_FORBIDDEN`、不携带任何 `orgKey`/`userId`/资源标题，避免把"平台权限缺失"伪装成"某个资源无权"（§4.6.2 的对比表）。

#### 3.8.11 幂等键契约（**v2.0 新增，P1-9**）

03 号文档在 4 处强制要求前端发送 `Idempotency-Key`（创建类请求、自动保存重试、写操作规范、交付自检），而 v1.0 全文 0 次——后端不实现，前端发了也无效，网络重试仍会产生重复评论/重复页面，正是 PRD NFR-A6 与 AC-11-6 要防的场景。v2.0 定义完整契约。

**适用端点**（其余端点忽略该头，不报错——避免前端全局拦截器误加导致 400）：

| 端点 | 为什么需要 |
| --- | --- |
| `POST /orgs` | `CREATE DATABASE` 是不可重复的高成本动作，重复提交会建两个组织 |
| `POST /spaces/{spaceId}/pages` | 双击"新建"会产生两个同名页面（虽然后者会撞 `PAGE_TITLE_TAKEN`，但用户看到的是错误而非"已创建"） |
| `POST /pages/{pageId}/comments` | 网络重试产生重复评论（AC-14 的可见性 bug） |
| `PUT /pages/{pageId}/draft` | 自动保存重试；**同一编辑会话内未成功的重试复用同一 key，成功后换新键** |
| `POST /pages/{pageId}/attachments/init` | 重复 init 会产生孤儿上传记录 |
| `POST /orgs/{orgKey}/members/invite` | 重复邀请会重复发邮件 |
| `POST /pages/{pageId}/publish` | 重复发布会生成两个内容相同的版本（浪费存储且污染版本历史） |

**存储表**（落**平台库**，因为组织创建时组织库还不存在，且跨组织统计需要统一视图）：

```sql
CREATE TABLE idempotency_keys (
    key             varchar(64) NOT NULL,      -- 客户端生成的 UUID v7（与块 ID 同一生成器；不做格式强校验，只限长度）
    user_id         uuid        NOT NULL,       -- 作用域：同一 key 不同用户互不干扰
    endpoint        varchar(128) NOT NULL,      -- "POST /pages/{pageId}/comments"（路由模板，不含实际 ID）
    request_hash    bytea       NOT NULL,      -- 规范化请求体 + 路径参数的 SHA-256
    status          smallint    NOT NULL,       -- 10=InProgress 20=Completed 30=Failed
    response_status smallint    NULL,
    response_body   jsonb       NULL,           -- 成功后缓存，供重放返回同一结果
    created_at      timestamptz NOT NULL,
    expires_at      timestamptz NOT NULL,
    PRIMARY KEY (user_id, key)
);
CREATE INDEX ix_idem_expires ON idempotency_keys (expires_at);
```

**行为规则（四条，缺一条就会出问题）**：

1. **保留窗口 24 小时**。`expires_at = created_at + 24h`，后台任务每小时清理过期行。窗口内同 key 同 `request_hash` 返回**缓存的 `response_body`**（同一响应，含同一个新建资源 ID）。
2. **同 key 但 `request_hash` 不同 → `409 IDEMPOTENCY_KEY_REUSED`**。这是客户端 bug（复用了不该复用的键），必须显式报错而不是"当成新请求执行"——后者会让"我以为幂等其实执行了两次"。
3. **同 key 且请求仍在处理中（`status=InProgress`）→ `409 IDEMPOTENCY_IN_PROGRESS`**，响应带 `Retry-After: 1`。**不用 202 + 轮询**：这些端点的处理时间都在秒级，让客户端等 1 秒重试比引入一个轮询端点简单得多。
4. **`request_hash` 的计算必须包含路径参数**。`POST /pages/{pageId}/comments` 的 pageId 不同，即使 key 相同也是不同请求。只哈希 body 会把"给两个页面加同样内容的评论"误判为幂等重放。

**并发安全**：用主键 `(user_id, key)` 的插入冲突作为锁——`INSERT ... ON CONFLICT DO NOTHING` 成功者获得执行权，失败者读现有行并按其 `status` 走规则 1/3。**不要用先查后插**（两个并发请求会同时查到"不存在"然后都执行）。

**前端配合（这也是 §4.10.5 的一条）**：收到 `IDEMPOTENCY_KEY_REUSED` 时视为**契约错误**（说明前端复用了键），上报 `traceId` 给开发，**不静默当成功**；收到 `IDEMPOTENCY_IN_PROGRESS` 时按 `Retry-After` 重试，仍是同一个 key。

#### 3.8.12 附件直链的跨组织预期（**v2.0 补充，P2-6**）

`GET /attachments/{id}/content` 的路径不含 `orgKey`，v1.0 未写明"用户切组织后拿着旧标签页的附件 ID 访问"会怎样。按四层隔离会得到 404（安全），但**未写明预期，实现者可能写成"按附件 ID 跨库查"**——那就直接跨组织泄漏。v2.0 写死：

> **`GET /attachments/{id}/content` 只按当前会话组织的库解析，不得跨库查找。** 按 §5.4 ⑥ 的权威口径分流：附件 ID 属于**其他组织 / 已删除 / 不存在** → `404 RESOURCE_NOT_FOUND`；附件在本组织内存在但**当前用户无所属页面的 View 权** → `403 RESOURCE_FORBIDDEN`。403 只说明"存在但无权"，**响应体不含文件名、标题或任何区分性信息**，与 404 一样不泄漏内容。

对应验收（写进 M1 的验收清单）：切组织后访问旧附件直链 → 404；同组织内对无权附件的直链 → 403。两者都**不含任何内容字节**，且 `Content-Type` 与 `Content-Length` 也不返回（避免通过头部泄漏文件类型）。

#### 3.8.13 幂等与"202 任务"的边界

两者容易混：`Idempotency-Key` 保证**同一请求重试不产生重复资源**；`202 + taskId` 表达**任务已受理、结果稍后可得**。同一个端点可以两者都有（如 `POST /pages/{pageId}/copy` 超时转异步时），此时：

- 幂等键缓存的是"202 + taskId"这个响应，重试返回**同一个 taskId**（不是发起第二个复制任务）；
- 任务状态查询本身**不需要**幂等键——它是只读的。v2.1 起各模块的任务端点统一为各自资源下的 `.../tasks/{taskId}`：**超大 diff 用 `GET /pages/{pageId}/diff/tasks/{taskId}`（§3.8.4）**；导出沿用 `GET /exports/{taskId}`、导入沿用 `GET /imports/{taskId}`（既有约定，不改），**不再新增 `GET /jobs/{taskId}` 这种无归属的泛指端点**。

### 3.9 缓存策略

| 缓存对象 | 位置 | TTL | 失效时机 |
| --- | --- | --- | --- |
| 组织上下文快照（`orgctx:{userId}:{orgId}:{isSysAdmin}`） | 内存/Redis | 60 s | 成员移除、角色变更、组织状态变更、系统管理员撤销 → 主动删（§2.4.5、§2.4.6） |
| 系统管理员身份（`sysadm:{userId}`） | 内存/Redis | 60 s | 授予/撤销系统管理员 → 主动删（§2.2a） |
| **平台默认组织（`defaultorg`）** | 内存 | 60 s | `POST /sys/orgs/{orgKey}/set-default` 或 `suspend` 自动迁移 → 主动删（§2.2a.3、§2.6） |
| 会话版本号（`tokver:{userId}`） | 内存/Redis | 60 s | 撤销会话 / 撤销系统管理员 / 停用用户 → 主动删（§3.2.1） |
| 组织注册表（`orgs:{orgId}`） | 内存 | 5 min | 组织状态变更 → 主动删 |
| 空间权限快照（`perm:{orgId}:{spaceId}`） | Redis | 5 min | 任何授权变更 → 删该空间键 |
| 页面祖先链（`chain:{orgId}:{pageId}`） | Redis | 10 min | 页面移动 → 删该子树 |
| 空间目录列表 | 不缓存 | — | 需按用户权限个性化，缓存收益低 |

**一条原则**：**凡是"安全相关"的缓存，必须有主动失效路径，不能只靠 TTL。** 权限缓存 TTL 5 分钟意味着"撤销权限后最多 5 分钟仍可访问"，而 AC-13-8 要求"权限撤销后下次请求收到 403"——所以授权变更必须主动删键。TTL 只是兜底（防止漏删导致永久不生效）。

**缓存穿透**（查不存在的 pageId 反复打库）：不存在的 ID 也缓存一个空标记（短 TTL 30 秒）。但注意这本身会形成"ID 枚举探测"的信息泄露风险——空标记的响应必须按 §5.4 ⑥ 的权威口径区分：跨组织/不存在返回 404、同组织内无权返回 403，两者**除 `code` 外信息量完全一致**（都不含标题/内容/区分性字段），不能让缓存命中和未命中给出不同的错误文案。PRD AC-28-2 也要求跨组织访问"响应体不含 B 页面的标题或正文"。

### 3.10 限流、日志与可观测性

#### 3.10.1 限流（三档）

| 档位 | 键 | 阈值（建议初值） | 适用 |
| --- | --- | --- | --- |
| 账号档 | `user_id` | 全局 600 rpm | 已登录接口 |
| IP 档 | `client_ip`（取 XFF 最左可信跳） | 60 rpm | 未认证接口（登录、注册、验证） |
| 组织档 | `org_id` | 3000 rpm + 导出/搜索独立限流额度 | 防单组织拖垮平台（NFR-A7） |

用 ASP.NET Core 内置 `RateLimiter`（.NET 7+ 的 `AddRateLimiter` + 分片固定窗口/滑动窗口）。**组织档单独做的理由**：NFR-A7 明确要求"按组织维度限流（防单组织拖垮平台），达到阈值返回明确错误而非静默排队"——所以组织档触发时返回 `429` + `Retry-After`，不能把请求排队。

**XFF 的取法**：只在已知的代理层（Nginx/网关）存在时启用 `ForwardedHeaders`，且 `KnownProxies` 必须显式配置。否则客户端可以伪造 `X-Forwarded-For` 绕过 IP 限流（这是最容易漏的安全细节）。

#### 3.10.2 结构化日志与追踪

用 `Microsoft.Extensions.Logging` + OpenTelemetry（`OpenTelemetry.Extensions.Hosting` + `OpenTelemetry.Instrumentation.AspNetCore`）。

**日志的作用域字段**（每个请求都要有）：

```
trace_id        ← CorrelationId 中间件生成，响应头 X-Trace-Id 回给前端（NFR-O1）
user_id / org_id / org_key
route, method, status, duration_ms
```

**NFR-O1 要求"保存失败/冲突/权限拒绝都要产生可定位的追踪标识，但界面不展示内部错误码细节"。** 实现上：错误响应体里放 `traceId`（供用户报障），不放堆栈、不放库名、不放 SQL。日志里放完整信息（含堆栈），用 `trace_id` 关联。这是"给用户一个能说出口的编号，给自己一个能看到全貌的入口"。

**日志禁止项（NFR-S8，写进代码规范）**：
- 不记密码、令牌、Cookie；
- 不记页面正文（只记 `pageId` 与内容哈希）；
- 不记附件内容；
- 错误响应不回显 SQL、表名、文件路径、堆栈。

实现手段：一个 `SensitiveDataScrubber`（自定义 `ILogStateFormatter`）+ 评审清单。不要指望"记得不写"——要在类型层面让"正文"根本进不了日志参数（应用服务的日志方法签名只接受 ID 与标量）。

#### 3.10.3 指标（最小集）

| 指标 | 用途 |
| --- | --- |
| `http_request_duration`（按 route 标签） | 对齐 NFR-P1~P4 |
| `db_connection_pool_used`（按组织库） | 发现单组织连接耗尽 |
| `db_command_duration`（按 operation） | 慢查询定位（分库下必须带 org 标签） |
| `search_query_duration` / `search_zero_results` | 搜索质量与性能 |
| `job_queue_depth` / `job_failure_count` | 后台任务健康（导出、建库、清理） |
| `org_provisioning_failures` | 建库失败告警 |
| `attachment_upload_failures` | 上传链路健康 |

**分库下指标必须带 `org` 标签**，否则"某个组织慢"查不出来。但要注意基数：组织数多时标签基数爆炸。折中：`org` 标签只打在 `db_command_duration` 与 `job_queue_depth` 上，且对组织数 > 100 的部署降级为"按实例聚合 + 抽样"。这是可观测性在分库场景下必须做的取舍。

#### 3.10.4 健康检查与故障影响面

`GET /health/live`：进程存活（不查库）。
`GET /health/ready`：查平台库连通 + 缓存连通。
**不查每个组织库**——那会让健康检查变成"一个组织库挂了整个服务不可用"，违背 NFR-A1 的"单库故障只影响该组织"。

对组织库的探测器单独做，由后台任务周期性检查，失败时把组织状态置 `Suspended` 并告警（这才是"影响面隔离"的正确实现方式）。

---


## 四、前端设计（Angular 集成契约）

> 本章只写到**集成契约**深度：前端能独立开发、能与后端对接、能联调通过所需要的最小规格。页面视觉、组件拆分、交互细节由《03 UI 规格》另出。

### 4.1 技术栈与版本

| 项 | 建议 | 依据 |
| --- | --- | --- |
| Angular | **v22**（Active，2026-06-03 发布） | v21 已进入 Active 末期，v22 与 v20 LTS 的写法差异主要在 Signals 与模板控制流，新项目直接上 Active 更省后续迁移 |
| 语言 | TypeScript 5.9+，`strict: true` | 契约靠类型守住，不靠约定 |
| 组件形态 | **Standalone Components**，不生成 NgModule | Angular 15 起为默认方向，减少模块壳 |
| 变更检测 | **Signals + `OnPush` + `zoneless` 试运行** | zoneless 是 v22 的稳定能力，可省掉 zone.js 的隐式刷新 |
| 状态管理 | **Signals 自管，不引入 NgRx** | 见 4.4 |
| 路由 | Angular Router（`provideRouter`） | 内置 |
| HTTP | `provideHttpClient(withInterceptors([...]))` | 拦截器承载认证与错误归一 |
| 富文本编辑器 | 自研或第三方（**由前端选型，本文只约束数据格式**） | 后端只认块模型，见 3.5 |
| 表单 | Reactive Forms | 与 Signal 兼容性好 |

版本策略：跟 Angular 的 6 个月一个主版本、12 个月 LTS 窗口走；每个主版本升级窗口预留 1 个迭代（**不要跨两个主版本再升**，成本会翻倍）。

### 4.2 项目结构建议

```
src/
  app/
    core/                     # 单次实例，全局只此一份
      auth/                   # 认证与会话
        auth.service.ts       # 登录/刷新/登出/组织切换
        token.store.ts        # access token 仅存内存
        auth.interceptor.ts   # 带 token + 401 单飞刷新
      org/
        org-context.service.ts# 当前组织（signal）
        org.guard.ts          # 无可用组织时跳默认组织入口 /auth/welcome
      http/
        api-base.ts           # baseUrl + 统一前缀
        error.interceptor.ts  # problem+json → 统一错误模型
        paging.ts             # 分页入参/出参类型
      realtime/               # 轮询调度（4.7）
      ui/                     # 无业务语义的展示组件
    features/                 # 按业务域切，惰性加载
      welcome/                # #4 默认组织入口（原 org-select，v2.3 改名）
      space/
      page/
        page-view/
        page-edit/
      comment/
      search/
      attachment/
      admin/                  # 组织管理、成员、组、审计
      sys/                    # 平台控制台（系统管理员；独立懒加载根 #52–#57）
    shared/
      models/                 # 与后端 DTO 一一对应的 interface
      pipes/ directives/
  environments/
```

约束三条：

1. **`features/*` 之间不互相 import**，跨域能力放 `core` 或 `shared`。否则前端会复刻后端"耦合"的老路。
2. **`core/` 不允许 import `features/`**。依赖方向单向：`features → core/shared`。
3. **`shared/models/` 由 OpenAPI 生成，不手写**。后端开 `Swashbuckle`，前端 `openapi-typescript` 生成 `api-schema.d.ts`，CI 里比对生成结果，后端改了契约前端不跟着改就编译失败。这是"前后端分离"能长期不烂掉的唯一低成本办法。

### 4.3 路由结构（v2.0 改写，复核报告 P1-2）

**本节是路由骨架与策略说明，已按 03 §2.3 的 **56 条（55 个页面落点 + `**` 兜底重定向）**逐条核对。完整清单（含每条参数名与页面名）的唯一事实源仍是 03 号文档 §2.3；下面的编号列表只为核对落点是否齐全，若与 03 冲突以 03 为准。** v1.0 在这里列了约 20 条路径、03 旧版列了 50 个页面落点，两套前缀不同（`/orgs/:orgKey` vs `/o/:orgKey`）、四条入口路径也不同——同一批交付的两份文档给出两套路由，实现者只能二选一，守卫作用域和懒加载边界随之全部错位。v2.0 的处理是：**路径体系采 03 的**；v2.1 补齐了原骨架缺失的 #5–#8、#10、#14、#17–#26、#30–#34、#47–#51 等条目；**v2.2 删除已下线的 #39「存储用量」，新增 #52–#57 六条 `/sys` 平台控制台路由，编号保留原值、不复用 #39**；**v2.3 把 #4 由 `/auth/register/organization`（组织选择／新建）改为 `/auth/welcome`（默认组织入口），编号与 M 级不变，总数仍 56 条**。

**路径体系（权威）**：

```
/                     → 分流重定向：无会话 → #1；有会话 → 调 GET /me/home 落默认空间；
                        无成员关系 → #4；系统管理员无组织 → /sys。**不再有"最近组织"分支**（v2.3）

#1  /auth/login                                  # 登录
#2  /auth/register                               # 注册（不含组织）
#3  /auth/verify-email                          # 邮箱验证（?token=）
#4  /auth/welcome                              # 默认组织入口（不再是组织选择页；v2.3）
                                               # API：GET /me/home（可选 GET /me/org-invitations）
#5  /auth/accept-invite                         # 接受邀请
#6  /auth/forgot-password                       # 找回密码
#7  /auth/reset-password                        # 重置密码
#8  /unsupported-browser                        # 浏览器不支持（A 级独立页）
#9  /orgs                                       # 组织列表与切换（显式入口，非登录落点）
#10 /orgs/new                                   # 新建组织
#11 /o/:orgKey/home                            # 组织主页（含「我的草稿」入口 #35）
#12 /o/:orgKey/onboarding                      # 组织初始化引导（固定 4 步，§3.8.2）
#13 /o/:orgKey/spaces                          # 空间目录
#14 /o/:orgKey/spaces/new                      # 新建空间
#15 /o/:orgKey/spaces/:spaceKey                # 空间首页 + 侧栏页面树
#16 /o/:orgKey/spaces/:spaceKey/pages/:pageId  # 页面主界面（按 ID 寻址，改名不改 URL）
#17 …/pages/:pageId/edit                        # 编辑器（20s /head 轮询、冲突处理）
#18 …/pages/:pageId/history                     # 版本历史
#19 …/pages/:pageId/history/compare             # 版本对比（?from=&to=）
#20 …/pages/:pageId/attachments                 # 附件管理（分片 + 断点续传）
#21 …/pages/:pageId/restrictions                # 页面权限
#22 /o/:orgKey/spaces/:spaceKey/permissions     # 空间权限
#23 /o/:orgKey/spaces/:spaceKey/settings        # 空间设置（归档 / 删除）
#24 /o/:orgKey/spaces/:spaceKey/templates       # 空间模板库
#25 /o/:orgKey/spaces/:spaceKey/trash           # 空间回收站
#26 /o/:orgKey/spaces/:spaceKey/archive         # 空间归档视图（tree?includeArchived=true）
#27 /o/:orgKey/search                           # 搜索（游标 + withTotal）
#28 /o/:orgKey/templates                        # 组织模板库
#29 /o/:orgKey/labels                           # 标签管理
#30 /o/:orgKey/labels/:tag                      # 标签页
#31 /o/:orgKey/favorites                        # 收藏
#32 /o/:orgKey/recent                           # 最近访问 / 最近编辑
#33 /o/:orgKey/notifications                    # 通知中心
#34 /o/:orgKey/workbox                          # 待办与提及队列
#35 /o/:orgKey/drafts                           # 我的草稿（跨空间聚合）
#36 /o/:orgKey/admin/members                    # 成员管理
#37 /o/:orgKey/admin/groups                     # 组管理
#38 /o/:orgKey/admin/groups/:groupId            # 组详情
#40 /o/:orgKey/admin/audit                      # 审计日志（CSV 导出见 §3.8.2）
#41 /o/:orgKey/admin/settings                   # 组织设置（PATCH /orgs/{orgKey}）
#42 /o/:orgKey/admin/trash                      # 组织回收站
#43 /o/:orgKey/settings/profile                 # 个人设置·资料
#44 /o/:orgKey/settings/notifications           # 个人设置·通知偏好
#45 /o/:orgKey/settings/preferences             # 个人设置·偏好
#46 /o/:orgKey/settings/data                    # 个人设置·数据与账号
#47 /o/:orgKey/import                           # 导入（202 + taskId）
#48 /o/:orgKey/forbidden                        # 无权访问（403 落点，不泄露标题）
#49 /o/:orgKey/not-found                        # 内容不存在（404 落点）
#50 **                                          # 兜底重定向（无独立页面落点）
#51 /o/:orgKey/provisioning                     # 组织初始化等待（3s 轮询 status）
#52 /sys                                        # 平台控制台总览（T+1 指标）
#53 /sys/orgs                                   # 跨组织列表（筛选 / 游标分页）
#54 /sys/orgs/:orgKey                           # 组织详情（元信息 + 统计 + 最近平台审计）
#55 /sys/users                                  # 平台用户列表（筛选 / 游标分页）
#56 /sys/audit                                  # 平台审计日志（筛选 / 导出）
#57 /sys/admins                                 # 系统管理员名单（授予 / 撤销）
```
（#17–#21 中的 `…` 代表公共前缀 `/o/:orgKey/spaces/:spaceKey/pages/:pageId`。**共 56 条：55 个独立页面落点 + `**` 一条重定向规则**。原 #39 已随存储用量功能删除，编号不复用，因此编号在 38 与 40 之间留空；#52–#57 是 v2.2 新增的 `/sys` 平台控制台；**#4 在 v2.3 改为 `/auth/welcome`，它不再是组织选择页——该页只调 `GET /me/home` 并据此重定向，不提供"跳过 / 创建组织"分支**。`/sys/**` 只对 `isSystemAdmin=true` 的用户开放，非系统管理员统一 403 `SYSADMIN_REQUIRED`。）

**与 v1.0 的差异对照（供 03 校验自己已按 03 §2.3 实现、无需再改）**：

| 语义 | v1.0（02 旧） | v2.0（采 03 §2.3） |
| --- | --- | --- |
| 登录 | `/login` | `/auth/login` |
| 注册 | `/register` | `/auth/register` |
| 邮箱验证 | `/verify?token=...` | `/auth/verify-email?token=...` |
| 组织选择 | `/org-select` | **v2.3 起不存在"组织选择页"**：登录后按 `GET /me/home` 直接落默认空间；`/auth/welcome`（#4）只在无可用成员关系或需要看邀请时出现 |
| 组织上下文前缀 | `/orgs/:orgKey` | `/o/:orgKey` |
| 个人设置 | `/orgs/:orgKey/me` | `/o/:orgKey/settings` |

**五条路由规则**：

- **页面 URL 用 `pageId`**（与后端 3.8 一致）。Confluence 的做法是标题在 URL 里，改名就改 URL、就得做重定向链；用 ID 直接免掉这一类问题，标题只出现在浏览器标题与面包屑。这条不受前缀变更影响。
- **`:orgKey` 只做展示与一致性校验**，前端不从它推断组织、后端也不据此选库（2.4）。若当前会话的组织与 `orgKey` 不符，后端返回 `403 ORG_MISMATCH`，前端跳 `/orgs`（组织列表与切换页），**不再跳旧的 `/org-select`**——那个路径在 v2.0 已不存在。
- **组织级守卫**：进 `/o/:orgKey/**` 前，`org.guard` 校验本地 org context 存在且与 URL 一致，否则跳 `/orgs`。守卫只做前端体验，**不做安全判断**。
- **`features` 惰性加载**：`loadChildren` 按域懒加载，首屏不加载编辑器与后台管理。`/auth/**`、`/o/:orgKey/**`、`/sys/**` 是三个独立的懒加载根，前两者不加载平台控制台代码，`/sys/**` 也不加载组织内容域代码。
- **`/sys` 平台守卫**：`sys.guard` 校验 `GET /me` 的 `isSystemAdmin === true`，否则跳 `/o/{lastOrgKey}/forbidden` 或 `/orgs`；它同样**只做前端体验**，真正的边界是后端 `/sys/*` 的 `403 SYSADMIN_REQUIRED`。`/sys/**` 是第三个独立懒加载根，不加载组织业务域代码。
- **前端路径前缀与 API 路径前缀不必相同**（v2.0 新增，防误解）。`/o/:orgKey` 与后端 `/api/v1/orgs/{orgKey}` 用的是**同一个 `orgKey` 值**，但两套前缀各自为政：前者是浏览器可分享地址（短、稳定、可手工输入），后者是服务端资源定位（带版本号 `v1`，便于将来加版本而不影响已分享的链接）。**不要为了"统一"把前端路由改成 `/api/v1/...`，也不要把 API 改成 `/o/...`。** 两者的 `:orgKey` 参数名保持 camelCase 一致，是它们唯一的耦合点。

**为什么采 03 而不是本文的旧版**：03 §8.1 第 1 条明确要求「严格按 2.3 的 **56 条（55 个页面落点 + `**` 兜底重定向）**逐条实现，路径、参数名、页面名一字不改」，前端生成 AI 必然按 03 落地；03 的路由也更完整（含模板、标签、回收站、引导、设置四组页面落点，正是 P1-6 里缺载体的那几项）。本节只保留骨架与策略说明，**不复制第二份完整路径表**，避免两份文档继续维护两套路径。**v2.2 起 03 的 §2.3 也必须同步为 56 条：删除 #39、追加 #52–#57，否则前端会少生成整个 `/sys` 控制台；v2.3 起 03 的 #4 必须同步改名 `/auth/welcome` + 「默认组织入口」，并删除任何"组织选择 / 暂不选择"的页面描述与 API 依赖。**

### 4.4 状态管理选型：Signals，不引入 NgRx

判断依据是**这份应用里有多少"跨组件共享的可变状态"**，而不是"项目大不大"。

实际盘点，全局状态只有四项：

| 状态 | 归属 | 生命周期 |
| --- | --- | --- |
| 当前用户（id/name/avatar） | `AuthService` | 会话 |
| 当前组织（orgId/orgKey/角色/权限摘要） | `OrgContextService` | 会话 + 切换时变更 |
| 会话有效性与刷新中标志 | `TokenStore` | 会话 |
| 界面偏好（侧栏宽度、主题） | `PreferencesService` | 本地存储 |

页面内容、空间树、评论列表等**都是页面级状态**，属于对应 feature 内部，不该进全局 store。在这种分布下引入 NgRx 的收益是负数：多一层 action/reducer/effect 的间接，换来的是要维护的样板代码，而 Signals 本身就是细粒度响应式原语，`computed()` 天然承担派生状态。

写法约束：

```ts
// core/org/org-context.service.ts
@Injectable({ providedIn: 'root' })
export class OrgContextService {
  private readonly _org = signal<OrgContext | null>(null);
  readonly org = this._org.asReadonly();
  readonly canManageOrg = computed(() =>
    this._org()?.role === 'Admin' || this._org()?.role === 'Owner');

  setOrg(next: OrgContext | null) { this._org.set(next); }
}
```

**只有 `set()` 能改 signal，外部拿到的是 `asReadonly()`**。这条约束等价于 NgRx 的"只有 reducer 能改 state"，但不需要 reducer。

反面做法（明确禁止）：把页面数据塞进全局 signal、用 `effect()` 做本可以在组件里做的事、用 signal 做事件总线。这三件事一旦发生，就该重新审视是不是该上 store——但结论仍是先把这三件事修掉，而不是加 NgRx。

### 4.5 认证流（前端侧）

access token **只存内存**，refresh token 由后端写入 `HttpOnly` Cookie，前端**永远不读它**（3.2 已定）。前端因此完全不知道 refresh token 的存在，也无法把它写到 localStorage。

```ts
// 简化示意
login(email, password) → POST /api/v1/auth/login
  → 响应体 { accessToken, expiresIn, user, orgs[], defaultOrgKey, isSystemAdmin, next? }
  → tokenStore.set(accessToken)          // 仅内存
  → 若 isSystemAdmin === true 且 orgs.length === 0 → 跳 /sys（系统管理员无组织也可进控制台）
  → 否则一律跳 /auth/welcome（#4），由 GET /me/home 决定落到哪个组织的哪个空间
    （v2.3：不再有"无组织 → 组织选择页"的分支）
```

刷新用"单飞"（single-flight）：并发的多个 401 只触发一次刷新，其余请求挂起等同一个刷新结果。**不做"每个 401 各自刷新"**——那会引发刷新风暴，且 refresh token 轮换时互相把对方作废。

```ts
private refreshing: Promise<string> | null = null;

refreshOnce(): Promise<string> {
  this.refreshing ??= this.http.post<RefreshResp>('/api/v1/auth/refresh', {}, { withCredentials: true })
    .pipe(map(r => { this.tokenStore.set(r.accessToken); return r.accessToken; }),
          finalize(() => this.refreshing = null),
          shareReplay(1))
    .toPromise() as Promise<string>;
  return this.refreshing;
}
```

401 拦截器逻辑（这是简版，**完整五分支顺序以 §4.10.1 为准**，实现在那里逐行照抄）：

```
收到 401
  ├─ ① code === 'ORG_CONTEXT_STALE' → 不刷新，POST /auth/org-context {orgKey} 拿新 accessToken 后重放一次；仍 401 → ⑤
  ├─ ② 该请求已 retried → 不再重试，走 ⑤（避免刷新-重放-再 401 的死循环）
  ├─ ③ 请求本身是 /auth/login 或 /auth/refresh → 不刷新，走 ⑤（不能自己调自己）
  ├─ ④ code === 'AUTH_TOKEN_EXPIRED' 或带过 Bearer 却无 code → refreshOnce()，成功则重放并置 retried
  └─ ⑤ 登出：清 tokenStore、清 org context、跳 /auth/login?returnUrl=<当前 URL>
```

**`withCredentials: true` 必须开**（否则 refresh cookie 不随请求发出）；同时后端 CORS 必须 `AllowCredentials()` 且不能用 `AllowAnyOrigin()`——两者互斥，这是最常踩的坑。

登出：`POST /api/v1/auth/logout` 让后端清 cookie + 作废会话；前端清内存 token 与本地 org context。**即使请求失败也要清前端本地状态**。

### 4.6 错误码与错误模型（v2.0 重写，复核报告 P1-4）

**本节是错误契约的权威定义，前端与 03 号文档一律向此对齐。** 复核报告 P1-4 指出 v1.0 与 03 在这三项上完全相反：**码形**（02 大写下划线 `PAGE_TITLE_TAKEN` vs 03 点分小写 `page.title.duplicate`）、**`message` 语义**（02 中文面向用户 vs 03 英文面向开发者且禁止展示）、**前端职责**（02 只对少数码做分支、未给清单 vs 03 要求全量映射）。三项都采本文（02）的定义，理由在 §4.6.4。**v2.0 把"少数"变成可执行的 A 档清单**（§4.6.2，v2.2 为 20 条）——v1.0 只说"前端只对一部分码分支"，没说是哪些，这才是真正会让前端做全量映射的原因。

#### 4.6.1 统一错误体

后端所有错误响应都用 `application/problem+json`（RFC 9457 形态），前端拦截器归一成 `ApiError`：

```ts
export interface ApiError {
  status: number;          // HTTP 状态
  code: string;            // 业务码，大写下划线，如 PAGE_TITLE_TAKEN
  message: string;         // 面向用户的中文文案，可直接展示（后端下发）
  traceId?: string;        // NFR-O1：报障时给用户看这个
  fieldErrors?: Record<string, string>;   // 字段级错误：字段名 → 中文文案
  details?: unknown;       // 结构化补充信息，按 code 各自定义
}
```

**四条不可协商的约定：**

1. **`code` 一律大写下划线（SCREAMING_SNAKE_CASE），永不含运行时 ID、不含点、不含版本号。** 判定标准很简单：前端要能对 `code` 写 `switch`。所以 `PAGE_RESTRICTION@{node.Id}`（v1.0 的第三种格式）必须改成固定码 `PAGE_RESTRICTION_DENIED`，受限节点放进 `details.restrictedNodeId`。同理，任何"XXX@{id}"形态的码都是设计错误。
2. **`message` 是面向用户的中文文案，由后端下发，可直接展示。** 它不是给开发者的英文描述；需要给开发者看的诊断信息放 `traceId` + 服务端日志（3.10.2）。**这是本节与 03 §1.7 相反的第二项，以本节为准。**
3. **`code` 用于分支，`message` 用于默认展示。** 前端只对下表列出的码写专门逻辑；表外的码一律落到 `ErrorPresenter` 的默认 toast，展示 `message` 原文。**前端不维护 code → 中文文案映射表**——那会变成一份必须与后端同步的第二事实源（03 §7.7 要求的映射表在 v2.0 取消，见 §4.10.4）。
4. **新增码不得破坏前端**：前端拦截器对未知 `code` 的兜底必须是「展示 `message`」而不是抛异常或显示"未知错误"；`switch` 必须有 `default` 分支。这条让后端可以在不改前端的前提下加码。

#### 4.6.2 全局错误码表（HTTP 状态 → 码 → 前端行为）

**分三档：A 类是前端必须写专门逻辑的（20 条）；B 类是表单／字段级与资源状态冲突的（12 条，其中 10 条带 `fieldErrors`、2 条带 `details`）；C 类是只需展示 `message`、前端不写逻辑的（代表 9 条）。A20 / B12 / C9 = 41。**

**A. 前端必须分支的码**

| code | HTTP | 前端行为 | 后端出处 |
| --- | --- | --- | --- |
| `AUTH_INVALID_CREDENTIALS` | 401 | 表单内提示，不跳转、不清空输入 | 3.2.2 |
| `AUTH_TOKEN_EXPIRED` | 401 | 触发单飞刷新后重放（§4.10.1） | 3.2.1 |
| `AUTH_REFRESH_INVALID` | 401 | 刷新失败，清内存 token，跳 `/auth/login?returnUrl=` | 3.2.3 |
| `ORG_CONTEXT_STALE` | 401 | **不刷新**，调 `POST /auth/org-context` 拿新 `accessToken` 后重放一次（§4.10.1、§3.8.1） | 2.4.2 |
| `ORG_CONTEXT_MISSING` | 401 | 重新获取 org context；仍无则跳 `/orgs` | 2.4.5 |
| `ORG_MISMATCH` | 403 | 跳 `/orgs`（组织列表与切换页） | 2.4.4 |
| `ORG_UNAVAILABLE` | 403 | **一个码 + `details.state` 一套状态**（v2.1 统一，03 同步）：`PROVISIONING` → "组织正在初始化"页 + 3s 轮询 `/orgs/{orgKey}/status`；`DISABLED` → 只读横幅 + 写操作全禁用 + 提示联系管理员；`READONLY` → 只读横幅、写操作禁用（可读不可写、可导出）。旧码 `ORG_DISABLED` / `ORG_READONLY` / `ORG_PROVISIONING` 全部作废 | 2.6 / P2-7 |
| `NOT_A_MEMBER` | 403 | 提示"你不是该组织成员"；组织内请求跳 `/orgs`，**`GET /me/home` / `PATCH /me` 的同类错误跳 `/auth/welcome`**（v2.3） | 3.3.2、3.8.1 |
| `PERMISSION_DENIED` | 403 | 提示无权限；**不展示对象标题**（后端也不给，§5.4⑥） | 3.3.2 |
| `PAGE_RESTRICTION_DENIED` | 403 | 提示"该页面限制了访问范围"；`details.restrictedNodeId` 用于「申请权限」入口 | 3.3.2 |
| `RESOURCE_NOT_FOUND` | 404 | 提示 + 返回上级；**只用于"不存在 / 跨组织 / 已删除"三种情形**（§5.4⑥） | 3.3.2、5.4⑥ |
| `RESOURCE_FORBIDDEN` | 403 | 提示"无权访问"且**不展示对象标题**；同组织内资源存在但无相应动作权时使用（与 404 的信息量对齐，只多一个"存在但无权"的语义）（§5.4⑥） | 3.3.2、5.4⑥ |
| `SYSADMIN_REQUIRED` | 403 | **平台级权限缺失**：当前账号不是 Active 系统管理员。前端隐藏 `/sys` 入口、跳 `/orgs`（或 `/o/{lastOrgKey}/forbidden`）；**不指向任何具体资源**，不要与 `RESOURCE_FORBIDDEN` 混用（§3.8.10） | 3.8.10、4.6.3 |
| `LAST_SYSADMIN_REMOVAL` | 409 | 撤销/禁用最后一个 Active 系统管理员被拒；提示"平台至少保留一名系统管理员"，阻断操作 | 2.2a、3.8.10 |
| `SYSADMIN_SELF_REVOKE` | 409 | 系统管理员试图撤销自己；提示"不能撤销自己的系统管理员身份"，阻断操作 | 2.2a、3.8.10 |
| `PAGE_VERSION_CONFLICT` | 409 | 弹冲突解决面板（§4.6.5） | 3.8.4 |
| `IDEMPOTENCY_IN_PROGRESS` | 409 | 按 `Retry-After` 等待后重用同一 key 重发（§3.8.11） | 3.8.11 |
| `IDEMPOTENCY_KEY_REUSED` | 409 | 提示"该操作已提交过"，不重试（同一 key 换了 body，是前端 bug） | 3.8.11 |
| `UPLOAD_CHECKSUM_MISMATCH` | 422 | 该分片整块重传（§3.7.3） | 3.7.3 |
| `RATE_LIMITED` | 429 | 按 `Retry-After` 倒计时禁用提交按钮 | 3.10.1 |

**B. 唯一性冲突与字段级校验（`fieldErrors` 必须带）**

| code | HTTP | 涉及对象 | 前端行为 |
| --- | --- | --- | --- |
| `ORG_KEY_TAKEN` | 409 | 组织 `orgKey` | 挂在 `orgKey` 字段下的错误提示 |
| `SPACE_KEY_TAKEN` | 409 | 空间 `spaceKey` | 挂在 `spaceKey` 字段下 |
| `PAGE_TITLE_TAKEN` | 409 | 同父级下的页面标题 | 挂在标题字段下 + 提示"同级下已有同名页面"，并给「打开已有页面」链接（`details.existingPageId`） |
| `LABEL_KEY_TAKEN` | 409 | 标签 `labelKey` | 挂在标签名输入框下 |
| `GROUP_NAME_TAKEN` | 409 | 用户组名 | 挂在组名字段下 |
| `EMAIL_TAKEN` | 409 | 注册/邀请邮箱 | 挂在邮箱字段下 |
| `MEMBERSHIP_EXISTS` | 409 | 重复添加成员 / 重复接受邀请 | 行级提示"已在组织中"，不阻断整表提交（v2.1 与 §3.8.9 统一为 409） |
| `LAST_ADMIN_REMOVAL` | 409 | 移除最后一名 Admin | 阻断操作，提示"组织至少保留一名管理员" |
| `LAST_MANAGER_REMOVAL` | 409 | 移除空间最后一名 Manage | 阻断操作（AC-13-6） |
| `SPACE_KEY_REQUIRED_ON_RESTORE` | 409 | 恢复空间时原 key 已被占用 | 弹输入框要求新 key 后重试（**v2.1 统一为 409**，与 §3.8.9 一致） |
| `LAST_ORG_MEMBERSHIP` | 409 | 移除/退出后用户 Active 成员关系为 0（**v2.3 新增**，第 11 条） | 阻断操作；提示"至少保留一个组织，可先加入或创建组织"；`details.action` 给 `invite` / `create` 两个可点入口 |
| `DEFAULT_SPACE_PROTECTED` | 409 | 删除组织的默认空间（`spaces.is_default = true`）（**v2.3 新增**，第 12 条） | 阻断删除；弹窗提示"请先将其他空间设为默认"，并提供"去选择默认空间"按钮（调 `set-default`）；`details.spaceKey` 给出当前默认空间 |

**B 档内部的两小类（v2.3 明确，避免"B 档必须带 `fieldErrors`"被机械执行）**：

- **前 10 条是唯一性/字段级校验**：必须带 `fieldErrors`，key 与请求体字段名一致（`orgKey`、`spaceKey`、`title`、`labelKey`、`name`、`email`）。
- **后 2 条（`LAST_ORG_MEMBERSHIP`、`DEFAULT_SPACE_PROTECTED`）是资源状态冲突**：没有对应输入框，带的是 `details`（`action` / `spaceKey` 等）。把它们放进 B 档是因为"前端要做的是行级/按钮级阻断与引导"，而不是 A 档的跳转/刷新/开面板。


**`RESOURCE_FORBIDDEN`（403）不进 B 档**：它是 A 档条目——前端拿到后除展示 `message` 外还要做"不展示标题"的处理（且需与 `RESOURCE_NOT_FOUND` 分流），已列在上表。

**`SYSADMIN_REQUIRED` 与 `RESOURCE_FORBIDDEN` 的区别**（v2.2 必须写进契约测试）：

| 维度 | `SYSADMIN_REQUIRED` | `RESOURCE_FORBIDDEN` |
| --- | --- | --- |
| 语义 | 缺少**平台级身份**，与具体资源无关 | 有组织成员身份，但**对某个具体资源**缺动作权 |
| 作用域 | `/sys/*` 全部端点，以及 `/sys` 控制台的前端路由守卫 | 组织内以 ID 寻址的读/写端点 |
| 是否泄漏资源存在性 | 不涉及具体资源 | 只暴露"同组织内存在但无权"这一个布尔事实 |
| 前端动作 | 隐藏 `/sys` 入口、跳平台无权页；不重试 | 提示"无权访问"，不展示标题；不重试 |
| 能否用 `RESOURCE_FORBIDDEN` 代替 | **不能**——把"不是系统管理员"说成"资源无权"会让前端误以为换一个资源就能访问 | **不能**——把"页面无权"说成"平台权限缺失"会误导用户去申请系统管理员 |

**唯一性的判定范围与软删除例外**：`PAGE_TITLE_TAKEN` 只在**同一父级下未删除的页面**内判重（软删除的页面不占用标题）；`SPACE_KEY_TAKEN` / `ORG_KEY_TAKEN` 对**已归档空间/已解散组织**同样占用 key（因为恢复功能依赖原 key，见 `SPACE_KEY_REQUIRED_ON_RESTORE`），这条要在实现时用 `UNIQUE` 索引的自然行为（不排除软删除行）而不是应用层过滤来保证。

**C. 只展示 `message`、前端不写逻辑的码（这一档只列代表，实现可持续增加）**

`UNKNOWN_BLOCK_TYPE`（422）、`BLOCK_MODEL_INVALID`（422）、`INCLUDE_CYCLE`（422）、`INVALID_SORT`（400）、`INVALID_CURSOR`（400）、`PAGE_SIZE_EXCEEDED`（422）、`IMPORT_FORMAT_UNSUPPORTED`（422）、`TEMPLATE_NOT_FOUND`（404）、`ONBOARDING_STEP_INVALID`（422）。

**`RESOURCE_FORBIDDEN`（403）也不进 C 档**：它需要前端写专门逻辑（无标题提示 + 与 404 的分流），因此固定在 A 档；C 档只放"前端除了展示 `message` 无事可做"的码。

**C 档不是"不重要"，而是"前端的正确反应就是展示后端文案"。** 例如 `INCLUDE_CYCLE` 的 message 是「不能引用自己或自己的子页面，会形成循环引用」——这句话比前端自己拼的"引用失败"准确得多，前端没有任何判断需要做。反过来说，如果某个码需要前端做**非展示**的事（跳页、重试、打开面板、禁用按钮），它就必须进 A 档。

#### 4.6.3 三类错误的边界（避免"什么都塞进 A 档"）

判断一个码该进哪档，只看一个问题：**前端拿到它之后，除了把 `message` 显示出来，还要不要做别的动作？**

- 要做动作（跳转、重试、开面板、改 UI 状态）→ A 档，写进拦截器。
- 只把错误挂到某个输入框下 → B 档，靠 `fieldErrors` 的 key 自动落位，不需要前端认码。
- 只显示一句话 → C 档，`ErrorPresenter` 默认路径。

这条边界很重要：v1.0 的 §4.6 表里既有 `AUTH_TOKEN_EXPIRED`（要做动作）也有 `SPACE_KEY_TAKEN`（只需字段级），混在一张表里，导致前端不知道该不该为后者写分支。v2.0 拆成三档后，A 档就是拦截器里 `switch` 的完整清单，不多不少。

#### 4.6.4 为什么采本文的定义（对 03 的三点答复）

1. **码形采大写下划线**，因为后端的错误常量、日志、审计、`problem+json` 已经全部是这个形态，且它与 HTTP 状态码分属两个维度、不会被误当成路径片段。点分小写（`page.title.duplicate`）看起来像模块路径，容易与前端路由/文件名混淆，且无法与已有的 `ORG_MISMATCH` 这类域级码共存。
2. **`message` 采"中文面向用户"**，因为同一句"同级下已有同名页面"由后端统一下发，才能保证 Web、导出、邮件通知、审计日志里措辞一致；若交前端映射，每加一个后端错误就要同步改前端文案表，必然漂移。**03 §7.7 要求的「code → 中文文案映射表」在 v2.0 取消**——不是迁移到别处，是不需要了。
3. **前端不做全量映射**，因为错误码会持续增加（本节 C 档明确允许），要求前端全量映射等于要求前端跟着后端每次发版改代码。三档分层让绝大多数新增码零成本落地。
4. **`PAGE_RESTRICTION@{node.Id}` 改为固定码**：把运行时 ID 拼进 `code` 会让前端无法 `switch`，只能做字符串前缀匹配，且这个 ID 本身是内部标识（不应出现在用户可见的 `code` 里）。改法是 `code = PAGE_RESTRICTION_DENIED`、`details.restrictedNodeId = node.Id`（UUID，内部用）。

#### 4.6.5 编辑冲突（`PAGE_VERSION_CONFLICT`）

后端 publish 时校验 `baseVersion`（草稿/发布都带），不一致返回 **409 `PAGE_VERSION_CONFLICT`** 并带上服务端当前版本摘要与块级差异。前端**固定三选项，与 03 §2.5-D / §6.2 逐字一致**（**由 UI 规格定具体交互，契约层只保证信息够用**）：

- **逐块选择**（差异视图里对每个冲突块选「用我的 / 用对方的 / 两者都保留」，默认焦点在此项，但**禁止默认自动合并**，PRD AC-12-3）
- **以我的为准**（丢弃对方新版本，以本地 `blocks` 为 base 重新提交；该动作是用户显式选择，不是 409 自动重试）
- **以对方的为准**（丢弃本地改动，加载服务端当前版本）

原先写的"覆盖 / 加载服务端 / 另存为新页面"三选项在 v2.1 作废——第三项不是本产品的冲突语义（复制走 `POST /pages/{pageId}/copy`，§3.8.4）。**不改产品范围，只对齐 03 与 PRD 的交互口径。**

契约要求后端 409 响应体必须含：`serverVersionId`、`serverVersionNumber`、`serverUpdatedAt`、`serverUpdatedBy`、以及 **`blockDiff`（块级差异摘要，复用 3.5.3 的 diff 结果）**。没有这几项，前端做不出逐块选择面板。响应体字段放 `details`：

```json
{
  "status": 409,
  "code": "PAGE_VERSION_CONFLICT",
  "message": "页面已被他人更新，请选择如何处理你的改动",
  "traceId": "...",
  "details": {
    "serverVersionId": "0193...",
    "serverVersionNumber": 42,
    "serverUpdatedAt": "2026-12-02T10:31:00Z",
    "serverUpdatedBy": { "id": "...", "name": "张三" },
    "blockDiff": { "added": [...], "removed": [...], "changed": [...] }
  }
}
```

### 4.7 分页与列表约定（v2.0 重写，复核报告 P1-3 / P2-1）

**本节是分页信封的权威定义。** 复核报告 P1-3 指出：03 用 offset + `total`（`PagedResult { items, page /*从1开始*/, pageSize, total }`），02 用游标 + `hasMore` 并明令禁止 offset，两者是不兼容的结构。v2.0 的结论是**分层信封**：**游标是唯一的分页机制，`totalCount` 是可选的附加信息**——既不放弃 02 的并发安全，也不让 03 的「共 N 条」无法实现。

#### 4.7.1 统一信封

```json
{
  "items": [ ... ],
  "page": {
    "size": 20,
    "hasMore": true,
    "nextCursor": "eyJzIjoxMjM0NTY3Ljg5LCJ1IjoiMjAyNi0xMi0wMlQxMDozMTowMFoiLCJpIjoiMDE5My4uLiJ9"
  },
  "totalCount": 1234,
  "totalIsExact": true
}
```

字段语义（逐条说死，避免前端猜）：

| 字段 | 类型 | 何时返回 | 语义 |
| --- | --- | --- | --- |
| `items` | array | 总是 | 本页数据，可能为空数组 |
| `page.size` | int | 总是 | 本次请求生效的每页条数（后端回显实际值；前端传超限值时后端已按上限处理，不报错） |
| `page.hasMore` | bool | 总是 | 是否还有下一页；**这是翻页的唯一依据**，不要用 `items.length === size` 推断 |
| `page.nextCursor` | string \| null | 总是 | 下一页游标；`hasMore=false` 时必为 `null`。不透明字符串，前端不得解析、不得构造、不得拼接 |
| `totalCount` | int | 仅 `?withTotal=true` | 满足筛选条件的总条数；与 `items` 用**同一个 `WHERE`** 计算（§5.4⑤） |
| `totalIsExact` | bool | 与 `totalCount` 同时 | `true` 表示精确计数；`false` 表示估算值（如超大结果集走了采样），前端文案改「约 N 条」 |

**没有 `page`（页码）、没有 `pageSize`、没有 `total`。** 03 的 `PagedResult` 若保留这三个字段，必须改名或删除：页码模型在并发写入下会漏项/重项，这是本节不改的底线。

**`totalCount` 为什么必须显式请求**：分库场景下每个组织一个独立库，`COUNT(*)` 要走一次可能与列表查询量级相同的扫描。默认给总数的代价是**每一次列表翻页都多跑一次 count**，而绝大多数分页交互只需要「还有没有下一页」。所以默认 `hasMore`，需要数字时显式要——这是把成本交给真正需要它的人。

#### 4.7.2 哪些列表用游标、哪些额外需要总数

**全部列表一律游标分页。这一节要回答的不是"谁用游标、谁用 offset"，而是"谁需要 `withTotal=true`"。** 复核报告 P1-3 把 v1.0 的表述读成"部分列表用 offset"，那是 v1.0 措辞含糊导致的；v2.0 明确：**本文档不提供 offset 分页，一个都没有。**

| 列表 | 排序键（游标三元组） | `withTotal` | 理由 |
| --- | --- | --- | --- |
| 页面树（子页面列表） | `(order_key, id)` | 否 | 树形结构靠 `order_key` 排序，父子导航为主，不显示总数 |
| 评论列表 | `(created_at DESC, id)` | 否 | 增量加载（`afterCursor`）为主 |
| 审计日志 | `(occurred_at DESC, id)` | **是** | 合规场景要「本次筛选共 N 条」，且数据量大、可接受一次 count |
| 搜索结果 | `(score DESC, updated_at DESC, id)` | **是** | AC-15-2 明确要求「共 N 条」；复用同一 `WHERE`（§3.6.4 已给 `COUNT` SQL） |
| 组织回收站 | `(deleted_at DESC, id)` | **是** | 用户要看到「回收站共 N 项」并据此判断是否清空 |
| 跨空间草稿 | `(updated_at DESC, id)` | 否 | 个人视图，列表短 |
| 空间目录 | `(sort_order, id)` | **是** | 组织首页显示「N 个空间」；空间数天然有上限（百级） |
| 成员列表 | `(joined_at, id)` | **是** | 管理页要「共 N 名成员」；成员数天然有上限 |
| 模板库 | `(sort_order, id)` | **是** | 卡片式展示需要总数做分页器占位 |
| 标签库 | `(name, id)` | **是** | 标签合并页要展示使用次数与总数 |
| 通知列表 | `(created_at DESC, id)` | 否 | 底部「加载更多」按钮（非无限滚动，对齐 03 v2.1 §5.6），不需要数字 |
| 版本历史 | `(version_number DESC, id)` | 否 | 版本数不多，靠「加载更多」 |
| 收藏列表 | `(starred_at DESC, id)` | 否 | 个人视图 |
| 待处理邀请 | `(created_at DESC, id)` | 否 | 通常 1–5 条 |

**需要总数的七类（审计、搜索、组织回收站、空间目录、成员、模板库、标签库）都满足两个条件之一**：要么 PRD 明确要求显示数字（AC-15-2），要么数据量有天然上限（成员、空间、模板、标签），一次 `COUNT(*)` 的代价可接受。**"数据量无上限 + PRD 未要求数字"的列表一律不给 `totalCount`**——这是本节唯一的分界线。

**AC-15-7 的「翻页后仍在同一位置」怎么保证**：靠游标的 keyset 语义，而不是靠总页数。这一点要向 03 说清：`totalCount` 只用于显示数字，**不用于计算页码、不用于"跳到第 N 页"**。UI 上不存在页码导航器，只有「加载更多」或「上一页/下一页」（后者用 `beforeCursor` 或浏览器历史，不做任意跳页）。

#### 4.7.3 游标的实现约束

- **排序键必须是全序**：`ORDER BY` 的最后一列必须是唯一列（通常是 `id`），否则相同排序值的行在两次查询间顺序不稳，导致漏项/重项。这就是三元组里总带 `id` 的原因。
- **游标内容**（base64 后的 JSON，仅后端可读）：`{ s: <score>, u: <updatedAt>, i: <id> }` 之类的排序键值快照。**不加密但不可伪造**：后端解码后要校验字段类型与数量，非法游标返回 `400 INVALID_CURSOR`，不做「静默回退到第一页」（那会让前端以为翻页成功却重复看到第一页）。
- **`size` 上限 100**：请求超过 100 时**后端按 100 处理并在 `page.size` 回显 100**，不返回 422。理由：这是使用方（前端）的可修正错误，报错会让列表直接白屏，而截断是安全且可自愈的。03 若已按「超限报错」写，改为「按上限截断」。（v1.0 写的是 422 拒绝，v2.0 改为截断——因为 422 会让一次误传 `size=1000` 的列表请求彻底失败，而降级到 100 条仍能正常展示。）
- **`withTotal=true` 与游标可同时使用**：`withTotal` 只影响是否多返回 `totalCount`，不影响游标机制。翻页时前端**只需在第一次请求带 `withTotal=true`**，后续页不必重复请求（同一个筛选条件的 count 不变；若筛选条件变了，前端本来就是重新开始第一页）。

#### 4.7.4 为什么不用 offset（写死理由，防止后续"优化"回去）

1. **并发写入导致漏项/重项**：用户在翻第 2 页时，前面插入了一条新记录，offset 分页会把原本第 21 条挤到第 22 位，用户看到重复项；删除则导致漏项。游标锚定的是"上一页最后一条的排序键值"，插入/删除不影响后续页的起点。
2. **深分页的代价是线性的**：`OFFSET 10000` 要求数据库先扫描并丢弃 10000 行。游标分页每页代价恒定。审计日志、搜索这两类会翻到很深的列表，差别是数量级的。
3. **分库后无法做全局偏移**：跨组织统计本来就禁止（§2.7），offset 分页在"多库拼列表"时会彻底失效——虽然本文不做跨库列表，但保留 offset 等于给未来埋一个必然踩的坑。
4. **与 03 的「加载更多」交互天然一致**：03 §5.6 搜索结果写的是「加载更多」按钮（非无限滚动），其本质就是游标式交互。反而是它的 `page/pageSize` 模型与自己的交互描述不一致——这也是 P1-3 里 03 内部矛盾的那一处。v2.0 采游标，正好让 03 的交互描述与契约一致。

#### 4.7.5 唯一例外：需要"任意跳页"的列表也不做 offset

如果将来出现「审计日志要跳到第 500 页」这类需求，**做法是让用户改用时间范围筛选或搜索，而不是引入 offset**。这一条写在这里是为了避免下次有人以"业务要跳页"为由把 offset 加回来。真要跳页，正确解法是「让用户定位到某个时间点，从那个时间点开始游标翻页」——本质仍是 keyset。

#### 4.7.6 搜索端点的分页形态（P2-1 的落点）

`GET /search` 的分页与本节完全一致：`?cursor=&size=&withTotal=`，返回上述信封。§3.6.4 的检索 SQL 已改为 keyset 实现（`LIMIT @size + 1` 判断 `hasMore`，`(score, updated_at, id)` 严格小于比较），**不再有 `OFFSET`**；`withTotal=true` 时复用同一 `WHERE` 另跑一次 `COUNT(*)`。v1.0 的 `LIMIT @limit OFFSET @offset` 违反本文自己的游标规则，是 P2-1 指出的自相矛盾，已在 §3.6.4 修正。

### 4.8 实时更新：MVP 轮询，WebSocket 延后

**决策：MVP 用编辑态轮询 + 版本号比对，不建 WebSocket。** 理由三条：

1. **PRD 的实时诉求集中在"编辑同一页面时看到他人改动"**（FR-12 的协作提示），而不是全员实时协同。这用 `GET /pages/{id}/head` 返回 `versionNumber` 的轻量轮询即可满足，带宽与实现成本都低一个量级。
2. **WebSocket 在分库架构下必须携带组织身份**，而组织可以被切换、可以被停用、用户可以被移出。连接生命周期比 HTTP 请求长得多，要在连接存续期内处理"组织失效"，需要额外的连接-组织映射与踢线机制——这是第一版不该背的复杂度。
3. **多副本部署下 WebSocket 需要粘性会话或 Redis Pub/Sub 扇出**，而 MVP 的部署单元是单副本（1.2），此时引入 WS 等于先把演进路线里的复杂度提前付掉。

轮询规则：

| 场景 | 频率 | 端点 | 说明 |
| --- | --- | --- | --- |
| 页面只读浏览 | 不轮询 | — | 靠用户手动刷新或切页 |
| 页面编辑中（有焦点） | 20s | `GET /pages/{id}/head` | 只返回 `versionNumber / updatedAt / updatedBy`，几十字节 |
| 编辑中且页面失焦 | 暂停 | — | `visibilitychange` 时停表，回焦立刻拉一次 |
| 评论面板打开 | 30s | `GET /pages/{id}/comments?afterCursor=` | 增量拉新评论 |
| 组织 Provisioning 中 | 3s，最多 60 次 | `GET /orgs/{orgKey}/status` | 之后降频到 30s |

版本号比对后的行为：

```
headVersion > 本地 baseVersion 且 本地无未发布改动 → 静默提示"有新版本"，提供重载
headVersion > 本地 baseVersion 且 本地有未发布改动 → 提示冲突风险，不强刷（避免吞掉用户正在写的内容）
headVersion === baseVersion → 无事发生
```

**明确禁止**：编辑态轮询"发现新版本就自动把编辑器内容替换成服务端版本"。这条会直接吞掉用户正在输入的文字，是最典型的协作功能 bug。

WebSocket 的引入触发条件（写进演进清单，第一版不做）：

- 需要**多人同时编辑同一页面并看到对方光标/选区**（真正的协同编辑）；
- 需要**全局通知即时推送**（评论被回复、被 @）且用户对延迟敏感；
- 单组织并发在线用户稳定超过某个阈值（如 200），轮询开销开始显著。

届时方案：`/ws` 单一端点 + 连接建立后首个消息携带 org token 完成组织绑定；服务端用 Redis Pub/Sub 扇出到各副本；组织失效时服务端主动关闭连接并推 `ORG_CONTEXT_STALE`。**这套设计要预留，但不要在 MVP 里实现。**

### 4.9 前端侧的关键约束（给前端开发者）

1. **组织上下文绝不从前端参数推断**：前端拿到的 `orgId` 只用于展示与守卫，真正的组织判定在后端。前端不要试图"传 orgId 让后端查那个库"——后端根本不读这个参数（2.4）。
2. **页面 URL 用 pageId**，不要用标题拼 URL，也不要做 `/pages/:title` 这类兼容路由。
3. **富文本交给后端的是块模型 JSON**（3.5 的 schema），不是 HTML，也不是编辑器私有格式。编辑器内部格式由前端定，**提交前必须转成契约 schema**（转换层规格见 §4.10.6 与 §3.5.2 的反向声明）。
4. **不缓存权限判断结果做长期决策**：前端可以按 `permissionsSummary` 隐藏按钮（体验优化），但**不能把"按钮隐藏"当成安全**，写操作必须由后端校验（5.3）。
5. **分页一律用 `nextCursor`**，不要自己造 `page=2`；需要总数时带 `?withTotal=true`（§4.7.2）。
6. **错误提示统一走一个 `ErrorPresenter`**，不要在每个组件里各写一套 toast 逻辑——否则同一种错误在不同页面文案不一致。`ErrorPresenter` 按 §4.6.3 的三档分流处理，A 档码由拦截器处理后不再进 presenter。
7. **登出必须清三样东西**：内存 access token、本地 org context、以及任何在页面级组件里缓存的权限判断。失败也要清（§4.5）。

### 4.10 前端契约口径（权威版）

**这一节是 02 与 03 之间所有接口分歧的终审结论，写在这里的口径优先于任何其他章节与 03 号文档。** 三组契约（鉴权、分页、错误模型）在 v1.0 与 03 里都是两套互不兼容的实现，v2.0 由本文定稿。03 号文档 §1.7 的「五项假设」（鉴权 Cookie-only、Base URL `/api`、offset 分页、点分错误码 + 英文 message、幂等键待定）**五项全部作废**，按本节改写。

**给 03 的对齐清单（一张表，写完即闭环）**：

| 契约项 | 03 现状（v1.7 假设） | v2.0 权威口径 | 本文章节 |
| --- | --- | --- | --- |
| 鉴权 | 全部请求靠浏览器带 Cookie，前端不读不存令牌 | access token 存内存 + `Authorization: Bearer`；refresh 走 HttpOnly Cookie | §4.10.1 |
| CSRF | 未提 | `SameSite=Lax` + 只对 refresh / logout 校验 Origin/Referer；**`__Host-` 前缀强制 Secure+Path=/+无 Domain 是 Cookie 绑定约束，不是 CSRF 措施** | §4.10.1 / §4.10.2 |
| 分页 | `PagedResult { items, page(从1开始), pageSize, total }` | 游标 `{ items, page: { size, hasMore, nextCursor } }` + 可选 `totalCount` | §4.10.3 |
| 错误码 | 点分小写 `page.title.duplicate` | 大写下划线 `PAGE_TITLE_TAKEN` | §4.10.4 |
| `message` | 英文、面向开发者、禁止展示 | 中文、面向用户、可直接展示 | §4.10.4 |
| 前端映射表 | 必须维护 code → 中文文案 | 不维护，按 A/B/C 三档分流 | §4.10.4 |
| 幂等键 | 三处要求发送但后端契约未定 | `Idempotency-Key` 头 + `idempotency_keys` 表 + 24h 窗口 | §4.10.5 |
| 高亮片段 | 未提 | `<mark>` 标签 + `HighlightedSnippet` 组件，禁 `innerHTML` | §4.10.6 |
| 路由 | `/o/:orgKey/**` | 采 03（03 这边无需改），02 已对齐 | §4.3 |
| 字段命名 | 「STJ 默认 camelCase」 | 显式配置 `JsonNamingPolicy.CamelCase` | §4.10.7 |

#### 4.10.1 前端鉴权约定（权威版）

**方案：双令牌 + 内存 access + HttpOnly Cookie refresh。** 这是本文 §3.2.1 的设计，v2.0 明确它同时是前端契约。**03 §1.7 的「Cookie-only」方案作废**——它把 PRD NFR-S2 读成了「唯一令牌且必须是 Cookie」，而 NFR-S2 约束的是**会话令牌的存储属性**，不是令牌数量。

**两侧职责划分（一条不多、一条不少）**：

| 令牌 | 谁生成 | 存哪 | 谁读 | 有效期 | 请求怎么带 |
| --- | --- | --- | --- | --- | --- |
| access token | 后端 | **前端内存变量**（`TokenStore`，Angular signal） | 前端拦截器 | 15 分钟 | `Authorization: Bearer <token>` 请求头 |
| refresh token | 后端 | **HttpOnly Cookie**（`__Host-scr_rt`） | 只有浏览器与后端 | 7 天 / 记住我 30 天 | 浏览器自动携带（同站 + `withCredentials`） |

**前端永远不做的事**：不读 refresh cookie（HttpOnly 读不到，也不需要）、不把任何令牌写 `localStorage`/`sessionStorage`/IndexedDB、不把 access token 写进 URL 或 Cookie。

**登录时序**：

```
前端                                    后端
 │  POST /api/v1/auth/login               │
 │  { email, password }                   │
 │  （无 Authorization 头）                │
 │ ──────────────────────────────────────▶│ ① 限流：(email+IP) 5 次失败锁 15 分钟
 │                                        │ ② 校验密码（Argon2id）、账号状态
 │                                        │ ③ 生成 refresh token → user_sessions 存哈希
 │                                        │ ④ Set-Cookie: __Host-scr_rt=...;
 │                                        │      HttpOnly; Secure; SameSite=Lax;
 │                                        │      Path=/; Max-Age=604800
 │                                        │ ⑤ 生成 access token（含 org_id / org_ver）
 │ ◀──────────────────────────────────────│ 200 { accessToken, expiresIn: 900,
 │                                        │        user, orgs[], next? }
 │                                        │
 │ tokenStore.set(accessToken)            │
 │ 若 isSystemAdmin && orgs.length === 0 → /sys
 │ 否则 → /auth/welcome → GET /me/home
 │        → spaceKey 非空：/o/{orgKey}/spaces/{spaceKey}
 │        → spaceKey 为空：/o/{orgKey}/home
 │        （v2.3：删除"无组织 → 组织选择页"与 next === "org-selection" 两条分支）
```

**刷新时序（单飞）**：

```
并发 3 个请求同时 401
 │
 ├─ 第 1 个 401 进入拦截器：refreshing === null → 发起刷新，把 Promise 存入 refreshing
 ├─ 第 2、3 个 401 进入拦截器：refreshing !== null → 直接 await 同一个 Promise（不再发请求）
 │
 │  POST /api/v1/auth/refresh            （body 空；浏览器自动带 refresh cookie）
 │  ──────────────────────────────────────▶ ① 哈希比对 user_sessions，检查过期
 │                                          ② 轮换 refresh token（旧 token 立即作废）
 │                                          ③ Set-Cookie 新 refresh
 │                                          ④ 重新签 access token
 │  ◀────────────────────────────────────── 200 { accessToken, expiresIn, user, orgs[] }
 │
 ├─ 成功：tokenStore.set(新 token)，3 个请求各自用新 token 重放一次
 └─ 失败（401 AUTH_REFRESH_INVALID）：清内存 token、清本地 org context、跳 /auth/login?returnUrl=<当前URL>
```

**401 拦截器的完整判定顺序（这是最容易实现错的顺序，逐行照抄）**：

```
收到 401
  ├─ ① code === 'ORG_CONTEXT_STALE'
  │      → 不刷新（refresh token 没问题，是组织版本变了）
  │      → POST /api/v1/auth/org-context { orgKey } → 返回新签发的 accessToken（新的 org_ver 进 JWT）
  │      → 用重建后的 access token 重放一次
  │      → 仍 401 则走 ⑤
  ├─ ② 该请求已标记 retried === true
  │      → 不再重试，直接走 ⑤（防止刷新-重放-再 401 的无限循环）
  ├─ ③ 请求本身是 /auth/login 或 /auth/refresh
  │      → 不刷新（登录失败不是 token 过期；刷新失败不能自己调自己），走 ⑤
  ├─ ④ code === 'AUTH_TOKEN_EXPIRED' 或响应无 code 但请求带过 Bearer
  │      → await refreshOnce()（单飞）
  │      → 成功：用新 token 重放，retried = true
  │      → 失败：走 ⑤
  └─ ⑤ 登出路径：清 tokenStore、清 org context、跳 /auth/login?returnUrl=
```

**为什么 `ORG_CONTEXT_STALE` 不能走刷新**：这个 401 的含义是「你的 access token 里的 `org_ver` 已经过期（组织被停用、你的角色变了、你被移出）」，refresh token 本身有效。走刷新会拿到一个同样带旧 `org_ver` 的 token（3.2.3 的 refresh 不重算 `org_ver` 之外的上下文），结果还是 401，形成循环。正确做法是调 **`POST /api/v1/auth/org-context`（§3.8.1）**：后端从平台库重算成员关系与 `org_ver` 并直接返回新签发的 `accessToken`，**前端不自造 token、也不走 refresh**。这是 §2.4.2 `org_ver` 机制在前端的对应动作，两者必须成对出现。

**如何满足 PRD NFR-S2（HttpOnly / Secure / SameSite）**：

NFR-S2 的原文要求是「会话令牌 HttpOnly + Secure + SameSite」。双令牌方案逐项满足，且比 Cookie-only 更强：

| NFR-S2 要求 | 本方案如何满足 | 比 Cookie-only 强在哪 |
| --- | --- | --- |
| **HttpOnly** | refresh token 在 `__Host-scr_rt` Cookie 上设 `HttpOnly`，JS 完全读不到 | 满足。Cookie-only 方案下 access token 也在 Cookie 里，每次请求自动携带，**任何写操作都可被 CSRF**；本方案 access 在 header 里，CSRF 面只剩 refresh/logout 两个端点（§4.10.2） |
| **Secure** | Cookie 设 `Secure`，只在 HTTPS 传输；`__Host-` 前缀进一步强制 Secure + Path=/ + 无 Domain | 满足。`__Host-` 前缀是浏览器强制的额外约束，写错配置时浏览器直接拒收，比纯 `Secure` 更难配错 |
| **SameSite** | `SameSite=Lax` | 满足。Lax 而非 Strict 的理由见 §3.2.1：邀请邮件链接是跨站顶级 GET 导航，Strict 会导致点链接进来时 Cookie 不带、用户看到登录页，违反 FR-32 R5 |
| **令牌不落持久存储** | access token 只在内存 signal 里，页面刷新即丢失并由 refresh 静默续期 | 满足且更强：XSS 最多偷走 15 分钟有效期的 access token，且拿不到 refresh |

**一项必须说清的取舍**：access token 在内存里，意味着**页面刷新后第一屏没有 token**，必须先静默 refresh 一次。这不是缺陷，是设计意图——它让 refresh token 成为唯一长效凭证，而它不可被 JS 读取。代价是刷新后多一次 RTT，实现上在 `APP_INITIALIZER` 里 await 这次 refresh 即可，用户无感。

**Cookie 具体属性（后端落库时的唯一写法）**：

```
Set-Cookie: __Host-scr_rt=<opaque>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800
```

- `Path=/`：`__Host-` 前缀的**强制要求**——带 `__Host-` 的 Cookie 必须同时满足 `Secure`、`Path=/`、**不带 `Domain`**，浏览器会校验这三条，配错就直接拒收。作用是把它绑定为"当前主机的站点级 Cookie"，避免子域/路径歧义，**它不是 CSRF 措施**（见 §4.10.2 的更正）。
- 不带 `Domain`：同样是 `__Host-` 前缀要求，避免子域互相覆盖。
- **CSRF 收敛靠两件事，不靠 `Path`**：① `SameSite=Lax` 让第三方站点的跨站 POST 不携带该 Cookie；② 对 `refresh` / `logout` 两个端点做 `Origin`/`Referer` 校验（§4.10.2）。业务端点本就不带 Cookie 的说法在 `Path=/` 下不再成立——真正的原因是 **access token 在 `Authorization` 头里，浏览器不会自动附加**。
- 记住我：`Max-Age=2592000`（30 天），服务端 `expires_at` 同步延长。
- 登出：`Set-Cookie: __Host-scr_rt=; Max-Age=0` + 服务端删除 session 行。

**前端 `TokenStore` 的最小实现（给 03 抄）**：

```ts
// core/auth/token.store.ts —— 唯一允许持有 access token 的地方
@Injectable({ providedIn: 'root' })
export class TokenStore {
  private readonly _token = signal<string | null>(null);
  private readonly _refreshing = signal<Promise<string> | null>(null);
  readonly token = this._token.asReadonly();
  readonly isRefreshing = computed(() => this._refreshing() !== null);

  set(t: string | null) { this._token.set(t); }

  // 单飞：并发 401 共用同一个 Promise
  refreshOnce(fn: () => Promise<string>): Promise<string> {
    const inflight = this._refreshing();
    if (inflight) return inflight;
    const p = fn().finally(() => this._refreshing.set(null));
    this._refreshing.set(p);
    return p;
  }
}
```

**拦截器必须开 `withCredentials: true`**（否则 refresh cookie 不随请求发出）；后端 CORS 必须 `AllowCredentials()` 且**不能** `AllowAnyOrigin()`——两者互斥，浏览器会直接拒绝。这是本文与 03 都必须记住的一条，写在这里一次，两边都引它。

#### 4.10.2 CSRF 的边界（只保护两个端点）

access token 在 `Authorization` 头里，浏览器不会自动附加，**业务端点天然不受 CSRF 影响**。需要保护的只有依赖 cookie 的两个端点：

| 端点 | 保护方式 |
| --- | --- |
| `POST /api/v1/auth/refresh` | 校验 `Origin`（或 `Referer`）在允许列表内；不匹配返回 `403 PERMISSION_DENIED`。不要求 CSRF token——refresh 的响应体只含 access token，攻击者拿到也无法跨域读取（同源策略） |
| `POST /api/v1/auth/logout` | 同上。最坏后果是「被登出」（可用性骚扰，非安全问题），仍校验以防被滥用作登出攻击 |

**为什么不用 double-submit CSRF token**：CSRF 面收敛靠的是 **`SameSite=Lax`（跨站 POST 不携带 refresh cookie）+ 对 refresh/logout 的 `Origin`/`Referer` 校验**，两层已足够；业务端点不受 CSRF 是因为 access token 在 `Authorization` 头里、浏览器不自动附加，**与 Cookie 的 `Path` 无关**。`__Host-` 前缀强制的 `Secure + Path=/ + 无 Domain` 是 Cookie 的**身份绑定约束**（防子域覆盖、防路径歧义），不能算作安全边界。再加一个 CSRF token 需要前端存储（又回到「令牌不能落 storage」的矛盾里）或再发一个 cookie，收益递减。**写清楚是为了防止两种误读：把 `Path=/` 当成 CSRF 防线，或"补一个 CSRF token 更安全"把简单方案做复杂。**

#### 4.10.3 分页（权威版）

**结论一句话：全部列表用游标 `{ items, page: { size, hasMore, nextCursor } }`，`totalCount` / `totalIsExact` 仅在 `?withTotal=true` 时附加返回。没有 offset，没有页码，没有 `pageSize`。**

完整定义、字段语义、逐列表的 `withTotal` 划分、游标实现约束、不用 offset 的四条理由，全部在 **§4.7**，本节不重复，只固化三条给 03 的替换指令：

1. **`PagedResult<T>` 改名并改形**：`{ items: T[]; page: { size: number; hasMore: boolean; nextCursor: string | null }; totalCount?: number; totalIsExact?: boolean }`。删除 `page`（数字）与 `pageSize` 字段——它们与 `page` 对象同名，是 03 内部不一致的根源。
2. **`total` 改名 `totalCount`**，且**必须**在请求里带 `?withTotal=true` 才出现。03 §8.2 N3「禁止用 `items.length` 当总数」保留，改写为「总数取 `totalCount`；`totalIsExact=false` 时文案写『约 N 条』；未带 `withTotal=true` 时不得显示任何总数」。
3. **不存在页码导航器**。UI 只允许「加载更多」与「上一页/下一页」两种形态；`totalCount` 只用于显示数字与（可选）进度提示，**不得用于计算总页数或跳页**。

#### 4.10.4 错误模型（权威版）

**结论：码形大写下划线；`message` 是中文、面向用户、可直接展示；前端不维护 code → 文案映射表，按 A/B/C 三档分流。**

完整码表（A 档 20 条 + B 档 12 条 + C 档代表 9 条，A20/B12/C9 = 41）、三档划分标准、`PAGE_RESTRICTION_DENIED` 的改法、与 03 的三点答复，全部在 **§4.6**。给 03 的替换指令：

1. **所有点分小写示例替换**：`page.title.duplicate` → `PAGE_TITLE_TAKEN`；`include.cycle` → `INCLUDE_CYCLE`；`page.version.conflict` → `PAGE_VERSION_CONFLICT`；`auth.token.expired` → `AUTH_TOKEN_EXPIRED`。全文搜 `.` 分段的 code 字符串，一个不留。
2. **`message` 语义反转**：03 §1.7「英文、面向开发者、不直接展示」改为「中文、面向用户、默认直接展示」；03 §1.7 的「前端必须把 code 映射成中文文案，禁止把 message 直接渲染」**整条删除**，改为「`code` 用于分支（仅 A 档 20 条），`message` 用于默认展示」。
3. **03 §7.7 的「错误码 → 中文文案映射表」取消**，该节改为「禁止出现的文案形态」（它现在写的就是这个，正好名实相符）；03 §6.1 里指向 §7.7 求映射表的引用改为指向本文 §4.6。
4. **A 档就是拦截器 `switch` 的完整清单**，03 §6.1 的错误处理段落按 §4.6.2 的 A 档表逐条实现，不得增减。B 档前 10 条靠 `fieldErrors` 的 key 自动落位，后 2 条（`LAST_ORG_MEMBERSHIP`、`DEFAULT_SPACE_PROTECTED`）靠 `details` 做按钮级阻断与引导；C 档走默认 toast。

**`PAGE_TITLE_TAKEN` 类唯一性错误的清单（B 档前 10 条）**已在 §4.6.2 给出：`ORG_KEY_TAKEN`、`SPACE_KEY_TAKEN`、`PAGE_TITLE_TAKEN`、`LABEL_KEY_TAKEN`、`GROUP_NAME_TAKEN`、`EMAIL_TAKEN`、`MEMBERSHIP_EXISTS`、`LAST_ADMIN_REMOVAL`、`LAST_MANAGER_REMOVAL`、`SPACE_KEY_REQUIRED_ON_RESTORE`。**这 10 条的响应体必须带 `fieldErrors`**，key 用请求体里的字段名（camelCase，如 `orgKey`、`spaceKey`、`title`、`labelKey`、`name`、`email`），前端据此把提示挂到对应输入框。**B 档另 2 条（`LAST_ORG_MEMBERSHIP`、`DEFAULT_SPACE_PROTECTED`，v2.3）是资源状态冲突，带 `details` 不带 `fieldErrors`**——它们没有对应输入框，前端做的是按钮级阻断与引导。

#### 4.10.5 幂等键（权威版）

**结论：创建类写操作接受 `Idempotency-Key` 请求头，24 小时窗口，同一 key 不同 body 返回 409，处理中返回 409 + `Retry-After: 1`。** 完整 DDL、7 个适用端点、4 条行为规则、并发实现（`INSERT ... ON CONFLICT DO NOTHING`）在 **§3.8.11**。

给 03 的三条替换指令：

1. **03 三处要求发送幂等键的地方（页面创建、评论创建、上传初始化）照发即可，但 header 名统一为 `Idempotency-Key`**（不是 `X-Idempotency-Key`，不是 `IdempotencyKey`）。值必须是**客户端生成的 UUID v7**（与块 ID 同一生成器）。
2. **同一逻辑操作必须复用同一个 key**：用户点"发布"两次、网络超时后重试，都用同一个 key；用户改完内容再点一次，**要换新 key**（否则会被判成 `IDEMPOTENCY_KEY_REUSED`）。这条前端最容易做错，写成「一次用户意图 = 一个 key」。
3. **两个 409 的处理不同**：`IDEMPOTENCY_IN_PROGRESS` 是"等一秒再试同一个 key"（可自动重试）；`IDEMPOTENCY_KEY_REUSED` 是"你复用了 key 但改了 body"，**不自动重试**，是前端 bug，开发期就该暴露。

**与 `202 + taskId` 的边界**（避免两个机制打架）：幂等键解决"同一请求重复提交"，`202 + taskId` 解决"长任务异步执行"。两者可以并存——长任务端点的幂等键返回的是**同一个 `taskId`**，不是拒绝第二次请求。详见 §3.8.13。

#### 4.10.6 富文本与高亮渲染（权威版）

**两条禁令 + 一个组件契约。**

1. **禁止 `innerHTML = ...`，禁止 Angular `[innerHTML]`，禁止 `bypassSecurityTrustHtml()`。** 富文本一律走「块 → 组件」映射（§3.5.2 的 `BlockTypeRegistry` 在前端的镜像）；纯文本字段（标题、评论、附件名）用插值 `{{ }}`。
2. **搜索高亮是唯一允许"服务端产出标记"的地方**，且标签集合固定为 `<mark>`（**不是 `<b>`**——v1.0 §5.3 写 `<b>` 与 §3.6.4 的 `StartSel=<mark>` 不一致，v2.0 统一为 `<mark>`）。

**`HighlightedSnippet` 组件契约**（03 落地时照此实现）：

```ts
// shared/ui/highlighted-snippet.component.ts
@Component({
  selector: 'app-highlighted-snippet',
  template: `<span [innerHTML]="safeHtml()"></span>`,   // 唯一的 innerHTML 例外，见下
  standalone: true,
})
export class HighlightedSnippetComponent {
  readonly snippet = input.required<string>();     // 后端 ts_headline 产物
  // 只允许 <mark>；其余标签一律当文本转义
  readonly safeHtml = computed(() => sanitizeToMarkOnly(this.snippet()));
}
```

- **输入形态**：后端返回 `snippet` 字段，内容是 `ts_headline` 生成的字符串，含 `<mark>…</mark>`；文本部分**已在服务端转义**（`<` → `&lt;` 等），所以前端拿到的字符串里只有 `<mark>` / `</mark>` 是真正的标签。
- **前端仍要二次收口**：`sanitizeToMarkOnly` 把除 `<mark>`/`</mark>` 外的所有 `<`、`>` 转义，并**剥掉 `<mark>` 上的任何属性**（防 `onmouseover` 一类）。这层不是"重复劳动"，是防御纵深：后端转义出错时前端仍安全。
- **不接受 HTML 输入**：如果后端某次返回的是未转义原文，`sanitizeToMarkOnly` 会把整段当文本显示出来（带字面的 `<script>` 字样），而不是执行它。**宁可显示乱码，不执行。**
- **样式**：`<mark>` 的底色与文字颜色由 03 的设计 token 定，组件只管语义。不要用 `text-decoration` 之外的"暴力高亮"（如整段背景反色），那会破坏可读性。

**评论、标题、附件名、通知正文一律不经过此组件**——它们不含高亮，用插值。

#### 4.10.7 路由与 JSON 命名（权威版）

**路由**：见 §4.3。前端 `/o/:orgKey/**`（采 03），后端 `/api/v1/orgs/{orgKey}/**`，两套前缀独立，**唯一耦合点是 `orgKey` 这个值的本身**。

**JSON 字段命名：camelCase，且必须显式配置。** 这是复核报告 P2-9 指出的问题——03 §1.7 写「字段命名 camelCase（`.NET System.Text.Json` 默认行为）」，但 **`System.Text.Json` 的默认行为是保留属性名的 PascalCase**，camelCase 是 ASP.NET Core 的 `JsonSerializerOptions` 在 Minimal API 管线里的默认配置，不是 STJ 本身的默认。两者混淆会导致手工序列化路径（如后台任务写缓存、`GET /exports/{taskId}` 返回的 202 体、SignalR/日志里的 JSON）悄悄输出 PascalCase。

配置写法与契约测试要求见 **§3.8.0**，此处只固化结论：

- 所有 HTTP 响应体、所有请求体的字段名是 **camelCase**（`accessToken`、`nextCursor`、`totalCount`、`fieldErrors`）。
- 数据库列名是 **snake_case**（`org_key`、`next_cursor`），不受此约束——**API 字段名与 DB 列名分属两个命名域，不要试图统一**。
- 枚举值在 JSON 里是 **字符串**，不是数字（`"Admin"` 而非 `3`）。这条要配 `JsonStringEnumConverter`，并加进契约测试——否则前端 `role === 'Admin'` 的比较会在后端改枚举值顺序时静默失效。
- **DB 可以用 `smallint` / 位掩码 `int`，但必须给出映射表，禁止把数值直接序列化进 API**（v2.1 定稿）。完整映射表在 **§3.8.0a**：`spaces.type`（10/20 ↔ `Team`/`Personal`）、`pages.status`（10/20/30/40 ↔ `Draft`/`Published`/`Archived`/`Trashed`）、`permissions.actions`（位掩码 1/2/4/8 ↔ `["View","Edit","Comment","Manage"]` 字符串数组）。另有 `subject_type`、`restriction_kind` 同表给出。**前端只消费字符串枚举，不感知 DB 数值；新增枚举值时先更新映射表与契约测试。**

**03 需要改的一处**：§1.7 的「`.NET System.Text.Json` 默认行为」这句话改为「后端显式配置 `JsonNamingPolicy.CamelCase`（见 02 §3.8.0）」，理由写清是"框架管线默认"而非"STJ 默认"。

---


## 五、安全设计

### 5.1 分库带来的隔离边界

分库不只是性能/运维手段，它同时是**安全边界**——而且是本方案里最硬的一层，因为越权访问在物理上不成立。

**第一层：连接层隔离。** 组织 A 的请求拿到的是连到 `org_a` 的连接，该连接对 `org_b` 没有任何权限（数据库级 GRANT 只授本库）。即使应用层出现一个"查错组织"的 bug，最坏结果是查到自己组织的数据，而不是别人的。这一层无法被应用层代码绕过。

**第二层：进程层隔离。** 每个组织库用**独立的数据库用户**（`app_org_<key>`），而非共用超级用户连接。
- 该用户只对该库有权限；
- 该用户**没有** `CREATEDB`、没有 `pg_read_all_data`、没有跨库 `dblink`/`postgres_fdw` 权限；
- 平台库连接用户与组织库连接用户**完全分离**，平台库连接不能读任何组织业务表。

这一步的意义：把"应用层写错了"的爆炸半径压到"仅本组织"。代价是要维护 N 个数据库角色，用脚本化 provisioning（2.5.4 第 2 步已含）覆盖，新增组织时自动创建角色与授权。

**第三层：请求上下文隔离。** 组织 ID 只从 JWT 声明解析（2.4），且解析结果必须与平台库的成员关系交叉校验。前端传的任何组织标识都**不参与**选库决策——这条是 NFR-S4 ① 与 AC-28-3 的直接落地。唯一的例外是系统管理员：`sys_adm=true` 且 `platform_admins.status=10` 时，允许在**没有 `org_memberships`** 的情况下按 `orgKey` 解析组织库（§2.4.6），但这**不降低**连接层与进程层隔离——系统管理员也只能连到当前选定的那一个组织库，不能跨库 join。

**第四层：编译期隔离。** `IConnectionStringProvider` 与 `OrgDbContext` 的构造函数仅在 Infrastructure 内部可见（`internal` + 同程序集注入）。Api 层想"手动指定连接串查某个库"必须先改程序集可见性，这在 code review 里是一眼可见的 diff，而不是一个安静的参数传递。

各层之间的关系：

| 层 | 防的是什么 | 失效方式 |
| --- | --- | --- |
| 连接层 | 越权读他人数据 | 数据库 GRANT 配错（可用 CI 检查角色权限兜底） |
| 进程层 | 应用 bug 的爆炸半径 | 用了共用超级用户连接（禁止项） |
| 请求层 | 组织上下文被篡改 | JWT 伪造（靠密钥与签名）、成员关系校验失效 |
| 编译期 | 绕过路由直连 | 可见性被放宽（code review 兜底） |

四层里**任意一层单独失效都不构成越权**，这是纵深防御在这个方案里的实际含义。

### 5.2 SQL 注入防护

EF Core 的参数化查询已覆盖常规路径，真正要盯的是三类"手写 SQL"的地方：

**① 全文检索的 `tsquery`。** 这是最容易被当成"搜索字符串直接拼"的地方。

```sql
-- 禁止
WHERE tsv @@ to_tsquery('simple', '' || @q || ''')

-- 正确
WHERE tsv @@ plainto_tsquery('jiebacfg', @q)
```

`plainto_tsquery` 会把整段输入当纯文本处理（去掉操作符语义），`to_tsquery` 则会解析 `&`、`|`、`!`、`<->` 等操作符——用户输入 `a & !b` 会报语法错误，输入畸形表达式还可能触发异常路径。**对不可信输入，只允许 `plainto_tsquery` / `websearch_to_tsquery`。**

**② 排序与筛选的动态拼接。** 排序字段名无法参数化，必须走**白名单映射**：

```csharp
private static readonly Dictionary<string, string> SortMap = new(StringComparer.OrdinalIgnoreCase)
{
    ["updatedAt"] = "p.updated_at",
    ["createdAt"] = "p.created_at",
    ["title"]     = "p.title",
};
// 未命中白名单 → 400 INVALID_SORT，绝不把原始字符串塞进 SQL
```

**③ `ILIKE` 模糊匹配。** 参数化只防注入，不防通配符——用户输入 `%` 会变成全表扫描。要么用 `pg_trgm` 的 `similarity()`，要么对输入做 `%`/`_`/`\` 转义并显式 `ESCAPE '\'`。

**校验规则（可自动化）：** CI 里对 `FromSqlRaw` / `ExecuteSqlRaw` / `NpgsqlCommand` 做静态扫描，出现字符串插值（`$"..."` 或 `+` 拼接）即构建失败。这条规则比人工 review 可靠得多，因为最危险的那次拼接往往看起来"只是拼了个字段名"。

### 5.3 XSS 防护（富文本是主战场）

**核心策略：不存 HTML，因此不存在"存进去的 HTML 被原样吐出"这条路径。** 这是 3.5 选块模型的直接安全收益——它把 XSS 从"过滤问题"变成了"渲染问题"。

**服务端职责（三条硬规则）：**

1. **保存时按 `BlockTypeRegistry` 校验**：未知 `type` 直接 `422 UNKNOWN_BLOCK_TYPE`。这意味着攻击者不能塞入一个前端将来会当 HTML 渲染的自定义块。
2. **文本内容只允许 `text` + `marks` 结构，不允许任何字段携带 HTML 片段。** `marks` 的取值是枚举（`bold`/`italic`/`code`/`link`/`strike`），`link` 的 `href` 必须校验协议白名单：仅 `http` / `https` / `mailto`，**明确拒绝 `javascript:` / `data:` / `vbscript:`**。大小写混淆（`JaVaScript:`）、前导空白的 ` \njavascript:`、以及 `&#106;avascript:` 这类实体编码都要在解析后按 URI scheme 判断，而不是字符串 `StartsWith`。
3. **`include` 节点只存 `pageId`**，不存被引用页面的内容快照——避免"引用内容随被引用页权限变化而泄漏"。

**渲染端职责（无论谁来渲染）：**

- 渲染富文本必须走"块 → 组件"的映射，**禁止** `innerHTML = block.text`；
- 若某个块类型前端不认识（后端升级了、前端还是旧版），**渲染为占位提示而不是尝试解析**——这条同时解决了兼容性与安全性，是 3.5 "读取时降级"的安全含义；
- 附件名、评论内容、页面标题这些纯文本字段，在 Angular 模板里用插值（`{{ }}`）而不是 `[innerHTML]`；需要富文本的地方才用块渲染组件。

**其他 XSS 面：**

| 位置 | 防护 |
| --- | --- |
| 页面标题 | 纯文本字段，前端插值渲染；导出为 HTML 时服务端转义 |
| 评论内容 | 只允许纯文本 + 有限的 mark（与富文本同构的简化版），不允许 HTML |
| 附件文件名 | `Content-Disposition` 用 RFC 5987 编码（3.7），前端展示用插值 |
| 搜索结果高亮 | 后端 `ts_headline` 返回的片段含 **`<mark>`** 标记（`StartSel=<mark>, StopSel=</mark>`，见 §3.6.4）——**这是唯一允许服务端产出标记的地方**，必须限定标签集合（只有 `mark`，且剥掉其上的任何属性）且文本部分已转义；前端用 `HighlightedSnippet` 专用组件插入（§4.10.6），**不用 `innerHTML` 直塞**。v1.0 此处误写为 `<b>`，与 §3.6.4 的 `StartSel` 不一致，v2.0 统一为 `<mark>` |
| 用户头像 URL | 只允许上传产生的内部 URL，不接受外部 URL（防 SSRF 与追踪像素） |

**CSRF：** access token 在 Authorization 头（非 cookie），本身不受 CSRF 影响；但 refresh token 在 cookie 里，所以 `POST /auth/refresh` 与 `POST /auth/logout` 必须校验 `Origin`/`Referer`（或要求自定义头）。`SameSite=Lax`（3.2 的理由：邮件链接需要顶级导航携带 cookie）不能完全替代这一步。

### 5.4 权限校验的漏堵点

权限体系设计得再对，也会在下面这些位置漏。逐个列出来是因为**它们几乎必然会被漏掉一次**：

**① "列表里过滤了，详情里忘了"。**
空间列表按权限过滤了，但 `GET /pages/{pageId}` 直接按 ID 取、没有走权限判定——这是最经典的漏点。**规则：任何以 ID 直接寻址的端点，必须独立执行权限判定，不能依赖"列表已经过滤过"。** 实现上把所有以 ID 寻址的读端点收敛到一个 `LoadPageForReadAsync(pageId, user)`，在该方法内做判定，而不是让每个 handler 自己写。

**② 子资源绕过了父资源。**
`GET /attachments/{id}/content` 只查附件表，没校验附件所属页面是否可见——拿到附件 ID 就能下载。**规则：所有子资源（附件、评论、版本、锚点）的权限判定必须回溯到其所属页面。** 建议在数据库层就把 `page_id` 做成非空外键，应用层强制"取子资源必先取父 page_id 再判定"。

**③ 写操作的权限判定用了读的判定。**
判定链是"成员 → 空间 → 页面限制 → 动作"，前三步对读写相同，最后一步的动作不同（Edit vs View）。少写最后一步、直接用 `View` 通过就放行编辑——这个 bug 通常是"复用了一个 helper 但传错 action"。**规则：`PermissionResolver.ResolveAsync` 的 action 参数不允许有默认值**，编译器强制调用方显式传。

**④ 移动/复制造成权限逃逸。**
把页面从"受限空间"移动到"开放空间"，或复制一个受限页面到公开位置——原页面的页面级限制不跟着走，内容就泄漏了。**规则：move 的目标空间必须有当前用户的 Edit 权限（在目标空间判定）；copy 时必须丢弃源页面的页面级限制并按目标空间重新计算可见性，同时在响应里提示"已按目标空间权限重置"。**

**⑤ 搜索绕过权限。**
搜索直接查 `search_documents` 但没过滤权限（3.6 已把过滤放进 SQL 的 `WHERE`）。漏点的典型形态是"结果列表过滤了，但 `total` 计数没过滤"——数字本身泄漏了"有 N 个你看不到的结果"。**规则：count 必须复用与列表完全相同的 `WHERE`（3.6 已强调）。**

**⑥ 错误响应泄漏对象存在性（v2.1 权威口径，03 与 PRD 同步）。**
无权访问时返回 `403 "页面《机密预算》无权限"` ——标题泄漏了。但也不能走到另一个极端"什么都塞 404"：跨组织访问本来就拿不到该库的行，无法与"不存在"区分；而同组织内的无权是**已知存在的对象**，二者语义不同。**规则（唯一口径）**：

| 情形 | HTTP + code | 响应体 |
| --- | --- | --- |
| 同组织内资源存在，但当前用户无相应动作权 | **403 `RESOURCE_FORBIDDEN`** | 不含标题 / 内容 / 任何区分性字段 |
| 资源不存在 / 属于其他组织 / 已软删除 | **404 `RESOURCE_NOT_FOUND`** | 同上 |

两类响应**除了 `code` 之外信息量完全一致**（前端都只提示"不存在或无权访问"），所以不能靠 403 vs 404 枚举"同组织内存在但我无权"的 ID——那部分只暴露一个布尔事实，且这是 PRD 的协作模型本身需要的语义（用户知道自己被排除在某个空间/页面之外）。跨组织则连这个布尔事实都不给（404）。这与 NFR-S8「不泄漏对象存在性」的**跨组织边界**一致。所有以 ID 寻址的读端点（含 `/head`、`/render`、附件 `content`、导出）都必须走同一口径。

**⑦ 组织管理员越界读内容。**
PRD FR-13 R6：组织 Admin **不因管理员身份自动获得内容读取权**。漏点是把"Admin 能管成员"误实现成"Admin 能看所有页面"。**规则：组织级角色只授予组织管理域（成员、组、审计）的权限，内容域必须走空间/页面判定；`PermissionResolver` 在第一步（成员校验）之后**不得**因为 role=Admin 短路返回 Allow。**

**⑧ 缓存击穿后的权限变化。**
用户被移出组织，但其组织上下文缓存还有 60s 有效期——**这就是"移除不即时生效"的漏点**（AC-03-5）。已在 3.9 解决（主动失效），这里只强调：**凡是缓存了"权限结果"的地方，必须有主动失效钩子，TTL 只能是兜底。**

**⑨ 导出与打印路径。**
`GET /pages/{id}/export?format=pdf` 是另一条读路径，如果它复用了一个"内部无权限"的渲染服务，就会绕过判定。**规则：导出端点必须与正常读取共用同一个 `LoadPageForReadAsync`，不另开内部通道。**

**⑩ 后台任务没有用户上下文。**
定时任务（如重建 `search_documents`、刷新权限快照）跑的时候没有当前用户，容易写成"跳过权限判定"。**规则：后台任务只做"数据维护"，不做"代表某个用户读取"；任何需要用户可见性判断的产物（如搜索索引的 `restricted_subjects`）只存权限元数据，判定仍在查询时做。**

**⑪ 系统管理员绕过权限判定却没有留痕。**
系统管理员在第 ⓪ 步直接 `Allow`，如果这里不写审计，就等于"平台最高权限可以匿名读任何页面"。**规则：第 ⓪ 步必须写 `platform_audit_logs`（写操作记 `sysadmin.permissionBypass`；页面 View 归一为 `sysadmin.pageOpen` 并按 5 分钟合并），进入组织写 `sysadmin.orgEnter`。禁止在任何 Controller / 应用服务里散落 `if (isSysAdmin)` 的放行分支——所有绕过只能走 `PermissionResolver` 第 ⓪ 步这一个入口，审计归一由 `PlatformAuditWriter` 统一完成。** 详见 §5.6 与 §3.3.2。

### 5.5 其他安全要点

| 项 | 措施 |
| --- | --- |
| 密码 | 存储用 `argon2id`（或 PBKDF2 ≥ 210,000 次迭代），绝不明文/弱哈希；长度上限 128 防 DoS |
| 邮箱验证令牌 | 一次性、有效期 24h、哈希后存储（不存明文令牌） |
| 邀请令牌 | 同上，且绑定邮箱（换邮箱不可用） |
| JWT 密钥 | 由密钥管理提供，支持轮换（`kid`），绝不入代码库 |
| 组织连接串 | `db_secret_ref` 只存引用（2.2），明文在密钥管理里 |
| 附件下载 | 必须走认证端点（3.7），不做公开 URL；`Content-Type` 由服务端按魔数判定，不信客户端 |
| 上传 | 大小上限 + 魔数校验 + 扩展名与内容一致性（3.7 的 complete 阶段） |
| 日志 | 不记录密码、token、完整 Cookie、富文本正文（3.10） |
| 依赖 | CI 跑 `dotnet list package --vulnerable` 与 `npm audit`，高危阻断构建 |
| 速率 | 登录按邮箱+IP 双维度（3.2），全站按账号/IP/组织三层（3.10） |
| 平台系统管理员 | 只经 `platform_admins` 判定；所有 `/sys/*` 端点要求 Active 系统管理员；撤销即自增 `token_version` 并清缓存 |

### 5.6 系统管理员安全规则（v2.2 新增）

旧口径（v2.1 及以前，对应 PRD §8.1 安全规则）把平台运维描述为"运维访问须留审计、界面不提供入口"——这条在 v2.2 作废。**系统管理员是产品内的正式角色，通过 `/sys` 控制台访问，全部操作留痕；不再依赖"运维直接连库/看日志"的旁路。**

**三条定位句**：

1. **入口唯一**：系统管理员只能通过 `/sys` 控制台（路由 #52–#57）与 `/o/{orgKey}/...`（进入组织后）访问数据；不存在"隐藏的运维后门"或"直接查库的运营界面"。
2. **全部留痕**：`/sys/*` 的每个写操作、每次进入组织、每次打开页面正文都写 `platform_audit_logs`；组织内业务动作仍写该组织的 `audit_logs`。两者分库，不混、不联邦查询。
3. **身份与成员关系解耦**：系统管理员不是组织 Admin，也不被写成组织 Admin。

**两条硬规则（违反即视为安全缺陷，代码评审直接打回）**：

- **① 系统管理员身份不得写成组织 Admin 成员关系。** 禁止为了"让系统管理员能看页面"而在 `org_memberships` 插一行 `role=Admin`；禁止把 `platform_admins.status=10` 映射成 `org_memberships.role=10`。系统管理员的 `role` 在上下文中恒为 `SystemAdmin`，`isMember=false`，且**不能被分配页面权限**（`permissions` 的 `subject` 不接受 `SystemAdmin`）。
- **② 系统管理员绕过权限判定必须经过第 ⓪ 步统一入口，禁止在各 Controller 里散落 `if (isSysAdmin)`。** 唯一允许的短路点是 `PermissionResolver.ResolveAsync` 的第 ⓪ 步（§3.3.2）；它负责写审计、受生命周期过滤约束、并返回 `DecisionStep.Source = "platform-admin"`。任何在端点层直接 `return Ok()` 的写法都绕过了审计与生命周期，属于禁止项。

**与组织生命周期的关系**：绕过权限 ≠ 绕过生命周期。`Provisioning` / `Purging` 不可进入；`ReadOnly` / `Suspended` 可读不可写，写操作返回 `403 ORG_UNAVAILABLE`，恢复写能力只能通过 `POST /sys/orgs/{orgKey}/restore` 或把状态改回 `Active`（§2.6）。

**平台默认组织的两条追加规则（v2.3）**：

- **③ 平台默认组织的变更必须写平台审计。** `POST /sys/orgs/{orgKey}/set-default` 在**同一事务**内写 `platform_audit_logs`（`action="sysadmin.defaultOrgChanged"`，`details` 含 `fromOrgKey` / `toOrgKey` / `reason`）。原因必填不是形式要求：默认组织决定所有新注册用户的落点，属于平台级安全相关配置，无原因的切换在事后审计里无法与"误操作/越权"区分。审计与标记迁移同提交、同回滚。
- **④ 系统管理员不得把 `Provisioning` / `Suspended` / `Purging` 组织设为默认。** 设默认意味着"新用户自动加入该组织"，若目标不可用，注册链路会在 `EnsureDefaultMembershipAsync` 处失败并回滚整个验证事务——即**一个新用户无法完成注册**。因此该约束在写入时强制校验（`403 ORG_UNAVAILABLE` + `details.reason="CANNOT_BE_DEFAULT"`），并由"停用默认组织时同事务自动迁移标记"（§2.6）保证不变量持续成立。这条规则同样适用于运维直接改库：`is_default_org = true` 的行状态必须是 Active 或 ReadOnly，迁移脚本需先检查。


---


## 六、风险与关键取舍

分库方案的收益（隔离、独立备份、单点爆炸半径小、大客户可整体搬走）在第二章已经说过。这一章只说代价——**代价不说清楚的架构方案，是把风险留给后来人。**

### 6.1 连接管理

**问题。** 每个组织一个数据库 = 每个组织的连接池各自独立。PostgreSQL 默认 `max_connections` 通常是 100–200，而每个 EF Core 连接池默认 `Maximum Pool Size` 100。N 个组织 × 100 = 迅速打爆数据库服务器的连接数。

**缓解（三层）：**

| 层 | 措施 | 说明 |
| --- | --- | --- |
| 应用侧 | 每个组织池上限 **20**（而非默认 100），且**空闲即回收** | Npgsql 连接池 `MaxPoolSize=20`，`ConnectionIdleLifetime=60` |
| 池生命周期 | **LRU 上限 + 淘汰**：同时存活的 `PooledDbContextFactory` 最多 50 个，超过则释放最久未用的（`DependentHandle`/`Cache` 的容量限制） | 因为组织访问有热点效应，长期只有少数组织活跃 |
| 服务器侧 | 组织数 > 30 时引入 **PgBouncer（transaction 模式）** | 应用 → PgBouncer → PG；应用侧连接数上限变成 1 个池的规模 |

**必须知晓的限制：** PgBouncer transaction 模式**不支持** session 级特性（`SET`、advisory lock 跨语句、prepared statement 缓存需 `prepare threshold=0`）。2.5.4 用了 advisory lock（`pg_advisory_xact_lock` 是事务级，安全；`pg_advisory_lock` 是 session 级，**在 PgBouncer 下不可靠**）。所以 provisioning 必须用 `_xact_` 版本。这条要写进代码注释，否则下一个人会顺手写成 session 版然后偶发死锁。

**不做的取舍：** 不做"所有组织共用一个物理库、schema 隔离"。理由不是技术不行，而是成本会在后期陡增：单库备份只能整库恢复（做不到单组织回滚）、单组织故障会锁住其他组织、大客户搬走要 dump/restore 一整个 schema（通常更慢且更难验证）。**分库是"把复杂度前置"的选择，但它是可控的复杂度；schema 隔离是把复杂度后置，而它会在客户变多时集中爆发。**

### 6.2 跨组织统计与运营视图

**问题。** "全平台有多少组织、多少页面、多少活跃用户"这类问题，在分库下**没有一条 SQL 能回答**。要么遍历 N 个库，要么另建汇总。

**方案：平台级指标表 + 定期聚合，而不是实时联查。**

```
platform_db
  org_metrics_daily (org_id, stat_date, space_count, page_count, active_user_count)
```

- 由后台任务每日凌晨从各组织库采集（**用独立的只读连接，串行或小并发遍历**，避免同时打开 N 个链接）；
- 组织库只提供 `GET /internal/metrics` 的只读聚合查询（`count(*)` 走索引估算，不精确但对趋势足够）；
- 平台侧只查 `org_metrics_daily`，永不实时跨库联查；
- **v2.2 的 `/sys/overview` 与 `/sys/orgs` 只读这张 T+1 表**，响应里必须显式标注 `dataAsOf` 与 `isEstimate: true`（§3.8.10）。

**明确不做的：** 不提供"跨组织的实时**内容**总数"。`/sys/*` 的组织数/用户数可以直接查 `platform_db`（量级小、可精确），但**页面数只有 T+1 聚合**（来自 `org_metrics_daily`）；跨组织**内容**浏览必须先选定 `orgKey` 进入 `/o/{orgKey}/...`，不得在平台控制台里做"全部组织页面列表"。技术上后者要付出 N 倍查询代价，且与分库的内容边界冲突。**如果某个运营需求真的需要实时报表，走独立的报表库（离线 ETL），不要加在业务服务里。**

**代价的诚实表述：** 平台级数据**有延迟（T+1）且是估算值**。任何对外承诺"精确总数"的地方都要避免。

**容量监控的边界（v2.2）**：产品**不再**提供组织存储用量、容量阈值预警或超容量拦截。基础设施层面的磁盘/对象存储容量监控仍然保留，但它只是**运维指标**（Prometheus 告警 + 运维看板），**不做产品界面、不进 `/sys` 控制台、不向组织管理员暴露**。附件容量按压测后的增长预估预留，扩容是运维动作。

### 6.3 运维负担：N 个库的迁移与升级

**问题。** 一次 schema 变更 = 对 N 个库执行迁移。规模上来后（比如 200 个组织），这变成一个需要编排的批处理任务，而不是一次 `dotnet ef database update`。

**方案：迁移编排器 + 分批 + 可观测。**

```
1. 平台库迁移（单库，先做）
2. 取所有 Active 组织 → 分片（每批 5–10 个）
3. 每批：逐个执行 org 迁移（幂等，EF migrations 自带历史表）
4. 单库失败 → 记录 + 该组织置 ReadOnly（不阻断整批）
5. 全部完成 → 解除 ReadOnly，记录迁移版本到 organizations.schema_version
```

- `organizations.schema_version` 字段让"哪些组织还没迁移"可被查询，运维不必翻日志；
- **兼容性规则：迁移必须向后兼容至少一个版本**（先加列不删列、新列可空或有默认值），这样"迁移进行中"的窗口内新老代码都能跑。这是滚动升级的前提，不是可选项。
- 停用组织（Suspended）跳过迁移——重新启用时补跑（这也是 2.6 状态机里 Suspended 需要"待迁移"标记的原因）。

**代价表述：** 迁移窗口与组织数成正比。**200 个组织以内的迁移窗口在十分钟级**（每个库的 DDL 是毫秒级，主要开销是连接与事务开销），可以接受；再往上要考虑把组织库按活跃度分层（冷组织延迟迁移）。

### 6.4 组织创建是异步的（体验代价）

**问题。** `CREATE DATABASE` + 迁移 + 种子数据需要几十秒，不可能在"注册提交"的同步请求里完成（NFR-A5 也要求长任务异步化）。

**取舍：** 组织创建返回 `202 + taskId`，前端轮询 `/orgs/{orgKey}/status`。用户会看到"组织正在初始化"的中间态。

**缓解：**
- 前端把这个等待做成**有进度感的等待**（不是空白转圈），且在等待期间**允许用户先填写组织资料**（名称、描述、邀请成员），这些数据先落在平台库，DB 就绪后不需要再改；
- Provisioning 失败时的错误必须可诊断（2.5.4 的 `org_provisioning` 表记录每步状态与错误），前端展示"初始化失败，已通知运维"，而不是干等；
- **种子数据要快**：6 个模板 + 2 个系统组 + 默认空间，务必用批量插入，不能逐条循环（这是 provisioning 超时的最常见原因）。

### 6.5 全文检索的中文分词依赖

**问题。** 3.6 选了 PG 全文索引，中文分词依赖扩展；**v2.1 以 `jiebacfg`（`pg_jieba`）为唯一权威配置**——DDL 的 `search_vector` 已写死 `to_tsvector('jiebacfg', ...)`。扩展需要 `shared_preload_libraries` + 重启数据库，这在托管 PG（如云厂商 RDS）上可能不开放。`zhparser` 仅作兼容备选（需整体替换配置名，不建议）。

**缓解与降级路径：**

| 情况 | 措施 |
| --- | --- |
| 自建/可控 PG | 装 `pg_jieba`，**用 `jiebacfg`**（与 §3.6.3 DDL 一致，不要改成 `zhcfg`） |
| 托管 PG 且允许装扩展 | 同样装 `pg_jieba` / `jiebacfg`（可热加载词典，无需重启） |
| 托管 PG 不允许装任何中文分词 | **降级为 `pg_trgm` 三元组相似匹配**——DDL 已预建 `ix_search_title_trgm` / `ix_search_body_trgm`（§3.6.3）；召回质量下降（对长句、同义词不友好），但对"标题/短语搜索"够用；同时把"上 ES"的触发条件提前 |
| 数据量或召回要求高 | 切 Elasticsearch（3.6 已给切换点与组织级索引约束） |

**这条必须写进部署清单**：不是"代码跑起来就行"，而是"部署时必须确认 `jiebacfg` 可用，否则搜索退化到 LIKE 级"，而且要**在启动时自检**：`SELECT 1 FROM pg_extension WHERE extname = 'pg_jieba'` 且 `SELECT 1 FROM pg_ts_config WHERE cfgname = 'jiebacfg'`，缺失任一则打 WARN 并在健康检查里体现。仅在确认 `pg_jieba` 确实不可用时，才整体切到备选扩展并同步改 DDL 与查询。

### 6.6 富文本块模型的迁移成本

**问题。** 块模型是封闭类型注册表（3.5），新增块类型容易，但**修改已有块的结构**（比如把 `code` 块的 `language` 从字符串改成枚举对象）会造成存量 `content_json` 与新 schema 不一致。

**缓解：**
- **只做加法**：新字段必须可选、有默认值；不改已有字段的语义；不删字段。
- **需要破坏性变更时走"读时升级"**：`BlockMigrator` 在读取时把旧结构升级到新结构（内存里转，不写回），写回时自然写成新结构。这样避免了一次性批量改写 N 个库的所有页面版本（那在分库下是灾难）。
- **版本快照不可变**：历史版本按"当时的结构"存，读取时用同一个 `BlockMigrator` 升级展示。**不要试图改写历史版本**——那会破坏审计与回滚的可信度。

### 6.7 取舍总表

| 选择 | 收益 | 代价 | 何时该重新评估 |
| --- | --- | --- | --- |
| 每组织独立数据库 | 隔离、独立备份、易搬迁 | 连接管理、N 库迁移、无跨库统计 | 组织数 > 200 且活跃度差异大时，考虑分层/分实例 |
| 富文本存块模型 JSON | 无存储型 XSS、可做块级 diff、可多端渲染 | 前端要写转换层、块类型演进要管 | 若产品需要"粘贴任意网页保真"，块模型会吃力，需评估是否放宽为受限 HTML |
| 版本存全量快照 | 读取/回滚简单、实现成本低 | 存储增长快（长文档多版本） | 单页版本 > 200 或存储成本显著时，加"按 N 个版本做一次增量压缩" |
| PG 全文索引 | 零额外组件、与权限过滤同库同事务 | 中文分词依赖、召回上限 | 召回质量不达标或数据量 > 千万级文档 |
| MVP 轮询 | 无连接管理、无多副本扇出 | 延迟 20s 级、有无效请求 | 需要光标级协同或通知即时性 |
| 附件本地磁盘 | 部署最简单 | **不能多副本** | 需要水平扩展 API 时立刻上对象存储 |
| .NET 10 | 在支持期内（至 2028-11） | 团队若只熟 .NET 8 需适应 | — |

---


## 七、里程碑建议

排期原则三条：**先把分库与认证打通（它是一切的地基，且返工成本最高）**；每个阶段结束都有可演示的完整闭环；跨阶段依赖只允许"后一阶段读前一阶段的接口"，不允许回头改数据模型。

### 7.1 M0 地基（约 3–4 周）

目标：**能注册、验证即入默认组织、登录直接落到默认空间。** 此阶段结束前不写任何业务功能。

| 交付物 | 关键内容 |
| --- | --- |
| 平台库 schema | `users`、`user_sessions`、`organizations`（含 `is_default_org` + `ux_one_default`）、`org_memberships`、`org_invitations`、`org_provisioning`、`platform_admins`、`platform_audit_logs`、`org_metrics_daily` |
| 组织库 schema v1 | 只建 `spaces`（含 `is_default` + `ux_space_default`）、`pages`（最小字段集）+ 迁移历史表 |
| 组织库创建流水线 | 2.5.4 七步（含 f 默认空间 `general`「通用」+ 预置页）+ 幂等 + advisory lock + 种子数据（`org-admins`、`all-members`） |
| 默认组织预置 | `scrinalis_everyone` 初始化 SQL：默认组织行 + `everyone`「公共知识区」默认空间 + 3 个预置页（§2.5.4） |
| 认证 | 注册/验证/登录/刷新/登出，双 token（3.2）；验证成功同事务写成员关系（§2.5.2） |
| **默认组织收口（v2.3）** | `EnsureDefaultMembershipAsync`（幂等 upsert）+ 邀请接受 / 创建组织两条独立入口（均不改 `is_default`）+ `PATCH /me { defaultOrgKey }` |
| **默认落点（v2.3）** | `GET /me/home`（平台库 + 单个组织库，两级回退）+ 路由 #4 `/auth/welcome` + 根路径/`**` 兜底按它跳转 |
| **默认空间管理（v2.3）** | `POST /orgs/{orgKey}/spaces/{spaceKey}/set-default`（空间 Manage）+ 删除默认空间 `409 DEFAULT_SPACE_PROTECTED` + `POST /sys/orgs/{orgKey}/set-default`（系统管理员、平台审计） |
| 组织上下文 | `IOrgScope` + `OrgContextMiddleware` + 成员校验 + `ORG_MISMATCH` |
| 上线检查 | 组织库连接用户权限（5.1 第二层）、`db_secret_ref` 密钥管理接线 |

**验收（必须全部通过才进 M1）：** 新用户注册 → 点验证链接 → **不经过任何组织选择页**直接落到 `scrinalis_everyone` 的「公共知识区」并能读写；`org_memberships` 里恰有一条 `is_default=true` 的行（重复点验证链接不产生第二条）；新用户创建组织 → 等 Provisioning 完成 → 新组织库内存在唯一默认空间 `general` → 显式 `PATCH /me` 后切到新组织 → 数据完全隔离（在 A 创建的页面在 B 查不到，且用 A 的 pageId 也不能访问 B）；删除默认空间返回 `409 DEFAULT_SPACE_PROTECTED`，`set-default` 到另一空间后可删；移出某用户最后一条成员关系返回 `409 LAST_ORG_MEMBERSHIP`。


### 7.2 M1 内容（约 4–5 周）

目标：**空间 + 页面树 + 编辑器落库 + 版本。** 这是产品能"用起来"的最小集合。

| 交付物 | 关键内容 |
| --- | --- |
| 空间 | 目录、创建、归档、两阶段删除、权限入口（先只做空间级） |
| 页面树 | `path`/`ancestor_ids`、同级唯一标题（含 `coalesce(parent_id)` 那个坑，对应错误码 `PAGE_TITLE_TAKEN`）、移动（防环，`INCLUDE_CYCLE`） |
| 富文本 | 块模型 schema（3.5）、`BlockTypeRegistry`、服务端校验（`BLOCK_MODEL_INVALID` / `UNKNOWN_BLOCK_TYPE`）、`block_index` |
| 版本 | 全量快照 + 块哈希、版本列表、diff（3.5.3）、回滚 |
| 权限 v1 | `PermissionResolver` 四步链、动作蕴含、决策来源（AC-13-5） |
| 附件 v1 | 本地磁盘 `IFileStore` + 分片上传 + 认证下载 |
| **页面模板（v2.0 新增）** | `templates` 表落地 + 模板 CRUD 5 端点 + `templateId` 深拷贝语义（§3.8.2b）+ 建页时 `templateId` 深拷贝 |
| **标签（v2.0 新增）** | `labels`/`page_labels` 表 + 标签 CRUD 与合并 6 端点（§3.8.2c）+ `search_documents.labels` 同步 |
| **页面导入（v2.0 新增）** | `POST /pages/{pageId}/import` + `GET /imports/{taskId}`（§3.8.2d），docx/md/html → 块模型 |
| **组织级回收站（v2.0 新增）** | 复用 `trash_entries`，查询范围扩到组织级（§3.8.2a），恢复/彻底删除 |
| **跨空间草稿聚合（v2.0 新增）** | `GET /orgs/{orgKey}/drafts` 与 `/drafts/conflicts`（§3.8.2a） |
| **幂等键（v2.0 新增）** | `idempotency_keys` 表 + 中间件，先接入页面创建与发布（§3.8.11） |
| **分页信封 v2（v2.0 新增）** | 全部列表返回 `{ items, page: { size, hasMore, nextCursor } }`，需要数字的带 `withTotal`（§4.7） |
| 前端联调 | 页面 CRUD + 编辑器提交块 JSON + 版本查看 |

**验收：** 两级以上页面树 + 改名 + 移动 + 删除恢复；同一页面改三版能看 diff 并能回滚；上传 50MB 附件成功下载；无权限用户访问他人空间页面得 404（不是 403 带标题）；同级重名建页返回 `409 PAGE_TITLE_TAKEN` 且 `fieldErrors.title` 有值；用模板建页后页面内容与模板源**不共享块 ID**（改页面不影响模板）；删除空间后能在组织回收站看到并恢复；导入一个 md 文件生成可编辑的块模型页面。

### 7.3 M2 协作（约 3–4 周）

| 交付物 | 关键内容 |
| --- | --- |
| 评论 | 页级 + 行内锚点（`anchor_data`）、回复、解决/重开、表情 |
| 页面级权限 | 页面限制（`restriction_kind`）、自上而下收窄、`restricted_subjects` 同步（含 `search_documents.restricted_subjects`，§3.6.3a） |
| 冲突处理 | `baseVersionId` 校验 + 409 + 冲突面板所需字段（§4.6.5） |
| **编辑态轮询 `/head`（v2.0 补齐）** | `GET /pages/{pageId}/head`（§3.8.4）+ 前端 20s 轮询与 `visibilitychange` 暂停（§4.8） |
| **通知偏好（v2.0 补齐）** | 9 个事件键 + `digestMode` 契约（§3.8.8a） |
| **组织初始化引导（v2.0 补齐）** | `onboarding` 表 + 3 端点（§3.8.2），在组织首次进入时触发 |
| 通知 | 评论回复、@提及、权限变更 |
| 组 | 组织内用户组 CRUD + 成员管理 + 组作为权限主体 |
| **幂等键接入剩余端点（v2.0 补齐）** | 评论创建、上传初始化、模板创建接入 `Idempotency-Key`（§3.8.11） |

**验收：** 两人同时编辑同页 → 后发布者收到 409 且不丢内容；页面级限制生效（空间可见但某页受限 → 该页对同组织非授权成员 403 `RESOURCE_FORBIDDEN`、对跨组织成员 404 `RESOURCE_NOT_FOUND`，两者响应体均无标题）；评论 @ 某人后对方收到通知；**A 编辑页面时 B 发布新版本 → A 的 `/head` 轮询在 20s 内返回更新的 `versionNumber`，A 看到"有新版本"提示且编辑器内容未被替换**；同一操作重放两次（同 `Idempotency-Key`）只产生一条记录。

### 7.4 M3 发现与治理（约 3–4 周）

| 交付物 | 关键内容 |
| --- | --- |
| 全文检索 | `search_documents` + `tsvector`/`GIN` + 中文分词 + 权限过滤进 SQL（3.6），**分页走 keyset 游标（§3.6.4 v2.0）** |
| 搜索 UI 契约 | 结果游标分页、`withTotal=true` 的「共 N 条」、`ts_headline` 的 `<mark>` 片段、`suggest`、最近搜索 |
| 审计 | 关键操作审计日志（权限变更、删除、导出、组织设置），列表带 `withTotal` |
| 组织管理后台 | 成员/邀请/角色、组、组织设置 |
| 平台控制台（v2.2） | `/sys` 总览（T+1）、组织列表/详情/停用/恢复、用户禁用/启用/撤销会话、平台审计查询与导出、系统管理员名单（授予/撤销）；全部要求系统管理员并留痕（§3.8.10） |
| 组织生命周期 | 只读、停用、解散（两阶段 + 冷静期） |
| 观测 | 结构化日志、指标、健康检查（3.10） |
| 限流 | 三层限流（3.10） |

**验收：** 中文标题与正文都能搜到，且搜索结果不泄漏无权页面（含 `totalCount` 计数——这是 P0-2 的最终验证点：用受限页面验证它在 `totalCount` 里也不出现）；`?withTotal=true` 返回的 `totalCount` 与人工核对的可见结果数一致；深翻页（第 20 页）无漏项无重项；权限变更后 60s 内搜索与访问同时生效（主动失效）；被移出组织的用户下一次请求即被拒。

### 7.5 M4 收口（约 2–3 周）

| 交付物 | 关键内容 |
| --- | --- |
| 数据导出 | 组织级导出（页面 + 附件 + 元数据） |
| 账号注销 | `DELETE /me` + 冷静期 + 跨组织数据处理规则 |
| 迁移编排器 | 6.3 的批量迁移工具 + `schema_version` |
| 性能收口 | 页面树/搜索的查询计划检查、连接池参数定档（6.1） |
| 安全复核 | 5.4 的十一个漏点逐条验收 + CI 静态扫描规则上线 |
| 部署文档 | 最小部署单元、密钥清单、分词扩展自检（6.5）、**默认组织/默认空间初始化 SQL 与不变量自检**（`ux_one_default` 恰一行、`is_default_org` 状态 ∈ {Active, ReadOnly}、每组织库 `ux_space_default` ≤1，§2.5.4） |

### 7.6 关键路径与顺序约束

```
M0 分库 + 认证  ──►  M1 内容  ──►  M2 协作  ──►  M3 检索与治理  ──►  M4 收口
        │                              │
        └── 必须先于一切（数据模型定了才能写业务）
                                       └── 页面级权限必须先于检索（否则权限过滤无处取数）
```

**三条不可调换的顺序（v2.0 保持，只补落点）：**

1. **分库路由与组织上下文必须先完成。** 它决定了每个 `DbContext`、每个 Repository、每个迁移的写法。晚做等于全部返工。
2. **页面级权限必须先于全文检索。** 3.6 的权限过滤依赖 `restricted_subjects` 这个由权限模块维护的字段；检索先做会导致权限过滤写成"事后补"，而那正是最容易漏的地方（5.4 ⑤）。**这正是 P0-2 的成因——v1.0 的 `search_documents` DDL 缺这一列，若按"先检索后权限"的顺序实现，建表语句里根本没有这个字段可填。** v2.0 已在 §3.6.3 补齐，并把"权限变更 → `search_documents` 同步"写进 M2 交付物。
3. **块模型 schema 必须先于编辑器联调。** 前端编辑器内部用什么格式都行，但**提交契约**要先冻结；否则前端先做完再改契约，等于两边同时改。

**v2.0 新增的两条顺序约束：**

4. **分页信封必须先于任何列表页开发。** 列表组件（页面树、评论、审计、搜索、回收站、草稿）全部依赖 `{ items, page: { size, hasMore, nextCursor } }` 这一个形状。v1.0 与 03 的信封不一致（offset vs 游标），若先按 03 的 `page/pageSize/total` 做完组件，改回来等于所有列表重写。**M0 结束时就要把 `PagedResult` 的 TS 类型按 §4.7 冻结。**
5. **错误码与鉴权契约必须先于前端拦截器开发。** 拦截器里的 401 分支（`AUTH_TOKEN_EXPIRED` vs `ORG_CONTEXT_STALE` 的不同处理）与错误分档（A/B/C 三档）都是骨架级逻辑，改动会波及所有页面。§4.6 与 §4.10.1 是这两块的唯一依据，M0 阶段就要落地并写进契约测试。

### 7.7 每阶段的"可演示"标准

避免"代码写完了但演示不出来"。每个里程碑结束时必须能演示这条链路，否则不算完成：

| 阶段 | 一句话演示 |
| --- | --- |
| M0 | 注册 → 验证即落默认空间 → 建组织（Provisioning）→ 显式设默认 → 切换 → 两边数据互不可见 |
| M1 | 建空间 → 建三层页面 → 编辑发布 → 看 diff → 回滚 → 用模板建页 → 导入一份 md → 删空间后在组织回收站恢复 |
| M2 | 两人同编冲突 → 页面受限 → 评论 @ 通知 → `/head` 轮询发现他人新版但不清空本地内容 |
| M3 | 中文搜索命中 → 无权结果不出现（含 totalCount 计数）→ 深翻页无重复 → 移出成员立即失效 |
| M4 | 导出整组织 → 批量迁移 N 个库 → 安全清单全绿 |

### 7.8 测试矩阵：默认组织与默认空间（v2.3 新增）

本节是 M0 的**回归必测项**。前置：平台库已预置 `scrinalis_everyone`（`is_default_org=true`）+ 其组织库已建 `everyone` 默认空间与 3 个预置页。

| 编号 | 场景 | 步骤 | 期望 |
| --- | --- | --- | --- |
| D-01 | 新注册落点 | 注册 → 点验证链接 | 200 且 `next="default-home"`；`org_memberships` 恰 1 条（`role=Member`、`is_default=true`、`status=10`）；`GET /me/home` 返回 `scrinalis_everyone` + `everyone` |
| D-02 | 重复验证幂等 | 同一 token 连续提交 2 次 | 第 2 次 `400` + `fieldErrors.token`；成员关系仍为 1 条（用并发脚本直接打 `EnsureDefaultMembershipAsync` 也应只 1 条） |
| D-03 | 删除了组织选择分支 | 前端调 `POST /org-selection/skip` | **404**（路由不存在），OpenAPI 中无该 path；`grep` 全仓无调用 |
| D-04 | 邀请不改默认 | 用户接受另一组织邀请 | 新增 1 条成员关系、`is_default` 仍指向原默认组织；`GET /me` 的 `defaultOrgKey` 不变 |
| D-05 | 创建组织不改默认 | 新建组织并等 `Active` | 新库有唯一 `general` 默认空间；用户 `is_default` 仍为原组织；显式 `PATCH /me` 后才变 |
| D-06 | 用户设默认 | `PATCH /me { defaultOrgKey }`（有成员关系） | 200；旧行 `is_default=false`、新行 `true`，同事务；`ux_user_default` 无冲突 |
| D-07 | 非成员设默认 | `PATCH /me { defaultOrgKey: "不存在的组织" }` | 403 `NOT_A_MEMBER`（不存在则 422 + `fieldErrors.defaultOrgKey`） |
| D-08 | 平台默认切换 | 系统管理员 `POST /sys/orgs/{orgKey}/set-default` | 200；`ux_one_default` 只有一行；`platform_audit_logs` 有 `sysadmin.defaultOrgChanged`；已有用户 `is_default` 未变 |
| D-09 | 默认组织状态校验 | 对 `Provisioning` 组织调 `set-default` | 403 `ORG_UNAVAILABLE` + `details.reason="CANNOT_BE_DEFAULT"`；默认标记未变 |
| D-10 | 停用默认组织 | `POST /sys/orgs/{scrinalis_everyone}/suspend` | 默认标记同事务迁移到另一 Active 组织；审计有 `sysadmin.defaultOrgAutoMigrated`；不变量"默认组织永不 Suspended"成立 |
| D-11 | 默认空间切换 | 空间 Manage 调 `set-default` | 200；`previousDefaultSpaceKey` 正确；`ux_space_default` 仅一行 |
| D-12 | 无 Manage 切换 | 普通成员调 `set-default` | 403 `RESOURCE_FORBIDDEN`（不是 404，也不是 `SYSADMIN_REQUIRED`） |
| D-13 | 删除默认空间 | `DELETE /orgs/{orgKey}/spaces/{everyone}?confirm=true` | 409 `DEFAULT_SPACE_PROTECTED` + `details.spaceKey`；空间未被软删 |
| D-14 | 最后组织保护 | 移出某用户唯一组织的成员关系 | 409 `LAST_ORG_MEMBERSHIP` + `details.action`；成员关系仍 Active |
| D-15 | 无默认空间回退 | 组织库无 `is_default` 行时 `GET /me/home` | 200 且 `spaceKey=null`、`spaceName=null`；前端落 `/o/{orgKey}/home` |
| D-16 | 禁止扇出 | 压测 `GET /me/home`（用户 5 个组织） | 只有平台库 1 次 + 目标组织库 1 次查询；不得遍历 5 个组织库（用 SQL 日志断言连接数） |


---

## 附录 A：本方案与 PRD 的对照

| PRD 条目 | 本方案落点 |
| --- | --- |
| §2.3 默认组织 `Scrinalis_everyone`（`org_key` 按命名规则存为 `scrinalis_everyone`） | 2.5.3 `EnsureDefaultMembershipAsync`（幂等 upsert）+ `organizations.is_default_org` 与 `ux_one_default` |
| §2.3 默认组织可修改（v2.3） | 2.2a.3 + `POST /sys/orgs/{orgKey}/set-default`；用户侧 `PATCH /me { defaultOrgKey }` |
| §2.3 默认空间（v2.3） | 3.4.1 `spaces.is_default` + `ux_space_default`；2.5.4 新组织 `general` / 预置组织 `everyone`；2.6 `GET /me/home` 回退 |
| §2.4 R1–R5 注册流程 | 2.5.1–2.5.3 |
| §2.5 分库约束 | 2.1–2.8 全章 |
| FR-13 R6（Admin 不自动获内容权） | 3.3 判定链第一步不短路 + 5.4 ⑦ |
| FR-15 R5（搜索权限过滤） | 3.6 SQL 内过滤 + 5.4 ⑤ |
| AC-08-1（改名不改 URL） | 4.3 页面路由用 pageId |
| AC-09-6 / AC-10-5 | 3.5.2 选块模型的决定性理由 |
| AC-13-5/13-6/13-7 | 3.3 `PermissionDecision` 记录 + 前端预检；`LAST_MANAGER_REMOVAL`（§4.6.2 B 档） |
| AC-03-5 / NFR-S12（移除即时生效） | 3.9 主动失效 + `org_ver` |
| NFR-A1（单库故障影响面） | 3.10.4 健康检查不遍历组织库 |
| NFR-A5（长任务异步） | 2.5.4 + 3.8 `202 + taskId` |
| NFR-A6 / AC-11-6（重复提交防护） | 3.8.11 `Idempotency-Key` + `idempotency_keys` 表 |
| NFR-S2（会话令牌 HttpOnly/Secure/SameSite） | 3.2.1 双 token + §4.10.1 NFR-S2 逐项对照表 |
| NFR-S4 ① / AC-28-3 | 2.4 组织只从 JWT 推导 + 5.1 第三层 |
| NFR-S8（不泄漏对象存在性） | 5.4 ⑥ |
| NFR-O1（traceId） | 3.10.2 + `ApiError.traceId`（§4.6.1） |
| AC-15-2 / AC-15-7（搜索结果总数与翻页位置） | 4.7.2 `withTotal=true` 的 `totalCount` + keyset 游标 |
| §8.1 角色×动作矩阵 | 3.3 `_implies` 表 |
| **FR-17 页面模板与模板库（v2.0 补）** | 3.8.2b 六端点 + `templates` 表 + 建页 `templateId` 深拷贝 |
| **FR-36 组织初始化与引导（v2.0 补）** | 3.8.2 三端点 + `onboarding` 进度表 + `/o/:orgKey/onboarding` 页 |
| **FR-18 标签管理（v2.0 补）** | 3.8.2c 六端点 + `labels`/`page_labels` + 合并端点 + `search_documents.labels` 同步 |
| **FR-23 回收站（组织级，v2.0 补）** | 3.8.2a 组织级 `trash` 三端点，复用 `trash_entries` 换查询范围 |
| **FR-11 R3 跨空间草稿聚合（v2.0 补）** | 3.8.2a `GET /orgs/{orgKey}/drafts` 与 `/drafts/conflicts` |
| **FR-26 导入 docx/md/html（v2.0 补）** | 3.8.2d `POST /pages/{pageId}/import` + `GET /imports/{taskId}` |
| **FR-12 R4 编辑态协作提示（v2.0 补）** | 3.8.4 `GET /pages/{pageId}/head` + 4.8 20s 轮询规则 |
| **平台系统管理员（v2.2 新增）** | 2.2a `platform_admins` / `platform_audit_logs` + 3.3.2 第 ⓪ 步 + 3.8.10 `/sys/*` 端点（v2.2 为 15 个，**v2.3 增至 16 个**，多出 `set-default`）+ 5.6 安全规则 |
| **FR-24 归档（v2.0 明确口径）** | 3.8.3 归档是空间级动作，页面随空间整体归档，不单独归档页面 |
| **FR-11 R4 / 通知偏好（v2.0 补）** | 3.8.8a 9 个事件键 + `digestMode` |

## 附录 B：术语与命名对照

| 本文用语 | 数据库/代码名 |
| --- | --- |
| 平台主库 | `platform_db` |
| 组织业务库 | `org_<key>`（key 的 `-` 换成 `_`） |
| 组织注册表 | `organizations` |
| 用户-组织映射 | `org_memberships` |
| 全局账号 | `users` |
| 平台系统管理员 | `platform_admins`（`status=10`） |
| 平台审计 | `platform_audit_logs` |
| 组织上下文 | `IOrgScope` / `OrgContext` |
| 连接路由 | `IOrgDbContextFactory` / `IConnectionStringProvider` |
| 权限判定 | `PermissionResolver` |
| 块模型 | `content_json` + `block_index` |
| 搜索文档 | `search_documents` |
| 附件存储抽象 | `IFileStore` |
| 幂等键 | `idempotency_keys`（平台库） |
| 刷新令牌 Cookie | `__Host-scr_rt` |

---

## 附录 C：v2.0 修订对照与闭环清单

**依据**：《Scrinalis 三份交付文档交叉质检与一致性复核报告》§七修复优先级、§八判定。本附录逐条对应报告编号，标注归属、处置与落点。**"已修"指本轮已在本文正文落地；"不归本文"指该问题在 03 号文档，本文只能定口径与给指令，不能代改 03。**

### C.1 归属本文（02）的条目——全部处置

| 报告编号 | 等级 | 问题摘要 | 处置 | 落点 |
| --- | --- | --- | --- | --- |
| **P0-2** | P0 | `search_documents` DDL 缺页面收窄列，按 DDL 建表会导致跨权限检索泄漏 | **已修** | §3.6.3（DDL 补 `restricted_subjects text[] NULL`（v2.1 由 `restricted_group_ids uuid[]` 改名，支持 `user:`/`group:`/`all-members`）+ `labels text[] NULL` + 3 个业务索引 + **v2.1 补 `pg_trgm` 兜底索引 2 个**）、§3.6.3a（两列语义与维护责任）、§3.6.4（检索 SQL 补两条 `WHERE`，`NULL`/`{}`/非空主体集三分语义）、§5.4 ⑤（count 与 list 共用 `WHERE`）、§7.2 M2 交付物（权限变更同步写入） |
| **P1-2** | P1 | 前端路由 `/orgs/:orgKey` vs 03 的 `/o/:orgKey`，四条入口路径也不同 | **已修** | §4.3 整节改写：路径体系采 03（`/auth/*`、`/orgs`、`/o/:orgKey`），声明"完整清单以 03 §2.3 为唯一事实源"，附 v1.0→v2.0 差异对照表与"前端/API 前缀不必相同"说明；§4.9 第 2 条同步；§4.6.2 A 档 `ORG_MISMATCH` 跳转目标改 `/orgs`；§3.8.2 补 3 个组织选择端点（`org-selection/skip`、`org-selection/organization`、`org-invitations/{id}/accept`），使 §2.5.3 的三条分支各有一一对应的 API，而非只有文档里的伪路径。**（v2.3 已作废其中两条：`org-selection/skip` 与 `org-selection/organization` 删除，理由见 §2.5.3；此处保留为修订历史）** |
| **P1-3** | P1 | 03 用 offset + `total`，02 用游标 + `hasMore`，且 02 内部（搜索 SQL 用 offset）自相矛盾 | **已修** | §4.7 整节重写：统一信封 `{ items, page: { size, hasMore, nextCursor }, totalCount?, totalIsExact? }`；§4.7.2 逐列表列出 14 类列表的排序键与 `withTotal` 划分（7 类是、7 类否）；§4.7.4 四条不用 offset 的理由；§4.7.6 搜索端点分页形态；§3.6.4 SQL 改 keyset（P2-1 同批）；§4.10.3 给 03 的三条替换指令 |
| **P1-4** | P1 | 错误码命名、`message` 语义、前端是否映射，三项与 03 全部相反；`PAGE_RESTRICTION@{id}` 是第三种格式 | **已修** | §4.6 整节重写：三档码表（A 档 20 条 / B 档 12 条 / C 档代表 9 条，**v2.3 计数；本条 v2.2 时为 B 档 10 条，v2.3 追加 `LAST_ORG_MEMBERSHIP`、`DEFAULT_SPACE_PROTECTED`**）；§4.6.4 四点答复；§3.3.2 的 `PAGE_RESTRICTION@{node.Id}` 改为固定码 `PAGE_RESTRICTION_DENIED` + `restrictedNodeId` 参数；§4.10.4 给 03 的四条替换指令 |
| **P1-6** | P1 | 6 组端点缺失（模板、onboarding、标签、组织回收站、跨空间草稿、导入），含 5 条 M 级功能无载体 | **已修，无一项推迟** | §3.8.2 补 onboarding 3 端点；§3.8.2a 组织回收站 3 端点 + 跨空间草稿 2 端点；§3.8.2b 模板 5 个新端点 + 1 条既有端点语义补充；§3.8.2c 标签 6 端点；§3.8.2d 导入 2 端点；§3.8.2e 8 行处置表 + "为什么全部补齐而不是推迟"论证；附录 A 补 8 行；§7.2 M1 与 §7.3 M2 交付物 |
| **P1-7** | P1 | `/head` 在 §4.8 与 §6 被当既成端点用，§3.8 清单里没有 | **已修** | §3.8.4 补 `GET /pages/{pageId}/head`（返回 `versionNumber/updatedAt/updatedBy/updatedByName`，不返回内容，权限同读页）；§4.8 轮询表引用它；§7.3 M2 交付物明确"补 `/head`" |
| P1-8 | P1 | 任务需求 .NET 8 vs 本文 .NET 10，决策未闭环（只在评论里说） | **已修** | 头部前提 1 更正归因（"任务需求指定 .NET 8，PRD 未指定"）；§1.5 新增 12 行 net8.0 逐项替换表（目标框架 / EF Core / `PooledDbContextFactory` / Minimal API / `AddJwtBearer` / 限流中间件 / `IProblemDetailsService` / OpenTelemetry / STJ 源生成器 / `HybridCache` / `TimeProvider` / `BackgroundService`） |
| **P1-9** | P1 | `Idempotency-Key` 契约缺失，03 三处要求发送但后端未定义 | **已修** | §3.8.11 全节新增：7 个适用端点、`idempotency_keys` 表 DDL（平台库）、24h 窗口、4 条行为规则、`INSERT ON CONFLICT DO NOTHING` 并发锁、前端配合；§3.8.13 与 `202 + taskId` 的边界；§4.10.5 给 03 的三条替换指令；附录 A 补 NFR-A6 |
| **P2-1** | P2 | 检索 SQL 用 `LIMIT/OFFSET`，违反自家游标规则 | **已修** | §3.6.4 改为 keyset（`LIMIT @size + 1`、`(score, updated_at, id)` 严格小于比较、`id` 第三排序键说明）；§4.7.6 说明"不再有 OFFSET" |
| **P2-2** | P2 | blockId 一处 ULID/UUID v7、一处 UUID v4 | **已修** | §3.5.2 硬约定 1 统一为 UUID v7，补 v7 优于 v4 的三条理由与前端警告（`crypto.randomUUID()` 是 v4，需 `uuid` 包的 `v7()`） |
| P2-6 | P2 | 附件直链在跨组织上下文下的行为未写明 | **已修** | §3.8.12 写死：只按当前会话组织库解析，其他组织一律 404（不跨库、不 403），并给出 M1 验收项 |
| P2-9 | P2 | camelCase 归因为"STJ 默认"，02 未显式约定 | **已修** | §3.8.0 新增：显式 `JsonNamingPolicy.CamelCase` 配置 + 注释说明"框架管线默认 ≠ STJ 默认" + 契约测试取 3 端点 + 1 条手工序列化路径；§4.10.7 固化结论并指出 03 §1.7 需改的一处 |
| P2-4 | P2 | 通知偏好端点缺请求体字段（事件类型枚举） | **已修** | §3.8.8a 新增：9 个事件键（`comment.reply`、`comment.mention`、`page.updated`、`page.permissionChanged`、`page.moved`、`org.invitation`、`org.memberJoined`、`org.roleChanged`、`comment.resolved`；v2.2 删除 `org.quotaWarning`）+ `digestMode: immediate\|hourly\|daily` + 三条约定（事件键与错误码的命名域区分、`digestMode` 是"精简模式"的契约表达、Admin 事件对非 Admin 省略而非 `false`） |
| P2-5 | P2 | 与 P1-8 同一问题（.NET 8 溯源失准） | **已修** | 同 P1-8：头部前提 1 更正 + §1.5 替换表 |

### C.2 归属 03（前端规格）的条目——本文给出权威口径，不代改 03

| 报告编号 | 等级 | 问题摘要 | 本文处置 | 03 需要做什么（已写进 §4.10 各节） |
| --- | --- | --- | --- | --- |
| P0-1 | P0 | 03 用 Cookie-only 鉴权，全线 401 | **定口径**：双 token（access 内存 + Bearer、refresh HttpOnly Cookie） | §4.10.1 全文替换 03 §1.7 认证段落；03 §1.7 顶部加溯源修正句（NFR-S2 约束存储属性而非令牌数量） |
| P1-1 | P1 | XSS 防护在 03 无落点（`innerHTML` 0 次、无 `HighlightedSnippet` 规格） | **定口径**：`<mark>` 标签 + `HighlightedSnippet` 组件契约 + 两条禁令 | §4.10.6；§5.3 表格同步修正 `<b>` → `<mark>` |
| P1-5 | P1 | 块模型 ↔ TipTap 无转换层规格 | **定口径（后端侧责任）**：`blocks[]` 是唯一持久化格式，`PUT draft`/`POST publish` 拒收 TipTap `doc` 与 HTML，不合规返 `422 BLOCK_MODEL_INVALID` | §3.5.2 反向声明已落地；03 需补 `blocksToDoc` / `docToBlocks` 两个纯函数与规则表 |
| P1-6（03 侧部分） | P1 | 03 §2.3 路由表无「API 依赖」列、§8.5 示例 `page.move` 错位 | 本文已把 7 类载体端点全部补齐（C.1），03 侧需补列 | 03 §2.3 加「API 依赖」列；§8.5 改为「API 依赖为空的页面 throw `NotImplementedContractError`」 |
| P2-3 | P2 | 03 §7.7 被引为 code→文案映射表，实际是"禁止文案形态" | **定口径**：映射表取消（改为展示后端 `message`） | §4.10.4 第 3 条：03 §7.7 改名实相符，§6.1 引用改指 02 §4.6 |
| P2-7 | P2 | 03 无「组织 Provisioning 中」前端落点 | **定口径（v2.1 统一）**：`403 ORG_UNAVAILABLE` + `details.state=PROVISIONING` + 3s 轮询 `/orgs/{orgKey}/status` | §2.6 状态→`details.state` 映射表；§4.6.2 A 档 `ORG_UNAVAILABLE` 行；03 §2.3 补 provisioning 页（#51）与错误态 |
| P2-8 | P2 | 03 未承接「Admin 不自动获内容权」 | **定口径**：判定链第一步不短路（§3.3 已定，未变） | 03 需在权限相关页面声明此约束（本文 §5.4 ⑦ 可直接引用） |
| P2-10 | P2 | 03 块类型计数与表格行数矛盾（称 14 类实列 20 类、称 10 种实列 12 种） | **本文无需改**：02 §3.5.2 只给 schema，不承诺块类型数量 | 03 需按 PRD 与表格逐项核对后改写数字；本文不给数量，避免制造第三个数字 |

### C.3 修订统计

| 项 | v1.0 | v2.0 | 变化 |
| --- | --- | --- | --- |
| 总行数 | 2,211 | 3,004 | **+793 行**（`diff -u` 实测：新增 717 行、删除 94 行、净增 793 行） |
| 新增章节 | — | §1.5、§3.6.3a、§3.8.0、§3.8.2a–e、§3.8.8a、§3.8.9、§3.8.11、§3.8.12、§3.8.13、§4.6.1–4.6.5、§4.7.1–4.7.6、§4.10.1–4.10.7、附录 C | 共 30 余个子节 |
| 重写章节 | §4.3（20→约 70 行）、§4.6（约 50→约 160 行）、§4.7（约 15→约 90 行） | — | 三节均为结构重写，非局部修补 |
| §3.8 端点表行数 | 94 行（复核报告的 95 条按更宽的正则口径计） | **138 行（v2.3）** | v2.1 为 123 行；v2.2 先删 1（`GET /orgs/{orgKey}/storage`）再加 15（`/sys/*`）→ 137；**v2.3 删 2**（`org-selection/skip`、`org-selection/organization`）**加 3**（`GET /me/home`、组织级 `set-default`、平台级 `set-default`）→ **138** |
| 路由骨架 | 51 条（50 + `**`） | **56 条（55 + `**`）** | v2.2 删除 #39、新增 #52–#57，编号不复用（38 与 40 之间留空）；v2.3 仅改 #4 的路径与名称（`/auth/welcome`「默认组织入口」），总数不变 |

**v2.1 行数变化**：本轮契约收敛在 v2.0 的 3,004 行基础上净增 282 行（定稿 3,286 行），主要来自 §3.8.0a 的 11 组 JSON 契约与枚举映射表、§3.4.3a 的 `drafts` DDL、§4.3 补全后的 51 条路由骨架（v2.2 已扩为 56 条），以及 403/404、Cookie、错误码等口径重写。

**v2.2 行数变化**：在 v2.1 的 3,286 行基础上净增约 480 行（定稿 3,766 行），主要来自 §2.2a 的两张 DDL（`platform_admins` / `platform_audit_logs`）、§2.4.6 系统管理员上下文解析、§3.2.5 身份签发、§3.8.10 平台控制台端点与 JSON 契约、§5.6 安全规则，以及全文配额语义的删除与改写。**路由由 51 条变 56 条，端点由 123 行变 137 行。**

**v2.3 变更统计**：注册落点从"三步 + 组织选择页"收敛为"验证即入默认组织"，并补默认空间与双 set-default。**删除 2 个端点**（`POST /org-selection/skip`、`POST /org-selection/organization`）、**新增 3 个**（`GET /me/home`、`POST /orgs/{orgKey}/spaces/{spaceKey}/set-default`、`POST /sys/orgs/{orgKey}/set-default`）→ **端点 137→138 行**；**路由仍 56 条**（仅 #4 改名为 `/auth/welcome`）；**错误码 B 档 10→12**（`LAST_ORG_MEMBERSHIP`、`DEFAULT_SPACE_PROTECTED`），**A20 / B12 / C9 = 41**；新增 §2.2a.3、§3.3.6、§7.8，重写 §2.5.2–2.5.4，新增 `spaces.is_default` + `ux_space_default` DDL 与两套默认空间种子 SQL。

**未修项与理由**：本轮范围内**没有需要保留的未修项**。报告归属 02 的全部 P0/P1/P2 均已处置。唯一的"未修"性质是 P2-10（03 侧数字矛盾）与 P2-3（03 侧引用悬空）——这两项在 02 侧没有可修的载体（02 不给块类型数量、不给前端文案表），只能定口径并给 03 指令，见 C.2。

**v2.1 定稿补记**：03 侧遗留的三处 `TODO(api)`（组织设置 PATCH、审计日志 CSV 导出、归档树读取）已全部定义并落入 §3.8 端点表（§3.8.1 `/auth/org-context`、§3.8.2 `PATCH /orgs/{orgKey}` 与 `/audit-logs/export`、§3.8.3 `tree?includeArchived=true`），**不再占位**；同时补齐 `drafts` 表 DDL（§3.4.3a）、异步 diff 端点（§3.8.4）与核心端点 JSON 契约（§3.8.0a）。03 与 PRD 按本版口径同步即可。


---

**文档版本：** v2.3（2026-12-02 注册即入默认组织 `scrinalis_everyone`；新增默认组织／默认空间与 `/me/home` 入口） ｜ **对应 PRD：** Scrinalis 产品需求文档（飞书云文档 token `ZgojbDSWFoBt7ixvzNdcqa3lngI`）｜ **编写日期：** 2026-12-02

**变更记录**：

| 版本 | 日期 | 变更 |
| --- | --- | --- |
| v2.5 | 2026-12-03 | 产品简化定稿：①移除评审/审批/流程（状态机 draft→published→deprecated，发布即新版本，`review` 状态与「检查清单」文案删除）；②移除附件管理页与路由 #20（56→55 条），图片内联正文（点击全屏）、文件一律 download 链接；③新增 `POST /attachments/upload` 简化直传（multipart，100MB 上限）；④评论收敛：`PUT /comments/{id}` resolve 删除、`Comment.state` 废弃、评论无已解决/复制链接，`anchorText` 非空即行内评论（前端锚点高亮+定位），@提及由成员列表选择、后端原样存储；⑤查看页为唯一评论添加入口；⑥前端编辑器 TipTap 全功能 + 6 个自定义块基线固化。端点 138→135 行 |
| v2.4 | 2026-12-03 | 目标框架定稿 .NET 10 / ASP.NET Core 10 / EF Core 10（`net10.0`，`Directory.Build.props` 统一）；§1.5 net8.0 回退表降级为历史备查；缓存基础设施统一采用 HybridCache（L1 必选 + L2 可选 Redis，覆盖 defaultorg / orgctx 等全部短 TTL 键，主动失效语义不变）；无端点/表结构/错误码变更 |
| v2.3 | 2026-12-02 | 注册即入默认组织：`verify-email` 同事务 upsert `org_memberships`（默认组织 = `organizations.is_default_org`，角色 Member、`is_default=true`），返回 `next:"default-home"`；删除 `POST /org-selection/skip`、`POST /org-selection/organization` 与 `FinalizeOrgSelectionAsync` 的三去向，改为 `EnsureDefaultMembershipAsync` + 邀请/创建两条独立入口；新增默认空间：`spaces.is_default` + `ux_space_default`、`scrinalis_everyone` 预置 `everyone`「公共知识区」+3 页、新组织种子 `general`「通用」；默认组织可改：`POST /sys/orgs/{orgKey}/set-default`（系统管理员、平台审计、同事务迁移标记）与 `PATCH /me { defaultOrgKey }`；新增 `GET /me/home`、`GET /me` 增 `defaultOrgKey`、`GET /orgs/{orgKey}` 增 `defaultSpaceKey`、`POST /orgs/{orgKey}/spaces/{spaceKey}/set-default`；路由 #4 改 `/auth/welcome`；新增错误码 `LAST_ORG_MEMBERSHIP`(409)、`DEFAULT_SPACE_PROTECTED`(409)；端点 137→138 行、路由 56 条、错误码 A20/B12/C9=41 |
| v2.2 | 2026-12-02 | 移除存储用量/配额：删 `storage_usage`、`organizations` 两个配额列、`GET /orgs/{orgKey}/storage`、`QUOTA_EXCEEDED`、`ORG_QUOTA_WARNING`、`org.quotaWarning`、路由 #39、`org_metrics_daily.storage_bytes`；新增平台系统管理员：`platform_admins`（唯一事实源）、`platform_audit_logs`、`sys_adm` 声明、`IOrgContextResolver` 系统管理员分支、`PermissionResolver` 第 ⓪ 步、`/sys/*` 15 个端点、路由 #52–#57、3 个新错误码；路由 56 条、错误码 A 档 20 条 |
| v2.1 | 2026-12-02 | 契约缺口收敛：Cookie Path、403/404 口径、端点与 JSON 契约、错误码/存储上限/分词/枚举统一 |
