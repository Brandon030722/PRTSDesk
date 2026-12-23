import AppKit

extension Controller {
  func installMenus() {
    let menu = NSMenu()
    let edit = NSMenu()
    let root = NSMenuItem()
    menu.addItem(root)
    root.submenu = edit
    for (name, sel, key) in [
      ("剪切", "cut:", "x"), ("复制", "copy:", "c"), ("粘贴", "paste:", "v"), ("全选", "selectAll:", "a"),
      ("撤销", "undo:", "z"),
    ] {
      edit.addItem(withTitle: name, action: NSSelectorFromString(sel), keyEquivalent: key)
    }
    NSApp.mainMenu = menu
    if isTesting { return }
    let icon = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
    let image =
      NSImage(systemSymbolName: "diamond.inset.filled", accessibilityDescription: "博士值班室")
      ?? NSImage(systemSymbolName: "diamond", accessibilityDescription: "博士值班室")
    image?.isTemplate = true
    icon.button?.image = image
    let list = NSMenu()
    list.delegate = self
    icon.menu = list
    indicator = icon
  }
  func menu() -> NSMenu {
    let m = NSMenu()
    menuNeedsUpdate(m)
    return m
  }
  func menuNeedsUpdate(_ menu: NSMenu) {
    menu.removeAllItems()
    let p = store.prefs
    func append(_ title: String, _ route: String? = nil, _ on: Bool = false) {
      let i = NSMenuItem(
        title: title, action: route == nil ? nil : #selector(command(_:)), keyEquivalent: "")
      i.target = self
      i.representedObject = route
      if on { i.state = .on }
      menu.addItem(i)
    }
    let remaining = integer(store.frame["left"])
    append(
      "博士值班室　" + string(store.frame["subtitle"]) + " "
        + String(format: "%02d:%02d", remaining / 60, remaining % 60))
    if string(store.frame["state"]) == "idle" {
      append("直接开始 · \(integer(p["minutes"])) 分钟", "begin")
    }
    append("打开值班台", "home")
    append("查看通讯" + (enabled(p["privacy"]) ? "" : "　\(integer(store.frame["unread"])) 未读"), "mail")
    if store.live {
      append(store.isPaused ? "继续计时" : "暂停计时", "toggle")
      if ["active", "paused"].contains(string(store.frame["state"])) {
        let active = store.snapshot()["active"] as? Map
        let hushed = number(active?["hush"]) > number(active?["elapsed"])
        append("本班不再冒泡", "quiet", hushed)
      }
    }
    menu.addItem(.separator())
    append(hidden ? "显示终端" : "隐藏终端", "visibility")
    append("桌角坐桌阿米娅", "loft", enabled(p["loft"]))
    append("只留时间与挂件", "compact", enabled(p["compact"]))
    append("保持置顶", "top", enabled(p["top"]))
    append("鼠标穿透", "pass", hud.ignoresMouseEvents)
    append("桌角隐私", "privacy", enabled(p["privacy"]))
    append("终端复位到右下角", "reset")
    menu.addItem(.separator())
    append("偏好设置和帮助…", "prefs")
    append("退出博士值班室", "quit")
  }
  @objc func command(_ sender: NSMenuItem) {
    guard let kind = sender.representedObject as? String else { return }
    switch kind {
    case "home", "mail", "prefs":
      restoreHUD()
      openDesk(kind)
    case "begin": quickAction("begin")
    case "toggle": pulse(["type": "toggle"])
    case "quiet":
      let active = store.snapshot()["active"] as? Map
      let on = number(active?["hush"]) > number(active?["elapsed"])
      pulse(["type": "quiet", "value": on ? "" : "all"])
    case "compact", "top", "privacy", "loft":
      pulse(["type": "pref", "key": kind, "value": !enabled(store.prefs[kind])])
    case "visibility": if hidden { restoreHUD() } else { hideHUD() }
    case "pass":
      if hidden || hud.ignoresMouseEvents {
        restoreHUD()
      } else {
        quickPanel.tuck(false)
        hideSlip(false)
        hud.ignoresMouseEvents = true
        syncOffice()
      }
    case "reset":
      restoreHUD()
      placeHUD(forceReset: true)
    case "quit": NSApp.terminate(nil)
    default: break
    }
  }
}
