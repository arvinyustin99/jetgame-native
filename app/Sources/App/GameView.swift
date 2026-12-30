// The view the game is drawn in: size, keys, mouse, and the beat of its frames.
import AppKit
import QuartzCore

final class GameView: NSView, CALayerDelegate {
  static let smallest = NSSize(width: 640, height: 400)
  let metalLayer = CAMetalLayer()
  var isRunning = false  // the game's script is loaded
  var isUnseen = false  // the flight goes on without a picture
  private var isInFrame = false, link: CADisplayLink?

  override var acceptsFirstResponder: Bool { true }

  override func makeBackingLayer() -> CALayer {
    metalLayer.device = renderer.device
    metalLayer.pixelFormat = .bgra8Unorm
    metalLayer.framebufferOnly = true
    metalLayer.colorspace = sRGB
    metalLayer.maximumDrawableCount = 3
    return metalLayer
  }

  // MARK: size

  override func setFrameSize(_ size: NSSize) {
    super.setFrameSize(size)
    if isRunning { useSize() }
  }

  func useSize() {
    let scale = (window?.backingScaleFactor ?? 2) * Power.scale
    let width = max(Self.smallest.width, bounds.width), height = max(Self.smallest.height, bounds.height)
    metalLayer.contentsScale = scale
    metalLayer.drawableSize = CGSize(width: Int(width * scale), height: Int(height * scale))
    Screen.use(width, height, scale)
    if hasGameFunction("__resize") { callGame("__resize", width, height, scale) }
  }

  // MARK: frames

  func startFrames() {
    link = displayLink(target: self, selector: #selector(frameIsDue(_:)))
    useFrameRate()
    link!.add(to: .main, forMode: .common)
  }

  func useFrameRate() {
    let most = Options.framesPerSecond
    let rate = Float(Power.framesPerSecond > 0 ? min(Power.framesPerSecond, most) : most)
    link?.preferredFrameRateRange = CAFrameRateRange(minimum: min(30, rate), maximum: rate, preferred: rate)
  }

  @objc private func frameIsDue(_ link: CADisplayLink) { if !isUnseen { frame(at: link.targetTimestamp) } }

  func frame(at time: Double) {
    if isInFrame { return }
    isInFrame = true
    defer { isInFrame = false }
    let start = CACurrentMediaTime()
    callGame("__frame", (time - startTime) * 1000, isUnseen ? 2 : 0)
    if callGame("__busy").toBool() {  // loading: more work than one timer a frame
      while CACurrentMediaTime() - start < 0.03, callGame("__timers").toInt32() > 0 {}
    }
  }

  // MARK: keys and mouse

  private var pagesHaveKeys: Bool { pages?.isShown == true }

  override func keyDown(with event: NSEvent) {
    if pagesHaveKeys || event.isARepeat { return }
    if let name = keyNames[event.keyCode] { callGame("__key", "keydown", name, event.modifierFlags.contains(.shift)) }
  }

  override func keyUp(with event: NSEvent) {
    if pagesHaveKeys { return }
    if let name = keyNames[event.keyCode] { callGame("__key", "keyup", name, false) }
  }

  override func mouseDown(with event: NSEvent) { send("pointerdown", event) }
  override func mouseDragged(with event: NSEvent) { send("pointermove", event) }
  override func mouseUp(with event: NSEvent) { send("pointerup", event) }

  private func send(_ name: String, _ event: NSEvent) {
    let place = convert(event.locationInWindow, from: nil)
    callGame("__mouse", name, place.x, bounds.height - place.y)
  }
}
