// Fonts by their CSS name, and lines of text ready to draw.
import AppKit
import CoreText

enum Fonts {
  private static var fonts: [String: CTFont] = [:], lines: [String: (CTLine, Double)] = [:]
  private static let lock = NSRecursiveLock(), mostLines = 6000

  static func get(_ css: String) -> CTFont {
    lock.withLock {
      if let known = fonts[css] { return known }
      let font = make(css)
      fonts[css] = font
      return font
    }
  }

  static func line(_ text: String, _ font: CTFont, spacing: Double) -> (line: CTLine, width: Double) {
    let key = "\(font.address)|\(spacing)|\(text)"
    return lock.withLock {
      if let known = lines[key] { return known }
      var attributes: [NSAttributedString.Key: Any] = [
        .font: font, NSAttributedString.Key(kCTForegroundColorFromContextAttributeName as String): true,
      ]
      if spacing != 0 { attributes[.kern] = spacing }
      let line = CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: attributes))
      let made = (line, CTLineGetTypographicBounds(line, nil, nil, nil))
      if lines.count > mostLines { lines.removeAll() }
      lines[key] = made
      return made
    }
  }

  // "italic 700 12px 'SF Mono', monospace"
  private static func make(_ css: String) -> CTFont {
    var weight = 400, size = 10.0, isItalic = false, families = "sans-serif"
    if let found = css.range(of: #"([\d.]+)px(/[\d.]+)?\s*"#, options: .regularExpression) {
      size = Double(css[found].prefix { $0.isNumber || $0 == "." }) ?? 10
      families = String(css[found.upperBound...])
      for word in css[..<found.lowerBound].split(separator: " ") {
        if word == "italic" { isItalic = true }
        if word == "bold" { weight = 700 } else if let number = Int(word) { weight = number }
      }
    }
    let names = families.split(separator: ",").map { $0.trimmingCharacters(in: CharacterSet(charactersIn: " \"'")) }
    var font = names.lazy.compactMap { named($0, size, weight) }.first ?? .systemFont(ofSize: size, weight: appKit(weight))
    if isItalic { font = NSFontManager.shared.convert(font, toHaveTrait: .italicFontMask) }
    return font as CTFont
  }

  private static func named(_ name: String, _ size: Double, _ weight: Int) -> NSFont? {
    switch name {
    case "SF Mono", "Menlo", "monospace": return .monospacedSystemFont(ofSize: size, weight: appKit(weight))
    case "system-ui", "-apple-system": return .systemFont(ofSize: size, weight: appKit(weight))
    default:
      guard let font = NSFont(name: name == "sans-serif" ? "Helvetica" : name, size: size) else { return nil }
      return weight >= 600 ? NSFontManager.shared.convert(font, toHaveTrait: .boldFontMask) : font
    }
  }

  private static func appKit(_ weight: Int) -> NSFont.Weight {
    switch weight {
    case 900...: return .black
    case 800...: return .heavy
    case 700...: return .bold
    case 600...: return .semibold
    case 500...: return .medium
    case 301...: return .regular
    default: return .light
    }
  }
}

extension CTFont {
  var ascent: Double { Double(CTFontGetAscent(self)) }
  var descent: Double { Double(CTFontGetDescent(self)) }
  var address: UInt { UInt(bitPattern: Unmanaged.passUnretained(self).toOpaque()) }
}

struct TextStyle {
  enum Align: Int { case left, center, right }
  enum Baseline: Int { case alphabetic, middle, top, bottom }
  var font = Fonts.get("10px sans-serif"), align = Align.left, baseline = Baseline.alphabetic, spacing = 0.0

  func place(_ text: String, x: Double, y: Double) -> PlacedText {
    let (line, width) = Fonts.line(text, font, spacing: spacing), ascent = font.ascent, descent = font.descent
    var left = x, base = y
    switch align {
    case .left: break
    case .center: left -= width / 2
    case .right: left -= width
    }
    switch baseline {
    case .alphabetic: break
    case .middle: base += (ascent - descent) / 2
    case .top: base += ascent
    case .bottom: base -= descent
    }
    return PlacedText(line: line, x: left, y: base, width: width, ascent: ascent, descent: descent)
  }
}

// x, y: where the baseline starts
struct PlacedText {
  let line: CTLine, x: Double, y: Double, width: Double, ascent: Double, descent: Double
  var height: Double { ascent + descent }
  var box: CGRect { CGRect(x: x, y: y - ascent, width: width, height: height) }
  func overhang(strokeWidth: Double) -> Double { height * 0.3 + strokeWidth * 2 }  // letters reach past their box
}
