export const SYS = 'system-ui', MONO = '"SF Mono"';
export const TEXT = '#eef4f8', CYAN = '#5fe6ff', MAGENTA = '#ff5ce1', AMBER = '#ffcf3a', GREEN = '#6dff9c', RED = '#ff6a6a';
export const DARK_CARD = 'rgba(8,16,24,.86)';
export const LABEL = `400 10px ${SYS}`, VALUE = `700 18px ${MONO}`;

export const $ = (selector) => document.querySelector(selector);
export const isShown = (el) => el && !el.classList.contains('hidden');
export const percent = (text) => parseFloat(text) || 0;
