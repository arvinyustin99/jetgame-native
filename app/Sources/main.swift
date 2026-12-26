// JETLINE for Mac: runs the game's own JavaScript in JavaScriptCore (no browser), draws with Metal.
//   Jetline                               the game in a window
//   Jetline --test script.js [WxH] [out]  no window: runs a script, pictures go to out/
import AppKit
import AVFoundation
import JavaScriptCore
import Metal
import QuartzCore
import UniformTypeIdentifiers
import ImageIO
import IOKit.ps
setvbuf(stdout, nil, _IOLBF, 0)
var args = Array(CommandLine.arguments.dropFirst())
func opt(_ n: String) -> String? { if let i = args.firstIndex(of: n), i + 1 < args.count { return args[i + 1] }; return nil }
let testScript = opt("--test"), outDir = opt("--out") ?? ".", dumpDir = opt("--dump"), fpsCap = Double(opt("--fps") ?? "60")!
let R = Renderer(); if let s = opt("--msaa") { R.samples = Int(s)! }
var pointW = 1512.0, pointH = 860.0, pxScale = 2.0
if let s = opt("--size") { let p = s.split(separator: "x").map { Double($0)! }; pointW = p[0]; pointH = p[1]; if p.count > 2 { pxScale = p[2] } }
let t00 = CACurrentMediaTime()
setenv("JSC_forceRAMSize", opt("--ram") ?? "1500000000", 1) // clean up often: a whole flight stays near 3 GB instead of 5.4
let vm = JSContext()!, cx = vm.jsGlobalContextRef!
vm.exceptionHandler = { _, e in print("JS:", e!, e?.objectForKeyedSubscript("stack") as Any) }

typealias Args = UnsafePointer<JSValueRef?>?
@inline(__always) func num(_ a: Args, _ i: Int) -> Double { JSValueToNumber(cx, a![i], nil) }
@inline(__always) func int(_ a: Args, _ i: Int) -> Int { let v = JSValueToNumber(cx, a![i], nil); return v.isFinite ? Int(v) : 0 }
func str(_ v: JSValueRef?) -> String { guard let s = JSValueToStringCopy(cx, v, nil) else { return "" }; defer { JSStringRelease(s) }; return JSStringCopyCFString(nil, s) as String }
func js(_ s: String) -> JSValueRef { let r = JSStringCreateWithCFString(s as CFString)!; defer { JSStringRelease(r) }; return JSValueMakeString(cx, r) }
var addOffset = true
// the bytes behind a typed array or ArrayBuffer
func mem(_ v: JSValueRef?) -> (UnsafeMutableRawPointer, Int)? {
  let t = JSValueGetTypedArrayType(cx, v, nil); if t == kJSTypedArrayTypeNone { return nil }; let o = JSValueToObject(cx, v, nil)
  if t == kJSTypedArrayTypeArrayBuffer { guard let p = JSObjectGetArrayBufferBytesPtr(cx, o, nil) else { return nil }; return (p, JSObjectGetArrayBufferByteLength(cx, o, nil)) }
  guard let p = JSObjectGetTypedArrayBytesPtr(cx, o, nil) else { return nil }
  return (addOffset ? p + JSObjectGetTypedArrayByteOffset(cx, o, nil) : p, JSObjectGetTypedArrayByteLength(cx, o, nil))
}
func bytesOut(_ d: Data) -> JSValueRef { let p = malloc(max(1, d.count))!; d.copyBytes(to: p.assumingMemoryBound(to: UInt8.self), count: d.count); return JSObjectMakeTypedArrayWithBytesNoCopy(cx, kJSTypedArrayTypeUint8Array, p, d.count, { q, _ in free(q) }, nil, nil) }
let native = JSObjectMake(cx, nil, nil)!
func set(_ n: String, _ v: JSValueRef) { let s = JSStringCreateWithCFString(n as CFString)!; JSObjectSetProperty(cx, native, s, v, 0, nil); JSStringRelease(s) }
typealias CB = @convention(c) (JSContextRef?, JSObjectRef?, JSObjectRef?, Int, Args, UnsafeMutablePointer<JSValueRef?>?) -> JSValueRef?
func def(_ n: String, _ f: @escaping CB) { let s = JSStringCreateWithCFString(n as CFString)!; set(n, JSObjectMakeFunctionWithCallback(cx, s, f)); JSStringRelease(s) }
let undef = JSValueMakeUndefined(cx)!
let store = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Application Support/JetlineNative/storage.json")

def("log") { _, _, _, _, a, _ in print(String(format: "[%.1f] ", CACurrentMediaTime() - t00) + str(a![0])); return undef }
def("now") { _, _, _, _, _, _ in JSValueMakeNumber(cx, (CACurrentMediaTime() - t00) * 1000) }
def("dump") { _, _, _, _, a, _ in try? str(a![1]).write(toFile: "/tmp/jl_" + str(a![0]).replacingOccurrences(of: "/", with: "_"), atomically: true, encoding: .utf8); return undef }
// one object per block for good: a new one each frame counts as 25 MB of new memory and keeps the clean-up running all the time
var heapObjects: [Int: JSObjectRef] = [:]
def("heap") { _, _, _, _, _, _ in if let o = heapObjects[R.hi] { return o }; let o = JSObjectMakeArrayBufferWithBytesNoCopy(cx, R.heaps[R.hi].contents(), HEAP, { _, _ in }, nil, nil)!; JSValueProtect(cx, o); heapObjects[R.hi] = o; return o }
def("submit") { _, _, _, _, a, _ in autoreleasepool { let (p, _) = mem(a![0])!; R.submit(p.assumingMemoryBound(to: Int32.self), int(a, 1), int(a, 2)) }; return undef }
def("bufData") { _, _, _, _, a, _ in if let (p, n) = mem(a![1]) { R.bufData(int(a, 0), p, n) } else { R.bufData(int(a, 0), nil, int(a, 1)) }; return undef }
def("bufSub") { _, _, _, _, a, _ in let (p, _) = mem(a![2])!; R.bufSub(int(a, 0), int(a, 1), p + int(a, 3), int(a, 4)); return undef }
def("bufDel") { _, _, _, _, a, _ in if let b = R.bufs.removeValue(forKey: int(a, 0)) { R.bufBytes -= b.size }; return undef }
def("vaoDel") { _, _, _, _, a, _ in R.vaos[int(a, 0)] = nil; return undef }
def("texStorage") { _, _, _, _, a, _ in R.texStorage(int(a, 0), int(a, 1), int(a, 2), int(a, 3), int(a, 4), int(a, 5), int(a, 6)); return undef }
def("texSub") { _, _, _, _, a, _ in let (p, n) = mem(a![10])!, o = int(a, 11); autoreleasepool { R.texSub(int(a, 0), int(a, 1), int(a, 2), int(a, 3), int(a, 4), int(a, 5), int(a, 6), int(a, 7), int(a, 8), int(a, 9), p + o, n - o, int(a, 12) == 1, int(a, 13) == 1, int(a, 14), int(a, 15), int(a, 16), int(a, 17)) }; return undef }
def("texCanvas") { _, _, _, _, a, _ in if let c = Canvases.get(int(a, 7)) { c.q.sync {}; autoreleasepool { R.texCanvas(int(a, 0), int(a, 1), int(a, 2), int(a, 3), int(a, 4), int(a, 5), int(a, 6), c, int(a, 8) == 1, int(a, 9) == 1) } }; return undef }
def("texMip") { _, _, _, _, a, _ in if let t = R.texs[int(a, 0)], t.levels > 1 { R.blit().generateMipmaps(for: t.t) }; return undef }
def("texDel") { _, _, _, _, a, _ in if let t = R.texs.removeValue(forKey: int(a, 0)) { R.texBytes -= t.w * t.h * t.d * Renderer.pf(t.fmt).1 * (t.levels > 1 ? 4 : 3) / 3 }; return undef }
def("program") { _, _, _, _, a, _ in R.program(int(a, 0), str(a![1]), str(a![2]), int(a, 3), int(a, 4), str(a![5]).split(separator: ",").map { Int($0)! }, false); return undef }
def("progReady") { _, _, _, _, a, _ in JSValueMakeBoolean(cx, R.progs[int(a, 0)]?.ready ?? true) }
def("c2dNew") { _, _, _, _, a, _ in Canvases.edits += 1; Canvases.set(int(a, 0), Canvas(int(a, 1), int(a, 2))); return undef }
def("c2dDel") { _, _, _, _, a, _ in Canvases.set(int(a, 0), nil); return undef }
def("c2dRun") { _, _, _, _, a, _ in
  guard let c = Canvases.get(int(a, 0)), let (p, _) = mem(a![1]) else { return undef }; let n = int(a, 2), so = JSValueToObject(cx, a![3], nil), ln = JSStringCreateWithUTF8CString("length")!; let m = Int(JSValueToNumber(cx, JSObjectGetProperty(cx, so, ln, nil), nil)); JSStringRelease(ln)
  var s: [String] = []; s.reserveCapacity(m); for i in 0..<m { s.append(str(JSObjectGetPropertyAtIndex(cx, so, UInt32(i), nil))) }
  let d = p.assumingMemoryBound(to: Double.self)
  if int(a, 4) != 0 && c.same(d, n, s) { return undef } // nothing changed since the last picture
  if int(a, 4) == 0 { Canvases.edits += 1; c.q.sync { autoreleasepool { c.now(d, n, s) } } } else { let q = UnsafeMutablePointer<Double>.allocate(capacity: n); q.update(from: d, count: n); c.goLive(); let work = { autoreleasepool { if c.show(q, n, s) { c.publish(R.dev) } }; q.deallocate(); c.slots.signal() }; c.slots.wait(); if int(a, 4) == 2 { c.q.sync(execute: work) } else { c.q.async(execute: work) } }
  return undef }
def("c2dRead") { _, _, _, _, a, _ in
  guard let c = Canvases.get(int(a, 0)), let (p, _) = mem(a![5]) else { return undef }; c.q.sync {}; let X = int(a, 1), Y = int(a, 2), W = int(a, 3), H = int(a, 4), o = p.assumingMemoryBound(to: UInt8.self)
  for y in 0..<H { let sy = y + Y; if sy < 0 || sy >= c.h { continue }; let r = (c.mem + sy * c.w * 4).assumingMemoryBound(to: UInt8.self)
    for x in 0..<W { let sx = x + X; if sx < 0 || sx >= c.w { continue }; let A = Int(r[sx * 4 + 3]), q = o + (y * W + x) * 4; if A == 255 { q[0] = r[sx * 4]; q[1] = r[sx * 4 + 1]; q[2] = r[sx * 4 + 2]; q[3] = 255 } else if A > 0 { for k in 0..<3 { q[k] = UInt8(min(255, (Int(r[sx * 4 + k]) * 255 + A / 2) / A)) }; q[3] = UInt8(A) } } }
  return undef }
def("c2dWrite") { _, _, _, _, a, _ in Canvases.edits += 1;
  guard let c = Canvases.get(int(a, 0)), let (p, _) = mem(a![5]) else { return undef }; c.version += 1; c.lost = true; let X = int(a, 1), Y = int(a, 2), W = int(a, 3), H = int(a, 4), o = p.assumingMemoryBound(to: UInt8.self)
  c.q.sync { for y in 0..<H { let sy = y + Y; if sy < 0 || sy >= c.h { continue }; let r = (c.mem + sy * c.w * 4).assumingMemoryBound(to: UInt8.self); for x in 0..<W { let sx = x + X; if sx < 0 || sx >= c.w { continue }; let q = o + (y * W + x) * 4, A = Int(q[3]); r[sx * 4 + 3] = q[3]; if A == 255 { r[sx * 4] = q[0]; r[sx * 4 + 1] = q[1]; r[sx * 4 + 2] = q[2] } else { for k in 0..<3 { r[sx * 4 + k] = UInt8((Int(q[k]) * A + 127) / 255) } } } } }
  return undef }
def("measure") { _, _, _, _, a, _ in let f = Fonts.get(str(a![0])), (_, w) = Fonts.line(str(a![1]), f, num(a, 2)); var v: [JSValueRef?] = [JSValueMakeNumber(cx, w), JSValueMakeNumber(cx, CTFontGetAscent(f)), JSValueMakeNumber(cx, CTFontGetDescent(f))]; return JSObjectMakeArray(cx, 3, &v, nil) }
def("decode") { _, _, _, _, a, _ in
  guard let (p, n) = mem(a![1]), let s = CGImageSourceCreateWithData(Data(bytes: p, count: n) as CFData, nil), let im = CGImageSourceCreateImageAtIndex(s, 0, nil) else { return JSValueMakeNull(cx) }
  let c = Canvas(im.width, im.height); c.ctx.saveGState(); c.ctx.translateBy(x: 0, y: CGFloat(im.height)); c.ctx.scaleBy(x: 1, y: -1); c.ctx.setBlendMode(.copy); c.ctx.interpolationQuality = .none; c.ctx.draw(im.copy(colorSpace: sRGB) ?? im, in: CGRect(x: 0, y: 0, width: im.width, height: im.height)); c.ctx.restoreGState(); Canvases.set(int(a, 0), c)
  var v: [JSValueRef?] = [JSValueMakeNumber(cx, Double(im.width)), JSValueMakeNumber(cx, Double(im.height))]; return JSObjectMakeArray(cx, 2, &v, nil) }
def("unb64") { _, _, _, _, a, _ in bytesOut(Data(base64Encoded: str(a![0]), options: .ignoreUnknownCharacters) ?? Data()) }
def("utf8") { _, _, _, _, a, _ in guard let (p, n) = mem(a![0]) else { return js("") }; return js(String(decoding: UnsafeRawBufferPointer(start: p, count: n), as: UTF8.self)) }
func asset(_ n: String) -> Data { try! Data(contentsOf: codeURL.deletingLastPathComponent().appendingPathComponent("assets/" + n), options: .mappedIfSafe) }
def("asset") { _, _, _, _, a, _ in bytesOut(asset(str(a![0]))) }
def("assetText") { _, _, _, _, a, _ in autoreleasepool { js(String(decoding: asset(str(a![0])), as: UTF8.self)) } }
// a full clean-up now (while loading, never in flight); JSGarbageCollect alone only leaves a hint
let fullGC: (@convention(c) (JSContextRef?) -> Void)? = dlsym(UnsafeMutableRawPointer(bitPattern: -2), "JSSynchronousGarbageCollectForDebugging").map { unsafeBitCast($0, to: (@convention(c) (JSContextRef?) -> Void).self) }
// tests: what the script engine holds
def("heapStats") { c, _, _, _, _, _ in typealias F = @convention(c) (JSContextRef) -> JSObjectRef; guard let p = dlsym(UnsafeMutableRawPointer(bitPattern: -2), "JSGetMemoryUsageStatistics") else { return JSValueMakeNull(c) }; return unsafeBitCast(p, to: F.self)(c!) }
def("gc") { _, _, _, _, _, _ in if let f = fullGC { f(cx) } else { JSGarbageCollect(cx) }; return undef }
def("lsGet") { _, _, _, _, _, _ in js(testScript != nil ? "" : (try? String(contentsOf: store, encoding: .utf8)) ?? "") }
def("lsSet") { _, _, _, _, a, _ in if testScript == nil { try? FileManager.default.createDirectory(at: store.deletingLastPathComponent(), withIntermediateDirectories: true); try? str(a![0]).write(to: store, atomically: true, encoding: .utf8) }; return undef }
def("layers") { _, _, _, _, a, _ in let (p, n) = mem(a![0])!; R.layers = Array(UnsafeBufferPointer(start: p.assumingMemoryBound(to: Double.self), count: n / 8)); R.show3D = int(a, 1) == 1; return undef }
// music: one looping piece at a time, faded in and out
var players: [String: AVAudioPlayer] = [:], nowPlaying = "", musicVol: Float = 1
def("musicVol") { _, _, _, _, a, _ in musicVol = Float(max(0, min(4, num(a, 0)))); players[nowPlaying]?.setVolume(min(1, 0.225 * musicVol), fadeDuration: 0.2); return undef }
def("music") { _, _, _, _, a, _ in
  let n = str(a![0]); if testScript != nil { print("music: \(n.isEmpty ? "quiet" : n)"); return undef }
  if let o = players[nowPlaying] { let was = nowPlaying; o.setVolume(0, fadeDuration: 1.6); DispatchQueue.main.asyncAfter(deadline: .now() + 1.7) { if nowPlaying != was { o.stop(); o.currentTime = 0 } } }
  nowPlaying = n; if n.isEmpty { return undef }
  if players[n] == nil, let p = try? AVAudioPlayer(contentsOf: codeURL.deletingLastPathComponent().appendingPathComponent("music/\(n).m4a")) { p.numberOfLoops = -1; p.volume = 0; p.prepareToPlay(); players[n] = p }
  if let p = players[n] { p.play(); p.setVolume(min(1, 0.225 * musicVol), fadeDuration: 2) }
  return undef }
// the game's own sounds (Sound.swift)
let sound = Sound(), soundTest = testScript != nil && args.contains("--audio") && !args.contains("--silent")
def("audStart") { _, _, _, _, _, _ in if !soundTest { sound.start(args.contains("--silent")) }; return JSValueMakeNumber(cx, sound.rate) }
def("audTime") { _, _, _, _, _, _ in JSValueMakeNumber(cx, sound.time) }
def("audRun") { _, _, _, _, a, _ in let (p, _) = mem(a![0])!; sound.run(p.assumingMemoryBound(to: Double.self), int(a, 1)); return undef }
def("audBuf") { _, _, _, _, a, _ in let (p, n) = mem(a![1])!, r = num(a, 2); let b = Array(UnsafeBufferPointer(start: p.assumingMemoryBound(to: Float.self), count: n / 4)); sound.lock.lock(); sound.bufs[int(a, 0)] = (b, r); sound.lock.unlock(); return undef }
def("audRender") { _, _, _, _, a, _ in sound.render(num(a, 0)); return undef }
def("audSave") { _, _, _, _, a, _ in sound.save(outDir + "/" + str(a![0]) + ".wav"); return undef }
def("audNodes") { _, _, _, _, _, _ in JSValueMakeNumber(cx, Double(sound.nodes.count)) }
def("audDecode") { _, _, _, _, a, _ in
  guard let (p, n) = mem(a![0]) else { return JSValueMakeNull(cx) }; let u = FileManager.default.temporaryDirectory.appendingPathComponent("jetline-sound-\(getpid())"); defer { try? FileManager.default.removeItem(at: u) }; try? Data(bytes: p, count: n).write(to: u)
  guard let f = try? AVAudioFile(forReading: u), f.length > 0, f.length < 40_000_000, let b = AVAudioPCMBuffer(pcmFormat: f.processingFormat, frameCapacity: AVAudioFrameCount(f.length)), (try? f.read(into: b)) != nil, let c = b.floatChannelData else { return JSValueMakeNull(cx) }
  let m = Int(b.frameLength), k = Int(f.processingFormat.channelCount); var o = [Float](repeating: 0, count: m); for i in 0..<k { for j in 0..<m { o[j] += c[i][j] / Float(k) } }
  var v: [JSValueRef?] = [bytesOut(o.withUnsafeBytes { Data($0) }), JSValueMakeNumber(cx, f.processingFormat.sampleRate)]; return JSObjectMakeArray(cx, 2, &v, nil) }
// callouts in the Mac's voice: recorded ones start at once and cut the one before; anything else is spoken live
let speaker = AVSpeechSynthesizer(), voice = Voice(), quiet = testScript != nil || args.contains("--windowtest") || args.contains("--cputest")
def("say") { _, _, _, _, a, _ in
  let t = str(a![0]); if quiet { if !t.isEmpty { print("says: \(t)\(voice.has(t) ? " (recorded)" : "")") }; if !soundTest { return undef } }; speaker.stopSpeaking(at: .immediate); if t.isEmpty { sound.speak(nil); return undef }
  if soundTest || sound.engine != nil, let r = voice.get(t) { sound.speak(r) } else if !quiet { speaker.speak(utterance(t, num(a, 1), num(a, 2), num(a, 3))) }; return undef }
def("sayPrepare") { _, _, _, _, a, _ in voice.record(utterance(str(a![0]), num(a, 1), num(a, 2), 1), Float(num(a, 3))); return undef }
func utterance(_ t: String, _ rate: Double, _ pitch: Double, _ vol: Double) -> AVSpeechUtterance {
  let u = AVSpeechUtterance(string: t); u.rate = min(AVSpeechUtteranceMaximumSpeechRate, AVSpeechUtteranceDefaultSpeechRate * Float(1 + (rate - 1) * 0.5)); u.pitchMultiplier = Float(pitch); u.volume = Float(vol); u.voice = AVSpeechSynthesisVoice(language: "en-US"); return u }
// the menu pages (Web.swift)
var web: Web?
def("web") { _, _, _, _, a, _ in web?.run(str(a![0])); return undef }
def("webShow") { _, _, _, _, a, _ in web?.show(int(a, 0) == 1); return undef }
def("webShot") { _, _, _, _, a, _ in let f = outDir + "/" + str(a![0]) + ".png"; web?.v.takeSnapshot(with: nil) { im, e in if let c = im?.cgImage(forProposedRect: nil, context: nil, hints: nil) { try? NSBitmapImageRep(cgImage: c).representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: f)) } else { print("no picture", e as Any) } }; return undef }
def("webEval") { _, _, _, _, a, _ in web?.v.evaluateJavaScript(str(a![0])) { r, e in if let e = e { print("page: \(e)") } else if let r = r as? String { print("page: \(r)") } }; return undef }
// files, only inside the app's own folder
let folder = testScript != nil || quiet ? URL(fileURLWithPath: outDir).appendingPathComponent("store") : store.deletingLastPathComponent()
func inside(_ p: String) -> URL? { p.split(separator: "/").contains("..") ? nil : folder.appendingPathComponent(p) }
def("fsList") { _, _, _, _, a, _ in
  var o: [[String: Any]] = []; if let d = inside(str(a![0])), let L = try? FileManager.default.contentsOfDirectory(at: d, includingPropertiesForKeys: [.fileSizeKey, .contentModificationDateKey, .isRegularFileKey]) { for u in L { if let r = try? u.resourceValues(forKeys: [.fileSizeKey, .contentModificationDateKey, .isRegularFileKey]), r.isRegularFile == true { o.append(["name": u.lastPathComponent, "size": r.fileSize ?? 0, "time": (r.contentModificationDate?.timeIntervalSince1970 ?? 0) * 1000]) } } }
  return js(String(decoding: try! JSONSerialization.data(withJSONObject: o), as: UTF8.self)) }
def("fsRead") { _, _, _, _, a, _ in guard let u = inside(str(a![0])), let d = try? Data(contentsOf: u) else { return JSValueMakeNull(cx) }; return bytesOut(d) }
def("fsWrite") { _, _, _, _, a, _ in guard let u = inside(str(a![0])) else { return JSValueMakeBoolean(cx, false) }; let d: Data; if let (p, n) = mem(a![1]) { d = Data(bytes: p, count: n) } else { d = Data(str(a![1]).utf8) }
  try? FileManager.default.createDirectory(at: u.deletingLastPathComponent(), withIntermediateDirectories: true); return JSValueMakeBoolean(cx, (try? d.write(to: u, options: .atomic)) != nil) }
def("fsDel") { _, _, _, _, a, _ in if let u = inside(str(a![0])), u.path.contains("/files/") { try? FileManager.default.removeItem(at: u) }; return undef }
def("assetTry") { _, _, _, _, a, _ in guard let d = try? Data(contentsOf: codeURL.deletingLastPathComponent().appendingPathComponent("assets/" + (str(a![0]) as NSString).lastPathComponent)) else { return JSValueMakeNull(cx) }; return bytesOut(d) }
def("png") { _, _, _, _, a, _ in guard let c = Canvases.get(int(a, 0)) else { return js("") }; c.q.sync {}; guard let i = c.ctx.makeImage(), let d = NSBitmapImageRep(cgImage: i).representation(using: .png, properties: [:]) else { return js("") }; return js(d.base64EncodedString()) }
def("copy") { _, _, _, _, a, _ in if !quiet { NSPasteboard.general.clearContents(); NSPasteboard.general.setString(str(a![0]), forType: .string) }; return undef }
def("quit") { _, _, _, _, _, _ in if quiet { print("quit") } else { DispatchQueue.main.async { NSApp.terminate(nil) } }; return undef }
// the landing replay as a video (Video.swift), saved in Movies; tests keep it in their own folder
def("vidStart") { _, _, _, _, a, _ in
  let n = (str(a![3]) as NSString).lastPathComponent, d = testScript != nil || quiet ? URL(fileURLWithPath: outDir) : FileManager.default.urls(for: .moviesDirectory, in: .userDomainMask)[0].appendingPathComponent("JETLINE")
  R.video?.abort(); R.video = VideoOut(R.dev, int(a, 0), int(a, 1), int(a, 2), d.appendingPathComponent(n)); return JSValueMakeBoolean(cx, R.video != nil) }
def("vidGrab") { _, _, _, _, a, _ in R.video?.want = int(a, 0); return undef }
def("vidFull") { _, _, _, _, _, _ in JSValueMakeBoolean(cx, R.video?.full ?? false) }
def("vidState") { _, _, _, _, _, _ in JSValueMakeNumber(cx, Double(R.video?.now ?? 2)) }
def("vidEnd") { _, _, _, _, a, _ in if int(a, 0) == 1 { R.video?.finish() } else { if R.video?.now == 0 { R.video?.abort() }; R.video = nil }; return undef }
// for tests
def("shot") { _, _, _, _, a, _ in for (_, c) in Canvases.all where c.live { c.q.sync {} }; R.savePNG(outDir + "/" + str(a![0]) + ".png"); return undef }
def("wait") { _, _, _, _, _, _ in R.last?.waitUntilCompleted(); for (_, c) in Canvases.all where c.live { c.q.sync {} }; return undef }
def("stats") { _, _, _, _, _, _ in
  var u = task_vm_info_data_t(), n = mach_msg_type_number_t(MemoryLayout<task_vm_info_data_t>.size / 4); _ = withUnsafeMutablePointer(to: &u) { $0.withMemoryRebound(to: integer_t.self, capacity: Int(n)) { task_info(mach_task_self_, task_flavor_t(TASK_VM_INFO), $0, &n) } }
  R.doneLock.lock(); let g = R.gpuMs; R.doneLock.unlock()
  let v = js("{\"gpu\":\(g),\"enc\":\(R.encMs),\"wait\":\(R.waitMs),\"psos\":\(R.newPsos),\"psoMs\":\(R.psoMs),\"texMB\":\(R.texBytes / 1048576),\"bufMB\":\(R.bufBytes / 1048576),\"metalMB\":\(R.dev.currentAllocatedSize / 1048576),\"memMB\":\(u.phys_footprint / 1048576),\"progs\":\(R.progs.count),\"tiles\":\(Canvas.drawn),\"tilesAll\":\(Canvas.all),\"checks\":\(Canvas.checks),\"worst\":\(Canvas.worst),\"canvases\":\(Canvases.all.count),\"canvasMB\":\(Canvases.all.values.reduce(0) { $0 + $1.w * $1.h * 4 } / 1048576)}"); return v }
def("gpuMs") { _, _, _, _, _, _ in R.doneLock.lock(); defer { R.doneLock.unlock() }; return JSValueMakeNumber(cx, R.gpuMs) }
def("profile") { _, _, _, _, a, _ in R.last?.waitUntilCompleted(); profLock.lock(); let v = js(profT.map { "\($0): \(String(format: "%.1f", $1))" }.sorted().joined(separator: ", ")); profT = [:]; profLock.unlock(); profile = int(a, 0) == 1; return v }
var powerFps = 0.0, powerScale = 1.0, onPower: (() -> Void)?
def("power") { _, _, _, _, a, _ in powerFps = num(a, 0); powerScale = num(a, 1); DispatchQueue.main.async { onPower?() }; return undef }
def("exit") { _, _, _, _, a, _ in exit(Int32(int(a, 0))) }
def("size") { _, _, _, _, a, _ in pointW = num(a, 0); pointH = num(a, 1); pxScale = num(a, 2); applySize(); return undef }

func applySize() { set("w", JSValueMakeNumber(cx, pointW)); set("h", JSValueMakeNumber(cx, pointH)); set("scale", JSValueMakeNumber(cx, pxScale)); R.scale = pxScale; R.last?.waitUntilCompleted(); R.resize(Int(pointW * pxScale), Int(pointH * pxScale)) }
set("audio", JSValueMakeBoolean(cx, args.contains("--audio") || (testScript == nil && !args.contains("--windowtest") && !args.contains("--cputest")))); set("heapBytes", JSValueMakeNumber(cx, Double(HEAP))); set("samples", JSValueMakeNumber(cx, Double(R.samples))); set("cloudLines", JSValueMakeNumber(cx, Double(opt("--clouds") ?? "540")!)); set("cloudMax", JSValueMakeNumber(cx, Double(opt("--clouds") ?? "540")!)); set("gpu", js(R.dev.name)); set("fps", JSValueMakeNumber(cx, fpsCap)); set("query", js(opt("--query") ?? ""))
vm.setObject(JSValue(jsValueRef: native, in: vm), forKeyedSubscript: "__native" as NSString)
do { let o = vm.evaluateScript("new Uint8Array(new Uint8Array([1,2,3,4]).buffer,2)")!; let p = JSObjectGetTypedArrayBytesPtr(cx, JSValueToObject(cx, o.jsValueRef, nil), nil)!; addOffset = p.load(as: UInt8.self) == 1 }

var codeURL: URL = { let b = Bundle.main.url(forResource: "game", withExtension: "js"); return b ?? URL(fileURLWithPath: CommandLine.arguments[0]).deletingLastPathComponent().appendingPathComponent("game.js") }()
func loadGame() { let s = try! String(contentsOf: codeURL, encoding: .utf8); vm.evaluateScript(s, withSourceURL: codeURL); print(String(format: "script ready after %.1f s", CACurrentMediaTime() - t00)) }
let fnTimers = { vm.globalObject.objectForKeyedSubscript("__timers")! }, call: (String, [Any]) -> JSValue? = { vm.globalObject.objectForKeyedSubscript($0)!.call(withArguments: $1) }

// messages from the page wait until the game's script is there
func startWeb(_ f: NSRect) { web = Web(f, codeURL.deletingLastPathComponent().appendingPathComponent("assets")); var early: [String] = []; web!.got = { m in if vm.globalObject.hasProperty("__webmsg") { for e in early { _ = call("__webmsg", [e]) }; early = []; _ = call("__webmsg", [m]) } else { early.append(m) } } }

if let ts = testScript {
  applySize(); if args.contains("--web") { NSApplication.shared.setActivationPolicy(.prohibited); startWeb(NSRect(x: 0, y: 0, width: pointW, height: pointH)) }; loadGame(); let T = fnTimers()
  vm.evaluateScript("globalThis.__run=(async()=>{\n" + (try! String(contentsOfFile: ts, encoding: .utf8)) + "\n})().then(()=>{__native.log('done');__native.exit(0)},(e)=>{__native.log('TEST FAILED '+(e&&e.message)+'\\n'+(e&&e.stack));__native.exit(1)})")
  var turn = 0
  while true { turn += 1; if web == nil && turn % 40 == 0 { autoreleasepool { _ = RunLoop.main.run(mode: .default, before: Date()) } } // lets the script engine report what it has let go
    let n = autoreleasepool { T.call(withArguments: [])!.toInt32() }; if web != nil { autoreleasepool { RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.0005)) } } else if n == 0 { usleep(500) } }
}

// ---------------------------------------------------------------- the window
let CODES: [UInt16: String] = [0: "KeyA", 1: "KeyS", 2: "KeyD", 3: "KeyF", 4: "KeyH", 5: "KeyG", 6: "KeyZ", 7: "KeyX", 8: "KeyC", 9: "KeyV", 11: "KeyB", 12: "KeyQ", 13: "KeyW", 14: "KeyE", 15: "KeyR", 16: "KeyY", 17: "KeyT", 18: "Digit1", 19: "Digit2", 20: "Digit3", 21: "Digit4", 22: "Digit6", 23: "Digit5", 25: "Digit9", 26: "Digit7", 28: "Digit8", 29: "Digit0", 31: "KeyO", 32: "KeyU", 34: "KeyI", 35: "KeyP", 36: "Enter", 37: "KeyL", 38: "KeyJ", 40: "KeyK", 44: "Slash", 45: "KeyN", 46: "KeyM", 49: "Space", 53: "Escape", 122: "F1", 123: "ArrowLeft", 124: "ArrowRight", 125: "ArrowDown", 126: "ArrowUp"]
// why the Mac should save power now ("" = no reason). Hot needs a minute of cool before it ends, so it does not switch back and forth
var hotUntil = 0.0
func powerReason() -> String {
  let p = ProcessInfo.processInfo; if p.thermalState.rawValue >= ProcessInfo.ThermalState.serious.rawValue { hotUntil = CACurrentMediaTime() + 60 }; if CACurrentMediaTime() < hotUntil { return "the Mac is hot" }
  if p.isLowPowerModeEnabled { return "low power mode" }; if let i = IOPSCopyPowerSourcesInfo()?.takeRetainedValue(), let s = IOPSGetProvidingPowerSourceType(i)?.takeUnretainedValue() as String?, s == kIOPSBatteryPowerValue { return "on battery" }; return ""
}
func watchPower() { let look = { _ = call("__power", [powerReason()]) }; look(); RunLoop.main.add(Timer(timeInterval: 5, repeats: true) { _ in look() }, forMode: .common) }
final class V: NSView, CALayerDelegate {
  let ml = CAMetalLayer(); var link: CADisplayLink!, busy = false, live = false
  override var acceptsFirstResponder: Bool { true }
  override func makeBackingLayer() -> CALayer { ml.device = R.dev; ml.pixelFormat = .bgra8Unorm; ml.framebufferOnly = true; ml.colorspace = sRGB; ml.maximumDrawableCount = 3; return ml }
  func fit() { let s = (window?.backingScaleFactor ?? 2) * powerScale; pointW = max(640, bounds.width); pointH = max(400, bounds.height); pxScale = s; ml.contentsScale = s; ml.drawableSize = CGSize(width: Int(pointW * s), height: Int(pointH * s)); applySize(); if vm.globalObject.hasProperty("__resize") { _ = call("__resize", [pointW, pointH, s]) } }
  override func setFrameSize(_ n: NSSize) { super.setFrameSize(n); if live { fit() } }
  override func keyDown(with e: NSEvent) { if web?.on == true { return }; if !e.isARepeat, let c = CODES[e.keyCode] { _ = call("__key", ["keydown", c, e.modifierFlags.contains(.shift)]) } }
  override func keyUp(with e: NSEvent) { if web?.on == true { return }; if let c = CODES[e.keyCode] { _ = call("__key", ["keyup", c, false]) } }
  func m(_ t: String, _ e: NSEvent) { let p = convert(e.locationInWindow, from: nil); _ = call("__mouse", [t, p.x, bounds.height - p.y]) }
  override func mouseDown(with e: NSEvent) { m("pointerdown", e) }; override func mouseDragged(with e: NSEvent) { m("pointermove", e) }; override func mouseUp(with e: NSEvent) { m("pointerup", e) }
  var unseen = false
  @objc func tick(_ l: CADisplayLink) { if !unseen { step(l.targetTimestamp) } }
  func step(_ at: Double) {
    if busy { return }; busy = true; defer { busy = false }; let t = CACurrentMediaTime()
    _ = call("__frame", [(at - t00) * 1000, unseen ? 2 : 0])
    if call("__busy", [])!.toBool() { let T = fnTimers(); while CACurrentMediaTime() - t < 0.03, T.call(withArguments: [])!.toInt32() > 0 {} }
  }
}
final class App: NSObject, NSApplicationDelegate, NSWindowDelegate {
  var win: NSWindow!, v: V!
  func applicationDidFinishLaunching(_ n: Notification) {
    let f = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 860)
    win = NSWindow(contentRect: f.insetBy(dx: 40, dy: 30), styleMask: [.titled, .closable, .resizable, .miniaturizable], backing: .buffered, defer: false); win.title = "JETLINE"; win.collectionBehavior = [.fullScreenPrimary]; win.delegate = self; win.isReleasedWhenClosed = false
    v = V(frame: win.contentLayoutRect); v.wantsLayer = true; v.layerContentsRedrawPolicy = .never; win.contentView = v; win.makeFirstResponder(v); win.makeKeyAndOrderFront(nil); NSApp.activate()
    startWeb(v.bounds); v.addSubview(web!.v); web!.shown = { [self] b in win.makeFirstResponder(b ? web!.v : v) }
    DispatchQueue.main.async { [self] in
      v.fit(); loadGame(); R.metalLayer = v.ml; v.link = v.displayLink(target: v!, selector: #selector(V.tick(_:))); let rate = { [self] in let f = Float(powerFps > 0 ? min(powerFps, fpsCap) : fpsCap); v.link.preferredFrameRateRange = CAFrameRateRange(minimum: min(30, f), maximum: f, preferred: f) }; rate(); onPower = { [self] in rate(); v.fit() }; v.link.add(to: .main, forMode: .common); v.live = true; v.fit(); watchPower()
    }
  }
  func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }
  func windowDidResignKey(_ n: Notification) { if v.live { vm.evaluateScript("dispatchEvent(new Event('blur')); __leave()") } }
  // hidden, minimised or fully covered, and not paused: the flight goes on without a picture, 30 steps a second
  var blind: Timer?, awake: NSObjectProtocol?
  func windowDidChangeOcclusionState(_ n: Notification) {
    if !v.live { return }; let u = !win.occlusionState.contains(.visible); if u == v.unseen { return }; v.unseen = u; R.metalLayer = u ? nil : v.ml; blind?.invalidate(); blind = nil; if let a = awake { ProcessInfo.processInfo.endActivity(a); awake = nil }
    if u { awake = ProcessInfo.processInfo.beginActivity(options: .userInitiatedAllowingIdleSystemSleep, reason: "flight in progress"); blind = Timer(timeInterval: 1.0 / 30, repeats: true) { [self] _ in v.step(CACurrentMediaTime()) }; RunLoop.main.add(blind!, forMode: .common) }
  }
}
// --windowtest: the window's own code (layer, keys, mouse, resize) with a window that is never put on the screen
if args.contains("--windowtest") {
  let a = NSApplication.shared; a.setActivationPolicy(.prohibited); let w = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1400, height: 800), styleMask: [.titled, .resizable], backing: .buffered, defer: false), v = V(frame: NSRect(x: 0, y: 0, width: 1400, height: 800)); v.wantsLayer = true; w.contentView = v
  v.fit(); loadGame(); v.live = true; v.fit(); func q(_ s: String) -> String { vm.evaluateScript(s)!.toString() }
  func run(_ sec: Double) { let e = CACurrentMediaTime() + sec; while CACurrentMediaTime() < e { autoreleasepool { v.step(CACurrentMediaTime()); RunLoop.current.run(until: Date(timeIntervalSinceNow: 0.002)) } } }
  func key(_ c: UInt16) { for t in [NSEvent.EventType.keyDown, .keyUp] { let e = NSEvent.keyEvent(with: t, location: .zero, modifierFlags: [], timestamp: 0, windowNumber: w.windowNumber, context: nil, characters: " ", charactersIgnoringModifiers: " ", isARepeat: false, keyCode: c)!; if t == .keyDown { v.keyDown(with: e); run(0.1) } else { v.keyUp(with: e) } } }
  while q("__jl.game.state") != "menu" { run(0.3) }; run(0.5); _ = q("__app.fly({route:'KUL-KNO',weather:'cloudy',slot:'morning',auto:false});0"); run(4); print("after the start:", q("__jl.game.state"), q("__jl.game.boardingActive")); key(36); run(1.5)
  let n0 = Int(q("__jl.game.framesDrawn")) ?? 0; run(3); print("frames a second:", ((Int(q("__jl.game.framesDrawn")) ?? 0) - n0) / 3); w.setContentSize(NSSize(width: 1100, height: 700)); run(0.5); R.metalLayer = v.ml; v.step(CACurrentMediaTime()); R.metalLayer = nil; print("after resize:", R.W, "x", R.H, "layer", v.ml.drawableSize)
  let b = NSPoint(x: 1100 - 256 + 191, y: 190 - 65); let f0 = q("__jl.game.ac.flapSel"); for (t, dn) in [(NSEvent.EventType.leftMouseDown, true), (.leftMouseUp, false)] { let e = NSEvent.mouseEvent(with: t, location: b, modifierFlags: [], timestamp: 0, windowNumber: w.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: 1)!; if dn { v.mouseDown(with: e) } else { v.mouseUp(with: e) } }; run(0.5); print("flap button click:", f0, "->", q("__jl.game.ac.flapSel")); print("errors:", q("globalThis.__errors||0"), "music:", nowPlaying, players[nowPlaying]?.isPlaying ?? false); exit(0)
}
// --cputest: processor use at a steady rate, parts switched off one at a time (nothing on the screen)
if args.contains("--cputest") {
  setvbuf(stdout, nil, _IONBF, 0)
  let v = V(frame: NSRect(x: 0, y: 0, width: 1512, height: 860)); pointW = 1512; pointH = 860; pxScale = 2; applySize(); if args.contains("--web") { NSApplication.shared.setActivationPolicy(.prohibited); startWeb(NSRect(x: 0, y: 0, width: 1512, height: 860)) }; loadGame(); func q(_ s: String) -> String { vm.evaluateScript(s)!.toString() }
  func cpu() -> (Double, Double) { var r = rusage(); getrusage(RUSAGE_SELF, &r); let f = { (t: timeval) in Double(t.tv_sec) + Double(t.tv_usec) / 1e6 }; return (f(r.ru_utime) + f(r.ru_stime), Double(clock_gettime_nsec_np(CLOCK_THREAD_CPUTIME_ID)) / 1e9) }
  func run(_ sec: Double, _ hz: Double) -> String { let a = cpu(), t0 = CACurrentMediaTime(); var next = t0, n = 0; while next < t0 + sec { autoreleasepool { v.step(next); n += 1; if web != nil { _ = RunLoop.main.run(mode: .default, before: Date()) } }; next += 1 / hz; let w = next - CACurrentMediaTime(); if w > 0 { usleep(UInt32(w * 1e6)) } else { next = CACurrentMediaTime() } }
    let b = cpu(), d = CACurrentMediaTime() - t0; return String(format: "%5.1f%% of one core (main %4.1f, others %4.1f)  %.0f fps  gpu %.1f ms", (b.0 - a.0) / d * 100, (b.1 - a.1) / d * 100, (b.0 - a.0 - b.1 + a.1) / d * 100, Double(n) / d, R.gpuMs) }
  func size(_ w: Double, _ h: Double, _ s: Double) { pointW = w; pointH = h; pxScale = s; applySize(); _ = call("__resize", [w, h, s]); _ = run(0.5, 60) }
  while q("__jl.game.state") != "menu" { _ = run(0.3, 60) }; print("menu         ", run(3, 60)); if let f = opt("--menusample") { let p = Process(); p.executableURL = URL(fileURLWithPath: "/usr/bin/sample"); p.arguments = ["\(getpid())", "4", "-file", f]; try! p.run(); for _ in 0..<6 { print("menu         ", run(2, 60)) } ; exit(0) }
  func all(_ n: String) { let S = Double(opt("--sec") ?? "3")!; _ = run(2, 60); print(n); print("  as it is     ", run(S, 60)); print("  30 fps       ", run(S, 30)); size(1512, 860, 1.3); print("  Saver        ", run(S, 30)); size(1512, 860, 2); if args.contains("--short") { return }
    for (k, off, on) in [("no HUD drawing", "g.hud._d=g.hud.draw;g.hud.draw=()=>{}", "g.hud.draw=g.hud._d"), ("no cards", "__ui._d=__ui.draw;__ui.draw=()=>{}", "__ui.draw=__ui._d"), ("no 3D view", "g._r=g.render;g.render=()=>{}", "g.render=g._r"), ("no simulation", "g._s=g.simStep;g.simStep=()=>{}", "g.simStep=g._s"), ("no world update", "g.world._u=g.world.update;g.world.update=()=>{}", "g.world.update=g.world._u"), ("no lights", "g._a=g.world.airportMeshes.map(a=>[a,a.updateLights]);g._a.forEach(a=>a[0].updateLights=()=>{})", "g._a.forEach(a=>a[0].updateLights=a[1])")] { let G = "{const g=__jl.game;"; _ = q(G + off + "}"); _ = run(0.3, 60); print("  " + k.padding(toLength: 16, withPad: " ", startingAt: 0), run(S, 60)); _ = q(G + on + "}") } }
  _ = q("__app.fly({route:'KUL-KNO',weather:'cloudy',slot:'morning',auto:true});0"); while q("__jl.game.state") != "playing" { _ = run(0.3, 60) }; _ = q("__jl.game.boarding.finish();0"); all("taxi at KUL")
  if let f = opt("--sample") { let p = Process(); p.executableURL = URL(fileURLWithPath: "/usr/bin/sample"); p.arguments = ["\(getpid())", "4", "-file", f]; try! p.run(); _ = run(5.5, 60) }
  _ = q("globalThis.__bad=()=>{const g=__jl.game,c=g.camera;return ['cam '+c.position.x,'quat '+c.quaternion.x,'proj '+c.projectionMatrix.elements[0]+' '+c.projectionMatrix.elements[5],'ac '+g.ac.x,'psi '+g.ac.psi,'clock '+g.clock,'last '+g.last].join(', ')};0"); 
  _ = q("{const g=__jl.game,R=g.render,H=g.hud.draw,m=g.minimap.draw;g.render=g.hud.draw=g.minimap.draw=()=>{};const Q=globalThis.requestAnimationFrame;globalThis.requestAnimationFrame=()=>0;let t=g.last,l=t,n=0;while((g.mission.phase!=='ENROUTE'||g.ac.agl<3000)&&n++<20000){t+=30;g.timeScale=4;g.nextFrameT=undefined;__timers();g.frame(t)}globalThis.requestAnimationFrame=Q;g.render=R;g.hud.draw=H;g.minimap.draw=m;g.timeScale=1;g.last=l;g.nextFrameT=undefined;globalThis.__dbg=[n,g.mission.phase,g.state,g.paused,Math.round(g.mission.t),Math.round(g.ac.agl)].join(' ')}0"); print("skip:", q("globalThis.__dbg"))
  all("climb"); print(q("__bad()")); print("errors", q("globalThis.__errors||0")); exit(0)
}
let app = NSApplication.shared, del = App(); app.setActivationPolicy(.regular); app.delegate = del
let menu = NSMenu(), mi = NSMenuItem(); menu.addItem(mi); let sub = NSMenu(); sub.addItem(withTitle: "Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f"); sub.addItem(.separator()); sub.addItem(withTitle: "Quit JETLINE", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"); mi.submenu = sub; app.mainMenu = menu
let em = NSMenuItem(), ed = NSMenu(title: "Edit"); menu.addItem(em); em.submenu = ed; for (t, s, k) in [("Cut", #selector(NSText.cut(_:)), "x"), ("Copy", #selector(NSText.copy(_:)), "c"), ("Paste", #selector(NSText.paste(_:)), "v"), ("Select All", #selector(NSText.selectAll(_:)), "a")] { ed.addItem(withTitle: t, action: s, keyEquivalent: k) }
app.run()
