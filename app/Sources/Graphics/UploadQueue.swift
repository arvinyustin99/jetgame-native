// Copies to the graphics chip, sent off together before the frame that needs them.
import Metal

final class UploadQueue {
  private let queue: MTLCommandQueue
  private var commands: MTLCommandBuffer?
  private var open: MTLBlitCommandEncoder?

  init(_ queue: MTLCommandQueue) { self.queue = queue }

  var encoder: MTLBlitCommandEncoder {
    if let open { return open }
    commands = queue.makeCommandBuffer()!
    open = commands!.makeBlitCommandEncoder()!
    return open!
  }

  func send() {
    open?.endEncoding()
    commands?.commit()
    open = nil
    commands = nil
  }
}
