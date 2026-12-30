import AppKit

func makeMainMenu() -> NSMenu {
  let app = NSMenu()
  app.addItem(withTitle: "Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
  app.addItem(.separator())
  app.addItem(withTitle: "Quit JETLINE", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")

  let edit = NSMenu(title: "Edit")
  edit.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
  edit.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
  edit.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
  edit.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")

  let menu = NSMenu()
  for submenu in [app, edit] {
    let item = NSMenuItem()
    item.submenu = submenu
    menu.addItem(item)
  }
  return menu
}
