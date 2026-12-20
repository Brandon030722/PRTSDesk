#if QA
  import AppKit
  extension Controller {
    func realTimeCheck() async {
      hideHUD()
      store.mockedDate = nil
      pulse(["type": "pref", "key": "minutes", "value": 25])
      let began = ProcessInfo.processInfo.systemUptime
      pulse(["type": "start"])
      let sec: () -> Double = { ProcessInfo.processInfo.systemUptime - began }
      qaOut("real clock 25 min \((Int(rawMilliseconds())))")
      var firstMail = 0.0
      var done = 0.0
      var archive = 0.0
      var next = 0.0
      while sec() < 1540 {
        await waitMillis(400)
        let t = sec()
        if !store.live {
          done = t
          break
        }
        if store.isPaused {
          requireQA(false, "real clock unexpectedly interrupted")
          return
        }
        if t >= next {
          qaOut(
            String(
              format: "uptime %.3f s, elapsed %.3f s, left %d s", t, number(store.frame["elapsed"]),
              integer(store.frame["left"])))
          next += 120
        }
        if integer(store.frame["unread"]) > 0 && firstMail == 0 {
          firstMail = t
          qaOut(String(format: "letter arrived at %.3f s", t))
        }
        if firstMail > 0 && archive == 0 && t > 892 {
          if (store.snapshot()["letters"] as? [Map])?.first?["branch"] as? String == "away" {
            archive = t
            qaOut(String(format: "auto reply at %.3f s", t))
          }
        }
      }
      requireQA(firstMail >= 539.95 && firstMail < 543, "real first mail")
      requireQA(archive >= 899.95 && archive < 903, "real timeout")
      requireQA(done >= 1499.95 && done < 1503, "real finish at " + String(done))
      requireQA(
        (store.snapshot()["history"] as? [Map])?.count == 1
          && integer(store.snapshot()["total"]) == 1500, "exact session credit")
      await waitMillis(2200)
      requireQA((store.snapshot()["history"] as? [Map])?.count == 1 && !store.live, "stays stopped")
      exit(0)
    }
  }
#endif
