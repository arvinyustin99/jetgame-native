// Recorded 2D drawing: operations with their numbers in one list, as js/canvas/ops.js writes them.
import Foundation

enum DrawOp: Int, CaseIterable {
  case save, restore, transform
  case beginPath = 4, moveTo, lineTo, closePath, rect, arc, ellipse, arcTo, quadraticTo, bezierTo
  case fill, stroke, clip, fillRect, strokeRect, clearRect, fillText, strokeText, drawImage
  case fillColor, strokeColor, fillGradient, strokeGradient
  case lineWidth, lineCap, lineJoin, lineDash, lineDashOffset, font, textAlign, textBaseline, alpha, shadow, smoothing,
    letterSpacing, miterLimit
  case roundRect, clear, holdPath, returnPath

  // how many numbers follow; gradients and dashes say it themselves
  fileprivate var numbers: Int {
    switch self {
    case .save, .restore, .beginPath, .closePath, .stroke, .clear, .holdPath, .returnPath: return 0
    case .fill, .clip, .lineWidth, .lineCap, .lineJoin, .lineDashOffset, .font, .textAlign, .textBaseline, .alpha,
      .smoothing, .letterSpacing, .miterLimit, .lineDash:
      return 1
    case .moveTo, .lineTo: return 2
    case .fillText, .strokeText: return 3
    case .rect, .quadraticTo, .fillRect, .strokeRect, .clearRect, .fillColor, .strokeColor: return 4
    case .arcTo, .roundRect: return 5
    case .transform, .arc, .bezierTo: return 6
    case .shadow: return 7
    case .ellipse, .fillGradient, .strokeGradient: return 8
    case .drawImage: return 9
    }
  }

  // places and sizes: a call with one that is not finite is left out, as in browsers
  fileprivate var hasPlace: Bool {
    switch self {
    case .moveTo, .lineTo, .rect, .arc, .ellipse, .arcTo, .quadraticTo, .bezierTo, .roundRect, .fillRect, .strokeRect,
      .clearRect, .fillText, .strokeText, .drawImage:
      return true
    default: return false
    }
  }

  var leavesInk: Bool {
    switch self {
    case .fill, .stroke, .fillRect, .strokeRect, .clearRect, .fillText, .strokeText, .drawImage: return true
    default: return false
    }
  }
}

struct Drawing {
  let numbers: UnsafePointer<Double>, count: Int, texts: [String]
  private var memory: Memory?

  // the script's own numbers, gone after the call
  init(_ numbers: UnsafePointer<Double>, _ count: Int, _ texts: [String]) {
    self.numbers = numbers
    self.count = count
    self.texts = texts
  }

  func copy() -> Drawing {
    let memory = Memory(numbers, count)
    var copy = Drawing(memory.numbers, count, texts)
    copy.memory = memory
    return copy
  }

  func isSame(as other: Drawing) -> Bool {
    count == other.count && memcmp(numbers, other.numbers, count * MemoryLayout<Double>.size) == 0 && texts == other.texts
  }

  private final class Memory {
    let numbers: UnsafeMutablePointer<Double>
    init(_ source: UnsafePointer<Double>, _ count: Int) {
      numbers = .allocate(capacity: count)
      numbers.update(from: source, count: count)
    }
    deinit { numbers.deallocate() }
  }
}

struct DrawingReader {
  private(set) var numbers: UnsafePointer<Double>  // of the operation read last
  private var next: UnsafePointer<Double>
  private let end: UnsafePointer<Double>, texts: [String]

  private struct Shape {
    let op: DrawOp?, numbers: Int, hasPlace: Bool
  }
  private static let shapes: [Shape] = (0...DrawOp.returnPath.rawValue).map {
    let op = DrawOp(rawValue: $0)
    return Shape(op: op, numbers: op?.numbers ?? 0, hasPlace: op?.hasPlace ?? false)
  }
  private let shapes = Self.shapes

  init(_ drawing: Drawing) {
    numbers = drawing.numbers
    next = drawing.numbers
    end = drawing.numbers + drawing.count
    texts = drawing.texts
  }

  @inline(__always) subscript(i: Int) -> Double { numbers[i] }
  func int(_ i: Int) -> Int { Int(numbers[i]) }
  func flag(_ i: Int) -> Bool { numbers[i] != 0 }
  var text: String { texts[int(0)] }
  func point(_ i: Int) -> CGPoint { CGPoint(x: numbers[i], y: numbers[i + 1]) }
  func rect(_ i: Int) -> CGRect { CGRect(x: numbers[i], y: numbers[i + 1], width: numbers[i + 2], height: numbers[i + 3]) }

  mutating func read() -> DrawOp? {
    while next < end {
      let code = Int(next[0])
      guard code < shapes.count, let op = shapes[code].op else { fatalError("canvas operation \(code)") }
      numbers = next + 1
      next = numbers + length(op, shapes[code].numbers)
      if shapes[code].hasPlace && !isFinite(shapes[code].numbers) { continue }
      return op
    }
    return nil
  }

  private func length(_ op: DrawOp, _ fixed: Int) -> Int {
    switch op {
    case .fillGradient, .strokeGradient: return fixed + int(7) * 5
    case .lineDash: return fixed + int(0)
    default: return fixed
    }
  }

  private func isFinite(_ count: Int) -> Bool {
    var sum = 0.0
    for i in 0..<count { sum += numbers[i] }
    return sum.isFinite
  }
}
