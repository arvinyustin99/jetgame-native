// --checktiles: drawing only the changed tiles must give the same picture as drawing the whole.
import Foundation

final class TileCheck {
  static let isOn = Options.has("--checktiles")
  private static var wrongRows = 0
  private var whole: Canvas?

  func startAgain() { whole = nil }  // after a picture drawn whole, whose settings the copy here did not get

  // before the drawing: the copy begins with the same settings
  func begin(_ canvas: Canvas) {
    if whole != nil { return }
    whole = Canvas(canvas.width, canvas.height)
    whole!.setTransform(canvas.transform)
    whole!.style = canvas.style
    whole!.style.apply(to: whole!.context)
    whole!.becomeLive()
  }

  func compare(_ canvas: Canvas, _ drawing: Drawing) {
    whole!.replay(drawing, only: nil)
    let width = canvas.width
    var worst = 0, place = (x: 0, y: 0)
    for y in 0..<canvas.height {
      let one = canvas.row(y), other = whole!.row(y)
      if memcmp(one, other, width * 4) == 0 { continue }
      for i in 0..<width * 4 where abs(Int(one[i]) - Int(other[i])) > worst {
        worst = abs(Int(one[i]) - Int(other[i]))
        place = (i / 4, y)
      }
    }
    if TileStatistics.check(worst) {
      print("TILES: size \(width) x \(canvas.height) differs by \(worst) of 255 at \(place.x), \(place.y)")
    }
  }

  static func compareCopy(_ copy: UnsafeRawPointer, _ rowBytes: Int, _ memory: UnsafeRawPointer, _ grid: TileGrid) {
    for row in 0..<grid.height
    where memcmp(copy + row * rowBytes, memory + row * grid.width * 4, grid.width * 4) != 0 {
      wrongRows += 1
      if wrongRows < 5 { print("CANVAS TILES WRONG: size \(grid.width) x \(grid.height), row \(row)") }
    }
  }
}

struct TileStatistics {
  private(set) var drawn = 0, all = 0, checks = 0, worst = 0

  private static var numbers = TileStatistics()
  private static let lock = NSLock()
  static var now: TileStatistics { lock.withLock { numbers } }

  static func count(_ dirty: [Bool]) {
    lock.withLock {
      numbers.drawn += dirty.reduce(0) { $0 + ($1 ? 1 : 0) }
      numbers.all += dirty.count
    }
  }

  // true when it is the largest difference so far
  static func check(_ difference: Int) -> Bool {
    lock.withLock {
      numbers.checks += 1
      if difference <= numbers.worst { return false }
      numbers.worst = difference
      return true
    }
  }
}
