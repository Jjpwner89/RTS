// The help opens short, and in a running game it is called what it is. Loaded once from world.html.
// The help opens short: the campaign and the three things to do first. The rest of how the
// game works is behind "More" (QC round 2: about 1,500 words before the first click).
document.getElementById('help-more')?.addEventListener('click', e => {
  const help = document.getElementById('help'), on = help.classList.toggle('show-more');
  e.currentTarget.textContent = on ? 'Less ▴' : 'More: how everything works ▾';
});

// In a running game the help is help, not the campaign's opening page.
(() => {
  const help = document.getElementById('help');
  if (!help) return;
  const title = help.querySelector('h3'), close = document.getElementById('help-close'), first = title.textContent, start = close.textContent;
  new MutationObserver(() => {
    if (!help.classList.contains('open')) return;
    const running = (window.game?.world?.time ?? 0) > 5;
    title.textContent = running ? 'How to play' : first;
    close.textContent = running ? 'Close' : start;
  }).observe(help, { attributes: true, attributeFilter: ['class'] });
})();
