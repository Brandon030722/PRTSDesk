#if QA
  import AppKit
  import JavaScriptCore
  extension Controller {
    func checkHistory() async {
      do {
        openDesk("note")
        for _ in 0..<120 {
          if readyDesk && work.isVisible { break }
          await waitMillis(50)
        }
        await waitMillis(400)
        let result = store.core.evaluateScript(
          """
          (()=>{ const e=dockRuntime;
            let now=Date.now();
            e.data({type:'pref',key:'minutes',value:90},now);
            for(let i=0;i<730;i++){
              e.data({type:'pref',key:'task',value:i%8},now);
              e.data({type:'start'},now);// Explicit appointments keep the archive load constant after ordinary letters run out.
              const officers=crew.map((c,k)=>c.chapter?-1:k).filter(k=>k>=0);
              let index=0;
              for(const slot of [...e.s.active.plan]){
                const step=slot-e.s.active.elapsed;
                e.data({type:'invite',id:officers[(3*i+index++)%officers.length]},now);
                now+=step*1000;e.tick(step,now);
              }
              const remaining=e.s.active.goal-e.s.active.elapsed;
              now+=remaining*1000;e.tick(remaining,now);now+=900000;
            }
            e.data({type:'accept'},now);e.effects=[];
            return e.s.letters.length;
          })()
          """)
        requireQA(result?.toInt32() == 2190, "native 2190 letters")
        _ = store.advance()
        qaOut("snapshot \(store.raw().utf8.count) bytes")
        for k in ["note", "users", "note", "users", "note", "users"] {
          let start = ProcessInfo.processInfo.systemUptime
          await withCheckedContinuation { c in
            sendDesk(store.frame, full: true, nav: k) { c.resume() }
          }
          let elapsed = (ProcessInfo.processInfo.systemUptime - start) * 1000
          qaOut(String(format: "%@ full snapshot %.1f ms", k, elapsed))
          await waitMillis(330)
        }
        let ok = try await checkDOM(
          deskWeb, "state.letters.length===2190&&state.history.length===730&&activePage==='users'")
        requireQA(ok as? Bool == true, "complete snapshot received")
        closeDesk()
        exit(0)
      } catch {
        qaOut("long test error \(error.localizedDescription)")
        exit(1)
      }
    }
  }
#endif
