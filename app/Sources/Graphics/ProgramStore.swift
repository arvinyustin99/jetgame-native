// Shader programs, compiled side by side in the background.
import Metal

final class Program {
  let name: String, attributes: [Int]
  fileprivate(set) var vertex: MTLFunction?, fragment: MTLFunction?
  fileprivate(set) var fragmentWithoutDepth: MTLFunction?  // for passes without a depth picture
  fileprivate(set) var isReady = false
  fileprivate let compiled = DispatchGroup()

  init(_ name: String, attributes: [Int]) {
    self.name = name
    self.attributes = attributes
  }

  func waitUntilCompiled() { compiled.wait() }
}

final class ProgramStore {
  private let device: MTLDevice
  private let queue = DispatchQueue(label: "compile", qos: .userInitiated, attributes: .concurrent)
  private var programs: [Int: Program] = [:]

  init(_ device: MTLDevice) { self.device = device }

  var count: Int { programs.count }
  subscript(id: Int) -> Program? { programs[id] }
  func isReady(_ id: Int) -> Bool { programs[id]?.isReady ?? true }
  func remove(_ id: Int) { programs[id] = nil }

  func add(_ id: Int, name: String, source: String, attributes: [Int]) {
    let program = Program(name, attributes: attributes), file = "\(id)_\(name).metal"
    programs[id] = program
    if let folder = Options.shaderFolder {
      try? source.write(toFile: folder + "/" + file, atomically: true, encoding: .utf8)
    }
    program.compiled.enter()
    queue.async { [self] in
      do {
        try compile(program, source)
      } catch {
        let errors = error.localizedDescription.split(separator: "\n").filter { $0.contains("error:") }
        print("SHADER \(id) \(name):\n\(errors.prefix(6).joined(separator: "\n"))")
        try? source.write(toFile: "/tmp/jl_fail_" + file, atomically: true, encoding: .utf8)
      }
      program.isReady = true
      program.compiled.leave()
    }
  }

  private func compile(_ program: Program, _ source: String) throws {
    let options = MTLCompileOptions()
    options.languageVersion = .version3_0
    let library = try device.makeLibrary(source: source, options: options)
    program.vertex = library.makeFunction(name: "vmain")
    guard source.contains("jlHD") else {
      program.fragment = library.makeFunction(name: "fmain")
      return
    }
    let fragment = { (hasDepth: Bool) in
      let values = MTLFunctionConstantValues()
      var hasDepth = hasDepth
      values.setConstantValue(&hasDepth, type: .bool, index: 0)
      return try library.makeFunction(name: "fmain", constantValues: values)
    }
    program.fragment = try fragment(true)
    program.fragmentWithoutDepth = try fragment(false)
  }
}
