// The window, and the flight while the window cannot be seen.
import AppKit

final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate {
  private var window: NSWindow!, view: GameView!
  private var unseenTimer: Timer?, activity: NSObjectProtocol?

  func applicationDidFinishLaunching(_ notification: Notification) {
    makeWindow()
    startPages(view.bounds)
    view.addSubview(pages!.view)
    pages!.onShow = { [self] isShown in window.makeFirstResponder(isShown ? pages!.view : view) }
    DispatchQueue.main.async { [self] in start() }
  }

  func applicationShouldTerminateAfterLastWindowClosed(_ application: NSApplication) -> Bool { true }

  private func makeWindow() {
    let screen = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 860)
    window = NSWindow(
      contentRect: screen.insetBy(dx: 40, dy: 30), styleMask: [.titled, .closable, .resizable, .miniaturizable],
      backing: .buffered, defer: false)
    window.title = "JETLINE"
    window.collectionBehavior = [.fullScreenPrimary]
    window.delegate = self
    window.isReleasedWhenClosed = false
    view = GameView(frame: window.contentLayoutRect)
    view.wantsLayer = true
    view.layerContentsRedrawPolicy = .never
    window.contentView = view
    window.makeFirstResponder(view)
    window.makeKeyAndOrderFront(nil)
    NSApp.activate()
  }

  private func start() {
    view.useSize()
    loadGame()
    renderer.compositor.windowLayer = view.metalLayer
    Power.onChange = { [self] in
      view.useFrameRate()
      view.useSize()
    }
    view.startFrames()
    view.isRunning = true
    view.useSize()
    Power.watch()
  }

  func windowDidResignKey(_ notification: Notification) {
    if view.isRunning { _ = evaluate("dispatchEvent(new Event('blur')); __leave()") }
  }

  // hidden, minimised or fully covered, and not paused: the flight goes on without a picture, 30 steps a second
  func windowDidChangeOcclusionState(_ notification: Notification) {
    let isUnseen = !window.occlusionState.contains(.visible)
    if !view.isRunning || isUnseen == view.isUnseen { return }
    view.isUnseen = isUnseen
    renderer.compositor.windowLayer = isUnseen ? nil : view.metalLayer
    if isUnseen { startUnseen() } else { stopUnseen() }
  }

  private func startUnseen() {
    activity = ProcessInfo.processInfo.beginActivity(
      options: .userInitiatedAllowingIdleSystemSleep, reason: "flight in progress")
    unseenTimer = Timer(timeInterval: 1.0 / 30, repeats: true) { [self] _ in view.frame(at: CACurrentMediaTime()) }
    RunLoop.main.add(unseenTimer!, forMode: .common)
  }

  private func stopUnseen() {
    unseenTimer?.invalidate()
    unseenTimer = nil
    if let activity { ProcessInfo.processInfo.endActivity(activity) }
    activity = nil
  }
}
