// Texts of the game's pages that speak of a browser, in the Mac app's words.
const $ = (selector) => document.querySelector(selector);
const setText = (selector, text) => {
  const el = $(selector);
  if (el) el.textContent = text;
};

for (const note of document.querySelectorAll('#menu .note'))
  if (/Music files load/.test(note.textContent))
    note.innerHTML = 'The Mac version has its own music, one piece for each part of the flight.'
      + '<span id="music-status" style="display:none"></span>';
for (const heading of document.querySelectorAll('.sv-h')) heading.textContent = 'Saves';

setText('.acnote', 'Free Flight and Scenario Mode fly the type picked here. '
  + 'Pilot Mode flies the type shown on the departure board.');
setText('#liv-editor .note', 'Saved on this Mac only. The 3D aircraft updates as you edit.');
setText('#exit p', 'Save your career, flight log and liveries first? A new save goes into the saves folder of the Mac app. '
  + 'The next time you start, the game loads it again.');
setText('#records .foot', 'Saves are JSON files named saves_YYYYMMDD_HHMMSS_mmm.json in '
  + 'Library/Application Support/JetlineNative/saves. "Save & exit" and "Save now" write one. '
  + 'When the game starts it loads the newest one.');
