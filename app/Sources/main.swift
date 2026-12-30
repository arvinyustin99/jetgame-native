// JETLINE for Mac: runs the game's own JavaScript without a browser, draws with Metal.
//   Jetline                                         the game in a window
//   Jetline --test script.js [--size WxHxS] [--out folder]   no window: runs a script, pictures go to the folder
//   Jetline --windowtest | --cputest                the window's code, the processor use; nothing on the screen
import AppKit

setvbuf(stdout, nil, _IOLBF, 0)
_ = startTime
defineNativeFunctions()

if let script = Options.testScript {
  runTestScript(script)
} else if Options.isWindowTest {
  runWindowTest()
} else if Options.isProcessorTest {
  runProcessorTest()
} else {
  let application = NSApplication.shared, delegate = AppDelegate()
  application.setActivationPolicy(.regular)
  application.delegate = delegate
  application.mainMenu = makeMainMenu()
  application.run()
}
