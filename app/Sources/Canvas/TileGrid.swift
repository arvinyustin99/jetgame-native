// Live canvases in tiles of 64 x 32 pixels: only tiles with a change are drawn and copied again.
import CoreGraphics

struct TileGrid {
  static let tileWidth = 64, tileHeight = 32
  let width: Int, height: Int, columns: Int, rows: Int
  var count: Int { columns * rows }

  init(width: Int, height: Int) {
    self.width = width
    self.height = height
    columns = (width + Self.tileWidth - 1) / Self.tileWidth
    rows = (height + Self.tileHeight - 1) / Self.tileHeight
  }

  func all(_ value: Bool) -> [Bool] { Array(repeating: value, count: count) }

  struct Area {
    let columns: ClosedRange<Int>, rows: ClosedRange<Int>
  }

  // the tiles a box touches
  func area(minX: Double, minY: Double, maxX: Double, maxY: Double) -> Area? {
    guard minX < Double(width), minY < Double(height), maxX > 0, maxY > 0 else { return nil }
    let left = Int(max(0, minX)) / Self.tileWidth, right = Int(min(Double(width - 1), maxX)) / Self.tileWidth
    let top = Int(max(0, minY)) / Self.tileHeight, bottom = Int(min(Double(height - 1), maxY)) / Self.tileHeight
    return Area(columns: left...right, rows: top...bottom)
  }

  @inline(__always) func forEach(in area: Area, _ use: (Int) -> Void) {
    for row in area.rows { for column in area.columns { use(row * columns + column) } }
  }

  // a run of marked tiles side by side, in pixels
  struct Span {
    let x: Int, width: Int, rows: Range<Int>
    var rect: CGRect { CGRect(x: x, y: rows.lowerBound, width: width, height: rows.count) }
  }

  func forEachSpan(_ marked: [Bool], _ use: (Span) -> Void) {
    for row in 0..<rows {
      let top = row * Self.tileHeight, lines = top..<min(top + Self.tileHeight, height)
      var column = 0
      while column < columns {
        if !marked[row * columns + column] {
          column += 1
          continue
        }
        let first = column
        while column < columns && marked[row * columns + column] { column += 1 }
        let x = first * Self.tileWidth
        use(Span(x: x, width: min(column * Self.tileWidth, width) - x, rows: lines))
      }
    }
  }
}

struct TileChanges {
  let dirty: [Bool]
  let drawn: [Bool]  // for each operation that leaves ink: does it touch a dirty tile
  var isEmpty: Bool { !dirty.contains(true) }  // a picture gone blank draws nothing, yet its tiles change
  func needs(_ item: Int) -> Bool { item < drawn.count && drawn[item] }
}
