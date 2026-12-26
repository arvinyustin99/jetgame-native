// sheet out.png a.png b.png ...: pictures side by side, two in a row, to look at them together
import AppKit
let a = Array(CommandLine.arguments.dropFirst()), W = 1000, I = a.dropFirst().compactMap { NSImage(contentsOfFile: $0)?.cgImage(forProposedRect: nil, context: nil, hints: nil) }, h = W * I[0].height / I[0].width, n = (I.count + 1) / 2, cols = I.count > 1 ? 2 : 1
let c = CGContext(data: nil, width: cols * W, height: n * h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!; c.setFillColor(CGColor(red: 0.2, green: 0.3, blue: 0.4, alpha: 1)); c.fill(CGRect(x: 0, y: 0, width: cols * W, height: n * h)); c.interpolationQuality = .high
for (k, i) in I.enumerated() { c.draw(i, in: CGRect(x: k % 2 * W, y: (n - 1 - k / 2) * h, width: W, height: h)) }
try! NSBitmapImageRep(cgImage: c.makeImage()!).representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: a[0]))
