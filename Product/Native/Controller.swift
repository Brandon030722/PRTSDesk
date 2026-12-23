import AppKit
import QuartzCore
import WebKit

let bundleID = "studio.prtsdesk.local"
#if QA
  let isTesting = true
#else
  let isTesting = false
#endif

@MainActor
final class Controller: NSObject, NSApplicationDelegate, NSMenuDelegate, WKScriptMessageHandler,
  WKNavigationDelegate, NSWindowDelegate
{
  var store: Store!
  var link: Link!
  var media: MediaVault!
  let hud = RadioPanel(
    contentRect: NSRect(x: 0, y: 0, width: 296, height: 68),
    styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
  let loft = SimplePanel(
    contentRect: NSRect(x: 0, y: 0, width: 296, height: 140),
    styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
  var loftWeb: WebSurface!
  var loftReady = false
  var officeStamp: NSDictionary?
  let work = WorkPanel(
    contentRect: NSRect(x: 0, y: 0, width: 1024, height: 682),
    styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
  let slip = SimplePanel(
    contentRect: NSRect(x: 0, y: 0, width: 318, height: 61),
    styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
  let quickPanel = QuickWindow(
    contentRect: NSRect(x: 0, y: 0, width: 323, height: 200),
    styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
  let bubble = SlipView(frame: NSRect(x: 0, y: 0, width: 318, height: 61))
  let fold = FoldControl()
  let drawer = Reveal(), envelope = Reveal()
  var indicator: NSStatusItem?
  var deskWeb: WebSurface!
  var hudWeb: WebSurface!
  var hudView: SceneCard!
  var readyHUD = false, readyDesk = false, deskRequested = false, presented = false
  var pendingTab: String?
  var hudVersion = 0, deskVersion = 0
  var timer: Timer?, dismissTimer: Timer?, standbyTimer: Timer?
  var deskOrigin = NSZeroPoint, slipOrigin = NSZeroPoint
  var hudLastDrag = 0.0
  var hudPlaced = false, hidden = false
  var hoverScale: CGFloat = 1
  var previousMini = false, lastLevel = true
  var modalShowing = false
  var reloaded = false
  var launched = false
  var still: Bool {
    integer(store.prefs["motion"]) == 0 || NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
  }
  var storageURL: URL {
    #if QA
      return FileManager.default.temporaryDirectory.appendingPathComponent(
        "PRTSDesk-QA-" + String(ProcessInfo.processInfo.processIdentifier), isDirectory: true)
    #else
      return FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("PRTSDesk", isDirectory: true)
    #endif
  }
  func applicationDidFinishLaunching(_ notification: Notification) {
    if !isTesting,
      let other = NSRunningApplication.runningApplications(withBundleIdentifier: bundleID).first(
        where: { $0.processIdentifier != ProcessInfo.processInfo.processIdentifier })
    {
      DistributedNotificationCenter.default().postNotificationName(
        .init(bundleID + ".reveal"), object: nil, userInfo: nil, deliverImmediately: true)
      other.activate(options: [])
      NSApp.terminate(nil)
      return
    }
    do {
      store = try Store(root: storageURL)
      #if !QA
        if let flag = CommandLine.arguments.first(where: { $0.hasPrefix("--resume-shift=") }),
          let id = Int(flag.dropFirst("--resume-shift=".count)), id > 0 {
          resumeShift(id)
        }
      #endif
      link = Link(root: storageURL, simulated: isTesting)
      media = MediaVault(root: storageURL)
      media.sweep(keeping: MediaVault.liveMediaIDs(from: store.snapshot()))
    } catch {
      if !isTesting {
        let alert = NSAlert()
        alert.messageText = "博士值班室暂时无法启动"
        alert.informativeText = "未能安全读取应用资源或本地存档。已有文件没有被覆盖。\n" + storageURL.path
        alert.addButton(withTitle: "在访达中查看")
        alert.addButton(withTitle: "退出")
        if alert.runModal() == .alertFirstButtonReturn { NSWorkspace.shared.open(storageURL) }
      }
      #if QA
        print("QA START FAILURE", error)
        exit(1)
      #else
        NSApp.terminate(nil)
        return
      #endif
    }
    applyStyle(quickPanel, "桌边回信", shared: true)
    quickPanel.action = { [weak self] id in self?.quickAction(id) }
    quickPanel.onChange = { [weak self] in
      guard let self = self else { return }
      if !self.quickPanel.shown {
        self.dismissTimer?.invalidate()
        self.dismissTimer = nil
      }
      self.syncOffice()
    }
    applyStyle(hud, "桌角终端", shared: true)
    applyStyle(work, "值班台", shared: false)
    applyStyle(slip, "来信", shared: true)
    slip.ignoresMouseEvents = true
    slip.contentView = bubble
    hud.pendant = { _ in false }
    hud.tug = { [weak self] dx, end in self?.foldGesture(dx, end) }
    hud.moved = { [weak self] p, finished, dx, pointer in
      self?.position(p, release: finished, dx: dx, pointer: pointer)
    }
    hud.menuBuilder = { [weak self] in self?.menu() ?? NSMenu() }
    work.onClose = { [weak self] in self?.closeDesk() }
    work.delegate = self
    installMenus()
    createRadio()
    createOffice()
    placeHUD()
    resizeHUD(animate: false)
    NSWorkspace.shared.notificationCenter.addObserver(
      self, selector: #selector(sleep), name: NSWorkspace.willSleepNotification, object: nil)
    NSWorkspace.shared.notificationCenter.addObserver(
      self, selector: #selector(displaySettings),
      name: NSWorkspace.accessibilityDisplayOptionsDidChangeNotification, object: nil)
    NotificationCenter.default.addObserver(
      self, selector: #selector(screens), name: NSApplication.didChangeScreenParametersNotification,
      object: nil)
    if !isTesting {
      DistributedNotificationCenter.default().addObserver(
        self, selector: #selector(locked), name: NSNotification.Name("com.apple.screenIsLocked"),
        object: nil)
      DistributedNotificationCenter.default().addObserver(
        self, selector: #selector(reopen), name: NSNotification.Name(bundleID + ".reveal"),
        object: nil)
    }
    launched = true
    #if QA
      store.mockedDate = Date().timeIntervalSince1970 * 1000
    #endif
    pulse()
  }
  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool
  {
    reopen()
    return true
  }
  func applicationWillTerminate(_ notification: Notification) {
    guard launched else { return }
    timer?.invalidate()
    dismissTimer?.invalidate()
    hideSlip(false)
    if store.live && !store.isPaused { store.advance(["type": "suspend", "value": "quit"]) }
    store.persist()
    remember()
  }
  @objc func reopen() {
    guard launched else { return }
    restoreHUD()
    if deskRequested && presented { work.makeKeyAndOrderFront(nil) } else { openDesk("home") }
  }
  @objc func sleep() {
    guard launched else { return }
    quickPanel.tuck(false)
    hideSlip(false)
    pulse(["type": "suspend", "value": "sleep"])
  }
  @objc func locked() {
    quickPanel.tuck(false)
    if modalShowing, let sheet = work.attachedSheet {
      work.endSheet(sheet, returnCode: .cancel)
      modalShowing = false
    }
    closeDesk()
    if enabled(store.prefs["lock"]) { sleep() } else { hideSlip(false) }
  }
  @objc func displaySettings() { pulse(force: true) }
  @objc func screens() {
    guard hudPlaced else { return }
    quickPanel.tuck(false)
    hideSlip(false)
    if let f = (hud.screen ?? NSScreen.main)?.visibleFrame {
      hud.setFrameOrigin(bounded(hud.frame.origin, size: hud.frame.size, in: f))
    }
    if deskRequested {
      layoutWork()
      work.setFrameOrigin(deskOrigin)
    }
    syncOffice()
    remember()
  }
  func surface(_ size: NSSize, allowMedia: Bool = false) -> WebSurface {
    let cfg = WKWebViewConfiguration()
    cfg.websiteDataStore = .nonPersistent()
    cfg.preferences.javaScriptCanOpenWindowsAutomatically = false
    cfg.userContentController.add(self, name: "desk")
    if allowMedia, let media = media {
      cfg.setURLSchemeHandler(MediaSchemeHandler(mediaDir: media.dir), forURLScheme: "prts-media")
    }
    let web = WebSurface(frame: .init(origin: .zero, size: size), configuration: cfg)
    web.navigationDelegate = self
    web.allowsBackForwardNavigationGestures = false
    web.allowsMagnification = false
    return web
  }
  func load(_ view: WebSurface, _ file: String) {
    let path = resourceDir.appendingPathComponent(file + ".html")
    view.loadFileURL(path, allowingReadAccessTo: resourceDir)
  }
  func createRadio() {
    hudWeb = surface(hud.frame.size)
    hudView = SceneCard(size: hud.frame.size, web: hudWeb, glass: true)
    hud.contentView = hudView
    load(hudWeb, "hud")
  }
  func createDesk() {
    deskWeb = surface(work.frame.size, allowMedia: true)
    deskWeb.onPasteImage = { [weak self] in
      guard let self = self, self.deskRequested, !self.modalShowing,
        let raw = MediaVault.readPasteboardImage()
      else { return false }
      Task { @MainActor in
        let canAccept =
          (try? await self.deskWeb.evaluateJavaScript("window.DutyView.canAttachImage()")) as? Bool
          ?? false
        guard canAccept else { return }
        do {
          let item = try self.media.stage(raw)
          self.deskWeb?.tell(
            "window.DutyView.attachImage(item)",
            args: [
              "item": [
                "token": item.token, "preview": item.previewURL, "w": item.w, "h": item.h,
              ]
            ])
        } catch {
          let msg = (error as? MediaError)?.message ?? MediaError.invalidImage.message
          self.deskWeb?.tell("window.DutyView.toast(m)", args: ["m": msg])
        }
      }
      return true
    }
    let view = SceneCard(size: work.frame.size, web: deskWeb, glass: false)
    work.contentView = view
    load(deskWeb, "desk")
  }
  func webView(
    _ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
    decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
  ) {
    guard let url = action.request.url, url.isFileURL,
      url.deletingLastPathComponent().standardizedFileURL.path
        == resourceDir.standardizedFileURL.path,
      url.lastPathComponent == (webView === hudWeb ? "hud.html" : webView === loftWeb ? "office.html" : "desk.html"),
      action.targetFrame?.isMainFrame == true
    else {
      decisionHandler(.cancel)
      return
    }
    decisionHandler(.allow)
  }
  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    if webView === loftWeb {
      loftReady = false
      syncOffice()
      load(loftWeb, "office")
    } else if webView === hudWeb {
      readyHUD = false
      load(hudWeb, "hud")
    } else if webView === deskWeb {
      readyDesk = false
      pendingTab = "home"
      load(deskWeb, "desk")
    }
  }
  func userContentController(_ u: WKUserContentController, didReceive message: WKScriptMessage) {
    guard message.frameInfo.isMainFrame, message.frameInfo.request.url?.isFileURL == true,
      let cmd = message.body as? Map, let kind = cmd["type"] as? String
    else { return }
    if message.webView === loftWeb {
      officeCommand(cmd)
      return
    }
    let radio = message.webView === hudWeb
    if radio && kind == "folded" {
      finishFold(integer(cmd["id"]))
      return
    }
    if radio && kind == "readyHUD" {
      if !readyHUD {
        readyHUD = true
        pulse(force: true)
        if !hidden { hud.orderFrontRegardless() }
        syncOffice()
        #if QA
          beginTesting()
        #else
          if !store.warning.isEmpty { openDesk("home") }
        #endif
      }
      return
    }
    if !radio && message.webView === deskWeb && kind == "readyDesk" {
      readyDesk = true
      if deskRequested { showWork() }
      return
    }
    if radio {
      guard !hud.dragging, ProcessInfo.processInfo.systemUptime >= hud.suppressUntil,
        ["pref", "open", "toggle", "menu", "quick"].contains(kind),
        kind != "pref" || string(cmd["key"]) == "compact"
      else { return }
    } else if message.webView !== deskWeb {
      return
    }
    switch kind {
    case "quick":
      if quickPanel.shown && quickPanel.isToast {
        quick(quickPanel.mailID)
      } else if quickPanel.shown {
        quickPanel.tuck(!still)
      } else {
        quick()
      }
    case "open":
      // Returning via the corner after a copy must not navigate away from the form.
      if deskRequested && presented && string(cmd["value"]) == "home" {
        work.makeKeyAndOrderFront(nil)
      } else {
        openDesk(string(cmd["value"]))
      }
    case "hideDesk": closeDesk()
    case "moveWindow":
      if let ev = NSApp.currentEvent, ev.type == .leftMouseDown && ev.window === work {
        work.performDrag(with: ev)
      }
    case "menu": menu().popUp(positioning: nil, at: NSEvent.mouseLocation, in: nil)
    case "storage": if !isTesting { NSWorkspace.shared.open(store.root) }
    case "reset":
      placeHUD(forceReset: true)
      restoreHUD()
    case "passthrough":
      quickPanel.tuck(false)
      closeDesk()
      hud.ignoresMouseEvents = true
      syncOffice()
      hideSlip(false)
    case "export": exportLog()
    case "exportBook": exportLog(book: integer(cmd["id"]))
    case "pickImage": pickImage()
    case "stageImage":
      let b64 = string(cmd["value"])
      if let raw = Data(base64Encoded: b64) {
        do {
          let item = try media.stage(raw)
          deskWeb?.tell(
            "window.DutyView.attachImage(item)",
            args: [
              "item": [
                "token": item.token, "preview": item.previewURL, "w": item.w, "h": item.h,
              ]
            ])
        } catch {
          let msg = (error as? MediaError)?.message ?? MediaError.invalidImage.message
          deskWeb?.tell("window.DutyView.toast(m)", args: ["m": msg])
        }
      }
    case "discardImage":
      media.discard(string(cmd["value"]))
    case "saveImage":
      saveMediaImage(string(cmd["value"]))
    case "copyImage":
      let ok = media.copyToPasteboard(id: string(cmd["value"]))
      deskWeb?.tell("window.DutyView.toast(m)", args: ["m": ok ? "图片已复制到剪贴板。" : "未能复制这张图片。"])
    case "apiArchive", "stopArchive", "apiLife", "apiSave", "apiForget", "apiSend", "apiImagine", "apiCompress", "apiTest":
      link.handle(
        cmd, store: store, media: media,
        notify: { [weak self] packet in
          self?.deskWeb?.tell("window.DutyView.apiResponse(packet)", args: ["packet": packet])
        }, append: { [weak self] message in self?.pulse(message) })
    case "eraseOnline":
      pulse(cmd)
      media.sweep(keeping: MediaVault.liveMediaIDs(from: store.snapshot()))
    case "start":
      pulse(cmd)
      if store.live {
        if readyHUD { hudWeb.tell("window.DockView.motion('wave')") }
        #if !QA
          closeDesk()
        #endif
      }
    case "promise", "greet", "forgetLife", "forgetChat", "followPlan", "direct", "relationship", "pref", "setRoute", "toggle", "extend", "stop", "accept", "rest", "stopRest", "quiet",
      "openMail", "reply", "visit", "care", "invite", "album", "buddy", "star", "mute", "addWork",
      "chooseWork",
      "checkWork", "editWork", "removeWork", "journal", "keep", "pin", "readAll":
      pulse(cmd)
    default: break
    }
  }
  func refreshTimer() {
    let run = store.live && !store.isPaused
    let wanted: Double = run ? 1 : deskRequested ? 15 : 60
    if timer?.timeInterval == wanted { return }
    timer?.invalidate()
    let t = Timer(timeInterval: wanted, repeats: true) { [weak self] _ in
      MainActor.assumeIsolated { self?.pulse() }
    }
    t.fireDate = Date().addingTimeInterval(wanted)
    t.tolerance = run ? 0.04 : 0.6
    RunLoop.main.add(t, forMode: .common)
    timer = t
  }
  func pulse(_ cmd: Map = [:], force: Bool = false, jump: Double? = nil, forOpening: Bool = false) {
    _ = store.js("enableLifeAPI", [link.autoEnabled])
    var f = store.advance(cmd, jump: jump)
    let v = integer(f["version"])
    let p = store.prefs
    f["reduce"] = NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
    if enabled(f["quiet"]) || enabled(p["privacy"]) || store.isPaused || enabled(p["compact"])
      || integer(p["peeks"]) == 0 || cmd["type"] as? String == "openMail"
    {
      hideSlip()
    }
    if !hud.dragging && (v != hudVersion || force) { resizeHUD(animate: !force) }
    syncOffice()
    for e in f["events"] as? [Map] ?? [] {
      switch string(e["kind"]) {
      case "ambient":
        link.overheard(
          e, store: store,
          notify: { [weak self] packet in
            self?.deskWeb?.tell("window.DutyView.apiResponse(packet)", args: ["packet": packet])
          }, append: { [weak self] message in self?.pulse(message) })
      case "peek": announce(e)
      case "restDone", "done":
        hideSlip()
        quickPanel.tuck(!still)
        if !isTesting && enabled(p["chime"]) { NSSound(named: "Tink")?.play() }
      default: break
      }
    }
    if readyHUD && !hidden && (force || store.live || v != hudVersion) {
      hudVersion = v
      hudWeb.tell("window.DockView.update(f)", args: ["f": f])
    }
    if quickPanel.shown && !quickPanel.isToast && quickPanel.rev != v {
      if enabled(p["privacy"]) || enabled(p["compact"]) || hidden {
        quickPanel.tuck(false)
      } else {
        quick(quickPanel.mailID)
      }
    } else if quickPanel.shown && (quickPanel.rev != v || force) {
      if enabled(p["privacy"]) || enabled(p["compact"]) || hidden {
        quickPanel.tuck(false)
      } else {
        quickPanel.rev = v
        quickPanel.reposition(anchor: hud, bounds: dockBounds)
      }
    }
    if readyDesk && deskRequested && !forOpening {
      sendDesk(f, full: force || v != deskVersion, nav: nil)
    }
    if let button = indicator?.button {
      let n = integer(f["left"])
      let time = String(format: "%02d:%02d", n / 60, n % 60)
      button.toolTip = "博士值班室 · " + string(f["subtitle"]) + " · " + time
    }
    refreshTimer()
  }
  func sendDesk(_ f: Map, full: Bool, nav: String?, done: (() -> Void)? = nil) {
    var updated = f
    updated["reduce"] = NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
    var args: Map = ["f": updated, "db": NSNull(), "cfg": NSNull(), "nav": NSNull()]
    if full {
      // Pass the canonical JSON as data. Avoid expanding a large archive into bridged dictionaries twice.
      args["db"] = store.raw()
      args["cfg"] = link.profile
      deskVersion = integer(f["version"])
    }
    if let nav = nav { args["nav"] = nav }
    deskWeb.tell("window.DutyView.receive(f,db ? JSON.parse(db) : null,cfg,nav)", args: args, done: done)
  }
}
