// What js/canvas hands over: 2D pictures, drawing commands, text sizes.
import AppKit
import ImageIO

private enum ReplayMode: Int { case now, queued, queuedAndWait }

func defineCanvasFunctions() {
  native.define("c2dNew") {
    Canvases.edits += 1
    Canvases.set($0.int(0), Canvas($0.int(1), $0.int(2)))
  }
  native.define("c2dDel") { Canvases.set($0.int(0), nil) }
  native.define("c2dRun") {
    guard let canvas = Canvases.get($0.int(0)), let numbers = $0.bytes(1)?.baseAddress else { return }
    let mode = ReplayMode(rawValue: $0.int(4))!
    let drawing = Drawing(numbers.assumingMemoryBound(to: Double.self), $0.int(2), $0.texts(3))
    if mode == .now { canvas.drawNow(drawing) } else { canvas.drawLive(drawing, wait: mode == .queuedAndWait) }
  }
  native.define("c2dRead") { withPixels($0) { $0.copyPixels(to: $1, $2) } }
  native.define("c2dWrite") {
    Canvases.edits += 1
    withPixels($0) { $0.setPixels(from: $1, $2) }
  }
  native.answer("measure") {
    let font = Fonts.get($0.text(0)), (_, width) = Fonts.line($0.text(1), font, spacing: $0.number(2))
    return script([script(width), script(font.ascent), script(font.descent)])
  }
  native.answer("decode") {
    guard let file = $0.bytes(1), let source = CGImageSourceCreateWithData(Data(file) as CFData, nil),
      let image = CGImageSourceCreateImageAtIndex(source, 0, nil)
    else { return null }
    Canvases.set($0.int(0), Canvas(image))
    return script([script(Double(image.width)), script(Double(image.height))])
  }
  native.answer("png") {
    guard let canvas = Canvases.get($0.int(0)) else { return script("") }
    canvas.finishDrawing()
    return script(canvas.context.makeImage()?.pngData?.base64EncodedString() ?? "")
  }
}

// (canvas, x, y, width, height, pixels)
private func withPixels(_ arguments: Arguments, _ use: (Canvas, UnsafeMutablePointer<UInt8>, PixelArea) -> Void) {
  guard let canvas = Canvases.get(arguments.int(0)), let pixels = arguments.bytes(5)?.baseAddress else { return }
  let area = PixelArea(x: arguments.int(1), y: arguments.int(2), width: arguments.int(3), height: arguments.int(4))
  use(canvas, pixels.assumingMemoryBound(to: UInt8.self), area)
}

extension CGImage {
  var pngData: Data? { NSBitmapImageRep(cgImage: self).representation(using: .png, properties: [:]) }
}
