import Foundation

func defineNativeFunctions() {
  defineSystemFunctions()
  defineFileFunctions()
  defineGraphicsFunctions()
  defineCanvasFunctions()
  defineSoundFunctions()
  definePageFunctions()
  defineVideoFunctions()
  defineTestFunctions()
}

func loadGame() {
  let source = try! String(contentsOf: Folders.gameScript, encoding: .utf8)
  engine.evaluateScript(source, withSourceURL: Folders.gameScript)
  print(String(format: "script ready after %.1f s", secondsSinceStart()))
}
