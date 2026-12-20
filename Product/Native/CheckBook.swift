#if QA
  import AppKit
  import WebKit
  extension Controller {
    func bookCheck() async {
      do {
        pulse(["type": "addWork", "value": "LOCAL_WORK_NOT_IN_THE_BOOK"])
        pulse(["type": "pref", "key": "minutes", "value": 60])
        for i in 0..<14 {
          pulse(["type": "pref", "key": "task", "value": i % 8])
          pulse(["type": "start"])
          jump(3600)
          pulse(["type": "journal", "id": i + 1, "value": "PRIVATE_\(i)"])
        }
        pulse(["type": "accept"])
        pulse(["type": "album", "id": 14, "value": [2, 3, 4]])
        requireQA(store.bookText(14) == nil, "reject mixed sets")
        pulse(["type": "album", "id": 14, "value": [8, 11, 14]])
        let made = store.bookText(14) ?? ""
        requireQA(
          made.components(separatedBy: "## ").count == 4 && !made.contains("LOCAL_WORK")
            && !made.contains("PRIVATE_"), "book exports only selected fictional entries")
        try made.write(
          to: evidence.appendingPathComponent("example-book.md"), atomically: true, encoding: .utf8)
        let after = try Store(root: store.root)
        requireQA(after.bookText(14) == made, "native book reload")
        openDesk("note")
        for _ in 0..<130 {
          if readyDesk && work.isVisible { break }
          await waitMillis(50)
        }
        await waitMillis(440)
        try await clickDOM("[data-do=binder]")
        try await shot(deskWeb, "binder")
        let complete = try await checkDOM(
          deskWeb,
          "document.querySelectorAll('.printed').length===3 && !!document.querySelector('[data-do=exportBook]')"
        )
        requireQA(complete as? Bool == true, "WebKit album rendered")
        try await clickDOM("[data-do=editBook]")
        try await shot(deskWeb, "binder-editor")
        try await clickDOM("[data-do=dismiss]")
        try await clickDOM("[data-do=shelf]")
        try await shot(deskWeb, "shelf")
        try await clickDOM("[data-do=dismiss]")
        try await clickDOM("[data-do=nav][data-v=home]")
        try await clickDOM("[data-do=timeInput]")
        try await clickDOM("[data-do=timeTab][data-v=\"1\"]")
        try await shot(deskWeb, "clock")
        let planned = try await checkDOM(deskWeb, "document.querySelector('#deadline').value")
        requireQA((planned as? String)?.count == 5, "target clock readable")
        try await clickDOM("[data-do=untilStart]")
        requireQA(
          store.live && number(store.frame["left"]) <= 3600 && number(store.frame["left"]) > 3500,
          "clock starts with civil time")
        exit(0)
      } catch {
        qaOut("book check \(error.localizedDescription)")
        exit(1)
      }
    }
  }
#endif
