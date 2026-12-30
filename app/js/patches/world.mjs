export default [
  {
    name: 'weather seed',
    find: 'setWeather(id, anchors = []) {',
    replace: 'setWeather(id, anchors = [], seed) {'
  },
  {
    name: 'weather seed to the clouds',
    find: 'this.cloudy.setAnchors(anchors);',
    replace: 'this.cloudy.setAnchors(anchors, seed);'
  },
  {
    name: 'view culling with reversed depth',
    find: 'fr.setFromProjectionMatrix(this._m4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse))',
    replace: 'fr.setFromProjectionMatrix(this._m4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), c.coordinateSystem, c.reversedDepth)'
  }
];
