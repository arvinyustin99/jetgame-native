// Used by the scripts in tests/.
import Foundation

func defineTestFunctions() {
  native.define("exit") { exit(Int32($0.int(0))) }
  native.define("size") { Screen.use($0.number(0), $0.number(1), $0.number(2)) }
  native.define("wait") { _ in
    renderer.waitUntilDone()
    Canvases.finishDrawing()
  }
  native.define("shot") {
    Canvases.finishDrawing()
    renderer.savePicture(to: Folders.picture($0.text(0)))
  }
  native.answer("heapStats") { _ in engineMemoryStatistics() }
  native.answer("gpuMs") { _ in script(renderer.gpuTime) }
  native.answer("profile") {
    renderer.waitUntilDone()
    return script(renderer.profiler.report(continueProfiling: $0.flag(0)))
  }
  native.answer("stats") { _ in
    let megabyte = 1_048_576, tiles = TileStatistics.now
    let numbers: [String: Any] = [
      "gpu": renderer.gpuTime, "enc": renderer.encodingTime, "wait": renderer.waitingTime,
      "psos": renderer.pipelines.made, "psoMs": renderer.pipelines.makingTime,
      "texMB": renderer.textures.bytes / megabyte, "bufMB": renderer.buffers.bytes / megabyte,
      "metalMB": renderer.device.currentAllocatedSize / megabyte, "memMB": memoryInUse() / megabyte,
      "progs": renderer.programs.count, "tiles": tiles.drawn, "tilesAll": tiles.all, "checks": tiles.checks,
      "worst": tiles.worst, "canvases": Canvases.all.count, "canvasMB": Canvases.bytes / megabyte,
    ]
    return script(String(decoding: try! JSONSerialization.data(withJSONObject: numbers), as: UTF8.self))
  }
}

private func memoryInUse() -> Int {
  var info = task_vm_info_data_t(), count = mach_msg_type_number_t(MemoryLayout<task_vm_info_data_t>.size / 4)
  withUnsafeMutablePointer(to: &info) {
    $0.withMemoryRebound(to: integer_t.self, capacity: Int(count)) {
      _ = task_info(mach_task_self_, task_flavor_t(TASK_VM_INFO), $0, &count)
    }
  }
  return Int(info.phys_footprint)
}
