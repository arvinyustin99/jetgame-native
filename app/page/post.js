// Messages to the game (js/pages/page-messages.js).
export const post = (message) => webkit.messageHandlers.j.postMessage(JSON.stringify(message));
export const elementByNumber = (number) => document.querySelector(`[data-u="${number}"]`);
