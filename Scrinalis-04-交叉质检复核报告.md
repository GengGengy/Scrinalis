# Scrinalis 三份交付文档交叉质检与一致性复核报告

> **归档说明**：本文是 2026-12-02 对 v0.9 / v2.0 版本的历史复核记录，行号、md5、端点计数与路由数均基于当时的文件版本，**不代表当前定稿状态**。当前有效文档为 `01-PRD-需求文档.md`（v1.0）、`Scrinalis-02-实现方案与架构设计.md`（v2.1）、`Scrinalis-03-前端与UI设计规格-AI阅读版-v2.md`（v2.1）。05 终局报告中的“无未修项”结论已被 v2.1 收敛结果取代。

**复核对象**

| 编号 | 文档 | 本地校验 | 规模（实算） | 云端链接 |
| --- | --- | --- | --- | --- |
| 01 | 功能产品设计需求文档（PRD） | `src/01-PRD.md`，md5 `463bd811…78c258` | 49,478 字符 / 1,216 行 | https://my.feishu.cn/file/ZgojbDSWFoBt7ixvzNdcqa3lngI |
| 02 | 实现方案与架构设计 | `src/02-ARCH.md`，md5 `1c88296e…b293` | 88,278 字符 / 2,212 行 | https://my.feishu.cn/file/UQKOb6wrGoEnWCxeIfucVDrPnib |
| 03 | 前端与 UI 设计规格（AI 阅读版） | `src/03-UI.md`，md5 `07555356…7169` | 70,465 字符 / 1,807 行 | https://my.feishu.cn/file/C8asb6ggLod5uEx0b7OchKk3nKe |

**复核方式**：三份文档全量通读（非抽样），所有计数、端点清单、路由清单、对比度数值均由脚本复算；冲突点逐条回到原文行号取证。本文所有行号均基于上述 md5 对应的本地文件版本。

**结论先说**：三份文档的单体质量都在水准之上——PRD 的需求分层与验收纪律、架构的分库隔离设计与安全漏堵点清单、前端规格的设计 token 与对比度校验，都是可直接落地的水平。**问题不在单份文档，在两份文档之间的契约**：02 与 03 在鉴权、路由、分页、错误模型、块模型五个维度上各自成体系且互不兼容，而 03 又明确声明「以 02 为准、改 `core/api` 适配层」却未给出适配映射。用户按现状执行的结果是：后端按 02 实现、前端 AI 按 03 生成，联调时全线对不上。

**问题总计 21 条：P0 共 2 条，P1 共 9 条，P2 共 10 条。**

---

## 一、覆盖性核对

用户原始需求逐项检查。

| # | 需求项 | 结论 | 证据与说明 |
| --- | --- | --- | --- |
| 1 | 注册流程区分组织 | **通过** | PRD §2.3（L89–98）、§2.4（L108–116）定义三条进入路径；03 §2.5-A（L389–400）给出注册三分支交互流；02 §2.5.3（L497–533）给出 `FinalizeOrgSelectionAsync` 三分支实现。三方一致。 |
| 2 | 不同组织分库 | **通过** | PRD §2.5（分库六项产品级约束）；02 §2.1–2.8 全章（库命名、`PooledDbContextFactory` 路由、四层隔离）；03 无需承担。合理切分。 |
| 3 | 可新建组织 | **通过** | PRD FR-02；02 `POST /orgs`（L1358）+ §2.5.4 建库六步流水线；03 路由 #10 `/orgs/new`（L320）。**但有执行缺口**：见 P1-6（初始化进度页无落点）。 |
| 4 | 默认组织 `Scrinalis_everyone` | **通过** | PRD §2.3 L94–96（规则 1 未选→加入、规则 2 选了别的→不加入）；02 L517 / L531–532（`Skip` 分支显式落默认组织）；03 L397、L1616–1622（「暂不选择」文案与后果说明）。三份口径一致，**且 02 明确点出 PRD 两条规则方向相反、实现必须严格区分**（L531），这是跨文档一致性做得最好的一处。 |
| 5 | 不选组织即进默认 | **通过** | 同上。03 L400 额外禁止「跳过并稍后设置」第三选项，理由是会产生「无组织用户」，与 PRD R1 衔接。 |
| 6 | 其余功能对齐 Confluence | **通过（超额）** | PRD §5.1 映射表列 35 项 Confluence 能力（要求 ≥15 项）；实际功能域 36 个（FR-01~FR-36），MoSCoW 实算 M 26 / S 8 / W 2。 |
| 7 | 文档区分前端 / 后端 | **通过** | 02 第三、四章分别「后端设计（.NET / ASP.NET Core）」与「前端设计（Angular 集成契约）」；03 全文为前端 + UI。切分清晰。 |
| 8 | 额外一份面向 AI 的前端 + UI 文档 | **通过** | 03 第 8 节专设「AI 编码注意事项」：MUST 23 条（脚本实算）、MUST NOT 30 条（分组编号 N1–N30）、命名规范、§8.5 契约未知处理、§8.6 交付前自检 6 项。这是三份里最贴合「给 AI 读」定位的部分。 |
| 9 | 每份都有 `.md` | **通过** | 三份均以 `.md` 上传云盘（`subType: "md"`），本地文件字节数与云端回读一致，无截断。 |

**覆盖性小结**：9 项需求全部有对应载体，无缺失项。但「可新建组织」一项在**执行链**上不完整——03 禁止组织处于 `Provisioning` 时进入组织页，却没有任何前端落点承接这个等待过程（P1-6）。

---

## 二、交叉一致性核对

### 2.1 三方链路总览（实算）

| 维度 | 01 PRD | 02 架构 | 03 前端 | 是否对齐 |
| --- | --- | --- | --- | --- |
| 功能编号 | FR-01~FR-36，AC 163 条 | 附录 A 逐条映射 17 行 | 章节按域组织，引 AC 编号 | 部分对齐（见 P1-6） |
| API 端点 | 不承担 | 95 条（脚本实算） | 未列端点清单，仅给契约约定 | 缺端点清单 → P1-6 |
| 前端路由 | 不承担 | `/orgs/:orgKey/**`（L1618） | `/o/:orgKey/**`（L297） | **冲突 → P1-2** |
| 认证方式 | NFR-S2（L727） | 双 token + Bearer（L706–707） | Cookie-only（L212–217） | **冲突 → P0-1** |
| 分页信封 | AC-15-2 需服务端 total | 游标 `hasMore`（L1762） | offset `total`（L232–237） | **冲突 → P1-3** |
| 错误模型 | 不承担 | 大写下划线 + 中文 message（L1718–1719） | 点分小写 + 英文 message（L246–247） | **冲突 → P1-4** |
| 块模型 | FR-09 R1/R2 清单 | 结构化 JSON + 封闭枚举（L1060–1085） | TipTap 节点，20 行块表 | **无映射层 → P1-5** |
| 权限模型 | FR-13 R1–R8 | 四步判定链 + 10 漏堵点 | 只做可见性降级（L42） | 对齐 |
| 组织切换 | §2.3 / FR-28 R4 | refresh 通道复用（L729–752） | 路由跳转 + `orgEpoch`（L402–410） | 流程对齐、路径冲突 |
| 默认组织 | §2.3 规则 1/2 | Skip 分支（L517） | L397 固定文案 | 对齐 |
| Admin 不获内容权 | FR-13 R6（L350） | 判定链不短路（L836） | 无对应约束（未声明） | 缺口 → P2-8 |

### 2.2 PRD 功能 → 实现载体

PRD 36 个功能域中，**29 个**在 02 有明确端点、在 03 有路由落点。**7 个**存在载体缺口，逐项列示（下表另含 1 项已对齐的对照行，用于说明该域不成问题）：

| PRD 条目 | 级别 | 02 落点 | 03 路由 | 缺口 |
| --- | --- | --- | --- | --- |
| FR-17 页面模板与模板库 | M | 仅 `templates` 表（L1032）+ `POST /spaces/{spaceId}/pages` 的 `templateId` 参数（L1400） | #24（L334）、#28（L338） | **无模板 CRUD / 列表端点** → P1-6 |
| FR-36 组织初始化与引导 | M | **全文 0 次 `onboarding`** | #12（L322） | **无端点** → P1-6 |
| FR-18 标签管理 | S | `labels`/`page_labels` 表（L1031），`/search` 有 `labels[]` 参数（L1437） | #29（L339）、#30（L340） | **无标签 CRUD / 合并端点** → P1-6 |
| FR-23 回收站（组织级） | M | 仅空间级 `/spaces/{spaceKey}/trash`（L1394） | **#42 组织回收站（L352）** | **无组织级端点** → P1-6 |
| FR-24 页面归档视图 | S | `spaces/{spaceKey}/archive`（L1387–1388） | #26（L336） | 端点存在但归档**页面**级入口未列 |
| FR-11 R3 跨空间草稿聚合 | M | 仅页面级 `/pages/{pageId}/drafts`（L1417） | **#35 跨空间草稿聚合（L345）** | **无聚合端点** → P1-6 |
| FR-21 R6 通知偏好 | M | `GET/PUT /me/notification-preferences`（L1460） | #44（L354） | 对齐 |
| FR-12 R4 编辑态协作提示 | M | `GET /pages/{id}/head`（L1784、L2113） | **03 全文 0 次 `/head`、0 次「轮询」** | **前端无实现说明** → P1-7 |

### 2.3 命名一致性

- **`orgKey` vs `org_key`**：02 数据库列为 `org_key`（下划线，L199、L223），API 路径参数为 `{orgKey}`（camelCase），03 路由参数为 `:orgKey`。02 §4.3 用 `:orgKey`。**命名可接受**（DB 列名与 API 参数本就分属两种命名域），但 03 §1.7 L225 声明「字段命名 camelCase（.NET `System.Text.Json` 默认行为）」——`System.Text.Json` 默认**不做** camelCase 转换，需显式配置 `JsonNamingPolicy.CamelCase`。02 未交代该配置。→ **P2-9**
- **错误码命名**：见 P1-4，两种体系互不重叠。
- **块类型命名**：02 用 `heading`/`paragraph`/`table`/`image`/`include`/`code`（小写单数，L1064–1075），03 用中文名 + TipTap 扩展名（`StarterKit heading`、`ImageBlockExt`）。可对应，但**无对照表**。→ P1-5 的一部分。
- **`blockId` 生成格式**：02 要求 **ULID / UUID v7**（L1082），03 要求 **UUID v4**（L946）。v7 是时间有序、v4 是随机——两者在索引局部性与排序行为上不同。→ **P2-2**


---

## 三、技术合理性抽查（按风险优先）

### 3.1 分库路由：越权 / 跨组织泄漏

**结论：方案本身是扎实的，但有一处安全结论落空。**

02 的设计值得肯定，四点都写到了位：

- 组织上下文**只从 JWT `org_id` 声明推导**，前端传参一律不参与选库（L286–288），并说明理由——放 URL 里会导致「每个端点都要比对、漏一个就是越权漏洞、新增端点时容易忘」。
- URL 中的 `orgKey` 只做一致性校验，不一致返回 `403 ORG_MISMATCH`（L1633）。
- **四层隔离**（连接 / 进程 / 请求 / 编译期），任一层单独失效不构成越权（§5.1）；路由类仅 `Infrastructure` 可见，用编译期封堵绕过。
- **10 个漏堵点**逐条列明（L1909–1941），其中 ① 以 ID 寻址端点必须独立判定、② 子资源回溯父资源、④ move/copy 权限逃逸、⑤ 搜索 count 与列表同 `WHERE`、⑥ 统一 404 防枚举——这些都是真实高频漏洞，说明作者有实战经验。

**但有三个具体缺口：**

1. **检索 SQL 的权限过滤缺页面级限制（已在自己文档里承认，却未落到 DDL）**。02 §3.6.4 的检索 SQL（L1210–1236）只做了空间级过滤；L1241 文字承认「页面级的『仅组 G 可见』需要额外条件……务实做法是在 `search_documents` 上冗余一个 `restricted_group_ids uuid[]` 列」。**而 §3.6.3 的建表 DDL（L1178–1199）里没有这一列**，L1941 却又依赖它。三处自相矛盾。按现 DDL 建表，检索会返回「用户在空间内可见、但页面受限」的内容，即 **跨权限泄漏**。→ **P0-2（见分级表，归入 P0）**

2. **`ts_headline` 是唯一服务端产出标记的地方，但前端无承接规格**。02 L1904 明确要求「前端用专用组件插入，不用 `innerHTML` 直塞」，03 §5.6（L1265）只说「高亮用 `<mark>` 语义标签」，**没有这个专用组件的规格，也没有禁止 `innerHTML` 的约束**（03 全文 0 次 `innerHTML`、0 次 `XSS`、0 次 `sanitize`）。→ **P1-1**

3. **附件直链与会话组织不匹配时的行为未定义**。02 ② 要求子资源回溯父资源（L1917），这条是对的；但附件 `GET /attachments/{id}/content`（L1449）的路径**不含 `orgKey`**，若用户切组织后拿着旧标签页的附件 ID 直接访问，判定依赖「当前会话组织」还是「附件所属组织」，02 未明说。按 02 的四层隔离，连接层只认会话组织，此时会得到 404——行为安全但**未写明预期**，实现者可能写成「按附件 ID 跨库查」。→ **P2-6**

### 3.2 富文本 XSS 防护：前后端落点

**结论：后端设计正确且有根治思路，前端完全缺位。**

02 的路线是对的，而且比多数方案更彻底：

- **存结构化块模型 JSON，不存 HTML**（L1084：「文本一律存纯文本 + marks 数组，不存 HTML 片段。这是 XSS 的根治手段：渲染时由前端按 marks 生成 DOM，服务端不产生任何 HTML」）。
- 封闭 `type` 枚举 + `BlockTypeRegistry`：保存时拒绝未注册类型、读取时降级（L1083）。
- 前端禁止 `innerHTML = block.text`（L1893）；纯文本字段用插值而非 `[innerHTML]`（L1895）。

**前端侧的问题在于「只给了禁令，没给实现」：**

03 §5.1 给了 20 行块类型表，每行写了 TipTap 实现（`StarterKit paragraph`、自研 `ImageBlockExt` 等），但**没有一处说明「服务端块 JSON → TipTap 文档」的转换代码**。02 的块模型是**扁平 `blocks` 数组**、marks 是**字符串数组**（`"marks":["bold"]`，L1067）、`link`/`mention` 是**独立 content 节点**（L1069–1070）；TipTap 是 **`doc > block+ > inline*` 树**、marks 是**对象数组**（`{type:'bold'}`）、link/mention 是 **marks 而非节点**。两者结构不同构。03 全文只在 L950 提了一句「若后端未存，前端需在加载时按顺序补生成」——这是 blockId 的问题，不是结构转换。

一个 AI 拿到 03 只能造出 TipTap 文档，造不出转换器；而转换器正是「不产生 HTML、只生成 DOM」这条根治路线**唯一必须的落点**。缺了它，AI 极可能退化成 `editor.commands.setContent(html)` 或 `innerHTML`，把后端精心设计的防 XSS 架构一次性废掉。→ **P1-5（合并计入）**

### 3.3 编辑器选型与存储格式自洽性

**结论：选型论证充分，与存储格式的衔接是断的。**

03 的选型说明质量很高（L69）：TipTap 官方对 Angular 只列 "Community efforts"（`sibiraj-s/ngx-tiptap`），无 first-party 绑定，因此不引社区封装、用 `@tiptap/core` 的 `Editor` 类手动挂载；锁 `3.35.x` 小版本；`ngx-editor` 因扩展性与块级装饰能力不足被排除。**理由具体、可核验、有取舍**。

自洽性问题在于**存储形态与编辑器形态的对应关系没有交叉说明**：02 选了块模型（因「HTML 存不下块级 diff、块级评论锚点」），03 选了 TipTap（ProseMirror 内核，天生是树）。两者都在自己的文档里论证了「为什么不用 HTML」，但没有一份文档写「块模型 ↔ ProseMirror 的映射规则」。02 L2060 的取舍表里有一句「前端要写转换层」——**承认了存在转换层，但没有规格**。→ 与 P1-5 同一根因。

### 3.4 搜索方案与 MVP 匹配度

**结论：方案与 MVP 匹配良好，但两处与自家规则冲突。**

匹配的部分：PostgreSQL `tsvector` + GIN + 中文分词（`zhparser` 优先、`pg_jieba` 可热加载），不引 Elasticsearch——对 MVP 是正确的克制。`GENERATED ALWAYS AS ... STORED` 让索引自动维护（L1201），`setweight A/B` 把「标题权重 > 正文」变成索引结构（L1203），`plainto_tsquery`/`websearch_to_tsquery` 防非法输入（L1171），`pg_trgm` 兜底，切换点已写明。这些都对。

两处冲突：

1. **`LIMIT @limit OFFSET @offset`（L1210、L1235）违反 02 自家 §4.7 的「游标分页优先，禁 `page=2`」（L1766、L1813）**。搜索结果是并发写入最频繁的一类数据，正是 02 自己点名要用游标的场景。SQL 用 offset、规则说禁 offset，实现者不知听哪个。→ **P2-1**
2. **`search_documents` DDL 缺两列**：除前述 `restricted_group_ids`（P0-2）外，`labels` 也未建列，但 `/search` 端点接受 `labels[]` 参数（L1437）且 FR-18 R2 要求标签检索。按现 DDL，标签过滤无法在 SQL 内完成，只能回表 → 破坏「权限过滤在检索阶段完成」的同一条设计原则。→ **P0-2 的一部分**

---

## 四、可执行性评估

### 4.1 后端文档（02）能否照做

**总体可照做，且质量在同类文档之上。** 具体到位的地方：

- 连接路由给出中间件伪代码 + 4 种结果分支（L390–417），不是「用工厂模式路由」这种空话。
- 九类核心表字段级 DDL（`organizations` L220、`org_memberships` L223、`pages` L919–926、`search_documents` L1178–1199 等）。
- API 清单 95 条端点，按 9 个模块分组，含方法、路径、关键参数与 AC 引用。
- 建库六步流水线（L538–541）含可重入判断。
- 权限判定四步链 + `_implies` 动作蕴含表。
- 10 个漏堵点每条都给了「规则」而非「注意」——可直接转成代码约束。

**空泛处 4 处（均已归入分级）**：

1. `GET /pages/{id}/head` 在 §4.8（L1775、L1784）与 §6 表格（L2113）被当作既成端点使用，**但 §3.8 API 清单 95 条里没有它**（脚本核对：`/head` 在 L1332–1470 区间命中为 False）。这是**文档内部自相矛盾**，实现者会漏做。→ **P1-7**
2. 6 个端点缺失（模板 CRUD、onboarding、标签 CRUD、组织回收站、跨空间草稿聚合、导入）→ P1-6。
3. `Idempotency-Key` **02 全文 0 次**，但 03 三处要求前端发送（L258、L1046、L1688）并列入交付自检（L1790）。后端如何接收、去重窗口多长、冲突时返回什么，全无定义。→ **P1-3（并入契约缺失组）**
4. `GET/PUT /me/notification-preferences`（L1460）写在「通知、收藏、导出」模块末尾，未给请求体字段（按事件类型的枚举有哪些），而 03 #44 页面要求「按事件类型开关」——枚举缺失，前端只能等后端。→ **P2-4**

### 4.2 前端文档（03）AI 能否直接执行

**设计值层面非常可执行，契约层面不可执行。**

设计值具体到可抄：

- 色板给 HEX + token 名（`#30527F` = `--scr-brand-600`），24 组对比度逐行给出实测值（脚本复算 24/24 完全匹配，差值 ±0.00）。
- 字号 8 阶、间距 11 档（0/4/8/…/64），并规定「只允许这十一档」。
- 50 条路由逐行编号，含权限要求、分级、说明。
- 30 段可直接抄用的代码/结构骨架（含 `app.config.ts`、编辑器挂载、`StateView`、保存状态机、`ErrorBoundaryService`）。
- §8.1 MUST 23 条（脚本实算）+ §8.2 MUST NOT 30 条（分三组，编号 N1–N30）+ §8.5 契约未知时 `TODO(contract)` 三步处理 + §8.6 六项交付自检。这套约束的有效性很高——它把「AI 不要自己发明」变成了可判定条款。

**不可执行的三处**：

1. **§1.7 自称「假设，待 02 号文档确认」，而 02 已经存在且结论相反**。03 L210 说「最终以后端实际契约为准」，L1803 说「与 02 号冲突时以 02 号为准，改 `core/api` 适配层」——**但三份文档是同一批交付的，03 写作时 02 已存在**（02 于 L1798 回传，03 于 L1806 回传，02 更早）。以「尚未落定」为由把 5 项契约写成假设，等于把已可确定的事实退化成待办。→ 这是 P0-1 / P1-3 / P1-4 的共同成因。
2. **§1.7 的 5 项假设全部与 02 冲突**（鉴权、Base URL、分页、错误模型、幂等）。AI 按 §8.1 第 1 条「路径、参数名一字不改」执行，会忠实实现一份错契约。
3. **§7.7 不是错误码映射表**。03 L1406 要求「`message` 禁止直出，必须经 `code` → 中文文案映射（第 7.7 节）」，但 §7.7（L1649–1660）是「禁止出现的文案形态」表，**没有 code → 文案的映射表**。全文搜 `page.title.duplicate` 只在 L246 出现一次（作为 `code` 字段的示例）。而 L1662 又说文案放 `zh-CN.json` 按域分组。即：AI 被要求做一张不存在的表。→ **P2-3**

### 4.3 可执行性总评

| 文档 | 单体可执行性 | 契约可执行性 | 综合 |
| --- | --- | --- | --- |
| 01 PRD | 高（AC 163 条给定—当—则，可测） | 不涉及 | 高 |
| 02 架构 | 高（DDL、伪代码、端点清单齐） | 中（6 端点缺失、1 端点自相矛盾、幂等未定义） | 中高 |
| 03 前端 | 高（设计值全部具体） | **低（5 项假设与 02 全面冲突）** | 低 |

---

## 五、问题分级清单

> 分级口径：**P0** = 会导致用户做错方向或产生数据 / 安全风险；**P1** = 功能缺失或口径冲突，联调必然返工；**P2** = 质量瑕疵，不影响主流程但会拉低交付质量。
> 每条给出「出处 / 影响 / 修复建议」三要素。行号基于本报告开头所列 md5 版本。

### P0（2 条）

#### P0-1 鉴权契约根本冲突：03 按 Cookie-only 实现，02 是双 token + Bearer

- **出处**
  - 03 §1.6（L189–195）：`provideHttpClient(withFetch(), withInterceptors([credentialsInterceptor, errorInterceptor]))` —— 只有 credentials 与 error 两个拦截器，**没有 auth/token 拦截器**。
  - 03 §1.7（L212–217）：认证与会话段落，明确「前端不读取、不存储、不拼接令牌；所有请求依赖浏览器自动带 Cookie（`withCredentials: true`）」「禁止把任何凭证写入 `localStorage`/`sessionStorage`」。依据写的是「PRD NFR-S2 规定会话令牌 `HttpOnly + Secure + SameSite`」。
  - 03 §1.7（L216）：CSRF 方案为「后端下发可读 CSRF Cookie，前端复制到 `X-CSRF-Token`」。
  - 02 §3.2.1（L702–707）：**双 token 模型**——access token 在**内存（JS 变量）**、15 分钟；refresh token 在 HttpOnly Cookie、7/30 天。
  - 02 §3.2 说明（L54）：浏览器持 access token（内存）+ refresh token（HttpOnly Cookie）。
  - 02 §4.5（L1677–1707）：登录响应体 `{ accessToken, expiresIn, user, orgs[] }` → `tokenStore.set(accessToken)`（**仅内存**）；401 走 **single-flight 刷新**（L1683–1695），刷新后**重放原请求**。
  - 02 §5.3（L1907）：**「access token 在 Authorization 头（非 cookie），本身不受 CSRF 影响」**——CSRF 只需保护 `refresh` 与 `logout` 两个端点。
  - 02 §1.1（L53）、§4.5（L1677）通篇使用 `/api/v1/*`。
- **冲突性质**：不是措辞差异，是**两条互斥的实现路线**。
  - 03：所有请求靠 Cookie 自动携带 → 需要 CSRF 保护全部写接口。前端无 token 存储、无刷新逻辑、无 401 重放。
  - 02：业务请求靠 `Authorization: Bearer <内存 access token>` → 不需要 CSRF（仅 refresh/logout 校验 Origin）；401 需拦截器触发 refresh 并重放。
  - **按 03 生成的 Angular 代码，接 02 的后端，结果是：所有业务请求不带 `Authorization` 头 → 全部 401**。且因 03 无 refresh 逻辑，401 后直接登出（L217），用户无法保持会话。
- **根源**：03 L212 从「PRD NFR-S2 说会话令牌 HttpOnly」推出「令牌由服务端以 Cookie 下发、前端不可读」。PRD NFR-S2（L727）原文只说「会话令牌 HttpOnly + Secure + SameSite」，**并未规定只有一个令牌**。02 用「refresh 在 Cookie（满足 HttpOnly）+ access 在内存（不受 CSRF）」的方式同时满足 NFR-S2 与安全目标。03 的推断是过度解读，把 NFR-S2 读成了「唯一令牌且必须是 Cookie」。
- **影响**：**用户按 03 生成前端、按 02 实现后端，联调第一天所有接口 401，且无刷新机制。这是「会导致用户做错方向」的典型**。若用户反过来信 03，会让后端改成 Cookie-only 单令牌，则丢掉 02 的 CSRF 免保护优势，并需重做 §3.2 整章。
- **修复建议**（推荐保留 02 的双 token，改 03）：
  1. 03 §1.7 认证段落改为：access token 由登录/刷新响应体返回，前端存 `tokenStore`（**内存，不落 storage**），由 `authInterceptor` 写入 `Authorization: Bearer`；refresh token 由服务端以 HttpOnly Cookie 下发，前端不读。
  2. 03 §1.6 `app.config.ts` 拦截器链改为 `[authInterceptor, errorInterceptor]`；`credentialsInterceptor` 保留（refresh 请求需 `withCredentials: true`）。
  3. 03 §1.7 补 401 single-flight 刷新与重放逻辑，与 02 §4.5（L1683–1704）逐条对齐，含 `ORG_CONTEXT_STALE` 不刷新直接重建上下文的分支。
  4. 03 删除「CSRF Cookie → X-CSRF-Token」全量方案，改为「仅 refresh / logout 校验 `Origin`/`Referer`」（与 02 L1907 一致）。
  5. 03 在 §1.7 顶部加一句溯源修正：「PRD NFR-S2 约束的是**会话令牌的存储属性**，不是令牌数量；本文采用 access 内存 + refresh HttpOnly Cookie 的双令牌，与 02 §3.2.1 一致。」


#### P0-2 `search_documents` 建表 DDL 缺列，按 DDL 建表将产生跨权限内容泄漏

- **出处**
  - 02 §3.6.3 `search_documents` 建表 DDL（L1178–1199）：列为 `id / doc_type / object_id / space_id / page_id / title / body / search_vector / author_user_id / updated_at / visibility`。**无 `restricted_group_ids`、无 `labels`**。
  - 02 §3.6.4 检索 SQL（L1210–1236）：`WITH visible AS (...)` 只做**空间级**权限过滤（`p.scope_type = 20` 即空间、`actions & 1` 即 View）。
  - 02 §3.6.4 说明（L1241）：明确承认「上面的 SQL 只做了空间级过滤。页面级的『仅组 G 可见』需要额外条件。务实做法是在 `search_documents` 上冗余一个 `restricted_group_ids uuid[]` 列，索引时把该页的收窄限制展开写进去，检索时加 `AND (restricted_group_ids IS NULL OR ...)`」。
  - 02 §5.4 ⑩（L1941）：再次依赖该列——「任何需要用户可见性判断的产物（如搜索索引的 `restricted_group_ids`）只存权限元数据」。
  - 02 §6 里程碑（L2111）：把「页面限制（`restriction_kind`）、自上而下收窄、`restricted_group_ids` 同步」列为页面级权限的交付项。
  - 02 §6 风险（L2156）：再次强调「3.6 的权限过滤依赖 `restricted_group_ids` 这个由权限模块维护的字段」。
  - 02 §3.8 `GET /orgs/{orgKey}/search`（L1437）：参数含 `labels[]`，但 DDL 无 `labels` 列。
- **矛盾性质**：**同一份文档内，说明段与 DDL 段不一致**。四处文字（L1241、L1941、L2111、L2156）都要求存在 `restricted_group_ids`，唯一的建表语句里却没有它。这不是跨文档冲突，是本文档自身的实现断链。
- **影响**：**P0 级别，因为后果是数据泄漏而非功能不可用。**
  - 若实现者严格照 DDL 建表（AI 或新接手工程师极可能如此，DDL 是可执行的最小事实源），则检索 SQL 里那条 `AND (... restricted_group_ids ...)` 无法写，只能退回 L1235 的现状——**空间级可见但页面受限的页面会出现在搜索结果里**。
  - 具体场景：空间 S 对 `all-members` 开放 View；页面 P 在 S 内，设置了「仅组 G 可查看」的限制（PRD FR-13 R3、AC-13-5）。用户 U 不属于 G。按现 DDL + 现 SQL，U 搜关键词能命中 P 的**标题与正文摘要**（`ts_headline` 片段直接返回内容）。
  - 这直接违反 PRD FR-13 R3「页面限制不得突破空间级授权」的反向约束、FR-15 R5「权限过滤在检索阶段完成，不得先返回再裁剪」，以及 NFR-S8「不泄漏对象存在性」。
  - 同时 `labels[]` 参数无列可依，标签过滤只能在应用层事后过滤，破坏「同一个 `WHERE`」原则（02 §5.4 ⑤ 自己点名这条是最容易漏的地方）。
- **修复建议**：
  1. 02 §3.6.3 DDL 补两列：
     ```sql
     restricted_group_ids uuid[] NULL,   -- 页面级收窄展开；NULL 表示无页面限制
     labels              text[] NULL,    -- 标签归一后的 label_key 数组，供 labels[] 过滤
     ```
  2. 补两个索引：
     ```sql
     CREATE INDEX ix_search_restricted ON search_documents USING GIN (restricted_group_ids);
     CREATE INDEX ix_search_labels     ON search_documents USING GIN (labels);
     ```
  3. 02 §3.6.4 SQL 的 `WHERE` 补两条：
     ```sql
     AND (d.restricted_group_ids IS NULL
          OR EXISTS (SELECT 1 FROM group_members gm2
                     WHERE gm2.user_id = @userId
                       AND gm2.group_id = ANY(d.restricted_group_ids)))
     AND (@labelFilter IS NULL OR d.labels && @labelFilter)   -- text[] 重叠
     ```
  4. 在 §3.6.3 后加一句「**这三列由权限模块与标签模块在页面发布时同步写入；`restricted_group_ids` 为空数组与 `NULL` 语义必须区分：`NULL` = 无限制，`{}` = 无人可见**」——这个空数组陷阱与 02 §2.7「组织内唯一约束的 NULL 陷阱」是同类问题，值得显式写明。
  5. 补一条验收：AC-15-2（搜索结果计数排除无权页面）的测试用例必须含「空间可见 + 页面受组限制 + 用户不在该组」的组合，断言该页面既不出现在 `items`、也不计入 `total`。

### P1（9 条）

#### P1-1 XSS 防护在前端规格无落点，后端架构的根治设计失去承接

- **出处**
  - 02 §5.3（L1893–1895、L1904）：禁止 `innerHTML = block.text`；纯文本用插值；搜索结果高亮是「唯一允许服务端产出标记的地方」，要求「前端用专用组件插入，不用 `innerHTML` 直塞」。02 §3.5.2 L1084 把「不存 HTML、渲染时按 marks 生成 DOM」定为根治手段。
  - 02 §3.6.4（L1225）：`ts_headline` 的 `StartSel=<mark>, StopSel=</mark>`。
  - 03 §5.6（L1265）：搜索结果列表只说「高亮用 `<mark>` 语义标签」。
  - 03 全文：`innerHTML` 0 次、`XSS` 0 次、`sanitize` 0 次、`ts_headline` 0 次。§8.1 MUST 23 条与 §8.2 MUST NOT 30 条中**无一条涉及富文本渲染安全**。
- **影响**：02 把防 XSS 的全部重量压在「前端按 marks 生成 DOM」这一环上，而 03 是给 AI 生成代码的唯一依据。AI 看不到禁令，也看不到专用组件规格 → 极可能用 `[innerHTML]` 或 `editor.commands.setContent(html)` 渲染后端返回的块 / 高亮片段。一旦如此，后端「不存 HTML」的设计被绕开，XSS 面重新出现（`ts_headline` 的 `<mark>` 若未限定标签集与文本转义，更是直通道）。
- **修复建议**：
  1. 03 §5.1.4 增加一节「**块模型 ↔ TipTap 转换契约**」：给出 `blocks[] → doc` 与 `doc → blocks[]` 两个纯函数的签名与规则表（见 P1-5）。
  2. 03 §5.6 增加「`HighlightedSnippet` 组件」规格：输入为后端 `snippet` 字符串，组件**只用** `document.createTextNode` + 白名单标签 `<mark>` 构造 DOM（或解析后逐节点过滤，仅保留 `mark`），**禁止** `innerHTML`。
  3. 03 §8.2 MUST NOT 增补两条：`N31 禁止 innerHTML / [innerHTML] / DomSanitizer.bypassSecurityTrustHtml 渲染任何后端返回的富文本或高亮片段`；`N32 禁止用 editor.commands.setContent 传入 HTML 字符串，只接受结构化 JSON 或 ProseMirror Node`。
  4. 03 §8.6 自检清单补一条：`grep -rn "innerHTML\|bypassSecurityTrust" src/` 必须零命中。

#### P1-2 前端路由体系与后端路由体系冲突（`/o/:orgKey` vs `/orgs/:orgKey`，登录与组织选择路径亦不同）

- **出处**
  - 03 §2.2（L297）：组织上下文统一前缀 **`/o/:orgKey`**；§2.3 路由表 50 条（L311–360）全部按此前缀展开。
  - 02 §4.3（L1613–1628）：`/login`、`/register`、`/verify?token=`、`/org-select`、**`/orgs/:orgKey`** 及其子路由。
  - 02 §4.3 守卫说明（L1634）：进 **`/orgs/:orgKey/**`** 前校验。
- **冲突点逐项**：

  | 语义 | 03 路径 | 02 路径 |
  | --- | --- | --- |
  | 登录 | `/auth/login`（#1，L311） | `/login`（L1614） |
  | 注册 | `/auth/register`（#2） | `/register`（L1615） |
  | 邮箱验证 | `/auth/verify-email`（#3） | `/verify?token=...`（L1616） |
  | 组织选择 | `/auth/register/organization`（#4） | `/org-select`（L1617） |
  | 组织上下文前缀 | `/o/:orgKey` | `/orgs/:orgKey` |
  | 页面 | `/o/:orgKey/spaces/:spaceKey/pages/:pageId`（#16） | `/orgs/:orgKey/spaces/:spaceKey/pages/:pageId`（L1621–1623） |
  | 组织管理 | `/o/:orgKey/admin/*`（#36–42） | `/orgs/:orgKey/admin/*`（L1625–1626） |
  | 个人设置 | `/o/:orgKey/settings/*`（#43–46） | `/orgs/:orgKey/me`（L1627） |

- **影响**：路由是前端骨架，也是 02 §4.3「组织级守卫」的作用域。两套路径无法同时成立。03 §8.1 第 1 条要求「严格按 2.3 的 50 条路由逐条实现，路径、参数名、页面名一字不改」——AI 必然按 03 实现，与 02 的守卫作用域、后端返回的「跳组织选择页」指令（02 L1633 说 `403 ORG_MISMATCH` 应跳 `/org-select`）全部对不上。此外 02 只有约 20 条路由骨架，03 有 50 条，02 的 §4.3 明显是简写但**未声明是简写**。
- **修复建议**：
  1. 以 **03 的 50 条路由为唯一事实源**（它更完整、且是前端执行依据），02 §4.3 改写为「路由骨架见 03 §2.3，此处仅说明守卫与懒加载策略」，并把 `/orgs/:orgKey/**` 改为 `/o/:orgKey/**`。
  2. 统一登录 / 注册 / 验证 / 组织选择四条路径。建议采 03 的 `/auth/*` 前缀（分组清晰、便于 `loadChildren` 懒加载），把 02 的 `/login`、`/register`、`/verify`、`/org-select` 全部替换。
  3. 02 L1633 的「跳 `/org-select`」改为「跳 `/orgs`（组织列表与切换页）」，与 03 #9 对齐。
  4. 02 补一句：「`/o/:orgKey` 与后端 `/api/v1/orgs/{orgKey}` 的 `orgKey` 是同一个值，但**前端路径前缀与 API 路径前缀不必相同**——前者是浏览器可分享地址，后者是服务端资源定位。」这句话能预防后续把两者强行统一。

#### P1-3 分页信封冲突：03 用 offset + `total`，02 明确游标 + `hasMore` 并禁止 offset

- **出处**
  - 03 §1.7（L229–240）：`PagedResult<T> { items, page /*从 1 开始*/, pageSize, total }`；L240 论证「`total` 是 PRD AC-15-2 与 AC-15-7 的前提」；§5.6 L1267 与 §8.2 N3（L1709）进一步规定「N 必须来自服务端 `total`，不得用 `items.length`」。
  - 02 §4.7（L1757–1769）：统一信封 `{ items, page: { size, hasMore, nextCursor } }`；L1766「游标分页优先：页面树、评论、审计日志、**搜索结果**都用游标，因为这几类数据在翻页过程中会被并发写入，offset 分页会漏项/重项」；L1767「**`hasMore` 而不是 `total`**：分库场景下统计总数代价高」；L1768 `size` 上限 100；L1813「分页一律用 `nextCursor`，不要自己造 `page=2`」。
  - 03 §5.6 搜索结果列表（L1273）：`| 分页 | 每页 20 条；「加载更多」按钮（非无限滚动，便于键盘用户到达底部） | — |` —— **「加载更多」本质是游标式交互**，与 §1.7 的 `page/pageSize` 页码模型在 03 内部就已不一致。
- **冲突性质**：**结构性冲突，且两边都有明确的理由与禁止条款，同时 03 内部亦自相矛盾**。03 说必须有 `total`（否则 AC-15-2 的「共 N 条」做不了）；02 说不能给 `total`（分库统计代价高），只给 `hasMore`。更尖锐的是：02 在 L1767 承认「`total` 只在明确需要显示总数的场景（如空间列表、成员列表）才返回」——**但搜索结果正是 03 最需要 total 的地方**，02 却把搜索列进了必须游标的名单（L1766）。
- **影响**：前端列表组件（`PagedResult`）与后端信封（`page.hasMore/nextCursor`）字段完全不同，无法靠改 URL 适配。同时 03 §8.2 N3 会把「用 `items.length` 当总数」列为违规，而 AI 拿不到 `total` 时只能违规或用 `hasMore` 近似——两者都错。AC-15-2 与 AC-15-7 变成无法验收。
- **修复建议**（推荐「分层信封」，两边各让一步，且不牺牲准确性）：
  1. 02 §4.7 承认**两类列表**，并把信封改为可同时表达：
     ```json
     { "items": [...], "page": { "size": 20, "hasMore": true, "nextCursor": "..." },
       "totalCount": 1234, "totalIsExact": true }
     ```
     `totalCount` 仅在调用方显式请求 `?withTotal=true` 时返回（搜索、空间列表、成员列表用）；`totalIsExact=false` 表示是估算值，前端文案改为「约 N 条」。
  2. 02 §3.6.4 的检索 SQL 改为游标实现（见 P2-1），并在 `withTotal=true` 时**复用同一 `WHERE` 跑一次 `COUNT(*)`**（02 §5.4 ⑤ 已要求 count 与 list 共用 WHERE，此处正好落实）。
  3. 03 §1.7 的 `PagedResult` 改为同时支持两种形态：
     ```ts
     interface CursorPage<T> { items: T[]; hasMore: boolean; nextCursor: string | null; totalCount?: number; totalIsExact?: boolean }
     ```
     并说明「页面树 / 评论 / 审计 / 搜索用游标；空间列表 / 成员列表可用 `totalCount`」。删除「`page` 从 1 开始」与 `pageSize` 字段。
  4. 03 §5.6 L1267 与 N3 改写为：「搜索结果的『共 N 条』取 `totalCount`（`withTotal=true` 时由服务端返回，与列表同一 `WHERE`）；`totalIsExact=false` 时文案写『约 N 条』；**禁止**用 `items.length` 代替。」
  5. AC-15-2 / AC-15-7 的验收方式改为「断言 `totalCount` 等于人工核对的可见结果数」。

#### P1-4 错误模型冲突：错误码命名体系、`message` 语义、前端是否自行映射，三项全部相反

- **出处**
  - 03 §1.7（L244–254）：`ApiErrorBody { code, message, fieldErrors, traceId, details }`；L246 示例 `"page.title.duplicate"`（**点分小写**）；L247「`message` 面向**开发者**的英文描述，不直接展示给用户」；L254「前端**必须**把 `code` 映射成中文文案（见第 7 节），禁止把 `message` 直接渲染给用户」。
  - 02 §4.6（L1716–1723）：`ApiError { status, code, message, traceId, fieldErrors, details }`；L1718 示例 `PAGE_TITLE_TAKEN`（**大写下划线**）；L1719「`message` 面向**用户的中文文案（后端给）**」。
  - 02 §4.6 码表（L1728–1742）：12 条码全为大写下划线（`AUTH_INVALID_CREDENTIALS`、`ORG_CONTEXT_STALE`、`PAGE_VERSION_CONFLICT` 等）。
  - 02 §3.8 唯一性冲突（L1472）：`SPACE_KEY_TAKEN` / `ORG_KEY_TAKEN`。
  - 02 §2.4（L303、L405）：`ORG_CONTEXT_STALE`；L417 `ORG_MISMATCH`；L409 `ORG_UNAVAILABLE`。
  - 02 §3.3（L823）：`PAGE_RESTRICTION@{node.Id}` —— **第三种格式**（带 `@` 与运行时 ID 拼接）。
- **三重冲突**：
  1. **命名**：03 `page.title.duplicate`（小写点分）vs 02 `PAGE_TITLE_TAKEN`（大写下划线）。**零重叠**，无法靠兜底兼容。
  2. **`message` 语义**：03「英文、面向开发者、禁止展示」vs 02「中文、面向用户、后端给」。这是**完全反向**的定义——03 让 AI 做一张 code→中文映射表且不许用 message；02 让前端直接用 message 并「不解析 message 之外的文案」（L1743）。
  3. **前端职责**：03 要求前端维护完整中文文案映射；02 要求「前端要按 `code` 分支的只有下面这些（12 条），其余一律提示 message」（L1726）——前端不做全量映射。
- **影响**：AI 按 03 会生成一套点分 code 的 switch 与一张 zh-CN 映射表；后端按 02 返回大写下划线 code + 中文 message。结果是**所有错误都走兜底文案**（03 L254 的「操作未完成，请稍后重试」），用户永远看不到「同级下已有同名页面」这类关键提示。而 03 §6.1 L1406 与 §7.7 L1653 又把「message 禁止直出」写成硬约束，等于把这个错误固化。
- **修复建议**（推荐采 02 的模型，因为它与已实现的码表、`problem+json` 一致，且中文文案由后端统一便于一致性）：
  1. **码形统一为 02 的大写下划线**，03 全文把 `page.title.duplicate` 等示例替换（`PAGE_TITLE_TAKEN`、`INCLUDE_CYCLE`（对应 03 L981 的 `include.cycle`）、`PAGE_VERSION_CONFLICT`）。
  2. **`message` 语义统一为「面向用户的中文文案，由后端下发」**：03 §1.7 L247 改为「中文、可直接展示」；L254 改为「`code` 用于**分支判断**（如 409 走冲突面板），`message` 用于**默认展示**；`code` 有专门交互的按 §6 处理，其余直接展示 `message`」。§7.7 L1653 相应改写。
  3. **03 §7 的 §7.7 定位修正**：现在 L1406 指向「第 7.7 节」求 code→文案表，但 §7.7 是「禁止文案形态」。二选一：(a) 删掉前端映射表要求，改为「展示后端 `message`」；(b) 若坚持前端映射，则在 03 新建「附录 B. 错误码 → 中文文案」表，逐条列出 02 §4.6 的 12 条 + §3.8 的唯一性码 + `INCLUDE_CYCLE`，并声明「与 02 码表同步维护」。推荐 (a)，少一份需同步的事实源。（本条同时是 P2-3 的修复）
  4. **`PAGE_RESTRICTION@{node.Id}` 的格式需澄清**：若该码要暴露给前端，不应把运行时 ID 拼进 code（前端无法 switch）。建议改为固定码 `PAGE_RESTRICTION_DENIED`，受限节点 ID 放 `details.restrictedNodeId`。

#### P1-5 块模型与 TipTap 之间无转换层规格，前后端核心契约断裂

- **出处**
  - 02 §3.5.2（L1058–1085）：块模型 schema 为**扁平结构** `{ version, blocks: [ {id, type, ...} ] }`；行内为 `content` 数组，marks 是**字符串数组** `"marks":["bold"]`（L1067）；`link` 与 `mention` 是**独立 content 节点**（L1069–1070）；`include` 是独立块节点（L1074）。四条硬约定：id 客户端生成、type 封闭枚举、文本存纯文本+marks、include 是引用。
  - 02 §6 取舍表（L2060）：明写「前端要写转换层」。
  - 03 §5.1（L876–1028）：TipTap 3.35.1 + ProseMirror，块表 20 行（L954–976），每行给 TipTap 实现（`StarterKit paragraph`、`StarterKit heading`、`StarterKit table`、自研 `ImageBlockExt` 等）。
  - 03 §5.1.4（L944–950）：只讲 `blockId` 规则，**未讲结构映射**。
- **不同构之处（逐条）**：

  | 维度 | 02 块模型 | TipTap / ProseMirror |
  | --- | --- | --- |
  | 顶层容器 | `{ version, blocks: [...] }`（无 doc 节点） | `{ type: 'doc', content: [...] }` |
  | 块嵌套 | 扁平数组，表格用 `rows: [[...cells...]]` 自描述（L1072） | 树：`table > tableRow > tableCell > paragraph` 多层 |
  | 行内 marks | `"marks": ["bold"]` 字符串数组 | `marks: [{type:'bold'}, {type:'link', attrs:{href}}]` 对象数组 |
  | 链接 / 提及 | 独立 content 节点 `{type:'link', href, text}` / `{type:'mention', userId}` | **marks**（`link`）或自定义 Node/Mark（`mention` 常作 atom node） |
  | 文本承载 | 块级 `text` 字段（`heading` 用 `"text":"背景"`，L1064）；段落用 `content` 数组（L1065） | 统一 `text` 节点（`{type:'text', text, marks}`），标题也必须是 `heading > text` |
  | 空块 / 占位 | 未定义 | ProseMirror 要求每块至少一个空 text node |
  | id 属性位 | 块自身 `id` | `attrs.blockId`（03 L946 已定） |
  | 未知类型 | 服务端读取时降级为纯文本（L1083） | 需 `NodeView` 或转为普通段落 |
- **影响**：这是「前端按 AI 生成」模式下最致命的一类缺口——**结构转换器是必须逐字段手写的代码，AI 无法从两份文档拼出来**。缺它有三种退化路径：(a) AI 用 `editor.getHTML()` 存 HTML，直接废掉 02 的「不存 HTML」与块级 diff；(b) AI 用 `editor.getJSON()` 存 TipTap 原生 JSON，与后端 `blocks[]` 不同构，后端解析失败；(c) AI 自造一套字段名，与 02 的 `BlockTypeRegistry` 封闭枚举冲突（02 L1083 会**保存时拒绝**）。三种都会让「富文本」这条主线在联调时全废。
- **修复建议**：
  1. **03 新增 §5.1.4a「块模型 ↔ TipTap 转换契约」**，至少给出：
     - 一份 **20 行块表的双向映射列**（新增两列：`后端 type`、`TipTap node/mark`）。例：`heading ↔ heading(attrs.level)`；`paragraph ↔ paragraph`；`table ↔ table>tableRow>tableCell>paragraph`；`image ↔ ImageBlockExt(attrs.attachmentId, alt)`；`include ↔ IncludeBlockExt(attrs.pageId, blockRange)`；`status ↔ StatusBlockExt`（注意 03 L968 自己写了「inline 型，非块」，而 02 是块级枚举——**这一处也需澄清**）。
     - 两个纯函数骨架 `blocksToDoc(blocks): JSONContent` 与 `docToBlocks(doc): Block[]`，带类型定义与 `switch` 分支（每个分支写明「未知 type 走什么降级」）。
     - marks 映射表：`["bold"] → [{type:'bold'}]`、`link 节点 → link mark`、`mention 节点 → Mention node`。
     - 空块补齐规则（ProseMirror 要求每块至少一个 text node）。
  2. **02 §3.5.2 补一句反向声明**：「本文的 `blocks[]` 是**唯一持久化格式**；TipTap 的 `doc` JSON 只在内存中存在，进出边界必须经 `blocksToDoc` / `docToBlocks`。禁止把 TipTap JSON 直接提交给 `PUT /pages/{pageId}/draft`。」
  3. **明确 `status` 块的形态**：02 把它当块（`type` 枚举成员），03 L968 标注「inline 型，非块」。二者需统一——建议按 02 作块级（因为 02 L1083 的注册表会按块校验），03 改为块级 `StatusBlockExt`。
  4. 03 §8.6 自检补一条：`断言 docToBlocks(blocksToDoc(x)) === x（round-trip 等价）`，用 PRD AC-09-6 的未知块案例覆盖。


#### P1-6 API 清单缺 6 个端点，导致 5 条 M 级功能与 2 条 S 级功能无实现载体

- **出处与方法**：把 02 §3.8（L1339–1468）的 95 条端点用脚本抽出，与 03 §2.3 的 50 条路由所需的读写操作逐条比对。
- **缺失明细**：

  | # | 缺失端点（建议签名） | 对应功能 | PRD 级别 | 03 路由落点 | 02 现有状态 |
  | --- | --- | --- | --- | --- | --- |
  | 1 | `GET /orgs/{orgKey}/spaces/{spaceKey}/templates`、`POST /spaces/{spaceId}/templates`、`GET/PATCH/DELETE /templates/{id}` | FR-17 页面模板与模板库 | **M** | #24（L334）、#28（L338） | 仅 `templates` 表（L1032）+ `templateId` 参数（L1400），**无任何模板端点** |
  | 2 | `GET /orgs/{orgKey}/onboarding`、`POST /orgs/{orgKey}/onboarding/{step}/complete`、`POST /orgs/{orgKey}/onboarding/skip` | FR-36 组织初始化与引导 | **M** | #12（L322） | **全文 0 次 `onboarding`** |
  | 3 | `GET /orgs/{orgKey}/labels`、`POST /labels`、`PATCH /labels/{id}`（重命名）、`POST /labels/{id}/merge`、`DELETE /labels/{id}` | FR-18 标签管理 | S | #29（L339）、#30（L340） | 仅 `labels`/`page_labels` 表（L1031）+ 搜索 `labels[]` 参数（L1437） |
  | 4 | `GET /orgs/{orgKey}/trash`、`POST /orgs/{orgKey}/trash/{id}/restore`、`DELETE /orgs/{orgKey}/trash/{id}` | FR-23 回收站（**组织级**） | **M** | **#42（L352）「组织回收站」** | 仅空间级 `GET .../spaces/{spaceKey}/trash`（L1394） |
  | 5 | `GET /orgs/{orgKey}/drafts`（跨空间聚合）、`GET /orgs/{orgKey}/drafts/conflicts` | FR-11 R3 草稿入口（组织主页「我的草稿」） | **M** | **#35（L345）「跨空间聚合草稿」** | 仅页面级 `GET /pages/{pageId}/drafts`（L1417，且是**他人可见性**语义） |
  | 6 | `POST /pages/{pageId}/import`、`GET /imports/{taskId}` | FR-26 导入（docx/md/html） | S | #47（L357） | `POST /orgs/{orgKey}/dissolution` 附近无导入；**全文无 import 端点** |
  | 7 | `GET /pages/{pageId}/head` | FR-12 R4 编辑态「他人正在编辑 / 有新版本」 | **M** | 03 **无对应路由**，但 02 自行在多处使用 | 见 P1-7（02 内部矛盾） |
- **影响**：**5 条 M 级功能（模板、引导、组织回收站、跨空间草稿、编辑态提示）在前端有页面、在后端无接口。**
  - 用户按 02 实现后端，03 生成的对应页面（#12 引导、#24/#28 模板库、#35 草稿、#42 组织回收站）打开即 404。
  - 用户按 03 生成前端，AI 会在这些页面调用不存在的端点——03 §8.5 L1779 给出的兜底是 `throw new NotImplementedContractError('page.move')` 占位，但 **AI 需要知道「哪些端点不存在」才可能去占位**；03 未标注任何一个端点为「待 02 确认」，且 §8.5 的示例写的是 `page.move`（该端点实际**存在**，L1406），示例与实际情况错位。
  - 组织级回收站在 03 被列为 **M**，绕开它意味着「已删空间无法恢复」，与 PRD FR-23 的可恢复性目标直接冲突。
- **修复建议**：
  1. **02 §3.8 补 6 组端点**（上表 #1–#6），并各给 1 行参数/返回说明。其中组织级回收站与跨空间草稿聚合可直接复用现有 `trash_entries` 表（L1033 已有 `object_type`/`object_id`/`purge_after`），只需换查询范围。
  2. **02 的 APPENDIX A 对照表补 6 行**，把 FR-17 / FR-36 / FR-18 / FR-23（组织级）/ FR-11 R3 / FR-26 逐条映射到新增端点，避免下次再漏。
  3. **03 §2.3 路由表增一列「API 依赖」**，逐条列出该页面调用的端点（哪怕只写 `POST /pages/{pageId}/publish`）。这样任何人（包括 AI）都能立刻发现「有页面无接口」。
  4. **03 §8.5 改写**：删掉 `page.move` 这个错例，改为「§2.3 路由表『API 依赖』列为空或标注 `TODO(api)` 的页面，一律 `throw new NotImplementedContractError` 占位，**不得**自造 URL」。
  5. 若用户在 MVP 内确实不做模板库 / 引导 / 标签，则**在 03 把对应路由降级为 S 或标注「本期不做」**——现状是 PRD 定 M、03 定 M、02 无端点，三方对不上，而不是「明确不做」。

#### P1-7 `GET /pages/{id}/head` 在 02 内部自相矛盾：正文多处使用，API 清单里不存在

- **出处**
  - 02 §3.8 API 清单（L1339–1468）：**95 条端点，无 `/head`**（脚本逐行核对：`/head` 在该区间命中 0）。
  - 02 §4.8（L1775）：「这用 `GET /pages/{id}/head` 返回 `versionNumber` 的轻量轮询即可满足」。
  - 02 §4.8 轮询规则表（L1784）：`| 页面编辑中（有焦点） | 20s | \`GET /pages/{id}/head\` | 只返回 versionNumber / updatedAt / updatedBy |`。
  - 02 §4.8（L1787）：`GET /orgs/{orgKey}/status` 用于 Provisioning 轮询——**这个端点存在**（L1359），说明作者知道「轮询端点要在清单里」。
  - 02 §6 表格（L2113）：「轮询 | `GET /pages/{id}/head` + 编辑态 20s 轮询（4.8）」——**再次作为既成事实引用**。
- **矛盾性质**：02 在**两个不同章节**（§4.8 与 §6）把 `/head` 当成已定义端点使用，唯独 §3.8 清单里没有。这是文档内的实现断链，不是设计分歧。
- **影响**：
  - 后端按 §3.8 实现 95 条 → 前端按 §4.8 轮询 `/head` → **404**。FR-12 R4「编辑提示」与「页面已更新，刷新以查看」两条交互（PRD L331）直接失效。
  - 更麻烦的是：03 全文 **0 次「轮询」**（脚本核对），也未提 `/head`。所以前端规格里根本没有这个功能的实现说明——即使后端补了端点，AI 也不会去轮询。这是 **02 内部矛盾 + 03 侧缺位** 的双重缺口。
- **修复建议**：
  1. **02 §3.8 补端点**：`GET /pages/{pageId}/head` → `{ versionNumber, updatedAt, updatedBy }`，标注「轻量端点，不返回内容，供编辑态 20s 轮询（4.8）」。
  2. **03 补实现说明**：在 §5.1（编辑器）或 §6（状态规范）增加「编辑态轮询」小节：`resource` 每 20s 拉 `/pages/{pageId}/head`；`visibilitychange` 时暂停、回焦立刻拉一次；`headVersion > baseVersion && 无未发布改动` → 顶部「有新版本」提示条（不自动替换编辑器内容）；`headVersion > baseVersion && 有未发布改动` → 冲突风险条。**必须显式禁止**「发现新版本就自动覆盖编辑器」（02 L1797 已禁止，03 需承接）。
  3. 03 §8.6 自检补一条：`编辑态离开再回焦，轮询恢复且不重复请求`。
  4. 顺带修 `GET /orgs/{orgKey}/status`（L1359）在 03 的落点：03 **0 次**提及组织初始化状态轮询（见 P1-6 第 2 项与 P2-7）。

#### P1-8 用户原始需求「.NET 8」与 02 选用 .NET 10 的偏差，未在文档内闭环

- **出处**
  - 任务原始需求写明后端技术前提为 **.NET 8**。
  - 01 PRD L9：「技术前提 | 后端 .NET 自研，前端由 AI 辅助生成，组织级独立数据库」——**PRD 未指定版本号，全文 `.NET 8` 出现 0 次**（脚本核对：`\.NET 8|net8` 命中 0，仅 1 处「.NET」无版本）。
  - 02 L17：「PRD 指定的 .NET 8 已经过期」。
  - 02 回传评论：「任务写的是 “.NET 8”，但 .NET 8 已于 2026-11-10 结束支持（LTS 到 2028-11 的是 .NET 10）。文档全部示例按 `net10.0` 写……如果你确实必须锁 .NET 8，代码结构不用改，只需替换目标框架与少数 API。」
- **两层问题**：
  1. **溯源失准（P2 级，见 P2-9）**：02 把「任务需求」写成了「PRD 指定」，归因错误。PRD 是产品文档，不承担运行时版本决策；把上游任务的约束说成 PRD 的要求，会让后续维护者去 PRD 找依据而找不到。
  2. **决策未闭环（P1 级）**：02 改选 .NET 10 是一个**有据可依的技术建议**（.NET 8 已 EOL），但文档正文按 `net10.0` 写全部示例，同时把这句说明留在**任务评论**里而不在**文档正文**里。用户若只读三份 `.md`（这正是用户要求的交付形态），会看到文档通篇 `net10.0`、PRD 只写「.NET 自研」，**两处都没有交代「为什么不是 8」**。
- **影响**：用户明确要求「.NET 8」，收到的是 .NET 10 方案。若用户所在环境锁定 .NET 8（企业内常见），照做会遇到目标框架不可用。虽然 02 声称「95% 兼容」，但这是**评论里的口头承诺**，不是文档内的可核验清单——「少数 API」具体是哪几个、`PooledDbContextFactory` 与 Minimal API 在 net8.0 下是否可用，均未列出。
- **修复建议**：
  1. **02 正文 §1 或「关键技术决策速览」加一条显著说明**：「任务需求为 .NET 8；.NET 8 于 2026-11-10 结束支持。本文按 `net10.0` 编写。**若必须锁 .NET 8**，需替换的项见下表：…」并给一张**逐项替换表**（目标框架、`AddJwtBearer` 版本、`IHostedService` 后台任务、`System.Text.Json` 源生成器配置、`PooledDbContextFactory` 所在包版本）。表格要具体到包名与版本号，否则「95% 兼容」不可核验。
  2. **02 L17 的归因改为**：「任务需求指定 .NET 8（PRD 未指定运行时版本）；.NET 8 已于 2026-11-10 结束支持」。
  3. 若用户已确认接受 .NET 10，则应在三份文档的版本基线处统一记录该决策，避免 PRD 与 02 之间留下「.NET 自研 vs net10.0」的表面不一致。


#### P1-9 `Idempotency-Key` 契约缺失：03 三处强制要求，02 全文未定义

- **出处**
  - 03 §1.7（L258）：创建类请求（新建页面、发评论、上传附件）由前端生成 `Idempotency-Key`（UUID v4）放入请求头；同一操作重试复用同一 key。
  - 03 §5.1.7 自动保存与草稿（L1046）：保存幂等——同一编辑会话内未成功的重试复用同一 `Idempotency-Key`，成功后换新键（引 PRD NFR-A6 / AC-11-6）。
  - 03 §8.1 第 15 条（L1688）：写操作带 `Idempotency-Key`。
  - 03 §8.6 自检（L1790）：`保存流程有 baseVersion、Idempotency-Key、409 处理…`。
  - 02：**全文 0 次**（脚本核对 `Idempotency` 命中 0）。02 §3.8 的 `PUT /pages/{pageId}/draft`（L1404）只写「自动保存草稿（幂等，AC-11-6）；带 `baseVersion`」——**用 `baseVersion` 表达了幂等意图，但未定义 `Idempotency-Key` 的接收与去重**。
- **影响**：03 把 `Idempotency-Key` 列为 4 处强制项（含交付自检），02 完全没有。后端若不实现，前端发了也无效果，网络重试仍会产生重复评论 / 重复页面。反过来若后端实现而无存储设计（key 表、保留窗口、并发同 key 的行为），重试可能返回两个不同 ID。**这正是 PRD NFR-A6 与 AC-11-6 要防的场景**。
- **修复建议**：
  1. **02 §3.2 或 §3.8.1 增加「幂等键」小节**：定义后端在哪些端点接收 `Idempotency-Key`（新建页面、发评论、上传 init、创建组织、邀请成员）、存储表 `idempotency_keys(key, user_id, endpoint, request_hash, response_status, response_body, created_at, expires_at)`（落平台库）、保留窗口（建议 24h）、同 key 不同 `request_hash` 的行为（返回 `409 IDEMPOTENCY_KEY_REUSED`）、同 key 请求仍在处理中的行为（`409` 或 `202` + 轮询）。
  2. **02 §3.8 相关端点行补「需 `Idempotency-Key`」标注**。
  3. **03 保留现有要求**，并在 §1.7 补一句「服务端返回 `IDEMPOTENCY_KEY_REUSED` 时前端视为契约错误并上报 `traceId`，不静默成功」。
  4. 在 02 附录 A 补一行 `NFR-A6 / AC-11-6 → 3.8.x 幂等键`。

### P2（10 条）

#### P2-1 检索 SQL 用 `LIMIT/OFFSET`，违反 02 自家「游标优先、禁 offset」规则

- **出处**
  - 02 §3.6.4 SQL（L1210）参数注释：`@limit, @offset`；L1235：`LIMIT @limit OFFSET @offset`。
  - 02 §4.7（L1766）：搜索结果**明确列为必须用游标**的场景。
  - 02 §4.7（L1813）：「分页一律用 `nextCursor`，不要自己造 `page=2`」。
- **影响**：搜索结果在并发写入下 offset 分页会漏项 / 重项（02 自己给的理由）。搜索是唯一既在 SQL 里写 offset、又被规则点名要游标的接口，实现者必然困惑。同时与 P1-3 的信封改造耦合——若采「游标 + 可选 totalCount」，此处 SQL 必须改成 keyset 分页。
- **修复建议**：改为 keyset 分页：
  ```sql
  -- 游标 = base64(score || updated_at || id)
  AND (ts_rank_cd(d.search_vector, @q), d.updated_at, d.id) < (@lastScore, @lastUpdatedAt, @lastId)
  ORDER BY score DESC, d.updated_at DESC, d.id DESC
  LIMIT @size + 1        -- 多取一条判断 hasMore
  ```
  若同时需要 `totalCount`，另跑一次复用同一 `WHERE` 的 `COUNT(*)`（见 P1-3）。并在 §3.6.4 加一句「本端点分页形态与 §4.7 一致，用 `nextCursor`」。

#### P2-2 `blockId` 生成格式 02 与 03 不一致（ULID/UUID v7 vs UUID v4）

- **出处**
  - 02 §3.5.2 硬约定 1（L1082）：「`id` 由客户端生成（**ULID/UUID v7**），不依赖服务端分配」。
  - 03 §5.1.4（L946）：「每个顶层块必须携带稳定 `blockId`（**UUID v4**）」。
- **影响**：v7 时间有序、v4 全随机。若后端按 v7 的局部性优化索引（如按 `id` 排序取块序列），前端发 v4 会打乱；若前端按 v4 假设随机、后端按 v7 假设有序，块序列比对（02 §3.5.3 的 `Order` 字段）虽仍靠 `Order` 显式字段，不至于错乱，但**同一份文档的两处规范不一致会让实现者任选其一**，且不利于后续按 ID 做时间范围查询。
- **修复建议**：统一为 **UUID v7**（兼顾时间有序与前端 `crypto.randomUUID()` 的可得性——需说明浏览器原生 `randomUUID()` 生成的是 v4，v7 需用 `uuid` 库的 `v7()`）。02 保留 ULID/v7 二选一表述，03 改为「UUID v7（用 `uuid` 包的 `v7()`；`crypto.randomUUID()` 是 v4，不可用）」，并说明为何选 v7（索引局部性、块序列可按 ID 追溯时间）。若坚持 v4，则 02 改为 v4，并去掉「索引局部性」相关理由。

#### P2-3 03 §7.7 被 §6.1 引用为「错误码 → 中文文案映射表」，但该节实际是「禁止文案形态」

- **出处**
  - 03 §6.1（L1406）：「`message` 字段禁止直出，必须经 `code` → 中文文案映射（**第 7.7 节**）」。
  - 03 §7.7（L1649–1660）：标题为「禁止出现的文案形态」，内容是 8 行禁止项表格，**无 code 映射**。
  - 03 全文 `page.title.duplicate` 仅 L246 出现 1 次（作 `code` 字段示例）；**无任何 code → 文案的对照表**。
  - 03 §7.7 后 L1662：「所有界面文案放在 `src/assets/i18n/zh-CN.json`，按功能域分组」——暗示映射在 i18n 文件里，但未给 key 命名与 code 的对应规则。
- **影响**：AI 被要求「查第 7.7 节的表」，打开发现是禁止项清单，只能自行编造映射（违反 §8.2 N2「禁止伪造错误码」），或全部走兜底文案（用户看不到具体原因）。这是 03 内部的一处引用悬空。
- **修复建议**：按 P1-4 的修复方向二选一：
  - **(a) 推荐**：删掉 §6.1 L1406 的「映射」要求，改为「直接展示后端 `message`（后端给中文用户文案，见 02 §4.6）；`code` 只用于分支判断」。这样 03 不需要维护映射表，与 02 单一事实源一致。
  - (b) 若坚持前端映射：新建「附录 B. 错误码 → 中文文案」，逐条覆盖 02 §4.6 的 12 条 + 唯一性码 + `INCLUDE_CYCLE`，并在附录 A 注明「本表须与 02 §4.6 同步维护」。同时 §6.1 的引用改为「附录 B」。

#### P2-4 `GET/PUT /me/notification-preferences` 缺请求体字段，03 #44 页面无法实现

- **出处**
  - 02 §3.8.8（L1460）：`| GET/PUT | \`/me/notification-preferences\` | 按事件类型开关（FR-21 R6） |`——**一行带过，无字段**。
  - 03 #44（L354）：`/o/:orgKey/settings/notifications`｜「按事件类型开关、**精简模式**」。
  - PRD FR-21 R6 为 M 级，但报告未展开事件类型枚举。
- **影响**：03 要求「按事件类型开关」+「精简模式」两项，02 只说「按事件类型」且未列枚举。AI 无法知道有哪几种事件类型（评论回复 / @提及 / 页面更新 / 权限变更 / 配额预警 / 邀请…），只能编造——违反 §8.2 N2。
- **修复建议**：02 §3.8.8 补 `GET` 返回与 `PUT` 请求体：
  ```json
  { "events": { "comment.reply": true, "comment.mention": true, "page.updated": false,
                "page.permissionChanged": true, "org.quotaWarning": true, "org.invitation": true },
    "digestMode": "immediate" | "hourly" | "daily" }
  ```
  并把枚举与 PRD FR-21 的事件清单对齐；03 §7 补这些事件的中文文案 key。

#### P2-5 `.NET 8` 溯源失准（P1-8 的伴生项）

- **出处**：02 L17「PRD 指定的 .NET 8 已经过期」；01 全文 `.NET 8` 命中 0（脚本核对），L9 仅「后端 .NET 自研」。
- **影响**：把任务约束误记为 PRD 要求，后续维护者去 PRD 找依据会找不到，损害文档可信度；也掩盖了「PRD 未做运行时版本决策」这个本应显式的事实。
- **修复建议**：见 P1-8 修复建议 2。

#### P2-6 附件直链在跨组织上下文下的预期行为未写明

- **出处**
  - 02 §3.8.7（L1449）：`GET /attachments/{id}/content`——路径**不含 `orgKey`**。
  - 02 §5.4 ② （L1917）：要求子资源回溯父页面判定（方向正确）。
  - 02 §2.6 跨组织禁止边界 B1–B8 与 §5.1 四层隔离：连接层按会话组织选库。
  - 03 §2.3 #20（L330）附件管理页在页面上下文内，未涉及直链场景。
- **影响**：用户切组织后，旧标签页里的附件直链、或分享出去的附件 URL，其「按哪个组织选库」未定义。按四层隔离会得到 404（安全，但用户看到「不存在」）；实现者若误写成「按附件 ID 全局查」，则跨组织泄漏。这是**安全默认正确、但未写明预期**的类型——文档应显式声明以免实现走偏。
- **修复建议**：02 §3.8.7 与 §5.4 ② 各补一句：「`/attachments/{id}/content` **只按当前会话组织的库**解析；ID 属于其他组织时返回 `404 RESOURCE_NOT_FOUND`（不得跨库查找，不得返回 `403` 以免泄漏存在性）」。并补一条验收：切组织后访问旧附件直链 → 404 且无内容字节返回。

#### P2-7 03 无「组织 Provisioning 中」的前端落点，02 的异步建库流程在用户侧断链

- **出处**
  - 02 §2.5.3（L533）：建组织是**异步建库**，`CreateOrganizationAsync` 只写平台库（`Provisioning`）并入队，后台 job 建库后置 `Active`。「用户此时拿到的 token 的 `org_id` 指向一个 Provisioning 的组织——所以**建组织后的响应必须返回『组织正在初始化』**而不…」（原文此处截断在行末）。
  - 02 §4.8 轮询表（L1787）：`| 组织 Provisioning 中 | 3s，最多 60 次 | GET /orgs/{orgKey}/status |`。
  - 02 §4.6 码表（L1735）：`ORG_PROVISIONING | 403 | 显示「组织正在初始化」页 + 轮询状态`。
  - 03：**全文 0 次** `Provisioning`、0 次「正在初始化」、0 次「初始化中」（脚本核对）。路由 #12 是 `onboarding`（三步引导），**不是初始化等待页**。§6.1 错误态表（L1390–1400）也未含 `ORG_PROVISIONING` / `403` 的该分支。
- **影响**：02 明确要求「显示组织正在初始化页 + 轮询」，03 无此页面、无此状态。用户建组织后按 03 的流程（L396）会直接跳 `/o/{orgKey}/onboarding`，而组织库尚未建好 → 该页所有请求 403 `ORG_PROVISIONING` → 03 的错误态表未覆盖此码 → 落到兜底「操作未完成，请稍后重试」，用户不知在等什么。**这是「可新建组织」这条核心需求的执行链断点**（覆盖性核对第 3 项的执行缺口）。
- **修复建议**：
  1. **03 §2.3 新增路由 `#51 /o/:orgKey/provisioning`（M，组织创建者）**：显示「正在为你准备组织（预计 30 秒）」+ 进度步骤（建库 / 迁移 / 灌初始数据）+ 3s 轮询 `/orgs/{orgKey}/status`、60 次后降频至 30s。
  2. **03 §6.1 错误态表补 `ORG_PROVISIONING`（403）**：整页状态，**不**走通用错误提示，跳 `provisioning` 页。
  3. **03 §2.5-A 注册三分支的「创建新组织」分支改写**：`→ 创建成功 → /o/{orgKey}/provisioning（等待 Active）→ Active 后跳 /o/{orgKey}/onboarding`。
  4. 03 §8.6 自检补一条：`新建组织后能进入 provisioning 页并在 Active 后自动跳转`。

#### P2-8 03 未承接「Admin 不自动获内容权」，权限三份口径不一致

- **出处**
  - 01 PRD FR-13 R6（L350）：「组织管理员默认**不自动获得内容读取权**」；§8.1 矩阵（L1138–1147）Admin 列凡内容动作均写「按授权」；L1149 注释再次强调。
  - 02 §3.3（L804、L836）：「Admin 身份不自动带来内容读权，所以这里只判『是不是成员』」；「组织 Admin **不进**第 ② 步的『自动通过』路径」；§5.4 ⑦（L1932）作为漏堵点单列。
  - 03：**0 次**相关表述（脚本核对 `Admin 不|管理员不|不自动` 在 03 仅命中 3 条，全部是「不自动消失 / 不自动合并 / 不自动重试」，与权限无关）。§1.1 L42 只说「前端**不承担**权限判定（只做可见性降级）」。
- **影响**：PRD 与 02 都把「Admin 不获内容权」写成硬约束（且 02 把它列为 10 大漏堵点之一），03 完全没有承接。风险有二：(a) 03 生成的 `permissionGuard`（L375）若按「组织 Admin 即全通」实现，会在前端把 Admin 直接放进页面，虽然后端会 404/403 兜住，但 UX 变成「点进去就报错」；(b) 03 的 #21 页面权限页（L331）标「页面 Edit 或空间 Manage」，**未说明组织 Admin 不在其列**，AI 可能给 Admin 开入口。
- **修复建议**：
  1. 03 §1.1（L42）补一句：「前端**禁止**把「组织 Admin」映射为内容可见；Admin 的内容访问与普通成员同为『按授权』（PRD FR-13 R6 / 02 §5.4 ⑦）。`permissionGuard` 只认空间级与页面级授权，不认组织角色。」
  2. 03 §2.3 权限要求列：把 #21、#22 的 `组织Admin`（如有）清掉，明确写「空间 Manage」。
  3. 03 §8.2 MUST NOT 补一条：`N33 禁止用 orgRole === 'Admin' 短路内容权限判断`。
  4. 03 §8.6 自检补一条：`以组织 Admin 身份访问未授权的私密空间页面，应得到 403 而非内容`。

#### P2-9 字段命名 camelCase 的实现依据不成立（`System.Text.Json` 默认不是 camelCase）

- **出处**
  - 03 §1.7（L225）：`| 字段命名 | camelCase（.NET \`System.Text.Json\` 默认行为） |`。
  - 02：§3.8 端点与请求体示例未声明 JSON 命名策略；全文无 `JsonNamingPolicy` / `PropertyNamingPolicy` 说明（脚本核对）。
- **影响**：`System.Text.Json` 的**默认行为是保留属性原名（PascalCase）**，camelCase 需显式配置 `JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase`（ASP.NET Core 的 MVC/Minimal API 默认管线**确实**会设成 camelCase，但这是框架默认而非 `System.Text.Json` 默认）。03 归因写错，02 未做显式约定——若用户自行搭 Minimal API 且未走框架默认（例如手工 `JsonSerializer.Serialize` 到响应体），字段会变 PascalCase，前端全部取不到值。
- **修复建议**：
  1. 02 §3.8 或 §1 补一句显式约定：「所有 API 响应与请求体统一 camelCase，由 `JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase` 在全局 `JsonOptions` 设置；**不依赖框架默认**」。
  2. 03 §1.7 L225 依据改为「由后端 `JsonOptions` 统一配置（02 §3.8）；不假定框架默认」。
  3. 02 补一条契约测试：任取 3 个端点断言响应 JSON 顶层字段名为小写首字母。

#### P2-10 03 块类型计数与表格实际行数自相矛盾（称 14 类实列 20 类、称 10 种实列 12 种）

- **出处**
  - 03 §5.1.4（L952）：正文「共 **14 类**块」；L954–976 表格**实列 20 行**（段落、标题、有序、无序、任务、引用、代码、分隔线、图片、附件、表格、提示框、状态徽标、折叠、TOC、页面链接、Include、文件列表、图表、日期）。
  - 03 L977 解释：「上表 **14 类**为 PRD 明确要求的块；表格后 **4 行**为 S/C 级扩展」——但 20 减 14 是 **6 行**，不是 4 行。
  - 03 §5.1.4（L979）：正文「行内标记（**10 种**）」；随后列举**实为 12 项**（加粗、斜体、下划线、删除线、行内代码、文字色、文字底色、上标、下标、行内链接、@提及、emoji 短代码）。
  - 对照 PRD FR-09 R1（L276）实列 16 项、R2（L277）实列 9 项（颜色按「文字色/底色」算 1 项则为 9，算 2 项则 10）。
- **影响**：AI 会按「14 类」这个数字去核对自己的实现，发现做了 20 个而以为做多了；行内标记「10 种」会导致少做 2 个（很可能漏掉上标/下标或 emoji）。03 是「AI 直接执行」的文档，**数量词与表格行数矛盾是直接的执行错误源**。
- **修复建议**：
  1. 03 L952 改为「共 **20 类**块，其中 **16 类**为 PRD FR-09 R1 明确要求（M），**4 类**为 FR-10 的 S/C 级扩展（图表 S、日期 C 等）」——先按 PRD 与表格逐项核对再写数，不要凭记忆。
  2. 03 L977 的「后 4 行」改为「S/C 级扩展行」并注明行数，或直接删掉行数描述、改指行号范围。
  3. 03 L979 改为「行内标记（**12 种**）」并逐项对应 PRD FR-09 R2 的 9 项（颜色拆为文字色 / 底色两项、上标下标合为两项、emoji 单列——需在括号里说明与 PRD 的拆分关系）。
  4. 在 03 §8.6 自检补一条：`块类型实现数与 §5.1.4 表格行数一致（20），行内标记一致（12）`。


---

## 六、正面结论：可确认的扎实之处

复核不只找问题。以下 5 项经脚本或逐行核对，**确实做对了**，且质量高于同类交付的常见水平——修复时不要改动这些设计。

### 6.1 对比度 24 组全部精确通过（实算复核）

03 §4.4（L684–709）列出的 24 组前景 / 背景组合，我按 WCAG 相对亮度公式逐组独立复算（`L = 0.2126·R' + 0.7152·G' + 0.0722·B'`，其中 `C' = C/12.92` if `C ≤ 0.03928` else `((C+0.755)/1.055)^2.4`，对比度 `(L1+0.05)/(L2+0.05)`），**24 组全部与文档所列数值一致，差值 ±0.00**，全部 ≥ 4.5:1。暗色模式（`[data-theme="dark"]` 覆写同一批 `--scr-*` 变量）同样达标。这不是估算值，是可复现的实算结果。

主色 `#30527F` 白字对比度 7.96:1，作为主按钮与链接默认色有余量；强调色 `#E0A030` 与页面画布 `#FAF9F7` 的搭配也在 4.5:1 之上。

### 6.2 PRD 验收条数 163 条与追溯表求和完全一致

PRD §8.3 追溯表（L1168–1198，27 行）的各行 AC 数求和 = **163**，与 §6 各 FR 章节实际定义数（158 条功能 AC）+ §6.27 NFR（5 条）完全吻合。这说明 PRD 的验收条目不是"凑数"，而是**逐条与正文定义核对过**。36 个功能域、MoSCoW 实算 M 26 / S 8 / W 2，也与 §5.1 L814 的声明一致。

### 6.3 03 路由表 50 条，与声明的分级统计一致

03 §2.3 路由表实算 **50 条**，分级实算 **M 40 / S 6 / A 4**，与 03 回传评论里「初稿曾写成 M33/S7/A10，交付前用脚本重算改为 M40/S6/A4」的说明一致。说明作者在交付前做过计数复核并主动纠错——这是可贵的工程纪律。

### 6.4 02 的分库四层隔离与 10 个漏堵点，是本批文档中质量最高的部分

02 §5.1 的**四层隔离**（连接 / 进程 / 请求 / 编译期，"任一层单独失效不构成越权"）是一个成熟的纵深防御表述，而非堆概念：它明确说明每层失效时的后果与其它层的兜底，并让"路由类仅 Infrastructure 可见"成为编译期约束。

§5.4 的**10 个漏堵点**（L1909–1941）每一条都写成了"规则"而非"注意事项"：① 以 ID 寻址端点必须独立判定（并给出 `LoadPageForReadAsync` 收敛方案）、② 子资源必回溯父资源、③ 动作参数不允许默认值（靠编译器强制）、④ move/copy 权限逃逸（copy 丢弃源页面限制）、⑤ count 与 list 共用 `WHERE`、⑥ 无权与不存在统一 404、⑦ Admin 不短路、⑧ 缓存必须有主动失效、⑨ 导出共用读路径、⑩ 后台任务不做代表用户的读。这十条可直接转成代码审查清单与测试用例，是**真正能落地**的安全设计——比多数架构文档的"注意权限校验"高出一个量级。

### 6.5 PRD 与 02 对「默认组织」两条相反规则的处理

PRD §2.3 的规则 1（未选 → 加入默认组织）与规则 2（选了别的 → 不加入）方向相反，容易读成矛盾。02 §2.5.3（L531）不仅没有绕开，而是**明确指出这是两条相反的话、实现必须严格区分**，并把 `Skip` 分支做成显式落点（L517），再用 `is_default` 唯一索引保证每人只有一个默认组织（L223、L522）。03 也承接了固定文案（L1616–1622）。这是三份文档里配合最好的一处——同类文档常见的做法是含糊带过，这里做成了可测试的实现要点。

---

## 七、修复优先级与工作量建议

按「改动收益 / 改动成本」排序，建议按顺序修：

| 顺位 | 修什么 | 涉及文档 | 预估改动量 | 为什么优先 |
| --- | --- | --- | --- | --- |
| 1 | P0-2 补 `search_documents` 三列 + 检索 SQL 条件 | 02 §3.6.3、§3.6.4 | 约 30 行 | 唯一的数据泄漏项；改动小、收益确定 |
| 2 | P0-1 统一鉴权契约（改 03 为双 token） | 03 §1.6、§1.7 | 约 60 行（含 401 刷新段落） | 不修则前端全线 401，无法联调 |
| 3 | P1-3 统一分页信封（游标 + 可选 totalCount） | 02 §4.7、§3.6.4；03 §1.7、§5.6 | 约 40 行 | 影响所有列表组件，越晚改越贵 |
| 4 | P1-4 统一错误模型（大写下划线 + 中文 message） | 02 §4.6；03 §1.7、§6.1、§7.7 | 约 50 行 | 影响所有错误分支与文案 |
| 5 | P1-2 统一路由（采 03 的 50 条） | 02 §4.3；03 §2.2 | 约 30 行 | 影响守卫、懒加载、深链 |
| 6 | P1-6 补 6 组端点 + 03 路由表加「API 依赖」列 | 02 §3.8、附录 A；03 §2.3 | 约 80 行 | 5 条 M 功能无载体 |
| 7 | P1-5 块模型 ↔ TipTap 转换契约 | 03 新增 §5.1.4a；02 §3.5.2 补声明 | 约 120 行 | 富文本主线，工作量最大 |
| 8 | P1-1 XSS 前端落点（组件规格 + N31/N32） | 03 §5.6、§8.2、§8.6 | 约 40 行 | 与 P1-5 同批做更省 |
| 9 | P1-7 补 `/head` 端点 + 03 轮询说明 | 02 §3.8；03 §5.1/§6 | 约 40 行 | 影响 FR-12 协作提示 |
| 10 | P1-8 / P2-5 .NET 版本决策闭环 | 02 §1、L17 | 约 25 行 | 决策已做，只是没写进正文 |
| 11 | P2-7 补 provisioning 页 + 错误态 | 03 §2.3、§2.5-A、§6.1 | 约 30 行 | 建组织执行链断点 |
| 12 | P1-9 幂等键契约 | 02 新增小节；03 补一句 | 约 40 行 | 影响 NFR-A6 / AC-11-6 |
| 13 | P2-1 / P2-2 / P2-3 / P2-4 / P2-6 / P2-8 / P2-9 / P2-10 | 各处 | 合计约 80 行 | 质量瑕疵，可与上述同批修 |

**总量估算**：约 500–600 行改动，集中在 02 的 §3.6 / §3.8 / §4.3 / §4.6 / §4.7 与 03 的 §1.6 / §1.7 / §2.2 / §5.1 / §8。不需要重写任何整章。

---

## 八、三份文档判定

| 文档 | 判定 | 依据 |
| --- | --- | --- |
| **01 PRD** | **可用** | 9 项原始需求全部覆盖，163 条 AC 与追溯表求和一致，MoSCoW 与 Confluence 映射实算无误，边界声明（规划目标值、阶段是依赖顺序非日历排期、8 个待确认问题）写得诚实且具体。**未发现任何 P0/P1 问题**；唯一的关联项是 P1-8 / P2-5 中「02 把 .NET 8 归因于 PRD」的误引，但那是 02 的表述问题，PRD 本身无错（PRD L9 只写「后端 .NET 自研」，未指定版本，这是正确的——产品文档不应定运行时版本）。可直接作为实施依据。 |
| **02 架构设计** | **需修订后可用** | 单体质量高（分库四层隔离、10 个漏堵点、字段级 DDL、95 条端点、建库流水线），可执行性强。但有 **1 条 P0**（`search_documents` 缺 `restricted_group_ids` 列，按 DDL 建表会产生跨权限检索泄漏）、**4 条 P1**（缺 6 组端点、`/head` 内部矛盾、与 03 的分页 / 错误模型 / 路由 / 鉴权冲突中的后端侧表述、幂等键未定义）、**4 条 P2**（offset 违反自家游标规则、`.NET 8` 溯源失准、附件直链预期未写明、camelCase 未显式配置）。修订量约 250–300 行，集中在 §3.6 / §3.8 / §4.3 / §4.6 / §4.7。**核心架构（分库、权限、块模型、搜索选型）不需要动**，修的是契约细节与文档内的自相矛盾。 |
| **03 前端与 UI 规格** | **需修订后可用** | 设计值层面质量很高（24 组对比度实算全通过、50 条路由、30 段骨架、MUST 23 + MUST NOT 30 的 AI 约束、§8.5 契约占位机制），这部分是本批文档中对「AI 可读」理解最到位的地方。但**契约层面不可执行**：§1.7 的 5 项核心假设（鉴权 Cookie-only、Base URL `/api`、offset 分页、点分错误码 + 英文 message、幂等键）**全部与 02 相反**，且这些假设是在 02 已存在的前提下写的，被 §1.7 表述为「待确认」。另有 **1 条 P0 伴生**（鉴权导致全线 401）、**5 条 P1**（路由冲突、分页冲突、错误模型冲突、块模型无转换层、XSS 无落点）、**6 条 P2**（§7.7 引用悬空、块类型 / 行内标记计数矛盾、provisioning 页缺失、Admin 权限未承接、camelCase 依据错、`blockId` 格式不一致）。修订量约 300–350 行，集中在 §1.6 / §1.7 / §2.2 / §2.3 / §5.1 / §6.1 / §8。**设计系统（第 3、4 节）与 AI 约束框架（第 8 节）基本不需要动**。 |

**一句话总结**：**PRD 可用，两份技术文档都需修订后可用，但都不需要重做。** 问题集中在 02 与 03 的接口契约层，而且**几乎全部是「两份文档各写各的、没有对齐」而非「谁写错了」**——02 的设计都站得住，03 的设计也都站得住，只是两者描述的必须是同一个系统。修好第 1–8 顺位（约 400 行改动）即可让三份文档形成闭环。

---

## 附录：复核方法与可复现性说明

**文档版本**：本次复核基于三个本地文件的 md5（见报告开头）。若上游文档已更新，行号需重新定位——建议以「章节标题 + 代码标识符」定位而非纯行号。

**实算项目与脚本口径**：

| 项 | 方法 | 结果 |
| --- | --- | --- |
| 文档规模 | `len(text)` / 行数 / md5 | 01: 49,478 字符 / 1,216 行；02: 88,278 / 2,212；03: 70,465 / 1,807 |
| PRD AC 总数 | 正则匹配 `AC-\d{2}-\d+` 去重计数 | 163（158 功能 + 5 NFR），与 §8.3 追溯表求和一致 |
| 02 端点数 | 正则匹配 API 表格行 `\| METHOD \| \`path\` \|` | 95 条 |
| 03 路由数 | 正则匹配路由表 `\| N \| \`path\` \|` | 50 条（M40 / S6 / A4） |
| 对比度 | WCAG 相对亮度公式逐组实算 | 24/24 与文档所列一致，差值 ±0.00 |
| `Idempotency` 在 02 | 全文子串计数 | 0 次 |
| `innerHTML`/`XSS`/`sanitize` 在 03 | 全文子串计数 | 0 / 0 / 0 |
| `/head` 在 02 API 区间 | 行区间子串检查 | 不在（L1339–1468） |
| `onboarding` 在 02 | 全文子串计数 | 0 次 |
| `.NET 8` 在 01 | 全文正则 | 0 次 |

**未做的事（明确声明边界）**：

1. **未运行代码**。本复核是文档层审查，不涉及编译、启动或联调。所有「会 401 / 会 404 / 会泄漏」的判断均基于契约推导（请求头、路径、字段名、SQL 条件），不是实测结果。
2. **未核验外部版本事实**。02 声称 .NET 8 于 2026-11-10 结束支持、03 声称 TipTap 3.35.1 / Angular 22.3.0 为 2026-12-02 实测版本——这些涉及外部生态版本状态，本复核未独立抓取官方页面核实，按文档自述采信。若需确认，建议单独核对 .NET 支持矩阵与 npm 版本。
3. **未检查 03 的视觉稿**。03 提供的是设计 token 与规格文字，无设计稿图片；本复核核对了数值（色值、对比度、字号、间距）的自洽性与可算性，未评估视觉方案的审美与品牌适配。
4. **未评估 PRD 的产品合理性**。复核只检查「需求是否被技术文档实现」，不评判「要不要做 36 个功能域」这类产品决策。PRD 第 7 节列的 8 个待确认问题（Q1–Q8）是产品侧决策点，不属于本复核范围。
