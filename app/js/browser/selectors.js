// The CSS selectors the game uses: tag, #id, .class, [attribute="value"], :not(...), descendant and child.
const parsed = new Map();

function parsePart(text) {
  if (text === '>') return text;
  const plain = text.replace(/:not\([^)]*\)/g, '');
  return {
    tag: (/^[\w-]+/.exec(plain) || [])[0],
    id: (/#([\w-]+)/.exec(plain) || [])[1],
    classes: [...plain.replace(/\[[^\]]*\]/g, '').matchAll(/\.([\w-]+)/g)].map((m) => m[1]),
    attributes: [...plain.matchAll(/\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]/g)].map((m) => [m[1], m[2]]),
    not: (/:not\(([^)]*)\)/.exec(text) || [])[1]
  };
}

function parse(selector) {
  let chains = parsed.get(selector);
  if (!chains) {
    chains = selector.split(',').map((q) => q.trim().replace(/\s*>\s*/g, ' > ').split(/\s+/).map(parsePart));
    parsed.set(selector, chains);
  }
  return chains;
}

const hasAttribute = (node, [name, wanted]) => {
  const value = node.getAttribute(name);
  return value !== null && (wanted === undefined || value === wanted);
};

const matchesPart = (node, part) =>
  node.nodeType === 1
  && (!part.tag || node.localName === part.tag.toLowerCase())
  && (!part.id || node.attrs.id === part.id)
  && part.classes.every((name) => node.classList.contains(name))
  && part.attributes.every((attribute) => hasAttribute(node, attribute))
  && (!part.not || !node.matches(part.not));

function matchesChain(node, chain, i = chain.length - 1) {
  if (!matchesPart(node, chain[i])) return false;
  if (i === 0) return true;
  if (chain[i - 1] === '>') return !!node.parentNode && matchesChain(node.parentNode, chain, i - 2);
  for (let above = node.parentNode; above; above = above.parentNode)
    if (above.nodeType === 1 && matchesChain(above, chain, i - 1)) return true;
  return false;
}

export const matches = (node, selector) => parse(selector).some((chain) => matchesChain(node, chain));

// visits the elements below a node in page order until visit() returns true
export function walk(node, visit) {
  for (const child of node.childNodes)
    if (child.nodeType === 1 && (visit(child) || walk(child, visit))) return true;
  return false;
}

export function findAll(root, selector) {
  const chains = parse(selector), found = [];
  walk(root, (node) => {
    if (chains.some((chain) => matchesChain(node, chain))) found.push(node);
  });
  return found;
}

export function findFirst(root, selector) {
  const chains = parse(selector);
  let found = null;
  walk(root, (node) => {
    if (!chains.some((chain) => matchesChain(node, chain))) return false;
    found = node;
    return true;
  });
  return found;
}
