#if QA
  import AppKit
  import WebKit
  extension Controller {
    func probe(_ view: WebSurface, _ mode: String, _ seconds: Int) async throws -> Map {
      let result: Any = try await withCheckedThrowingContinuation { continuation in
        view.callAsyncJavaScript(
          """
          const intervals=[],times=[];
          let first=0,last=0;
          const sample=(t)=>{
            if(!first)first=t;
            const elapsed=t-first;
            if(last>0&&elapsed>200)intervals.push(t-last);
            last=t;
            const b=performance.now();
            if(mode==='radio'){
              if(elapsed<1320)DockView.moving(true,11*Math.sin(elapsed*.011));
              else if(!window.dropped){DockView.moving(false);window.dropped=true;DockView.motion('mail')}
              else if(elapsed>2450&&elapsed<3500)FoldAPI.drag(.5-.48*Math.cos((elapsed-2450)*.0059),false);
              else if(elapsed>3500&&!window.foldedOnce){FoldAPI.reset(false);DockView.motion('wave');window.foldedOnce=true}
            }
            if(mode==='ruler'){
              if(!window.goalPull||elapsed>window.goalPull){Flow.ruler.to(25+Math.round(80*(1+Math.sin(elapsed/510))));window.goalPull=elapsed+420}
            }
            times.push(performance.now()-b);
          };
          await new Promise(resolve=>{
            const draw=t=>{sample(t);if(t-first>=duration*1000)resolve();else requestAnimationFrame(draw)};
            requestAnimationFrame(draw)
          });
          const frames=intervals.sort((a,b)=>a-b),n=frames.length;
          const nth=q=>frames[Math.ceil(q*n)-1].toFixed(2);
          return {ticks:n,median:nth(.50),p95:nth(.95),p99:nth(.99),max:nth(1),over34:frames.filter(x=>x>34).length,span:(last-first).toFixed(1)};
          """, arguments: ["mode": mode, "duration": seconds], in: nil, in: .page
        ) { answer in continuation.resume(with: answer) }
      }
      return result as? Map ?? [:]
    }
    func checkMotion() async {
      do {
        hud.ignoresMouseEvents = true
        let hz = hud.screen?.maximumFramesPerSecond ?? 0
        qaOut(
          "WKWebView requestAnimationFrame intervals (ms) / maximum refresh reported by NSScreen \(hz)Hz"
        )
        await waitMillis(450)
        let radio = try await probe(hudWeb, "radio", 5)
        qaOut("radio " + (encode(radio) ?? ""))
        requireQA(integer(radio["ticks"]) > 50, "radio responsive")
        pulse(["type": "start"])
        let office = try await probe(loftWeb, "office", 7)
        qaOut("office " + (encode(office) ?? ""))
        requireQA(integer(office["ticks"]) > 80, "office responsive")
        pulse(["type":"stop"])
        pulse(["type":"accept"])
        pulse(["type": "pref", "key": "motion", "value": 0])
        await waitMillis(560)
        let reduced = try await checkDOM(
          hudWeb,
          "DockView.motion('mail');[document.getAnimations().length,raf,host.classList.contains('still')?1:0]"
        )
        requireQA(
          (reduced as? [Int]) == [0, 0, 1], "reduced radio no animations and frame loop stopped")
        pulse(["type": "pref", "key": "motion", "value": 2])
        openDesk()
        for _ in 0..<120 {
          if readyDesk && work.isVisible { break }
          await waitMillis(50)
        }
        work.ignoresMouseEvents = true
        await waitMillis(580)
        let ruler = try await probe(deskWeb, "ruler", 5)
        qaOut("ruler " + (encode(ruler) ?? ""))
        requireQA(integer(ruler["ticks"]) > 50, "ruler responsive")
        closeDesk()
        hideHUD()
        await waitMillis(520)
        let asleep = try await checkDOM(hudWeb, "raf===0 && !visible")
        requireQA(asleep as? Bool == true, "hidden radio loop stopped")
        qaOut("Motion probe finished")
        exit(0)
      } catch {
        qaOut("Motion probe error \(error.localizedDescription)")
        exit(1)
      }
    }
  }
#endif
