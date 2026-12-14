// 首页和指南只在接近年册入口时才加载示例数据与山景画笔。
export function previewYear(canvas) {
  const observer = new IntersectionObserver(async (entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    const { drawSample } = await import('./year-cover.js');
    await drawSample(canvas);
  }, { rootMargin: '320px' });
  observer.observe(canvas);
}
