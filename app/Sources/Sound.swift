// The part of the browser's Web Audio the game uses (engines, wind, gear, flaps, touchdown, warnings), so its own sound code runs here.
// The script sends commands; everything is mixed in blocks of 128 samples on the sound card's thread.
import AVFoundation

final class SParam {
  enum Ev { case set(Double, Double), exp(Double, Double), lin(Double, Double), target(Double, Double, Double) // value, time (, time constant)
    var t: Double { switch self { case .set(_, let t), .exp(_, let t), .lin(_, let t), .target(_, let t, _): return t } } }
  var v: Double, last = 0.0, evs: [Ev] = [], goal: (v0: Double, t0: Double, g: Double, tc: Double)?, mods: [SNode] = []
  init(_ v: Double) { self.v = v }
  func at(_ t: Double) -> Double {
    while let e = evs.first {
      switch e {
      case .set(let x, let s): if t < s { return cur(t) }; v = x; last = s; goal = nil; evs.removeFirst()
      case .target(let g, let s, let tc): if t < s { return cur(t) }; v = cur(s); last = s; goal = (v, s, g, max(tc, 1e-4)); evs.removeFirst()
      case .exp(let x, let s): if t >= s { v = x; last = s; goal = nil; evs.removeFirst() } else { let a = max(v, 1e-9); return a * pow(max(x, 1e-9) / a, (t - last) / max(s - last, 1e-9)) }
      case .lin(let x, let s): if t >= s { v = x; last = s; goal = nil; evs.removeFirst() } else { return v + (x - v) * (t - last) / max(s - last, 1e-9) }
      }
    }
    return cur(t)
  }
  func cur(_ t: Double) -> Double { if let q = goal { return q.g + (q.v0 - q.g) * exp(-max(0, t - q.t0) / q.tc) }; return v }
}
final class SNode {
  static let B = 128
  let kind: Int, id: Int; var a: SParam, b: SParam // gain: a = gain; oscillator: a = frequency, b = detune; filter: a = frequency, b = Q; source: a = playback rate; pan: a = pan
  var type = 0, ins: [SNode] = [], outs: [(SNode, Int)] = [] // output to: node, 0 = its input, 1 = its parameter a
  let L = SNode.room(), R = SNode.room(), m = SNode.room(); var stereo = false, done = -1, fed = false
  var ph = 0.0, buf: [Float] = [], bufRate = 48000.0, loop = false, loop0 = 0.0, t0 = Double.infinity, t1 = Double.infinity, ended = false
  var z = (0.0, 0.0, 0.0, 0.0), env = 1.0
  static func room() -> UnsafeMutablePointer<Float> { let p = UnsafeMutablePointer<Float>.allocate(capacity: B); p.initialize(repeating: 0, count: B); return p }
  deinit { L.deallocate(); R.deallocate(); m.deallocate() }
  init(_ id: Int, _ k: Int) { self.id = id; kind = k; a = SParam(k == 1 ? 440 : k == 2 ? 350 : k == 4 ? 0 : 1); b = SParam(k == 2 ? 1 : 0) }
  // sum of what is connected to parameter a, per sample
  func mod(_ q: Int, _ s: Sound) -> Bool { if a.mods.isEmpty { return false }; for i in 0..<SNode.B { m[i] = 0 }; for n in a.mods { n.run(q, s); for i in 0..<SNode.B { m[i] += n.L[i] } }; return true }
  func run(_ q: Int, _ s: Sound) {
    if done == q { return }; done = q; let B = SNode.B, r = s.rate, t = Double(q) * Double(B) / r, dt = Double(B) / r
    if kind == 1 || kind == 3 {
      stereo = false
      if t + dt <= t0 || ended { for i in 0..<B { L[i] = 0 }; return }
      let from = max(0, Int((t0 - t) * r)), to = min(B, max(0, Int(min((t1 - t) * r, 1e6)))); for i in 0..<B where i < from || i >= to { L[i] = 0 }
      if kind == 1 {
        let hasMod = mod(q, s), d0 = b.at(t), d1 = b.at(t + dt), f0 = a.at(t) * (d0 == 0 ? 1 : pow(2, d0 / 1200)), f1 = a.at(t + dt) * (d1 == 0 ? 1 : pow(2, d1 / 1200))
        if from < to { for i in from..<to {
          let f = min(max(f0 + (f1 - f0) * Double(i) / Double(B) + (hasMod ? Double(m[i]) : 0), 0), r / 2), d = f / r; var y = 0.0
          switch type { // band-limited by smoothing the jumps
          case 0: y = sin(2 * .pi * ph)
          case 1: y = (ph < 0.5 ? 1 : -1) + blep(ph, d) - blep((ph + 0.5).truncatingRemainder(dividingBy: 1), d)
          case 2: let p = (ph + 0.5).truncatingRemainder(dividingBy: 1); y = 2 * p - 1 - blep(p, d)
          default: y = ph < 0.25 ? 4 * ph : ph < 0.75 ? 2 - 4 * ph : 4 * ph - 4
          }
          L[i] = Float(y); ph += d; if ph >= 1 { ph -= 1 }
        } }
      } else if !buf.isEmpty, from < to {
        let step = a.at(t) * bufRate / r, n = Double(buf.count)
        for i in from..<to { if ph >= n { if loop { ph = loop0 * bufRate + (ph - n) } else { L[i] = 0; continue } }; let k = Int(ph), f = Float(ph - Double(k)), x = buf[k], y = k + 1 < buf.count ? buf[k + 1] : loop ? buf[Int(loop0 * bufRate)] : 0; L[i] = x + (y - x) * f; ph += step }
      }
      if t + dt >= t1 { ended = true; s.finished.append(self) }
      return
    }
    // the inputs, added up
    stereo = false; for n in ins { n.run(q, s); if n.stereo { stereo = true } }
    for i in 0..<B { L[i] = 0 }; if stereo { for i in 0..<B { R[i] = 0 } }
    for n in ins { for i in 0..<B { L[i] += n.L[i] }; if stereo { if n.stereo { for i in 0..<B { R[i] += n.R[i] } } else { for i in 0..<B { R[i] += n.L[i] } } } }
    switch kind {
    case 0:
      let g0 = Float(a.at(t)), g1 = Float(a.at(t + dt)), k = (g1 - g0) / Float(B)
      if mod(q, s) { for i in 0..<B { let g = g0 + k * Float(i) + m[i]; L[i] *= g; if stereo { R[i] *= g } } } else { for i in 0..<B { let g = g0 + k * Float(i); L[i] *= g; if stereo { R[i] *= g } } }
    case 2: // single channel, as every filter of the game is
      let w = 2 * .pi * min(max(a.at(t), 1), r * 0.499) / r, Q = b.at(t), al = type == 0 ? sin(w) / (2 * pow(10, Q / 20)) : sin(w) / (2 * max(Q, 1e-4)), c = cos(w), a0 = 1 + al
      let b0 = (type == 0 ? (1 - c) / 2 : al) / a0, b1 = (type == 0 ? 1 - c : 0) / a0, b2 = (type == 0 ? (1 - c) / 2 : -al) / a0, a1 = -2 * c / a0, a2 = (1 - al) / a0
      var (x1, x2, y1, y2) = z; for i in 0..<B { let x = Double(L[i]), y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = abs(y) < 1e-20 ? 0 : y; L[i] = Float(y) }; z = (x1, x2, y1, y2); stereo = false
    case 4: let p = (min(1, max(-1, a.at(t))) + 1) / 2 * .pi / 2, l = Float(cos(p)), h = Float(sin(p)); for i in 0..<B { let x = L[i]; L[i] = x * l; R[i] = x * h }; stereo = true
    default: // compressor: threshold a, ratio b, soft knee of 30 dB and the browser's make-up gain
      let th = a.at(t), ra = max(1, b.at(t)), knee = 30.0
      let curve = { (x: Double) -> Double in let o = x - th; return o <= 0 ? x : o < knee ? x + (1 / ra - 1) * o * o / (2 * knee) : th + knee + (1 / ra - 1) * knee / 2 + (o - knee) / ra }
      let make = pow(10, -curve(0) / 20 * 0.6), up = 1 - exp(-1 / (0.25 * r)), dn = 1 - exp(-1 / (0.003 * r))
      let floor = Float(pow(10, th / 20)); for j in stride(from: 0, to: B, by: 4) { var x: Float = 0; for i in j..<j + 4 { x = max(x, abs(L[i])); if stereo { x = max(x, abs(R[i])) } }; var g = 1.0; if x > floor { let d = 20 * log10(Double(x)); g = pow(10, (curve(d) - d) / 20) }
        env += (g - env) * min(1, 4 * (g < env ? dn : up)); let k = Float(env * make); for i in j..<j + 4 { L[i] *= k; if stereo { R[i] *= k } } }
    }
  }
  func blep(_ p: Double, _ d: Double) -> Double { if d <= 0 { return 0 }; if p < d { let t = p / d; return t + t - t * t - 1 }; if p > 1 - d { let t = (p - 1) / d; return t * t + t + t + 1 }; return 0 }
}
// the callouts, recorded one after another away from the main thread while the flight loads
final class Voice {
  private var got: [String: [Float]] = [:], lock = NSLock(), q = DispatchQueue(label: "voice", qos: .userInitiated)
  func has(_ t: String) -> Bool { get(t) != nil }
  func get(_ t: String) -> [Float]? { lock.lock(); defer { lock.unlock() }; return got[t] }
  func record(_ u: AVSpeechUtterance, _ vol: Float) { q.async { [self] in
    let s = AVSpeechSynthesizer(), done = DispatchSemaphore(value: 0); var x: [Float] = [], r = 22050.0
    s.write(u) { b in guard let p = b as? AVAudioPCMBuffer, p.frameLength > 0 else { done.signal(); return }; r = p.format.sampleRate; let n = Int(p.frameLength)
      if let f = p.floatChannelData { for i in 0..<n { x.append(f[0][i]) } } else if let f = p.int16ChannelData { for i in 0..<n { x.append(Float(f[0][i]) / 32768) } } }
    guard done.wait(timeout: .now() + 8) == .success, let a = x.firstIndex(where: { abs($0) > 0.004 }), let z = x.lastIndex(where: { abs($0) > 0.002 }) else { return } // not recorded: spoken live
    let k = r / sound.rate, n = Int(Double(z - a) / k), o = (0..<n).map { i -> Float in let p = Double(a) + Double(i) * k, j = Int(p), f = Float(p - Double(j)); return vol * (x[j] + (x[min(j + 1, x.count - 1)] - x[j]) * f) }
    lock.lock(); got[u.speechString] = o; lock.unlock() } }
}
final class Sound {
  var word: [Float] = [], at = 0, last: [Float] = [], lastAt = 0, fade: Float = 0 // the callout, and the one it cut, faded out in 8 ms
  func speak(_ w: [Float]?) { lock.lock(); last = word; lastAt = at; fade = 1; word = w ?? []; at = 0; lock.unlock() }
  var rate = 48000.0, nodes: [Int: SNode] = [:], bufs: [Int: ([Float], Double)] = [:], finished: [SNode] = [], quantum = 0, left = 0, heard = 0, vol: Float = 1, lock = NSLock(), engine: AVAudioEngine?, dest = SNode(0, 0)
  init() { nodes[0] = dest; dest.a.v = 1 }
  var time: Double { lock.lock(); defer { lock.unlock() }; return Double(quantum) * Double(SNode.B) / rate }
  func start(_ silent: Bool) {
    if engine != nil { return }; let e = AVAudioEngine(); let r = e.outputNode.outputFormat(forBus: 0).sampleRate; if r > 0 { rate = r }
    let f = AVAudioFormat(standardFormatWithSampleRate: rate, channels: 2)!
    let src = AVAudioSourceNode(format: f) { [unowned self] _, _, n, l in let b = UnsafeMutableAudioBufferListPointer(l); self.fill(b[0].mData!.assumingMemoryBound(to: Float.self), b[1].mData!.assumingMemoryBound(to: Float.self), Int(n)); return noErr }
    e.attach(src); e.connect(src, to: e.mainMixerNode, format: f); if silent { e.mainMixerNode.outputVolume = 0 }; do { try e.start(); engine = e } catch { print("sound: \(error)") }
    // headphones plugged in or out: the engine stops by itself
    NotificationCenter.default.addObserver(forName: .AVAudioEngineConfigurationChange, object: e, queue: .main) { [weak e] _ in try? e?.start() }
  }
  func fill(_ l: UnsafeMutablePointer<Float>, _ r: UnsafeMutablePointer<Float>, _ n: Int) {
    lock.lock(); defer { lock.unlock() }
    for i in 0..<n {
      if left == 0 { dest.run(quantum, self); quantum += 1; left = SNode.B; for x in finished { drop(x) }; finished.removeAll(keepingCapacity: true) }
      let k = SNode.B - left; vol += ((Double(quantum - heard) * Double(SNode.B) > rate * 0.4 ? 0 : 1) - vol) * 0.0005; l[i] = vol * min(1, max(-1, dest.L[k])); r[i] = vol * min(1, max(-1, dest.stereo ? dest.R[k] : dest.L[k])); left -= 1
      if at < word.count { l[i] += word[at]; r[i] += word[at]; at += 1 }
      if fade > 0 { if lastAt < last.count { l[i] += last[lastAt] * fade; r[i] += last[lastAt] * fade; lastAt += 1 }; fade -= Float(1 / (0.008 * rate)) }
      l[i] = min(1, max(-1, l[i])); r[i] = min(1, max(-1, r[i]))
    }
  }
  // a sound that has ended goes, with the filters and gains only it used
  func drop(_ x: SNode) { for (o, p) in x.outs { if p == 0 { o.ins.removeAll { $0 === x }; if o.ins.isEmpty && o !== dest { drop(o) } } else { o.a.mods.removeAll { $0 === x } } }; x.outs = []; nodes[x.id] = nil }
  // commands: operation, node, up to four numbers
  func run(_ c: UnsafePointer<Double>, _ n: Int) {
    lock.lock(); defer { lock.unlock() }; var i = 0; heard = quantum
    while i + 6 <= n {
      let op = Int(c[i]), id = Int(c[i + 1]), p = c[i + 2], x = c[i + 3], y = c[i + 4], w = c[i + 5]; i += 6
      if op == 0 { nodes[id] = SNode(id, Int(p)); continue }
      guard let q = nodes[id] else { continue }; let par = p == 0 ? q.a : q.b
      switch op {
      case 1: q.type = Int(p)
      case 2: if let o = nodes[Int(p)] { q.outs.append((o, Int(x))); if x == 0 { o.ins.append(q) } else { o.a.mods.append(q) } }
      case 3: par.v = x; par.goal = nil; par.evs = []
      case 4: par.evs.append(.set(x, y)); case 5: par.evs.append(.exp(x, y)); case 6: par.evs.append(.lin(x, y))
      case 7: if x.isFinite { par.evs.append(.target(x, y, w)) }
      case 8: if q.t0 == .infinity { q.t0 = p; if q.kind == 3 { q.ph = max(0, x) * q.bufRate; if q.ph >= Double(q.buf.count) { q.ph = 0 } } } // start: time, offset
      case 9: q.t1 = p
      case 10: if let b = bufs[Int(p)] { q.buf = b.0; q.bufRate = b.1 }; q.loop = x != 0; q.loop0 = y
      default: break
      }
    }
  }
  // for tests: mixes without the sound card, kept for a wav file
  var rec: [[Float]] = [[], []]
  func render(_ sec: Double) { let n = Int(sec * rate); var l = [Float](repeating: 0, count: n), r = l; fill(&l, &r, n); rec[0] += l; rec[1] += r }
  func save(_ path: String) {
    let n = rec[0].count, f = AVAudioFormat(standardFormatWithSampleRate: rate, channels: 2)!, b = AVAudioPCMBuffer(pcmFormat: f, frameCapacity: AVAudioFrameCount(n))!; b.frameLength = AVAudioFrameCount(n)
    for c in 0..<2 { rec[c].withUnsafeBufferPointer { b.floatChannelData![c].update(from: $0.baseAddress!, count: n) } }; rec = [[], []]
    if let w = try? AVAudioFile(forWriting: URL(fileURLWithPath: path), settings: f.settings) { try? w.write(from: b) }
  }
}
