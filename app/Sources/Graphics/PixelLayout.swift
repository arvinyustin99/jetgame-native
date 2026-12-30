// How the pixels of a WebGL upload lie in memory, and turning them into the texture's format.
import Metal

struct PixelLayout {
  let format: Int, type: Int, rowLength: Int, skipPixels: Int, skipRows: Int, alignment: Int

  var channels: Int { WebGL.channels(format) }
  var pixelBytes: Int { channels * WebGL.bytes(ofType: type) }

  func offset(row: Int, slice: Int, _ size: MTLSize) -> Int {
    let width = rowLength > 0 ? rowLength : size.width
    let rowBytes = (width * pixelBytes + alignment - 1) / alignment * alignment
    return (slice * size.height + row + skipRows) * rowBytes + skipPixels * pixelBytes
  }

  func convert(
    _ input: UnsafeRawPointer, to output: UnsafeMutableRawPointer, count: Int, _ texture: GameTexture
  ) {
    let channels = channels, targetBytes = WebGL.pixelFormat(texture.format).bytes
    if pixelBytes == targetBytes {
      memcpy(output, input, count * targetBytes)
    } else if type == WebGL.unsignedByte {
      let from = input.assumingMemoryBound(to: UInt8.self), to = output.assumingMemoryBound(to: UInt8.self)
      for i in 0..<count {
        for channel in 0..<targetBytes {
          to[i * targetBytes + channel] = channel < channels ? from[i * channels + channel] : 255
        }
      }
    } else if type == WebGL.float && targetBytes == channels * 2 && channels != 3 {
      let from = input.assumingMemoryBound(to: Float.self), to = output.assumingMemoryBound(to: UInt16.self)
      for i in 0..<count * channels { to[i] = Float16(from[i]).bitPattern }
    } else {
      let hex = { (number: Int) in String(number, radix: 16) }
      fatalError("upload \(hex(format)) \(hex(type)) -> \(hex(texture.format))")
    }
  }
}

func premultiplyAlpha(_ pixels: UnsafeMutableRawPointer, count: Int) {
  let bytes = pixels.assumingMemoryBound(to: UInt8.self)
  for i in 0..<count {
    let pixel = bytes + i * 4, alpha = Int(pixel[3])
    for channel in 0..<3 { pixel[channel] = UInt8((Int(pixel[channel]) * alpha + 127) / 255) }
  }
}

@inline(__always)
func dividePixelByAlpha(_ input: UnsafePointer<UInt8>, _ output: UnsafeMutablePointer<UInt8>) {
  let alpha = Int(input[3])
  output[3] = input[3]
  if alpha == 255 || alpha == 0 {
    for channel in 0..<3 { output[channel] = input[channel] }
  } else {
    for channel in 0..<3 { output[channel] = UInt8(min(255, (Int(input[channel]) * 255 + alpha / 2) / alpha)) }
  }
}
