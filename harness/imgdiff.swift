import CoreGraphics
import ImageIO
import Foundation
func px(_ p: String) -> ([UInt8], Int, Int) { let i = CGImageSourceCreateImageAtIndex(CGImageSourceCreateWithURL(URL(fileURLWithPath: p) as CFURL, nil)!, 0, nil)!; var b = [UInt8](repeating: 0, count: i.width * i.height * 4); CGContext(data: &b, width: i.width, height: i.height, bitsPerComponent: 8, bytesPerRow: i.width * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!.draw(i, in: CGRect(x: 0, y: 0, width: i.width, height: i.height)); return (b, i.width, i.height) }
let a = CommandLine.arguments; let (x, w, h) = px(a[1]); let (y, _, _) = px(a[2]); var sum = 0, n8 = 0, n40 = 0; var o = [UInt8](repeating: 255, count: x.count)
for i in stride(from: 0, to: x.count, by: 4) { let d = max(abs(Int(x[i]) - Int(y[i])), abs(Int(x[i+1]) - Int(y[i+1])), abs(Int(x[i+2]) - Int(y[i+2]))); sum += d; if d > 8 { n8 += 1 }; if d > 40 { n40 += 1 }; let v = UInt8(min(255, d * 4)); o[i] = v; o[i+1] = v; o[i+2] = v }
let n = w * h; print(String(format: "%@ mean %.2f/255, >8: %.2f%%, >40: %.2f%%", a[2], Double(sum) / Double(n), 100 * Double(n8) / Double(n), 100 * Double(n40) / Double(n)))
let c = CGContext(data: &o, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!.makeImage()!; let D = CGImageDestinationCreateWithURL(URL(fileURLWithPath: a[3]) as CFURL, "public.png" as CFString, 1, nil)!; CGImageDestinationAddImage(D, c, nil); CGImageDestinationFinalize(D)
