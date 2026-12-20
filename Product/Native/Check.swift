#if QA
  import AppKit
  import WebKit
  func qaOut(_ s: String) {
    FileHandle.standardOutput.write(Data((s + "\n").utf8))
  }
  func requireQA(_ ok: Bool, _ title: String) {
    qaOut((ok ? "PASS " : "FAIL ") + title)
    if !ok { exit(1) }
  }
  extension Controller {
    func waitMillis(_ n: Int) async { try? await Task.sleep(nanoseconds: UInt64(n) * 1_000_000) }
    var evidence: URL {
      URL(
        fileURLWithPath: ProcessInfo.processInfo.environment["DESK_CHECKS"]
          ?? NSTemporaryDirectory(), isDirectory: true)
    }
    func write(_ image: NSImage, _ name: String) {
      guard let tiff = image.tiffRepresentation,
        let png = NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:])
      else {
        requireQA(false, "image data")
        return
      }
      do { try png.write(to: evidence.appendingPathComponent("mac-" + name + ".png")) } catch {
        requireQA(false, "image save")
      }
    }
    func shot(_ view: WebSurface, _ name: String) async throws {
      await waitMillis(380)
      let result = try await view.takeSnapshot(configuration: nil)
      write(result, name)
    }
    func checkDOM(_ view: WebSurface, _ source: String) async throws -> Any? {
      try await view.evaluateJavaScript(source)
    }
    func clickDOM(_ selector: String) async throws {
      _ = try await checkDOM(deskWeb, "document.querySelector('" + selector + "').click();true")
      await waitMillis(160)
    }
    func jump(_ seconds: Double) {
      store.mockedDate = (store.mockedDate ?? rawMilliseconds()) + seconds * 1000
      pulse(jump: seconds)
    }
    func beginTesting() {
      if CommandLine.arguments.contains("--office") { Task { await self.checkOffice() }; return }
      if CommandLine.arguments.contains("--history") {
        Task { await self.checkHistory() }
        return
      }
      if CommandLine.arguments.contains("--book") {
        Task { await self.bookCheck() }
        return
      }
      if CommandLine.arguments.contains("--letters") {
        Task { await self.checkLetters() }
        return
      }
      if CommandLine.arguments.contains("--motion") {
        Task { await self.checkMotion() }
        return
      }
      if CommandLine.arguments.contains("--input") {
        Task { await self.testNativeInput() }
        return
      }
      if CommandLine.arguments.contains("--short-live") {
        Task { await self.shortLiveCheck() }
        return
      }
      if CommandLine.arguments.contains("--real-clock") {
        Task { await self.realTimeCheck() }
        return
      }
      if CommandLine.arguments.contains("--loopback") {
        Task { await self.checkLink() }
        return
      }
      Task { @MainActor in
        do {
          qaOut("QA native")
          let screen = NSRect(x: 0, y: 0, width: 1440, height: 2530)
          let large = NSRect(x: 1056, y: 22, width: 384, height: 127)
          let small = NSRect(x: 1103, y: 22, width: 315, height: 104)
          let left = NSRect(x: 22, y: 22, width: 315, height: 104)
          let stacked = NSRect(x: 1103, y: 153, width: 315, height: 104)
          let arrival = { (others: [NSRect]) in
            CornerSpace.landing(in: screen, size: NSSize(width: 330, height: 108), avoiding: others)
          }
          requireQA(
            arrival([large]) == NSPoint(x: 1088, y: 164) && arrival([small]).y == 141,
            "clear both desktop train sizes by 15pt")
          requireQA(
            arrival([]).y == 21 && arrival([left]).y == 21 && arrival([stacked, small]).y == 272,
            "ignore unrelated corners and handle stacked neighbors")
          try await shot(hudWeb, "hud")
          requireQA(
            !hud.canBecomeKey && !hud.isKeyWindow && !NSApp.isActive,
            "HUD never takes focus on arrival")
          requireQA(
            try await checkDOM(hudWeb, "document.getElementById('digits').textContent") as? String
              == "25:00", "initial time")
          _ = try await checkDOM(hudWeb, "document.querySelector('#radio').click();true")
          for _ in 0..<40 {
            if presented { break }
            await waitMillis(100)
          }
          requireQA(presented && readyDesk, "bridge and desk")
          pulse(["type": "pref", "key": "scene", "value": 2])
          try await shot(deskWeb, "home")
          try await clickDOM("[data-do=jobs]")
          try await shot(deskWeb, "jobs")
          try await clickDOM("[data-do=dismiss]")
          _ = try await checkDOM(
            deskWeb,
            "document.querySelector('#workDraft').value='验收时的本地任务';document.querySelector('#workDraft').dispatchEvent(new Event('input',{bubbles:true}));true"
          )
          try await clickDOM("[data-do=start]")
          requireQA(store.live && integer(store.frame["left"]) == 1500, "25 minute session")
          try await shot(deskWeb, "running")
          closeDesk()
          await waitMillis(330)
          jump(540)
          requireQA(
            slip.isVisible && !slip.canBecomeKey && slip.ignoresMouseEvents && !hud.isKeyWindow,
            "non-focusable message")
          await waitMillis(420)
          if let image = bubble.bitmapImageRepForCachingDisplay(in: bubble.bounds) {
            bubble.cacheDisplay(in: bubble.bounds, to: image)
            if let png = image.representation(using: .png, properties: [:]) {
              try png.write(to: evidence.appendingPathComponent("mac-slip.png"))
            }
          }
          try await shot(hudWeb, "unread")
          if CommandLine.arguments.contains("--full") {
            await waitMillis(7800)
            requireQA(!slip.isVisible, "eight second tuck")
          }
          _ = try await checkDOM(hudWeb, "document.querySelector('#mail').click();true")
          await waitMillis(360)
          requireQA(
            quickPanel.shown && quickPanel.isVisible && !quickPanel.canBecomeKey
              && !quickPanel.isKeyWindow && !work.isVisible,
            "quick reply stays out of keyboard focus")
          if let view = quickPanel.contentView,
            let image = view.bitmapImageRepForCachingDisplay(in: view.bounds)
          {
            view.cacheDisplay(in: view.bounds, to: image)
            if let png = image.representation(using: .png, properties: [:]) {
              try png.write(to: evidence.appendingPathComponent("mac-quick.png"))
            }
          }
          quickAction("ask")
          requireQA(
            (store.snapshot()["letters"] as? [Map])?.first?["branch"] as? String == "ask",
            "quick reply saves choice")
          quickAction("mail")
          await waitMillis(450)
          try await shot(deskWeb, "letter")

          try await clickDOM("[data-do=respond][data-v=further]")
          try await shot(deskWeb, "chat")
          let first = (store.snapshot()["letters"] as? [Map])?.first
          requireQA(string(first?["branch"]) == "further", "two replies")
          try await clickDOM("[data-do=nav][data-v=users]")
          try await shot(deskWeb, "users")
          try await clickDOM("[data-do=nav][data-v=home]")
          try await clickDOM("[data-do=toggle]")
          jump(20)
          requireQA(store.isPaused && integer(store.frame["left"]) == 960, "manual pause")
          let rebooted = try Store(root: store.root)
          requireQA(
            rebooted.isPaused && integer(rebooted.frame["left"]) == 960, "restart and recover")
          pulse(["type": "toggle"])
          jump(960)
          try await shot(deskWeb, "report")
          requireQA((store.snapshot()["history"] as? [Map])?.count == 1, "single settlement")
          requireQA(
            store.exportText().contains("验收时的本地任务") && !store.exportText().contains("土豆"),
            "local-only export")
          try await clickDOM("[data-do=souvenir]")
          try await clickDOM("#pull")
          try await shot(deskWeb, "paper")
          try await clickDOM("[data-do=dismiss]")
          try await clickDOM("[data-do=nav][data-v=note]")
          try await shot(deskWeb, "journal")
          try await clickDOM("[data-do=nav][data-v=prefs]")
          try await shot(deskWeb, "settings")
          try await clickDOM("[data-do=settingsTab][data-v=link]")
          try await shot(deskWeb, "link")
          closeDesk()
          await waitMillis(210)
          let orig = hud.frame
          let rightSide = orig.midX >= (hud.screen?.visibleFrame.midX ?? orig.midX)
          let dir: CGFloat = rightSide ? 1 : -1
          foldGesture(dir * 72.5, false)
          try await shot(hudWeb, "mid")
          requireQA(
            try await checkDOM(
              hudWeb, "Math.round(document.getElementById('hud').getBoundingClientRect().width)")
              as? Int == 243, "interactive half fold")
          foldGesture(dir * 25, false)
          foldGesture(0, true)
          await waitMillis(520)
          requireQA(
            hud.frame.width == 330 && !enabled(store.prefs["compact"]), "reverse before release")
          pulse(["type": "pref", "key": "compact", "value": true])
          await waitMillis(92)
          pulse(["type": "pref", "key": "compact", "value": false])
          await waitMillis(520)
          requireQA(hud.frame.width == 330 && !fold.active, "interrupted compact transition")
          foldGesture(dir * 120, false)
          foldGesture(0, true)
          await waitMillis(420)
          try await shot(hudWeb, "compact")
          requireQA(
            hud.frame.width == 156 && hud.contentView?.frame.width == 156
              && hudWeb.frame.width == 156, "mini width and hit area")
          requireQA(
            (rightSide ? hud.frame.maxX == orig.maxX : hud.frame.minX == orig.minX), "fixed edge")
          pulse(["type": "pref", "key": "scale", "value": 2])
          requireQA(hud.frame.width == 188, "scaled size")
          pulse(["type": "pref", "key": "compact", "value": false])
          try await shot(hudWeb, "large")
          hideHUD()
          requireQA(!hud.isVisible, "hide")
          restoreHUD()
          requireQA(hud.isVisible && !hud.ignoresMouseEvents, "restore")
          pulse(["type": "start"])
          jump(43)
          sleep()
          jump(27)
          requireQA(store.isPaused && integer(store.frame["elapsed"]) == 43, "sleep pause")
          let save = store.root.appendingPathComponent("duty.json")
          try Data("not json".utf8).write(to: save)
          let fallback = try Store(root: store.root)
          requireQA(!fallback.warning.isEmpty && fallback.isPaused, "damaged primary recovery")
          requireQA(!fallback.snapshot().isEmpty, "recovered state readable")
          qaOut("QA complete")
          exit(0)
        } catch {
          qaOut("QA ERROR " + String(describing: error))
          exit(1)
        }
      }
    }

  }
#endif
