// Draws the game's frames with Metal: 4x MSAA in tile memory, reversed depth.
import Metal
import QuartzCore

let renderer = Renderer(samples: Options.samples)

final class Renderer {
  static let uniformBytes = 24 << 20
  private static let framesInFlight = 3

  let device = MTLCreateSystemDefaultDevice()!, queue: MTLCommandQueue, samples: Int
  let frames = FrameCounter()
  let buffers: BufferStore, textures: TextureStore, programs: ProgramStore, pipelines: PipelineStore
  let compositor: Compositor, profiler = GpuProfiler()
  let zeros: MTLBuffer, whiteTexture: MTLTexture  // stand in for missing vertex data and textures
  let uniforms: [MTLBuffer]
  private(set) var uniformIndex = 0
  private(set) var screen: ScreenTargets!
  var scale = 2.0  // pixels per point
  var video: VideoFile?

  // ms, for the last frame
  private(set) var encodingTime = 0.0, waitingTime = 0.0
  var gpuTime: Double { timeLock.withLock { lastGpuTime } }

  private let uploads: UploadQueue
  private let free = DispatchSemaphore(value: framesInFlight - 1)
  private let timeLock = NSLock()
  private var lastGpuTime = 0.0
  private var lastFrame: MTLCommandBuffer?

  init(samples: Int) {
    self.samples = samples
    queue = device.makeCommandQueue()!
    uploads = UploadQueue(queue)
    buffers = BufferStore(device, frames)
    textures = TextureStore(device, uploads)
    programs = ProgramStore(device)
    pipelines = PipelineStore(device, programs)
    compositor = Compositor(device)
    zeros = device.makeBuffer(length: 64, options: .storageModeShared)!
    memset(zeros.contents(), 0, 64)
    whiteTexture = Self.makeWhiteTexture(device)
    uniforms = (0..<Self.framesInFlight).map { [device] _ in
      device.makeBuffer(length: Self.uniformBytes, options: .storageModeShared)!
    }
  }

  func resize(_ width: Int, _ height: Int) {
    if let screen, screen.width == width, screen.height == height { return }
    screen = ScreenTargets(device, width: width, height: height, samples: samples)
  }

  // returns when the next frame may be written
  func draw(_ commands: UnsafePointer<Int32>, count: Int) {
    let start = CACurrentMediaTime()
    uploads.send()
    let encoder = FrameEncoder(self)
    encoder.encode(commands, count: count)
    let commandBuffer = encoder.commandBuffer, kept = encoder.kept
    if let video, video.wantedPicture != nil {
      video.add(screen.picture, commandBuffer, compositor.worldPipeline(.bgra8Unorm))
      kept.add(screen.picture)
    }
    compositor.draw(commandBuffer, kept, screen, scale: scale)
    let encoded = CACurrentMediaTime()
    encodingTime = (encoded - start) * 1000

    let frame = frames.current
    commandBuffer.addCompletedHandler { [self] done in
      withExtendedLifetime(kept) {}
      frames.finish(frame)
      timeLock.withLock { lastGpuTime = (done.gpuEndTime - done.gpuStartTime) * 1000 }
      if let error = done.error { print("GPU error \(error)") }
      free.signal()
    }
    commandBuffer.commit()
    lastFrame = commandBuffer
    frames.next()
    uniformIndex = (uniformIndex + 1) % Self.framesInFlight
    free.wait()
    waitingTime = (CACurrentMediaTime() - encoded) * 1000
  }

  func waitUntilDone() { lastFrame?.waitUntilCompleted() }

  // for tests
  func savePicture(to file: URL) {
    waitUntilDone()
    guard let picture = compositor.testPicture else { return }
    let width = picture.width, height = picture.height
    var pixels = [UInt8](repeating: 0, count: width * height * 4)
    picture.getBytes(
      &pixels, bytesPerRow: width * 4, from: MTLRegionMake2D(0, 0, width, height), mipmapLevel: 0)
    let context = CGContext(
      data: &pixels, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4, space: sRGB,
      bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!
    try? context.makeImage()!.pngData!.write(to: file)
  }

  private static func makeWhiteTexture(_ device: MTLDevice) -> MTLTexture {
    let descriptor = MTLTextureDescriptor.texture2DDescriptor(
      pixelFormat: .rgba8Unorm, width: 1, height: 1, mipmapped: false)
    descriptor.usage = .shaderRead
    let texture = device.makeTexture(descriptor: descriptor)!
    texture.replace(
      region: MTLRegionMake2D(0, 0, 1, 1), mipmapLevel: 0, withBytes: [UInt8](repeating: 255, count: 4), bytesPerRow: 4)
    return texture
  }
}
