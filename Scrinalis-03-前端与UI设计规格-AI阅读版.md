# Scrinalis 前端与 UI 设计规格（AI 可读版）

> **⚠️ 历史版本，已归档。请勿用于 AI 代码生成或后端对接。**
> 本文为 03 v1，已被 `Scrinalis-03-前端与UI设计规格-AI阅读版-v2.md`（**v2.1 定稿**）取代。文中的 Cookie-only 鉴权、offset 分页、点分错误码、50 条路由、侧栏默认折叠等口径均已作废。当前唯一有效的 UI 代码契约是 03 v2.1。

| 项目 | 内容 |
| --- | --- |
| 产品名称 | Scrinalis |
| 文档编号 | 03 |
| 文档类型 | 面向 AI 的前端与 UI 设计规格（供代码生成） |
| 技术栈 | Angular（TypeScript）+ Angular Material + 自研业务组件 |
| 上游依据 | 《Scrinalis 功能产品设计需求文档（PRD）》v0.9（2026-12-02） |
| 本文范围 | 前端页面结构、组件、交互、视觉规范、编码约束 |
| 明确不含 | 后端实现、数据库设计、接口服务端逻辑、部署运维（由 02 号架构文档承担） |
| 目标读者 | 辅助前端开发的 AI、前端研发、测试 |

---

## 0. 给 AI 的阅读与使用说明

这份文档是**生成代码的输入**，不是给人看的宣传材料。请按以下方式使用。

**读到什么就生成什么。** 文中出现的路由、组件名、token 名、字段名、文案，都是约定值，生成时**逐字沿用**，不要自行改写、翻译或"优化"。文中未给出的内容（接口路径细节、数据结构细节），按第 1.7 节的契约约定**推断并集中声明假设**，不要在各处零散编造。

**优先级顺序**：第 8 节「AI 编码注意事项」中的禁止项 > 第 1、2 节的架构约定 > 第 4 节的设计 token > 第 5 节的组件规格 > 第 3、6、7 节的布局与文案。冲突时按此顺序裁决，并在交付说明中指出冲突点。

**"查不到"不等于"不存在"。** 本文档对 PRD 的引用使用 `FR-xx`、`AC-xx-x` 编号。若某条规则在本规格中没有展开，说明它属于后端或产品边界，前端**不需要**自行补齐逻辑，按空态或只读处理，并在注释中标注 `// TODO(contract): 待 02 号文档确认`。

**文档事实来源。** 所有产品规则来自 PRD v0.9；所有第三方库版本号来自 2026-12-02 对 npm registry 与官方文档的实际抓取（第 1.2 节逐条标注）。任何本文未标注来源的技术细节，请视为前端工程约定，而非外部事实。

---

## 1. 产品与技术约定

### 1.1 产品定位与前端职责边界

Scrinalis 是面向组织内部的知识库与团队协作文档平台，对标 Atlassian Confluence。核心模型是「组织 → 空间 → 页面树 → 块级内容」，组织是数据边界，一个组织一套独立数据库。

前端承担三件事，且只承担这三件事：

- **呈现**：把组织的空间、页面树、块内容、评论、版本、权限状态渲染成可读界面。
- **采集**：把用户输入组织成结构化请求（块数组、版本基线、权限变更集），带上必需的并发控制字段。
- **解释**：把后端的成功、失败、冲突、权限拒绝翻译成用户能行动的界面状态。

前端**不承担**：权限判定（只做可见性降级）、组织归属推断（只跟随服务端会话）、内容合法性判断（只做输入格式校验）、业务规则持久化（如保留期天数一律读接口）。

**组织上下文的铁律**（来自 PRD NFR-S4、FR-28、AC-28-3）：URL 中的 `orgKey` **仅用于路由与界面展示**，绝不能作为 API 请求的数据源选择依据。请求体、query、header 中**不得**出现 `orgId` / `tenantId` / `orgKey` 之类由前端决定的组织标识。服务端从会话解析组织，前端只负责"我在哪个组织的界面里"。生成代码时若需要组织标识，只从路由参数读取用于拼 URL 与显示，不写入请求载荷。

### 1.2 版本与依赖基线

下表为 2026-12-02 实测抓取的版本状态，生成代码时按"采用版本"列锁版本，不要用 `latest` 浮动。

| 依赖 | 实测状态（2026-12-02） | 来源 | 采用版本 |
| --- | --- | --- | --- |
| `@angular/core` | 22.3.0 为 `latest`；21.x 为 `v21-lts` | npm registry `@angular/core` 版本页 | `^22.3.0` |
| `@angular/cli` | 与 core 主版本对齐 | angular.dev/reference/releases | `^22.3.0` |
| `@angular/router` | 22.3.2 | npm registry `@angular/router` | `^22.3.2` |
| `@angular/material` | 22.3.0 | npm registry `@angular/material` | `^22.3.0` |
| `@angular/cdk` | 与 material 同版本线 | 随 material 同伴依赖 | `^22.3.0` |
| `@tiptap/core` | 3.35.1（headless，ProseMirror 封装，MIT） | npm registry `@tiptap/core` | `3.35.x`（锁小版本） |
| `@tiptap/pm` | 与 core 同版本线 | TipTap 官方 | `3.35.x` |
| `ngx-editor` | 19.1.1（ProseMirror 封装，开箱即用） | npm registry `ngx-editor` | 不采用（见 5.1） |
| TypeScript | Angular 22 要求 TypeScript 6 | InfoQ《Angular v22 released》2026-08-10 | `~6.x` |
| Node.js | Angular 22 已不再支持 Node 20 | 同上 | ≥22 LTS |

**关于 Angular 22 的三条使用约束**（依据同上，属框架行为而非本文推测）：

- `OnPush` 已是组件默认变更检测策略，旧默认更名为 `Eager`。新组件**不要**显式写 `changeDetection: ChangeDetectionStrategy.OnPush`，写了也不报错但属冗余。
- 异步数据建模使用已稳定的 `resource` / `httpResource`，配合 `signal` 使用。禁止再用 `ngOnInit` + 手写 `subscribe` 的旧模式承载页面首屏数据。
- `@boundary`（模板错误边界）在核实日仍属**开发者预览**，禁止用于生产路径；错误边界用自研 `ErrorBoundaryService` 或路由级兜底。

**TipTap 的 Angular 集成风险，必须知晓**：TipTap 官方安装页面对 Angular 只列出 "Community efforts" 并指向社区项目 `sibiraj-s/ngx-tiptap`，**没有 first-party Angular 绑定**。因此本规格**不引入**任何社区 Angular 绑定包，而是用 `@tiptap/core` 的 `Editor` 类在自研 Angular 组件内手动挂载（见 5.1.2 代码骨架）。这样做的代价是少一层便利封装，收益是版本可控、AI 生成代码不会因社区包 API 漂移而失败。

### 1.3 CLI 项目结构与工程配置

项目初始化（Angular 22，standalone 组件、SCSS、无 SSR）：

```bash
ng new scrinalis-web --style=scss --routing=false --ssr=false --package-manager=pnpm
```

说明：Angular 17 以后 standalone 为默认形态，`--routing=false` 表示不由 CLI 生成 `app-routing.module`，改由 `provideRouter` 在 `app.config.ts` 中配置（本规格第 1.6 节）。若本机 CLI 对该 flag 提示已废弃，以 `ng new --help` 的实际选项为准，不要自造 flag。

依赖安装：

```bash
pnpm add @angular/cdk @angular/material @tiptap/core @tiptap/pm
pnpm add -D prettier eslint @angular-eslint/schematics
```

目录结构（这是硬约定，第 8.4 节会再强调一次）：

```
src/
├─ app/
│  ├─ app.component.ts
│  ├─ app.config.ts              # provideRouter / provideHttpClient / provideAnimations
│  ├─ app.routes.ts              # 顶层路由聚合，只做 compose，不写业务
│  └─ core/
│     ├─ auth/                   # 会话状态、守卫、令牌无关的凭证策略
│     │  ├─ auth.service.ts
│     │  ├─ auth.guard.ts        # 已登录守卫
│     │  ├─ org.guard.ts         # 组织上下文守卫
│     │  ├─ permission.guard.ts  # 页面级权限守卫（只做可见性降级）
│     │  └─ can-deactivate.guard.ts
│     ├─ org/                    # 组织上下文、切换器状态
│     ├─ api/                    # 统一 http 客户端、错误映射、分页工具
│     │  ├─ api.client.ts
│     │  ├─ api-error.ts
│     │  └─ pagination.ts
│     ├─ i18n/                   # 文案字典（中文），按命名空间分文件
│     ├─ ui/                     # 设计系统落地：token、基础组件
│     │  ├─ tokens/              # _colors.scss / _type.scss / _space.scss
│     │  └─ components/          # 自研通用组件（按钮、空态、三态容器等）
│     └─ util/
├─ features/                     # 按业务域切分，一个域一个目录
│  ├─ auth/
│  ├─ org/
│  ├─ space/
│  ├─ page/
│  ├─ editor/
│  ├─ comment/
│  ├─ search/
│  ├─ version/
│  ├─ template/
│  ├─ label/
│  ├─ notification/
│  ├─ permission/
│  ├─ trash/
│  ├─ admin/
│  └─ settings/
├─ shared/
│  ├─ models/                    # 与接口契约对应的 TypeScript 类型
│  └─ pipes/
└─ styles/
   ├─ styles.scss                # 全局入口，按序 @use token
   └─ themes/
      ├─ light.scss
      └─ dark.scss
```

**分层规则**：`features/*` 之间禁止互相 `import` 组件；跨域协作一律经由 `core/*` 服务或 `shared/models`。`core` 不得 `import features`。这条规则是防止 AI 生成代码时把依赖织成网。

### 1.4 UI 组件策略：Angular Material + 自研业务组件（结论）

**结论：以 Angular Material（配合 CDK）为组件底座，业务特征强的组件自研，不引入第二套 UI 库。**

分工边界（生成的代码必须遵守这个边界，不要两头都写）：

| 层 | 归属 | 组件举例 |
| --- | --- | --- |
| 基础交互层 | Angular Material | `MatDialog`、`MatMenu`、`MatSelect`、`MatInput`、`MatAutocomplete`、`MatSnackBar`、`MatTooltip`、`MatTabs`、`MatExpansionPanel`、`MatCheckbox`、`MatTable`、`MatPaginator`、`MatProgressBar`、`MatDatepicker` |
| 结构与行为层 | Angular CDK | `cdk-tree`（页面树）、`cdk-drag-drop`（拖拽排序）、`cdk-overlay`（浮层锚点）、`cdk-virtual-scroll`（长列表）、`cdk-a11y`（焦点陷阱）、`cdk-layout`（断点） |
| 业务组件层 | 自研 | `PageTree`、`BlockEditor`、`InlineCommentLayer`、`PermissionPanel`、`UserPicker`、`VersionDiffViewer`、`SearchResultList`、`OrgSwitcher`、`StateView`（三态容器） |

**选择 Material 而非全自研的理由**：期限优先于品牌独特性。Confluence 类产品的交互密度高（对话框、菜单、下拉、表格、日期选择），全自研意味着重写无障碍与焦点管理，出错面远大于收益。Material 的主题系统（`mat.theme` / CSS 变量）足以承载第 4 节的设计 token，改动集中在色板与字号，不需要替换组件本体。

**必须自研的理由**：页面树、块编辑器、行内评论浮层、版本并排 diff、权限来源标注，这五个组件在任何 UI 库中都没有可直接复用的实现，硬套会导致交互模型错位（例如把页面树塞进 `MatTree` 会失去懒加载与拖拽约束的组合能力）。

**主题落地方式**：使用 Material 的 CSS 变量主题（`mat.theme` 输出的 `--mat-sys-*`），把第 4 节的品牌色映射进去；自研组件直接消费**自有 token 变量**（`--scr-*`）。禁止在组件 SCSS 中写死 HEX。

### 1.5 状态管理：Angular Signals 为主，不引入 NgRx

**结论：用 Angular 原生 signals 做状态管理，不引入 NgRx、Akita 或任何第三方 store。**

理由有三条，都指向"AI 生成代码的可控性"：

- 页面状态以"当前路由 + 当前组织 + 当前页面"为天然作用域，一个路由组件内的 signal 就够；跨页面共享的只有会话、组织、通知未读数、权限快照四类，放进 `providedIn: 'root'` 的 service。
- NgRx 的 action/reducer/effect 三件套会让 AI 生成大量样板代码，且容易在 effect 中写出重复请求与竞态。signals 的 `computed` + `resource` 天然表达依赖与缓存。
- Angular 22 已稳定 `resource` / `httpResource`，异步数据可直接声明为资源，配合 `loading/value/error` 三态，正好对齐第 6.1 节的三态模型。

状态分层：

| 层级 | 存放位置 | 内容 |
| --- | --- | --- |
| 会话级 | `AuthService`（root） | 当前用户、是否已登录、会话失效信号 |
| 组织级 | `OrgContextService`（root） | 当前 `orgKey`、组织展示名、我的角色、可访问空间集合 |
| 页面级 | 路由组件内 signal | 页面内容、块数组、编辑器脏状态、评论线程 |
| 瞬时级 | 组件内 signal | 展开态、选中态、浮层锚点 |

**禁止**把页面级数据放进 root service 缓存（会导致切页泄漏与陈旧数据）。**禁止**在 signal 的 `effect` 中直接改另一个 signal 而不加 `untracked`（Angular 22.1 已修复 interceptor 的追踪问题，但自定义 effect 仍需自律）。

### 1.6 路由方案：`provideRouter` + 函数式守卫 + 懒加载

```ts
// app/app.config.ts
import { ApplicationConfig, provideZonelessChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { routes } from './app.routes';
import { credentialsInterceptor } from './core/api/credentials.interceptor';
import { errorInterceptor } from './core/api/error.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withFetch(), withInterceptors([credentialsInterceptor, errorInterceptor])),
    provideAnimations(),
  ],
};
```

要点：

- `withComponentInputBinding()`：路由参数、query 参数直接绑定到组件 `input()`，禁止在组件里手写 `route.snapshot.paramMap.get(...)`。这条能显著降低 AI 生成代码时参数名对不上的概率。
- 守卫一律用函数式 `CanActivateFn` / `CanDeactivateFn`，不用 class 守卫。
- 所有业务路由 `loadComponent` 懒加载；只有 `shell`（布局骨架）与登录页在首屏 bundle 内。
- 路由表集中在 `app.routes.ts`，**按第 2.3 节逐条对齐**，不允许 AI 自行增删。

### 1.7 与后端 REST API 的对接约定

**总则：以下均为前端侧约定与假设，最终以后端实际契约为准。** 任何与实际接口不符之处，改前端适配层（`core/api`），**不要**把差异散落到各业务组件里。

**认证与会话**：PRD NFR-S2 规定会话令牌 `HttpOnly + Secure + SameSite`，即令牌由服务端以 Cookie 下发、前端不可读。据此：

- 前端**不读取、不存储、不拼接**令牌；所有请求依赖浏览器自动带 Cookie（`withCredentials: true`）。
- 前端**禁止**把任何凭证写入 `localStorage` / `sessionStorage`。
- 需要 CSRF 保护时，由后端下发可读的 CSRF Cookie，前端在拦截器中复制到 `X-CSRF-Token` 请求头（字段名以后端为准）。
- 会话失效的判定：任意接口返回 `401` → 清空会话信号 → 跳转 `/auth/login?returnUrl=<当前路径>`。`403` **不**触发登出，只做权限提示（这是两类错误的语义区别，不要混用）。

**请求约定**（假设，待 02 号文档确认）：

| 项 | 约定 |
| --- | --- |
| Base URL | `/api`（同源部署，由反向代理转发；前端不写死后端域名） |
| 内容类型 | `application/json; charset=utf-8`，上传走 `multipart/form-data` |
| 字段命名 | camelCase（.NET `System.Text.Json` 默认行为） |
| 时间格式 | ISO 8601 带时区偏移，如 `2026-12-02T11:32:59+08:00`；前端统一用 `DatePipe` 或自研 `formatDateTime` 管道，禁止各处手写格式化 |
| 标识类型 | 资源 ID 一律按 `string` 处理（即使后端是数字，前端也不做算术） |

**列表与分页**（假设，待确认）：

```ts
interface PagedResult<T> {
  items: T[];
  page: number;       // 从 1 开始
  pageSize: number;
  total: number;      // 满足条件的总数，用于"共 N 条"
}
```

`total` 是 PRD AC-15-2 与 AC-15-7 的前提：搜索结果计数必须排除无权页面，因此**总数只能来自服务端**，前端绝不能用 `items.length` 冒充总数。

**错误响应**（假设，待确认）：

```ts
interface ApiErrorBody {
  code: string;            // 稳定错误码，用于前端映射文案，如 "page.title.duplicate"
  message: string;         // 面向开发者的英文描述，不直接展示给用户
  fieldErrors?: Record<string, string>;  // 表单字段级错误，字段名与表单控件 name 对齐
  traceId?: string;        // 追踪标识，展示在错误页角落供报障使用
  details?: unknown;       // 结构化补充信息，如冲突差异、级联删除清单
}
```

前端必须把 `code` 映射成中文文案（见第 7 节），**禁止**把 `message` 直接渲染给用户（多数是英文且含内部信息，违反 PRD NFR-S8）。未识别的 `code` 走兜底文案「操作未完成，请稍后重试」，并保留 `traceId`。

**乐观锁与并发**（PRD FR-12）：读页面返回 `version`；保存时请求体携带 `baseVersion`。服务端版本不一致时返回 `409`，`details` 内含冲突摘要（受影响块列表、对方编辑者、对方保存时间）。前端收到 `409` **不得**自动重试覆盖，必须走 6.2 的冲突处理流程。

**幂等**（PRD NFR-A6）：创建类请求（新建页面、发评论、上传附件）由前端生成 `Idempotency-Key`（UUID v4）放入请求头；同一次用户操作的重试复用同一个 key，用户重新操作则换新 key。

### 1.8 环境与构建

| 环境 | 用途 | 前端行为 |
| --- | --- | --- |
| local | 本地开发，后端 mock 或本地 .NET | 允许 `mock` 开关，但 mock 数据必须标注 `__mock: true` 且只存在于 `core/api/mocks` |
| staging | 联调 | 关闭 mock，接真实接口 |
| production | 生产 | 关闭 sourcemap 外泄，开启严格 CSP 兼容（不使用 `eval`、不使用内联脚本） |

构建命令（生成代码后必须能跑通）：

```bash
pnpm install
pnpm exec ng build --configuration production
pnpm exec ng serve --port 4200
```

---

## 2. 信息架构与页面清单

### 2.1 概念模型到前端模型的映射

PRD 2.1 的概念层级在前端收敛为下表。左侧是产品概念，右侧是前端持有物与命名，生成代码时按右列命名。

| 产品概念 | 前端持有物 | 命名 | 说明 |
| --- | --- | --- | --- |
| 组织 Organization | 路由段 + 上下文服务 | `orgKey`、`OrgContextService` | 只做路由与展示，不作数据源 |
| 空间 Space | 路由段 + 空间对象 | `spaceKey`、`SpaceRef` | 组织内唯一 |
| 页面 Page | 路由 ID + 页面对象 | `pageId`、`PageRef` | URL 用 ID 稳定寻址（PRD FR-08 R1） |
| 块 Block | 编辑器节点 | `blockId` | 稳定 UUID，见 5.1.4 |
| 评论 Comment | 线程 + 锚点 | `threadId`、`CommentAnchor` | 锚点含 blockId + 引文 |
| 版本 Version | 版本号 + 快照 | `versionNumber` | 单调递增，草稿不生成版本 |
| 权限 Grant | 主体 × 动作 × 来源 | `Grant` | 必须带 `source` |
| 通知 Notification | 分组 + 未读数 | `NotificationGroup` | 按组织隔离 |

### 2.2 URL 命名约定

- 组织上下文统一前缀 `/o/:orgKey`。**不在** query 里传组织（便于分享与书签，也让"跨组织链接"天然可判定）。
- 资源标识用不可变的 key/id：空间 `spaceKey`、页面 `pageId`。标题、序号**不进入** URL（避免重命名导致链接失效，PRD FR-08 R1）。
- 行为类页面（编辑器、历史、对比、附件、权限）挂在页面路径下作为子段，不另开顶级路径，保证"一个页面 = 一棵路径"。
- 所有路由使用小写、连字符分段；不使用驼峰路径。
- 查询参数只承载"可分享的视图状态"：搜索词 `q`、过滤器、分页 `page`、排序 `sort`。展开态、选中态等瞬时状态不进 URL。

### 2.3 完整路由表

分级列含义：**M** = MVP 必须有（PRD 26 项 M 覆盖）；**S** = 应该有，可先出骨架；**A** = 辅助路由（错误页、引导等）。

权限列含义：`公开` = 无需登录；`登录` = 需有效会话；`组织成员` = 需在该组织内有成员关系；`空间View` = 需对该空间有 View；`页面View` = 需对该页面有 View；`空间Manage` = 需该空间 Manage；`组织Admin` = 需组织 Admin。**前端守卫只做可见性降级与前置拦截，最终判定在服务端**（PRD NFR-S3）。

| # | 路径 | 页面名 | 分级 | 权限要求 | 说明 |
| --- | --- | --- | --- | --- | --- |
| 1 | `/auth/login` | 登录 | M | 公开 | 邮箱 + 密码，含"记住我"；失败 5 次锁定提示 |
| 2 | `/auth/register` | 注册 | M | 公开 | 邮箱、密码、显示名、勾选条款 |
| 3 | `/auth/verify-email` | 邮箱验证 | M | 公开 | 验证结果页，含过期重发入口 |
| 4 | `/auth/register/organization` | 组织选择 | M | 登录 | 注册第 3 步；含邀请列表、创建组织、"暂不选择" |
| 5 | `/auth/accept-invite` | 接受邀请 | M | 公开 | 校验受邀邮箱，过期/错邮箱分支 |
| 6 | `/auth/forgot-password` | 找回密码 | M | 公开 | 提交邮箱 |
| 7 | `/auth/reset-password` | 重置密码 | M | 公开 | 令牌一次性、30 分钟有效 |
| 8 | `/unsupported-browser` | 浏览器不支持 | A | 公开 | IE 与过低版本提示页（PRD 4.5） |
| 9 | `/orgs` | 组织列表与切换 | M | 登录 | 列出我已加入的组织、默认组织标记、新建入口 |
| 10 | `/orgs/new` | 新建组织 | M | 登录 | 组织名 + `orgKey`，冲突明确报错 |
| 11 | `/o/:orgKey/home` | 组织主页 | M | 组织成员 | 置顶空间、最近更新、我的草稿、待我处理、配额预警 |
| 12 | `/o/:orgKey/onboarding` | 组织初始化引导 | M | 组织Admin | 三步引导，可跳过、可续 |
| 13 | `/o/:orgKey/spaces` | 空间目录 | M | 组织成员 | 仅列出有 View 的空间，支持搜索/类型过滤/排序 |
| 14 | `/o/:orgKey/spaces/new` | 新建空间 | M | 组织成员 | 空间名、`spaceKey`、类型、描述、负责人 |
| 15 | `/o/:orgKey/spaces/:spaceKey` | 空间首页 | M | 空间View | 空间主页内容 + 侧栏页面树；已归档显示只读标识 |
| 16 | `/o/:orgKey/spaces/:spaceKey/pages/:pageId` | 页面主界面（树 + 内容） | M | 页面View | 默认页面视图，含评论、附件入口、页头操作 |
| 17 | `/o/:orgKey/spaces/:spaceKey/pages/:pageId/edit` | 页面编辑器 | M | 页面Edit | 块编辑器 + 工具栏 + 自动保存 + 冲突处理 |
| 18 | `/o/:orgKey/spaces/:spaceKey/pages/:pageId/history` | 版本历史 | M | 页面View | 版本列表、备注、字数变化、回滚入口 |
| 19 | `/o/:orgKey/spaces/:spaceKey/pages/:pageId/history/compare` | 版本对比 | M | 页面View | 并排 diff，`?from=v1&to=v3` |
| 20 | `/o/:orgKey/spaces/:spaceKey/pages/:pageId/attachments` | 附件管理 | M | 页面View | 列表、上传、版本、引用位置、删除影响 |
| 21 | `/o/:orgKey/spaces/:spaceKey/pages/:pageId/restrictions` | 页面权限 | M | 页面Edit 或空间Manage | 查看/编辑限制，含继承来源标注 |
| 22 | `/o/:orgKey/spaces/:spaceKey/permissions` | 空间权限 | M | 空间Manage | 主体 × 动作矩阵、`all-members` 基线 |
| 23 | `/o/:orgKey/spaces/:spaceKey/settings` | 空间设置 | M | 空间Manage | 基本信息、归档、删除（二次确认 + 审批） |
| 24 | `/o/:orgKey/spaces/:spaceKey/templates` | 空间模板库 | M | 空间View | 空间模板列表，可另存为模板 |
| 25 | `/o/:orgKey/spaces/:spaceKey/trash` | 空间回收站 | M | 空间Manage | 页面/附件/评论，剩余保留天数、恢复、永久删除 |
| 26 | `/o/:orgKey/spaces/:spaceKey/archive` | 空间归档视图 | S | 空间View | "包含归档"开关下的页面列表 |
| 27 | `/o/:orgKey/search` | 搜索结果 | M | 组织成员 | `?q=&space=&author=&range=&labels=&type=&sort=&page=` |
| 28 | `/o/:orgKey/templates` | 组织模板库 | M | 组织成员 | 系统模板 + 组织模板，分组展示 |
| 29 | `/o/:orgKey/labels` | 标签管理 | S | 组织成员 / Admin 可合并 | 标签词表、引用数、重命名/合并/删除 |
| 30 | `/o/:orgKey/labels/:tag` | 标签页 | S | 组织成员 | 同标签可见页面，按更新时间排序 |
| 31 | `/o/:orgKey/favorites` | 收藏 | M | 组织成员 | 空间与页面，无权显示占位不显示标题 |
| 32 | `/o/:orgKey/recent` | 最近访问 | M | 组织成员 | 最近 50 条 + 最近编辑 30 条，可清除 |
| 33 | `/o/:orgKey/notifications` | 通知中心 | M | 组织成员 | 全部/未读/提及我的/待我处理 四组 |
| 34 | `/o/:orgKey/workbox` | 待办与提及队列 | S | 组织成员 | 待处理、稍后处理、队列内快速回复 |
| 35 | `/o/:orgKey/drafts` | 我的草稿 | M | 组织成员 | 跨空间聚合草稿，含冲突副本标识 |
| 36 | `/o/:orgKey/admin/members` | 成员管理 | M | 组织Admin | 邀请、角色、状态、移除、最后 Admin 保护 |
| 37 | `/o/:orgKey/admin/groups` | 组管理 | M | 组织Admin | 组列表，系统组只读标识 |
| 38 | `/o/:orgKey/admin/groups/:groupId` | 组详情 | M | 组织Admin | 成员增删、被引用位置、删除前解绑 |
| 39 | `/o/:orgKey/admin/storage` | 存储用量 | M | 组织Admin | 总用量、百分比、Top10、清理入口、截至时间 |
| 40 | `/o/:orgKey/admin/audit` | 审计日志 | S | 组织Admin | 只读、时间/操作人/动作筛选、CSV 导出 |
| 41 | `/o/:orgKey/admin/settings` | 组织设置 | M | 组织Admin | 基本信息、默认权限基线、保留期、配额展示 |
| 42 | `/o/:orgKey/admin/trash` | 组织回收站 | M | 组织Admin | 已删空间列表、恢复、标识冲突提示 |
| 43 | `/o/:orgKey/settings/profile` | 个人设置·资料 | M | 登录 | 显示名、头像、邮箱、密码修改入口 |
| 44 | `/o/:orgKey/settings/notifications` | 个人设置·通知偏好 | M | 登录 | 按事件类型开关、精简模式 |
| 45 | `/o/:orgKey/settings/preferences` | 个人设置·偏好 | M | 登录 | 默认组织、主题、语言（中文固定）、清除最近访问 |
| 46 | `/o/:orgKey/settings/data` | 个人设置·数据与账号 | M | 登录 | 个人数据导出、注销申请（7 天冷静期）、条款确认记录 |
| 47 | `/o/:orgKey/import` | 导入 | S | 空间Edit | docx / md / html，异步进度与失败清单 |
| 48 | `/o/:orgKey/forbidden` | 无权访问 | A | 组织成员 | 403 说明页，不泄露对象标题（PRD AC-13-1） |
| 49 | `/o/:orgKey/not-found` | 内容不存在 | A | 组织成员 | 404 / 已删除 / 跨组织链接统一落点 |
| 50 | `**` | 兜底 404 | A | — | 重定向到登录或组织列表，不显示空白页 |

**统计**（按上表逐行计数，不含表头与分隔行）：共 **50** 条路由，M 级 **40** 条、S 级 **6** 条、A 级辅助 **4** 条（`/unsupported-browser`、`/o/:orgKey/forbidden`、`/o/:orgKey/not-found`、`**`）。其中 **49** 条各自对应一个独立页面组件，`**` 为兜底重定向（无独立页面），由此 50 条路由共需 **49** 个页面落点组件。

> 口径说明：第 1–50 行逐行计数。第 8、48、49 条虽为 A 级，仍是独立渲染的错误页/结果页，故计入页面落点；第 50 条 `**` 只是重定向规则，不渲染页面。若要把"功能页"口径收紧到不含错误页，则为 **46** 个（扣除第 8、48、49 条）。两种口径都远超验收要求的 16 个页面。

### 2.4 组织上下文与守卫链

守卫按顺序串联，顺序不可调换：

```
authGuard            → 无有效会话 → /auth/login?returnUrl=...
  ↓
orgGuard(:orgKey)    → 会话中无该组织成员关系 → /orgs?reason=org-unavailable
  ↓
permissionGuard      → 已知无 View 权 → /o/:orgKey/forbidden（不请求内容接口）
  ↓
canDeactivateGuard   → 编辑器脏状态未处理 → 弹出离开确认
```

要点与禁止项：

- `orgGuard` 只校验"我已加入这个组织"，**不**校验组织是否存在（存在性由服务端返回 403/404，前端渲染对应落点页）。这样避免为了守卫多打一次接口。
- `permissionGuard` 的输入是路由已知的 `orgKey + spaceKey + pageId`，若 `OrgContextService` 已有该空间的权限快照则同步判定，否则放行并交由页面组件的 `resource` 错误处理（`403` → 落点页）。**不要**在守卫里发业务请求阻塞导航。
- `canDeactivateGuard` 只对编辑器路由生效，判定条件是 `editorDirty()` 为真且本次不是"保存后跳转"。
- 组织上下文丢失时（`/orgs?reason=org-unavailable`），页面必须显示"你已不在该组织中"与组织列表入口，**不得**自动落到任意其他组织（PRD AC-28-7）。

### 2.5 关键交互流

**A. 注册三分支（PRD 2.4、AC-01-1、FR-36）**

```
/auth/register 提交
  → 邮箱唯一性校验通过 → 进入 /auth/verify-email（提示查收邮件）
  → 邮件验证成功 → 强制进入 /auth/register/organization（不可跳过该页面本身）
      ├─ 选择「我的邀请」中的组织 → 加入 → /o/{orgKey}/home
      ├─ 选择「创建新组织」 → 填组织名 + orgKey → 创建成功 → /o/{orgKey}/onboarding
      └─ 选择「暂不选择」 → 加入 Scrinalis_everyone → /o/scrinalis_everyone/home
```

界面必须显式写出"暂不选择"的后果，文案见 7.4。**禁止**在组织选择页提供"跳过并稍后设置"的第三个选项——三分支已穷尽，多一个分支就会产生"无组织用户"（PRD R1 明确禁止）。

**B. 组织切换（AC-02-1）**

```
顶栏组织切换器点击 → 弹出组织列表（仅我已加入）
  → 选择组织 → 路由跳 /o/{新orgKey}/home
  → 同时：清空页面级缓存、重载通知未读数、重算面包屑
```

切换后必须**清空**上一组织的页面级状态（禁止列表混显，PRD AC-21-4、AC-19-6）。实现上：`OrgContextService.setActiveOrg()` 触发一个 `orgEpoch` signal 自增，页面级 `resource` 以 `orgEpoch` 为依赖自动失效。

**C. 删除页面（级联，AC-08-4）**

```
点击删除 → 请求 /pages/{id}/delete-impact（返回受影响子页面数量与清单）
  → 若 count > 0：对话框显示「将同时删除 N 个子页面」+ 折叠清单（前 10 条 + 总数）
  → 用户确认 → 执行删除 → 跳转父页面或空间首页 → Snackbar「已移入回收站，30 天后自动清除」
```

**禁止**在没有拿到影响清单的情况下直接弹"确定删除？"——这是 PRD 明确要求展示影响清单的场景。

**D. 保存冲突（AC-12-2、AC-12-3、AC-12-4）**

```
保存 → 409 + 冲突摘要
  → 顶部冲突条：「{对方} 在 {时间} 保存了此页面的新版本」
  → 差异面板：受影响块列表（仅列出，不自动合并）
  → 三选一：以我的为准 / 以对方为准 / 逐块选择
  → 用户关闭页面未处理 → 本地内容落为「冲突副本」进草稿列表
```

三选一的默认焦点放在"逐块选择"，但**不得**默认自动选择任何一项。

**E. 页面权限保存前的自锁检查（AC-13-7）**

```
保存页面限制 → 前端先本地预判：变更后我是否仍有 Edit
  → 若失去 → 阻断保存，提示「你将自己失去编辑权，请调整后再保存」
```

这是唯一一处前端需要做"权限预判"的地方，其余权限判定一律交给服务端。预判规则只覆盖"我本人 + 我所属组"的直接命中，不做完整继承链求解（继承链以后端返回为准）。

---


## 3. 全局布局与导航

### 3.1 布局骨架

桌面优先的三区布局，用 CSS Grid 实现，不使用浮动或绝对定位做主结构。

```
┌──────────────────────────────────────────────────────────────┐
│ TopBar  56px（固定，全宽，不随内容滚动）                        │
├───────────────┬──────────────────────────────────────────────┤
│ SideNav       │ Content                                      │
│ 280px         │ 剩余宽度                                      │
│ （可折叠为    │ ┌──────────────────────────────────────────┐ │
│   0，由顶栏   │ │ Breadcrumb 40px（粘顶）                   │ │
│   按钮切换）  │ ├──────────────────────────────────────────┤ │
│               │ │ PageHeader（可选，含标题与操作区）          │ │
│ PageTree      │ ├──────────────────────────────────────────┤ │
│               │ │ Body（可滚动）                             │ │
│               │ └──────────────────────────────────────────┘ │
└───────────────┴──────────────────────────────────────────────┘
```

网格定义（可直接用于 SCSS）：

```scss
.scr-shell {
  display: grid;
  grid-template-rows: var(--scr-topbar-h) 1fr;
  grid-template-columns: var(--scr-sidenav-w) 1fr;
  grid-template-areas:
    "topbar topbar"
    "sidenav content";
  height: 100vh;
  overflow: hidden;
}
```

尺寸变量：

```scss
--scr-topbar-h: 56px;
--scr-sidenav-w: 280px;
--scr-sidenav-w-collapsed: 48px;
--scr-breadcrumb-h: 40px;
--scr-content-max: 1280px;   /* 正文容器最大宽度，超出居中 */
--scr-content-read: 760px;   /* 阅读模式正文宽度，桌面优先 */
```

**正文宽度策略**：阅读/编辑正文容器宽度 `760px` 居中（对齐 Confluence 的可读行宽，约 90 字符/行）；管理类页面（成员、组、权限、用量）用 `--scr-content-max` 的 100% 宽度，不做窄栏。这一区分必须显式实现——把管理表格塞进 760px 会导致横向滚动。

**唯一滚动区**：`Body` 区滚动，`TopBar` 与 `Breadcrumb` 固定。**禁止**整页滚动（会导致面包屑与编辑器工具栏离屏）。编辑器工具栏例外：它在编辑器容器内 `sticky top: 0`。

### 3.2 顶栏 TopBar

从左到右，共六个槽位，顺序固定：

| 槽位 | 内容 | 规格 |
| --- | --- | --- |
| 1 | Logo | 高 24px，图形 + 文字「Scrinalis」；点击回 `/o/:orgKey/home`；提供 `aria-label="返回组织主页"` |
| 2 | 侧栏折叠按钮 | 24×24 图标按钮，`aria-expanded` 反映侧栏状态；折叠后侧栏宽度 48px（仅图标） |
| 3 | 组织切换器 | 展示当前组织名 + 下拉箭头，最大宽度 220px，超出省略；点击弹出组织列表浮层 |
| 4 | 全局搜索框 | 弹性宽度，最小 240px、最大 560px；占位文案见 7.3；`Enter` 跳 `/o/:orgKey/search?q=`；`/` 键聚焦（编辑器内禁用） |
| 5 | 通知铃铛 | 24×24；未读红点（数字角标，>99 显示 `99+`）；点击进 `/o/:orgKey/notifications` |
| 6 | 头像菜单 | 32px 圆形；菜单项：个人设置、通知偏好、退出登录 |

**组织切换器浮层规格**：

- 宽度 320px，最大高度 400px，可滚动。
- 每行：组织名（主）、`orgKey`（次，等宽小字）、当前组织打勾标记、"默认"徽标。
- 底部固定一行「创建新组织」与「查看全部组织」，分别跳 `/orgs/new` 与 `/orgs`。
- 空列表（仅 1 个组织）时仍显示浮层，但只展示当前组织与创建入口，不显示空态插图。
- 切换时**不做**乐观更新：等路由与上下文切换完成后再更新顶栏显示，避免出现"顶栏已是 B、内容仍是 A"的中间态。

**搜索框行为**：

- 输入 ≥2 字符触发标题补全建议（PRD FR-15 R6），下拉最多 6 条，显示"标题 + 空间名"。
- 下拉底部固定一条「在全部内容中搜索"{关键词}"」，回车或点击进入结果页。
- 输入 0–1 字符不请求、不显示下拉。
- 搜索建议请求必须防抖 200ms，并用 `switchMap` 语义（`resource` 依赖变化自动取消上一个请求），禁止并发堆积。

### 3.3 左侧页面树侧边栏

侧栏承载"空间内导航"，只在一个空间内生效。不同路由下侧栏内容不同：

| 当前路由 | 侧栏内容 |
| --- | --- |
| `/o/:orgKey/home`、`/orgs`、`/o/:orgKey/notifications` 等组织级页面 | 组织级导航（空间目录、模板、收藏、最近、通知、草稿、设置入口） |
| `/o/:orgKey/spaces/:spaceKey/*` | 空间侧栏：空间头 + 视图切换 + 页面树 |
| 编辑器路由 | 同空间侧栏，但默认折叠为 48px 图标态（给编辑区让宽度） |

**空间侧栏结构**（自上而下）：

1. 空间头：空间图标（可选）+ 空间名 + `spaceKey` 小字；已归档显示「已归档」徽标；右侧星标（收藏）。
2. 视图切换（分段控件，三选一）：`页面树` / `最近编辑` / `收藏`。对应 PRD FR-07 R6。
3. 搜索框（仅搜当前空间树内页面标题，不是全文搜索）。
4. 页面树主体。
5. 底部操作：`新建页面` 主按钮（有 Edit 权才显示）。

**页面树交互规格**（这是本规格里最容易做错的组件，规则逐条明确）：

- **多级展开**：默认展开至第 3 层；第 4 层及更深按需加载（PRD FR-07 R2、AC-07-5）。加载用 `cdk-tree` 的 `childrenAccessor` 懒加载，每个节点的子节点只在首次展开时请求一次，展开后缓存在节点上。
- **单节点行高** 32px，缩进每级 20px，左侧展开箭头 16px（有子节点的才显示）。
- **节点行内容**：箭头 → 页面图标（区分普通页/含子页/草稿）→ 标题（单行省略，`title` 属性给全文）→ 悬停时才出现的操作按钮（`⋯` 菜单）。
- **拖拽约束（必须全部实现，缺一项即为不合格）**：
  1. 不能把节点拖到自己的后代之下（PRD AC-07-3），拖拽过程中非法目标**不显示**放置指示线，而不是拖完再报错。
  2. 不能把节点拖到自己当前父级的同一位置（无变化的拖拽直接取消）。
  3. 同级拖拽改变顺序时显示水平插入线；拖入某节点内部成为其子页时显示该行高亮 + "将成为子页面"提示。
  4. 跨空间拖拽在 MVP **不通过侧栏拖拽实现**（PRD FR-08 R2 要求跨空间移动，但侧栏只展示单空间树）；跨空间移动走页面菜单的「移动到其他空间」对话框。这一条必须遵守，避免 AI 生成"跨空间拖拽"这种 PRD 未定义的交互。
- **折叠持久化**：展开态按空间记忆在 `localStorage`（键 `scr.tree.expanded.{orgKey}.{spaceKey}`），只存节点 ID，不存内容。
- **键盘可达**：`↑/↓` 移动焦点、`→` 展开、`←` 折叠、`Enter` 打开页面、`Space` 切换展开态。焦点通过 `cdk-tree` 的 `treeControl` 管理，必须保证焦点环可见（`outline: 2px solid var(--scr-brand-500)`，`outline-offset: 2px`）。
- **空态**：空间内无页面时显示「这个空间还没有页面」+「创建第一页」按钮，不显示空白区域。
- **树刷新策略**：页面创建/删除/移动后局部刷新对应父节点的子列表，**不要**整树重拉（会丢失展开态与滚动位置）。

### 3.4 内容区与面包屑

**面包屑规格**：

- 高度 40px，粘顶，左侧对齐正文容器左边缘。
- 层级：`空间名 / 祖先页 / … / 当前页`。空间名可点击（跳空间首页），祖先页可点击（跳对应页面），当前页为纯文本且 `aria-current="page"`。
- 超过 4 级时折叠中间层级为 `⋯` 菜单（点击展开被折叠的层级），**首位（空间）与末位（当前页）永不折叠**。
- 面包屑**只读**，不允许就地编辑（重命名走页面菜单）。
- 已归档空间在面包屑前加「已归档」徽标；只读页面加「只读」标识。
- 移动端（<768px）面包屑退化为「返回上一级」按钮 + 当前页标题，不显示完整路径。

**页头 PageHeader**（可选区块，出现在页面主界面、空间首页、搜索结果页等）：

| 元素 | 规则 |
| --- | --- |
| 标题 | H1 层级，`--scr-text-3xl`，编辑态由编辑器承载标题块，页头标题在编辑时隐藏避免双标题 |
| 状态徽标 | 取页面属性 `status`（草稿/评审中/已发布/已废弃），色见 4.3 语义色 |
| 元信息行 | 创建者头像 + 名称、最后更新相对时间、字数、版本号 |
| 操作区 | 右侧按钮组：编辑、分享/复制链接、导出、收藏星标、`⋯` 更多菜单 |
| 更多菜单项 | 重命名、移动到其他空间、复制页面、移动子页面、页面权限、版本历史、附件、导出、归档（S）、删除（危险项置底带红色） |

**按钮优先级呈现**：主操作（编辑）用 `filled` 按钮；次操作（收藏、导出）用 `text` 或 `outlined`；危险操作（删除）只用文字红色，不用实心红按钮占据视觉权重。

### 3.5 布局的响应式与折叠规则

断点见 6.5，这里只说明布局在各断点的形态：

| 宽度 | 顶栏 | 侧栏 | 内容区 | 编辑器 |
| --- | --- | --- | --- | --- |
| ≥1440px | 六槽全显示 | 280px 常驻 | 居中，正文 760px | 完整三栏（侧栏 + 正文 + 行内评论浮层） |
| 1200–1439px | 六槽全显示 | 280px 常驻 | 居中，正文 720px | 行内评论浮层改为覆盖式抽屉 |
| 1024–1199px | 搜索框最小 200px | 240px，可折叠默认折叠 | 正文 100%，左右 24px 边距 | 侧栏默认折叠，评论为抽屉 |
| 768–1023px | 搜索框收为图标，点击展开覆盖层 | 折叠为 48px 图标态，点击临时浮出 | 单栏 | 只读 + 顶部提示"移动端不支持编辑" |
| <768px | 收为 Logo + 头像两槽 | 全屏抽屉 | 单栏，只读 | 只读，评论可用，编辑入口禁用并给出提示 |

最小支持宽度 **1024px 完整功能**（PRD 4.5）。768–1024 侧栏折叠；<768 只读布局。生成代码时必须在 1024px 下验证核心链路：登录 → 建空间 → 建页 → 编辑发布 → 评论 → 搜索 → 导出。

---

## 4. 设计系统（Design Tokens）

### 4.1 色彩体系说明

视觉方向：**低饱和冷蓝作主色，暖纸色作画布，琥珀色作强调**。理由是这类知识库产品长时间阅读，纯白高亮背景会造成疲劳；冷蓝在信息密集界面里作为"可操作/可导航"的稳定信号，琥珀色只用于强调与状态，避免与蓝色抢注意力。

所有值以 CSS 自定义属性导出，命名前缀 `--scr-*`。**组件 SCSS 中禁止出现 HEX 字面量**，只能引用变量（例外：`themes/` 下的主题定义文件本身）。

**对比度已实测**：下表所有"文本用色"的对比度均已用代码计算并写在第 4.4 节，全部达到 WCAG AA 正文标准（≥4.5:1）。生成代码时若要改色，必须重新计算，不得凭观感判断。

### 4.2 主色与强调色

**品牌主色 Brand（冷蓝，用于导航、主操作、链接）**

| Token | HEX | 用途 |
| --- | --- | --- |
| `--scr-brand-50` | `#F0F4F9` | 选中行底色、浅色标签底 |
| `--scr-brand-100` | `#DCE6F0` | 悬停底色（浅） |
| `--scr-brand-200` | `#B9CCE0` | 边框强调、分隔强调 |
| `--scr-brand-300` | `#8FAFCA` | 禁用态按钮边框 |
| `--scr-brand-400` | `#5E88AE` | 图表主系列、图标次要色 |
| `--scr-brand-500` | `#3C6795` | 悬停态主色、聚焦环 |
| `--scr-brand-600` | `#30527F` | **主按钮底色、链接默认色**（默认交互色） |
| `--scr-brand-700` | `#25415F` | 按钮按下态、选中文字 |
| `--scr-brand-800` | `#1A2F45` | 顶栏深色变体、深色标题强调 |
| `--scr-brand-900` | `#101D2C` | 极少用，深底叠色 |

**强调色 Accent（琥珀，用于状态强调、里程碑、需注意但不危险）**

| Token | HEX | 用途 |
| --- | --- | --- |
| `--scr-accent-300` | `#F2D08A` | 强调浅底 |
| `--scr-accent-400` | `#E9B85C` | 悬停、暗色模式下的强调主色 |
| `--scr-accent-500` | `#E0A030` | **强调底色**（徽标、里程碑块） |
| `--scr-accent-600` | `#C07E1C` | 强调边框、图标 |
| `--scr-accent-700` | `#8F5D12` | **强调文字**（白底上可读） |

**强调色的使用纪律**：一屏内可见的琥珀色强调元素不超过 3 处。它不用于主按钮、不用于链接、不用于普通图标。只用于：状态徽标中的"评审中"、页面属性的复审提醒、配额 90% 预警条、引导步骤的当前步骤标识。

### 4.3 语义色与中性色阶

**语义色**

| 语义 | Token | HEX | 底色 Token | 底色 HEX |
| --- | --- | --- | --- | --- |
| 成功 | `--scr-success-600` | `#277044` | `--scr-success-bg` | `#E7F4EC` |
| 成功（描边/图标） | `--scr-success-500` | `#35915C` | — | — |
| 警告 | `--scr-warning-600` | `#8A5200` | `--scr-warning-bg` | `#FFF4E0` |
| 警告（图标） | `--scr-warning-500` | `#B87500` | — | — |
| 危险 | `--scr-danger-600` | `#B3372F` | `--scr-danger-bg` | `#FDECEA` |
| 危险（悬停） | `--scr-danger-500` | `#C7443A` | — | — |
| 危险（按下/深） | `--scr-danger-700` | `#93291F` | — | — |
| 信息（复用品牌） | `--scr-brand-600` | `#30527F` | `--scr-brand-50` | `#F0F4F9` |

语义色与页面状态的映射（必须按此映射，不要自行发挥）：

| 页面/业务状态 | 映射 | 展示形式 |
| --- | --- | --- |
| 草稿 | 中性 `n-500` 底 + 深字 | 灰色徽标「草稿」 |
| 评审中 | `accent-300` 底 + `n-800` 字 | 琥珀徽标「评审中」 |
| 已发布 | `success-bg` 底 + `success-600` 字 | 绿色徽标「已发布」 |
| 已废弃 | 中性描边 + `n-600` 字 | 线框徽标「已废弃」 |
| 已归档 | 中性描边 + `n-600` 字 | 线框徽标「已归档」 |
| 只读 | `n-100` 底 + `n-600` 字 | 行内提示条 |
| 权限已变更 | `danger-bg` 底 + `danger-600` 字 | 页面顶部横幅 |

**中性色阶（暖灰，纸感）**

| Token | HEX | 用途 |
| --- | --- | --- |
| `--scr-n-0` | `#FFFFFF` | 卡片、对话框表面 |
| `--scr-n-50` | `#FAF9F7` | **页面画布底色** |
| `--scr-n-100` | `#F4F2ED` | 次级面板、表头、代码块底 |
| `--scr-n-200` | `#E6E2D9` | 默认边框、分隔线 |
| `--scr-n-300` | `#CFC9BD` | 强边框、禁用描边 |
| `--scr-n-400` | `#9E978C` | 图标次要、滑块轨道 |
| `--scr-n-500` | `#75695C` | 三级文字、占位符（对比度 5.34:1，可用于正文） |
| `--scr-n-600` | `#5A5348` | 次级文字 |
| `--scr-n-700` | `#443E35` | 强调正文 |
| `--scr-n-800` | `#33302B` | **正文默认色** |
| `--scr-n-900` | `#211F1C` | 标题 |

### 4.4 对比度实测记录

以下 24 项由脚本计算（WCAG 2.x 相对亮度公式），全部通过 AA 正文阈值 4.5:1。改动任何色值后必须重跑同一套检查，不得目测。

| 组合 | 对比度 | 判定 |
| --- | --- | --- |
| `n-800` on `n-50`（正文/画布） | 12.49:1 | 通过 |
| `n-800` on `n-0`（正文/白） | 13.14:1 | 通过 |
| `n-800` on `n-100`（正文/面板） | 11.74:1 | 通过 |
| `n-600` on `n-50`（次级） | 7.22:1 | 通过 |
| `n-500` on `n-0`（三级/占位） | 5.34:1 | 通过 |
| `n-500` on `n-100`（三级/面板） | 4.77:1 | 通过 |
| `n-900` on `n-50`（标题） | 15.62:1 | 通过 |
| `n-0` on `brand-600`（主按钮） | 7.96:1 | 通过 |
| `n-0` on `brand-500` | 5.89:1 | 通过 |
| `brand-600` on `n-50`（链接） | 7.56:1 | 通过 |
| `brand-500` on `n-0`（链接） | 5.89:1 | 通过 |
| `brand-700` on `brand-50`（选中行） | 9.51:1 | 通过 |
| `n-800` on `accent-500`（强调块） | 5.78:1 | 通过 |
| `accent-700` on `n-0`（强调文字） | 5.61:1 | 通过 |
| `danger-600` on `danger-bg` | 5.24:1 | 通过 |
| `n-0` on `danger-600`（危险按钮） | 5.99:1 | 通过 |
| `success-600` on `success-bg` | 5.32:1 | 通过 |
| `warning-600` on `warning-bg` | 5.86:1 | 通过 |
| 暗色 `d-text` on `d-canvas` | 14.52:1 | 通过 |
| 暗色 `d-text` on `d-surface` | 13.39:1 | 通过 |
| 暗色 `d-text-2` on `d-surface`（次级） | 6.72:1 | 通过 |
| 暗色 `d-link` on `d-canvas` | 9.29:1 | 通过 |
| 暗色白字 on `d-primary` | 5.34:1 | 通过 |
| 暗色 `d-accent` on `d-surface` | 9.12:1 | 通过 |

**说明一处刻意的取舍**：`n-400`（`#9E978C`）若用作白底上的文字只有约 2.6:1，不达标，因此**明确规定 `n-400` 只用于图标与装饰，禁止用于任何文字**（包括占位符）。占位符文字统一用 `n-500`。这是本规格里最容易违反的一条，生成代码时必须检查。

### 4.5 字体与字号阶梯

**字体族**

```scss
--scr-font-sans: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei",
                 "Helvetica Neue", Helvetica, Arial, sans-serif;
--scr-font-mono: "JetBrains Mono", "SF Mono", Menlo, Consolas,
                 "Liberation Mono", monospace;
```

理由：中文界面优先中文字体，避免用系统默认 serif 造成错落；等宽字体用于代码块、`orgKey`、`spaceKey`、版本号、时间戳等技术性文本（这些内容必须等宽，便于扫读与对齐）。**不引入网络字体**：知识库产品首屏速度优先（PRD NFR-P1），且中文字体包体积过大。

**字号阶梯（8 阶）**，基准 16px，比例为近似 1.25 的模块化阶梯，取整到易读值：

| Token | 字号 | 行高 | 字重 | 用途 |
| --- | --- | --- | --- | --- |
| `--scr-text-xs` | 12px | 18px | 400 / 500 | 辅助标签、时间戳、徽标文字、表格脚注 |
| `--scr-text-sm` | 13px | 20px | 400 / 500 | 次要信息、树节点、表单帮助文字、按钮（小） |
| `--scr-text-base` | 14px | 22px | 400 | **界面默认文字**（表格、菜单、表单、侧栏） |
| `--scr-text-md` | 16px | 26px | 400 | **正文阅读文字**（页面内容段落） |
| `--scr-text-lg` | 18px | 28px | 500 | 卡片标题、对话框标题 |
| `--scr-text-xl` | 22px | 32px | 600 | 区块标题（H2） |
| `--scr-text-2xl` | 28px | 38px | 600 | 页面子标题（H1 之外的段标题） |
| `--scr-text-3xl` | 34px | 44px | 700 | 页面主标题（H1） |

**两套基线必须区分**：界面文字用 `-text-base`（14px），文档正文用 `-text-md`（16px）。把界面文字做成 16px 会让表格与侧栏显得松散；把正文做成 14px 会让长文阅读疲劳。生成代码时若拿不准，判断标准是"这段文字是操作界面还是文档内容"。

**文档内标题层级（编辑器与阅读视图，独立于界面字号）**

| 层级 | 字号 | 行高 | 字重 | 上边距 | 下边距 |
| --- | --- | --- | --- | --- | --- |
| H1（页面标题） | 34px | 44px | 700 | 0 | 16px |
| H2 | 28px | 38px | 600 | 32px | 12px |
| H3 | 22px | 32px | 600 | 28px | 10px |
| H4 | 18px | 28px | 600 | 24px | 8px |
| 段落 | 16px | 26px | 400 | 0 | 12px |

**行宽**：正文容器 760px，在 16px 字号下约 44–48 个汉字/行，符合中文长文阅读舒适区。

**其他排版约束**：

- 段间距 12px，标题与下段间距大于段间距（见上表），形成清晰层级。
- 中文不加字间距（`letter-spacing: 0`），只有全大写英文标签可加 `0.04em`。
- 数字在表格中右对齐并使用 `font-variant-numeric: tabular-nums`（用量、字数、版本号、剩余天数）。
- 正文最大行数不限，但单段建议不超过 300 字——这是写作规范（第 7 节），不是样式强制。

### 4.6 间距体系

基础单位 **4px**，只允许使用下表的值。禁止出现 `13px`、`18px`、`25px` 这类随手值。

| Token | 值 | 典型用途 |
| --- | --- | --- |
| `--scr-space-0` | 0 | 重置 |
| `--scr-space-1` | 4px | 图标与文字间隙、徽标内边距（垂直） |
| `--scr-space-2` | 8px | 紧凑元素间距、按钮内边距（垂直）、表格单元格垂直内边距 |
| `--scr-space-3` | 12px | 段间距、表单行间距、卡片内边距（小） |
| `--scr-space-4` | 16px | **默认内边距**、卡片内边距、列表项水平内边距 |
| `--scr-space-5` | 20px | 区块内边距（中） |
| `--scr-space-6` | 24px | 区块间距、对话框内边距、页面左右边距（紧凑断点） |
| `--scr-space-8` | 32px | 大区块间距、文档 H2 上边距 |
| `--scr-space-10` | 40px | 页面顶部留白、空态上下留白 |
| `--scr-space-12` | 48px | 空态上下留白（大）、引导页分区 |
| `--scr-space-16` | 64px | 页面级分区、引导页上下留白 |

**固定尺寸（同样纳入 token，避免散落）**

| Token | 值 | 用途 |
| --- | --- | --- |
| `--scr-size-control-sm` | 28px | 小控件高度（树行、紧凑按钮） |
| `--scr-size-control-md` | 36px | 默认控件高度（输入框、按钮、下拉） |
| `--scr-size-control-lg` | 44px | 主要操作按钮、登录表单输入框 |
| `--scr-size-icon-sm` | 16px | 行内图标 |
| `--scr-size-icon-md` | 20px | 按钮图标 |
| `--scr-size-icon-lg` | 24px | 顶栏图标 |
| `--scr-size-avatar-sm` | 24px | 评论、列表中头像 |
| `--scr-size-avatar-md` | 32px | 顶栏头像 |
| `--scr-size-avatar-lg` | 40px | 个人资料页 |
| `--scr-size-hit` | 32px | 图标按钮最小点击区（可访问性下限） |

### 4.7 圆角、边框、阴影

**圆角**

| Token | 值 | 用途 |
| --- | --- | --- |
| `--scr-radius-xs` | 2px | 徽标、标签、行内代码 |
| `--scr-radius-sm` | 4px | 输入框、按钮（小）、树行悬停底 |
| `--scr-radius-md` | 6px | **默认**：按钮、卡片、下拉面板、表格容器 |
| `--scr-radius-lg` | 10px | 对话框、抽屉、浮层 |
| `--scr-radius-full` | 999px | 圆形头像、胶囊标签、开关 |

**边框**

| Token | 值 | 用途 |
| --- | --- | --- |
| `--scr-border-hairline` | `1px solid var(--scr-n-200)` | 默认分隔线、卡片边框 |
| `--scr-border-strong` | `1px solid var(--scr-n-300)` | 输入框默认、需要强调的容器 |
| `--scr-border-focus` | `2px solid var(--scr-brand-500)` | 焦点环（必须与 `outline-offset: 2px` 同用） |
| `--scr-border-danger` | `1px solid var(--scr-danger-600)` | 表单错误态 |

**阴影**（克制使用，只在"浮起"的层级用，静态卡片不用阴影）

| Token | 值 | 用途 |
| --- | --- | --- |
| `--scr-shadow-xs` | `0 1px 2px rgba(33,31,28,0.06)` | 粘顶面包屑的底部分隔、卡片悬停 |
| `--scr-shadow-sm` | `0 2px 6px rgba(33,31,28,0.08)` | 下拉菜单、Popover |
| `--scr-shadow-md` | `0 8px 24px rgba(33,31,28,0.12)` | 对话框、右侧抽屉 |
| `--scr-shadow-lg` | `0 16px 48px rgba(33,31,28,0.16)` | 全屏浮层、命令面板 |
| `--scr-shadow-focus` | `0 0 0 3px rgba(60,103,149,0.24)` | 输入框聚焦外发光（与边框同时出现） |

层级约定：`0` 画布 → `1` 卡片（无阴影，仅边框）→ `2` 粘顶条（`xs`）→ `3` 下拉（`sm`）→ `4` 对话框/抽屉（`md`）→ `5` 命令面板（`lg`）。**禁止**给静态列表项加阴影来做"层次感"。

### 4.8 暗色模式策略

**结论：MVP 交付暗色模式的 token 与主题切换，但只保证"可读与可用"，不追求逐像素的视觉对等。** 理由：暗色需要单独校准对比度与图片亮度，成本高于 MVP 收益；但完全不预留会导致后期返工整个色板结构，所以先落地 token 层。

实现方式：所有 token 定义在 `:root`（亮色），暗色在 `[data-theme="dark"]` 下覆盖同名变量。组件代码**只消费变量名**，因此切换主题不需要改任何组件。

**暗色 token 集**

| Token | HEX | 用途 |
| --- | --- | --- |
| `--scr-d-canvas` | `#14161A` | 画布底色 |
| `--scr-d-surface` | `#1B1E24` | 卡片、面板 |
| `--scr-d-surface-2` | `#22262E` | 次级面板、代码块、表头 |
| `--scr-d-border` | `#333944` | 边框、分隔线 |
| `--scr-d-text` | `#E8E6E1` | 正文（对画布 14.52:1） |
| `--scr-d-text-2` | `#A8A49C` | 次级文字（对表面 6.72:1） |
| `--scr-d-primary` | `#3E6E9E` | 暗色下的主按钮底（白字 5.34:1） |
| `--scr-d-link` | `#A2BDD5` | 暗色下的链接（对画布 9.29:1） |
| `--scr-d-accent` | `#E9B85C` | 暗色下的强调（对表面 9.12:1） |

**暗色模式的三条硬约束**：

1. **正文与画布对比度必须 ≥ 12:1**，次级 ≥ 6:1。暗色下行高在视觉上变紧，正文行高从 26px 提升到 28px。
2. **图片与附件缩略图**在暗色下加 `filter: brightness(0.92) contrast(1.02)`，避免纯白图片刺眼；但**导出与打印时移除该滤镜**（否则导出的 PDF 会偏暗）。
3. **危险/成功/警告三色在暗色下必须换深底浅字**，不能沿用亮色语义色（亮色 `#B3372F` 在 `#14161A` 上对比度不足）。暗色语义色统一改为：成功 `#6FBF8E`、警告 `#E3A64B`、危险 `#E88A80`，底色用 12% 透明度叠加。

主题切换入口在 `/o/:orgKey/settings/preferences`，选项为「跟随系统 / 亮色 / 暗色」，持久化到 `localStorage`（键 `scr.theme`）。**不**跟随组织设置——这是个人偏好。

### 4.9 动效与过渡

| 场景 | 时长 | 缓动 |
| --- | --- | --- |
| 悬停/聚焦颜色变化 | 120ms | `ease-out` |
| 展开/折叠（树、面板） | 200ms | `ease-in-out` |
| 抽屉滑入 | 240ms | `cubic-bezier(0.2, 0, 0, 1)` |
| 对话框出现 | 180ms | `ease-out` |
| 保存成功 Snackbar | 400ms 出现 / 停留 3s / 300ms 消失 | `ease-out` |

**必须遵守 `prefers-reduced-motion: reduce`**：命中时所有位移与缩放过渡降为 0ms，只保留透明度变化（透明度不算运动诱因）。

**禁止的动效**：页面切换时的整页淡入、列表项的逐条入场动画、数字滚动计数器。这些在信息密集界面里是噪音。

---

## 5. 核心组件规格

### 5.1 富文本编辑器（BlockEditor）

#### 5.1.1 选型结论与理由

**结论：采用 TipTap 3.x（`@tiptap/core` + `@tiptap/pm`）作为编辑器内核，在自研 Angular 组件内手动挂载，不引入任何社区 Angular 绑定包，不使用 ngx-editor。**

| 候选 | 结论 | 理由 |
| --- | --- | --- |
| **TipTap 3.x（采用）** | 采用 | 头部封装 ProseMirror，官方 npm 页明确说明其底座 ProseMirror 已被 Atlassian 等使用（`@tiptap/core` 3.35.1，MIT）；提供 Extension/Schema 体系，能精确表达 PRD FR-09 R1 要求的 14 类块与 10 种行内标记；支持自定义 NodeView，这是实现"块级评论锚点""Include 占位""状态徽标""TOC"四类 Confluence 式能力的必要条件 |
| ngx-editor 19.1.1 | 不采用 | 同为 ProseMirror 封装且是 Angular 原生的开箱组件，上手最省事；但它的定位是"通用富文本"，扩展方式是"用 prosemirror 插件补充缺失功能"，缺少 TipTap 那种一等公民的 NodeView 与 Extension 生态。本项目需要 6 个以上自定义块类型 + 锚点系统，定制成本会反超 TipTap |
| 纯 ProseMirror | 不采用 | 能力上限最高，但要自己写 Schema、命令、视图层，工程量与出错面过大；AI 生成代码时极易在 Schema 与 transaction 上写出难以调试的错误 |
| 浏览器 `contenteditable` 直写 | 禁止 | 无法保证块结构一致性，粘贴清洗与撤销栈都要自建，必然产出不可维护的代码 |

**决定性理由（一句话）**：PRD FR-09 的内容模型是"块 + 行内标记"的结构化模型，不是 HTML 字符串；只有带 Schema 的编辑器内核才能让"块类型合法、顺序可还原、可做块级 diff、可挂块级锚点"这四件事同时成立，TipTap 在满足这四点的前提下工程量最小。

**必须写明的取舍**：

- TipTap 的**协作/实时协同能力属付费的 TipTap Collab 云服务范畴**，本项目**不采用**——PRD FR-34 已明确把 CRDT 实时协同列为暂不做（W），MVP 用乐观锁 + 块级锁（FR-12）。因此不要生成任何 `@tiptap/extension-collaboration` 相关代码。
- 无 first-party Angular 绑定（官方安装页 Angular 一栏指向社区项目 `sibiraj-s/ngx-tiptap`）。**禁止**为此引入社区包；按 5.1.2 手动挂载。代价是需要自己处理"编辑器实例与 Angular 变更检测的边界"，这一点在 5.1.3 用明确规则约束。
- TipTap 3.x 部分扩展为付费 Pro 扩展。本规格列出的块类型**全部使用开源扩展或自研 NodeView**，不依赖 Pro 扩展（生成代码时不要 import 任何 `@tiptap-pro/*`）。

#### 5.1.2 挂载骨架（可直接作为起点）

```ts
// features/editor/block-editor.component.ts（节选，仅表达挂载方式与生命周期）
import {
  Component, ElementRef, OnDestroy, viewChild, input, output,
  signal, inject,
} from '@angular/core';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';

@Component({
  selector: 'scr-block-editor',
  standalone: true,
  template: `<div #host class="scr-editor" [class.is-readonly]="readonly()"></div>`,
})
export class BlockEditorComponent implements OnDestroy {
  readonly host = viewChild.required<ElementRef<HTMLDivElement>>('host');
  readonly readonly = input(false);
  readonly docJson = input<Record<string, unknown> | null>(null);
  readonly changed = output<{ json: Record<string, unknown>; blockIds: string[] }>();

  private editor: Editor | null = null;

  constructor() {
    // 在 afterNextRender / ngOnInit 中创建，避免 SSR 与 DOM 未就绪
  }

  ngOnDestroy(): void {
    this.editor?.destroy();   // 必须销毁，否则会泄漏 DOM 监听
    this.editor = null;
  }
}
```

**挂载与销毁规则（硬约束）**：

1. 编辑器实例**只能在浏览器环境创建**（`afterNextRender` 或 `ngOnInit` + `isPlatformBrowser` 判定），禁止在构造函数里直接 `new Editor()`。
2. `ngOnDestroy` **必须**调用 `editor.destroy()`。AI 生成代码最常漏这一步，后果是切页后残留监听与内存泄漏。
3. 编辑器回调（`onUpdate`）里**不要**直接写 signal 并在同一 tick 触发保存请求；用 200ms 防抖后再 `changed.emit()`。
4. `readonly` 变化时调用 `editor.setEditable(!readonly)`，**不要**重建实例（重建会丢光标与撤销栈）。

#### 5.1.3 编辑器与 Angular 的边界

这是本规格中最容易出错的地方，规则单独列出：

- 编辑器内部状态（选区、脏标记）**归编辑器所有**，不要试图用 Angular signal 镜像它。Angular 只持有"文档 JSON"与"是否有未保存变更"两个值，且只在防抖后同步一次。
- 需要"根据选中块类型高亮工具栏按钮"时，订阅 `editor.on('selectionUpdate')` 并写入一个 signal；**不要**在模板里每帧调用 `editor.isActive()`。
- 需要"插入块"时，通过工具栏按钮调用 `editor.chain().focus().insertContent(...)`，**不要**用 Angular 的数据绑定改 JSON 再重建文档。
- 块级评论锚点依赖 `blockId` 属性。锚点装饰用 ProseMirror 的 decoration 机制（TipTap `Extension` 的 `addProseMirrorPlugins`），**不要**用 DOM 上叠 `<div>` 的做法——滚动与重排会错位。

#### 5.1.4 块模型与 blockId

每个顶层块必须携带稳定 `blockId`（UUID v4），写入节点属性 `attrs.blockId`。规则：

- 新插入的块在创建时生成 `blockId`；**复制块**保留原 ID 并在末尾追加 `-copy-{n}`（用于冲突定位而非唯一键）。
- `blockId` 一旦生成**不随编辑改变**（拖动排序、改类型都保留），这是块级评论锚点与块级 diff 能工作的前提。
- 服务端持久化时 `blockId` 一并存储；若后端未存，前端需在加载时按顺序补生成并标记为"不稳定 ID"，此时行内评论锚点降级为"引文匹配"。

块类型清单（对应 PRD FR-09 R1 与 FR-10 R1/M 子集，共 14 类块）：

| 块类型 | TipTap 实现 | 说明 |
| --- | --- | --- |
| 段落 | StarterKit `paragraph` | 默认块 |
| 标题 H1–H4 | StarterKit `heading`（levels 1–4） | 仅 4 级，不支持 H5/H6（PRD 只列 H1–H4） |
| 有序列表 | StarterKit `orderedList` | — |
| 无序列表 | StarterKit `bulletList` | — |
| 任务列表 | StarterKit `taskList` + `taskItem`（S） | 显示完成率（FR-10 R9） |
| 引用 | StarterKit `blockquote` | — |
| 代码块 | 自研 `CodeBlockExt`（含语言选择、行号、复制） | FR-10 R5 |
| 分隔线 | StarterKit `horizontalRule` | — |
| 图片 | 自研 `ImageBlockExt`（附件 ID 引用） | 不存外链，只存附件 ID |
| 附件卡片 | 自研 `AttachmentBlockExt` | 文件名、类型、大小、下载 |
| 表格 | StarterKit `table` 系列 | 行列增删 |
| 提示框 Panel | 自研 `PanelBlockExt`（info/warning/success/error 四个变体） | 语义色映射见 4.3 |
| 状态徽标 Status | 自研 `StatusBlockExt`（inline 型，非块） | 内置状态集 + 自定义色 |
| 折叠块 Expand | 自研 `ExpandBlockExt` | 标题 + 可折叠内容 |
| 页面目录 TOC | 自研 `TocBlockExt`（NodeView 从文档实时求值） | FR-10 R1 |
| 页面链接卡片 | 自研 `PageLinkCardExt` | 失效显示"页面不存在或无权访问" |
| Include | 自研 `IncludeBlockExt`（只读渲染 + 来源链接） | 循环检测在前端做二级阻断，见下 |
| 文件列表 | 自研 `AttachmentListExt` | 按页面附件自动列出 |
| 图表块 | 自研 `ChartBlockExt`（S） | 数据以表格形式存块内 |
| 日期块 | 自研 `DateBlockExt`（C） | 带时区与格式 |

> 上表 14 类为 PRD 明确要求的块；表格后 4 行为 S/C 级扩展，接口预留但 MVP 可先渲染占位。

行内标记（10 种）：加粗、斜体、下划线、删除线、行内代码、文字色、文字底色、上标、下标、行内链接、@提及、emoji 短代码。TipTap 对应：`bold/italic/underline/strikethrough/code` + 自研 `TextColor`、`Highlight`、`Superscript`、`Subscript`、`Link`、`Mention`、`Emoji`。

**Include 循环检测（前端职责边界）**：PRD AC-10-3 要求"保存被拒绝并提示检测到循环嵌入"。前端在插入 Include 时**只做一层本地检测**（当前页面是否已直接包含目标页面），深度检测与拒绝由后端返回 4xx + `code: "include.cycle"`。前端**不要**自己遍历整张图——数据不全，必然误判。

#### 5.1.5 工具栏规格

工具栏分两行：**固定行（常显）** + **上下文行（随选中内容变化）**。这一结构是为了避免单行塞入 20 个按钮导致 1024px 下溢出。

**固定行（从左到右）**

| 分组 | 控件 | 行为 |
| --- | --- | --- |
| 块转换 | 段落/标题下拉（正文、H1、H2、H3、H4） | 改当前块类型；`## ` 快捷输入等效 |
| 行内标记 | B / I / U / S / 代码 / 链接 | 切换标记；链接用浮层输入 URL 与文案 |
| 列表 | 有序 / 无序 / 任务 | 切换列表类型 |
| 插入 | 图片 / 附件 / 表格 / 代码块 / 分隔线 / 提示框 / 状态 / 折叠 / TOC / 页面链接 / Include | 图标按钮 + 悬停 tooltip |
| `/` 菜单 | 一个「＋」按钮 | 唤起与 `/` 相同的块插入菜单（键盘可达） |
| 右侧 | 撤销 / 重做 / 保存状态 / `⋯` | 保存状态见 6.3；`⋯` 含"只读预览""导出本页" |

**上下文行（选中时出现，未选中时整行隐藏，不占位）**

| 触发条件 | 显示内容 |
| --- | --- |
| 光标在表格内 | 插入行/列、删除行/列、合并单元格、表头切换、表格对齐 |
| 光标在代码块内 | 语言选择下拉、行号开关、复制代码 |
| 选中文本 | 文字色、底色、上标、下标、清除格式 |
| 光标在图片块 | 图片宽度（25%/50%/75%/100%）、替换、查看原图、删除 |
| 光标在提示框内 | 类型切换（信息/警告/成功/错误） |

**工具栏交互规则**：

- 所有按钮 `type="button"`，避免在表单内意外提交。
- 当前生效的标记按钮显示 `is-active` 态（底色 `brand-50`，文字 `brand-700`）。
- 按钮禁用条件：只读模式全禁用；无选中文本时"文字色/底色/上标/下标"禁用；非表格内时表格操作禁用。
- 工具提示延迟 400ms，避免扫过时闪烁；必须同时提供 `aria-label`（中文，见 7.6）。
- `/` 菜单：输入 `/` 后弹出，浮层出现在光标下方 8px；支持输入块名过滤（中文与英文关键字均可命中）；`↑↓` 选择、`Enter` 确认、`Esc` 关闭。**在只读模式下不响应 `/`**。
- 快捷键（PRD FR-09 R4）：`Ctrl/Cmd+B/I/U`、`Ctrl/Cmd+Z`、`Ctrl/Cmd+Shift+Z`、`Tab/Shift+Tab` 缩进、`Alt+↑/↓` 块上/下移、`Ctrl/Cmd+K` 插入链接。**必须**在 6.6 的键盘可达清单中逐条验证。

#### 5.1.6 以下行为必须实现，且不得简化

| 行为 | 规格 | 对应 PRD |
| --- | --- | --- |
| `## ` 即时转换 | 行首输入 `## ` 后立即转 H2，不等待空格提交后的 blur | FR-09 R3 / AC-09-2 |
| `- ` / `1. ` / ` ``` ` | 同理即时转换 | FR-09 R3 |
| 粘贴清洗 | 从 Word/网页粘贴保留标题层级、列表、表格、加粗斜体、链接、图片；**剥离** `<script>`、`<style>`、事件属性、`class`/`id`、内联 `position` 类样式 | FR-09 R5 / AC-09-3 |
| 粘贴图片 | 自动上传为附件并原位置插入；失败保留占位并提示重试，**不静默丢弃** | AC-09-4 |
| 超大粘贴 | >300 块或 >2MB 时提示"内容过大"，给"分段粘贴"与"作为附件导入"两个选项，禁止无响应 | AC-09-7 |
| 未知块降级 | 遇到未知块类型以纯文本只读渲染 + 顶部提示"部分内容需升级后完整查看"，**不崩溃、不清空** | AC-09-6 |
| 只读模式 | 无保存按钮、块不可编辑、拖拽不可用、`/` 不响应；但**可选中文本并复制** | AC-09-5 |
| 块拖拽排序 | 左侧 6 点手柄拖动；拖动时目标位置显示插入线；**禁止**拖入自身内容区 | FR-09 R6 |

#### 5.1.7 自动保存与草稿（EditorSaveController）

这是编辑器与后端交互的核心，用一个独立服务封装，不要让组件里散落定时器。

```
输入停止 5s  或  距上次保存 30s
  ↓
保存请求（携带 baseVersion + 幂等键）
  ├─ 200 → 更新 version、清脏标记、状态显示"已保存 14:32"
  ├─ 409 → 进入冲突流程（6.2），停止自动保存，保留本地缓冲
  ├─ 401 → 会话失效，跳登录（本地缓冲保留在内存，登录后可恢复）
  ├─ 5xx/超时 → 重试 3 次（指数退避 1s/2s/4s），仍失败 → 顶部"未保存，正在重试"常驻
  └─ 403 → 权限已变更，横幅提示 + 只读降级
```

- 自动保存**不产生版本**（PRD FR-16 R1），只更新草稿。
- 保存幂等：同一编辑会话内，未成功的重试复用同一 `Idempotency-Key`；成功后换新键（PRD NFR-A6 / AC-11-6）。
- 状态文案与颜色见 6.3 的保存状态机。
- 页面卸载前若仍有未保存内容且自动保存未完成，除 `canDeactivateGuard` 确认外，再调用 `navigator.sendBeacon` 尽力落一份本地缓冲到 `localStorage`（键 `scr.draft.buffer.{pageId}`），下次进入编辑器时提示"发现本地未保存内容，是否恢复"。

### 5.2 页面树组件（PageTree）

结构复用 `cdk-tree`，但交互规格由本规格定义。

**Props / Inputs**

| 输入 | 类型 | 说明 |
| --- | --- | --- |
| `spaceKey` | string | 当前空间 |
| `mode` | `'tree' / 'recent' / 'favorites'` | 视图模式（FR-07 R6） |
| `showArchived` | boolean | 是否包含归档（S） |
| `canEdit` | boolean | 是否显示新建/拖拽/右键编辑项 |

**Outputs / Events**

| 输出 | 说明 |
| --- | --- |
| `pageSelected` | 节点点击，携带 `pageId` |
| `moveRequested` | 拖拽完成，携带 `{ nodeId, newParentId, newIndex }` |
| `createChildRequested` | 右键"新建子页" |

**节点视觉规格**

| 元素 | 规格 |
| --- | --- |
| 行高 | 32px；选中行背景 `brand-50`，左侧 2px `brand-600` 竖条 |
| 缩进 | 每级 20px，第 1 级 8px 起始 |
| 展开箭头 | 16px，仅对有子节点的节点显示；旋转 90° 表示展开（过渡 120ms） |
| 页面图标 | 16px，`n-400`；含子页用"文档树"图标，普通页用"文档"图标，草稿用"草稿"图标 |
| 标题 | `--scr-text-sm`，单行省略，悬停显示完整标题与路径 tooltip |
| 悬停操作 | `⋯` 按钮 24×24，出现在行尾；点击弹出菜单（新建子页、重命名、移动、复制、查看历史、删除） |
| 徽标位 | 标题后允许一个徽标（如「草稿」「已归档」），宽度不超过 48px |

**加载与性能**

- 首屏只加载前 3 层（AC-07-5），单次请求返回节点数上限 100；超出时该节点标记 `hasMoreChildren`，展开时再请求。
- 500 节点量级下滚动必须流畅：节点行不做阴影/滤镜，避免触发重绘。
- 展开态缓存见 3.3。

**错误与冲突**

- 拖拽提交返回 409（结构已被并发修改）：关闭拖拽态 → 刷新该父节点子列表 → Toast「页面结构已更新，请重试」（AC-07-4）。
- 拖拽形成环：**前端在拖拽过程中即可判定**（目标节点是否在当前拖拽节点的子树内），非法时不给放置指示线，`drop` 不触发。若因懒加载导致子树未知，则放行提交并由后端 4xx 拒绝，提示「不能移动到自己的子页面下」（AC-07-3）。

### 5.3 评论组件（Comment）

#### 5.3.1 三类评论的容器关系

| 类型 | 锚定对象 | 展示位置 | 数据 |
| --- | --- | --- | --- |
| 页面级评论 | 页面 | 正文下方评论区（`PageCommentSection`） | `threadId` + 回复列表 |
| 行内评论 | 文本范围或块 | 右侧浮层（`InlineCommentLayer`）+ 正文内锚点高亮 | `anchor: { blockId, quote, from, to }` |
| 评论回复 | 所属线程 | 线程内部两级扁平（**不做无限嵌套**） | `parentThreadId` |

PRD FR-14 R1 明确"两级扁平讨论，不做无限嵌套"。生成代码时若写出 `reply.reply.reply` 的递归渲染即为违规——回复只能挂在顶层线程下，回复不能再有回复（对回复的回复并入同一线程，作为同级项追加）。

#### 5.3.2 行内评论浮层规格

```
正文区（760px）            │ 右侧浮层（320px，粘顶，独立滚动）
──────────────────────────┼──────────────────────────────
段落文本，被评论部分        │ ┌ 线程卡片 ─────────────────┐
下方带 2px brand-300 下划线 │ │ 头像 名称 时间             │
                          │ │ 正文（含 @提及高亮）        │
                          │ │ [回复输入框]  [标记已解决]  │
                          │ └───────────────────────────┘
                          │ ┌ 下一条线程 ────────────────┐
```

| 规则 | 规格 |
| --- | --- |
| 锚点高亮 | 被评论文本加 `background: brand-100` + 底部 2px `brand-300` 虚线；悬停加深为 `brand-200` |
| 点击锚点 | 滚动到对应线程卡片并加 1 次 200ms 高亮闪（respect `prefers-reduced-motion`） |
| 新建评论 | 选中文本 → 出现浮动工具条（仅"评论"一个按钮）→ 点击后浮层追加一个空白线程卡片并聚焦输入框 |
| 多线程同锚点 | 同一文本范围允许多线程（不同人的评论），浮层按创建时间正序排列，单卡片默认折叠只显示首条 |
| 失效锚点 | 引文在原内容中找不到时，锚点高亮消失，线程卡片加「锚点已失效」徽标；线程移入页面级评论区（AC-14-5） |
| 浮层宽度不足 | 断点 <1440px 时浮层改为右侧抽屉（宽 360px，覆盖内容区），点击遮罩关闭 |
| 空态 | 页面无任何行内评论时，浮层不出现（不占 320px 空白）；用正文右侧的评论数徽标提示数量 |

#### 5.3.3 评论卡片与输入规格

| 元素 | 规格 |
| --- | --- |
| 头像 | 24px 圆形；无头像时用姓名首字 + `brand-100` 底 |
| 名称 | `--scr-text-sm` 500 字重；已离组织者显示「已离职成员」+ 灰色，且**不可 @**（AC-14 相关） |
| 时间 | 相对时间（`刚刚` / `3 分钟前` / `昨天 14:20` / `2026-11-28`），`title` 属性给绝对时间 |
| 正文 | `--scr-text-base`，行高 22px；`@提及` 渲染为 `brand-600` 文字 + `brand-50` 底，可点击进个人资料 |
| 状态 | 未解决无徽标；已解决显示 `success-bg` 底「已解决 · {解决人} {时间}」，整卡默认折叠 |
| 操作 | 回复、标记已解决/重新打开、`⋯`（复制链接、删除） |
| 删除权限 | 仅评论作者本人、页面 Manage 者、组织 Admin 可见删除项；其他人**不显示该入口**而不是点击后报错（AC-14-7） |
| 输入框 | 多行自适应（最小 2 行，最大 8 行后内部滚动）；工具栏只有 加粗/斜体/链接/@提及/图片 |
| 提交状态 | 提交中按钮 spinner 且禁用；失败**明确显示「未发送」+ 重试按钮**，正文保留（AC-14-8） |
| 空评论 | 提交空内容或仅空白时按钮禁用，不请求 |

#### 5.3.4 @提及组件（MentionPicker）

- 触发：输入 `@` 立即弹出；继续输入过滤。
- 候选范围：**仅当前组织成员与组**（AC-14-3）。候选查询必须带组织上下文（由会话解析），前端不得传其他组织标识。
- 列表结构：分两段「成员」「组」，成员段在前；每项显示头像 + 名称 + 部门/邮箱辅助信息（帮助区分同名）。
- 组提及：选择组后插入组名标签，通知展开给组成员（PRD FR-04 R2）。
- 键盘：`↑↓` 选择、`Enter/Tab` 确认、`Esc` 关闭；确认后插入不可分割的提及节点（删除需整段删除）。
- 无结果：显示「本组织内没有匹配成员」+ 「不能提及其他组织的成员」说明。
- **禁止**跨组织提及、禁止通过邮箱模糊搜索泄露其他组织成员。

### 5.4 权限选择器（PermissionPanel）

这是本产品最容易做错、且错法最危险的组件。规则的优先级高于视觉。

#### 5.4.1 权限模型在前端的表达

```ts
type PermissionAction = 'view' | 'edit' | 'comment' | 'manage';
type GrantSubject =
  | { kind: 'user'; userId: string; displayName: string }
  | { kind: 'group'; groupId: string; name: string }
  | { kind: 'all-members' };

interface Grant {
  subject: GrantSubject;
  action: PermissionAction;
  source: 'space-default' | 'parent-inherited' | 'page-own';
  inheritedFrom?: { pageId: string; title: string };  // source = parent-inherited 时必填
  effective: boolean;   // 是否实际生效（可能因上层更严而失效）
  stale?: boolean;      // 授予对象已不在组织内（AC-13-9）
}
```

**`source` 是必填字段，不是可选装饰**。PRD FR-13 R5 与 AC-13-5 要求权限面板必须展示"这项权限来自何处"，缺失即不合格。

#### 5.4.2 面板结构

```
┌ 页面权限 ─────────────────────────────────────────┐
│ 说明条：本页限制继承自父页面，只能进一步收紧。        │
│ ─────────────────────────────────────────────────  │
│ 查看限制                                           │
│  ├ ● 空间默认（所有成员可查看）        [继承自空间]   │
│  ├ ● 组：设计评审组                   [本页设置] ✕   │
│  └ ＋ 添加可查看的用户或组                          │
│ ─────────────────────────────────────────────────  │
│ 编辑限制                                           │
│  ├ ● 张三                           [继承自「产品规范」] │
│  └ ＋ 添加可编辑的用户或组                          │
│ ─────────────────────────────────────────────────  │
│ 继承关系提示：父页面「产品规范」设置了更严格的限制，    │
│ 子页面无法放宽。                                    │
│                              [取消]  [保存]         │
└────────────────────────────────────────────────────┘
```

| 规则 | 规格 | 依据 |
| --- | --- | --- |
| 每条授权必须带来源标签 | 「空间默认」/「继承自「{页面标题}」」/「本页设置」，三选一，视觉上用小号描边标签 | AC-13-5 |
| 收窄不可放宽 | 若父级限制比本页更严，界面上**禁止**添加更宽的主体；输入选择器时就过滤掉不可选主体，而非保存后报错 | AC-13-3 |
| 空间级是前置条件 | 空间无 View 权时，页面级给 View 也不生效；面板顶部显示提示「该用户没有本空间的查看权，页面级授权不会生效」 | AC-13-4 |
| 自锁检查 | 保存前本地预判：变更后"我"是否仍具 Edit；若是最后一次 Manage 权的移除，阻断并提示 | AC-13-6 / AC-13-7 |
| 失效授予 | `stale: true` 的行显示「已失效」徽标 + 「清理」按钮 | AC-13-9 |
| 保存 | 提交**变更集**而非全量（`add` / `remove` 数组），避免并发覆盖 | FR-13 R7 |
| 保存后提示 | Snackbar「权限已更新，对相关成员立即生效」 | FR-13 R7 |

#### 5.4.3 空间权限面板（矩阵形态）

空间级用表格而非列表，因为它是"主体 × 动作"矩阵：

```
┌ 空间权限 ────────────────────────────────────────────────┐
│ 主体              查看  编辑  评论  管理       来源       │
│ ──────────────────────────────────────────────────────── │
│ 全部成员 (all-members)  ☑    ☐    ☑    ☐    系统组·只读  │
│ 产品组                  ☑    ☑    ☑    ☐    本空间设置   │
│ 张三                    ☑    ☑    ☑    ☐    本空间设置   │
│ org-admins             ☑    ☐    ☐    ☐    系统组·只读  │
│ ＋ 添加成员或组                                          │
└──────────────────────────────────────────────────────────┘
```

- `all-members` 与 `org-admins` 为系统组：行显示「系统组·只读」，动作勾选框**禁用且不可改**（AC-04-4）。
- 关闭 `all-members` 的 View 即"私密空间"（FR-13 R2），关闭时弹确认：「关闭后除显式授权成员外，所有人都无法查看本空间」。
- 每行变化立即进入待保存集，底部出现粘底的「保存变更（N）」条。

### 5.5 用户/组选择器（UserGroupPicker）

许可权限面板、邀请成员、@提及、指派负责人复用同一选择器组件，通过 `mode` 区分。

| 输入 | 说明 |
| --- | --- |
| `mode` | `'member'`（仅成员）/ `'group'`（仅组）/ `'both'` |
| `excludeIds` | 已选中的 ID，避免重复 |
| `maxSelected` | 单选时为 1 |
| `placeholder` | 中文占位，如「输入姓名或邮箱」 |

行为规格：

- 输入 2 字符起查；**只查当前组织**。调用必须走组织上下文会话（前端不传组织参数）。
- 结果分组：`成员` / `组`，各带数量。每项显示头像、名称、辅助标识（部门或邮箱前缀）。
- 同名成员：必须在辅助标识里给出可区分信息（部门/邮箱），**不允许**只显示姓名（避免授权给错人）。
- 已离组织者：不出现在候选（AC-13-9 要求拒绝授权给已移出用户）。
- 键盘：`↑↓` 移动、`Enter` 选中、`Backspace` 删除最后一个 tag。
- 多选时已选项以胶囊标签排列在输入框内，超出两行折叠为「+N」。

### 5.6 搜索结果列表（SearchResultList）

**结果项结构**（自上而下）：

```
┌──────────────────────────────────────────────────────────┐
│ 页面标题（命中词高亮 brand-100 底 + brand-700 字）          │
│ 命中片段：…前 40 字 [命中词] 后 40 字…                    │
│ 空间名 · 作者 · 更新于 3 天前 · 面包屑「空间 / A / B」      │
│                                        [已归档]（若适用）  │
└──────────────────────────────────────────────────────────┘
```

| 规则 | 规格 | 依据 |
| --- | --- | --- |
| 高亮 | 命中词用 `<mark>` 语义标签（不是 span），底色 `brand-100`，文字 `brand-700`；一屏内最多高亮 5 处，超出省略 | AC-15-1 |
| 片段长度 | 命中位置前后各约 40 字（中文按字符计） | AC-15-1 |
| 结果计数 | 「共 N 条」中的 N **必须来自服务端 `total`**，不得用 `items.length` | AC-15-2 / AC-15-7 |
| 过滤器呈现 | 顶部为可移除的胶囊标签（空间、作者、时间、标签、类型），并显示「当前生效的过滤条件」文本行 | AC-15-3 |
| 空结果 | 三段式引导：检查拼写 → 换关键词 → 去掉过滤器；并显示「搜索范围：{组织名}，共 {N} 个空间」 | FR-15 R6 |
| 降级态 | 顶部黄条「搜索暂不可用，以下为标题模糊匹配结果（降级）」 | AC-15-5 |
| 未输入关键词 | 进入浏览态：最近更新 + 热门页面两个区块，**不返回全量结果** | AC-15-6 |
| 超时 | 中止并提示「搜索超时，请缩小范围」，不显示部分结果却标"共 N 条" | AC-15-7 |
| 分页 | 每页 20 条；「加载更多」按钮（非无限滚动，便于键盘用户到达底部） | — |
| 无关页面 | 无 View 权的页面不得出现在列表与计数中；前端**不做**任何客户端过滤来"隐藏"它们 | AC-15-2 |

### 5.7 版本对比视图（VersionDiffViewer）

#### 5.7.1 布局

**并排（split）为默认形态**，对齐 PRD FR-16 R3 的"按块级 diff 展示"。

```
┌ 版本对比 ────────────────────────────────────────────────────┐
│ [v1 · 张三 · 11-28 10:12]  ⇄  [v3 · 李四 · 12-01 16:40]  [返回历史] │
├──────────────────────────┬───────────────────────────────────┤
│ 左：v1（旧）              │ 右：v3（新）                       │
│ ──────────────────────── │ ────────────────────────────────  │
│ 段落（未修改）            │ 段落（未修改）        （同高对齐）   │
│ …（未修改 4 段）          │ …（未修改 4 段）                    │
│ 段落（修改） 红底删除线    │ 段落（修改） 绿底新增              │
│ 段落（删除） 红底          │                    （空占位）      │
│                          │ 段落（新增） 绿底                  │
│ [图片块]                 │ [图片块 · 已替换]                  │
└──────────────────────────┴───────────────────────────────────┘
```

| 规则 | 规格 | 依据 |
| --- | --- | --- |
| 块级粒度 | 以顶层块为单位对齐；块内文本变化整块标为"修改"（MVP 不做字符级 diff） | FR-16 R3 |
| 未改段折叠 | 连续未修改块折叠为一条「…（未修改 N 段）」，N 为实际段数，可点击展开 | AC-16-2 |
| 对齐 | 左右两侧的未修改块**必须同高对齐**，否则并排阅读会错行；用 CSS Grid 同一行高 | — |
| 新增 | 左侧空占位，右侧块加 `success-bg` 底 + 左侧 3px `success-600` 竖条 | — |
| 删除 | 左侧块加 `danger-bg` 底 + 删除线 + 左侧 3px `danger-600` 竖条，右侧空占位 | — |
| 修改 | 两侧都加底色（左 danger-bg、右 success-bg），并显示「已修改」小标签 | — |
| 图片变更 | 两侧都渲染缩略图，变化的加「已替换」标签；不显示二进制 diff | — |
| 响应式 | <1200px 时切换为"上下堆叠"（旧在上，新增删在下），并提供"只看变更"开关 | — |
| 回滚入口 | 顶部按钮「回滚到此版本」，仅在有 Edit 权时显示；点击弹确认对话框要求填写回滚备注（≤200 字） | FR-16 R4 |
| 只读 | 无 Edit 权时回滚按钮不显示（而非禁用后报错） | AC-16-5 |
| 超大页面 | 对比请求超时（后端转异步）→ 显示「正在后台生成对比，完成后通知你」+ 任务入口 | AC-16-6 |
| 性能 | 只在视口内的块渲染 DOM，长文档用虚拟滚动；对比结果超过 200 块时默认全部折叠，只展开变更块 | — |

#### 5.7.2 版本列表规格

| 列 | 内容 |
| --- | --- |
| 版本号 | `v{n}`，等宽字体；当前版本加「当前」徽标 |
| 编辑者 | 头像 + 名称；已离组织者显示「已离职成员」 |
| 发布时间 | 绝对时间 `2026-12-01 16:40`，`title` 给相对时间 |
| 版本备注 | ≤200 字，可为空；空时显示「—」 |
| 字数变化 | `+128 / −36`，正数 `success-600`、负数 `danger-600`、零为 `n-500` |
| 操作 | 「查看」「与当前对比」「回滚」（按权限） |

**必须区分版本与草稿**：自动保存不产生版本（FR-16 R1），列表里**不得**出现以分钟为粒度的"自动保存版本"。若后端返回了这类记录，前端按 `isAutoSave: true` 过滤掉并不显示。

### 5.8 其他必要组件

| 组件 | 关键规格 |
| --- | --- |
| `StateView`（三态容器） | 统一承载 loading/empty/error；详见 6.1。`loading` 用骨架屏而非居中 spinner（保留布局不跳动） |
| `SpaceSwitcher` / `OrgSwitcher` | 见 3.2；`OrgSwitcher` 必须显示 `orgKey` 便于区分同名组织 |
| `AttachmentPanel` | 列表列：文件名、类型图标、大小、上传人、时间、版本、操作（下载/删除/查看引用）；上传区支持拖拽与选择，>10MB 走分片并显示进度 |
| `UploadDropzone` | 整块拖入高亮 `brand-100`；拖入不接受类型时显示"该类型不支持"并列出允许类型 |
| `TemplateGallery` | 卡片网格，分组「系统模板 / 组织模板 / 空间模板」；同名模板分组并列展示不覆盖（AC-17-5） |
| `NotificationList` | 分组标签页（全部/未读/提及我的/待我处理）；单条含"未读"圆点、目标标题、动作人、时间；点击直达目标，目标不可用则提示「内容不可用」并自动标记已读 |
| `TrashTable` | 列：标题、删除人、删除时间、剩余保留天数（数字右对齐等宽）、原路径、操作；永久删除需输入标题确认 |
| `QuotaBar` | 用量条：<90% `brand-500`、≥90% `warning-500`、100% `danger-600`；旁注"数据截至 {时间}" |
| `EmptyState` | 图形 + 标题 + 一句说明 + 主操作按钮；不同场景文案见 7.5 |
| `ConflictBanner` | 顶部粘性条，`danger-bg` 底；含对方姓名、时间、三个处理按钮 |
| `ToastService`（Snackbar 封装） | 成功 3s 自动消失；错误不自动消失需手动关闭；同时最多 3 条，超出排队 |

---

## 6. 交互与状态规范

本节定义"所有页面都必须一致"的行为。AI 生成代码时，凡本节有规定的，不要在各页面自行发明不同做法。

### 6.1 加载态、空态、错误态的统一处理：`StateView`

所有异步区域统一套一个三态容器，禁止每个页面自己写 `*ngIf="loading"` 分支。

```ts
type ViewState = 'loading' | 'empty' | 'error' | 'ready';

@Component({ selector: 'scr-state-view', standalone: true })  // OnPush 是 Angular 22 默认，无需显式声明（见 1.2）
export class StateViewComponent {
  readonly state = input.required<ViewState>();
  readonly skeleton = input<SkeletonKind>('list');   // 'list'|'table'|'detail'|'tree'|'none'
  readonly errorCode = input<string | null>(null);   // ApiErrorBody.code
  readonly traceId = input<string | null>(null);
  readonly emptyTitle = input<string>('');
  readonly emptyHint = input<string>('');
  readonly retry = output<void>();                   // 只能由用户点击触发，不自动重试
}
```

**加载态**

| 规则 | 具体要求 |
| --- | --- |
| 形态 | 骨架屏，不用居中转圈。骨架必须复刻真实布局的行高与列宽，加载完成后不发生跳动 |
| 延迟显示 | 请求 200ms 内完成则不显示骨架（避免闪烁）；超过 200ms 才淡入（`opacity` 0→1，120ms） |
| 最小展示 | 一旦显示，至少保持 300ms，避免"闪一下就没" |
| 骨架数量 | 列表 8 行、表格 6 行、详情 3 段、树 10 个节点；不要按真实条数生成（真实条数未知） |
| 进度型操作 | 发布、导入、导出、批量移动等超过 1s 的操作，按钮内置不确定进度条 + 文案改为进行时（「正在发布…」），按钮禁用但**不隐藏** |
| 骨架色 | `n-100` 底 + `n-200` 微光扫过；暗色模式用 `d-surface-2` / `d-surface-3` |

**空态**

空态必须区分"真的没有"与"被筛选掉了"，两者文案与操作不同：

| 场景 | 标题 | 说明 | 主操作 |
| --- | --- | --- | --- |
| 首次进入、无任何数据 | 「还没有页面」/「还没有空间」 | 一句话解释这个区域用来做什么 | 「新建页面」/「新建空间」 |
| 有数据但筛选后为空 | 「没有匹配的结果」 | 显示当前生效的筛选条件摘要 | 「清除筛选」 |
| 有数据但无权查看 | 「没有可查看的内容」 | 说明部分内容因权限不可见，不透露具体标题 | 「申请权限」 |
| 搜索无结果 | 「没有找到相关页面」 | 给出改写建议（缩短关键词、检查拼写） | 「清除筛选」 |
| 列表型但已全部处理完（通知、回收站） | 「暂无未读通知」/「回收站是空的」 | 陈述事实，不加劝诱 | 无（不硬塞按钮） |

空态**不得**出现"快来创建第一个页面吧！"这类促销式文案，语气见第 7 节。

**错误态**

HTTP 状态到界面的映射是硬约定，逐条照做：

| 触发 | 判定 | 界面行为 |
| --- | --- | --- |
| `401` | 会话失效 | 清空会话信号 → 跳 `/auth/login?returnUrl=<当前路径>`；**不**弹对话框（避免打断），只留一条 toast「登录状态已失效，请重新登录」 |
| `403` | 有身份但无权限 | **不登出**。区域级：该区块替换为「你没有查看此内容的权限」+「申请权限」；页面级：跳 `/forbidden` |
| `404` | 资源不存在或已删 | 列表项显示「内容不可用」占位；整页跳 `/not-found` |
| `409` | 版本或唯一性冲突 | 走 6.2 冲突流程，**不**用通用错误提示 |
| `422` / `400` | 校验失败 | 表单字段级错误挂到控件下方（`fieldErrors`）；无字段信息时用 toast |
| `429` | 限流 | toast「操作太频繁，请 {n} 秒后再试」+ 按钮临时禁用并倒计时 |
| `5xx` | 服务端错误 | 区域错误态：「加载失败」+「重试」+ 折叠的 `traceId`（小字、可复制） |
| 网络断开 | `status === 0` | 顶部常驻条「网络连接已断开，正在等待恢复」；恢复后自动重试一次并收起 |

错误态必须给用户**一个可执行的动作**（重试 / 返回 / 申请权限 / 联系管理员），只写"出错了"不合格。`message` 字段禁止直出，必须经 `code` → 中文文案映射（第 7.7 节）。

**部分失败**：批量操作（批量移动、批量删除、批量加权限）后端逐项返回结果时，前端按项汇总，用一条汇总 toast + 可展开明细，不得只报"操作失败"：

```
已完成 7 项，失败 3 项  [查看明细]
```

明细列出失败项标题与原因，失败项在列表中保持原状并标红左边框。

### 6.2 乐观更新与冲突提示

**允许乐观更新的操作**（本地先变，失败回滚）：收藏/取消收藏、星标、已读标记、页面树展开态、标签的添加与移除、评论草稿的本地保存、通知的已读/未读切换。这些操作可逆、影响面小、失败代价低。

**禁止乐观更新的操作**（必须等 200 再改界面）：发布页面、删除页面/空间、移动页面（改父级）、权限变更、版本回滚、组织/空间的新建与归档、恢复回收站内容。原因：这些操作会改变他人可见状态或不可逆，先改界面会让用户误以为已生效。

**回滚规则**：乐观更新失败时，恢复到操作前的值，用 toast 说明「{操作}未完成」并给「重试」。不要静默回滚——用户会以为成功了。

**五类冲突的处理**

| 冲突类型 | 触发 | 界面 | 用户可选动作 |
| --- | --- | --- | --- |
| 保存冲突 | 保存返回 `409`（`baseVersion` 落后） | 顶部粘性冲突条（`danger-bg`）：`{对方} 在 {时间} 保存了新版本` | 与 2.5-D 同一组三选项：① 逐块选择（打开差异视图，默认焦点） ② 以我的为准 ③ 以对方为准 |
| 唯一性冲突 | 新建/改名返回 `409`（同父级同名） | 输入框下方行内错误「同级下已有同名页面」 | 改名（默认在原名后追加「（2）」并聚焦输入框） |
| 结构冲突 | 移动页面形成环、或目标父级已删 | 拖拽松手后弹回原位 + 行内提示 | 重新选择目标位置 |
| 权限冲突 | 会话中途被收回权限 | 顶部横幅「你的权限已变更」+ 编辑器降级只读，本地改动保留可复制 | 复制内容 / 申请权限 / 离开 |
| 组织冲突 | 当前 `orgKey` 已无权访问 | 整页 `403` 落点页 | 切换到其他组织 / 返回个人主页 |

**保存冲突的具体流程**（与 2.5-D 一致，此处为前端实现细则）：

1. 收到 `409` → 立即**停止自动保存**（不清空编辑器内容）→ 顶部冲突条出现，编辑器转为可编辑但被锁定保存。
2. 「查看差异」打开 5.7 的对比视图，左侧为服务端最新版本，右侧为我的本地内容，按块展示。
3. 逐块选择「用我的 / 用对方的 / 两者都保留（我的一侧追加为下方新块）」。块列表默认全部为"未选择"，必须用户逐块点选，**禁止**默认自动合并（PRD AC-12-3）。
4. 完成后以**服务端最新 `version`** 作为新的 `baseVersion` 再保存一次。
5. 用户若直接关闭页面而未处理 → 本地内容落为「冲突副本」进入草稿列表（标题格式 `{原标题}（冲突副本 {yyyy-MM-dd HH:mm}）`），并在离开确认框中明确告知会这样处理。

**冲突条不得自动消失**，必须由用户处理或明确关闭；关闭后编辑器保持只读直到用户手动刷新，避免再次覆盖。

### 6.3 保存状态机（编辑器与所有可编辑表单共用）

状态取值固定为六个，文案与颜色固定，不许各页面自己造词：

| 状态 | 触发 | 展示文案 | 颜色 | 附件元素 |
| --- | --- | --- | --- | --- |
| `clean` | 打开且无改动 | 不显示任何内容 | — | — |
| `dirty` | 有未保存改动 | 「未保存」 | `n-600` | 无 |
| `saving` | 保存请求在途 | 「保存中…」 | `n-600` | 12px 不确定旋转指示器 |
| `saved` | 保存成功 | 「已保存 {HH:mm}」 | `success-600` | 对勾图标；8s 后降为 `n-500` 并保留时间 |
| `failed` | 重试 3 次仍失败 | 「未保存，重试 {n}/3」 | `danger-600` | 「立即重试」文字按钮 |
| `conflict` | 收到 `409` | 「有冲突待处理」 | `danger-600` | 「处理冲突」按钮（跳到冲突条） |

规则：

- 状态展示位置固定在编辑器工具栏右侧（`saved` 与 `dirty` 字号 12px），**不要**做成 toast——保存是背景行为，toast 会打扰。
- 状态变化必须同时更新 `aria-live="polite"` 的隐藏文本，供屏幕阅读器播报（见 6.6）。
- 手动保存（`Ctrl+S`）与自动保存共用同一状态机，不新增状态。

### 6.4 未保存离开提醒

三层保护，缺一层就会丢数据：

| 层 | 覆盖场景 | 实现 |
| --- | --- | --- |
| 路由守卫 | 站内跳转（点侧栏、面包屑、搜索结果） | `canDeactivateGuard: CanDeactivateFn<DirtyAware>` 读组件的 `hasUnsavedChanges()` signal。返回 `false` 前先弹确认框 |
| `beforeunload` | 关闭标签、刷新、跳外链 | 仅当 `dirty` 或 `saving` 时注册监听并 `event.preventDefault()`；`clean` 时必须移除监听，否则浏览器会对每次刷新都提示 |
| 本地缓冲 | 以上两者都被绕过（进程被杀、崩溃） | `dirty` 状态下每 10s 与页面隐藏时写 `localStorage`：键 `scr.draft.buffer.{pageId}`，值 `{ json, baseVersion, savedAt }`；下次进入检测到存在且比服务端新时提示「发现本地未保存内容（{时间}），是否恢复？」 |

离开确认框文案固定（三按钮，不提供第四个选项）：

```
标题：离开此页面？
正文：你有未保存的修改。离开后这些修改会保存为冲突副本，可在「我的草稿」中找到。
按钮：[留下继续编辑]（默认焦点，主按钮）  [保存并离开]  [放弃修改]
```

规则：

- **默认焦点必须在「留下继续编辑」**，避免回车误丢内容。
- 「保存并离开」会等待保存完成再导航；保存失败则留在原页并展示 `failed` 状态，**不**强制离开。
- 只弹**一次**：路由守卫弹窗后，由守卫调用 `markCleanAfterDecision()` 抑制 `beforeunload` 的第二次提示。

### 6.5 响应式断点（桌面优先）

最小支持宽度 **1024px 全功能**（PRD 4.5）。断点值固定为下表，用 `BreakpointObserver` 或 CSS 媒体查询，**不要**在组件里散落魔法数字，统一引用 `--scr-bp-*` 注释表：

| 名称 | 范围 | 布局形态 | 能力 |
| --- | --- | --- | --- |
| `xl` | ≥1440px | 顶栏六槽全显示；侧栏 280px 常驻；正文居中 760px；行内评论浮层常驻 | 全部功能 |
| `lg` | 1200–1439px | 侧栏 260px 可折叠（默认展开）；正文左右 32px 边距 | 全部功能；评论浮层改右侧抽屉 |
| `md` | 1024–1199px | 侧栏 240px 默认折叠；正文左右 24px；搜索框最小 200px | 全部功能（最小支持宽度） |
| `sm` | 768–1023px | 侧栏折叠为 48px 图标态，点击临时浮出；单栏 | **只读** + 顶部提示「当前宽度不支持编辑，请在 1024px 以上使用」；评论可读可写 |
| `xs` | <768px | 全屏抽屉导航；单栏 | 只读；编辑入口禁用并说明原因 |

补充规则：

- 编辑器在 `<1024px` 一律只读，**不降级为简化工具栏**——半残的编辑体验比明确禁用更糟。
- 表格在 `<1200px` 允许横向滚动，不折行成卡片（页内表格是内容，改变其形态会失真）。
- 侧栏折叠状态持久化到 `localStorage`（键 `scr.ui.sidebar.collapsed`），按 `orgKey` 维度记忆。
- 断点切换时**不重置**用户已展开的页面树节点，只改变侧栏的可见形态。
- 打印与导出视图固定按 ≥1440px 的三栏→单栏渲染（正文全宽、隐藏侧栏与顶栏），与屏幕宽度无关。

### 6.6 可访问性基线

目标：WCAG 2.1 AA。以下为必须落地的项，验收时可逐条检查。

**键盘导航**

| 区域 | 顺序与按键 |
| --- | --- |
| 全局 | `Tab` 顺序遵循视觉顺序：顶栏 → 侧栏 → 内容区 → 浮动操作。提供 `Alt+1` 跳顶栏、`Alt+2` 跳侧栏、`Alt+3` 跳内容区三个跳转入口（`<a href="#...">` 式 skip link 亦可） |
| 页面树 | `↑/↓` 移动、`→` 展开、`←` 折叠、`Enter` 打开、`Space` 切换展开、`F2` 重命名、`Delete` 删除（需二次确认） |
| 编辑器 | `Ctrl/⌘+B/I/U` 加粗斜体下划线、`Ctrl/⌘+K` 插入链接、`Ctrl/⌘+S` 保存、`Ctrl/⌘+Z / Shift+Z` 撤销重做、`/` 唤起块插入菜单、`@` 唤起提及 |
| 对话框 | 打开时焦点移入第一个可交互元素（危险操作对话框移入「取消」）；`Esc` 关闭；关闭后焦点**必须**回到触发它的元素 |
| 菜单/下拉 | `↑/↓` 移动、`Enter` 选择、`Esc` 关闭、首字母快速定位 |

**焦点管理**

- 焦点环统一 `outline: 2px solid var(--scr-brand-500)` + `outline-offset: 2px`，**禁止** `outline: none`（除非同时提供等效的可见替代，且需评审）。
- 模态（对话框、抽屉、冲突浮层）必须焦点陷阱：`cdk-trap-focus` 或 `FocusTrap`，`Tab` 在内部循环，背景内容 `aria-hidden="true"`。
- 拖拽（页面树排序、附件上传）必须提供键盘替代路径：上下文菜单里的「上移/下移/移动到…」，不允许只有鼠标能完成的操作。
- 编辑器内的行内评论浮层打开时，焦点移入浮层且**不**打断编辑器选区（用 `bookmark` 记住选区）。

**ARIA 与语义**

| 组件 | 必须项 |
| --- | --- |
| 页面树 | `role="tree"` + 节点 `role="treeitem"` + `aria-expanded` / `aria-level` / `aria-selected`；当前页 `aria-current="page"` |
| 编辑器 | 容器 `role="textbox"` + `aria-multiline="true"` + `aria-label="页面正文"`；只读时 `aria-readonly="true"` |
| 工具栏 | `role="toolbar"` + `aria-label="格式工具栏"`；切换类按钮用 `aria-pressed` |
| 评论 | 线程 `role="article"` + `aria-label="{作者} 的评论"`；新评论到达时对列表容器 `aria-live="polite"` |
| 保存状态 | 隐藏的 `aria-live="polite"` 文本，内容与 6.3 文案一致 |
| Toast | `role="status"`（成功/信息）/ `role="alert"`（错误），不抢焦点 |
| 图标按钮 | 必须有 `aria-label`（中文，见 7.6）；仅装饰的图标 `aria-hidden="true"` |
| 表单 | 每个控件有 `<label>` 或 `aria-label`；错误用 `aria-invalid="true"` + `aria-describedby` 指向错误文本 |

**对比度**：正文 ≥4.5:1，大字（≥18.66px 粗体或 ≥24px）≥3:1，图标与边框等非文本 ≥3:1。第 4.4 节的 24 组实测即为基线，新增颜色必须补测。

**颜色不是唯一信号**：状态（草稿/发布/冲突/未读）必须同时有文字或图形，不能只用颜色区分。图表同理，需有图例与直接标注。

**动效**：`prefers-reduced-motion: reduce` 时所有位移/缩放过渡 0ms，仅保留透明度变化（4.9 已规定）。

**其它**

- 根节点 `lang="zh-CN"`；英文术语用 `<span lang="en">` 包裹，利于读音正确。
- 图片附件替代文本：上传时要求填写，可跳过但需显式"跳过"；装饰图 `alt=""`。
- 页面标题随路由变化（`Title` 策略），格式 `{页面名} · {空间名} · Scrinalis`，错误页 `{错误类型} · Scrinalis`。
- 触控/指针目标最小 32×32px（桌面），对话框内主要按钮高度 36px。

---

## 7. 文案风格

### 7.1 语言基线

- 界面语言为**中文（简体）**；技术名词保留英文原形（如 API、Token、Markdown、URL、Diff），不做硬译（PRD Q8 的假设）。
- 中文与英文、数字之间加半角空格：`已保存 6 次`、`共 128 个页面`、`使用 Markdown 编辑`。
- 标点用中文全角（，。：；「」），代码与路径用英文半角。
- 一个界面里同一概念的译法必须唯一，术语表见 7.2，**不要**同义替换。

### 7.2 术语表（固定译法，不得同义改写）

| 概念 | 固定用词 | 禁止用 |
| --- | --- | --- |
| Organization | 组织 | 团队、企业、租户、公司 |
| Space | 空间 | 库、项目、目录、文件夹 |
| Page | 页面 | 文档、文章、笔记、帖子 |
| Block | 块（技术语境）/ 段落（用户语境） | 模块、组件 |
| Comment | 评论 | 留言、注解 |
| Inline comment | 行内评论 | 批注、划词评论 |
| Version | 版本 | 修订、快照、历史版本（除"版本历史"这一功能名） |
| Draft | 草稿 | 暂存、未发布 |
| Template | 模板 | 范本 |
| Label | 标签 | 标记、分类 |
| Attachment | 附件 | 文件（附件区内可用"文件"指单个文件） |
| Permission | 权限 | 授权、访问权 |
| Trash | 回收站 | 垃圾箱、垃圾桶 |
| Mention | 提及 | @ 我、艾特 |
| Share | 分享 | 共享、分发 |

### 7.3 称谓与语气

| 项 | 约定 |
| --- | --- |
| 对用户 | 用「你」，**不用**「您」——全站统一，不要在同一产品里混用 |
| 对系统自身 | 用「Scrinalis」或省略主语，**不用**「我们」「本系统」「平台」 |
| 语气 | 直接、务实、陈述为主。先说要发生什么，再说后果 |
| 句式 | 按钮与操作用动词开头：「新建页面」「移入回收站」「保存更改」；状态用名词短语：「已发布」「有冲突待处理」 |
| 人称 | 涉及他人时用姓名或「某某成员」，不用「他/她」；涉及自己时用「你」 |
| 感叹号 | **禁用**。整份界面文案不出现「！」 |
| 表情符号 | **禁用**（除非用户内容自带） |
| 拟人化 | **禁用**（"我帮你…""让我来…"） |
| 模糊量词 | 禁用「若干」「一些」「部分」作主语；能给出数字就给数字，给不出就说明原因 |

**语气对照（左为正确写法，右为禁止写法）**

| 场景 | ✅ 正确 | ❌ 禁止 |
| --- | --- | --- |
| 操作成功 | 「已保存」/「已移入回收站」 | 「操作成功！」「太棒了，保存成功！」 |
| 操作失败 | 「保存失败，请重试」 | 「哎呀，出错了~」 |
| 权限不足 | 「你没有编辑此页面的权限」 | 「抱歉，您无权访问」 |
| 删除确认 | 「删除后 30 天内可从回收站恢复」 | 「确定要删除吗？」（无后果说明） |
| 空态 | 「还没有页面」+「新建页面」 | 「空空如也，快来创建第一个页面吧！」 |
| 引导 | 「选择组织后即可开始」 | 「让我们开始一段美妙的旅程吧」 |

### 7.4 注册页的"暂不选择"文案（必须逐字使用）

这是 PRD 唯一要求"显式写出后果"的交互，文案固定，不得改写：

```
选项标题：暂不选择
选项说明：将加入默认组织 Scrinalis_everyone，之后可在顶栏的组织切换器中创建或加入其他组织。
```

该项旁必须有次级说明，不得藏进 tooltip：

```
注意：Scrinalis_everyone 是公共组织，其中的页面对其他成员可见。如需存放内部内容，请创建自己的组织。
```

三个选项的标题与顺序固定为：`加入我的邀请中的组织` → `创建新组织` → `暂不选择`。**禁止**新增"稍后设置"等第四项（会产生无组织用户，PRD R1 禁止）。

### 7.5 空态与提示文案清单

| 场景 | 标题 | 说明 |
| --- | --- | --- |
| 空间列表为空 | 还没有空间 | 空间用来存放同一主题的页面。创建一个空间开始整理内容。 |
| 空间内无页面 | 这个空间还没有页面 | 新建第一个页面，或从模板开始。 |
| 搜索结果为空 | 没有找到相关页面 | 试试缩短关键词，或换一个说法。已搜索 {N} 个空间。 |
| 回收站为空 | 回收站是空的 | 删除的页面会在这里保留 30 天。 |
| 通知为空 | 暂无通知 | 有人提及你、评论你的页面或与你分享时，会在这里显示。 |
| 收藏为空 | 还没有收藏 | 在页面右上角点击收藏，方便之后快速找到。 |
| 草稿为空 | 没有草稿 | 编辑中的页面会自动保存为草稿。 |
| 附件为空 | 还没有附件 | 上传的文件会显示在这里。 |
| 无权限查看 | 没有可查看的内容 | 这部分内容需要额外的权限。你可以向空间管理员申请。 |
| 版本历史为空 | 还没有历史版本 | 发布页面后会产生第一个版本。 |

### 7.6 按钮与 aria-label 命名

- 图标按钮的 `aria-label` 与可见 tooltip 文案**必须一致**，避免屏幕阅读器与视觉用户听到不同说法。
- 格式：`{动作} {对象}`，如「收藏此页面」「复制链接」「展开子页面」「关闭通知面板」。
- 同一图标在不同上下文可以有不同 label（`×` 在对话框里是「关闭对话框」，在标签上是「移除标签 {名称}」），但同类场景保持一致。
- 批量操作按钮必须带数量：「删除所选（3）」；数量为 0 时禁用而不是隐藏。

### 7.7 禁止出现的文案形态

| 禁止 | 原因 | 正确做法 |
| --- | --- | --- |
| 直接把 `ApiErrorBody.message` 渲染给用户 | 多为英文、含内部实现信息（PRD NFR-S8） | 用 `code` 查中文文案表，未命中走兜底「操作未完成，请稍后重试」+ `traceId` |
| 直接展示 HTTP 状态码或异常堆栈 | 用户无法行动 | 转成「加载失败，请重试」等可行动文案，`traceId` 只放折叠区 |
| 「操作成功！」「保存成功！」 | 感叹号 + 冗余 | 「已保存」「已发布」 |
| 「请稍候…」单独出现且无法预估时长 | 用户不知道在等什么 | 「正在发布页面，约 3 秒」或说明具体动作 |
| 「系统错误」「未知错误」 | 不可行动 | 说明哪一步失败 + 给重试或返回入口 |
| 全大写英文（`SAVE`、`ERROR`） | 中文产品语境不符 | 中文动词或句子大小写 |
| 中文里混用半角标点（"保存,成功"） | 排版不一致 | 全角标点 |
| 兜底文案出现在**表单校验**场景 | 校验必须指明字段 | 「页面标题不能为空」「同级下已有同名页面」 |

**文案集中管理**：所有界面文案放在 `src/assets/i18n/zh-CN.json`，按功能域分组（如 `page.editor.save.saved`），组件里通过 `t()` 取用，**禁止**在模板里散落中文字面量。这样后续接多语言或统一改文案时不需要逐组件搜。中文文案表本身就是唯一事实源，`aria-label`、tooltip、空态、toast 全部从同一份表取。

---

## 8. AI 编码注意事项

本节是给生成代码的 AI 的**硬约束清单**。与本文其它章节冲突时，本节优先级最高（见第 0 节）。每条都是可判定的：做不到就说明做不到，不要改成"近似做法"。

### 8.1 必须做（MUST）

**架构与边界**

1. 严格按 2.3 的 50 条路由逐条实现，路径、参数名、页面名一字不改。需要新增路由时先说明理由，不要静默加。
2. 业务代码只放在 `features/<域>/`，跨域依赖走 `core/*` 服务或 `shared/models`。`core` 不许 import `features`。
3. 所有异步数据用 `signal` + `resource` / `httpResource` 建模，首屏数据不许写 `ngOnInit` + 手动 `subscribe`。
4. 所有 HTTP 请求经 `core/api/api.client.ts` 统一出口，组件里**不许**直接注入 `HttpClient` 发业务请求。
5. 组件间输入输出用 `input()` / `output()` / `model()`，不用 `@Input()` / `@Output()` 装饰器 + `EventEmitter` 的旧写法。
6. 路由参数、query 参数用 `withComponentInputBinding()` 绑定到 `input()`，不许 `route.snapshot.paramMap.get()`。
7. 每个组件的 `standalone: true`（Angular 22 默认即是，但显式声明便于阅读），依赖写在 `imports` 数组里，不建 `NgModule`。
8. 所有异步区域套 `StateViewComponent`（6.1），不要自己写 `*ngIf="loading"` 三分支。
9. 所有可编辑页面使用 6.3 的六态保存状态机，文案与颜色照表取，不自造状态。
10. 编辑器路由挂 `canDeactivateGuard` + `beforeunload` + 本地缓冲（6.4），三层都要，缺一层算未完成。
11. 所有颜色、字号、间距、圆角、阴影只用第 4 节的 `--scr-*` 变量，组件 SCSS 里**不出现 HEX 字面量**。
12. 所有界面文案从 `assets/i18n/zh-CN.json` 取（7.7），模板里不写中文字面量。
13. 图标按钮全部带 `aria-label`，且与 tooltip 一致（7.6）；模态实现焦点陷阱（6.6）。
14. 请求体**不携带** `orgKey` / `orgId`；组织上下文由后端从会话解析（1.1、2.4）。
15. 写操作（新建页面、发评论、上传附件）带 `Idempotency-Key`（1.7），同一次用户操作的重试复用同一个 key。
16. 保存请求带 `baseVersion`，收到 `409` 停止自动保存并走 6.2 流程，不改写为通用错误提示。
17. 类型定义集中在 `shared/models/`，字段名与 1.7 的约定一致（camelCase、ID 为 `string`）。
18. 每个 feature 目录附一个 `README.md`，两行说明该域负责什么、对应哪几条路由。

**代码质量**

19. 组件文件名 `*.component.ts`，服务 `*.service.ts`，守卫 `*.guard.ts`，管道 `*.pipe.ts`，指令 `*.directive.ts`，纯函数 `*.ts`。
20. 组件选择器统一 `scr-` 前缀，文件名与选择器对应（`page-tree.component.ts` → `scr-page-tree`）。
21. 所有 `subscribe`（只允许出现在 `core` 层）必须配 `takeUntilDestroyed()`；组件层不允许裸 `subscribe`。
22. 定时器（自动保存、防抖）用 `setTimeout`/`debounceTime` 并在销毁时清理；`Editor` 必须在 `ngOnDestroy` 里 `destroy()`。
23. 提交前跑 `ng build` 与 `ng lint`，把报错清零再交付；报错未清不得声称完成。

### 8.2 禁止做（MUST NOT）

**越界与伪造**

| 编号 | 禁止项 | 为什么 |
| --- | --- | --- |
| N1 | 在前端实现任何后端逻辑：权限判定、组织归属校验、唯一性校验、级联删除计算、搜索结果过滤与计数 | 这些是服务端职责；前端做了会与后端判定不一致，且可被绕过（PRD 2.5、NFR-S 系列） |
| N2 | 伪造接口未声明的字段、状态、错误码，或"先写个 mock 接口凑页面" | 生成的代码接不上真实后端；页面看起来能用，联调时全废 |
| N3 | 用 `items.length` 当总数、或本地过滤后自行统计结果数 | 搜索结果必须用服务端 `total`（AC-15-2、AC-15-7，1.7） |
| N4 | 在请求体或 query 里塞 `orgKey`、`orgId`、`tenantId` 让后端"按这个查" | 组织由会话决定，前端传值等于给了越权入口（PRD 2.5 第 1 条） |
| N5 | 把 `ApiErrorBody.message` 直接渲染给用户，或展示原始状态码/堆栈 | 英文内部信息外泄（NFR-S8），用户也无法行动（7.7） |
| N6 | 为"让页面先跑起来"编造示例数据写进模板（假页面、假用户名、假统计数） | 交付物会带着假数据上线；需要占位时用 `{{ placeholder }}` + `TODO(contract)` 显式标注 |
| N7 | 在 409 时自动重试覆盖、或自动合并冲突块 | PRD AC-12-3 明确要求逐块人工确认（6.2） |
| N8 | 用 `localStorage` / `sessionStorage` 存令牌或任何凭证 | 令牌是 HttpOnly Cookie（NFR-S2，1.7） |

**技术选型**

| 编号 | 禁止项 | 为什么 |
| --- | --- | --- |
| N9 | 引入 NgRx / Akita / 任何额外状态库 | 本规格定的是 signals（1.5），多一套就是两套状态源 |
| N10 | 引入 `@tiptap-pro/*` 付费扩展包 | 商业授权，且多数能力本规格不需要 |
| N11 | 引入社区 Angular 绑定（`ngx-tiptap` 等）或 `ngx-editor` | 前者无 first-party 维护、API 会漂移；后者已在 5.1 评估后否决 |
| N12 | 引入 TipTap Collab / Yjs / 任何 CRDT 协作库 | PRD FR-34 明确本期不做实时协作（5.1.1） |
| N13 | 用 Angular Material 组件的地方再自研一套等价组件（如自写下拉代替 `MatSelect`） | 双套组件会导致交互与无障碍不一致（1.4） |
| N14 | 使用 `@boundary`（模板错误边界） | 核实日仍为开发者预览（1.2） |
| N15 | 使用 `any` 绕过类型，或 `// @ts-ignore` 压错误 | 类型是接口契约的护栏；压掉后字段错位不会被发现 |
| N16 | 把页面级状态塞进 `AppComponent` 或全局单例 | 组织切换后串数据（AC-21-4），必须走 `OrgContextService` 的 `orgEpoch` 失效机制 |

**交互与实现细节**

| 编号 | 禁止项 | 为什么 |
| --- | --- | --- |
| N17 | 组件 SCSS 里写死 HEX / px 魔法数（`#30527F`、`margin: 13px`） | 破坏 token 体系与暗色模式（4.8） |
| N18 | 用 `signal` 镜像编辑器内部状态（选区、撤销栈、脏标记） | 双向同步必然抖动；只同步"文档 JSON + 是否有未保存变更"（5.1.3） |
| N19 | 每次 `docJson` 变化就重建 `Editor` 实例 | 会丢光标与撤销栈；用 `setEditable` / `setContent` 而非重建（5.1.2） |
| N20 | 让 `blockId` 每次渲染重新生成，或用数组下标当 key | 评论锚点与块级 diff 会全部错位（5.1.4） |
| N21 | 字符级 diff | 中文与块结构下噪声极大且无意义；必须按块 diff（5.7） |
| N22 | 评论无限层级嵌套 | 规格是两级扁平（评论 + 回复），超过即折叠成"查看更多回复"（5.3） |
| N23 | 允许从侧栏把一个空间的页面拖到另一个空间 | 跨空间移动是独立流程（需权限与确认），拖拽只做同空间同父级排序（5.2） |
| N24 | 用 `outline: none` 去掉焦点环而不给等效可见替代 | 键盘用户失去位置感，违反 6.6 |
| N25 | 用颜色作为唯一状态信号（只变红不写字） | 色觉障碍用户无法分辨（6.6） |
| N26 | 把"删除"「归档」「移入回收站」混为一谈，或删除时不给影响清单就直接确认 | 三者语义不同；级联删除必须展示影响清单（2.5-C、AC-08-4） |
| N27 | 在 `<1024px` 下把编辑器降级为简化工具栏但仍允许编辑 | 规格是 `<1024px` 一律只读（6.5、PRD 4.5） |
| N28 | 在守卫里发业务请求（查页面详情、查权限快照） | 会阻塞导航并放大首屏延迟（2.4）；权限交由页面 `resource` 的 403 处理 |
| N29 | 自造路由（如 `/pages/:id` 脱离 `/o/:orgKey` 前缀） | 组织隔离靠 URL 前缀，脱离即失去守卫链（2.2、2.4） |
| N30 | 在模板里内联复杂表达式（超过 3 个方法调用 / 三元嵌套） | 变更检测开销与可读性双降；抽到 `computed` |

### 8.3 组件与文件命名规范

| 类型 | 规则 | 示例 |
| --- | --- | --- |
| 组件类 | `{域}{名词}Component`，选择器 `scr-{名词}` | `PageTreeComponent` / `scr-page-tree` |
| 服务 | `{域}{职责}Service`，`providedIn: 'root'` 仅用于真正全局的服务 | `OrgContextService`、`EditorSaveController` |
| 守卫 | `{语义}Guard`，函数名 `{语义}Guard: CanActivateFn` | `orgGuard`、`canDeactivateGuard` |
| 管道 | `{用途}Pipe` | `RelativeTimePipe`、`FileSizePipe` |
| 指令 | `{行为}Directive` | `AutofocusDirective`、`ClickOutsideDirective` |
| 模型 | 接口名不加 `I` 前缀，与后端 DTO 对齐 | `PageSummary`、`PagedResult<T>`、`Grant` |
| 常量 | 全大写 + 下划线，集中在 `*.constants.ts` | `MAX_ATTACHMENT_SIZE_BYTES` |
| 事件/输出 | 过去式或名词，不加 `on` | `saved`、`selectionChange`（不写 `onSaved`） |
| 布尔量 | 以 `is` / `has` / `can` 开头 | `isDirty`、`hasUnsavedChanges` |

**目录内文件顺序**：`*.component.ts`、`*.component.html`、`*.component.scss`、`*.service.ts`、`*.model.ts`、`README.md`。一个组件超过 300 行模板或 250 行逻辑，拆子组件，不要靠"能跑"蒙过去。

### 8.4 文件组织规范

1. 一个 feature 一个目录，目录名用单数小写（`page/`、`comment/`），与 1.3 的树一致。
2. feature 内部再按页面/组件分层：`pages/`（路由落点）、`components/`（可复用块）、`services/`、`models/`。
3. 禁止 `features/page/components/xxx` 被 `features/space/` 直接 import——需要共享就提到 `shared/` 或经 `core` 服务。
4. `shared/models/` 只放类型，不放逻辑；`shared/pipes/` 只放纯展示管道。
5. 样式文件：`styles/themes/light.scss` 与 `dark.scss` 只放变量覆盖，不写选择器；组件样式一律 `:host` 作用域内。
6. 每个 feature 的 `README.md` 写明：负责的路由、依赖的 `core` 服务、已知的 `TODO(contract)` 项。

### 8.5 契约未知时的处理（不许猜）

当 02 号文档（后端与架构）尚未落定的接口，按下面三步处理，**不许**自行发明字段：

1. 在 `shared/models/` 定义类型时，只写已在本文档出现的字段；其余字段留注释 `// TODO(contract): 待 02 号文档确认`。
2. 在服务层放一个 `// 假设：` 注释，写明本处依赖的假设（如"假设分页从 1 开始"），并指向 1.7。
3. 涉及真实请求的调用，用 `throw new NotImplementedContractError('page.move')` 占位，**不要**写假 URL 假响应。这样 `ng build` 通过，联调时错误位置明确。

### 8.6 交付前自检清单

AI 在宣布完成前逐条对照，任一条不满足就说明未完成：

- [ ] 路由条数与 2.3 一致（50 条），每条有落点组件
- [ ] 登录、注册（含三分支与"暂不选择"文案）、组织切换、建页、编辑发布、评论、搜索、版本对比、权限、回收站、用户组管理、个人设置等 ≥16 个核心页面可走通
- [ ] 组件 SCSS 中无 HEX、无 px 魔法数（`grep -E '#[0-9A-Fa-f]{3,6}|px'` 只剩 token 定义文件命中）
- [ ] 模板中无中文字面量（全部走 i18n 表）
- [ ] 无 `any`、无 `@ts-ignore`、无裸 `subscribe`
- [ ] 保存流程有 `baseVersion`、`Idempotency-Key`、409 处理、离开确认、本地缓冲
- [ ] 1024px 下核心链路可用；<1024px 编辑器只读
- [ ] 键盘可达：Tab 能到所有操作，对话框有焦点陷阱与焦点回归
- [ ] `ng build` 与 `ng lint` 零报错
- [ ] 所有 `TODO(contract)` 已在 `README.md` 汇总列出

---

## 附录 A. 与其它文档的衔接

| 文档 | 承担内容 | 本文不涉及 |
| --- | --- | --- |
| 01 号（PRD） | 功能需求、验收标准、权限矩阵、非功能指标 | 视觉与交互实现方式 |
| 02 号（后端与整体架构） | 服务端实现、数据模型、API 契约、部署 | 本文的接口约定为**前端侧假设**，与 02 号冲突时以 02 号为准，改 `core/api` 适配层 |
| 03 号（本文） | 前端架构、路由、布局、设计 token、组件规格、交互与文案、AI 编码约束 | 后端逻辑、数据库、部署 |

**变更影响提示**：改动第 4 节的任何色值 → 必须重跑 4.4 的 24 组对比度检查；改动 2.3 路由 → 必须同步 2.4 守卫链与 8.6 自检；改动 5.1 编辑器选型 → 需重写 5.1.2 挂载骨架与 8.2 的 N11/N12。
