// --test: runs a script of tests/ after the game is loaded; it ends the program itself.
import AppKit

func runTestScript(_ path: String) -> Never {
  Screen.useSizeFromOptions()
  if Options.hasPages {
    NSApplication.shared.setActivationPolicy(.prohibited)
    startPages(NSRect(x: 0, y: 0, width: Screen.width, height: Screen.height))
  }
  loadGame()
  let script = try! String(contentsOfFile: path, encoding: .utf8)
  engine.evaluateScript(
    """
    globalThis.__run = (async () => {
    \(script)
    })().then(
      () => { __native.log('done'); __native.exit(0); },
      (e) => { __native.log('TEST FAILED ' + (e && e.message) + '\\n' + (e && e.stack)); __native.exit(1); })
    """)
  var turn = 0
  while true {
    turn += 1
    let timers = autoreleasepool { callGame("__timers").toInt32() }
    if pages != nil {
      autoreleasepool { RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.0005)) }
      continue
    }
    if timers == 0 { usleep(500) }
    if turn % 40 == 0 {  // lets the script engine report what it has let go
      autoreleasepool { _ = RunLoop.main.run(mode: .default, before: Date()) }
    }
  }
}
