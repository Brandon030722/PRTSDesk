#if QA
  import AppKit
  extension Controller {
    func shortLiveCheck() async {
      hideHUD()
      store.mockedDate = nil
      pulse(["type": "pref", "key": "minutes", "value": 5])
      pulse(["type": "pref", "key": "task", "value": 4])
      pulse(["type": "buddy", "id": 18])
      pulse(["type": "invite", "id": 5])
      pulse(["type": "addWork", "value": "短班现场验收"])
      let began = ProcessInfo.processInfo.systemUptime
      let delta = { ProcessInfo.processInfo.systemUptime - began }
      quickAction("begin")
      requireQA(store.live && integer(store.frame["left"]) == 300, "five minute direct start")
      pulse(["type": "visit", "value": "onsite"])
      requireQA(integer(store.snapshot()["queue"]) == 5, "private appointment remains queued")
      await waitMillis(6200)
      pulse(["type": "toggle"])
      let pause = delta()
      let credited = number(store.frame["elapsed"])
      await waitMillis(6700)
      pulse()
      requireQA(
        number(store.frame["elapsed"]) == credited && store.isPaused, "pause holds at \(credited)s")
      let paused = delta() - pause
      pulse(["type": "toggle"])
      var answered = false
      var gotSecond = false
      var until = 60.0
      while store.live && delta() < 330 {
        await waitMillis(400)
        let t = number(store.frame["elapsed"])
        if t >= until {
          qaOut("short \(delta()) elapsed \(t)")
          until += 60
        }
        if !answered && t > 129 {
          requireQA(
            (store.snapshot()["letters"] as? [Map])?.count == 1, "scheduled overlaps wait for field"
          )
          pulse(["type": "reply", "id": 1, "value": "joined"])
          answered = true
        }
        if !gotSecond && t > 136 {
          let ms = store.snapshot()["letters"] as? [Map] ?? []
          requireQA(
            ms.count == 2 && integer(ms.first?["who"]) == 5 && !enabled(ms.first?["notified"]),
            "preserved next letter and no interruption")
          gotSecond = true
        }
      }
      let end = delta()
      let s = store.snapshot()
      let history = s["history"] as? [Map] ?? []
      let log = history.first?["timeline"] as? [Map] ?? []
      requireQA(
        history.count == 1 && !store.live && integer(s["total"]) == 300
          && number((s["work"] as? [Map])?.first?["seconds"]) == 300,
        "exact 300s in work and history")
      requireQA(abs(end - paused - 300) < 2, "wall \(end)s, pause \(paused)s")
      requireQA(
        log.contains { string($0["kind"]) == "buddy" }
          && log.contains { string($0["kind"]) == "side" }, "field and partner details kept")
      exit(0)
    }
  }
#endif
