# Scrinalis 07 · 后端开发说明（教程级，按功能重要性排序）

| 项目 | 内容 |
| --- | --- |
| 文档编号 | 07 |
| 名称 | 后端开发说明（模块化教程） |
| 版本 | v1.0（对应 02 v2.5 契约、08 接口文档、前端 `Scrinalis-pc` 现状） |
| 日期 | 2026-12-03 |
| 技术栈 | .NET 10 / ASP.NET Core 10 / EF Core 10 / C# 14 / PostgreSQL（多库）/ HybridCache |

> **怎么用本文**：每个模块是一章，**按开发顺序（重要性）排列**：先能登录，再能建组织，再能写页面——砍掉任何一章，后面都跑不起来。每章固定五段：**目标 → 数据表 → 端点 → 实现步骤（含代码骨架） → 联调验收**。代码骨架可直接落进 `Scrinalis-server` 项目（分层与 02 §3.1 一致：Api / Application / Domain / Infrastructure）。
>
> **权威契约**：端点与 DTO 以《08-接口文档》为准；表结构与架构决策以《02-实现方案与架构设计》为准。两者与本文冲突时，02/08 优先。
>
> **v2.5 简化定稿提醒**：没有评审/审批/流程（发布即新建版本）；没有附件管理页（图片内联正文、文件强制下载）；评论没有已解决状态。**不要实现这些已删除的能力。**

---

## 模块总览与开发顺序

| 顺序 | 模块 | 重要度 | 依赖 | 对应前端 |
| --- | --- | --- | --- | --- |
| M0 | 项目骨架：分层、JWT 基础设施、全局错误模型、CORS | ★★★★★ | — | — |
| M1 | 鉴权与会话（注册/验证/登录/刷新/组织上下文） | ★★★★★ | M0 | 登录注册、401 刷新 |
| M2 | 组织与成员（多库路由、Provisioning、默认组织/默认空间） | ★★★★★ | M1 | 组织切换、欢迎页 |
| M3 | 空间与页面树 | ★★★★★ | M2 | 侧栏树、空间目录 |
| M4 | 页面内容：草稿自动保存、版本、409 冲突 | ★★★★★ | M3 | TipTap 编辑器、版本历史 |
| M5 | 评论（页面级 + 行内锚点） | ★★★★ | M4 | 查看页评论区 |
| M6 | 附件直传（multipart + 静态服务） | ★★★★ | M0 | 编辑器图片/文件插入 |
| M7 | 搜索 / 通知 / 标签 / 模板 / 收藏 / 回收站 | ★★★ | M3–M4 | 工作台各页 |
| M8 | 组织管理（成员/邀请/组/审计/设置/解散） | ★★★ | M2 | /orgs 管理页 |
| M9 | 平台系统管理（/sys） | ★★ | M0/M2 | /sys 六页 |

---

## M0 · 项目骨架（先做 1 天，全项目受益）

### 目标

`Scrinalis-server` 能启动、能返回统一错误 JSON、能鉴权 Bearer、能被前端 4200 跨域调用。

### 数据表

无（本模块只搭骨架）。

### 端点

无业务端点；提供 `GET /health` 冒烟。

### 实现步骤

**1）解决方案分层**（02 §3.1）：

```
Scrinalis-server.slnx
├─ src/Scrinalis.Api            // Controllers / Program.cs / 中间件（薄）
├─ src/Scrinalis.Application    // 用例层：服务接口 + 实现、DTO、校验
├─ src/Scrinalis.Domain         // 实体、枚举、领域规则（零依赖）
├─ src/Scrinalis.Infrastructure // EF Core、JWT、缓存、对象存储、连接串
└─ tests/Scrinalis.Tests        // xUnit + Testcontainers(Postgres)
```

`Directory.Build.props`（全仓统一）：

```xml
<Project>
  <PropertyGroup>
    <TargetFramework>net10.0</TargetFramework>
    <LangVersion>14</LangVersion>
    <Nullable>enable</Nullable>
    <TreatWarningsAsErrors>true</TreatWarningsAsErrors>
  </PropertyGroup>
</Project>
```

**2）统一错误模型**（08 §0.2）。一个中间件把所有异常收敛为 `{ code, message, details }`：

```csharp
// Api/Middleware/ErrorModelMiddleware.cs
public sealed class ErrorModelMiddleware(RequestDelegate next, ILogger<ErrorModelMiddleware> log)
{
    public async Task InvokeAsync(HttpContext ctx)
    {
        try { await next(ctx); }
        catch (ScrinalisException ex)           // 业务异常（携带 code/httpStatus）
        {
            ctx.Response.StatusCode = ex.HttpStatus;
            await ctx.Response.WriteAsJsonAsync(new { code = ex.Code, message = ex.Message, ex.Details });
        }
        catch (Exception ex)
        {
            log.LogError(ex, "UNHANDLED {path}", ctx.Request.Path);
            ctx.Response.StatusCode = 500;
            await ctx.Response.WriteAsJsonAsync(new { code = "INTERNAL", message = "系统异常" });
        }
    }
}
```

业务侧抛错只用一个入口：

```csharp
public sealed class ScrinalisException(string code, int status, string message, object? details = null)
    : Exception(message)
{
    public string Code { get; } = code;
    public int HttpStatus { get; } = status;
    public object? Details { get; } = details;
    public static ScrinalisException Conflict(string code, string msg, object? d = null) => new(code, 409, msg, d);
    public static ScrinalisException NotFound(string code, string msg) => new(code, 404, msg);
    public static ScrinalisException Forbidden(string code, string msg) => new(code, 403, msg);
}
```

**3）JWT 基础设施**（详细签发在 M1）。先准备好 `IJwtIssuer`：

```csharp
public interface IJwtIssuer
{
    string Issue(UserClaims claims);   // sub/email/orgKey?/orgctx?/sys_adm?/role?
    ClaimsPrincipal Validate(string token);
}
```

约定（02 §3.2.4）：HS256、密钥来自配置（生产 KMS）、access 15 分钟、claims：`sub`、`email`、`orgKey`（可选）、`orgctx`（org_ver 时间戳）、`sys_adm`（可选）。

**4）HybridCache 注册**（02 v2.4）：

```csharp
builder.Services.AddHybridCache(o =>
{
    o.DefaultEntryOptions = new()
    {
        Expiration = TimeSpan.FromSeconds(30),        // 短 TTL：defaultorg/orgctx 等键
        LocalCacheExpiration = TimeSpan.FromSeconds(10),
    };
});
```

**5）Program.cs 组装**（参考已实现的 `Program.cs`：CORS、错误中间件、静态文件）：

```csharp
builder.Services.AddControllers();
builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
    p.WithOrigins("http://localhost:4200").AllowAnyHeader().AllowAnyMethod().AllowCredentials()));
builder.Services.AddHybridCache();
// M1 起追加：AddAuthentication().AddJwtBearer(...)、DbContextFactory、连接串提供器
var app = builder.Build();
app.UseMiddleware<ErrorModelMiddleware>();
app.UseCors();
app.MapControllers();
app.Run();
```

### 联调验收

- `GET /health` 200
- 故意抛 `ScrinalisException.Conflict("PAGE_VERSION_CONFLICT", "...")` → 409 + JSON 三字段
- 前端 dev server (4200) 能 `fetch` 通（CORS 预检 204）

---

## M1 · 鉴权与会话

### 目标

注册 → 验证邮箱（**注册即入默认组织**）→ 登录 → 刷新 → 组织上下文切换 → 注销。前端登录页/注册页/欢迎页全部真实可用。

### 数据表（平台库 `scrinalis_platform`）

```sql
CREATE TABLE users (
  id uuid PRIMARY KEY,                      -- uuidv7
  email citext UNIQUE NOT NULL,
  password_hash text NOT NULL,              -- Argon2id
  display_name varchar(80) NOT NULL,
  initial varchar(8) NOT NULL,
  avatar_file_id uuid NULL,
  status varchar(16) NOT NULL DEFAULT 'Active',   -- Active|Disabled|Deactivated
  email_verified_at timestamptz NULL,
  terms_version varchar(16) NULL,
  default_org_key varchar(64) NULL,         -- 冗余加速 GET /me（事实源在 org_memberships.is_default）
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE email_tokens (
  token uuid PRIMARY KEY,                   -- 验证/找回共用，用途字段区分
  user_id uuid NOT NULL REFERENCES users(id),
  purpose varchar(16) NOT NULL,             -- VerifyEmail|ResetPassword
  expires_at timestamptz NOT NULL,
  used_at timestamptz NULL
);

CREATE TABLE refresh_tokens (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id),
  token_hash text NOT NULL,                 -- sha256，绝不存明文
  org_key varchar(64) NULL,                 -- 签发时的组织上下文
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE auth_rate_limits (             -- 限流（或用 Redis 固定窗口）
  bucket text PRIMARY KEY,                  -- "login:{ip}" / "login:{email}"
  window_start timestamptz NOT NULL,
  count int NOT NULL
);
```

> `org_memberships` 在**平台库**（02 §2.3）：`{ user_id, org_key, role, is_default, status, joined_at }`，唯一索引 `(user_id, org_key)`。

### 端点

08 §1 的 10 个端点 + `GET /me`、`PATCH /me`、`GET /me/home`。

### 实现步骤

**1）注册**（`POST /auth/register`）：

```
校验：email 格式/未占用(EMAIL_TAKEN 409)、密码强度(PASSWORD_WEAK 400，≥10 位含三类)、条款版本非空
→ users 插入（email_verified_at = null，Argon2id.Hash(password)）
→ email_tokens 插入 VerifyEmail token（24h）
→ 发邮件（开发期把 token 写日志即可）
→ 200 { next: "/auth/verify-email" }
```

**2）验证邮箱**（`POST /auth/verify-email`）——**v2.3 的关键事务**：

```csharp
await using var tx = await db.Database.BeginTransactionAsync();
var t = await db.EmailTokens.SingleAsync(x => x.Token == req.Token && x.Purpose == "VerifyEmail" && x.UsedAt == null && x.ExpiresAt > now)
        ?? throw ScrinalisException.NotFound("RESET_TOKEN_INVALID", "验证链接无效或已过期");
t.UsedAt = now;
user.EmailVerifiedAt = now;
await EnsureDefaultMembershipAsync(db, user.Id);   // 02 §2.5.3：
//   upsert org_memberships { org_key = 平台默认组织(is_default_org=true，当前 scrinalis_everyone),
//                            role = "Member", is_default = true, status = "Active" }
//   MEMBERSHIP_EXISTS 时改 is_default=true（幂等）
await db.SaveChangesAsync();
await tx.CommitAsync();
return new { next = "default-home" };
```

**3）登录**（`POST /auth/login`）：

```
限流：桶 login:{email} 与 login:{ip}，5 次/5 分钟 → AUTH_RATE_LIMITED 429
校验：用户存在 + Argon2id 验证（失败统一 AUTH_INVALID_CREDENTIALS，不区分"用户不存在"）
      + email_verified_at 非空（否则 EMAIL_NOT_VERIFIED 403）
      + status == Active（否则 ACCOUNT_DISABLED 403）
签发：access(15min, claims: sub/email/sys_adm?) + refresh（rememberMe ? 7d : 会话）
Set-Cookie: __Host-scr_rt=<refresh>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=...
200 { next: "default-home" }   // next 由 GET /me/home 推导，登录响应直接给落点
```

**4）刷新**（`POST /auth/refresh`）：读 `__Host-scr_rt` → hash 比对 `refresh_tokens`（未撤销未过期）→ **轮换**（旧 token revoked，写新行）→ 重签 access（含原 orgKey/orgctx）→ 新 cookie。撤销集合用于 logout/change-password/disable/revoke-sessions。

**5）组织上下文**（`POST /auth/org-context`）：

```
校验 org_memberships 存在且 status=Active（否则 403 NOT_A_MEMBER）
读组织 org_ver（缓存键 orgctx:{orgKey}，30s TTL；组织元数据变更时 bump）
200 { accessToken = Issue(sub, email, orgKey, orgctx) }
```

**6）`GET /me/home`**（v2.3 落点契约）：

```csharp
// defaultOrgKey = org_memberships(用户, is_default=true) → 组织名/默认空间
// 无默认空间 → spaceKey=null，前端回退组织主页
```

### 联调验收（对照前端）

- 注册 → 验证（前端演示任意 6 位码，联调时改为邮件 token 或固定开发码）→ 欢迎页显示组织 → 进入组织
- 手动过期 access → 前端 401 自动刷新一次成功（观察 Network 无循环）
- 把组织元数据改一下（org_ver bump）→ 前端收到 `ORG_CONTEXT_STALE` → 自动重建 → 业务请求成功
- `PATCH /me { defaultOrgKey }` 后访问 `/` 落点变化

---

## M2 · 组织与成员（多库路由核心）

### 目标

创建组织 → Provisioning 建库 → 组织详情/设置 → 默认空间。这是多租户架构的脊柱（02 第二章）。

### 数据表

平台库：

```sql
CREATE TABLE organizations (
  org_key varchar(64) PRIMARY KEY,
  name varchar(120) NOT NULL,
  description text NULL,
  status varchar(16) NOT NULL DEFAULT 'Provisioning',
      -- Provisioning|Active|ReadOnly|Suspended|Archived|Dissolving|Dissolved
  is_default_org boolean NOT NULL DEFAULT false,   -- 平台默认组织（全局唯一，v2.3）
  default_permission_baseline varchar(16) NOT NULL DEFAULT 'View',
  retention_days int NOT NULL DEFAULT 30,
  org_ver bigint NOT NULL DEFAULT 1,               -- 元数据版本 → JWT orgctx
  db_name varchar(64) NOT NULL,                    -- 组织库逻辑名
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ux_org_default UNIQUE (is_default_org) WHERE is_default_org
);

CREATE TABLE org_memberships (
  user_id uuid NOT NULL,
  org_key varchar(64) NOT NULL REFERENCES organizations(org_key),
  role varchar(16) NOT NULL,                       -- Admin|Member
  is_default boolean NOT NULL DEFAULT false,
  status varchar(16) NOT NULL DEFAULT 'Active',    -- Active|Invited|Removed
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, org_key)
);
CREATE UNIQUE INDEX ux_membership_default ON org_memberships(user_id) WHERE is_default;
```

组织库（每个组织一个 Postgres schema/库，02 §2.1）：`spaces`、`pages`、`blocks`、`comments`、`versions`、`groups`、`audit_logs` 等在 M3+ 建。

### 端点

08 §3 全部 + Provisioning。

### 实现步骤

**1）连接路由**（02 §2.4 最关键）：

```csharp
public sealed class OrgDbContextFactory(IConnectionStringProvider cs, IHybridCache cache)
{
    // 连接串模板：Host=...;Database=scrinalis_org_{orgKey};...
    // JWT orgctx 与 organizations.org_ver 比对（缓存 30s），不符 → 401 ORG_CONTEXT_STALE
    public OrgDbContext Create(string orgKey) => new(cs.For(orgKey));
}
```

- 中间件从 `Authorization` 解出 claims → 组装 `OrgScope { OrgKey, UserId, IsSysAdmin }` 注入请求容器
- **系统管理员分支**（02 §2.4.6）：`sys_adm` claim 可进入任意组织（绕过成员判定，写 platform_audit_logs）
- 编译期隔离：连接串提供器 `internal`，Api 层拿不到原始串（02 §3.x 第四层防护）

**2）创建组织**（`POST /orgs`，幂等键）：

```
校验：orgKey 正则 ^[a-z][a-z0-9-]{1,31}$（ORG_KEY_INVALID）、未被占用含已归档（ORG_KEY_TAKEN）
事务（平台库）：organizations(status=Provisioning) + org_memberships(发起人 Admin, is_default 首个组织=true)
→ 202 投递 Provisioning 任务：
    1. CREATE DATABASE scrinalis_org_{orgKey}
    2. 跑组织库迁移（EF Migrations）
    3. 种子：spaces(general「通用」, is_default=true) + 3 个入门页面 + 回收站策略
    4. status=Active，org_ver+1（踢掉缓存 orgctx:{orgKey}）
前端轮询 GET /orgs/{orgKey}/status 直到 Active（步骤 steps 返回真实进度）
```

**3）默认组织体系**（v2.3）：

- 平台默认组织：`organizations.is_default_org`（全局唯一）；`GET /me/home` 与注册落点都用它
- 用户默认组织：`org_memberships.is_default`；`PATCH /me { defaultOrgKey }` 校验 Active 成员（否则 403 NOT_A_MEMBER）后同事务迁移唯一标记

### 联调验收

- 创建组织 → 轮询 → 组织库真实存在 → 空间树有「通用」默认空间
- 切换组织 → 页面树/上下文全部跟随
- 停用组织（M9 前可手工改 status=Suspended）→ 该组织写请求 403 ORG_UNAVAILABLE

---

## M3 · 空间与页面树

### 目标

空间 CRUD + 页面树（层级 ≤3，02 §3.4）+ 收藏 + 空间回收站。

### 数据表（组织库）

```sql
CREATE TABLE spaces (
  id uuid PRIMARY KEY,
  space_key varchar(32) NOT NULL,           -- ^[a-z][a-z0-9-]{1,31}$，组织内唯一（含已归档）
  name varchar(80) NOT NULL,
  type varchar(16) NOT NULL,                -- team|shared|personal
  description text NULL,
  is_default boolean NOT NULL DEFAULT false,-- 每组织唯一（v2.3 ux_space_default）
  archived_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ux_space_key ON spaces(space_key);
CREATE UNIQUE INDEX ux_space_default ON spaces(is_default) WHERE is_default;

CREATE TABLE pages (
  id uuid PRIMARY KEY,
  space_id uuid NOT NULL REFERENCES spaces(id),
  parent_id uuid NULL REFERENCES pages(id),   -- 树
  title varchar(200) NOT NULL,                -- TITLE_TOO_LONG 上限 200
  status varchar(16) NOT NULL DEFAULT 'draft',-- draft|published|deprecated（v2.5 无 review）
  head_version int NOT NULL DEFAULT 0,        -- 最新发布版本号；0=从未发布
  created_by uuid NOT NULL,
  position int NOT NULL,                      -- 兄弟排序
  trashed_at timestamptz NULL,                -- 回收站（30 天）
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_pages_tree ON pages(space_id, parent_id, position) WHERE trashed_at IS NULL;

CREATE TABLE page_stars ( user_id uuid, page_id uuid REFERENCES pages(id), PRIMARY KEY(user_id, page_id) );
CREATE TABLE space_stars( user_id uuid, space_key varchar(32), PRIMARY KEY(user_id, space_key) );
```

### 端点

08 §4 + §5 的 46–48、51–55。

### 实现步骤

1. **树查询**：一次性 `WHERE space_id=@s AND trashed_at IS NULL` 全取 → 内存组树（页面量级 ≤10⁴，禁递归 SQL）→ 缓存键 `tree:{orgKey}:{spaceKey}`（TTL 30s，写操作 bump）
2. **建页**（幂等键）：校验父页同空间、树深 ≤3 → 插入 `pages(status=draft, head_version=0)` → **首版内容来自草稿或空块**
3. **删除页**：`delete-impact` 统计子页（递归集合）→ 软删 `trashed_at=now()`（级联子页）→ 进回收站
4. **默认空间保护**：`DELETE space` 前检查 `is_default` → 409 `DEFAULT_SPACE_PROTECTED`
5. **权限判定**（02 §3.3，简版：组织基线 + 空间/页面覆盖；`role ∈ View|Comment|Edit|Manage`，取最大授权）：每个端点特性标注所需级别，`[RequirePagePermission(PagePerm.Edit)]` 过滤器统一判定

### 联调验收

- 建空间（key 冲突 409 SPACE_KEY_TAKEN）→ 建页（三层嵌套）→ 树顺序正确
- 删除页面 → 树消失 → 回收站出现 → 恢复回原位置

---

## M4 · 页面内容：草稿、版本、冲突（编辑器心脏）

### 目标

支撑前端 TipTap 编辑器的 1.2s 防抖自动保存（块 JSON）、发布即新版本（v2.5 无审批）、409 逐块冲突。

### 数据表

```sql
CREATE TABLE page_drafts (             -- 每页每用户一份草稿
  page_id uuid NOT NULL,
  user_id uuid NOT NULL,
  base_version int NOT NULL,           -- 编辑起点版本
  blocks jsonb NOT NULL,               -- [{ blockId, type, attrs?, content }]
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (page_id, user_id)
);

CREATE TABLE page_versions (
  id uuid PRIMARY KEY,
  page_id uuid NOT NULL REFERENCES pages(id),
  version_number int NOT NULL,         -- 页内递增
  blocks jsonb NOT NULL,
  note varchar(200) NULL,              -- 发布/回滚备注 ≤200
  word_count int NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (page_id, version_number)
);

CREATE TABLE block_anchors (           -- 块级锚点（评论/引用依赖稳定 blockId，02 §3.6）
  page_id uuid NOT NULL,
  block_id uuid NOT NULL,
  kind varchar(16) NOT NULL,           -- Comment|Include
  ref_id uuid NULL,                    -- 评论 id
  PRIMARY KEY (page_id, block_id, ref_id)
);
```

### 端点

`PUT /pages/{pageId}/draft`、`GET .../draft`、`POST .../publish`、`POST .../rollback`、`GET .../head`、`GET .../versions`、`GET .../versions/diff`、`POST .../conflict/resolve`。

### 实现步骤

**1）保存草稿（自动保存心跳）**：

```csharp
// PUT /pages/{pageId}/draft  —— 权限 Page.Edit
var head = await pages.GetHeadVersion(pageId);            // pages.head_version
if (req.BaseVersion != head)
    throw ScrinalisException.Conflict("PAGE_VERSION_CONFLICT", "版本冲突",
        new { blockDiff = DiffBlocks(req.Blocks, await versions.GetLatestBlocks(pageId)) });
// ↑ 409 details.blockDiff：[{ blockId, mine, theirs }]，前端弹「逐块选择」
await drafts.Upsert(pageId, userId, req.BaseVersion, req.Blocks);   // jsonb 整体覆盖
return { savedAt, baseVersion: head };
```

- **自动保存不产生版本**（02 §3.6）；版本只在 publish/rollback 产生
- 草稿用 jsonb 整存整取，不做块级 diff 存储（diff 在响应时算）

**2）发布即新版本**（v2.5）：

```csharp
// POST /pages/{pageId}/publish —— 权限 Page.Edit
var draft = await drafts.Get(pageId, userId) ?? await drafts.GetLatest(pageId);
await using var tx = ...;
var v = await versions.Insert(pageId, versionNumber: head + 1, draft.Blocks, note, wordCount);
await pages.SetStatus(pageId, status: "published", headVersion: v);
// 置 deprecated 的唯一途径是页面被替换/归档策略，不由本端点控制
await tx.CommitAsync();
```

**3）409 冲突的逐块选择**（`conflict/resolve`）：

```csharp
// req: { strategy: "per-block", resolutions: [{ blockId, action: mine|theirs|both }] }
// mine → 用我草稿块；theirs → 保留 head 块；both → 两块都保留（theirs 后追加 mine）
// 合成新 blocks → 覆盖草稿 → 走一次 publish 或继续编辑
```

**4）版本对比**（`versions/diff?from&to`）：

- 块级 diff：按 `blockId` 对齐，无 id 的按 type+content 哈希；输出 `{ blocks: [{ status: same|add|del|mod, mine, theirs }], oversized }`
- `blocks.length > 1000` → 异步任务（写 exports 表，taskId 轮询），`oversized: true`

### 联调验收（对照前端编辑器）

- 编辑 → 1.2s 后 `PUT draft` → 保存状态「已保存」
- 双开浏览器同页编辑：A 保存后 B 保存 → B 收到 409 + blockDiff → 冲突横幅 → 逐块选择保存成功
- 发布 → 版本历史出现 vN（备注/字数正确）→ 回滚（需备注）→ head 回退
- **确认响应枚举里没有 review/评审中**

---

## M5 · 评论（页面级 + 行内锚点）

### 目标

一套端点支撑两种评论；锚点高亮/定位由前端完成，后端只保证 `anchorText` 存取与稳定排序。

### 数据表

```sql
CREATE TABLE comments (
  id uuid PRIMARY KEY,
  page_id uuid NOT NULL REFERENCES pages(id),
  author_id uuid NOT NULL,
  body text NOT NULL,                    -- ≤5000 字；@名字 原样存储（提及解析为后续增强）
  anchor_text varchar(200) NULL,         -- NULL=页面级；非空=行内评论
  created_at timestamptz NOT NULL DEFAULT now()
  -- v2.5：没有 state 列（无已解决）
);
CREATE INDEX ix_comments_page ON comments(page_id, created_at DESC);
```

### 端点

`GET/POST /pages/{pageId}/comments`（幂等键）、`DELETE .../{commentId}`。**不实现 resolve/PUT**。

### 实现步骤

1. `POST`：body 非空（≤5000）、anchorText ≤200 原样存；返回完整 `Comment`（前端拿 commentId 做锚点 `span[data-comment-id]`）
2. `GET`：`?cursor=&withTotal=1`，按 `created_at DESC`
3. **删除（权限强校验）**：`DELETE .../{commentId}` —— 仅 **评论作者本人**（`comments.author_id == JWT.sub`，从服务端会话取，不信任请求参数）或 **系统管理员**（`sys_adm` claim，即 platform_admins 命中）可删；其余 403 `COMMENT_DELETE_FORBIDDEN`。删除写组织审计
4. 通知（可选增强，v2.5 不做）：@提及 → 通知表

### 联调验收

- 查看页选文字 → 提交 → 列表出现带引文的评论 → 正文出现黄底锚点 → 点击卡片定位闪烁
- 作者删除自己的评论成功；他人删除 → 403 + 前端按钮不可见（前端 `authorUserId` 判定）
- **确认响应无 state/已解决字段**

---

## M6 · 附件直传（multipart）

### 目标

前端编辑器图片/文件上传一步到位；图片内联正文（点击全屏）、文件强制下载。**不做附件管理页**。

### 端点

`POST /attachments/upload`（08 §8）+ 静态 `/uploads/**`。分片契约（init/complete）**保留为演进参考**，当前不实现。

### 实现步骤

开发期最小实现（已在 `Program.cs` 落地，可直接用）：

```csharp
app.MapPost("/attachments/upload", async (IFormFile file) =>
{
    if (file.Length > 100L * 1024 * 1024) return Results.Json(new { code = "UPLOAD_TOO_LARGE" }, statusCode: 413);
    var ext = Path.GetExtension(file.FileName);
    if (!MimeGuards.IsAllowed(ext, file.ContentType)) return Results.Json(new { code = "UPLOAD_TYPE_REJECTED" }, statusCode: 415);
    var fileId = Guid.CreateVersion7().ToString("N");
    var dir = Path.Combine(uploadsRoot, DateTime.UtcNow.ToString("yyyyMMdd"));
    Directory.CreateDirectory(dir);
    await using var s = File.Create(Path.Combine(dir, $"{fileId}{ext}"));
    await file.CopyToAsync(s);
    return Results.Ok(new { url = $"/uploads/{DateTime.UtcNow:yyyyMMdd}/{fileId}{ext}", fileName = file.FileName, fileId, sizeBytes = file.Length });
}).DisableAntiforgery();
```

**生产化改造清单（按序）**：

1. 本地盘 → 对象存储（S3/OSS）：上传改预签名直传（端点改为返回 `{ uploadUrl }`，前端 PUT 对象存储），`url` 走 CDN 域名
2. 魔数校验：读前 16 字节比对（jpg/png/webp/gif/pdf/office zip 头），防伪装扩展名
3. 图片处理：生成缩略图 + EXIF 清洗（去 GPS）
4. 文件下载：`/uploads/**` 对非图片类型强制 `Content-Disposition: attachment`（前端已用 `download` 属性双保险）
5. 病毒扫描钩子（ClamAV）异步标记

### 联调验收

- 编辑器插图片 → 上传 200 → 正文 `<img>` 直接显示 → 点击全屏 lightbox
- 插文件 → 上传 200 → 正文出现「⬇ 文件名」下载链接 → 点击直接下载（不打开）
- 传 101MB → 413；改扩展名伪装 → 415

---

## M7 · 工作台能力（搜索/通知/标签/模板/收藏/回收站）

### 目标

补齐前端工作台页面背后的全部只读/轻写端点。

### 要点与表

- **搜索**（PostgreSQL FTS）：组织库 `pages` 建 `tsvector`（标题权重 A + 正文权重 B，中文分词用 `zhparser` 或降级 `simple`+标题前缀 ILIKE）→ `GET /search` 返回 snippet（`ts_headline` + `<mark>`）+ `total`（withTotal=1）
- **通知**（平台库）：`notifications { id, user_id, type, actor, text, unread, created_at }`；触发点：邀请、@提及（增强）、页面移交、系统操作；端点：list/read/read-all
- **标签**：`labels { id, org_key, name }` + `page_labels (page_id, label_id)`；merge=事务内改挂+删源
- **模板**：`templates { id, org_key, name, description, blocks jsonb, is_system }`；instantiate=复制 blocks 开新页（幂等键）
- **回收站**：pages/comments 软删统一视图 `GET /trash`（union 元数据）；restore 还原树位置；purge 物理删（retention_days 默认 30，定时清理任务 `Hangfire/Quartz`）

### 联调验收

搜索计数与前端「来自服务端 totalCount」一致；回收站 30 天语义与空间回收站页一致。

---

## M8 · 组织管理（成员/邀请/组/审计/导出）

### 要点

- **成员**：list（withTotal）、改角色（最后 Admin 保护：409）、移除（LAST_ORG_MEMBERSHIP 409）
- **邀请**：POST 幂等键 → `invitations { id, org_key, email, role, expires_at }` → 邮件链接（`/auth/accept-invite?token=`）；接受=同事务建 membership；过期 INVITATION_EXPIRED
- **组**：groups/group_members；权限判定支持「用户 ∪ 组」取最大授权（02 §3.3）
- **审计**：组织库 `audit_logs { id, actor, action, target, detail jsonb, created_at }`；**全部写操作必须落审计**（过滤器统一包装）；export 走 §11 任务
- **导出任务**：`exports { id, kind, status, url, error }` + 后台任务生成 zip → `GET /exports/{taskId}` 轮询

---

## M9 · 平台系统管理（/sys）

### 要点（02 §2.2a）

- 身份唯一事实源 `platform_admins { user_id, granted_by, granted_at }`；JWT `sys_adm` claim 由登录时查询生成（缓存 30s）
- 中间件分支：`sys_adm` 请求 → 跳过组织成员判定，进入任意组织只读上下文；**所有 /sys 写操作写 `platform_audit_logs`（独立库）**
- 15 个端点（08 §11）：组织停用/恢复/设默认、用户禁用/启用/撤销会话、管理员授予/撤销（LAST_SYSADMIN_REMOVAL、SYSADMIN_SELF_REVOKE 保护）
- 组织 Suspended：读允许、写 403 ORG_UNAVAILABLE（Provisioning 中不可进）

### 联调验收

- `/sys` 六页全部真实数据；停用组织 → 该组织前端写操作报 ORG_UNAVAILABLE；平台审计有记录

---

## 附录 A · 横切规范速查

| 主题 | 规范 |
| --- | --- |
| ID | uuidv7（`Guid.CreateVersion7()`） |
| 时间 | 全部 `timestamptz` UTC；响应 ISO8601 |
| 金额/计数 | 无金额；计数列用触发器或事务内自增，禁止 `COUNT(*)` 热路径 |
| 缓存键 | `defaultorg`、`orgctx:{orgKey}`、`tree:{org}:{space}`、`perm:{user}:{org}`；TTL 30s；写操作主动 bump |
| 日志 | 结构化 Serilog；**正文永不进日志**（SensitiveDataScrubber，02 §安全章） |
| 迁移 | 平台库/组织库两套 EF Migrations 程序集；组织库迁移在 Provisioning 时跑 |
| 测试 | Testcontainers 真库；冲突/限流/权限三类必须覆盖 |
| 部署 | `dotnet publish -c Release`；镜像里 `uploads/` 挂卷；生产换对象存储 |
| 鉴权铁律 | **全部端点必须鉴权**（豁免白名单仅 7 个匿名端点：login/register/verify-email/resend-verification/forgot-password/reset-password/health）；`/uploads/**` 生产带短时效签名；权限判定一律从 JWT/服务端会话取身份，不信任请求参数 |

## 附录 B · 前端对接地图（后端做完哪里会"亮"）

| 前端 | 依赖模块 |
| --- | --- |
| 登录/注册/欢迎页 | M1 |
| 组织切换/建组织 | M1+M2 |
| 侧栏树/空间目录 | M3 |
| 编辑器自动保存/冲突/版本 | M4 |
| 查看页评论区/行内锚点 | M5 |
| 编辑器图片文件 | M6 |
| 搜索/通知/标签/模板/收藏/回收站 | M7 |
| /orgs 管理页 | M8 |
| /sys 六页 | M9 |

## 附录 C · 已删除能力（不要实现）

- ~~评审/审批/工作流~~（v2.5：发布即新版本）
- ~~附件管理页 / 附件列表端点（前端）~~（分片契约仅演进参考）
- ~~评论「已解决/重新打开」~~（PUT resolve 已删）
- ~~评论复制链接~~（纯前端已移除）
- ~~存储用量/配额~~（v2.2 已删）
- ~~组织选择跳过/选择端点~~（v2.3 已删，注册直入默认组织）
