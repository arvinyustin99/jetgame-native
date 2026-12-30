// What was asked for on the command line; see main.swift.
import QuartzCore

enum Options {
  static let arguments = Array(CommandLine.arguments.dropFirst())
  static let testScript = value("--test")
  static let outputFolder = value("--out") ?? "."
  static let shaderFolder = value("--dump")
  static let framesPerSecond = Double(value("--fps") ?? "60")!
  static let samples = Int(value("--msaa") ?? "4")!
  static let cloudLines = Double(value("--clouds") ?? "540")!
  static let query = value("--query") ?? ""
  static let scriptMemory = value("--ram") ?? "1500000000"  // bytes
  static let isWindowTest = has("--windowtest")
  static let isProcessorTest = has("--cputest")
  static let isTest = testScript != nil || isWindowTest || isProcessorTest
  static let isSilent = has("--silent")
  static let hasSound = has("--audio") || !isTest
  static let mixesSoundItself = testScript != nil && has("--audio") && !isSilent  // no sound card: tests ask for the mix
  static let hasPages = has("--web")

  static func has(_ name: String) -> Bool { arguments.contains(name) }

  static func value(_ name: String) -> String? {
    guard let i = arguments.firstIndex(of: name), i + 1 < arguments.count else { return nil }
    return arguments[i + 1]
  }
}

let startTime = CACurrentMediaTime()
func secondsSinceStart() -> Double { CACurrentMediaTime() - startTime }
