// The landing replay as a video: each finished 3D picture, without the page over it, goes into an H.264 .mp4.
// The sound (one channel, for the whole video) comes along at the start and goes in as AAC, always a little ahead of the pictures.
// The game asks for it picture by picture; the file is made in the temporary folder and moved to its place at the end.
import AVFoundation
import CoreVideo
import Metal

final class VideoFile {
  enum State: Int { case working, saved, failed }
  var wantedPicture: Int?  // the next frame drawn is this picture of the video

  private static let mostWaiting = 3
  private let width: Int, height: Int, framesPerSecond: Int32, file: URL, unfinished: URL
  private let writer: AVAssetWriter, input: AVAssetWriterInput, adaptor: AVAssetWriterInputPixelBufferAdaptor
  private let sound: SoundTrack?
  private let textures: CVMetalTextureCache
  private let queue = DispatchQueue(label: "video"), lock = NSLock()
  private var waiting = 0, currentState = State.working

  init?(_ device: MTLDevice, width: Int, height: Int, framesPerSecond: Int, _ file: URL, sound: [Float] = [], soundRate: Int = 0) {
    self.width = width
    self.height = height
    self.framesPerSecond = Int32(framesPerSecond)
    self.file = file
    unfinished = FileManager.default.temporaryDirectory.appendingPathComponent("jetline-replay-\(getpid()).mp4")
    try? FileManager.default.removeItem(at: unfinished)

    var cache: CVMetalTextureCache?
    CVMetalTextureCacheCreate(nil, nil, device, nil, &cache)
    guard let cache, let writer = try? AVAssetWriter(outputURL: unfinished, fileType: .mp4) else { return nil }
    textures = cache
    self.writer = writer
    writer.shouldOptimizeForNetworkUse = true
    input = AVAssetWriterInput(mediaType: .video, outputSettings: Self.settings(width, height, framesPerSecond))
    input.expectsMediaDataInRealTime = false
    adaptor = AVAssetWriterInputPixelBufferAdaptor(
      assetWriterInput: input,
      sourcePixelBufferAttributes: [
        kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
        kCVPixelBufferWidthKey as String: width, kCVPixelBufferHeightKey as String: height,
        kCVPixelBufferMetalCompatibilityKey as String: true,
      ])
    guard writer.canAdd(input) else { return nil }
    writer.add(input)
    self.sound = sound.isEmpty ? nil : SoundTrack(writer, sound, soundRate)
    guard writer.startWriting() else { return nil }
    writer.startSession(atSourceTime: .zero)
  }

  private(set) var state: State {
    get { lock.withLock { currentState } }
    set { lock.withLock { currentState = newValue } }
  }
  var isBusy: Bool { lock.withLock { waiting > Self.mostWaiting } }

  // draws the finished picture into a picture of the video, with the same commands
  func add(_ picture: MTLTexture, _ commands: MTLCommandBuffer, _ pipeline: MTLRenderPipelineState) {
    guard let number = wantedPicture else { return }
    wantedPicture = nil
    if state != .working { return }
    guard let (pixels, target) = makePicture(), let texture = CVMetalTextureGetTexture(target) else {
      state = .failed
      return
    }
    let pass = MTLRenderPassDescriptor()
    pass.colorAttachments[0].texture = texture
    pass.colorAttachments[0].loadAction = .dontCare
    pass.colorAttachments[0].storeAction = .store
    let encoder = commands.makeRenderCommandEncoder(descriptor: pass)!
    encoder.drawWorld(picture, pipeline)
    encoder.endEncoding()
    lock.withLock { waiting += 1 }
    commands.addCompletedHandler { [self] _ in
      withExtendedLifetime(target) {}
      queue.async { [self] in
        write(pixels, number)
        lock.withLock { waiting -= 1 }
      }
    }
  }

  // moves the file to its place once every picture is written
  func finish() {
    renderer.waitUntilDone()
    queue.async { [self] in
      if state != .working { return }
      input.markAsFinished()
      while let sound, !sound.isDone, writer.status == .writing {
        sound.write()
        usleep(1000)
      }
      writer.finishWriting { [self] in
        do {
          if writer.status != .completed { throw writer.error ?? CocoaError(.fileWriteUnknown) }
          let files = FileManager.default
          try files.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
          try files.moveItem(at: unfinished, to: file)
          state = .saved
        } catch {
          print("video:", error)
          try? FileManager.default.removeItem(at: unfinished)
          state = .failed
        }
      }
    }
  }

  func abort() {
    state = .failed
    queue.async { [self] in
      if writer.status == .writing { writer.cancelWriting() }
      try? FileManager.default.removeItem(at: unfinished)
    }
  }

  private func makePicture() -> (CVPixelBuffer, CVMetalTexture)? {
    var pixels: CVPixelBuffer?, texture: CVMetalTexture?
    guard let pool = adaptor.pixelBufferPool, CVPixelBufferPoolCreatePixelBuffer(nil, pool, &pixels) == 0, let pixels
    else { return nil }
    CVMetalTextureCacheCreateTextureFromImage(nil, textures, pixels, nil, .bgra8Unorm, width, height, 0, &texture)
    return texture.map { (pixels, $0) }
  }

  private func write(_ pixels: CVPixelBuffer, _ number: Int) {
    sound?.write(until: Double(number) / Double(framesPerSecond) + 1)
    while !input.isReadyForMoreMediaData && writer.status == .writing {
      sound?.write()  // the writer may be waiting for the other track
      usleep(1000)
    }
    if state != .working { return }
    let time = CMTime(value: Int64(number), timescale: framesPerSecond)
    if writer.status != .writing || !adaptor.append(pixels, withPresentationTime: time) {
      print("video:", writer.error as Any)
      state = .failed
    }
  }

  private static func settings(_ width: Int, _ height: Int, _ framesPerSecond: Int) -> [String: Any] {
    [
      AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: width, AVVideoHeightKey: height,
      AVVideoCompressionPropertiesKey: [
        AVVideoAverageBitRateKey: 14_000_000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
        AVVideoMaxKeyFrameIntervalKey: framesPerSecond * 2, AVVideoExpectedSourceFrameRateKey: framesPerSecond,
      ],
      AVVideoColorPropertiesKey: [
        AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
        AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2,
        AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2,
      ],
    ]
  }
}
