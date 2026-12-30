// Turns the command list of js/webgl/commands.js into Metal, one render pass per framebuffer, for one frame.
import Metal

enum Command: Int32 {
  case beginPass = 1, draw, vertexArray, blend, depthStencil, viewport
}

struct CommandReader {
  private var next: UnsafePointer<Int32>
  private let end: UnsafePointer<Int32>

  init(_ start: UnsafePointer<Int32>, count: Int) {
    next = start
    end = start + count
  }

  var isAtEnd: Bool { next >= end }

  @inline(__always) mutating func word() -> Int32 {
    defer { next += 1 }
    return next.pointee
  }
  @inline(__always) mutating func int() -> Int { Int(word()) }
  @inline(__always) mutating func float() -> Float { Float(bitPattern: UInt32(bitPattern: word())) }
  @inline(__always) mutating func words(_ count: Int) -> UnsafePointer<Int32> {
    defer { next += count }
    return next
  }
}

// objects a frame uses, held until the graphics chip is done with them
final class KeptObjects {
  private var objects: [AnyObject] = []
  func add(_ object: AnyObject) { objects.append(object) }
}

final class FrameEncoder {
  static let uniformIndex = 30, textureSlots = 32
  private(set) var commandBuffer: MTLCommandBuffer
  let kept = KeptObjects()

  private let renderer: Renderer, screen: ScreenTargets, uniforms: MTLBuffer, frame: UInt64
  private var encoder: MTLRenderCommandEncoder?, pass = PassFormat(), passKey = 0, passName = ""
  private var hasDrawnScreen = false
  private var bound = BoundState()

  // what the encoder already has, so nothing is set twice
  private struct BoundState {
    var pipeline: MTLRenderPipelineState?, depthStencil = -1, cull = Int32(-1), depthSlope = Int32(0),
      depthUnits = Int32(0), uniformOffset = Int32(-1), vertexArray = -1, program = -1
    var textures = [Int32](repeating: -1, count: FrameEncoder.textureSlots)
    var samplers = [Int32](repeating: -1, count: FrameEncoder.textureSlots)
  }

  init(_ renderer: Renderer) {
    self.renderer = renderer
    screen = renderer.screen
    uniforms = renderer.uniforms[renderer.uniformIndex]
    frame = renderer.frames.current
    commandBuffer = renderer.queue.makeCommandBufferWithUnretainedReferences()!
  }

  func encode(_ commands: UnsafePointer<Int32>, count: Int) {
    var reader = CommandReader(commands, count: count)
    while !reader.isAtEnd {
      let code = reader.word()
      switch Command(rawValue: code) {
      case .beginPass: beginPass(&reader)
      case .draw: draw(&reader)
      case .vertexArray: setVertexArray(&reader)
      case .blend: setBlend(&reader)
      case .depthStencil: setDepthStencil(&reader)
      case .viewport: setViewport(&reader)
      case nil: fatalError("command \(code)")
      }
    }
    endPass()
  }

  private func endPass() {
    encoder?.endEncoding()
    encoder = nil
    guard renderer.profiler.isOn else { return }
    renderer.profiler.watch(commandBuffer, passName)
    commandBuffer.commit()
    commandBuffer = renderer.queue.makeCommandBufferWithUnretainedReferences()!
  }

  // MARK: passes

  private struct PassStart {
    var colors: [(texture: GameTexture, level: Int)] = []
    let depth: Int, clear: WebGL.ClearMask, clearColor: MTLClearColor, clearDepth: Double, clearStencil: UInt32
    var isScreen: Bool { depth == -1 }

    init(_ reader: inout CommandReader, _ textures: TextureStore) {
      for _ in 0..<reader.int() {
        let id = reader.int(), level = reader.int()
        if let texture = textures[id] { colors.append((texture, level)) }
      }
      depth = reader.int()
      clear = WebGL.ClearMask(rawValue: reader.int())
      clearColor = MTLClearColor(
        red: Double(reader.float()), green: Double(reader.float()), blue: Double(reader.float()),
        alpha: Double(reader.float()))
      clearDepth = Double(reader.float())
      clearStencil = UInt32(reader.word())
    }
  }

  private func beginPass(_ reader: inout CommandReader) {
    if encoder != nil { endPass() }
    let start = PassStart(&reader, renderer.textures), descriptor = MTLRenderPassDescriptor()
    pass = PassFormat()
    if start.isScreen { describeScreen(start, descriptor) } else { describeTextures(start, descriptor) }
    if renderer.profiler.isOn {
      let sizes = start.colors.map { "\($0.texture.metal.width)x\($0.texture.metal.height)" }
      passName = start.isScreen ? "main" : sizes.joined(separator: "+")
    }
    passKey = pass.key
    bound = BoundState()
    encoder = commandBuffer.makeRenderCommandEncoder(descriptor: descriptor)
    encoder!.setVertexBuffer(uniforms, offset: 0, index: Self.uniformIndex)
    encoder!.setFragmentBuffer(uniforms, offset: 0, index: Self.uniformIndex)
  }

  private func describeScreen(_ start: PassStart, _ descriptor: MTLRenderPassDescriptor) {
    if hasDrawnScreen && !start.clear.contains(.color) { print("second screen pass without a clear") }
    hasDrawnScreen = true
    let color = descriptor.colorAttachments[0]!
    if let multisampled = screen.multisampled {
      color.texture = multisampled
      color.resolveTexture = screen.picture
      color.storeAction = .multisampleResolve
      kept.add(multisampled)
    } else {
      color.texture = screen.picture
      color.storeAction = .store
    }
    color.loadAction = .clear
    color.clearColor = start.clearColor

    let depth = descriptor.depthAttachment!, stencil = descriptor.stencilAttachment!
    depth.texture = screen.depth
    depth.loadAction = .clear
    depth.clearDepth = start.clearDepth
    depth.storeAction = .dontCare
    stencil.texture = screen.depth
    stencil.loadAction = .clear
    stencil.clearStencil = start.clearStencil
    stencil.storeAction = .dontCare
    kept.add(screen.depth)
    pass = PassFormat(
      colors: [ScreenTargets.colorFormat], depth: ScreenTargets.depthFormat, hasStencil: true, samples: screen.samples)
  }

  private func describeTextures(_ start: PassStart, _ descriptor: MTLRenderPassDescriptor) {
    for (i, (texture, level)) in start.colors.enumerated() {
      let color = descriptor.colorAttachments[i]!
      color.texture = texture.metal
      color.level = level
      color.loadAction = start.clear.contains(.color) ? .clear : .load
      color.clearColor = start.clearColor
      color.storeAction = .store
      pass.colors.append(texture.metal.pixelFormat)
      kept.add(texture.metal)
    }
    guard start.depth > 0, let depth = renderer.textures[start.depth]?.metal else { return }
    descriptor.depthAttachment.texture = depth
    descriptor.depthAttachment.loadAction = start.clear.contains(.depth) ? .clear : .load
    descriptor.depthAttachment.clearDepth = start.clearDepth
    pass.depth = depth.pixelFormat
    kept.add(depth)
    if depth.pixelFormat == .depth32Float_stencil8 {
      pass.hasStencil = true
      descriptor.stencilAttachment.texture = depth
      descriptor.stencilAttachment.loadAction = start.clear.contains(.stencil) ? .clear : .load
      descriptor.stencilAttachment.clearStencil = start.clearStencil
    }
  }

  // MARK: settings

  private func setVertexArray(_ reader: inout CommandReader) {
    let id = reader.int(), count = reader.int()
    let attributes = (0..<count).map { _ in
      VertexAttribute(
        location: reader.int(), buffer: reader.int(), size: reader.int(), type: reader.int(), flags: reader.int(),
        stride: reader.int(), offset: reader.int(), divisor: reader.int())
    }
    renderer.pipelines.setVertexArray(id, attributes)
    bound.vertexArray = -1
  }

  private func setBlend(_ reader: inout CommandReader) {
    renderer.pipelines.blends[reader.int()] = Blend(
      isOn: reader.int() == 1, colorOperation: reader.int(), alphaOperation: reader.int(), sourceColor: reader.int(),
      targetColor: reader.int(), sourceAlpha: reader.int(), targetAlpha: reader.int(), writeMask: reader.int())
  }

  private func setDepthStencil(_ reader: inout CommandReader) {
    let id = reader.int(), descriptor = MTLDepthStencilDescriptor()
    let testsDepth = reader.int() == 1, depthFunction = reader.int()
    descriptor.depthCompareFunction = testsDepth ? WebGL.comparison(depthFunction) : .always
    descriptor.isDepthWriteEnabled = reader.int() == 1
    let testsStencil = reader.int() == 1, function = reader.int(), reference = reader.int()
    let readMask = UInt32(reader.word()), writeMask = UInt32(reader.word())
    let fail = reader.int(), depthFail = reader.int(), bothPass = reader.int()
    if testsStencil {
      let stencil = MTLStencilDescriptor()
      stencil.stencilCompareFunction = WebGL.comparison(function)
      stencil.readMask = readMask
      stencil.writeMask = writeMask
      stencil.stencilFailureOperation = WebGL.stencilOperation(fail)
      stencil.depthFailureOperation = WebGL.stencilOperation(depthFail)
      stencil.depthStencilPassOperation = WebGL.stencilOperation(bothPass)
      descriptor.frontFaceStencil = stencil
      descriptor.backFaceStencil = stencil
    }
    renderer.pipelines.setDepthStencil(id, descriptor, reference: reference)
  }

  private func setViewport(_ reader: inout CommandReader) {
    encoder?.setViewport(
      MTLViewport(
        originX: Double(reader.word()), originY: Double(reader.word()), width: Double(reader.word()),
        height: Double(reader.word()), znear: 0, zfar: 1))
  }

  // MARK: drawing

  private func draw(_ reader: inout CommandReader) {
    let program = reader.int(), vertexArray = reader.int(), blend = reader.int(), depthStencil = reader.int()
    let cull = reader.word(), depthSlope = reader.word(), depthUnits = reader.word(), uniformOffset = reader.word()
    let mode = reader.int(), count = reader.int(), indexType = reader.int(), indexBuffer = reader.int()
    let first = reader.int(), instances = reader.int(), textureCount = reader.int()
    let textures = reader.words(textureCount * 2)

    guard let encoder, let array = renderer.pipelines.vertexArrays[vertexArray] else { return }
    let key = PipelineKey(program: program, layout: array.layout, blend: blend, pass: passKey)
    guard let pipeline = renderer.pipelines.pipeline(key, pass) else { return }

    if pipeline !== bound.pipeline {
      encoder.setRenderPipelineState(pipeline)
      bound.pipeline = pipeline
    }
    if depthStencil != bound.depthStencil, let setting = renderer.pipelines.depthStencils[depthStencil] {
      encoder.setDepthStencilState(setting.state)
      encoder.setStencilReferenceValue(setting.reference)
      bound.depthStencil = depthStencil
    }
    if cull != bound.cull {
      encoder.setCullMode(cull & 3 == 0 ? .none : cull & 3 == 1 ? .front : .back)
      encoder.setFrontFacing(cull & 4 != 0 ? .counterClockwise : .clockwise)
      bound.cull = cull
    }
    if depthSlope != bound.depthSlope || depthUnits != bound.depthUnits {
      let float = { (word: Int32) in Float(bitPattern: UInt32(bitPattern: word)) }
      encoder.setDepthBias(float(depthUnits), slopeScale: float(depthSlope), clamp: 0)
      bound.depthSlope = depthSlope
      bound.depthUnits = depthUnits
    }
    if uniformOffset != bound.uniformOffset {
      encoder.setVertexBufferOffset(Int(uniformOffset), index: Self.uniformIndex)
      encoder.setFragmentBufferOffset(Int(uniformOffset), index: Self.uniformIndex)
      bound.uniformOffset = uniformOffset
    }
    if vertexArray != bound.vertexArray || program != bound.program {
      bindVertexBuffers(encoder, renderer.programs[program]!, array)
      bound.vertexArray = vertexArray
      bound.program = program
    }
    bindTextures(encoder, textures, count: textureCount)

    let primitive = WebGL.primitive(mode)
    if indexType == 0 {
      encoder.drawPrimitives(type: primitive, vertexStart: first, vertexCount: count, instanceCount: instances)
    } else if let indices = use(renderer.buffers[indexBuffer]) {
      encoder.drawIndexedPrimitives(
        type: primitive, indexCount: count, indexType: indexType == WebGL.unsignedInt ? .uint32 : .uint16,
        indexBuffer: indices, indexBufferOffset: first, instanceCount: instances)
    }
  }

  private func bindVertexBuffers(_ encoder: MTLRenderCommandEncoder, _ program: Program, _ array: VertexArray) {
    for location in program.attributes {
      if let attribute = array.attributes.first(where: { $0.location == location }),
        let memory = use(renderer.buffers[attribute.buffer])
      {
        encoder.setVertexBuffer(memory, offset: attribute.offset, index: location)
      } else {
        encoder.setVertexBuffer(renderer.zeros, offset: 0, index: location)
      }
    }
  }

  // pairs: texture, sampler
  private func bindTextures(_ encoder: MTLRenderCommandEncoder, _ pairs: UnsafePointer<Int32>, count: Int) {
    for slot in 0..<count {
      let texture = pairs[slot * 2], sampler = pairs[slot * 2 + 1]
      if texture != bound.textures[slot] {
        let metal = use(renderer.textures[Int(texture)]) ?? renderer.whiteTexture
        encoder.setFragmentTexture(metal, index: slot)
        encoder.setVertexTexture(metal, index: slot)
        bound.textures[slot] = texture
      }
      if sampler != bound.samplers[slot] {
        let state = renderer.pipelines.sampler(sampler)
        encoder.setFragmentSamplerState(state, index: slot)
        encoder.setVertexSamplerState(state, index: slot)
        bound.samplers[slot] = sampler
      }
    }
  }

  private func use(_ buffer: GameBuffer?) -> MTLBuffer? {
    guard let buffer, let memory = buffer.memory else { return nil }
    if buffer.lastFrame != frame {
      buffer.lastFrame = frame
      kept.add(memory)
    }
    return memory
  }

  private func use(_ texture: GameTexture?) -> MTLTexture? {
    guard let texture else { return nil }
    if texture.lastFrame != frame {
      texture.lastFrame = frame
      kept.add(texture.metal)
    }
    return texture.metal
  }
}
