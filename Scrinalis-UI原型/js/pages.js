/* =============================================================================
 * 页面渲染层 —— 55 个页面落点组件 + #50 兜底重定向说明
 * v2.2：删除 #39 存储用量；新增 #52–#57 平台控制台（系统管理员）
 * 逐条对应 03 v2 §2.3；文案取自 §7（术语、语气、空态、注册三分支）。
 * 这些函数产出静态 HTML，用于原型演示；真实前端按本规格生成 Angular 组件。
 * ============================================================================= */
(function (global) {
  'use strict';

  var SCR = global.SCR, D = SCR.DEMO, DATA = SCR.DATA, ROUTES = SCR.ROUTES;
  var H = {};

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function u(n, params) { return '#' + SCR.resolvePath(SCR.routeByN(n).path, params); }
  function a(n, text, cls, params) { return '<a class="' + (cls || '') + '" href="' + u(n, params) + '">' + text + '</a>'; }
  function icon(name) {
    var paths = {
      search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
      bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
      menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
      star: '<path d="M12 3l2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6L3.3 9.4l6-.9z"/>',
      doc: '<path d="M6 2h8l4 4v16H6z"/><path d="M14 2v5h5"/>',
      tree: '<path d="M5 4h7v6H5zM5 14h7v6H5zM15 7h4M15 17h4M12 7h3M12 17h3"/>',
      chevron: '<path d="M9 6l6 6-6 6"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      close: '<path d="M6 6l12 12M18 6L6 18"/>',
      user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
      shield: '<path d="M12 2l8 4v6c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6z"/>',
      clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
    };
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[name] || paths.doc) + '</svg>';
  }
  H.icon = icon;
  H.esc = esc;
  H.u = u;
  H.a = a;

  function badge(text, kind) { return '<span class="badge badge--' + (kind || 'neutral') + '">' + text + '</span>'; }
  H.badge = badge;

  function avatar(name, initial) {
    return '<span class="avatar" title="' + esc(name) + '">' + esc(initial || name.slice(0, 1)) + '</span>';
  }

  function statusBadge(status) {
    var map = { draft: ['草稿', 'neutral'], review: ['评审中', 'review'], published: ['已发布', 'published'], deprecated: ['已废弃', 'outline'] };
    var b = map[status] || map.draft;
    return badge(b[0], b[1]);
  }

  function actions(items) {
    return items.map(function (it) {
      if (it.href) return '<a class="btn ' + (it.cls || '') + '" href="' + it.href + '"' + (it.aria ? ' aria-label="' + esc(it.aria) + '"' : '') + '>' + it.label + '</a>';
      return '<button type="button" class="btn ' + (it.cls || '') + '" data-action="' + (it.action || '') + '"' +
        (it.aria ? ' aria-label="' + esc(it.aria) + '"' : '') + (it.disabled ? ' disabled' : '') + '>' + it.label + '</button>';
    }).join('');
  }
  H.actions = actions;

  function pageHeader(opt) {
    var meta = (opt.meta || []).filter(Boolean).join('<span class="muted">·</span>');
    return '<header class="page-header ' + (opt.compact ? 'page-header--compact' : '') + '">' +
      '<div class="page-header__top"><div>' +
      '<h1>' + opt.title + (opt.status ? ' ' + statusBadge(opt.status) : '') + '</h1>' +
      (meta ? '<div class="page-header__meta">' + meta + '</div>' : '') +
      '</div><div class="page-header__actions">' + (opt.actions || '') + '</div></div>' +
      (opt.sub ? '<p class="subtle mt-2">' + opt.sub + '</p>' : '') +
      '</header>';
  }
  H.pageHeader = pageHeader;

  function section(title, body, right) {
    return '<section class="mt-8"><div class="section-head"><h2>' + title + '</h2>' + (right || '') + '</div>' + body + '</section>';
  }
  H.section = section;

  function table(headers, rows, opts) {
    opts = opts || {};
    var head = headers.map(function (h, i) {
      return '<th' + (opts.numeric && opts.numeric.indexOf(i) >= 0 ? ' class="num"' : '') + '>' + h + '</th>';
    }).join('');
    var body = rows.length ? rows.map(function (r) {
      return '<tr>' + r.map(function (c, i) {
        return '<td' + (opts.numeric && opts.numeric.indexOf(i) >= 0 ? ' class="num"' : '') + '>' + c + '</td>';
      }).join('') + '</tr>';
    }).join('') : '<tr><td colspan="' + headers.length + '" class="table-empty">' + (opts.empty || '暂无数据') + '</td></tr>';
    return '<div class="table-wrap"><table><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }
  H.table = table;

  function empty(art, title, desc, action) {
    return '<div class="empty-state"><div class="empty-state__art" aria-hidden="true">' + art + '</div>' +
      '<h3>' + title + '</h3><p>' + desc + '</p>' + (action || '') + '</div>';
  }
  H.empty = empty;

  function loading(kind) {
    var count = kind === 'table' ? 6 : kind === 'tree' ? 10 : kind === 'detail' ? 3 : 8;
    var out = '<div class="state-view"><div class="skeleton">';
    for (var i = 0; i < count; i++) out += '<div class="skeleton__row" style="width:' + (60 + (i % 4) * 10) + '%"></div>';
    return out + '</div></div>';
  }

  function errorState(code, message, trace) {
    return '<div class="error-state"><h3>加载失败</h3><p>' + esc(message || '内容暂时不可用') + '</p>' +
      '<button class="btn" data-action="retry">重试</button>' +
      '<details><summary>诊断信息</summary><div class="mono">' + esc(code || '') + ' · ' + esc(trace || '') + '</div></details></div>';
  }

  function field(label, control, hint, err) {
    return '<div class="field"><label>' + label + '</label>' + control +
      (err ? '<span class="error">' + err + '</span>' : hint ? '<span class="hint">' + hint + '</span>' : '') + '</div>';
  }
  H.field = field;

  function demoBar(buttons) {
    return '<div class="banner banner--info" style="font-size:var(--scr-text-xs)">' +
      '<strong>原型演示</strong>' + buttons.map(function (b) {
        return '<button type="button" class="btn btn--sm" data-action="' + b.action + '">' + b.label + '</button>';
      }).join('') + '</div>';
  }

  function currentOrg() {
    return DATA.orgs.filter(function (o) { return o.orgKey === D.orgKey; })[0] || DATA.orgs[0];
  }

  function wrap(content, mode) {
    return '<div class="page-wrap ' + (mode === 'read' ? 'page-wrap--read' : mode === 'wide' ? 'page-wrap--wide' : '') + '">' + content + '</div>';
  }

  function linkRow(title, meta, n, extra) {
    return '<div class="row row--between" style="padding:var(--scr-space-2) 0;border-bottom:var(--scr-border-hairline)">' +
      '<div><div>' + a(n, title) + '</div><div class="subtle" style="font-size:var(--scr-text-xs)">' + meta + '</div></div>' +
      (extra || '') + '</div>';
  }

  /* ------------------------------------------------------------------ 1–8 */
  var P = H.P = {};

  P[1] = function () {
    return '<div class="form-narrow"><div class="form-card">' +
      '<div class="row mb-6"><span class="topbar__mark">S</span><strong style="font-size:var(--scr-text-xl)">Scrinalis</strong></div>' +
      '<h1>登录</h1><p class="form-card__sub">使用工作邮箱登录你的组织。</p>' +
      '<div class="form-error" data-demo="login-error" hidden>邮箱或密码不正确</div>' +
      '<div class="form-error" data-demo="login-rate" hidden>操作太频繁，请 30 秒后再试</div>' +
      field('邮箱', '<input class="input" type="email" placeholder="name@example.com" aria-label="邮箱">') +
      field('密码', '<input class="input" type="password" placeholder="输入密码" aria-label="密码">', '', '<span data-demo="login-field-error" hidden></span>') +
      '<div class="row row--between mb-6"><label class="checkbox"><input type="checkbox"> 记住我</label>' + a(6, '忘记密码？') + '</div>' +
      actions([{ label: '登录', cls: 'btn--primary btn--block btn--lg', action: 'login' }]) +
      '<p class="subtle mt-6" style="font-size:var(--scr-text-sm)">还没有账号？' + a(2, '注册') + '</p>' +
      '</div>' + demoBar([{ label: '演示：密码错误', action: 'demo-login-error' }, { label: '演示：限流', action: 'demo-login-rate' }]) + '</div>';
  };

  P[2] = function () {
    return '<div class="form-narrow"><div class="form-card">' +
      '<h1>注册</h1><p class="form-card__sub">注册后需要验证邮箱，再选择组织。</p>' +
      field('显示名', '<input class="input" placeholder="你的姓名" aria-label="显示名">') +
      field('邮箱', '<input class="input" type="email" placeholder="name@example.com" aria-label="邮箱">', '', '<span data-demo="register-email-error" hidden></span>') +
      field('密码', '<input class="input" type="password" placeholder="至少 8 位" aria-label="密码">') +
      '<label class="checkbox mb-6"><input type="checkbox"> 我已阅读并同意服务条款与隐私政策</label>' +
      actions([{ label: '注册', cls: 'btn--primary btn--block btn--lg', action: 'register' }]) +
      '<p class="subtle mt-6" style="font-size:var(--scr-text-sm)">已有账号？' + a(1, '登录') + '</p>' +
      '</div></div>';
  };

  P[3] = function () {
    return '<div class="form-narrow"><div class="form-card">' +
      '<div class="empty-state__art" aria-hidden="true">✓</div>' +
      '<h1 class="mt-4">邮箱验证完成</h1><p class="form-card__sub">邮箱已验证，已自动加入默认组织 <strong>Scrinalis_everyone</strong>，接下来进入公共知识区。</p>' +
      actions([{ label: '进入默认空间', cls: 'btn--primary btn--block btn--lg', href: u(4) }]) +
      '<div class="popover__sep"></div>' +
      '<p class="subtle" style="font-size:var(--scr-text-sm)">没有收到邮件？' +
      '<button class="btn btn--sm" type="button" data-action="resend">重新发送验证邮件</button>' +
      '<span class="progress-note" data-demo="resend-note" hidden>60 秒后可再次发送</span></p>' +
      '</div></div>';
  };

  P[4] = function () {
    var org = DATA.orgs.filter(function (o) { return o.orgKey === DATA.me.defaultOrgKey; })[0] || DATA.orgs[0];
    var sp = { name: org.defaultSpaceName || '默认空间', spaceKey: org.defaultSpaceKey || '' };
    var invite = DATA.invitations.length
      ? '<div class="banner banner--info mt-6" style="text-align:left;display:block">' +
        '<div>你有 ' + DATA.invitations.length + ' 个组织邀请，进入默认空间后可在组织列表中处理。</div>' +
        '<div class="mt-2"><a href="' + u(9) + '">查看邀请</a></div></div>'
      : '';
    return '<div class="form-narrow"><div class="form-card welcome-card">' +
      '<div class="welcome-loader" aria-hidden="true"><span></span><span></span><span></span></div>' +
      '<h1 class="mt-6">正在进入默认组织</h1>' +
      '<p class="form-card__sub">已加入「' + esc(org.name) + '」，正在打开默认空间「' + esc(sp.name) + '」。</p>' +
      '<div class="row" style="justify-content:center;gap:var(--scr-space-2);margin-top:var(--scr-space-3)">' +
      badge('默认组织', 'accent') + badge('默认空间 · ' + sp.spaceKey, 'outline') + '</div>' +
      invite +
      '<div class="row mt-6" style="justify-content:center;flex-wrap:wrap">' +
      '<a class="btn btn--primary" href="#/o/' + esc(org.orgKey) + '/spaces/' + esc(sp.spaceKey) + '">立即进入</a>' +
      '<a class="btn" href="' + u(9) + '">选择其他组织</a></div>' +
      '<div class="progress-note mt-6">真实实现：GET /me/home 返回 orgKey / spaceKey 后约 1.5s 自动跳转（replaceUrl）；请求失败立即转失败态，不等 1.5s。</div>' +
      '</div></div>';
  };

  P[5] = function () {
    return wrap('<div class="form-narrow"><div class="form-card">' +
      '<h1>接受邀请</h1><p class="form-card__sub">你被邀请加入「设计评审组」。</p>' +
      field('受邀邮箱', '<input class="input" value="linyu@acme.example" aria-label="受邀邮箱">', '受邀邮箱需与邀请时填写的一致') +
      '<div class="banner banner--info">重复接受同一邀请会幂等成功，不会再次发送通知。</div>' +
      actions([{ label: '接受邀请', cls: 'btn--primary', action: 'accept-invite' }, { label: '拒绝', action: 'decline-invite' }]) +
      '</div></div>');
  };

  P[6] = function () {
    return '<div class="form-narrow"><div class="form-card">' +
      '<h1>找回密码</h1><p class="form-card__sub">输入注册邮箱，我们会发送重置链接。链接 30 分钟内有效且只能使用一次。</p>' +
      field('邮箱', '<input class="input" type="email" placeholder="name@example.com" aria-label="邮箱">') +
      actions([{ label: '发送重置链接', cls: 'btn--primary btn--block btn--lg', action: 'forgot' }]) +
      '<p class="subtle mt-6" style="font-size:var(--scr-text-sm)">' + a(1, '返回登录') + '</p></div></div>';
  };

  P[7] = function () {
    return '<div class="form-narrow"><div class="form-card">' +
      '<h1>重置密码</h1><p class="form-card__sub">重置令牌 30 分钟内有效，且只能使用一次。</p>' +
      field('新密码', '<input class="input" type="password" aria-label="新密码">') +
      field('确认新密码', '<input class="input" type="password" aria-label="确认新密码">') +
      actions([{ label: '重置密码', cls: 'btn--primary btn--block btn--lg', action: 'reset-password' }]) +
      '</div></div>';
  };

  P[8] = function () {
    return '<div class="form-narrow"><div class="form-card">' +
      '<h1>浏览器不支持</h1><p class="form-card__sub">Scrinalis 需要现代浏览器。请使用下列浏览器的当前版本。</p>' +
      '<ul class="subtle"><li>Chrome 最近 2 个版本</li><li>Edge 最近 2 个版本</li><li>Firefox 最近 2 个版本</li><li>Safari 最近 2 个版本</li></ul>' +
      '<div class="banner banner--warning">完整功能需要屏幕宽度不小于 1024px。</div>' +
      '</div></div>';
  };

  /* ----------------------------------------------------------------- 9–15 */
  P[9] = function (ctx) {
    var reason = (ctx.query && ctx.query.reason) || '';
    var cards = DATA.orgs.map(function (o) {
      var isDefault = o.orgKey === DATA.me.defaultOrgKey;
      return '<div class="card"><div class="row row--between"><strong>' + esc(o.name) + '</strong>' +
        (isDefault ? badge('默认组织', 'accent') : badge('已加入', 'neutral')) + '</div>' +
        '<div class="mono subtle mt-2">' + esc(o.orgKey) + '</div>' +
        '<div class="subtle mt-2" style="font-size:var(--scr-text-xs)">默认空间：' + esc(o.defaultSpaceName || '—') + '</div>' +
        '<div class="row mt-4">' + a(11, '进入组织', '', { orgKey: o.orgKey }) +
        (isDefault
          ? '<span class="subtle" style="font-size:var(--scr-text-xs)">登录后默认进入</span>'
          : '<button type="button" class="btn btn--sm" data-action="set-default-org" data-org="' + esc(o.orgKey) + '">设为默认组织</button>') +
        '</div></div>';
    }).join('');
    var invites = DATA.invitations.map(function (i) {
      return linkRow(esc(i.org) + ' ' + badge('邀请', 'accent'), '来自 ' + esc(i.from) + ' · 有效期至 ' + i.expires, 5);
    }).join('');
    return wrap(pageHeader({ title: '组织列表与切换', compact: true, sub: '默认组织决定登录后的落点；进入其他组织不会改变它，除非你显式设为默认。',
      actions: actions([{ label: '新建组织', cls: 'btn--primary', href: u(10) }]) }) +
      (reason === 'org-unavailable' ? '<div class="banner banner--danger">你已不在该组织中。请从下方选择可访问的组织，或联系管理员。</div>' : '') +
      '<div class="grid grid--3">' + cards + '</div>' +
      section('我的邀请', '<div class="card">' + (invites || '<div class="muted">暂无待处理邀请</div>') + '</div>', a(5, '接受邀请')));
  };

  P[10] = function () {
    return wrap(pageHeader({ title: '新建组织', compact: true }) +
      '<div class="form-card" style="max-width:560px">' +
      field('组织名称', '<input class="input" placeholder="例如：Acme 研发中心" aria-label="组织名称">') +
      field('组织标识 orgKey', '<input class="input mono" placeholder="acme-research" aria-label="组织标识">', '小写字母、数字与连字符；创建后不可修改。',
        '<span data-demo="orgkey-error" hidden>该组织标识已被占用，换一个试试</span>') +
      '<div class="banner banner--info">创建成功后组织进入 Provisioning 状态，需要等待初始化完成才能进入引导。</div>' +
      actions([{ label: '创建组织', cls: 'btn--primary', action: 'create-org' }, { label: '取消', href: u(9) }]) +
      '</div>');
  };

  P[11] = function () {
    var spaces = DATA.spaces.slice(0, 3).map(function (s) {
      return '<div class="card"><div class="row row--between"><strong>' + esc(s.name) + '</strong>' + (s.starred ? icon('star') : '') + '</div>' +
        '<p class="card__desc mt-2">' + esc(s.desc) + '</p><div class="subtle mt-4" style="font-size:var(--scr-text-xs)">' + s.pages + ' 个页面 · 更新于 ' + s.updated + '</div>' +
        '<div class="mt-2">' + a(15, '打开空间', '', { spaceKey: s.spaceKey }) + '</div></div>';
    }).join('');
    var recents = DATA.recents.slice(0, 4).map(function (r) { return linkRow(r.title, r.space + ' · ' + r.time, 16); }).join('');
    var drafts = DATA.drafts.map(function (d) {
      return linkRow(d.title + (d.conflict ? ' ' + badge('冲突副本', 'danger') : ''), d.space + ' · ' + d.time, 17);
    }).join('');
    return wrap(
      pageHeader({ title: '组织主页', sub: D.orgName + ' · 组织标识 <span class="mono">' + D.orgKey + '</span>',
        actions: actions([{ label: '组织初始化引导', href: u(12) }, { label: '空间目录', cls: 'btn--primary', href: u(13) }]) }) +
      section('置顶空间', '<div class="grid grid--3">' + spaces + '</div>', a(13, '查看全部空间')) +
      '<div class="grid grid--2">' +
      section('最近更新', '<div class="card">' + recents + '</div>', a(32, '最近访问')) +
      section('我的草稿', '<div class="card">' + drafts + '</div>', a(35, '全部草稿')) +
      '</div>' +
      section('待我处理', '<div class="card">' +
        linkRow('发布流程规范：王敏 请求评审', '评论 · 12 分钟前', 33) +
        linkRow('接口约定：赵磊 请求查看', '权限 · 昨天 17:20', 33) + '</div>', a(34, '打开待办队列')) +
      section('快捷入口', '<div class="card">' +
        linkRow('查看我的收藏', '空间与页面 · 共 6 项', 31) +
        linkRow('浏览组织模板库', '系统模板 + 组织模板', 28) + '</div>', a(32, '最近访问')), 'wide');
  };

  P[12] = function () {
    var steps = [
      { key: 'create-space', title: '创建第一个空间', done: true },
      { key: 'invite-members', title: '邀请成员', done: true },
      { key: 'set-permissions', title: '设置权限基线', done: false },
      { key: 'create-first-page', title: '创建第一个页面', done: false }
    ];
    var stepper = steps.map(function (s, i) {
      return '<div class="step ' + (s.done ? 'is-done' : i === 2 ? 'is-current' : '') + '"><strong>' + (i + 1) + '. ' + s.title + '</strong>' +
        '<div class="mt-2">' + (s.done ? '已完成' : i === 2 ? '当前步骤' : '待完成') + '</div></div>';
    }).join('');
    return wrap(pageHeader({ title: '组织初始化引导', sub: '完成后即可开始使用组织。可跳过，之后在组织设置中继续。',
      actions: actions([{ label: '跳过引导', action: 'skip-onboarding' }]) }) +
      '<div class="stepper">' + stepper + '</div>' +
      '<div class="card" style="max-width:720px"><h2 class="section-title mt-0">设置权限基线</h2>' +
      '<p class="subtle">新空间的默认可见范围。之后可在空间权限中单独调整。</p>' +
      '<label class="checkbox"><input type="radio" name="baseline" checked> 组织内所有成员可查看</label><br>' +
      '<label class="checkbox mt-2"><input type="radio" name="baseline"> 仅显式授权成员可查看</label>' +
      '<div class="banner banner--info mt-4">组织 Admin 不因身份获得内容读权，仍需按空间与页面授权访问。</div>' +
      actions([{ label: '完成此步', cls: 'btn--primary', action: 'onboarding-next' }]) + '</div>');
  };

  P[13] = function () {
    var rows = DATA.spaces.map(function (s) {
      return [a(15, esc(s.name) + (s.archived ? ' ' + badge('已归档', 'outline') : '')) + '<div class="subtle mono" style="font-size:var(--scr-text-xs)">' + s.spaceKey + '</div>',
        s.type, s.pages, s.updated, actions([{ label: '打开', cls: 'btn--sm', href: u(15, { spaceKey: s.spaceKey }) }])];
    });
    return wrap(pageHeader({ title: '空间目录', sub: '仅列出你有查看权的空间。共 5 个空间（来自服务端 totalCount）。',
      actions: actions([{ label: '新建空间', cls: 'btn--primary', href: u(14) }]) }) +
      '<div class="row mb-4"><input class="input" style="max-width:320px" placeholder="搜索空间名称" aria-label="搜索空间名称">' +
      '<select class="select" style="max-width:180px" aria-label="类型过滤"><option>全部类型</option><option>团队空间</option><option>共享空间</option><option>个人空间</option></select>' +
      '<select class="select" style="max-width:180px" aria-label="排序"><option>最近更新</option><option>名称</option><option>页面数</option></select></div>' +
      table(['空间', '类型', '页面数', '最近更新', '操作'], rows, { numeric: [2] }));
  };

  P[14] = function () {
    return wrap(pageHeader({ title: '新建空间', compact: true }) +
      '<div class="form-card" style="max-width:620px">' +
      field('空间名称', '<input class="input" placeholder="例如：产品规范" aria-label="空间名称">') +
      field('空间标识 spaceKey', '<input class="input mono" placeholder="product" aria-label="空间标识">', '组织内唯一，含已归档空间。',
        '<span data-demo="spacekey-error" hidden>该空间标识已被占用（含已归档空间）</span>') +
      field('类型', '<select class="select" aria-label="类型"><option>团队空间</option><option>共享空间</option><option>个人空间</option></select>') +
      field('描述', '<textarea class="textarea" aria-label="描述"></textarea>') +
      field('负责人', '<input class="input" placeholder="输入姓名或邮箱" aria-label="负责人">', '只查询当前组织成员') +
      actions([{ label: '创建空间', cls: 'btn--primary', action: 'create-space' }, { label: '取消', href: u(13) }]) + '</div>');
  };

  P[15] = function () {
    var sp = D.spaceKey === 'everyone' ? DATA.everyoneSpace : { name: D.spaceName, spaceKey: D.spaceKey, pages: 128 };
    var org = currentOrg();
    var isDefault = org.defaultSpaceKey === sp.spaceKey;
    var recentSource = D.spaceKey === 'everyone'
      ? [{ title: '帮助中心', space: '公共知识区', time: '今天' }, { title: '版本公告', space: '公共知识区', time: '昨天' }, { title: '新人指南', space: '公共知识区', time: '3 天前' }]
      : DATA.recents.slice(0, 5);
    var recents = recentSource.map(function (r) { return linkRow(r.title, r.space + ' · ' + r.time, 16); }).join('');
    return wrap(pageHeader({ title: esc(sp.name), sub: '<span class="mono">' + esc(sp.spaceKey) + '</span> · 团队空间 · ' + sp.pages + ' 个页面' + (isDefault ? ' · ' + badge('默认空间', 'accent') : ''),
      actions: actions([{ label: '收藏此空间', aria: '收藏此空间', action: 'star-space' }, { label: '空间权限', href: u(22) }, { label: '新建页面', cls: 'btn--primary', action: 'create-page' }]) }) +
      (isDefault ? '<div class="banner banner--info">这是「' + esc(org.name) + '」的默认空间：新成员与登录落点会进入这里。可在空间设置中把其他空间设为默认。</div>' : '') +
      '<div class="banner banner--info">侧栏可在「页面树 / 最近编辑 / 收藏」之间切换；编辑器路由下侧栏默认折叠为图标态。</div>' +
      section('最近更新', '<div class="card">' + recents + '</div>', a(16, '打开空间首页页面')) +
      '<div class="grid grid--2">' +
      section('空间信息', '<div class="card"><div class="row row--between"><span>负责人</span><strong>王敏</strong></div>' +
        '<div class="row row--between mt-2"><span>创建时间</span><strong>2026-03-12</strong></div>' +
        '<div class="row row--between mt-2"><span>权限基线</span><strong>所有成员可查看</strong></div></div>') +
      section('空间管理', '<div class="card stack">' + a(22, '空间权限') + a(24, '空间模板库') + a(23, '空间设置') + a(25, '空间回收站') + '</div>') +
      '</div>');
  };

  /* --------------------------------------------------------------- 16–26 */
  P[16] = function () {
    var pg = DATA.page;
    var commentCards = DATA.comments.map(function (c) {
      return '<article class="comment-card" role="article" aria-label="' + esc(c.author) + ' 的评论">' +
        '<div class="comment-card__head">' + avatar(c.author, c.initial) + '<strong>' + esc(c.author) + '</strong><span class="muted">' + c.time + '</span></div>' +
        '<div class="comment-card__body">' + c.body + '</div>' +
        '<div class="row"><button class="btn btn--sm" data-action="reply">回复</button>' +
        (c.state === 'resolved' ? badge('已解决 · 林雨 11-29', 'published') : '<button class="btn btn--sm" data-action="resolve">标记已解决</button>') +
        '<button class="icon-btn" aria-label="复制评论链接" data-action="copy-comment-link">⋯</button></div></article>';
    }).join('');
    return wrap(
      pageHeader({ title: pg.title, status: pg.status,
        meta: [avatar(pg.creator), pg.creator, '最后更新 ' + pg.updated, pg.words + ' 字', '<span class="mono">v' + pg.version + '</span>'],
        actions: actions([
          { label: '编辑', cls: 'btn--primary', href: u(17) },
          { label: '收藏此页面', aria: '收藏此页面', action: 'star-page' },
          { label: '复制链接', action: 'copy-link' },
          { label: '导出本页', action: 'export' },
          { label: '更多操作', aria: '更多操作', action: 'more-menu' }
        ]) }) +
      '<div class="editor-shell"><div class="editor-main">' +
      '<div class="doc">' +
      '<h2>背景</h2><p>本页汇总产品需求的整体范围与优先级，供空间成员对齐。所有术语按术语表使用。</p>' +
      '<h2>范围</h2><p>覆盖空间与页面管理、块级编辑、评论与权限。<span class="comment-anchor">发布流程</span> 由单独页面承载。</p>' +
      '<p class="panel-block">信息：本页处于评审中，发布前请确认检查清单已完成。</p>' +
      '<h3>验收关注点</h3><ol><li>权限判定只来自服务端授权。</li><li>块级评论锚点依赖稳定 blockId。</li><li>搜索结果计数来自服务端 totalCount。</li></ol>' +
      '<blockquote>页面标题不进入 URL；重命名不会导致链接失效。</blockquote>' +
      '<p>相关附件见 ' + a(20, '附件管理（3）') + '。</p>' +
      '</div>' +
      section('页面级评论', '<div class="card">' + commentCards +
        '<textarea class="comment-input mt-4" placeholder="写下评论，输入 @ 提及成员" aria-label="评论输入框"></textarea>' +
        '<div class="row mt-2"><button class="btn btn--sm btn--primary" data-action="submit-comment">发表评论</button><span class="progress-note">提交失败会显示「未发送」与重试按钮</span></div></div>') +
      '</div><aside class="comment-layer" aria-label="行内评论浮层">' +
      '<div class="row row--between"><strong>行内评论</strong>' + badge('2 条未解决') + '</div>' + commentCards.slice(0, 2) +
      '<button class="btn btn--sm" data-action="open-comment-drawer">在抽屉中查看</button></aside></div>');
  };

  P[17] = function () {
    var fixedGroups = [
      '<div class="toolbar-group"><select class="tool-select" aria-label="块类型"><option>正文</option><option>H1</option><option>H2</option><option>H3</option><option>H4</option></select></div>',
      '<div class="toolbar-group"><button class="tool-btn is-active" data-action="fmt" aria-label="加粗">B</button><button class="tool-btn" data-action="fmt" aria-label="斜体"><em>I</em></button><button class="tool-btn" data-action="fmt" aria-label="下划线">U</button><button class="tool-btn" data-action="fmt" aria-label="删除线">S</button><button class="tool-btn" data-action="fmt" aria-label="行内代码">&lt;/&gt;</button><button class="tool-btn" data-action="insert-link" aria-label="插入链接">链接</button></div>',
      '<div class="toolbar-group"><button class="tool-btn" aria-label="有序列表">1.</button><button class="tool-btn" aria-label="无序列表">•</button><button class="tool-btn" aria-label="任务列表">☑</button></div>',
      '<div class="toolbar-group"><button class="tool-btn" aria-label="插入图片">图</button><button class="tool-btn" aria-label="插入附件">附</button><button class="tool-btn" aria-label="插入表格">表</button><button class="tool-btn" aria-label="插入代码块">码</button><button class="tool-btn" aria-label="插入分隔线">—</button><button class="tool-btn" data-action="slash-menu" aria-label="插入提示框">!</button><button class="tool-btn" aria-label="插入状态">状</button><button class="tool-btn" aria-label="插入折叠块">展</button><button class="tool-btn" aria-label="插入目录">录</button><button class="tool-btn" aria-label="插入页面链接">页</button><button class="tool-btn" aria-label="插入 Include">引</button></div>',
      '<div class="toolbar-group"><button class="tool-btn" data-action="slash-menu" aria-label="插入块">＋</button></div>',
      '<div class="toolbar-group"><button class="tool-btn" aria-label="撤销">↶</button><button class="tool-btn" aria-label="重做">↷</button></div>'
    ].join('');
    var context = '<div class="toolbar-row" data-demo="context-row" hidden><strong style="font-size:var(--scr-text-xs)">上下文行</strong>' +
      '<div class="toolbar-group"><button class="tool-btn">文字色</button><button class="tool-btn">底色</button><button class="tool-btn">上标</button><button class="tool-btn">下标</button><button class="tool-btn">清除格式</button></div></div>';
    return wrap(
      '<div class="banner banner--danger banner--sticky" data-demo="conflict-banner" hidden>' +
      '<strong>王敏 在 14:12 保存了此页面的新版本</strong><span class="grow"></span>' +
      actions([{ label: '逐块选择', cls: 'btn--sm', action: 'open-conflict' }, { label: '以我的为准', cls: 'btn--sm', action: 'conflict-mine' }, { label: '以对方为准', cls: 'btn--sm', action: 'conflict-theirs' }]) + '</div>' +
      '<div class="banner banner--warning" data-demo="head-banner" hidden>王敏 已发布新版本（v8）<span class="grow"></span>' +
      '<button class="btn btn--sm" data-action="view-diff">查看差异</button><button class="btn btn--sm" data-action="refresh-head">刷新到最新</button></div>' +
      '<div class="editor-shell"><div class="editor-main">' +
      '<div class="editor-toolbar" role="toolbar" aria-label="格式工具栏"><div class="toolbar-row">' + fixedGroups +
      '<span class="save-status" data-demo="save-status" aria-live="polite"><span aria-hidden="true">未保存</span></span>' +
      '<button class="btn btn--sm btn--primary" data-action="publish">发布</button>' +
      '</div>' + context + '</div>' +
      '<div class="editor-doc doc" role="textbox" aria-multiline="true" aria-label="页面正文">' +
      '<div class="block"><span class="block__handle" aria-hidden="true">⠿</span><h1>产品需求总览</h1></div>' +
      '<div class="block"><span class="block__handle" aria-hidden="true">⠿</span><h2>背景</h2></div>' +
      '<div class="block"><span class="block__handle" aria-hidden="true">⠿</span><p>本页汇总产品需求的整体范围与优先级，供空间成员对齐。</p></div>' +
      '<div class="block block--anchored"><span class="block__handle" aria-hidden="true">⠿</span><p>覆盖空间与页面管理、块级编辑、评论与权限。发布流程 由单独页面承载。</p></div>' +
      '<div class="block"><span class="block__handle" aria-hidden="true">⠿</span><div class="panel-block">信息：发布前请确认检查清单已完成。</div></div>' +
      '<div class="block"><span class="block__handle" aria-hidden="true">⠿</span><p class="status-block">评审中</p></div>' +
      '<div class="block"><span class="block__handle" aria-hidden="true">⠿</span><div class="toc-block">页面目录（从文档实时求值）：背景 / 范围 / 验收关注点</div></div>' +
      '<div class="block block--conflict" data-demo="conflict-block" hidden><span class="block__handle" aria-hidden="true">⠿</span><p>对方版本：补充排期说明。</p></div>' +
      '</div>' + demoBar([
        { label: '保存中', action: 'demo-saving' }, { label: '已保存', action: 'demo-saved' },
        { label: '保存失败', action: 'demo-failed' }, { label: '冲突', action: 'demo-conflict' },
        { label: '新版本提示', action: 'demo-head' }, { label: '上下文行', action: 'demo-context' }
      ]) +
      '</div><aside class="comment-layer" data-demo="editor-comments">' +
      '<div class="row row--between"><strong>行内评论</strong><button class="btn btn--sm" data-action="toggle-comments">收起</button></div>' +
      '<article class="comment-card"><div class="comment-card__head">' + avatar('王敏', '王') + '<strong>王敏</strong><span class="muted">12 分钟前</span></div>' +
      '<div class="comment-card__body">这里需要补充一下 <span class="mention">@陈静</span> 那边的排期。</div></article>' +
      '</aside></div>', 'wide');
  };

  P[18] = function () {
    var rows = DATA.versions.map(function (v) {
      var cls = v.delta.indexOf('+') === 0 ? 'var(--scr-success)' : v.delta.indexOf('−') === 0 ? 'var(--scr-danger)' : 'var(--scr-text-3)';
      return ['<span class="mono">v' + v.v + '</span>' + (v.current ? ' ' + badge('当前', 'published') : ''),
        avatar(v.author) + ' ' + esc(v.author), '<span class="mono" title="3 分钟前">' + v.date + '</span>', v.note || '—',
        '<span style="color:' + cls + '">' + v.delta + '</span>',
        actions([{ label: '查看', cls: 'btn--sm', href: u(19) }, { label: '与当前对比', cls: 'btn--sm', href: u(19) }, { label: '回滚', cls: 'btn--sm', action: 'rollback' }])];
    });
    return wrap(pageHeader({ title: '版本历史', sub: '自动保存不产生版本，列表中不含分钟级自动保存记录。',
      actions: actions([{ label: '返回页面', href: u(16) }]) }) +
      '<div class="banner banner--info">版本备注不超过 200 字；回滚需要 Edit 权，无权限时不显示回滚入口。</div>' +
      table(['版本', '编辑者', '发布时间', '版本备注', '字数变化', '操作'], rows, { numeric: [4] }) +
      '<div class="row mt-4"><button class="btn" data-action="load-more">加载更多</button></div>');
  };

  P[19] = function () {
    function cell(text, cls) { return '<div class="' + (cls || '') + '">' + text + '</div>'; }
    var grid = [
      cell('v1 · 王敏 · 11-28 10:12', 'diff-head'), cell('v3 · 李四 · 12-01 16:40', 'diff-head'),
      cell('段落（未修改）'), cell('段落（未修改）'),
      cell('…（未修改 4 段）', 'diff-fold'), cell('…（未修改 4 段）', 'diff-fold'),
      cell('段落（修改）· 删除线', 'diff-del'), cell('段落（修改）· 新增', 'diff-add'),
      cell('段落（删除）', 'diff-del'), cell('', ''),
      cell('', ''), cell('段落（新增）', 'diff-add'),
      cell('[图片块]'), cell('[图片块] ' + badge('已替换', 'accent'))
    ].join('');
    return wrap(pageHeader({ title: '版本对比', sub: '<span class="mono">?from=v1&amp;to=v3</span> · 按块级 diff，未修改块同高对齐。',
      actions: actions([{ label: '回滚到此版本', cls: 'btn--primary', action: 'rollback' }, { label: '返回历史', href: u(18) }]) }) +
      '<div class="row mb-4"><label class="checkbox"><input type="checkbox"> 只看变更</label><span class="grow"></span>' +
      '<button class="btn btn--sm" data-action="swap-versions">⇄ 交换版本</button></div>' +
      '<div class="diff-grid">' + grid + '</div>' +
      '<div class="progress-note mt-2">超过 200 块时默认全部折叠，只展开变更块；&lt;1200px 切换为上下堆叠。</div>');
  };

  P[20] = function () {
    var rows = DATA.attachments.map(function (f) {
      return ['<span aria-hidden="true">▣</span> ' + esc(f.name), f.type, f.size, f.by, f.time, '<span class="mono">' + f.version + '</span>', f.refs + ' 处',
        actions([{ label: '下载', cls: 'btn--sm', action: 'download' }, { label: '查看引用', cls: 'btn--sm', action: 'view-refs' }, { label: '删除', cls: 'btn--sm btn--danger-text', action: 'delete-attachment' }])];
    });
    return wrap(pageHeader({ title: '附件管理', sub: '「产品需求总览」· 共 3 个附件',
      actions: actions([{ label: '返回页面', href: u(16) }]) }) +
      '<div class="dropzone" data-demo="dropzone">拖拽文件到此处，或点击选择文件<br><span class="progress-note">单文件超过 10MB 走分片上传并显示进度</span></div>' +
      '<div class="card mt-4" data-demo="upload-progress" hidden><div class="row row--between"><strong>大文件.zip</strong><span>正在上传 3 / 8 分片</span></div>' +
      '<div class="progress-track mt-2"><div class="progress-fill" style="width:37%"></div></div></div>' +
      section('文件列表', table(['文件名', '类型', '大小', '上传人', '时间', '版本', '引用位置', '操作'], rows, { numeric: [2] })));
  };

  P[21] = function () {
    function grant(name, source, kind) {
      return '<div class="grant-row"><span class="badge badge--neutral">●</span><span class="grow">' + name + '</span>' + badge(source, kind || 'source') +
        '<button class="icon-btn" aria-label="移除授权" data-action="remove-grant">' + icon('close') + '</button></div>';
    }
    return wrap(pageHeader({ title: '页面权限', compact: true, actions: actions([{ label: '返回页面', href: u(16) }]) }) +
      '<div class="card" style="max-width:860px">' +
      '<div class="banner banner--info">本页限制继承自父页面，只能进一步收紧。</div>' +
      '<div class="banner banner--danger" data-demo="self-lock" hidden>你将自己失去编辑权，请调整后再保存</div>' +
      '<h3>查看限制</h3>' + grant('空间默认（所有成员可查看）', '继承自空间') + grant('组：设计评审组', '本页设置') +
      '<button class="btn btn--sm mt-2" data-action="add-grant">＋ 添加可查看的用户或组</button>' +
      '<h3 class="mt-8">编辑限制</h3>' + grant('张三', '继承自「产品规范」') +
      '<button class="btn btn--sm mt-2" data-action="add-grant">＋ 添加可编辑的用户或组</button>' +
      '<div class="banner banner--warning mt-8">继承关系提示：父页面「产品规范」设置了更严格的限制，子页面无法放宽。</div>' +
      '<div class="row mt-6"><span class="grow"></span>' + actions([{ label: '取消', href: u(16) }, { label: '保存', cls: 'btn--primary', action: 'save-permissions' }]) + '</div>' +
      '</div>');
  };

  P[22] = function () {
    function cb(checked, disabled) { return '<label class="checkbox"><input type="checkbox"' + (checked ? ' checked' : '') + (disabled ? ' disabled' : '') + '></label>'; }
    var rows = [
      ['全部成员 <span class="mono subtle" style="font-size:var(--scr-text-xs)">all-members</span>', cb(true, true), cb(false, true), cb(true, true), cb(false, true), badge('系统组·只读', 'outline')],
      ['产品组', cb(true), cb(true), cb(true), cb(false), badge('本空间设置', 'source')],
      ['张三', cb(true), cb(true), cb(true), cb(false), badge('本空间设置', 'source')],
      ['org-admins <span class="mono subtle" style="font-size:var(--scr-text-xs)">系统组</span>', cb(true, true), cb(false, true), cb(false, true), cb(false, true), badge('系统组·只读', 'outline')]
    ];
    return wrap(pageHeader({ title: '空间权限', compact: true, sub: '主体 × 动作矩阵。组织 Admin 不自动获得空间 Manage。',
      actions: actions([{ label: '返回空间', href: u(15) }]) }) +
      '<div class="banner banner--warning">关闭全部成员的查看权即「私密空间」：除显式授权成员外，所有人都无法查看本空间。</div>' +
      '<div class="table-wrap"><table class="matrix"><thead><tr><th>主体</th><th style="text-align:center">查看</th><th style="text-align:center">编辑</th><th style="text-align:center">评论</th><th style="text-align:center">管理</th><th>来源</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div>' +
      '<div class="mt-4"><button class="btn btn--sm" data-action="add-grant">＋ 添加成员或组</button></div>' +
      '<div class="sticky-save"><span>有未保存的变更</span>' + actions([{ label: '保存变更（2）', cls: 'btn--primary', action: 'save-permissions' }]) + '</div>');
  };

  P[23] = function () {
    return wrap(pageHeader({ title: '空间设置', compact: true, actions: actions([{ label: '返回空间', href: u(15) }]) }) +
      '<div class="row mb-4"><span class="segmented"><button class="is-active">基本信息</button><button>归档</button><button>删除</button></span></div>' +
      '<div class="card" style="max-width:680px">' +
      field('空间名称', '<input class="input" value="产品规范" aria-label="空间名称">') +
      field('空间标识 spaceKey', '<input class="input mono" value="product" disabled aria-label="空间标识">', '创建后不可修改') +
      field('描述', '<textarea class="textarea" aria-label="描述">产品需求、设计决策与发布规范</textarea>') +
      actions([{ label: '保存更改', cls: 'btn--primary', action: 'save' }]) + '</div>' +
      section('默认空间', '<div class="card" style="max-width:680px"><div class="row row--between"><div><strong>' +
        (currentOrg().defaultSpaceKey === D.spaceKey ? '这是本组织的默认空间' : '设为默认空间') +
        '</strong><div class="subtle">默认空间决定新成员与登录后的落点；默认空间不可删除，需先把默认标记转移到其他空间。</div></div>' +
        (currentOrg().defaultSpaceKey === D.spaceKey
          ? badge('默认空间', 'accent')
          : '<button type="button" class="btn btn--sm" data-action="space-set-default">设为默认空间</button>') +
        '</div></div>') +
      section('危险操作', '<div class="card" style="max-width:680px"><div class="row row--between"><div><strong>归档空间</strong><div class="subtle">归档后空间只读，可从归档视图查看。</div></div>' +
        actions([{ label: '归档空间', action: 'archive-space' }]) + '</div>' +
        '<div class="popover__sep"></div><div class="row row--between"><div><strong>删除空间</strong><div class="subtle">删除后进入组织回收站，30 天内可恢复。</div></div>' +
        actions([{ label: currentOrg().defaultSpaceKey === D.spaceKey ? '默认空间不可删除' : '删除此空间', cls: 'btn--danger-text', action: 'delete-space', disabled: currentOrg().defaultSpaceKey === D.spaceKey }]) + '</div></div>'));
  };

  P[24] = function () {
    var cards = DATA.templates.filter(function (t) { return t.group === '空间模板' || t.group === '系统模板'; }).map(function (t) {
      return '<div class="card"><div class="row row--between"><strong>' + esc(t.name) + '</strong>' + badge(t.group) + '</div>' +
        '<p class="card__desc mt-2">' + esc(t.desc) + '</p><div class="mt-4">' + actions([{ label: '使用模板', cls: 'btn--sm', action: 'use-template' }]) + '</div></div>';
    }).join('');
    return wrap(pageHeader({ title: '空间模板库', compact: true, actions: actions([{ label: '另存为模板', cls: 'btn--primary', action: 'save-as-template' }, { label: '返回空间', href: u(15) }]) }) +
      '<div class="grid grid--3">' + cards + '</div>');
  };

  P[25] = function () {
    var rows = DATA.trash.map(function (t) {
      return [t.title, t.type, t.by, t.time, '<span class="num">' + t.days + '</span>', '<span class="subtle">' + t.path + '</span>',
        actions([{ label: '恢复', cls: 'btn--sm', action: 'restore' }, { label: '永久删除', cls: 'btn--sm btn--danger-text', action: 'purge' }])];
    });
    return wrap(pageHeader({ title: '空间回收站', sub: '删除的内容保留 30 天，到期后自动清除。',
      actions: actions([{ label: '返回空间', href: u(15) }]) }) + table(['标题', '类型', '删除人', '删除时间', '剩余天数', '原路径', '操作'], rows, { numeric: [4] }));
  };

  P[26] = function () {
    var list = DATA.trash.map(function (t) { return linkRow(t.title, '归档于 ' + t.time, 16); }).join('');
    return wrap(pageHeader({ title: '空间归档视图', sub: '归档是空间级动作，页面不单独归档。',
      actions: actions([{ label: '返回空间', href: u(15) }]) }) +
      '<div class="banner banner--info">定稿口径：使用 02 v2.1 已定义的 tree?includeArchived=true 读取归档页面。</div>' +
      '<label class="checkbox mb-4"><input type="checkbox" checked> 包含归档</label>' +
      '<div class="card">' + list + '</div>');
  };

  /* --------------------------------------------------------------- 27–35 */
  P[27] = function () {
    var results = DATA.searchResults.map(function (r) {
      return '<div class="search-result"><h3>' + a(16, r.title) + (r.archived ? ' ' + badge('已归档', 'outline') : '') + '</h3>' +
        '<div class="search-result__snippet">' + r.snippet + '</div><div class="search-result__meta">' + r.meta + '</div></div>';
    }).join('');
    return wrap(pageHeader({ title: '搜索结果', compact: true }) +
      '<div class="row mb-4"><input class="input" style="max-width:520px" value="发布流程" aria-label="搜索关键词">' +
      actions([{ label: '搜索', cls: 'btn--primary', action: 'search' }]) + '</div>' +
      '<div class="row wrap mb-4"><span class="filter-chip">空间：产品规范 <button aria-label="移除筛选">×</button></span>' +
      '<span class="filter-chip">时间：近 30 天 <button aria-label="移除筛选">×</button></span>' +
      '<span class="subtle">当前生效的过滤条件：2 项</span></div>' +
      '<div class="banner banner--warning" data-demo="search-degraded" hidden>搜索暂不可用，以下为标题模糊匹配结果（降级）</div>' +
      '<div class="row row--between mb-2"><strong>共 3 条</strong><span class="progress-note">来自服务端 totalCount；totalIsExact=false 时显示「约 N 条」</span></div>' +
      '<div data-demo="search-list">' + results + '</div>' +
      '<div class="empty-state" data-demo="search-empty" hidden>' + empty('⌕', '没有找到相关页面', '试试缩短关键词，或换一个说法。已搜索 5 个空间。', actions([{ label: '清除筛选', action: 'clear-filters' }])) + '</div>' +
      '<div class="mt-4"><button class="btn" data-action="load-more">加载更多</button></div>' +
      demoBar([{ label: '演示：无结果', action: 'demo-search-empty' }, { label: '演示：降级', action: 'demo-search-degraded' }]));
  };

  P[28] = function () {
    var groups = ['系统模板', '组织模板', '空间模板'];
    var body = groups.map(function (g) {
      var cards = DATA.templates.filter(function (t) { return t.group === g; }).map(function (t) {
        return '<div class="card"><div class="row row--between"><strong>' + esc(t.name) + '</strong>' +
          (g === '系统模板' ? badge('只读', 'outline') : badge(g)) + '</div><p class="card__desc mt-2">' + esc(t.desc) + '</p>' +
          '<div class="mt-4">' + actions([{ label: '查看详情', cls: 'btn--sm', href: u(24) }]) + '</div></div>';
      }).join('');
      return section(g, '<div class="grid grid--3">' + cards + '</div>');
    }).join('');
    return wrap(pageHeader({ title: '组织模板库', sub: '同名模板按分组并列展示，不互相覆盖。',
      actions: actions([{ label: '新建模板', cls: 'btn--primary', action: 'create-template' }]) }) + body);
  };

  P[29] = function () {
    var rows = DATA.labels.map(function (l) {
      return ['<strong>' + esc(l.name) + '</strong>', '<span class="mono subtle">' + l.key + '</span>', '<span class="num">' + l.refs + '</span>',
        actions([{ label: '重命名', cls: 'btn--sm', action: 'rename-label' }, { label: '合并', cls: 'btn--sm', action: 'merge-label' }, { label: '删除', cls: 'btn--sm btn--danger-text', action: 'delete-label' }])];
    });
    return wrap(pageHeader({ title: '标签管理', sub: '共 4 个标签（来自服务端 totalCount）。组织 Admin 可合并标签，但不因此获得内容读权。',
      actions: actions([{ label: '新建标签', cls: 'btn--primary', action: 'create-label' }]) }) +
      table(['标签', '标识', '引用数', '操作'], rows, { numeric: [2] }));
  };

  P[30] = function () {
    return wrap(pageHeader({ title: '标签：发布流程', sub: '同标签可见页面，按更新时间排序。', actions: actions([{ label: '标签管理', href: u(29) }]) }) +
      '<div class="card">' + DATA.searchResults.slice(0, 2).map(function (r) { return linkRow(r.title, r.meta, 16); }).join('') + '</div>');
  };

  P[31] = function () {
    return wrap(pageHeader({ title: '收藏', sub: '空间与页面。无权查看的收藏只显示占位，不显示标题。' }) +
      '<div class="card">' +
      linkRow('产品规范', '空间 · 128 个页面', 15) + linkRow('产品需求总览', '页面 · 产品规范', 16) +
      '<div class="row row--between" style="padding:var(--scr-space-2) 0"><span class="muted">内容不可用</span>' + badge('无查看权', 'outline') + '</div>' +
      '</div>');
  };

  P[32] = function () {
    var recent = DATA.recents.map(function (r) { return linkRow(r.title, r.space + ' · ' + r.time, 16); }).join('');
    var edited = DATA.drafts.slice(0, 3).map(function (d) { return linkRow(d.title, d.space + ' · ' + d.time, 17); }).join('');
    return wrap(pageHeader({ title: '最近访问', sub: '最近 50 条 + 最近编辑 30 条。',
      actions: actions([{ label: '清除最近访问', action: 'clear-recents' }]) }) +
      section('最近访问', '<div class="card">' + recent + '</div>') +
      section('最近编辑', '<div class="card">' + edited + '</div>'));
  };

  P[33] = function () {
    var tabs = ['全部', '未读', '提及我的', '待我处理'].map(function (t, i) {
      return '<button class="' + (i === 0 ? 'is-active' : '') + '">' + t + '</button>';
    }).join('');
    var list = DATA.notifications.map(function (n) {
      return '<div class="grant-row">' + (n.unread ? '<span class="badge badge--danger" title="未读">●</span>' : '<span style="width:24px"></span>') +
        avatar(n.actor) + '<div class="grow"><strong>' + esc(n.actor) + '</strong> ' + esc(n.text) +
        '<div class="subtle" style="font-size:var(--scr-text-xs)">' + n.time + '</div></div>' +
        '<button class="btn btn--sm" data-action="mark-read">标为已读</button></div>';
    }).join('');
    return wrap(pageHeader({ title: '通知中心', actions: actions([{ label: '全部标为已读', cls: 'btn--primary', action: 'read-all' }]) }) +
      '<div class="segmented" style="max-width:420px">' + tabs + '</div>' +
      '<div class="card mt-4">' + list + '</div>');
  };

  P[34] = function () {
    return wrap(pageHeader({ title: '待办与提及队列', sub: '待处理、稍后处理，以及队列内快速回复。' }) +
      '<div class="segmented" style="max-width:320px"><button class="is-active">待处理</button><button>稍后处理</button></div>' +
      '<div class="card mt-4"><div class="grant-row">' + avatar('赵磊', '赵') +
      '<div class="grow"><strong>赵磊</strong> 请求查看「接口约定」<div class="subtle" style="font-size:var(--scr-text-xs)">昨天 17:20 · 权限请求</div></div>' +
      '<button class="btn btn--sm btn--primary" data-action="grant">授予查看权</button></div>' +
      '<div class="p mt-4"><textarea class="comment-input" placeholder="快速回复，输入 @ 提及成员" aria-label="快速回复"></textarea>' +
      '<button class="btn btn--sm btn--primary mt-2" data-action="quick-reply">回复</button></div></div>');
  };

  P[35] = function () {
    var rows = DATA.drafts.map(function (d) {
      return [a(17, d.title) + (d.conflict ? ' ' + badge('冲突副本', 'danger') : ''), d.space, d.time,
        actions([{ label: '继续编辑', cls: 'btn--sm', href: u(17) }, { label: '放弃', cls: 'btn--sm btn--danger-text', action: 'discard-draft' }])];
    });
    return wrap(pageHeader({ title: '我的草稿', sub: '跨空间聚合草稿。conflict 标识由服务端判定。' }) + table(['草稿', '空间', '最近保存', '操作'], rows));
  };

  /* --------------------------------------------------------------- 36–47 */
  P[36] = function () {
    var rows = DATA.members.map(function (m) {
      var role = '<select class="select" style="min-height:28px" aria-label="角色"><option' + (m.role === 'Admin' ? ' selected' : '') + '>Admin</option><option' + (m.role !== 'Admin' ? ' selected' : '') + '>Member</option></select>';
      return [avatar(m.name, m.initial) + ' ' + esc(m.name), m.email, role, badge(m.status, m.status === '正常' ? 'published' : 'neutral'),
        actions([{ label: '移除', cls: 'btn--sm btn--danger-text', action: 'remove-member' }])];
    });
    return wrap(pageHeader({ title: '成员管理', sub: '共 46 名成员（来自服务端 totalCount）。组织至少保留一名管理员。',
      actions: actions([{ label: '邀请成员', cls: 'btn--primary', action: 'invite-member' }]) }) +
      '<div class="banner banner--danger" data-demo="last-admin" hidden>组织至少保留一名管理员</div>' +
      table(['成员', '邮箱', '角色', '状态', '操作'], rows) +
      section('待处理邀请', '<div class="card">' + linkRow('zhaolei@acme.example', '邀请中 · 7 天后过期', 5) + '</div>'));
  };

  P[37] = function () {
    var rows = DATA.groups.map(function (g) {
      return ['<strong>' + esc(g.name) + '</strong>', esc(g.desc), '<span class="num">' + g.members + '</span>',
        g.system ? badge('系统组·只读', 'outline') : actions([{ label: '管理成员', cls: 'btn--sm', href: u(38) }, { label: '删除', cls: 'btn--sm btn--danger-text', action: 'delete-group' }])];
    });
    return wrap(pageHeader({ title: '组管理', sub: '系统组只读，不能修改成员。',
      actions: actions([{ label: '新建组', cls: 'btn--primary', action: 'create-group' }]) }) +
      table(['组名', '说明', '成员数', '操作'], rows, { numeric: [2] }));
  };

  P[38] = function () {
    return wrap(pageHeader({ title: '设计评审组', compact: true,
      actions: actions([{ label: '删除组', cls: 'btn--danger-text', action: 'delete-group' }]) }) +
      '<div class="grid grid--2">' +
      section('组成员', '<div class="card">' + DATA.members.slice(1, 4).map(function (m) {
        return '<div class="grant-row">' + avatar(m.name, m.initial) + '<span class="grow">' + m.name + '</span>' +
          '<button class="btn btn--sm btn--danger-text" data-action="remove-group-member">移除</button></div>';
      }).join('') + '<button class="btn btn--sm mt-4" data-action="add-group-member">＋ 添加成员</button></div>') +
      section('被引用位置', '<div class="card"><div>「发布流程规范」· 页面权限</div><div class="mt-2">「产品规范」· 空间权限</div>' +
        '<div class="banner banner--warning mt-4">删除前需要解绑所有引用位置。</div></div>') +
      '</div>');
  };


  P[40] = function () {
    var rows = DATA.audit.map(function (r) {
      return ['<span class="mono">' + r.time + '</span>', r.actor, r.action, r.target, '<span class="mono">' + r.ip + '</span>'];
    });
    return wrap(pageHeader({ title: '审计日志', sub: '只读。本次筛选共 3 条（来自服务端 totalCount）。',
      actions: actions([{ label: '导出 CSV', action: 'export-csv' }]) }) +
      '<div class="banner banner--info">定稿口径：CSV 导出走 POST /orgs/{orgKey}/audit-logs/export，返回 202 + taskId。</div>' +
      '<div class="row mb-4"><input class="input" style="max-width:220px" placeholder="时间范围" aria-label="时间范围">' +
      '<input class="input" style="max-width:180px" placeholder="操作人" aria-label="操作人">' +
      '<select class="select" style="max-width:180px" aria-label="动作"><option>全部动作</option><option>发布页面</option><option>更新权限</option></select></div>' +
      table(['时间', '操作人', '动作', '对象', '来源 IP'], rows));
  };

  P[41] = function () {
    return wrap(pageHeader({ title: '组织设置', compact: true }) +
      '<div class="segmented" style="max-width:400px"><button class="is-active">基本信息</button><button>权限基线</button><button>保留期</button></div>' +
      '<div class="card mt-4" style="max-width:720px">' +
      field('组织名称', '<input class="input" value="Acme 研发中心" disabled aria-label="组织名称">', '<span data-demo="org-write-todo">定稿口径：组织资料写入走 PATCH /orgs/{orgKey}（02 v2.1 已定义）</span>') +
      field('组织标识', '<input class="input mono" value="acme" disabled aria-label="组织标识">') +
      field('默认保留期', '<input class="input" value="30" disabled aria-label="默认保留期">', '天，从接口读取') +
      '<div class="banner banner--info">保留期一律读接口，前端不内置天数。</div>' +
      '<div class="popover__sep"></div><div class="row row--between"><div><strong>解散组织</strong><div class="subtle">解散后需要冷静期，数据进入组织回收站。</div></div>' +
      actions([{ label: '申请解散', cls: 'btn--danger-text', action: 'dissolve-org' }]) + '</div></div>');
  };

  P[42] = function () {
    var rows = [
      ['旧版空间 A', '设计档案', '林雨', '12-01', '28', actions([{ label: '恢复', cls: 'btn--sm', action: 'restore' }, { label: '永久删除', cls: 'btn--sm btn--danger-text', action: 'purge' }])],
      ['旧版空间 B', 'old-space', '王敏', '11-20', '17', actions([{ label: '恢复', cls: 'btn--sm', action: 'restore-key-conflict' }, { label: '永久删除', cls: 'btn--sm btn--danger-text', action: 'purge' }])]
    ];
    return wrap(pageHeader({ title: '组织回收站', sub: '共 2 个已删除空间（来自服务端 totalCount）。' }) +
      '<div class="banner banner--warning">恢复空间时若原 spaceKey 已被占用，返回 422 SPACE_KEY_REQUIRED_ON_RESTORE，弹输入框要求新 key。</div>' +
      table(['空间名称', '原 spaceKey', '删除人', '删除时间', '剩余天数', '操作'], rows, { numeric: [4] }));
  };

  /* --------------------------------------------------------------- 43–51 */
  var settingsTabs = [
    { n: 43, label: '资料' }, { n: 44, label: '通知偏好' },
    { n: 45, label: '偏好' }, { n: 46, label: '数据与账号' }
  ];
  function settingsNav(active) {
    return settingsTabs.map(function (t) {
      return '<a class="nav-link ' + (t.n === active ? 'is-active' : '') + '" href="' + u(t.n) + '">' + t.label + '</a>';
    }).join('');
  }

  function settingsWrap(body, active) {
    return '<div class="grid" style="grid-template-columns:220px 1fr;gap:var(--scr-space-6)">' +
      '<nav class="card" style="align-self:start" aria-label="个人设置导航">' + settingsNav(active) + '</nav>' +
      '<div class="card" style="max-width:720px">' + body + '</div></div>';
  }

  P[43] = function () {
    return wrap(pageHeader({ title: '个人设置', compact: true }) + settingsWrap(
      '<h2 class="section-title mt-0">资料</h2><div class="row mb-6"><span class="avatar" style="width:var(--scr-size-avatar-lg);height:var(--scr-size-avatar-lg);font-size:var(--scr-text-base)">林</span>' +
      actions([{ label: '更换头像', cls: 'btn--sm', action: 'upload-avatar' }]) + '</div>' +
      field('显示名', '<input class="input" value="林雨" aria-label="显示名">') +
      field('邮箱', '<input class="input" value="linyu@acme.example" disabled aria-label="邮箱">') +
      actions([{ label: '保存更改', cls: 'btn--primary', action: 'save' }, { label: '修改密码', action: 'change-password' }]), 43));
  };

  P[44] = function () {
    var events = ['被提及', '评论了我的页面', '页面分享给我', '权限变更', '待我处理的请求'];
    var rows = events.map(function (e) {
      return '<div class="grant-row"><span class="grow">' + e + '</span><label class="checkbox"><input type="checkbox" checked> 站内</label><label class="checkbox"><input type="checkbox" checked> 邮件</label></div>';
    }).join('');
    return wrap(pageHeader({ title: '个人设置', compact: true }) + settingsWrap(
      '<h2 class="section-title mt-0">通知偏好</h2>' + rows +
      field('汇总模式', '<select class="select" aria-label="汇总模式"><option>实时</option><option>每日汇总</option><option>每周汇总</option></select>') +
      actions([{ label: '保存更改', cls: 'btn--primary', action: 'save' }]), 44));
  };

  P[45] = function () {
    return wrap(pageHeader({ title: '个人设置', compact: true }) + settingsWrap(
      '<h2 class="section-title mt-0">偏好</h2>' +
      field('默认组织', '<select class="select" id="default-org-select" aria-label="默认组织">' +
        DATA.orgs.map(function (o) {
          return '<option value="' + esc(o.orgKey) + '"' + (o.orgKey === DATA.me.defaultOrgKey ? ' selected' : '') + '>' +
            esc(o.name) + '（默认空间：' + esc(o.defaultSpaceName || '—') + '）</option>';
        }).join('') + '</select>', '登录后进入该组织的默认空间；不会改变当前所在的组织。') +
      '<div class="field"><label>主题</label><label class="checkbox"><input type="radio" name="theme" value="system"> 跟随系统</label>' +
      '<label class="checkbox"><input type="radio" name="theme" value="light" checked> 亮色</label>' +
      '<label class="checkbox"><input type="radio" name="theme" value="dark"> 暗色</label><span class="hint">个人偏好，持久化到 localStorage 键 scr.theme，不跟随组织设置。</span></div>' +
      field('语言', '<input class="input" value="中文（简体）" disabled aria-label="语言">', '当前仅支持中文') +
      '<div class="popover__sep"></div>' + actions([{ label: '保存偏好', cls: 'btn--primary', action: 'save-default-org' }, { label: '清除最近访问', action: 'clear-recents' }]), 45));
  };

  P[46] = function () {
    return wrap(pageHeader({ title: '个人设置', compact: true }) + settingsWrap(
      '<h2 class="section-title mt-0">数据与账号</h2>' +
      '<div class="row row--between"><div><strong>导出个人数据</strong><div class="subtle">导出你创建与编辑的内容。</div></div>' + actions([{ label: '申请导出', action: 'export-data' }]) + '</div>' +
      '<div class="popover__sep"></div>' +
      '<div class="row row--between"><div><strong>注销账号</strong><div class="subtle">提交后有 7 天冷静期，期间可撤销。</div></div>' + actions([{ label: '申请注销', cls: 'btn--danger-text', action: 'close-account' }]) + '</div>' +
      '<div class="popover__sep"></div><div><strong>条款确认记录</strong><div class="subtle mt-2">服务条款 v2 · 2026-03-12 已确认</div></div>', 46));
  };

  P[47] = function () {
    return wrap(pageHeader({ title: '导入', sub: '支持 docx / md / html。202 返回 taskId，异步处理并生成失败清单。' }) +
      '<div class="dropzone">选择文件（docx / md / html）</div>' +
      section('导入任务', '<div class="card"><div class="row row--between"><strong>需求文档.docx</strong>' + badge('处理中', 'review') + '</div>' +
        '<div class="progress-track mt-2"><div class="progress-fill" style="width:64%"></div></div>' +
        '<div class="progress-note mt-2">任务 <span class="mono">019b6c4e…c65</span> · 已解析 64 / 100 块</div>' +
        '<div class="banner banner--warning mt-4">失败清单：第 12 块含不支持的块类型，已按纯文本导入。</div></div>'));
  };

  /* ----------------------------------------------------------- 52–57 平台控制台 */
  function orgStatusBadge(status) {
    var map = {
      Active: ['正常', 'published'],
      Suspended: ['已暂停', 'danger'],
      ReadOnly: ['只读', 'review'],
      Provisioning: ['初始化中', 'neutral']
    };
    var b = map[status] || ['未知', 'neutral'];
    return badge(b[0], b[1]);
  }
  function sysStat(label, value, meta) {
    return '<div class="card sys-stat"><div class="sys-stat__label">' + label + '</div>' +
      '<div class="sys-stat__value">' + value + '</div><div class="sys-stat__meta">' + meta + '</div></div>';
  }
  function orgActions(o) {
    if (o.status === 'Provisioning') return '<button class="btn btn--sm" disabled title="组织尚未初始化">进入</button>';
    var enter = '<a class="btn btn--sm" href="#/o/' + esc(o.orgKey) + '/home">进入</a>';
    var tail = o.status === 'Suspended'
      ? '<button type="button" class="btn btn--sm" data-action="sys-restore" data-org="' + esc(o.orgKey) + '">恢复</button>'
      : o.status === 'Active'
        ? '<button type="button" class="btn btn--sm btn--danger-text" data-action="sys-suspend" data-org="' + esc(o.orgKey) + '">暂停</button>'
        : '<span class="subtle" style="font-size:var(--scr-text-xs)">只读，写操作已禁用</span>';
    return '<div class="row">' + enter + tail + '</div>';
  }

  P[52] = function () {
    var o = DATA.sysOverview;
    var pending = DATA.sysOrgs.filter(function (x) { return x.status !== 'Active'; });
    var pendingRows = pending.map(function (x) {
      return [a(54, esc(x.name), '', { orgKey: x.orgKey }) + '<div class="mono subtle" style="font-size:var(--scr-text-xs)">' + esc(x.orgKey) + '</div>',
        orgStatusBadge(x.status), '<span class="num">' + x.members + '</span>', '<span class="num">' + x.pages + '</span>',
        actions([{ label: '查看详情', cls: 'btn--sm', href: u(54, { orgKey: x.orgKey }) }])];
    });
    var recent = DATA.sysAudit.slice(0, 5).map(function (r) {
      return ['<span class="mono">' + r.time + '</span>', esc(r.actor), '<span class="mono">' + r.action + '</span>', esc(r.org), esc(r.target)];
    });
    return wrap(pageHeader({ title: '平台概览', sub: '数据截至 ' + o.asOf + '（平台指标按 T+1 聚合，页面计数为估算值）',
      actions: actions([{ label: '组织管理', href: u(53) }, { label: '全平台审计', cls: 'btn--primary', href: u(56) }]) }) +
      '<div class="grid grid--4">' +
        sysStat('组织总数', o.orgs, 'Active ' + o.activeOrgs + ' · 待处置 ' + (o.orgs - o.activeOrgs)) +
        sysStat('平台用户', o.users.toLocaleString(), '含未验证与已停用账号') +
        sysStat('页面总数', o.pages.toLocaleString(), '跨全部组织估算') +
        sysStat('近 24h 平台动作', o.actions24h, '进入组织 / 处置 / 名单变更') +
      '</div>' +
      '<div class="banner banner--info mt-4">系统管理员可进入任一组织并拥有全部内容权限；进入组织、打开页面正文与所有写操作都会写入平台审计。</div>' +
      section('待处置组织', table(['组织', '状态', '成员', '页面', '操作'], pendingRows, { numeric: [2, 3] }), a(53, '全部组织')) +
      section('最近平台动作', table(['时间', '操作人', '动作', '目标组织', '对象'], recent)), 'wide');
  };

  P[53] = function () {
    var rows = DATA.sysOrgs.map(function (o) {
      return [a(54, esc(o.name), '', { orgKey: o.orgKey }) + '<div class="mono subtle" style="font-size:var(--scr-text-xs)">' + esc(o.orgKey) + '</div>',
        orgStatusBadge(o.status), '<span class="num">' + o.members + '</span>', '<span class="num">' + o.pages + '</span>',
        '<span class="mono">' + o.created + '</span>', orgActions(o)];
    });
    return wrap(pageHeader({ title: '组织管理', sub: '共 ' + DATA.sysOrgs.length + ' 个组织（来自服务端 totalCount）。暂停与恢复都会写平台审计。',
      actions: actions([{ label: '全平台审计', href: u(56) }]) }) +
      '<div class="row mb-4"><input class="input" style="max-width:280px" placeholder="搜索组织名或 orgKey" aria-label="搜索组织">' +
      '<select class="select" style="max-width:180px" aria-label="状态筛选"><option>全部状态</option><option>正常</option><option>已暂停</option><option>只读</option><option>初始化中</option></select>' +
      '<span class="grow"></span><span class="subtle" style="font-size:var(--scr-text-xs)">游标分页 · 每页 20</span></div>' +
      table(['组织', '状态', '成员', '页面', '创建时间', '操作'], rows, { numeric: [2, 3] }) +
      '<div class="row mt-4" style="justify-content:center"><button class="btn btn--sm" data-action="sys-load-more">加载更多</button></div>', 'wide');
  };

  P[54] = function (ctx) {
    var key = (ctx.params && ctx.params.orgKey) || D.orgKey;
    var o = DATA.sysOrgs.filter(function (x) { return x.orgKey === key; })[0];
    if (!o) return P[49]();
    var audit = DATA.sysAudit.filter(function (r) { return r.org === o.name; });
    var auditRows = (audit.length ? audit : DATA.sysAudit.slice(0, 3)).map(function (r) {
      return ['<span class="mono">' + r.time + '</span>', esc(r.actor), '<span class="mono">' + r.action + '</span>', esc(r.target), '<span class="mono">' + r.ip + '</span>'];
    });
    var status = o.status;
    var statusHint = status === 'Suspended'
      ? '<div class="banner banner--danger">组织已暂停：内容仍可读取，所有写操作返回 <span class="mono">ORG_UNAVAILABLE</span>。恢复后写能力立即回到组织成员。</div>'
      : status === 'ReadOnly'
        ? '<div class="banner banner--warning">组织处于只读状态：成员可读可导出，写操作被拒绝。系统管理员同样受该限制，需先恢复为正常。</div>'
        : status === 'Provisioning'
          ? '<div class="banner banner--info">组织正在初始化，尚无可访问内容。</div>'
          : '<div class="banner banner--info">组织状态正常。系统管理员进入组织后拥有全部内容动作，且全部留痕。</div>';
    var isPlatformDefault = DATA.platformDefaultOrgKey === o.orgKey;
    var canSetDefault = !isPlatformDefault && (status === 'Active' || status === 'ReadOnly');
    return wrap(pageHeader({ title: o.name, compact: true, sub: 'orgKey <span class="mono">' + esc(o.orgKey) + '</span> · ' + orgStatusBadge(status) +
        (isPlatformDefault ? ' · ' + badge('平台默认组织', 'accent') : ''),
      actions: actions([{ label: '进入组织', cls: 'btn--primary', href: '#/o/' + esc(o.orgKey) + '/home' },
        { label: isPlatformDefault ? '平台默认组织' : '设为平台默认组织', action: 'sys-set-default', disabled: !canSetDefault },
        { label: '返回组织列表', href: u(53) }]) }) +
      statusHint +
      '<div class="card mt-4"><div class="sys-meta-grid">' +
        '<div><span>组织名</span><strong>' + esc(o.name) + '</strong></div>' +
        '<div><span>orgKey</span><strong class="mono">' + esc(o.orgKey) + '</strong></div>' +
        '<div><span>状态</span><strong>' + orgStatusBadge(status) + '</strong></div>' +
        '<div><span>平台默认组织</span><strong>' + (isPlatformDefault ? '是（新注册用户落入此组织）' : '否') + '</strong></div>' +
        '<div><span>创建时间</span><strong>' + o.created + '</strong></div>' +
        '<div><span>创建者</span><strong>' + esc(o.owner) + '</strong></div>' +
        '<div><span>成员数</span><strong>' + o.members + '</strong></div>' +
        '<div><span>空间数</span><strong>' + o.spaces + '</strong></div>' +
        '<div><span>页面数</span><strong>' + o.pages + '</strong></div>' +
      '</div></div>' +
      section('最近平台审计', table(['时间', '操作人', '动作', '对象', 'IP'], auditRows), a(56, '全平台审计')) +
      section('危险区', '<div class="card sys-danger">' +
        (status === 'Suspended'
          ? '<div class="row row--between"><div><strong>恢复组织</strong><div class="subtle">恢复为正常状态后，组织成员重新获得写权限。</div></div>' +
            '<button class="btn btn--primary" data-action="sys-restore" data-org="' + esc(o.orgKey) + '">恢复组织</button></div>'
          : '<div class="row row--between"><div><strong>暂停组织</strong><div class="subtle">暂停后全员不可写，需填写原因并二次确认；该动作写入平台审计。</div></div>' +
            '<button class="btn btn--danger-text" data-action="sys-suspend" data-org="' + esc(o.orgKey) + '">暂停组织</button></div>') +
        '</div>'), 'wide');
  };

  P[55] = function () {
    var rows = DATA.sysUsers.map(function (u) {
      var st = u.status === 'Active' ? badge('正常', 'published')
        : u.status === 'Disabled' ? badge('已停用', 'danger') : badge('待验证', 'neutral');
      var ops = u.status === 'Disabled'
        ? '<button class="btn btn--sm" data-action="sys-enable-user" data-user="' + esc(u.email) + '">启用</button>'
        : '<button class="btn btn--sm btn--danger-text" data-action="sys-disable-user" data-user="' + esc(u.email) + '">停用</button>' +
          '<button class="btn btn--sm" data-action="sys-revoke-sessions" data-user="' + esc(u.email) + '">强制下线</button>';
      return [avatar(u.name) + ' ' + esc(u.name) + (u.sysadmin ? ' ' + badge('系统管理员', 'accent') : ''), '<span class="mono">' + esc(u.email) + '</span>',
        st, '<span class="num">' + u.orgs + '</span>', u.lastLogin, '<div class="row">' + ops + '</div>'];
    });
    return wrap(pageHeader({ title: '全平台用户', sub: '跨组织账号检索。停用与强制下线会影响该账号在所有组织的会话。' }) +
      '<div class="row mb-4"><input class="input" style="max-width:300px" placeholder="搜索显示名或邮箱" aria-label="搜索用户">' +
      '<select class="select" style="max-width:180px" aria-label="状态筛选"><option>全部状态</option><option>正常</option><option>已停用</option><option>待验证</option></select></div>' +
      table(['用户', '邮箱', '状态', '所属组织', '最近登录', '操作'], rows, { numeric: [3] }) +
      '<div class="banner banner--warning mt-4">停用会立即撤销该账号全部 refresh 会话；重新启用不恢复旧会话。</div>', 'wide');
  };

  P[56] = function () {
    var rows = DATA.sysAudit.map(function (r) {
      return ['<span class="mono">' + r.time + '</span>', esc(r.actor), '<span class="mono">' + r.action + '</span>', esc(r.org), esc(r.target), '<span class="mono">' + r.ip + '</span>'];
    });
    return wrap(pageHeader({ title: '全平台审计', sub: '只读。平台级与跨组织动作，本次筛选共 ' + DATA.sysAudit.length + ' 条（服务端 totalCount）。',
      actions: actions([{ label: '导出 CSV', action: 'sys-export-audit' }]) }) +
      '<div class="banner banner--info">平台审计与组织审计分离：组织管理员只能看到本组织内的业务审计，看不到这里的跨组织访问记录。</div>' +
      '<div class="row mb-4"><input class="input" style="max-width:220px" placeholder="组织 orgKey" aria-label="组织">' +
      '<input class="input" style="max-width:180px" placeholder="操作人" aria-label="操作人">' +
      '<select class="select" style="max-width:200px" aria-label="动作"><option>全部动作</option><option>sysadmin.orgAccess</option><option>sysadmin.permissionBypass</option><option>org.suspend</option><option>user.disable</option></select></div>' +
      table(['时间', '操作人', '动作', '目标组织', '对象', '来源 IP'], rows) +
      '<div class="row mt-4" style="justify-content:center"><button class="btn btn--sm" data-action="sys-load-more">加载更多</button></div>', 'wide');
  };

  P[57] = function () {
    var rows = DATA.sysAdmins.map(function (a) {
      var isSelf = a.email === DATA.me.email;
      return [avatar(a.name) + ' ' + esc(a.name) + (isSelf ? ' ' + badge('你', 'outline') : ''), '<span class="mono">' + esc(a.email) + '</span>',
        esc(a.grantedBy), a.grantedAt, badge('生效中', 'published'),
        '<button class="btn btn--sm btn--danger-text" data-action="sys-revoke-admin" data-user="' + esc(a.email) + '"' +
        (isSelf ? ' disabled title="不能撤销自己的系统管理员身份"' : '') + '>撤销</button>'];
    });
    return wrap(pageHeader({ title: '系统管理员', sub: '平台至少保留一名系统管理员；名单变更写入平台审计。',
      actions: actions([{ label: '授予系统管理员', cls: 'btn--primary', action: 'sys-grant-admin' }]) }) +
      table(['用户', '邮箱', '授予人', '授予时间', '状态', '操作'], rows) +
      '<div class="banner banner--warning mt-4">撤销自己会返回 409 <span class="mono">SYSADMIN_SELF_REVOKE</span>；撤销最后一人会返回 409 <span class="mono">LAST_SYSADMIN_REMOVAL</span>。按钮预判只是体验优化，后端必须独立校验。</div>', 'wide');
  };

  /* --------------------------------------------------------------- 48–51 */
  function landing(art, title, desc, actionsHtml) {
    return '<div class="form-narrow"><div class="form-card" style="text-align:center">' +
      '<div class="empty-state__art" aria-hidden="true">' + art + '</div>' +
      '<h1 class="mt-4">' + title + '</h1><p class="form-card__sub">' + desc + '</p>' +
      '<div class="row" style="justify-content:center;flex-wrap:wrap">' + actionsHtml + '</div></div></div>';
  }

  P[48] = function () {
    return landing('⊘', '无权访问', '你没有查看此内容的权限。此页面不显示对象标题。',
      actions([{ label: '切换组织', cls: 'btn--primary', href: u(9) }, { label: '返回组织主页', href: u(11) }]));
  };

  P[49] = function () {
    return landing('?', '内容不存在', '内容不存在、已删除，或链接指向其他组织。',
      actions([{ label: '返回组织主页', cls: 'btn--primary', href: u(11) }, { label: '搜索', href: u(27) }]));
  };

  P[50] = function () {
    return landing('↩', '页面不存在', '未匹配到任何路由。真实实现中此规则只做重定向，不渲染独立组件。',
      actions([{ label: '前往组织列表', cls: 'btn--primary', href: u(9) }, { label: '前往登录', href: u(1) }]));
  };

  P[51] = function () {
    return '<div class="form-narrow"><div class="form-card">' +
      '<h1>组织正在初始化</h1><p class="form-card__sub">组织正在初始化，请稍候，完成后会自动进入。</p>' +
      '<ol class="timeline"><li><strong>组织记录已创建</strong><div class="progress-note">完成</div></li>' +
      '<li><strong>正在创建独立数据库</strong><div class="progress-note">轮询 GET /orgs/{orgKey}/status · 每 3 秒一次</div></li>' +
      '<li><strong>准备空间与页面端点</strong><div class="progress-note">等待中</div></li>' +
      '<li><strong>进入组织初始化引导</strong><div class="progress-note">Active 后自动跳转</div></li></ol>' +
      '<div class="banner banner--info">连续 60 次未 Active 后轮询降频至 30 秒。Provisioning 态下不渲染编辑器或列表骨架。</div>' +
      actions([{ label: '刷新状态', cls: 'btn--primary', action: 'refresh-status' }, { label: '返回组织列表', href: u(9) }]) +
      '</div></div>';
  };

  H.loading = loading;
  H.errorState = errorState;
  H.demoBar = demoBar;
  H.wrap = wrap;

  global.SCR.PAGES = P;
  global.SCR.H = H;
})(window);
