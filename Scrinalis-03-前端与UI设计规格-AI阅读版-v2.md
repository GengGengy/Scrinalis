# Scrinalis 前端与 UI 设计规格（AI 可读版）

| 项目 | 内容 |
| --- | --- |
| 产品名称 | Scrinalis |
| 文档编号 | 03 |
| 版本 | **v2.3**（2026-12-02） |
| 文档类型 | 面向 AI 的前端与 UI 设计规格（供代码生成） |
| 技术栈 | Angular 22（TypeScript）+ Angular Material + TipTap 3.x + 自研业务组件 |
| 上游依据 | 《Scrinalis 功能产品设计需求文档（PRD）》v0.9（2026-12-02） |
| 本文范围 | 前端页面结构、组件、交互、视觉规范、编码约束 |
| 明确不含 | 后端实现、数据库设计、接口服务端逻辑、部署运维（由 02 号架构文档承担） |
| 目标读者 | 辅助前端开发的 AI、前端研发、测试 |
| 本版变更（v2.3） | ① **预制默认组织固定为 `Scrinalis_everyone`**：注册验证成功后由服务端自动加入并直接进入其默认空间，**取消注册流程中的选组织步骤**；原 #4 改为 `/auth/welcome`「默认组织入口」（**编号 4、M 级不变**），数据源改为 `GET /me/home`（`GET /me/org-invitations` 仅用于提示条）。② **默认组织与默认空间落地**：`GET /me` 增加 `defaultOrgKey`、`GET /orgs/{orgKey}` 增加 `defaultSpaceKey`；新增「设为默认组织」（`PATCH /me`，入口在 #9 与 #45）、「设为默认空间」（`POST /orgs/{orgKey}/spaces/{spaceKey}/set-default`，入口在 #23）、「设为平台默认组织」（`POST /sys/orgs/{orgKey}/set-default`，入口在 #54，仅系统管理员）。③ **登录成功 / 根路径 `/` / `**` 三处统一经 `defaultHomeResolver` 解析**：`GET /me/home` → `/o/{orgKey}/spaces/{spaceKey}`，`spaceKey=null` 回退组织主页 `/o/{orgKey}/home`，解析失败回 `/orgs`。④ 新增错误码 `LAST_ORG_MEMBERSHIP`(409) 与 `DEFAULT_SPACE_PROTECTED`(409)，B 档 10 → **12** 条，覆盖合计 39 → **41** 条（A 20 + B 12 + C 9）。⑤ 新增组件 `DefaultOrgBadge`、`DefaultHomeRedirect`（§5.10）。路由仍 **56 条（55 页面落点 + `**`）**、M 45 / S 7 / A 4 不变（#4 仅改路径与语义）。视觉 token、既有组件视觉、交互状态机不变；v2.2 及更早变更见附录 C。 |

---

## 0. 给 AI 的阅读与使用说明

这份文档是**生成代码的输入**，不是给人看的宣传材料。请按以下方式使用。

**读到什么就生成什么。** 文中出现的路由、组件名、token 名、字段名、文案，都是约定值，生成时**逐字沿用**，不要自行改写、翻译或"优化"。文中未给出的内容（接口路径细节、数据结构细节），按第 1.7 节**已定稿的契约**实现——第 1.7 节已与 02 v2.1 逐条对齐（对齐矩阵见附录 A.1），**不得另立口径**。原标注 `TODO(api)` 的三处（2.3 的 #26、#40、#41）已在 02 v2.1 §3.8 全部定义并落入 2.3 的「API 依赖」列，**本文已无 `TODO(api)`，不再占位**；只有 §2.3 与 02 v2.1 §3.8 均未列出的端点才用 `NotImplementedContractError` 占位，不造假响应、不自造服务方法（接口清单见 §2.6）。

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

**组织角色不产生内容读权**（PRD FR-13 R6、02 v2 §3.3）：`orgRole === 'Admin'` 只影响管理类界面（成员、组、审计、组织回收站、组织设置）的可见性，**绝不**用于推导任何空间或页面的读/写权限。前端任何位置都不得出现 `if (orgRole === 'Admin') allowRead()` 这类短路；权限唯一来源是服务端下发的空间级 / 页面级授权结果。组织 Admin 访问一个未授权给他的私密空间时，必须与普通成员一样得到 403 `RESOURCE_FORBIDDEN` 与 #48 落点页；不存在 / 跨组织 / 已删除的对象则是 404 `RESOURCE_NOT_FOUND` 与 #49（02 v2.1 §5.4 ⑥）。两者响应体都不含对象标题。

**系统管理员不是组织角色**（v2.2 新增，与 01/02 同口径）：`isSystemAdmin` 是**平台级**标记，来自 `GET /me` 的 `isSystemAdmin` 字段，与 `orgRole`（`Admin` / `Member`）是两个互不推导的维度。系统管理员**没有**组织成员关系，因此不出现在成员列表、不接收组织通知、不进入 @ 提及与权限选择器的候选；他能进入任一组织的任一页面并执行全部动作，但这是平台权限，不是「在很多组织里各有一个 Admin 身份」。前端**禁止**把系统管理员建模为组织 Admin 成员关系（8.2 N37）。

**会话与请求约定不属本章，见 1.7**：双令牌如何存放、401 如何刷新与重放、分页信封形状、错误对象结构，全部在 §1.6（拦截器链）与 §1.7（请求与会话契约）中定义，且口径来自 02 v2 §4.10。本章及后续章节只引用、不重新定义。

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
| `@tiptap/starter-kit` | 3.35.1（3.x 已含 `link` / `underline` / `list-keymap` 等；**不含** `taskList` / `taskItem` / `table`） | npm registry `@tiptap/starter-kit@3.35.1` 依赖表 | `3.35.x` |
| `@tiptap/extension-task-list` + `@tiptap/extension-task-item` | 3.35.1（任务列表，**不在** StarterKit） | npm registry | `3.35.x` |
| `@tiptap/extension-table` + `@tiptap/extension-table-row` + `@tiptap/extension-table-cell` + `@tiptap/extension-table-header` | 3.35.1（表格系列，**不在** StarterKit） | npm registry | `3.35.x` |
| `uuid` | 14.0.3（提供 `v7()`，用于 `blockId` 与 `Idempotency-Key`，1.7.8、5.1.4） | npm registry `uuid` | `^14.0.3` |
| `ngx-editor` | 19.1.1（ProseMirror 封装，开箱即用） | npm registry `ngx-editor` | 不采用（见 5.1） |
| TypeScript | Angular 22 要求 TypeScript 6 | InfoQ《Angular v22 released》2026-08-10 | `~6.x` |
| Node.js | Angular 22 已不再支持 Node 20 | 同上 | ≥22 LTS |

**关于 Angular 22 的三条使用约束**（依据同上，属框架行为而非本文推测）：

- `OnPush` 已是组件默认变更检测策略，旧默认更名为 `Eager`。新组件**不要**显式写 `changeDetection: ChangeDetectionStrategy.OnPush`，写了也不报错但属冗余。
- 异步数据建模使用已稳定的 `resource` / `httpResource`，配合 `signal` 使用。禁止再用 `ngOnInit` + 手写 `subscribe` 的旧模式承载页面首屏数据。
- `@boundary`（模板错误边界）在核实日仍属**开发者预览**，禁止用于生产路径；错误边界用自研 `ErrorBoundaryService` 或路由级兜底。

**TipTap 的 Angular 集成风险，必须知晓**：TipTap 官方安装页面对 Angular 只列出 "Community efforts" 并指向社区项目 `sibiraj-s/ngx-tiptap`，**没有 first-party Angular 绑定**。因此本规格**不引入**任何社区 Angular 绑定包，而是用 `@tiptap/core` 的 `Editor` 类在自研 Angular 组件内手动挂载（见 5.1.2 代码骨架）。这样做的代价是少一层便利封装，收益是版本可控、AI 生成代码不会因社区包 API 漂移而失败。

**StarterKit 归属（v2.1 修正，避免重复安装 / 漏装）**：以 `@tiptap/starter-kit@3.35.1` 的实际依赖表为准，`link`、`underline`、`list-keymap`、基础块与 marks 已在 StarterKit 内，**不要**再单独安装 `@tiptap/extension-link` / `@tiptap/extension-underline`，也不要把这些能力写成自研扩展。**不在** StarterKit 内的必须单独安装：任务列表（`task-list` + `task-item`）与表格系列（`table` + `table-row` + `table-cell` + `table-header`）。5.1.4、5.1.4a 表格中的「tip 实现」列已按此归属修正。

### 1.3 CLI 项目结构与工程配置

项目初始化（Angular 22，standalone 组件、SCSS、无 SSR）：

```bash
ng new scrinalis-web --style=scss --routing=false --ssr=false --package-manager=pnpm
```

说明：Angular 17 以后 standalone 为默认形态，`--routing=false` 表示不由 CLI 生成 `app-routing.module`，改由 `provideRouter` 在 `app.config.ts` 中配置（本规格第 1.6 节）。若本机 CLI 对该 flag 提示已废弃，以 `ng new --help` 的实际选项为准，不要自造 flag。

依赖安装：

```bash
pnpm add @angular/cdk @angular/material @tiptap/core @tiptap/pm @tiptap/starter-kit @tiptap/extension-task-list @tiptap/extension-task-item @tiptap/extension-table @tiptap/extension-table-row @tiptap/extension-table-cell @tiptap/extension-table-header uuid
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
│     │  ├─ sys-admin.guard.ts   # 平台控制台守卫（读 GET /me 的 isSystemAdmin，2.4）
│     │  ├─ can-deactivate.guard.ts
│     │  ├─ default-home.resolver.ts            # 登录 / `/` / `**` 的默认落点解析（2.4、3.6.1）
│     │  └─ default-home-redirect.component.ts  # 页面级解析中落点（5.10.2）
│     ├─ org/                    # 组织上下文、切换器状态
│     ├─ api/                    # 统一 http 客户端、错误映射、分页工具
│     │  ├─ api.client.ts
│     │  ├─ api-error.ts
│     │  └─ pagination.ts
│     ├─ i18n/                   # i18n 服务/加载器；文案文件统一在 src/assets/i18n/zh-CN.json
│     ├─ ui/                     # 设计系统落地：token、基础组件
│     │  ├─ tokens/              # _colors.scss / _type.scss / _space.scss
│     │  ├─ components/          # 自研通用组件（按钮、空态、三态容器、DefaultOrgBadge 等）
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
│  ├─ sys/                     # 平台控制台（/sys/*，#52–#57）；只依赖 core 与 shared
│  └─ settings/
├─ shared/
│  ├─ models/                    # 与接口契约对应的 TypeScript 类型
│  └─ pipes/
├─ assets/
│  └─ i18n/
│     └─ zh-CN.json              # 唯一的界面文案文件（7.7）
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
| 会话级 | `AuthService`（root） | 当前用户、是否已登录、会话失效信号、`isSystemAdmin`、`defaultOrgKey`（来自 `GET /me`，用户级默认组织） |
| 组织级 | `OrgContextService`（root） | 当前 `orgKey`、组织展示名、我的角色、可访问空间集合、组织状态（`Active` / `ReadOnly` / `Suspended` / `Provisioning`）、`defaultSpaceKey`（来自 `GET /orgs/{orgKey}`） |
| 权限级 | `PermissionService`（root） | 后端在响应里下发的 `can` 字段快照（`view` / `edit` / `comment` / `manage` / `admin`）；**只读缓存，不自行推导**，组件只问它"这个动作可不可做" |
| 页面级 | 路由组件内 signal | 页面内容、块数组、编辑器脏状态、评论线程 |
| 瞬时级 | 组件内 signal | 展开态、选中态、浮层锚点 |

**禁止**把页面级数据放进 root service 缓存（会导致切页泄漏与陈旧数据）。**禁止**在 signal 的 `effect` 中直接改另一个 signal 而不加 `untracked`（Angular 22.1 已修复 interceptor 的追踪问题，但自定义 effect 仍需自律）。

**默认组织与默认空间的存放口径（v2.3，新增）**：

- `defaultOrgKey` 是**用户级偏好**，唯一事实源是 `GET /me`（并入 `AuthService` 的用户快照），修改经 `PATCH /me { defaultOrgKey }`。它是「我登录后默认进哪个组织」，不是「当前所在组织」——当前组织仍由 URL 的 `orgKey` 决定（1.1 铁律）。
- `defaultSpaceKey` 是**组织级数据**，唯一事实源是 `GET /orgs/{orgKey}`，由 `OrgContextService` 在建立组织上下文时随组织对象一并缓存，修改经 `POST /orgs/{orgKey}/spaces/{spaceKey}/set-default`。
- 两者都是**服务端事实**。**禁止**把它们写进 `localStorage` / `sessionStorage` 作为事实源，也**禁止**在本地「记住上次进的空间」来替代 `defaultSpaceKey`（会出现换设备、换浏览器后落点不一致，且无法反映后端撤销）。
- **失效处理**（前端只做降级，不改写服务端数据）：`defaultOrgKey` 指向我未加入的组织（`GET /me/home` 失败或返回的组织我无成员关系）→ 视为无默认组织，落 `/orgs`；`defaultSpaceKey` 为空，或指向已被删除 / 归档 / 我无 View 的空间 → 回退 `/o/{orgKey}/home`（#11），并在该页提示「该组织还没有默认空间」。判定一律以接口返回为准，不用本地缓存推断。

### 1.6 路由方案：`provideRouter` + 函数式守卫 + 懒加载

```ts
// app/app.config.ts
import { ApplicationConfig } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { routes } from './app.routes';
import { credentialsInterceptor } from './core/api/credentials.interceptor';
import { authInterceptor } from './core/api/auth.interceptor';
import { errorInterceptor } from './core/api/error.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    // 顺序不可调换，理由见下表：credentials（Cookie）→ auth（Bearer + 401 单飞刷新）→ error（归一到 ApiError）
    provideHttpClient(
      withFetch(),
      withInterceptors([credentialsInterceptor, authInterceptor, errorInterceptor]),
    ),
    provideAnimations(),
  ],
};
```

**三个拦截器的职责（一个不多、一个不少）**：

| 顺序 | 拦截器 | 只做一件事 | 为什么必须在这一位 |
| --- | --- | --- | --- |
| 1 | `credentialsInterceptor` | 给请求加 `withCredentials: true`（仅对 `/api/v1/auth/refresh`、`/api/v1/auth/logout` 必需，其余请求可统一加，无副作用） | 必须最外层：refresh 若不携带 HttpOnly Cookie，刷新必然失败 |
| 2 | `authInterceptor` | 附 `Authorization: Bearer <access>`；捕获 401 后走「单飞刷新 + 重放原请求」 | 必须在 `errorInterceptor` 内侧：这样它看到的响应已被归一成 `ApiError`，可直接按 `code` 判分支（02 §4.10.1 的五分支依赖 `code` 字符串） |
| 3 | `errorInterceptor` | 把 `application/problem+json` 归一成 `ApiError`，交给 `ErrorPresenter` 按 A/B/C 三档分流 | 必须最内层：先于 auth 得到原始错误体，才能把 `code` / `message` / `fieldErrors` 提取出来 |

要点：

- `withComponentInputBinding()`：路由参数、query 参数直接绑定到组件 `input()`，禁止在组件里手写 `route.snapshot.paramMap.get(...)`。这条能显著降低 AI 生成代码时参数名对不上的概率。
- 守卫一律用函数式 `CanActivateFn` / `CanDeactivateFn`，不用 class 守卫。
- 所有业务路由 `loadComponent` 懒加载；只有 `shell`（布局骨架）与登录页在首屏 bundle 内。
- 路由表集中在 `app.routes.ts`，**按第 2.3 节逐条对齐**，不允许 AI 自行增删。
- **不存在第四个拦截器**。不要新增「token 注入拦截器」「重试拦截器」「loading 拦截器」——前两者的职责已在 `authInterceptor` 内，loading 由 6.1 的 `StateView` 承担。

### 1.7 与后端 REST API 的对接约定

**口径来源（这一条先读）**：本节不是「前端侧假设」，而是对 **02 号文档 v2 §4.10「前端契约口径（权威版）」**的落地转述。02 v2 已把三组契约（鉴权、分页、错误模型）定稿，03 原有的「Cookie-only 鉴权 / `/api` 基址 / offset 分页 / 点分小写错误码 + 英文 message / 幂等键待定」**五项全部作废**。本文与 02 v2 冲突时，**以 02 v2 为准**，改 `core/api` 适配层，不要把差异散落到各业务组件里。

#### 1.7.1 认证与会话（双令牌）

PRD NFR-S2 约束的是**会话令牌的存储属性**（HttpOnly + Secure + SameSite），**不是令牌数量**。据此采用双令牌：`access` 存内存、`refresh` 走 HttpOnly Cookie。这与 02 §3.2.1、§4.10.1 完全一致。

| 令牌 | 谁生成 | 存哪 | 谁读 | 有效期 | 请求怎么带 |
| --- | --- | --- | --- | --- | --- |
| access token | 后端 | **前端内存变量**（`TokenStore` 的 Angular signal） | 前端 `authInterceptor` | 15 分钟 | `Authorization: Bearer <token>` 请求头 |
| refresh token | 后端 | **HttpOnly Cookie**（`__Host-scr_rt`，`Secure`、`SameSite=Lax`、`Path=/`） | 只有浏览器与后端，**JS 读不到** | 7 天 / 记住我 30 天 | 浏览器自动携带（`withCredentials: true`） |

**前端做与不做（逐条可判定）**：

- **做**：把登录 / 刷新响应体里的 `accessToken` 写进 `TokenStore`（仅内存 signal）；每个业务请求由 `authInterceptor` 附 `Authorization: Bearer`；收到 401 时按 1.7.2 的五分支处理。
- **不做**：不读 refresh cookie（HttpOnly 读不到，也不需要）；不把**任何**令牌写 `localStorage` / `sessionStorage` / IndexedDB；不把 access token 写进 URL、Cookie 或 DOM 属性；不在前端拼装或解析 JWT（令牌内容对前端不透明，只当作不透明字符串）。
- **禁止**新增「读取 Cookie 里的 token 再拼 header」这类代码——业务请求只认 `Authorization: Bearer`，refresh cookie 仅用于 `/auth/refresh` 与 `/auth/logout`。`Path=/` 是 `__Host-` 前缀的强制要求，不能为了“限制路径”改写成子路径（浏览器会拒收 Cookie）；CSRF 收敛靠 `SameSite=Lax` + Origin 校验。

**登录时序**：

```
前端                                       后端
 │ POST /api/v1/auth/login                   │
 │ { email, password, rememberMe }（无 Authorization 头）│ ① 限流 (email+IP)：5 次失败锁 15 分钟
 │ ─────────────────────────────────────────▶│ ② 校验密码（Argon2id）与账号状态
 │                                           │ ③ 生成 refresh → user_sessions 存哈希
 │                                           │ ④ Set-Cookie: __Host-scr_rt=…; HttpOnly; Secure;
 │                                           │      SameSite=Lax; Path=/; Max-Age=604800
 │                                           │ ⑤ 签发 access（含 org_id / org_ver）
 │ ◀─────────────────────────────────────────│ 200 { accessToken, expiresIn: 900, user, orgs[], next? }
 │ tokenStore.set(accessToken)               │
 │ 成功 → GET /me/home（1.7.9）               │
 │      → 200 { orgKey, spaceKey }            │
 │         spaceKey 非空 → /o/{orgKey}/spaces/{spaceKey}
 │         spaceKey = null → /o/{orgKey}/home
 │      → 请求失败 / 无默认组织 → /orgs       │
 │                                           │
 │ 失败分支：                                 │
 │  401 AUTH_INVALID_CREDENTIALS → 表单内提示，不跳转、不清空输入
 │  429 RATE_LIMITED            → 按 Retry-After 倒计时禁用提交按钮
```

> **落点由 `GET /me/home` 决定（v2.3）**：登录响应里的 `next?` 不再参与前端跳转判定（保留字段只为向后兼容，前端不读、不分支）。三种入口——登录成功、根路径 `/`、`**` 兜底——共用 2.4 的 `defaultHomeResolver`，不允许各写一套。

**登录请求体字段定义**（`POST /api/v1/auth/login`，camelCase；02 v2.1 §3.8.1 的时序图简写为 `{ email, password }`，本规格补齐第三个字段）：

```ts
interface LoginRequest {
  email: string;       // 必填，邮箱
  password: string;    // 必填，密码
  rememberMe: boolean; // 必填，是否"记住我"：false → refresh Cookie 7 天；true → 30 天（PRD NFR-S2 R5）
}
```

`rememberMe` 必须随登录请求提交，由服务端据此设置 `__Host-scr_rt` 的 `Max-Age`；前端**不得**自行延长会话或改写 Cookie 属性。响应体仍为 `{ accessToken, expiresIn, user, orgs[], next? }`；其中 `orgs[]` 只用于组织切换器与 `/orgs` 列表的**展示**，**不用于计算落点**（落点见上方 `GET /me/home`）。

**页面刷新（首屏静默续期）**：access token 只在内存，刷新页面即丢失。此时在 `APP_INITIALIZER` 里 `await` 一次 `POST /api/v1/auth/refresh`（body 空，浏览器自动带 refresh cookie），拿到新 access 后再放行首个路由。**这是设计意图，不是缺陷**——代价是一次 RTT，换来 refresh token 不可被 JS 读取。

**`TokenStore`（唯一允许持有 access token 的地方）**：

```ts
// core/auth/token.store.ts
import { Injectable, signal, computed } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class TokenStore {
  private readonly _token = signal<string | null>(null);
  private readonly _refreshing = signal<Promise<string> | null>(null);
  readonly token = this._token.asReadonly();
  readonly isRefreshing = computed(() => this._refreshing() !== null);

  set(t: string | null) { this._token.set(t); }

  // 单飞：并发的多个 401 共用同一个 Promise，绝不各自刷新
  refreshOnce(fn: () => Promise<string>): Promise<string> {
    const inflight = this._refreshing();
    if (inflight) return inflight;
    const p = fn().finally(() => this._refreshing.set(null));
    this._refreshing.set(p);
    return p;
  }
}
```

#### 1.7.2 401 的完整判定顺序（最易实现错，逐行照抄）

失败模式先说清：**不做单飞**会引发刷新风暴，且 refresh 轮换时并发刷新会互相把对方的 token 作废；**不做重放**会导致刷新成功后业务请求仍失败；**把 `ORG_CONTEXT_STALE` 也丢进刷新**会形成「刷新→仍 401→再刷新」的死循环。

```ts
// core/api/auth.interceptor.ts —— 五分支顺序不可调换
收到 401
  ├─ ① code === 'ORG_CONTEXT_STALE'
  │      → 不刷新（refresh token 没问题，是组织版本变了）
  │      → POST /api/v1/auth/org-context { orgKey }（02 v2.1 §3.8.1）
  │      → 返回 { accessToken, expiresIn }；取 accessToken 写入 TokenStore
  │      → 用重建后的 access token 重放一次
  │      → 仍 401 则走 ⑤
  ├─ ② 该请求已标记 retried === true
  │      → 不再重试，直接 ⑤（防止刷新-重放-再 401 的无限循环）
  ├─ ③ 请求本身是 /api/v1/auth/login 或 /api/v1/auth/refresh
  │      → 不刷新（登录失败不是 token 过期；刷新失败不能自己调自己），走 ⑤
  ├─ ④ code === 'AUTH_TOKEN_EXPIRED'，或响应无 code 但请求确实带过 Bearer
  │      → await tokenStore.refreshOnce(...)（单飞）
  │      → 成功：用新 token 重放一次并置 retried = true
  │      → 失败（401 AUTH_REFRESH_INVALID）：走 ⑤
  └─ ⑤ 登出路径：清 tokenStore、清本地 org context、跳 /auth/login?returnUrl=<当前 URL>
```

- **`ORG_CONTEXT_STALE` 为什么不刷新**：它的含义是「access token 里的 `org_ver` 已过期（组织被停用、角色变了、我被移出）」，refresh token 本身有效但签出的 token 仍带旧 `org_ver`，刷新结果还是 401。正确动作是调 **`POST /auth/org-context`（入参 `orgKey`，返回 `{ accessToken, expiresIn }`）**，让后端从平台库重算成员关系并按当前 `org_ver` 重签 access token；**不再写"GET /me 返回新 token"这种未定义行为**（02 v2.1 §3.8.1）。仍不一致则回 `/orgs`。
- **`403` 绝不触发登出**，只做权限提示或跳落点页（`ORG_MISMATCH` → `/orgs`；`ORG_UNAVAILABLE` → 按 `details.state` 分流；`PERMISSION_DENIED` → 6.1 的区域分支；`RESOURCE_FORBIDDEN` → `#48` 无权访问页，**不展示对象标题**）。`404 RESOURCE_NOT_FOUND` → `#49`。这是两类错误的语义区别，不要混用。
- **登出请求失败也要清本地状态**：`POST /api/v1/auth/logout` 无论成败，前端都必须清 `TokenStore` 与本地 org context。

#### 1.7.3 CSRF 的边界（只保护两个端点）

access token 在 `Authorization` 头里，浏览器不会自动附加，**业务端点天然不受 CSRF 影响**。需要保护的只有依赖 cookie 的两个端点：

| 端点 | 后端保护方式 | 前端要做什么 |
| --- | --- | --- |
| `POST /api/v1/auth/refresh` | 校验 `Origin`/`Referer` 在允许列表内，不匹配返回 `403 PERMISSION_DENIED` | 什么都不做（**不需要**任何 CSRF token 头） |
| `POST /api/v1/auth/logout` | 同上 | 同上 |

**前端不实现 double-submit CSRF token、不读任何 CSRF Cookie、不发送 `X-CSRF-Token` 头。** 这条写死是为了防止后续有人「补一个 CSRF token 更安全」把简单方案做复杂——`SameSite=Lax` 已让 refresh cookie 不会随跨站 POST 发出，再叠加 Origin 校验是双保险。`Path=/` 是 `__Host-` 前缀的强制要求，不为“缩小路径”而改写（写了子路径浏览器会拒收 Cookie）。

**`withCredentials` 与 CORS 的硬约束**：前端 `withCredentials: true` 与后端 `AllowCredentials()` 必须成对出现；一旦后端用 `AllowAnyOrigin()`，浏览器会直接拒绝该请求。两侧配置改动必须同时评审。

#### 1.7.4 请求约定

| 项 | 约定 | 依据 |
| --- | --- | --- |
| Base URL | `/api/v1`（同源部署，反向代理转发；前端不写死后端域名，只配 `environment.apiBase`） | 02 §1.1、§3.8 |
| 内容类型 | `application/json; charset=utf-8`；上传走 `multipart/form-data` | 02 §3.8 |
| 字段命名 | **camelCase**，由后端全局 `JsonOptions` 显式配置 `JsonNamingPolicy.CamelCase` 保证——**不假定框架默认**：`System.Text.Json` 自身的默认行为是保留原属性名（PascalCase），camelCase 来自 ASP.NET Core 管线的默认配置，手工序列化路径（导出、202 体）不经过该管线会漏出 PascalCase | 02 §3.8.0、§4.10.7 |
| 枚举值 | JSON 里是**字符串**（`"Admin"` 而非 `3`） | 02 §4.10.7 |
| 时间格式 | ISO 8601 带时区偏移，如 `2026-12-02T11:32:59+08:00`；前端统一用 `DatePipe` 或自研 `formatDateTime` 管道，禁止各处手写格式化 | — |
| 标识类型 | 资源 ID 一律按 `string` 处理（后端是 UUID，前端不做算术、不转 number） | 02 §3.5.2 |
| 数据库列名 | 与本层无关：DB 用 snake_case（`org_key`），API 用 camelCase（`orgKey`），**两个命名域，不要试图统一** | 02 §3.8.0 |

#### 1.7.5 列表与分页（游标，唯一机制）

```ts
// shared/models/pagination.ts
export interface CursorPage<T> {
  items: T[];
  page: {
    size: number;              // 本次请求生效的每页条数（后端回显实际值）
    hasMore: boolean;          // 翻页的唯一依据，不要用 items.length === size 推断
    nextCursor: string | null; // 不透明串：前端不得解析、不得构造、不得拼接；hasMore=false 时必为 null
  };
  totalCount?: number;         // 仅 ?withTotal=true 时出现
  totalIsExact?: boolean;      // 与 totalCount 同时出现；false 表示估算，文案改「约 N 条」
}
```

**没有 `page`（页码）、没有 `pageSize`、没有 `total`。** 请求侧只允许三个参数：`cursor`（首页不传）、`size`（上限 100，**超限按 100 截断且回显 100，不报错**）、`withTotal=true`（只在第一页带一次，后续页不必重复）。非法游标返回 `400 INVALID_CURSOR`，前端应把它当「筛选条件已失效，从第一页重来」处理，**不要**静默重试。

**UI 只允许两种翻页形态**：「加载更多」与「上一页/下一页」。**不存在页码导航器**，`totalCount` 只用于显示「共 N 条」与进度提示，**不得用于计算总页数或跳页**。

**逐列表的 `withTotal` 划分（14 类，对齐 02 §4.7.2，不得自行增减）**：

| 列表 | 用游标 | `withTotal` | 理由 |
| --- | --- | --- | --- |
| 页面树（子页面） | 是 | 否 | 父子导航为主，不显示总数 |
| 评论列表 | 是 | 否 | 增量加载（`afterCursor`）为主 |
| 审计日志 | 是 | **是** | 合规要「本次筛选共 N 条」，可接受一次 count |
| 搜索结果 | 是 | **是** | AC-15-2 要求「共 N 条」 |
| 组织回收站 | 是 | **是** | 用户据总数判断是否清空 |
| 跨空间草稿 | 是 | 否 | 个人视图，列表短 |
| 空间目录 | 是 | **是** | 首页显示「N 个空间」，空间数有天然上限 |
| 成员列表 | 是 | **是** | 管理页要「共 N 名成员」 |
| 模板库 | 是 | **是** | 卡片流需要总数做占位 |
| 标签库 | 是 | **是** | 合并页要展示引用数与总数 |
| 通知列表 | 是 | 否 | 「加载更多」（非无限滚动，对齐 1.7.5 的两种翻页形态），不要数字 |
| 版本历史 | 是 | 否 | 数量不多，靠「加载更多」 |
| 收藏列表 | 是 | 否 | 个人视图 |
| 待处理邀请 | 是 | 否 | 通常 1–5 条 |

**需要总数的 7 类**（审计、搜索、组织回收站、空间目录、成员、模板库、标签库）满足二之一：PRD 明确要求数字，或数据量有天然上限。「数据量无上限 + PRD 未要求数字」的列表一律不给 `totalCount`——这是唯一分界线。

**平台控制台新增的 3 类列表（v2.2，按同一分界线判定，不并入上面 14 类）**：

| 列表 | 用游标 | `withTotal` | 理由 |
| --- | --- | --- | --- |
| `/sys/orgs` 组织列表 | 是 | **是** | 组织数有天然上限，且平台要「共 N 个组织」做规模判断 |
| `/sys/audit-logs` 全平台审计 | 是 | **是** | 合规页，要求「本次筛选共 N 条」 |
| `/sys/users` 全平台用户 | 是 | 否 | 用户量无上限、PRD 未要求数字 → 不给总数、不做「共 N 人」 |

`/sys/admins` 名单不分页（人数极少），不进入本表；若后端仍返回 `CursorPage`，前端只读 `items` 与 `hasMore`，不显示总数。**这 3 类不改变 02 §4.7.2 对组织侧 14 类的划分**，两边各自计数。

`totalCount` 是 PRD AC-15-2 / AC-15-7 的前提（计数必须排除无权页面），因此**总数只能来自服务端**；前端绝不能用 `items.length` 冒充总数，也不得用 `hasMore` 近似代替数字。

#### 1.7.6 错误模型（A/B/C 三档，不做全量映射）

```ts
// core/api/api-error.ts
export interface ApiError {
  status: number;                          // HTTP 状态
  code: string;                            // 业务码：大写下划线，如 PAGE_TITLE_TAKEN
  message: string;                         // 面向用户的中文文案，后端下发，可直接展示
  traceId?: string;                        // 报障用，只放折叠区
  fieldErrors?: Record<string, string>;    // 字段名（camelCase）→ 中文文案
  details?: unknown;                       // 按 code 各自定义的结构化补充
}
```

**四条不可协商的约定**：

1. **`code` 一律大写下划线（SCREAMING_SNAKE_CASE），永不含运行时 ID、不含点、不含版本号。** 判定标准：前端要能对它写 `switch`。因此不存在 `page.title.duplicate`、`include.cycle` 这类点分小写码，也不存在 `PAGE_RESTRICTION@{nodeId}` 这类拼接码（受限节点 ID 放 `details.restrictedNodeId`）。
2. **`message` 是面向用户的中文文案，由后端下发，默认直接展示。** 它不是给开发者的英文描述；诊断信息在 `traceId` + 服务端日志。**禁止**在前端对 `message` 做二次翻译、截断或改写。
3. **`code` 用于分支，`message` 用于默认展示。** 前端只对 **A 档 20 条**写专门逻辑（17 条通用 `switch` + 3 条平台权限独立分支，清单见 6.1 与附录 B），B 档靠 `fieldErrors` 的 key 自动落位到输入框，C 档一律走 `ErrorPresenter` 的默认 toast 展示 `message` 原文。**前端不维护 code → 文案的运行时映射表**（那会变成必须与后端同步的第二事实源）；附录 B 是对照 / 验收表，不是运行时查表。
4. **未知 `code` 的兜底必须是「展示 `message`」**，不是抛异常、不是「未知错误」、不是兜底文案覆盖后端文案。`switch` 必须有 `default` 分支——这条让后端可在不改前端的前提下加码。

**响应形态**：后端错误体是 `application/problem+json`（RFC 9457 形态），`errorInterceptor` 负责归一为上面的 `ApiError`；网络层失败（`status === 0`）由 `errorInterceptor` 合成 `code: 'NETWORK_UNREACHABLE'` 的本地错误对象，同样走三档分流。

#### 1.7.7 乐观锁与并发（PRD FR-12）

读页面返回 `version`（含 `versionNumber`）；保存与发布请求体携带 `baseVersion`。服务端版本不一致时返回 `409 PAGE_VERSION_CONFLICT`，`details` 内含冲突摘要：`serverVersionId`、`serverVersionNumber`、`serverUpdatedAt`、`serverUpdatedBy`、以及**块级差异摘要** `blockDiff`。前端收到 409 **不得**自动重试覆盖，必须走 6.2 的冲突处理流程。

编辑态另有一条与并发相关的轮询机制（`GET /pages/{pageId}/head` 每 20s），见 5.1.8。

#### 1.7.8 幂等（PRD NFR-A6）

- 请求头名统一为 **`Idempotency-Key`**（不是 `X-Idempotency-Key`，不是 `IdempotencyKey`）。
- 值必须是**客户端生成的 UUID v7**：浏览器原生 `crypto.randomUUID()` 生成的是 **v4，不能用**；用 `uuid` 包的 `v7()`，与块 ID 同一生成器（02 §3.5.2 硬约定 1）。
- **一次用户意图 = 一个 key**：点「发布」两次、网络超时后重试，复用同一个 key；用户改完内容再点一次，**换新 key**（否则会撞 `IDEMPOTENCY_KEY_REUSED`）。
- 只有 02 §3.8.10 列出的 7 个端点接受该头（`POST /orgs`、`POST /spaces/{spaceId}/pages`、`POST /pages/{pageId}/comments`、`PUT /pages/{pageId}/draft`、`POST /pages/{pageId}/attachments/init`、`POST /orgs/{orgKey}/members/invite`、`POST /pages/{pageId}/publish`）；其余端点忽略该头不报错，**但前端不要全局无脑加**。
- 两个 409 的反应不同：`IDEMPOTENCY_IN_PROGRESS` 按 `Retry-After`（通常 1s）等后**重用同一 key** 重发；`IDEMPOTENCY_KEY_REUSED` **不自动重试**，视为前端 bug，上报 `traceId`，绝不静默当成功。

#### 1.7.9 默认组织与默认空间（v2.3 定稿）

**产品口径**：预制默认组织固定为 `Scrinalis_everyone`。注册验证成功即由服务端自动加入该组织，前端**不提供任何选组织界面**；只有「自己新建组织」或「被邀请」才进入其他组织；默认组织可由用户修改；登录成功、根路径 `/` 与 `**` 兜底都进入默认组织的默认空间。

| 端点 | 方法 | 入参 / 返回 | 权限 | 前端用途 |
| --- | --- | --- | --- | --- |
| `GET /me` | GET | 用户快照，**新增 `defaultOrgKey: string \| null`** | 登录 | `AuthService` 用户快照；#45 默认组织下拉的当前值 |
| `PATCH /me` | PATCH | `{ defaultOrgKey }`，其余偏好字段同 #45 | 登录 | 设为默认组织（#9 行按钮、#45 下拉） |
| `GET /me/home` | GET | `{ orgKey: string, spaceKey: string \| null }` | 登录 | 登录 / `/` / `**` / #4 的唯一落点数据源 |
| `GET /me/org-invitations` | GET | 待处理邀请列表（`CursorPage`，**不带 `withTotal`**） | 登录 | **仅** #4 的非阻断提示条（1–5 条，不改变落点） |
| `GET /orgs/{orgKey}` | GET | 组织对象，**新增 `defaultSpaceKey: string \| null`** | 组织成员 | #11 / #23 读取默认空间；`OrgContextService` 缓存 |
| `POST /orgs/{orgKey}/spaces/{spaceKey}/set-default` | POST | 空 body → 200/204 | 空间 Manage | #23「设为默认空间」 |
| `POST /sys/orgs/{orgKey}/set-default` | POST | `{ reason }` → 200/204 | 系统管理员 | #54「设为平台默认组织」 |

> **平台默认组织的读取字段**：`GET /sys/orgs/{orgKey}` 响应增加 `isPlatformDefault: boolean`（#54 用它渲染徽标与按钮禁用态）；`GET /sys/orgs` 列表项同名字段用于 #53 的徽标列。组织侧端点（`GET /orgs/{orgKey}`）**不下发**该字段——组织内页面不展示平台默认组织状态（3.6.6）。

**四条硬约定**：

1. **`defaultOrgKey` 只来自 `GET /me`，`defaultSpaceKey` 只来自 `GET /orgs/{orgKey}`**。前端不得从 `orgs[]`、路由参数或本地缓存"推断"默认值；接口未下发（`null`）即视为未设置，按 1.5 的失效规则降级。
2. **不写本地存储**：两者都不进 `localStorage` / `sessionStorage` / IndexedDB（1.5、8.2 N8 同源纪律：会话与偏好的事实源在服务端）。
3. **`PATCH /me { defaultOrgKey }` 不违反 1.1 的组织铁律**：这里 `defaultOrgKey` 是**用户要写入的偏好值本身**（「把默认组织设为 X」），不是「请后端按 X 返回数据」的数据源选择参数。请求仍由会话决定我是谁，后端必须校验我对目标组织有成员关系（无权时返回 403 `NOT_A_MEMBER`）。除该字段外，请求体、query、header 中依旧不得出现 `orgKey` / `orgId` / `tenantId`。
4. **默认空间受保护**：删除或归档默认空间返回 409 `DEFAULT_SPACE_PROTECTED`（B 档）。UI 侧应**先禁用按钮**并给出原因，409 只作兜底（6.1、附录 B.2）。

**前端不做**：不在前端维护「默认组织名单」白名单；不因为 `defaultOrgKey === orgKey` 就给页面加额外权限；不在 `GET /me/home` 失败时静默落到 `Scrinalis_everyone`（必须让用户经 `/orgs` 选择）。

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
- 查询参数只承载"可分享的视图状态"：搜索词 `q`、过滤器、**分页游标 `cursor` 与 `size`**、排序 `sort`、`withTotal`。**不出现 `page=`（页码）与 `pageSize=`**——分页机制是游标，见 1.7.5。展开态、选中态等瞬时状态不进 URL。
- 前端路径前缀与 API 前缀**不必相同**：`/o/:orgKey` 是浏览器可分享地址，`/api/v1/orgs/{orgKey}` 是服务端资源定位，两者只共享 `orgKey` 这一个值（02 §4.3）。不要为了"统一"把前端路由改成 `/api/v1/...`。
- **`/sys` 是唯一不带组织上下文的业务前缀**（v2.2）：平台控制台的路由是 `/sys`、`/sys/orgs`、`/sys/orgs/:orgKey`、`/sys/users`、`/sys/audit`、`/sys/admins`，**不挂在 `/o/:orgKey` 下**（它不属于任何组织，`/sys/orgs/:orgKey` 里的 `orgKey` 是被管理对象的标识，不是"我当前所在的组织"）。除 `/auth/*`、`/orgs`、`/sys/*` 与 `**`，任何业务路由都必须在 `/o/:orgKey` 前缀下（8.2 N29）。

### 2.3 完整路由表

分级列含义：**M** = MVP 必须有（PRD 26 项 M 覆盖）；**S** = 应该有，可先出骨架；**A** = 辅助路由（错误页、引导等）。

权限列含义：`公开` = 无需登录；`登录` = 需有效会话；`组织成员` = 需在该组织内有成员关系；`空间View` = 需对该空间有 View；`页面View` = 需对该页面有 View；`页面Edit` = 需对该页面有 Edit；`空间Edit` = 需对该空间有 Edit；`空间Manage` = 需该空间有 Manage；`组织Admin` = 需组织 Admin；`系统管理员` = 需平台级 `isSystemAdmin`（`GET /me` 下发，由 `sysAdminGuard` 判定）。**前端守卫只做可见性降级与前置拦截，最终判定在服务端**（PRD NFR-S3）。

**`组织Admin` 只在管理类页面（#12、#36–#38、#40–#42）出现，且它不带来任何内容读权**（PRD FR-13 R6 / 02 §3.3）：Admin 访问空间页面、页面正文、附件时，与普通成员同属"按授权"，`permissionGuard` 只认空间级与页面级授权，**不认组织角色**。这条是 8.2 N33 的来源，改动权限列时不得把 `组织Admin` 加回内容类页面。

**`系统管理员` 只出现在 #52–#57**（`/sys/*`），且与 `组织Admin` 互不推导：`isSystemAdmin` 为真**不**意味着他是任何组织的 Admin（他不是成员），`orgRole === 'Admin'` 也**不**意味着能进 `/sys`。两列同时出现的情况在本表中不存在。

**「API 依赖」列的含义**：该页面**必须**调用的端点（对应 02 v2.1 §3.8 已定义的路径），**含页面动作实际会调用、但早期表格漏列的端点**（重命名、移动、复制、删除、删除影响、回滚、粘贴图片上传、行内评论）。此列为空的页面按 8.5 处理；02 v2.1 已把原三处 `TODO(api)` 全部定义，本表已无 `TODO(api)`。任何实现**不得使用 §2.3 与 02 v2.1 §3.8 未列出的端点**，不得自造 URL、不得写假响应。这一列存在的意义是让「有页面无接口」在表格层面即可发现。

| # | 路径 | 页面名 | 分级 | 权限要求 | API 依赖 | 说明 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `/auth/login` | 登录 | M | 公开 | `POST /auth/login` | 邮箱 + 密码，含"记住我"；失败 5 次锁定提示（401 `AUTH_INVALID_CREDENTIALS` / 429 `RATE_LIMITED`） |
| 2 | `/auth/register` | 注册 | M | 公开 | `POST /auth/register` | 邮箱、密码、显示名、勾选条款；邮箱重复返回 409 `EMAIL_TAKEN` |
| 3 | `/auth/verify-email` | 邮箱验证 | M | 公开 | `POST /auth/verify-email`、`POST /auth/resend-verification` | 验证结果页，含过期重发入口（重发有 60 秒间隔限制）。**验证成功 → 服务端自动加入默认组织 → 跳 #4 `/auth/welcome`**（不再进入选组织步骤，2.5-A） |
| 4 | `/auth/welcome` | 默认组织入口 | M | 登录 | `GET /me/home`、`GET /me/org-invitations` | 请求默认组织与默认空间并自动跳转（约 1.5s）；有未处理邀请时显示**非阻断**提示条；无 `spaceKey` 回退组织主页；失败显示「选择组织」入口到 `/orgs`。页面结构与模板骨架见 3.6.2（共用解析组件见 5.10.2） |
| 5 | `/auth/accept-invite` | 接受邀请 | M | 公开 | `POST /org-invitations/{id}/accept` | 校验受邀邮箱，过期/错邮箱分支；重复接受幂等成功 |
| 6 | `/auth/forgot-password` | 找回密码 | M | 公开 | `POST /auth/forgot-password` | 提交邮箱；令牌 30 分钟一次性 |
| 7 | `/auth/reset-password` | 重置密码 | M | 公开 | `POST /auth/reset-password` | 令牌一次性、30 分钟有效 |
| 8 | `/unsupported-browser` | 浏览器不支持 | A | 公开 | 无（纯静态页） | IE 与过低版本提示页（PRD 4.5） |
| 9 | `/orgs` | 组织列表与切换 | M | 登录 | `GET /orgs`、`GET /me`、`PATCH /me`、`GET /me/org-invitations` | 列出我已加入的组织：**「默认」徽标**（`DefaultOrgBadge`，值取 `GET /me` 的 `defaultOrgKey`）、**「设为默认组织」按钮**（`PATCH /me { defaultOrgKey }`，当前默认时禁用）、**我的邀请入口**（待处理条数）、新建组织入口。行规格见 3.6.3 |
| 10 | `/orgs/new` | 新建组织 | M | 登录 | `POST /orgs`、`PATCH /me`、`GET /orgs/{orgKey}/status` | 组织名 + `orgKey`；冲突 409 `ORG_KEY_TAKEN`；成功即 `Provisioning`，**进入新组织并设为默认**（`PATCH /me { defaultOrgKey }`，失败不回滚创建），跳 #51 |
| 11 | `/o/:orgKey/home` | 组织主页 | M | 组织成员 | `GET /orgs/{orgKey}`、`GET /orgs/{orgKey}/spaces?withTotal=true`、`GET /me/recents`、`GET /orgs/{orgKey}/drafts`、`GET /notifications` | 置顶空间、最近更新、我的草稿、待我处理；**无 `defaultSpaceKey` 时提示「该组织还没有默认空间」+「去设置」（跳 #23）** |
| 12 | `/o/:orgKey/onboarding` | 组织初始化引导 | M | 组织Admin | `GET /orgs/{orgKey}/onboarding`、`POST /orgs/{orgKey}/onboarding/{step}/complete`、`POST /orgs/{orgKey}/onboarding/skip` | **固定 4 步引导**（`create-space` / `invite-members` / `set-permissions` / `create-first-page`，02 v2.1 §3.8.2），可跳过、可续。**进入前提是组织已 `Active`**，未 `Active` 走 #51 |
| 13 | `/o/:orgKey/spaces` | 空间目录 | M | 组织成员 | `GET /orgs/{orgKey}/spaces?withTotal=true` | 仅列出有 View 的空间，支持搜索/类型过滤/排序 |
| 14 | `/o/:orgKey/spaces/new` | 新建空间 | M | 组织成员 | `POST /orgs/{orgKey}/spaces` | 空间名、`spaceKey`、类型、描述、负责人；冲突 409 `SPACE_KEY_TAKEN` |
| 15 | `/o/:orgKey/spaces/:spaceKey` | 空间首页 | M | 空间View | `GET /orgs/{orgKey}/spaces/{spaceKey}`、`GET /orgs/{orgKey}/spaces/{spaceKey}/tree` | 空间主页内容 + 侧栏页面树；已归档显示只读标识 |
| 16 | `/o/:orgKey/spaces/:spaceKey/pages/:pageId` | 页面主界面（树 + 内容） | M | 页面View | `GET /pages/{pageId}`、`GET /pages/{pageId}/render`、`GET /pages/{pageId}/comments`、`GET /pages/{pageId}/attachments`、`GET /pages/{pageId}/head`、`PATCH /pages/{pageId}`（重命名）、`POST /pages/{pageId}/move`（移动 / 移动到其他空间 / 移动子页面）、`POST /pages/{pageId}/copy`（复制页面）、`GET /pages/{pageId}/delete-impact` + `DELETE /pages/{pageId}`（级联删除）、`POST /pages/{pageId}/comments`（行内评论）、`POST /pages/{pageId}/attachments/init`（粘贴图片上传） | 默认页面视图，含评论、附件入口、页头与更多菜单操作；删除前必须先取影响清单（2.5-C） |
| 17 | `/o/:orgKey/spaces/:spaceKey/pages/:pageId/edit` | 页面编辑器 | M | 页面Edit | `GET /pages/{pageId}`、`PUT /pages/{pageId}/draft`、`POST /pages/{pageId}/publish`、`GET /pages/{pageId}/head`、`PATCH /pages/{pageId}`（编辑器内重命名）、`POST /pages/{pageId}/attachments/init`（粘贴图片走此端点）、`POST /pages/{pageId}/comments`（行内评论） | 块编辑器 + 工具栏 + 自动保存 + 冲突处理 + 编辑态 20s 轮询（5.1.8） |
| 18 | `/o/:orgKey/spaces/:spaceKey/pages/:pageId/history` | 版本历史 | M | 页面View | `GET /pages/{pageId}/versions`、`POST /pages/{pageId}/rollback`（回滚到此版本，需填写备注） | 版本列表、备注、字数变化、回滚入口 |
| 19 | `/o/:orgKey/spaces/:spaceKey/pages/:pageId/history/compare` | 版本对比 | M | 页面View | `GET /pages/{pageId}/versions/{v}`、`GET /pages/{pageId}/diff?from=&to=` | 并排 diff，`?from=v1&to=v3` |
| 20 | `/o/:orgKey/spaces/:spaceKey/pages/:pageId/attachments` | 附件管理 | M | 页面View | `GET /pages/{pageId}/attachments`、`POST /pages/{pageId}/attachments/init`（粘贴图片上传也走此端点）、`PUT /attachments/{id}/parts/{n}`、`GET /attachments/{id}/parts`、`POST /attachments/{id}/complete`、`GET /attachments/{id}/content`、`DELETE /attachments/{id}` | 列表、上传（分片 + 断点续传）、版本、引用位置、删除影响 |
| 21 | `/o/:orgKey/spaces/:spaceKey/pages/:pageId/restrictions` | 页面权限 | M | 页面Edit 或空间Manage | `GET /pages/{pageId}/permissions`、`PUT /pages/{pageId}/permissions` | 查看/编辑限制，含继承来源标注；保存前做自锁预判（2.5-E）。**组织 Admin 不因身份获得此页操作权**。权限动作只走这两个端点，不另立重命名/移动/复制/删除入口 |
| 22 | `/o/:orgKey/spaces/:spaceKey/permissions` | 空间权限 | M | 空间Manage | `GET /orgs/{orgKey}/spaces/{spaceKey}/permissions`、`PUT /orgs/{orgKey}/spaces/{spaceKey}/permissions` | 主体 × 动作矩阵、`all-members` 基线；**组织 Admin 不自动获得空间 Manage**，需实际授权 |
| 23 | `/o/:orgKey/spaces/:spaceKey/settings` | 空间设置 | M | 空间Manage | `GET /orgs/{orgKey}`（读取 `defaultSpaceKey`）、`GET /orgs/{orgKey}/spaces/{spaceKey}`、`PATCH /orgs/{orgKey}/spaces/{spaceKey}`、`POST /orgs/{orgKey}/spaces/{spaceKey}/set-default`、`POST /orgs/{orgKey}/spaces/{spaceKey}/archive`、`DELETE /orgs/{orgKey}/spaces/{spaceKey}?confirm=true` | 基本信息、归档、删除（二次确认），删除只进回收站；**「默认空间」标识 + 「设为默认空间」**；默认空间的归档/删除按钮禁用（409 `DEFAULT_SPACE_PROTECTED`，规格见 3.6.5） |
| 24 | `/o/:orgKey/spaces/:spaceKey/templates` | 空间模板库 | M | 空间View | `GET /orgs/{orgKey}/templates?level=Space&spaceId=`、`POST /orgs/{orgKey}/templates` | 空间模板列表，可另存为模板；`POST` 落库冻结块快照 |
| 25 | `/o/:orgKey/spaces/:spaceKey/trash` | 空间回收站 | M | 空间Manage | `GET /orgs/{orgKey}/spaces/{spaceKey}/trash`、`POST /orgs/{orgKey}/trash/{objectType}/{objectId}/restore`、`DELETE /orgs/{orgKey}/trash/{objectType}/{objectId}?confirm=true` | 页面/附件/评论，剩余保留天数、恢复、永久删除 |
| 26 | `/o/:orgKey/spaces/:spaceKey/archive` | 空间归档视图 | S | 空间View | `GET /orgs/{orgKey}/spaces/{spaceKey}/tree?includeArchived=true` | "包含归档"开关下的页面列表。M 级只有空间归档（页面随空间整体归档）；页面（含子树）归档为 S 级、本期菜单不显示入口，02 v2.1 §3.8.2e 已预留 `POST/DELETE /pages/{pageId}/archive`。`includeArchived` 参数已在 02 v2.1 §3.8.3 定义，**不再是 TODO** |
| 27 | `/o/:orgKey/search` | 搜索结果 | M | 组织成员 | `GET /orgs/{orgKey}/search?q=&spaceIds[]=&author=&from=&to=&labels[]=&types[]=&sort=&cursor=&size=&withTotal=true`、`GET /orgs/{orgKey}/search/suggest`、`GET /orgs/{orgKey}/search/recent` | 游标分页，`withTotal=true` 才有「共 N 条」；无关键词时走 `search/recent` 浏览态 |
| 28 | `/o/:orgKey/templates` | 组织模板库 | M | 组织成员 | `GET /orgs/{orgKey}/templates?level=System\|Org`、`POST /orgs/{orgKey}/templates`、`GET /templates/{templateId}`、`PATCH /templates/{templateId}`、`DELETE /templates/{templateId}` | 系统模板 + 组织模板，分组展示；系统模板只读（`PATCH`/`DELETE` 被后端拒绝） |
| 29 | `/o/:orgKey/labels` | 标签管理 | S | 组织成员 / 组织Admin 可合并 | `GET /orgs/{orgKey}/labels?withTotal=true`、`POST /orgs/{orgKey}/labels`、`PATCH /labels/{labelId}`、`POST /labels/{labelId}/merge`、`DELETE /labels/{labelId}` | 标签词表、引用数、重命名/合并/删除。**「Admin 可合并」是管理动作，不等于内容读权** |
| 30 | `/o/:orgKey/labels/:tag` | 标签页 | S | 组织成员 | `GET /orgs/{orgKey}/search?labels[]=` | 同标签可见页面，按更新时间排序 |
| 31 | `/o/:orgKey/favorites` | 收藏 | M | 组织成员 | `GET /me/stars`、`POST /stars`、`DELETE /stars/{id}` | 空间与页面，无权显示占位不显示标题（AC-19-5） |
| 32 | `/o/:orgKey/recent` | 最近访问 | M | 组织成员 | `GET /me/recents`、`GET /me/recent-edits` | 最近 50 条 + 最近编辑 30 条，可清除 |
| 33 | `/o/:orgKey/notifications` | 通知中心 | M | 组织成员 | `GET /notifications`、`POST /notifications/{id}/read`、`POST /notifications/read-all` | 全部/未读/提及我的/待我处理 四组 |
| 34 | `/o/:orgKey/workbox` | 待办与提及队列 | S | 组织成员 | `GET /notifications?group=actionRequired`、`POST /notifications/{id}/read`、`POST /comments/{id}/replies` | 待处理、稍后处理、队列内快速回复 |
| 35 | `/o/:orgKey/drafts` | 我的草稿 | M | 组织成员 | `GET /orgs/{orgKey}/drafts`、`GET /orgs/{orgKey}/drafts/conflicts` | 跨空间聚合草稿，含冲突副本标识（`conflict: true` 由服务端判定） |
| 36 | `/o/:orgKey/admin/members` | 成员管理 | M | 组织Admin | `GET /orgs/{orgKey}/members?withTotal=true`、`POST /orgs/{orgKey}/members/invite`、`PATCH /orgs/{orgKey}/members/{userId}`、`DELETE /orgs/{orgKey}/members/{userId}`、`GET /orgs/{orgKey}/invitations`、`DELETE /orgs/{orgKey}/invitations/{id}` | 邀请、角色、状态、移除；最后 Admin 保护（409 `LAST_ADMIN_REMOVAL`） |
| 37 | `/o/:orgKey/admin/groups` | 组管理 | M | 组织Admin | `GET /orgs/{orgKey}/groups`、`POST /orgs/{orgKey}/groups` | 组列表，系统组只读标识；重名 409 `GROUP_NAME_TAKEN` |
| 38 | `/o/:orgKey/admin/groups/:groupId` | 组详情 | M | 组织Admin | `GET /orgs/{orgKey}/groups`、`PATCH /orgs/{orgKey}/groups/{id}`、`DELETE /orgs/{orgKey}/groups/{id}`、`POST /orgs/{orgKey}/groups/{id}/members`、`DELETE /orgs/{orgKey}/groups/{id}/members/{userId}` | 成员增删、被引用位置、删除前解绑 |
| 40 | `/o/:orgKey/admin/audit` | 审计日志 | S | 组织Admin | `GET /orgs/{orgKey}/audit-logs?withTotal=true`、`POST /orgs/{orgKey}/audit-logs/export`（202 + `taskId`）、`GET /exports/{taskId}`（下载链接 / 进度） | 只读、时间/操作人/动作筛选、CSV 导出。**端点已在 02 v2.1 §3.8.2 / §3.8.0a 定义**（与 `POST /pages/{pageId}/exports/pdf` 无关），不再占位 |
| 41 | `/o/:orgKey/admin/settings` | 组织设置 | M | 组织Admin | `GET /orgs/{orgKey}`、`PATCH /orgs/{orgKey}`（组织资料写入）、`POST /orgs/{orgKey}/dissolution`、`DELETE /orgs/{orgKey}/dissolution` | 基本信息、默认权限基线、保留期。**`PATCH /orgs/{orgKey}` 已在 02 v2.1 §3.8.0a / §3.8.2 定义**，不再占位 |
| 42 | `/o/:orgKey/admin/trash` | 组织回收站 | M | 组织Admin | `GET /orgs/{orgKey}/trash?withTotal=true`、`POST /orgs/{orgKey}/trash/{objectType}/{objectId}/restore`、`DELETE /orgs/{orgKey}/trash/{objectType}/{objectId}?confirm=true` | 已删空间列表、恢复、标识冲突提示（恢复空间撞 key → 409 `SPACE_KEY_REQUIRED_ON_RESTORE`） |
| 43 | `/o/:orgKey/settings/profile` | 个人设置·资料 | M | 登录 | `GET /me`、`PATCH /me`、`POST /me/data-export` | 显示名、头像、邮箱、密码修改入口 |
| 44 | `/o/:orgKey/settings/notifications` | 个人设置·通知偏好 | M | 登录 | `GET /me/notification-preferences`、`PUT /me/notification-preferences` | 按事件类型开关 + 汇总模式（`digestMode`），字段见 02 §3.8.8a |
| 45 | `/o/:orgKey/settings/preferences` | 个人设置·偏好 | M | 登录 | `GET /me`、`PATCH /me`、`GET /orgs`（下拉选项源） | **默认组织（下拉，只列我已加入的组织）**、主题、语言（中文固定）、清除最近访问。保存后**就地 Toast，不立刻跳转**（3.6.4） |
| 46 | `/o/:orgKey/settings/data` | 个人设置·数据与账号 | M | 登录 | `POST /me/data-export`、`DELETE /me` | 个人数据导出、注销申请（7 天冷静期）、条款确认记录 |
| 47 | `/o/:orgKey/import` | 导入 | S | 空间Edit | `POST /pages/{pageId}/import`、`GET /imports/{taskId}` | docx / md / html，202 + `taskId` 异步进度与失败清单 |
| 48 | `/o/:orgKey/forbidden` | 无权访问 | A | 组织成员 | 无（前端落点页） | 403 说明页，不泄露对象标题（PRD AC-13-1） |
| 49 | `/o/:orgKey/not-found` | 内容不存在 | A | 组织成员 | 无（前端落点页） | 404 / 已删除 / 跨组织链接统一落点 |
| 50 | `**` | 兜底 404 | A | — | 无 | **已登录 → 默认组织的默认空间（经 `defaultHomeResolver`，2.4）；解析失败 → `/orgs`；未登录 → `/auth/login?returnUrl=<当前 URL>`**；不显示空白页、不渲染独立页面组件（用 `DefaultHomeRedirect`，5.10.2） |
| 51 | `/o/:orgKey/provisioning` | 组织初始化等待 | M | 组织成员（创建者可见） | `GET /orgs/{orgKey}/status` | 建库未完成时的整页等待态：进度步骤 + 3s 轮询（最多 60 次后降频至 30s）；`Active` 后自动跳 #12。**仅当 `GET /orgs/{orgKey}/status` 返回非 `Active` 时可停留，否则中间件直接放行** |
| 52 | `/sys` | 平台概览 | M | 系统管理员 | `GET /sys/overview` | 组织数/用户数/页面数、待处置组织、最近平台动作；数据 T+1 标注 |
| 53 | `/sys/orgs` | 组织管理 | M | 系统管理员 | `GET /sys/orgs?query=&status=&cursor=&size=&withTotal=true` | 全部组织列表，状态筛选、进入组织、暂停/恢复；组织名列含「平台默认组织」徽标（`DefaultOrgBadge`，3.3.1.4） |
| 54 | `/sys/orgs/:orgKey` | 组织详情 | M | 系统管理员 | `GET /sys/orgs/{orgKey}`、`GET /sys/audit-logs?orgKey=&size=20`、`POST /sys/orgs/{orgKey}/suspend`、`POST /sys/orgs/{orgKey}/restore`、`POST /sys/orgs/{orgKey}/set-default` | 元信息、成员/空间/页面统计、最近平台审计、状态操作；**「平台默认组织」标识 + 「设为平台默认组织」**（填原因 + 二次确认，3.6.6）；`Provisioning` / `Suspended` 组织该按钮禁用 |
| 55 | `/sys/users` | 全平台用户 | M | 系统管理员 | `GET /sys/users`、`GET /sys/users/{userId}`、`POST /sys/users/{userId}/disable`、`POST /sys/users/{userId}/enable`、`POST /sys/users/{userId}/revoke-sessions` | 用户检索、状态、所属组织、会话处置 |
| 56 | `/sys/audit` | 全平台审计 | S | 系统管理员 | `GET /sys/audit-logs?withTotal=true`、`POST /sys/audit-logs/export`、`GET /exports/{taskId}` | 平台级与跨组织动作，CSV 导出 |
| 57 | `/sys/admins` | 系统管理员 | M | 系统管理员 | `GET /sys/admins`、`POST /sys/admins`、`DELETE /sys/admins/{userId}` | 名单、授予/撤销、最后一人与自我撤销保护 |

> **原 #39 存储用量页（`/o/:orgKey/admin/storage`）已随存储用量功能移除，编号 39 不复用**（v2.2）。后续新增路由一律从 52 起顺延，不要再把 39 分配给任何页面。移除范围见文首「本版变更（v2.2）」：组织主页的配额卡、组织设置的配额页签、`QuotaBar` 组件、90% / 95% 阈值与预警条、`QUOTA_EXCEEDED` / `ORG_QUOTA_WARNING` 错误码、`GET /orgs/{orgKey}/storage` 依赖全部删除；**单文件 100MB 上限提示保留**（上传前校验与附件面板提示，见 5.8 `AttachmentPanel`）。

**`/sys` 路由的组织上下文**：`/sys/*` **不建立"我所处的组织"上下文**，也不读 `OrgContextService`（`/sys/orgs/:orgKey` 里的 `orgKey` 是**被管理对象**的标识，不是"我当前所在的组织"，它只用于拼 `/sys/orgs/{orgKey}` 与展示）。进入 `/o/:orgKey/*` 时才由 `orgGuard` + `orgKey` 建立上下文（系统管理员同样走这条链，只是守卫放行依据是平台的 `isSystemAdmin` 而非成员关系）。因此 #52–#57 的权限列写「系统管理员」，**不要**改写成 `组织Admin`。

**统计**（按上表逐行计数，不含表头与分隔行）：共 **56 条（55 页面落点 + `**`）**——M 级 **45** 条、S 级 **7** 条、A 级辅助 **4** 条（`/unsupported-browser`、`/o/:orgKey/forbidden`、`/o/:orgKey/not-found`、`**`）。其中 55 条各自对应一个独立页面组件，`**` 为兜底重定向（无独立页面），由此共需 **55 个页面落点组件**。

> **v2.3 计数说明**：**#4 仅改路径与语义，编号与计数不变**（原「注册第 3 步」改为 `/auth/welcome`，仍是 M 级、仍是第 4 条）。#9 / #11 / #23 / #45 / #54 只是补充接口与入口，不新增页面。因此 **56 条（55 页面落点 + `**`）、M 45 / S 7 / A 4 与 v2.2 完全一致**；根路径 `/` 只是 `app.routes.ts` 里的一条 `redirectTo`（复用 `defaultHomeResolver`，无页面组件），**不计入表内条数**。新增的两个错误码属错误码表，不影响路由计数。

> 计数口径与演进（v2.2）：v2.1 为 **51 条（50 页面落点 + `**`）**、M 41 / S 6 / A 4。本版**删除 #39 存储用量页**（M 级）→ **50 条（49 页面落点 + `**`）**、M 40 / S 6 / A 4；再**新增 #52–#57 共 6 条**（M 5 条：概览、组织管理、组织详情、全平台用户、管理员名单；S 1 条：全平台审计）→ **56 条（55 页面落点 + `**`）**、**M 45 / S 7 / A 4**。M 40 + 5 = 45，S 6 + 1 = 7，A 4 不变；45 + 7 + 4 = 56，与逐行计数一致。
>
> **原编号不复用**：#39 作废后空号保留，新增页面从 #52 起编号（#52–#57 接在 #51 `provisioning` 之后），因此表内编号不是连续的 1–56，这是**有意的**——本文其它章节对 `#1–#51` 的引用（如 8.1、8.6、附录 B.4）无需连带改写。第 8、48、49 条虽为 A 级，仍是独立渲染的错误页/结果页，故计入页面落点；第 51 条 `provisioning` 是独立页面（有轮询与进度 UI），计入 M 级与页面落点；第 50 条 `**` 只是重定向规则，不渲染页面。若把"功能页"口径收紧到不含错误页，则为 **52** 个（扣除第 8、48、49 条）。

> **API 依赖列的状态（v2.2 定稿）**：原 `#26 includeArchived` / `#40 审计 CSV 导出` / `#41 组织资料写入` 三处 `TODO(api)` 已在 **02 v2.1 §3.8 全部定义**（分别为 `GET .../tree?includeArchived=true`、`POST /orgs/{orgKey}/audit-logs/export`、`PATCH /orgs/{orgKey}`），本文 56 条路由的依赖均可在 §2.3 与 02 v2.1 §3.8 逐一命中，**已无 `TODO(api)`**。页面动作实际调用的端点已补入对应行：#16/#17 的重命名、移动、复制、删除、删除影响、粘贴图片、行内评论，#18 的回滚，#20 的附件初始化。#21 的权限操作仍只走 `GET/PUT /pages/{pageId}/permissions`，不另立端点；#52–#57 的 `/sys/*` 端点见 02 v2.1 平台管理一节。任何页面都不得使用两处清单之外的 URL。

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

`/sys/*` 用另一条更短的链，**不挂 `orgGuard`（无组织上下文）**：

```
authGuard            → 无有效会话 → /auth/login?returnUrl=/sys/...
  ↓
sysAdminGuard        → GET /me 的 isSystemAdmin 为 false → /o/:orgKey/forbidden（#48）
```

**`defaultHomeResolver`（v2.3 新增，`core/auth/default-home.resolver.ts`）**：

登录成功、根路径 `/`、`**` 兜底三处**共用**这一个解析器，禁止各写一套跳转逻辑：

```
defaultHomeResolver()
  → GET /me/home（唯一数据源，1.7.9）
      ├─ 200 { orgKey, spaceKey≠null } → /o/{orgKey}/spaces/{spaceKey}
      ├─ 200 { orgKey, spaceKey=null } → /o/{orgKey}/home（组织主页 #11）
      └─ 请求失败（401 已由拦截器处理 / 网络失败 / 无默认组织）
            → /orgs（#9，并在页顶提示「请选择要进入的组织」）
```

- 形态：`ResolveFn<DefaultHome | null>`（或首个导航前的 async helper），**不是** `CanActivateFn`；它**不建立** `OrgContextService` 的组织上下文，上下文由目标路由的 `orgGuard` 按 `orgKey` 建立（避免解析器里重复一套守卫逻辑）。
- **不缓存到本地存储**：结果只在本次导航内复用；跨设备、跨浏览器一致性由服务端保证（1.5、1.7.9）。
- 解析失败**一律回 `/orgs`**，不静默落到 `Scrinalis_everyone`，也不落到"上次访问的组织"——那会绕过服务端的成员校验。
- `**` 兜底规则：**已登录 → 默认组织的默认空间（经本解析器）；解析失败 → `/orgs`；未登录 → `/auth/login?returnUrl=<当前 URL>`**。任何情况下都不渲染空白页。
- 根路径 `/` 用同一条规则（`app.routes.ts` 里 `{ path: '', canActivate: [...] }` 或 `redirectTo` + 解析器），**不计入 2.3 的路由条数**（无独立页面组件）。

**`sysAdminGuard`（v2.2 新增，`core/auth/sys-admin.guard.ts`）**：

- 判定输入**只有一个**：`AuthService` 缓存的当前用户快照里的 `isSystemAdmin`（该字段来自 `GET /me`，由 `APP_INITIALIZER` 的首屏会话恢复一并取回）。守卫**不额外发请求**（8.2 N28），也不用 `orgRole`、不用组织成员数、不用邮箱域名等任何启发式推断。
- `isSystemAdmin === false` → 重定向 `/o/:orgKey/forbidden`（#48，`SYSADMIN_REQUIRED` 同一落点），**不渲染任何 `/sys` 页面骨架、不请求 `/sys/*` 数据**。
- `isSystemAdmin` 未知（会话恢复失败 / 快照未就绪）→ 按未登录处理，跳 `/auth/login?returnUrl=<当前 URL>`。
- `isSystemAdmin === true` 但后端仍返回 403 `SYSADMIN_REQUIRED`（例如角色在会话期间被撤销）→ `ErrorPresenter` A 档分支：清本地用户快照并跳 #48，**不做「重试」**（撤销是不可自愈的）。
- 首页选择：`/sys` 根路径直接落 #52 概览；`/sys` 之外的普通路由对系统管理员**不做任何重定向**——他可以照常浏览 `/orgs`、`/o/:orgKey/home` 等组织页面。

> **前端守卫只是体验优化，后端必须独立校验。** 本节的 `authGuard` / `orgGuard` / `permissionGuard` / `sysAdminGuard` 全部可被绕过（改 URL、改内存 signal、直接调接口），它们的作用仅是少渲染一屏错误与少发一个注定 403 的请求。任何一个 `/sys/*` 端点都必须在服务端独立校验系统管理员身份，前端**不得**因为"守卫已经拦过"就假设请求一定安全，也**不得**把守卫结果当作权限数据源传给后端。

要点与禁止项：

- `orgGuard` 只校验"我已加入这个组织"，**不**校验组织是否存在（存在性由服务端返回 403/404，前端渲染对应落点页）。这样避免为了守卫多打一次接口。
- **系统管理员过 `orgGuard` 的例外**：`isSystemAdmin === true` 时 `orgGuard` 直接放行，**不要求成员关系**（他不是成员，也不应为进去一次而"补一条成员记录"）。放行后 `OrgContextService` 照常用 URL 里的 `orgKey` 建立展示上下文，但**不把该用户写进成员列表、不订阅该组织通知、不让他出现在 @ 候选**（8.2 N37）。`permissionGuard` 对系统管理员同样放行；页面内的按钮可用性一律来自后端返回的 `can` 字段（8.2 N38），不靠 `if (isSystemAdmin) enable()`。
- `permissionGuard` 的输入是路由已知的 `orgKey + spaceKey + pageId`，若 `OrgContextService` 已有该空间的权限快照则同步判定，否则放行并交由页面组件的 `resource` 错误处理：**同组织存在但无权 → 403 `RESOURCE_FORBIDDEN` → `#48`；不存在 / 跨组织 / 已删除 → 404 `RESOURCE_NOT_FOUND` → `#49`**，两者响应体均无标题。守卫只做可见性降级，**不认组织角色**（8.2 N33）。**不要**在守卫里发业务请求阻塞导航。
- `canDeactivateGuard` 只对编辑器路由生效，判定条件是 `editorDirty()` 为真且本次不是"保存后跳转"。
- 组织上下文丢失时（`/orgs?reason=org-unavailable`），页面必须显示"你已不在该组织中"与组织列表入口，**不得**自动落到任意其他组织（PRD AC-28-7）。

### 2.5 关键交互流

**A. 注册后默认落点（PRD 2.4、AC-01-1、FR-36；v2.3 改写）**

注册流程**没有选组织步骤**。验证成功即自动加入预制默认组织（固定 `Scrinalis_everyone`），直接进入其默认空间：

```
/auth/register 提交
  → 邮箱唯一性校验通过 → 进入 /auth/verify-email（提示查收邮件）
  → 邮件验证成功（POST /auth/verify-email）
      → 服务端自动把我加入默认组织 Scrinalis_everyone
      → 前端跳 /auth/welcome（#4 默认组织入口）
      → #4 请求 GET /me/home，显示「已加入 Scrinalis_everyone，正在进入公共知识区」
      → 约 1.5s 后自动跳 /o/{orgKey}/spaces/{spaceKey}
      ├─ spaceKey = null → /o/{orgKey}/home（#11），并提示「该组织还没有默认空间」
      └─ GET /me/home 失败 → #4 失败态 + 「选择组织」按钮 → /orgs
```

- 进入其他组织**只有两种途径**：**自己新建组织**（#10，成功后进入新组织并设为默认）或**被邀请**（#5 `/auth/accept-invite`，或 #9 的「我的邀请」入口；接受后进入被邀请组织，**默认组织不变**）。
- #4 上若有未处理邀请，显示**非阻断**提示条（「你有 {n} 个待处理邀请」+「查看」→ `/orgs`），**不改变落点**、不弹窗、不阻塞自动跳转。
- 默认组织可修改（#9 / #45），修改后**下次登录**落点随之变化；本次会话不强制跳转（3.6.4）。

**创建新组织不是"创建成功即进引导"**：02 v2 规定 `POST /orgs` 的响应是 `201` + 组织状态 `Provisioning`，建库是异步的（每个组织一套独立数据库）。因此创建成功后**必须**先 `PATCH /me { defaultOrgKey }` 把新组织设为默认（失败不回滚组织创建，仅 Toast 提示可稍后在 #9 重设），再落到 #51 provisioning 等待页轮询 `GET /orgs/{orgKey}/status`，只有拿到 `Active` 才允许进入 #12 onboarding。禁止在 `Provisioning` 状态下直接渲染 onboarding——此时空间与页面端点尚未就绪，会连续报 503/404。

**禁止**在注册流程中提供任何"跳过 / 稍后设置 / 不加入组织"的分支——验证成功的用户必然已在默认组织内（PRD R1 明确禁止"无组织用户"）；也**禁止**把 #4 做成可停留的选组织表单，它是一次性入口页（1.5s 自动跳转）。

**B. 组织切换（AC-02-1）**

```
顶栏组织切换器点击 → 弹出组织列表（仅我已加入）
  → 选择组织 → 路由跳 /o/{新orgKey}/home
  → 同时：清空页面级缓存、重载通知未读数、重算面包屑
```

切换后必须**清空**上一组织的页面级状态（禁止列表混显，PRD AC-21-4、AC-19-6）。实现上：`OrgContextService.setActiveOrg()` 触发一个 `orgEpoch` signal 自增，页面级 `resource` 以 `orgEpoch` 为依赖自动失效。

**组织切换不等于改默认组织**（v2.3）：在顶栏或 #9 切到 B 只改变**当前上下文**，`defaultOrgKey` 不变；要改默认必须显式点 #9 或 #45 的「设为默认组织」（3.6.3、3.6.4）。同理，从邀请进入某组织也不自动改默认（2.5-A）。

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

### 2.6 核心服务接口契约（v2.1 定稿，AI 生成代码不得增删方法）

本节是三个核心服务与 `StateViewComponent` 的**封闭方法清单**。生成代码时按签名逐字实现；**禁止自造服务方法**（例如 `ApiClient.upload()` / `download()` / `patchPageTitle()`、`ErrorPresenter.showXxx()`、`ToastService.info()` / `loading()`），也禁止在组件里绕过这些服务直接写第二套逻辑。需要新端点时先改 §2.3 与 02 v2.1 §3.8，不在代码层"补一个方法"了事。

#### 2.6.1 `ApiClient`（`core/api/api.client.ts`）

全项目唯一的业务 HTTP 出口（8.1-4）。`path` 是相对 `/api/v1` 的资源路径（如 `/pages/{pageId}/draft`），由客户端拼 `environment.apiBase`；**请求体、query、header 中不得出现 `orgKey` / `orgId` / `tenantId`**（1.1）。所有方法返回已解析的 JSON；错误由 `errorInterceptor` 归一为 `ApiError` 后以 rejection 抛出。

```ts
// core/api/api.client.ts
export interface RequestOptions {
  /** 仅 02 §3.8.10 列出的 7 个端点可传；值必须是 uuid v7（1.7.8）。 */
  idempotencyKey?: string;
  /** cursor / size / withTotal / includeArchived 等查询参数；不传页码。 */
  params?: Record<string, string | number | boolean | null | undefined>;
}

export interface ApiClient {
  get<T>(path: string, options?: RequestOptions): Promise<T>;
  post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
  put<T>(path: string, body: unknown, options?: RequestOptions): Promise<T>;
  patch<T>(path: string, body: unknown, options?: RequestOptions): Promise<T>;
  delete<T>(path: string, options?: RequestOptions): Promise<T>;
}

// core/api/api.client.ts 内提供唯一实现类并实现该接口；
// 五个方法统一：拼 environment.apiBase + path → 把 options.idempotencyKey
// 写成 Idempotency-Key 头（仅 7 个端点）→ firstValueFrom() 转 Promise。
// 不在方法内做业务分支，也不在组件里另起 HttpClient。
```

五个方法就是全部；上传走 `post(init)` + `put(parts/{n})` + `post(complete)` 的既有端点组合（§2.3 #20），导出走 `post` + `get(pollUrl)`（§2.3 #40），不新增 `upload()` / `export()` 之类方法。业务组件只依赖 `ApiClient` 这一个注入令牌，不在 feature 里另建实例。

#### 2.6.2 `ErrorPresenter`（`core/api/error.presenter.ts`）

错误呈现的唯一入口。它按 A/B/C 三档分流；**`code` 只用于判档与选动作，绝不映射成中文文案**（中文文案来自后端 `message`，1.7.6 约定 2、附录 B）。

```ts
// core/api/error.presenter.ts
import type { ApiError } from './api-error';
import type { StateViewComponent } from '../../shared/ui/state-view.component';

export type ErrorTier = 'A' | 'B' | 'C';

export interface ErrorPresenter {
  /** 档位判定：A = 需要专门动作；B = 字段级落位；C 及未知码 = 只展示 message。 */
  classify(error: ApiError): ErrorTier;
  /** 统一呈现入口：拦截器、resource 错误、手动捕获的错误都只能经这里。 */
  present(error: ApiError, ctx: {
    fieldHost?: object | null;    // B 档：表单组件实例，按 fieldErrors 的 key 挂到同名字段
    stateView?: StateViewComponent | null; // 区域错误态：把 message 传给 StateViewComponent.message
  }): void;
}
```

`classify` 的 **code 映射（判档表，非文案表）**：

| 档 | 判定 | 动作 |
| --- | --- | --- |
| A | `code` ∈ §6.1 A 档清单（通用 17 + 平台权限 3） | 按 6.1 表执行专门动作（跳页 / 刷新 / 冲突面板 / 倒计时等）；展示后端 `message` |
| B | `fieldErrors` 非空且 key 命中 `fieldHost` 的字段名 | 不认 `code`，逐字段挂错误文案；key 不命中 → 降级 C 档并上报 `traceId` |
| C | 其余一切（含 `UNKNOWN_BLOCK_TYPE` 等 C 档代表码、未知码、无 `code`） | `ToastService.error(message)` 或区域错误态，**原样展示后端 `message`**；`switch` 必须有 `default` |

#### 2.6.3 `ToastService`（`core/ui/toast.service.ts`）

`MatSnackBar` 的薄封装，行为固定，不提供第三、第四个方法：

```ts
// core/ui/toast.service.ts
export interface ToastService {
  /** 成功提示：400ms 出现 / 停留 3s / 300ms 消失，自动消失。 */
  success(message: string): void;
  /** 错误提示：不自动消失，必须用户手动关闭；可带一个动作按钮。最多同时 3 条，超出排队。 */
  error(message: string, options?: { actionLabel?: string; onAction?: () => void }): void;
}
```

`role="status"`（`success`）/ `role="alert"`（`error`），不抢焦点（6.6）。警告、部分失败汇总复用 `error()` + `actionLabel`，不新增 `warning()` / `info()`。

#### 2.6.4 `StateViewComponent` 的 `message` input

C 档要求展示后端 `message`，因此三态容器必须能接收它（6.1 的完整签名以本节为准）：

```ts
readonly message = input<string | null>(null);  // error 态直接展示后端 message；无值时用 error.fallback
```

`ErrorPresenter.present()` 在区域错误态路径上把 `error.message` 传给该 input；列表项占位与整页落点页按各章规定处理。**不得**由组件自己拼错误文案覆盖它。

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

**正文宽度策略**：阅读/编辑正文容器宽度 `760px` 居中（对齐 Confluence 的可读行宽，约 90 字符/行）；管理类页面（成员、组、权限、审计、组织设置）与 `/sys` 平台控制台用 `--scr-content-max` 的 100% 宽度（上限 1280px），不做窄栏。这一区分必须显式实现——把管理表格塞进 760px 会导致横向滚动。

**唯一滚动区**：`Body` 区滚动，`TopBar` 与 `Breadcrumb` 固定。**禁止**整页滚动（会导致面包屑与编辑器工具栏离屏）。编辑器工具栏例外：它在编辑器容器内 `sticky top: 0`。

### 3.2 顶栏 TopBar

从左到右，共六个槽位，顺序固定：

| 槽位 | 内容 | 规格 |
| --- | --- | --- |
| 1 | Logo | 高 24px，图形 + 文字「Scrinalis」；点击回 `/o/:orgKey/home`（**始终回当前组织主页，不受默认组织影响**）；提供 `aria-label="返回组织主页"` |
| 2 | 侧栏折叠按钮 | 24×24 图标按钮，`aria-expanded` 反映侧栏状态；折叠后侧栏宽度 48px（仅图标） |
| 3 | 组织切换器 | 展示当前组织名 + 下拉箭头，最大宽度 220px，超出省略；点击弹出组织列表浮层 |
| 4 | 全局搜索框 | 弹性宽度，最小 240px、最大 560px；占位文案见 7.3；`Enter` 跳 `/o/:orgKey/search?q=`；`/` 键聚焦（编辑器内禁用） |
| 5 | 通知铃铛 | 24×24；未读红点（数字角标，>99 显示 `99+`）；点击进 `/o/:orgKey/notifications` |
| 6 | 头像菜单 | 32px 圆形；菜单项：个人设置、通知偏好、退出登录；**系统管理员多一项「平台控制台」（跳 `/sys`），置于「退出登录」之上、以分隔线隔开** |

**系统管理员在顶栏的两处差异（v2.2，仅这两处，其余槽位不变）**：

1. **头像菜单多一项「平台控制台」**：仅当 `GET /me` 的 `isSystemAdmin === true` 时渲染，图标用盾形（与 `SysAdminBadge` 同图标），点击跳 `/sys`。非系统管理员**不渲染该项**（不是禁用置灰），避免暴露平台入口。该项在 `/sys/*` 页面内同样可见，点击为无效同页跳转（不重复导航、不弹错误）。
2. **进入 `/sys/*` 时**：槽位 3 的组织切换器**替换**为不可点的文本标签「平台控制台」（`n-700` 文字、无下拉箭头、无 hover 底色、`aria-current="page"` 之外的普通文本即可，键盘不可聚焦），因为平台控制台**没有组织上下文**；槽位 4 的搜索框**隐藏**（不是禁用置灰）——**MVP 不支持跨组织内容搜索**，平台控制台的所有检索都是 `/sys/*` 页面内的列表筛选（组织、用户、审计），不提供全文搜索。隐藏后槽位 5、6 保持右对齐，不因缺槽留出空洞。
3. 离开 `/sys/*` 回到任意 `/o/:orgKey/*` 时，槽位 3、4 恢复为组织切换器与搜索框，无过渡动画（避免"半切换"中间态，与组织切换的不做乐观更新同源）。

**组织切换器浮层规格**：

- 宽度 320px，最大高度 400px，可滚动。
- 每行：组织名（主）、`orgKey`（次，等宽小字）、当前组织打勾标记、默认组织的 `DefaultOrgBadge`（5.10.1，文案「默认」）。本浮层**只标默认、不提供「设为默认组织」**——改默认组织的唯一入口是 #9 与 #45，避免浮层变成管理面板（3.6.3、3.6.4）。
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
| `/sys/*` | **平台控制台侧栏**：概览 / 组织 / 用户 / 审计 / 管理员 五项，见 3.3.1；**不显示页面树、不显示组织级导航**（无组织上下文，也没有"当前空间"可言） |

`/sys` 下的侧栏折叠行为与主应用**完全一致**：由顶栏槽位 2 的同一颗按钮控制，折叠宽度同为 `--scr-sidenav-w-collapsed`（48px，仅图标 + tooltip），折叠状态写入同一个 `localStorage` 键 `scr.ui.sidebar.collapsed`（按 `platform` 这个伪组织维度记忆，与各 `orgKey` 的键互不影响）；断点行为同 3.5/6.5（`<1024px` 折叠为图标态，`<768px` 变全屏抽屉）。侧栏**不因路由是 `/sys` 而换成另一种折叠模型**。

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

### 3.3.1 平台控制台布局与页面规格（v2.2 新增，可直接实现）

平台控制台是**与主应用共用壳层、不同导航**的第二套布局：同一套 `TopBar`（56px，槽位 3/4 按 3.2 的差异替换）、同一套 `StateViewComponent`、同一套 token，只是侧栏换成 5 项平台导航、内容区换成管理型宽度。**不要**为它新建第二个 `AppComponent` 或第二套主题。

#### 3.3.1.1 布局骨架

```
┌──────────────────────────────────────────────────────────────┐
│ TopBar  56px（槽位 3 = "平台控制台"文本，槽位 4 搜索框隐藏）      │
├───────────────┬──────────────────────────────────────────────┤
│ 平台侧栏        │ Content（最大 1280px，全宽，左对齐不居中窄栏）    │
│ 240px          │ ┌──────────────────────────────────────────┐ │
│ （折叠 → 48px） │ │ PageHeader（标题 + 说明 + 主操作）           │ │
│                │ ├──────────────────────────────────────────┤ │
│ 概览            │ │ Body（唯一滚动区）                         │ │
│ 组织            │ │                                            │ │
│ 用户            │ │                                            │ │
│ 审计            │ │                                            │ │
│ 管理员          │ │                                            │ │
└───────────────┴──────────────────────────────────────────────┘
```

```scss
// features/sys/sys-shell.component.scss —— 只覆盖两个变量，其余复用 .scr-shell
.scr-shell.is-sys {
  --scr-sidenav-w: 240px;          // 主应用 280px；/sys 收窄给表格让宽度
  --scr-content-max: 1280px;       // 内容区硬上限，超出居中留白
}
.scr-sys-content {
  max-width: var(--scr-content-max);
  padding: var(--scr-space-6) var(--scr-space-6) var(--scr-space-16);
  // 注意：不是 760px 窄栏。管理型页面若用窄栏，表格必然横向滚动（3.1）
}
```

| 项 | 规格 |
| --- | --- |
| 顶栏 | 56px，`position: fixed` 语义由 Grid 行承载（不随内容滚动），槽位差异见 3.2 |
| 侧栏 | 240px 常驻；折叠后 48px 图标态，由顶栏槽位 2 的同一颗按钮控制（3.3） |
| 内容区 | 最大 1280px，`width: 100%`，左对齐；**不做 760px 阅读栏**，也不做居中窄栏 |
| 边界 | 正文左右 `--scr-space-6`(24px)；卡片间距 `--scr-space-4`(16px)；区块间距 `--scr-space-8`(32px) |
| 页头 | 每个 `/sys` 页面必须有 `PageHeader`：H1（`--scr-text-2xl`）+ 一句说明 + 右侧主操作；**不显示**面包屑下的"页面操作区"（那是页面主界面的编辑/分享/导出按钮组，与平台控制台无关） |
| 滚动 | 只有 `Body` 滚动；`PageHeader` 不吸顶（与主应用页头一致），侧栏与顶栏固定 |
| 无页面树 | **不渲染** `PageTree`、不渲染空间头、不渲染组织级导航；侧栏只有 5 个平台入口 |
| 无面包屑 | 平台控制台**不用** `Breadcrumb` 组件（层级只有 1–2 级，用 `PageHeader` 标题 + 返回链接表达，见 3.3.1.4）；例外见 3.4 的 `/sys` 面包屑规则（组织详情页用） |

#### 3.3.1.2 平台侧栏（5 项）

顺序固定，不因权限或数据增减：

| # | 标签 | 路由 | 图标 | 计数徽标 |
| --- | --- | --- | --- | --- |
| 1 | 概览 | `/sys` | `dashboard` | 无 |
| 2 | 组织 | `/sys/orgs` | `domain` | 待处置组织数（仅 `pendingOrgCount > 0` 时显示，规则见下） |
| 3 | 用户 | `/sys/users` | `group` | 无 |
| 4 | 审计 | `/sys/audit` | `receipt_long` | 无 |
| 5 | 管理员 | `/sys/admins` | `shield_person` | 无 |

**计数徽标的唯一规则**：只有**「组织」项**在概览返回 `pendingOrgCount > 0` 时显示一枚徽标，内容为该数字（>99 显示 `99+`），底色 `--scr-warning-bg`、文字 `--scr-warning-600`、`--scr-radius-full`、高 18px、水平内边距 6px、`--scr-text-xs`；`aria-label="待处置组织 {n} 个"`。**其余四项不显示徽标**——不要给「用户」「审计」加"总数"徽标，数字会一直变且没有行动含义（与 1.7.5 "数据量无上限不给数字"同源）。`pendingOrgCount === 0` 时徽标不渲染（不是渲染 0）。

**交互与可访问性**：

- 每项为 `<a routerLink>` + `routerLinkActive="is-active"`，当前项底色 `--scr-brand-50`、文字 `--scr-brand-700`、左侧 2px `--scr-brand-600` 竖条，并置 `aria-current="page"`。
- 行高 40px，图标 20px + 文字 `--scr-text-base`，图标与文字间距 `--scr-space-3`。
- 键盘：`↑/↓` 在同组内移动焦点（`role="navigation"` + 一组 `<a>`，允许 Tab 逐个通过即可，不强制 roving tabindex）；`Enter` 进入；焦点环 `--scr-border-focus` + `outline-offset: 2px`（6.6，禁止 `outline: none`）。
- 折叠为 48px 时只显示图标，`MatTooltip` 显示中文标签，`aria-label` 与 tooltip 一致（7.6）。

#### 3.3.1.3 概览页（#52 `/sys`）

组件：`SysOverviewPageComponent`（`scr-sys-overview-page`），数据一次请求 `GET /sys/overview`，用 `resource` 建模（1.5），整页套 `StateViewComponent`。

**4 个指标卡**（一行 4 个，`display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: var(--scr-space-4)`；`<1200px` 两列、`<768px` 单列）：

| 卡 | 字段 | 展示 | 说明 |
| --- | --- | --- | --- |
| 组织总数 | `orgCount` | 大数字（`--scr-text-2xl`，`tabular-nums`）+ 下方「其中 {activeOrgCount} 个活跃」 | 活跃 = 状态 `Active` |
| 活跃用户 | `activeUserCount` | 大数字 + 下方「近 30 天有登录」 | — |
| 页面总数 | `pageCount` | 大数字 + 下方「跨全部组织」 | — |
| 近 24h 平台动作 | `platformActionCount24h` | 大数字 + 下方「平台级 + 跨组织写操作」 | 与 #56 审计同源 |

- 卡片规格：`--scr-n-0` 底、`--scr-border-hairline`、`--scr-radius-md`、内边距 `--scr-space-5`、**无阴影**（4.7 层级约定：静态卡片不加阴影）。标题 `--scr-text-sm` + `--scr-n-600`，数字 `--scr-text-2xl` + `--scr-n-900`，脚注 `--scr-text-xs` + `--scr-n-500`。
- **数据截至时间标注**：概览数据为 **T+1** 汇总，`PageHeader` 下方固定一行小字「数据截至 {asOf}（每日汇总，非实时）」，`asOf` 取响应里的 `asOf` 字段，用 `formatDateTime` 管道（1.7.4），**不显示"刚刚"这类相对时间**（会让人误以为是实时数）。标签位置固定，任何指标卡内不再重复标注。
- 四项任一为 `null`（后端未就绪）时显示「—」并在该卡右上角加 `MatTooltip`「该指标暂不可用」，**不显示 0**（0 与"未知"必须区分）。
- 同一响应另含 `pendingOrgCount`（待处置组织数）与 `asOf`：`pendingOrgCount` **只**供侧栏「组织」徽标使用（3.3.1.2），**不**做成第 5 张指标卡；`asOf` 只用于上面那行"数据截至"标注。

**2 个列表**（上下排列，各占整行）：

| 列表 | 数据源（同 `GET /sys/overview` 内联） | 列 / 结构 | 空态 | 底部动作 |
| --- | --- | --- | --- | --- |
| 待处置组织 | `pendingOrganizations[]`（最多 5 条 + `totalCount`） | 组织名 + `orgKey`（等宽小字）、状态徽标（`Suspended` / `Provisioning` / `ReadOnly`）、停留时长（相对时间）、操作「查看」→ `/sys/orgs/{orgKey}` | 「没有待处置的组织」+ 说明「状态为暂停、只读或初始化中的组织会出现在这里」 | 「查看全部组织」→ `/sys/orgs`（**不带状态筛选**：「待处置」是三种状态的并集，#53 的 `status` 参数是单值，无法表达；进入后由用户按需筛选） |
| 最近平台动作 | `recentPlatformActions[]`（最多 8 条） | 时间（相对 + `title` 绝对）、操作人显示名、动作（中文，后端 `actionLabel` 直出）、目标组织名、对象（页面/空间标题，无则「—」） | 「还没有平台动作」+ 说明「平台级的组织暂停、恢复、管理员授予等操作会记录在这里」 | 「打开全平台审计」→ `/sys/audit` |

- 两个列表容器复用「卡片 + 表头 + 行」的表格视觉（`--scr-n-100` 表头、行高 44px、`--scr-border-hairline` 分隔），**不引入新表格视觉**，仅列数更少（5.8 / 6.1 的三态与空态规则照用）。
- 状态徽标：`Suspended` → `--scr-danger-bg` + `--scr-danger-600`「已暂停」；`ReadOnly` → `--scr-n-100` + `--scr-n-600`「只读」；`Provisioning` → `--scr-accent-300` 底 + `--scr-n-800` 字「初始化中」；`Active` → `--scr-success-bg` + `--scr-success-600`「活跃」。**颜色不得作为唯一信号**（6.6），徽标必须带文字。

#### 3.3.1.4 组织列表（#53 `/sys/orgs`）

组件：`SysOrgListPageComponent`（`scr-sys-org-list-page`）。请求 `GET /sys/orgs?query=&status=&cursor=&size=&withTotal=true`（首页带 `withTotal=true`，后续页不带）。

**筛选区**（`PageHeader` 下方一行，`display: flex; gap: var(--scr-space-3); align-items: center`）：

- 搜索框：`MatInput` + 搜索图标，占位「搜索组织名或 orgKey」，输入防抖 200ms（3.2 搜索框同规则），失焦不清空。
- 状态筛选：`MatSelect`，选项固定为「全部 / 活跃 / 已暂停 / 只读 / 初始化中」（值为空 / `Active` / `Suspended` / `ReadOnly` / `Provisioning`），默认「全部」。
- 右侧计数文案：「共 {totalCount} 个组织」——仅 `withTotal=true` 的首页有；`totalIsExact === false` 时改「约 {totalCount} 个组织」。筛选变化时**重置游标回到第一页**（1.7.5）。
- 筛选条件为空却结果为空 → 空态「没有匹配的组织」+「清除筛选」；无任何组织 → 「还没有组织」。

**表格列**（`MatTable`，`--scr-content-max` 全宽）：

| 列 | 内容 | 宽度 / 对齐 |
| --- | --- | --- |
| 组织 | 组织名（`--scr-text-base` 500）+ 下一行 `orgKey`（`--scr-font-mono`、`--scr-text-xs`、`--scr-n-500`）；`isPlatformDefault === true` 时组织名后紧跟 `DefaultOrgBadge`「平台默认组织」（5.10.1） | 弹性，最小 220px |
| 状态 | 状态徽标（同 3.3.1.3 的映射） | 96px |
| 成员数 | 数字，`tabular-nums` | 88px，右对齐 |
| 页面数 | 数字，`tabular-nums` | 88px，右对齐 |
| 创建时间 | `YYYY-MM-DD`，`title` 给完整时间 | 120px |
| 操作 | 「进入组织」`text` 按钮 + 「暂停」/「恢复」`text` 按钮（按当前状态二选一） | 160px，右对齐 |

- **进入组织**：`routerLink="/o/{orgKey}/home"`，走正常 `orgGuard`（系统管理员放行），进入后立即显示 3.4.1 的常驻横幅。
- **暂停 / 恢复**：本页不弹原因输入框，也不在这里执行暂停——暂停必须在 #54 组织详情的危险区完成（需填原因 + 二次确认，3.3.1.5）。因此这里的「暂停」按钮是**导航动作**（普通 `<button>` + `Router.navigate(['/sys/orgs', orgKey], { fragment: 'danger' })`，不用 `routerLink`，因为需要同时设置 fragment 与聚焦），跳到详情页危险区并把焦点放到「暂停组织」按钮上；「恢复」同理。这样避免在本页出现"半套确认流程"（列表页点一下就直接暂停是最容易漏掉二次确认的写法）。按钮文案与 `aria-label` 一致（7.6）。
- `Suspended` 行整行不置灰（仍可进入、可查看详情），只有「暂停」按钮换成「恢复」。

**分页**：**只有「加载更多」**（1.7.5 的两种形态之一），表格底部居中的 `outlined` 按钮，文案「加载更多」；`hasMore === false` 时按钮消失并显示 `--scr-text-xs` 的「已显示全部 {totalCount} 个组织」。**禁止**页码导航器、**禁止**无限滚动（表格滚动容器里无限滚动会让"到底"不可判定）。加载中按钮内嵌 12px 不确定指示器并禁用。

#### 3.3.1.5 组织详情（#54 `/sys/orgs/:orgKey`）

组件：`SysOrgDetailPageComponent`（`scr-sys-org-detail-page`）。路由参数 `orgKey` 经 `withComponentInputBinding()` 绑定到 `input()`（8.1-6），**不要**读 `route.snapshot`。数据 `GET /sys/orgs/{orgKey}`。

自上而下六块：

1. **页头**：`PageHeader`，H1 = 组织名，副标题 = `orgKey`（等宽）+ 状态徽标；若 `isPlatformDefault === true`，状态徽标后紧跟 `DefaultOrgBadge`「平台默认组织」（5.10.1）；左侧「返回组织列表」文字按钮（`←` 图标 + 文字，`routerLink="/sys/orgs"`）；右侧「进入组织」`filled` 按钮 → `/o/{orgKey}/home`。
2. **元信息卡**：两列 `dl` 网格（`grid-template-columns: 160px 1fr`），字段固定为：组织名、`orgKey`、状态、**平台默认组织（是 / 否）**、创建时间、创建者（显示名 + 邮箱）、成员数、空间数、页面数、当前保留期（`retentionDays` 天）、数据库就绪时间（`provisionedAt`，未就绪显示「—」）。**不显示**任何用量/容量类字段（v2.2 已移除配额功能）。
3. **统计卡**：三张小卡并排（成员 / 空间 / 页面），规格同 3.3.1.3 指标卡；数字 `tabular-nums`；下方小字给出「近 30 天新增 {n}」若响应提供，否则只显示总数。
4. **最近平台审计表**：标题「最近平台审计」+ 右侧「查看该组织全部审计」→ `/sys/audit?orgKey={orgKey}`；列同 3.3.1.7（时间 / 操作人 / 动作 / 对象 / IP），最多 10 行，无分页；空态「该组织还没有平台级审计记录」+ 说明「平台管理员对该组织的操作会记录在这里」。
5. **平台默认组织区（v2.3 新增，位于危险区之前）**：标题「平台默认组织」+ 当前值（`isPlatformDefault` 为真时渲染 `DefaultOrgBadge`「平台默认组织」，否则「否」）；说明「新注册用户会自动加入这个组织，并进入它的默认空间。」；右侧「设为平台默认组织」`outlined` 按钮，已是默认时 `disabled` + `MatTooltip`「已是平台默认组织」。
   - **禁用条件**：组织状态为 `Provisioning` / `Suspended` 时按钮 `disabled` + tooltip「初始化中 / 已暂停的组织不能设为平台默认组织」；`ReadOnly` 允许设置。
   - **确认流程**：`MatDialog`（宽 480px）→ 标题「将 {组织名} 设为平台默认组织？」→ 正文「新注册用户会自动加入这个组织，并进入它的默认空间。此操作会影响所有新用户。」→ 必填原因（textarea，2–200 字）→ 勾选框「我确认将 {组织名} 设为平台默认组织」→ `[取消]`（默认焦点）/ `[设为平台默认组织]`（原因 <2 字或未勾选时 `disabled`）→ `POST /sys/orgs/{orgKey}/set-default { reason }`。
   - 成功：关对话框 → `GET /sys/orgs/{orgKey}` 刷新 → Toast「已将 {组织名} 设为平台默认组织」→ 徽标就地切换。失败：对话框保持打开、保留原因，按 6.1 分档（409/403 就地 Toast）。
   - **前端不推断**：不通过"组织创建时间最早""成员最多"等启发式判断平台默认组织；只认接口的 `isPlatformDefault`。
6. **危险区**（`id="danger"`，页面最后一块，`--scr-danger-600` 1px 边框 + `--scr-danger-bg` 极浅底，标题 `--scr-text-lg` + `--scr-danger-600`）：

| 当前状态 | 危险区内容 |
| --- | --- |
| `Active` / `Provisioning` / `ReadOnly` | 标题「暂停组织」；说明「暂停后该组织全部成员只能读取，所有写操作会被拒绝；恢复需在平台控制台操作。」；按钮「暂停组织」（`--scr-danger-600` 实心，仅此一处可用实心红按钮，因为它是破坏性主操作且位于隔离的危险区内） |
| `Suspended` | 标题「恢复组织」；说明「恢复后该组织成员可正常读写。」；按钮「恢复组织」（`outlined`，`--scr-brand-600`） |

**暂停流程（必须两步，缺一即不合格）**：

```
点「暂停组织」
  → 打开 MatDialog（宽 480px）：
     标题「暂停组织 {组织名}？」
     正文：暂停后 {memberCount} 名成员只能读取，所有写操作会被拒绝。恢复需再次进入本页操作。
     必填输入：暂停原因（MatInput textarea，2–200 字，占位「例如：欠费、违规内容、安全事件」）
     二次确认：勾选框「我确认暂停该组织的全部写操作」
     按钮：[取消]（默认焦点） [暂停组织]（危险色；原因 <2 字 或 未勾选 时 disabled）
  → 提交 POST /sys/orgs/{orgKey}/suspend { reason }
  → 200：关闭对话框 → 刷新详情 → Toast「已暂停 {组织名}」→ 状态徽标变「已暂停」
  → 失败：对话框**保持打开**、保留已填内容，按 6.1 分档（409/403 就地 Toast，见 3.3.1.8）
```

- 恢复**不需要**填原因，但同样二次确认（对话框只有一句后果说明 + 两个按钮）。
- 提交中按钮内嵌指示器、文案变「正在暂停…」，按钮禁用但不隐藏（6.1 进度型操作）。
- **禁止**在本页用"直接改状态徽标"做乐观更新（6.2：组织状态变更属禁止乐观更新的操作）。

#### 3.3.1.6 全平台用户（#55 `/sys/users`）

组件：`SysUserListPageComponent`（`scr-sys-user-list-page`）。列表 `GET /sys/users?query=&status=&cursor=&size=`（**不带 `withTotal`**：用户量无上限且 PRD 未要求数字，1.7.5 的分界线）。

**筛选区**：搜索框（占位「搜索显示名或邮箱」，防抖 200ms）+ 状态筛选（全部 / 活跃 / 已停用）+ 右侧说明文字「停用后该用户无法登录，已有会话需另行强制下线」。**不给**「共 N 人」——与 1.7.5 一致，此列表不算总数。

**表格列**：

| 列 | 内容 | 备注 |
| --- | --- | --- |
| 用户 | 头像（24px）+ 显示名（主）+ 邮箱（`--scr-text-xs`、`--scr-n-500`） | 弹性，最小 240px |
| 状态 | 「活跃」`success` 徽标 / 「已停用」`n-100` 底 + `n-600` 字 | 文字必需（6.6） |
| 所属组织数 | 数字，`tabular-nums`；>0 时悬停 `MatTooltip` 列出前 5 个组织名 | 88px，右对齐 |
| 最近登录 | 相对时间 + `title` 绝对时间；从未登录显示「从未登录」 | 140px |
| 操作 | 「停用」或「启用」（按状态二选一）+ 「强制下线」 | 200px，右对齐 |

- **停用**：二次确认对话框，必须写清影响——标题「停用 {显示名}？」正文「停用后该用户无法登录，其所有会话在 5 分钟内失效。已发布的内容不受影响。」+ 勾选框「我确认停用该账号」+ 按钮 `[取消]`（默认焦点）/ `[停用账号]`（危险色，未勾选时禁用）。提交 `POST /sys/users/{userId}/disable`。
- **启用**：单按钮直接提交 `POST /sys/users/{userId}/enable`，Toast「已启用 {显示名}」；不弹确认（可逆且无破坏性）。
- **强制下线**：`POST /sys/users/{userId}/revoke-sessions`，二次确认（「将立即结束该用户在所有设备上的会话，需重新登录。」），成功后 Toast「已强制下线」。
- 三个动作成功后**只刷新该行**（重新取该行或局部 patch 列表项），不要整表重拉——会丢滚动位置与筛选态。
- 已停用行的「停用」按钮不渲染（渲染「启用」），**不是**禁用置灰后点击报错。

#### 3.3.1.7 全平台审计（#56 `/sys/audit`）

组件：`SysAuditPageComponent`（`scr-sys-audit-page`）。列表 `GET /sys/audit-logs?withTotal=true`（合规页，属 1.7.5 中"需要总数"的一类）。

**筛选区**（一行，可换行）：时间范围（`MatDatepicker` 起止，默认近 7 天）、操作人（搜索选择，复用 `UserGroupPicker` 的 `member` 模式但**跨组织**——平台审计的操作人是平台用户，须用 `/sys/users` 的检索结果，不得走组织成员接口）、动作（`MatSelect`，选项由响应 `actions[]` 提供，不自造枚举）、目标组织（搜索选择，来自 `/sys/orgs`）。右下角「重置筛选」文字按钮。

**表格列**：时间（绝对 `YYYY-MM-DD HH:mm:ss`，等宽）/ 操作人（显示名）/ 动作（后端 `actionLabel` 中文直出）/ 目标组织（组织名 + `orgKey` 小字，平台级动作为「—」）/ 对象（页面或空间标题，无则「—」）/ IP。列顺序固定；「对象」可点则跳对应页面（仅当有权限时后端给 `targetUrl`，前端不自拼路径）。

**CSV 导出（202 + 进度，必须按此实现）**：

```
点「导出 CSV」
  → POST /sys/audit-logs/export { filter: { from, to, actorId, action, orgKey } }
  → 202 { taskId }
  → 按钮原地变「正在生成…」（禁用 + 内嵌指示器），按 1.5s 间隔轮询 GET /exports/{taskId}
      ├─ status: "running"  → 继续轮询；显示「已生成 {n} 条」若响应带 progress
      ├─ status: "succeeded" → 停止轮询；按钮恢复；自动触发下载并 Toast「导出完成，共 {n} 条」
      └─ status: "failed"    → 停止轮询；Toast 后端 message + 「重试」动作（不自动重试）
  → 轮询超过 60 次（约 90s）→ 停止轮询，提示「导出耗时较长，可稍后在通知中获取」并保留 taskId
```

- 导出**不阻塞**页面其它操作；离开页面时必须清定时器（8.1-22）并在 `ngOnDestroy` 里停止轮询。
- 导出的是**当前筛选条件**的结果集，不是当前页；因此在请求里带完整筛选而非 `cursor`。
- `GET /exports/{taskId}` 与 #40 组织审计复用同一端点，**不新增** `/sys/exports/*`。

#### 3.3.1.8 管理员名单（#57 `/sys/admins`）

组件：`SysAdminListPageComponent`（`scr-sys-admin-list-page`）。`GET /sys/admins`，不分页（人数极少，属"有天然上限"；若后端仍返回 `CursorPage`，按 `hasMore` 处理但不显示总数）。

**表格列**：用户（头像 + 显示名 + 邮箱）/ 授予人（显示名）/ 授予时间（绝对时间）/ 状态（「正常」`success` 徽标；「待激活」当 `isPending` 为真时 `n-100` 底 + `n-600` 字）/ 操作（「撤销」`text` 危险色）。

**授予**（右上角 `filled` 主按钮「授予管理员」）：

```
点「授予管理员」
  → MatDialog 480px：
     标题「授予系统管理员」
     用户：搜索选择（占位「输入显示名或邮箱」；候选来自 GET /sys/users，每项显示头像 + 名称 + 邮箱 + 所属组织数）
     原因：必填 textarea，2–200 字，占位「例如：平台运维轮值」
     说明条（info 语义）：系统管理员可访问全部组织的全部内容，其所有操作都会写入平台审计。
     按钮：[取消] [授予]（未选用户或原因 <2 字时 disabled）
  → POST /sys/admins { userId, reason }
  → 200：关闭对话框 → 刷新名单 → Toast「已授予 {显示名} 系统管理员」
  → 失败：对话框保持打开、保留输入（6.1）
```

**撤销**：

- 二次确认对话框：「撤销 {显示名} 的系统管理员身份？」正文写清「撤销后该用户立即失去平台控制台访问权与全部组织的跨组织访问权。已有会话中的平台权限在其令牌刷新后失效。」。按钮 `[取消]`（默认焦点）/ `[撤销]`（危险色）。
- `DELETE /sys/admins/{userId}`，成功 Toast「已撤销 {显示名} 的系统管理员」。

**最后一人与自我撤销的保护（必须前端先禁用，不靠后端报错兜底）**：

| 场景 | 按钮状态 | 展示的原因（同屏可见，不是藏在 tooltip 里） |
| --- | --- | --- |
| 该行是名单中**唯一**一条（`total === 1` 或列表长度 1） | 「撤销」`disabled` | 行内小字「至少保留一名系统管理员」（`--scr-text-xs`、`--scr-n-500`） |
| 该行是**当前登录用户**（`userId === me.userId`） | 「撤销」`disabled` | 行内小字「不能撤销自己的系统管理员身份」 |
| 同时命中两条 | 取**先命中**者（最后一人优先），只显示一句 | 同上 |
| 其它 | 「撤销」可用 | — |

- 禁用态必须带 `MatTooltip` 说明同一句原因，且 `aria-disabled="true"` + 该行原因文字同时存在——**不能**只靠 tooltip（6.6：颜色/hover 不是唯一信号）。
- 若后端仍返回 `LAST_SYSADMIN_REMOVAL` / `SYSADMIN_SELF_REVOKE`（例如两人同时操作、前端数据陈旧），按 6.1 处理：**就地 Toast 展示后端 `message`，且保持对话框打开、保留输入，刷新名单**；不跳页、不清空。
- 「当前登录用户」判定**只**用 `AuthService` 的 `me.userId` 与行 `userId` 比较，不要用显示名或邮箱（同名/改邮箱会误判）。

#### 3.3.1.9 三态与错误分流（6 页统一）

| 状态 | 规格 |
| --- | --- |
| 加载 | 全部用 `StateViewComponent` 的骨架，不用居中 spinner（6.1）：概览 = `skeleton="detail"`（4 卡 + 2 表）；组织列表 / 用户列表 / 审计 = `skeleton="table"`；组织详情 = `skeleton="detail"`；管理员名单 = `skeleton="table"`。骨架行数按 6.1 固定值（表格 6 行、详情 3 段），不按真实条数生成 |
| 空态 | 每个列表单独给 `emptyTitle` / `emptyHint`，文案见各小节；**必须有区分的"无数据"与"筛选后为空"**（6.1），后者带「清除筛选」 |
| 错误 | 一律经 `ErrorPresenter.present()`：整页 5xx / 网络断开给区域错误态 + 「重试」（`StateViewComponent.retry`），正文用后端 `message`；列表内单条动作失败（暂停、停用、授予）走 Toast + 保持弹窗，不整页降级 |
| A 档落点 | `SYSADMIN_REQUIRED`(403) → 清用户快照 → `/o/:orgKey/forbidden`（#48）；`LAST_SYSADMIN_REMOVAL`(409) / `SYSADMIN_SELF_REVOKE`(409) → 就地 Toast + 保持弹窗（见 6.1、附录 B.3） |
| 分页错误 | 列表带 `cursor` 时收到 `400 INVALID_CURSOR` → 按"筛选已失效"清空游标回第一页并整段重拉，**不静默重试**（1.7.5），文案用后端 `message` |

**禁止**：为 `/sys` 单独造一套 toast / 三态 / 空态组件（1.4、6.1），也**禁止**在这 6 个页面里写 `*ngIf="loading"` 三分支（8.1-8）。

### 3.4 内容区与面包屑

**面包屑规格**：

- 高度 40px，粘顶，左侧对齐正文容器左边缘。
- 层级：`空间名 / 祖先页 / … / 当前页`。空间名可点击（跳空间首页），祖先页可点击（跳对应页面），当前页为纯文本且 `aria-current="page"`。
- 超过 4 级时折叠中间层级为 `⋯` 菜单（点击展开被折叠的层级），**首位（空间）与末位（当前页）永不折叠**。
- 面包屑**只读**，不允许就地编辑（重命名走页面菜单）。
- 已归档空间在面包屑前加「已归档」徽标；只读页面加「只读」标识。
- 移动端（<768px）面包屑退化为「返回上一级」按钮 + 当前页标题，不显示完整路径。

**`/sys` 下的面包屑规则（v2.2 新增）**：

| 页面 | 面包屑 |
| --- | --- |
| `/sys`、`/sys/orgs`、`/sys/users`、`/sys/audit`、`/sys/admins` | 不渲染面包屑（层级仅 1 级，由 `PageHeader` 标题表达，见 3.3.1.1） |
| `/sys/orgs/:orgKey` | **平台控制台 / 组织 / {组织名}**：首项固定为文本「平台控制台」（`routerLink="/sys"`，**永不折叠、永不省略**），次项「组织」（`routerLink="/sys/orgs"`），末项 `{组织名}` 为纯文本 + `aria-current="page"`。组织名过长时**只省略末项**（`max-width` 240px + `title` 给全名），前两项不省略 |

- 首项固定为「平台控制台」意味着它**不走** 4 级折叠逻辑（3.4 上文的 `⋯` 折叠只适用于组织内的空间/页面层级），也不显示空间名。
- 系统管理员进入 `/o/:orgKey/*` 后，面包屑**回到**上文的组织内规则（`空间名 / 祖先页 / … / 当前页`），并把首项的空间名替换为组织名 + `SysAdminBadge`（见 3.4.1）；**不把**「平台控制台」塞进组织内路径——两条路径互不混排。

**页头 PageHeader**（可选区块，出现在页面主界面、空间首页、搜索结果页等）：

| 元素 | 规则 |
| --- | --- |
| 标题 | H1 层级，`--scr-text-3xl`，编辑态由编辑器承载标题块，页头标题在编辑时隐藏避免双标题 |
| 状态徽标 | 取页面属性 `status`（草稿/评审中/已发布/已废弃），色见 4.3 语义色 |
| 元信息行 | 创建者头像 + 名称、最后更新相对时间、字数、版本号 |
| 操作区 | 右侧按钮组：编辑、分享/复制链接、导出、收藏星标、`⋯` 更多菜单 |
| 更多菜单项 | 重命名、移动到其他空间、复制页面、移动子页面、页面权限、版本历史、附件、导出、删除（危险项置底带红色）。**页面不单独归档**：归档是空间级动作，页面归档为 S 级功能，**本期菜单不显示「归档（S）」入口**（02 v2.1 §3.8.2e） |

**按钮优先级呈现**：主操作（编辑）用 `filled` 按钮；次操作（收藏、导出）用 `text` 或 `outlined`；危险操作（删除）只用文字红色，不用实心红按钮占据视觉权重。

#### 3.4.1 系统管理员在组织内的视图规格（v2.2 新增）

系统管理员进入任一 `/o/:orgKey/*` 时，界面必须**同时满足**两件事：让他随时知道"我现在是越权视角"、让所有人能从审计上追溯这次访问。这靠一个常驻横幅 + 一个徽标，不靠额外弹窗打断。

**A. 常驻横幅 `SysAdminBanner`（位置固定在面包屑下方）**

```
┌────────────────────────────────────────────────────────────────────────────┐
│ [盾形图标] [系统管理员视图]  你正以平台管理员身份访问「{组织名}」，本次访问与所有操作都会写入平台审计。   [退出到平台控制台] │
└────────────────────────────────────────────────────────────────────────────┘
```

| 项 | 规格 |
| --- | --- |
| 触发条件 | 仅 `isSystemAdmin === true` **且**当前路由在 `/o/:orgKey/*` 下（`/sys/*` 与 `/orgs`、`/auth/*` 不显示） |
| 位置 | `Breadcrumb` 之下、`PageHeader` 之上，占满内容区宽度；在 `Body` 的滚动流内 |
| **不吸顶** | **随内容一起滚动**（`position: static`），**不得** `sticky`——它不遮挡吸顶的面包屑、编辑器工具栏等元素；页面滚动到下方时横幅自然离屏 |
| 高度 | 内容自适应，最小 44px；左右内边距 `--scr-space-4`，上下 `--scr-space-2` |
| 配色 | **info 语义，不用 danger**：底色 `--scr-brand-50`、左侧 3px `--scr-brand-600` 竖条、文字 `--scr-n-800`、图标 `--scr-brand-600`。**禁止**用 `--scr-danger-*`（这不是错误或危险状态，是权限来源说明） |
| 左侧图标 | 盾形，20px，`aria-hidden="true"`（语义由文字承载） |
| 徽标 | `SysAdminBadge`（见 5.9.2），文案「系统管理员视图」，紧跟图标之后 |
| 文案 | 固定句式：「你正以平台管理员身份访问「{组织名}」，本次访问与所有操作都会写入平台审计。」组织名取 `OrgContextService` 的展示名；**不出现**组织 ID 或 `orgKey` |
| 右侧动作 | 「退出到平台控制台」`text` 按钮（`--scr-brand-700`），`routerLink="/sys"`；`aria-label` 与可见文案一致 |
| 可关闭性 | **不可关闭**（无 `×`）。它表达的是当前权限状态，关掉就会让人忘记自己在越权视角 |
| 语义 | 容器 `role="note"`（不是 `alert`：不打断、不需要播报优先级）；若页面在进入时曾因权限被拦，才改用 `role="status"` |

**B. 徽标 `SysAdminBadge` 的其它落位**

- 面包屑首项（组织名）之后紧跟一枚 `SysAdminBadge`（`size="sm"`），替代普通成员看到的"空间名"位置的语义提示；
- 成员列表、权限面板、@ 候选、`UserGroupPicker` 结果里**不出现**该徽标——因为系统管理员根本不在这些列表中（见 C）；
- 组织设置页的角色说明区若展示"当前你的角色"，显示为「系统管理员（平台级，非本组织成员）」，而不是「Admin」。

**C. 权限渲染规则（三条，都得实现）**

1. **按"有全部权限"渲染**：系统管理员在组织内所有按钮、菜单项、入口均**可见且可用**（编辑、发布、删除、权限、归档、成员管理、组织设置、回收站……），不出现"你无权操作"的降级。实现上**不写** `if (isSystemAdmin) canEdit = true`，而是使用后端在每个响应里下发的 `can` 字段（`can: { view, edit, comment, manage, admin }`）——后端对系统管理员返回全 `true`，前端照常消费（8.2 N38）。
2. **组织生命周期的写禁用（优先级高于第 1 条）**：组织处于 `ReadOnly` 或 `Suspended` 时，**所有写操作按钮一律 `disabled`**，并在按钮上挂 `MatTooltip`「组织处于只读状态，请先在平台控制台恢复」/「组织处于暂停状态，请先在平台控制台恢复」；同时在页面顶部（`SysAdminBanner` 之下）追加一条只读提示条（`--scr-n-100` 底 + `--scr-n-600` 文字 + 「只读」标识，按 4.3 的「只读」映射）。**读操作不受影响**（可看内容、可导出、可搜索）。
   - `Provisioning`：组织尚无内容，进任何 `/o/:orgKey/*` 业务页都按 6.1 的 `ORG_UNAVAILABLE` + `details.state=PROVISIONING` 处理，整页跳到 #51 等待态（系统管理员也不例外，**不给**"跳过等待直接看空库"的入口）。平台侧对该组织的操作在 `/sys/orgs/{orgKey}` 进行。
   - 禁用态必须带可见原因（tooltip + 顶部只读条双保险），**不靠**点击后报 403。
3. **不接管组织成员身份**：系统管理员的动作以"平台管理员"身份落在**平台审计**（#56），组织内审计（#40）记录的是组织成员的动作。前端不需要为此做额外请求，但**不得**在成员列表里给他插入一行、**不得**在"最近更新/操作人"里把他的显示名当作组织成员展示（若后端返回 `actorType: 'SysAdmin'`，展示为「平台管理员」+ `SysAdminBadge`）。

**D. 成员列表、权限面板、@ 候选的排除（必须显式实现）**

| 位置 | 规则 |
| --- | --- |
| 成员管理（#36） | 系统管理员**不出现在成员列表**、不计入"共 N 名成员"、不可被分配组织角色；页面上不为他渲染任何行 |
| 权限面板（5.4 页面权限 / 空间权限） | 主体候选（`UserGroupPicker`）中**不出现**系统管理员；已存在的历史授权若指向他，按 `stale: true` 渲染「已失效」+「清理」（5.4.2），**不要**静默隐藏成"没有这条" |
| @ 提及（5.3.4） | 候选只有当前组织成员与组，系统管理员不在其中；**不提供**"提及平台管理员"这类入口 |
| 通知（#33 / #44） | 系统管理员不接收任何组织通知。**顶栏槽位 5 在 `/o/:orgKey/*` 下照常显示**（3.2 只规定槽位 3、4 在 `/sys` 下的差异，不改铃铛）；点击进入的是他**自己的**通知列表，通常为空，空态文案用 7.5 的「暂无通知」，**不要**为此造一个"平台管理员无通知"的特例文案。在 `/sys/*` 下铃铛同样显示，点击给 Toast「平台控制台没有通知中心」 |
| 邀请/添加成员 | 邀请输入框里输入系统管理员的邮箱，后端返回 `MEMBERSHIP_EXISTS` 或明确拒绝；前端不特判，按 6.1 B 档行级提示处理 |

**E. 退出路径**

- 「退出到平台控制台」→ `/sys`（#52），不经过组织上下文清理以外的任何中间页；
- 系统管理员从 `/sys` 进入某组织后按浏览器后退，回到 `/sys` 时横幅必须消失（横幅挂载在 `/o/:orgKey/*` 的 shell 上，不在 `AppComponent` 上）；
- **禁止**在横幅上放"以普通成员身份查看"开关——系统管理员没有成员身份，不存在这种切换（8.2 N37）。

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

`/sys/*` 的响应式只需一条额外规则：管理表格在 `<1200px` 允许**横向滚动**（与 6.5 的表格规则一致），**不折行成卡片**；`<1024px` 平台控制台仍可**读写**（它不是编辑器，不受"<1024px 只读"约束），但侧栏折叠为图标态、概览指标卡降为两列。

### 3.6 默认组织与默认空间入口规格（v2.3 新增，可直接实现）

本节只规定「入口与流程」，不改任何视觉 token、既有组件视觉与既有交互状态机。所有颜色/间距/圆角一律取第 4 节的 `--scr-*` 变量；所有界面文案取 `src/assets/i18n/zh-CN.json`（键名与中文见 7.4），模板里不写中文字面量（8.1-12）。

#### 3.6.1 解析顺序（三处入口共用）

**触发点只有三个**：登录成功、根路径 `/`、`**` 兜底。三者都必须调 2.4 的 `defaultHomeResolver`，**不得**各写一套。

> #4 `/auth/welcome` 是**第四个**消费同一接口的入口（注册验证成功后进入），但它有独立的欢迎页与 1.5s 停留（3.6.2），**不走** `DefaultHomeRedirect`；两者共用 `GET /me/home` 与同一套"失败回 `/orgs`"语义。

```
① GET /me/home
   ├─ 200 { orgKey, spaceKey } 且 spaceKey 非空
   │     → router.navigateByUrl(`/o/${orgKey}/spaces/${spaceKey}`)
   ├─ 200 { orgKey, spaceKey: null }
   │     → /o/{orgKey}/home（#11 组织主页）
   └─ 失败（网络 / 5xx / 401 已由拦截器处理 / 无默认组织）
         → /orgs（#9，页顶提示「请选择要进入的组织」）
② 解析期间显示 DefaultHomeRedirect（5.10.2）：整页居中 loader，无侧栏、无骨架块
③ 解析耗时 <300ms 时不闪 loader（避免"闪一下"）；>300ms 才显示 loader
④ 解析成功后不做"过渡页停留"，直接替换路由（`replaceUrl: true`，避免后退回到解析页）
```

| 情形 | 落点 | 说明 |
| --- | --- | --- |
| 有默认空间且我有 View | `/o/{orgKey}/spaces/{spaceKey}` | 正常路径 |
| 默认空间为 `null` / 已删 / 已归档 / 我无 View | `/o/{orgKey}/home` | 后端返回 `null` 即视为无默认空间；不在前端二次猜空间 |
| 无默认组织 / `defaultOrgKey` 已失效 | `/orgs` | 失效判定见 1.5 |
| 未登录 | `/auth/login?returnUrl=<当前 URL>` | 由 `authGuard` 处理，解析器不跑 |
| 系统管理员（`isSystemAdmin`） | 同上（落自己的默认组织） | **不**因平台身份改落到 `/sys`；`/sys` 只从顶栏「平台控制台」进入 |

#### 3.6.2 #4 `/auth/welcome`「默认组织入口」页面结构

组件：`AuthWelcomePageComponent`（`features/auth/pages/auth-welcome-page.component.ts`，选择器 `scr-auth-welcome-page`）。路由：`/auth/welcome`，`canActivate: [authGuard]`（3.6.1 表：未登录先去登录页）。

**结构（垂直居中单列，最大宽度 420px，无侧栏、无面包屑、无顶栏组织切换器）**：

```
┌──────────────────────────────────────────────┐
│                  （整页居中）                  │
│                                              │
│              [spinner 32px]                  │
│                                              │
│      已加入 Scrinalis_everyone，正在进入公共知识区   │
│      公共组织，页面对其他成员可见。                │
│                                              │
│   ┌────────────────────────────────────────┐ │
│   │ 你有 2 个待处理邀请            [查看]   │ │  ← 非阻断提示条，可缺席
│   └────────────────────────────────────────┘ │
└──────────────────────────────────────────────┘

失败态（同一位置替换）：
┌──────────────────────────────────────────────┐
│              [error_outline 40px]            │
│              无法进入默认组织                   │
│              请选择要进入的组织。               │
│              [ 选择组织 ]  → /orgs            │
└──────────────────────────────────────────────┘
```

**数据与状态机**（组件内 signal，无 `ngOnInit` + `subscribe`，用 `resource`）：

| 状态 | 触发 | 渲染 |
| --- | --- | --- |
| `resolving` | 进入页面即请求 `GET /me/home`（`GET /me/org-invitations` 并行发出，**不阻塞**跳转） | 居中 spinner + 主文案（7.4） |
| `redirecting` | 拿到 `{ orgKey, spaceKey }` 且已到 1.5s 最小停留 | 保持 spinner 与文案，不再变化（防止文案闪回） |
| `failed` | `GET /me/home` 失败 | 失败态图标 + 标题 + 说明 + 「选择组织」按钮 |
| `invites` | 邀请接口返回 `items.length > 0` | 在文案下方追加提示条；**不改变**落点与计时 |

**逐项规格**：

| 项 | 规格 |
| --- | --- |
| 最小停留 | **1.5s**（`MIN_WELCOME_MS = 1500`）：`Promise.all([homeApi, delay(1500)])`，让用户看清"已加入默认组织"；成功后才跳。**不因接口 20ms 返回就无提示闪走**。**失败立即进 `failed` 态，不等 1.5s**（`Promise.all` 遇 rejection 即结束） |
| 无骨架闪烁 | 本页**不用** `StateView` 的骨架屏——它是唯一允许"居中 spinner"的页面（6.1 的"骨架优先"针对列表/表单区域）。骨架会让本页出现整块布局跳动，属明确禁止 |
| 主文案 | `t('auth.welcome.joined', { org: 'Scrinalis_everyone' })` → 「已加入 Scrinalis_everyone，正在进入公共知识区」（7.4，逐字） |
| 次文案 | 「Scrinalis_everyone 是公共组织，其中的页面对其他成员可见。如需存放内部内容，请创建自己的组织。」`--scr-text-sm`、`--scr-n-600`，不作为 tooltip |
| 邀请提示条 | 高 40px，`--scr-brand-50` 底、左侧 3px `--scr-brand-600`、`--scr-radius-sm`；文案「你有 {n} 个待处理邀请」+ `text` 按钮「查看」→ `/orgs`；**不自动跳转、不弹 Dialog、不抢焦点** |
| 失败态按钮 | `filled` 主按钮「选择组织」→ `/orgs`；同时提供次级 `text` 按钮「重试」（重新请求 `GET /me/home`，最多手动重试，不自动轮询） |
| 计时器 | 组件销毁时清 `setTimeout`（8.1-22）；跳转用 `router.navigateByUrl(url, { replaceUrl: true })` |
| 可访问性 | 容器 `role="status"` + `aria-live="polite"`（文案变化要播报）；spinner `aria-hidden="true"`，不用 `aria-label="加载中"` 重复播报；失败态改用 `role="alert"` 并把焦点移到「选择组织」按钮；提示条内「查看」是普通链接按钮，Tab 顺序在按钮组之前 |
| 文案来源 | 全部走 i18n 键（`auth.welcome.*`），模板零中文字面量 |
| 禁止 | 在本页渲染组织列表/创建组织表单/邀请接受列表（那会让它退化成"选择组织页"）；禁止停留超过 3s（超过说明接口慢，仍应跳或转失败态）；禁止静默落到 `Scrinalis_everyone` 而不显示文案 |

**模板骨架（照抄结构与语义，样式用 token）**：

```html
<!-- features/auth/pages/auth-welcome-page.component.html -->
<section class="welcome" [attr.aria-labelledby]="'welcome-title'">
  @if (phase() === 'failed') {
    <mat-icon class="welcome__icon" aria-hidden="true">error_outline</mat-icon>
    <h1 id="welcome-title" class="welcome__title">{{ t('auth.welcome.failedTitle') }}</h1>
    <p class="welcome__text">{{ t('auth.welcome.failedHint') }}</p>
    <div class="welcome__actions">
      <button mat-flat-button color="primary" (click)="goOrgs()">
        {{ t('auth.welcome.chooseOrg') }}
      </button>
      <button mat-button (click)="retry()">{{ t('common.retry') }}</button>
    </div>
  } @else {
    <mat-spinner diameter="32" aria-hidden="true" />
    <h1 id="welcome-title" class="welcome__title" role="status" aria-live="polite">
      {{ t('auth.welcome.joined', { org: orgName() }) }}
    </h1>
    <p class="welcome__text">{{ t('auth.welcome.publicOrgNote') }}</p>
    @if (inviteCount() > 0) {
      <div class="welcome__invite" role="note">
        <span>{{ t('auth.welcome.invites', { count: inviteCount() }) }}</span>
        <a mat-button routerLink="/orgs">{{ t('common.view') }}</a>
      </div>
    }
  }
</section>
```

样式要点（只列结构值，颜色全用 token）：`.welcome { min-height: 100dvh; display: grid; place-content: center; justify-items: center; gap: var(--scr-space-4); padding: var(--scr-space-6); text-align: center; }`；`.welcome__title { font-size: var(--scr-text-xl); color: var(--scr-n-800); }`；`.welcome__text { max-width: 420px; color: var(--scr-n-600); font-size: var(--scr-text-sm); }`。

#### 3.6.3 #9 `/orgs` 组织列表行

列表数据 `GET /orgs`，**只列我已加入的组织**（不拉全平台组织）。每行固定五段：

| 段 | 内容 | 规格 |
| --- | --- | --- |
| 1 | 组织名（主）+ `orgKey`（次，等宽小字） | 弹性，最小 240px；组织名过长省略并给 `title` |
| 2 | 我的角色 | 「Admin」/「成员」文本，`--scr-text-xs`；**不**用颜色单独表达 |
| 3 | 默认标识 | 当 `orgKey === me.defaultOrgKey` 时渲染 `DefaultOrgBadge`（5.10.1，文案「默认」）；否则渲染占位（保持列宽不跳动） |
| 4 | 「设为默认组织」按钮 | `text` 按钮；**当前默认时 `disabled`** + `MatTooltip`「已是默认组织」；点击 `PATCH /me { defaultOrgKey }` |
| 5 | 进入 | 「进入组织」`text` 按钮 → `/o/{orgKey}/home`；整行可点（键盘用按钮，不做 `div` 可点） |

**「设为默认组织」的状态机**（就地更新，不重拉整表）：

```
点击 → 按钮内嵌 spinner、禁用 → PATCH /me { defaultOrgKey }
  ├─ 200/204 → 本地把该行徽标切为「默认」，原默认行徽标移除、按钮恢复为「设为默认组织」
  │            → Toast「已设为默认组织，下次登录将进入 {组织名}」（3s 自动消失）
  └─ 失败     → 按 6.1 分档：403 NOT_A_MEMBER → 行级提示「你不是该组织成员」；
                其余 → Toast 后端 message；按钮恢复原状态（无乐观更新残留）
```

**页头区**（列表之上）：

- 标题「我的组织」+ 计数说明「共 N 个组织」——**注意**：`GET /orgs` 是个人组织列表，数量有天然上限，**允许**显示条数；若接口未带 `totalCount`，直接显示 `items.length`（这是唯一允许用 `items.length` 计数的列表，因为它一次返回全量、无分页；若后端改成分页则必须改用 `totalCount`）。
- 右侧两个入口：「我的邀请」（带待处理条数角标，点击滚动到邀请区或跳 `/orgs?tab=invitations`）、「新建组织」`filled` → `/orgs/new`。
- 邀请区：待处理邀请每条含组织名、邀请人、时间、`[接受]` `[拒绝]`；接受成功 → 进入被邀请组织（`/o/{orgKey}/home`），默认组织**不变**，Toast「已加入 {组织名}」+ 动作「设为默认组织」（点击即 `PATCH /me`）；拒绝后该行移除。
- 空态：正常不会出现（每个用户至少在 `Scrinalis_everyone`），若后端返回空列表，显示 7.5 的「还没有组织」+「新建组织」；**禁止**在此页自动创建组织。

#### 3.6.4 #45 个人设置·偏好：默认组织下拉

| 项 | 规格 |
| --- | --- |
| 字段 | `MatSelect`，label「默认组织」，占位「选择登录后默认进入的组织」 |
| 选项来源 | `GET /orgs` 的结果（**只列我已加入的组织**），每项显示组织名 + `orgKey` 小字；当前默认项前置 `DefaultOrgBadge`（`size="sm"`） |
| 当前值 | `GET /me` 的 `defaultOrgKey`；若该值不在选项里（已被移出），显示为「（已失效）{orgKey}」并默认不选中，保存时不允许提交该值 |
| 保存 | 与主题、语言共用页面底部「保存更改」`filled` 按钮 → `PATCH /me`（一次提交所有变更字段，含 `defaultOrgKey`） |
| 成功后 | **就地 Toast**「已保存，下次登录将进入 {组织名}」，**不立刻跳转**、不切换当前组织上下文、不重载页面 |
| 失败后 | 按 6.1 分档；403 `NOT_A_MEMBER` → 字段级提示「你不是该组织成员」并保留其它字段的已填值 |
| 未保存离开 | 走 6.4 的通用未保存提醒（本页是表单页，不新增机制） |
| 说明文案 | 字段下方 `--scr-text-xs`、`--scr-n-500`：「只列出你已加入的组织。修改后下次登录或打开根路径时生效。」 |

#### 3.6.5 #23 空间设置：默认空间

| 项 | 规格 |
| --- | --- |
| 标识 | 页面标题旁：当 `spaceKey === org.defaultSpaceKey` 时渲染 `DefaultOrgBadge`（文案「默认空间」，5.10.1）；空间列表（#13）与空间首页（#15）同一位置也显示，文案一致 |
| 动作 | 「设为默认空间」`text` 按钮（在「基本信息」区底部操作行）→ `POST /orgs/{orgKey}/spaces/{spaceKey}/set-default` |
| 已是默认 | 按钮 `disabled` + `MatTooltip`「已是默认空间」 |
| 成功后 | Toast「已设为默认空间」+ 就地切换徽标（不重载页面）；`OrgContextService.defaultSpaceKey` 同步更新 |
| 删除按钮 | 默认空间时 `disabled` + `MatTooltip`「默认空间不可删除，请先在其它空间设默认空间」；**不弹**删除对话框、**不发**删除请求 |
| 归档按钮 | 同上禁用，tooltip「默认空间不可归档，请先在其它空间设默认空间」 |
| 兜底 409 | 若后端仍返回 409 `DEFAULT_SPACE_PROTECTED`（并发或数据陈旧）：**就地 Toast 展示后端 message + 保持当前页面/对话框、按钮维持禁用**，不跳页、不重试 |
| 禁止 | 用"点击后才报 409"替代禁用态；用前端本地比较 `defaultSpaceKey` 之外的方式（如"第一个空间"）推断默认空间 |

#### 3.6.6 #54 `/sys/orgs/:orgKey`：平台默认组织

只有系统管理员可见、可操作；组织内页面**不出现**该入口（避免组织 Admin 误以为能改平台默认）。

| 项 | 规格 |
| --- | --- |
| 标识 | 页头状态徽标之后：`GET /sys/orgs/{orgKey}` 返回 `isPlatformDefault === true` 时渲染 `DefaultOrgBadge`（文案「平台默认组织」）；元信息卡增加一行「平台默认组织：是 / 否」 |
| 动作 | 「平台默认组织」区（见 3.3.1.5 第 5 块，位于危险区之上）右侧的「设为平台默认组织」`outlined` 按钮；已是平台默认时 `disabled` + tooltip「已是平台默认组织」。**页头只放徽标，不放按钮**（避免与「进入组织」抢视线） |
| 禁用条件 | 组织状态为 `Provisioning` 或 `Suspended` 时按钮 `disabled` + tooltip「初始化中 / 已暂停的组织不能设为平台默认组织」（`ReadOnly` 允许设置，因为不产生写业务数据） |
| 确认流程 | 见下（**必须**填原因 + 二次确认） |
| 成功后 | 关闭对话框 → 刷新详情（`GET /sys/orgs/{orgKey}`）→ Toast「已将 {组织名} 设为平台默认组织」→ 徽标就地切换 |
| 失败后 | 对话框保持打开、保留原因输入；按 6.1 分档（409/403 就地 Toast） |

```
点「设为平台默认组织」
  → MatDialog（宽 480px）
     标题：将 {组织名} 设为平台默认组织？
     正文：新注册用户会自动加入这个组织，并进入它的默认空间。此操作会影响所有新用户。
     必填：设置原因（textarea，2–200 字，占位「例如：调整公共知识区归属」）
     二次确认：勾选框「我确认将 {组织名} 设为平台默认组织」
     按钮：[取消]（默认焦点） [设为平台默认组织]（原因 <2 字或未勾选时 disabled）
  → POST /sys/orgs/{orgKey}/set-default { reason }
```

**不允许**把「平台默认组织」与用户的「默认组织」混为一谈：前者是平台级配置（影响**新注册用户**自动加入哪一个组织），后者是个人偏好（影响**我自己**登录后进哪里）。两者可以不同，界面文案不得互相替代（7.2）。

#### 3.6.7 本组入口的错误码落点速查

| code | HTTP | 界面落点 |
| --- | --- | --- |
| `LAST_ORG_MEMBERSHIP` | 409 | #9 退出组织按钮**行级阻断** + 行内提示「至少保留一个组织」；不弹全局 toast、不整表刷新 |
| `DEFAULT_SPACE_PROTECTED` | 409 | #23 就地 Toast（后端 message）+ 删除/归档按钮保持禁用、对话框（若有）不关闭 |
| `NOT_A_MEMBER` | 403 | #9 行级「你不是该组织成员」；#45 字段级提示 |
| `SYSADMIN_REQUIRED` | 403 | 跳 #48（3.3.1.8 同一落点），不就地 toast |

> **`LAST_ORG_MEMBERSHIP` 的适用边界**：本版（v2.3）路由表**没有**「退出组织」页面或入口，§2.3 / 02 §3.8 也**没有**退出组织的端点。因此该码只规定"若将来出现退出动作时"的界面行为（行级阻断 + 「至少保留一个组织」），**禁止**为实现它自行发明 `DELETE /orgs/{orgKey}/members/me` 或类似端点（8.5）。前端能触发它的唯一现实场景是后端在"被移出组织"的响应里下发该码，此时按行级提示处理并刷新 `/orgs`。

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

**强调色的使用纪律**：一屏内可见的琥珀色强调元素不超过 3 处。它不用于主按钮、不用于链接、不用于普通图标、**不用于权限或状态警示**。只用于：状态徽标中的"评审中"、页面属性的复审提醒、引导步骤的当前步骤标识。**系统管理员视图的横幅与徽标用 info 语义（`brand-50` / `brand-600`），不使用强调色，也不使用 danger 色**（3.4.1）。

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
| 组织只读（`ReadOnly`） | `n-100` 底 + `n-600` 字 | 页面顶部提示条「组织处于只读状态，写操作已禁用」 |
| 组织暂停（`Suspended`） | `warning-bg` 底 + `warning-600` 字 | 页面顶部提示条「组织已暂停，写操作已禁用，请联系平台管理员恢复」 |
| 系统管理员视图 | `brand-50` 底 + `brand-600` 图标（**info 语义，非 danger**） | 常驻横幅 + `SysAdminBadge`（3.4.1） |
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
- 数字在表格中右对齐并使用 `font-variant-numeric: tabular-nums`（计数、字数、版本号、剩余天数）。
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
| **TipTap 3.x（采用）** | 采用 | 头部封装 ProseMirror，官方 npm 页明确说明其底座 ProseMirror 已被 Atlassian 等使用（`@tiptap/core` 3.35.1，MIT）；提供 Extension/Schema 体系，能精确表达 PRD FR-09 R1 要求的全部块类型与行内标记（逐项对照见 5.1.4）；支持自定义 NodeView，这是实现"块级评论锚点""Include 占位""状态徽标""TOC"四类 Confluence 式能力的必要条件 |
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

每个顶层块必须携带稳定 `blockId`，写入节点属性 `attrs.blockId`。

**ID 规范：UUID v7，不是 v4**（02 v2 §3.5.2 硬约定 1，复核报告 P2-2）。v7 是时间有序的 UUID，按 `id` 排序等价于按创建时间排序，块的索引局部性更好，块序列可按 ID 追溯时间；v4 全随机，排序键与时间无关。

**前端最容易踩的一脚**：浏览器原生 `crypto.randomUUID()` 生成的是 **v4**，不能用。v7 必须用 `uuid` 包的 `v7()`，与 `Idempotency-Key` 共用同一个生成器（见 1.7.8）。

```ts
// shared/utils/ids.ts —— 全项目唯一允许生成 blockId 与幂等键的地方
import { v7 as uuidv7 } from 'uuid';

export const newBlockId = (): string => uuidv7();       // 块 ID
export const newIdempotencyKey = (): string => uuidv7(); // Idempotency-Key（见 1.7.8）
// 禁止 crypto.randomUUID()（生成 v4）；禁止 Math.random() / 时间戳拼接
```

规则：

- 新插入的块在创建时生成 `blockId`；**复制块**要生成**新的** `blockId`（复制品是独立块，必须能独立参与锚点与 diff），原块 ID 不变。
- `blockId` 一旦生成**不随编辑改变**（拖动排序、改类型都保留），这是块级评论锚点与块级 diff 能工作的前提。
- 服务端持久化时 `blockId` 一并存储（就是 schema 里的 `id` 字段）；若后端未存，前端需在加载时按顺序补生成并标记为"不稳定 ID"，此时行内评论锚点降级为"引文匹配"。
- **禁止**用数组下标当 key、禁止每次渲染重新生成（8.2 N20）。

**块类型清单（20 类）**

> 计数口径修正（复核报告 P2-10）：v1 声称"共 14 类块"但表格实列 20 行，自相矛盾。修正为：**共 20 类块，其中 17 类由 PRD FR-09 R1 + FR-10 R1/M 子集明确要求，另 3 类（图表块 / 嵌入视频 / 日期块）为 S/C 级预留扩展**。来源列标明每条出自哪一条 PRD 规则，使计数可被逐行核对。

| # | 块类型 | 来源（PRD） | tip 实现 | 服务端 `type` | 说明 |
| --- | --- | --- | --- | --- | --- |
| 1 | 段落 | FR-09 R1 | StarterKit `paragraph` | `paragraph` | 默认块 |
| 2 | 标题 H1–H4 | FR-09 R1 | StarterKit `heading`（levels 1–4） | `heading` + `level` | 仅 4 级，不支持 H5/H6 |
| 3 | 有序列表 | FR-09 R1 | StarterKit `orderedList` | `orderedList` | — |
| 4 | 无序列表 | FR-09 R1 | StarterKit `bulletList` | `bulletList` | — |
| 5 | 任务列表 | FR-09 R1 | `@tiptap/extension-task-list` + `@tiptap/extension-task-item`（**不在** StarterKit） | `taskList` | 完成率统计（FR-10 R9，S） |
| 6 | 引用 | FR-09 R1 | StarterKit `blockquote` | `blockquote` | — |
| 7 | 代码块 | FR-09 R1 / FR-10 R5 | 自研 `CodeBlockExt` | `code` + `language` | 语言选择、行号、复制 |
| 8 | 分隔线 | FR-09 R1 | StarterKit `horizontalRule` | `horizontalRule` | — |
| 9 | 图片 | FR-09 R1 | 自研 `ImageBlockExt` | `image` + `attachmentId` / `alt` | 不存外链，只存附件 ID |
| 10 | 附件卡片 | FR-09 R1 | 自研 `AttachmentBlockExt` | `attachment` | 文件名、类型、大小、下载 |
| 11 | 表格 | FR-09 R1 | `@tiptap/extension-table` + table-row / table-cell / table-header（**不在** StarterKit） | `table` + `rows` | 行列增删 |
| 12 | 提示框 Panel | FR-09 R1 | 自研 `PanelBlockExt`（info/warning/success/error） | `panel` + `variant` | 语义色映射见 4.3 |
| 13 | 状态徽标 Status | FR-09 R1 | 自研 `StatusBlockExt`（**块级，非行内**） | `status` + `text` / `color` | 见下方「status 是块级」 |
| 14 | 折叠块 Expand | FR-09 R1 | 自研 `ExpandBlockExt` | `expand` | 标题 + 可折叠内容 |
| 15 | 页面目录 TOC | FR-10 R1（M） | 自研 `TocBlockExt`（NodeView 从文档实时求值） | `toc` + `maxLevel` | — |
| 16 | 页面链接卡片 / 外部链接卡片 | FR-09 R1 / FR-10 R4 | 自研 `PageLinkCardExt` | `pageLink` / `externalLink` | 失效显示"页面不存在或无权访问" |
| 17 | Include | FR-10 R3（M） | 自研 `IncludeBlockExt`（只读渲染 + 来源链接） | `include` + `pageId` / `blockRange` | 循环检测见下 |
| 18 | 文件列表 | FR-09 R1 / FR-10 R6 | 自研 `AttachmentListExt` | `attachmentList` | 按页面附件自动列出 |
| 19 | 图表块（S） | FR-10 R7（S） | 自研 `ChartBlockExt` | `chart` + `chartType` / `data` | 数据以表格形式存块内 |
| 20 | 嵌入视频 / 日期块（C） | FR-10 R8（S/C 预留） | 自研 `VideoEmbedExt` / `DateBlockExt` | `video` / `date` | MVP 渲染占位，接口预留 |

> 上表第 19、20 行为 S/C 级扩展，接口预留但 MVP 可先渲染占位。**17 类必需 + 3 类扩展 = 20 类**，v2.1 定稿口径不变。这 20 类是 **02 §3.5.2 `BlockTypeRegistry` 的封闭枚举权威清单**：后端按此校验——未注册的 `type` 保存时 `422 UNKNOWN_BLOCK_TYPE` 拒绝、读取时降级为纯文本；前端不得自行增删块类型，也不得把 TipTap 节点名直接当 `type` 提交（5.1.4a）。

**`status` 是块级，不是行内**（02 v2 §3.5.2 明确裁决，复核报告 P2-2 连带）：v1 把状态徽标标为"inline 型，非块"是错的。按块才能参与 `block_index` 哈希与版本 diff，行内节点做不到块级 diff。实现为 `StatusBlockExt`，`type: "status"`，带 `text` / `color` 属性。

**行内标记（12 种）**

> 计数口径修正（复核报告 P2-10）：v1 声称"10 种"但实列 12 项。修正为 **12 种**，v2.1 定稿口径不变，并说明它与 PRD 表述的对应关系——PRD FR-09 R2 把"行内颜色（文字色/底色）"写成一项、"上标下标"写成一项，按可独立开关的最小单位拆开后为 12 种。这 12 种 marks 与 20 类块共同构成 **02 §3.5.2 `BlockTypeRegistry` 的封闭枚举权威清单**，后端按此校验；前端不得增删 marks。

| # | 标记 | PRD FR-09 R2 条目 | `marks` 取值 | TipTap 实现 |
| --- | --- | --- | --- | --- |
| 1 | 加粗 | 加粗 | `bold` | StarterKit `bold` |
| 2 | 斜体 | 斜体 | `italic` | StarterKit `italic` |
| 3 | 下划线 | 下划线 | `underline` | StarterKit `underline`（3.x 起已含，不单独安装） |
| 4 | 删除线 | 删除线 | `strike` | StarterKit `strike` |
| 5 | 行内代码 | 行内代码 | `code` | StarterKit `code` |
| 6 | 文字色 | 行内颜色（文字色/底色） | `textColor` + `color` | 自研 `TextColorExt` |
| 7 | 文字底色 | 行内颜色（文字色/底色） | `highlight` + `color` | 自研 `HighlightExt` |
| 8 | 上标 | 上标下标 | `superscript` | 自研 `SuperscriptExt` |
| 9 | 下标 | 上标下标 | `subscript` | 自研 `SubscriptExt` |
| 10 | 行内链接 | 行内链接 | `link` + `href` | StarterKit `link` |
| 11 | @提及 | 行内提及 | `mention` + `userId` | 自研 `MentionExt` |
| 12 | emoji 短代码 | 行内 emoji 短代码 | `emoji` + `shortcode` | 自研 `EmojiExt` |

**`marks` 是字符串数组，不是对象数组**（02 §3.5.2 schema：`"marks":["bold"]`）。带参数的标记（`link` / `textColor` / `highlight` / `mention` / `emoji`）在 schema 里按 `{"type":"link","href":"…"}` 这类**独立 text 节点**表达，而不是塞进 `marks` 数组——这个区别是转换层最容易写错的地方，见 5.1.4a。

**Include 循环检测（前端职责边界）**：PRD AC-10-3 要求"保存被拒绝并提示检测到循环嵌入"。前端在插入 Include 时**只做一层本地检测**（当前页面是否已直接包含目标页面），深度检测与拒绝由后端返回 `422 INCLUDE_CYCLE`（大写下划线，**不是** v1 写的 `include.cycle`）。前端**不要**自己遍历整张图——数据不全，必然误判。收到 `INCLUDE_CYCLE` 属 C 档：直接展示后端 `message`（「不能引用自己或自己的子页面，会形成循环引用」），不做分支（见 1.7.6、附录 B）。

#### 5.1.4a 块模型 ↔ TipTap 转换契约（必须新建一节，否则前后端接不上）

**这一节存在的理由**：02 v2 §3.5.2 的反向声明规定 `blocks[]` 是**唯一持久化格式**，TipTap 的 `doc` JSON（ProseMirror 树）**只在前端内存中存在**。进出边界必须经纯函数转换，且 `PUT /pages/{pageId}/draft`、`POST /pages/{pageId}/publish` **只接受 `{ version, blocks: [...] }`**，不接受 TiPTap JSON、不接受 HTML 字符串。

**四条禁令（违反任一条即为交付不合格）**：

1. **禁止** `editor.getHTML()` 提交——HTML 不是契约格式，且会把 XSS 面从"书写时"重新引回"提交时"。
2. **禁止** 把 `editor.getJSON()` 直接提交——ProseMirror 树不是 `blocks[]`。
3. **禁止** 用 `editor.commands.setContent(htmlString)` 灌入内容。
4. **禁止** 在转换函数里做任何网络请求或读全局状态——必须是纯函数，可单测、可回放。

**函数签名（`shared/editor/block-doc.mapper.ts`）**：

```ts
import type { JSONContent } from '@tiptap/core';
import { Block, BlockDocument } from '../models/block.model';

/** 服务端 blocks[] → TipTap doc。未知 type 降级为纯文本段落并打 warning。 */
export function blocksToDoc(doc: BlockDocument): JSONContent;

/** TipTap doc → 服务端 blocks[]。空块补齐、未知节点丢弃并记账。 */
export function docToBlocks(doc: JSONContent): { blocks: Block[]; warnings: MapperWarning[] };
```

**双向映射表（顶层块，与服务端 `type` 严格同名）**

| 服务端 `type` | TipTap node | 方向说明 |
| --- | --- | --- |
| `paragraph` | `paragraph` | 1:1 |
| `heading` + `level` | `heading` + `attrs.level` | `level` 越界（>4 或 <1）时钳到 1–4 并打 warning |
| `orderedList` / `bulletList` / `taskList` | 同名 node | 列表项：`listItem` / `taskItem`（`taskItem` 带 `attrs.checked`） |
| `blockquote` | `blockquote` | 1:1 |
| `code` + `language` | `codeBlock` + `attrs.language` | 服务端叫 `code`，TipTap 叫 `codeBlock`，**名字不同，必须显式映射** |
| `horizontalRule` | `horizontalRule` | 1:1 |
| `image` + `attachmentId` / `alt` | 自研 `imageBlock` | 只存 `attachmentId`，渲染时换签名 URL |
| `attachment` | 自研 `attachmentBlock` | — |
| `table` + `rows` | `table` / `tableRow` / `tableCell` / `tableHeader` | 服务端用 `rows[][]` 二维数组，TipTap 用嵌套 node，**结构形状不同**，需展开/收拢 |
| `panel` + `variant` | 自研 `panelBlock` + `attrs.variant` | `variant` 非四值之一时落 `info` 并打 warning |
| `status` + `text` / `color` | 自研 `statusBlock` | **块级**（见 5.1.4） |
| `expand` | 自研 `expandBlock` | 标题 + 子内容 |
| `toc` + `maxLevel` | 自研 `tocBlock` | NodeView 实时求值，不持久化条目 |
| `pageLink` / `externalLink` | 自研 `pageLinkCard` / `externalLinkCard` | — |
| `include` + `pageId` / `blockRange` | 自研 `includeBlock` | 只读，`editable: false` |
| `attachmentList` | 自研 `attachmentListBlock` | — |
| `chart`（S） / `video`、`date`（C） | 自研对应 node | MVP 可渲染占位 |

**行内映射（`marks` 数组 ↔ TipTap mark）**

| 服务端表达 | TipTap 表达 | 注意 |
| --- | --- | --- |
| `marks: ["bold","italic"]` | `bold` / `italic` mark 叠加 | 一对多叠加，顺序无关 |
| `marks: ["link"]` + 独立节点 `{"type":"link","href":"…","text":"…"}` | `link` mark + `attrs.href` | 服务端把带参标记表达为**独立 text 节点**，转换时要合并成 mark |
| `{"type":"mention","userId":"u-1","text":"@张三"}` | `mention` node | 服务端是节点，TipTap 也是 node（不是 mark） |
| `textColor` / `highlight` + `color` | 对应 mark + `attrs.color` | 颜色值只接受 token 白名单外的十六进制时按原文保留 |

**四项兜底规则（缺一项就会在真实数据上崩）**

1. **空块补齐**：TipTap 的 `doc` 不允许空 `content`。`blocksToDoc` 遇到 `text` 为空且无子节点的块，补一个空 `text` 节点；`docToBlocks` 反向遇到空段落，保留为空 `paragraph`（**不要**丢弃，否则用户删空一行后 blockId 会漂移）。
2. **未知类型降级**：`blocksToDoc` 遇到未注册 `type` → 输出 `paragraph` + 原文 `text`（若无可提取文本则输出占位文本「该内容块需升级后完整查看」）+ push 一条 warning。这对应 AC-09-6「未知块以纯文本只读展示、不崩溃、不丢内容」。
3. **未知 TipTap 节点丢弃要记账**：`docToBlocks` 遇到没有服务端对应 `type` 的 node（例如某扩展临时插入的装饰节点）→ 丢弃并 push warning，**不要**把它序列化成一个服务端不认识的 `type`（否则保存时必被 `422 UNKNOWN_BLOCK_TYPE` 拒绝，用户会丢掉整次保存）。
4. **`blockId` 双向保真**：`blocksToDoc` 把 `id` 写进 `attrs.blockId`；`docToBlocks` 从 `attrs.blockId` 读回 `id`，缺失时用 `newBlockId()` 补生成并 push warning。**禁止**在转换过程里重新生成已有块的 ID。

**round-trip 等价断言（必须写成单测，不是口头承诺）**

```ts
// block-doc.mapper.spec.ts —— 交付前必须绿
it('round-trip 保持块类型、顺序、blockId 与 marks 不变', () => {
  const original: BlockDocument = loadFixture('mixed-20-blocks.json');
  const doc = blocksToDoc(original);
  const { blocks, warnings } = docToBlocks(doc);
  expect(warnings).toHaveLength(0);
  expect(blocks.map(b => b.id)).toEqual(original.blocks.map(b => b.id));
  expect(blocks.map(b => b.type)).toEqual(original.blocks.map(b => b.type));
  expect(blocks).toEqual(original.blocks);   // 逐块深比较
});
```

**这条断言是"契约可执行"的唯一证据**：没有它，"块模型一致"只是文档里的一句话。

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
  ├─ 401 → 交 authInterceptor 按 1.7.2 五分支处理（`AUTH_TOKEN_EXPIRED` / 无 code 带 Bearer → 单飞刷新后**重放本次保存**，不打断编辑；只有刷新失败落到分支⑤才跳登录，本地缓冲保留在内存，登录后可恢复）
  ├─ 5xx/超时 → 重试 3 次（指数退避 1s/2s/4s），仍失败 → 顶部"未保存，正在重试"常驻
  └─ 403 → 权限已变更，横幅提示 + 只读降级
```

- 自动保存**不产生版本**（PRD FR-16 R1），只更新草稿。
- 保存幂等：同一编辑会话内，未成功的重试复用同一 `Idempotency-Key`；成功后换新键（PRD NFR-A6 / AC-11-6）。
- 状态文案与颜色见 6.3 的保存状态机。
- 页面卸载前若仍有未保存内容且自动保存未完成，除 `canDeactivateGuard` 确认外，用 `navigator.sendBeacon()` 向**已定义端点** `PUT /pages/{pageId}/draft`（02 v2.1 §3.8.4；若后端提供该端点的 POST 兼容形式则用 beacon 发该形式，否则本步跳过、不新造 URL）best-effort 提交当前 `blocks`。`sendBeacon` 只发单向请求，**无响应可读、不能改 method、不能写 `localStorage`**。本地缓冲由 6.4 的独立 10s 定时写入负责（键 `scr.draft.buffer.{pageId}`），与 beacon 无关——**禁止**写"sendBeacon 写 localStorage 缓冲"这种说法。

#### 5.1.8 编辑态轮询（`GET /pages/{pageId}/head`）

编辑页打开期间必须感知"他人已发布新版本"，否则用户会在陈旧基线上继续写，保存时才发现冲突。机制：

| 项 | 规格 |
| --- | --- |
| 端点 | `GET /pages/{pageId}/head`，返回 `{ versionNumber, updatedAt, updatedBy, updatedByName }`（**不返回任何内容**，权限同 `GET /pages/{pageId}` 的 View 判定，无权时 404） |
| 间隔 | **20 秒**一次，固定间隔，不做指数退避（这是心跳语义，不是重试） |
| 暂停 | `document.visibilityState === 'hidden'` 时**暂停**轮询（停止定时器，不是发空请求） |
| 恢复 | `visibilitychange` 回到 `visible` 时**立即拉一次**（不等下一个 20s），随后恢复定时器 |
| 有新版本 | 若 `versionNumber` 大于本地 `baseVersion` 的版本号：顶部显示提示条「{对方} 已发布新版本（v{n}）」+「查看差异」「刷新到最新」两个动作 |
| 禁止行为 | **绝不**自动 `setContent` 覆盖编辑器内容——用户正在输入时被覆盖等于丢稿，这是最严重的一类事故 |
| 清理 | 路由离开 / `ngOnDestroy` 必须清定时器；与自动保存的定时器分开管理，不要共用一个 `interval` |
| 与保存的关系 | 轮询只读，不触发保存；发现新版本也**不**停止自动保存（自动保存继续写草稿，冲突在 publish 时才判定） |

**为什么不是 SSE/WebSocket**：本期不做实时协同（PRD FR-34 为 W），20s 轮询是成本最低且可解释的方案；改用推送会把"连接管理、重连、多标签页"一整套复杂度引入 MVP。此决策与 02 v2 一致，不在前端自行升级。

#### 5.1.9 块级评论锚点（与 5.1.4 / 5.1.4a 的 ID 规范绑定）

锚点依赖 `blockId` 的稳定性，因此有三条硬约束：

- 锚点数据形态由后端定（`anchor_data` 的 `{blockId, startOffset, endOffset, quotedText}`），前端**只读取，不改写**。
- 渲染锚点用 ProseMirror decoration（TipTap `Extension` 的 `addProseMirrorPlugins`），**不要**在 DOM 上叠 `<div>`——滚动与重排会错位（5.1.3）。
- 块被删除后锚点变成"悬空锚点"，显示「原段落已删除」+ 引文快照（`quotedText`），**不得**静默丢弃或改挂到相邻块。

### 5.2 页面树组件（PageTree）

结构复用 `cdk-tree`，但交互规格由本规格定义。

**Props / Inputs**

| 输入 | 类型 | 说明 |
| --- | --- | --- |
| `spaceKey` | string | 当前空间 |
| `mode` | `'tree' / 'recent' / 'favorites'` | 视图模式（FR-07 R6） |
| `showArchived` | boolean | 是否显示随空间归档的页面（S 级只读视图，对应 #26）；**不提供单页归档入口** |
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
- **系统管理员不在候选内**（v2.2）：他不是组织成员、不接收组织通知，因此候选只有「成员」「组」两段，**不新增**「平台管理员」段。后端若在候选中误返回 `isSystemAdmin` 的用户，前端按 `isSystemAdmin === true` 过滤掉并不显示（这是唯一允许前端按该标记过滤的位置——它属于"候选集裁剪"，不是权限判定）。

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
- **系统管理员不作为权限主体**（v2.2）：他不以成员身份获得权限，因此不出现在「＋ 添加成员或组」的候选里，也不出现在矩阵行中；矩阵顶部的「共 N 个主体」不含他。系统管理员能读写不是"被授权"，而是平台权限（3.4.1-C）——**禁止**在权限面板里给他补一行来"解释"这件事。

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
- **系统管理员**：不出现在候选（他不是组织成员，不能被分配权限）；`/sys/admins` 的「授予管理员」是**另一条路径**，用 `/sys/users` 的检索结果，不复用本组件的组织候选集。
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
| 高亮 | 命中词用 `<mark>` 语义标签（**不是** `<b>`、不是 `<span>`），底色 `brand-100`，文字 `brand-700`；一屏内最多高亮 5 处，超出省略。渲染**必须**经 `HighlightedSnippetComponent`，禁止 `innerHTML` 直塞（详见下方） | AC-15-1 |
| 片段长度 | 命中位置前后各约 40 字（中文按字符计），由后端 `ts_headline` 的 `MaxWords/MinWords` 控制 | AC-15-1 |
| 结果计数 | 「共 N 条」中的 N **必须来自服务端 `totalCount`**（请求带 `withTotal=true`），不得用 `items.length`，也不得由 `hasMore` 推算；`totalIsExact === false` 时文案改为「约 N 条」 | AC-15-2 / AC-15-7、1.7.5 |
| 过滤器呈现 | 顶部为可移除的胶囊标签（空间、作者、时间、标签、类型），并显示「当前生效的过滤条件」文本行 | AC-15-3 |
| 空结果 | 三段式引导：检查拼写 → 换关键词 → 去掉过滤器；并显示「搜索范围：{组织名}，共 {N} 个空间」 | FR-15 R6 |
| 降级态 | 顶部黄条「搜索暂不可用，以下为标题模糊匹配结果（降级）」 | AC-15-5 |
| 未输入关键词 | 进入浏览态：最近更新 + 热门页面两个区块，**不返回全量结果** | AC-15-6 |
| 超时 | 中止并提示「搜索超时，请缩小范围」，不显示部分结果却标"共 N 条" | AC-15-7 |
| 分页 | **游标分页**：请求带 `cursor` / `size`（默认 20），首屏带 `withTotal=true`；「加载更多」按钮（非无限滚动，便于键盘用户到达底部），`hasMore === false` 时按钮消失并显示「已显示全部」。**不存在页码导航器** | 1.7.5 |
| 无关页面 | 无 View 权的页面不得出现在列表与计数中；前端**不做**任何客户端过滤来"隐藏"它们 | AC-15-2 |

#### 5.6.1 高亮片段的渲染（`HighlightedSnippetComponent`）

**这是全项目唯一允许服务端产出标记的地方**（02 v2 §4.10.6）。后端 `ts_headline` 返回 `StartSel=<mark>, StopSel=</mark>` 的片段，文本部分已在服务端转义，前端仍需二次收口。

```ts
// shared/ui/highlighted-snippet.component.ts
// 全项目唯一允许产出 <mark> 的地方，但产出的是"分段数据"，不是 HTML 字符串。
type SnippetPart = { text: string; highlight: boolean };

@Component({
  selector: 'scr-highlighted-snippet',
  standalone: true,
  template: `
    <span><ng-container *ngFor="let part of parts()">
      <mark *ngIf="part.highlight">{{ part.text }}</mark>
      <ng-container *ngIf="!part.highlight">{{ part.text }}</ng-container>
    </ng-container></span>`,
})
export class HighlightedSnippetComponent {
  readonly snippet = input.required<string>();                 // 后端 ts_headline 产物
  readonly parts = computed<SnippetPart[]>(() => sanitizeToMarkOnly(this.snippet()));
}
```

`sanitizeToMarkOnly(snippet: string): SnippetPart[]` 的四条规则（纯函数、必须单测）：

1. **只把 `<mark>` / `</mark>` 当作分段边界**，输出 `{ text, highlight }` 数组；所有文本经 Angular 插值 `{{ }}` 渲染，由框架自动转义，不拼 HTML 字符串。
2. `<mark>` 上的任何属性（`onmouseover` / `style` / `class` 等）一律不作为属性输出；带属性的 `mark` 视为普通文本或只取标签语义。
3. 不接受的输入形态（未转义原文、含 `<script` / `onerror=` 等）→ 整段按纯文本输出，**宁可显示乱码，不执行**。
4. 不输出任何 `href` / `src`——片段里不渲染链接与图片。

**样式**：`<mark>` 底色 `brand-100`、文字 `brand-700`（暗色模式见 4.8 对应 token），组件只管语义，不写配色。

**禁止**：`innerHTML` 直塞、`[innerHTML]`、`bypassSecurityTrustHtml()`、`DomSanitizer` 造安全 HTML——**全文零命中**（8.1-18g、8.2 N31）。所有高亮片段必须经 `scr-highlighted-snippet` 的 `sanitizeToMarkOnly` 分段渲染。**评论、标题、附件名、通知正文不经过此组件**——它们不含高亮，用插值 `{{ }}`。

#### 5.6.2 搜索请求参数（与 1.7.5 一致）

```
GET /api/v1/orgs/{orgKey}/search
  ?q=         关键词（空则走浏览态）
  &spaceIds[]=&author=&from=&to=&labels[]=&types[]=&sort=
  &cursor=    首页不传；后续页传上一页返回的 nextCursor（不透明串，前端不解析）
  &size=      默认 20，上限 100
  &withTotal=true   仅首页带一次
```

**不得**出现 `page=` / `pageSize=` / `offset=`（1.7.5）。返回 `400 INVALID_CURSOR` 时按「筛选条件已失效」处理：清空游标回到第一页，**不静默重试**（C 档，展示后端 `message`）。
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
| `AttachmentPanel` | 列表列：文件名、类型图标、大小、上传人、时间、版本、操作（下载/删除/查看引用）；上传区支持拖拽与选择，>10MB 走分片并显示进度。**单文件上限 100MB**：超限在上传前即拦下（拖入时即判，不等分片失败），提示「单个文件不能超过 100MB」并列出当前文件大小 |
| `UploadDropzone` | 整块拖入高亮 `brand-100`；拖入不接受类型时显示"该类型不支持"并列出允许类型；单文件 >100MB 时整块转为 `danger-bg` 并显示上限文案，**不进入上传流程** |
| `TemplateGallery` | 卡片网格，分组「系统模板 / 组织模板 / 空间模板」；同名模板分组并列展示不覆盖（AC-17-5） |
| `NotificationList` | 分组标签页（全部/未读/提及我的/待我处理）；单条含"未读"圆点、目标标题、动作人、时间；点击直达目标，目标不可用则提示「内容不可用」并自动标记已读；**底部「加载更多」按钮翻页，非无限滚动**（1.7.5） |
| `TrashTable` | 列：标题、删除人、删除时间、剩余保留天数（数字右对齐等宽）、原路径、操作；永久删除需输入标题确认 |
| `SysAdminBanner` | 系统管理员在组织内的常驻横幅：info 语义、**不吸顶**、不可关闭、右侧「退出到平台控制台」。完整规格见 5.9.1 |
| `SysAdminBadge` | 「系统管理员视图」胶囊徽标，两种尺寸（`md` 用于横幅、`sm` 用于面包屑与操作人标注）。完整规格见 5.9.2 |
| `DefaultOrgBadge` | 「默认」类胶囊徽标，**三处共用**：用户默认组织（#9、#45）、组织默认空间（#13 / #15 / #23）、平台默认组织（#53 / #54）。`sm` 默认，文案可覆盖。完整规格见 5.10.1 |
| `DefaultHomeRedirect` | 根路径 `/` 与 `**` 兜底的页面级解析组件（居中 loader，无侧栏、无骨架），完成后 `replaceUrl` 跳转。完整规格见 5.10.2 |
| `EmptyState` | 图形 + 标题 + 一句说明 + 主操作按钮；不同场景文案见 7.5 |
| `ConflictBanner` | 顶部粘性条，`danger-bg` 底；含对方姓名、时间、三个处理按钮 |
| `ToastService`（Snackbar 封装） | 成功 3s 自动消失；错误不自动消失需手动关闭；同时最多 3 条，超出排队 |

### 5.9 平台控制台与系统管理员组件（v2.2 新增）

目录约定：`features/sys/`（页面：`pages/`，共享组件：`components/`），与 1.3 的 `features/*` 分层一致。`features/sys` **不得** import `features/page` / `features/space` / `features/editor` 的组件；需要页面级 UI 时只经 `shared/` 或 `core/*`（1.3 分层规则）。页面组件清单：

| 路由 | 组件 | 选择器 |
| --- | --- | --- |
| `/sys` | `SysOverviewPageComponent` | `scr-sys-overview-page` |
| `/sys/orgs` | `SysOrgListPageComponent` | `scr-sys-org-list-page` |
| `/sys/orgs/:orgKey` | `SysOrgDetailPageComponent` | `scr-sys-org-detail-page` |
| `/sys/users` | `SysUserListPageComponent` | `scr-sys-user-list-page` |
| `/sys/audit` | `SysAuditPageComponent` | `scr-sys-audit-page` |
| `/sys/admins` | `SysAdminListPageComponent` | `scr-sys-admin-list-page` |

#### 5.9.1 `SysAdminBanner`

```
<scr-sys-admin-banner
  [orgName]="orgName()"
  (exitRequested)="goPlatform()" />
```

**Inputs**

| 输入 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `orgName` | `string`（required） | — | 当前组织展示名；渲染进文案「你正以平台管理员身份访问「{orgName}」…」 |
| `sticky` | `boolean` | `false` | **必须保持 `false`**；仅在打印/导出视图里也无意义。保留该输入只是为了显式声明"不吸顶"这个约束，不要传 `true` |
| `showExit` | `boolean` | `true` | 是否显示右侧「退出到平台控制台」 |

**State（内部，全部 signal）**

| 名称 | 说明 |
| --- | --- |
| `isVisible` | `computed`：`auth.me()?.isSystemAdmin === true && !!orgName()`。两个条件缺一即整块不渲染（`@if`，不是 `visibility: hidden`） |
| `label` | `computed`：固定文案模板，组织名经插值，**不做字符串拼接进 HTML** |

**Outputs**

| 输出 | 触发 | 载体 |
| --- | --- | --- |
| `exitRequested` | 点击「退出到平台控制台」 | `output<void>()`；宿主组件里 `router.navigateByUrl('/sys')`，不在组件内部注入 Router（保持组件纯净、可测） |

**视觉与布局（逐项照做）**

| 项 | 规格 |
| --- | --- |
| 容器 | `display: flex; align-items: center; gap: var(--scr-space-3); padding: var(--scr-space-2) var(--scr-space-4); background: var(--scr-brand-50); border-left: 3px solid var(--scr-brand-600); border-radius: var(--scr-radius-sm); min-height: 44px` |
| 位置 | **`position: static`**，紧随面包屑之后、页头之前；**禁止** `sticky` / `fixed`（否则会压住吸顶的 `Breadcrumb` 与编辑器工具栏） |
| 图标 | 盾形 20px，`color: var(--scr-brand-600)`，`aria-hidden="true"` |
| 徽标 | `<scr-sys-admin-badge size="md">`，紧跟图标 |
| 文案 | `--scr-text-sm`、`--scr-n-800`、单行；`<1024px` 允许换行（`flex-wrap: wrap`），**不省略、不截断**（这是合规提示，不能只给前半句） |
| 退出按钮 | `text` 按钮，`--scr-brand-700`，靠右（`margin-left: auto`）；`aria-label="退出到平台控制台"` 与可见文案一致 |
| 暗色模式 | `background` 用 `--scr-d-surface-2`、边框 `--scr-d-link`、文字 `--scr-d-text`（4.8：不沿用亮色语义底） |
| 动效 | 无进入动画（4.9 禁止整块淡入）；路由切换即出现 |

**可访问性**

- 容器 `role="note"`；若同屏还有只读提示条，则上下紧邻、间距 `--scr-space-2`，两条都**不**抢焦点。
- 不是 `role="alert"`、不设 `aria-live`——它在页面进入时即存在，不需要播报打断。
- 退出按钮是 DOM 顺序上的最后一个可聚焦元素（在内容区之前），保证 Tab 先过横幅再进正文不反直觉；不要给它 `tabindex="-1"`。
- 文本对比度：`n-800` on `brand-50` 已 ≥ 4.5:1（4.4 基线同族，`brand-50` 底与 `n-800` 字的组合可复用 `brand-700 on brand-50` 的实测结论，实施时若改色需重算）。

**禁止**：把横幅做成可关闭的 `MatSnackBar`、做成顶部 `MatToolbar` 第二行、或塞进 `TopBar` 槽位（会挤掉组织切换器与搜索框的位置）。

#### 5.9.2 `SysAdminBadge`

```
<scr-sys-admin-badge size="sm" />
```

| 项 | 规格 |
| --- | --- |
| Inputs | `size: 'sm' \| 'md'`（默认 `'md'`）；`label: string`（默认「系统管理员视图」，用于 `/sys/admins` 名单行内展示「系统管理员」时覆盖文案） |
| State | 无内部状态；纯展示组件，**不读 `AuthService`**——是否渲染由宿主判断（避免一个徽标自己决定要不要出现，出现条件分散在各处） |
| Outputs | 无。它不可点击、不可聚焦（`tabindex` 不设，`<span>` 语义） |
| 视觉 | 胶囊：`border-radius: var(--scr-radius-full)`；`md`：高 22px、水平内边距 `--scr-space-2`、`--scr-text-xs`、图标 14px；`sm`：高 18px、水平内边距 6px、`--scr-text-xs`、图标 12px。底色 `--scr-brand-100`、文字 `--scr-brand-700`、图标 `--scr-brand-700` |
| 语义色 | **info 语义，不是 danger、不是 accent**（3.4.1、4.2） |
| 内容 | 盾形图标 + 文案，图标 `aria-hidden="true"`；不可只显示图标（6.6：不能只用图形/颜色表达状态） |
| 可访问性 | 文本即语义，无需 `aria-label`；宿主在表格单元格里使用时，单元格 `aria-label` 不必重复该词（避免读两遍） |
| 暗色模式 | 底 `--scr-d-surface-2`、文字 `--scr-d-link` |

**使用位置（白名单，不要到处加）**：`SysAdminBanner` 内、`/sys` 面包屑首项后、组织内页面操作人标注（`actorType: 'SysAdmin'` 时）、`/sys/admins` 名单行的用户列。**禁止**在成员列表、权限面板、@ 候选、通知里使用——那些地方根本不应该有系统管理员（3.4.1-D）。

### 5.10 默认组织与默认空间组件（v2.3 新增）

目录约定：`core/ui/components/default-org-badge.component.ts`（纯展示徽标，与 `StateView` 等通用组件同目录，见 1.3 的 `core/ui/components/`）与 `core/auth/default-home-redirect.component.ts`（解析组件，因它与会话/落点强耦合，与 `default-home.resolver.ts` 同目录）。两者都不属于任何 feature，避免 `features/org` 与 `features/sys` 互相 import（1.3 分层规则）。

#### 5.10.1 `DefaultOrgBadge`

组件：`DefaultOrgBadgeComponent`（`core/ui/components/default-org-badge.component.ts`，选择器 `scr-default-org-badge`）。

```html
<scr-default-org-badge />                        <!-- 默认 -->
<scr-default-org-badge label="默认空间" />
<scr-default-org-badge label="平台默认组织" tone="platform" />
```

**Inputs**

| 输入 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `label` | `string` | `'默认'` | 徽标文案。三处固定用法：用户默认组织「默认」、默认空间「默认空间」、平台默认组织「平台默认组织」。**不要**传空串（会出现只有图标的徽标，违反 6.6） |
| `size` | `'sm' \| 'md'` | `'sm'` | `sm` 用于表格行、页头、面包屑；`md` 仅用于 #54 的元信息卡与提示块 |
| `tone` | `'user' \| 'platform'` | `'user'` | `user` = info 语义（`brand`）；`platform` = 平台语义（同 `brand`，但图标用盾形，与 `SysAdminBadge` 同族）；**不提供 danger / warning**——"默认"不是异常状态 |

**State / Outputs**：**无**。纯展示组件，不读 `AuthService` / `OrgContextService`，是否渲染由宿主判断（与 `SysAdminBadge` 同一条设计原则：出现条件集中在一处，避免一个徽标自己决定要不要出现）。不可点击、不可聚焦（`<span>` 语义，不设 `tabindex`）。

**视觉**（全部取 token，与 `SysAdminBadge` 同一族，仅图标不同）

| 项 | 规格 |
| --- | --- |
| 形状 | 胶囊：`border-radius: var(--scr-radius-full)` |
| 尺寸 | `sm`：高 18px、水平内边距 6px、`--scr-text-xs`、图标 12px；`md`：高 22px、水平内边距 `--scr-space-2`、`--scr-text-xs`、图标 14px |
| 配色 | 底 `--scr-brand-100`、文字 `--scr-brand-700`、图标 `--scr-brand-700`；`tone="platform"` 同色，仅图标换盾形 |
| 图标 | `user`：对勾圆（`check_circle`）12/14px；`platform`：盾形。均 `aria-hidden="true"` |
| 暗色模式 | 底 `--scr-d-surface-2`、文字 `--scr-d-link` |
| 动效 | 无（出现即静态；切换默认时不做放大/闪烁动画，4.9） |

**可访问性**：文本即语义，无需 `aria-label`；宿主在表格单元格里使用时，单元格 `aria-label` 不重复该词（避免读两遍）；徽标与相邻的组织名之间保留 `--scr-space-1` 间距，读屏时顺序为「组织名 → 默认」。

**使用位置（白名单）**：#9 组织行、#45 下拉选项、#13 空间列表、#15 空间首页页头、#23 空间设置页头、#53 组织列表列、#54 组织详情页头与元信息卡、3.2 组织切换器浮层。**禁止**：成员列表、权限面板、通知、编辑器内。

#### 5.10.2 `DefaultHomeRedirect`（页面级）

组件：`DefaultHomeRedirectComponent`（`core/auth/default-home-redirect.component.ts`，选择器 `scr-default-home-redirect`）。

```html
<!-- 根路径与 ** 的落点；不是业务页，不挂 shell 的侧栏 -->
<scr-default-home-redirect reason="root" />
```

**用途**：承载「登录后 / 根路径 / `**` 兜底」的解析中状态，调用 2.4 的 `defaultHomeResolver`，解析完成后 `router.navigateByUrl(target, { replaceUrl: true })`。它是**页面级**组件（占满视口），不嵌在 shell 内容区里——否则会出现"侧栏先出来、内容再跳走"的闪烁。

**Inputs**

| 输入 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `reason` | `'root' \| 'not-found' \| 'post-login'` | `'root'` | 仅影响文案键（`common.redirecting` / `common.redirectingNotFound`），不改变解析逻辑 |
| `fallbackUrl` | `string` | `'/orgs'` | 解析失败时的落点；**只允许** `/orgs` 或 `/auth/login`，其他值视为配置错误（开发期断言） |
| `minVisibleMs` | `number` | `0` | 根路径与 `**` 用 `0`（尽快跳）；登录后用 `0`，由 #4 承担 1.5s 的"已加入"提示，**不要在这里重复停留** |

**State（内部 signal）**

| 名称 | 说明 |
| --- | --- |
| `phase` | `'resolving' \| 'failed'`；`resolving` 渲染居中 loader，`failed` 渲染「选择组织」按钮（不自动重试） |
| `target` | 解析成功后的目标 URL；只用 `computed` 派生，不写 `localStorage` |

**Outputs**：无。跳转由组件自身注入的 `Router` 完成（与 `SysAdminBanner` 的"宿主负责导航"不同：本组件本身就是落点，没有宿主业务逻辑可挂）。

**视觉与行为**

| 项 | 规格 |
| --- | --- |
| 布局 | `min-height: 100dvh; display: grid; place-content: center;`，居中 spinner（32px）+ 一行 `--scr-text-sm`、`--scr-n-600` 文案；**无骨架块、无侧栏、无顶栏**（未建立组织上下文前不渲染 shell） |
| 延迟显示 | 解析 <300ms 完成时**不渲染 loader**（`@if (showLoader())`），避免"闪一下白屏"；>300ms 才显示 |
| 失败态 | 图标 + 「无法进入默认组织」+ 「选择组织」按钮 → `fallbackUrl`；若 `reason='not-found'`，标题改「页面不存在」但按钮相同 |
| 计时器 | 无轮询、无定时重试；组件销毁时清延迟显示定时器（8.1-22） |
| 可访问性 | 容器 `role="status"` + `aria-live="polite"`；失败态 `role="alert"` 且焦点落在按钮；spinner `aria-hidden="true"` |
| 禁止 | 在这里读取 `defaultOrgKey` / `defaultSpaceKey` 自行拼 URL（必须调解析器，保证三处一致）；在这里弹 Toast 成功提示（用户感知由目标页承担）；把 `replaceUrl` 写成 `false`（会污染后退栈） |

**与 #4 的分工**：#4 是**有文案、有邀请提示、有 1.5s 停留**的"欢迎进入"页（3.6.2）；`DefaultHomeRedirect` 是**无文案停留、尽快跳走**的技术性落点。两者共用同一个解析器与同一套失败态语义，**不要**把 #4 的 1.5s 逻辑复制进来。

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
  readonly errorCode = input<string | null>(null);   // ApiError.code
  readonly message = input<string | null>(null);    // C 档：后端下发的中文 message，error 态直接展示（2.6.4）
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

**错误态的实现口径（与 02 v2 §4.6 逐条对齐，v1 此处整段作废）**

错误分三档，前端只对 **A 档 20 条**写分支（其中 17 条走通用 `switch`，3 条平台权限走 `ErrorPresenter` 的独立分支，见下），B 档靠 `fieldErrors` 自动落位，C 档只展示 `message`。**`message` 是后端下发的中文面向用户文案，默认直接展示**——v1「`message` 禁止直出、必须经 code 映射」的表述已作废（02 v2.1 §4.6.1 约定 2、§4.6.4 答复 2）。A 档通用分支由 18 条收敛为 **17 条**，加上平台权限 3 条后共 **20 条**（02 v2.2 §4.6.2 口径）：`ORG_DISABLED` / `ORG_READONLY` / `ORG_PROVISIONING` 三码合并为 `ORG_UNAVAILABLE` + `details.state`，并新增 `RESOURCE_FORBIDDEN`（02 v2.1 §4.6.2）。

**A 档通用 17 条：拦截器 `switch` 的完整清单（不得增减；另 3 条平台权限见本节末，不走 `switch`）**

| code | HTTP | 前端行为 |
| --- | --- | --- |
| `AUTH_INVALID_CREDENTIALS` | 401 | 表单内提示，**不跳转、不清空输入** |
| `AUTH_TOKEN_EXPIRED` | 401 | 触发单飞刷新后重放（1.7.2 分支④） |
| `AUTH_REFRESH_INVALID` | 401 | 刷新失败：清内存 token，跳 `/auth/login?returnUrl=`（1.7.2 分支⑤） |
| `ORG_CONTEXT_STALE` | 401 | **不刷新**，调 `POST /auth/org-context`（入参 `orgKey`，返回 `{ accessToken }`）重建上下文后重放一次（1.7.2 分支①） |
| `ORG_CONTEXT_MISSING` | 401 | 重新获取 org context；仍无则跳 `/orgs` |
| `ORG_MISMATCH` | 403 | 跳 `/orgs`（组织列表与切换页） |
| `ORG_UNAVAILABLE` | 403 | **一码三态**：按 `details.state` 分流——`PROVISIONING` → 整页等待态 #51 + 3s 轮询 `GET /orgs/{orgKey}/status`；`DISABLED` → 只读横幅 + 写操作全禁用 + 提示联系管理员；`READONLY` → 只读横幅 + 写操作禁用（可读不可写、可导出）。旧三码作废 |
| `NOT_A_MEMBER` | 403 | 提示「你不是该组织成员」+ 跳 `/orgs` |
| `PERMISSION_DENIED` | 403 | 区域级「你没有查看此内容的权限」+「申请权限」，**不展示对象标题** |
| `PAGE_RESTRICTION_DENIED` | 403 | 提示「该页面限制了访问范围」；`details.restrictedNodeId` 用于「申请权限」入口 |
| `RESOURCE_FORBIDDEN` | 403 | **同组织存在但无权**：跳 `/o/:orgKey/forbidden`（#48）；**响应体无标题**，不展示对象标题、内容与任何区分性字段（02 v2.1 §5.4 ⑥） |
| `RESOURCE_NOT_FOUND` | 404 | **不存在 / 跨组织 / 已删除**：列表项「内容不可用」占位；整页跳 `/o/:orgKey/not-found`（#49）。**无权不再混用本码，改走 403 `RESOURCE_FORBIDDEN`**；本码响应体同样无标题 |
| `PAGE_VERSION_CONFLICT` | 409 | 走 6.2 冲突流程，**不**用通用错误提示 |
| `IDEMPOTENCY_IN_PROGRESS` | 409 | 按 `Retry-After`（通常 1s）等待后**重用同一 key** 重发（1.7.8） |
| `IDEMPOTENCY_KEY_REUSED` | 409 | 提示「该操作已提交过」，**不重试**，上报 `traceId`（视为前端 bug） |
| `UPLOAD_CHECKSUM_MISMATCH` | 422 | 该分片整块重传（5.8 附件上传） |
| `RATE_LIMITED` | 429 | 按 `Retry-After` 倒计时禁用提交按钮，文案「操作太频繁，请 {n} 秒后再试」 |

**平台权限三条（v2.2 新增，计入 A 档 20 条总数，但不进通用 `switch`）**：它们只在 `/sys/*` 与系统管理员相关动作上出现，落点固定、不参与 A 档的通用分流，因此不并入上表，以保持「`switch` 17 条」这一实现口径稳定；02 的 A 档计数为 20 = 17 + 3（附录 B.3 #10–#12 有文案基线）：

| code | HTTP | 前端行为 |
| --- | --- | --- |
| `SYSADMIN_REQUIRED` | 403 | **跳 `/o/:orgKey/forbidden`（#48）**：清本地 `isSystemAdmin` 快照 → 跳落点页（不展示对象标题、不渲染 `/sys` 骨架）。与 `RESOURCE_FORBIDDEN` 同一落点，但**不重试**（身份被撤销不可自愈） |
| `LAST_SYSADMIN_REMOVAL` | 409 | **就地 Toast 展示后端 `message`，并保持撤销对话框打开、保留输入**；不跳页、不清空；随后刷新管理员名单（3.3.1.8） |
| `SYSADMIN_SELF_REVOKE` | 409 | 同上：就地 Toast + 保持对话框打开 + 刷新名单 |

**这三条的前端分支放在 `ErrorPresenter.classify()` 的平台分支里，不放进 A 档 `switch`**；`switch` 的 A 档分支数仍是 17（8.1-18f）。

**B 档 12 条：唯一性冲突与字段级校验（`fieldErrors` 必须带）**

| code | HTTP | 涉及对象 | 界面行为 |
| --- | --- | --- | --- |
| `ORG_KEY_TAKEN` | 409 | 组织 `orgKey` | 挂在 `orgKey` 输入框下 |
| `SPACE_KEY_TAKEN` | 409 | 空间 `spaceKey` | 挂在 `spaceKey` 输入框下 |
| `PAGE_TITLE_TAKEN` | 409 | 同父级页面标题 | 挂在标题字段下 + 「同级下已有同名页面」+「打开已有页面」链接（`details.existingPageId`） |
| `LABEL_KEY_TAKEN` | 409 | 标签 `labelKey` | 挂在标签名输入框下 |
| `GROUP_NAME_TAKEN` | 409 | 用户组名 | 挂在组名字段下 |
| `EMAIL_TAKEN` | 409 | 注册 / 邀请邮箱 | 挂在邮箱字段下 |
| `MEMBERSHIP_EXISTS` | 409 | 重复添加成员 | 行级提示，**不阻断整表提交** |
| `LAST_ADMIN_REMOVAL` | 409 | 移除最后一名 Admin | 阻断操作，「组织至少保留一名管理员」 |
| `LAST_MANAGER_REMOVAL` | 409 | 移除空间最后一名 Manage | 阻断操作（AC-13-6） |
| `SPACE_KEY_REQUIRED_ON_RESTORE` | 422 | 恢复空间时原 key 被占用 | 弹输入框要求新 key 后重试 |
| `LAST_ORG_MEMBERSHIP` | 409 | 退出 / 被移出最后一个组织 | **行级阻断**：「至少保留一个组织」；行内「退出组织」按钮禁用并提示先加入或创建其他组织，不弹全局 toast。**本版无「退出组织」入口**，仅在被移出组织的响应里出现（3.6.7） |
| `DEFAULT_SPACE_PROTECTED` | 409 | 删除 / 归档默认空间 | **就地 Toast** 展示后端 `message`（「默认空间不可删除，请先设置其他默认空间」）+ 删除/归档按钮保持禁用、对话框不关闭；不跳页、不整表刷新 |

**B 档的落位机制**：不认 `code`，只认 `fieldErrors` 的 **key 是请求体字段名（camelCase）**——`orgKey`、`spaceKey`、`title`、`labelKey`、`name`、`email`。表单组件把 `fieldErrors` 的每个 key 直接挂到同名控件的错误槽；key 在表单里不存在时降级为 toast（说明后端与表单字段名漂移，属契约问题，需报 `traceId`）。

**C 档：只展示 `message`、前端不写逻辑**（代表项，可持续增加）

`UNKNOWN_BLOCK_TYPE`、`BLOCK_MODEL_INVALID`、`INCLUDE_CYCLE`、`INVALID_SORT`、`INVALID_CURSOR`、`PAGE_SIZE_EXCEEDED`、`IMPORT_FORMAT_UNSUPPORTED`、`TEMPLATE_NOT_FOUND`、`ONBOARDING_STEP_INVALID`。**（v2.2 起 `QUOTA_EXCEEDED` / `ORG_QUOTA_WARNING` 已随存储用量功能移除，不在任何码表中。）**

C 档走 `ErrorPresenter` 的**默认分支**：toast 或区域错误态，正文是后端 `message` 原文。**未知 `code` 的兜底也是展示 `message`**，不是「未知错误」、不是抛异常、不是用前端兜底文案覆盖它——`switch` 必须有 `default` 分支（1.7.6 约定 4）。

**HTTP 层的通用映射（仅在 C 档或拦截器无法归类时兜底）**

| 触发 | 界面行为 |
| --- | --- |
| `5xx` | 区域错误态：「加载失败」+「重试」+ 折叠的 `traceId`（小字、可复制），正文仍优先用后端 `message` |
| 网络断开（`status === 0`，`errorInterceptor` 合成 `NETWORK_UNREACHABLE`） | 顶部常驻条「网络连接已断开，正在等待恢复」；恢复后自动重试一次并收起 |
| 超时 | 与网络断开同路径，文案「请求超时，正在重试」（自动重试仅一次，之后转手动「重试」按钮） |

错误态必须给用户**一个可执行的动作**（重试 / 返回 / 申请权限 / 联系管理员），只写"出错了"不合格。

**`ORG_UNAVAILABLE` + `details.state=PROVISIONING` 的整页等待态（对应 #51）**：组织建库未完成时，几乎所有业务端点都会返回 403 `ORG_UNAVAILABLE`，`details.state` 为 `PROVISIONING`。这不是"换个 toast 就能过"的错误——正确动作是整页跳 `/o/:orgKey/provisioning`，显示进度步骤 + 每 3s 轮询 `GET /orgs/{orgKey}/status`（连续 60 次未 `Active` 后降频到 30s），`Active` 后自动跳 `/o/:orgKey/onboarding`。`details.state=DISABLED` / `READONLY` 时留在原页显示只读横幅并禁用写操作，不跳 #51。**禁止**在 provisioning 态下渲染任何编辑器或列表骨架（会一直报 403）。

**部分失败**：批量操作（批量移动、批量删除、批量加权限）后端逐项返回结果时，前端按项汇总，用一条汇总 toast + 可展开明细，不得只报"操作失败"：

```
已完成 7 项，失败 3 项  [查看明细]
```

明细列出失败项标题与原因（原因取各项的 `message`），失败项在列表中保持原状并标红左边框。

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
| 本地缓冲 | 以上两者都被绕过（进程被杀、崩溃） | `dirty` 状态下每 10s 与页面隐藏时写 `localStorage`：键 `scr.draft.buffer.{pageId}`，值 `{ json, baseVersion, savedAt }`；下次进入检测到存在且比服务端新时提示「发现本地未保存内容（{时间}），是否恢复？」。**该缓冲由定时写入负责，不由 `sendBeacon` 写**（5.1.7） |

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
| System administrator | 系统管理员 | 超级管理员、平台管理员（**作为身份名**时统一用「系统管理员」；「平台管理员」只允许出现在 3.4.1 横幅的叙述句里） |
| Platform console | 平台控制台 | 后台、管理后台、控制台（单独使用） |
| Suspend / Restore | 暂停 / 恢复 | 停用、禁用、冻结、启用（「停用/启用」只用于**用户账号**状态，见 #55） |
| Default organization | 默认组织 | 缺省组织、主组织、常用组织、默认团队 |
| Default space | 默认空间 | 主空间、首页空间、默认主页、常用空间 |
| Platform default organization | 平台默认组织 | 全平台默认组织、系统默认组织、官方组织、全局组织（`Scrinalis_everyone` 是**默认组织的初始值**，不是"平台默认组织"的同义词） |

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

### 7.4 默认组织与默认空间入口文案（必须逐字使用）

v2.3 起，注册流程不再有选组织交互，本节改为**入口页与入口按钮**的固定文案。所有文案进 `src/assets/i18n/zh-CN.json`，键名见下表，模板里不写中文字面量（8.1-12）。**逐字使用，不得改写、不得缩短、不得换成同义说法**。

| 位置 | i18n key | 中文（逐字） |
| --- | --- | --- |
| #4 主文案 | `auth.welcome.joined` | 已加入 Scrinalis_everyone，正在进入公共知识区 |
| #4 次级说明（不得藏进 tooltip） | `auth.welcome.publicOrgNote` | 注意：Scrinalis_everyone 是公共组织，其中的页面对其他成员可见。如需存放内部内容，请创建自己的组织。 |
| #4 邀请提示条 | `auth.welcome.invites` | 你有 {n} 个待处理邀请 |
| #4 提示条按钮 | `common.view` | 查看 |
| #4 失败标题 | `auth.welcome.failedTitle` | 无法进入默认组织 |
| #4 失败说明 | `auth.welcome.failedHint` | 请选择要进入的组织。 |
| #4 失败主按钮 | `auth.welcome.chooseOrg` | 选择组织 |
| #4 失败次按钮 | `common.retry` | 重试 |
| `/orgs` 顶部提示 | `orgs.chooseHint` | 请选择要进入的组织 |
| #9 默认徽标 | `orgs.defaultBadge` | 默认 |
| #9 设为默认按钮 | `orgs.setDefault` | 设为默认组织 |
| #9 已是默认（tooltip） | `orgs.alreadyDefault` | 已是默认组织 |
| #9 设置成功 Toast | `orgs.setDefaultSuccess` | 已设为默认组织，下次登录将进入 {组织名} |
| #9 接受邀请成功 Toast | `orgs.inviteAccepted` | 已加入 {组织名} |
| #9 接受邀请 Toast 动作 | `orgs.setDefaultAction` | 设为默认组织 |
| #45 字段 label | `prefs.defaultOrg` | 默认组织 |
| #45 字段说明 | `prefs.defaultOrgHint` | 只列出你已加入的组织。修改后下次登录或打开根路径时生效。 |
| #45 保存成功 Toast | `prefs.saved` | 已保存，下次登录将进入 {组织名} |
| #11 无默认空间标题 | `space.noDefaultTitle` | 该组织还没有默认空间 |
| #11 无默认空间说明 | `space.noDefaultHint` | 把常用空间设为默认空间后，登录会直接进入这里。 |
| #11 无默认空间按钮 | `space.setDefault` | 去设置 |
| #23 默认空间徽标 | `space.defaultBadge` | 默认空间 |
| #23 设为默认空间按钮 | `space.setDefaultAction` | 设为默认空间 |
| #23 已是默认空间（tooltip） | `space.alreadyDefault` | 已是默认空间 |
| #23 删除禁用（tooltip） | `space.defaultCannotDelete` | 默认空间不可删除，请先在其它空间设默认空间 |
| #23 归档禁用（tooltip） | `space.defaultCannotArchive` | 默认空间不可归档，请先在其它空间设默认空间 |
| #23 设置成功 Toast | `space.setDefaultSuccess` | 已设为默认空间 |
| #54 平台默认组织徽标 | `sys.org.platformDefaultBadge` | 平台默认组织 |
| #54 设为平台默认组织按钮 | `sys.org.setPlatformDefault` | 设为平台默认组织 |
| #54 已是平台默认（tooltip） | `sys.org.alreadyPlatformDefault` | 已是平台默认组织 |
| #54 对话框标题 | `sys.org.setPlatformDefaultTitle` | 将 {组织名} 设为平台默认组织？ |
| #54 对话框正文 | `sys.org.setPlatformDefaultBody` | 新注册用户会自动加入这个组织，并进入它的默认空间。此操作会影响所有新用户。 |
| #54 对话框确认勾选 | `sys.org.setPlatformDefaultConfirm` | 我确认将 {组织名} 设为平台默认组织 |
| #54 对话框原因占位 | `sys.org.reasonPlaceholder` | 例如：调整公共知识区归属 |
| #54 设置成功 Toast | `sys.org.setPlatformDefaultSuccess` | 已将 {组织名} 设为平台默认组织 |
| #54 禁用原因（tooltip） | `sys.org.platformDefaultUnavailable` | 初始化中 / 已暂停的组织不能设为平台默认组织 |

**语气与形态约束**：

- 不出现「！」、不出现「跳过 / 稍后设置 / 不加入组织」这类表述，也不出现任何「无组织也可以继续」的暗示。
- 「已加入 Scrinalis_everyone，正在进入公共知识区」是**唯一**允许的 #4 主文案；不得改成「正在为您准备」等模糊表达（7.7 禁「请稍候…」单独出现且无法预估时长）。
- 默认组织与平台默认组织的文案**不得互换**：前者是「你的默认组织」，后者是「平台默认组织（影响新注册用户）」（7.2）。

### 7.5 空态与提示文案清单

| 场景 | 标题 | 说明 |
| --- | --- | --- |
| 空间列表为空 | 还没有空间 | 空间用来存放同一主题的页面。创建一个空间开始整理内容。 |
| 组织无默认空间（#11 提示条） | 该组织还没有默认空间 | 把常用空间设为默认空间后，登录会直接进入这里。（按钮「去设置」→ #23） |
| 空间内无页面 | 这个空间还没有页面 | 新建第一个页面，或从模板开始。 |
| 搜索结果为空 | 没有找到相关页面 | 试试缩短关键词，或换一个说法。已搜索 {N} 个空间。 |
| 回收站为空 | 回收站是空的 | 删除的页面会在这里保留 30 天。 |
| 通知为空 | 暂无通知 | 有人提及你、评论你的页面或与你分享时，会在这里显示。 |
| 收藏为空 | 还没有收藏 | 在页面右上角点击收藏，方便之后快速找到。 |
| 草稿为空 | 没有草稿 | 编辑中的页面会自动保存为草稿。 |
| 附件为空 | 还没有附件 | 上传的文件会显示在这里。 |
| 无权限查看 | 没有可查看的内容 | 这部分内容需要额外的权限。你可以向空间管理员申请。 |
| 版本历史为空 | 还没有历史版本 | 发布页面后会产生第一个版本。 |
| 平台·组织列表为空 | 还没有组织 | 用户创建组织后会出现在这里。 |
| 平台·组织列表筛空 | 没有匹配的组织 | 当前筛选条件下没有组织。（带「清除筛选」） |
| 平台·待处置组织为空 | 没有待处置的组织 | 状态为暂停、只读或初始化中的组织会出现在这里。 |
| 平台·用户列表为空 | 没有匹配的用户 | 试试换个关键词，或用邮箱搜索。 |
| 平台·审计为空 | 没有审计记录 | 平台级与跨组织的动作会记录在这里。 |
| 平台·管理员名单为空 | 名单为空 | 平台至少需要一名系统管理员，请先授予。

### 7.6 按钮与 aria-label 命名

- 图标按钮的 `aria-label` 与可见 tooltip 文案**必须一致**，避免屏幕阅读器与视觉用户听到不同说法。
- 格式：`{动作} {对象}`，如「收藏此页面」「复制链接」「展开子页面」「关闭通知面板」。
- 同一图标在不同上下文可以有不同 label（`×` 在对话框里是「关闭对话框」，在标签上是「移除标签 {名称}」），但同类场景保持一致。
- 批量操作按钮必须带数量：「删除所选（3）」；数量为 0 时禁用而不是隐藏。

### 7.7 禁止出现的文案形态

> 本节与 02 v2 §4.6 的关系：`message` 由后端下发、中文面向用户、**默认直接展示**。v1 的「禁止直渲 message / 必须 code→文案映射」一行已按 02 v2 §4.6.4 答复 2 **删除**。本节禁止的是"文案形态"，不是"能不能用 message"。

| 禁止 | 原因 | 正确做法 |
| --- | --- | --- |
| 展示原始 HTTP 状态码、异常堆栈、`problem+json` 原文 | 用户无法行动，且泄露内部实现 | 展示后端 `message`；`traceId` 只放折叠区，供报障时复制 |
| 用前端兜底文案**覆盖**后端 `message`（如统一写「操作未完成」） | 后端的 message 更准确，覆盖即丢失信息 | A 档按 `code` 做动作 + 展示 `message`；B 档挂 `fieldErrors`；C 档与未知码直接展示 `message` |
| 在前端对 `message` 做二次翻译、截断、正则改写 | 破坏后端统一措辞（Web / 邮件 / 审计要一致） | 原样展示，需要更短就请后端改 |
| 把 `code`（如 `PAGE_TITLE_TAKEN`）当文案显示给用户 | 用户看不懂下划线英文 | `code` 只进 `switch` 与日志，不进界面 |
| 「操作成功！」「保存成功！」 | 感叹号 + 冗余 | 「已保存」「已发布」 |
| 「请稍候…」单独出现且无法预估时长 | 用户不知道在等什么 | 「正在发布页面，约 3 秒」或说明具体动作 |
| 「系统错误」「未知错误」 | 不可行动 | 展示后端 `message`；无 message 时说明哪一步失败 + 给重试入口 |
| 全大写英文（`SAVE`、`ERROR`） | 中文产品语境不符 | 中文动词或句子 |
| 中文里混用半角标点（"保存,成功"） | 排版不一致 | 全角标点 |
| 兜底文案出现在**表单校验**场景 | 校验必须指明字段 | 用 `fieldErrors` 挂到字段： 「页面标题不能为空」「同级下已有同名页面」 |

**文案集中管理**：界面自有文案（按钮、空态、tooltip、aria-label、状态词）放在 `src/assets/i18n/zh-CN.json`，按功能域分组（如 `page.editor.save.saved`），组件里通过 `t()` 取用，**禁止**在模板里散落中文字面量。

**错误文案不在此列**：错误的用户可见文案来自后端 `message`，**不写进 i18n 表**（写进去就等于建了第二事实源，02 v2 §4.6.4 明确取消）。i18n 表只保留 `error.fallback` 一条兜底键（仅当响应既无 `message` 又无 `code` 时使用），以及 B 档字段校验的**本地前置校验**文案（如「页面标题不能为空」——这类根本没发请求，属前端自己的校验，不是后端错误）。

---

## 8. AI 编码注意事项

本节是给生成代码的 AI 的**硬约束清单**。与本文其它章节冲突时，本节优先级最高（见第 0 节）。每条都是可判定的：做不到就说明做不到，不要改成"近似做法"。

### 8.1 必须做（MUST）

**架构与边界**

1. 严格按 2.3 的 **56 条（55 页面落点 + `**`）**路由逐条实现，路径、参数名、页面名一字不改。需要新增路由时先说明理由，不要静默加。每条路由的「API 依赖」列是它的接口清单（含页面动作实际调用的重命名 / 移动 / 复制 / 删除 / 删除影响 / 回滚 / 粘贴图片 / 行内评论端点），**不得使用 §2.3 与 02 v2.1 §3.8 未列出的端点**。**原 #39（存储用量）已作废且编号不复用**；#52–#57 是 `/sys` 平台控制台，它们的权限列是「系统管理员」，不是「组织Admin」。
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
12. 界面自有文案（按钮、空态、tooltip、aria-label、状态词）统一从 `src/assets/i18n/zh-CN.json` 取（7.7），模板里不写中文字面量。**错误文案例外**：用户可见的错误文案来自后端 `message`，原样展示，不进 i18n 表（7.7、1.7.6）。
13. 图标按钮全部带 `aria-label`，且与 tooltip 一致（7.6）；模态实现焦点陷阱（6.6）。
14. 请求体**不携带** `orgKey` / `orgId`；组织上下文由后端从会话解析（1.1、2.4）。
15. 仅 02 §3.8.10 列出的 **7 个端点**带 `Idempotency-Key`（不是全局无脑加）；值用 `uuid` 包的 `v7()`（`crypto.randomUUID()` 是 v4，禁用）；同一次用户意图的重试复用同一个 key（1.7.8）。
16. 保存请求带 `baseVersion`，收到 `409` 停止自动保存并走 6.2 流程，不改写为通用错误提示。
17. 类型定义集中在 `shared/models/`，字段名与 1.7 的约定一致（camelCase、ID 为 `string`）；分页统一用 `CursorPage<T>`（1.7.5），不存在 `PagedResult<T>` / `page` / `pageSize` / `total`。
18. 每个 feature 目录附一个 `README.md`，两行说明该域负责什么、对应哪几条路由。
**契约层（与 02 v2 §4.10 一一对应，违反任一条即为不合格）**

18a. access token 只存 `TokenStore` 的**内存 signal**，请求头由 `authInterceptor` 拼 `Authorization: Bearer`；refresh token 是 HttpOnly Cookie，前端**不读取、不存储**。不许把任何令牌写 `localStorage` / `sessionStorage` / IndexedDB / URL / DOM 属性（1.7.1）。
18b. 401 必须按 1.7.2 的**五分支顺序**处理，且刷新走 `TokenStore.refreshOnce()` 单飞：并发的多个 401 只允许发起**一次** refresh，其余共用同一 Promise。刷新成功后必须重放原请求并置 `retried = true`（1.7.2）。
18c. `ORG_CONTEXT_STALE` **绝不**走刷新——它要的是 `POST /auth/org-context { orgKey }` 重建 org context 并取回新 `accessToken`（02 v2.1 §3.8.1）。把它丢进刷新会造成「刷新→仍 401→再刷新」死循环（1.7.2）。
18d. 列表一律用 `CursorPage<T>` 游标分页：请求带 `cursor` / `size` / `withTotal`，判定翻页只认 `hasMore`；`nextCursor` 是不透明串，**不解析、不构造、不拼接**（1.7.5、2.2）。
18e. 「共 N 条」只能取 `totalCount`（且仅在 `withTotal=true` 的 7 类列表上请求）；`totalIsExact === false` 时文案改「约 N 条」。禁止 `items.length` 冒充总数、禁止 `hasMore` 推算、禁止页码导航器（1.7.5、5.6）。
18f. 错误按 A/B/C 三档处理：A 档 20 条中通用 17 条写 `switch` 分支、平台权限 3 条走独立分支（清单见 6.1，**不得增减**），B 档只靠 `fieldErrors` 的 camelCase 字段名落位、**不认 code**，C 档与未知 code 一律展示后端 `message`。`switch` 必须有 `default` 分支（1.7.6、6.1）。
18g. 富文本渲染走「块 → 组件」映射，搜索高亮只经 `scr-highlighted-snippet` 组件（由 `sanitizeToMarkOnly` 产出 `{ text, highlight }` 分段，用插值 + `<mark>` 渲染）。**全项目禁止 `innerHTML` / `[innerHTML]` / `bypassSecurityTrustHtml()`**，无例外（5.6.1、8.2 N31）。
18h. 块提交必须经 `docToBlocks()` 转成 `{ version, blocks }`：禁止 `editor.getHTML()`、禁止提交 TipTap `doc` JSON、禁止 `setContent(htmlString)`。转换必须过 round-trip 等价断言（5.1.4a）。
18i. 编辑器打开期间按 20s 轮询 `GET /pages/{pageId}/head`，`visibilitychange` 暂停/回焦立即拉；发现新版本**只提示，绝不自动覆盖编辑器内容**（5.1.8）。
18j. `orgRole === 'Admin'` 不得用于任何内容权限判断；权限唯一来源是服务端下发的空间级/页面级授权（1.1、8.2 N33）。
18k. 系统管理员的按钮可用性一律来自后端 `can` 字段（`{ view, edit, comment, manage, admin }`），不在组件里写 `if (user.isSystemAdmin)` 放行；`/sys/*` 的路由守卫用 `sysAdminGuard`（读 `GET /me` 的 `isSystemAdmin`），且**所有 `/sys/*` 端点必须在服务端独立校验**——前端守卫只是体验优化（2.4、8.2 N37/N38）。
18l. 组织处于 `ReadOnly` / `Suspended` 时，写操作按钮必须 `disabled` 并给出可见原因（tooltip + 顶部提示条），**不靠**点击后报 403；`Provisioning` 时业务页整页跳 #51（3.4.1-C、6.1 `ORG_UNAVAILABLE`）。
18m. 注册验证成功后**不出现任何选组织界面**：`/auth/verify-email` 成功 → `/auth/welcome`（#4）→ `GET /me/home` → 默认组织默认空间。`defaultOrgKey` 只来自 `GET /me`、`defaultSpaceKey` 只来自 `GET /orgs/{orgKey}`，**两者都不得写入 `localStorage` / `sessionStorage` / IndexedDB**（1.5、1.7.9、2.5-A、3.6）。
18n. 登录成功、根路径 `/`、`**` 三处落点必须**共用** `defaultHomeResolver`：`GET /me/home` → 有 `spaceKey` 进空间、`null` 进 `/o/{orgKey}/home`、请求失败回 `/orgs`；**不要在三处各写一套跳转**，也不要用 `orgs[]` 或"上次访问"推断落点（2.4、3.6.1）。
18o. 默认空间在 #23 的删除/归档按钮必须**先 `disabled` 并给出原因**（不是点击后报错）；后端 409 `DEFAULT_SPACE_PROTECTED` 只作兜底，收到时就地 Toast 且按钮保持禁用、弹窗不关闭。平台默认组织只在 #54 由系统管理员设置（`POST /sys/orgs/{orgKey}/set-default`，原因 + 二次确认），组织内页面不出现该入口（3.6.5、3.6.6）。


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
| N3 | 用 `items.length` 当总数、用 `hasMore` 推算总数、或本地过滤后自行统计结果数 | 总数必须用服务端 `totalCount`（仅 `withTotal=true` 的列表带，AC-15-2、AC-15-7，1.7.5、5.6） |
| N4 | 在请求体或 query 里塞 `orgKey`、`orgId`、`tenantId` 让后端"按这个查" | 组织由会话决定，前端传值等于给了越权入口（PRD 2.5 第 1 条） |
| N5 | 展示原始 HTTP 状态码、异常堆栈、`problem+json` 原文；或**用前端兜底文案覆盖**后端 `message` | `message` 是后端下发的中文面向用户文案，可直接展示；覆盖它等于丢信息。状态码与堆栈用户无法行动（1.7.6、7.7） |
| N6 | 为"让页面先跑起来"编造示例数据写进模板（假页面、假用户名、假统计数） | 交付物会带着假数据上线；需要占位时用 `{{ placeholder }}` + `TODO(contract)` 显式标注 |
| N7 | 在 409 时自动重试覆盖、或自动合并冲突块 | PRD AC-12-3 明确要求逐块人工确认（6.2） |
| N8 | 用 `localStorage` / `sessionStorage` / IndexedDB 存**任何**令牌；或新增「从 Cookie 读 token 再拼 header」的代码 | access token 只存内存 signal，refresh 是 HttpOnly Cookie（前端读不到也不需要）；业务请求只认 Bearer，refresh cookie 仅用于 refresh/logout（`Path=/` 为 `__Host-` 强制要求，不是路径收窄手段）（NFR-S2、1.7.1） |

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
| N31 | 用 `innerHTML` / `[innerHTML]` / `bypassSecurityTrustHtml()` 渲染富文本、评论、标题、高亮片段 | 这是 XSS 的唯一入口；富文本走「块 → 组件」映射，高亮只经 `scr-highlighted-snippet` 组件的 `sanitizeToMarkOnly` 分段渲染（5.6.1、8.1-18g、02 v2.1 §4.10.6） |
| N32 | 用 `editor.commands.setContent(htmlString)` 灌内容，或用 `editor.getHTML()` / `editor.getJSON()` 直接提交 | 契约格式是 `{ version, blocks }`，HTML 与 ProseMirror 树都不是；必须经 `docToBlocks()`（5.1.4a、02 §3.5.2） |
| N33 | 用 `orgRole === 'Admin'` 短路任何内容读/写权限判断 | Admin 不带来内容权（PRD FR-13 R6、02 §3.3）；权限只认空间级/页面级授权（1.1、2.3） |
| N34 | 发现新版本时自动 `setContent` 覆盖编辑器内容 | 用户正在输入时被覆盖等于丢稿，是最严重的一类事故；只能提示（5.1.8） |
| N35 | 给 `CursorPage` 补 `page` / `pageSize` / `total` 字段，或在前端解析 `nextCursor` | 游标是唯一机制，`nextCursor` 不透明；补页码字段会让前端算出「总页数」并做跳页（1.7.5） |
| N36 | 自建 code → 中文文案的运行时映射表 | 会变成必须与后端同步的第二事实源；A/B/C 三档已覆盖全部分支需求（1.7.6、02 §4.6.4） |
| N37 | 把系统管理员实现为组织 Admin 成员关系（例如进入某组织时自动 `POST /orgs/{orgKey}/members` 补一条 Admin 记录，或在前端本地给他塞一个 `orgRole: 'Admin'`） | 系统管理员是**平台级**身份，不是组织成员：补成员记录会污染成员列表与"共 N 名成员"计数、让他进入 @ 候选与通知、在组织审计里留下假的成员变更；且角色一旦落库，撤销平台权限后仍残留组织 Admin 权（1.1、3.4.1-D、2.4） |
| N38 | 在组件里散落 `if (user.isSystemAdmin)`，绕过 `PermissionService`（读后端 `can` 字段）自行放行按钮与路由 | 双重事实源：同一处权限会有"前端标记"和"后端 `can`"两个结论，撤销权限后界面仍可用；守卫只能做体验优化，权限必须来自后端决策链（2.4、3.4.1-C、8.1-18k） |

### 8.3 组件与文件命名规范

| 类型 | 规则 | 示例 |
| --- | --- | --- |
| 组件类 | `{域}{名词}Component`，选择器 `scr-{名词}` | `PageTreeComponent` / `scr-page-tree` |
| 服务 | `{域}{职责}Service`，`providedIn: 'root'` 仅用于真正全局的服务 | `OrgContextService`、`EditorSaveController` |
| 守卫 | `{语义}Guard`，函数名 `{语义}Guard: CanActivateFn` | `orgGuard`、`sysAdminGuard`、`canDeactivateGuard` |
| 管道 | `{用途}Pipe` | `RelativeTimePipe`、`FileSizePipe` |
| 指令 | `{行为}Directive` | `AutofocusDirective`、`ClickOutsideDirective` |
| 模型 | 接口名不加 `I` 前缀，与后端 DTO 对齐 | `PageSummary`、`CursorPage<T>`、`ApiError`、`Grant` |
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

02 v2.1 已把鉴权、分页、错误模型、块模型以及原三处 `TODO(api)`（#26 `includeArchived`、#40 审计 CSV 导出、#41 组织资料写入）全部定义，因此**「接口未知」现在只剩一种情况**：2.3 的「API 依赖」列为空（纯前端页面）。本文已无 `TODO(api)` 页面；任何声称"接口未定义"而自行编造端点的做法均属违规。

处理规则（**按 API 依赖列判定，不按"我感觉没定"判定**）：

1. **API 依赖列为空 → 该页面是纯前端页面**（错误页 #8/#48/#49、重定向 #50：`**` 已登录跳 `/orgs`、未登录跳 `/auth/login?returnUrl=`，不渲染页面）。不得为它发明任何接口。
2. **API 依赖列有值 → 必须按列里的端点实现**，路径、方法、参数名照抄 02 v2.1 §3.8，**只使用 §2.3 与 02 v2.1 §3.8 列出的端点**，不得换用"看起来差不多"的端点。
3. **原文无 `TODO(api)`**：#26 / #40 / #41 已在 02 v2.1 定义（见 2.3 注）。若后续出现 02 v2.1 §3.8 与 2.3 均未列出的端点，该处调用一律 `throw new NotImplementedContractError('<操作名>')`，并先修订 2.3 与 02 契约；**禁止**写假 URL、假响应、`of({})` 占位数据——那会让"未实现"看起来像"已实现"。
4. **类型定义只写本文档与 02 v2 已出现的字段**；缺字段留 `// TODO(contract): 待 02 号文档确认`，并在该 feature 的 `README.md` 汇总。
5. **不再允许"假设分页从 1 开始"这类假设**——分页机制已定死为游标（1.7.5），`page` / `pageSize` / `offset` 一律不存在。凡在代码里出现页码运算，即为违反契约而非"假设"。

**历史错例（v1 曾把不存在的端点当占位）**：v1 §8.5 用 `throw new NotImplementedContractError('page.move')` 举例，但页面移动端点在 02 v2.1 中**确实存在**（`POST /pages/{pageId}/move`，见 02 §3.8.4）。把已存在的端点标成"未实现"会让 AI 误以为该功能不用做。原 `TODO(api)` 三处也已定义，**本文已无任何占位理由**——不要给已定义端点加占位，也不要自造服务方法（2.6）。

### 8.6 交付前自检清单

AI 在宣布完成前逐条对照，任一条不满足就说明未完成：

- [ ] 路由条数与 2.3 一致（**56 条 = 55 页面落点 + `**`**；M 45 / S 7 / A 4），含 #51 `/o/:orgKey/provisioning` 与 #52–#57 `/sys/*`；每条有落点组件；「API 依赖」列为空的页面确为纯前端页；**原 #39 未被任何页面复用**
- [ ] **平台控制台 6 页**（概览 / 组织管理 / 组织详情 / 全平台用户 / 全平台审计 / 管理员名单）全部可走通：`sysAdminGuard` 拦截非系统管理员到 #48；侧栏 5 项与当前项高亮；表格用「加载更多」；审计 CSV 导出走 202 + `taskId` 轮询；管理员名单在"最后一人"与"自我撤销"时按钮禁用并给出原因
- [ ] 系统管理员在组织内：`SysAdminBanner` 常驻且**不吸顶**、info 语义（无 danger 色）、不可关闭；成员列表 / 权限面板 / @ 候选不含系统管理员；`ReadOnly` / `Suspended` 组织下写按钮禁用并提示需平台恢复
- [ ] 登录、注册（验证成功 → #4 默认组织入口 → 默认空间）、组织切换、建页、编辑发布、评论、搜索、版本对比、权限、回收站、用户组管理、个人设置等 ≥16 个核心页面可走通
- [ ] **注册后不出现选组织页**：验证成功直接 #4 → `GET /me/home` → 默认空间；#4 的「loader / 邀请提示条（非阻断）/ `spaceKey=null` 回退组织主页 / 失败态回 `/orgs`」四态齐备，约 1.5s 停留且**无骨架闪烁**
- [ ] **默认组织可在 #9 与 #45 修改**（`PATCH /me { defaultOrgKey }`），当前默认项的按钮/选项禁用；改完**重新登录后落点随之变化**；`defaultOrgKey` / `defaultSpaceKey` 均无 `localStorage` / `sessionStorage` 写入
- [ ] **登录成功、`/`、`**` 三处落点一致**：都经 `defaultHomeResolver` → `GET /me/home`；`spaceKey=null` 落组织主页，解析失败落 `/orgs`；三处都不出现空白页或"骨架先闪一下再跳走"
- [ ] **平台默认组织仅系统管理员可改**：#54 有 `DefaultOrgBadge`「平台默认组织」+「设为平台默认组织」（原因 2–200 字 + 勾选二次确认）；`Provisioning` / `Suspended` 时按钮禁用并给出原因；组织内页面**无**该入口
- [ ] **删除默认空间被阻止**：#23 删除/归档按钮 `disabled` + tooltip；收到 409 `DEFAULT_SPACE_PROTECTED` 时就地 Toast 且弹窗不关闭、按钮不恢复可点
- [ ] `grep -rn "暂不选择\|org-selection\|register/organization" src/` **零命中**（v2.3 已取消该流程；本文件的变更记录除外）
- [ ] 组件 SCSS 中无 HEX、无 px 魔法数（`grep -E '#[0-9A-Fa-f]{3,6}|px'` 只剩 token 定义文件命中）
- [ ] **存储用量 / 配额功能已彻底移除**：全局 `grep -rni "quota\|配额\|存储用量\|QuotaBar\|quotaWarningThresholds\|ORG_QUOTA_WARNING\|QUOTA_EXCEEDED" src/` **零命中**；组织主页无配额卡、组织设置无配额页签、无 90% / 95% 阈值与预警条；`GET /orgs/{orgKey}/storage` 无调用；单文件 100MB 上限提示仍在（5.8 `AttachmentPanel` / `UploadDropzone`）
- [ ] 模板中无中文字面量（全部走 i18n 表）
- [ ] 无 `any`、无 `@ts-ignore`、无裸 `subscribe`
- [ ] 保存流程有 `baseVersion`、`Idempotency-Key`、409 处理、离开确认、本地缓冲
- [ ] 1024px 下核心链路可用；<1024px 编辑器只读
- [ ] 键盘可达：Tab 能到所有操作，对话框有焦点陷阱与焦点回归
- [ ] `ng build` 与 `ng lint` 零报错
- [ ] 所有 `TODO(contract)` 已在 `README.md` 汇总列出；**无 `TODO(api)` 残留**（原 #26 / #40 / #41 已在 02 v2.1 定义并落入 2.3），无假响应、无自造服务方法（2.6）
- [ ] 鉴权：access token 只在 `TokenStore` 内存 signal，`grep -rn "localStorage\|sessionStorage" src/core/auth` 对令牌零命中；401 五分支顺序与 1.7.2 一致；刷新走 `refreshOnce()` 单飞（并发 401 只发一次 refresh）
- [ ] 分页：全局 `grep -rn "page=\|pageSize\|PagedResult\|total:" src/` 无业务命中；列表一律 `CursorPage<T>`，翻页只认 `hasMore`
- [ ] 错误：A 档 20 条全部有处理：通用 17 条在 `switch` 中逐条存在且有 `default`，平台 3 条走 `ErrorPresenter` 独立分支；**B 档 12 条**（含 `LAST_ORG_MEMBERSHIP` / `DEFAULT_SPACE_PROTECTED`）经 `fieldErrors` 或行级落位处理；无自建 code→文案映射表
- [ ] 富文本安全：`grep -rn "innerHTML\|bypassSecurityTrustHtml" src/` **零命中**；高亮只经 `scr-highlighted-snippet` 的 `sanitizeToMarkOnly` 分段渲染（5.6.1、8.1-18g、N31）
- [ ] 块契约：`docToBlocks` / `blocksToDoc` 的 round-trip 等价单测为绿；块类型 20 类、行内标记 12 种与 5.1.4 表逐行一致
- [ ] 编辑态轮询：20s 间隔、`visibilitychange` 暂停与回焦立即拉、发现新版本不覆盖编辑器内容
- [ ] 组织权限：无 `orgRole === 'Admin'` 短路内容权限；Admin 访问未授权私密空间应得 403 `RESOURCE_FORBIDDEN` 与 #48（无标题）；不存在 / 跨组织 / 已删除应得 404 `RESOURCE_NOT_FOUND` 与 #49；组织不可用统一为 403 `ORG_UNAVAILABLE` + `details.state`，无 `ORG_DISABLED` / `ORG_READONLY` / `ORG_PROVISIONING` 残留
- [ ] 新建组织走 `POST /orgs` → #51 provisioning → `Active` 后自动跳 #12，未在 `Provisioning` 态渲染 onboarding

---


## 附录 A. 与其它文档的衔接

| 文档 | 承担内容 | 本文的关系与冲突处理 |
| --- | --- | --- |
| 01 号（PRD） | 功能需求、验收标准、权限矩阵、非功能指标 | 本文实现其 UI 与交互；PRD 与本文冲突时以 PRD 的需求为准，改本文规格 |
| 02 号（后端与整体架构，v2.0） | 服务端实现、数据模型、**API 契约**、鉴权、错误契约、部署 | **契约层以 02 v2 为准**：鉴权（§4.10.1 双令牌 + 单飞刷新）、分页（§4.5.2 游标模型）、错误（§4.6 三档码表）、块模型（§3.5.2）、路由与命名（§4.10.7）本文均已对齐，逐条对应见附录 A.1。若日后 02 再改，本文跟随改，不在前端侧保留旧口径 |
| 03 号（本文） | 前端架构、路由、布局、设计 token、组件规格、交互与文案、AI 编码约束 | — |
| 04 号（交叉质检复核报告） | 对 01/02/03 的交叉一致性质检与问题清单 | 本文按其中归属 03 的条目逐条闭环，闭环结果见附录 A.2 |

### A.1 契约层对齐矩阵（本文 ↔ 02 v2）

这张表是「口径一致性」的验收凭据：任一行的「本文位置」若与「02 v2 位置」出现反向表述，即为回归。

| 契约 | 02 v2 权威位置 | 本文对齐位置 | 对齐后的口径（一句话） |
| --- | --- | --- | --- |
| 双令牌存放 | §4.10.1 / §3.2.1 | 1.6、1.7.1 | access token 只在 `TokenStore` 内存 signal（15 分钟），请求带 `Authorization: Bearer`；refresh token 在 `__Host-scr_rt` HttpOnly Cookie，前端**读不到也不需要读** |
| 刷新端点与 CSRF | §4.10.1、§4.10.2 | 1.6、1.7.3 | `POST /api/v1/auth/refresh` 与 `/auth/logout` 是仅有的两个靠 Cookie 鉴权的端点，靠 Origin 校验防 CSRF，前端**不发** `X-CSRF-Token` |
| 401 处理时序 | §4.10.1、§3.8.1 | 1.6、1.7.2、2.6 | 五分支（`ORG_CONTEXT_STALE` 先于刷新判定，走 `POST /auth/org-context` 重建而非 `GET /me`）→ 单飞 `refreshOnce()` → 成功后重放原请求一次；`retried` 标记防重放循环 |
| 令牌续期失败 | §3.2.3 | 1.7.2 分支⑤ | `AUTH_REFRESH_INVALID` → 清内存态 → `/auth/login?returnUrl=` |
| 分页信封 | §4.7.1、§4.10.3 | 1.7.5、5.6.2 | `{ items, page: { size, hasMore, nextCursor } }`；无 `page` / `pageSize` / `total` 字段 |
| 分页机制选型 | §4.7.2、§4.7.4 | 1.7.5、2.2 | 14 类列表 7 类带 `withTotal`、7 类不带；全部游标，**无 offset 列表** |
| `size` 超限 | §4.7.3 | 1.7.5、附录 B.3 | 超过 100 按 100 处理并回显 `page.size = 100`，**不报 422** |
| 错误体结构 | §4.6.1 | 1.7.6、6.1 | 实际五字段 `code` / `message` / `traceId?` / `fieldErrors?` / `details?`（HTTP 状态由 `ApiError.status` 单独承载），**无 `timestamp` 字段** |
| 错误码形态 | §4.6.2 | 1.7.6、6.1、附录 B | 大写下划线 SCREAMING_SNAKE_CASE；A 档 20（通用 17 + 平台权限 3：`SYSADMIN_REQUIRED` / `LAST_SYSADMIN_REMOVAL` / `SYSADMIN_SELF_REVOKE`）/ **B 档 12**（v2.3 新增 `LAST_ORG_MEMBERSHIP`、`DEFAULT_SPACE_PROTECTED`）/ C 档代表 9；A 档含 `RESOURCE_FORBIDDEN` 403 与 `RESOURCE_NOT_FOUND` 404 分流 |
| `message` 语义 | §4.6.4 | 1.7.6、7.7 | **中文、面向用户、默认可直接展示**；前端不翻译、不改写、不覆盖 |
| 前端映射职责 | §4.6.4 | 1.7.6、7.7、附录 B | 只对 A 档 20 条处理（通用 17 分支 + 平台 3 独立）；B 档 12 条靠 `fieldErrors` key 落位（5 条行级码由调用点就地处理）；C 档只展示。**无运行时 code→文案表** |
| 块模型 | §3.5.2 | 5.1.4、5.1.4a | `{ version, blocks }` 是唯一持久化格式；UUID v7；封闭枚举 20 类；纯文本 + `marks` 12 种 |
| 编辑器 ↔ 块模型 | §3.5.2 反向声明 | 5.1.4a | 禁止 `getHTML` / 提交 TipTap JSON / `setContent(htmlString)`；只经 `blocksToDoc` / `docToBlocks` |
| 版本轮询 | §4.8 | 5.1.8 | MVP 轮询 `GET /pages/{pageId}/head`（20s），WebSocket 延后；返回 `{ versionNumber, updatedAt, updatedBy, updatedByName }`，不返回内容 |
| 幂等 | §3.8.10 | 1.7.8 | `Idempotency-Key`（UUID v7）仅 7 个端点、24h 窗口；同 key 换 body → `IDEMPOTENCY_KEY_REUSED` 不重试 |
| JSON 命名 | §4.10.7 | 1.7.4 | 一律 camelCase；后端须**显式**配 `JsonNamingPolicy.CamelCase`（STJ 默认 PascalCase） |
| 路由前缀 | §4.3 | 2.2、2.3 | 前端 `/o/:orgKey/*` 与 API `/api/v1/orgs/{orgKey}/*` **不必同形**；完整前端清单以 2.3 为唯一事实源 |
| 系统管理员身份 | `GET /me` 的 `isSystemAdmin`、`/sys/*` 端点（02 v2 §3.8 平台管理） | 1.1、2.3、2.4、3.3.1、3.4.1、5.9、6.1、8.2 N37/N38 | 平台级身份、**非组织成员**：拥有全部组织/空间/页面动作，不出现在成员列表、不接组织通知、不进 @ 候选；`/sys/*` 前端由 `sysAdminGuard` 前置拦截，**服务端必须独立校验** |
| 默认组织 | `GET /me` 的 `defaultOrgKey`、`PATCH /me { defaultOrgKey }`、`GET /me/home` | 1.5、1.7.9、2.3 #4/#9/#45、2.4、3.6 | **用户级偏好**：只来自 `GET /me`，不写 `localStorage`；登录 / 根路径 / `**` 经 `defaultHomeResolver` → `GET /me/home` 解析落点 |
| 默认空间 | `GET /orgs/{orgKey}` 的 `defaultSpaceKey`、`POST /orgs/{orgKey}/spaces/{spaceKey}/set-default` | 1.5、1.7.9、2.3 #11/#23、3.6.5 | **组织级数据**：`defaultSpaceKey` 为空 / 不可见 → 回退组织主页；默认空间受保护（409 `DEFAULT_SPACE_PROTECTED`） |
| 注册后落点 | `GET /me/home`、`GET /me/org-invitations` | 2.3 #3/#4、2.5-A、3.6.2、7.4 | 验证成功自动加入默认组织 `Scrinalis_everyone` → #4 → 默认空间；**无选组织步骤**，邀请仅作非阻断提示 |
| 平台默认组织 | `POST /sys/orgs/{orgKey}/set-default { reason }`、`GET /sys/orgs/{orgKey}` 的 `isPlatformDefault` | 2.3 #53/#54、3.3.1.4、3.3.1.5、3.6.6 | 平台级配置（影响新注册用户），**仅系统管理员**可改（原因 + 二次确认）；与用户「默认组织」是两个概念 |

### A.2 本轮修订对复核报告的闭环索引

逐条结果与理由写在交付评论里；此处只留索引，便于后续读者定位「哪条问题改在本文哪里」。

| 报告编号 | 级别 | 本文落点 |
| --- | --- | --- |
| P0-1 | P0 | 1.6 拦截器链、1.7.1–1.7.2 会话模型（全量重写） |
| P1-3 | P1 | 1.7.5 分页信封、2.2 查询参数、5.6.2 搜索参数 |
| P1-4 | P1 | 1.7.6 错误结构、6.1 错误态、7.7、**附录 B（新建）** |
| P2-2 | P2 | 5.1.4 `blockId` UUID v7（非 v4）、1.7.8 幂等键同生成器（04 报告 P2-2 是块 ID 格式冲突，不是注册落点分支） |
| P2-3 | P2 | 1.7.6 错误模型约定 3/4、6.1 C 档、7.7、附录 B 定位声明（04 报告 P2-3 是 §7.7 被误当 code→文案映射表，不是 provisioning） |
| P2-7 | P2 | 2.3 #51 `/o/:orgKey/provisioning`、2.5-A 注册后默认落点、6.1 `ORG_UNAVAILABLE` + `details.state=PROVISIONING`、8.6（04 报告 P2-7 是前端缺 provisioning 落点） |
| P2-8 | P2 | 1.1 组织角色不产生读权、2.3 权限列与 `permissionGuard` 说明、6.1、8.2 N33、8.6（04 报告 P2-8 是 Admin 不自动获内容权） |
| P2-9 | P2 | 1.7.4 字段命名（camelCase 须由 `JsonNamingPolicy.CamelCase` 显式保证）、附录 A.1「JSON 命名」行（04 报告 P2-9 是命名依据失准） |
| P2-10 | P2 | 5.1.4 块计数（20 类）、5.1.4a 标记计数（12 种）、8.6 块契约自检行（04 报告 P2-10 是计数与表格行数自相矛盾） |

**变更影响提示**：改动第 4 节的任何色值 → 必须重跑 4.4 的 24 组对比度检查；改动 2.3 路由 → 必须同步 2.4 守卫链与 8.6 自检；改动 5.1 编辑器选型 → 需重写 5.1.2 挂载骨架与 8.2 的 N11/N12；改动 1.7 任一契约小节 → 必须回来核 A.1 对应行与附录 B 是否仍一致。

---

## 附录 B. 错误码 → 界面文案对照表（文案基线 / 验收用）

**定位声明（先看这段再看表）**：02 v2 §4.6.4 已取消「前端维护 code → 文案的运行时映射表」——错误码会持续增加（C 档明确允许扩充），要求前端全量映射等于要求前端跟着后端每次发版改代码。**运行时行为固定为**：`code` 只用于 A 档 20 条（通用 17 条走 `switch`，平台 3 条走独立分支；清单 = 6.1 的 A 档表 = 02 v2.2 §4.6.2），B 档靠 `fieldErrors` 的 key 自动落位，C 档走 `ErrorPresenter` 默认 toast **直接展示后端 `message` 原文**。代码里**不得出现** `switch (code) { case 'X': return '中文文案' }` 这类第二事实源。

本表的三个用途，都不是运行时查表：

1. **联调 / 验收比对**：后端 `message` 是权威，本表是**期望文案基线**。联调时逐条比对，语义不一致以后端为准，并把差异反馈给后端修文案（而不是前端改写）。
2. **B 档落位验收**：列出每个 B 档码应挂的**字段名**（camelCase）与文案，供表单组件验收「提示是否挂在正确的输入框下」。
3. **未来多语言预留**：本表右列即预留 i18n key（`error.*` 命名空间），默认中文即表中文案。真要做多语言时，key → 译文的映射由 i18n 层承载，而不是散落在组件里。

> 复核报告 P1-4 明确要求「至少覆盖认证、权限、唯一性冲突（`PAGE_TITLE_TAKEN` 类）、校验失败、限流」。四类分别落在 B.1 的认证（前 5 行）、权限（第 6–12 行）、B.2 的唯一性 12 条（v2.3 起含 `LAST_ORG_MEMBERSHIP` / `DEFAULT_SPACE_PROTECTED` 两条保护类 409）、B.1 的校验类（`UPLOAD_CHECKSUM_MISMATCH`、`PAGE_VERSION_CONFLICT`）、B.1 末行的限流。覆盖自查见 B.4。

### B.1 A 档通用 17 条（前端 `switch` 的完整清单；A 档合计 20 条，另 3 条平台权限见 B.3 #10–#12）

| # | code | HTTP | 展示位置 | 预期文案（默认中文） | i18n key 参考 | 前端动作 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `AUTH_INVALID_CREDENTIALS` | 401 | 登录表单字段级 | 邮箱或密码不正确 | `error.auth.invalidCredentials` | 不跳转、不清空输入，焦点回密码框 |
| 2 | `AUTH_TOKEN_EXPIRED` | 401 | 不展示（对用户透明） | （无文案，静默处理） | — | 走 `refreshOnce()` 单飞刷新后重放原请求（1.7.2 分支④） |
| 3 | `AUTH_REFRESH_INVALID` | 401 | 登录页顶部条 | 登录已失效，请重新登录 | `error.auth.refreshInvalid` | 清内存 token、清组织上下文，跳 `/auth/login?returnUrl=<当前 URL>`（分支⑤） |
| 4 | `ORG_CONTEXT_STALE` | 401 | 不展示（对用户透明） | （无文案，静默重建） | — | **不刷新令牌**，`POST /auth/org-context { orgKey }` 取回 `{ accessToken }` 后重放一次（分支①） |
| 5 | `ORG_CONTEXT_MISSING` | 401 | 顶栏提示条 | 组织信息缺失，正在重新加载 | `error.auth.orgContextMissing` | 重新获取 org context；仍为空跳 `/orgs` |
| 6 | `ORG_MISMATCH` | 403 | 跳转后顶部条 | 当前组织与请求的组织不一致，已为你切换 | `error.org.mismatch` | 跳 `/orgs`（组织列表与切换页） |
| 7 | `ORG_UNAVAILABLE` | 403 | 按 `details.state` 决定 | 由后端 `message` 给出（一码三态） | `error.org.unavailable` | `PROVISIONING` → 整页等待态 #51 + 3s 轮询 `GET /orgs/{orgKey}/status`；`DISABLED` → 只读横幅 + 写操作全禁用 + 联系管理员；`READONLY` → 只读横幅 + 写操作禁用（可读不可写、可导出） |
| 8 | `NOT_A_MEMBER` | 403 | 跳转后顶部条 | 你不是该组织成员 | `error.org.notAMember` | 跳 `/orgs` |
| 9 | `PERMISSION_DENIED` | 403 | 区域级空态 | 你没有查看此内容的权限 | `error.perm.denied` | 区域级给「申请权限」。**不展示对象标题**（后端也不给） |
| 10 | `PAGE_RESTRICTION_DENIED` | 403 | 页面空态 | 该页面限制了访问范围，你的账号不在可访问范围内 | `error.perm.pageRestriction` | `details.restrictedNodeId` 用于「申请权限」入口 |
| 11 | `RESOURCE_FORBIDDEN` | 403 | 页面级 #48 | 无权访问（后端 `message`，**响应体无标题**） | `error.resource.forbidden` | **同组织存在但无权** → 跳 `/o/:orgKey/forbidden`；不展示对象标题、内容或区分性字段 |
| 12 | `RESOURCE_NOT_FOUND` | 404 | 列表项占位 / 页面级 #49 | 内容不存在 | `error.resource.notFound` | **不存在 / 跨组织 / 已删除** → 列表项「内容不可用」占位；整页跳 `/o/:orgKey/not-found`。响应体无标题 |
| 13 | `PAGE_VERSION_CONFLICT` | 409 | 冲突解决面板（6.2） | 这个页面已被 {name} 修改过 | `error.page.versionConflict` | 打开冲突面板，**不用**通用 toast（6.2） |
| 14 | `IDEMPOTENCY_IN_PROGRESS` | 409 | 提交按钮内联 spinner | 上一次提交还在处理中… | `error.idem.inProgress` | 按 `Retry-After`（通常 1s）等待后**复用同一 `Idempotency-Key`** 重发（1.7.8） |
| 15 | `IDEMPOTENCY_KEY_REUSED` | 409 | toast | 该操作已提交过，请刷新页面后重试 | `error.idem.keyReused` | **不重试**，上报 `traceId`（同 key 换 body 属前端 bug） |
| 16 | `UPLOAD_CHECKSUM_MISMATCH` | 422 | 上传进度条内该分片 | 第 {n} 个分片校验失败，正在重传 | `error.upload.checksumMismatch` | 该分片整块重传（5.8），不计入失败次数 |
| 17 | `RATE_LIMITED` | 429 | toast + 按钮倒计时 | 操作太频繁，请 {n} 秒后再试 | `error.rate.limited` | 按 `Retry-After` 倒计时禁用提交按钮，归零自动恢复 |

**为什么 `AUTH_TOKEN_EXPIRED` 与 `ORG_CONTEXT_STALE` 的「预期文案」是空**：这两条对用户应当**完全不可见**——用户不应知道自己"恰好赶上令牌过期"。若用户看到文案，说明重建链路已经失败了（此时会落到第 3 条）。给它们编文案反而会诱导实现者弹 toast，是常见错误。

### B.2 B 档 12 条（唯一性冲突与字段级校验，`fieldErrors` 必须带）

| # | code | HTTP | 落位字段（`fieldErrors` 的 key） | 预期文案（默认中文） | i18n key 参考 | 附加 UI |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `ORG_KEY_TAKEN` | 409 | `orgKey` | 该组织标识已被占用，换一个试试 | `error.field.orgKeyTaken` | 无 |
| 2 | `SPACE_KEY_TAKEN` | 409 | `spaceKey` | 该空间标识已被占用（含已归档空间） | `error.field.spaceKeyTaken` | 无 |
| 3 | `PAGE_TITLE_TAKEN` | 409 | `title` | 同级下已有同名页面 | `error.field.pageTitleTaken` | 「打开已有页面」链接（`details.existingPageId`）；只判同父级**未删除**页面的重名 |
| 4 | `LABEL_KEY_TAKEN` | 409 | `labelKey` | 该标签名已存在 | `error.field.labelKeyTaken` | 无 |
| 5 | `GROUP_NAME_TAKEN` | 409 | `name` | 该用户组名已存在 | `error.field.groupNameTaken` | 无 |
| 6 | `EMAIL_TAKEN` | 409 | `email` | 该邮箱已注册，试试直接登录 | `error.field.emailTaken` | 给「去登录」链接 |
| 7 | `MEMBERSHIP_EXISTS` | 409 | 行级（无字段） | 该成员已在列表中 | `error.field.membershipExists` | 行级提示，**不阻断整表提交**，该行置为已存在态 |
| 8 | `LAST_ADMIN_REMOVAL` | 409 | 行级（无字段） | 组织至少保留一名管理员 | `error.field.lastAdminRemoval` | 阻断该行操作，其余行不受影响 |
| 9 | `LAST_MANAGER_REMOVAL` | 409 | 行级（无字段） | 空间至少保留一名管理者 | `error.field.lastManagerRemoval` | 阻断该行操作（AC-13-6） |
| 10 | `SPACE_KEY_REQUIRED_ON_RESTORE` | 422 | `spaceKey` | 原标识已被占用，请为新恢复的空间指定标识 | `error.field.spaceKeyRequiredOnRestore` | 弹输入框要求新 key 后重试 |
| 11 | `LAST_ORG_MEMBERSHIP` | 409 | 行级（无字段） | 至少保留一个组织 | `error.field.lastOrgMembership` | **退出组织行级阻断**：该行按钮禁用 + 行内说明「请先加入或创建其他组织」；不阻断整表、不弹全局 toast（3.6.7） |
| 12 | `DEFAULT_SPACE_PROTECTED` | 409 | 行级（无字段） | 默认空间不可删除，请先设置其他默认空间 | `error.field.defaultSpaceProtected` | **就地 Toast + 保持弹窗/按钮禁用**：删除、归档按钮不恢复可点，不跳页（3.6.5） |

> **编号说明（v2.3）**：#11、#12 是**表末追加**，原 #1–#10 的编号与顺序保持不变（与附录 B.4 的 12 条计数对应）。若 02 最终只保留其中一条，本文同步删行并回改为 11 条，总数按 B.4 公式重算，**但不允许只删行不改计数**。

**落位机制的硬约定**（与 6.1 一致，此处不重复实现细节）：前端**不认 code**，只认 `fieldErrors` 的 key 是否与表单控件名一致（camelCase：`orgKey`、`spaceKey`、`title`、`labelKey`、`name`、`email`）。key 在表单里不存在 → 降级为 toast，并上报 `traceId`（说明后端与表单字段名已漂移，属契约问题）。

**行级码（无 `fieldErrors`）的例外（v2.3 补）**：`MEMBERSHIP_EXISTS`、`LAST_ADMIN_REMOVAL`、`LAST_MANAGER_REMOVAL`、`LAST_ORG_MEMBERSHIP`、`DEFAULT_SPACE_PROTECTED` 五条没有字段可挂，由**发起该动作的组件**在 `catch` 中按 `code` 就地处理（行内提示 / 就地 Toast + 保持按钮禁用），不进入 `fieldErrors` 落位流程。它们**同样不建 code→文案映射表**，展示的仍是后端 `message`；`code` 只决定"阻断哪一行 / 哪个按钮"这一动作，不决定文案。

### B.3 C 档代表 9 条 + 平台权限专用 3 条（共 12 行，只展示 `message`，前端不写逻辑）

C 档的前端行为是**统一的**：`ErrorPresenter` 默认路径 → toast 展示后端 `message` 原文，不分支、不翻译、不改写。下表只列**文案基线**，用于核对后端 `message` 是否达到可直出的质量；`ErrorPresenter` 不因本表存在而增加任何 `case`。

> **本表结构（v2.2）**：#1–#9 是纯 C 档代表（`QUOTA_EXCEEDED` / `ORG_QUOTA_WARNING` 已随存储用量功能移除，编号顺延重排）；#10–#12 是**平台权限专用**三条（02 v2.2 计入 A 档，故 A 档合计 20 = 17 + 3），虽列在此处便于集中查阅文案基线，但前端对它们**有专门落点**（见 6.1 的平台权限三条小表），不适用"只展示 message"的统一路径。

| # | code | HTTP | 典型触发场景 | 后端 `message` 应达到的效果（文案基线） |
| --- | --- | --- | --- | --- |
| 1 | `UNKNOWN_BLOCK_TYPE` | 422 | 提交含后端不识别的块类型 | 指明是哪种块类型不被支持，而非笼统「保存失败」 |
| 2 | `BLOCK_MODEL_INVALID` | 422 | 块模型结构校验失败 | 指明违反的结构约定（如「块缺少 id」「marks 含未知标记」） |
| 3 | `INCLUDE_CYCLE` | 422 | 引用自己或子页面 | 不能引用自己或自己的子页面，会形成循环引用 |
| 4 | `INVALID_SORT` | 400 | `sort` 参数不在允许枚举内 | 指明允许的排序键列表 |
| 5 | `INVALID_CURSOR` | 400 | `cursor` 解析失败 / 已被伪造 | 提示翻页位置已失效，请重新加载列表 |
| 6 | `PAGE_SIZE_EXCEEDED` | 422 | 正常路径**不应出现**（见下方注） | 若真被返回，展示后端 `message` 即可 |
| 7 | `IMPORT_FORMAT_UNSUPPORTED` | 422 | 导入不支持的格式 | 指明支持的格式清单 |
| 8 | `TEMPLATE_NOT_FOUND` | 404 | 模板已被删除 | 提示模板已不可用，可换一个模板 |
| 9 | `ONBOARDING_STEP_INVALID` | 422 | onboarding 步骤跳转非法 | 指明当前应处于哪一步 |
| 10 | `SYSADMIN_REQUIRED` | 403 | 非系统管理员访问 `/sys/*`，或平台权限在会话期间被撤销 | 说明需要系统管理员权限；**UI 落点固定为 `/o/:orgKey/forbidden`（#48），不就地弹 toast** |
| 11 | `LAST_SYSADMIN_REMOVAL` | 409 | 撤销名单中最后一名系统管理员 | 说明平台至少保留一名系统管理员；**UI 落点：就地 Toast + 撤销对话框保持打开、输入保留、名单刷新** |
| 12 | `SYSADMIN_SELF_REVOKE` | 409 | 撤销自己的系统管理员身份 | 说明不能撤销自己的系统管理员身份；**UI 落点：就地 Toast + 对话框保持打开** |

**关于第 6 行的注**：02 v2 规定「`size` 超过 100 时**后端按 100 处理并在 `page.size` 回显 100**，不返回 422」——理由是报错会让列表白屏，而截断安全且可自愈。所以正常路径下该码不应出现；把「超限截断」与「`size` 非法取值」混为一谈是 v1 文档里容易写错的一处。

### B.4 覆盖自查（对照复核报告 P1-4 的四类要求）

| 复核报告要求覆盖的类别 | 本表落点 | 条数 |
| --- | --- | --- |
| 认证 | B.1 #1–#5（`AUTH_INVALID_CREDENTIALS` / `AUTH_TOKEN_EXPIRED` / `AUTH_REFRESH_INVALID` / `ORG_CONTEXT_STALE` / `ORG_CONTEXT_MISSING`） | 5 |
| 权限 | B.1 #6–#12（组织级 4 条：`ORG_MISMATCH` / `ORG_UNAVAILABLE` / `NOT_A_MEMBER` / `PERMISSION_DENIED`；内容级 3 条：`PAGE_RESTRICTION_DENIED` / `RESOURCE_FORBIDDEN` / `RESOURCE_NOT_FOUND`） | 7 |
| 唯一性冲突（`PAGE_TITLE_TAKEN` 类） | B.2 全部 12 条（含 v2.3 新增的 `LAST_ORG_MEMBERSHIP` / `DEFAULT_SPACE_PROTECTED` 两条 409 保护类） | 12 |
| 校验失败 | B.1 #13 `PAGE_VERSION_CONFLICT`、#16 `UPLOAD_CHECKSUM_MISMATCH`；B.2 #10 `SPACE_KEY_REQUIRED_ON_RESTORE`；B.3 #1–#3 块模型类、#9 onboarding | 7 |
| 限流 | B.1 #17 `RATE_LIMITED` | 1 |

合计覆盖 **41 条**：A 档 **20**（通用 17 + 平台权限 3）+ B 档 **12** + C 档代表 **9** = **41**，与 02 v2.2 §4.6.2 三张表逐条对应，无增无漏。前端 `switch` 的通用分支仍是 17 条，平台 3 条走 `ErrorPresenter.classify()` 的独立分支；B 档中 5 条行级码（见 B.2 末尾）由调用点就地处理，不进 `fieldErrors` 落位。存储用量移除后，码表中**不存在** `QUOTA_EXCEEDED` / `ORG_QUOTA_WARNING`（v2.2）。

---

## 附录 C. 变更记录

| 版本 | 日期 | 变更内容 | 影响章节 |
| --- | --- | --- | --- |
| v2.1 | 2026-12-02 | 与 02 v2.1 契约对齐：双令牌 + 单飞刷新、游标分页、A/B/C 三档错误模型、块模型（20 类块 / 12 种 marks）与 `blocksToDoc` 双向转换、#51 provisioning 落点、Admin 不产生内容读权、camelCase 命名依据。路由 51 条（50 页面落点 + `**`），M 41 / S 6 / A 4。 | 1.6–1.7、2.3、5.1.4a、6.1、附录 A/B |
| **v2.2** | 2026-12-02 | **① 移除「存储用量 / 配额」功能**：删除原 #39 `GET /o/:orgKey/admin/storage` 页（编号不复用）、#11 组织主页配额卡与 `GET /orgs/{orgKey}/storage` 依赖、#41 组织设置的配额页签（`quotaWarningThresholds`，改为「基本信息、默认权限基线、保留期」）、`QuotaBar` 组件与 90% / 95% 阈值与预警条、`QUOTA_EXCEEDED` / `ORG_QUOTA_WARNING` 错误码、4.2 强调色纪律中的配额预警用法；**保留单文件 100MB 上限提示**。<br>**② 新增平台级「系统管理员」与 `/sys` 平台控制台**：#52 概览 / #53 组织管理 / #54 组织详情 / #55 全平台用户 / #56 全平台审计（S）/ #57 管理员名单共 6 页；新增 §3.3.1 平台控制台布局与页面规格、3.2 顶栏两处差异、3.3 平台侧栏、3.4 `/sys` 面包屑规则、3.4.1 系统管理员在组织内的视图规格（`SysAdminBanner` / `SysAdminBadge`，§5.9）、`sysAdminGuard`（§2.4）、错误码三条（§6.1 平台权限三条、§附录 B.3 #10–#12）、8.2 N37/N38。<br>**③ 计数变更**：路由 51 → **56 条（55 页面落点 + `**`）**，M 41 → **45**、S 6 → **7**、A **4** 不变；C 档码表 11 → **12 行**（删 2 加 3），覆盖合计 38 → **39 条**。视觉 token、既有组件视觉、交互状态机未改动。 | 文首版本表、1.1、2.3、2.4、3.1–3.5、4.2–4.3、4.5、5.3.4、5.4.3、5.5、5.8、5.9（新）、6.1、8.1、8.2、8.6、附录 A.1、附录 B.3/B.4 |
| **v2.3** | 2026-12-02 | **① 预制默认组织固定 `Scrinalis_everyone`，取消注册流程的组织选择步骤**：验证成功 → 自动加入默认组织 → 进入其默认空间。原 #4 `/auth/register/organization`（组织选择）改为 `/auth/welcome`（默认组织入口），**编号 4、M 级不变**，API 改为 `GET /me/home`（`GET /me/org-invitations` 仅用于非阻断提示条）。<br>**② 默认组织 / 默认空间落地**：`GET /me` 增加 `defaultOrgKey`、`GET /orgs/{orgKey}` 增加 `defaultSpaceKey`；#9 增加「默认」徽标、设为默认组织（`PATCH /me`）、我的邀请入口；#45 增加默认组织下拉（只列已加入组织，保存后就地 Toast 不跳转）；#23 增加默认空间标识、设为默认空间（`POST /orgs/{orgKey}/spaces/{spaceKey}/set-default`）与删除/归档保护；#54 增加平台默认组织标识与设为平台默认组织（`POST /sys/orgs/{orgKey}/set-default`，原因 + 二次确认，仅系统管理员）；#11 增加无默认空间提示。<br>**③ 落点统一**：新增 `defaultHomeResolver`（§2.4），登录成功 / 根路径 `/` / `**` 统一 `GET /me/home` → 空间或组织主页，解析失败回 `/orgs`。<br>**④ 组件与章节**：新增 §3.6「默认组织与默认空间入口规格」、§5.10 `DefaultOrgBadge` / `DefaultHomeRedirect`、§1.7.9 契约小节。<br>**⑤ 错误码**：新增 `LAST_ORG_MEMBERSHIP`(409) 与 `DEFAULT_SPACE_PROTECTED`(409)，B 档 10 → **12** 条，覆盖合计 39 → **41 条**（A 20 + B 12 + C 9）。<br>**⑥ 计数不变**：路由仍 **56 条（55 页面落点 + `**`）**、M 45 / S 7 / A 4（#4 仅改路径与语义）。视觉 token、既有组件视觉、交互状态机未改动。 | 文首版本表、1.5、1.7.1、1.7.9（新）、2.3、2.4、2.5-A、3.2、3.3.1.4、3.3.1.5、3.6（新）、5.8、5.10（新）、6.1、7.2、7.4、7.5、8.1、8.6、附录 A.1、附录 B.2/B.4 |
