// --windowtest: the window's own code (layer, keys, mouse, size) with a window that is never put on the screen.
import AppKit

func runWindowTest() -> Never {
  NSApplication.shared.setActivationPolicy(.prohibited)
  let test = WindowTest()
  test.run()
  exit(0)
}

private final class WindowTest {
  private let window: NSWindow, view: GameView

  init() {
    let frame = NSRect(x: 0, y: 0, width: 1400, height: 800)
    window = NSWindow(contentRect: frame, styleMask: [.titled, .resizable], backing: .buffered, defer: false)
    view = GameView(frame: frame)
    view.wantsLayer = true
    window.contentView = view
    view.useSize()
    loadGame()
    view.isRunning = true
    view.useSize()
  }

  func run() {
    while evaluate("__jl.game.state") != "menu" { wait(0.3) }
    wait(0.5)
    _ = evaluate("__app.fly({route:'KUL-KNO',weather:'cloudy',slot:'morning',auto:false});0")
    wait(4)
    print("after the start:", evaluate("__jl.game.state"), evaluate("__jl.game.boardingActive"))
    press(36)
    wait(1.5)
    let before = framesDrawn
    wait(3)
    print("frames a second:", (framesDrawn - before) / 3)

    window.setContentSize(NSSize(width: 1100, height: 700))
    wait(0.5)
    renderer.compositor.windowLayer = view.metalLayer
    view.frame(at: CACurrentMediaTime())
    renderer.compositor.windowLayer = nil
    print("after resize:", renderer.screen.width, "x", renderer.screen.height, "layer", view.metalLayer.drawableSize)

    let flaps = evaluate("__jl.game.ac.flapSel")
    click(NSPoint(x: 1100 - 256 + 191, y: 190 - 65))
    wait(0.5)
    print("flap button click:", flaps, "->", evaluate("__jl.game.ac.flapSel"))
    print("errors:", evaluate("globalThis.__errors||0"), "music:", music.current, music.isPlaying)
  }

  private var framesDrawn: Int { Int(evaluate("__jl.game.framesDrawn")) ?? 0 }

  private func wait(_ seconds: Double) {
    let end = CACurrentMediaTime() + seconds
    while CACurrentMediaTime() < end {
      autoreleasepool {
        view.frame(at: CACurrentMediaTime())
        RunLoop.current.run(until: Date(timeIntervalSinceNow: 0.002))
      }
    }
  }

  private func press(_ code: UInt16) {
    let event = { [window] (type: NSEvent.EventType) in
      NSEvent.keyEvent(
        with: type, location: .zero, modifierFlags: [], timestamp: 0, windowNumber: window.windowNumber, context: nil,
        characters: " ", charactersIgnoringModifiers: " ", isARepeat: false, keyCode: code)!
    }
    view.keyDown(with: event(.keyDown))
    wait(0.1)
    view.keyUp(with: event(.keyUp))
  }

  private func click(_ place: NSPoint) {
    let event = { [window] (type: NSEvent.EventType) in
      NSEvent.mouseEvent(
        with: type, location: place, modifierFlags: [], timestamp: 0, windowNumber: window.windowNumber, context: nil,
        eventNumber: 0, clickCount: 1, pressure: 1)!
    }
    view.mouseDown(with: event(.leftMouseDown))
    view.mouseUp(with: event(.leftMouseUp))
  }
}
