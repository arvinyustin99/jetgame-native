// Canvas 2D on CoreGraphics. Each canvas is a bitmap; recorded commands are replayed here, for live canvases on their own queue.
import AppKit
import CoreText
import Metal

let sRGB = CGColorSpace(name: CGColorSpace.sRGB)!
final class Canvas {
  static let noSprites = CommandLine.arguments.contains("--nosprites"); static let check = CommandLine.arguments.contains("--checktiles"); static var bad = 0
  let w: Int, h: Int, mem: UnsafeMutableRawPointer, ctx: CGContext, bytes: Int
  let q = DispatchQueue(label: "canvas", qos: .userInteractive)
  let slots = DispatchSemaphore(value: 2) // at most two replays waiting
  // live canvases: finished pictures, as textures over shared memory (no copy to the GPU)
  var ring: [(MTLBuffer, MTLTexture)] = [], next = 0, shown: MTLTexture?, lock = NSLock(), live = false, stride = 0
  // state
  var ctm = CGAffineTransform.identity, path = CGMutablePath(), pctm = CGAffineTransform.identity
  var held: [(CGMutablePath, CGAffineTransform)] = []
  struct St { var fill = CGColor(srgbRed: 0, green: 0, blue: 0, alpha: 1), stroke = CGColor(srgbRed: 0, green: 0, blue: 0, alpha: 1); var fg: Grad?, sg: Grad?; var font: CTFont = Fonts.get("10px sans-serif"), align = 0, base = 0, sp = 0.0, lw = 1.0, shadowPad = 0.0, miter = true, ctm = CGAffineTransform.identity; var cap = 0, join = 0, dash: [CGFloat] = [], alpha = 1.0, ml = 10.0, smooth = true, sh: [Double] = [] }
  final class Grad { let g: CGGradient, k: Int, a: [Double]; init(_ g: CGGradient, _ k: Int, _ a: [Double]) { self.g = g; self.k = k; self.a = a } }
  var s = St(), stack: [St] = []
  // live canvases keep note of the tiles (64 x 32 points of the picture) that have something drawn: only those are wiped and copied
  var cols = 0, rows = 0, tiles: [Bool] = [], ringTiles: [[Bool]] = []
  func goLive() { if live { return }; cols = (w + 63) / 64; rows = (h + 31) / 32; tiles = Array(repeating: true, count: cols * rows); was = tiles; live = true }
  func mark(_ r: CGRect, _ pad: Double = 0) {
    if !live || r.isNull { return }; let q = r.insetBy(dx: -pad, dy: -pad).applying(ctm).insetBy(dx: -2 - s.shadowPad, dy: -2 - s.shadowPad)
    if !(q.minX < Double(w) && q.minY < Double(h) && q.maxX > 0 && q.maxY > 0) { return }
    let x0 = Int(max(0, q.minX)) / 64, x1 = Int(min(Double(w - 1), q.maxX)) / 64, y0 = Int(max(0, q.minY)) / 32, y1 = Int(min(Double(h - 1), q.maxY)) / 32
    for y in y0...y1 { for x in x0...x1 { tiles[y * cols + x] = true } }
  }
  // each run of marked tiles in a row: first byte of the row, bytes, rows of the picture
  func spans(_ t: [Bool], _ f: (Int, Int, Int, Int) -> Void) { for y in 0..<rows { var x = 0; while x < cols { if !t[y * cols + x] { x += 1; continue }; var e = x + 1; while e < cols && t[y * cols + e] { e += 1 }; f(x * 256, (min(e * 64, w) - x * 64) * 4, y * 32, min(y * 32 + 32, h)); x = e } } }
  func wipe() { if !live { memset(mem, 0, bytes); return }; spans(tiles) { o, n, y0, y1 in for y in y0..<y1 { memset(mem + y * w * 4 + o, 0, n) } }; for i in 0..<tiles.count { tiles[i] = false } }
  // the last commands of a live canvas (main thread only)
  static var drawn = 0, all = 0; static let lock2 = NSLock(); static var worst = 0, checks = 0; var twin: Canvas?, todo: Todo?, look: Look?, cells0: [UInt64] = [], lost = false, version = 0, was: [Bool] = []; static let whole = CommandLine.arguments.contains("--wholepictures")
  var last: UnsafeMutablePointer<Double>?, lastN = -1, lastCap = 0, lastS: [String] = [], lastEdits = -1
  func same(_ d: UnsafePointer<Double>, _ n: Int, _ s: [String]) -> Bool {
    if n == lastN && lastEdits == Canvases.edits && memcmp(d, last!, n * 8) == 0 && s == lastS { return true }
    if n > lastCap { last?.deallocate(); lastCap = n * 2; last = .allocate(capacity: lastCap) }; last!.update(from: d, count: n); lastN = n; lastS = s; lastEdits = Canvases.edits; return false
  }
  init(_ w: Int, _ h: Int) {
    self.w = w; self.h = h; bytes = w * 4 * h; mem = calloc(max(bytes, 64), 1)!
    ctx = CGContext(data: mem, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: sRGB, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    ctx.translateBy(x: 0, y: CGFloat(h)); ctx.scaleBy(x: 1, y: -1); ctx.setLineWidth(1); ctx.setMiterLimit(10); ctx.interpolationQuality = .low
  }
  deinit { free(mem); last?.deallocate() }
  func setCTM(_ m: CGAffineTransform) { let d = ctm.a * ctm.d - ctm.b * ctm.c; if !(abs(d) > 1e-12) { ctx.restoreGState(); ctx.saveGState() } else { ctx.concatenate(ctm.inverted()) }; ctx.concatenate(m); ctm = m }
  func sync() { if pctm != ctm { if !path.isEmpty { var t = pctm.concatenating(ctm.inverted()); if let q = path.mutableCopy(using: &t) { path = q } }; pctm = ctm } }
  func grad(_ g: Grad) { let a = g.a; if g.k == 0 { ctx.drawLinearGradient(g.g, start: CGPoint(x: a[0], y: a[1]), end: CGPoint(x: a[2], y: a[3]), options: [.drawsBeforeStartLocation, .drawsAfterEndLocation]) } else { ctx.drawRadialGradient(g.g, startCenter: CGPoint(x: a[0], y: a[1]), startRadius: a[2], endCenter: CGPoint(x: a[3], y: a[4]), endRadius: a[5], options: [.drawsBeforeStartLocation, .drawsAfterEndLocation]) } }
  func fillPath(_ p: CGPath, _ eo: Bool) {
    ctx.addPath(p); mark(p.boundingBox)
    if let g = s.fg { ctx.saveGState(); ctx.clip(using: eo ? .evenOdd : .winding); grad(g); ctx.restoreGState() } else { ctx.fillPath(using: eo ? .evenOdd : .winding) }
  }
  func strokePath(_ p: CGPath) { if p.isEmpty { return }; ctx.addPath(p); mark(p.boundingBox, s.lw * (s.miter ? 5 : 1)); if let g = s.sg { ctx.saveGState(); ctx.replacePathWithStrokedPath(); ctx.clip(); grad(g); ctx.restoreGState() } else { ctx.strokePath() } }
  // text on live canvases: a ready picture of each word, put on whole pixels (outlined letters are slow to draw)
  static var sprites: [String: (CGImage, Double, Double)] = [:]; static let sLock = NSLock()
  func sprite(_ t: String, _ X: Double, _ Y: Double, _ w: Double, _ a: Double, _ d: Double, _ line: CTLine, _ stroke: Bool) -> Bool {
    let kx = Double(ctm.a), ky = Double(ctm.d), col = stroke ? s.stroke : s.fill, c = col.components ?? [0, 0, 0, 1], pad = (a + d) * 0.3 + (stroke ? s.lw * 2 : 0) + 1
    let W = Int(((w + 2 * pad) * kx).rounded(.up)), H = Int(((a + d + 2 * pad) * ky).rounded(.up)); if W < 1 || H < 1 || W * H > 200_000 { return false }
    let k = "\(UInt(bitPattern: Unmanaged.passUnretained(s.font).toOpaque()))|\(s.sp)|\(kx)|\(ky)|\(stroke ? s.lw : -1)|\(s.miter)|\(c)|\(t)"
    Canvas.sLock.lock(); var q = Canvas.sprites[k]; Canvas.sLock.unlock()
    if q == nil {
      guard let b = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0, space: sRGB, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return false }
      b.scaleBy(x: kx, y: ky); b.translateBy(x: pad, y: d + pad); b.setFillColor(col); b.setStrokeColor(col); b.setLineWidth(s.lw); b.setLineJoin(s.miter ? .miter : .round); b.setLineCap(.round); b.setMiterLimit(10); b.setTextDrawingMode(stroke ? .stroke : .fill); b.textPosition = .zero; CTLineDraw(line, b)
      guard let im = b.makeImage() else { return false }; q = (im, pad, Double(H)); Canvas.sLock.lock(); if Canvas.sprites.count > 3000 { Canvas.sprites.removeAll() }; Canvas.sprites[k] = q; Canvas.sLock.unlock()
    }
    // the baseline is d + pad above the bottom of the picture
    let x = ((X - pad) * kx + Double(ctm.tx)).rounded(), y = (Y * ky + Double(ctm.ty) + (d + pad) * ky).rounded()
    ctx.saveGState(); ctx.concatenate(ctm.inverted()); ctx.translateBy(x: x, y: y); ctx.scaleBy(x: 1, y: -1); ctx.interpolationQuality = .none; ctx.draw(q!.0, in: CGRect(x: 0, y: 0, width: W, height: H)); ctx.restoreGState(); return true
  }
  func text(_ t: String, _ x: Double, _ y: Double, _ stroke: Bool) {
    if t.isEmpty { return }
    let (line, w) = Fonts.line(t, s.font, s.sp); var X = x, Y = y
    if s.align == 1 { X -= w / 2 } else if s.align == 2 { X -= w }
    let a = Double(CTFontGetAscent(s.font)), d = Double(CTFontGetDescent(s.font))
    if s.base == 1 { Y += (a - d) / 2 } else if s.base == 2 { Y += a } else if s.base == 3 { Y -= d }
    mark(CGRect(x: X, y: Y - a, width: w, height: a + d), (a + d) * 0.3 + (stroke ? s.lw * 2 : 0))
    if live && !Canvas.noSprites && s.shadowPad == 0 && (stroke ? s.sg : s.fg) == nil && ctm.b == 0 && ctm.c == 0 && ctm.a > 0 && ctm.d > 0 && sprite(t, X, Y, w, a, d, line, stroke) { return }
    ctx.saveGState(); ctx.translateBy(x: X, y: Y); ctx.scaleBy(x: 1, y: -1); ctx.textMatrix = .identity; ctx.textPosition = .zero
    ctx.setTextDrawingMode(stroke ? .stroke : .fill)
    if let g = s.fg, !stroke { ctx.setTextDrawingMode(.clip); CTLineDraw(line, ctx); ctx.scaleBy(x: 1, y: -1); ctx.translateBy(x: -X, y: -Y); grad(g) } else { CTLineDraw(line, ctx) }
    ctx.restoreGState()
  }
  func run(_ b: UnsafePointer<Double>, _ n: Int, _ strs: [String]) {
    var i = 0, item = -1
    func arg(_ k: Int) -> Double { b[i + k] }
    // points and sizes after an operation, how many: a call with one that is not finite is left out, as in browsers
    let points = Canvas.points
    /* [5: 2, 6: 2, 8: 4, 9: 6, 10: 8, 11: 5, 12: 4, 13: 6, 17: 4, 18: 4, 19: 4, 20: 3, 21: 3, 22: 9, 40: 5] */
    while i < n {
      let op = Int(b[i]); i += 1
      if op >= 5 && op <= 40, op <= 13 || (op >= 17 && op <= 22) || op == 40, let k = points[op] { var sum = 0.0; for j in 0..<k { sum += b[i + j] }; if !sum.isFinite { i += k; continue } }
      if todo != nil, let z = Canvas.drawOps[op] { item += 1; if !todo!.needs[item] { i += z; continue } }
      switch op {
      case 0: ctx.saveGState(); s.ctm = ctm; stack.append(s)
      case 1: if let p = stack.popLast() { ctx.restoreGState(); s = p; ctm = p.ctm }
      case 2: setCTM(CGAffineTransform(a: arg(0), b: arg(1), c: arg(2), d: arg(3), tx: arg(4), ty: arg(5))); i += 6
      case 4: path = CGMutablePath(); pctm = ctm
      case 5: sync(); path.move(to: CGPoint(x: arg(0), y: arg(1))); i += 2
      case 6: sync(); let p = CGPoint(x: arg(0), y: arg(1)); if path.isEmpty { path.move(to: p) } else { path.addLine(to: p) }; i += 2
      case 7: if !path.isEmpty { path.closeSubpath() }
      case 8: sync(); path.addRect(CGRect(x: arg(0), y: arg(1), width: arg(2), height: arg(3))); i += 4
      case 9: sync(); arc(arg(0), arg(1), arg(2), arg(2), 0, arg(3), arg(4), arg(5) != 0); i += 6
      case 10: sync(); arc(arg(0), arg(1), arg(2), arg(3), arg(4), arg(5), arg(6), arg(7) != 0); i += 8
      case 11: sync(); let p = CGPoint(x: arg(0), y: arg(1)); if path.isEmpty { path.move(to: p) }; path.addArc(tangent1End: p, tangent2End: CGPoint(x: arg(2), y: arg(3)), radius: arg(4)); i += 5
      case 12: sync(); let c = CGPoint(x: arg(0), y: arg(1)); if path.isEmpty { path.move(to: c) }; path.addQuadCurve(to: CGPoint(x: arg(2), y: arg(3)), control: c); i += 4
      case 13: sync(); let c = CGPoint(x: arg(0), y: arg(1)); if path.isEmpty { path.move(to: c) }; path.addCurve(to: CGPoint(x: arg(4), y: arg(5)), control1: c, control2: CGPoint(x: arg(2), y: arg(3))); i += 6
      case 40: sync(); let r = CGRect(x: arg(0), y: arg(1), width: arg(2), height: arg(3)).standardized; let k = min(arg(4), r.width / 2, r.height / 2); path.addRoundedRect(in: r, cornerWidth: k, cornerHeight: k); i += 5
      case 14: sync(); fillPath(path, arg(0) != 0); i += 1
      case 15: sync(); strokePath(path)
      case 16: sync(); if path.isEmpty { ctx.clip(to: .zero) } else { ctx.addPath(path); ctx.clip(using: arg(0) != 0 ? .evenOdd : .winding) }; i += 1
      case 17: let r = CGRect(x: arg(0), y: arg(1), width: arg(2), height: arg(3)); if s.fg != nil { fillPath(CGPath(rect: r, transform: nil), false) } else { mark(r); ctx.fill(r) }; i += 4
      case 18: strokePath(CGPath(rect: CGRect(x: arg(0), y: arg(1), width: arg(2), height: arg(3)), transform: nil)); i += 4
      case 19: ctx.clear(CGRect(x: arg(0), y: arg(1), width: arg(2), height: arg(3))); i += 4
      case 42: held.append((path, pctm)); path = CGMutablePath(); pctm = ctm
      case 43: if let h = held.popLast() { path = h.0; pctm = h.1 }
      case 41: if let T = todo { spans(T.dirty) { o, n, y0, y1 in for y in y0..<y1 { memset(mem + y * w * 4 + o, 0, n) } } } else { wipe() }
      case 20, 21: text(strs[Int(arg(0))], arg(1), arg(2), op == 21); i += 3
      case 22: if let src = Canvases.get(Int(arg(0))) { draw(src, CGRect(x: arg(1), y: arg(2), width: arg(3), height: arg(4)), CGRect(x: arg(5), y: arg(6), width: arg(7), height: arg(8))) }; i += 9
      case 23: s.fill = CGColor(srgbRed: arg(0), green: arg(1), blue: arg(2), alpha: arg(3)); s.fg = nil; ctx.setFillColor(s.fill); i += 4
      case 24: s.stroke = CGColor(srgbRed: arg(0), green: arg(1), blue: arg(2), alpha: arg(3)); s.sg = nil; ctx.setStrokeColor(s.stroke); i += 4
      case 25, 26:
        let k = Int(arg(0)), a = (1...6).map { arg($0) }, m = Int(arg(7)); var st: [(Double, [CGFloat])] = []
        for j in 0..<m { let o = 8 + j * 5; st.append((arg(o), [arg(o + 1), arg(o + 2), arg(o + 3), arg(o + 4)])) }
        st.sort { $0.0 < $1.0 }; if st.isEmpty { st = [(0, [0, 0, 0, 0])] }
        let g = Grad(CGGradient(colorSpace: sRGB, colorComponents: st.flatMap { $0.1 }, locations: st.map { CGFloat($0.0) }, count: st.count)!, k, a)
        if op == 25 { s.fg = g } else { s.sg = g }; i += 8 + m * 5
      case 27: s.lw = arg(0); ctx.setLineWidth(arg(0)); i += 1
      case 28: s.cap = Int(arg(0)); ctx.setLineCap(CGLineCap(rawValue: Int32(arg(0)))!); i += 1
      case 29: s.miter = arg(0) == 0; s.join = Int(arg(0)); ctx.setLineJoin(CGLineJoin(rawValue: Int32(arg(0)))!); i += 1
      case 30: let m = Int(arg(0)); s.dash = (0..<m).map { CGFloat(arg(1 + $0)) }; ctx.setLineDash(phase: 0, lengths: s.dash); i += 1 + m
      case 31: i += 1
      case 32: s.font = Fonts.get(strs[Int(arg(0))]); i += 1
      case 33: s.align = Int(arg(0)); i += 1
      case 34: s.base = Int(arg(0)); i += 1
      case 35: s.alpha = arg(0); ctx.setAlpha(arg(0)); i += 1
      case 36: s.sh = (0..<7).map { arg($0) }; s.shadowPad = arg(4) > 0 && arg(3) > 0 ? arg(4) * 2 + max(abs(arg(5)), abs(arg(6))) : 0; if arg(4) > 0 && arg(3) > 0 { ctx.setShadow(offset: CGSize(width: arg(5), height: -arg(6)), blur: arg(4), color: CGColor(srgbRed: arg(0), green: arg(1), blue: arg(2), alpha: arg(3))) } else { ctx.setShadow(offset: .zero, blur: 0, color: nil) }; i += 7
      case 37: s.smooth = arg(0) != 0; ctx.interpolationQuality = arg(0) != 0 ? .low : .none; i += 1
      case 38: s.sp = arg(0); i += 1
      case 39: s.ml = arg(0); ctx.setMiterLimit(arg(0)); i += 1
      default: fatalError("canvas op \(op) at \(i) of \(n)")
      }
    }
  }
  func arc(_ x: Double, _ y: Double, _ rx: Double, _ ry: Double, _ rot: Double, _ a0: Double, _ a1: Double, _ ccw: Bool) {
    var t = CGAffineTransform(translationX: x, y: y).rotated(by: rot).scaledBy(x: max(rx, 1e-6), y: max(ry, 1e-6)); var d = a1 - a0; let tau = 2 * Double.pi
    if !ccw { if d >= tau { d = tau } else { d = d.truncatingRemainder(dividingBy: tau); if d < 0 { d += tau } } } else { if d <= -tau { d = -tau } else { d = d.truncatingRemainder(dividingBy: tau); if d > 0 { d -= tau } } }
    let p = CGPoint(x: cos(a0), y: sin(a0)).applying(t); if path.isEmpty { path.move(to: p) } else { path.addLine(to: p) }
    if d != 0 { withUnsafePointer(to: &t) { path.addRelativeArc(center: .zero, radius: 1, startAngle: a0, delta: d, transform: $0.pointee) } }
  }
  func draw(_ c: Canvas, _ s: CGRect, _ d: CGRect) {
    if d.width == 0 || d.height == 0 { return }
    // a view on the part needed, so huge maps are not copied
    let r = s.integral.intersection(CGRect(x: 0, y: 0, width: c.w, height: c.h)); if r.isEmpty || r.isNull { return }
    let kx = d.width / s.width, ky = d.height / s.height, D = CGRect(x: d.minX + (r.minX - s.minX) * kx, y: d.minY + (r.minY - s.minY) * ky, width: r.width * kx, height: r.height * ky)
    let off = Int(r.minY) * c.w * 4 + Int(r.minX) * 4, len = (Int(r.height) - 1) * c.w * 4 + Int(r.width) * 4
    guard let pr = CGDataProvider(dataInfo: Unmanaged.passRetained(c).toOpaque(), data: c.mem + off, size: len, releaseData: { i, _, _ in Unmanaged<Canvas>.fromOpaque(i!).release() }),
      let im = CGImage(width: Int(r.width), height: Int(r.height), bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: c.w * 4, space: sRGB, bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue), provider: pr, decode: nil, shouldInterpolate: true, intent: .defaultIntent) else { return }
    mark(d); let part = r != s; ctx.saveGState(); if part { ctx.clip(to: d) }; ctx.translateBy(x: D.minX, y: D.maxY); ctx.scaleBy(x: 1, y: -1); ctx.draw(im, in: CGRect(x: 0, y: 0, width: D.width, height: D.height)); ctx.restoreGState()
  }
  func publish(_ dev: MTLDevice) { // copy the finished picture to memory the GPU reads
    if ring.isEmpty {
      stride = (w * 4 + 255) & ~255
      for _ in 0..<4 { let b = dev.makeBuffer(length: stride * h, options: .storageModeShared)!, d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .rgba8Unorm, width: w, height: h, mipmapped: false); d.storageMode = .shared; d.usage = .shaderRead; ring.append((b, b.makeTexture(descriptor: d, offset: 0, bytesPerRow: stride)!)) }
    }
    let now = todo?.dirty ?? { var u = tiles; for i in 0..<u.count where was[i] { u[i] = true }; return u }(); if todo == nil { was = tiles }
    if ringTiles.isEmpty { ringTiles = Array(repeating: Array(repeating: true, count: cols * rows), count: 4) }
    for k in 0..<4 { for i in 0..<now.count where now[i] { ringTiles[k][i] = true } }
    next = (next + 1) % 4; let (b, t) = ring[next]
    spans(ringTiles[next]) { o, n, y0, y1 in for y in y0..<y1 { memcpy(b.contents() + y * stride + o, mem + y * w * 4 + o, n) } }; for i in 0..<now.count { ringTiles[next][i] = false }
    if Canvas.check { for y in 0..<h where memcmp(b.contents() + y * stride, mem + y * w * 4, w * 4) != 0 { Canvas.bad += 1; if Canvas.bad < 5 { print("CANVAS TILES WRONG: size \(w) x \(h), row \(y)") } } }
    lock.lock(); shown = t; lock.unlock()
  }
}
// Live canvases, continued: only the tiles that look different from the last picture are drawn again. A first pass over the commands (no drawing)
// notes for every tile what touches it, as one number; where the number is the same as last time the tile stays as it is.
// Positions count in quarters of a screen point, so shaking too small to see changes nothing.
struct Todo { var dirty: [Bool], needs: [Bool] }
extension Canvas {
  static let points = [5: 2, 6: 2, 8: 4, 9: 6, 10: 8, 11: 5, 12: 4, 13: 6, 17: 4, 18: 4, 19: 4, 20: 3, 21: 3, 22: 9, 40: 5]
  static let drawOps = [14: 1, 15: 0, 17: 4, 18: 4, 19: 4, 20: 3, 21: 3, 22: 9] // and how many numbers follow
  static let sizes = [0: 0, 1: 0, 2: 6, 4: 0, 5: 2, 6: 2, 7: 0, 8: 4, 9: 6, 10: 8, 11: 5, 12: 4, 13: 6, 14: 1, 15: 0, 16: 1, 17: 4, 18: 4, 19: 4, 20: 3, 21: 3, 22: 9, 23: 4, 24: 4, 27: 1, 28: 1, 29: 1, 31: 1, 32: 1, 33: 1, 34: 1, 35: 1, 36: 7, 37: 1, 38: 1, 39: 1, 40: 5, 41: 0, 42: 0, 43: 0]
  struct Box { var a = 1e30, b = 1e30, c = -1e30, d = -1e30; var empty: Bool { !(c >= a && d >= b) }
    mutating func add(_ x: Double, _ y: Double, _ r: Double = 0) { a = min(a, x - r); b = min(b, y - r); c = max(c, x + r); d = max(d, y + r) }
    func cut(_ o: Box) -> Box { Box(a: max(a, o.a), b: max(b, o.b), c: min(c, o.c), d: min(d, o.d)) } }
  struct Look { var m = (1.0, 0.0, 0.0, 1.0, 0.0, 0.0), k = 1.0, fill: UInt64 = 1, line: UInt64 = 2, cap = 0, join = 0, ml = 10.0, dash: UInt64 = 0, txt: UInt64 = 4, all: UInt64 = 5, shade: UInt64 = 0, clipH: UInt64 = 0, clip = Box(a: -1e9, b: -1e9, c: 1e9, d: 1e9), lw = 1.0, miter = true, font: CTFont, al = 0, ba = 0, sp = 0.0, pad = 0.0, gf = false, gl = false
    var pen: UInt64 { Canvas.mix(Canvas.mix(Canvas.mix(UInt64(cap * 8 + join), lw, 64), ml, 16), 3) } }
  @inline(__always) static func mix(_ h: UInt64, _ v: UInt64) -> UInt64 { var q = (h ^ v) &* 0x9E3779B97F4A7C15; q ^= q >> 29; return q }
  @inline(__always) static func mix(_ h: UInt64, _ v: Double, _ f: Double) -> UInt64 { let q = (v * f).rounded(); return mix(h, UInt64(bitPattern: abs(q) < 9e15 ? Int64(q) : Int64(v.bitPattern & 0xffffffff))) }
  // the commands without drawing: nil when this picture builds on the last one and must be drawn as a whole
  func plan(_ b: UnsafePointer<Double>, _ n: Int, _ strs: [String]) -> Todo? {
    let Q = Canvas.check ? 65536.0 : 2.0, K = Canvas.check ? 1e9 : 1024.0, mix2 = { (h: UInt64, v: Double, f: Double) in Canvas.mix(h, v, f) }
    var L = look ?? Look(m: (Double(ctm.a), Double(ctm.b), Double(ctm.c), Double(ctm.d), Double(ctm.tx), Double(ctm.ty)), k: Double(max(hypot(ctm.a, ctm.b), hypot(ctm.c, ctm.d))), lw: s.lw, miter: s.miter, font: s.font, al: s.align, ba: s.base, sp: s.sp), st: [Look] = [], i = 0, cells = [UInt64](repeating: 0, count: cols * rows), at: [(Int32, Int32, Int32, Int32)] = [], wiped = -1, ok = true
    var P = Box(), ph: UInt64 = 7, held: [(Box, UInt64)] = []
    func A(_ k: Int) -> Double { b[i + k] }
    func dev(_ x: Double, _ y: Double) -> (Double, Double) { let m = L.m; return (m.0 * x + m.2 * y + m.4, m.1 * x + m.3 * y + m.5) }
    func pt(_ x: Double, _ y: Double, _ r: Double = 0) { let (X, Y) = dev(x, y); P.add(X, Y, r * L.k); ph = mix2(mix2(ph, X, Q), Y, Q) }
    func rect(_ x: Double, _ y: Double, _ w: Double, _ h: Double) -> Box { var B = Box(); for (a, c) in [(x, y), (x + w, y), (x, y + h), (x + w, y + h)] { let (X, Y) = dev(a, c); B.add(X, Y) }; return B }
    func scale(_ h: UInt64) -> UInt64 { let m = L.m; return mix2(mix2(mix2(mix2(h, m.0, K), m.1, K), m.2, K), m.3, K) }
    func put(_ B0: Box, _ h0: UInt64, _ pad: Double) {
      var B = B0; if B.empty { at.append((0, -1, 0, -1)); return }; let p = pad * L.k + 2 + L.pad; B.a -= p; B.b -= p; B.c += p; B.d += p; B = B.cut(L.clip)
      if !(B.a < Double(w) && B.b < Double(h) && B.c > 0 && B.d > 0) || B.empty { at.append((0, -1, 0, -1)); return }
      let x0 = Int(max(0, B.a)) / 64, x1 = Int(min(Double(w - 1), B.c)) / 64, y0 = Int(max(0, B.b)) / 32, y1 = Int(min(Double(h - 1), B.d)) / 32, H = Canvas.mix(Canvas.mix(Canvas.mix(h0, L.all), L.clipH), L.shade)
      for y in y0...y1 { for x in x0...x1 { cells[y * cols + x] = Canvas.mix(cells[y * cols + x], H) } }; at.append((Int32(x0), Int32(x1), Int32(y0), Int32(y1)))
    }
    func box4(_ h: UInt64, _ B: Box) -> UInt64 { mix2(mix2(mix2(mix2(h, B.a, Q), B.b, Q), B.c, Q), B.d, Q) }
    func ink(_ h: UInt64, _ g: Bool) -> UInt64 { g ? mix2(mix2(scale(h), L.m.4, Q), L.m.5, Q) : h }
    while i < n && ok {
      let op = Int(b[i]); i += 1
      if op >= 5 && op <= 40, let k = Canvas.points[op] { var sum = 0.0; for j in 0..<k { sum += b[i + j] }; if !sum.isFinite { i += k; continue } }
      switch op {
      case 0: st.append(L)
      case 1: if let q = st.popLast() { L = q } else { ok = false }
      case 2: L.m = (A(0), A(1), A(2), A(3), A(4), A(5)); L.k = max(hypot(A(0), A(1)), hypot(A(2), A(3))); if abs(A(0) * A(3) - A(1) * A(2)) < 1e-12 { ok = false }
      case 4: P = Box(); ph = 7
      case 5, 6: pt(A(0), A(1)); ph = Canvas.mix(ph, UInt64(op))
      case 7: ph = Canvas.mix(ph, 77)
      case 8, 40: let B = [(A(0), A(1)), (A(0) + A(2), A(1)), (A(0) + A(2), A(1) + A(3)), (A(0), A(1) + A(3))]; for (x, y) in B { pt(x, y) }; ph = Canvas.mix(ph, UInt64(op)); if op == 40 { ph = mix2(ph, A(4) * L.k, Q) }
      case 9, 10: let e = op == 10, r = e ? max(A(2), A(3)) : A(2); pt(A(0), A(1), abs(r)); ph = mix2(mix2(mix2(ph, A(2) * L.k, Q), e ? A(3) * L.k : 0, Q), e ? A(4) : 0, K); let f = max(8, abs(r) * L.k) * Q, o = e ? 5 : 3; ph = mix2(mix2(mix2(ph, A(o), f), A(o + 1), f), A(o + 2), 1); ph = mix2(mix2(ph, L.m.0, K), L.m.1, K)
      case 11: pt(A(0), A(1)); pt(A(2), A(3)); ph = mix2(ph, A(4) * L.k, Q)
      case 12: pt(A(0), A(1)); pt(A(2), A(3)); ph = Canvas.mix(ph, 12)
      case 13: pt(A(0), A(1)); pt(A(2), A(3)); pt(A(4), A(5)); ph = Canvas.mix(ph, 13)
      case 14: put(P, mix2(ink(Canvas.mix(ph, L.fill), L.gf), A(0), 1), 0)
      case 15: put(P, scale(Canvas.mix(Canvas.mix(Canvas.mix(ink(Canvas.mix(ph, L.line), L.gl), L.pen), L.dash), 15)), L.lw * (L.miter ? 5 : 1))
      case 16: if st.isEmpty { ok = false }; L.clip = P.empty ? Box(a: 0, b: 0, c: -1, d: -1) : L.clip.cut(Box(a: P.a - 1, b: P.b - 1, c: P.c + 1, d: P.d + 1)); L.clipH = Canvas.mix(mix2(L.clipH, A(0), 1), ph)
      case 17: let B = rect(A(0), A(1), A(2), A(3)); put(B, scale(box4(ink(Canvas.mix(17, L.fill), L.gf), B)), 0)
      case 18: let B = rect(A(0), A(1), A(2), A(3)); put(B, scale(box4(Canvas.mix(Canvas.mix(ink(Canvas.mix(18, L.line), L.gl), L.pen), L.dash), B)), L.lw * (L.miter ? 5 : 1))
      case 19: let B = rect(A(0), A(1), A(2), A(3)); put(B, scale(box4(19, B)), 0)
      case 20, 21:
        let t = strs[Int(A(0))], (_, wd) = Fonts.line(t, L.font, L.sp), a = Double(CTFontGetAscent(L.font)), d = Double(CTFontGetDescent(L.font)); var X = A(1), Y = A(2)
        if L.al == 1 { X -= wd / 2 } else if L.al == 2 { X -= wd }; if L.ba == 1 { Y += (a - d) / 2 } else if L.ba == 2 { Y += a } else if L.ba == 3 { Y -= d }
        let B = rect(X, Y - a, wd, a + d); var H = Canvas.mix(box4(op == 21 ? ink(Canvas.mix(Canvas.mix(21, L.line), L.pen), L.gl) : ink(Canvas.mix(20, L.fill), L.gf), B), L.txt); for u in t.utf8 { H = Canvas.mix(H, UInt64(u)) }
        put(B, scale(H), t.isEmpty ? 0 : (a + d) * 0.3 + (op == 21 ? L.lw * 2 : 0))
      case 22: let B = rect(A(5), A(6), A(7), A(8)), c = Canvases.get(Int(A(0))), kx = A(7) / max(1e-9, A(3)) * L.k, ky = A(8) / max(1e-9, A(4)) * L.k
        put(B, scale(mix2(mix2(mix2(mix2(box4(Canvas.mix(Canvas.mix(22, UInt64(A(0))), UInt64(c?.version ?? 0)), B), A(1) * kx, Q), A(2) * ky, Q), A(3) * kx, Q), A(4) * ky, Q)), 0)
      case 23, 24: var H: UInt64 = 23; for j in 0..<4 { H = mix2(H, A(j), 255) }; if op == 23 { L.fill = H; L.gf = false } else { L.line = H; L.gl = false }
      case 25, 26: let m = Int(A(7)); var H: UInt64 = 25; for j in 0..<(8 + m * 5) { H = mix2(H, A(j), 255) }; if op == 25 { L.fill = H; L.gf = true } else { L.line = H; L.gl = true }; i += 8 + m * 5; continue
      case 27: L.lw = A(0)
      case 28: L.cap = Int(A(0)); case 29: L.join = Int(A(0)); L.miter = A(0) == 0; case 39: L.ml = A(0)
      case 30: let m = Int(A(0)); L.dash = 0; for j in 0..<m { L.dash = mix2(Canvas.mix(L.dash, 30), A(1 + j), 16) }; i += 1 + m; continue
      case 32: L.font = Fonts.get(strs[Int(A(0))]); L.txt = Canvas.mix(4, UInt64(UInt(bitPattern: Unmanaged.passUnretained(L.font).toOpaque())))
      case 33: L.al = Int(A(0)); case 34: L.ba = Int(A(0)); case 38: L.sp = A(0)
      case 35: L.all = mix2(5, A(0), 255)
      case 36: L.pad = A(4) > 0 && A(3) > 0 ? A(4) * 2 + max(abs(A(5)), abs(A(6))) : 0; L.shade = 0; if L.pad > 0 { for j in 0..<7 { L.shade = mix2(L.shade, A(j), 255) } }
      case 41: if !st.isEmpty { ok = false }; for j in 0..<cells.count { cells[j] = 0 }; wiped = at.count
      case 42: held.append((P, ph)); P = Box(); ph = 7
      case 43: if let q = held.popLast() { P = q.0; ph = q.1 }
      default: break
      }
      i += Canvas.sizes[op] ?? 0
    }
    ok = ok && st.isEmpty && wiped == 0 && stack.isEmpty; look = ok ? L : nil
    if !ok { if lost { return nil }; cells0 = []; return nil }
    var D = [Bool](repeating: false, count: cells.count), any = false; if cells0.isEmpty { for j in 0..<D.count { D[j] = true }; any = true } else { for j in 0..<D.count where cells[j] != cells0[j] { D[j] = true; any = true } }
    cells0 = cells; if !any { return Todo(dirty: [], needs: []) }
    let N = at.map { r -> Bool in if r.1 < r.0 { return false }; for y in Int(r.2)...Int(r.3) { for x in Int(r.0)...Int(r.1) where D[y * cols + x] { return true } }; return false }
    return Todo(dirty: D, needs: N)
  }
  // what the state is after a picture must be there for the next one, without the clip to the changed tiles
  func restate() {
    ctx.setLineWidth(s.lw); ctx.setLineCap(CGLineCap(rawValue: Int32(s.cap))!); ctx.setLineJoin(CGLineJoin(rawValue: Int32(s.join))!); ctx.setLineDash(phase: 0, lengths: s.dash); ctx.setMiterLimit(s.ml); ctx.setAlpha(s.alpha); ctx.interpolationQuality = s.smooth ? .low : .none; ctx.setFillColor(s.fill); ctx.setStrokeColor(s.stroke)
    if s.shadowPad > 0 { ctx.setShadow(offset: CGSize(width: s.sh[5], height: -s.sh[6]), blur: s.sh[4], color: CGColor(srgbRed: s.sh[0], green: s.sh[1], blue: s.sh[2], alpha: s.sh[3])) } else { ctx.setShadow(offset: .zero, blur: 0, color: nil) }
  }
  // draws a live picture; false when nothing changed
  // the list of changed tiles (todo) belongs to one picture only: anything drawn outside show() must not see it
  func now(_ b: UnsafePointer<Double>, _ n: Int, _ strs: [String]) { todo = nil; look = nil; cells0 = []; version += 1; run(b, n, strs) }
  func show(_ b: UnsafePointer<Double>, _ n: Int, _ strs: [String]) -> Bool {
    todo = nil; if lost || Canvas.whole { version += 1; run(b, n, strs); return true }
    guard let T = plan(b, n, strs) else { lost = true; version += 1; run(b, n, strs); return true } // such a canvas is always drawn as a whole from here on
    Canvas.lock2.lock(); Canvas.drawn += T.dirty.reduce(0) { $0 + ($1 ? 1 : 0) }; Canvas.all += cols * rows; Canvas.lock2.unlock()
    version += 1; if T.dirty.isEmpty { quietRun(b, n, strs); return false }
    let c0 = ctm; var R: [CGRect] = []; spans(T.dirty) { o, m, y0, y1 in R.append(CGRect(x: o / 4, y: y0, width: m / 4, height: y1 - y0)) }
    ctx.saveGState(); ctx.concatenate(ctm.inverted()); ctx.clip(to: R); ctx.concatenate(ctm); todo = T; run(b, n, strs); let c1 = ctm; ctx.restoreGState(); ctm = c0; setCTM(c1); restate(); if Canvas.check { compare(b, n, strs) }; return true
  }
  // --checktiles: the same commands drawn as a whole must give the same picture
  func compare(_ b: UnsafePointer<Double>, _ n: Int, _ strs: [String]) {
    if twin == nil { twin = Canvas(w, h); twin!.goLive(); twin!.s = s; if cells0.isEmpty { return } }; let t = twin!; t.run(b, n, strs); var worst = 0, where_ = 0; let p = mem.assumingMemoryBound(to: UInt8.self), q = t.mem.assumingMemoryBound(to: UInt8.self)
    for y in 0..<h where memcmp(p + y * w * 4, q + y * w * 4, w * 4) != 0 { for x in 0..<(w * 4) { let d = abs(Int(p[y * w * 4 + x]) - Int(q[y * w * 4 + x])); if d > worst { worst = d; where_ = y * w + x / 4 } } }
    Canvas.checks += 1; if worst > Canvas.worst { Canvas.worst = worst; print("TILES: size \(w) x \(h) differs by \(worst) of 255 at \(where_ % w), \(where_ / w)") }
  }
  // nothing to draw, only the state to carry over
  func quietRun(_ b: UnsafePointer<Double>, _ n: Int, _ strs: [String]) { var k = 0, i = 0; while i < n { let op = Int(b[i]); i += 1; if Canvas.drawOps[op] != nil { k += 1 }; if op == 25 || op == 26 { i += 8 + Int(b[i + 7]) * 5 } else if op == 30 { i += 1 + Int(b[i]) } else { i += Canvas.sizes[op] ?? 0 } }; todo = Todo(dirty: Array(repeating: false, count: cols * rows), needs: Array(repeating: false, count: k)); run(b, n, strs) }
}
enum Canvases {
  static var all: [Int: Canvas] = [:], edits = 0; static let lock = NSLock()
  static func get(_ i: Int) -> Canvas? { lock.lock(); defer { lock.unlock() }; return all[i] }
  static func set(_ i: Int, _ c: Canvas?) { lock.lock(); all[i] = c; lock.unlock() }
}
enum Fonts {
  static var fonts: [String: CTFont] = [:], lines: [String: (CTLine, Double)] = [:]; static let lock = NSRecursiveLock()
  static func get(_ css: String) -> CTFont {
    lock.lock(); defer { lock.unlock() }
    if let f = fonts[css] { return f }
    var weight = 400, size = 10.0, italic = false, fam = "sans-serif"
    if let r = css.range(of: #"([\d.]+)px(/[\d.]+)?\s*"#, options: .regularExpression) {
      size = Double(css[r].prefix { $0.isNumber || $0 == "." }) ?? 10; fam = String(css[r.upperBound...])
      for p in css[..<r.lowerBound].split(separator: " ") { if p == "italic" { italic = true } else if p == "bold" { weight = 700 } else if let v = Int(p) { weight = v } }
    }
    let W: NSFont.Weight = weight >= 900 ? .black : weight >= 800 ? .heavy : weight >= 700 ? .bold : weight >= 600 ? .semibold : weight >= 500 ? .medium : weight <= 300 ? .light : .regular
    var f: NSFont? = nil
    for n in fam.split(separator: ",").map({ $0.trimmingCharacters(in: CharacterSet(charactersIn: " \"'")) }) {
      if n == "SF Mono" || n == "Menlo" || n == "monospace" { f = .monospacedSystemFont(ofSize: size, weight: W) } else if n == "system-ui" || n == "-apple-system" { f = .systemFont(ofSize: size, weight: W) } else if n == "sans-serif" { f = NSFont(name: "Helvetica", size: size) } else { f = NSFont(name: n, size: size) }
      if let g = f { if n != "SF Mono" && n != "system-ui" && n != "-apple-system" && n != "monospace" && n != "Menlo" && weight >= 600 { f = NSFontManager.shared.convert(g, toHaveTrait: .boldFontMask) }; break }
    }
    if italic, let g = f { f = NSFontManager.shared.convert(g, toHaveTrait: .italicFontMask) }
    let r = (f ?? .systemFont(ofSize: size, weight: W)) as CTFont; fonts[css] = r; return r
  }
  static func line(_ t: String, _ f: CTFont, _ sp: Double) -> (CTLine, Double) {
    let k = "\(UInt(bitPattern: Unmanaged.passUnretained(f).toOpaque()))|\(sp)|\(t)"; lock.lock(); defer { lock.unlock() }
    if let l = lines[k] { return l }
    var a: [NSAttributedString.Key: Any] = [.font: f, NSAttributedString.Key(kCTForegroundColorFromContextAttributeName as String): true]; if sp != 0 { a[.kern] = sp }
    let l = CTLineCreateWithAttributedString(NSAttributedString(string: t, attributes: a)), w = CTLineGetTypographicBounds(l, nil, nil, nil)
    if lines.count > 6000 { lines.removeAll() }; lines[k] = (l, w); return (l, w)
  }
}
