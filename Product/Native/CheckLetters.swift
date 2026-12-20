#if QA
  import AppKit
  import JavaScriptCore
  extension Controller {
    func checkLetters() async {
      do {
        let repeats = CommandLine.arguments.contains("--encores")
        let source = """
          (()=>{
            const second=\(repeats ? "true" : "false");
            const pool=crew.map((x,i)=>second?[i,encore[x.name],encore[x.name]?.extra]:[i,x,extras[x.name]]).filter(([i,c,e])=>e&&!c.chapter);
            return Array.from(new Set([([i,c,e])=>c.intro.length+c.voice.length+Math.max(c.act.length,e.ask.length),([i,c,e])=>e.ask.length,([i,c,e])=>e.last.length,([i,c,e])=>e.reply.length,([i,c,e])=>c.act.length].map(fn=>pool.slice().sort((a,b)=>fn(b)-fn(a))[0][0])));
          })()
          """
        guard let ids = store.core.evaluateScript(source)?.toArray() as? [Int] else {
          requireQA(false, "find long correspondence")
          return
        }
        requireQA(!ids.isEmpty, "longest sets found")
        for (n, i) in ids.enumerated() {
          if repeats {
            pulse(["type": "invite", "id": i])
            pulse(["type": "start"])
            pulse(["type": "visit"])
            let mail = (store.snapshot()["letters"] as? [Map])?.first
            requireQA(integer(mail?["who"]) == i, "first contact for \(i)")
            pulse(["type": "reply", "id": integer(mail?["id"]), "value": "joined"])
            pulse(["type": "stop"])
            pulse(["type": "accept"])
          }
          pulse(["type": "invite", "id": i])
          pulse(["type": "start"])
          quick(assistant: true)
          quickAction("visit")
          await waitMillis(350)
          let first = quickPanel.mailID
          if repeats {
            let detail = (store.snapshot()["letters"] as? [Map])?.first
            let special = detail?["custom"] as? Map
            requireQA(
              special?["extra"] is Map && integer(detail?["who"]) == i,
              "second story available on desktop for \(i)")
          }
          requireQA(quickPanel.shown && first > 0, "quick open \(i)")
          for (part, kind) in ["", "ask", "further"].enumerated() {
            if !kind.isEmpty { quickAction(kind) }
            await waitMillis(250)
            guard let view = quickPanel.contentView,
              let bitmap = view.bitmapImageRepForCachingDisplay(in: view.bounds)
            else {
              requireQA(false, "capture")
              return
            }
            view.cacheDisplay(in: view.bounds, to: bitmap)
            if let png = bitmap.representation(using: .png, properties: [:]) {
              try png.write(
                to: evidence.appendingPathComponent(
                  "mac-\(repeats ? "encore" : "long")-\(n)-\(part).png"))
            }
            requireQA(
              quickPanel.frame.width < 325 && quickPanel.frame.height < 390
                && !quickPanel.isKeyWindow
                && quickPanel.screen?.visibleFrame.contains(quickPanel.frame) == true
                && quickPanel.mailID == first, "fit \(i)/\(part) \(Int(quickPanel.frame.height))pt")
          }
          quickPanel.tuck(false)
          pulse(["type": "stop"])
          pulse(["type": "accept"])
        }
        pulse(["type": "start"])
        quick(assistant: true)
        quickAction("visit")
        let last = quickPanel.mailID
        quickAction("defer")
        await waitMillis(300)
        let ms = store.snapshot()["letters"] as? [Map] ?? []
        requireQA(
          !quickPanel.shown && !quickPanel.isVisible && integer(ms.first?["id"]) == last
            && enabled(ms.first?["deferred"]), "defer on native short reply")
        quick(last)
        quickAction("late")
        requireQA(enabled((store.snapshot()["letters"] as? [Map])?.first?["late"]), "late reply")
        exit(0)
      } catch {
        qaOut("letter probe error \(error.localizedDescription)")
        exit(1)
      }
    }
  }
#endif
