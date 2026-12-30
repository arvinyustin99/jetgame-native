// Replays a recorded drawing on a canvas with CoreGraphics.
import CoreGraphics
import CoreText

extension Canvas {
  // changes: leave out what does not touch a changed tile; nil draws everything
  func replay(_ drawing: Drawing, only changes: TileChanges?) {
    var reader = DrawingReader(drawing), item = -1
    while let op = reader.read() {
      if op.leavesInk, let changes {
        item += 1
        if !changes.needs(item) { continue }
      }
      if op == .clear { clear(changes) } else { replay(op, reader) }
    }
  }

  private func replay(_ op: DrawOp, _ r: DrawingReader) {
    switch op {
    case .save:
      context.saveGState()
      saved.append((style, transform))
    case .restore:
      if let last = saved.popLast() {
        context.restoreGState()
        (style, transform) = last
      }
    case .transform: setTransform(CGAffineTransform(a: r[0], b: r[1], c: r[2], d: r[3], tx: r[4], ty: r[5]))
    case .clear: clear(nil)

    case .beginPath: path = PathBuilder(transform)
    case .holdPath:
      heldPaths.append(path)
      path = PathBuilder(transform)
    case .returnPath: if let held = heldPaths.popLast() { path = held }
    case .moveTo, .lineTo, .closePath, .rect, .roundRect, .arc, .ellipse, .arcTo, .quadraticTo, .bezierTo:
      path.use(transform)
      path.add(op, r)
    case .clip:
      path.use(transform)
      clip(r.flag(0) ? .evenOdd : .winding)

    case .fill:
      path.use(transform)
      fill(path.path, r.flag(0) ? .evenOdd : .winding)
    case .stroke:
      path.use(transform)
      stroke(path.path)
    case .fillRect: fill(r.rect(0))
    case .strokeRect: stroke(CGPath(rect: r.rect(0), transform: nil))
    case .clearRect: context.clear(r.rect(0))
    case .fillText, .strokeText: drawText(r.text, x: r[1], y: r[2], isStroke: op == .strokeText)
    case .drawImage: if let other = Canvases.get(r.int(0)) { draw(other, r.rect(1), to: r.rect(5)) }

    case .fillColor:
      style.fill = Paint(color: r)
      context.setFillColor(style.fill.color)
    case .strokeColor:
      style.stroke = Paint(color: r)
      context.setStrokeColor(style.stroke.color)
    case .fillGradient: style.fill = style.fill.with(gradient: r)
    case .strokeGradient: style.stroke = style.stroke.with(gradient: r)
    case .lineWidth:
      style.lineWidth = r[0]
      context.setLineWidth(r[0])
    case .lineCap:
      style.lineCap = CGLineCap(rawValue: Int32(r[0]))!
      context.setLineCap(style.lineCap)
    case .lineJoin:
      style.lineJoin = CGLineJoin(rawValue: Int32(r[0]))!
      context.setLineJoin(style.lineJoin)
    case .miterLimit:
      style.miterLimit = r[0]
      context.setMiterLimit(r[0])
    case .lineDash:
      style.dash = (0..<r.int(0)).map { CGFloat(r[1 + $0]) }
      context.setLineDash(phase: 0, lengths: style.dash)
    case .alpha:
      style.alpha = r[0]
      context.setAlpha(r[0])
    case .shadow:
      style.shadow = Shadow(r)
      style.applyShadow(to: context)
    case .smoothing:
      style.isSmooth = r.flag(0)
      context.interpolationQuality = style.isSmooth ? .low : .none
    case .font: style.text.font = Fonts.get(r.text)
    case .textAlign: style.text.align = .init(rawValue: r.int(0))!
    case .textBaseline: style.text.baseline = .init(rawValue: r.int(0))!
    case .letterSpacing: style.text.spacing = r[0]
    case .lineDashOffset: break
    }
  }

  // note the tiles that get ink; reach: how far it goes past the box
  func markInk(_ box: CGRect, reach: Double = 0) {
    guard let live, !box.isNull else { return }
    let blur = 2 + (style.shadow?.reach ?? 0)
    live.mark(box.insetBy(dx: -reach, dy: -reach).applying(transform).insetBy(dx: -blur, dy: -blur))
  }

  private func clip(_ rule: CGPathFillRule) {
    if path.path.isEmpty {
      context.clip(to: .zero)
    } else {
      context.addPath(path.path)
      context.clip(using: rule)
    }
  }

  private func fill(_ rect: CGRect) {
    if style.fill.gradient != nil {
      fill(CGPath(rect: rect, transform: nil), .winding)
    } else {
      markInk(rect)
      context.fill(rect)
    }
  }

  private func fill(_ path: CGPath, _ rule: CGPathFillRule) {
    context.addPath(path)
    markInk(path.boundingBox)
    guard let gradient = style.fill.gradient else {
      context.fillPath(using: rule)
      return
    }
    context.saveGState()
    context.clip(using: rule)
    gradient.draw(in: context)
    context.restoreGState()
  }

  private func stroke(_ path: CGPath) {
    if path.isEmpty { return }
    context.addPath(path)
    markInk(path.boundingBox, reach: style.strokeReach)
    guard let gradient = style.stroke.gradient else {
      context.strokePath()
      return
    }
    context.saveGState()
    context.replacePathWithStrokedPath()
    context.clip()
    gradient.draw(in: context)
    context.restoreGState()
  }

  private func draw(_ other: Canvas, _ part: CGRect, to place: CGRect) {
    if place.width == 0 || place.height == 0 { return }
    let whole = CGRect(x: 0, y: 0, width: other.width, height: other.height)
    let used = part.integral.intersection(whole)  // whole pixels
    guard !used.isNull, !used.isEmpty, let image = other.image(of: used) else { return }
    markInk(place)
    let scaleX = place.width / part.width, scaleY = place.height / part.height
    let target = CGRect(
      x: place.minX + (used.minX - part.minX) * scaleX, y: place.minY + (used.minY - part.minY) * scaleY,
      width: used.width * scaleX, height: used.height * scaleY)
    context.saveGState()
    if used != part { context.clip(to: place) }
    context.translateBy(x: target.minX, y: target.maxY)
    context.scaleBy(x: 1, y: -1)
    context.draw(image, in: CGRect(origin: .zero, size: target.size))
    context.restoreGState()
  }

  // a view on the part, so huge maps are not copied
  private func image(of part: CGRect) -> CGImage? {
    let x = Int(part.minX), y = Int(part.minY), columns = Int(part.width), rows = Int(part.height)
    let provider = CGDataProvider(
      dataInfo: Unmanaged.passRetained(self).toOpaque(), data: memory + y * rowBytes + x * 4,
      size: (rows - 1) * rowBytes + columns * 4,
      releaseData: { canvas, _, _ in Unmanaged<Canvas>.fromOpaque(canvas!).release() })
    guard let provider else { return nil }
    return CGImage(
      width: columns, height: rows, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: rowBytes, space: sRGB,
      bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue), provider: provider, decode: nil,
      shouldInterpolate: true, intent: .defaultIntent)
  }
}
