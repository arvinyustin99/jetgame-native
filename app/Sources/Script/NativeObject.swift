// __native: the object whose functions the game's script calls.
import JavaScriptCore

struct Arguments {
  let values: UnsafePointer<JSValueRef?>?

  @inline(__always) func number(_ i: Int) -> Double { JSValueToNumber(engineRef, values![i], nil) }
  @inline(__always) func int(_ i: Int) -> Int {
    let number = number(i)
    return number.isFinite ? Int(number) : 0
  }
  func flag(_ i: Int) -> Bool { int(i) == 1 }
  func text(_ i: Int) -> String { Arguments.text(values![i]) }

  func texts(_ i: Int) -> [String] {
    let list = JSValueToObject(engineRef, values![i], nil)
    let count = withScriptText("length") { JSValueToNumber(engineRef, JSObjectGetProperty(engineRef, list, $0, nil), nil) }
    return (0..<UInt32(count)).map { Arguments.text(JSObjectGetPropertyAtIndex(engineRef, list, $0, nil)) }
  }

  // the memory of a typed array or ArrayBuffer
  func bytes(_ i: Int) -> UnsafeMutableRawBufferPointer? {
    let value = values![i], type = JSValueGetTypedArrayType(engineRef, value, nil)
    if type == kJSTypedArrayTypeNone { return nil }
    let object = JSValueToObject(engineRef, value, nil)
    if type == kJSTypedArrayTypeArrayBuffer {
      guard let start = JSObjectGetArrayBufferBytesPtr(engineRef, object, nil) else { return nil }
      return .init(start: start, count: JSObjectGetArrayBufferByteLength(engineRef, object, nil))
    }
    guard let start = JSObjectGetTypedArrayBytesPtr(engineRef, object, nil) else { return nil }
    let offset = Arguments.pointersIgnoreOffset ? JSObjectGetTypedArrayByteOffset(engineRef, object, nil) : 0
    return .init(start: start + offset, count: JSObjectGetTypedArrayByteLength(engineRef, object, nil))
  }

  private static func text(_ value: JSValueRef?) -> String {
    guard let string = JSValueToStringCopy(engineRef, value, nil) else { return "" }
    defer { JSStringRelease(string) }
    return JSStringCopyCFString(nil, string) as String
  }

  // versions of macOS differ: the pointer to a view on a buffer is the view's start, or the buffer's
  private static let pointersIgnoreOffset: Bool = {
    let view = engine.evaluateScript("new Uint8Array(new Uint8Array([1,2,3,4]).buffer,2)")!
    let object = JSValueToObject(engineRef, view.jsValueRef, nil)
    return JSObjectGetTypedArrayBytesPtr(engineRef, object, nil)!.load(as: UInt8.self) == 1
  }()
}

typealias NativeFunction = (Arguments) -> JSValueRef

final class NativeObject {
  private final class Box {
    let function: NativeFunction
    init(_ function: @escaping NativeFunction) { self.function = function }
  }
  private let object = JSObjectMake(engineRef, nil, nil)!
  private let functionClass: JSClassRef = {
    var definition = kJSClassDefinitionEmpty
    definition.callAsFunction = { _, function, _, _, values, _ in
      let box = Unmanaged<Box>.fromOpaque(JSObjectGetPrivate(function)!).takeUnretainedValue()
      return box.function(Arguments(values: values))
    }
    return JSClassCreate(&definition)!
  }()

  init() {
    engine.setObject(JSValue(jsValueRef: object, in: engine), forKeyedSubscript: "__native" as NSString)
  }

  func set(_ name: String, _ value: JSValueRef) {
    withScriptText(name) { JSObjectSetProperty(engineRef, object, $0, value, 0, nil) }
  }

  // a function with an answer; the functions stay for as long as the app runs
  func answer(_ name: String, _ function: @escaping NativeFunction) {
    set(name, JSObjectMake(engineRef, functionClass, Unmanaged.passRetained(Box(function)).toOpaque()))
  }

  func define(_ name: String, _ function: @escaping (Arguments) -> Void) {
    answer(name) {
      function($0)
      return undefined
    }
  }
}

let native = NativeObject()
