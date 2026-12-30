// The page of the menu layer: the game's own styles and pictures, nothing of its code.
import path from 'node:path';
import fs from 'node:fs';

const BACKGROUND = /^main_menu_background_\d+\.jpg$/;

export async function writeMenuPage({ web, page, folder, bundle }) {
  const template = fs.readFileSync(path.join(web, 'template.html'), 'utf8');
  const gameStyle = template.slice(template.indexOf('<style>') + '<style>'.length, template.indexOf('</style>'));
  const ownStyle = fs.readFileSync(path.join(page, 'page.css'), 'utf8');
  const script = await bundle(path.join(page, 'client.js'));
  fs.writeFileSync(
    path.join(folder, 'page.html'),
    `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${gameStyle}\n${ownStyle}</style></head>`
      + `<body><script>${script}</script></body></html>`
  );
  for (const picture of fs.readdirSync(path.join(web, 'assets')).filter((name) => BACKGROUND.test(name)))
    fs.copyFileSync(path.join(web, 'assets', picture), path.join(folder, picture));
}
