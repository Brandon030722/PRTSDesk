import AppKit
import WebKit

extension Controller {
  // Only a requested upgrade of the same active shift can pass this gate.
  func resumeShift(_ id: Int) {
    guard store.warning.isEmpty, let a = store.snapshot()["active"] as? Map,
      integer(a["id"]) == id, enabled(a["paused"]), string(a["reason"]) == "return"
    else { return }
    store.advance(["type": "toggle"])
    store.persist()
  }
  var dockBounds: NSRect { loft.isVisible ? hud.frame.union(loft.frame) : hud.frame }
  func createOffice() {
    applyStyle(loft, "桌角办公室", shared: true)
    loft.hasShadow = false
    loftWeb = surface(loft.frame.size)
    loftWeb.setValue(false, forKey: "drawsBackground")
    loftWeb.underPageBackgroundColor = .clear
    loft.contentView = loftWeb
    load(loftWeb, "office")
  }
  func syncOffice() {
    guard loftReady, readyHUD, hud.isVisible, !hidden, !deskRequested, !fold.active,
      var item = store.frame["office"] as? Map, let f = (hud.screen ?? NSScreen.main)?.visibleFrame
    else {
      if loft.isVisible { loft.orderOut(nil) }
      if officeStamp != nil && loftReady { loftWeb.tell("window.OfficeView.update(null)") }
      officeStamp = nil
      return
    }
    let h = hud.frame
    let height = ceil(140 * hoverScale)
    let y = h.maxY - 6 * hoverScale
    guard y + height <= f.maxY else {
      if loft.isVisible { loft.orderOut(nil) }
      if officeStamp != nil && loftReady { loftWeb.tell("window.OfficeView.update(null)") }
      officeStamp = nil
      return
    }
    let target = NSRect(x: h.minX, y: y, width: h.width, height: height)
    if loft.frame != target { loft.setFrame(target, display: false) }
    if loftWeb.pageZoom != hoverScale { loftWeb.pageZoom = hoverScale }
    if loft.ignoresMouseEvents != hud.ignoresMouseEvents { loft.ignoresMouseEvents = hud.ignoresMouseEvents }
    if loft.level != hud.level { loft.level = hud.level }
    if still { item["motion"] = 0 }
    if quickPanel.shown { item["card"] = false }
    item.removeValue(forKey: "time")
    let stamp = item as NSDictionary
    if officeStamp != stamp {
      officeStamp = stamp
      loftWeb.tell("window.OfficeView.update(item)", args: ["item": item])
    }
    if !loft.isVisible { loft.orderFrontRegardless() }
    loft.order(.above, relativeTo: hud.windowNumber)
  }
  func officeCommand(_ cmd: Map) {
    if string(cmd["type"]) == "readyLoft" {
      loftReady = true
      syncOffice()
      return
    }
    guard string(cmd["type"]) == "office", loft.isVisible, !loft.ignoresMouseEvents,
      store.frame["office"] is Map else { return }
    switch string(cmd["value"]) {
    case "assistant":
      openDesk("amiya")
    case "greet":
      pulse(["type": "greet", "id": integer(cmd["id"]), "shift": integer(cmd["shift"])])
    case "log": openDesk("officeLog")
    default: break
    }
  }
}
