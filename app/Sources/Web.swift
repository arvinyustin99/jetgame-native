// The menu pages: a transparent web view over the Metal picture. It shows files of this app only and has no network use.
import AppKit
import WebKit
final class Web: NSObject, WKScriptMessageHandler, WKUIDelegate, WKNavigationDelegate {
  let v: WKWebView, dir: URL; var on = false, got: (String) -> Void = { _ in }, shown: (Bool) -> Void = { _ in }
  init(_ f: NSRect, _ d: URL) {
    dir = d; let c = WKWebViewConfiguration(), h = Files(d); c.websiteDataStore = .nonPersistent(); c.setURLSchemeHandler(h, forURLScheme: "jl"); let u = WKUserContentController(); c.userContentController = u
    v = WKWebView(frame: f, configuration: c); super.init(); u.add(self, name: "j"); v.uiDelegate = self; v.navigationDelegate = self; v.setValue(false, forKey: "drawsBackground"); v.autoresizingMask = [.width, .height]; v.isHidden = true
    v.load(URLRequest(url: URL(string: "jl://app/page.html")!))
  }
  func run(_ s: String) { v.evaluateJavaScript("J(" + s + ")") }
  func show(_ b: Bool) { on = b; if !b { v.isHidden = true; shown(false) } else { v.evaluateJavaScript("0") { [self] _, _ in if on { v.isHidden = false; shown(true) } } } }
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { if let s = m.body as? String { got(s) } }
  func webView(_ w: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler h: @escaping ([URL]?) -> Void) { let o = NSOpenPanel(); o.allowsMultipleSelection = false; o.canChooseDirectories = false; o.begin { h($0 == .OK ? o.urls : nil) } }
  func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler h: @escaping (WKNavigationActionPolicy) -> Void) { h(a.request.url?.scheme == "jl" ? .allow : .cancel) }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { v.load(URLRequest(url: URL(string: "jl://app/page.html")!)) }
}
final class Files: NSObject, WKURLSchemeHandler {
  let dir: URL; init(_ d: URL) { dir = d }
  func webView(_ w: WKWebView, start t: WKURLSchemeTask) {
    let n = t.request.url!.lastPathComponent, ty = ["html": "text/html", "jpg": "image/jpeg", "png": "image/png", "js": "text/javascript"][(n as NSString).pathExtension]
    guard let ty, let d = try? Data(contentsOf: dir.appendingPathComponent(n)) else { t.didFailWithError(URLError(.fileDoesNotExist)); return }
    t.didReceive(URLResponse(url: t.request.url!, mimeType: ty, expectedContentLength: d.count, textEncodingName: "utf-8")); t.didReceive(d); t.didFinish()
  }
  func webView(_ w: WKWebView, stop t: WKURLSchemeTask) {}
}
