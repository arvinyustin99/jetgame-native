// An element of the game's document as HTML for the web view. data-u: its number, data-v / data-c: its value,
// data-e: the pointer events it listens to, data-r: its size is wanted.
const VOID = new Set(['input', 'br', 'img', 'hr']);
const POINTER_EVENTS = ['pointerup', 'pointercancel', 'pointermove', 'pointerleave', 'pointerover', 'wheel'];
const SENT_AS_DATA = new Set(['checked', 'disabled']);
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
let nextNumber = 1;

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ESCAPES[c]);
const dashed = (name) => (name.startsWith('--') ? name : name.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()));

function styleOf(el) {
  let css = '';
  for (const name in el.style) {
    const value = el.style[name];
    if (typeof value !== 'function' && value !== '' && value != null) css += `${dashed(name)}:${value};`;
  }
  return css;
}

function isOwnAttribute(tag, name) {
  if (name.startsWith('data-') || SENT_AS_DATA.has(name)) return false;
  if (name === 'value') return tag === 'option';
  return tag !== 'canvas' || (name !== 'width' && name !== 'height');
}

function valueOf(el, tag) {
  const holdsValue = tag === 'select' || tag === 'textarea' || (tag === 'input' && el.type !== 'file');
  if (!holdsValue) return '';
  return el.type === 'checkbox' ? ` data-c="${el.checked ? 1 : 0}"` : ` data-v="${escape(el.value)}"`;
}

function attributesOf(el, tag) {
  let out = ` data-u="${(el.__u ||= nextNumber++)}"`;
  if (el.className) out += ` class="${escape(el.className)}"`;
  const css = styleOf(el);
  if (css) out += ` style="${escape(css)}"`;
  for (const name in el.attrs) if (isOwnAttribute(tag, name)) out += ` ${name}="${escape(el.attrs[name])}"`;
  for (const name in el.dataset) out += ` data-${dashed(name)}="${escape(el.dataset[name])}"`;
  if (el.title && !el.attrs.title) out += ` title="${escape(el.title)}"`;
  if (el.disabled) out += ' disabled';
  out += valueOf(el, tag);
  const events = POINTER_EVENTS.filter((type) => el.listeners?.[type]?.length);
  if (events.length) out += ` data-e="${events.join(' ')}"`;
  if (el.__want || tag === 'canvas') out += ' data-r="1"';
  return out;
}

export function serialize(node) {
  if (node.nodeType === 3) return escape(node.data);
  if (node.nodeType !== 1) return '';
  const tag = node.localName, opening = `<${tag}${attributesOf(node, tag)}>`;
  return VOID.has(tag) ? opening : `${opening}${node.childNodes.map(serialize).join('')}</${tag}>`;
}
