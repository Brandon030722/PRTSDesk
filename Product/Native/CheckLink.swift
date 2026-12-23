#if QA
  import Foundation
  import WebKit
  extension Controller {
    func checkLink() async {
      checkReplies()
      let host = ProcessInfo.processInfo.environment["LOCAL_STORY_MOCK"] ?? ""
      requireQA(host.hasPrefix("http://127.0.0.1:"), "loopback only")
      for bad in [
        "http://example.test/v1", "https://me:pass@example.test/", "https://example.test/path?x=1",
        "https://example.test/#fragment", "file://localhost/tmp", "https://",
        "http://127.0.0.1.fake.invalid",
      ] {
        requireQA(Link.normalized(bad) == nil, "reject unsupported address")
      }
      requireQA(
        Link.normalized("https://example.test/v1/")?.absoluteString
          == "https://example.test/v1/chat/completions", "normalize compatible endpoint")
      pulse(["type": "addWork", "value": "LOCAL_TASK_NEVER_FOR_MODEL"])
      pulse(["type": "start"])
      jump(540)
      var result = Map()
      func tell(_ cmd: Map) {
        result = [:]
        link.handle(
          cmd, store: store, media: media, notify: { message in result = message },
          append: { [weak self] cmd in self?.pulse(cmd) })
      }
      tell(["type": "apiSave", "host": host + "/reply", "model": "test-model", "key": ""])
      func message() -> Map {
        let state = store.core.evaluateScript("mailState(dockRuntime.s.letters[0])")?.toString() ?? ""
        return ["type":"apiSend", "requestID":UUID().uuidString,"id":1,"value":"一起坐坐？",
                "state":state,"host":string(link.profile["host"]),"model":"test-model"]
      }
      let stale = message()
      pulse(["type": "reply", "id": 1, "value": "ask"])
      tell(stale)
      requireQA(string(result["message"]).contains("新进展")
          && integer(link.profile["used"]) == 0, "changed letter blocked before sending")
      let sequence = ["reply", "redirect", "invalid", "denied"] + Array(repeating: "reply", count: 17)
      for (n, mode) in sequence.enumerated() {
        tell(["type": "apiSave", "host": host + "/" + mode, "model": "test-model", "key": ""])
        requireQA(
          string(result["kind"]) == "saved" && integer(link.profile["used"]) == n, "save only")
        let outgoing = message()
        tell(outgoing)
        for _ in 0..<100 {
          if result["kind"] != nil { break }
          await waitMillis(50)
        }
        requireQA(
          result["kind"] as? String == "end" && (mode == "reply") == enabled(result["ok"]),
          "result " + mode + " / " + string(result["message"]))
        requireQA(
          integer(link.profile["used"]) == n + 1 && store.live, "counted once, timing survives")
        requireQA(result["text"] == nil && result["context"] == nil && result["system"] == nil, "no prompt returned to window")
        var duplicate = message()
        duplicate["requestID"] = outgoing["requestID"]
        tell(duplicate)
        requireQA(
          !enabled(result["ok"]) && integer(link.profile["used"]) == n + 1, "no duplicate send")
      }
      let temp = Link(root: storageURL, simulated: true)
      requireQA(integer(temp.profile["used"]) == 21 && temp.profile["limit"] == nil, "21 manual requests, count only, no daily cap")
      requireQA(
        (store.snapshot()["letters"] as? [Map])?.first?["online"].flatMap { ($0 as? [Map])?.count }
          == 18, "only success appends")
      pulse(["type": "eraseOnline", "id": 1])
      requireQA(
        !store.raw().contains("测试回复") && !store.exportText().contains("一起坐坐"), "delete model output"
      )
      tell(["type": "apiSave", "host": host + "/life", "model": "test-model", "key": ""])
      requireQA(integer(link.profile["ambient"]) == 0, "automatic generation defaults off")
      tell(["type":"apiLife","value":2,"interval":15,"confirm":false])
      requireQA(integer(link.profile["ambient"]) == 0, "consent required")
      tell(["type":"apiLife","value":2,"interval":15,"confirm":true])
      pulse(["type":"promise","id":1,"value":1])
      let nextVisit = store.core.evaluateScript("Office.offset(dockRuntime.s.active,2)")!.toDouble()
      jump(nextVisit - number(store.frame["elapsed"]) + 1)
      let visits = (store.snapshot()["active"] as? Map)?["office"] as? [Map] ?? []
      let at = integer(visits.last?["at"])
      let ev: Map = ["shift":1,"at":at]
      requireQA(link.busy, "dispatched on new pair")
      for _ in 0..<100 {
        if !link.busy { break }
        await waitMillis(50)
      }
      requireQA(integer(link.profile["used"]) == 22 && store.raw().contains("测试续句"), "ambient pair")
      pulse(["type":"eraseOnline","all":true])
      link.overheard(ev, store: store) { _ in }
      requireQA(integer(link.profile["used"]) == 22 && !store.raw().contains("测试续句"), "auto frequency and erasure")
      tell(["type":"apiLife","value":0,"interval":30])
      requireQA(integer(link.profile["ambient"]) == 0, "turn off")
      tell(["type":"apiSave","host":host+"/reply","model":"test-model","key":""])
      tell(["type":"apiLife","value":0,"interval":30])
      openDesk("letter-1")
      for _ in 0..<80 { if presented && readyDesk { break }; await waitMillis(100) }
      do {
        try await clickDOM(".tourOpen")
        try await shot(deskWeb,"guide-mail")
        try await clickDOM("[data-tour=skip]")
        _ = try await checkDOM(deskWeb,"writeInput.value='一起坐坐？';writeInput.dispatchEvent(new Event('input',{bubbles:true}));true")
        try await clickDOM("[data-do=sendAPI]")
        let composing = try await checkDOM(deskWeb,"!!document.querySelector('.typingReply') && !!document.querySelector('#writeInput') && !document.querySelector('.sheet')")
        requireQA(enabled(composing), "inline typing indicator and persistent composer")
        for _ in 0..<60 { if !link.busy && integer(link.profile["used"])==23 {break}; await waitMillis(60) }
        await waitMillis(1150)
        let ok = try await checkDOM(deskWeb, """
          !document.querySelector('.sheet') && document.querySelectorAll('.bubble.net').length===1 &&
          !/外部生成|系统消息|确认本次发送/.test(document.body.innerText) &&
          document.querySelector('.bubble.net').textContent.startsWith('测试回复') &&
          [...document.querySelector('.bubble.net').textContent].length===400 &&
          document.querySelector('.bubble.net').textContent.endsWith('完') &&
          !document.body.innerText.includes('PRIVATE') && !document.querySelector('.bubble.net svg')
          """)
        requireQA(enabled(ok) && integer(link.profile["used"])==23, "real window click to loopback, 400-character plain-text response")
        let saved = (store.snapshot()["letters"] as? [Map])?.first?["online"] as? [Map]
        let reply = string(saved?.last?["a"])
        requireQA(reply.count == 400 && reply.contains("\n") && !reply.contains("PRIVATE"), "full normalized reply in store")
      } catch {requireQA(false,"WebKit direct send "+String(describing:error))}
      pulse(["type":"online","id":1,"value":["q":"一起读纸条吧。","a":"好呀。"]])
      let archive: Map = ["type":"apiArchive","id":-1,"host":string(link.profile["host"]),"model":"test-model","confirm":true]
      tell(archive)
      for _ in 0..<80 {if !link.busy {break};await waitMillis(80)}
      let used = integer(link.profile["used"])
      qaOut("Archive QA requests \(used-23) status \(string(link.profile["progress"])) note \(store.raw().contains("试验纸条")) branch \(store.raw().contains("标了几颗星"))")
      requireQA(used>23 && store.raw().contains("试验纸条") && store.raw().contains("标了几颗星"), "archive, memory and followup persisted")
      tell(archive)
      for _ in 0..<80 {if !link.busy {break};await waitMillis(80)}
      requireQA(integer(link.profile["used"]) == used, "do not repeat archive")
      for i in 0..<61 {
        pulse(["type":"online","id":1,"value":["q":"记录 \(i) 青柠","a":String(repeating:"旧对话",count:26)]])
      }
      tell(["type":"apiSave","host":host+"/digest","model":"test-model","capacity":8192,"key":""])
      tell(message())
      for _ in 0..<120 {if !link.busy {break};await waitMillis(70)}
      requireQA(enabled(result["ok"]) && store.raw().contains("青柠纪要") && integer(link.profile["used"])>used+1, "automatic digest before chat")
      let after = integer(link.profile["used"])
      tell(message())
      for _ in 0..<120 {if !link.busy {break};await waitMillis(70)}
      requireQA(enabled(result["ok"]) && integer(link.profile["used"])==after+1, "cached digest reused")
      pulse(["type":"eraseOnline","id":1])
      requireQA(!store.raw().contains("青柠纪要"), "digest deleted with source")
      for i in 0..<24 {
        pulse(["type":"online","id":1,"value":["q":"容量测试 \(i)","a":String(repeating:"一段早期对话",count:16)]])
      }
      tell(["type":"apiSave","host":host+"/overflow","model":"test-model","capacity":65536,"key":""])
      let beforeRetry = integer(link.profile["used"])
      tell(message())
      for _ in 0..<120 {if !link.busy {break};await waitMillis(70)}
      requireQA(enabled(result["ok"]) && integer(link.profile["used"])==beforeRetry+3 && integer(link.profile["capacity"])<65536, "one overflow, compress then retry with smaller budget")
      qaOut("loopback complete")
      exit(0)
    }
  }
#endif
