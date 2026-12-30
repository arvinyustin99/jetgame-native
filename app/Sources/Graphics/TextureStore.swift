// The game's textures. Every upload goes through a staging buffer; rows keep WebGL's order (row 0 = bottom).
import Metal

enum TextureKind: Int {
  case flat, volume, array, cube

  var metal: MTLTextureType {
    switch self {
    case .flat: return .type2D
    case .volume: return .type3D
    case .array: return .type2DArray
    case .cube: return .typeCube
    }
  }
}

final class GameTexture {
  let metal: MTLTexture, format: Int, kind: TextureKind, bytes: Int
  var lastFrame: UInt64 = 0

  init(_ metal: MTLTexture, format: Int, kind: TextureKind, bytes: Int) {
    self.metal = metal
    self.format = format
    self.kind = kind
    self.bytes = bytes
  }
}

struct UploadTarget {
  let texture: Int, level: Int, origin: MTLOrigin, size: MTLSize
}

final class TextureStore {
  private(set) var bytes = 0
  private let device: MTLDevice, uploads: UploadQueue
  private var textures: [Int: GameTexture] = [:]

  init(_ device: MTLDevice, _ uploads: UploadQueue) {
    self.device = device
    self.uploads = uploads
  }

  subscript(id: Int) -> GameTexture? { textures[id] }

  func create(_ id: Int, kind: TextureKind, format: Int, _ size: MTLSize, levels: Int) {
    let (pixelFormat, pixelBytes) = WebGL.pixelFormat(format), descriptor = MTLTextureDescriptor()
    descriptor.textureType = kind.metal
    descriptor.pixelFormat = pixelFormat
    descriptor.width = max(1, size.width)
    descriptor.height = max(1, size.height)
    if kind == .volume { descriptor.depth = size.depth }
    if kind == .array { descriptor.arrayLength = size.depth }
    let longest = max(size.width, size.height, kind == .volume ? size.depth : 1)
    descriptor.mipmapLevelCount = max(1, min(levels, 1 + Int(log2(Double(longest)))))
    descriptor.storageMode = .private
    descriptor.usage = kind == .flat ? [.shaderRead, .renderTarget] : .shaderRead

    let thirds = descriptor.mipmapLevelCount > 1 ? 4 : 3  // smaller copies take a third more
    let total = size.width * size.height * size.depth * pixelBytes * thirds / 3
    textures[id] = GameTexture(device.makeTexture(descriptor: descriptor)!, format: format, kind: kind, bytes: total)
    bytes += total
  }

  func remove(_ id: Int) {
    if let texture = textures.removeValue(forKey: id) { bytes -= texture.bytes }
  }

  func makeMipmaps(_ id: Int) {
    if let texture = textures[id], texture.metal.mipmapLevelCount > 1 {
      uploads.encoder.generateMipmaps(for: texture.metal)
    }
  }

  func upload(
    _ pixels: UnsafeRawBufferPointer, _ layout: PixelLayout, to target: UploadTarget, flip: Bool, premultiply: Bool
  ) {
    let size = target.size
    guard let texture = textures[target.texture], size.width > 0, size.height > 0 else { return }
    let staging = Staging(device, texture, size)
    for slice in 0..<size.depth {
      for row in 0..<size.height {
        let from = layout.offset(row: flip ? size.height - 1 - row : row, slice: slice, size)
        if from + size.width * layout.pixelBytes > pixels.count { continue }
        let output = staging.row(row, slice)
        layout.convert(pixels.baseAddress! + from, to: output, count: size.width, texture)
        if premultiply && staging.pixelBytes == 4 { premultiplyAlpha(output, count: size.width) }
      }
    }
    copy(staging, to: texture, target)
  }

  func upload(_ canvas: Canvas, to target: UploadTarget, flip: Bool, premultiply: Bool) {
    guard let texture = textures[target.texture] else { return }
    let staging = Staging(device, texture, target.size), count = min(target.size.width, canvas.width)
    for row in 0..<min(target.size.height, canvas.height) {
      let input = canvas.row(flip ? canvas.height - 1 - row : row)
      let output = staging.row(row, 0).assumingMemoryBound(to: UInt8.self), channels = staging.pixelBytes
      if channels == 4 && premultiply {
        memcpy(output, input, count * 4)
      } else if channels == 4 {
        for i in 0..<count { dividePixelByAlpha(input + i * 4, output + i * 4) }
      } else {
        for i in 0..<count { for channel in 0..<channels { output[i * channels + channel] = input[i * 4 + channel] } }
      }
    }
    copy(staging, to: texture, target)
  }

  private func copy(_ staging: Staging, to texture: GameTexture, _ target: UploadTarget) {
    let origin = target.origin, size = target.size, sliceBytes = staging.rowBytes * size.height
    if texture.kind == .volume {
      uploads.encoder.copy(
        from: staging.buffer, sourceOffset: 0, sourceBytesPerRow: staging.rowBytes, sourceBytesPerImage: sliceBytes,
        sourceSize: size, to: texture.metal, destinationSlice: 0, destinationLevel: target.level,
        destinationOrigin: origin)
      return
    }
    for slice in 0..<size.depth {
      uploads.encoder.copy(
        from: staging.buffer, sourceOffset: slice * sliceBytes, sourceBytesPerRow: staging.rowBytes,
        sourceBytesPerImage: sliceBytes, sourceSize: MTLSize(width: size.width, height: size.height, depth: 1),
        to: texture.metal, destinationSlice: origin.z + slice, destinationLevel: target.level,
        destinationOrigin: MTLOrigin(x: origin.x, y: origin.y, z: 0))
    }
  }
}

private struct Staging {
  let buffer: MTLBuffer, pixelBytes: Int, rowBytes: Int, rows: Int

  init(_ device: MTLDevice, _ texture: GameTexture, _ size: MTLSize) {
    pixelBytes = WebGL.pixelFormat(texture.format).bytes
    rowBytes = (size.width * pixelBytes + 255) & ~255
    rows = size.height
    buffer = device.makeBuffer(length: rowBytes * rows * size.depth, options: .storageModeShared)!
  }

  func row(_ row: Int, _ slice: Int) -> UnsafeMutableRawPointer { buffer.contents() + (slice * rows + row) * rowBytes }
}
