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
  let art, failed, previous, leaf, riverHeight;
  // 分包加载失败仍保留直达示例的入口，不留下数屏空白。
  function fallback(error) {
    failed = true;
    previous = undefined;
    root.classList.add('unavailable');
    delete root.dataset.ready;
    console.warn(error);
    request();
  }
  const prepare = async () => {
    try {
      const { printEdition } = await import('./edition.js');
      art = await printEdition(root, document.querySelector('[data-year-link] canvas'));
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
    previous = undefined;
  }

  function draw(y, width, viewport, pieces, lang, time, aim) {
    const still = reduced.matches || failed;
    const u = still ? 1 : clamp(y / (3 * viewport));
    // 合上的书在窄屏居中，横屏给题字留出左半页。书脊是旋转轴。
    if (u !== previous) {
      const tall = width <= viewport;
      const close = phase(u, .682, .91);
      const appear = phase(u, .525, .681);
      const words = phase(u, .798, .925);
      const morning = phase(u, .372, .547);
      const x = close * ((tall ? 0 : width * .199) - leaf / 2);
      const z = (1 - appear) * -170;
      const lift = (1 - appear) * viewport * .56 - (tall ? close * viewport * .124 : 0);
      const scale = mix(1, tall ? 1.34 : 1, close);
      binding.style.transform = 'translate3d(' + x + 'px,calc(-50% + ' + lift + 'px),' + z +
        'px) rotateX(' + (3 + 32 * (1 - appear)) + 'deg) rotateZ(' + (-2 - close * 4) + 'deg) scale(' + scale + ')';
      binding.style.opacity = appear;
      binding.inert = appear < .95;
      binding.style.setProperty('--sheen', (phase(u, .78, .98) * 190 - 100) + '%');
      hinge.style.transform = 'rotateY(' + (-180 * (1 - close)) + 'deg)';
      page.style.filter = 'brightness(' + (1 - .51 * phase(close, .29, .94)) + ')';
      range.style.transform = 'translateY(' + ((1 - morning) * 48) + '%) scale(' + (1.06 + .09 * (1 - close)) + ')';
      print.style.opacity = morning;
      print.style.setProperty('--shade', phase(u, .53, .93));
      note.style.opacity = words;
      note.inert = words < .52;
      note.style.transform = 'translateY(' + (-50 + (1 - words) * 17) + '%)';
      signature.style.opacity = still ? 1 : phase(u, .12, .22) * (1 - phase(u, .35, .43));
      rivers.style.opacity = still ? 1 : phase(u, .033, .165) * (1 - phase(u, .47, .58));
      previous = u;
    }
    if (!art || failed || y < -viewport || y > viewport * (still ? 2 : 4)) return;
    try {
      art.setLanguage(lang);
      if (!root.dataset.ready) root.dataset.ready = 'true';
      if (still || (u > 0 && u < .58)) {
        art.current(width, riverHeight, still ? .3 : u, pieces, still ? 0 : time, still ? null : aim);
        return !still && u >= .18 && u < .49;
      }
    } catch (error) {
      fallback(error);
    }
  }
  return { measure, draw };
}
