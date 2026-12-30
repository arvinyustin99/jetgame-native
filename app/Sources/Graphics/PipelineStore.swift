// Vertex layouts, blend, depth and sampler settings, and the Metal pipelines made of them.
import Metal
import QuartzCore

struct VertexAttribute {
  let location: Int, buffer: Int, size: Int, type: Int, flags: Int, stride: Int, offset: Int, divisor: Int

  var isNormalized: Bool { flags & 1 == 1 }
  var layoutKey: [Int] { [location, size, type, flags, stride, divisor] }
}

struct VertexArray {
  var attributes: [VertexAttribute] = [], layout = 0
}

struct Blend {
  var isOn = false, colorOperation = 0, alphaOperation = 0, sourceColor = 0, targetColor = 0, sourceAlpha = 0,
    targetAlpha = 0, writeMask = 15
}

struct DepthStencil {
  let state: MTLDepthStencilState, reference: UInt32
}

// the pixel formats of a render pass
struct PassFormat {
  var colors: [MTLPixelFormat] = [], depth = MTLPixelFormat.invalid, hasStencil = false, samples = 1

  var key: Int { colors.reduce(samples * 7 + Int(depth.rawValue) * 31) { $0 * 1009 + Int($1.rawValue) } }
}

struct PipelineKey: Hashable {
  let program: Int, layout: Int, blend: Int, pass: Int
}

final class PipelineStore {
  var vertexArrays: [Int: VertexArray] = [:]
  var blends: [Int: Blend] = [:]
  private(set) var depthStencils: [Int: DepthStencil] = [:]
  private(set) var made = 0, makingTime = 0.0  // ms

  private let device: MTLDevice, programs: ProgramStore
  private var pipelines: [PipelineKey: MTLRenderPipelineState] = [:]
  private var samplers: [Int32: MTLSamplerState] = [:]
  private var layoutNumbers: [[Int]: Int] = [:], layouts: [[VertexAttribute]] = []

  init(_ device: MTLDevice, _ programs: ProgramStore) {
    self.device = device
    self.programs = programs
  }

  func setVertexArray(_ id: Int, _ attributes: [VertexAttribute]) {
    let key = attributes.flatMap(\.layoutKey)
    if layoutNumbers[key] == nil {
      layoutNumbers[key] = layouts.count
      layouts.append(attributes)
    }
    vertexArrays[id] = VertexArray(attributes: attributes, layout: layoutNumbers[key]!)
  }

  func setDepthStencil(_ id: Int, _ descriptor: MTLDepthStencilDescriptor, reference: Int) {
    depthStencils[id] = DepthStencil(
      state: device.makeDepthStencilState(descriptor: descriptor)!, reference: UInt32(reference))
  }

  // bits: 2 each for wrapping s, t, r and mipmaps, 1 each for smaller and larger, 5 anisotropy, 4 comparison + 1
  func sampler(_ code: Int32) -> MTLSamplerState {
    if let known = samplers[code] { return known }
    let descriptor = MTLSamplerDescriptor(), bits = Int(code)
    let wrap = { (shift: Int) in [MTLSamplerAddressMode.repeat, .clampToEdge, .mirrorRepeat][(bits >> shift) & 3] }
    let filter = { (shift: Int) in (bits >> shift) & 1 == 1 ? MTLSamplerMinMagFilter.linear : .nearest }
    descriptor.sAddressMode = wrap(0)
    descriptor.tAddressMode = wrap(2)
    descriptor.rAddressMode = wrap(4)
    descriptor.mipFilter = [.notMipmapped, .nearest, .linear][(bits >> 6) & 3]
    descriptor.minFilter = filter(8)
    descriptor.magFilter = filter(9)
    descriptor.maxAnisotropy = max(1, (bits >> 10) & 31)
    let comparison = (bits >> 15) & 15
    if comparison > 0 { descriptor.compareFunction = MTLCompareFunction(rawValue: UInt(comparison - 1))! }
    let sampler = device.makeSamplerState(descriptor: descriptor)!
    samplers[code] = sampler
    return sampler
  }

  // nil when the program does not compile
  func pipeline(_ key: PipelineKey, _ pass: PassFormat) -> MTLRenderPipelineState? {
    if let known = pipelines[key] { return known }
    let start = CACurrentMediaTime()
    guard let program = programs[key.program] else { return nil }
    program.waitUntilCompiled()
    let fragment = pass.depth == .invalid ? program.fragmentWithoutDepth ?? program.fragment : program.fragment
    guard let vertex = program.vertex, let fragment else { return nil }

    let descriptor = MTLRenderPipelineDescriptor()
    descriptor.label = program.name
    descriptor.vertexFunction = vertex
    descriptor.fragmentFunction = fragment
    descriptor.rasterSampleCount = pass.samples
    if !program.attributes.isEmpty { descriptor.vertexDescriptor = vertexDescriptor(program, layouts[key.layout]) }
    let blend = blends[key.blend] ?? Blend()
    for (i, format) in pass.colors.enumerated() { blend.apply(to: descriptor.colorAttachments[i]!, format) }
    descriptor.depthAttachmentPixelFormat = pass.depth
    if pass.hasStencil { descriptor.stencilAttachmentPixelFormat = pass.depth }
    do {
      let pipeline = try device.makeRenderPipelineState(descriptor: descriptor)
      pipelines[key] = pipeline
      made += 1
      makingTime += (CACurrentMediaTime() - start) * 1000
      return pipeline
    } catch {
      print("PIPELINE \(program.name): \(error)")
      programs.remove(key.program)
      return nil
    }
  }

  private func vertexDescriptor(_ program: Program, _ layout: [VertexAttribute]) -> MTLVertexDescriptor {
    let descriptor = MTLVertexDescriptor()
    for location in program.attributes {
      let attribute = descriptor.attributes[location]!, buffer = descriptor.layouts[location]!
      attribute.bufferIndex = location
      attribute.offset = 0
      guard let source = layout.first(where: { $0.location == location }) else {
        attribute.format = .float4
        buffer.stride = 16
        buffer.stepFunction = .constant
        buffer.stepRate = 0
        continue
      }
      let stride = source.stride > 0 ? source.stride : source.size * WebGL.bytes(ofType: source.type)
      if stride % 4 != 0 { print("stride \(stride) in \(program.name)") }
      attribute.format = WebGL.vertexFormat(type: source.type, size: source.size, isNormalized: source.isNormalized)
      buffer.stride = stride
      buffer.stepFunction = source.divisor > 0 ? .perInstance : .perVertex
      buffer.stepRate = max(1, source.divisor)
    }
    return descriptor
  }
}

extension Blend {
  fileprivate func apply(to color: MTLRenderPipelineColorAttachmentDescriptor, _ format: MTLPixelFormat) {
    color.pixelFormat = format
    color.isBlendingEnabled = isOn
    var mask: MTLColorWriteMask = []
    for (i, channel) in [MTLColorWriteMask.red, .green, .blue, .alpha].enumerated() where writeMask & (1 << i) != 0 {
      mask.insert(channel)
    }
    color.writeMask = mask
    if !isOn { return }
    color.rgbBlendOperation = WebGL.blendOperation(colorOperation)
    color.alphaBlendOperation = WebGL.blendOperation(alphaOperation)
    color.sourceRGBBlendFactor = WebGL.blendFactor(sourceColor)
    color.destinationRGBBlendFactor = WebGL.blendFactor(targetColor)
    color.sourceAlphaBlendFactor = WebGL.blendFactor(sourceAlpha)
    color.destinationAlphaBlendFactor = WebGL.blendFactor(targetAlpha)
  }
}
