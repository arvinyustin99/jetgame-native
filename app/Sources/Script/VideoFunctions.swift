import Foundation

func defineVideoFunctions() {
  native.answer("vidStart") {
    let file = Folders.videos.appendingPathComponent(($0.text(3) as NSString).lastPathComponent)
    renderer.video?.abort()
    renderer.video = VideoFile(renderer.device, width: $0.int(0), height: $0.int(1), framesPerSecond: $0.int(2), file,
      sound: $0.bytes(4).map { Array($0.bindMemory(to: Float.self)) } ?? [], soundRate: $0.int(5))
    return script(renderer.video != nil)
  }
  native.define("vidGrab") { renderer.video?.wantedPicture = $0.int(0) }
  native.answer("vidFull") { _ in script(renderer.video?.isBusy ?? false) }
  native.answer("vidState") { _ in script(Double((renderer.video?.state ?? .failed).rawValue)) }
  native.define("vidEnd") {
    if $0.flag(0) {
      renderer.video?.finish()
    } else {
      if renderer.video?.state == .working { renderer.video?.abort() }
      renderer.video = nil
    }
  }
}
