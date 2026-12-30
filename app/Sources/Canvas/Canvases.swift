// The game's canvases by number.
import Foundation

enum Canvases {
  static var edits = 0  // counts changes outside live drawing: a live picture may show a canvas that changed
  private static var canvases: [Int: Canvas] = [:]
  private static let lock = NSLock()

  static var all: [Canvas] { lock.withLock { Array(canvases.values) } }
  static var bytes: Int { all.reduce(0) { $0 + $1.bytes } }

  static func get(_ id: Int) -> Canvas? { lock.withLock { canvases[id] } }
  static func set(_ id: Int, _ canvas: Canvas?) { lock.withLock { canvases[id] = canvas } }
  static func finishDrawing() { for canvas in all where canvas.live != nil { canvas.finishDrawing() } }
}
