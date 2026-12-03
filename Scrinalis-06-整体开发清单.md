# Scrinalis 整体开发清单

| 项目 | 内容 |
| --- | --- |
| 版本 | v1.0（2026-12-02） |
| 对应契约 | 01 PRD **v1.2** ｜ 02 架构 **v2.3** ｜ 03 前端规格 **v2.3** ｜ UI 原型 56 路由 |
| 适用方式 | 后端自研（**.NET 10 定稿** + PostgreSQL 分库，详见 02 v2.5）；前端按 03 v2.3 + v2.5 简化定稿实现（Angular 22，TipTap 3.x 全功能编辑器已交付：表格/任务列表/图片内联/对齐/文字色/字号字体/上下标/高亮 + 提示框/状态/折叠/目录/Include/页面链接/评论锚点） |
| 清单性质 | **依赖顺序 + 验收门禁**，不是排期承诺。规模列 S/M/L 只表示相对工作量，用于排先后，不折算人日 |

---

## 一、开工前必须冻结的 14 个契约

这 12 项一旦变动，前后端与 AI 生成代码会同时返工。开工前逐项打勾，之后任何变更走版本升级。

| # | 契约 | 冻结值 | 事实源 |
| --- | --- | --- | --- |
| 1 | 路由 | **55 条 = 54 页面落点 + `**`**；M45 / S7 / A4；#39 作废、#3 已并入注册页、#20 附件管理已删除（v2.5，编号不复用） | 03 §2.3 + 02 v2.5 摘要 |
| 2 | 权限判定 | 成员 → 空间 → 页面收窄（父→子，含自身）→ 动作蕴含；组织 Admin 不短路 | 02 §3.3 |
| 3 | 系统管理员 | `platform_admins` 唯一事实源；`PermissionResolver` 第 ⓪ 步短路；不建成员关系 | 02 §2.2a / §3.3.2 |
| 4 | 错误模型 | A 档 20（通用 17 + 平台 3）/ B 档 10 / C 档默认；`code` 分支、`message` 直出 | 02 §4.6 |
| 5 | 分页 | 游标 `cursor/size/withTotal`；只有 10 类列表带 `withTotal` | 02 §3.8 / 03 §1.7.5 |
| 6 | 块模型 | `{version, blocks}`；20 类块 / 12 种 marks 封闭枚举；UUID v7 | 02 §3.5 / 03 §5.1 |
| 7 | 并发 | 整页 `baseVersion` 乐观锁 + `blockDiff`；409 后逐块三选一 | 02 §3.4 / 03 §6.2 |
| 8 | 鉴权 | access token 内存 15min；refresh `__Host-scr_rt`（Secure + SameSite=Lax + **Path=/**） | 02 §3.2 |
| 9 | 存储 | **无配额/用量**：仅单文件 100MB + 类型/魔数校验 | 01 FR-27 / 02 §3.7 |
| 10 | 403/404 | 同组织无权 403 `RESOURCE_FORBIDDEN`；不存在/跨组织 404 `RESOURCE_NOT_FOUND` | 02 §5.4⑥ |
| 11 | 组织状态 | `ORG_UNAVAILABLE` + `details.state`（PROVISIONING / READONLY / DISABLED）；状态不放宽权限 | 02 §2.6 |
| 11a | 默认落点 | 注册验证即入平台默认组织；登录/根/`**` → `GET /me/home` → 默认空间；失败回 `/orgs` | 02 §2.5 / §2.6 |
| 11b | 默认组织与默认空间 | 平台默认组织唯一、系统管理员可改；用户默认组织用 `PATCH /me`；每组织一个默认空间（`spaces.is_default`），默认空间不可删 | 02 §2.2a.3 / §3.4.1 |
| 12 | 数据库边界 | 平台库 8 张表 + 每组织库 19 张表；跨库查询一律禁止（`GET /me/home` 只允许「平台库 + 单个组织库」两次读） | 02 §2.1–§2.2a |

---

## 二、里程碑与出口条件

| 里程碑 | 目标 | 出口条件（缺一不可） |
| --- | --- | --- |
| **M0 契约冻结** | 文档、原型、交接清单一致 | 14 项契约逐条确认；55 条路由可点；`grep` 禁用项零命中（禁用项见 07 附录 C：评审/审批、附件管理、评论已解决、存储配额、组织选择端点） |
| **M1 地基可跑** | 注册 → 默认组织/默认空间 → 权限内核 → 空壳页面 | 注册/验证/自动入默认组织/登录落点全通；建组织到 Active；`PermissionResolver` 单测覆盖 4 层链；55 条路由有落点组件 |
| **M2 内容闭环** | 建空间 → 页面树 → 编辑 → 发布 → 版本 | 页面可建/移/复制/删；块编辑器保存发布；版本对比与回滚可用；草稿与冲突流程可用 |
| **M3 协作闭环** | 评论、@、通知、权限面板 | 行内评论定位准确；@ 只在本组织；通知四组可用；空间/页面权限保存后立即生效 |
| **M4 发现与资产** | 搜索、附件、回收站、收藏、模板、PDF | 搜索 60s 内可命中且不越权；附件分片续传；删除可恢复；PDF 版式正确 |
| **M5 治理** | 组织管理、审计、组织设置、**平台控制台** | 成员/组/审计/设置可用；系统管理员可跨组织进入并留痕；暂停/恢复、停用用户、名单管理可用 |
| **M6 收口** | S 级能力、可访问性、性能、安全 | S 级按开关上线；axe 无阻断项；P95 达标或回填目标；越权用例集全拒绝 |
| **M7 上线** | 部署、备份、演练、运维手册 | 单组织恢复演练通过；灰度与回滚可执行；告警覆盖 5 条黄金信号 |

> 关键路径：**M1 权限内核 → M2 编辑器 → M3 权限面板 → M5 平台控制台**。搜索、附件、S 级能力都可并行，但不能插到权限内核之前。

---

## 三、后端任务清单

### A. 平台地基（M0–M1）

| ID | 任务 | 交付物 | 依赖 | 规模 |
| --- | --- | --- | --- | --- |
| BE-A1 | 解决方案骨架 | `Api` / `Application` / `Domain` / `Infrastructure` 四层；`Directory.Build.props` 锁 `net10.0` | — | S |
| BE-A2 | 平台库迁移 | `users`、`user_sessions`、`organizations`、`org_memberships`、`org_invitations`、`org_provisioning`、`platform_admins`、`platform_audit_logs` 八张表 | BE-A1 | M |
| BE-A3 | 组织库迁移器 | 19 张表 + 系统内置数据（`org-admins` / `all-members` / 6 类模板）；建库幂等 | BE-A2 | L |
| BE-A4 | 配置与密钥 | `db_secret_ref` 解析、连接串不落库、`SCR_BOOTSTRAP_SYSADMIN_EMAIL` | BE-A1 | S |
| BE-A5 | 可观测性 | 结构化日志（含 `traceId`）、指标、健康检查、审计写入器 | BE-A1 | M |
| BE-A6 | 错误中间件 | `application/problem+json`、A/B/C 三档、`traceId` 回填 | BE-A1 | M |

### B. 身份、组织与平台管理员（M1）

| ID | 任务 | 交付物 | 依赖 | 规模 |
| --- | --- | --- | --- | --- |
| BE-B1 | 注册与验证 | 注册、验证邮件、重发（60s）、条款记录、`next: org-selection` | BE-A2 | M |
| BE-B2 | 登录与会话 | 登录、记住我、刷新单飞、登出、限流与锁定；`__Host-scr_rt` 正确属性 | BE-B1 | M |
| BE-B3 | 密码找回 | 30 分钟一次性令牌、重置后撤销全部会话 | BE-B2 | S |
| BE-B4 | 邀请与建组织（注册后入口） | `POST /org-invitations/{id}/accept`、`POST /orgs`；均不改用户默认组织；`MEMBERSHIP_EXISTS` 409 | BE-B2 | M |
| BE-B9 | 默认组织收口 | `EnsureDefaultMembershipAsync`（验证即入默认组织，幂等）；`GET /me` 增 `defaultOrgKey`；`PATCH /me { defaultOrgKey }`；最后组织保护 409 `LAST_ORG_MEMBERSHIP` | BE-B4 | M |
| BE-B5 | 建库任务 | `Provisioning` → `CREATE DATABASE` → 迁移 → `Active`；失败可重试；`GET /orgs/{orgKey}/status` | BE-A3 | L |
| BE-B6 | 组织切换与上下文 | `POST /auth/org-context` 重建 token；`orgVer` 版本比对；`ORG_CONTEXT_STALE` | BE-B2 | M |
| BE-B7 | **系统管理员身份** | `platform_admins` 授予/撤销、最后一人与自我撤销保护、`sys_adm` 声明、撤销后 `token_version` 自增 | BE-B2 | M |
| BE-B8 | 平台审计 | 进入组织、打开正文（5 分钟合并）、写操作、状态与名单变更写入 `platform_audit_logs` | BE-B7 | M |

### C. 权限内核（M1，最高优先级）

| ID | 任务 | 交付物 | 依赖 | 规模 |
| --- | --- | --- | --- | --- |
| BE-C1 | `PermissionResolver` | 四步链 + 第 ⓪ 步系统管理员短路；返回 `PermissionDecision` 决策链 | BE-B6 | L |
| BE-C2 | 动作蕴含 | `Manage ⊃ Edit ⊃ Comment ⊃ View`；`Edit` 含建子页；`Comment` 隐式 `View` | BE-C1 | S |
| BE-C3 | 权限写入 | 空间权限 `PUT`、页面限制 `PUT`；`add/remove` 变更集；幂等 | BE-C1 | M |
| BE-C4 | 两个防呆 | `LAST_MANAGER_REMOVAL`、自锁预判（overlay 判定） | BE-C3 | M |
| BE-C5 | 决策链输出 | 每层来源 `space-default` / `inherited-from-parent` / `page-own` / `platform-admin` | BE-C1 | S |
| BE-C6 | 越权测试集 | 跨组织、无 View、父子收窄、系统管理员绕过但受生命周期限制 | BE-C4 | M |

### D. 空间与页面（M2）

| ID | 任务 | 交付物 | 依赖 | 规模 |
| --- | --- | --- | --- | --- |
| BE-D1 | 空间 CRUD | 建/改/归档/删除（进回收站）；`spaceKey` 唯一与 `SPACE_KEY_REQUIRED_ON_RESTORE`；`spaces.is_default` 唯一标记、`set-default`、默认空间不可删（409 `DEFAULT_SPACE_PROTECTED`） | BE-C1 | M |
| BE-D1a | 默认空间种子 | `scrinalis_everyone` 预置 `everyone`「公共知识区」+3 页；新组织 Provisioning 建 `general`「通用」 | BE-A3 | M |
| BE-D1b | 默认落点解析 | `GET /me/home` 返回 `orgKey/spaceName/spaceKey`；无默认空间时 `spaceKey=null`；禁止扇出 | BE-B9 | M |
| BE-D2 | 页面 CRUD | 建/重命名/移动/复制/删除；`PAGE_TITLE_TAKEN` | BE-D1 | L |
| BE-D3 | 页面树 | `GET .../tree`（含 `includeArchived`）、懒加载、排序、循环引用校验 | BE-D2 | M |
| BE-D4 | 删除影响清单 | `GET /pages/{id}/delete-impact`；级联删除进回收站 | BE-D2 | M |
| BE-D5 | 页面头与元信息 | `GET /pages/{id}/head`；`version`、`updatedAt`、`can` 能力位 | BE-D2 | S |

### E. 块编辑器（M2）

| ID | 任务 | 交付物 | 依赖 | 规模 |
| --- | --- | --- | --- | --- |
| BE-E1 | 块模型与注册表 | 20 类块 / 12 种 marks 封闭枚举；`BlockTypeRegistry`；`UNKNOWN_BLOCK_TYPE` | BE-D2 | L |
| BE-E2 | 草稿 | `drafts` 表、`PUT /pages/{id}/draft`、仅本人可见、`base_version` | BE-E1 | M |
| BE-E3 | 发布 | `POST /pages/{id}/publish`；版本快照、字数统计、`content_json` | BE-E2 | M |
| BE-E4 | 409 冲突 | 整页乐观锁 + `blockDiff`；响应带双方块与共同祖先 | BE-E3 | L |
| BE-E5 | 导出渲染 | `GET /pages/{id}/render`；宏求值（TOC / Include / 页面链接卡片）与循环检测 | BE-E1 | L |

### F. 协作（M3）

| ID | 任务 | 交付物 | 依赖 | 规模 |
| --- | --- | --- | --- | --- |
| BE-F1 | 评论与回复 | 页面评论、回复、解决/重开；有 View 即可评论；空间可关评论 | BE-C1 | M |
| BE-F2 | 行内评论锚点 | 锚点存 `blockId + textRange`；块变更后的降级显示 | BE-E3 | M |
| BE-F3 | @ 提及 | 仅本组织成员与组；排除系统管理员；候选 8 条上限 | BE-F1 | M |
| BE-F4 | 通知 | 四组列表、已读、全部已读、10 分钟内聚合 | BE-F3 | M |
| BE-F5 | 关注与偏好 | watch 页面/空间；`digestMode`；9 个事件键 | BE-F4 | M |
| BE-F6 | 通知补偿 | 评论成功但通知失败时后台重试，评论仍成功 | BE-F4 | S |

### G. 发现（M3–M4）

| ID | 任务 | 交付物 | 依赖 | 规模 |
| --- | --- | --- | --- | --- |
| BE-G1 | 搜索索引 | `search_documents` + `jiebacfg` + `pg_trgm` 兜底；权限字段 `restricted_subjects` | BE-C1 | L |
| BE-G2 | 搜索查询 | 关键词、空间、作者、时间、类型；游标 + `withTotal`；60s 内可见 | BE-G1 | M |
| BE-G3 | 建议与最近 | `suggest`（≤6 条）、`search/recent` 浏览态 | BE-G2 | S |
| BE-G4 | 收藏与最近访问 | `stars`、`recents`（50）、`recent-edits`（30）、清除 | BE-B6 | S |
| BE-G5 | 模板库 | 系统/组织/空间三级；另存为冻结块快照；系统模板只读 | BE-E1 | M |
| BE-G6 | 标签（S） | 词表、重命名、合并、引用数；`labels[]` 过滤 | BE-G2 | M |

### H. 资产与恢复（M4）

| ID | 任务 | 交付物 | 依赖 | 规模 |
| --- | --- | --- | --- | --- |
| BE-H1 | 附件上传 | `init` → 分片 → `complete`；10MB 阈值；断点续传；**无配额校验** | BE-D2 | L |
| BE-H2 | 附件版本 | 同名重传生成新版本、旧版可下载；引用位置 | BE-H1 | M |
| BE-H3 | 直链鉴权 | `GET /attachments/{id}/content` 走页面 View；跨组织 404 | BE-H1 | M |
| BE-H4 | 版本历史 | 列表、单版本、回滚（生成新版本）、超大 diff 异步任务 | BE-E3 | M |
| BE-H5 | 回收站 | 页面/附件/评论；保留期；恢复与永久删除；冲突改名 | BE-D4 | M |
| BE-H6 | 导出 PDF | 版式、目录书签、含子页、后台任务与 24h 链接 | BE-E5 | L |
| BE-H7 | 导入（S） | docx / md / html；202 + taskId；失败清单 | BE-E1 | M |

### I. 治理与平台控制台（M5）

| ID | 任务 | 交付物 | 依赖 | 规模 |
| --- | --- | --- | --- | --- |
| BE-I1 | 成员与邀请 | 列表、邀请、角色、移除、撤销邀请；`LAST_ADMIN_REMOVAL` | BE-B6 | M |
| BE-I2 | 组管理 | 组 CRUD、成员增删、系统组只读、删除前解绑 | BE-I1 | M |
| BE-I3 | 组织设置 | `PATCH /orgs/{orgKey}`（名称/简介/权限基线/保留期）；解散双确认 + 冷静期 | BE-I1 | M |
| BE-I4 | 组织审计 | 列表 + CSV 导出（202 + taskId）；与平台审计隔离 | BE-A5 | M |
| BE-I5 | **`/sys/overview`** | 组织/用户/页面计数（T+1）；待处置组织；最近平台动作 | BE-B7 | M |
| BE-I6 | **`/sys/orgs` 与详情** | 搜索、状态筛选、游标分页；单组织统计；暂停/恢复（原因必填） | BE-I5 | M |
| BE-I7 | **`/sys/users`** | 全平台检索、详情（所属组织）、停用/启用、强制下线 | BE-B7 | M |
| BE-I8 | **`/sys/audit-logs`** | 平台审计查询 + 导出；`orgKey` 过滤只查单组织业务审计 | BE-B8 | M |
| BE-I9 | **`/sys/admins`** | 名单、授予、撤销；两个 409 保护 | BE-B7 | S |
| BE-I10 | 跨组织访问 | 非成员系统管理员解析 `orgKey`；`role=SystemAdmin`；生命周期写入拦截 | BE-C1 | M |

### J. 个人设置与合规（M5–M6）

| ID | 任务 | 交付物 | 依赖 | 规模 |
| --- | --- | --- | --- | --- |
| BE-J1 | 个人资料 | `GET/PATCH /me`、头像、邮箱变更、密码修改 | BE-B2 | S |
| BE-J2 | 通知偏好 | 10 个事件开关 + `digestMode` | BE-F5 | S |
| BE-J3 | 数据导出与注销 | 个人数据包、7 天冷静期、唯一 Admin 阻断 | BE-I1 | M |
| BE-J4 | 会话管理 | 全端会话列表、撤销单个/全部；系统管理员 8 小时上限 | BE-B2 | S |

---

## 四、前端任务清单（AI 生成 + 人工验收）

| ID | 任务 | 验收要点 | 依赖 |
| --- | --- | --- | --- |
| FE-1 | 工程骨架 | Angular 22 standalone、路由懒加载三个根（org / editor / sys）、`core/api`、`ErrorPresenter` | 契约冻结 |
| FE-2 | 设计系统 | 全部 `--scr-*` token、SCSS 无 HEX/随手 px、亮暗主题 | FE-1 |
| FE-3 | 布局壳 | TopBar 六槽（通知/头像最右）、280px 侧栏仅按钮折叠、40px 粘顶面包屑、唯一滚动区 | FE-2 |
| FE-4 | 路由与守卫 | 55 条路由逐一落点；`authGuard → orgGuard → permissionGuard`；`/sys` 用 `sysAdminGuard`；登录/根/`**` 走 `defaultHomeResolver` | FE-1 |
| FE-5 | 错误分流 | A 档 20（switch 17 + 平台 3 独立分支）；B 档 `fieldErrors` 落位；C 档直出 `message` | FE-1 |
| FE-6 | 组织与空间 | 组织切换、空间目录、空间首页、空间设置；#4 默认组织入口；#9 设为默认组织；#45 默认组织下拉；#23 设为默认空间 | FE-4 |
| FE-7 | 页面树 | 懒加载、拖拽四条约束、键盘、折叠态一级图标 + 子级浮层 | FE-6 |
| FE-8 | 编辑器 | 两行工具栏、块手柄、slash 菜单、自动保存状态机、离开三按钮、冲突逐块选择 | FE-7 |
| FE-9 | 评论 | 行内浮层、@ 候选、解决/重开、通知联动 | FE-8 |
| FE-10 | 权限 | 空间矩阵、页面限制、来源标签、自锁预判、新建页面即设权限 | FE-8 |
| FE-11 | 搜索与版本 | 建议 200ms 防抖、过滤、游标「加载更多」；并排 diff、回滚备注 | FE-6 |
| FE-12 | 附件与回收站 | 分片进度、断点续传、版本列表、引用位置；恢复与永久删除确认 | FE-8 |
| FE-13 | 组织管理 | 成员、组、审计导出、组织设置、回收站 | FE-6 |
| FE-14 | **平台控制台** | 6 页；240px 独立侧栏；无搜索框；暂停/恢复/停用二次确认；名单保护；#54 设为平台默认组织（原因 + 二次确认） | FE-4 |
| FE-15 | **系统管理员横幅** | 组织内常驻、不吸顶、可退出；只读/暂停时写按钮禁用并提示 | FE-14 |
| FE-16 | 个人设置 | 资料、通知偏好、偏好（主题）、数据与账号 | FE-4 |
| FE-17 | 三态与空态 | 每页 loading / empty / error；文案取 03 §7.5 | 各页 |
| FE-18 | 可访问性 | Tab 顺序、skip link、焦点环、`aria-current`、`Esc`、`/` 聚焦 | FE-3 |
| FE-19 | i18n 与格式化 | `zh-CN.json`；相对时间、数字千分位、`tabular-nums` | FE-2 |
| FE-20 | 契约验收 | 路由 56、端点零自造、`grep` 无 demo 数据、无 `innerHTML` | 全部 |

**给 AI 的生成顺序**（一次只喂一个切片，避免一次性生成 55 页导致质量崩）：

1. 骨架 + token + 布局壳 + 登录/组织选择
2. 空间目录 + 空间首页 + 页面树
3. 编辑器 + 草稿 + 冲突 + 版本
4. 评论 + 通知 + 权限面板
5. 搜索 + 附件 + 回收站 + 模板
6. 组织管理 + 审计 + 设置
7. 平台控制台 6 页 + 系统管理员横幅
8. 个人设置 + 错误页 + 三态补齐

---

## 五、纵向切片（每条都能端到端演示）

| 切片 | 后端 | 前端 | 演示脚本 |
| --- | --- | --- | --- |
| VS1 登录 | BE-B1/B2/B3/B9 | FE-1/FE-5/FE-6 | 注册 → 验证 → 自动入默认组织 → 默认空间 → 刷新 → 登出 |
| VS2 建组织 | BE-B4/B5/B9 | FE-6 | 建组织 → Provisioning 轮询 → Active → 进入新组织并设为默认 |
| VS3 建空间与页 | BE-D1/D2/D3 | FE-6/FE-7 | 建空间 → 建页 → 拖拽移动 → 刷新树 |
| VS4 编辑发布 | BE-E1–E4 | FE-8 | 编辑 → 自动保存 → 发布 → 版本 +1 |
| VS5 冲突 | BE-E4 | FE-8 | 双开编辑 → 后保存 409 → 逐块三选一 |
| VS6 权限 | BE-C1–C5 | FE-10 | 收窄页面 → 他人 403 → 自锁被阻断 |
| VS7 评论通知 | BE-F1–F5 | FE-9 | 行内评论 → @ 提及 → 对方通知 |
| VS8 搜索 | BE-G1/G2 | FE-11 | 发布 → 60s 内命中 → 无权结果不出现 |
| VS9 附件 | BE-H1–H3 | FE-12 | 80MB 分片 → 断网续传 → 直链鉴权 |
| VS10 回收站 | BE-H5 | FE-12 | 删除 → 影响清单 → 恢复 → 权限与评论回原 |
| VS11 组织治理 | BE-I1–I4 | FE-13 | 邀请 → 改角色 → 审计导出 |
| VS12 平台治理 | BE-I5–I10 | FE-14/FE-15 | 系统管理员进入他组织 → 编辑 → 暂停 → 恢复 → 审计可见 |
| VS13 个人设置 | BE-J1–J4 | FE-16 | 改资料 → 改默认组织 → 通知偏好 → 导出 → 注销冷静期 |

---

## 六、本次功能变更的落地清单

### 6.1 移除存储用量

| 层 | 要做的事 | 验收 |
| --- | --- | --- |
| 数据库 | 不建 `storage_usage`；`organizations` 不含 `storage_quota_bytes` / `quota_warning_thresholds`；`org_metrics_daily` 不含 `storage_bytes` | 迁移脚本 grep 零命中 |
| 接口 | 不实现 `GET /orgs/{orgKey}/storage`；`PATCH /orgs/{orgKey}` 拒绝配额字段（400 + `fieldErrors`） | 契约测试 |
| 上传 | 只校验单文件大小、类型、魔数、权限；不查累计用量 | 上传 101MB 被拒，连续上传不受总量影响 |
| 前端 | 删除 #39 页面、主页配额卡、设置配额页签、`QuotaBar`、90/95 阈值、`QUOTA_EXCEEDED` / `ORG_QUOTA_WARNING` 处理 | `grep -ri "quota\|配额\|存储用量"` 零命中 |
| 运维 | 磁盘容量只做 Prometheus 告警，不进任何产品界面 | 平台控制台无容量字段 |

### 6.2 注册即入默认组织与默认空间（v1.2 / v2.3）

| 层 | 要做的事 | 验收 |
| --- | --- | --- |
| 数据库 | `spaces.is_default` + 部分唯一索引；`scrinalis_everyone` 种子（`everyone` + 3 页）；新组织种子（`general`）；`organizations.is_default_org` 唯一 | 迁移可在空库与老库重跑；种子幂等 |
| 注册 | `verify-email` 同事务写默认组织成员关系并设 `is_default`；返回 `next: default-home` | 重复验证不产生重复成员；无组织用户为 0 |
| 端点 | 删 `org-selection/skip`、`org-selection/organization`；加 `GET /me/home`、两个 `set-default`；`PATCH /me` 支持 `defaultOrgKey` | 契约测试；`/me/home` 不做跨库扇出 |
| 默认空间 | 空间设置可 `set-default`；默认空间删除返回 409 `DEFAULT_SPACE_PROTECTED` | 切换后登录落点变化；删除被拒 |
| 默认组织 | 组织列表/个人设置可改；#54 平台默认组织仅系统管理员可改并留审计 | 改后重新登录落点变化；平台默认只影响新注册 |
| 前端 | #4 改为 `/auth/welcome`，解析 `GET /me/home` 后 1.5s 跳转；#9/#23/#45/#54 增加默认入口 | 注册后不出现组织选择页；失败可回 `/orgs` |
| 保护 | 移除/退出最后一条成员关系 409 `LAST_ORG_MEMBERSHIP` | 不出现「已激活但无组织」 |

### 6.3 新增系统管理员

| 层 | 要做的事 | 验收 |
| --- | --- | --- |
| 数据库 | `platform_admins`（status/授予人/原因/撤销时间）+ `platform_audit_logs` | 两表迁移 + 索引就绪 |
| 引导 | `SCR_BOOTSTRAP_SYSADMIN_EMAIL` 幂等写入首个管理员 | 重启两次不产生重复行 |
| 认证 | token 带 `sys_adm`；`GET /me.isSystemAdmin`；撤销后 5 分钟内全端失效 | 撤销后旧 token 被拒 |
| 权限 | 第 ⓪ 步短路；不建成员关系；不进成员列表 / @ 候选 / 通知 | 成员列表查不到他；@ 搜不到 |
| 生命周期 | Provisioning 无内容；ReadOnly/Suspended 可读不可写 | 暂停后写请求 403 `ORG_UNAVAILABLE` |
| 接口 | 16 个 `/sys/*` 端点；非管理员 403 `SYSADMIN_REQUIRED` | 逐端点契约测试 |
| 审计 | 进入组织、打开正文、写操作、状态/名单变更全部留痕；组织管理员不可见 | 平台审计可查、组织审计不可见 |
| 前端 | 6 页控制台、独立侧栏、头像菜单入口、组织内横幅、`sysAdminGuard`、设为平台默认组织 | 55 条路由可点；非管理员访问落 #48 |
| 安全 | 不能自我撤销、不能撤销最后一人、会话上限 8 小时 | 两个 409 用例通过 |

---

## 七、验收门禁（每个 PR / 每个里程碑都跑）

**后端**

- [ ] 契约测试：§3.8 每个端点的请求/响应字段与 02 v2.2 一致，未知字段按 400 拒绝
- [ ] 权限测试：四层链 + 系统管理员第 ⓪ 步 + 生命周期，正向与反向各一遍
- [ ] 越权测试：跨组织 URL、伪造 org 参数、附件直链、无 View 页面 ID 直访
- [ ] 分页测试：`hasMore=false` 时不再请求；未带 `withTotal` 不返回总数
- [ ] 幂等测试：同 key 同 body 复用；同 key 异 body 409
- [ ] 审计测试：系统管理员每个写动作都有 `platform_audit_logs` 记录
- [ ] 迁移测试：空库建库、老库升级、单组织恢复三条路径均可重跑

**前端**

- [ ] 55 条路由逐条可打开，无空白页、无控制台报错
- [ ] 每条路由的 API 调用都在 §2.3 依赖列内，无自造端点
- [ ] 三态齐备：loading 骨架、空态文案、错误分流
- [ ] `grep -ri "quota\|配额\|存储用量"` 零命中；`grep -rn "innerHTML"` 仅白名单组件
- [ ] `grep -rn "__demo"` 仅出现在原型目录，不进入 `src/`
- [ ] axe 扫描无 serious/critical；键盘可完成「建页 → 发布 → 评论」
- [ ] 1024px 宽下管理页不横向溢出；<1024px 显示只读提示

**文档**

- [ ] 01 / 02 / 03 / 06 / 交接清单 / 原型 六处计数一致：56 路由、M45/S7/A4、A 档 20 / B 档 12、41 条错误码、138 行端点、16 个 `/sys` 端点
- [ ] 任何口径变更都同步四处：PRD 规则、02 契约、03 页面规格、原型行为

---

## 八、明确不做（防蔓延）

| 不做 | 原因 | 重启条件 |
| --- | --- | --- |
| 跨组织内容搜索 / 全局搜索 | 分库下需扇出到数千库，延迟与成本不可控 | 引入独立搜索集群并做权限过滤 |
| 跨组织共享空间 | 架构级变更（跨库授权与联合检索） | 产品确认要做多租户协作 |
| 系统管理员"模拟登录/代操作" | 审计归属会失真 | 需要强审计的 impersonation 设计 |
| 存储配额与套餐计费 | 本期整体移除 | 商业化定价确定后重新立项 |
| 实时协同（CRDT） | 本期用整页乐观锁 + blockDiff | 并发编辑成为主要痛点 |
| 移动端编辑 | 本期只读 + 评论 | 独立移动端项目 |
| 页面级归档 | S 级，本期菜单不显示入口 | 按 02 §3.8.2e 预留端点上线 |
| 多语言界面 | 本期仅中文 | 出海需求确认 |

---

## 九、风险登记（按影响排序）

| # | 风险 | 触发信号 | 缓解 |
| --- | --- | --- | --- |
| 1 | 权限判定实现偏移（Admin 短路、父子收窄漏层） | 出现"管理员能看所有页面"或"子页授权突破父级" | `PermissionResolver` 单测先行；action 无默认值；判定链返回来源 |
| 2 | 系统管理员被做成组织成员 | 成员列表出现系统管理员、@ 能搜到 | 代码评审硬规则；DB 不写 `org_memberships`；契约测试断言 |
| 3 | 分库连接池耗尽 | 组织数上升后 P95 抖动、超时增多 | `PooledDbContextFactory` LRU + `max_pool_size`；压测 50 组织并发 |
| 4 | Provisioning 卡住 | 用户停在 #51 超过 2 分钟 | 建库任务幂等 + 重试 + 失败告警；`status` 可查询 |
| 5 | 编辑器块模型漂移 | AI 自造块类型、marks 数量对不上 | 20 类块 / 12 marks 封闭枚举；`UNKNOWN_BLOCK_TYPE` 422 |
| 6 | 搜索越权 | 无 View 用户搜到标题 | 索引写 `restricted_subjects`；查询先过滤再排序；AC 用例覆盖 |
| 7 | 附件直链绕过 | 未登录可下载 | 内容端点强制走页面 View；跨组织 404 |
| 8 | 平台审计量过大 | 页面访问日志暴涨 | 同用户同页 5 分钟合并；按月分区；只存必要字段 |
| 9 | AI 生成偏离契约 | 出现未列端点、假数据、自造组件 | 按切片喂料；每次生成后跑第七节门禁；原型只作视觉参照 |
| 10 | 文档漂移 | 路由数、错误码数、端点表对不上 | 以 03 §2.3 与 02 §3.8 为唯一事实源；改动必须四处同步 |
| 11 | 默认组织落点错乱 | 用户登录进错组织、建组织后默认未切换 | `GET /me/home` 单一解析入口；`is_default` 唯一索引；D-01–D-16 用例 |
| 12 | 默认空间被删 | 组织无落点、登录 404 | `spaces.is_default` 保护 + 409；删除前必须 `set-default` |

---

## 十、Definition of Done（单个功能）

1. **契约**：请求/响应/错误码与 02 v2.2 一致，未新增未列端点。
2. **权限**：正向可用、反向被拒，且拒绝响应不泄露对象标题。
3. **审计**：写操作有审计记录；系统管理员动作进平台审计。
4. **三态**：loading / empty / error 都有，文案来自 03 §7.5。
5. **可访问性**：键盘可达、焦点可见、`aria-*` 正确。
6. **分页**：游标正确，`hasMore=false` 停止，未请求 `withTotal` 不显示总数。
7. **测试**：至少一条端到端用例覆盖该功能的主路径 + 一条边界。
8. **文档**：若改变契约，01/02/03/原型/本清单同步更新。

---

## 十一、建议的推进顺序（一页版）

```
第 1 步  冻结 14 项契约 + 跑通工程骨架（BE-A1..A6 / FE-1..FE-3）
第 2 步  身份与组织（BE-B1..B8）+ 权限内核（BE-C1..C6）→ M1
第 3 步  空间/页面/编辑器（BE-D / BE-E）+ 前端 FE-6..FE-8 → M2
第 4 步  评论/通知/权限面板（BE-F / FE-9..FE-10）→ M3
第 5 步  搜索/附件/版本/回收站（BE-G..H / FE-11..FE-12）→ M4
第 6 步  组织治理 + 平台控制台（BE-I / FE-13..FE-15）→ M5
第 6.5 步 默认组织/默认空间收口（BE-B9 / BE-D1a-D1b / FE-4/FE-6）→ 与 M1 并行
第 7 步  S 级 + 可访问性 + 性能 + 安全（BE-G6/H7 / FE-17..FE-20）→ M6
第 8 步  部署/备份/演练/runbook → M7
```

> 两条并行线：后端按 BE 编号推进；前端按 FE-1→FE-16 顺序生成，每完成一个切片就对接对应 BE 切片，不要等后端全部完成再联调。
