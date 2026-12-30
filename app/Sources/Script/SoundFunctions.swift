import Foundation

let mixer = Mixer()
let music = MusicPlayer()
let speech = Speech()

func defineSoundFunctions() {
  native.set("audio", script(Options.hasSound))
  native.define("music") { music.play($0.text(0)) }
  native.define("musicVol") { music.setVolume($0.number(0)) }

  native.answer("audStart") { _ in
    if !Options.mixesSoundItself { mixer.start(silent: Options.isSilent) }
    return script(mixer.rate)
  }
  native.answer("audTime") { _ in script(mixer.time) }
  native.define("audRun") {
    mixer.run($0.bytes(0)!.baseAddress!.assumingMemoryBound(to: Double.self), count: $0.int(1))
  }
  native.define("audBuf") {
    mixer.add(Recording(samples: Array($0.bytes(1)!.bindMemory(to: Float.self)), rate: $0.number(2)), as: $0.int(0))
  }
  native.answer("audDecode") {
    guard let file = $0.bytes(0), let recording = Recording(file: Data(file)) else { return null }
    return script([script(recording.samples.withUnsafeBytes { Data($0) }), script(recording.rate)])
  }

  native.define("say") { speech.say($0.text(0), Voice.Style(rate: $0.number(1), pitch: $0.number(2), volume: $0.number(3))) }
  native.define("sayPrepare") {
    speech.prepare($0.text(0), Voice.Style(rate: $0.number(1), pitch: $0.number(2), volume: $0.number(3)))
  }

  // for tests
  native.define("audRender") { mixer.record(seconds: $0.number(0)) }
  native.define("audSave") { mixer.saveRecord(to: Folders.output.appendingPathComponent($0.text(0) + ".wav")) }
  native.answer("audNodes") { _ in script(Double(mixer.nodes.count)) }
}
