// The menu pages: a transparent web view over the Metal picture. It shows files of this app only and uses no network.
import AppKit
import WebKit

final class MenuPages: NSObject, WKScriptMessageHandler, WKUIDelegate, WKNavigationDelegate {
  private static let scheme = "jl", page = URL(string: "jl://app/page.html")!
  let view: WKWebView
  private(set) var isShown = false
  var onMessage: (String) -> Void = { _ in }
  var onShow: (Bool) -> Void = { _ in }

  init(_ frame: NSRect, folder: URL) {
    let configuration = WKWebViewConfiguration(), messages = WKUserContentController()
    configuration.websiteDataStore = .nonPersistent()
    configuration.setURLSchemeHandler(AppFiles(folder), forURLScheme: Self.scheme)
    configuration.userContentController = messages
    view = WKWebView(frame: frame, configuration: configuration)
    super.init()
    messages.add(self, name: "j")
    view.uiDelegate = self
    view.navigationDelegate = self
    view.setValue(false, forKey: "drawsBackground")
    view.autoresizingMask = [.width, .height]
    view.isHidden = true
    view.load(URLRequest(url: Self.page))
  }

  // changes: JSON for page/client.js
  func apply(_ changes: String) { view.evaluateJavaScript("J(" + changes + ")") }

  // shown once the page has caught up, so the old menu never flashes
  func show(_ isWanted: Bool) {
    isShown = isWanted
    if !isWanted {
      view.isHidden = true
      onShow(false)
      return
    }
    view.evaluateJavaScript("0") { [self] _, _ in
      if !isShown { return }
      view.isHidden = false
      onShow(true)
    }
  }

  func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
    if let text = message.body as? String { onMessage(text) }
  }

  func webView(
    _ view: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo,
    completionHandler: @escaping ([URL]?) -> Void
  ) {
    let panel = NSOpenPanel()
    panel.allowsMultipleSelection = false
    panel.canChooseDirectories = false
    panel.begin { completionHandler($0 == .OK ? panel.urls : nil) }
  }

  func webView(
    _ view: WKWebView, decidePolicyFor action: WKNavigationAction,
    decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
  ) {
    decisionHandler(action.request.url?.scheme == Self.scheme ? .allow : .cancel)
  }

  func webViewWebContentProcessDidTerminate(_ view: WKWebView) { view.load(URLRequest(url: Self.page)) }
}

private final class AppFiles: NSObject, WKURLSchemeHandler {
  private static let types = ["html": "text/html", "jpg": "image/jpeg", "png": "image/png", "js": "text/javascript"]
  private let folder: URL
  init(_ folder: URL) { self.folder = folder }

  func webView(_ view: WKWebView, start task: WKURLSchemeTask) {
    let url = task.request.url!, file = folder.appendingPathComponent(url.lastPathComponent)
    guard let type = Self.types[file.pathExtension], let data = try? Data(contentsOf: file) else {
      task.didFailWithError(URLError(.fileDoesNotExist))
      return
    }
    task.didReceive(
      URLResponse(url: url, mimeType: type, expectedContentLength: data.count, textEncodingName: "utf-8"))
    task.didReceive(data)
    task.didFinish()
  }

  func webView(_ view: WKWebView, stop task: WKURLSchemeTask) {}
}
