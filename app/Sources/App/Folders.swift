// Where the app finds its own files and keeps the player's.
import Foundation

enum Folders {
  static let gameScript =
    Bundle.main.url(forResource: "game", withExtension: "js")
    ?? URL(fileURLWithPath: CommandLine.arguments[0]).deletingLastPathComponent().appendingPathComponent("game.js")
  static let app = gameScript.deletingLastPathComponent()
  static let assets = app.appendingPathComponent("assets")
  static let music = app.appendingPathComponent("music")
  static let output = URL(fileURLWithPath: Options.outputFolder)

  private static let support = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(
    "Library/Application Support/JetlineNative")
  static let storage = support.appendingPathComponent("storage.json")  // the game's localStorage
  static let player = Options.isTest ? output.appendingPathComponent("store") : support
  static let videos =
    Options.isTest
    ? output : FileManager.default.urls(for: .moviesDirectory, in: .userDomainMask)[0].appendingPathComponent("JETLINE")

  // a path the game asks for, never outside the player's folder
  static func inPlayer(_ path: String) -> URL? {
    path.split(separator: "/").contains("..") ? nil : player.appendingPathComponent(path)
  }

  static func picture(_ name: String) -> URL { output.appendingPathComponent(name + ".png") }
}
