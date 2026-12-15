// 连续渲染很多枚徽章时，每枚之间让出一下主线程，好让进度文字刷新。
//
// 不能只等 requestAnimationFrame：页面在后台（标签页没切到前面、窗口被挡住）时浏览器不发动画帧，
// 命令行打开的「生成主页图」页面就会一直卡住。所以：
//   - 页面在后台：用消息通道让出，不受后台节流影响；
//   - 页面在前台：等动画帧，但最多等 100 毫秒（等待途中被切到后台也能继续）。

function postTask(fn) {
  const channel = new MessageChannel();
  channel.port1.onmessage = () => {
    channel.port1.close();
    fn();
  };
  channel.port2.postMessage(null);
}

export function nextFrame() {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    if (document.visibilityState === 'hidden') {
      postTask(finish);
      return;
    }
    requestAnimationFrame(finish);
    setTimeout(finish, 100);
  });
}

// rAF 本身在绘制前回调。另起一个任务，让浏览器先把已经排好的展台送到屏幕。
export async function afterPaint() {
  await nextFrame();
  await new Promise(postTask);
}

/**
 * 逐个处理 list，每处理完一个就让出一帧，页面不会卡住。
 * pause：每个开始前先等它（比如等单枚查看关上）；cancelled：返回 true 就停下（比如中途切换了标签）。
 * @returns {Promise<boolean>} 是否全部做完
 */
export async function forEachFrame(list, fn, { pause, cancelled } = {}) {
  for (const x of list) {
    if (pause) await pause();
    if (cancelled?.()) return false;
    await fn(x);
    await nextFrame();
  }
  return true;
}

/** 等浏览器空闲（最多等 timeout 毫秒）。Safari 没有 requestIdleCallback，稍等一下再做。 */
export function idle(timeout = 1000) {
  return new Promise((resolve) => {
    if ('requestIdleCallback' in window) requestIdleCallback(() => resolve(), { timeout });
    else setTimeout(resolve, 50);
  });
}
