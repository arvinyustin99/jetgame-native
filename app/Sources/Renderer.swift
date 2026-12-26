// Turns the recorded command list into Metal. One render pass per framebuffer, 4x MSAA in tile memory, reversed depth.
import AppKit
import Metal
import QuartzCore

let FRAMES = 3, HEAP = 24 << 20
func gl(_ v: Int32) -> Int { Int(v) }
final class Buf { var b: MTLBuffer?; var size = 0; var used: UInt64 = 0 }
final class Tex { var t: MTLTexture!; var fmt = 0, w = 0, h = 0, d = 1, kind = 0, levels = 1; var used: UInt64 = 0 }
struct VAttr { var loc = 0, buf = 0, size = 4, type = 0, flags = 0, stride = 0, off = 0, div = 0 }
final class Vao { var at: [VAttr] = []; var layout = 0 }
final class Prog { var name = "", lib: MTLLibrary?, vf: MTLFunction?, ff: MTLFunction?, ffn: MTLFunction?, usize = 16, ntex = 0, locs: [Int] = []; let done = DispatchGroup(); var ready = false; var hash = "" }
struct PKey: Hashable { let p: Int, l: Int, b: Int, f: Int }
struct Blend { var on = false, er = 0, ea = 0, sr = 0, dr = 0, sa = 0, da = 0, m = 15 }

var profile = false, profT: [String: Double] = [:]; let profLock = NSLock()
final class Renderer {
  let dev = MTLCreateSystemDefaultDevice()!, cq: MTLCommandQueue, up: MTLCommandQueue
  var samples = 4
  var bufs: [Int: Buf] = [:], texs: [Int: Tex] = [:], vaos: [Int: Vao] = [:], progs: [Int: Prog] = [:]
  var blends: [Int: Blend] = [:], dss: [Int: (MTLDepthStencilState, Int)] = [:], psos: [PKey: MTLRenderPipelineState] = [:], samps: [Int32: MTLSamplerState] = [:]
  var layouts: [[Int]: Int] = [:], layoutList: [[VAttr]] = []
  var heaps: [MTLBuffer] = [], hi = 0; let sem = DispatchSemaphore(value: FRAMES - 1)
  var frame: UInt64 = 1, doneFrame: UInt64 = 0; let doneLock = NSLock()
  var ucb: MTLCommandBuffer?, ublit: MTLBlitCommandEncoder?
  var dummy: [MTLTexture] = [], zero: MTLBuffer
  var W = 0, H = 0, color: MTLTexture!, msaa: MTLTexture?, depth: MTLTexture!
  var layers: [Double] = [], show3D = true, present: MTLRenderPipelineState!, layerP: MTLRenderPipelineState!, psM: [Int: (MTLRenderPipelineState, MTLRenderPipelineState)] = [:]
  var metalLayer: CAMetalLayer?, shotTo: String?, scale = 2.0, last: MTLCommandBuffer?
  // measurements
  var gpuMs = 0.0, encMs = 0.0, waitMs = 0.0, newPsos = 0, psoMs = 0.0, texBytes = 0, bufBytes = 0, uploads = 0, onFrame: ((Double) -> Void)?
  let compileQ = DispatchQueue(label: "compile", qos: .userInitiated, attributes: .concurrent)

  init() {
    cq = dev.makeCommandQueue()!; up = cq
    for _ in 0..<FRAMES { heaps.append(dev.makeBuffer(length: HEAP, options: .storageModeShared)!) }
    zero = dev.makeBuffer(length: 64, options: .storageModeShared)!; memset(zero.contents(), 0, 64)
    for k in 0..<4 {
      let d = MTLTextureDescriptor(); d.textureType = [.type2D, .type3D, .type2DArray, .typeCube][k]; d.pixelFormat = .rgba8Unorm; d.width = 1; d.height = 1; d.usage = .shaderRead; let t = dev.makeTexture(descriptor: d)!; var px: [UInt8] = [255, 255, 255, 255]
      for s in 0..<(k == 3 ? 6 : 1) { t.replace(region: MTLRegionMake3D(0, 0, 0, 1, 1, 1), mipmapLevel: 0, slice: s, withBytes: &px, bytesPerRow: 4, bytesPerImage: 4) }; dummy.append(t)
    }
    let lib = try! dev.makeLibrary(source: """
    #include <metal_stdlib>
    using namespace metal;
    struct V { float4 p [[position]]; float2 uv; };
    vertex V fsv(uint i [[vertex_id]]) { float2 q = float2((i << 1) & 2, i & 2); V o; o.p = float4(q * 2 - 1, 0, 1); o.uv = q; return o; } // the scene's rows are stored bottom-up, as in WebGL
    fragment float4 fsf(V v [[stage_in]], texture2d<float> t [[texture(0)]]) { constexpr sampler s(filter::linear); return float4(t.sample(s, v.uv).rgb, 1); }
    vertex V lyv(uint i [[vertex_id]], constant float4& r [[buffer(0)]]) { float2 q = float2(i & 1, i >> 1); V o; float2 p = r.xy + q * r.zw; o.p = float4(p.x * 2 - 1, 1 - p.y * 2, 0, 1); o.uv = q; return o; }
    fragment float4 lyf(V v [[stage_in]], texture2d<float> t [[texture(0)]]) { constexpr sampler s(filter::linear); return t.sample(s, v.uv); }
    """, options: nil)
    _ = lib; plib = lib
  }
  let plib: MTLLibrary
  func presentPipes(_ f: MTLPixelFormat) -> (MTLRenderPipelineState, MTLRenderPipelineState) {
    if let p = psM[Int(f.rawValue)] { return p }
    let a = MTLRenderPipelineDescriptor(); a.vertexFunction = plib.makeFunction(name: "fsv"); a.fragmentFunction = plib.makeFunction(name: "fsf"); a.colorAttachments[0].pixelFormat = f
    let b = MTLRenderPipelineDescriptor(); b.vertexFunction = plib.makeFunction(name: "lyv"); b.fragmentFunction = plib.makeFunction(name: "lyf"); let c = b.colorAttachments[0]!; c.pixelFormat = f; c.isBlendingEnabled = true; c.sourceRGBBlendFactor = .one; c.destinationRGBBlendFactor = .oneMinusSourceAlpha; c.sourceAlphaBlendFactor = .one; c.destinationAlphaBlendFactor = .oneMinusSourceAlpha
    let r = (try! dev.makeRenderPipelineState(descriptor: a), try! dev.makeRenderPipelineState(descriptor: b)); psM[Int(f.rawValue)] = r; return r
  }
  func resize(_ w: Int, _ h: Int) {
    if w == W && h == H && color != nil { return }; W = w; H = h
    let c = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .rgba8Unorm, width: w, height: h, mipmapped: false); c.usage = [.renderTarget, .shaderRead]; c.storageMode = .private; color = dev.makeTexture(descriptor: c)!
    let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .depth32Float_stencil8, width: w, height: h, mipmapped: false); d.usage = .renderTarget; d.storageMode = .memoryless
    if samples > 1 { c.textureType = .type2DMultisample; c.sampleCount = samples; c.usage = .renderTarget; c.storageMode = .memoryless; msaa = dev.makeTexture(descriptor: c)!; d.textureType = .type2DMultisample; d.sampleCount = samples } else { msaa = nil }
    depth = dev.makeTexture(descriptor: d)!
  }

  // ---------------------------------------------------------------- resources
  func isBusy(_ f: UInt64) -> Bool { if f == frame { return true }; doneLock.lock(); defer { doneLock.unlock() }; return f > doneFrame }
  func blit() -> MTLBlitCommandEncoder { if let b = ublit { return b }; ucb = up.makeCommandBuffer()!; ublit = ucb!.makeBlitCommandEncoder()!; return ublit! }
  func flushUploads() { ublit?.endEncoding(); ucb?.commit(); ublit = nil; ucb = nil }
  func bufData(_ id: Int, _ p: UnsafeRawPointer?, _ n: Int) {
    let b = bufs[id] ?? Buf(); bufs[id] = b; bufBytes += n - b.size
    if b.b == nil || b.b!.length < n || isBusy(b.used) { b.b = dev.makeBuffer(length: max(n, 16), options: .storageModeShared)!; b.used = 0 }
    b.size = n; if let p = p { memcpy(b.b!.contents(), p, n) }; uploads += n
  }
  func bufSub(_ id: Int, _ off: Int, _ p: UnsafeRawPointer, _ n: Int) {
    guard let b = bufs[id], let m = b.b, off + n <= m.length, n > 0 else { return }; uploads += n
    if isBusy(b.used) { let q = dev.makeBuffer(length: m.length, options: .storageModeShared)!; if n < b.size { memcpy(q.contents(), m.contents(), b.size) }; b.b = q; b.used = 0 }
    memcpy(b.b!.contents() + off, p, n)
  }
  static func pf(_ f: Int) -> (MTLPixelFormat, Int) {
    switch f {
    case 0x8229, 0x1903, 0x1909, 0x1906: return (.r8Unorm, 1); case 0x822b: return (.rg8Unorm, 2); case 0x8058, 0x8051, 0x1908, 0x1907: return (.rgba8Unorm, 4); case 0x8c43, 0x8c41: return (.rgba8Unorm_srgb, 4)
    case 0x822d: return (.r16Float, 2); case 0x822f: return (.rg16Float, 4); case 0x881a, 0x881b: return (.rgba16Float, 8); case 0x822e: return (.r32Float, 4); case 0x8230: return (.rg32Float, 8); case 0x8814: return (.rgba32Float, 16)
    case 0x8232: return (.r8Uint, 1); case 0x8236: return (.r32Uint, 4); case 0x8c3a: return (.rg11b10Float, 4)
    case 0x81a5, 0x81a6, 0x8cac: return (.depth32Float, 4); case 0x88f0, 0x8cad: return (.depth32Float_stencil8, 8)
    default: fatalError("texture format 0x" + String(f, radix: 16)) }
  }
  func texStorage(_ id: Int, _ kind: Int, _ f: Int, _ w: Int, _ h: Int, _ dd: Int, _ lv: Int) {
    let (p, bpp) = Renderer.pf(f), d = MTLTextureDescriptor(); d.textureType = [.type2D, .type3D, .type2DArray, .typeCube][kind]; d.pixelFormat = p; d.width = max(1, w); d.height = max(1, h); if kind == 1 { d.depth = dd } else if kind == 2 { d.arrayLength = dd }
    let mx = 1 + Int(log2(Double(max(w, h, kind == 1 ? dd : 1)))); d.mipmapLevelCount = max(1, min(lv, mx)); d.storageMode = .private; d.usage = [.shaderRead]; if kind == 0 { d.usage.insert(.renderTarget) }
    let t = Tex(); t.t = dev.makeTexture(descriptor: d)!; t.fmt = f; t.w = w; t.h = h; t.d = dd; t.kind = kind; t.levels = d.mipmapLevelCount; texs[id] = t; texBytes += w * h * dd * bpp * (t.levels > 1 ? 4 : 3) / 3
  }
  func half(_ f: Float) -> UInt16 { Float16(f).bitPattern }
  // any upload goes through a staging buffer; rows keep WebGL's order (row 0 = bottom)
  func texSub(_ id: Int, _ lv: Int, _ x: Int, _ y: Int, _ z: Int, _ w: Int, _ h: Int, _ d: Int, _ fmt: Int, _ type: Int, _ src: UnsafeRawPointer, _ avail: Int, _ flip: Bool, _ pre: Bool, _ rowLen: Int, _ sp: Int, _ sr: Int, _ al: Int) {
    guard let t = texs[id], w > 0, h > 0 else { return }
    let ch = [0x1903: 1, 0x8d94: 1, 0x8227: 2, 0x1907: 3, 0x1908: 4, 0x1906: 1, 0x1909: 1][fmt] ?? 4, ts = [0x1401: 1, 0x1400: 1, 0x1403: 2, 0x140b: 2, 0x1406: 4, 0x1405: 4][type] ?? 4
    let (pf, bpp) = Renderer.pf(t.fmt); _ = pf; let sb = ch * ts, srow = ((rowLen > 0 ? rowLen : w) * sb + al - 1) / al * al, drow = (w * bpp + 255) & ~255
    let st = dev.makeBuffer(length: drow * h * d, options: .storageModeShared)!, o = st.contents()
    for k in 0..<d { for r in 0..<h {
      let sy = (flip ? h - 1 - r : r) + sr, a = src + (k * h + sy) * srow + sp * sb, q = o + (k * h + r) * drow
      if (k * h + sy) * srow + sp * sb + w * sb > avail { continue }
      if sb == bpp { memcpy(q, a, w * bpp) } else if type == 0x1401 { let A = a.assumingMemoryBound(to: UInt8.self), Q = q.assumingMemoryBound(to: UInt8.self); let dc = bpp; for i in 0..<w { for c in 0..<dc { Q[i * dc + c] = c < ch ? A[i * ch + c] : 255 } } } else if type == 0x1406 && bpp == ([1: 2, 2: 4, 4: 8][ch] ?? 0) { let A = a.assumingMemoryBound(to: Float.self), Q = q.assumingMemoryBound(to: UInt16.self); for i in 0..<w * ch { Q[i] = half(A[i]) } } else { fatalError("upload \(String(fmt, radix: 16)) \(String(type, radix: 16)) -> \(String(t.fmt, radix: 16))") }
      if pre && bpp == 4 { let Q = q.assumingMemoryBound(to: UInt8.self); for i in 0..<w { let A = Int(Q[i * 4 + 3]); for c in 0..<3 { Q[i * 4 + c] = UInt8((Int(Q[i * 4 + c]) * A + 127) / 255) } } }
    } }
    copy(st, drow, t, lv, x, y, z, w, h, d)
  }
  func copy(_ st: MTLBuffer, _ drow: Int, _ t: Tex, _ lv: Int, _ x: Int, _ y: Int, _ z: Int, _ w: Int, _ h: Int, _ d: Int) {
    let b = blit(); uploads += st.length
    if t.kind == 1 { b.copy(from: st, sourceOffset: 0, sourceBytesPerRow: drow, sourceBytesPerImage: drow * h, sourceSize: MTLSize(width: w, height: h, depth: d), to: t.t, destinationSlice: 0, destinationLevel: lv, destinationOrigin: MTLOrigin(x: x, y: y, z: z)) } else { for k in 0..<d { b.copy(from: st, sourceOffset: k * drow * h, sourceBytesPerRow: drow, sourceBytesPerImage: drow * h, sourceSize: MTLSize(width: w, height: h, depth: 1), to: t.t, destinationSlice: z + k, destinationLevel: lv, destinationOrigin: MTLOrigin(x: x, y: y, z: 0)) } }
  }
  func texCanvas(_ id: Int, _ lv: Int, _ x: Int, _ y: Int, _ z: Int, _ w: Int, _ h: Int, _ c: Canvas, _ flip: Bool, _ pre: Bool) {
    guard let t = texs[id] else { return }; let bpp = Renderer.pf(t.fmt).1, drow = (w * bpp + 255) & ~255, st = dev.makeBuffer(length: drow * h, options: .storageModeShared)!, o = st.contents()
    for r in 0..<min(h, c.h) {
      let a = (c.mem + (flip ? c.h - 1 - r : r) * c.w * 4).assumingMemoryBound(to: UInt8.self), q = (o + r * drow).assumingMemoryBound(to: UInt8.self)
      if bpp == 4 && pre { memcpy(q, a, min(w, c.w) * 4); continue }
      for i in 0..<min(w, c.w) { let A = a[i * 4 + 3]; if bpp == 4 { if A == 255 || A == 0 { q[i * 4] = a[i * 4]; q[i * 4 + 1] = a[i * 4 + 1]; q[i * 4 + 2] = a[i * 4 + 2] } else { let k = Int(A); q[i * 4] = UInt8(min(255, (Int(a[i * 4]) * 255 + k / 2) / k)); q[i * 4 + 1] = UInt8(min(255, (Int(a[i * 4 + 1]) * 255 + k / 2) / k)); q[i * 4 + 2] = UInt8(min(255, (Int(a[i * 4 + 2]) * 255 + k / 2) / k)) }; q[i * 4 + 3] = A } else { for c in 0..<bpp { q[i * bpp + c] = a[i * 4 + c] } } }
    }
    copy(st, drow, t, lv, x, y, z, w, h, 1)
  }
  func program(_ id: Int, _ name: String, _ src: String, _ usize: Int, _ ntex: Int, _ locs: [Int], _ sync: Bool) {
    let p = Prog(); p.name = name; p.usize = usize; p.ntex = ntex; p.locs = locs; progs[id] = p; p.done.enter()
    if let d = dumpDir { try? src.write(toFile: d + "/\(id)_\(name).metal", atomically: true, encoding: .utf8) }
    let o = MTLCompileOptions(); o.languageVersion = .version3_0
    compileQ.async { [dev] in
      do { let l = try dev.makeLibrary(source: src, options: o); p.lib = l; p.vf = l.makeFunction(name: "vmain"); if src.contains("jlHD") { let v = MTLFunctionConstantValues(); var y = true, n = false; v.setConstantValue(&y, type: .bool, index: 0); p.ff = try l.makeFunction(name: "fmain", constantValues: v); let w = MTLFunctionConstantValues(); w.setConstantValue(&n, type: .bool, index: 0); p.ffn = try l.makeFunction(name: "fmain", constantValues: w) } else { p.ff = l.makeFunction(name: "fmain") } } catch {
        let e = error.localizedDescription.split(separator: "\n").filter { $0.contains("error:") }.prefix(6).joined(separator: "\n"); print("SHADER \(id) \(name):\n\(e)"); try? src.write(toFile: "/tmp/jl_fail_\(id)_\(name).metal", atomically: true, encoding: .utf8) }
      p.ready = true; p.done.leave()
    }
  }
  func sampler(_ k: Int32) -> MTLSamplerState {
    if let s = samps[k] { return s }; let d = MTLSamplerDescriptor(), v = Int(k), A: [MTLSamplerAddressMode] = [.repeat, .clampToEdge, .mirrorRepeat]
    d.sAddressMode = A[v & 3]; d.tAddressMode = A[(v >> 2) & 3]; d.rAddressMode = A[(v >> 4) & 3]; d.mipFilter = [.notMipmapped, .nearest, .linear][(v >> 6) & 3]; d.minFilter = (v >> 8) & 1 == 1 ? .linear : .nearest; d.magFilter = (v >> 9) & 1 == 1 ? .linear : .nearest; d.maxAnisotropy = max(1, (v >> 10) & 31)
    let c = (v >> 15) & 15; if c > 0 { d.compareFunction = MTLCompareFunction(rawValue: UInt(c - 1))! }
    let s = dev.makeSamplerState(descriptor: d)!; samps[k] = s; return s
  }
  static func bf(_ v: Int) -> MTLBlendFactor { switch v { case 0: return .zero; case 1: return .one; case 0x300: return .sourceColor; case 0x301: return .oneMinusSourceColor; case 0x302: return .sourceAlpha; case 0x303: return .oneMinusSourceAlpha; case 0x304: return .destinationAlpha; case 0x305: return .oneMinusDestinationAlpha; case 0x306: return .destinationColor; case 0x307: return .oneMinusDestinationColor; default: return .sourceAlphaSaturated } }
  static func bo(_ v: Int) -> MTLBlendOperation { switch v { case 0x800a: return .subtract; case 0x800b: return .reverseSubtract; case 0x8007: return .min; case 0x8008: return .max; default: return .add } }
  static func so(_ v: Int) -> MTLStencilOperation { switch v { case 0: return .zero; case 0x1e01: return .replace; case 0x1e02: return .incrementClamp; case 0x1e03: return .decrementClamp; case 0x150a: return .invert; case 0x8507: return .incrementWrap; case 0x8508: return .decrementWrap; default: return .keep } }
  static func vf(_ a: VAttr) -> MTLVertexFormat {
    let n = a.size, nm = a.flags & 1 == 1, it = a.flags & 2 == 2
    switch a.type {
    case 0x1406: return [.float, .float2, .float3, .float4][n - 1]
    case 0x140b: return [.half, .half2, .half3, .half4][n - 1]
    case 0x1401: return nm ? [.ucharNormalized, .uchar2Normalized, .uchar3Normalized, .uchar4Normalized][n - 1] : [.uchar, .uchar2, .uchar3, .uchar4][n - 1]
    case 0x1400: return nm ? [.charNormalized, .char2Normalized, .char3Normalized, .char4Normalized][n - 1] : [.char, .char2, .char3, .char4][n - 1]
    case 0x1403: return nm ? [.ushortNormalized, .ushort2Normalized, .ushort3Normalized, .ushort4Normalized][n - 1] : [.ushort, .ushort2, .ushort3, .ushort4][n - 1]
    case 0x1402: return nm ? [.shortNormalized, .short2Normalized, .short3Normalized, .short4Normalized][n - 1] : [.short, .short2, .short3, .short4][n - 1]
    default: _ = it; return [.uint, .uint2, .uint3, .uint4][n - 1] }
  }
  // the pixel layout of a pass in one number: colour formats, depth format, samples
  struct Pass { var cf: [MTLPixelFormat] = [], df = MTLPixelFormat.invalid, st = false, s = 1; var key: Int { var k = s * 7 + Int(df.rawValue) * 31; for f in cf { k = k * 1009 + Int(f.rawValue) }; return k } }
  func pso(_ k: PKey, _ pass: Pass) -> MTLRenderPipelineState? {
    if let p = psos[k] { return p }
    let t0 = CACurrentMediaTime(); guard let pr = progs[k.p] else { return nil }; pr.done.wait(); guard let vf = pr.vf, let ff = pass.df == .invalid ? pr.ffn ?? pr.ff : pr.ff else { return nil }
    let d = MTLRenderPipelineDescriptor(); d.vertexFunction = vf; d.fragmentFunction = ff; d.rasterSampleCount = pass.s; d.label = pr.name
    let vd = MTLVertexDescriptor(); let L = layoutList[k.l]
    for l in pr.locs {
      if let i = L.firstIndex(where: { $0.loc == l }) { let a = L[i]; vd.attributes[l].format = Renderer.vf(a); vd.attributes[l].bufferIndex = l; vd.attributes[l].offset = 0; let ts = [0x1406: 4, 0x1405: 4, 0x1404: 4, 0x1403: 2, 0x1402: 2, 0x140b: 2][a.type] ?? 1; let s = a.stride > 0 ? a.stride : a.size * ts; if s % 4 != 0 { print("stride \(s) in \(pr.name)") }; vd.layouts[l].stride = s; vd.layouts[l].stepFunction = a.div > 0 ? .perInstance : .perVertex; vd.layouts[l].stepRate = max(1, a.div) } else { vd.attributes[l].format = .float4; vd.attributes[l].bufferIndex = l; vd.layouts[l].stride = 16; vd.layouts[l].stepFunction = .constant; vd.layouts[l].stepRate = 0 }
    }
    if !pr.locs.isEmpty { d.vertexDescriptor = vd }
    let b = blends[k.b] ?? Blend()
    for (i, f) in pass.cf.enumerated() { let c = d.colorAttachments[i]!; c.pixelFormat = f; c.isBlendingEnabled = b.on; var m: MTLColorWriteMask = []; if b.m & 1 != 0 { m.insert(.red) }; if b.m & 2 != 0 { m.insert(.green) }; if b.m & 4 != 0 { m.insert(.blue) }; if b.m & 8 != 0 { m.insert(.alpha) }; c.writeMask = m
      if b.on { c.rgbBlendOperation = Renderer.bo(b.er); c.alphaBlendOperation = Renderer.bo(b.ea); c.sourceRGBBlendFactor = Renderer.bf(b.sr); c.destinationRGBBlendFactor = Renderer.bf(b.dr); c.sourceAlphaBlendFactor = Renderer.bf(b.sa); c.destinationAlphaBlendFactor = Renderer.bf(b.da) } }
    d.depthAttachmentPixelFormat = pass.df; if pass.st { d.stencilAttachmentPixelFormat = pass.df }
    do { let p = try dev.makeRenderPipelineState(descriptor: d); psos[k] = p; newPsos += 1; psoMs += (CACurrentMediaTime() - t0) * 1000; return p } catch { print("PIPELINE \(pr.name): \(error)"); progs[k.p] = nil; return nil }
  }

  // ---------------------------------------------------------------- one frame
  func submit(_ c: UnsafePointer<Int32>, _ n: Int, _ uni: Int) {
    let t0 = CACurrentMediaTime(); flushUploads()
    var cb = cq.makeCommandBufferWithUnretainedReferences()!; var pname = ""; let keep = Keep(); var enc: MTLRenderCommandEncoder?; var pass = Pass(), pk = 0; let heap = heaps[hi]
    var lp: MTLRenderPipelineState?, lds = -1, lcull = Int32(-1), lpo: (Int32, Int32) = (0, 0), lv = -1, lu = Int32(-1), lt = [Int32](repeating: -1, count: 32), ls = [Int32](repeating: -1, count: 32), lprog = -1, h = 0, sawMain = false
    var i = 0
    while i < n {
      switch c[i] {
      case 1:
        enc?.endEncoding(); if profile { let q = pname; cb.addCompletedHandler { b in if !q.isEmpty { profLock.lock(); profT[q, default: 0] += (b.gpuEndTime - b.gpuStartTime) * 1000; profLock.unlock() } }; cb.commit(); cb = cq.makeCommandBufferWithUnretainedReferences()! }; let nc = gl(c[i + 1]); i += 2; let rp = MTLRenderPassDescriptor(); pass = Pass()
        var cols: [(Tex, Int)] = []; for _ in 0..<nc { if let t = texs[gl(c[i])] { cols.append((t, gl(c[i + 1]))) }; i += 2 }
        let dep = gl(c[i]), m = gl(c[i + 1]); let cc = (0..<4).map { Double(Float(bitPattern: UInt32(bitPattern: c[i + 2 + $0]))) }; let cd = Double(Float(bitPattern: UInt32(bitPattern: c[i + 6]))), cs = UInt32(c[i + 7]); i += 8
        let clr = MTLClearColor(red: cc[0], green: cc[1], blue: cc[2], alpha: cc[3])
        if dep == -1 { // the screen: multisampled in tile memory, resolved at the end
          if sawMain && m & 0x4000 == 0 { print("second screen pass without a clear") }; sawMain = true
          let a = rp.colorAttachments[0]!; if let ms = msaa { a.texture = ms; a.resolveTexture = color; a.storeAction = .multisampleResolve; keep.a.append(ms) } else { a.texture = color; a.storeAction = .store }
          a.loadAction = .clear; a.clearColor = clr; pass.cf = [.rgba8Unorm]; pass.s = samples; pass.df = .depth32Float_stencil8; pass.st = true
          keep.a.append(depth); rp.depthAttachment.texture = depth; rp.depthAttachment.loadAction = .clear; rp.depthAttachment.clearDepth = cd; rp.depthAttachment.storeAction = .dontCare; rp.stencilAttachment.texture = depth; rp.stencilAttachment.loadAction = .clear; rp.stencilAttachment.clearStencil = cs; rp.stencilAttachment.storeAction = .dontCare; h = H
        } else {
          for (k, (t, l)) in cols.enumerated() { let a = rp.colorAttachments[k]!; a.texture = t.t; a.level = l; a.loadAction = m & 0x4000 != 0 ? .clear : .load; a.clearColor = clr; a.storeAction = .store; pass.cf.append(t.t.pixelFormat); h = t.h; keep.a.append(t.t) }
          if dep > 0, let t = texs[dep] { rp.depthAttachment.texture = t.t; rp.depthAttachment.loadAction = m & 0x100 != 0 ? .clear : .load; rp.depthAttachment.clearDepth = cd; pass.df = t.t.pixelFormat; keep.a.append(t.t); if t.t.pixelFormat == .depth32Float_stencil8 { pass.st = true; rp.stencilAttachment.texture = t.t; rp.stencilAttachment.loadAction = m & 0x400 != 0 ? .clear : .load; rp.stencilAttachment.clearStencil = cs } }
        }
        if profile { pname = dep == -1 ? "main" : cols.map { "\($0.0.t.width)x\($0.0.t.height)" }.joined(separator: "+") }
        enc = cb.makeRenderCommandEncoder(descriptor: rp); pk = pass.key; lp = nil; lds = -1; lcull = -1; lpo = (0, 0); lv = -1; lu = -1; lprog = -1; for k in 0..<32 { lt[k] = -1; ls[k] = -1 }
        enc!.setVertexBuffer(heap, offset: 0, index: 30); enc!.setFragmentBuffer(heap, offset: 0, index: 30)
      case 3:
        let v = vaos[gl(c[i + 1])] ?? Vao(); vaos[gl(c[i + 1])] = v; v.at = []; let k = gl(c[i + 2]); i += 3; var key: [Int] = []
        for _ in 0..<k { let a = VAttr(loc: gl(c[i]), buf: gl(c[i + 1]), size: gl(c[i + 2]), type: gl(c[i + 3]), flags: gl(c[i + 4]), stride: gl(c[i + 5]), off: gl(c[i + 6]), div: gl(c[i + 7])); v.at.append(a); key += [a.loc, a.size, a.type, a.flags, a.stride, a.div]; i += 8 }
        if let l = layouts[key] { v.layout = l } else { v.layout = layoutList.count; layouts[key] = v.layout; layoutList.append(v.at) }; lv = -1
      case 4: blends[gl(c[i + 1])] = Blend(on: c[i + 2] == 1, er: gl(c[i + 3]), ea: gl(c[i + 4]), sr: gl(c[i + 5]), dr: gl(c[i + 6]), sa: gl(c[i + 7]), da: gl(c[i + 8]), m: gl(c[i + 9])); i += 10
      case 5:
        let d = MTLDepthStencilDescriptor(); d.depthCompareFunction = c[i + 2] == 1 ? MTLCompareFunction(rawValue: UInt(c[i + 3] - 0x200))! : .always; d.isDepthWriteEnabled = c[i + 4] == 1
        if c[i + 5] == 1 { let s = MTLStencilDescriptor(); s.stencilCompareFunction = MTLCompareFunction(rawValue: UInt(c[i + 6] - 0x200))!; s.readMask = UInt32(c[i + 8]); s.writeMask = UInt32(c[i + 9]); s.stencilFailureOperation = Renderer.so(gl(c[i + 10])); s.depthFailureOperation = Renderer.so(gl(c[i + 11])); s.depthStencilPassOperation = Renderer.so(gl(c[i + 12])); d.frontFaceStencil = s; d.backFaceStencil = s }
        dss[gl(c[i + 1])] = (dev.makeDepthStencilState(descriptor: d)!, gl(c[i + 7])); i += 13
      case 6: enc?.setViewport(MTLViewport(originX: Double(c[i + 1]), originY: Double(c[i + 2]), width: Double(c[i + 3]), height: Double(c[i + 4]), znear: 0, zfar: 1)); i += 5; _ = h
      case 2:
        let pid = gl(c[i + 1]), vid = gl(c[i + 2]), bid = gl(c[i + 3]), did = gl(c[i + 4]), cull = c[i + 5], po = (c[i + 6], c[i + 7]), uo = c[i + 8], mode = c[i + 9], cnt = gl(c[i + 10]), it = c[i + 11], ib = gl(c[i + 12]), first = gl(c[i + 13]), inst = gl(c[i + 14]), nt = gl(c[i + 15]), tb = i + 16
        i = tb + nt * 2
        guard let e = enc, let v = vaos[vid], let p = pso(PKey(p: pid, l: v.layout, b: bid, f: pk), pass) else { continue }
        if p !== lp { e.setRenderPipelineState(p); lp = p }
        if did != lds, let d = dss[did] { e.setDepthStencilState(d.0); e.setStencilReferenceValue(UInt32(d.1)); lds = did }
        if cull != lcull { e.setCullMode(cull & 3 == 0 ? .none : cull & 3 == 1 ? .front : .back); e.setFrontFacing(cull & 4 != 0 ? .counterClockwise : .clockwise); lcull = cull }
        if po != lpo { e.setDepthBias(Float(bitPattern: UInt32(bitPattern: po.1)), slopeScale: Float(bitPattern: UInt32(bitPattern: po.0)), clamp: 0); lpo = po }
        if uo != lu { e.setVertexBufferOffset(gl(uo), index: 30); e.setFragmentBufferOffset(gl(uo), index: 30); lu = uo }
        let pr = progs[pid]!
        if vid != lv || pid != lprog { for l in pr.locs { if let a = v.at.first(where: { $0.loc == l }), let b = bufs[a.buf], let m = b.b { e.setVertexBuffer(m, offset: a.off, index: l); if b.used != frame { b.used = frame; keep.a.append(m) } } else { e.setVertexBuffer(zero, offset: 0, index: l) } }; lv = vid; lprog = pid }
        for k in 0..<nt { let ti = c[tb + k * 2], sk = c[tb + k * 2 + 1]
          if ti != lt[k] { let t = texs[gl(ti)]; let m = t?.t ?? dummy[0]; if let t = t, t.used != frame { t.used = frame; keep.a.append(t.t) }; e.setFragmentTexture(m, index: k); e.setVertexTexture(m, index: k); lt[k] = ti }
          if sk != ls[k] { let s = sampler(sk); e.setFragmentSamplerState(s, index: k); e.setVertexSamplerState(s, index: k); ls[k] = sk } }
        let pt: MTLPrimitiveType = mode == 4 ? .triangle : mode == 0 ? .point : mode == 1 ? .line : mode == 3 ? .lineStrip : .triangleStrip
        if it != 0 { guard let b = bufs[ib], let m = b.b else { continue }; if b.used != frame { b.used = frame; keep.a.append(m) }; e.drawIndexedPrimitives(type: pt, indexCount: cnt, indexType: it == 0x1405 ? .uint32 : .uint16, indexBuffer: m, indexBufferOffset: first, instanceCount: inst) } else { e.drawPrimitives(type: pt, vertexStart: first, vertexCount: cnt, instanceCount: inst) }
      default: fatalError("command \(c[i]) at \(i)")
      }
    }
    enc?.endEncoding(); if profile { let q = pname; cb.addCompletedHandler { b in profLock.lock(); profT[q, default: 0] += (b.gpuEndTime - b.gpuStartTime) * 1000; profLock.unlock() }; cb.commit(); cb = cq.makeCommandBufferWithUnretainedReferences()! }; if let v = video, v.want >= 0 { v.grab(cb, presentPipes(.bgra8Unorm).0, color); keep.a.append(color) }; compose(cb, keep)
    let f = frame, t1 = CACurrentMediaTime(); encMs = (t1 - t0) * 1000
    cb.addCompletedHandler { [self] b in _ = keep.a.count; let g = (b.gpuEndTime - b.gpuStartTime) * 1000; doneLock.lock(); doneFrame = f; gpuMs = g; doneLock.unlock(); if let e = b.error { print("GPU error \(e)") }; onFrame?(g); sem.signal() }
    cb.commit(); last = cb; frame += 1; hi = (hi + 1) % FRAMES; let t2 = CACurrentMediaTime(); sem.wait(); waitMs = (CACurrentMediaTime() - t2) * 1000
  }
  final class Keep { var a: [AnyObject] = [] }
  // the finished 3D picture and the 2D layers over it, to the window (or to a file when testing)
  func compose(_ cb: MTLCommandBuffer, _ keep: Keep) {
    var target: MTLTexture?, dr: CAMetalDrawable?
    if let l = metalLayer { dr = l.nextDrawable(); target = dr?.texture } else {
      if off == nil || off!.width != W || off!.height != H { let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .bgra8Unorm, width: W, height: H, mipmapped: false); d.usage = [.renderTarget, .shaderRead]; d.storageMode = .shared; off = dev.makeTexture(descriptor: d)! }; target = off }
    guard let t = target else { return }
    let rp = MTLRenderPassDescriptor(), a = rp.colorAttachments[0]!; a.texture = t; a.loadAction = show3D ? .dontCare : .clear; a.clearColor = MTLClearColor(red: 0.04, green: 0.09, blue: 0.13, alpha: 1); a.storeAction = .store
    let e = cb.makeRenderCommandEncoder(descriptor: rp)!, (p, q) = presentPipes(t.pixelFormat)
    if show3D { e.setRenderPipelineState(p); e.setFragmentTexture(color, index: 0); e.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 3); keep.a.append(color) }
    e.setRenderPipelineState(q); let sw = Double(W) / scale, sh = Double(H) / scale; var i = 0
    while i + 4 < layers.count { if let c = Canvases.get(Int(layers[i])) { c.lock.lock(); let x = c.shown; c.lock.unlock(); if let x = x { var r = SIMD4<Float>(Float(layers[i + 1] / sw), Float(layers[i + 2] / sh), Float(layers[i + 3] / sw), Float(layers[i + 4] / sh)); e.setVertexBytes(&r, length: 16, index: 0); e.setFragmentTexture(x, index: 0); e.drawPrimitives(type: .triangleStrip, vertexStart: 0, vertexCount: 4); keep.a.append(c); keep.a.append(x) } }; i += 5 }
    e.endEncoding(); if let d = dr { cb.present(d) }
  }
  var off: MTLTexture?, video: VideoOut?
  func savePNG(_ path: String) {
    last?.waitUntilCompleted(); guard let t = off else { return }; let w = t.width, h = t.height; var px = [UInt8](repeating: 0, count: w * h * 4); t.getBytes(&px, bytesPerRow: w * 4, from: MTLRegionMake2D(0, 0, w, h), mipmapLevel: 0)
    let c = CGContext(data: &px, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: sRGB, bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!
    try? NSBitmapImageRep(cgImage: c.makeImage()!).representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: path))
  }
}
