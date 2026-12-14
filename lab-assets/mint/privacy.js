import './privacy.css';
import sunrise from './plates/codex-early-bird.webp';

const copy = {
  zh: {
    title: '你的记录，\n留在你的电脑里。',
    body: '徽章和画册在本机生成，不上传记录。\n画册只保留统计，不收录对话和代码。',
    note: '保存后可离线翻阅，请妥善保管。',
  },
  en: {
    title: 'Your data\nstays local.',
    body: 'Badges and yearbooks are created on your device. Your yearbook includes usage stats, never your conversations or code.',
    note: 'You can read your saved copy offline. Keep it private.',
  },
};

const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');

// 两股金线沿同一组曲线走向屏幕中央。光点只在其中几条线上流动。
function threads() {
  return repeat(25, (i) => {
    const t = i / 24;
    const d = `M-20 ${51 + 184 * t} C89 ${405 - 290 * t} 146 ${-120 + 415 * t} 314 176`;
    const line = `<path d="${d}" stroke-width=".9" opacity=".46"/>`;
    if (i % 4) return line;
    return line + `<path class="glint" d="${d}" pathLength="100" stroke-width="4" stroke-dasharray=".1 49.9"
      style="animation-delay:-${i * 0.41}s;animation-duration:${3.4 + t * 2.1}s"/>`;
  });
}

// 主银幕和键盘共用一条铰链。两组斜投影分开，键帽和触控板随底座等距缩短。
function laptop() {
  const wires = threads();
  return `<svg viewBox="0 0 914 682" aria-hidden="true">
    <defs>
      <linearGradient id="case-metal" x2=".9" y2=".4">
        <stop stop-color="#fffdf2"/><stop offset=".48" stop-color="#e6d5b0"/>
        <stop offset=".84" stop-color="#fffced"/><stop offset="1" stop-color="#dfc899"/>
      </linearGradient>
      <linearGradient id="case-edge">
        <stop stop-color="#715027"/><stop offset=".24" stop-color="#ebce96"/><stop offset=".28" stop-color="#fff6cc"/>
        <stop offset=".33" stop-color="#c69f62"/><stop offset=".96" stop-color="#8c622e"/><stop offset="1" stop-color="#dfbe83"/>
      </linearGradient>
      <radialGradient id="screen-sky">
        <stop stop-color="#385887"/><stop offset=".45" stop-color="#17375b"/><stop offset="1" stop-color="#081731"/>
      </radialGradient>
      <pattern id="case-engraving" width="5" height="5" patternUnits="userSpaceOnUse">
        <path stroke="#674119" opacity=".34" d="M0 5 5 0"/>
      </pattern>
      <pattern id="case-speaker" width="6" height="6" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1.2" fill="#725633"/>
      </pattern>
      <pattern id="case-keys" width="37" height="30" patternUnits="userSpaceOnUse">
        <rect x="2" y="2" width="33" height="25" rx="4" fill="#24344b" stroke="#e8d2a8"/>
        <path d="M7 5h23M16 11h5" stroke="#f8f0d8" opacity=".55" />
      </pattern>
      <rect id="case-base" width="610" height="305" rx="17"/>
      <path id="case-side" d="M-11 35V307q0 18 18 18h566q17 0 26-22H17q-17 0-17-17V13Z"/>
      <clipPath id="case-screen"><rect x="14" y="15" width="582" height="320" rx="12"/></clipPath>
      <path id="case-star" d="M0-8Q1-1 8 0Q1 1 0 8Q-1 1-8 0Q-1-1 0-8"/>
    </defs>
    <g transform="matrix(1 -.16 .56 .416 88 494)">
      <use href="#case-base" y="28" fill="#4c3519" opacity=".16" style="filter:blur(21px)"/>
      <use href="#case-base" transform="translate(-11 20)" fill="url(#case-edge)" stroke="#5e431e" stroke-width="2"/>
      <use href="#case-side" fill="url(#case-edge)"/>
      <use href="#case-side" fill="url(#case-engraving)"/>
      <use href="#case-base" fill="url(#case-metal)" stroke="#775329" stroke-width="2"/>
      <use href="#case-base" fill="url(#case-engraving)" opacity=".45"/>
      <rect x="27" y="18" width="556" height="156" fill="url(#case-speaker)"/>
      <g transform="translate(46 20)">
        <rect x="-3" y="-3" width="524" height="156" rx="9" fill="#071629"/>
        <rect width="518" height="150" fill="url(#case-keys)"/>
        <rect x="148" y="122" width="222" height="25" rx="4" fill="#24344b" stroke="#e8d2a8"/>
      </g>
      <rect x="181" y="185" width="248" height="100" rx="7" fill="#fff8e2" fill-opacity=".45" stroke="#9a733b" stroke-width="1.6"/>
      <path d="M262 305h86l-5-7h-76Z" fill="#715129"/>
    </g>
    <g transform="matrix(1 -.16 .14 1 38 138)">
      <rect x="-7" y="4" width="610" height="356" rx="23" fill="url(#case-edge)" stroke="#694921" stroke-width="2"/>
      <rect width="610" height="356" rx="23" fill="url(#case-metal)" stroke="#765332" stroke-width="2"/>
      <rect x="4" y="4" width="602" height="348" rx="20" fill="#0b1729" stroke="#9a783d" stroke-width="1.3"/>
      <circle cx="305" cy="10" r="2.2" fill="#63849b"/>
      <g clip-path="url(#case-screen)" fill="#ffe2a3">
        <rect width="610" height="356" fill="url(#screen-sky)"/>
        <g stroke="#efbf75" fill="none">${wires}<g transform="rotate(180 305 175)">${wires}</g></g>
        <g transform="translate(305 175)">
          <g fill="none" stroke="#edc482">
            <circle r="160" opacity=".46"/><circle r="145" pathLength="180" stroke-width="4" stroke-dasharray=".17 .83" opacity=".64"/>
            <circle r="129" opacity=".74"/><circle r="124" opacity=".45"/>
          </g>
          ${repeat(70, (i) => `<circle cx="${(i * 137) % 574 - 287}" cy="${(i * i * 43) % 320 - 160}" r="${i % 3 + 0.7}" opacity=".55"/>`)}
          <use href="#case-star" x="-191" y="-91"/><use href="#case-star" x="-132" y="89"/>
          <use href="#case-star" x="211" y="74"/><use href="#case-star" x="93" y="-112"/>
          <image class="sunrise" width="218" height="218" x="-109" y="-109" href="${sunrise}"/>
        </g>
      </g>
      <path d="M48 347h514" stroke="#886631" stroke-width="2"/>
    </g>
  </svg>`;
}

export function createPrivacy(root, lang) {
  root.setAttribute('aria-labelledby', 'privacy-title');
  root.innerHTML = laptop() + '<div><h2 id="privacy-title"></h2><p></p><p></p></div>';
  const [heading, body, note] = root.querySelectorAll('h2, p');
  function translate(language) {
    const text = copy[language];
    heading.textContent = text.title;
    body.textContent = text.body;
    note.textContent = text.note;
  }
  translate(lang);

  // 动效仅在屏幕附近运行，退出时冻结当前帧，反向滚动回来时接续。
  const observer = new IntersectionObserver(([entry]) => {
    root.classList.toggle('lit', entry.isIntersecting);
  }, { threshold: 0.12 });
  observer.observe(root.querySelector('svg'));
  return translate;
}
