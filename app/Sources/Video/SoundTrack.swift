// The sound of a video: one channel of samples, written as AAC beside the pictures.
import AVFoundation

final class SoundTrack {
  private static let block = 4096
  private let input: AVAssetWriterInput, format: CMAudioFormatDescription, samples: [Float], rate: Int
  private var position = 0
  private(set) var isDone = false

  init?(_ writer: AVAssetWriter, _ samples: [Float], _ rate: Int) {
    var layout = AudioStreamBasicDescription(
      mSampleRate: Double(rate), mFormatID: kAudioFormatLinearPCM,
      mFormatFlags: kAudioFormatFlagIsFloat | kAudioFormatFlagIsPacked, mBytesPerPacket: 4, mFramesPerPacket: 1,
      mBytesPerFrame: 4, mChannelsPerFrame: 1, mBitsPerChannel: 32, mReserved: 0)
    var format: CMAudioFormatDescription?
    CMAudioFormatDescriptionCreate(
      allocator: nil, asbd: &layout, layoutSize: 0, layout: nil, magicCookieSize: 0, magicCookie: nil, extensions: nil,
      formatDescriptionOut: &format)
    input = AVAssetWriterInput(
      mediaType: .audio,
      outputSettings: [
        AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: rate, AVNumberOfChannelsKey: 1, AVEncoderBitRateKey: 128_000,
      ])
    input.expectsMediaDataInRealTime = false
    guard let format, writer.canAdd(input) else { return nil }
    self.format = format
    self.samples = samples
    self.rate = rate
    writer.add(input)
  }

  // as much as the writer takes now, up to a time of the video
  func write(until seconds: Double = .infinity) {
    while !isDone && input.isReadyForMoreMediaData && Double(position) / Double(rate) < seconds {
      let count = min(Self.block, samples.count - position)
      guard count > 0, let buffer = makeBuffer(count), input.append(buffer) else {
        input.markAsFinished()
        isDone = true
        return
      }
      position += count
    }
  }

  private func makeBuffer(_ count: Int) -> CMSampleBuffer? {
    var memory: CMBlockBuffer?, buffer: CMSampleBuffer?
    let size = count * 4
    CMBlockBufferCreateWithMemoryBlock(
      allocator: nil, memoryBlock: nil, blockLength: size, blockAllocator: nil, customBlockSource: nil, offsetToData: 0,
      dataLength: size, flags: kCMBlockBufferAssureMemoryNowFlag, blockBufferOut: &memory)
    guard let memory else { return nil }
    samples.withUnsafeBytes {
      _ = CMBlockBufferReplaceDataBytes(
        with: $0.baseAddress! + position * 4, blockBuffer: memory, offsetIntoDestination: 0, dataLength: size)
    }
    CMAudioSampleBufferCreateReadyWithPacketDescriptions(
      allocator: nil, dataBuffer: memory, formatDescription: format, sampleCount: count,
      presentationTimeStamp: CMTime(value: Int64(position), timescale: Int32(rate)), packetDescriptions: nil,
      sampleBufferOut: &buffer)
    return buffer
  }
}
