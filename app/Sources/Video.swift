// The landing replay as a video: each finished 3D picture (without the page over it) goes into an H.264 .mp4.
// The game asks for it picture by picture (js/app.js __videoFile); the file is made in the temporary folder and moved to Movies at the end.
import AVFoundation
import Metal
import CoreVideo

final class VideoOut {
  let w: Int, h: Int, fps: Int32, tmp: URL, dest: URL, writer: AVAssetWriter, input: AVAssetWriterInput, ad: AVAssetWriterInputPixelBufferAdaptor, q = DispatchQueue(label: "video"), lock = NSLock()
  var cache: CVMetalTextureCache!, want = -1, pending = 0, state = 0 // 0 at work, 1 saved, 2 failed
  init?(_ dev: MTLDevice, _ w: Int, _ h: Int, _ fps: Int, _ dest: URL) {
    self.w = w; self.h = h; self.fps = Int32(fps); self.dest = dest; tmp = FileManager.default.temporaryDirectory.appendingPathComponent("jetline-replay-\(getpid()).mp4"); try? FileManager.default.removeItem(at: tmp)
    guard let wr = try? AVAssetWriter(outputURL: tmp, fileType: .mp4) else { return nil }; writer = wr; wr.shouldOptimizeForNetworkUse = true
    input = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: w, AVVideoHeightKey: h, AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 14_000_000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoMaxKeyFrameIntervalKey: fps * 2, AVVideoExpectedSourceFrameRateKey: fps],
      AVVideoColorPropertiesKey: [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2, AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2, AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2]])
    input.expectsMediaDataInRealTime = false
    ad = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: w, kCVPixelBufferHeightKey as String: h, kCVPixelBufferMetalCompatibilityKey as String: true])
    CVMetalTextureCacheCreate(nil, nil, dev, nil, &cache); guard cache != nil, wr.canAdd(input) else { return nil }; wr.add(input); guard wr.startWriting() else { return nil }; wr.startSession(atSourceTime: .zero)
  }
  var full: Bool { lock.lock(); defer { lock.unlock() }; return pending > 3 }
  var now: Int { lock.lock(); defer { lock.unlock() }; return state }
  func set(_ s: Int) { lock.lock(); state = s; lock.unlock() }
  // draws the finished picture into a picture of the video, in the same command buffer
  func grab(_ cb: MTLCommandBuffer, _ pipe: MTLRenderPipelineState, _ color: MTLTexture) {
    let i = want; want = -1; guard i >= 0, now == 0 else { return }
    var pb: CVPixelBuffer?, ct: CVMetalTexture?; guard let pool = ad.pixelBufferPool, CVPixelBufferPoolCreatePixelBuffer(nil, pool, &pb) == 0, let p = pb, CVMetalTextureCacheCreateTextureFromImage(nil, cache, p, nil, .bgra8Unorm, w, h, 0, &ct) == 0, let c = ct, let t = CVMetalTextureGetTexture(c) else { set(2); return }
    let rp = MTLRenderPassDescriptor(), a = rp.colorAttachments[0]!; a.texture = t; a.loadAction = .dontCare; a.storeAction = .store
    let e = cb.makeRenderCommandEncoder(descriptor: rp)!; e.setRenderPipelineState(pipe); e.setFragmentTexture(color, index: 0); e.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 3); e.endEncoding()
    lock.lock(); pending += 1; lock.unlock()
    cb.addCompletedHandler { [self] _ in _ = c; q.async { [self] in
      while !input.isReadyForMoreMediaData && writer.status == .writing { usleep(1000) }
      if now == 0 && (writer.status != .writing || !ad.append(p, withPresentationTime: CMTime(value: Int64(i), timescale: fps))) { print("video:", writer.error as Any); set(2) }
      lock.lock(); pending -= 1; lock.unlock() } }
  }
  func finish() { R.last?.waitUntilCompleted(); q.async { [self] in
    if now != 0 { return }; input.markAsFinished(); writer.finishWriting { [self] in
      do { if writer.status != .completed { throw writer.error ?? CocoaError(.fileWriteUnknown) }; try FileManager.default.createDirectory(at: dest.deletingLastPathComponent(), withIntermediateDirectories: true); try FileManager.default.moveItem(at: tmp, to: dest); set(1) } catch { print("video:", error); try? FileManager.default.removeItem(at: tmp); set(2) } } } }
  func abort() { set(2); q.async { [self] in if writer.status == .writing { writer.cancelWriting() }; try? FileManager.default.removeItem(at: tmp) } }
}
