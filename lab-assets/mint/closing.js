import './closing.css';
import { commands } from '../../src/site/commands.js';
import nightOwl from './plates/codex-night-owl.webp';

const setup = document.querySelector('#setup');
const feedback = setup.querySelector('[role="status"]');
const help = {
  zh: {
    plugin: 'https://github.com/Aryous/agent-badges/blob/main/README.zh-CN.md#在-claude-code-和-codex-里用',
    terminal: 'https://github.com/Aryous/agent-badges/blob/main/README.zh-CN.md#快速开始',
    guide: 'GitHub 使用说明',
    session: '安装后，新开一个会话',
    example: '对话示例',
    ask: '看看我的徽章，再帮我做一份 ',
    year: '2026 年度画册。',
    reply: '你解锁了「夜猫子」。画册也做好了。',
    permission: '首次运行时，可能需要确认下载或写入本机文件。',
    download: '首次运行可能需要确认下载。',
    privacy: '只保留使用统计，不收录对话原文和代码。画册保存在你的电脑上，可随时离线翻阅。',
  },
  en: {
    plugin: 'https://github.com/Aryous/agent-badges#use-it-in-claude-code-and-codex',
    terminal: 'https://github.com/Aryous/agent-badges#quick-start',
    guide: 'Guide on GitHub',
    session: 'After installing, start a new session',
    example: 'Example',
    ask: 'Show me my badges and make my ',
    year: '2026 yearbook.',
    reply: 'You earned Night Owl! Your yearbook is ready.',
    permission: 'The first run may ask for permission to download or save files.',
    download: 'You may need to approve the first download.',
    privacy: 'Only usage stats are saved. Your conversations and code stay out of the yearbook. You can read it offline on your device.',
  },
};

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
  // 优先在空格处折行，避免把 --marketplace 之类的参数拆开。
  commands[key].split(' ').forEach((part, i) => {
    const word = document.createElement('span');
    word.textContent = part;
    if (i) code.append(' ');
    code.append(word);
  });
  const copy = row.querySelector('.copy');
  copy.setAttribute('aria-label', t.copy + ' · ' + title);
  copy.onclick = () => copyCommand(copy, code, t);
  return row;
}

function conversation(text) {
  const line = document.createElement('span');
  line.className = 'session';
  const example = document.createElement('small');
  example.textContent = text.example;
  line.append(text.session, example);
  const ask = document.createElement('span');
  ask.className = 'ask';
  const year = document.createElement('span');
  year.textContent = text.year;
  ask.append(text.ask, year);
  const reply = document.createElement('span');
  reply.className = 'reply';
  const badge = new Image(38, 38);
  badge.src = nightOwl;
  badge.alt = '';
  reply.append(badge, text.reply);
  return [line, ask, reply, text.permission];
}

function openSetup(mode, text, t) {
  const plugin = mode === 'plugin';
  setup.querySelector('h2').textContent = t[mode];
  setup.querySelector('.close').setAttribute('aria-label', t.close);
  const guide = setup.querySelector('[data-guide-link]');
  guide.href = text[mode];
  guide.target = '_blank';
  guide.rel = 'noopener noreferrer';
  guide.querySelector('span').textContent = text.guide;
  const next = setup.querySelector('.next');
  feedback.textContent = '';
  const list = setup.querySelector('.instructions');
  if (plugin) {
    list.replaceChildren(
      instruction('claude', 'Claude Code', t, document.querySelector('[data-tool="claude-code"] svg')),
      instruction('codex', 'Codex', t, document.querySelector('[data-tool="codex"] svg')),
    );
    next.replaceChildren(...conversation(text));
  } else {
    list.replaceChildren(instruction('wall', t.wall, t), instruction('year', '2026 ' + t.yearbook, t));
    next.replaceChildren(t.requirements, ' ', text.download);
  }
  const privacy = document.createElement('span');
  privacy.className = 'setup-privacy';
  privacy.textContent = text.privacy;
  next.append(privacy);
  setup.showModal();
  setup.scrollTop = 0;
}

// 退场时保持原生模态和页面滚动锁，动效结束或被取消后再归还焦点。
async function dismissSetup(event) {
  event.preventDefault();
  if (!setup.open || setup.classList.contains('closing')) return;
  setup.classList.add('closing');
  await Promise.allSettled(setup.getAnimations().map(animation => animation.finished));
  setup.close();
  setup.classList.remove('closing');
}

export function installOptions(language, words) {
  const buttons = [...document.querySelectorAll('[data-setup]')];
  function open(mode) {
    const trigger = buttons.find((button) => button.dataset.setup === mode);
    if (!trigger || setup.open) return;
    // 从旧链接直接打开时，关闭后也要回到对应按钮。
    trigger.focus({ preventScroll: true });
    openSetup(mode, help[language()], words());
  }
  for (const button of buttons) button.onclick = () => open(button.dataset.setup);
  setup.addEventListener('submit', dismissSetup);
  setup.addEventListener('cancel', dismissSetup);
  // 连按 Esc 时，浏览器的第二次关闭请求可能无法取消。
  setup.addEventListener('keydown', event => {
    if (event.key === 'Escape' && setup.classList.contains('closing')) event.preventDefault();
  });
  setup.onclick = (event) => {
    if (event.target !== setup) return;
    const { left, right, top, bottom } = setup.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dismissSetup(event);
  };
  return open;
}
