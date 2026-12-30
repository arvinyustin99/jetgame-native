// Callouts in the Mac's voice: recorded ones start at once and cut the one before; anything else is spoken live.
import AVFoundation

final class Speech {
  private let live = AVSpeechSynthesizer(), voice = Voice()

  func prepare(_ text: String, _ style: Voice.Style) { voice.record(text, style, rate: mixer.rate) }

  // empty: be quiet
  func say(_ text: String, _ style: Voice.Style) {
    let words = voice.recording(of: text)
    if Options.isTest {
      if !text.isEmpty { print("says: \(text)\(words == nil ? "" : " (recorded)")") }
      if !Options.mixesSoundItself { return }
    }
    live.stopSpeaking(at: .immediate)
    if text.isEmpty {
      mixer.speak(nil)
    } else if let words, Options.mixesSoundItself || mixer.isPlaying {
      mixer.speak(words)
      music.dip(for: Double(words.count) / mixer.rate)
    } else if !Options.isTest {
      live.speak(style.utterance(text))
    }
  }
}

// records callouts one after another, away from the main thread, while the flight loads
final class Voice {
  struct Style {
    let rate: Double, pitch: Double, volume: Double

    func utterance(_ text: String) -> AVSpeechUtterance {
      let utterance = AVSpeechUtterance(string: text)
      let speed = AVSpeechUtteranceDefaultSpeechRate * Float(1 + (rate - 1) * 0.5)
      utterance.rate = min(AVSpeechUtteranceMaximumSpeechRate, speed)
      utterance.pitchMultiplier = Float(pitch)
      utterance.volume = Float(volume)
      utterance.voice = AVSpeechSynthesisVoice(language: "en-US")
      return utterance
    }
  }
  private var recordings: [String: [Float]] = [:]
  private let lock = NSLock(), queue = DispatchQueue(label: "voice", qos: .userInitiated)

  func recording(of text: String) -> [Float]? { lock.withLock { recordings[text] } }

  func record(_ text: String, _ style: Style, rate: Double) {
    queue.async { [self] in
      let fullVolume = Style(rate: style.rate, pitch: style.pitch, volume: 1)
      guard let spoken = speak(fullVolume.utterance(text)) else { return }  // spoken live
      let words = fit(spoken, rate: rate, volume: Float(style.volume))
      if let words { lock.withLock { recordings[text] = words } }
    }
  }

  private func speak(_ utterance: AVSpeechUtterance) -> Recording? {
    let synthesizer = AVSpeechSynthesizer(), done = DispatchSemaphore(value: 0)
    var samples: [Float] = [], rate = 22050.0
    synthesizer.write(utterance) { buffer in
      guard let buffer = buffer as? AVAudioPCMBuffer, buffer.frameLength > 0 else {
        done.signal()
        return
      }
      rate = buffer.format.sampleRate
      let count = Int(buffer.frameLength)
      if let floats = buffer.floatChannelData {
        samples += UnsafeBufferPointer(start: floats[0], count: count)
      } else if let whole = buffer.int16ChannelData {
        samples += UnsafeBufferPointer(start: whole[0], count: count).map { Float($0) / 32768 }
      }
    }
    return done.wait(timeout: .now() + 8) == .success ? Recording(samples: samples, rate: rate) : nil
  }

  // without the silence round it, at the mixer's rate
  private func fit(_ spoken: Recording, rate: Double, volume: Float) -> [Float]? {
    let samples = spoken.samples
    guard let first = samples.firstIndex(where: { abs($0) > 0.004 }),
      let last = samples.lastIndex(where: { abs($0) > 0.002 })
    else { return nil }
    let step = spoken.rate / rate
    return (0..<Int(Double(last - first) / step)).map { i in
      let place = Double(first) + Double(i) * step, index = Int(place), next = min(index + 1, samples.count - 1)
      return volume * (samples[index] + (samples[next] - samples[index]) * Float(place - Double(index)))
    }
  }
}
