// A 2D canvas of the game: a bitmap that recorded drawings are replayed on, a live one on its own queue.
import CoreGraphics
import Foundation
import Metal

struct PixelArea {
  let x: Int, y: Int, width: Int, height: Int
}

final class Canvas {
  let width: Int, height: Int, memory: UnsafeMutableRawPointer, context: CGContext
  var rowBytes: Int { width * 4 }
  var bytes: Int { rowBytes * height }
  private(set) var version = 0

  var transform = CGAffineTransform.identity
  var style = DrawStyle(), saved: [(style: DrawStyle, transform: CGAffineTransform)] = []
  var path = PathBuilder(), heldPaths: [PathBuilder] = []
  private(set) var live: LiveCanvas?

  private let queue = DispatchQueue(label: "canvas", qos: .userInteractive)
  private let waiting = DispatchSemaphore(value: 2)  // live drawings not yet done
  private var last: Drawing?, editsAtLast = -1
  private var isDrawnWhole = Options.has("--wholepictures"), wholeInARow = 0
  private static let mostWholeInARow = 30  // after that many it is that kind of picture: no more attempts at tiles

  init(_ width: Int, _ height: Int) {
    self.width = width
    self.height = height
    memory = calloc(max(width * height * 4, 64), 1)!
    context = CGContext(
      data: memory, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4, space: sRGB,
      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    context.translateBy(x: 0, y: CGFloat(height))
    context.scaleBy(x: 1, y: -1)
    style.apply(to: context)
  }

  convenience init(_ image: CGImage) {
    self.init(image.width, image.height)
    context.saveGState()
    context.translateBy(x: 0, y: CGFloat(height))
    context.scaleBy(x: 1, y: -1)
    context.setBlendMode(.copy)
    context.interpolationQuality = .none
    context.draw(image.copy(colorSpace: sRGB) ?? image, in: CGRect(x: 0, y: 0, width: width, height: height))
    context.restoreGState()
  }

  deinit { free(memory) }

  func finishDrawing() { queue.sync {} }
  var finishedPicture: MTLTexture? { live?.pictures.finished }

  // MARK: drawing

  func drawNow(_ drawing: Drawing) {
    Canvases.edits += 1
    queue.sync {
      autoreleasepool {
        live?.planner.forget()
        replayWhole(drawing)
      }
    }
  }

  func drawLive(_ drawing: Drawing, wait: Bool) {
    if let last, editsAtLast == Canvases.edits, last.isSame(as: drawing) { return }
    let copy = drawing.copy()
    last = copy
    editsAtLast = Canvases.edits
    becomeLive()
    let work = { [self] in
      autoreleasepool { if let changes = replayLive(copy) { live!.publish(memory, changes) } }
      waiting.signal()
    }
    waiting.wait()
    if wait { queue.sync(execute: work) } else { queue.async(execute: work) }
  }

  func becomeLive() { if live == nil { live = LiveCanvas(self) } }

  private func replayWhole(_ drawing: Drawing) {
    version += 1
    replay(drawing, only: nil)
  }

  // the tiles that changed; nil when the picture is the same
  private func replayLive(_ drawing: Drawing) -> [Bool]? {
    let live = live!
    let changes = isDrawnWhole || !saved.isEmpty ? nil : live.planner.plan(drawing, start: (transform, style))
    guard let changes else {
      // one picture that was cut short (a flight that ends) must not make all later ones whole: that costs a lot
      wholeInARow += 1
      if wholeInARow > Self.mostWholeInARow { isDrawnWhole = true }
      replayWhole(drawing)
      if TileCheck.isOn { live.check.startAgain() }
      return live.endWholeDrawing()
    }
    wholeInARow = 0
    version += 1
    TileStatistics.count(changes.dirty)
    if changes.isEmpty {
      replay(drawing, only: changes)  // only for the settings it leaves
      return nil
    }
    if TileCheck.isOn { live.check.begin(self) }
    var areas: [CGRect] = []
    live.grid.forEachSpan(changes.dirty) { areas.append($0.rect) }
    let before = transform
    context.saveGState()
    context.concatenate(transform.inverted())
    context.clip(to: areas)
    context.concatenate(transform)
    replay(drawing, only: changes)
    let after = transform
    context.restoreGState()
    transform = before
    setTransform(after)
    style.apply(to: context)
    if TileCheck.isOn { live.check.compare(self, drawing) }
    return changes.dirty
  }

  func setTransform(_ new: CGAffineTransform) {
    let determinant = transform.a * transform.d - transform.b * transform.c
    if abs(determinant) > 1e-12 {
      context.concatenate(transform.inverted())
    } else {
      context.restoreGState()
      context.saveGState()
    }
    context.concatenate(new)
    transform = new
  }

  func clear(_ changes: TileChanges?) {
    guard let live else {
      memset(memory, 0, bytes)
      return
    }
    live.grid.forEachSpan(changes?.dirty ?? live.inked) { span in
      for row in span.rows { memset(memory + row * rowBytes + span.x * 4, 0, span.width * 4) }
    }
    if changes == nil { live.forgetInk() }
  }

  // MARK: pixels

  func row(_ row: Int) -> UnsafeMutablePointer<UInt8> {
    (memory + row * rowBytes).assumingMemoryBound(to: UInt8.self)
  }

  func copyPixels(to output: UnsafeMutablePointer<UInt8>, _ area: PixelArea) {
    finishDrawing()
    forEachPixel(area) { pixel, i in if pixel[3] > 0 { dividePixelByAlpha(pixel, output + i * 4) } }
  }

  func setPixels(from input: UnsafePointer<UInt8>, _ area: PixelArea) {
    version += 1
    isDrawnWhole = true
    queue.sync {
      forEachPixel(area) { pixel, i in
        memcpy(pixel, input + i * 4, 4)
        if pixel[3] < 255 { premultiplyAlpha(pixel, count: 1) }
      }
    }
  }

  @inline(__always)
  private func forEachPixel(_ area: PixelArea, _ use: (UnsafeMutablePointer<UInt8>, Int) -> Void) {
    for y in 0..<area.height where y + area.y >= 0 && y + area.y < height {
      let row = row(y + area.y)
      for x in 0..<area.width where x + area.x >= 0 && x + area.x < width {
        use(row + (x + area.x) * 4, y * area.width + x)
      }
    }
  }
}
