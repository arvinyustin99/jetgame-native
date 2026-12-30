import { Text } from './node.js';
import { createElement } from './element.js';

const VOID = new Set(['input', 'br', 'img', 'hr', 'meta', 'link', 'path', 'rect', 'circle', 'fefunca']);
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: '\u00a0', minus: '−', times: '×', deg: '°' };
const TOKEN = /<!--[\s\S]*?-->|<\/([\w-]+)\s*>|<([\w-]+)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|[^<]+|</g;
const ATTRIBUTE = /([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;

const decodeEntity = (whole, name) => {
  if (name[0] !== '#') return ENTITIES[name] ?? whole;
  return String.fromCodePoint(name[1] === 'x' ? parseInt(name.slice(2), 16) : +name.slice(1));
};
const decode = (text) => (text.includes('&') ? text.replace(/&(#x?[0-9a-f]+|\w+);/gi, decodeEntity) : text);
export const escapeText = (text) => text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function closeTag(root, current, tag) {
  let open = current;
  while (open !== root && open.localName !== tag) open = open.parentNode;
  return open === root ? current : open.parentNode;
}

export function parseInto(root, html) {
  let current = root;
  for (const [token, closing, opening, attributes, selfClosed] of html.matchAll(TOKEN)) {
    if (token.startsWith('<!--')) continue;
    if (closing) current = closeTag(root, current, closing.toLowerCase());
    else if (opening) {
      const el = createElement(opening);
      for (const [, name, a, b, c] of (attributes || '').matchAll(ATTRIBUTE))
        el.setAttribute(name, decode(a ?? b ?? c ?? ''));
      current.appendChild(el);
      if (!selfClosed && !VOID.has(el.localName)) current = el;
    } else if (token.trim() || current.childNodes.length)
      current.appendChild(new Text(decode(token.replace(/\s+/g, ' '))));
  }
}
