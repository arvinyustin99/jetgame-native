// A path in the units of the transform it was last added to.
import CoreGraphics

struct PathBuilder {
  private(set) var path = CGMutablePath()
  private var transform = CGAffineTransform.identity

  init() {}
  init(_ transform: CGAffineTransform) { self.transform = transform }

  mutating func use(_ new: CGAffineTransform) {
    if new == transform { return }
    var change = transform.concatenating(new.inverted())
    if !path.isEmpty, let moved = path.mutableCopy(using: &change) { path = moved }
    transform = new
  }

  func add(_ op: DrawOp, _ r: DrawingReader) {
    switch op {
    case .moveTo: path.move(to: r.point(0))
    case .lineTo: line(to: r.point(0))
    case .closePath: if !path.isEmpty { path.closeSubpath() }
    case .rect: path.addRect(r.rect(0))
    case .roundRect:
      let rect = r.rect(0).standardized, corner = min(r[4], rect.width / 2, rect.height / 2)
      path.addRoundedRect(in: rect, cornerWidth: corner, cornerHeight: corner)
    case .arc:
      addArc(center: r.point(0), radii: (r[2], r[2]), rotation: 0, from: r[3], to: r[4], backwards: r.flag(5))
    case .ellipse:
      addArc(center: r.point(0), radii: (r[2], r[3]), rotation: r[4], from: r[5], to: r[6], backwards: r.flag(7))
    case .arcTo:
      start(at: r.point(0))
      path.addArc(tangent1End: r.point(0), tangent2End: r.point(2), radius: r[4])
    case .quadraticTo:
      start(at: r.point(0))
      path.addQuadCurve(to: r.point(2), control: r.point(0))
    case .bezierTo:
      start(at: r.point(0))
      path.addCurve(to: r.point(4), control1: r.point(0), control2: r.point(2))
    default: break
    }
  }

  private func start(at point: CGPoint) { if path.isEmpty { path.move(to: point) } }
  private func line(to point: CGPoint) { if path.isEmpty { path.move(to: point) } else { path.addLine(to: point) } }

  private func addArc(
    center: CGPoint, radii: (Double, Double), rotation: Double, from: Double, to: Double, backwards: Bool
  ) {
    let place = CGAffineTransform(translationX: center.x, y: center.y).rotated(by: rotation)
      .scaledBy(x: max(radii.0, 1e-6), y: max(radii.1, 1e-6))
    let turn = Self.turn(from: from, to: to, backwards: backwards)
    line(to: CGPoint(x: cos(from), y: sin(from)).applying(place))
    if turn != 0 { path.addRelativeArc(center: .zero, radius: 1, startAngle: from, delta: turn, transform: place) }
  }

  // as in browsers: at most one full turn
  private static func turn(from: Double, to: Double, backwards: Bool) -> Double {
    let full = 2 * Double.pi, angle = backwards ? from - to : to - from
    var turn = full
    if angle < full {
      turn = angle.truncatingRemainder(dividingBy: full)
      if turn < 0 { turn += full }
    }
    return backwards ? -turn : turn
  }
}
