// The nodes of Web Audio the game uses. Each fills blocks of 128 samples from what is connected to it.
import Foundation

struct SoundBlock {
  static let size = 128
  let number: Int, rate: Double
  var duration: Double { Double(Self.size) / rate }
  var start: Double { Double(number) * duration }
  var end: Double { start + duration }
}

typealias Samples = UnsafeMutablePointer<Float>
private func makeSamples() -> Samples {
  let samples = Samples.allocate(capacity: SoundBlock.size)
  samples.initialize(repeating: 0, count: SoundBlock.size)
  return samples
}

class SoundNode {
  // first and second: the two parameters the script knows; what they mean differs per node
  let id: Int, first: SoundParameter, second: SoundParameter
  var type = 0
  var inputs: [SoundNode] = []
  var outputs: [(node: SoundNode, isParameter: Bool)] = []
  let left = makeSamples(), right = makeSamples()
  var isStereo = false
  private var rendered = -1

  init(_ id: Int, _ first: Double, _ second: Double = 0) {
    self.id = id
    self.first = SoundParameter(first)
    self.second = SoundParameter(second)
  }

  deinit {
    left.deallocate()
    right.deallocate()
  }

  static func make(_ kind: Int, _ id: Int) -> SoundNode {
    switch kind {
    case 0: return GainNode(id)
    case 1: return OscillatorNode(id)
    case 2: return FilterNode(id)
    case 3: return RecordingNode(id)
    case 4: return PannerNode(id)
    default: return CompressorNode(id)
    }
  }

  final func render(_ block: SoundBlock) {
    if rendered == block.number { return }
    rendered = block.number
    addInputs(block)
    process(block)
  }

  func process(_ block: SoundBlock) {}

  func addInputs(_ block: SoundBlock) {
    for input in inputs { input.render(block) }
    isStereo = inputs.contains { $0.isStereo }
    left.update(repeating: 0, count: SoundBlock.size)
    if isStereo { right.update(repeating: 0, count: SoundBlock.size) }
    for input in inputs {
      add(input.left, to: left)
      if isStereo { add(input.isStereo ? input.right : input.left, to: right) }
    }
  }

  fileprivate final func add(_ samples: Samples, to sum: Samples) {
    for i in 0..<SoundBlock.size { sum[i] += samples[i] }
  }

  fileprivate final func scale(_ i: Int, by gain: Float) {
    left[i] *= gain
    if isStereo { right[i] *= gain }
  }
}

// a node whose first parameter can be moved by other sounds
class ModulatedNode: SoundNode {
  fileprivate let modulation = makeSamples()
  deinit { modulation.deallocate() }

  // false when nothing is connected
  fileprivate final func renderModulation(_ block: SoundBlock) -> Bool {
    if first.inputs.isEmpty { return false }
    modulation.update(repeating: 0, count: SoundBlock.size)
    for input in first.inputs {
      input.render(block)
      add(input.left, to: modulation)
    }
    return true
  }
}

final class GainNode: ModulatedNode {
  init(_ id: Int) { super.init(id, 1) }

  override func process(_ block: SoundBlock) {
    let start = Float(first.value(at: block.start)), end = Float(first.value(at: block.end))
    let step = (end - start) / Float(SoundBlock.size), isModulated = renderModulation(block)
    for i in 0..<SoundBlock.size { scale(i, by: start + step * Float(i) + (isModulated ? modulation[i] : 0)) }
  }
}

// a sound of its own, between a start and an end
class SourceNode: ModulatedNode {
  var startTime = Double.infinity, stopTime = Double.infinity
  private(set) var hasEnded = false
  fileprivate var phase = 0.0

  func start(at time: Double, offset: Double) { if startTime == .infinity { startTime = time } }

  override final func addInputs(_ block: SoundBlock) {}

  override final func process(_ block: SoundBlock) {
    if block.end <= startTime || hasEnded {
      left.update(repeating: 0, count: SoundBlock.size)
      return
    }
    let from = max(0, Int((startTime - block.start) * block.rate))
    let to = min(SoundBlock.size, max(0, Int(min((stopTime - block.start) * block.rate, 1e6))))
    for i in 0..<SoundBlock.size where i < from || i >= to { left[i] = 0 }
    fill(from..<max(from, to), block)
    if block.end >= stopTime { hasEnded = true }
  }

  fileprivate func fill(_ range: Range<Int>, _ block: SoundBlock) {}
}

// frequency, detune (cents)
final class OscillatorNode: SourceNode {
  init(_ id: Int) { super.init(id, 440) }

  override fileprivate func fill(_ range: Range<Int>, _ block: SoundBlock) {
    let isModulated = renderModulation(block), start = frequency(block.start), end = frequency(block.end)
    for i in range {
      let shift = isModulated ? Double(modulation[i]) : 0
      let step = min(max(start + (end - start) * Double(i) / Double(SoundBlock.size) + shift, 0), block.rate / 2) / block.rate
      left[i] = Float(wave(step))
      phase += step
      if phase >= 1 { phase -= 1 }
    }
  }

  private func frequency(_ time: Double) -> Double {
    let detune = second.value(at: time)
    return first.value(at: time) * (detune == 0 ? 1 : pow(2, detune / 1200))
  }

  private func wave(_ step: Double) -> Double {
    let half = (phase + 0.5).truncatingRemainder(dividingBy: 1)
    switch type {
    case 0: return sin(2 * .pi * phase)
    case 1: return (phase < 0.5 ? 1 : -1) + smoothJump(phase, step) - smoothJump(half, step)  // square
    case 2: return 2 * half - 1 - smoothJump(half, step)  // sawtooth
    default: return phase < 0.25 ? 4 * phase : phase < 0.75 ? 2 - 4 * phase : 4 * phase - 4  // triangle
    }
  }

  // rounds a jump, which would sound harsh
  private func smoothJump(_ phase: Double, _ step: Double) -> Double {
    if step <= 0 { return 0 }
    if phase < step {
      let t = phase / step
      return t + t - t * t - 1
    }
    if phase > 1 - step {
      let t = (phase - 1) / step
      return t * t + t + t + 1
    }
    return 0
  }
}

// playback rate
final class RecordingNode: SourceNode {
  private var recording = Recording(samples: [], rate: 48000), loopStart: Double?  // s; nil: played once
  init(_ id: Int) { super.init(id, 1) }

  func use(_ recording: Recording?, loopStart: Double?) {
    if let recording { self.recording = recording }
    self.loopStart = loopStart
  }

  override func start(at time: Double, offset: Double) {
    if startTime != .infinity { return }
    super.start(at: time, offset: offset)
    phase = max(0, offset) * recording.rate
    if phase >= Double(recording.samples.count) { phase = 0 }
  }

  override fileprivate func fill(_ range: Range<Int>, _ block: SoundBlock) {
    let samples = recording.samples, length = Double(samples.count)
    if samples.isEmpty { return }
    let step = first.value(at: block.start) * recording.rate / block.rate
    for i in range {
      if phase >= length {
        guard let loopStart else {
          left[i] = 0
          continue
        }
        phase = loopStart * recording.rate + (phase - length)
      }
      let index = Int(phase), here = samples[index]
      let next = index + 1 < samples.count ? samples[index + 1] : loopStart.map { samples[Int($0 * recording.rate)] } ?? 0
      left[i] = here + (next - here) * Float(phase - Double(index))
      phase += step
    }
  }
}

// frequency, Q; low pass (type 0) or band pass; one channel, as every filter of the game is
final class FilterNode: SoundNode {
  private var input = (0.0, 0.0), output = (0.0, 0.0)  // the last two samples
  init(_ id: Int) { super.init(id, 350, 1) }

  override func process(_ block: SoundBlock) {
    let angle = 2 * .pi * min(max(first.value(at: block.start), 1), block.rate * 0.499) / block.rate
    let q = second.value(at: block.start), isLowPass = type == 0, cosine = cos(angle)
    let alpha = isLowPass ? sin(angle) / (2 * pow(10, q / 20)) : sin(angle) / (2 * max(q, 1e-4))
    let scale = 1 + alpha
    let b0 = (isLowPass ? (1 - cosine) / 2 : alpha) / scale, b1 = (isLowPass ? 1 - cosine : 0) / scale
    let b2 = (isLowPass ? (1 - cosine) / 2 : -alpha) / scale
    let a1 = -2 * cosine / scale, a2 = (1 - alpha) / scale
    for i in 0..<SoundBlock.size {
      let x = Double(left[i]), y = b0 * x + b1 * input.0 + b2 * input.1 - a1 * output.0 - a2 * output.1
      input = (x, input.0)
      output = (abs(y) < 1e-20 ? 0 : y, output.0)
      left[i] = Float(y)
    }
    isStereo = false
  }
}

// -1 left ... 1 right
final class PannerNode: SoundNode {
  init(_ id: Int) { super.init(id, 0) }

  override func process(_ block: SoundBlock) {
    let angle = (min(1, max(-1, first.value(at: block.start))) + 1) / 2 * .pi / 2
    let toLeft = Float(cos(angle)), toRight = Float(sin(angle))
    for i in 0..<SoundBlock.size {
      right[i] = left[i] * toRight
      left[i] *= toLeft
    }
    isStereo = true
  }
}

// threshold (dB), ratio; a soft knee and the make-up gain of browsers
final class CompressorNode: SoundNode {
  private static let knee = 30.0, attack = 0.003, release = 0.25, step = 4
  private var gain = 1.0
  init(_ id: Int) { super.init(id, 1) }

  override func process(_ block: SoundBlock) {
    let threshold = first.value(at: block.start), slope = 1 / max(1, second.value(at: block.start)) - 1, knee = Self.knee
    let curve = { (level: Double) -> Double in
      let over = level - threshold
      if over <= 0 { return level }
      if over < knee { return level + slope * over * over / (2 * knee) }
      return threshold + knee + slope * knee / 2 + (over - knee) * (slope + 1)
    }
    let makeUp = pow(10, -curve(0) / 20 * 0.6), quietest = Float(pow(10, threshold / 20))
    let speed = { (time: Double) in min(1, Double(Self.step) * (1 - exp(-1 / (time * block.rate)))) }
    let down = speed(Self.attack), up = speed(Self.release)
    for start in stride(from: 0, to: SoundBlock.size, by: Self.step) {
      let range = start..<start + Self.step
      var peak: Float = 0
      for i in range { peak = max(peak, abs(left[i]), isStereo ? abs(right[i]) : 0) }
      var goal = 1.0
      if peak > quietest {
        let level = 20 * log10(Double(peak))
        goal = pow(10, (curve(level) - level) / 20)
      }
      gain += (goal - gain) * (goal < gain ? down : up)
      for i in range { scale(i, by: Float(gain * makeUp)) }
    }
  }
}
