const NAMED = {
  white: [255, 255, 255, 1],
  black: [0, 0, 0, 1],
  transparent: [0, 0, 0, 0],
  red: [255, 0, 0, 1],
  none: [0, 0, 0, 0],
  gray: [128, 128, 128, 1],
  grey: [128, 128, 128, 1],
  yellow: [255, 255, 0, 1],
  orange: [255, 165, 0, 1],
  green: [0, 128, 0, 1],
  blue: [0, 0, 255, 1],
  cyan: [0, 255, 255, 1]
};
const MAGENTA = [255, 0, 255, 1];
const cache = new Map();

const splitArguments = (text) => text.split(/[\s,/]+/).filter(Boolean);

function parseHex(digits) {
  const long = digits.length < 6 ? [...digits].map((d) => d + d).join('') : digits;
  const rgb = parseInt(long.slice(0, 6), 16);
  const alpha = long.length === 8 ? parseInt(long.slice(6), 16) / 255 : 1;
  return [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255, alpha];
}

function parseRgb(text) {
  const [r, g, b, a = 1] = splitArguments(text)
    .map((part, i) => (part.endsWith('%') ? parseFloat(part) * (i < 3 ? 2.55 : 0.01) : +part));
  return [r, g, b, a];
}

function parseHsl(text) {
  const [h, s, l, a = 1] = splitArguments(text).map(parseFloat);
  const hue = ((h % 360) + 360) % 360, light = l / 100, chroma = (s / 100) * Math.min(light, 1 - light);
  const channel = (n) => {
    const k = (n + hue / 30) % 12;
    return 255 * (light - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return [channel(0), channel(8), channel(4), a];
}

function parse(text) {
  if (text[0] === '#') return parseHex(text.slice(1));
  const [, kind, args] = /^(rgb|hsl)a?\(([^)]*)\)/.exec(text) || [];
  if (kind) return kind === 'rgb' ? parseRgb(args) : parseHsl(args);
  const named = NAMED[text.toLowerCase()];
  if (!named) globalThis.__native.log('colour? ' + text);
  return named || MAGENTA;
}

// a CSS colour as [r, g, b, a], 0 to 1
export function color(css) {
  const known = cache.get(css);
  if (known) return known;
  const [r, g, b, a] = parse(String(css).trim());
  const result = [r / 255, g / 255, b / 255, a];
  if (cache.size > 20000) cache.clear();
  cache.set(css, result);
  return result;
}
