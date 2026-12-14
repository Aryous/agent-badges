import './edition.css';
import { clamp, phase, mix } from '../yearbook/voyage/calendar.js';

// 铸造时不加载纸张、山景或镜映。直接抵达页尾时，两处预览也只取一份示例。
export function createEdition(root, request) {
  const rivers = root.querySelector('.edition-rivers');
  const print = root.querySelector('.edition-print');
  const binding = root.querySelector('.binding');
  const hinge = root.querySelector('.hinge');
  const note = root.querySelector('.invitation');
  const range = root.querySelector('#range');
  const signature = root.querySelector('.river-sign');
  const page = root.querySelector('.recto');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const year = root.querySelector('#year');
  const cta = document.querySelector('#cta');
  let art, failed, previous, lastSeal, leaf, riverHeight, coverAt, travel, anchor;
  // 动效开关或降级会改变整段长度。只有原先停在封面或安装区时才重新定位。
  function restorePosition() {
    anchor?.scrollIntoView();
  }
  // 分包加载失败仍保留直达示例的入口，不留下数屏空白。
  function fallback(error) {
    failed = true;
    previous = undefined;
    root.classList.add('unavailable');
    art?.seal.reset();
    cta.inert = false;
    delete root.dataset.ready;
    restorePosition();
    console.warn(error);
    request();
  }
  const prepare = async () => {
    try {
      const { printEdition } = await import('./edition.js');
      art = await printEdition(root, document.querySelector('[data-year-link] canvas'));
      measure();
      request();
    } catch (error) {
      fallback(error);
    }
  };
  const observer = new IntersectionObserver((entries) => {
    if (entries.some(e => e.isIntersecting)) {
      observer.disconnect();
      prepare();
    }
  }, { rootMargin: '1500px' });
  observer.observe(root);
  observer.observe(document.querySelector('[data-year-link]'));

  function measure() {
    leaf = binding.offsetWidth;
    riverHeight = rivers.offsetHeight;
    coverAt = year.offsetTop;
    travel = Math.max(0, cta.offsetTop - root.offsetTop - coverAt);
    previous = lastSeal = undefined;
    art?.seal.measure();
  }

  function draw(y, width, viewport, pieces, lang, time, aim) {
    const still = reduced.matches || failed;
    const u = still ? 1 : clamp(y / coverAt);
    const seal = still || !travel ? 0 : clamp((y - coverAt) / travel);
    anchor = Math.abs(y - coverAt) < viewport * .1 ? year : Math.abs(y - coverAt - travel) < viewport * .1 ? cta : null;
    // 合上的书在窄屏居中，横屏给题字留出左半页。书脊是旋转轴。
    if (u !== previous || seal !== lastSeal) {
      const tall = width <= viewport;
      const close = phase(u, .682, .91);
      const appear = phase(u, .525, .681);
      const words = phase(u, .798, .925) * (1 - phase(seal, .04, .23));
      const morning = phase(u, .372, .547);
      const x = close * ((tall ? 0 : width * .199) - leaf / 2);
      const z = (1 - appear) * -170;
      const lift = (1 - appear) * viewport * .56 - (tall ? close * viewport * .15 : 0);
      const scale = mix(1, tall ? 1.34 : 1, close);
      binding.style.transform = 'translate3d(' + x + 'px,calc(-50% + ' + lift + 'px),' + z +
        'px) rotateX(' + (3 + 32 * (1 - appear)) + 'deg) rotateZ(' + (-2 - close * 4) + 'deg) scale(' + scale + ')';
      binding.style.opacity = appear;
      binding.inert = appear < .95 || seal > .06;
      binding.style.setProperty('--sheen', (phase(u, .78, .98) * 190 - 100) + '%');
      hinge.style.transform = 'rotateY(' + (-180 * (1 - close)) + 'deg)';
      page.style.filter = 'brightness(' + (1 - .51 * phase(close, .29, .94)) + ')';
      range.style.transform = 'translateY(' + ((1 - morning) * 48) + '%) scale(' + (1.06 + .09 * (1 - close)) + ')';
      print.style.opacity = morning * (1 - phase(seal, .17, .44));
      binding.style.filter = seal > .08 && seal < .44 ? 'blur(' + (phase(seal, .08, .41) * 9) + 'px)' : '';
      print.style.setProperty('--shade', phase(u, .53, .93));
      note.style.opacity = words;
      note.inert = words < .52 || seal > .06;
      note.style.transform = 'translateY(' + (-50 + (1 - words) * 17) + '%)';
      signature.style.opacity = still ? 1 : phase(u, .12, .22) * (1 - phase(u, .35, .43));
      rivers.style.opacity = still ? 1 : phase(u, .033, .165) * (1 - phase(u, .47, .58));
      previous = u;
      // 仅在章遮住入口时暂停点击，首尾跳转和键盘导航仍可直达尾页。
      cta.inert = seal > .36 && seal < .72;
    }
    const changed = seal !== lastSeal;
    lastSeal = seal;
    if (!art || failed) return;
    try {
      if (y >= -viewport && y <= coverAt + travel + viewport) {
        art.setLanguage(lang);
        if (!root.dataset.ready) root.dataset.ready = 'true';
      }
      if (changed) art.seal.draw(seal, width, viewport, travel);
      if (y < -viewport || y > coverAt + travel + viewport) return;
      if (still || (u > 0 && u < .58)) {
        art.current(width, riverHeight, still ? .3 : u, pieces, still ? 0 : time, still ? null : aim);
        return !still && u >= .18 && u < .49;
      }
    } catch (error) {
      fallback(error);
    }
  }
  return { measure, draw, restorePosition, headerOffset: head => reduced.matches || failed ? head / 2 : travel * .43 };
}
