// The finished 3D picture and the 2D layers over it, to the window, or to a picture of its own when testing.
import Metal
import QuartzCore

final class Compositor {
  struct Layer {
    let canvas: Int, x: Double, y: Double, width: Double, height: Double  // points
  }
  var layers: [Layer] = [], showsWorld = true
  var windowLayer: CAMetalLayer?
  private(set) var testPicture: MTLTexture?

  private struct Pipelines {
    let world: MTLRenderPipelineState, layer: MTLRenderPipelineState
  }
  private let device: MTLDevice, library: MTLLibrary
  private var pipelines: [MTLPixelFormat: Pipelines] = [:]

  init(_ device: MTLDevice) {
    self.device = device
    library = try! device.makeLibrary(source: Self.shaders, options: nil)
  }

  func worldPipeline(_ format: MTLPixelFormat) -> MTLRenderPipelineState { pipelines(format).world }

  func draw(_ commands: MTLCommandBuffer, _ kept: KeptObjects, _ screen: ScreenTargets, scale: Double) {
    let drawable = windowLayer?.nextDrawable()
    guard let target = windowLayer == nil ? testPicture(screen) : drawable?.texture else { return }
    let pass = MTLRenderPassDescriptor(), color = pass.colorAttachments[0]!, pipelines = pipelines(target.pixelFormat)
    color.texture = target
    color.loadAction = showsWorld ? .dontCare : .clear
    color.clearColor = MTLClearColor(red: 0.04, green: 0.09, blue: 0.13, alpha: 1)
    color.storeAction = .store
    let encoder = commands.makeRenderCommandEncoder(descriptor: pass)!
    if showsWorld {
      encoder.drawWorld(screen.picture, pipelines.world)
      kept.add(screen.picture)
    }
    encoder.setRenderPipelineState(pipelines.layer)
    for layer in layers {
      guard let canvas = Canvases.get(layer.canvas), let picture = canvas.finishedPicture else { continue }
      let width = Double(screen.width) / scale, height = Double(screen.height) / scale
      var place = SIMD4<Float>(
        Float(layer.x / width), Float(layer.y / height), Float(layer.width / width), Float(layer.height / height))
      encoder.setVertexBytes(&place, length: 16, index: 0)
      encoder.setFragmentTexture(picture, index: 0)
      encoder.drawPrimitives(type: .triangleStrip, vertexStart: 0, vertexCount: 4)
      kept.add(canvas)
      kept.add(picture)
    }
    encoder.endEncoding()
    if let drawable { commands.present(drawable) }
  }

  private func testPicture(_ screen: ScreenTargets) -> MTLTexture {
    if let known = testPicture, known.width == screen.width, known.height == screen.height { return known }
    let descriptor = MTLTextureDescriptor.texture2DDescriptor(
      pixelFormat: .bgra8Unorm, width: screen.width, height: screen.height, mipmapped: false)
    descriptor.usage = [.renderTarget, .shaderRead]
    descriptor.storageMode = .shared
    testPicture = device.makeTexture(descriptor: descriptor)!
    return testPicture!
  }

  private func pipelines(_ format: MTLPixelFormat) -> Pipelines {
    if let known = pipelines[format] { return known }
    let descriptor = { [library] (vertex: String, fragment: String) in
      let descriptor = MTLRenderPipelineDescriptor()
      descriptor.vertexFunction = library.makeFunction(name: vertex)
      descriptor.fragmentFunction = library.makeFunction(name: fragment)
      descriptor.colorAttachments[0].pixelFormat = format
      return descriptor
    }
    let world = descriptor("worldVertex", "worldFragment"), layer = descriptor("layerVertex", "layerFragment")
    let blend = layer.colorAttachments[0]!
    blend.isBlendingEnabled = true
    blend.sourceRGBBlendFactor = .one
    blend.destinationRGBBlendFactor = .oneMinusSourceAlpha
    blend.sourceAlphaBlendFactor = .one
    blend.destinationAlphaBlendFactor = .oneMinusSourceAlpha
    let made = Pipelines(
      world: try! device.makeRenderPipelineState(descriptor: world),
      layer: try! device.makeRenderPipelineState(descriptor: layer))
    pipelines[format] = made
    return made
  }

  // the world's rows are stored bottom-up, as in WebGL
  private static let shaders = """
    #include <metal_stdlib>
    using namespace metal;
    struct Corner { float4 position [[position]]; float2 uv; };
    constexpr sampler smooth(filter::linear);

    vertex Corner worldVertex(uint i [[vertex_id]]) {
      float2 uv = float2((i << 1) & 2, i & 2);
      return { float4(uv * 2 - 1, 0, 1), uv };
    }
    fragment float4 worldFragment(Corner in [[stage_in]], texture2d<float> picture [[texture(0)]]) {
      return float4(picture.sample(smooth, in.uv).rgb, 1);
    }

    vertex Corner layerVertex(uint i [[vertex_id]], constant float4& place [[buffer(0)]]) {
      float2 uv = float2(i & 1, i >> 1), at = place.xy + uv * place.zw;
      return { float4(at.x * 2 - 1, 1 - at.y * 2, 0, 1), uv };
    }
    fragment float4 layerFragment(Corner in [[stage_in]], texture2d<float> picture [[texture(0)]]) {
      return picture.sample(smooth, in.uv);
    }
    """
}

extension MTLRenderCommandEncoder {
  // one triangle over the whole target
  func drawWorld(_ picture: MTLTexture, _ pipeline: MTLRenderPipelineState) {
    setRenderPipelineState(pipeline)
    setFragmentTexture(picture, index: 0)
    drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 3)
  }
}
