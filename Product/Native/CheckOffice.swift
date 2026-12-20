#if QA
  import AppKit
  extension Controller {
    func checkOffice() async {
      do {
        await waitMillis(1050)
        requireQA(loft.isVisible && loft.frame.minY == hud.frame.maxY, "office at top of dock")
        store.mockedDate = rawMilliseconds()
        pulse(["type":"start"])
        let clean = try await checkDOM(loftWeb, """
          !document.querySelector('#runner,#porter,#cart,#deck,svg') &&
          !!document.querySelector('#assist img').naturalWidth &&
          document.querySelector('#glass').getBoundingClientRect().bottom <= innerHeight
          """)
        requireQA(enabled(clean), "only message and assistant, no delivery controls")
        try await shot(loftWeb, "office")
        jump(47)
        try await shot(loftWeb, "office-guest")
        _ = try await checkDOM(loftWeb, "document.getElementById('dispatch').click();true")
        try await shot(loftWeb, "office-story")
        _ = try await checkDOM(loftWeb, "document.getElementById('greet').click();true")
        await waitMillis(250)
        requireQA(enabled((store.frame["office"] as? Map)?["greeted"]), "visitor reply")
        jump(51)
        let a = store.snapshot()["active"] as? Map
        let events = (a?["timeline"] as? [Map] ?? []).filter { string($0["kind"]) == "counter" }
        requireQA(events.count == 2, "two records")
        pulse(["type":"pref", "key":"privacy", "value":true])
        requireQA(!loft.isVisible, "private")
        pulse(["type":"pref", "key":"privacy", "value":false])
        _ = try await checkDOM(loftWeb, "document.getElementById('assist').click();true")
        await waitMillis(450)
        requireQA(quickPanel.shown && !quickPanel.frame.intersects(dockBounds), "assistant quick reply clear")
        quickPanel.tuck(false)
        openDesk("life")
        for _ in 0..<80 {
          if readyDesk && presented { break }
          await waitMillis(100)
        }
        try await shot(deskWeb, "life")
        _ = try await checkDOM(deskWeb, "document.querySelector('[data-do=promise]').click();true")
        await waitMillis(200)
        requireQA(string((store.snapshot()["active"] as? Map)?["datePlan"])=="q01", "native promise")
        try await clickDOM("[data-do=nav][data-v=prefs]")
        try await clickDOM("[data-do=settingsTab][data-v=link]")
        work.makeKeyAndOrderFront(nil)
        await waitMillis(220)
        _ = try await checkDOM(deskWeb, """
          document.getElementById('providerHost').value='https://example.test/v1';
          document.getElementById('providerKey').value='unsaved-test';
          document.getElementById('providerModel').focus();true
          """)
        requireQA(work.isKeyWindow && !work.hidesOnDeactivate, "desk accepts focus and stays on deactivation")
        // Test a round trip through a different native window without using the user's clipboard.
        let other = WorkPanel(contentRect:NSRect(x:work.frame.minX,y:work.frame.minY,width:35,height:20),
          styleMask:[.borderless,.nonactivatingPanel],backing:.buffered,defer:false)
        other.isReleasedWhenClosed = false
        other.makeKeyAndOrderFront(nil)
        for _ in 0..<20 {
          if other.isKeyWindow && !work.isKeyWindow { break }
          await waitMillis(50)
        }
        requireQA(other.isKeyWindow && !work.isKeyWindow, "focus transferred to second native window")
        await waitMillis(360)
        requireQA(work.isVisible && deskRequested, "desk stays open after focus transfer")
        let pb = NSPasteboard.withUniqueName()
        pb.setString("sample-model", forType:.string)
        let sample = pb.string(forType:.string) ?? ""
        pb.releaseGlobally()
        _ = try await checkDOM(hudWeb, "document.querySelector('#radio').click();true")
        await waitMillis(320)
        other.orderOut(nil)
        requireQA(work.isKeyWindow && work.isVisible, "corner brings current form to front")
        requireQA(sample == "sample-model", "private pasteboard read")
        let filled = try await checkDOM(deskWeb, """
          (()=>{const sample='\(sample)';
          const field=document.getElementById('providerModel');
          field.focus();document.execCommand('insertText',false,sample);
          return field.value==='sample-model' &&
            document.getElementById('providerKey').value==='unsaved-test' &&
            document.getElementById('providerHost').value==='https://example.test/v1'
          })()
          """)
        requireQA(enabled(filled),"private pasteboard text inserted, unsaved fields intact")
        let close = NSEvent.keyEvent(with:.keyDown,location:.zero,modifierFlags:.command,
          timestamp:ProcessInfo.processInfo.systemUptime,windowNumber:work.windowNumber,
          context:nil,characters:"w",charactersIgnoringModifiers:"w",isARepeat:false,keyCode:13)!
        requireQA(work.performKeyEquivalent(with:close),"command W handled")
        await waitMillis(380)
        let cleared = try await checkDOM(deskWeb, "document.getElementById('providerKey').value===''")
        requireQA(!work.isVisible && enabled(cleared),"explicit close clears secret and hides desk")
        pulse(["type":"suspend","value":"quit"])
        store.persist()
        store = try Store(root: storageURL)
        resumeShift(42)
        requireQA(store.isPaused, "ignore wrong shift")
        resumeShift(1)
        requireQA(!store.isPaused && number(store.frame["elapsed"]) >= 98, "same shift resumed")
        pulse(["type":"toggle"])
        resumeShift(1)
        requireQA(store.isPaused, "manual pause respected")
        pulse(["type":"toggle"])
        pulse(["type":"extend"])
        pulse(["type":"stop"])
        pulse(["type":"start"])
        let next = store.snapshot()["active"] as? Map
        requireQA(string(next?["opening"]).contains("加了时间"), "cross-shift memory")
        exit(0)
      } catch { requireQA(false, String(describing:error)) }
    }
  }
#endif
