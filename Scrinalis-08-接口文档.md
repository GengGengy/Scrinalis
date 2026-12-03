# Scrinalis 08 · 接口文档（后端开发全量契约）

| 项目 | 内容 |
| --- | --- |
| 文档编号 | 08 |
| 名称 | 接口文档（前后端联调权威清单） |
| 版本 | v1.0（对应 02 v2.5 契约口径 + 前端 `api-client.service.ts` 实际调用） |
| 日期 | 2026-12-03 |
| 前端事实源 | `Scrinalis_code/Scrinalis-pc/src/app/core/api/api-client.service.ts`（方法/路径/DTO 一一对应） |

> **口径声明**：本文以 02 v2.5 变更摘要为权威（无评审/审批、无附件管理页、评论无已解决、发布即新版本）。凡与 02 旧章节冲突处以 02 v2.5 摘要为准。错误码最终解释见 §13。

---

## 0. 通用约定

### 0.1 Base URL 与凭据

| 项 | 值 |
| --- | --- |
| Base URL | 开发：`http://localhost:5210/api`（前端 `environment.ts: apiBaseUrl`）；网关段路径不带 `/api` 时以部署网关为准 |
| 认证 | `Authorization: Bearer <accessToken>`（**内存持有，不落 localStorage**） |
| 鉴权范围 | **全部端点必须鉴权**（无匿名端点）。豁免白名单仅 7 个：`POST /auth/login`、`POST /auth/register`、`POST /auth/verify-email`、`POST /auth/resend-verification`、`POST /auth/forgot-password`、`POST /auth/reset-password`、`GET /health`。其余任何端点缺 token/无效 token 一律 401 `AUTH_TOKEN_INVALID`；`/uploads/**` 静态资源生产环境必须带短时效签名 URL（开发期可免） |
| 刷新 | `POST /auth/refresh`，凭 `__Host-scr_rt` HttpOnly Cookie（`Secure; SameSite=Lax; Path=/`），401 单飞刷新 |
| 组织上下文 | JWT 内含 `orgKey`/`orgctx`（org_ver）；跨组织上下文过期返回 `401 ORG_CONTEXT_STALE`，前端自动 `POST /auth/org-context` 重建 |
| CORS | 允许来源 `http://localhost:4200`（AllowCredentials） |

### 0.2 统一错误模型（三档，前端分流）

```json
{ "code": "PAGE_VERSION_CONFLICT", "message": "页面版本冲突", "details": { "blockDiff": [] } }
```

| 档 | HTTP | 前端行为 | 典型 code |
| --- | --- | --- | --- |
| A 档（可自愈/流程内） | 400/401/403/404/409 | 展示 inline error 或进入对应流程 | `VALIDATION_FAILED`、`PAGE_VERSION_CONFLICT` |
| B 档（重试类） | 429/503 | 自动重试 + toast | `AUTH_RATE_LIMITED` |
| C 档（系统异常） | 500 | toast + 日志上报 | `INTERNAL` |

**A 档 20 条错误码（HTTP 映射）**：

| code | HTTP | 场景 |
| --- | --- | --- |
| AUTH_INVALID_CREDENTIALS | 401 | 登录凭据错误 |
| AUTH_TOKEN_EXPIRED / AUTH_TOKEN_INVALID | 401 | access token 失效 |
| AUTH_RATE_LIMITED | 429 | 登录/注册/找回限流 |
| ACCOUNT_DISABLED | 403 | 账号被禁用 |
| EMAIL_NOT_VERIFIED | 403 | 未验证邮箱尝试登录 |
| EMAIL_TAKEN | 409 | 注册邮箱已存在 |
| PASSWORD_WEAK | 400 | 密码强度不足 |
| RESET_TOKEN_INVALID | 400 | 找回/验证 token 无效或过期 |
| ORG_KEY_INVALID / ORG_KEY_TAKEN | 400/409 | orgKey 非法/占用（含已归档） |
| ORG_NAME_REQUIRED | 400 | 组织名缺失 |
| ORG_UNAVAILABLE | 403 | 组织 Suspended/ReadOnly 写拒绝 |
| ORG_CONTEXT_STALE | 401 | 组织上下文过期（org_ver 不匹配） |
| MEMBERSHIP_EXISTS | 409 | 重复加入组织 |
| LAST_ORG_MEMBERSHIP | 409 | 移除最后一条成员关系（v2.3） |
| SPACE_KEY_INVALID / SPACE_KEY_TAKEN | 400/409 | spaceKey 非法/占用 |
| DEFAULT_SPACE_PROTECTED | 409 | 删除默认空间（v2.3） |
| TITLE_TOO_LONG | 400 | 标题超长（200 字） |
| PAGE_NOT_EDITABLE | 403 | 无 Edit 权或页面锁定 |
| PAGE_VERSION_CONFLICT | 409 | 保存冲突（details.blockDiff） |
| CURSOR_INVALID | 400 | 分页游标非法 |
| UPLOAD_TOO_LARGE | 413 | 单文件 > 100MB |
| COMMENT_DELETE_FORBIDDEN | 403 | 非评论作者且非系统管理员尝试删除评论 |
| UPLOAD_TYPE_REJECTED | 415 | 类型/魔数拒绝 |
| INVITATION_EXPIRED | 400 | 邀请过期 |
| EXPORT_TASK_FAILED | 500 | 导出任务失败 |
| LAST_SYSADMIN_REMOVAL / SYSADMIN_REQUIRED / SYSADMIN_SELF_REVOKE | 403/403/409 | 平台管理员保护 |

### 0.3 分页（cursor）

- 请求：`?cursor=<opaque>&size=<10-100，默认20>&withTotal=<0|1>`（**withTotal 仅白名单 10 类列表允许**：spaces/pages/members/search/versions/notifications/trash/comments/audit-logs/org-invitations）
- 响应：`{ "items": [...], "nextCursor": "<opaque|null>", "total": 123 }`（total 仅 withTotal=1 时返回）
- 游标非法 → `400 CURSOR_INVALID`

### 0.4 幂等键（仅 7 个写端点要求 `Idempotency-Key` header，UUID 由客户端生成）

`POST /orgs`、`POST /spaces/{spaceId}/pages`、`POST /pages`（模板实例化）、`POST /pages/{id}/comments`、`POST /orgs/{orgKey}/invitations`、`POST /orgs/{orgKey}/labels`、`POST /orgs/{orgKey}/templates`

### 0.5 组织隔离铁律

- 所有 `/orgs/{orgKey}/...` 端点：请求体/query/header 一律**不携带 orgKey 之外的上下文**；服务端从 JWT 解析组织上下文并与路径 orgKey 比对，不匹配即 401 `ORG_CONTEXT_STALE`
- 跨组织查询禁止（02 §2.7）；组织内唯一约束由组织库内唯一索引保证（02 §2.8）

---

## 1. 鉴权与会话（/auth）

| # | 方法 | 路径 | 请求体 | 响应 | 说明 |
| --- | --- | --- | --- | --- | --- |
| 1 | POST | /auth/login | `{ email, password, rememberMe }` | `{ next }` | 密码登录；rememberMe 决定 refresh cookie 7d/会话期；限流 429 |
| 2 | POST | /auth/register | `{ email, password, displayName, agreedTermsVersion }` | `{ next: "/auth/verify-email" }` | 注册后进入验证页（验证码 UI 由邮件 token 承载） |
| 3 | POST | /auth/verify-email | `{ token }` | `{ next: "default-home" }` | 邮箱验证；**同事务** upsert 默认组织成员关系（v2.3：注册即入 `scrinalis_everyone`） |
| 4 | POST | /auth/resend-verification | `{ email }` | 204 | 重发验证邮件（限流） |
| 5 | POST | /auth/forgot-password | `{ email }` | 204 | 找回邮件（不泄露账号存在性） |
| 6 | POST | /auth/reset-password | `{ token, newPassword }` | 204 | 重置密码；撤销全部会话 |
| 7 | POST | /auth/logout | — | 204 | 注销：撤销 refresh，清 cookie |
| 8 | POST | /auth/refresh | — | `{ accessToken, expiresIn }` | 刷新 access token；组织上下文一并重签 |
| 9 | POST | /auth/change-password | `{ oldPassword, newPassword }` | 204 | 修改密码；保留当前会话、撤销其它 |
| 10 | POST | /auth/org-context | `{ orgKey }` | `{ accessToken }` | 组织切换：必须是该组织 Active 成员；重签含 orgKey/org_ver 的 token |

## 2. 我（/me）

| # | 方法 | 路径 | 请求体 | 响应 |
| --- | --- | --- | --- | --- |
| 11 | GET | /me | — | `MeInfo`（`{ userId, email, displayName, initial, avatarUrl?, defaultOrgKey, isSystemAdmin, termsVersion }`） |
| 12 | GET | /me/home | — | `{ orgKey, orgName, spaceKey, spaceName }`（登录/根路径落点，v2.3） |
| 13 | PATCH | /me | `{ displayName?, defaultOrgKey?, avatarFileId?, email? }` | `MeInfo`（defaultOrgKey 必须是 Active 成员组织） |
| 14 | GET | /me/orgs | — | `CursorPage<Org>`（我的组织列表） |
| 15 | GET | /me/org-invitations | — | `CursorPage<InvitationItem>` |
| 16 | POST | /org-invitations/{id}/accept | — | `{ orgKey }` |
| 17 | DELETE | /org-invitations/{id} | — | 204（谢绝邀请） |
| 18 | GET | /me/recents | — | `CursorPage<RecentItem>` |
| 19 | DELETE | /me/recents | — | 204（清空最近访问） |
| 20 | GET | /me/favorites | — | `CursorPage<PageSummary>` |
| 21 | GET | /orgs/{orgKey}/drafts | — | `CursorPage<DraftSummary>`（我的草稿） |
| 22 | POST | /me/export | — | `{ taskId }`（个人数据导出，走 §11 导出任务） |
| 23 | POST | /me/deactivate | `{ confirmText: "注销", reason? }` | 204（注销账号，confirmText 必须等于「注销」） |
| 24 | POST | /me/terms-acceptance | `{ version }` | 204 |

## 3. 组织（/orgs）

| # | 方法 | 路径 | 权限 | 请求体 | 响应 |
| --- | --- | --- | --- | --- | --- |
| 25 | POST | /orgs | 登录 | `{ name, orgKey }` | `{ orgKey, status: "Provisioning" }`（幂等键） |
| 26 | GET | /orgs/{orgKey}/status | 成员 | — | `{ status, steps: [{ key, done }] }`（Provisioning 轮询） |
| 27 | GET | /orgs/{orgKey} | 成员 | — | `Org & { description, memberCount, spaceCount, pageCount, defaultSpaceKey }` |
| 28 | PATCH | /orgs/{orgKey} | Org Manage | `{ name?, description?, defaultPermissionBaseline?, retentionDays? }` | `Org` |
| 29 | GET | /orgs/{orgKey}/onboarding | 成员 | — | `{ steps: [{ key, done, label }], skipped }` |
| 30 | POST | /orgs/{orgKey}/onboarding/skip | Org Manage | — | 204 |
| 31 | DELETE | /orgs/{orgKey}/membership | 成员 | — | 204（退出组织；最后一条 → 409 LAST_ORG_MEMBERSHIP） |
| 32 | POST | /orgs/{orgKey}/dissolution | Org Admin | `{ confirmName }` | 202（解散，confirmName=组织名；异步清理） |

## 4. 空间（/orgs/{orgKey}/spaces）

| # | 方法 | 路径 | 权限 | 说明 |
| --- | --- | --- | --- | --- |
| 33 | GET | /orgs/{orgKey}/spaces | View | `CursorPage<SpaceSummary>`（withTotal 允许） |
| 34 | POST | /orgs/{orgKey}/spaces | Org Manage | `{ name, spaceKey, type, description }`；key 组织内唯一（含已归档） |
| 35 | GET | /orgs/{orgKey}/spaces/{spaceKey} | View | `SpaceDetail` |
| 36 | PATCH | /orgs/{orgKey}/spaces/{spaceKey} | Space Manage | `{ name?, description? }` |
| 37 | POST | /orgs/{orgKey}/spaces/{spaceKey}/archive | Space Manage | 归档 |
| 38 | DELETE | /orgs/{orgKey}/spaces/{spaceKey}/archive | Space Manage | 取消归档 |
| 39 | DELETE | /orgs/{orgKey}/spaces/{spaceKey}?confirm=true | Org Admin | 删除空间（默认空间 → 409 DEFAULT_SPACE_PROTECTED） |
| 40 | POST | /orgs/{orgKey}/spaces/{spaceKey}/set-default | Space Manage | 设为默认空间（v2.3） |
| 41 | GET | /orgs/{orgKey}/spaces/{spaceKey}/tree | View | 页面树（`?includeArchived=true`） |
| 42 | PUT | /orgs/{orgKey}/spaces/{spaceKey}/star | View | 收藏/取消收藏空间（toggle） |
| 43 | GET | /orgs/{orgKey}/spaces/{spaceKey}/trash | Space Manage | `CursorPage<TrashItem>` |
| 44 | GET | /orgs/{orgKey}/spaces/{spaceKey}/pages | View | `CursorPage<PageSummary>` |
| 45 | GET | /orgs/{orgKey}/spaces/{spaceKey}/templates | View | 空间模板库 |

## 5. 页面（/pages）

| # | 方法 | 路径 | 权限 | 说明 |
| --- | --- | --- | --- | --- |
| 46 | GET | /pages/{pageId} | Page View | `PageDetail`（元信息；**正文不在此端点**，由 draft/head 承载） |
| 47 | POST | /spaces/{spaceId}/pages | Space Edit | `{ title, parentPageId?, permissionMode }`；幂等键 |
| 48 | PATCH | /pages/{pageId} | Page Edit | `{ title }`（重命名，标题不进 URL） |
| 49 | POST | /pages/{pageId}/move | Page Edit | `{ targetPageId?, targetSpaceId? }` |
| 50 | POST | /pages/{pageId}/copy | Page Edit | `{ targetSpaceId, title? }` |
| 51 | GET | /pages/{pageId}/delete-impact | Page Edit | 删除影响（子页数/引用数） |
| 52 | DELETE | /pages/{pageId} | Page Edit | 删除 → 回收站（30 天） |
| 53 | POST | /pages/{pageId}/publish | Page Edit | **发布即新建版本**（v2.5：无审批无流程，直接从当前草稿产生版本并置 published） |
| 54 | POST | /pages/{pageId}/rollback | Page Edit | `{ targetVersion, note }`（回滚需备注 ≤200 字） |
| 55 | PUT | /pages/{pageId}/star | Page View | 收藏/取消页面 |
| 56 | PUT | /pages/{pageId}/permissions | Page Manage | `{ add?: [{ subjectType, subjectId, role }], remove?: [...] }` |

## 6. 草稿、冲突与版本

| # | 方法 | 路径 | 说明 |
| --- | --- | --- | --- |
| 57 | GET | /pages/{pageId}/draft | 取当前用户草稿（`blocks` + `baseVersion`） |
| 58 | PUT | /pages/{pageId}/draft | `{ baseVersion, blocks }`；baseVersion ≠ head → `409 PAGE_VERSION_CONFLICT`（details.blockDiff 供逐块选择） |
| 59 | POST | /pages/{pageId}/conflict/resolve | `{ strategy: 'per-block', resolutions: [{ blockId, action: 'mine'|'theirs'|'both' }] }` |
| 60 | GET | /pages/{pageId}/head | 当前发布版本内容（查看页渲染源） |
| 61 | GET | /pages/{pageId}/versions | `CursorPage<PageVersion>`（withTotal 允许；**自动保存不产生版本**） |
| 62 | GET | /pages/{pageId}/versions/diff | `?from=&to=` → `{ blocks, oversized, taskId? }`（>200 块折叠，>1000 走任务） |

**块模型（02 §3.6，v2.5 前端基线）**：image 块 `attrs.width`（如 `"480px"`）承载编辑态拖拽调整后的展示宽度，服务端原样存储。`{ blockId: uuid, type, attrs?, content }`；`type ∈ { paragraph, heading(1-4), bulletList, orderedList, taskList, blockquote, codeBlock, horizontalRule, image, table, callout(info|warning|success|danger), status, details, toc, include, pageLink }`；图片块 `attrs.src` 由 §8 直传返回。

## 7. 评论（v2.5 收敛后）

| # | 方法 | 路径 | 权限 | 说明 |
| --- | --- | --- | --- | --- |
| 63 | GET | /pages/{pageId}/comments | Page View | `CursorPage<Comment>`（withTotal 允许） |
| 64 | POST | /pages/{pageId}/comments | Page Comment | `{ body, anchorText? }`，幂等键；**anchorText 非空即行内评论**（前端锚点 `span[data-comment-id]`）；body 中 `@名字` 原样存储；**无已解决状态** |
| 65 | DELETE | /pages/{pageId}/comments/{commentId} | **评论作者本人 或 系统管理员（sys_adm）** | 删除评论；其余人 403 `COMMENT_DELETE_FORBIDDEN`（新增 A 档错误码）；作者 ID 从服务端会话取，不信任请求参数 |
| — | ~~PUT~~ | ~~…/comments/{id}~~ | — | **已删除**（resolve 不复用） |

`Comment`：`{ commentId, pageId, author: { userId, displayName, initial }, body, anchorText, createdAt }`（前端以 `authorUserId` 判定删除按钮可见性）

## 8. 附件直传（v2.5）

| # | 方法 | 路径 | 说明 |
| --- | --- | --- | --- |
| 66 | POST | /attachments/upload | multipart `file`；≤100MB（413 UPLOAD_TOO_LARGE）、类型/魔数校验（415）→ `{ url, fileName, fileId, sizeBytes }`；`url` 指向 `/uploads/{yyyyMMdd}/{fileId}{ext}` |
| 67 | GET | /uploads/... | 静态文件（图片内联正文 + 点击全屏；文件强制 `Content-Disposition: attachment` 或前端 download 链接） |
| 68-71 | （参考） | /pages/{id}/attachments/init、/complete、GET 列表、DELETE | 分片上传契约保留为**演进参考**，前端 v2.5 不使用（附件管理页已移除） |

## 9. 搜索 / 通知 / 标签 / 模板

| # | 方法 | 路径 | 说明 |
| --- | --- | --- | --- |
| 72 | GET | /orgs/{orgKey}/search/suggest | `?q=` → 标题建议（前缀+拼音首字母，≤10） |
| 73 | GET | /orgs/{orgKey}/search | `?q=&cursor=&spaceKey?=&includeArchived?=&withTotal=1` → `CursorPage<SearchHit>`（snippet 高亮 `<mark>`；计数来自服务端 total） |
| 74 | GET | /notifications | `?filter=all|unread` → `CursorPage<NotificationItem>` |
| 75 | POST | /notifications/{id}/read | 标为已读 |
| 76 | POST | /notifications/read-all | 全部已读 |
| 77 | POST | /orgs/{orgKey}/labels | `{ name }` 幂等键 |
| 78 | PATCH | /orgs/{orgKey}/labels/{labelId} | `{ name }` |
| 79 | DELETE | /orgs/{orgKey}/labels/{labelId} | 删除（引用计数提示） |
| 80 | POST | /orgs/{orgKey}/labels/{labelId}/merge | `{ intoId }` |
| 81 | POST | /orgs/{orgKey}/templates | `{ name, description, blocks }` 幂等键 |
| 82 | PATCH | /orgs/{orgKey}/templates/{templateId} | `{ name?, description? }`（系统模板只读） |
| 83 | POST | /orgs/{orgKey}/templates/{templateId}/instantiate | `{ spaceId, title? }`（幂等键）→ 新页面 |

## 10. 成员 / 邀请 / 组 / 审计（组织管理）

| # | 方法 | 路径 | 权限 | 说明 |
| --- | --- | --- | --- | --- |
| 84 | GET | /orgs/{orgKey}/members | Member View | `CursorPage<MemberRow>`（withTotal 允许） |
| 85 | PUT | /orgs/{orgKey}/members/{userId} | Org Admin | `{ role: 'Admin'|'Member' }`（最后 Admin 保护） |
| 86 | DELETE | /orgs/{orgKey}/members/{userId} | Org Admin | 移除（LAST_ORG_MEMBERSHIP 保护） |
| 87 | POST | /orgs/{orgKey}/invitations | Org Admin | `{ email, role }` 幂等键 |
| 88 | GET | /orgs/{orgKey}/groups | Member View | 组列表 |
| 89 | POST | /orgs/{orgKey}/groups | Org Admin | `{ name, description }` |
| 90 | GET | /orgs/{orgKey}/groups/{groupId}/members | Member View | 组成员 |
| 91 | POST | /orgs/{orgKey}/groups/{groupId}/members | Org Admin | `{ userId }` |
| 92 | DELETE | /orgs/{orgKey}/groups/{groupId}/members/{userId} | Org Admin | 移出组 |
| 93 | GET | /orgs/{orgKey}/audit-logs | Org Admin | `CursorPage<AuditEntry>`（withTotal 允许） |
| 94 | POST | /orgs/{orgKey}/audit-logs/export | Org Admin | `{ from?, to? }` → `{ taskId }` |
| 95 | GET | /exports/{taskId} | 发起人 | `{ status, url? }`（导出任务轮询） |
| 96 | GET | /orgs/{orgKey}/trash | Org Admin | `CursorPage<TrashItem>` |
| 97 | POST | /orgs/{orgKey}/trash/{itemId}/restore | 按对象权限 | 恢复（30 天内） |
| 98 | DELETE | /orgs/{orgKey}/trash/{itemId}?confirm=true | 按对象权限 | 彻底清除 |

## 11. 平台系统管理（/sys，需 `sys_adm` 声明 + platform_admins 事实源）

| # | 方法 | 路径 | 说明 |
| --- | --- | --- | --- |
| 99 | GET | /sys/overview | 平台概览（组织数/用户数/Provisioning 队列） |
| 100 | GET | /sys/orgs | `CursorPage<SysOrgRow>`（跨组织、含状态/默认标记） |
| 101 | GET | /sys/orgs/{orgKey} | 组织详情（管理员视角） |
| 102 | POST | /sys/orgs/{orgKey}/suspend | `{ reason }`（停用；写 platform_audit_logs） |
| 103 | POST | /sys/orgs/{orgKey}/restore | `{ reason }` |
| 104 | POST | /sys/orgs/{orgKey}/set-default | 设为平台默认组织（同事务迁移唯一标记，v2.3） |
| 105 | GET | /sys/users | `CursorPage<SysUserRow>`（`?query=&status=`） |
| 106 | GET | /sys/users/{userId} | 用户详情（含组织关系） |
| 107 | POST | /sys/users/{userId}/disable | `{ reason }` |
| 108 | POST | /sys/users/{userId}/enable | `{ reason }` |
| 109 | POST | /sys/users/{userId}/revoke-sessions | 撤销全部会话 |
| 110 | GET | /sys/admins | 平台管理员列表 |
| 111 | POST | /sys/admins | 授予系统管理员 |
| 112 | DELETE | /sys/admins/{userId} | 撤销（LAST_SYSADMIN_REMOVAL / SYSADMIN_SELF_REVOKE 保护） |
| 113 | GET | /sys/audit-logs | 平台审计（`?orgKey=&actorUserId=&cursor=`，独立库不分页联邦） |

## 12. 开发期直传实现参考

后端最小实现见 `Scrinalis_server/Program.cs`（.NET 10 Minimal API）：`POST /attachments/upload` + `UseStaticFiles(/uploads)` + CORS(localhost:4200)。生产实现替换为对象存储（S3/OSS 预签名直传），端点签名不变。

## 13. 联调清单（前端 → 后端映射）

1. `environment.ts: useMock=false, apiBaseUrl` → 指向后端
2. `api.interceptor.ts`：`setAccessToken` 已注入；401 单飞刷新已实现
3. `app-store.service.ts`：13 处 `TODO(api-seed)` 种子替换为真实拉取
4. 编辑器：图片/文件上传走 `POST /attachments/upload`（已接 `api.uploadFile`）
5. 行内评论：`addComment(pageId, body, anchorText)` 已带锚点契约
