// "Browser" and its folders in the Mac app's words.
const folder = {
  name: 'saves folder',
  find: /(this|the) browser's saves folder/g,
  replace: 'the saves folder of the Mac app'
};

export const savesWording = [folder];
export const exitWording = [folder];
export const savesPanelWording = [
  {
    name: 'exit text',
    find: /this browser's private <b>saves<\/b> folder \(writing[^)]*\)/g,
    replace: 'the <b>saves</b> folder of the Mac app'
  },
  folder,
  { name: 'place of the saves', find: /'game folder' : 'browser'/g, replace: "'game folder' : 'saves folder'" }
];
