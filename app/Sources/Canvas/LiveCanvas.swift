// What a canvas needs that is drawn anew all the time, such as the HUD.
import Metal

final class LiveCanvas {
  let grid: TileGrid, planner: TilePlanner, pictures: LivePictures, check = TileCheck()
  var inked: [Bool]  // tiles with something drawn since the last clear
  private var wiped: [Bool]  // tiles whose ink was cleared since the last finished picture

  init(_ canvas: Canvas) {
    grid = TileGrid(width: canvas.width, height: canvas.height)
    planner = TilePlanner(grid, exact: TileCheck.isOn)
    pictures = LivePictures(renderer.device, grid)
    inked = grid.all(true)
    wiped = inked
  }

  func mark(_ box: CGRect) {
    guard let area = grid.area(minX: box.minX, minY: box.minY, maxX: box.maxX, maxY: box.maxY) else { return }
    grid.forEach(in: area) { inked[$0] = true }
  }

  func forgetInk() {
    for tile in inked.indices where inked[tile] { wiped[tile] = true }
    inked = grid.all(false)
  }

  func endWholeDrawing() -> [Bool] {
    defer { wiped = grid.all(false) }
    return zip(inked, wiped).map { $0 || $1 }
  }

  func publish(_ memory: UnsafeRawPointer, _ changed: [Bool]) { pictures.publish(memory, changed) }
}

// Finished pictures in memory the graphics chip reads without a copy; while one is shown the next is filled.
final class LivePictures {
  private struct Picture {
    let buffer: MTLBuffer, texture: MTLTexture
    var stale: [Bool]
  }
  private let grid: TileGrid, rowBytes: Int
  private var pictures: [Picture], newest = 0
  private var shown: MTLTexture?
  private let lock = NSLock()

  init(_ device: MTLDevice, _ grid: TileGrid) {
    self.grid = grid
    let rowBytes = (grid.width * 4 + 255) & ~255
    self.rowBytes = rowBytes
    pictures = (0..<4).map { _ in
      let buffer = device.makeBuffer(length: rowBytes * grid.height, options: .storageModeShared)!
      let descriptor = MTLTextureDescriptor.texture2DDescriptor(
        pixelFormat: .rgba8Unorm, width: grid.width, height: grid.height, mipmapped: false)
      descriptor.storageMode = .shared
      descriptor.usage = .shaderRead
      let texture = buffer.makeTexture(descriptor: descriptor, offset: 0, bytesPerRow: rowBytes)!
      return Picture(buffer: buffer, texture: texture, stale: grid.all(true))
    }
  }

  var finished: MTLTexture? { lock.withLock { shown } }

  func publish(_ memory: UnsafeRawPointer, _ changed: [Bool]) {
    for i in pictures.indices { for tile in changed.indices where changed[tile] { pictures[i].stale[tile] = true } }
    newest = (newest + 1) % pictures.count
    let picture = pictures[newest], output = picture.buffer.contents()
    grid.forEachSpan(picture.stale) { span in
      for row in span.rows {
        memcpy(output + row * rowBytes + span.x * 4, memory + (row * grid.width + span.x) * 4, span.width * 4)
      }
    }
    pictures[newest].stale = grid.all(false)
    if TileCheck.isOn { TileCheck.compareCopy(output, rowBytes, memory, grid) }
    lock.withLock { shown = picture.texture }
  }
}
