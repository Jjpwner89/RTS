// A stylesheet of src/ui, put in the page by the module whose parts it dresses, so no page has to list it.
// Load order is the order asked for; one already linked (by the page, or by another module) is left where it is.
export function style(name) {
  const href = new URL(name, import.meta.url).href;
  if ([...document.querySelectorAll('link[rel=stylesheet]')].some(l => l.href === href)) return;
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href }));
}
