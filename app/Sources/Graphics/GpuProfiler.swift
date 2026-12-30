// For tests: the time the graphics chip takes for each pass. Slows drawing down while it is on.
import Metal

final class GpuProfiler {
  private(set) var isOn = false
  private var times: [String: Double] = [:]  // ms
  private let lock = NSLock()

  func watch(_ commands: MTLCommandBuffer, _ name: String) {
    if name.isEmpty { return }
    commands.addCompletedHandler { [self] done in
      lock.withLock { times[name, default: 0] += (done.gpuEndTime - done.gpuStartTime) * 1000 }
    }
  }

  func report(continueProfiling: Bool) -> String {
    let finished = lock.withLock {
      defer { times = [:] }
      return times
    }
    isOn = continueProfiling
    return finished.map { "\($0): \(String(format: "%.1f", $1))" }.sorted().joined(separator: ", ")
  }
}
