#if QA
  import AppKit
  import WebKit
  extension Controller {
    // Local event delivery only. The OS cursor stays where the owner left it.
    func mouse(_ type: NSEvent.EventType, _ point: CGPoint, on window: NSWindow) {
      let local = window.convertPoint(fromScreen: point)
      if let event = NSEvent.mouseEvent(
        with: type, location: local, modifierFlags: [],
        timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber,
        context: nil, eventNumber: 1, clickCount: 1, pressure: type == .leftMouseUp ? 0 : 1)
      {
        window.sendEvent(event)
      }
    }
    func tapCorner(x: CGFloat, y: CGFloat) async {
      let pos = NSPoint(x: hud.frame.minX + x, y: hud.frame.minY + y)
      mouse(.leftMouseDown, pos, on: hud)
      await waitMillis(86)
      mouse(.leftMouseUp, pos, on: hud)
      await waitMillis(350)
    }
    func dragCorner(from p: NSPoint, dx: CGFloat, dy: CGFloat) async {
      let start = hud.convertPoint(toScreen: p)
      mouse(.leftMouseDown, start, on: hud)
      for k in 1...20 {
        await waitMillis(13)
        mouse(
          .leftMouseDragged,
          NSPoint(x: start.x + dx * CGFloat(k) / 20, y: start.y + dy * CGFloat(k) / 20), on: hud)
      }
      mouse(.leftMouseUp, NSPoint(x: start.x + dx, y: start.y + dy), on: hud)
      await waitMillis(520)
    }
    func testNativeInput() async {
      await waitMillis(320)
      let rect = hud.frame
      requireQA(!hud.canBecomeKey && !hud.isKeyWindow, "inactive before mouse")
      let before = store.raw()
      let script = "document.querySelector('#caption.whisper.show')?.textContent||''"
      await tapCorner(x: 50, y: 15)
      let first = (try? await checkDOM(hudWeb, script)) as? String ?? ""
      requireQA(
        !first.isEmpty && !work.isVisible && !quickPanel.shown && !hud.isKeyWindow,
        "single tap sends a nonactivating desk note")
      try? await shot(hudWeb, "knock")
      await tapCorner(x: 49, y: 15)
      let second = (try? await checkDOM(hudWeb, script)) as? String ?? ""
      requireQA(
        !second.isEmpty && second != first && before == store.raw() && !work.isVisible,
        "reply without changes to mail or clock")
      try? await shot(hudWeb, "knock-second")
      await tapCorner(x: 293, y: 42)
      requireQA(quickPanel.shown && !work.isVisible, "mouse on envelope opens the small window")
      await tapCorner(x: 293, y: 42)
      requireQA(!quickPanel.shown, "second tap closes")
      await tapCorner(x: 152, y: 55)
      requireQA(quickPanel.shown && quickPanel.showingAssistant, "chief name opens assistant")
      await tapCorner(x: 293, y: 42)
      let f = hud.screen!.visibleFrame
      let point = NSPoint(x: f.maxX - hud.frame.width - 37, y: max(f.minY + 100, rect.minY))
      hud.setFrameOrigin(point)
      await dragCorner(from: NSPoint(x: 126, y: 36), dx: 27, dy: 25)
      requireQA(
        abs(hud.frame.maxX - (f.maxX - 12)) < 1 && abs(hud.frame.minY - point.y - 25) < 1
          && !deskRequested, "drag and magnetic edge")
      requireQA(loft.frame.minX == hud.frame.minX && loft.frame.minY == hud.frame.maxY,
        "office followed the drag")
      if let other = NSScreen.screens.first(where: { $0.visibleFrame != f }) {
        let saved = hud.frame.origin, target = other.visibleFrame
        await dragCorner(from: NSPoint(x: 126, y: 36),
          dx: target.midX - hud.frame.midX, dy: target.midY - hud.frame.midY)
        requireQA(target.contains(hud.frame) && target.contains(loft.frame), "drag to other screen")
        await dragCorner(from: NSPoint(x: 126, y: 36),
          dx: saved.x - hud.frame.minX, dy: saved.y - hud.frame.minY)
        requireQA(abs(hud.frame.maxX - (f.maxX - 12)) < 1 && f.contains(loft.frame),
          "return from other screen")
      }
      let right = hud.frame.maxX
      await dragCorner(from: NSPoint(x: 50, y: 14), dx: 133, dy: 1)
      requireQA(
        hud.frame.width == 156 && hud.frame.maxX == right, "pendant drag folds at right edge")
      await dragCorner(from: NSPoint(x: 31, y: 9), dx: -116, dy: 2)
      requireQA(hud.frame.width == 330 && hud.frame.maxX == right, "pendant reopens at right edge")
      hud.setFrameOrigin(NSPoint(x: f.minX + 37, y: point.y))
      await dragCorner(from: NSPoint(x: 124, y: 38), dx: -28, dy: -15)
      requireQA(abs(hud.frame.minX - (f.minX + 12)) < 1, "left magnetic edge")
      await tapCorner(x: 305, y: 89)
      await waitMillis(480)
      requireQA(
        hud.frame.width == 156 && abs(hud.frame.minX - (f.minX + 12)) < 1,
        "click folds at left edge")
      await tapCorner(x: 32, y: 35)
      await waitMillis(410)
      requireQA(hud.frame.width == 330 && abs(hud.frame.minX - (f.minX + 12)) < 1, "click reopens")
      await tapCorner(x: 152, y: 55)
      await waitMillis(350)
      qaOut(
        "assistant direct tapped=\(quickPanel.shown) window=\(quickPanel.frame.size) content=\(String(describing: quickPanel.contentView?.fittingSize))"
      )
      if let v = quickPanel.contentView, let b = v.bitmapImageRepForCachingDisplay(in: v.bounds) {
        v.cacheDisplay(in: v.bounds, to: b)
        try? b.representation(using: .png, properties: [:])?.write(
          to: evidence.appendingPathComponent("mac-direct.png"))
      }
      requireQA(
        quickPanel.shown && quickPanel.frame.width > 300 && quickPanel.frame.height > 220,
        "assistant start options laid out")
      quickAction("begin")
      requireQA(
        store.live && !quickPanel.shown && !work.isVisible && !hud.isKeyWindow,
        "start directly without opening work or taking focus")
      jump(48)
      pulse(["type": "care", "id": 1])
      await tapCorner(x: 51, y: 14)
      let follow = (try? await checkDOM(hudWeb, script)) as? String
      requireQA(
        follow == "您那杯也还热吗？" && !store.isPaused && !work.isVisible,
        "knocking remembers a tea conversation")
      await tapCorner(x: 222, y: 40)
      requireQA(store.isPaused, "clock click pauses")
      await tapCorner(x: 224, y: 44)
      requireQA(!store.isPaused, "clock click resumes")
      await tapCorner(x: 50, y: 50)
      await waitMillis(660)
      requireQA(readyDesk && work.isVisible, "radio face opens full desk")
      closeDesk()
      await waitMillis(370)
      pulse(["type": "pref", "key": "privacy", "value": true])
      jump(492)
      requireQA(
        !quickPanel.shown && !slip.isVisible && integer(store.frame["unread"]) == 1,
        "privacy stores without displaying peek")
      for z in [0, 1, 2] {
        pulse(["type": "pref", "key": "scale", "value": z])
        await waitMillis(420)
        let gap =
          (try? await checkDOM(
            hudWeb,
            "document.documentElement.clientWidth-document.getElementById('hud').offsetWidth"))
          as? Int ?? 99
        requireQA(abs(gap) <= 2 && hud.frame.maxX <= f.maxX, "scaled viewport " + String(z))
      }
      qaOut("input QA complete")
      exit(0)
    }
  }
#endif
