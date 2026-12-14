import './closing.css';
import { commands } from '../../src/site/commands.js';

const setup = document.querySelector('#setup');
const feedback = setup.querySelector('[role="status"]');

async function copyCommand(button, code, t) {
  try {
    await navigator.clipboard.writeText(code.textContent);
    if (!button.isConnected) return;
    button.querySelector('use').setAttribute('href', '#check');
    feedback.textContent = t.copied;
    setTimeout(() => button.querySelector('use').setAttribute('href', '#copy'), 1800);
  } catch {
    // 无剪贴板权限时选中屏幕上可见的命令，方便手动复制。
    if (!button.isConnected) return;
    window.getSelection().selectAllChildren(code);
    feedback.textContent = t.unavailable;
  }
}

function instruction(key, title, t, icon) {
  const row = document.querySelector('#instruction').content.cloneNode(true);
  const heading = row.querySelector('h3');
  heading.textContent = title;
  if (icon) {
    heading.className = key;
    heading.prepend(icon.cloneNode(true));
  }
  row.querySelector('p').textContent = t[key + 'Hint'];
  const code = row.querySelector('code');
  code.textContent = commands[key];
  const copy = row.querySelector('.copy');
  copy.setAttribute('aria-label', t.copy + ' · ' + title);
  copy.onclick = () => copyCommand(copy, code, t);
  return row;
}

function openSetup(mode, guide, t) {
  const plugin = mode === 'plugin';
  setup.querySelector('h2').textContent = t[mode];
  setup.querySelector('.close').setAttribute('aria-label', t.close);
  setup.querySelector('[data-guide-link]').href = guide + (plugin ? '#agent' : '#year');
  setup.querySelector('[data-guide-link] span').textContent = plugin ? t.pluginGuide : t.terminalGuide;
  setup.querySelector('.next').textContent = plugin ? t.afterInstall : t.requirements;
  feedback.textContent = '';
  const list = setup.querySelector('.instructions');
  if (plugin) {
    list.replaceChildren(
      instruction('claude', 'Claude Code', t, document.querySelector('[data-tool="0"] svg')),
      instruction('codex', 'Codex', t, document.querySelector('[data-tool="1"] svg')),
    );
  } else {
    list.replaceChildren(instruction('wall', t.wall, t), instruction('year', '2026 ' + t.yearbook, t));
  }
  setup.showModal();
}

export function installOptions(siteBase, language, words) {
  for (const button of document.querySelectorAll('[data-setup]')) {
    button.onclick = () => openSetup(button.dataset.setup, siteBase + 'guide.html?lang=' + language(), words());
  }
  setup.onclick = (event) => {
    if (event.target !== setup) return;
    const { left, right, top, bottom } = setup.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) setup.close();
  };
}
