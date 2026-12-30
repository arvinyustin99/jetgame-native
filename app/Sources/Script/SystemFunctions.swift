import AppKit

func defineSystemFunctions() {
  native.define("log") { print(String(format: "[%.1f] ", secondsSinceStart()) + $0.text(0)) }
  native.answer("now") { _ in script(secondsSinceStart() * 1000) }
  native.define("gc") { _ in collectGarbage() }
  native.define("dump") {
    let name = $0.text(0).replacingOccurrences(of: "/", with: "_")
    try? $0.text(1).write(toFile: "/tmp/jl_" + name, atomically: true, encoding: .utf8)
  }
  native.define("copy") {
    if Options.isTest { return }
    NSPasteboard.general.clearContents()
    NSPasteboard.general.setString($0.text(0), forType: .string)
  }
  native.define("quit") { _ in
    if Options.isTest { print("quit") } else { DispatchQueue.main.async { NSApp.terminate(nil) } }
  }
  native.define("power") {
    Power.framesPerSecond = $0.number(0)
    Power.scale = $0.number(1)
    DispatchQueue.main.async { Power.onChange?() }
  }
  native.set("fps", script(Options.framesPerSecond))
  native.set("query", script(Options.query))
}
