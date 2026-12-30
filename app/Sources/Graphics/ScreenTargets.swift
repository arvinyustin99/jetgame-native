// What the 3D view is drawn into: multisampled in tile memory, resolved into one picture.
import Metal

struct ScreenTargets {
  static let colorFormat = MTLPixelFormat.rgba8Unorm, depthFormat = MTLPixelFormat.depth32Float_stencil8
  let width: Int, height: Int, samples: Int
  let picture: MTLTexture, multisampled: MTLTexture?, depth: MTLTexture

  init(_ device: MTLDevice, width: Int, height: Int, samples: Int) {
    let texture = { (format: MTLPixelFormat, samples: Int, storage: MTLStorageMode, usage: MTLTextureUsage) in
      let descriptor = MTLTextureDescriptor.texture2DDescriptor(
        pixelFormat: format, width: width, height: height, mipmapped: false)
      if samples > 1 {
        descriptor.textureType = .type2DMultisample
        descriptor.sampleCount = samples
      }
      descriptor.storageMode = storage
      descriptor.usage = usage
      return device.makeTexture(descriptor: descriptor)!
    }
    self.width = width
    self.height = height
    self.samples = samples
    picture = texture(Self.colorFormat, 1, .private, [.renderTarget, .shaderRead])
    multisampled = samples > 1 ? texture(Self.colorFormat, samples, .memoryless, .renderTarget) : nil
    depth = texture(Self.depthFormat, samples, .memoryless, .renderTarget)
  }
}
