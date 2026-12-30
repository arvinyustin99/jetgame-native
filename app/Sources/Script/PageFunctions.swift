import AppKit

private(set) var pages: MenuPages?

// messages from the pages wait until the game's script is there
func startPages(_ frame: NSRect) {
  let menu = MenuPages(frame, folder: Folders.assets)
  var early: [String] = []
  menu.onMessage = { message in
    early.append(message)
    guard hasGameFunction("__webmsg") else { return }
    for waiting in early { callGame("__webmsg", waiting) }
    early = []
  }
  pages = menu
}

func definePageFunctions() {
  native.define("web") { pages?.apply($0.text(0)) }
  native.define("webShow") { pages?.show($0.flag(0)) }
  // for tests
  native.define("webShot") { arguments in
    let file = Folders.picture(arguments.text(0))
    pages?.view.takeSnapshot(with: nil) { image, error in
      let picture = image?.cgImage(forProposedRect: nil, context: nil, hints: nil)
      if let data = picture?.pngData { try? data.write(to: file) } else { print("no picture", error as Any) }
    }
  }
  native.define("webEval") {
    pages?.view.evaluateJavaScript($0.text(0)) { result, error in
      if let answer = error.map({ "\($0)" }) ?? (result as? String) { print("page: \(answer)") }
    }
  }
}
