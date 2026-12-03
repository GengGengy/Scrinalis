/* =============================================================================
 * 路由表 —— 逐行抄自 03 v2.2 文档第 2.3 节（共 56 条，编号与原表一致）
 * v2.2：删除原 #39 存储用量（编号不复用），新增 #52–#57 平台控制台（系统管理员）。
 * 这是原型导航、页面检查器与「路由-接口对照表」的唯一事实源。
 * 注意：path/name/level/perm/api/note 均为文档约定值，未做改写。
 * ============================================================================= */
(function (global) {
  'use strict';

  var DEMO = {
    orgKey: 'acme',
    orgName: 'Acme 研发中心',
    spaceKey: 'product',
    spaceName: '产品规范',
    pageId: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c5d',
    childPageId: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c5e',
    groupId: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c60',
    tag: '发布流程',
    templateId: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c61',
    labelId: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c62',
    id: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c63',
    userId: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c64',
    taskId: '019b6c4e-8a2f-7c31-9d4b-6f1e2a3b4c65'
  };

  // n / path / name / level / perm / api[] / note / kind
  var ROUTES = [
    { n: 1,  path: '/auth/login', name: '登录', level: 'M', perm: '公开', api: ['POST /auth/login'], note: '邮箱 + 密码，含「记住我」；失败 5 次锁定提示（401 AUTH_INVALID_CREDENTIALS / 429 RATE_LIMITED）', kind: 'auth' },
    { n: 2,  path: '/auth/register', name: '注册', level: 'M', perm: '公开', api: ['POST /auth/register'], note: '邮箱、密码、显示名、勾选条款；邮箱重复返回 409 EMAIL_TAKEN', kind: 'auth' },
    { n: 3,  path: '/auth/verify-email', name: '邮箱验证', level: 'M', perm: '公开', api: ['POST /auth/verify-email', 'POST /auth/resend-verification'], note: '验证成功即自动加入默认组织，跳 #4；含过期重发入口（重发有 60 秒间隔限制）', kind: 'auth' },
    { n: 4,  path: '/auth/welcome', name: '默认组织入口', level: 'M', perm: '登录', api: ['GET /me/home', 'GET /me/org-invitations'], note: '请求默认组织与默认空间并自动跳转（约 1.5s）；有未处理邀请显示非阻断提示条；无 spaceKey 回退组织主页；失败显示「选择组织」入口', kind: 'auth' },
    { n: 5,  path: '/auth/accept-invite', name: '接受邀请', level: 'M', perm: '公开', api: ['POST /org-invitations/{id}/accept'], note: '校验受邀邮箱，过期/错邮箱分支；重复接受幂等成功', kind: 'auth' },
    { n: 6,  path: '/auth/forgot-password', name: '找回密码', level: 'M', perm: '公开', api: ['POST /auth/forgot-password'], note: '提交邮箱；令牌 30 分钟一次性', kind: 'auth' },
    { n: 7,  path: '/auth/reset-password', name: '重置密码', level: 'M', perm: '公开', api: ['POST /auth/reset-password'], note: '令牌一次性、30 分钟有效', kind: 'auth' },
    { n: 8,  path: '/unsupported-browser', name: '浏览器不支持', level: 'A', perm: '公开', api: [], note: 'IE 与过低版本提示页（PRD 4.5）', kind: 'misc' },
    { n: 9,  path: '/orgs', name: '组织列表与切换', level: 'M', perm: '登录', api: ['GET /orgs'], note: '列出我已加入的组织、默认徽标、设为默认组织、我的邀请、新建入口', kind: 'org' },
    { n: 10, path: '/orgs/new', name: '新建组织', level: 'M', perm: '登录', api: ['POST /orgs', 'GET /orgs/{orgKey}/status'], note: '组织名 + orgKey；冲突 409 ORG_KEY_TAKEN；成功即 Provisioning，跳 #51；初始化完成后进入新组织并设为默认组织', kind: 'org' },
    { n: 11, path: '/o/:orgKey/home', name: '组织主页', level: 'M', perm: '组织成员', api: ['GET /orgs/{orgKey}', 'GET /orgs/{orgKey}/spaces?withTotal=true', 'GET /me/recents', 'GET /orgs/{orgKey}/drafts', 'GET /notifications'], note: '置顶空间、最近更新、我的草稿、待我处理（无用量/配额卡片）；无默认空间时提示去设置', kind: 'org' },
    { n: 12, path: '/o/:orgKey/onboarding', name: '组织初始化引导', level: 'M', perm: '组织Admin', api: ['GET /orgs/{orgKey}/onboarding', 'POST /orgs/{orgKey}/onboarding/{step}/complete', 'POST /orgs/{orgKey}/onboarding/skip'], note: '四步引导（create-space / invite-members / set-permissions / create-first-page），可跳过、可续。进入前提是组织已 Active', kind: 'org' },
    { n: 13, path: '/o/:orgKey/spaces', name: '空间目录', level: 'M', perm: '组织成员', api: ['GET /orgs/{orgKey}/spaces?withTotal=true'], note: '仅列出有 View 的空间，支持搜索/类型过滤/排序', kind: 'space' },
    { n: 14, path: '/o/:orgKey/spaces/new', name: '新建空间', level: 'M', perm: '组织成员', api: ['POST /orgs/{orgKey}/spaces'], note: '空间名、spaceKey、类型、描述、负责人；冲突 409 SPACE_KEY_TAKEN', kind: 'space' },
    { n: 15, path: '/o/:orgKey/spaces/:spaceKey', name: '空间首页', level: 'M', perm: '空间View', api: ['GET /orgs/{orgKey}/spaces/{spaceKey}', 'GET /orgs/{orgKey}/spaces/{spaceKey}/tree'], note: '空间主页内容 + 侧栏页面树；已归档显示只读标识', kind: 'space' },
    { n: 16, path: '/o/:orgKey/spaces/:spaceKey/pages/:pageId', name: '页面主界面（树 + 内容）', level: 'M', perm: '页面View', api: ['GET /pages/{pageId}', 'GET /pages/{pageId}/render', 'GET /pages/{pageId}/comments', 'GET /pages/{pageId}/attachments', 'GET /pages/{pageId}/head', 'PATCH /pages/{pageId}', 'POST /pages/{pageId}/move', 'POST /pages/{pageId}/copy', 'GET /pages/{pageId}/delete-impact', 'DELETE /pages/{pageId}', 'POST /pages/{pageId}/comments', 'POST /pages/{pageId}/attachments/init'], note: '默认页面视图，含评论、附件入口、页头与更多菜单操作；删除前必须先取影响清单', kind: 'page' },
    { n: 17, path: '/o/:orgKey/spaces/:spaceKey/pages/:pageId/edit', name: '页面编辑器', level: 'M', perm: '页面Edit', api: ['GET /pages/{pageId}', 'PUT /pages/{pageId}/draft', 'POST /pages/{pageId}/publish', 'GET /pages/{pageId}/head', 'PATCH /pages/{pageId}', 'POST /pages/{pageId}/attachments/init', 'POST /pages/{pageId}/comments'], note: '块编辑器 + 工具栏 + 自动保存 + 冲突处理 + 编辑态 20s 轮询（5.1.8）', kind: 'page' },
    { n: 18, path: '/o/:orgKey/spaces/:spaceKey/pages/:pageId/history', name: '版本历史', level: 'M', perm: '页面View', api: ['GET /pages/{pageId}/versions', 'POST /pages/{pageId}/rollback'], note: '版本列表、备注、字数变化、回滚入口（回滚需填写备注）', kind: 'page' },
    { n: 19, path: '/o/:orgKey/spaces/:spaceKey/pages/:pageId/history/compare', name: '版本对比', level: 'M', perm: '页面View', api: ['GET /pages/{pageId}/versions/{v}', 'GET /pages/{pageId}/diff?from=&to='], note: '并排 diff，?from=v1&to=v3', kind: 'page' },
    { n: 20, path: '/o/:orgKey/spaces/:spaceKey/pages/:pageId/attachments', name: '附件管理', level: 'M', perm: '页面View', api: ['GET /pages/{pageId}/attachments', 'POST /pages/{pageId}/attachments/init', 'PUT /attachments/{id}/parts/{n}', 'GET /attachments/{id}/parts', 'POST /attachments/{id}/complete', 'GET /attachments/{id}/content', 'DELETE /attachments/{id}'], note: '列表、上传（分片 + 断点续传）、版本、引用位置、删除影响', kind: 'page' },
    { n: 21, path: '/o/:orgKey/spaces/:spaceKey/pages/:pageId/restrictions', name: '页面权限', level: 'M', perm: '页面Edit 或空间Manage', api: ['GET /pages/{pageId}/permissions', 'PUT /pages/{pageId}/permissions'], note: '查看/编辑限制，含继承来源标注；保存前做自锁预判（2.5-E）', kind: 'page' },
    { n: 22, path: '/o/:orgKey/spaces/:spaceKey/permissions', name: '空间权限', level: 'M', perm: '空间Manage', api: ['GET /orgs/{orgKey}/spaces/{spaceKey}/permissions', 'PUT /orgs/{orgKey}/spaces/{spaceKey}/permissions'], note: '主体 × 动作矩阵、all-members 基线；组织 Admin 不自动获得空间 Manage', kind: 'space' },
    { n: 23, path: '/o/:orgKey/spaces/:spaceKey/settings', name: '空间设置', level: 'M', perm: '空间Manage', api: ['GET /orgs/{orgKey}/spaces/{spaceKey}', 'PATCH /orgs/{orgKey}/spaces/{spaceKey}', 'DELETE /orgs/{orgKey}/spaces/{spaceKey}?confirm=true', 'POST /orgs/{orgKey}/spaces/{spaceKey}/set-default'], note: '基本信息、默认空间标识与设为默认空间、归档、删除（二次确认）；默认空间不可删除，须先转移', kind: 'space' },
    { n: 24, path: '/o/:orgKey/spaces/:spaceKey/templates', name: '空间模板库', level: 'M', perm: '空间View', api: ['GET /orgs/{orgKey}/templates?level=Space&spaceId=', 'POST /orgs/{orgKey}/templates'], note: '空间模板列表，可另存为模板；POST 落库冻结块快照', kind: 'space' },
    { n: 25, path: '/o/:orgKey/spaces/:spaceKey/trash', name: '空间回收站', level: 'M', perm: '空间Manage', api: ['GET /orgs/{orgKey}/spaces/{spaceKey}/trash', 'POST /orgs/{orgKey}/trash/{objectType}/{objectId}/restore', 'DELETE /orgs/{orgKey}/trash/{objectType}/{objectId}?confirm=true'], note: '页面/附件/评论，剩余保留天数、恢复、永久删除', kind: 'space' },
    { n: 26, path: '/o/:orgKey/spaces/:spaceKey/archive', name: '空间归档视图', level: 'S', perm: '空间View', api: ['GET /orgs/{orgKey}/spaces/{spaceKey}/tree?includeArchived=true'], note: '「包含归档」开关下的页面列表。归档是空间级动作，页面不单独归档；includeArchived 参数已在 02 v2.1 定义', kind: 'space' },
    { n: 27, path: '/o/:orgKey/search', name: '搜索结果', level: 'M', perm: '组织成员', api: ['GET /orgs/{orgKey}/search?q=&spaceIds[]=&author=&from=&to=&labels[]=&types[]=&sort=&cursor=&size=&withTotal=true', 'GET /orgs/{orgKey}/search/suggest', 'GET /orgs/{orgKey}/search/recent'], note: '游标分页，withTotal=true 才有「共 N 条」；无关键词时走 search/recent 浏览态', kind: 'search' },
    { n: 28, path: '/o/:orgKey/templates', name: '组织模板库', level: 'M', perm: '组织成员', api: ['GET /orgs/{orgKey}/templates?level=System|Org', 'POST /orgs/{orgKey}/templates', 'GET /templates/{templateId}', 'PATCH /templates/{templateId}', 'DELETE /templates/{templateId}'], note: '系统模板 + 组织模板，分组展示；系统模板只读', kind: 'org' },
    { n: 29, path: '/o/:orgKey/labels', name: '标签管理', level: 'S', perm: '组织成员 / 组织Admin 可合并', api: ['GET /orgs/{orgKey}/labels?withTotal=true', 'POST /orgs/{orgKey}/labels', 'PATCH /labels/{labelId}', 'POST /labels/{labelId}/merge', 'DELETE /labels/{labelId}'], note: '标签词表、引用数、重命名/合并/删除。Admin 可合并不等于内容读权', kind: 'org' },
    { n: 30, path: '/o/:orgKey/labels/:tag', name: '标签页', level: 'S', perm: '组织成员', api: ['GET /orgs/{orgKey}/search?labels[]='], note: '同标签可见页面，按更新时间排序', kind: 'org' },
    { n: 31, path: '/o/:orgKey/favorites', name: '收藏', level: 'M', perm: '组织成员', api: ['GET /me/stars', 'POST /stars', 'DELETE /stars/{id}'], note: '空间与页面，无权显示占位不显示标题（AC-19-5）', kind: 'org' },
    { n: 32, path: '/o/:orgKey/recent', name: '最近访问', level: 'M', perm: '组织成员', api: ['GET /me/recents', 'GET /me/recent-edits'], note: '最近 50 条 + 最近编辑 30 条，可清除', kind: 'org' },
    { n: 33, path: '/o/:orgKey/notifications', name: '通知中心', level: 'M', perm: '组织成员', api: ['GET /notifications', 'POST /notifications/{id}/read', 'POST /notifications/read-all'], note: '全部/未读/提及我的/待我处理 四组', kind: 'org' },
    { n: 34, path: '/o/:orgKey/workbox', name: '待办与提及队列', level: 'S', perm: '组织成员', api: ['GET /notifications?group=actionRequired', 'POST /notifications/{id}/read', 'POST /comments/{id}/replies'], note: '待处理、稍后处理、队列内快速回复', kind: 'org' },
    { n: 35, path: '/o/:orgKey/drafts', name: '我的草稿', level: 'M', perm: '组织成员', api: ['GET /orgs/{orgKey}/drafts', 'GET /orgs/{orgKey}/drafts/conflicts'], note: '跨空间聚合草稿，含冲突副本标识（conflict: true 由服务端判定）', kind: 'org' },
    { n: 36, path: '/o/:orgKey/admin/members', name: '成员管理', level: 'M', perm: '组织Admin', api: ['GET /orgs/{orgKey}/members?withTotal=true', 'POST /orgs/{orgKey}/members/invite', 'PATCH /orgs/{orgKey}/members/{userId}', 'DELETE /orgs/{orgKey}/members/{userId}', 'GET /orgs/{orgKey}/invitations', 'DELETE /orgs/{orgKey}/invitations/{id}'], note: '邀请、角色、状态、移除；最后 Admin 保护（409 LAST_ADMIN_REMOVAL）', kind: 'admin' },
    { n: 37, path: '/o/:orgKey/admin/groups', name: '组管理', level: 'M', perm: '组织Admin', api: ['GET /orgs/{orgKey}/groups', 'POST /orgs/{orgKey}/groups'], note: '组列表，系统组只读标识；重名 409 GROUP_NAME_TAKEN', kind: 'admin' },
    { n: 38, path: '/o/:orgKey/admin/groups/:groupId', name: '组详情', level: 'M', perm: '组织Admin', api: ['GET /orgs/{orgKey}/groups', 'PATCH /orgs/{orgKey}/groups/{id}', 'DELETE /orgs/{orgKey}/groups/{id}', 'POST /orgs/{orgKey}/groups/{id}/members', 'DELETE /orgs/{orgKey}/groups/{id}/members/{userId}'], note: '成员增删、被引用位置、删除前解绑', kind: 'admin' },
    { n: 40, path: '/o/:orgKey/admin/audit', name: '审计日志', level: 'S', perm: '组织Admin', api: ['GET /orgs/{orgKey}/audit-logs?withTotal=true', 'POST /orgs/{orgKey}/audit-logs/export'], note: '只读、时间/操作人/动作筛选；CSV 导出走 02 v2.1 已定义的独立导出端点（202 + taskId）', kind: 'admin' },
    { n: 41, path: '/o/:orgKey/admin/settings', name: '组织设置', level: 'M', perm: '组织Admin', api: ['GET /orgs/{orgKey}', 'PATCH /orgs/{orgKey}', 'POST /orgs/{orgKey}/dissolution', 'DELETE /orgs/{orgKey}/dissolution'], note: '基本信息、默认权限基线、保留期；组织资料写入走 02 v2.2 已定义的 PATCH /orgs/{orgKey}', kind: 'admin' },
    { n: 42, path: '/o/:orgKey/admin/trash', name: '组织回收站', level: 'M', perm: '组织Admin', api: ['GET /orgs/{orgKey}/trash?withTotal=true', 'POST /orgs/{orgKey}/trash/{objectType}/{objectId}/restore', 'DELETE /orgs/{orgKey}/trash/{objectType}/{objectId}?confirm=true'], note: '已删空间列表、恢复、标识冲突提示（恢复空间撞 key → 409 SPACE_KEY_REQUIRED_ON_RESTORE）', kind: 'admin' },
    { n: 43, path: '/o/:orgKey/settings/profile', name: '个人设置·资料', level: 'M', perm: '登录', api: ['GET /me', 'PATCH /me', 'POST /me/data-export'], note: '显示名、头像、邮箱、密码修改入口', kind: 'settings' },
    { n: 44, path: '/o/:orgKey/settings/notifications', name: '个人设置·通知偏好', level: 'M', perm: '登录', api: ['GET /me/notification-preferences', 'PUT /me/notification-preferences'], note: '按事件类型开关 + 汇总模式（digestMode），字段见 02 §3.8.8a', kind: 'settings' },
    { n: 45, path: '/o/:orgKey/settings/preferences', name: '个人设置·偏好', level: 'M', perm: '登录', api: ['GET /me', 'PATCH /me', 'GET /orgs'], note: '默认组织（默认组织的默认空间决定登录落点）、主题、语言（中文固定）、清除最近访问', kind: 'settings' },
    { n: 46, path: '/o/:orgKey/settings/data', name: '个人设置·数据与账号', level: 'M', perm: '登录', api: ['POST /me/data-export', 'DELETE /me'], note: '个人数据导出、注销申请（7 天冷静期）、条款确认记录', kind: 'settings' },
    { n: 47, path: '/o/:orgKey/import', name: '导入', level: 'S', perm: '空间Edit', api: ['POST /pages/{pageId}/import', 'GET /imports/{taskId}'], note: 'docx / md / html，202 + taskId 异步进度与失败清单', kind: 'org' },
    { n: 48, path: '/o/:orgKey/forbidden', name: '无权访问', level: 'A', perm: '组织成员', api: [], note: '403 说明页，不泄露对象标题（PRD AC-13-1）', kind: 'error' },
    { n: 49, path: '/o/:orgKey/not-found', name: '内容不存在', level: 'A', perm: '组织成员', api: [], note: '404 / 已删除 / 跨组织链接统一落点', kind: 'error' },
    { n: 50, path: '**', name: '兜底 404', level: 'A', perm: '—', api: [], note: '重定向到登录或组织列表，不显示空白页', kind: 'error' },
    { n: 51, path: '/o/:orgKey/provisioning', name: '组织初始化等待', level: 'M', perm: '组织成员（创建者可见）', api: ['GET /orgs/{orgKey}/status'], note: '整页等待态：进度步骤 + 3s 轮询（最多 60 次后降频至 30s）；Active 后自动跳 #12', kind: 'org' },

    /* ---- v2.2 平台控制台（系统管理员，唯一不带组织上下文的业务前缀） ---- */
    { n: 52, path: '/sys', name: '平台概览', level: 'M', perm: '系统管理员', api: ['GET /sys/overview'], note: '组织数/用户数/页面数、待处置组织、最近平台动作；指标 T+1，界面标注数据截至时间', kind: 'sys' },
    { n: 53, path: '/sys/orgs', name: '组织管理', level: 'M', perm: '系统管理员', api: ['GET /sys/orgs?query=&status=&cursor=&size=&withTotal=true', 'POST /sys/orgs/{orgKey}/suspend', 'POST /sys/orgs/{orgKey}/restore'], note: '全部组织列表：状态筛选、进入组织、暂停/恢复；游标分页「加载更多」', kind: 'sys' },
    { n: 54, path: '/sys/orgs/:orgKey', name: '组织详情', level: 'M', perm: '系统管理员', api: ['GET /sys/orgs/{orgKey}', 'GET /sys/audit-logs?orgKey=&size=20', 'POST /sys/orgs/{orgKey}/suspend', 'POST /sys/orgs/{orgKey}/restore', 'POST /sys/orgs/{orgKey}/set-default'], note: '元信息、成员/空间/页面统计、平台默认组织、最近平台审计、危险区（暂停需填原因 + 二次确认）', kind: 'sys' },
    { n: 55, path: '/sys/users', name: '全平台用户', level: 'M', perm: '系统管理员', api: ['GET /sys/users?query=&status=&cursor=&size=', 'GET /sys/users/{userId}', 'POST /sys/users/{userId}/disable', 'POST /sys/users/{userId}/enable', 'POST /sys/users/{userId}/revoke-sessions'], note: '用户检索、状态、所属组织、停用/启用/强制下线（二次确认）', kind: 'sys' },
    { n: 56, path: '/sys/audit', name: '全平台审计', level: 'S', perm: '系统管理员', api: ['GET /sys/audit-logs?withTotal=true', 'POST /sys/audit-logs/export', 'GET /exports/{taskId}'], note: '平台级与跨组织动作（进入组织、打开正文、写操作、状态与名单变更），CSV 导出 202 + taskId', kind: 'sys' },
    { n: 57, path: '/sys/admins', name: '系统管理员', level: 'M', perm: '系统管理员', api: ['GET /sys/admins', 'POST /sys/admins', 'DELETE /sys/admins/{userId}'], note: '名单、授予/撤销；最后一人与自我撤销由按钮预判禁用，后端仍返 409 LAST_SYSADMIN_REMOVAL / SYSADMIN_SELF_REVOKE', kind: 'sys' }
  ];

  // 按编号取路由：删除 #39 后不能再用 ROUTES[n-1] 下标。
  function routeByN(n) {
    for (var i = 0; i < ROUTES.length; i++) if (ROUTES[i].n === n) return ROUTES[i];
    return ROUTES[ROUTES.length - 1];
  }

  function resolvePath(pattern, params) {
    var p = Object.assign({}, DEMO, params || {});
    return pattern.replace(/:([A-Za-z][A-Za-z0-9]*)/g, function (_, key) {
      return encodeURIComponent(p[key] !== undefined ? p[key] : key);
    });
  }

  function matchPath(pathname, pattern) {
    if (pattern === '**') return {};
    var names = [];
    var escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/:([A-Za-z][A-Za-z0-9]*)/g, function (_, name) {
        names.push(name);
        return '([^/]+)';
      });
    var re = new RegExp('^' + escaped + '/?$');
    var m = re.exec(pathname);
    if (!m) return null;
    var out = {};
    names.forEach(function (name, i) { out[name] = decodeURIComponent(m[i + 1]); });
    return out;
  }

  function findRoute(pathname) {
    var sorted = ROUTES.slice().sort(function (a, b) {
      var sa = (a.path.match(/:/g) || []).length + (a.path === '**' ? 99 : 0);
      var sb = (b.path.match(/:/g) || []).length + (b.path === '**' ? 99 : 0);
      return sa - sb;
    });
    for (var i = 0; i < sorted.length; i++) {
      var params = matchPath(pathname, sorted[i].path);
      if (params) return { route: sorted[i], params: params };
    }
    return { route: routeByN(50), params: {} };
  }

  global.SCR = global.SCR || {};
  global.SCR.DEMO = DEMO;
  global.SCR.ROUTES = ROUTES;
  global.SCR.routeByN = routeByN;
  global.SCR.resolvePath = resolvePath;
  global.SCR.findRoute = findRoute;
})(window);
