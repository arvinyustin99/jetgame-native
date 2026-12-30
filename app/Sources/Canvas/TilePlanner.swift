// A first pass over a drawing, without drawing: notes for every tile what touches it, as a fingerprint. Where it is the
// same as last time the tile stays as it is. Places count in half pixels, so shaking too small to see changes nothing.
import CoreGraphics

final class TilePlanner {
  private let grid: TileGrid, placeSteps: Double, scaleSteps: Double
  private var tiles: [Fingerprint] = []  // of the last picture
  private var carried: Pen?  // drawing state at the end of the last picture

  init(_ grid: TileGrid, exact: Bool) {
    self.grid = grid
    placeSteps = exact ? 65536 : 2
    scaleSteps = exact ? 1e9 : 1024
  }

  func forget() {
    tiles = []
    carried = nil
  }

  // nil when this picture builds on the last one and must be drawn as a whole
  func plan(_ drawing: Drawing, start: (transform: CGAffineTransform, style: DrawStyle)) -> TileChanges? {
    var pass = Pass(grid, carried ?? Pen(start.transform, start.style), placeSteps, scaleSteps)
    guard pass.read(drawing) else {
      forget()
      return nil
    }
    carried = pass.pen
    let isFirst = tiles.isEmpty
    let dirty = pass.tiles.indices.map { isFirst || pass.tiles[$0] != tiles[$0] }
    tiles = pass.tiles
    if !dirty.contains(true) { return TileChanges(dirty: dirty, drawn: []) }
    let drawn = pass.areas.map { area -> Bool in
      guard let area else { return false }
      return area.rows.contains { row in area.columns.contains { dirty[row * grid.columns + $0] } }
    }
    return TileChanges(dirty: dirty, drawn: drawn)
  }
}

private struct Box {
  static let everywhere = Box(minX: -1e9, minY: -1e9, maxX: 1e9, maxY: 1e9)
  static let nowhere = Box(minX: 0, minY: 0, maxX: -1, maxY: -1)
  var minX = 1e30, minY = 1e30, maxX = -1e30, maxY = -1e30

  var isEmpty: Bool { !(maxX >= minX && maxY >= minY) }

  mutating func add(_ point: CGPoint, radius: Double = 0) {
    minX = min(minX, point.x - radius)
    minY = min(minY, point.y - radius)
    maxX = max(maxX, point.x + radius)
    maxY = max(maxY, point.y + radius)
  }
  func grown(_ by: Double) -> Box { Box(minX: minX - by, minY: minY - by, maxX: maxX + by, maxY: maxY + by) }
  func cut(_ other: Box) -> Box {
    Box(
      minX: max(minX, other.minX), minY: max(minY, other.minY), maxX: min(maxX, other.maxX), maxY: min(maxY, other.maxY))
  }
}

// the drawing state as far as it changes what a tile looks like
private struct Pen {
  struct Paint {
    var look: Fingerprint, isGradient = false
  }
  var transform: CGAffineTransform { didSet { scale = Pen.scale(transform) } }
  private(set) var scale: Double
  var fill = Paint(look: Fingerprint(1)), stroke = Paint(look: Fingerprint(2))
  var width: Double, isMiter: Bool, cap = 0, join = 0, miterLimit = 10.0, dash = Fingerprint(0)
  var text: TextStyle, font = Fingerprint(4), alpha = Fingerprint(5), shadow = Fingerprint(0), shadowReach = 0.0
  var clip = Box.everywhere, clipLook = Fingerprint(0)

  init(_ transform: CGAffineTransform, _ style: DrawStyle) {
    self.transform = transform
    scale = Pen.scale(transform)
    width = style.lineWidth
    isMiter = style.lineJoin == .miter
    text = style.text
  }

  var line: Fingerprint { Fingerprint(UInt64(cap * 8 + join)).with(width, steps: 64).with(miterLimit, steps: 16).with(3) }
  var strokeReach: Double { width * (isMiter ? 5 : 1) }

  private static func scale(_ t: CGAffineTransform) -> Double { max(hypot(t.a, t.b), hypot(t.c, t.d)) }
}

private struct Pass {
  var pen: Pen
  var tiles: [Fingerprint]
  var areas: [TileGrid.Area?] = []  // for each operation that leaves ink

  private struct Path {
    var box = Box(), look = Fingerprint(7)
  }
  private let grid: TileGrid, placeSteps: Double, scaleSteps: Double
  private var path = Path(), heldPaths: [Path] = [], saved: [Pen] = [], clearedFirst = false

  init(_ grid: TileGrid, _ pen: Pen, _ placeSteps: Double, _ scaleSteps: Double) {
    self.grid = grid
    self.pen = pen
    self.placeSteps = placeSteps
    self.scaleSteps = scaleSteps
    tiles = Array(repeating: Fingerprint(0), count: grid.count)
  }

  // false when the picture does not start afresh or leaves something open
  mutating func read(_ drawing: Drawing) -> Bool {
    var reader = DrawingReader(drawing)
    while let op = reader.read() {
      if !note(op, reader) { return false }
    }
    return saved.isEmpty && clearedFirst
  }

  private mutating func note(_ op: DrawOp, _ r: DrawingReader) -> Bool {
    switch op {
    case .save: saved.append(pen)
    case .restore:
      guard let last = saved.popLast() else { return false }
      pen = last
    case .transform:
      if abs(r[0] * r[3] - r[1] * r[2]) < 1e-12 { return false }
      pen.transform = CGAffineTransform(a: r[0], b: r[1], c: r[2], d: r[3], tx: r[4], ty: r[5])
    case .clear:
      if !saved.isEmpty { return false }
      for i in tiles.indices { tiles[i] = Fingerprint(0) }
      clearedFirst = areas.isEmpty

    case .beginPath: path = Path()
    case .holdPath:
      heldPaths.append(path)
      path = Path()
    case .returnPath: if let held = heldPaths.popLast() { path = held }
    case .moveTo, .lineTo, .closePath, .rect, .roundRect, .arc, .ellipse, .arcTo, .quadraticTo, .bezierTo:
      extendPath(op, r)
    case .clip:
      if saved.isEmpty { return false }
      pen.clip = path.box.isEmpty ? .nowhere : pen.clip.cut(path.box.grown(1))
      pen.clipLook = pen.clipLook.with(r[0], steps: 1).with(path.look)

    case .fill, .stroke, .fillRect, .strokeRect, .clearRect, .fillText, .strokeText, .drawImage: ink(op, r)

    case .fillColor: pen.fill = Pen.Paint(look: Fingerprint(23).with(r.numbers, count: 4, steps: 255))
    case .strokeColor: pen.stroke = Pen.Paint(look: Fingerprint(23).with(r.numbers, count: 4, steps: 255))
    case .fillGradient: pen.fill = gradient(r)
    case .strokeGradient: pen.stroke = gradient(r)
    case .lineWidth: pen.width = r[0]
    case .lineCap: pen.cap = r.int(0)
    case .lineJoin:
      pen.join = r.int(0)
      pen.isMiter = r[0] == 0
    case .miterLimit: pen.miterLimit = r[0]
    case .lineDash:
      pen.dash = Fingerprint(0)
      for i in 0..<r.int(0) { pen.dash = pen.dash.with(30).with(r[1 + i], steps: 16) }
    case .font:
      pen.text.font = Fonts.get(r.text)
      pen.font = Fingerprint(4).with(UInt64(pen.text.font.address))
    case .textAlign: pen.text.align = .init(rawValue: r.int(0))!
    case .textBaseline: pen.text.baseline = .init(rawValue: r.int(0))!
    case .letterSpacing: pen.text.spacing = r[0]
    case .alpha: pen.alpha = Fingerprint(5).with(r[0], steps: 255)
    case .shadow:
      let shadow = Shadow(r)
      pen.shadowReach = shadow?.reach ?? 0
      pen.shadow = shadow == nil ? Fingerprint(0) : Fingerprint(0).with(r.numbers, count: 7, steps: 255)
    case .lineDashOffset, .smoothing: break
    }
    return true
  }

  private func gradient(_ r: DrawingReader) -> Pen.Paint {
    Pen.Paint(look: Fingerprint(25).with(r.numbers, count: 8 + r.int(7) * 5, steps: 255), isGradient: true)
  }

  // MARK: the path

  private mutating func addPoint(_ point: CGPoint, radius: Double = 0) {
    let place = point.applying(pen.transform)
    path.box.add(place, radius: radius * pen.scale)
    path.look = path.look.with(place.x, steps: placeSteps).with(place.y, steps: placeSteps)
  }

  private mutating func extendPath(_ op: DrawOp, _ r: DrawingReader) {
    switch op {
    case .rect, .roundRect:
      for corner in corners(r[0], r[1], r[2], r[3]) { addPoint(corner) }
      if op == .roundRect { path.look = path.look.with(r[4] * pen.scale, steps: placeSteps) }
    case .arc: addArc(r, radiusX: r[2], radiusY: r[2], rotation: 0, angles: 3)
    case .ellipse: addArc(r, radiusX: r[2], radiusY: r[3], rotation: r[4], angles: 5)
    case .arcTo:
      addPoint(r.point(0))
      addPoint(r.point(2))
      path.look = path.look.with(r[4] * pen.scale, steps: placeSteps)
    case .quadraticTo: for i in [0, 2] { addPoint(r.point(i)) }
    case .bezierTo: for i in [0, 2, 4] { addPoint(r.point(i)) }
    case .moveTo, .lineTo: addPoint(r.point(0))
    default: break
    }
    path.look = path.look.with(UInt64(op.rawValue))
  }

  private mutating func addArc(_ r: DrawingReader, radiusX: Double, radiusY: Double, rotation: Double, angles: Int) {
    let radius = max(abs(radiusX), abs(radiusY)), angleSteps = max(8, radius * pen.scale) * placeSteps
    addPoint(r.point(0), radius: radius)
    path.look = path.look.with(radiusX * pen.scale, steps: placeSteps).with(radiusY * pen.scale, steps: placeSteps)
      .with(rotation, steps: scaleSteps).with(r[angles], steps: angleSteps).with(r[angles + 1], steps: angleSteps)
      .with(r[angles + 2], steps: 1).with(pen.transform.a, steps: scaleSteps).with(pen.transform.b, steps: scaleSteps)
  }

  // MARK: ink on the tiles

  private mutating func ink(_ op: DrawOp, _ r: DrawingReader) {
    let kind = Fingerprint(UInt64(op.rawValue))
    switch op {
    case .fill: put(path.box, painted(path.look, pen.fill).with(r[0], steps: 1), reach: 0)
    case .stroke: put(path.box, scaled(stroked(path.look).with(kind)), reach: pen.strokeReach)
    case .fillRect:
      let box = placed(r[0], r[1], r[2], r[3])
      put(box, scaled(with(box, painted(kind, pen.fill))), reach: 0)
    case .strokeRect:
      let box = placed(r[0], r[1], r[2], r[3])
      put(box, scaled(with(box, stroked(kind))), reach: pen.strokeReach)
    case .clearRect:
      let box = placed(r[0], r[1], r[2], r[3])
      put(box, scaled(with(box, kind)), reach: 0)
    case .fillText, .strokeText:
      let isStroke = op == .strokeText, text = pen.text.place(r.text, x: r[1], y: r[2])
      let box = placed(text.x, text.y - text.ascent, text.width, text.height)
      let paint = isStroke ? painted(kind, pen.stroke).with(pen.line) : painted(kind, pen.fill)
      var look = with(box, paint).with(pen.font)
      for letter in r.text.utf8 { look = look.with(UInt64(letter)) }
      let reach = r.text.isEmpty ? 0 : text.overhang(strokeWidth: isStroke ? pen.width : 0)
      put(box, scaled(look), reach: reach)
    default:  // drawImage: canvas, the part of it, the place
      let box = placed(r[5], r[6], r[7], r[8]), version = UInt64(Canvases.get(r.int(0))?.version ?? 0)
      let scaleX = r[7] / max(1e-9, r[3]) * pen.scale, scaleY = r[8] / max(1e-9, r[4]) * pen.scale
      let look = with(box, kind.with(UInt64(r[0])).with(version))
        .with(r[1] * scaleX, steps: placeSteps).with(r[2] * scaleY, steps: placeSteps)
        .with(r[3] * scaleX, steps: placeSteps).with(r[4] * scaleY, steps: placeSteps)
      put(box, scaled(look), reach: 0)
    }
  }

  private mutating func put(_ box: Box, _ look: Fingerprint, reach: Double) {
    let seen = box.isEmpty ? box : box.grown(reach * pen.scale + 2 + pen.shadowReach).cut(pen.clip)
    guard !seen.isEmpty, let area = grid.area(minX: seen.minX, minY: seen.minY, maxX: seen.maxX, maxY: seen.maxY) else {
      areas.append(nil)
      return
    }
    let full = look.with(pen.alpha).with(pen.clipLook).with(pen.shadow)
    for row in area.rows {
      for column in area.columns { tiles[row * grid.columns + column] = tiles[row * grid.columns + column].with(full) }
    }
    areas.append(area)
  }

  private func stroked(_ look: Fingerprint) -> Fingerprint { painted(look, pen.stroke).with(pen.line).with(pen.dash) }

  // a gradient moves with the drawing
  private func painted(_ look: Fingerprint, _ paint: Pen.Paint) -> Fingerprint {
    let look = look.with(paint.look)
    if !paint.isGradient { return look }
    return scaled(look).with(pen.transform.tx, steps: placeSteps).with(pen.transform.ty, steps: placeSteps)
  }

  private func scaled(_ look: Fingerprint) -> Fingerprint {
    let t = pen.transform
    return look.with(t.a, steps: scaleSteps).with(t.b, steps: scaleSteps).with(t.c, steps: scaleSteps)
      .with(t.d, steps: scaleSteps)
  }

  private func with(_ box: Box, _ look: Fingerprint) -> Fingerprint {
    look.with(box.minX, steps: placeSteps).with(box.minY, steps: placeSteps).with(box.maxX, steps: placeSteps)
      .with(box.maxY, steps: placeSteps)
  }

  // negative sizes too
  private func placed(_ x: Double, _ y: Double, _ width: Double, _ height: Double) -> Box {
    var box = Box()
    for corner in corners(x, y, width, height) { box.add(corner.applying(pen.transform)) }
    return box
  }

  private func corners(_ x: Double, _ y: Double, _ width: Double, _ height: Double) -> [CGPoint] {
    [
      CGPoint(x: x, y: y), CGPoint(x: x + width, y: y), CGPoint(x: x + width, y: y + height),
      CGPoint(x: x, y: y + height),
    ]
  }
}
