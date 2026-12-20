import AppKit
import WebKit

/// The panel occupies the full animation bounds for the duration of a fold only.
/// The right or left screen edge stays fixed, and stale completion callbacks cannot resize it.
@MainActor final class FoldControl {
  var anchorLeft = false
  var active = false
  var sequence = 0
  var progress: CGFloat = 0
  var velocity: CGFloat = 0
  var origin = NSZeroPoint
  var target: Bool?
  var pending: DispatchWorkItem?
  var initial: CGFloat = 0
  var lastT = 0.0
}
extension Controller {
  func isPendant(_ p: NSPoint) -> Bool {
    let small = enabled(store.prefs["compact"])
    let x = p.x / hoverScale
    let y = p.y / hoverScale
    return y <= (small ? 18 : 23) && abs(x - (small ? 31 : 50)) < (small ? 14 : 17)
  }
  func frameForFold(_ mini: Bool) -> NSRect {
    let size = NSSize(
      width: ceil((mini ? 156 : 330) * hoverScale), height: ceil((mini ? 70 : 108) * hoverScale))
    var x = fold.origin.x
    if !fold.anchorLeft { x -= size.width }
    let f = (hud.screen ?? NSScreen.main)?.visibleFrame ?? hud.frame
    let p = bounded(.init(x: x, y: fold.origin.y), size: size, in: f, margin: 4)
    return NSRect(origin: p, size: size)
  }
  func prepareFold() {
    fold.sequence += 1
    fold.pending?.cancel()
    if !fold.active {
      hideSlip(false)
      quickPanel.tuck(false)
      let r = hud.frame
      fold.anchorLeft = r.midX < (hud.screen?.visibleFrame.midX ?? r.midX)
      fold.origin = .init(x: fold.anchorLeft ? r.minX : r.maxX, y: r.minY)
      fold.progress = previousMini ? 1 : 0
      fold.active = true
      syncOffice()
      let maxRect = frameForFold(false)
      hudView.blur.isHidden = true
      hud.setFrame(maxRect, display: false)
      hudView.resize(maxRect.size, zoom: hoverScale, mini: false)
    }
  }
  func foldGesture(_ dx: CGFloat, _ finished: Bool) {
    let delta = dx / hoverScale
    if finished {
      let projected = fold.progress + limit(fold.velocity * 0.064, -0.23, 0.23)
      let target = projected > 0.5
      fold.lastT = 0
      fold.target = nil
      settleFold(target)
      pulse(["type": "pref", "key": "compact", "value": target])
      return
    }
    let now = ProcessInfo.processInfo.systemUptime
    if fold.lastT == 0 {
      prepareFold()
      fold.target = nil
      fold.initial = fold.progress
      fold.velocity = 0
    }
    let k = limit(fold.initial + (fold.anchorLeft ? -1 : 1) * delta / 145, 0, 1)
    if fold.lastT > 0 {
      fold.velocity = fold.velocity * 0.3 + 0.7 * (k - fold.progress) / max(0.006, now - fold.lastT)
    }
    fold.lastT = now
    fold.progress = k
    hudWeb.tell("window.FoldAPI.drag(k,left)", args: ["k": k, "left": fold.anchorLeft])
  }
  func settleFold(_ mini: Bool) {
    prepareFold()
    fold.target = mini
    let seq = fold.sequence
    hudWeb.tell(
      "window.FoldAPI.settle(goal,left,seq,reduce)",
      args: ["goal": mini, "left": fold.anchorLeft, "seq": seq, "reduce": still])
    let fallback = DispatchWorkItem { [weak self] in self?.finishFold(seq) }
    fold.pending = fallback
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.62, execute: fallback)
  }
  func finishFold(_ seq: Int) {
    guard fold.active, seq == fold.sequence, let mini = fold.target else { return }
    fold.pending?.cancel()
    fold.pending = nil
    let r = frameForFold(mini)
    hud.setFrame(r, display: false)
    hudView.resize(r.size, zoom: hoverScale, mini: mini)
    hudView.blur.isHidden = false
    hudWeb.tell("window.FoldAPI.reset(mini,left)", args: ["mini": mini, "left": fold.anchorLeft])
    previousMini = mini
    fold.progress = mini ? 1 : 0
    fold.target = nil
    fold.active = false
    syncOffice()
    fold.lastT = 0
    remember()
  }
}
