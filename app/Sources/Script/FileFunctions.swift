// The app's own files (assets) and the player's: storage, saves, liveries.
import Foundation

func defineFileFunctions() {
  native.answer("asset") { script(try! asset($0.text(0))) }
  native.answer("assetText") { arguments in
    autoreleasepool { script(String(decoding: try! asset(arguments.text(0)), as: UTF8.self)) }
  }
  native.answer("assetTry") {
    let name = ($0.text(0) as NSString).lastPathComponent
    return (try? asset(name)).map(script) ?? null
  }
  native.answer("unb64") { script(Data(base64Encoded: $0.text(0), options: .ignoreUnknownCharacters) ?? Data()) }
  native.answer("utf8") { script($0.bytes(0).map { String(decoding: $0, as: UTF8.self) } ?? "") }

  native.answer("lsGet") { _ in
    script(Options.testScript != nil ? "" : (try? String(contentsOf: Folders.storage, encoding: .utf8)) ?? "")
  }
  native.define("lsSet") {
    if Options.testScript == nil { _ = write(Data($0.text(0).utf8), to: Folders.storage) }
  }

  native.answer("fsList") { arguments in
    let files = Folders.inPlayer(arguments.text(0)).map(describeFiles) ?? []
    return script(String(decoding: try! JSONSerialization.data(withJSONObject: files), as: UTF8.self))
  }
  native.answer("fsRead") { arguments in
    Folders.inPlayer(arguments.text(0)).flatMap { try? Data(contentsOf: $0) }.map(script) ?? null
  }
  native.answer("fsWrite") { arguments in
    guard let file = Folders.inPlayer(arguments.text(0)) else { return script(false) }
    return script(write(arguments.bytes(1).map { Data($0) } ?? Data(arguments.text(1).utf8), to: file))
  }
  native.define("fsDel") {
    if let file = Folders.inPlayer($0.text(0)), file.path.contains("/files/") {
      try? FileManager.default.removeItem(at: file)
    }
  }
}

private func asset(_ name: String) throws -> Data {
  try Data(contentsOf: Folders.assets.appendingPathComponent(name), options: .mappedIfSafe)
}

private func write(_ data: Data, to file: URL) -> Bool {
  try? FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
  return (try? data.write(to: file, options: .atomic)) != nil
}

private func describeFiles(in folder: URL) -> [[String: Any]] {
  let keys: Set<URLResourceKey> = [.fileSizeKey, .contentModificationDateKey, .isRegularFileKey]
  let files = try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: Array(keys))
  return (files ?? []).compactMap { file in
    guard let values = try? file.resourceValues(forKeys: keys), values.isRegularFile == true else { return nil }
    let changed = (values.contentModificationDate?.timeIntervalSince1970 ?? 0) * 1000
    return ["name": file.lastPathComponent, "size": values.fileSize ?? 0, "time": changed]
  }
}
