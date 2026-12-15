import { applyStatic, t } from './viewer/i18n.js';
import { supportsWebGL } from './viewer/scene.js';
import { createInspector } from './viewer/inspector.js';
import { createContext, fatal, showNotice } from './app/context.js';
import { mountTheme } from './app/theme.js';
import { mountTopbar } from './app/topbar.js';
import { mountNavigation } from './app/navigation.js';
import { mountColophon } from './app/colophon.js';
import { loadAll } from './app/load.js';
import { createItems, createStudio, releaseModels } from './app/badges.js';
import * as overview from './app/overview.js';
import * as wall from './app/wall.js';
import { renderThumbnails } from './app/thumbnails.js';
import * as poster from './app/poster.js';
import * as shelf from './app/shelf.js';
import * as exportPanel from './app/export-panel.js';
import { createLoop } from './app/loop.js';
import * as inspect from './app/inspect.js';
import { expose } from './app/automation.js';
import { createMedals } from './app/medals.js';
import { afterPaint, idle } from './viewer/frame.js';

function failed(e) {
  console.error(e);
  fatal(t('app.loadFailed', { msg: e.message }));
}

// 只挂一次全屏查看器和它的键盘、指针事件。切换后从当前展区取徽章、材质与导出文件名。
function mountStudio(shell, currentTool) {
  Object.assign(shell, createStudio(shell));
  const inspector = createInspector({ stage: shell.stage });
  const exporter = exportPanel.mount(shell, inspector, currentTool);
  const loop = createLoop(shell, inspector);
  const panel = inspect.mount(shell, { inspector, exportPanel: exporter, loop, currentTool });
  shell.on('inspecting', (open) => currentTool().emit('inspecting', open));
  return { stage: shell.stage, inspector, inspect: panel, exportPanel: exporter };
}

// 各展区单独保留选中的徽章、筛选、年份和已画好的缩略图。离开展区时挂起批处理，返回时从原处继续。
function mountCollection(ctx, data, { studio, shelfPanel, theme }) {
  let resume, inactive, entering, app;
  const overlay = ctx.$('#overlay');
  async function pause() {
    // 换光期间让出主线程，避免缩略图和月章的同步读回打断过渡。
    while (inactive || entering || theme.pending || !overlay.hidden) {
      await (inactive ?? entering ?? theme.pending ?? studio().inspect.whenClosed());
    }
  }
  createItems(ctx, data.valid, data.progress);
  ctx.on('open', (item, options) => {
    if (!inactive && item) studio().inspect.open(item, options);
  });
  ctx.on('shelf', shelfPanel.open);

  // 先让排版和热力图可见。首帧之后再准备环境贴图、编译着色器，缩略图从展台中央开始。
  const thumbsDone = afterPaint().then(async () => {
    await pause();
    connect();
    await renderThumbnails(ctx, { grid, profile, pause, mountCoin });
    app.ready = true;
  });
  thumbsDone.catch(failed);
  const medals = createMedals(ctx, { series: data.heatSeries, start: thumbsDone.then(() => idle()), pause });
  const { profile, heatmap, coinItem, mountCoin } = overview.mount(ctx, { ...data, medals, pause });
  const { grid, setFilter } = wall.mount(ctx);
  const posterPanel = poster.mount(ctx, { thumbsDone, heatmap, pause, ...data });
  function connect() {
    // 自动化接口与展区一起切换。旧任务完成时只改自己的 ready。
    app ??= expose(ctx, { ...studio(), poster: posterPanel, shelf: shelfPanel, wall: { setFilter }, heatmap, coinItem });
    window.__badgeApp = app;
  }
  return {
    connect,
    leave() {
      posterPanel.close();
      heatmap.hideTip();
      profile.pauseCoin();
      inactive = new Promise((resolve) => { resume = resolve; });
      idle().then(() => {
        if (inactive) releaseModels([...ctx.items, coinItem]);
      });
    },
    enter(transition) {
      // 已有的图可立刻交互；等展台归位再排队生成其他图。期间切走仍由下一次进入放行。
      inactive = null;
      entering = transition;
      transition.then(() => { if (entering === transition) entering = null; });
      resume();
      profile.resumeCoin();
    },
    openHash() {
      const item = [...ctx.items, coinItem].find((it) => it && '#' + it.config.id === location.hash);
      if (item) ctx.emit('open', item);
    },
  };
}

function transitionIn(wall) {
  if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
  const nodes = wall.querySelectorAll('[data-recent], .showcase-caption, .profile-plate');
  return Promise.allSettled(Array.from(nodes, (node) => node.animate(
    [{ opacity: .25, translate: '0 5px' }, { opacity: 1, translate: '0 0' }],
    { duration: 260, easing: 'ease-out' },
  ).finished));
}

async function main() {
  const shell = createContext();
  const theme = mountTheme(shell);
  applyStatic();
  const topbar = mountTopbar(shell);
  mountColophon(shell);
  const webgl = supportsWebGL();
  if (!webgl && !overview.canPreviewYear(shell)) {
    fatal(t('app.noWebGL'));
    return;
  }

  // 模板只包含翻译后的静态节点。已挂载的展区直接换回原节点，不复制画布、监听器和交互状态。
  const blankWall = shell.$('#wall').cloneNode(true);
  const blankPoster = shell.$('#poster').cloneNode(true);
  const shelfPanel = webgl ? shelf.mount(shell) : null;
  const views = new Map();
  let active, shared;
  let revision = 0;
  const studio = () => shared ??= mountStudio(shell, () => active.ctx);

  async function navigate(url) {
    const ticket = ++revision;
    theme.sync(url.searchParams);
    const ctx = { ...createContext(url.searchParams), get stage() { return studio().stage; } };
    const id = ctx.brand.id;
    const cached = views.get(id);
    const data = cached ? null : await loadAll(ctx);
    if (ticket !== revision) return;
    if (shared) {
      // 详情的锚点也属于历史记录。返回正在收起的展区时，等上一次收尾再恢复对应徽章。
      if (active === cached && shared.inspect.isOpen && url.hash === '#' + shared.inspect.current.config.id) return;
      shared.inspect.close({ navigating: true });
      await shared.inspect.whenClosed();
      if (ticket !== revision) return;
    }
    if (cached && active === cached) {
      active.collection?.openHash();
      return;
    }
    const first = !active;
    if (active) {
      active.collection?.leave();
      shelfPanel?.close();
      active.wall.replaceWith(cached?.wall ?? blankWall.cloneNode(true));
      active.dialog.replaceWith(cached?.dialog ?? blankPoster.cloneNode(true));
    }
    if (cached) {
      active = cached;
      active.wall.classList.add('is-cached');
    } else {
      active = { ctx, wall: shell.$('#wall'), dialog: shell.$('#poster'), notices: data.notices };
      views.set(id, active);
      if (webgl) {
        active.collection = mountCollection(ctx, data, { studio, shelfPanel, theme });
      } else {
        // 无 WebGL 的本机墙仍可换工具、选年份和预览年册。
        ctx.$('.wall-bar').hidden = true;
        const empty = ctx.$('[data-wall-empty]');
        empty.textContent = t('app.noWebGL');
        empty.hidden = false;
        overview.mountCalendar(ctx, { heatSeries: data.heatSeries });
      }
    }
    topbar.select(active.ctx.brand);
    shell.$('#notice').hidden = true;
    if (active.notices.length) showNotice(active.notices.join('\n'));
    if (!first) {
      const transition = transitionIn(active.wall);
      if (cached) active.collection?.enter(transition);
    }
    if (shared || location.hash || shell.task) active.collection?.connect();
    active.collection?.openHash();
    if (first && shell.task) shelfPanel.open();
  }
  if (!shell.task) mountNavigation(shell, navigate);
  await navigate(new URL(location.href));
}

main().catch(failed);
