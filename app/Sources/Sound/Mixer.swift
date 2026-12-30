// The part of Web Audio the game uses, so its own sound code runs here: the script sends commands (SoundCommands.swift),
// everything is mixed in blocks on the sound card's thread.
import AVFoundation

final class Mixer {
  private(set) var rate = 48000.0
  private(set) var nodes: [Int: SoundNode] = [:]
  private var recordings: [Int: Recording] = [:]
  private let output = GainNode(0), callout = CalloutTrack()
  private var engine: AVAudioEngine?
  private let lock = NSLock()

  private var block = 0, samplesLeft = 0  // the block being played, what is left of it
  private var blockAtLastCommand = 0, volume: Float = 1  // fades out when the script stands still
  private var record: [[Float]] = [[], []]

  init() { nodes[0] = output }

  var isPlaying: Bool { engine != nil }
  var time: Double { lock.withLock { SoundBlock(number: block, rate: rate).start } }

  func start(silent: Bool) {
    if engine != nil { return }
    let engine = AVAudioEngine(), cardRate = engine.outputNode.outputFormat(forBus: 0).sampleRate
    if cardRate > 0 { rate = cardRate }
    let format = AVAudioFormat(standardFormatWithSampleRate: rate, channels: 2)!
    let source = AVAudioSourceNode(format: format) { [unowned self] _, _, count, list in
      let channels = UnsafeMutableAudioBufferListPointer(list).map { $0.mData!.assumingMemoryBound(to: Float.self) }
      mix(channels[0], channels[1], Int(count))
      return noErr
    }
    engine.attach(source)
    engine.connect(source, to: engine.mainMixerNode, format: format)
    if silent { engine.mainMixerNode.outputVolume = 0 }
    do {
      try engine.start()
      self.engine = engine
    } catch { print("sound: \(error)") }
    // headphones plugged in or out: the engine stops by itself
    NotificationCenter.default.addObserver(forName: .AVAudioEngineConfigurationChange, object: engine, queue: .main) {
      [weak engine] _ in try? engine?.start()
    }
  }

  func add(_ recording: Recording, as id: Int) { lock.withLock { recordings[id] = recording } }

  // nil: stop speaking
  func speak(_ words: [Float]?) { lock.withLock { callout.play(words ?? []) } }

  func run(_ commands: UnsafePointer<Double>, count: Int) {
    lock.withLock {
      blockAtLastCommand = block
      for start in stride(from: 0, through: count - SoundCommand.length, by: SoundCommand.length) {
        run(SoundCommand(commands + start))
      }
    }
  }

  private func run(_ command: SoundCommand) {
    if command.operation == .create {
      nodes[command.node] = SoundNode.make(Int(command.a), command.node)
    } else if command.operation == .connect {
      if let node = nodes[command.node], let other = nodes[Int(command.a)] {
        connect(node, to: other, isParameter: command.b != 0)
      }
    } else if let node = nodes[command.node] {
      command.apply(to: node, recordings)
    }
  }

  private func connect(_ node: SoundNode, to other: SoundNode, isParameter: Bool) {
    node.outputs.append((other, isParameter))
    if isParameter { other.first.inputs.append(node) } else { other.inputs.append(node) }
  }

  // a sound that has ended goes, with the filters and gains only it used
  private func remove(_ node: SoundNode) {
    for (other, isParameter) in node.outputs {
      if isParameter {
        other.first.inputs.removeAll { $0 === node }
      } else {
        other.inputs.removeAll { $0 === node }
        if other.inputs.isEmpty && other !== output { remove(other) }
      }
    }
    node.outputs = []
    nodes[node.id] = nil
  }

  private func renderBlock() {
    output.render(SoundBlock(number: block, rate: rate))
    block += 1
    samplesLeft = SoundBlock.size
    for case let source as SourceNode in nodes.values where source.hasEnded { remove(source) }
  }

  private func mix(_ left: Samples, _ right: Samples, _ count: Int) {
    lock.withLock {
      for i in 0..<count {
        if samplesLeft == 0 { renderBlock() }
        let at = SoundBlock.size - samplesLeft
        samplesLeft -= 1
        let isStandingStill = Double(block - blockAtLastCommand) * Double(SoundBlock.size) > rate * 0.4
        volume += ((isStandingStill ? 0 : 1) - volume) * 0.0005
        let word = callout.next(rate)
        left[i] = clip(volume * clip(output.left[at]) + word)
        right[i] = clip(volume * clip(output.isStereo ? output.right[at] : output.left[at]) + word)
      }
    }
  }

  private func clip(_ sample: Float) -> Float { min(1, max(-1, sample)) }

  // MARK: for tests: mixes without the sound card, kept for a wav file

  func record(seconds: Double) {
    let count = Int(seconds * rate)
    var left = [Float](repeating: 0, count: count), right = left
    mix(&left, &right, count)
    record[0] += left
    record[1] += right
  }

  func saveRecord(to file: URL) {
    let count = AVAudioFrameCount(record[0].count)
    let format = AVAudioFormat(standardFormatWithSampleRate: rate, channels: 2)!
    let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: count)!
    buffer.frameLength = count
    for (i, channel) in record.enumerated() {
      channel.withUnsafeBufferPointer { buffer.floatChannelData![i].update(from: $0.baseAddress!, count: $0.count) }
    }
    record = [[], []]
    try? AVAudioFile(forWriting: file, settings: format.settings).write(from: buffer)
  }
}

// the spoken callout, and the one it cut off, faded out quickly
private final class CalloutTrack {
  private static let fadeTime = 0.008  // s
  private var words: [Float] = [], position = 0, cut: [Float] = [], cutPosition = 0, cutVolume: Float = 0

  func play(_ new: [Float]) {
    (cut, cutPosition, cutVolume) = (words, position, 1)
    (words, position) = (new, 0)
  }

  func next(_ rate: Double) -> Float {
    var sample: Float = 0
    if position < words.count {
      sample = words[position]
      position += 1
    }
    if cutVolume > 0 {
      if cutPosition < cut.count {
        sample += cut[cutPosition] * cutVolume
        cutPosition += 1
      }
      cutVolume -= Float(1 / (Self.fadeTime * rate))
    }
    return sample
  }
}
