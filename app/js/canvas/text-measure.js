const cache = new Map();

export function measure(font, text, spacing = 0) {
  const key = font + '|' + spacing + '|' + text, known = cache.get(key);
  if (known) return known;
  const [width, ascent, descent] = globalThis.__native.measure(font, text, spacing);
  const metrics = {
    width,
    actualBoundingBoxLeft: 0,
    actualBoundingBoxRight: width,
    actualBoundingBoxAscent: ascent * 0.78,
    actualBoundingBoxDescent: descent * 0.5,
    fontBoundingBoxAscent: ascent,
    fontBoundingBoxDescent: descent
  };
  if (cache.size > 5000) cache.clear();
  cache.set(key, metrics);
  return metrics;
}
