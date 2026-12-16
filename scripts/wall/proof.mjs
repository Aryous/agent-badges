import { check, waitUntil } from './support.mjs';

/** 年度铸币套装的滑盖停稳：打开时板子滑到只剩一道边，关上时回到原位、礼盒藏起来。 */
export async function waitProof(page, open) {
  await waitUntil(page, open ? '铸币套装打开' : '铸币套装关上', (open) => {
    const box = document.querySelector('.proof');
    const sheet = box.querySelector('.proof-sheet');
    const ty = new DOMMatrix(getComputedStyle(sheet).transform).m42;
    const shown = getComputedStyle(box.querySelector('.proof-case')).visibility === 'visible';
    const lifted = getComputedStyle(box.querySelector('.heat-plate')).transform !== 'none';
    return open ? shown && Math.abs(ty + sheet.offsetHeight - 6) < 0.5 && sheet.getAnimations({ subtree: true }).length === 0 : !shown && ty === 0 && !lifted;
  }, open);
}

/** 拉一下铸币套装的拉环，读出状态。 */
export async function proofState(page) {
  return page.evaluate(() => {
    const box = document.querySelector('.proof');
    const pull = box.querySelector('.proof-pull');
    const plate = box.querySelector('.heat-plate');
    const year = document.querySelector('.heat-years').dataset.year;
    // 期望的月章数：热力图上这一年有亮点的月份（和铸币套装各自独立算）
    const lit = new Set([...document.querySelectorAll(`.heat-cell.is-lit[data-date^="${year}-"]`)].map((c) => c.dataset.date.slice(5, 7)));
    const tray = box.querySelector('.proof-tray');
    // 拉环底边到它下面第一排凹槽（横向和拉环重叠的那几个）顶边的距离
    const pr = pull.getBoundingClientRect();
    const below = [...tray.children].slice(0, 6).map((n) => n.getBoundingClientRect()).filter((r) => r.right > pr.left && r.left < pr.right);
    return {
      year,
      expanded: pull.getAttribute('aria-expanded'),
      controls: document.getElementById(pull.getAttribute('aria-controls'))?.getAttribute('role'),
      medals: box.querySelectorAll('.proof-medal').length,
      months: lit.size,
      plateInert: plate.inert,
      caseInert: box.querySelector('.proof-case').inert,
      boxH: box.offsetHeight,
      plateH: plate.offsetHeight,
      cols: getComputedStyle(tray).gridTemplateColumns.split(' ').length,
      rows: getComputedStyle(tray).gridTemplateRows.split(' ').length,
      slides: tray.scrollWidth > tray.clientWidth,
      clearance: below.length ? Math.min(...below.map((r) => r.top - pr.bottom)) : null,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
}

/**
 * 打开铸币套装：板子滑到一半时把过渡暂停、读一次，停稳后再读一次；然后原路关上再读一次。
 * 盒子的高度在三个时刻都应该等于板子的高度（不再有比板子高的竖排）。
 */
export async function proofCycle(page) {
  const closed = await proofState(page);
  await page.locator('.proof-pull').click();
  await waitUntil(page, '滑盖开始滑动', () => document.querySelector('.proof').classList.contains('is-open'));
  const mid = await page.evaluate(() => {
    const box = document.querySelector('.proof');
    const sheet = box.querySelector('.proof-sheet');
    const a = sheet.getAnimations().find((x) => x.transitionProperty === 'transform');
    // 暂停、跳到一半读数，再跳回原来的时刻接着播：不改变滑盖的总时长（滑盖在动画期间不响应拉环）
    const t0 = a?.currentTime;
    if (a) {
      a.pause();
      a.currentTime = a.effect.getComputedTiming().activeDuration / 2;
    }
    const r = { sliding: Boolean(a), ty: new DOMMatrix(getComputedStyle(sheet).transform).m42, boxH: box.offsetHeight, plateH: box.querySelector('.heat-plate').offsetHeight };
    if (a) {
      a.currentTime = t0;
      a.play();
    }
    return r;
  });
  await waitProof(page, true);
  const open = await proofState(page);
  await page.locator('.proof-pull').click();
  await waitProof(page, false);
  const back = await proofState(page);
  return { closed, mid, open, back };
}

/** 用真实指针拖拉环，停住再松手，避免把短距离拖动误测成快速甩动。 */
export async function dragProof(page, label, distance, open) {
  const pull = await page.locator('.proof-pull').boundingBox();
  const x = pull.x + pull.width / 2;
  const y = pull.y + pull.height / 2;
  const top = async () => (await page.locator('.proof-sheet').boundingBox()).y;
  const start = await top();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + distance, { steps: 6 });
  await page.waitForTimeout(250); // 模拟手停在半途；动画结束另按实际状态等
  const travel = (await top()) - start;
  await page.mouse.up();
  await page.mouse.move(5, 5); // 移出拉环，消除悬停预抬
  await waitProof(page, open);
  const state = await proofState(page);
  const end = (await top()) - start;
  const target = open ? 6 - state.plateH : distance > 0 ? state.plateH - 6 : 0;
  check(label,
    Math.abs(travel - distance) < 12 && Math.abs(end - target) < 1 && state.expanded === String(open) && state.plateInert === open && state.caseInert !== open,
    `指针 ${distance}px · 滑盖 ${travel.toFixed(1)}px · 松手后 ${end.toFixed(1)}px`);
}
