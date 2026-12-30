// A sound in memory, one channel.
import AVFoundation

struct Recording {
  let samples: [Float], rate: Double

  init(samples: [Float], rate: Double) {
    self.samples = samples
    self.rate = rate
  }

  // a sound file of any kind the Mac knows, its channels mixed
  init?(file data: Data) {
    let file = FileManager.default.temporaryDirectory.appendingPathComponent("jetline-sound-\(getpid())")
    defer { try? FileManager.default.removeItem(at: file) }
    try? data.write(to: file)
    guard let audio = try? AVAudioFile(forReading: file), audio.length > 0, audio.length < 40_000_000,
      let buffer = AVAudioPCMBuffer(pcmFormat: audio.processingFormat, frameCapacity: AVAudioFrameCount(audio.length)),
      (try? audio.read(into: buffer)) != nil, let channels = buffer.floatChannelData
    else { return nil }
    let count = Int(audio.processingFormat.channelCount)
    samples = (0..<Int(buffer.frameLength)).map { i in
      (0..<count).reduce(Float(0)) { $0 + channels[$1][i] / Float(count) }
    }
    rate = audio.processingFormat.sampleRate
  }
}
