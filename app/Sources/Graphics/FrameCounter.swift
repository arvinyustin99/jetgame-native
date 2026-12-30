// Which frame is being made, and which one the graphics chip has finished: memory in use by a frame must not change.
import Foundation

final class FrameCounter {
  private(set) var current: UInt64 = 1
  private var finished: UInt64 = 0
  private let lock = NSLock()

  func isInUse(_ frame: UInt64) -> Bool { frame == current || lock.withLock { frame > finished } }
  func finish(_ frame: UInt64) { lock.withLock { finished = frame } }
  func next() { current += 1 }
}
