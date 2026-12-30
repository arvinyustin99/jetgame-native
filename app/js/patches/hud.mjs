export default [
  {
    name: 'HUD behind-camera test for reversed depth',
    find: 'if (v.z > 1 || v.z < -1) return null;',
    replace: 'if (v.z > 1 || v.z < 0) return null;'
  }
];
