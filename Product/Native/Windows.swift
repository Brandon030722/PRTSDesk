import AppKit
import QuartzCore
import WebKit

func limit(_ n: CGFloat, _ lower: CGFloat, _ upper: CGFloat) -> CGFloat {
  max(lower, min(n, upper))
}
func bounded(_ p: NSPoint, size: NSSize, in f: NSRect, margin m: CGFloat = 5) -> NSPoint {
  .init(
    x: limit(p.x, f.minX + m, f.maxX - size.width - m),
    y: limit(p.y, f.minY + m, f.maxY - size.height - m))
}
func screenAt(_ p: NSPoint) -> NSScreen? { NSScreen.screens.first { $0.frame.contains(p) } }
func applyStyle(_ p: NSPanel, _ title: String, shared: Bool) {
  p.title = "博士值班室 · " + title
  p.isOpaque = false
  p.backgroundColor = .clear
  p.hasShadow = true
  p.hidesOnDeactivate = false
  p.isReleasedWhenClosed = false
  p.level = .floating
  p.animationBehavior = .none
  p.collectionBehavior =
    shared
    ? [.canJoinAllSpaces, .ignoresCycle, .fullScreenNone]
    : [.moveToActiveSpace, .ignoresCycle, .fullScreenNone]
  p.isMovableByWindowBackground = false
  p.acceptsMouseMovedEvents = true
}
final class WebSurface: WKWebView {
  var onPasteImage: (() -> Bool)?
  override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
  override func performKeyEquivalent(with event: NSEvent) -> Bool {
    let mods = event.modifierFlags.intersection([.command, .option, .control, .shift])
    if event.type == .keyDown, mods == [.command],
      let k = event.charactersIgnoringModifiers?.lowercased()
    {
      if k == "v", onPasteImage?() == true { return true }
      if ["a", "x", "v", "c", "z"].contains(k) {
        let map = ["a": "selectAll:", "x": "cut:", "v": "paste:", "c": "copy:", "z": "undo:"]
        return NSApp.sendAction(NSSelectorFromString(map[k]!), to: nil, from: self)
      }
    }
    return super.performKeyEquivalent(with: event)
  }
  func tell(_ script: String, args: Map = [:], done: (() -> Void)? = nil) {
    callAsyncJavaScript(script, arguments: args, in: nil, in: .page) { result in
      #if QA
        if case .failure(let why) = result {
          print("Native-to-web call failed:", why.localizedDescription)
        }
      #endif
      done?()
    }
  }
}
class SimplePanel: NSPanel {
  override var canBecomeMain: Bool { false }
  override var canBecomeKey: Bool { false }
}
final class WorkPanel: SimplePanel {
  override var canBecomeKey: Bool { true }
  override func sendEvent(_ event: NSEvent) {
    if event.type == .leftMouseDown {
      let pt = event.locationInWindow
      if pt.y > frame.height - 60
        && pt.x < min(228, frame.width * 0.28)
      {
        performDrag(with: event)
        return
      }
    }
    super.sendEvent(event)
  }
  var onClose: (() -> Void)?
  override func cancelOperation(_ sender: Any?) { onClose?() }
  override func performKeyEquivalent(with e: NSEvent) -> Bool {
    let flags = e.modifierFlags.intersection([.command, .option, .control, .shift])
    let key = e.charactersIgnoringModifiers?.lowercased()
    if flags == [.command] && key == "w" {
      onClose?()
      return true
    }
    if flags == [.command] && key == "q" {
      NSApp.terminate(nil)
      return true
    }
    return super.performKeyEquivalent(with: e)
  }
}
final class RadioPanel: SimplePanel {
  var pendant: ((NSPoint) -> Bool)?
  var tug: ((CGFloat, Bool) -> Void)?
  private var onGem = false
  var moved: ((NSPoint, Bool, CGFloat, NSPoint) -> Void)?
  var menuBuilder: (() -> NSMenu)?
  private var initial: NSPoint?, origin = NSZeroPoint, last = NSZeroPoint
  private(set) var dragging = false
  private(set) var suppressUntil = 0.0
  override func sendEvent(_ event: NSEvent) {
    let p = convertPoint(toScreen: event.locationInWindow)
    switch event.type {
    case .rightMouseDown, .rightMouseUp:
      if event.type == .rightMouseDown { menuBuilder?().popUp(positioning: nil, at: p, in: nil) }
      return
    case .leftMouseDown:
      onGem = pendant?(event.locationInWindow) ?? false
      initial = p
      origin = frame.origin
      last = p
      dragging = false
    case .leftMouseDragged:
      guard let start = initial else { break }
      let dx = p.x - start.x
      let dy = p.y - start.y
      if dragging || hypot(dx, dy) > 3.6 {
        if !dragging && abs(dy) > abs(dx) * 1.1 { onGem = false }
        dragging = true
        if onGem {
          tug?(dx, false)
        } else {
          moved?(NSPoint(x: origin.x + dx, y: origin.y + dy), false, p.x - last.x, p)
        }
        last = p
      }
    case .leftMouseUp:
      if dragging {
        suppressUntil = ProcessInfo.processInfo.systemUptime + 0.16
        if onGem { tug?(0, true) } else { moved?(frame.origin, true, 0, p) }
      }
      initial = nil
      dragging = false
    default: break
    }
    super.sendEvent(event)
  }
}
final class SceneCard: NSView {
  let blur = NSVisualEffectView()
  let web: WebSurface
  init(size: NSSize, web: WebSurface, glass: Bool) {
    self.web = web
    super.init(frame: .init(origin: .zero, size: size))
    wantsLayer = true
    if glass {
      blur.blendingMode = .behindWindow
      blur.material = .hudWindow
      blur.state = .active
      blur.appearance = NSAppearance(named: .darkAqua)
      blur.wantsLayer = true
      blur.layer?.masksToBounds = true
      blur.layer?.cornerCurve = .continuous
      addSubview(blur)
    }
    web.frame = bounds
    web.autoresizingMask = [.width, .height]
    web.setValue(false, forKey: "drawsBackground")
    web.underPageBackgroundColor = .clear
    addSubview(web)
  }
  func resize(_ size: NSSize, zoom: CGFloat, mini: Bool) {
    frame.size = size
    blur.frame = NSRect(
      x: 3 * zoom, y: 4 * zoom, width: size.width - 6 * zoom, height: (mini ? 44 : 60) * zoom)
    blur.layer?.cornerRadius = (mini ? 18 : 22) * zoom
    if abs(web.pageZoom - zoom) > 0.0001 { web.pageZoom = zoom }
    web.frame = bounds
  }
  required init?(coder: NSCoder) { nil }
}
/// A continuous window translation uses a single interruptible animator per surface.
final class Reveal {
  private var generation = 0
  func run(
    _ panel: NSPanel, origin: NSPoint, offset: NSPoint, show: Bool, still: Bool,
    duration: Double = 0.22, completion: (() -> Void)? = nil
  ) {
    generation += 1
    let token = generation
    let start = NSPoint(x: origin.x + offset.x, y: origin.y + offset.y)
    if show && !panel.isVisible {
      panel.alphaValue = still ? 1 : 0
      panel.setFrameOrigin(still ? origin : start)
      panel.orderFrontRegardless()
    }
    let end = show ? origin : start
    func finish() {
      guard self.generation == token else { return }
      if !show { panel.orderOut(nil) }
      panel.setFrameOrigin(origin)
      panel.alphaValue = 1
      completion?()
    }
    if still || !panel.isVisible {
      finish()
      return
    }
    NSAnimationContext.runAnimationGroup(
      { ctx in
        ctx.duration = show ? duration : duration * 0.74
        ctx.timingFunction =
          show
          ? CAMediaTimingFunction(controlPoints: 0.18, 0.88, 0.28, 1)
          : CAMediaTimingFunction(controlPoints: 0.44, 0, 0.65, 1)
        panel.animator().alphaValue = show ? 1 : 0
        panel.animator().setFrameOrigin(end)
      }, completionHandler: finish)
  }
}
