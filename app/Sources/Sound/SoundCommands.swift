// The commands of js/sound/commands.js: an operation, a node, up to four numbers.
enum SoundOperation: Int {
  case create, type, connect, value, setAt, exponentialRamp, linearRamp, approach, start, stop, recording
}

struct SoundCommand {
  static let length = 6
  let operation: SoundOperation, node: Int, a: Double, b: Double, c: Double, d: Double

  init(_ numbers: UnsafePointer<Double>) {
    operation = SoundOperation(rawValue: Int(numbers[0]))!
    node = Int(numbers[1])
    (a, b, c, d) = (numbers[2], numbers[3], numbers[4], numbers[5])
  }

  func apply(to node: SoundNode, _ recordings: [Int: Recording]) {
    let parameter = a == 0 ? node.first : node.second
    switch operation {
    case .create, .connect: break  // the mixer's
    case .type: node.type = Int(a)
    case .value: parameter.set(b)
    case .setAt: parameter.changes.append(.set(b, at: c))
    case .exponentialRamp: parameter.changes.append(.exponentialRamp(to: b, at: c))
    case .linearRamp: parameter.changes.append(.linearRamp(to: b, at: c))
    case .approach: if b.isFinite { parameter.changes.append(.approach(b, from: c, timeConstant: d)) }
    case .start: (node as? SourceNode)?.start(at: a, offset: b)
    case .stop: (node as? SourceNode)?.stopTime = a
    case .recording: (node as? RecordingNode)?.use(recordings[Int(a)], loopStart: b != 0 ? c : nil)
    }
  }
}
