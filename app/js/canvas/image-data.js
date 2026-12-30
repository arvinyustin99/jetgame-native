export class ImageData {
  constructor(source, width, height) {
    if (typeof source === 'number') {
      this.width = source;
      this.height = width;
      this.data = new Uint8ClampedArray(source * width * 4);
    } else {
      this.data = source;
      this.width = width;
      this.height = height || source.length / 4 / width;
    }
    this.colorSpace = 'srgb';
  }
}
