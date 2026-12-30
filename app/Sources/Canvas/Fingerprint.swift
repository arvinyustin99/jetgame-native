// What a piece of drawing looks like, as one number.
struct Fingerprint: Equatable {
  private(set) var value: UInt64

  init(_ value: UInt64) { self.value = value }

  @inline(__always) func with(_ other: UInt64) -> Fingerprint {
    var mixed = (value ^ other) &* 0x9E37_79B9_7F4A_7C15
    mixed ^= mixed >> 29
    return Fingerprint(mixed)
  }
  @inline(__always) func with(_ other: Fingerprint) -> Fingerprint { with(other.value) }

  // the number to one part in `steps`
  @inline(__always) func with(_ number: Double, steps: Double) -> Fingerprint {
    let rounded = (number * steps).rounded()
    return with(UInt64(bitPattern: abs(rounded) < 9e15 ? Int64(rounded) : Int64(number.bitPattern & 0xffff_ffff)))
  }

  func with(_ numbers: UnsafePointer<Double>, count: Int, steps: Double) -> Fingerprint {
    var mixed = self
    for i in 0..<count { mixed = mixed.with(numbers[i], steps: steps) }
    return mixed
  }
}
