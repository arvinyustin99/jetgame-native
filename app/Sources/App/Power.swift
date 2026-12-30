// What the game asks of the screen, and why the Mac should save power now.
import Foundation
import IOKit.ps
import QuartzCore

enum Power {
  static var framesPerSecond = 0.0, scale = 1.0  // 0: as many as the options allow
  static var onChange: (() -> Void)?

  private static let coolDown = 60.0, interval = 5.0  // s
  private static var hotUntil = 0.0

  static func watch() {
    let look = { _ = callGame("__power", reasonToSave()) }
    look()
    RunLoop.main.add(Timer(timeInterval: interval, repeats: true) { _ in look() }, forMode: .common)
  }

  // "": no reason. Hot needs a minute of cool before it ends, so it does not switch back and forth
  private static func reasonToSave() -> String {
    let info = ProcessInfo.processInfo, now = CACurrentMediaTime()
    if info.thermalState.rawValue >= ProcessInfo.ThermalState.serious.rawValue { hotUntil = now + coolDown }
    if now < hotUntil { return "the Mac is hot" }
    if info.isLowPowerModeEnabled { return "low power mode" }
    let sources = IOPSCopyPowerSourcesInfo()?.takeRetainedValue()
    let source = sources.flatMap { IOPSGetProvidingPowerSourceType($0)?.takeUnretainedValue() as String? }
    return source == kIOPSBatteryPowerValue ? "on battery" : ""
  }
}
