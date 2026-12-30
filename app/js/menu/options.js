// The Mac app's own choices on the options list.
import { Store } from '../../../web/src/store.js';

const $ = (selector) => document.querySelector(selector);
const OPTIONS = [
  ['opt-auto', 'Autopilot flies the whole flight'],
  ['opt-saver', 'Saver graphics (30 pictures a second)'],
  ['opt-asaver', 'Saver by itself when hot or on battery'],
  ['opt-away', 'Pause when switch to other window']
];

$('.opts').insertAdjacentHTML(
  'beforeend',
  OPTIONS.map(([id, text]) => `<label><input type="checkbox" id="${id}"> ${text}</label>`).join('')
);
$('#opt-quality').parentNode.style.display = 'none'; // the Mac version draws at full quality; Saver is its lighter setting

export function connectOptions(app, updateSaver) {
  const bind = (id, name, save) => {
    const box = $(id);
    box.checked = app[name];
    box.addEventListener('change', () => {
      app[name] = box.checked;
      save(box.checked);
      updateSaver();
    });
  };
  app.auto = !!Store.get('macAuto', false);
  bind('#opt-auto', 'auto', (on) => Store.set('macAuto', on));
  bind('#opt-saver', 'saverPick', (on) => localStorage.setItem('native-saver', on ? '1' : ''));
  bind('#opt-asaver', 'autoSaver', (on) => localStorage.setItem('native-auto-saver', on ? '1' : '0'));
  bind('#opt-away', 'pauseAway', (on) => localStorage.setItem('native-pause-away', on ? '1' : '0'));
}
