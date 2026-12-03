/* =============================================================================
 * 原型运行时：hash 路由 / 布局壳 / 交互 / 原型检查器
 * 交互口径对应 03 v2 §2.4 守卫链、§3 布局、§5 组件、§6 状态与可访问性。
 * 注意：本文件只驱动静态原型，不实现任何后端逻辑或真实鉴权。
 * ============================================================================= */
(function (global) {
  'use strict';

  var SCR = global.SCR, D = SCR.DEMO, DATA = SCR.DATA, ROUTES = SCR.ROUTES, H = SCR.H;
  var app = document.getElementById('app');
  // 初始上下文 = 用户默认组织与默认空间，保证首屏与登录落点一致。
  if (DATA.me && DATA.me.defaultOrgKey) {
    var initOrg = DATA.orgs.filter(function (o) { return o.orgKey === DATA.me.defaultOrgKey; })[0];
    if (initOrg) {
      D.orgKey = initOrg.orgKey; D.orgName = initOrg.name;
      D.spaceKey = initOrg.defaultSpaceKey || D.spaceKey;
      D.spaceName = initOrg.defaultSpaceName || D.spaceName;
    }
  }
  // 侧栏折叠状态只来自用户上次点击按钮的显式选择，路由切换不参与决定。
  function readSidebarCollapsed() {
    try { return localStorage.getItem('scr.ui.sidebar.collapsed') === 'true'; } catch (e) { return false; }
  }
  var state = {
    current: null,
    sidebarCollapsed: readSidebarCollapsed(),
    treeMode: 'tree',
    searchTimer: null,
    saveState: 'clean',
    toastCount: 0,
    focusReturn: null,
    inspectorTab: 'routes',
    isSystemAdmin: readSysAdmin(),
    pendingSys: null
  };

  // 演示开关：真实实现由 GET /me 的 isSystemAdmin 决定，前端隐藏不是安全边界。
  function readSysAdmin() {
    try { return localStorage.getItem('scr.ui.sysadmin') === 'true'; } catch (e) { return false; }
  }

  function icon(name) { return H.icon(name); }
  var SPACE_ROUTES = [15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26];

  /* ---------------------------------------------------------------- 主题 */
  function applyTheme() {
    // 原型默认亮色（设计 token 的主基线）；用户可在「个人设置·偏好」显式选择跟随系统/暗色
    var t = localStorage.getItem('scr.theme') || 'light';
    var dark = t === 'dark' || (t === 'system' && global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }
  applyTheme();

  /* ------------------------------------------------------------ 通用工具 */
  function toast(message, kind) {
    var host = document.getElementById('toast-host');
    if (!host) return;
    if (state.toastCount >= 3) { host.removeChild(host.firstChild); state.toastCount--; }
    var el = document.createElement('div');
    el.className = 'toast' + (kind ? ' toast--' + kind : '');
    el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
    el.textContent = message;
    if (kind !== 'error') {
      setTimeout(function () { if (el.parentNode) { el.parentNode.removeChild(el); state.toastCount--; } }, 3000);
    }
    var close = document.createElement('button');
    close.className = 'icon-btn'; close.setAttribute('aria-label', '关闭提示');
    close.innerHTML = icon('close');
    close.addEventListener('click', function () { if (el.parentNode) { el.parentNode.removeChild(el); state.toastCount--; } });
    el.appendChild(close);
    host.appendChild(el); state.toastCount++;
  }

  function closePopovers() {
    document.querySelectorAll('.popover').forEach(function (p) { p.remove(); });
  }

  function showPopover(anchor, html, cls) {
    closePopovers();
    var pop = document.createElement('div');
    pop.className = 'popover ' + (cls || '');
    pop.innerHTML = html;
    pop.setAttribute('role', 'menu');
    document.body.appendChild(pop);
    var r = anchor.getBoundingClientRect();
    var width = pop.offsetWidth, height = pop.offsetHeight;
    var left = Math.min(r.left, global.innerWidth - width - 8);
    var top = r.bottom + 6;
    if (top + height > global.innerHeight - 8) top = Math.max(8, r.top - height - 6);
    pop.style.left = Math.max(8, left) + 'px';
    pop.style.top = top + 'px';
    return pop;
  }

  function closeFlyout() {
    var fly = document.querySelector('.tree-flyout');
    if (fly) fly.remove();
  }

  function findTreeNode(nodes, id) {
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].id === id) return nodes[i];
      var found = findTreeNode(nodes[i].children || [], id);
      if (found) return found;
    }
    return null;
  }

  // 折叠侧栏的目录弹窗：从一级目录图标右侧展开，承载二级及以下层级。
  function showTreeFlyout(anchor, node) {
    closePopovers();
    closeFlyout();
    var kids = node.children || [];
    var list = kids.length
      ? '<div class="tree" role="tree"><ul>' + kids.map(function (c) { return treeNode(c, 1, true); }).join('') + '</ul></div>'
      : '<div class="muted">此目录暂无子页面</div>';
    var fly = document.createElement('div');
    fly.className = 'tree-flyout';
    fly.setAttribute('role', 'dialog');
    fly.setAttribute('aria-label', node.title + ' 的子目录');
    fly.innerHTML = '<div class="tree-flyout__head"><strong>' + H.esc(node.title) + '</strong>' +
      '<a class="btn btn--sm" href="' + H.u(16, { pageId: node.id }) + '">打开本页</a></div>' +
      '<div class="tree-flyout__hint">二级及以下目录 · 可继续展开</div>' + list;
    document.body.appendChild(fly);
    var r = anchor.getBoundingClientRect();
    fly.style.left = Math.min(r.right + 6, global.innerWidth - fly.offsetWidth - 8) + 'px';
    fly.style.top = Math.min(Math.max(8, r.top), Math.max(8, global.innerHeight - fly.offsetHeight - 8)) + 'px';
    return fly;
  }

  function openModal(html, opt) {
    opt = opt || {};
    state.focusReturn = document.activeElement;
    var back = document.createElement('div');
    back.className = opt.drawer ? 'drawer-backdrop' : 'modal-backdrop';
    back.innerHTML = opt.drawer ? '' : '<div class="modal ' + (opt.wide ? 'modal--wide' : '') + '" role="dialog" aria-modal="true">' + html + '</div>';
    if (opt.drawer) {
      var dr = document.createElement('div');
      dr.className = 'drawer'; dr.setAttribute('role', 'dialog'); dr.setAttribute('aria-modal', 'true');
      dr.innerHTML = html; back.appendChild(dr);
    }
    document.body.appendChild(back);
    var focusable = back.querySelector('[data-autofocus]') || back.querySelector('button, input, select, textarea, a');
    if (focusable) focusable.focus();
    back.addEventListener('click', function (e) {
      if (e.target === back) closeModal();
    });
    return back;
  }
  function closeModal() {
    var back = document.querySelector('.modal-backdrop, .drawer-backdrop');
    if (back) back.remove();
    if (state.focusReturn && state.focusReturn.focus) state.focusReturn.focus();
    state.focusReturn = null;
  }

  /* ------------------------------------------------------------ 顶栏 / 侧栏 */
  function topbar(route) {
    var inSys = route.kind === 'sys';
    var orgs = DATA.orgs.map(function (o) {
      return '<button class="popover__item" role="menuitem" data-action="switch-org" data-org="' + H.esc(o.orgKey) + '">' +
        '<span class="grow"><span>' + H.esc(o.name) + '</span><br><span class="sub mono">' + H.esc(o.orgKey) + '</span></span>' +
        (o.orgKey === D.orgKey ? '<span aria-label="当前组织">✓</span>' : '') +
        (o.isDefault ? H.badge('默认', 'outline') : '') + '</button>';
    }).join('');
    var orgPop = '<div class="popover__title">我的组织</div>' + orgs +
      '<div class="popover__sep"></div>' +
      '<a class="popover__item" role="menuitem" href="' + H.u(10) + '">创建新组织</a>' +
      '<a class="popover__item" role="menuitem" href="' + H.u(9) + '">查看全部组织</a>' +
      (state.isSystemAdmin ? '<div class="popover__sep"></div><a class="popover__item" role="menuitem" href="#/sys">平台控制台</a>' : '');
    return '<header class="topbar" id="topbar" aria-label="顶栏">' +
      '<a class="topbar__logo" href="' + (inSys ? '#/sys' : H.u(11)) + '" aria-label="' + (inSys ? '返回平台概览' : '返回组织主页') + '">' +
      '<span class="topbar__mark" aria-hidden="true">S</span>Scrinalis</a>' +
      '<button class="icon-btn" id="sidebar-toggle" data-action="toggle-sidebar" aria-label="切换侧栏" aria-expanded="' + (!state.sidebarCollapsed) + '">' + icon('menu') + '</button>' +
      (inSys
        ? '<span class="btn topbar__org is-static" aria-label="当前处于平台控制台">平台控制台</span>'
        : '<button class="btn topbar__org" id="org-switcher" data-action="org-menu" aria-label="切换组织" style="max-width:220px;overflow:hidden;text-overflow:ellipsis">' +
          '<span class="grow" style="overflow:hidden;text-overflow:ellipsis">' + H.esc(D.orgName) + '</span>▾</button>') +
      (inSys ? '' :
        '<div class="topbar__search-wrap">' +
        '<span class="topbar__search-icon" aria-hidden="true">' + icon('search') + '</span>' +
        '<input class="topbar__search" id="global-search" type="search" placeholder="搜索页面、空间与内容" aria-label="全局搜索" autocomplete="off">' +
        '<span class="topbar__kbd" aria-hidden="true">/</span></div>') +
      '<div class="topbar__spacer" aria-hidden="true"></div>' +
      '<button class="icon-btn" data-action="notifications" aria-label="打开通知中心">' + icon('bell') + '<span class="badge-dot">3</span></button>' +
      '<button class="topbar__avatar" id="user-menu" data-action="user-menu" aria-label="账号菜单">林</button>' +
      '<div data-popover-data="org" hidden>' + orgPop + '</div>' +
      '<div data-popover-data="user" hidden>' +
      (state.isSystemAdmin ? '<a class="popover__item" role="menuitem" href="#/sys">平台控制台</a>' +
        '<div class="popover__sep"></div>' : '') +
      '<a class="popover__item" role="menuitem" href="' + H.u(43) + '">个人设置</a>' +
      '<a class="popover__item" role="menuitem" href="' + H.u(44) + '">通知偏好</a>' +
      '<button class="popover__item" role="menuitem" data-action="logout">退出登录</button></div>' +
      '</header>';
  }

  function treeNode(node, depth, forceOpen) {
    var hasKids = node.children && node.children.length;
    var expanded = forceOpen || isExpanded(node.id);
    var childrenHtml = hasKids ? '<ul class="tree__children"' + (expanded ? '' : ' hidden') + '>' +
      node.children.map(function (c) { return treeNode(c, depth + 1, forceOpen); }).join('') + '</ul>' : '';
    return '<li role="none"><div class="tree__row" role="treeitem" tabindex="0" aria-level="' + (depth + 1) + '"' +
      (hasKids ? ' aria-expanded="' + expanded + '"' : '') +
      (node.id === D.pageId ? ' aria-current="page" class="tree__row is-selected"' : '') +
      ' data-node-id="' + node.id + '" draggable="true">' +
      (hasKids ? '<button class="tree__toggle ' + (expanded ? 'is-open' : '') + '" data-action="tree-toggle" aria-label="' + (expanded ? '折叠子页面' : '展开子页面') + '">' + icon('chevron') + '</button>' : '<span class="tree__leaf"></span>') +
      '<span class="tree__icon">' + icon(node.icon === 'tree' ? 'tree' : 'doc') + '</span>' +
      '<a class="tree__title" href="' + H.u(16, { pageId: node.id }) + '" title="' + H.esc(node.title) + '">' + H.esc(node.title) + '</a>' +
      (node.badge ? '<span class="tree__badge">' + node.badge + '</span>' : '') +
      '<button class="icon-btn tree__more" data-action="tree-menu" aria-label="页面操作菜单">⋯</button>' +
      '</div>' + childrenHtml + '</li>';
  }

  function treeKey() { return 'scr.tree.expanded.' + D.orgKey + '.' + D.spaceKey; }
  function treeData() { return D.spaceKey === 'everyone' ? DATA.everyoneTree : DATA.tree; }
  function expandedSet() {
    try { return new Set(JSON.parse(localStorage.getItem(treeKey()) || '[]')); } catch (e) { return new Set(); }
  }
  function isExpanded(id) {
    if (!localStorage.getItem(treeKey())) {
      return true; // 默认展开至第 3 层（演示数据仅 3 层）
    }
    return expandedSet().has(id);
  }
  function toggleExpanded(id) {
    var s = expandedSet();
    if (s.has(id)) s.delete(id); else s.add(id);
    localStorage.setItem(treeKey(), JSON.stringify(Array.from(s)));
  }

  function treeHasPage(node, id) {
    if (node.id === id) return true;
    return (node.children || []).some(function (c) { return treeHasPage(c, id); });
  }

  // 折叠态：侧栏只留一级目录图标；二级及以下由点击后的浮层承载。
  function collapsedTreeBody() {
    return '<div class="tree tree--collapsed" role="tree" aria-label="页面树（仅一级目录）"><ul>' +
      treeData().map(function (n) {
        var hasKids = !!(n.children && n.children.length);
        var cls = 'tree-icon-btn' + (treeHasPage(n, D.pageId) ? ' is-active' : '');
        var label = (hasKids ? '展开子目录：' : '打开：') + n.title;
        var inner = icon(n.icon === 'tree' ? 'tree' : 'doc') +
          (hasKids ? '<span class="tree-icon-btn__dot" aria-hidden="true"></span>' : '');
        return '<li role="none">' + (hasKids
          ? '<button type="button" class="' + cls + '" data-action="collapsed-tree-flyout" data-node-id="' + H.esc(n.id) +
            '" title="' + H.esc(n.title) + '" aria-label="' + H.esc(label) + '">' + inner + '</button>'
          : '<a class="' + cls + '" href="' + H.u(16, { pageId: n.id }) + '" title="' + H.esc(n.title) +
            '" aria-label="' + H.esc(label) + '">' + inner + '</a>') + '</li>';
      }).join('') + '</ul></div>';
  }

  function sysSidenav(route) {
    var items = [
      { n: 52, label: '平台概览', ico: 'tree' },
      { n: 53, label: '组织管理', ico: 'doc' },
      { n: 55, label: '全平台用户', ico: 'user' },
      { n: 56, label: '全平台审计', ico: 'shield' },
      { n: 57, label: '系统管理员', ico: 'shield' }
    ];
    return '<aside class="scr-sidenav scr-sidenav--sys" id="sidenav" aria-label="平台控制台导航">' +
      '<div class="sysnav__head sidenav__full"><strong>平台控制台</strong>' +
      '<div class="subtle" style="font-size:var(--scr-text-xs)">系统管理员 · ' + DATA.sysOrgs.length + ' 个组织</div></div>' +
      '<nav class="nav-group">' + items.map(function (i) {
        var active = route.n === i.n || (i.n === 53 && route.n === 54);
        return '<a class="nav-link ' + (active ? 'is-active' : '') + '" href="' + H.u(i.n) + '" aria-label="' + i.label + '"' +
          (active ? ' aria-current="page"' : '') + '>' + icon(i.ico) + '<span class="sidenav__full">' + i.label + '</span></a>';
      }).join('') + '</nav>' +
      '<div class="sidenav__footer sidenav__full"><div class="sysnav__note">进入任一组织后拥有全部内容权限，所有操作写入平台审计。</div></div>' +
      '</aside>';
  }

  function sidenav(route) {
    if (route.kind === 'sys') return sysSidenav(route);
    var spaceRoutes = SPACE_ROUTES;
    if (spaceRoutes.indexOf(route.n) < 0) {
      var items = [
        { n: 13, label: '空间目录', ico: 'tree' }, { n: 27, label: '搜索', ico: 'search' },
        { n: 28, label: '模板库', ico: 'doc' }, { n: 31, label: '收藏', ico: 'star' },
        { n: 32, label: '最近访问', ico: 'clock' }, { n: 33, label: '通知中心', ico: 'bell' },
        { n: 35, label: '我的草稿', ico: 'doc' }, { n: 9, label: '组织与切换', ico: 'user' },
        { n: 36, label: '成员管理', ico: 'shield' },
        { n: 43, label: '个人设置', ico: 'user' }
      ];
      return '<aside class="scr-sidenav" id="sidenav" aria-label="组织级导航">' +
        '<nav class="nav-group"><div class="nav-group__title sidenav__full">组织导航</div>' +
        items.map(function (i) {
          return '<a class="nav-link" href="' + H.u(i.n) + '" aria-label="' + i.label + '">' + icon(i.ico) + '<span class="sidenav__full">' + i.label + '</span></a>';
        }).join('') + '</nav></aside>';
    }
    var seg = ['tree', 'recent', 'favorites'].map(function (m) {
      return '<button data-action="tree-mode" data-mode="' + m + '" class="' + (state.treeMode === m ? 'is-active' : '') + '">' +
        ({ tree: '页面树', recent: '最近编辑', favorites: '收藏' })[m] + '</button>';
    }).join('');
    var treeBody = state.treeMode === 'tree'
      ? (state.sidebarCollapsed
        ? collapsedTreeBody()
        : '<div class="tree" role="tree" aria-label="页面树"><ul>' + treeData().map(function (n) { return treeNode(n, 0); }).join('') + '</ul></div>')
      : '<div class="tree"><div class="card">' + DATA.recents.slice(0, 5).map(function (r) {
          return '<div style="padding:var(--scr-space-2) 0;border-bottom:var(--scr-border-hairline)">' + H.a(16, H.esc(r.title)) + '</div>';
        }).join('') + '</div></div>';
    return '<aside class="scr-sidenav" id="sidenav" aria-label="空间侧栏">' +
      '<div class="space-head sidenav__full"><div class="space-head__row"><strong class="space-head__name">' + H.esc(D.spaceName) + '</strong>' +
      '<button class="icon-btn" data-action="star-space" aria-label="收藏此空间">' + icon('star') + '</button></div>' +
      '<div class="space-head__key">' + D.spaceKey + '</div>' +
      '<div class="segmented">' + seg + '</div></div>' +
      '<div class="tree-filter sidenav__full"><input type="search" placeholder="筛选当前空间页面标题" aria-label="筛选页面标题"></div>' +
      treeBody +
      '<div class="sidenav__footer"><button class="btn btn--primary btn--block" data-action="create-page" aria-label="新建页面">' + icon('plus') + '<span class="sidenav__full">新建页面</span></button></div>' +
      '</aside>';
  }

  function breadcrumb(route) {
    var parts = [];
    if (route.kind === 'sys') {
      if (route.n === 52) {
        parts.push('<span class="breadcrumb__current" aria-current="page">平台概览</span>');
      } else if (route.n === 54) {
        parts.push('<a href="#/sys">平台控制台</a>');
        parts.push('<a href="' + H.u(53) + '">组织管理</a>');
        parts.push('<span class="breadcrumb__current" aria-current="page">' + H.esc((state.current && state.current.params.orgKey) || '组织详情') + '</span>');
      } else {
        parts.push('<a href="#/sys">平台控制台</a>');
        parts.push('<span class="breadcrumb__current" aria-current="page">' + H.esc(route.name) + '</span>');
      }
    } else if (route.n >= 15 && route.n <= 26) {
      parts.push('<a href="' + H.u(15) + '">' + H.esc(D.spaceName) + '</a>');
      if (route.n >= 16 && route.n <= 21) parts.push('<a href="' + H.u(16) + '">需求文档</a>');
      parts.push('<span class="breadcrumb__current" aria-current="page">' + H.esc(route.name) + '</span>');
    } else if (route.n >= 43 && route.n <= 46) {
      parts.push('<a href="' + H.u(11) + '">' + H.esc(D.orgName) + '</a><span class="breadcrumb__sep">/</span>个人设置');
      parts.push('<span class="breadcrumb__current" aria-current="page">' + H.esc(route.name.replace('个人设置·', '')) + '</span>');
    } else {
      parts.push('<a href="' + H.u(11) + '">' + H.esc(D.orgName) + '</a>');
      parts.push('<span class="breadcrumb__current" aria-current="page">' + H.esc(route.name) + '</span>');
    }
    var mobile = '<button class="btn btn--sm" data-action="back" aria-label="返回上一级">← 返回上一级</button><strong>' + H.esc(route.name) + '</strong>';
    return '<nav class="breadcrumb" id="breadcrumb" aria-label="面包屑">' +
      '<span class="crumb-desktop">' + parts.join('<span class="breadcrumb__sep">/</span>') + '</span>' +
      '<span class="crumb-mobile" hidden>' + mobile + '</span></nav>';
  }

  /* ---------------------------------------------------------------- 路由 */
  function sysBanner() {
    return '<div class="sys-banner" role="status">' +
      '<span class="sys-banner__badge">' + icon('shield') + '系统管理员视图</span>' +
      '<span class="sys-banner__text">你正以平台管理员身份访问 <strong>' + H.esc(D.orgName) + '</strong>，本次访问与所有操作都会写入平台审计。</span>' +
      '<a class="btn btn--sm" href="#/sys">退出到平台控制台</a></div>';
  }

  function sysDenied() {
    return '<div class="form-narrow"><div class="form-card" style="text-align:center">' +
      '<div class="empty-state__art" aria-hidden="true">⊘</div>' +
      '<h1 class="mt-4">无权访问</h1>' +
      '<p class="form-card__sub">平台控制台只对系统管理员开放。非系统管理员访问 <span class="mono">/sys/*</span> 一律 403 <span class="mono">SYSADMIN_REQUIRED</span>，不渲染任何平台数据。</p>' +
      '<div class="row" style="justify-content:center;flex-wrap:wrap">' +
      '<a class="btn btn--primary" href="' + H.u(11) + '">返回组织主页</a>' +
      '<button class="btn" data-action="toggle-sysadmin">以系统管理员身份演示</button></div>' +
      '<div class="banner banner--info mt-6" style="text-align:left">前端守卫只是体验优化；真实边界是后端每个 /sys/* 端点的 403 校验。</div>' +
      '</div></div>';
  }

  function isStandalone(route) {
    return route.kind === 'auth' || route.n === 8 || route.n === 50;
  }

  function render() {
    var raw = location.hash.replace(/^#/, '') || '/o/' + DATA.defaultHome.orgKey + '/spaces/' + DATA.defaultHome.spaceKey;
    var qIndex = raw.indexOf('?');
    var pathname = qIndex >= 0 ? raw.slice(0, qIndex) : raw;
    var query = {};
    if (qIndex >= 0) raw.slice(qIndex + 1).split('&').forEach(function (kv) {
      var p = kv.split('='); query[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
    });
    // 演示身份开关：?sys=1 / ?sys=0，仅用于原型演示系统管理员视图。
    if (query.sys === '1') { state.isSystemAdmin = true; localStorage.setItem('scr.ui.sysadmin', 'true'); }
    if (query.sys === '0') { state.isSystemAdmin = false; localStorage.setItem('scr.ui.sysadmin', 'false'); }
    var found = SCR.findRoute(pathname);
    var route = found.route, params = found.params;
    if (params.orgKey) {
      D.orgKey = params.orgKey;
      var ctxOrg = DATA.orgs.filter(function (o) { return o.orgKey === params.orgKey; })[0] ||
        DATA.sysOrgs.filter(function (o) { return o.orgKey === params.orgKey; })[0];
      if (ctxOrg) D.orgName = ctxOrg.name;
    }
    if (params.spaceKey) {
      D.spaceKey = params.spaceKey;
      var ctxSpace = params.spaceKey === 'everyone' ? DATA.everyoneSpace : DATA.spaces.filter(function (x) { return x.spaceKey === params.spaceKey; })[0];
      if (ctxSpace && ctxSpace.name) D.spaceName = ctxSpace.name;
    }
    state.current = { route: route, params: params, query: query, path: pathname };

    closePopovers();
    closeFlyout();
    var modal = document.querySelector('.modal-backdrop, .drawer-backdrop');
    if (modal) modal.remove();
    state.saveState = 'clean';

    var renderer = SCR.PAGES[route.n] || SCR.PAGES[50];
    var body = renderer({ route: route, params: params, query: query });
    document.title = route.name + ' · Scrinalis';

    if (route.kind === 'sys' && !state.isSystemAdmin) {
      app.innerHTML = sysDenied();
      updateInspector();
      return;
    }

    if (isStandalone(route)) {
      app.innerHTML = body;
    } else {
      // 侧栏不随路由（包括进入编辑器）自动收起：只有折叠按钮能改变 is-collapsed。
      app.innerHTML = '<div class="scr-shell ' + (state.sidebarCollapsed ? 'is-collapsed' : '') + (route.kind === 'sys' ? ' is-sys' : '') + '">' +
        topbar(route) + sidenav(route) +
        '<main class="content" id="content" tabindex="-1">' + breadcrumb(route) +
        '<div class="body-scroll">' + (state.isSystemAdmin && route.kind !== 'sys' ? sysBanner() : '') + body + '</div></main></div>';
      var crumb = document.querySelector('.crumb-desktop');
      if (crumb && global.innerWidth < 768) {
        crumb.hidden = true;
        document.querySelector('.crumb-mobile').hidden = false;
      }
    }
    // #4 默认组织入口：解析成功后自动跳默认空间；用户已离开则取消。
    if (route.n === 4) {
      setTimeout(function () {
        if (state.current && state.current.route.n === 4) {
          var h = DATA.defaultHome;
          location.hash = '#/o/' + h.orgKey + '/spaces/' + h.spaceKey;
        }
      }, 1600);
    }
    updateInspector();
  }

  /* -------------------------------------------------------------- 保存状态 */
  function setSaveStatus(kind) {
    state.saveState = kind;
    var el = document.querySelector('[data-demo="save-status"]');
    if (!el) return;
    var map = {
      clean: ['', ''],
      dirty: ['未保存', ''],
      saving: ['<span class="save-status__spinner" aria-hidden="true"></span> 保存中…', 'is-saving'],
      saved: ['✓ 已保存 14:32', 'is-saved'],
      failed: ['未保存，重试 1/3 <button class="btn btn--sm" data-action="demo-saving">立即重试</button>', 'is-failed'],
      conflict: ['有冲突待处理 <button class="btn btn--sm" data-action="open-conflict">处理冲突</button>', 'is-conflict']
    };
    var v = map[kind] || map.clean;
    el.className = 'save-status ' + v[1];
    el.innerHTML = '<span aria-hidden="true">' + v[0] + '</span><span class="sr-only">' + v[0].replace(/<[^>]+>/g, '') + '</span>';
    if (kind === 'saved') setTimeout(function () {
      if (el.isConnected && state.saveState === 'saved') el.style.color = 'var(--scr-text-3)';
    }, 8000);
  }

  /* -------------------------------------------------- 新建页面（含权限设置） */
  function createPageModal(isChild) {
    var parentNote = isChild
      ? '<p class="subtle">父页面：产品需求总览。按 03 v2 §5.4.2，本页权限只能比父页面更严，不能放宽。</p>'
      : '<p class="subtle">权限在创建时一并设置；只能收窄空间 / 父页面基线，不能放宽。</p>';
    function grantRow(label, id, checked, source) {
      return '<div class="grant-row"><label class="checkbox"><input type="checkbox" id="' + id + '"' + (checked ? ' checked' : '') + '> ' + label + '</label>' +
        '<span class="grow"></span>' + H.badge(source, 'source') + '</div>';
    }
    var panel =
      '<div class="mt-6" data-permission-panel hidden>' +
      '<div class="banner banner--info">创建后立即应用这些限制；每条授权都标注来源。提交前做自锁预判。</div>' +
      '<div class="banner banner--danger" data-demo="create-self-lock" hidden>你将自己失去编辑权，请调整后再创建</div>' +
      '<h3 class="mt-6">查看限制</h3>' +
      grantRow('空间默认（所有成员可查看）', 'perm-view-all', true, '继承自空间') +
      grantRow('我（林雨）', 'perm-view-me', true, '本页设置') +
      '<div data-create-grants></div>' +
      '<button type="button" class="btn btn--sm mt-2" data-action="create-add-grant">＋ 添加可查看的用户或组</button>' +
      '<h3 class="mt-6">编辑限制</h3>' +
      grantRow('我（林雨）', 'perm-edit-me', true, '本页设置') +
      grantRow('产品组', 'perm-edit-group', false, '本页设置') +
      '<div class="banner banner--warning mt-6">关闭「所有成员可查看」后，本页仅对显式授权成员可见；页面级授权不会覆盖空间级无 View 的情况。</div>' +
      '</div>';
    return '<h2>新建页面</h2>' + parentNote +
      H.field('页面标题', '<input class="input" id="create-page-title" data-autofocus aria-label="页面标题">' +
        '<span class="error" data-create-title-error hidden>请输入页面标题</span>', '同级下标题唯一') +
      '<div class="field"><label>权限设置（创建时必选）</label>' +
      '<label class="checkbox"><input type="radio" name="page-permission-mode" value="inherit" checked> 继承空间 / 父页面默认权限</label>' +
      '<div class="hint">空间默认：所有成员可查看；编辑与评论按空间基线继承。</div>' +
      '<label class="checkbox mt-2"><input type="radio" name="page-permission-mode" value="custom"> 创建时设置本页权限（只能收窄）</label>' +
      '</div>' + panel +
      '<div class="modal__actions"><button type="button" class="btn" data-action="close-modal">取消</button>' +
      '<button type="button" class="btn btn--primary" data-action="created">创建并应用权限</button></div>';
  }

  /* ---------------------------------------------------------------- 事件 */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-action]');
    if (!t) {
      if (!e.target.closest('.popover') && !e.target.closest('.tree-flyout')) {
        closePopovers(); closeFlyout();
      }
      return;
    }
    var act = t.getAttribute('data-action');
    if (['collapsed-tree-flyout', 'tree-toggle', 'tree-menu', 'create-add-grant', 'create-remove-grant'].indexOf(act) < 0) closeFlyout();
    var popoverContent;

    switch (act) {
      case 'toggle-sysadmin':
        state.isSystemAdmin = !state.isSystemAdmin;
        localStorage.setItem('scr.ui.sysadmin', String(state.isSystemAdmin));
        render();
        toast(state.isSystemAdmin ? '已切换为系统管理员身份（演示）' : '已退出系统管理员身份', 'success');
        break;
      case 'set-default-org': {
        var dKey = t.getAttribute('data-org');
        DATA.me.defaultOrgKey = dKey;
        DATA.orgs.forEach(function (o) {
          o.isDefault = o.orgKey === dKey;
          if (o.isDefault) DATA.defaultHome = { orgKey: o.orgKey, spaceKey: o.defaultSpaceKey || '' };
        });
        render();
        toast('已设为默认组织，下次登录进入它的默认空间', 'success');
        break;
      }
      case 'save-default-org': {
        var sel = document.getElementById('default-org-select');
        if (!sel) break;
        DATA.me.defaultOrgKey = sel.value;
        DATA.orgs.forEach(function (o) {
          o.isDefault = o.orgKey === sel.value;
          if (o.isDefault) DATA.defaultHome = { orgKey: o.orgKey, spaceKey: o.defaultSpaceKey || '' };
        });
        render();
        toast('默认组织已保存；不会改变当前所在组织', 'success');
        break;
      }
      case 'space-set-default': {
        currentOrg().defaultSpaceKey = D.spaceKey;
        currentOrg().defaultSpaceName = D.spaceName;
        render();
        toast('已设为默认空间；原默认空间可直接删除', 'success');
        break;
      }
      case 'sys-set-default':
        state.pendingSys = { action: 'set-default', org: t.getAttribute('data-org') };
        openModal('<h2>设为平台默认组织</h2>' +
          '<div class="banner banner--warning">新注册用户将自动加入该组织并进入其默认空间。同一时刻只有一个平台默认组织。</div>' +
          H.field('原因（必填，写入平台审计）', '<textarea class="textarea" data-autofocus maxlength="200" aria-label="设为默认组织的原因"></textarea>', '不超过 200 字') +
          '<div class="modal__actions"><button class="btn" data-action="close-modal">取消</button>' +
          '<button class="btn btn--primary" data-action="sys-set-default-confirm">确认设为默认</button></div>');
        break;
      case 'sys-set-default-confirm': {
        var pOrg = state.pendingSys && state.pendingSys.org;
        DATA.platformDefaultOrgKey = pOrg;
        DATA.orgs.forEach(function (o) {
          o.isDefault = o.orgKey === pOrg;
          if (o.isDefault) { DATA.me.defaultOrgKey = pOrg; DATA.defaultHome = { orgKey: pOrg, spaceKey: o.defaultSpaceKey || '' }; }
        });
        closeModal(); render();
        toast('平台默认组织已切换；仅影响此后注册的新用户', 'success');
        break;
      }
      case 'sys-load-more':
        toast('已加载下一页（游标分页，仅认 hasMore）', 'success');
        break;
      case 'sys-export-audit':
        toast('导出任务已提交：202 + taskId', 'success');
        break;
      case 'sys-restore': {
        var rOrg = t.getAttribute('data-org');
        DATA.sysOrgs.forEach(function (o) { if (o.orgKey === rOrg) o.status = 'Active'; });
        render();
        toast('组织已恢复为正常状态，成员写权限已恢复', 'success');
        break;
      }
      case 'sys-suspend':
        state.pendingSys = { action: 'suspend', org: t.getAttribute('data-org') };
        openModal('<h2>暂停组织</h2>' +
          '<div class="banner banner--danger">暂停后该组织全部成员不可写，内容仍可读；系统管理员同样不能在暂停态写入。</div>' +
          H.field('原因（必填，写入平台审计）', '<textarea class="textarea" data-autofocus maxlength="200" aria-label="暂停原因"></textarea>', '不超过 200 字') +
          '<div class="modal__actions"><button class="btn" data-action="close-modal">取消</button>' +
          '<button class="btn btn--danger-text" data-action="sys-suspend-confirm">确认暂停</button></div>');
        break;
      case 'sys-suspend-confirm': {
        var sOrg = state.pendingSys && state.pendingSys.org;
        DATA.sysOrgs.forEach(function (o) { if (o.orgKey === sOrg) o.status = 'Suspended'; });
        closeModal(); render();
        toast('已暂停 ' + sOrg + '，写操作返回 ORG_UNAVAILABLE，已写入平台审计', 'success');
        break;
      }
      case 'sys-disable-user':
        state.pendingSys = { action: 'disable', user: t.getAttribute('data-user') };
        openModal('<h2>停用账号</h2>' +
          '<div class="banner banner--danger">停用后该账号无法登录，且全部 refresh 会话立即撤销。</div>' +
          H.field('原因（必填，写入平台审计）', '<textarea class="textarea" data-autofocus maxlength="200" aria-label="停用原因"></textarea>', '不超过 200 字') +
          '<div class="modal__actions"><button class="btn" data-action="close-modal">取消</button>' +
          '<button class="btn btn--danger-text" data-action="sys-disable-confirm">确认停用</button></div>');
        break;
      case 'sys-disable-confirm': {
        var dUser = state.pendingSys && state.pendingSys.user;
        DATA.sysUsers.forEach(function (u) { if (u.email === dUser) u.status = 'Disabled'; });
        closeModal(); render();
        toast('已停用 ' + dUser + '，会话已撤销', 'success');
        break;
      }
      case 'sys-enable-user': {
        var eUser = t.getAttribute('data-user');
        DATA.sysUsers.forEach(function (u) { if (u.email === eUser) u.status = 'Active'; });
        render(); toast('已启用 ' + eUser + '，旧会话不会恢复', 'success');
        break;
      }
      case 'sys-revoke-sessions':
        toast('已强制下线 ' + t.getAttribute('data-user'), 'success');
        break;
      case 'sys-grant-admin':
        openModal('<h2>授予系统管理员</h2>' +
          '<div class="banner banner--warning">系统管理员拥有全部组织的全部内容权限，且不受组织成员关系约束。授予会写入平台审计。</div>' +
          H.field('用户邮箱', '<input class="input" data-autofocus placeholder="name@example.com" aria-label="用户邮箱">') +
          H.field('原因', '<textarea class="textarea" maxlength="200" aria-label="授予原因"></textarea>', '不超过 200 字') +
          '<div class="modal__actions"><button class="btn" data-action="close-modal">取消</button>' +
          '<button class="btn btn--primary" data-action="sys-grant-confirm">授予</button></div>');
        break;
      case 'sys-grant-confirm': {
        var gEmail = (document.querySelector('.modal input[aria-label="用户邮箱"]').value || '').trim();
        if (!gEmail) { toast('请填写用户邮箱', 'error'); break; }
        var exists = DATA.sysAdmins.some(function (a) { return a.email === gEmail; });
        if (exists) { toast('该账号已是系统管理员', 'error'); break; }
        DATA.sysAdmins.push({ name: gEmail.split('@')[0], email: gEmail, grantedBy: '林雨', grantedAt: '2026-12-02 18:42', status: 'Active' });
        closeModal(); render(); toast('已授予系统管理员并写入平台审计', 'success');
        break;
      }
      case 'sys-revoke-admin':
        state.pendingSys = { action: 'revoke', user: t.getAttribute('data-user') };
        openModal('<h2>撤销系统管理员</h2>' +
          '<div class="banner banner--danger">撤销后该账号 5 分钟内全端失效；平台必须至少保留一名系统管理员。</div>' +
          H.field('原因（必填）', '<textarea class="textarea" data-autofocus maxlength="200" aria-label="撤销原因"></textarea>', '写入平台审计') +
          '<div class="modal__actions"><button class="btn" data-action="close-modal">取消</button>' +
          '<button class="btn btn--danger-text" data-action="sys-revoke-confirm">确认撤销</button></div>');
        break;
      case 'sys-revoke-confirm': {
        var rUser = state.pendingSys && state.pendingSys.user;
        if (rUser === DATA.me.email) { toast('不能撤销自己的系统管理员身份（409 SYSADMIN_SELF_REVOKE）', 'error'); break; }
        if (DATA.sysAdmins.filter(function (a) { return a.status === 'Active'; }).length <= 1) { toast('平台至少保留一名系统管理员（409 LAST_SYSADMIN_REMOVAL）', 'error'); break; }
        DATA.sysAdmins = DATA.sysAdmins.filter(function (a) { return a.email !== rUser; });
        closeModal(); render(); toast('已撤销 ' + rUser + ' 的系统管理员身份', 'success');
        break;
      }
      case 'toggle-sidebar':
        state.sidebarCollapsed = !state.sidebarCollapsed;
        document.querySelector('.scr-shell').classList.toggle('is-collapsed', state.sidebarCollapsed);
        t.setAttribute('aria-expanded', String(!state.sidebarCollapsed));
        localStorage.setItem('scr.ui.sidebar.collapsed', String(state.sidebarCollapsed));
        // 折叠后立即切换为「一级目录 + 子级弹窗」结构；展开时恢复完整树。
        if (state.current && SPACE_ROUTES.indexOf(state.current.route.n) >= 0) {
          var aside = document.getElementById('sidenav');
          if (aside) aside.outerHTML = sidenav(state.current.route);
        }
        break;
      case 'org-menu':
        popoverContent = document.querySelector('[data-popover-data="org"]');
        showPopover(t, popoverContent.innerHTML, 'popover--org');
        break;
      case 'user-menu':
        popoverContent = document.querySelector('[data-popover-data="user"]');
        showPopover(t, popoverContent.innerHTML, 'popover--user');
        break;
      case 'switch-org':
        location.hash = H.u(11, { orgKey: t.getAttribute('data-org') });
        toast('已切换组织，页面级缓存已清空', 'success');
        break;
      case 'logout':
        location.hash = H.u(1); toast('已退出登录', 'success');
        break;
      case 'notifications': location.hash = H.u(33); break;
      case 'toggle-comments':
        document.querySelector('[data-demo="editor-comments"]').classList.toggle('is-open');
        break;
      case 'open-comment-drawer':
        openModal('<h2>行内评论</h2><p><span class="mention">@王敏</span>：这里需要补充排期。</p><div class="modal__actions"><button class="btn btn--primary" data-action="close-modal">完成</button></div>', { drawer: true });
        break;
      case 'more-menu':
        showPopover(t,
          '<a class="popover__item" role="menuitem" href="' + H.u(17) + '">重命名</a>' +
          '<button class="popover__item" role="menuitem" data-action="move-page">移动到其他空间</button>' +
          '<button class="popover__item" role="menuitem" data-action="copy-page">复制页面</button>' +
          '<button class="popover__item" role="menuitem" data-action="move-children">移动子页面</button>' +
          '<a class="popover__item" role="menuitem" href="' + H.u(21) + '">页面权限</a>' +
          '<a class="popover__item" role="menuitem" href="' + H.u(18) + '">版本历史</a>' +
          '<a class="popover__item" role="menuitem" href="' + H.u(20) + '">附件</a>' +
          '<button class="popover__item" role="menuitem" data-action="export">导出</button>' +
          '<button class="popover__item" role="menuitem" data-action="archive-page">归档（S）</button>' +
          '<div class="popover__sep"></div>' +
          '<button class="popover__item" role="menuitem" data-action="delete-page" style="color:var(--scr-danger)">删除</button>', 'popover--tree');
        break;
      case 'delete-page':
        openModal('<h2>删除页面</h2>' +
          '<div class="banner banner--danger">将同时删除 3 个子页面</div>' +
          '<details><summary>查看受影响清单（共 3 条）</summary><ul class="subtle"><li>发布流程规范</li><li>发布检查清单</li><li>需求评审记录</li></ul></details>' +
          '<p>删除后 30 天内可从回收站恢复。</p>' +
          '<div class="modal__actions"><button class="btn" data-autofocus data-action="close-modal">取消</button>' +
          '<button class="btn btn--danger-text" data-action="confirm-delete">移入回收站</button></div>');
        break;
      case 'confirm-delete':
        closeModal(); location.hash = H.u(15); toast('已移入回收站，30 天后自动清除', 'success');
        break;
      case 'collapsed-tree-flyout': {
        var flyNode = findTreeNode(treeData(), t.getAttribute('data-node-id'));
        if (flyNode) showTreeFlyout(t, flyNode);
        break;
      }
      case 'tree-toggle': {
        var row = t.closest('.tree__row');
        var id = row.getAttribute('data-node-id');
        var children = row.parentNode.querySelector('.tree__children');
        if (children) {
          children.hidden = !children.hidden;
          t.classList.toggle('is-open', !children.hidden);
          row.setAttribute('aria-expanded', String(!children.hidden));
          toggleExpanded(id);
        }
        break;
      }
      case 'tree-menu':
        showPopover(t,
          '<button class="popover__item" data-action="create-child">新建子页</button>' +
          '<button class="popover__item" data-action="rename-page">重命名（F2）</button>' +
          '<button class="popover__item" data-action="move-page">移动到…</button>' +
          '<button class="popover__item" data-action="copy-page">复制页面</button>' +
          '<a class="popover__item" href="' + H.u(18) + '">查看历史</a>' +
          '<button class="popover__item" data-action="delete-page" style="color:var(--scr-danger)">删除</button>' +
          '<div class="popover__sep"></div>' +
          '<button class="popover__item" data-action="tree-move-up">上移（键盘替代）</button>' +
          '<button class="popover__item" data-action="tree-move-down">下移（键盘替代）</button>', 'popover--tree');
        break;
      case 'tree-mode':
        state.treeMode = t.getAttribute('data-mode');
        render();
        break;
      case 'create-page': case 'create-child':
        openModal(createPageModal(act === 'create-child'), { wide: true });
        break;
      case 'create-add-grant': {
        var grantHost = document.querySelector('[data-create-grants]');
        if (grantHost) {
          var grantEl = document.createElement('div');
          grantEl.className = 'grant-row';
          grantEl.innerHTML = '<select class="select" aria-label="授权对象"><option>王敏</option><option>赵磊</option><option>设计评审组</option></select>' +
            '<select class="select" aria-label="动作"><option>仅查看</option><option>可编辑</option></select>' +
            H.badge('本页设置', 'source') +
            '<button type="button" class="icon-btn" data-action="create-remove-grant" aria-label="移除授权">' + icon('close') + '</button>';
          grantHost.appendChild(grantEl);
        }
        break;
      }
      case 'create-remove-grant':
        if (t.closest('.grant-row')) t.closest('.grant-row').remove();
        break;
      case 'created': {
        var modal = document.querySelector('.modal');
        if (!modal) break;
        var titleInput = modal.querySelector('#create-page-title');
        var title = (titleInput.value || '').trim();
        var titleError = modal.querySelector('[data-create-title-error]');
        if (!title) { titleError.hidden = false; titleInput.focus(); break; }
        titleError.hidden = true;
        var mode = modal.querySelector('input[name="page-permission-mode"]:checked').value;
        var permNote = '继承空间默认权限';
        if (mode === 'custom') {
          var me = modal.querySelector('#perm-edit-me');
          var selfLock = modal.querySelector('[data-demo="create-self-lock"]');
          if (!me.checked) { selfLock.hidden = false; me.focus(); break; }
          selfLock.hidden = true;
          var viewAll = modal.querySelector('#perm-view-all').checked;
          permNote = (viewAll ? '所有成员可查看' : '仅显式授权成员可查看') +
            '、我可编辑' + (modal.querySelector('#perm-edit-group').checked ? '、产品组可编辑' : '');
        }
        closeModal();
        location.hash = H.u(17);
        toast('已创建草稿「' + title + '」：' + permNote, 'success');
        break;
      }
      case 'close-modal': closeModal(); break;
      case 'copy-link': case 'copy-comment-link':
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(location.href).catch(function () {});
        toast('链接已复制', 'success'); break;
      case 'export': case 'export-data': toast('导出任务已提交', 'success'); break;
      case 'star-page': case 'star-space': t.classList.toggle('is-active'); toast('收藏状态已更新', 'success'); break;
      case 'add-grant':
        openModal('<h2>添加用户或组</h2><p>只查询当前组织成员，已离组织者不出现在候选。</p>' +
          H.field('输入姓名或邮箱', '<input class="input" data-autofocus placeholder="输入 2 个字符起查" aria-label="输入姓名或邮箱">') +
          '<div class="card"><strong>成员</strong><div class="mt-2">林雨 · linyu@acme.example</div><div class="mt-2">王敏 · wangmin@acme.example</div>' +
          '<div class="mt-4"><strong>组</strong></div><div class="mt-2">设计评审组 · 8 名成员</div></div>' +
          '<div class="modal__actions"><button class="btn" data-action="close-modal">取消</button>' +
          '<button class="btn btn--primary" data-action="close-modal">添加</button></div>');
        break;
      case 'remove-grant': toast('已移除该授权，保存后生效', 'success'); break;
      case 'save-permissions': toast('权限已更新，对相关成员立即生效', 'success'); break;
      case 'invite-member':
        openModal('<h2>邀请成员</h2>' + H.field('邮箱', '<input class="input" data-autofocus placeholder="name@example.com" aria-label="邮箱">') +
          H.field('角色', '<select class="select" aria-label="角色"><option>Member</option><option>Admin</option></select>') +
          '<div class="modal__actions"><button class="btn" data-action="close-modal">取消</button>' +
          '<button class="btn btn--primary" data-action="close-modal">发送邀请</button></div>');
        break;
      case 'remove-member': toast('无法移除最后一名管理员', 'error'); break;
      case 'merge-label':
        openModal('<h2>合并标签</h2><p>将「发布流程」合并到：</p>' +
          H.field('目标标签', '<select class="select" data-autofocus aria-label="目标标签"><option>设计规范</option><option>接口约定</option></select>') +
          '<div class="modal__actions"><button class="btn" data-action="close-modal">取消</button>' +
          '<button class="btn btn--primary" data-action="close-modal">合并</button></div>');
        break;
      case 'restore-key-conflict':
        openModal('<h2>恢复空间</h2><div class="banner banner--warning">原标识 old-space 已被占用，请为新恢复的空间指定标识。</div>' +
          H.field('新的 spaceKey', '<input class="input mono" data-autofocus aria-label="新的 spaceKey">') +
          '<div class="modal__actions"><button class="btn" data-action="close-modal">取消</button>' +
          '<button class="btn btn--primary" data-action="close-modal">恢复</button></div>');
        break;
      case 'purge':
        openModal('<h2>永久删除</h2><p>此操作不可恢复。请输入标题确认。</p>' +
          H.field('标题', '<input class="input" data-autofocus aria-label="标题">') +
          '<div class="modal__actions"><button class="btn" data-action="close-modal">取消</button>' +
          '<button class="btn btn--danger-text" data-action="close-modal">永久删除</button></div>');
        break;
      case 'rollback':
        openModal('<h2>回滚到此版本</h2>' + H.field('回滚备注', '<textarea class="textarea" data-autofocus maxlength="200" aria-label="回滚备注"></textarea>', '不超过 200 字') +
          '<div class="modal__actions"><button class="btn" data-action="close-modal">取消</button>' +
          '<button class="btn btn--primary" data-action="close-modal">确认回滚</button></div>');
        break;
      case 'export-csv':
        toast('CSV 导出任务已提交（02 v2.1 已定义）', 'success');
        break;
      case 'demo-login-error':
        document.querySelector('[data-demo="login-error"]').hidden = false;
        document.querySelector('[data-demo="login-field-error"]').textContent = '邮箱或密码不正确';
        document.querySelector('[data-demo="login-field-error"]').hidden = false;
        break;
      case 'demo-login-rate':
        document.querySelector('[data-demo="login-rate"]').hidden = false;
        break;
      case 'demo-saving': setSaveStatus('saving'); setTimeout(function () { setSaveStatus('saved'); }, 1200); break;
      case 'demo-saved': setSaveStatus('saved'); break;
      case 'demo-failed': setSaveStatus('failed'); break;
      case 'demo-conflict': setSaveStatus('conflict'); showConflict(); break;
      case 'demo-head': document.querySelector('[data-demo="head-banner"]').hidden = false; break;
      case 'demo-context': document.querySelector('[data-demo="context-row"]').hidden = !document.querySelector('[data-demo="context-row"]').hidden; break;
      case 'demo-search-empty':
        document.querySelector('[data-demo="search-list"]').hidden = true;
        document.querySelector('[data-demo="search-empty"]').hidden = false;
        break;
      case 'demo-search-degraded': document.querySelector('[data-demo="search-degraded"]').hidden = false; break;
      case 'open-conflict': showConflict(); break;
      case 'view-diff': location.hash = H.u(19); break;
      case 'refresh-head': document.querySelector('[data-demo="head-banner"]').hidden = true; toast('已刷新到最新版本（仅提示，不覆盖正在编辑的内容）', 'success'); break;
      case 'slash-menu':
        showPopover(t,
          '<div class="popover__title">输入块名过滤</div>' +
          '<div class="slash-item"><span>段落</span><span>↑↓ 选择</span></div>' +
          '<div class="slash-item is-active"><span>提示框</span><span>Enter 确认</span></div>' +
          '<div class="slash-item"><span>表格</span><span>Esc 关闭</span></div>', 'popover--search');
        break;
      case 'publish':
        setSaveStatus('saving');
        setTimeout(function () { setSaveStatus('saved'); toast('页面已发布', 'success'); }, 900);
        break;
      case 'submit-comment': toast('评论已发表', 'success'); break;
      case 'read-all': case 'mark-read': case 'quick-reply': case 'grant':
        toast('操作已完成', 'success'); break;
      case 'clear-recents': toast('最近访问已清除', 'success'); break;
      case 'resend': document.querySelector('[data-demo="resend-note"]').hidden = false; toast('验证邮件已发送', 'success'); break;
      case 'refresh-status': toast('组织状态：Provisioning', 'error'); break;
      case 'accept-invite': location.hash = '#/o/design-review/home'; toast('已加入「设计评审组」；默认组织未改变，可在组织列表中设为默认', 'success'); break;
      case 'login': location.hash = H.u(4); break;
      case 'register': location.hash = H.u(3); break;
      case 'back': history.back(); break;
      case 'inspector-toggle': toggleInspector(); break;
      case 'inspector-close': document.getElementById('inspector').remove(); break;
      case 'inspector-tab': state.inspectorTab = t.getAttribute('data-tab'); updateInspector(); break;
      case 'export-routes': exportRoutes(); break;
      case 'theme-dark': localStorage.setItem('scr.theme', 'dark'); applyTheme(); toast('已切换为暗色主题', 'success'); break;
      case 'theme-light': localStorage.setItem('scr.theme', 'light'); applyTheme(); toast('已切换为亮色主题', 'success'); break;
      default:
        if (act.indexOf('demo-') === 0) toast('已触发演示：' + act);
        else toast('原型演示：' + (t.textContent || '').trim());
    }
  });

  /* -------------------------------------------------------------- 冲突流程 */
  function showConflict() {
    var banner = document.querySelector('[data-demo="conflict-banner"]');
    var block = document.querySelector('[data-demo="conflict-block"]');
    if (banner) banner.hidden = false;
    if (block) block.hidden = false;
    openModal('<h2>处理保存冲突</h2>' +
      '<p>王敏 在 14:12 保存了新版本。受影响块：2 个。逐块选择处理方式，不会自动合并。</p>' +
      '<div class="card"><div class="grant-row"><span class="grow">段落：范围</span>' +
      '<select class="select" style="max-width:160px" aria-label="段落范围处理方式"><option value="">未选择</option><option>用我的</option><option>用对方的</option><option>两者都保留</option></select></div>' +
      '<div class="grant-row"><span class="grow">提示框：发布前检查</span>' +
      '<select class="select" style="max-width:160px" aria-label="提示框处理方式"><option value="">未选择</option><option>用我的</option><option>用对方的</option><option>两者都保留</option></select></div></div>' +
      '<div class="modal__actions"><button class="btn" data-action="close-modal">稍后处理（存为冲突副本）</button>' +
      '<button class="btn btn--primary" data-autofocus data-action="close-modal">按选择保存</button></div>', { wide: true });
  }

  /* ------------------------------------------------------------ 键盘与输入 */
  document.addEventListener('input', function (e) {
    if (e.target.id === 'global-search') {
      var q = e.target.value.trim();
      clearTimeout(state.searchTimer);
      if (q.length < 2) { closePopovers(); return; }
      state.searchTimer = setTimeout(function () {
        var items = DATA.suggestions.filter(function (s) { return s.indexOf(q) >= 0; }).slice(0, 6).map(function (s) {
          return '<button class="popover__item" role="menuitem" data-action="go-search" data-q="' + H.esc(s) + '">' +
            H.esc(s) + '<span class="sub">产品规范</span></button>';
        }).join('');
        if (!items) items = '<div class="popover__item muted">本组织内没有匹配页面</div>';
        showPopover(e.target, '<div class="popover__title">标题补全建议</div>' + items +
          '<div class="popover__sep"></div><button class="popover__item" role="menuitem" data-action="go-search" data-q="' + H.esc(q) + '">在全部内容中搜索「' + H.esc(q) + '」</button>', 'popover--search');
      }, 200);
    }
    if (e.target.type === 'radio' && e.target.name === 'theme') {
      localStorage.setItem('scr.theme', e.target.value); applyTheme();
    }
    if (e.target.type === 'radio' && e.target.name === 'page-permission-mode') {
      var panel = document.querySelector('[data-permission-panel]');
      if (panel) panel.hidden = e.target.value !== 'custom';
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closePopovers(); closeFlyout(); closeModal(); return; }
    var inField = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (e.key === '/' && !inField) {
      var s = document.getElementById('global-search');
      if (s) { e.preventDefault(); s.focus(); }
    }
    if (e.altKey && ['1', '2', '3'].indexOf(e.key) >= 0) {
      e.preventDefault();
      var id = { '1': 'topbar', '2': 'sidenav', '3': 'content' }[e.key];
      var el = document.getElementById(id);
      if (el) el.focus();
    }
  });

  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-action="go-search"]');
    if (a) location.hash = H.u(27) + '?q=' + encodeURIComponent(a.getAttribute('data-q'));
  });

  /* ------------------------------------------------------------ 拖拽约束 */
  document.addEventListener('dragstart', function (e) {
    var row = e.target.closest('.tree__row');
    if (!row) return;
    e.dataTransfer.setData('text/plain', row.getAttribute('data-node-id'));
    row.setAttribute('data-dragging', '1');
  });
  document.addEventListener('dragover', function (e) {
    var row = e.target.closest('.tree__row');
    if (!row || !document.querySelector('[data-dragging]')) return;
    var dragged = document.querySelector('[data-dragging]');
    if (dragged.contains(row)) { // 不能拖到自己的后代下
      row.classList.add('is-drop-invalid'); row.classList.remove('is-drop-target');
      e.dataTransfer.dropEffect = 'none';
    } else {
      row.classList.remove('is-drop-invalid'); row.classList.add('is-drop-target');
      e.preventDefault();
    }
  });
  document.addEventListener('dragleave', function (e) {
    var row = e.target.closest('.tree__row');
    if (row) row.classList.remove('is-drop-target', 'is-drop-invalid');
  });
  document.addEventListener('drop', function (e) {
    var row = e.target.closest('.tree__row');
    if (!row) return;
    e.preventDefault();
    document.querySelectorAll('.tree__row').forEach(function (r) { r.classList.remove('is-drop-target', 'is-drop-invalid', '[data-dragging]'); r.removeAttribute('data-dragging'); });
    if (row.classList.contains('is-drop-invalid')) { toast('不能移动到自己的子页面下', 'error'); return; }
    toast('页面结构已更新（原型演示）', 'success');
  });

  /* -------------------------------------------------------- 原型检查器 */
  function toggleInspector() {
    var el = document.getElementById('inspector');
    if (el) { el.remove(); return; }
    var box = document.createElement('aside');
    box.id = 'inspector'; box.className = 'inspector'; box.setAttribute('aria-label', '原型检查器');
    box.innerHTML = '<div class="inspector__head"><strong>原型检查器</strong>' +
      '<button class="icon-btn" data-action="inspector-close" aria-label="关闭检查器">' + icon('close') + '</button></div>' +
      '<div class="inspector__tabs">' +
      '<button data-action="inspector-tab" data-tab="routes">56 条路由</button>' +
      '<button data-action="inspector-tab" data-tab="meta">当前页面</button>' +
      '<button data-action="inspector-tab" data-tab="tokens">设计 Token</button>' +
      '<button data-action="inspector-tab" data-tab="help">交接说明</button></div>' +
      '<div class="inspector__body" id="inspector-body"></div>';
    document.body.appendChild(box);
    updateInspector();
  }

  function updateInspector() {
    var box = document.getElementById('inspector');
    if (!box) return;
    document.querySelectorAll('.inspector__tabs button').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-tab') === state.inspectorTab);
    });
    var body = document.getElementById('inspector-body');
    var cur = state.current && state.current.route;
    if (state.inspectorTab === 'routes') {
      body.innerHTML = '<div class="route-list">' + ROUTES.map(function (r) {
        return '<a href="' + H.u(r.n) + '" class="' + (cur && cur.n === r.n ? 'is-current' : '') + '">' +
          '<span class="route-list__n">' + r.n + '</span><span>' + H.esc(r.name) + '</span>' +
          '<span class="route-list__lv">' + r.level + ' · ' + r.perm + '</span></a>';
      }).join('') + '</div>';
    } else if (state.inspectorTab === 'meta' && cur) {
      body.innerHTML = '<h4>' + cur.n + '. ' + H.esc(cur.name) + '</h4>' +
        '<div>路径：<code class="mono">' + H.esc(cur.path) + '</code></div>' +
        '<div>分级：' + cur.level + '　权限：' + H.esc(cur.perm) + '</div>' +
        '<div>事实源：03 v2 §2.3 第 ' + cur.n + ' 行</div>' +
        '<h4>API 依赖（必须按此实现）</h4>' +
        (cur.api.length ? '<pre>' + cur.api.map(H.esc).join('\n') + '</pre>' : '<div class="muted">无（纯前端落点页，不得发明接口）</div>') +
        '<h4>说明</h4><div>' + H.esc(cur.note) + '</div>' +
        '<div class="mt-4 muted">原三处 TODO(api) 已在 02 v2.2 / 03 v2.2 消解；未列出端点才用 NotImplementedContractError 占位。</div>' +
        '<div class="mt-4"><button class="btn btn--sm" data-action="toggle-sysadmin">' + (state.isSystemAdmin ? '关闭系统管理员身份' : '以系统管理员身份演示') + '</button></div>' +
        '<div class="mt-6"><button class="btn btn--sm" data-action="export-routes">导出全部路由 JSON</button></div>';
    } else if (state.inspectorTab === 'tokens') {
      function swatch(name) { return '<div class="row"><span class="token-swatch" style="background:var(' + name + ')"></span><code class="mono">' + name + '</code></div>'; }
      body.innerHTML = '<h4>品牌色 Brand</h4>' + ['--scr-brand-50', '--scr-brand-100', '--scr-brand-200', '--scr-brand-300', '--scr-brand-400', '--scr-brand-500', '--scr-brand-600', '--scr-brand-700', '--scr-brand-800', '--scr-brand-900'].map(swatch).join('') +
        '<h4>强调色 Accent</h4>' + ['--scr-accent-300', '--scr-accent-400', '--scr-accent-500', '--scr-accent-600', '--scr-accent-700'].map(swatch).join('') +
        '<h4>语义色</h4>' + ['--scr-success-600', '--scr-warning-600', '--scr-danger-600'].map(swatch).join('') +
        '<h4>中性色阶</h4>' + ['--scr-n-0', '--scr-n-50', '--scr-n-100', '--scr-n-200', '--scr-n-300', '--scr-n-400', '--scr-n-500', '--scr-n-600', '--scr-n-700', '--scr-n-800', '--scr-n-900'].map(swatch).join('') +
        '<h4>对比度</h4><div>4.4 节 24 组实测全部 ≥4.5:1；n-400 只用于图标与装饰。</div>' +
        '<div class="row mt-4"><button class="btn btn--sm" data-action="theme-light">亮色</button>' +
        '<button class="btn btn--sm" data-action="theme-dark">暗色</button></div>';
    } else {
      body.innerHTML = '<h4>这是一份可点击原型</h4>' +
        '<div>严格依据《Scrinalis-03-前端与UI设计规格-AI阅读版-v2》。</div>' +
        '<h4>给后端设计</h4><div>用「当前页面」标签查看每条路由的 API 依赖；原三处 TODO(api) 已在 v2.1 定稿定义，不得自造端点。</div>' +
        '<h4>给 AI 生成前端代码</h4><div>以 03 v2.1 文档为代码契约，以本原型为视觉参照；先看根目录《AI前端交接清单.md》。演示数据标记 __demo，不得复制进生成代码。</div>' +
        '<h4>键盘</h4><div><code>/</code> 聚焦搜索；<code>Alt+1/2/3</code> 跳顶栏/侧栏/内容；<code>Esc</code> 关闭浮层与对话框。</div>' +
        '<h4>范围</h4><div>56 条路由（55 个页面落点 + 1 条重定向规则）；#39 已随存储用量移除且编号不复用，#52–#57 为平台控制台。<1024px 编辑器只读规则以样式提示呈现。</div>';
    }
  }

  function exportRoutes() {
    var blob = new Blob([JSON.stringify(ROUTES, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = 'scrinalis-routes.json'; a.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('路由表已导出', 'success');
  }

  /* -------------------------------------------------------------- 启动 */
  global.addEventListener('hashchange', render);
  render();
  var toggle = document.createElement('button');
  toggle.className = 'btn btn--primary inspector-toggle';
  toggle.setAttribute('data-action', 'inspector-toggle');
  toggle.setAttribute('aria-label', '打开原型检查器');
  toggle.textContent = '原型检查器';
  document.body.appendChild(toggle);
  var host = document.createElement('div');
  host.id = 'toast-host'; host.className = 'toast-host';
  document.body.appendChild(host);
})(window);
