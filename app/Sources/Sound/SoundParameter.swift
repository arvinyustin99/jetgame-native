// A value of a sound node that can change over time, as in Web Audio.
import Foundation

final class SoundParameter {
  enum Change {
    case set(Double, at: Double)
    case exponentialRamp(to: Double, at: Double), linearRamp(to: Double, at: Double)  // arrives at that time
    case approach(Double, from: Double, timeConstant: Double)
  }
  var changes: [Change] = []
  var inputs: [SoundNode] = []  // sounds added to the value

  private struct Approach {
    let start: Double, startTime: Double, goal: Double, timeConstant: Double
    func value(at time: Double) -> Double {
      goal + (start - goal) * exp(-max(0, time - startTime) / timeConstant)
    }
  }
  private var base: Double, baseTime = 0.0, approach: Approach?

  init(_ value: Double) { base = value }

  func set(_ value: Double) {
    base = value
    approach = nil
    changes = []
  }

  func value(at time: Double) -> Double {
    while let change = changes.first {
      switch change {
      case .set(let value, let start):
        if time < start { return current(time) }
        settle(value, start)
      case .approach(let goal, let start, let timeConstant):
        if time < start { return current(time) }
        settle(current(start), start)
        approach = Approach(start: base, startTime: start, goal: goal, timeConstant: max(timeConstant, 1e-4))
      case .exponentialRamp(let goal, let end):
        if time < end {
          let start = max(base, 1e-9)
          return start * pow(max(goal, 1e-9) / start, share(time, end))
        }
        settle(goal, end)
      case .linearRamp(let goal, let end):
        if time < end { return base + (goal - base) * share(time, end) }
        settle(goal, end)
      }
    }
    return current(time)
  }

  private func current(_ time: Double) -> Double { approach?.value(at: time) ?? base }
  private func share(_ time: Double, _ end: Double) -> Double { (time - baseTime) / max(end - baseTime, 1e-9) }
  private func settle(_ value: Double, _ time: Double) {
    base = value
    baseTime = time
    approach = nil
    changes.removeFirst()
  }
}
