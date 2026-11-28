// A laptop screen (1366×768, 1280×720: the creator's sister's) holds the top bar on one line, the
// orders bar on one line clear of the build bar, and the stores without scrolling. Each drops to a
// shorter form a step at a time (skin.css tight-1 to tight-4: words give way to icons that keep their
// tooltips) and only as far as it must, before anything scrolls or wraps. checks() lays the same
// bars out in a frame of those sizes, so `doc` and `win` may be another page's.
const STEPS = 4;

function step(el, fits) {
  const was = el.className;
  for (let i = 1; i <= STEPS; i++) el.classList.remove(`tight-${i}`);
  for (let i = 1; i <= STEPS && !fits(); i++) el.classList.add(`tight-${i}`);
  return el.className !== was;
}

const shown = el => el && el.getClientRects().length > 0;

export function fit(doc = document, win = window) {
  const top = doc.getElementById('top');
  if (shown(top)) step(top, () => top.scrollWidth <= top.clientWidth + 1);
  const orders = doc.getElementById('orders');
  if (shown(orders) && win.innerWidth > 800) {
    const build = doc.getElementById('build');
    const left = shown(build) ? build.getBoundingClientRect().right : 0;
    step(orders, () => { const r = orders.getBoundingClientRect(); return r.left >= left + 4 && r.right <= win.innerWidth - 4; });
  }
  const stock = doc.getElementById('stock');
  // (the column's height is set by the village panel, townhud.js fitColumn; small windows fold it)
  if (shown(stock) && win.innerWidth > 800) step(stock, () => stock.scrollHeight <= stock.clientHeight + 1);
}

// A few times a second is plenty: what changes the widths is a new button, a longer count, a resize.
if (typeof document !== 'undefined') {
  setInterval(() => fit(), 250);
  addEventListener('resize', () => requestAnimationFrame(() => fit()));
}
