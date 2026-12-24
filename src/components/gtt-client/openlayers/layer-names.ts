import { escapeHtml } from './escape-html';

/**
 * ol-ext writes the title of a layer into the page as HTML, so it has to be
 * escaped. The plain text is kept as the name.
 */
export function setLayerName(layer: any, name: string): void {
  layer.set('title', escapeHtml(name));
  layer.set('name', name);
}

/**
 * The layer switcher uses the escaped title for the tooltip as well, where
 * "A & B" would read "A &amp; B". Listener for its drawlist event.
 */
export function showPlainNameInTooltip(event: any): void {
  const name = event.layer.get('name');
  const label = event.li.querySelector('label');
  if (name && label) label.title = name;
}
