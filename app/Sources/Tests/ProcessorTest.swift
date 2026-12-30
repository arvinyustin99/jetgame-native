// --cputest: processor use at a steady rate, parts switched off one at a time; nothing on the screen.
//   --short: only as it is; --sec N: length of each run; --sample FILE, --menusample FILE: what takes the time
import AppKit

func runProcessorTest() -> Never {
  setvbuf(stdout, nil, _IONBF, 0)
  ProcessorTest().run()
  exit(0)
}

private final class ProcessorTest {
  private static let width = 1512.0, height = 860.0
  private let view = GameView(frame: NSRect(x: 0, y: 0, width: width, height: height))
  private let seconds = Double(Options.value("--sec") ?? "3")!

  func run() {
    Screen.use(Self.width, Self.height, 2)
    if Options.hasPages {
      NSApplication.shared.setActivationPolicy(.prohibited)
      startPages(view.frame)
    }
    loadGame()
    while state != "menu" { _ = measure(0.3, 60) }
    print("menu         ", measure(3, 60))
    if let file = Options.value("--menusample") {
      sample(to: file)
      for _ in 0..<6 { print("menu         ", measure(2, 60)) }
      return
    }

    _ = evaluate("__app.fly({route:'KUL-KNO',weather:'cloudy',slot:'morning',auto:true});0")
    while state != "playing" { _ = measure(0.3, 60) }
    _ = evaluate("__jl.game.boarding.finish();0")
    measureAll("taxi at KUL")
    if let file = Options.value("--sample") {
      sample(to: file)
      _ = measure(5.5, 60)
    }
    print("skip:", evaluate(Self.flyToClimb))
    measureAll("climb")
    print("errors", evaluate("globalThis.__errors||0"))
  }

  private var state: String { evaluate("__jl.game.state") }

  private func measureAll(_ name: String) {
    _ = measure(2, 60)
    print(name)
    print("  as it is     ", measure(seconds, 60))
    print("  30 fps       ", measure(seconds, 30))
    useScale(1.3)
    print("  Saver        ", measure(seconds, 30))
    useScale(2)
    if Options.has("--short") { return }
    for part in Self.parts {
      _ = evaluate("{const g=__jl.game;\(part.off)}")
      _ = measure(0.3, 60)
      print("  " + part.name.padding(toLength: 16, withPad: " ", startingAt: 0), measure(seconds, 60))
      _ = evaluate("{const g=__jl.game;\(part.on)}")
    }
  }

  private func useScale(_ scale: Double) {
    Screen.use(Self.width, Self.height, scale)
    callGame("__resize", Self.width, Self.height, scale)
    _ = measure(0.5, 60)
  }

  private func measure(_ seconds: Double, _ framesPerSecond: Double) -> String {
    let before = ProcessorTime.now, start = CACurrentMediaTime()
    var next = start, frames = 0
    while next < start + seconds {
      autoreleasepool {
        view.frame(at: next)
        frames += 1
        if pages != nil { _ = RunLoop.main.run(mode: .default, before: Date()) }
      }
      next += 1 / framesPerSecond
      let wait = next - CACurrentMediaTime()
      if wait > 0 { usleep(UInt32(wait * 1e6)) } else { next = CACurrentMediaTime() }
    }
    let after = ProcessorTime.now, time = CACurrentMediaTime() - start
    let all = (after.all - before.all) / time * 100, main = (after.main - before.main) / time * 100
    return String(
      format: "%5.1f%% of one core (main %4.1f, others %4.1f)  %.0f fps  gpu %.1f ms", all, main, all - main,
      Double(frames) / time, renderer.gpuTime)
  }

  private func sample(to file: String) {
    let process = Process()
    process.executableURL = URL(fileURLWithPath: "/usr/bin/sample")
    process.arguments = ["\(getpid())", "4", "-file", file]
    try! process.run()
  }

  private static let parts: [(name: String, off: String, on: String)] = [
    ("no HUD drawing", "g.hud._d=g.hud.draw;g.hud.draw=()=>{}", "g.hud.draw=g.hud._d"),
    ("no cards", "__ui._d=__ui.draw;__ui.draw=()=>{}", "__ui.draw=__ui._d"),
    ("no 3D view", "g._r=g.render;g.render=()=>{}", "g.render=g._r"),
    ("no simulation", "g._s=g.simStep;g.simStep=()=>{}", "g.simStep=g._s"),
    ("no world update", "g.world._u=g.world.update;g.world.update=()=>{}", "g.world.update=g.world._u"),
    (
      "no lights", "g._a=g.world.airportMeshes.map(a=>[a,a.updateLights]);g._a.forEach(a=>a[0].updateLights=()=>{})",
      "g._a.forEach(a=>a[0].updateLights=a[1])"
    ),
  ]

  // flies on without pictures until 3,000 ft above ground on the way
  private static let flyToClimb = """
    (() => {
      const g = __jl.game, { render } = g, { draw } = g.hud, map = g.minimap.draw, request = requestAnimationFrame;
      g.render = g.hud.draw = g.minimap.draw = () => {};
      globalThis.requestAnimationFrame = () => 0;
      const start = g.last;
      let t = start, n = 0;
      while ((g.mission.phase !== 'ENROUTE' || g.ac.agl < 3000) && n++ < 20000) {
        t += 30;
        g.timeScale = 4;
        g.nextFrameT = undefined;
        __timers();
        g.frame(t);
      }
      globalThis.requestAnimationFrame = request;
      Object.assign(g, { render, timeScale: 1, last: start, nextFrameT: undefined });
      g.hud.draw = draw;
      g.minimap.draw = map;
      return [n, g.mission.phase, g.state, g.paused, Math.round(g.mission.t), Math.round(g.ac.agl)].join(' ');
    })()
    """
}

private struct ProcessorTime {
  let all: Double, main: Double  // s

  static var now: ProcessorTime {
    var usage = rusage()
    getrusage(RUSAGE_SELF, &usage)
    let seconds = { (time: timeval) in Double(time.tv_sec) + Double(time.tv_usec) / 1e6 }
    return ProcessorTime(
      all: seconds(usage.ru_utime) + seconds(usage.ru_stime),
      main: Double(clock_gettime_nsec_np(CLOCK_THREAD_CPUTIME_ID)) / 1e9)
  }
}
