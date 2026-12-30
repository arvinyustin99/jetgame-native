// The settings of a canvas that save() and restore() keep.
import CoreGraphics

let sRGB = CGColorSpace(name: CGColorSpace.sRGB)!

struct DrawStyle {
  var fill = Paint(), stroke = Paint(), text = TextStyle()
  var lineWidth = 1.0, lineCap = CGLineCap.butt, lineJoin = CGLineJoin.miter, miterLimit = 10.0, dash: [CGFloat] = []
  var alpha = 1.0, isSmooth = true, shadow: Shadow?

  var strokeReach: Double { lineWidth * (lineJoin == .miter ? 5 : 1) }

  func apply(to context: CGContext) {
    context.setFillColor(fill.color)
    context.setStrokeColor(stroke.color)
    context.setLineWidth(lineWidth)
    context.setLineCap(lineCap)
    context.setLineJoin(lineJoin)
    context.setMiterLimit(miterLimit)
    context.setLineDash(phase: 0, lengths: dash)
    context.setAlpha(alpha)
    context.interpolationQuality = isSmooth ? .low : .none
    applyShadow(to: context)
  }

  func applyShadow(to context: CGContext) {
    context.setShadow(offset: shadow?.offset ?? .zero, blur: shadow?.blur ?? 0, color: shadow?.color)
  }
}

struct Paint {
  var color = CGColor(srgbRed: 0, green: 0, blue: 0, alpha: 1), gradient: Gradient?

  init() {}
  init(color r: DrawingReader) { color = CGColor(srgbRed: r[0], green: r[1], blue: r[2], alpha: r[3]) }
  // the plain colour stays what it was: text pictures and the context use it
  func with(gradient r: DrawingReader) -> Paint {
    var paint = self
    paint.gradient = Gradient(r)
    return paint
  }
}

struct Shadow {
  let color: CGColor, blur: Double, offset: CGSize
  var reach: Double { blur * 2 + max(abs(offset.width), abs(offset.height)) }  // pixels

  // nil when it cannot be seen
  init?(_ r: DrawingReader) {
    if !(r[4] > 0 && r[3] > 0) { return nil }
    color = CGColor(srgbRed: r[0], green: r[1], blue: r[2], alpha: r[3])
    blur = r[4]
    offset = CGSize(width: r[5], height: -r[6])
  }
}

// kind (0 linear, else radial), six numbers, how many stops, then place and colour of each
final class Gradient {
  private let colors: CGGradient, isLinear: Bool, numbers: [Double]

  init(_ r: DrawingReader) {
    isLinear = r[0] == 0
    numbers = (1...6).map { r[$0] }
    var stops = (0..<r.int(7)).map { i in (place: r[8 + i * 5], color: (1...4).map { CGFloat(r[8 + i * 5 + $0]) }) }
    stops.sort { $0.place < $1.place }
    if stops.isEmpty { stops = [(0, [0, 0, 0, 0])] }
    colors = CGGradient(
      colorSpace: sRGB, colorComponents: stops.flatMap(\.color), locations: stops.map { CGFloat($0.place) },
      count: stops.count)!
  }

  func draw(in context: CGContext) {
    let point = { [numbers] (i: Int) in CGPoint(x: numbers[i], y: numbers[i + 1]) }
    let options: CGGradientDrawingOptions = [.drawsBeforeStartLocation, .drawsAfterEndLocation]
    if isLinear {
      context.drawLinearGradient(colors, start: point(0), end: point(2), options: options)
    } else {
      context.drawRadialGradient(
        colors, startCenter: point(0), startRadius: numbers[2], endCenter: point(3), endRadius: numbers[5],
        options: options)
    }
  }
}
