// Changes an element into its new version in place, so scroll positions, focus and open lists stay.
const keepsSize = (el, name) => el.tagName === 'CANVAS' && (name === 'width' || name === 'height');

function morphAttributes(old, fresh) {
  for (const { name } of [...old.attributes])
    if (!fresh.hasAttribute(name) && !keepsSize(old, name)) old.removeAttribute(name);
  for (const { name, value } of fresh.attributes)
    if (old.getAttribute(name) !== value) old.setAttribute(name, value);
}

function morphNode(old, fresh) {
  if (old.nodeType !== fresh.nodeType || old.nodeName !== fresh.nodeName) old.replaceWith(fresh);
  else if (fresh.nodeType !== Node.TEXT_NODE) morph(old, fresh);
  else if (old.data !== fresh.data) old.data = fresh.data;
}

export function morph(old, fresh) {
  morphAttributes(old, fresh);
  if (old.tagName === 'CANVAS') return;
  const oldNodes = [...old.childNodes], freshNodes = [...fresh.childNodes];
  freshNodes.forEach((node, i) => {
    if (oldNodes[i]) morphNode(oldNodes[i], node);
    else old.appendChild(node);
  });
  for (const node of oldNodes.slice(freshNodes.length)) node.remove();
}

// a field the player is typing in keeps its text, unless the game changed the value that was typed
const isBeingTyped = (field) =>
  field === document.activeElement
  && field.tagName !== 'SELECT'
  && (field.typed === undefined || field.typed === field.dataset.v);

export function applyValues(root) {
  for (const field of root.querySelectorAll('[data-v],[data-c]')) {
    const { v: value, c: checked } = field.dataset;
    if (checked !== undefined) field.checked = checked === '1';
    if (value !== undefined && field.value !== value && !isBeingTyped(field)) field.value = value;
  }
}
