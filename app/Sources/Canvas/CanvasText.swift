// Text on a canvas. Live ones put a ready picture of each word on whole pixels: outlined letters are slow to draw.
import CoreGraphics
import CoreText
import Foundation

extension Canvas {
  func drawText(_ string: String, x: Double, y: Double, isStroke: Bool) {
    if string.isEmpty { return }
    let text = style.text.place(string, x: x, y: y), strokeWidth = isStroke ? style.lineWidth : 0
    markInk(text.box, reach: text.overhang(strokeWidth: strokeWidth))
    let paint = isStroke ? style.stroke : style.fill
    if canUsePictures && paint.gradient == nil && drawPicture(of: string, text, paint, isStroke: isStroke) { return }

    context.saveGState()
    context.translateBy(x: text.x, y: text.y)
    context.scaleBy(x: 1, y: -1)
    context.textMatrix = .identity
    context.textPosition = .zero
    if let gradient = style.fill.gradient, !isStroke {
      context.setTextDrawingMode(.clip)
      CTLineDraw(text.line, context)
      context.scaleBy(x: 1, y: -1)
      context.translateBy(x: -text.x, y: -text.y)
      gradient.draw(in: context)
    } else {
      context.setTextDrawingMode(isStroke ? .stroke : .fill)
      CTLineDraw(text.line, context)
    }
    context.restoreGState()
  }

  private var canUsePictures: Bool {
    let t = transform
    return live != nil && TextPictures.isOn && style.shadow == nil && t.b == 0 && t.c == 0 && t.a > 0 && t.d > 0
  }

  private func drawPicture(of string: String, _ text: PlacedText, _ paint: Paint, isStroke: Bool) -> Bool {
    let look = TextPictures.Look(
      string: string, text: text, font: style.text.font, spacing: style.text.spacing, color: paint.color,
      strokeWidth: isStroke ? style.lineWidth : nil, isMiter: style.lineJoin == .miter, scaleX: transform.a,
      scaleY: transform.d)
    guard let picture = TextPictures.get(look) else { return false }
    let left = (text.x - look.margin) * look.scaleX + transform.tx
    let bottom = text.y * look.scaleY + transform.ty + (text.descent + look.margin) * look.scaleY
    context.saveGState()
    context.concatenate(transform.inverted())
    context.translateBy(x: left.rounded(), y: bottom.rounded())
    context.scaleBy(x: 1, y: -1)
    context.interpolationQuality = .none
    context.draw(picture, in: CGRect(x: 0, y: 0, width: picture.width, height: picture.height))
    context.restoreGState()
    return true
  }
}

enum TextPictures {
  static let isOn = !Options.has("--nosprites")
  private static let mostPictures = 3000, mostPixels = 200_000
  private static var pictures: [String: CGImage] = [:]
  private static let lock = NSLock()

  struct Look {
    let string: String, text: PlacedText, font: CTFont, spacing: Double, color: CGColor, strokeWidth: Double?,
      isMiter: Bool, scaleX: Double, scaleY: Double

    var margin: Double { text.overhang(strokeWidth: strokeWidth ?? 0) + 1 }
    fileprivate var width: Int { Int(((text.width + 2 * margin) * scaleX).rounded(.up)) }
    fileprivate var height: Int { Int(((text.height + 2 * margin) * scaleY).rounded(.up)) }
    fileprivate var key: String {
      "\(font.address)|\(spacing)|\(scaleX)|\(scaleY)|\(strokeWidth ?? -1)|\(isMiter)|\(color.components ?? [])|\(string)"
    }
  }

  // nil for text too large to keep
  static func get(_ look: Look) -> CGImage? {
    if look.width < 1 || look.height < 1 || look.width * look.height > mostPixels { return nil }
    let key = look.key
    if let known = lock.withLock({ pictures[key] }) { return known }
    guard let picture = draw(look) else { return nil }
    lock.withLock {
      if pictures.count > mostPictures { pictures.removeAll() }
      pictures[key] = picture
    }
    return picture
  }

  private static func draw(_ look: Look) -> CGImage? {
    guard
      let context = CGContext(
        data: nil, width: look.width, height: look.height, bitsPerComponent: 8, bytesPerRow: 0, space: sRGB,
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
    else { return nil }
    context.scaleBy(x: look.scaleX, y: look.scaleY)
    context.translateBy(x: look.margin, y: look.text.descent + look.margin)
    context.setFillColor(look.color)
    context.setStrokeColor(look.color)
    context.setLineWidth(look.strokeWidth ?? 1)
    context.setLineJoin(look.isMiter ? .miter : .round)
    context.setLineCap(.round)
    context.setMiterLimit(10)
    context.setTextDrawingMode(look.strokeWidth == nil ? .fill : .stroke)
    context.textPosition = .zero
    CTLineDraw(look.text.line, context)
    return context.makeImage()
  }
}
