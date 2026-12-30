// Base64 read by the Mac instead of a loop over characters.
export default [
  {
    name: 'fast base64',
    find: /const (?:bin|b) = atob\(s\), u = new Uint8Array\((?:bin|b)\.length\);[^}]*?return u;/,
    replace: 'return __unb64(s);'
  }
];
