// JavaScriptCore, and values going in and out of it.
import JavaScriptCore

let engine: JSContext = {
  setenv("JSC_forceRAMSize", Options.scriptMemory, 1)  // clean up often: a whole flight stays near 3 GB instead of 5.4
  let context = JSContext()!
  context.exceptionHandler = { _, error in print("JS:", error!, error?.objectForKeyedSubscript("stack") as Any) }
  return context
}()
let engineRef = engine.jsGlobalContextRef!
let undefined = JSValueMakeUndefined(engineRef)!
let null = JSValueMakeNull(engineRef)!

func script(_ number: Double) -> JSValueRef { JSValueMakeNumber(engineRef, number) }
func script(_ flag: Bool) -> JSValueRef { JSValueMakeBoolean(engineRef, flag) }
func script(_ text: String) -> JSValueRef { withScriptText(text) { JSValueMakeString(engineRef, $0) } }
func script(_ list: [JSValueRef?]) -> JSValueRef {
  var values = list
  return JSObjectMakeArray(engineRef, values.count, &values, nil)
}
func script(_ data: Data) -> JSValueRef {
  let copy = malloc(max(1, data.count))!
  data.copyBytes(to: copy.assumingMemoryBound(to: UInt8.self), count: data.count)
  return JSObjectMakeTypedArrayWithBytesNoCopy(
    engineRef, kJSTypedArrayTypeUint8Array, copy, data.count, { bytes, _ in free(bytes) }, nil, nil)
}
func withScriptText<Result>(_ text: String, _ use: (JSStringRef) -> Result) -> Result {
  let string = JSStringCreateWithCFString(text as CFString)!
  defer { JSStringRelease(string) }
  return use(string)
}

// functions of the game (globalThis.name)
func hasGameFunction(_ name: String) -> Bool { engine.globalObject.hasProperty(name) }
@discardableResult func callGame(_ name: String, _ arguments: Any...) -> JSValue {
  engine.globalObject.objectForKeyedSubscript(name)!.call(withArguments: arguments)
}
func evaluate(_ text: String) -> String { engine.evaluateScript(text)!.toString() }

private func engineSymbol(_ name: String) -> UnsafeMutableRawPointer? {
  dlsym(UnsafeMutableRawPointer(bitPattern: -2), name)  // RTLD_DEFAULT
}

// a full clean-up now (while loading, never in flight); JSGarbageCollect alone only leaves a hint
func collectGarbage() {
  guard let symbol = engineSymbol("JSSynchronousGarbageCollectForDebugging") else {
    JSGarbageCollect(engineRef)
    return
  }
  unsafeBitCast(symbol, to: (@convention(c) (JSContextRef) -> Void).self)(engineRef)
}

func engineMemoryStatistics() -> JSValueRef {
  guard let symbol = engineSymbol("JSGetMemoryUsageStatistics") else { return null }
  return unsafeBitCast(symbol, to: (@convention(c) (JSContextRef) -> JSObjectRef).self)(engineRef)
}
