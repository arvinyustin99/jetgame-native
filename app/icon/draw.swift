// Draws the app icon: the game's chase view, a white jet with an orange tail climbing off a lit runway into the dawn.
// swiftc -o draw draw.swift && ./draw <out.iconset>   (icon/make.sh does it and makes JETLINE.icns)
// 16 and 32 points have their own drawing: a bigger jet and fewer, thicker lights.
import AppKit
import SwiftUI

let srgb = CGColorSpace(name: CGColorSpace.sRGB)!
func rgb(_ h: Int, _ a: CGFloat = 1) -> CGColor { CGColor(colorSpace: srgb, components: [CGFloat(h >> 16 & 255) / 255, CGFloat(h >> 8 & 255) / 255, CGFloat(h & 255) / 255, a])! }
func grad(_ s: [(CGFloat, CGColor)]) -> CGGradient { CGGradient(colorsSpace: srgb, colors: s.map { $0.1 } as CFArray, locations: s.map { $0.0 })! }
func pt(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: x, y: y) }
func poly(_ p: [CGPoint]) -> CGPath { let q = CGMutablePath(); q.addLines(between: p); q.closeSubpath(); return q }
let ALL: CGGradientDrawingOptions = [.drawsBeforeStartLocation, .drawsAfterEndLocation]

func icon(_ c: CGContext, small: Bool) { // 1024 x 1024, y up; the tile is Apple's 824 square with its rounded corners
  func clip(_ p: CGPath, _ f: () -> Void) { c.saveGState(); c.addPath(p); c.clip(); f(); c.restoreGState() }
  let u = c.ctm.a // shadows ignore the scale, so they are scaled here
  func shadow(_ x: CGFloat, _ y: CGFloat, _ blur: CGFloat, _ k: CGColor) { c.setShadow(offset: CGSize(width: x * u, height: y * u), blur: blur * u, color: k) }
  func fill(_ p: CGPath, _ k: CGColor) { c.addPath(p); c.setFillColor(k); c.fillPath() }
  func lin(_ g: CGGradient, _ a: CGPoint, _ b: CGPoint) { c.drawLinearGradient(g, start: a, end: b, options: ALL) }
  func glow(_ p: CGPoint, _ r: CGFloat, _ s: [(CGFloat, CGColor)]) { c.drawRadialGradient(grad(s), startCenter: p, startRadius: 0, endCenter: p, endRadius: r, options: []) }
  let R = CGRect(x: 100, y: 100, width: 824, height: 824), tile = SwiftUI.Path(roundedRect: R, cornerRadius: 186, style: .continuous).cgPath
  if !small { c.saveGState(); shadow(0, -10, 22, rgb(0, 0.32)); fill(tile, rgb(0x0b1a3a)); c.restoreGState() }
  let H: CGFloat = 470 // the horizon
  clip(tile) {
    // dawn sky
    c.saveGState(); c.clip(to: CGRect(x: 100, y: H, width: 824, height: 460))
    lin(grad([(0, rgb(0xffb45a)), (0.16, rgb(0xf5806a)), (0.4, rgb(0x7a5bb0)), (0.68, rgb(0x2a4a9c)), (1, rgb(0x0f2560))]), pt(512, H), pt(512, 924))
    glow(pt(512, H), 430, [(0, rgb(0xfff0b8, 0.95)), (0.25, rgb(0xffc87a, 0.6)), (0.55, rgb(0xffa870, 0.2)), (0.8, rgb(0xff9a70, 0.05)), (1, rgb(0xff9a70, 0))]); c.restoreGState()
    // ground
    c.saveGState(); c.clip(to: CGRect(x: 100, y: 100, width: 824, height: H - 100))
    lin(grad([(0, rgb(0x31457a)), (0.25, rgb(0x1a2a58)), (1, rgb(0x0a1230))]), pt(512, H), pt(512, 100))
    // runway to the vanishing point
    let W: CGFloat = small ? 400 : 340
    fill(poly([pt(512 - W, 100), pt(512 + W, 100), pt(516, H), pt(508, H)]), rgb(0x0b1024))
    glow(pt(512, H), 260, [(0, rgb(0xffb27a, 0.42)), (0.4, rgb(0xe08a80, 0.14)), (1, rgb(0xb070a0, 0))])
    c.restoreGState()
    // lights: s = 1 at the lower edge, 0 at the horizon
    func y(_ s: CGFloat) -> CGFloat { H - (H - 100) * s }
    let rows: [CGFloat] = small ? [0.93, 0.5] : [0.83, 0.62, 0.45, 0.325, 0.23, 0.16, 0.11]
    for s in rows { for d in [-1.0, 1.0] as [CGFloat] { let p = pt(512 + d * W * s, y(s)), r = (small ? 34 : 17) * s + 2
      if !small { glow(p, r * 4.4, [(0, rgb(0xffd98a, 0.75)), (0.3, rgb(0xffd08a, 0.34)), (0.6, rgb(0xffc88a, 0.1)), (1, rgb(0xffc88a, 0))]) }
      c.setFillColor(rgb(0xfff3cf)); c.fillEllipse(in: CGRect(x: p.x - r, y: p.y - r * 0.8, width: r * 2, height: r * 1.6)) } }
    for (a, b) in small ? [(1.0, 0.62)] : [(1.0, 0.8), (0.66, 0.53), (0.44, 0.355)] as [(CGFloat, CGFloat)] { let w: CGFloat = small ? 46 : 21
      fill(poly([pt(512 - w * a, y(a)), pt(512 + w * a, y(a)), pt(512 + w * b, y(b)), pt(512 - w * b, y(b))]), rgb(0xffffff, 0.92)) }
  }
  // the jet, from behind and above: x across, y along the fuselage (nose up); drawn half by half, light on the left
  let k: CGFloat = small ? 1.16 : 1.0, cy: CGFloat = small ? 545 : 560; c.saveGState(); c.translateBy(x: 512, y: cy); c.scaleBy(x: k, y: k)
  func body(_ d: CGFloat) -> CGPath { let q = CGMutablePath(); q.move(to: pt(0, 262)); q.addCurve(to: pt(d * 41, 150), control1: pt(d * 22, 256), control2: pt(d * 41, 205)); q.addLine(to: pt(d * 41, -110)); q.addCurve(to: pt(d * 9, -262), control1: pt(d * 41, -190), control2: pt(d * 22, -240)); q.addLine(to: pt(0, -268)); q.closeSubpath(); return q }
  func wing(_ d: CGFloat) -> CGPath { let q = CGMutablePath(); q.move(to: pt(d * 20, 98)); q.addLine(to: pt(d * 52, 72)); q.addLine(to: pt(d * 326, -86)); q.addQuadCurve(to: pt(d * 340, -128), control: pt(d * 344, -98)); q.addLine(to: pt(d * 136, -72)); q.addLine(to: pt(d * 20, -78)); q.closeSubpath(); return q }
  func stab(_ d: CGFloat) -> CGPath { let q = CGMutablePath(); q.move(to: pt(d * 8, -168)); q.addLine(to: pt(d * 134, -236)); q.addQuadCurve(to: pt(d * 140, -268), control: pt(d * 144, -244)); q.addLine(to: pt(d * 8, -246)); q.closeSubpath(); return q }
  func engine(_ d: CGFloat) -> CGPath { CGPath(roundedRect: CGRect(x: d * 128 - 23, y: -8, width: 46, height: 92), cornerWidth: 20, cornerHeight: 22, transform: nil) }
  let whole = CGMutablePath(); for d in [-1.0, 1.0] as [CGFloat] { for p in [body(d), wing(d), stab(d), engine(d)] { whole.addPath(p) } }
  c.saveGState(); shadow(0, small ? -14 : -20, small ? 16 : 34, rgb(0x050a20, 0.6)); c.beginTransparencyLayer(auxiliaryInfo: nil); fill(whole, rgb(0xffffff)); c.endTransparencyLayer(); c.restoreGState()
  for d in [-1.0, 1.0] as [CGFloat] { let lit = d < 0
    clip(engine(d)) { lin(grad([(0, rgb(0xff9a3c)), (1, rgb(0xd9501e))]), pt(d * 128 - 23, 0), pt(d * 128 + 23, 0)) }
    clip(wing(d)) { lin(grad(lit ? [(0, rgb(0xffffff)), (1, rgb(0xd3def3))] : [(0, rgb(0xe2e9f7)), (1, rgb(0x9db0d6))]), pt(d * 60, 80), pt(d * 200, -120))
      fill(poly([pt(d * 286, 0), pt(d * 360, 0), pt(d * 360, -160), pt(d * 300, -160)]), rgb(lit ? 0xff8a34 : 0xe8651f)) }
    clip(stab(d)) { lin(grad(lit ? [(0, rgb(0xf6f9ff)), (1, rgb(0xcbd8f0))] : [(0, rgb(0xd3ddf1)), (1, rgb(0x94a8d0))]), pt(0, -170), pt(d * 140, -260)) } }
  let hull = CGMutablePath(); hull.addPath(body(-1)); hull.addPath(body(1))
  if !small { c.saveGState(); shadow(0, 0, 14, rgb(0x0b1a3a, 0.45)); fill(hull, rgb(0xffffff)); c.restoreGState() }
  clip(hull) { lin(grad([(0, rgb(0xe6ecf9)), (0.3, rgb(0xffffff)), (0.55, rgb(0xf3f6fd)), (1, rgb(0x9fb1d6))]), pt(-41, 0), pt(41, 0))
    fill(CGPath(rect: CGRect(x: -60, y: -280, width: 120, height: 118), transform: nil), rgb(0xf0712a)) 
    if !small { let g = CGMutablePath(); g.move(to: pt(-25, 206)); g.addQuadCurve(to: pt(25, 206), control: pt(0, 226)); g.addLine(to: pt(31, 184)); g.addQuadCurve(to: pt(-31, 184), control: pt(0, 203)); g.closeSubpath(); fill(g, rgb(0x14233f)) } }
  // the fin, standing up towards the camera
  let fin = poly([pt(-5, -128), pt(5, -128), pt(15, -262), pt(10, -292), pt(-10, -292), pt(-15, -262)])
  c.saveGState(); if !small { shadow(5, -2, 9, rgb(0x5a1a00, 0.6)) }; fill(fin, rgb(0xff8a34)); c.restoreGState()
  clip(fin) { lin(grad([(0, rgb(0xffb765)), (0.5, rgb(0xff8a34)), (0.5, rgb(0xe0561c)), (1, rgb(0xc74412))]), pt(-15, 0), pt(15, 0)) }
  c.restoreGState()
  // a thin light edge along the top of the tile
  if !small { clip(tile) { c.addPath(tile); c.setLineWidth(5); c.replacePathWithStrokedPath(); c.clip(); lin(grad([(0, rgb(0xffffff, 0.42)), (0.5, rgb(0xffffff, 0.05)), (1, rgb(0xffffff, 0.1))]), pt(512, 924), pt(512, 100)) } }
}

let out = URL(fileURLWithPath: CommandLine.arguments[1]); try! FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
for n in [16, 32, 128, 256, 512] { for m in [1, 2] { let px = n * m
  let c = CGContext(data: nil, width: px, height: px, bitsPerComponent: 8, bytesPerRow: 0, space: srgb, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  c.interpolationQuality = .high; c.scaleBy(x: CGFloat(px) / 1024, y: CGFloat(px) / 1024); icon(c, small: n <= 32)
  let rep = NSBitmapImageRep(cgImage: c.makeImage()!); rep.size = NSSize(width: n, height: n)
  try! rep.representation(using: .png, properties: [:])!.write(to: out.appendingPathComponent("icon_\(n)x\(n)\(m == 2 ? "@2x" : "").png")) } }
