const TOKEN = /\d+\.\d*(?:[eE][+-]?\d+)?[fF]?|\.\d+(?:[eE][+-]?\d+)?[fF]?|\d+[eE][+-]?\d+[fF]?|0[xX][0-9a-fA-F]+[uU]?|\d+[uUfF]?|[A-Za-z_]\w*|<<=|>>=|\+\+|--|<<|>>|<=|>=|==|!=|&&|\|\||\^\^|[-+*\/%&|^]=|[^\s]/g;
const PRECISIONS = new Set(['highp', 'mediump', 'lowp', 'invariant', 'precise', 'smooth', 'centroid']);

export const tokenize = (text) => text.match(TOKEN) || [];
export const isName = (token) => /^[A-Za-z_]/.test(token);
export const isPrecision = (token) => PRECISIONS.has(token);
export const isOpening = (token) => '([{'.includes(token);
export const isClosing = (token) => ')]}'.includes(token);

// the place of the bracket that closes the first `open` at or after `from`
export function closingPlace(tokens, from, open, close) {
  let depth = 0;
  for (let i = from; i < tokens.length; i++) {
    if (tokens[i] === open) depth++;
    else if (tokens[i] === close && --depth === 0) return i;
  }
  throw new Error('unbalanced ' + open);
}

// a, f(b, c), d -> three lists of tokens
export function splitAtCommas(tokens) {
  const parts = [[]];
  let depth = 0;
  for (const token of tokens) {
    if (isOpening(token)) depth++;
    if (isClosing(token)) depth--;
    if (token === ',' && !depth) parts.push([]);
    else parts.at(-1).push(token);
  }
  return parts;
}
