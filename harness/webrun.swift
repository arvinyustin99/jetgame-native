// Runs a game build in Apple's web view without showing a window or taking focus.
//   webrun <index.html> <script.js> <width> <height> [outDir]
// script.js is the body of an async function. It may call `await save(name, base64)` to write a file to outDir.
import AppKit
import WebKit
setvbuf(stdout, nil, _IOLBF, 0)
let a = CommandLine.arguments
guard a.count >= 5 else { print("usage: webrun index.html script.js w h [outDir]"); exit(2) }
let page = URL(fileURLWithPath: a[1]), script = try! String(contentsOfFile: a[2], encoding: .utf8)
let W = Double(a[3])!, H = Double(a[4])!, out = a.count > 5 ? a[5] : "."
final class D: NSObject, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage, replyHandler r: @escaping (Any?, String?) -> Void) {
    let d = m.body as! [String: Any]
    if let ms = d["sleep"] as? Double { DispatchQueue.main.asyncAfter(deadline: .now() + ms / 1000) { r(true, nil) }; return }
    if let l = d["log"] { print("page:", l); r(true, nil); return }
    let name = (d["name"] as! String).components(separatedBy: "/").last!
    guard let data = Data(base64Encoded: d["data"] as! String) else { r(nil, "bad base64"); return }
    let u = URL(fileURLWithPath: out).appendingPathComponent(name)
    do {
      if d["append"] as? Bool == true, let h = try? FileHandle(forWritingTo: u) { h.seekToEndOfFile(); h.write(data); h.closeFile() }
      else { try data.write(to: u) }
      r(true, nil)
    } catch { r(nil, "\(error)") }
  }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { print("web process died"); exit(3) }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
    w.callAsyncJavaScript(script, arguments: [:], in: nil, in: .page) { r in
      switch r {
      case .success(let v): print("RESULT", v); exit(0)
      case .failure(let e): print("ERROR", (e as NSError).userInfo); exit(1)
      }
    }
  }
}
let app = NSApplication.shared
app.setActivationPolicy(.prohibited) // no Dock icon, can never become the active app
let cfg = WKWebViewConfiguration(), d = D()
cfg.websiteDataStore = .nonPersistent()
cfg.preferences.inactiveSchedulingPolicy = .none
cfg.userContentController.addScriptMessageHandler(d, contentWorld: .page, name: "h")
let boot = """
window.log=(s)=>webkit.messageHandlers.h.postMessage({log:String(s)});
window.save=(name,data,append)=>webkit.messageHandlers.h.postMessage({name,data,append:!!append});
{ // hidden pages have throttled timers and no animation frames: both are driven by the native side here
  let id=1; const live=new Set(), ch=new MessageChannel(), q=[]; ch.port1.onmessage=()=>{const f=q.shift(); f&&f();};
  const later=(f,ms)=>{ if(ms>0.5) webkit.messageHandlers.h.postMessage({sleep:ms+0.01}).then(f); else { q.push(f); ch.port2.postMessage(0); } };
  window.setTimeout=(f,ms=0,...x)=>{const i=id++; live.add(i); later(()=>{ if(live.delete(i)) f(...x); },+ms||0); return i;};
  window.clearTimeout=(i)=>{live.delete(i);};
  window.setInterval=(f,ms=0,...x)=>{const i=id++; live.add(i); const g=()=>{ if(live.has(i)){ f(...x); later(g,Math.max(4,ms)); } }; later(g,Math.max(4,ms)); return i;};
  window.clearInterval=window.clearTimeout;
  window.requestAnimationFrame=(f)=>window.setTimeout(()=>f(performance.now()),window.__rafMs||16);
  window.cancelAnimationFrame=window.clearTimeout;
}
window.addEventListener('error',e=>log('error '+e.message+' '+e.filename.slice(-20)+':'+e.lineno));
window.addEventListener('unhandledrejection',e=>log('rejection '+(e.reason&&e.reason.stack||e.reason)));
Element.prototype.requestFullscreen=undefined;
"""
cfg.userContentController.addUserScript(WKUserScript(source: boot, injectionTime: .atDocumentStart, forMainFrameOnly: true))
// The window is created but never ordered on screen.
let win = NSWindow(contentRect: NSRect(x: 0, y: 0, width: W, height: H), styleMask: [.borderless], backing: .buffered, defer: false)
let v = WKWebView(frame: NSRect(x: 0, y: 0, width: W, height: H), configuration: cfg)
v.navigationDelegate = d; win.contentView = v
var pu = URLComponents(url: page.absoluteURL, resolvingAgainstBaseURL: false)!; pu.query = ProcessInfo.processInfo.environment["QUERY"]
v.loadFileURL(pu.url!, allowingReadAccessTo: page.deletingLastPathComponent())
DispatchQueue.main.asyncAfter(deadline: .now() + 170) { print("TIMEOUT"); exit(4) }
app.run()
