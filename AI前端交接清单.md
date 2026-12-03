# Scrinalis AI 前端交接清单（v2.3）

这份清单是给 AI 生成前端代码时的**入口与验收边界**。先把“读什么、不读什么、按什么顺序做”定死，再开始写代码。

## 1. 文件阅读顺序

| 顺序 | 文件 | 用途 | 状态 |
| --- | --- | --- | --- |
| 1 | `01-PRD-需求文档.md` | 功能与验收基准（FR-01~FR-37、AC 全集、权限矩阵） | **v1.2 定稿** |
| 2 | `Scrinalis-02-实现方案与架构设计.md` | 后端契约事实源：§3.8 端点表（含 §3.8.10 `/sys/*`）、§3.8.0a JSON 契约、§4.6 错误码、§2.2a 平台表、§2.5 注册收口 | **v2.3 定稿** |
| 3 | `Scrinalis-03-前端与UI设计规格-AI阅读版-v2.md` | 前端代码契约：§2.3 路由表、§2.4 守卫、§2.6 服务签名、§3.3.1 平台控制台、§3.4.1 系统管理员横幅、§3.6 默认组织入口、§5.9/§5.10 组件 | **v2.3 定稿** |
| 4 | `Scrinalis-UI原型/` | 视觉与交互参照；`index.html` 可直接打开；`页面-接口对照表.md` 为路由-接口机器清单 | 可点击原型（56 路由） |
| 5 | `Scrinalis-06-整体开发清单.md` | 前端 20 个任务、8 个生成批次、验收门禁 | 执行清单 |
| 6 | 本文件 | 定稿口径、禁止事项、验收清单 | 入口 |

**不要读**：`Scrinalis-03-前端与UI设计规格-AI阅读版.md`（03 v1，已归档）、`Scrinalis-04-交叉质检复核报告.md` 与 `Scrinalis-05-终局复核报告.md`（历史复核，行号与结论基于旧版）。这三份文件开头已加归档标记；它们记录的是“当时的问题”，不是当前口径。

## 2. 生成顺序（按依赖，不要跳步）

1. **全局基座**：Angular 22 + Material + 自研业务组件；`provideRouter`（不是 HashLocationStrategy）；design token 全量落地；亮/暗主题；`zh-CN.json` 单一 i18n 文件。
2. **核心服务层**：按 03 v2.3 §2.6 逐字实现 `ApiClient` / `ErrorPresenter` / `ToastService`；四个拦截器；`TokenStore` 内存 signal。**禁止自造服务方法**。
3. **路由与守卫**：**56 条路由（55 个页面落点 + `**` 兜底）**；`authGuard → orgGuard → permissionGuard`、`/sys` 的 `authGuard → sysAdminGuard`、登录/根/`**` 的 `defaultHomeResolver`；#48/#49 两个落点页。
4. **共享组件**：`StateViewComponent`（含 `message` input）、页面树、块编辑器、权限面板、搜索结果、版本 diff、附件面板、`SysAdminBanner`、`SysAdminBadge`、`DefaultOrgBadge`、`DefaultHomeRedirect`、Toast、三态容器、对话框。
5. **页面实现**：按 §2.3 逐条实现，API 依赖只取该表与 02 §3.8 的交集。先做组织域，再单独做 `/sys` 懒加载根，最后补组织内系统管理员视图。
6. **测试与自检**：按本文件第 5 节验收清单逐项打勾；不通过不得宣称完成。

> 一次只喂一个切片（见 06 第四节「给 AI 的生成顺序」8 个批次）。一次性生成 55 页会显著降低契约遵守率。

## 3. 已定稿的关键口径（冲突已消解，照此实现）

| 主题 | 定稿口径 |
| --- | --- |
| 刷新 Cookie | `__Host-scr_rt`：`HttpOnly` + `Secure` + `SameSite=Lax` + **`Path=/`**。`Path=/` 是 `__Host-` 强制要求，不是路径收窄手段；CSRF 靠 SameSite + Origin 校验 |
| 注册落点 | 验证成功后服务端**同事务**自动加入平台默认组织（`Scrinalis_everyone`，Member、`is_default=true`），返回 `next: default-home`。**注册流程没有组织选择步骤**，#4 只做默认组织/默认空间解析 |
| #4 默认组织入口 | `/auth/welcome`，M 级，登录可访问；`GET /me/home` → 约 1.5s 自动跳 `/o/{orgKey}/spaces/{spaceKey}`；有邀请只显示非阻断提示条；`spaceKey=null` 回退组织主页；失败显示「选择组织」→ `/orgs` |
| 默认组织 | 平台预置 = `organizations.is_default_org`（唯一，`scrinalis_everyone`），**仅系统管理员**可在 #54 修改；用户默认 = `org_memberships.is_default`，用 `PATCH /me { defaultOrgKey }` 修改，入口在 #9 与 #45 |
| 默认空间 | 每组织恰好一个（`spaces.is_default` 唯一）；`scrinalis_everyone` 为 `everyone`「公共知识区」，新组织为 `general`「通用」；#23 可设为默认；**默认空间不可删除**（409 `DEFAULT_SPACE_PROTECTED`） |
| 建组织 / 受邀 | 创建成功 → 进入新组织并设为用户默认；接受邀请 → 进入被邀请组织，**默认组织不变**，Toast 提供「设为默认组织」 |
| 最后组织保护 | 移除/退出最后一条成员关系 → 409 `LAST_ORG_MEMBERSHIP`，不得出现「已激活但无组织」 |
| 无权 vs 不存在 | 同组织存在但无权 → **403 `RESOURCE_FORBIDDEN`** → #48，响应体无标题；不存在/跨组织/已删除 → **404 `RESOURCE_NOT_FOUND`** → #49 |
| 错误码分档 | A 档 **20 条 = 通用 17 + 平台权限 3**；`switch` 只写通用 17，平台 3 条走 `ErrorPresenter.classify()` 独立分支；B 档 **12**；C 档只展示 `message`；合计 **41** |
| 系统管理员 | 平台级角色，唯一来源 `platform_admins`；**不是组织角色**：不写 `org_memberships`、不进成员列表、不被邀请、不能被分配页面权限、不接通知、不进 @ 候选 |
| 系统管理员权限 | 全部组织 / 全部空间页面 / View·Edit·Comment·Manage 全部动作；组织状态、用户状态、平台审计、名单管理、平台默认组织；绕过的是**权限判定**，不是**组织生命周期** |
| 组织生命周期 | Provisioning 无内容；ReadOnly / Suspended 可读不可写（`ORG_UNAVAILABLE`），须先恢复为 Active。系统管理员同样受限 |
| 平台审计 | 进入组织、打开页面正文（同用户同页 5 分钟合并）、所有写操作、状态/名单/平台默认组织变更都写 `platform_audit_logs`；组织管理员看不到平台审计 |
| 平台控制台 | `/sys` 6 页（#52–#57）；240px 独立侧栏、无搜索框、无组织上下文；**MVP 不支持跨组织全文搜索** |
| 非管理员访问 `/sys` | 403 `SYSADMIN_REQUIRED` → #48；不渲染 `/sys` 骨架、不请求 `/sys/*` 数据 |
| 评论权限 | 有 View 权即可评论，空间级开关可关闭；Comment 是开关不是独立主体；Admin 无内容 View 权时不可评论/解决评论 |
| 块模型 | 20 类块 / 12 种 marks 为 `BlockTypeRegistry` 封闭枚举权威清单；`blocks[]` 是唯一持久化格式，只经纯函数与 TipTap `doc` 互转 |
| 并发 | 整页 `baseVersion` 乐观锁 + `blockDiff`；409 后人工选择“逐块 / 以我的为准 / 以对方的为准”，禁止自动合并或自动重试覆盖 |
| 归档 | 空间归档/取消归档是 M；页面（含子树）归档与归档视图是 S，本期 UI 不显示页面级归档入口 |
| 标签 | `labels[]` 搜索过滤为 S（FR-18 启用时），M 级搜索 AC 不依赖标签 |
| 附件版本 | M 级同名重传生成新版本且保留旧版本可下载 |
| 存储用量 | **已整体移除**：无配额、无用量看板、无阈值预警、无超配额拦截；只有单文件 100MB 上限 + 类型/魔数校验 |
| 空间删除 | 二次确认（输入空间名）+ 进入组织回收站，无管理员审批环节 |
| 引导 | Onboarding 固定 4 步：create-space / invite-members / set-permissions / create-first-page |
| TODO(api) | **已全部消解**：#26 `tree?includeArchived=true`、#40 `POST /orgs/{orgKey}/audit-logs/export`、#41 `PATCH /orgs/{orgKey}`。03 v2.3 已无 TODO 页面 |
| 组织状态错误码 | 单码 `ORG_UNAVAILABLE` + `details.state`（PROVISIONING / DISABLED / READONLY） |
| 组织上下文失效 | `POST /auth/org-context { orgKey }` → `{ accessToken, expiresIn }`，不读 `GET /me` 造 token |
| 兜底路由 | `**`：已登录 → `GET /me/home` → 默认空间（失败 `/orgs`）；未登录 → `/auth/login?returnUrl=` |
| PRD Q1–Q8 | 已在 01 v1.2 第 7 节逐条定稿（Q5 已随存储用量移除而取消），不要再当开放问题处理 |

## 4. 禁止事项（生成代码时最容易犯）

- 禁止把原型的 `js/data.js` 演示数据写进组件；它只用于静态预览。
- 禁止使用 Hash 路由；原型用 hash 只是为了双击打开。
- 禁止在请求体 / query 里传 `orgKey` / `orgId` / `tenantId`；组织由服务端从会话解析。唯一例外是 `/sys/*` 的路径参数。
- 禁止用 `localStorage` / `sessionStorage` / IndexedDB 存任何令牌；access token 只在内存 signal。
- **禁止把默认组织/默认空间写进 localStorage 当事实源**：一律以 `GET /me`、`GET /me/home`、`GET /orgs/{orgKey}` 为准。
- **禁止恢复「注册后选择组织」页面或「暂不选择」按钮**：注册即入默认组织是产品规则。
- 禁止 `[innerHTML]` / `bypassSecurityTrustHtml`；搜索高亮只用 `scr-highlighted-snippet` 经 `sanitizeToMarkOnly()` 分段渲染。
- 禁止自造端点、自造服务方法、假响应（`of({})`）；未定义契约先改 03 §2.3 与 02 §3.8。
- 禁止在 409 时自动重试覆盖、自动合并冲突块；三按钮离开确认必须保留。
- 禁止 `orgRole === 'Admin'` 短路内容权限判定。
- **禁止把系统管理员实现成组织 Admin 成员关系**（不写 `org_memberships`、不加成员行）。
- **禁止在组件里散落 `if (user.isSystemAdmin)` 绕过 `PermissionService`**；权限一律来自后端 `can` 字段/决策链，`sysAdminGuard` 只做路由级体验。
- 禁止为 `/sys` 造"查看全部组织内容"的聚合列表接口；跨组织内容必须先选定组织、走 `/o/:orgKey/*`。
- 禁止用旧口径：英文 message / 点分错误码 / offset 分页 / 页码导航器 / 无限滚动 / 存储配额。

## 5. 验收清单

- [ ] **56 条路由**逐条有组件；`**` 只有重定向，无组件；原 #39 未被复用；#4 为 `/auth/welcome`。
- [ ] 注册验证后不出现组织选择页，直接经 #4 落到默认组织默认空间。
- [ ] A 档 20 个错误码逐条有前端处理（通用 17 走 `switch`，平台 3 走独立分支）；B 档 12 条经 `fieldErrors`/行级落位；C 档只展示 `message`。
- [ ] 403 → #48、404 → #49，两个落点页都不显示对象标题；非管理员 `/sys` 同一落点。
- [ ] 默认组织可在 #9 与 #45 修改，重新登录落点随之变化；平台默认组织仅 #54 可改。
- [ ] 默认空间可在 #23 切换；默认空间删除按钮禁用，后端 409 `DEFAULT_SPACE_PROTECTED` 有兜底。
- [ ] 移除最后一个组织成员关系被阻断（409 `LAST_ORG_MEMBERSHIP`）。
- [ ] §2.6 三个服务接口方法名与签名逐字一致，没有多余方法。
- [ ] 24 组对比度实测 ≥4.5:1；`--scr-*` token 无 HEX / 随手 px 散落在组件 SCSS。
- [ ] 块 ↔ TipTap 双向转换 round-trip 通过（含 20 类块、12 种 marks）。
- [ ] 三态容器覆盖所有异步区域；重试只能由用户点击触发。
- [ ] 1024px 下核心链路可走通：注册 → 默认空间 → 建空间 → 建页（含权限设置）→ 编辑发布 → 评论 → 搜索 → 导出。
- [ ] 02 §3.8.0a 的核心 JSON 契约与前端请求体逐字段对齐；`/sys/*` 16 个端点全部接通。
- [ ] 系统管理员在组织内看到常驻横幅；成员列表、权限面板、@ 候选、通知里都没有他。
- [ ] 暂停/只读组织下写按钮禁用并提示先恢复，不是靠后端报错兜底。
- [ ] `grep -ri "quota\|配额\|存储用量\|QuotaBar"` 在 `src/` 零命中；单文件 100MB 提示仍在。
- [ ] 原型的追加交互保持不变：通知/头像在顶栏最右、侧栏只由按钮折叠、折叠态只显示一级目录且二三级弹窗、新建页面即设权限。
