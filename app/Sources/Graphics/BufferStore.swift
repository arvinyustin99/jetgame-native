// The game's vertex and index buffers.
import Metal

final class GameBuffer {
  fileprivate(set) var memory: MTLBuffer?
  fileprivate(set) var size = 0
  var lastFrame: UInt64 = 0
}

final class BufferStore {
  private(set) var bytes = 0
  private let device: MTLDevice, frames: FrameCounter
  private var buffers: [Int: GameBuffer] = [:]

  init(_ device: MTLDevice, _ frames: FrameCounter) {
    self.device = device
    self.frames = frames
  }

  subscript(id: Int) -> GameBuffer? { buffers[id] }

  func create(_ id: Int, from source: UnsafeRawPointer?, count: Int) {
    let buffer = buffers[id] ?? GameBuffer()
    buffers[id] = buffer
    bytes += count - buffer.size
    if buffer.memory == nil || buffer.memory!.length < count || frames.isInUse(buffer.lastFrame) {
      replaceMemory(of: buffer, length: max(count, 16))
    }
    buffer.size = count
    if let source { memcpy(buffer.memory!.contents(), source, count) }
  }

  func change(_ id: Int, at offset: Int, from source: UnsafeRawPointer, count: Int) {
    guard let buffer = buffers[id], let old = buffer.memory, offset + count <= old.length, count > 0 else { return }
    if frames.isInUse(buffer.lastFrame) {
      replaceMemory(of: buffer, length: old.length)
      if count < buffer.size { memcpy(buffer.memory!.contents(), old.contents(), buffer.size) }
    }
    memcpy(buffer.memory!.contents() + offset, source, count)
  }

  func remove(_ id: Int) {
    if let buffer = buffers.removeValue(forKey: id) { bytes -= buffer.size }
  }

  private func replaceMemory(of buffer: GameBuffer, length: Int) {
    buffer.memory = device.makeBuffer(length: length, options: .storageModeShared)!
    buffer.lastFrame = 0
  }
}
