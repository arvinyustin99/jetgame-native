// The size the game draws in: points, and pixels per point.
import Foundation

enum Screen {
  static var width = 1512.0, height = 860.0, scale = 2.0

  static func use(_ width: Double, _ height: Double, _ scale: Double) {
    (self.width, self.height, self.scale) = (width, height, scale)
    native.set("w", script(width))
    native.set("h", script(height))
    native.set("scale", script(scale))
    renderer.scale = scale
    renderer.waitUntilDone()
    renderer.resize(Int(width * scale), Int(height * scale))
  }

  // --size 1512x860x2
  static func useSizeFromOptions() {
    let parts = (Options.value("--size") ?? "").split(separator: "x").map { Double($0)! }
    if parts.count < 2 {
      use(width, height, scale)
    } else {
      use(parts[0], parts[1], parts.count > 2 ? parts[2] : scale)
    }
  }
}
