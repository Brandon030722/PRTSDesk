import AppKit
import WebKit

// Use window rectangles once to clear a neighboring Window Seat widget. Never
// capture pixels, inspect titles, follow the active app, or reposition another app.
enum CornerSpace {
  static func landing(in screen: NSRect, size: NSSize, avoiding seats: [NSRect]) -> NSPoint {
    var panel = NSRect(
      origin: NSPoint(x: screen.maxX - size.width - 22, y: screen.minY + 21), size: size)
    let gap: CGFloat = 15
    for seat in seats.sorted(by: { $0.maxY < $1.maxY }) {
      guard seat.height > 15, seat.height <= 320, seat.width > 80,
        seat.insetBy(dx: -gap, dy: -gap).intersects(panel),
        seat.maxY + gap + size.height <= screen.maxY - 5
      else { continue }
      panel.origin.y = seat.maxY + gap
    }
    return bounded(panel.origin, size: size, in: screen)
  }
  static func adjacentSeats() -> [NSRect] {
    let owners = Set(
      NSRunningApplication.runningApplications(withBundleIdentifier: "studio.windowseat.local").map(
        \.processIdentifier))
    guard !owners.isEmpty, let top = NSScreen.screens.first?.frame.maxY,
      let rows = CGWindowListCopyWindowInfo(
        [.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]]
    else { return [] }
    return rows.compactMap { row in
      guard let pid = row[kCGWindowOwnerPID as String] as? Int32, owners.contains(pid),
        let box = row[kCGWindowBounds as String] as? [String: NSNumber],
        let x = box["X"], let y = box["Y"], let width = box["Width"], let height = box["Height"]
      else { return nil }
      return NSRect(
        x: x.doubleValue, y: top - y.doubleValue - height.doubleValue, width: width.doubleValue,
        height: height.doubleValue)
    }
  }
}
extension Controller {
  func placeHUD(forceReset: Bool = false) {
    defer { syncOffice() }
    if forceReset {
      quickPanel.tuck(false)
      hideSlip(false)
    }
    guard let f = (NSScreen.main ?? NSScreen.screens.first)?.visibleFrame else { return }
    let p: NSPoint
    if isTesting {
      p = NSPoint(x: f.midX - 165, y: f.midY - 460)
    } else if !forceReset, let last = UserDefaults.standard.string(forKey: "dockLocation"),
      let target = screenAt(NSPointFromString(last))
    {
      p = bounded(NSPointFromString(last), size: hud.frame.size, in: target.visibleFrame)
    } else {
      p = CornerSpace.landing(
        in: f, size: hud.frame.size, avoiding: forceReset ? [] : CornerSpace.adjacentSeats())
    }
    hud.setFrameOrigin(bounded(p, size: hud.frame.size, in: screenAt(p)?.visibleFrame ?? f))
    hudPlaced = true
    if forceReset { remember() }
  }
  func remember() {
    if !isTesting, hudPlaced {
      let point = NSStringFromPoint(hud.frame.origin)
      if UserDefaults.standard.string(forKey: "dockLocation") != point {
        UserDefaults.standard.set(point, forKey: "dockLocation")
      }
    }
  }
  func resizeHUD(animate: Bool) {
    let p = store.prefs
    let zoom = [0.86, 1.0, 1.2][min(2, max(0, integer(p["scale"])))]
    let mini = enabled(p["compact"])
    let size = NSSize(
      width: ceil((mini ? 148 : 296) * zoom), height: ceil((mini ? 52 : 68) * zoom))
    let before = hud.frame
    hud.level = enabled(p["top"]) ? .floating : .normal
    if fold.active {
      if still || hidden || zoom != hoverScale || !animate {
        fold.target = mini
        finishFold(fold.sequence)
      } else {
        if fold.target != mini && fold.lastT == 0 { settleFold(mini) }
        return
      }
    } else if readyHUD && mini != previousMini && zoom == hoverScale && animate && !still && !hidden
    {
      settleFold(mini)
      return
    }
    if before.size != size || !animate {
      let f = (hud.screen ?? NSScreen.main)?.visibleFrame ?? before
      var pos = NSPoint(
        x: before.midX > f.midX ? before.maxX - size.width : before.minX, y: before.minY)
      pos = bounded(pos, size: size, in: f)
      let oldCenter = NSPoint(
        x: before.minX + hoverScale * (previousMini ? 31 : 50),
        y: before.minY + hoverScale * (previousMini ? 29 : 45))
      hud.setFrame(.init(origin: pos, size: size), display: false)
      hudView.resize(size, zoom: zoom, mini: mini)
      if animate && !still && !hidden {
        let newCenter = NSPoint(
          x: pos.x + zoom * (mini ? 31 : 50), y: pos.y + zoom * (mini ? 29 : 45))
        let dx = max(-33, min(33, oldCenter.x - newCenter.x))
        let change = CASpringAnimation(keyPath: "transform.translation.x")
        change.mass = 0.84
        change.stiffness = 330
        change.damping = 27
        change.fromValue = dx
        change.toValue = 0
        change.duration = 0.38
        hudView.layer?.add(change, forKey: "settle")
      }
      hoverScale = zoom
      previousMini = mini
      if animate { remember() }
    }
  }
  func position(_ p: NSPoint, release: Bool, dx: CGFloat, pointer: NSPoint) {
    quickPanel.tuck(false)
    hideSlip(false)
    guard let f = (screenAt(pointer) ?? hud.screen ?? NSScreen.main)?.visibleFrame
    else { return }
    var target = bounded(p, size: hud.frame.size, in: f, margin: 3)
    if release {
      let gap: CGFloat = 12
      if target.x < f.minX + 32 { target.x = f.minX + gap }
      if target.x + hud.frame.width > f.maxX - 32 { target.x = f.maxX - hud.frame.width - gap }
      if target.y < f.minY + 32 { target.y = f.minY + gap }
      if target.y + hud.frame.height > f.maxY - 32 { target.y = f.maxY - hud.frame.height - gap }
    }
    target.x = target.x.rounded()
    target.y = target.y.rounded()
    hud.setFrameOrigin(target)
    syncOffice()
    let t = ProcessInfo.processInfo.systemUptime
    if readyHUD && (release || t - hudLastDrag > 1 / 65) {
      hudLastDrag = t
      hudWeb.tell("window.DockView.moving(on,dx)", args: ["on": !release, "dx": dx])
    }
    if release { remember() }
  }
  func layoutWork() {
    guard let f = (hud.screen ?? NSScreen.main)?.visibleFrame else { return }
    let size = NSSize(width: min(1032, f.width - 28), height: min(686, f.height - 28))
    let zoom = min(1, min(size.width / 789, size.height / 559))
    if work.frame.size != size { work.setContentSize(size) }
    if let w = deskWeb, abs(w.pageZoom - zoom) > 0.001 { w.pageZoom = zoom }
    let anchor = hud.frame
    let bottom = anchor.maxY + 10
    let preferDown = bottom + size.height > f.maxY - 5 && anchor.minY - size.height > f.minY + 4
    let x = anchor.midX > f.midX ? anchor.maxX - size.width : anchor.minX
    let y = preferDown ? anchor.minY - size.height - 10 : bottom
    let point = bounded(NSPoint(x: x, y: y), size: size, in: f, margin: 12)
    deskOrigin = .init(x: point.x.rounded(), y: point.y.rounded())
  }
  func openDesk(_ tab: String = "home") {
    quickPanel.tuck(false)
    if hidden { restoreHUD() }
    hideSlip(false)
    pendingTab = tab
    deskRequested = true
    syncOffice()
    standbyTimer?.invalidate()
    standbyTimer = nil
    if deskWeb == nil { createDesk() }
    if readyDesk { showWork() }
  }
  func showWork() {
    guard deskRequested, readyDesk else { return }
    let tab = pendingTab ?? "home"
    pendingTab = nil
    if !work.isVisible || !presented { layoutWork() }
    pulse(forOpening: true)
    sendDesk(store.frame, full: true, nav: tab) { [weak self] in
      guard let self = self, self.deskRequested else { return }
      if !self.presented {
        self.presented = true
        let dx: CGFloat =
          self.hud.frame.midX >= self.deskOrigin.x + self.work.frame.width / 2 ? 12 : -12
        self.drawer.run(
          self.work, origin: self.deskOrigin,
          offset: .init(x: dx, y: self.hud.frame.midY < self.deskOrigin.y ? -24 : 19), show: true,
          still: self.still)
      }
      self.refreshTimer()
      #if QA
        self.work.orderFrontRegardless()
      #else
        self.work.makeKeyAndOrderFront(nil)
      #endif
    }
  }
  func closeDesk() {
    guard !modalShowing, deskRequested || presented else { return }
    deskRequested = false
    syncOffice()
    presented = false
    pendingTab = nil
    deskWeb?.tell("window.DutyView.visible(false)")
    if work.isVisible {
      deskOrigin = work.frame.origin
      drawer.run(
        work, origin: deskOrigin,
        offset: .init(x: 8, y: hud.frame.midY < work.frame.minY ? -19 : 17), show: false,
        still: still)
    }
    refreshTimer()
  }
  // Keep the desk and unsaved form fields open while copying from another window.
  func windowDidMove(_ notification: Notification) {
    if let w = notification.object as? NSWindow, w === work, work.isKeyWindow,
      NSApp.currentEvent?.type == .leftMouseDragged
    {
      deskOrigin = w.frame.origin
    }
  }
  func restoreHUD() {
    hidden = false
    hud.ignoresMouseEvents = false
    hud.orderFrontRegardless()
    if readyHUD { hudWeb.tell("window.DockView.dockVisibility(true)") }
    pulse(force: true)
  }
  func hideHUD() {
    closeDesk()
    quickPanel.tuck(false)
    hideSlip(false)
    hidden = true
    hud.orderOut(nil)
    syncOffice()
    if readyHUD { hudWeb.tell("window.DockView.dockVisibility(false)") }
  }
  func announce(_ item: Map) {
    guard !hidden, hud.isVisible, !hud.ignoresMouseEvents, !deskRequested, !hud.dragging,
      !(quickPanel.shown && !quickPanel.isToast)
    else { return }
    dismissTimer?.invalidate()
    let pack: Map = [
      "id": integer(item["id"]),
      "name": string(item["title"]),
      "kind": "新来信",
      "text": string(item["text"]),
      "toast": true,
    ]
    quickPanel.rev = integer(store.frame["version"])
    quickPanel.refresh(pack, anchor: hud, bounds: dockBounds, reduced: still, animate: true)
    let timer = Timer(timeInterval: SlipView.lifetime, repeats: false) { [weak self] _ in
      MainActor.assumeIsolated { self?.hideSlip() }
    }
    dismissTimer = timer
    RunLoop.main.add(timer, forMode: .common)
  }
  func hideSlip(_ animate: Bool = true) {
    dismissTimer?.invalidate()
    dismissTimer = nil
    if quickPanel.shown && quickPanel.isToast {
      quickPanel.tuck(animate && !still)
    }
  }
  func pickImage() {
    guard !isTesting, !modalShowing, deskRequested else { return }
    let panel = NSOpenPanel()
    panel.title = "选择要发送的图片"
    panel.canChooseFiles = true
    panel.canChooseDirectories = false
    panel.allowsMultipleSelection = false
    panel.allowedContentTypes = [.image]
    modalShowing = true
    panel.beginSheetModal(for: work) { [weak self] response in
      guard let self = self else { return }
      self.modalShowing = false
      guard response == .OK, let url = panel.url else { return }
      do {
        let raw = try Data(contentsOf: url)
        let item = try self.media.stage(raw)
        self.deskWeb?.tell(
          "window.DutyView.attachImage(item)",
          args: ["item": ["token": item.token, "preview": item.previewURL, "w": item.w, "h": item.h]])
      } catch {
        let msg = (error as? MediaError)?.message ?? MediaError.invalidImage.message
        self.deskWeb?.tell("window.DutyView.toast(m)", args: ["m": msg])
      }
    }
  }
  func saveMediaImage(_ id: String) {
    guard !isTesting, !modalShowing, let src = media.fileURL(for: id) else { return }
    let saver = NSSavePanel()
    saver.nameFieldStringValue = "博士值班室-图片.jpg"
    saver.title = "保存图片到本机"
    saver.canCreateDirectories = true
    modalShowing = true
    saver.beginSheetModal(for: work) { [weak self] response in
      guard let self = self else { return }
      self.modalShowing = false
      guard response == .OK, let target = saver.url else { return }
      do {
        let data = try Data(contentsOf: src)
        try data.write(to: target, options: .atomic)
        self.deskWeb?.tell("window.DutyView.toast('图片已保存到所选位置。')")
      } catch {
        self.deskWeb?.tell("window.DutyView.toast('未能保存图片到这个位置，请重新选择。')")
      }
    }
  }
  func exportLog(book: Int? = nil) {
    guard !isTesting, !modalShowing else { return }
    let content: String
    if let book = book {
      guard let lines = store.bookText(book) else {
        deskWeb.tell("window.DutyView.toast('这页还没有装订。')")
        return
      }
      content = lines
    } else {
      content = store.exportText()
    }
    let saver = NSSavePanel()
    saver.nameFieldStringValue = book.map { "办公室周记-第\($0)班.md" } ?? "博士值班室-专注记录.md"
    saver.title = "导出到本机"
    saver.canCreateDirectories = true
    modalShowing = true
    saver.beginSheetModal(for: work) { [weak self] response in
      guard let self = self else { return }
      self.modalShowing = false
      guard response == .OK, let target = saver.url else { return }
      do {
        try content.write(to: target, atomically: true, encoding: .utf8)
        self.deskWeb.tell("window.DutyView.toast('已导出到所选位置。')")
      } catch { self.deskWeb.tell("window.DutyView.toast('未能写入这个位置，请重新选择。')") }
    }
  }
}
