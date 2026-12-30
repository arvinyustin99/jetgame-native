// The original music: one looping piece at a time, faded in and out, and quieter while a callout is spoken.
import AVFoundation

final class MusicPlayer {
  private static let loudness: Float = 0.225, fadeIn = 2.0, fadeOut = 1.6  // s
  private static let dip: Float = 0.4, dipFade = 0.12, riseFade = 0.7  // while the voice speaks
  private(set) var current = ""
  private var players: [String: AVAudioPlayer] = [:], volume: Float = 1
  private var dippedUntil = Date.distantPast

  var isPlaying: Bool { players[current]?.isPlaying ?? false }

  func setVolume(_ new: Double) {
    volume = Float(max(0, min(4, new)))
    players[current]?.setVolume(playerVolume, fadeDuration: 0.2)
  }

  // empty: silence
  func play(_ piece: String) {
    if Options.testScript != nil {
      print("music: \(piece.isEmpty ? "quiet" : piece)")
      return
    }
    fadeOutCurrent()
    current = piece
    guard let player = player(piece) else { return }
    player.play()
    player.setVolume(playerVolume, fadeDuration: Self.fadeIn)
  }

  // a callout of this length starts now
  func dip(for seconds: Double) {
    dippedUntil = Date(timeIntervalSinceNow: seconds)
    players[current]?.setVolume(playerVolume, fadeDuration: Self.dipFade)
    DispatchQueue.main.asyncAfter(deadline: .now() + seconds + 0.05) { [self] in
      if dippedUntil > Date() { return }  // another callout came
      players[current]?.setVolume(playerVolume, fadeDuration: Self.riseFade)
    }
  }

  private var playerVolume: Float { min(1, Self.loudness * volume) * (dippedUntil > Date() ? Self.dip : 1) }

  private func fadeOutCurrent() {
    guard let player = players[current] else { return }
    let piece = current
    player.setVolume(0, fadeDuration: Self.fadeOut)
    DispatchQueue.main.asyncAfter(deadline: .now() + Self.fadeOut + 0.1) { [self] in
      if current == piece { return }
      player.stop()
      player.currentTime = 0
    }
  }

  private func player(_ piece: String) -> AVAudioPlayer? {
    if piece.isEmpty { return nil }
    if let known = players[piece] { return known }
    let player = try? AVAudioPlayer(contentsOf: Folders.music.appendingPathComponent("music_\(piece).m4a"))
    player?.numberOfLoops = -1
    player?.volume = 0
    player?.prepareToPlay()
    players[piece] = player
    return player
  }
}
