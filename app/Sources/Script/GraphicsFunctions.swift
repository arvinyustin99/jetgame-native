// What js/webgl hands over: the command list of a frame, buffers, textures and programs.
import JavaScriptCore
import Metal

func defineGraphicsFunctions() {
  native.set("gpu", script(renderer.device.name))
  native.set("samples", script(Double(renderer.samples)))
  native.set("heapBytes", script(Double(Renderer.uniformBytes)))
  native.set("cloudLines", script(Options.cloudLines))
  native.set("cloudMax", script(Options.cloudLines))

  // one object per block for good: a new one each frame counts as 25 MB of new memory and keeps the clean-up running
  var uniformObjects: [Int: JSObjectRef] = [:]
  native.answer("heap") { _ in
    let index = renderer.uniformIndex
    if let known = uniformObjects[index] { return known }
    let memory = renderer.uniforms[index].contents()
    let object = JSObjectMakeArrayBufferWithBytesNoCopy(
      engineRef, memory, Renderer.uniformBytes, { _, _ in }, nil, nil)!
    JSValueProtect(engineRef, object)
    uniformObjects[index] = object
    return object
  }
  native.define("submit") { arguments in
    autoreleasepool {
      renderer.draw(arguments.bytes(0)!.baseAddress!.assumingMemoryBound(to: Int32.self), count: arguments.int(1))
    }
  }
  native.define("layers") {
    renderer.compositor.layers = layers(Array($0.bytes(0)!.bindMemory(to: Double.self)))
    renderer.compositor.showsWorld = $0.flag(1)
  }

  native.define("bufData") {
    let data = $0.bytes(1)
    renderer.buffers.create($0.int(0), from: data?.baseAddress, count: data?.count ?? $0.int(1))
  }
  native.define("bufSub") {
    renderer.buffers.change($0.int(0), at: $0.int(1), from: $0.bytes(2)!.baseAddress! + $0.int(3), count: $0.int(4))
  }
  native.define("bufDel") { renderer.buffers.remove($0.int(0)) }
  native.define("vaoDel") { renderer.pipelines.vertexArrays[$0.int(0)] = nil }

  native.define("texStorage") {
    let size = MTLSize(width: $0.int(3), height: $0.int(4), depth: $0.int(5))
    renderer.textures.create($0.int(0), kind: TextureKind(rawValue: $0.int(1))!, format: $0.int(2), size, levels: $0.int(6))
  }
  native.define("texSub") { arguments in
    let source = arguments.bytes(10)!, start = arguments.int(11)
    let layout = PixelLayout(
      format: arguments.int(8), type: arguments.int(9), rowLength: arguments.int(14), skipPixels: arguments.int(15),
      skipRows: arguments.int(16), alignment: arguments.int(17))
    let pixels = UnsafeRawBufferPointer(rebasing: source[min(start, source.count)...])
    autoreleasepool {
      renderer.textures.upload(
        pixels, layout, to: uploadTarget(arguments, depth: arguments.int(7)), flip: arguments.flag(12),
        premultiply: arguments.flag(13))
    }
  }
  native.define("texCanvas") { arguments in
    guard let canvas = Canvases.get(arguments.int(7)) else { return }
    canvas.finishDrawing()
    autoreleasepool {
      renderer.textures.upload(
        canvas, to: uploadTarget(arguments, depth: 1), flip: arguments.flag(8), premultiply: arguments.flag(9))
    }
  }
  native.define("texMip") { renderer.textures.makeMipmaps($0.int(0)) }
  native.define("texDel") { renderer.textures.remove($0.int(0)) }

  native.define("program") {
    renderer.programs.add(
      $0.int(0), name: $0.text(1), source: $0.text(2), attributes: $0.text(5).split(separator: ",").map { Int($0)! })
  }
  native.answer("progReady") { script(renderer.programs.isReady($0.int(0))) }
}

// (texture, level, x, y, z, width, height, …)
private func uploadTarget(_ arguments: Arguments, depth: Int) -> UploadTarget {
  UploadTarget(
    texture: arguments.int(0), level: arguments.int(1),
    origin: MTLOrigin(x: arguments.int(2), y: arguments.int(3), z: arguments.int(4)),
    size: MTLSize(width: arguments.int(5), height: arguments.int(6), depth: depth))
}

// five numbers each: canvas, x, y, width, height
private func layers(_ numbers: [Double]) -> [Compositor.Layer] {
  stride(from: 0, to: numbers.count - 4, by: 5).map { (i: Int) -> Compositor.Layer in
    let n = numbers[i..<i + 5].map { $0 }
    return Compositor.Layer(canvas: Int(n[0]), x: n[1], y: n[2], width: n[3], height: n[4])
  }
}
