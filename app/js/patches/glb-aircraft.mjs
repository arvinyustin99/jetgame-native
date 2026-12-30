// See-through bands drawn from both sides at once instead of back and front apart.
export default [
  {
    name: 'edge bands in one pass',
    find: 'const TRIM_BAND = new THREE.MeshBasicMaterial({',
    replace: 'const TRIM_BAND = new THREE.MeshBasicMaterial({ forceSinglePass: true,'
  }
];
