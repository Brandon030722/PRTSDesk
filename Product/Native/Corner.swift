import AppKit
import SwiftUI

private struct CornerButton: ButtonStyle {
  let primary: Bool
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.system(size: 13, weight: .medium))
      .lineLimit(2)
      .multilineTextAlignment(.leading)
      .padding(.vertical, 9).padding(.horizontal, 12)
      .frame(maxWidth: .infinity, alignment: .leading)
      .foregroundStyle(primary ? Color(red: 0.53, green: 0.96, blue: 1) : Color.white.opacity(0.95))
      .background(
        .white.opacity(configuration.isPressed ? 0.16 : 0.055),
        in: RoundedRectangle(cornerRadius: 12)
      )
      .overlay(
        RoundedRectangle(cornerRadius: 12).stroke(
          primary ? Color.cyan.opacity(0.31) : Color.white.opacity(0.15))
      )
      .contentShape(RoundedRectangle(cornerRadius: 12))
      .scaleEffect(configuration.isPressed ? 0.976 : 1)
  }
}
struct CornerReply: View {
  var data: Map
  var run: (String) -> Void
  var body: some View {
    let accent = Color(red: 0.57, green: 0.94, blue: 1)
    VStack(alignment: .leading, spacing: 11) {
      HStack(spacing: 7) {
        Image(systemName: integer(data["id"]) == 0 ? "waveform" : "envelope.open")
          .font(.system(size: 13, weight: .medium)).foregroundStyle(accent)
        Text(string(data["name"])).font(.system(size: 15, weight: .semibold))
        Text(string(data["kind"])).font(.system(size: 11, weight: .medium)).foregroundStyle(accent)
        Spacer()
        Button {
          run("close")
        } label: {
          Image(systemName: "xmark").font(.system(size: 11, weight: .semibold)).frame(
            width: 24, height: 24
          )
          .background(.white.opacity(0.08), in: Circle())
        }.buttonStyle(.plain).help("收回").accessibilityLabel("收回短笺")
      }
      if !string(data["subtitle"]).isEmpty {
        Text(string(data["subtitle"])).font(.system(size: 12.5)).lineSpacing(2.5).lineLimit(3)
          .foregroundStyle(Color.white.opacity(0.74)).fixedSize(horizontal: false, vertical: true)
      }
      Text(string(data["text"])).font(.system(size: 14.5, weight: .regular)).lineSpacing(3)
        .lineLimit(5).fixedSize(horizontal: false, vertical: true)
      let items = data["options"] as? [Map] ?? []
      VStack(spacing: 7) {
        ForEach(items.indices, id: \.self) { i in
          Button {
            run(string(items[i]["id"]))
          } label: {
            HStack {
              Text(string(items[i]["label"]))
              Spacer(minLength: 4)
              Image(systemName: "arrow.turn.down.left").font(.system(size: 11, weight: .medium))
            }
          }.buttonStyle(CornerButton(primary: i == 0))
        }
      }
      HStack(spacing: 10) {
        Button {
          run("mail")
        } label: {
          Label("完整通讯", systemImage: "rectangle.expand.vertical")
        }
        if enabled(data["defer"]) {
          Button {
            run("defer")
          } label: {
            Text("请助理转交")
          }
        }
        Spacer()
        if enabled(data["quiet"]) {
          Button {
            run("quiet")
          } label: {
            Label("静默 5 分钟", systemImage: "bell.slash")
          }
        }
      }.font(.system(size: 12)).buttonStyle(.plain).foregroundStyle(Color.white.opacity(0.85))
        .padding(.top, 1)
    }
    .foregroundStyle(Color.white)
    .padding(.init(top: 13, leading: 17, bottom: 15, trailing: 17))
    .frame(width: 321)
    .background(
      LinearGradient(
        colors: [
          Color(red: 0.105, green: 0.206, blue: 0.296).opacity(0.97),
          Color(red: 0.026, green: 0.082, blue: 0.152).opacity(0.985),
        ], startPoint: .topLeading, endPoint: .bottomTrailing),
      in: RoundedRectangle(cornerRadius: 22, style: .continuous)
    )
    .overlay(
      RoundedRectangle(cornerRadius: 22).stroke(
        LinearGradient(
          colors: [Color.white.opacity(0.64), Color.white.opacity(0.1), Color.cyan.opacity(0.29)],
          startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: 1)
    )
    .padding(1)
    .environment(\.colorScheme, .dark)
  }
}
final class QuickWindow: SimplePanel {
  var action: ((String) -> Void)?
  var restingOrigin = NSZeroPoint
  var mailID = 0
  var showingAssistant = false
  var shown = false
  var rev = 0
  private var display: Map = [:]
  private lazy var wrapper: NSHostingView<CornerReply> = {
    let v = NSHostingView(rootView: content([:]))
    v.wantsLayer = true
    return v
  }()
  private func content(_ data: Map) -> CornerReply {
    CornerReply(data: data, run: { [weak self] key in self?.action?(key) })
  }
  let reveal = Reveal()
  func refresh(_ pack: Map, anchor: NSPanel, bounds: NSRect, reduced: Bool, animate: Bool) {
    guard let screen = (anchor.screen ?? NSScreen.main) else { return }
    let before = isVisible && shown
    shown = true
    mailID = integer(pack["id"])
    showingAssistant = mailID == 0
    let visibleData = pack.filter { $0.key != "read" }
    // Opening an unread letter marks it as read immediately. That store update must not
    // replace the buttons under the pointer, reflow the sheet or cancel its entrance.
    if before && NSDictionary(dictionary: display).isEqual(to: visibleData) { return }
    display = visibleData
    wrapper.rootView = content(visibleData)
    let size = wrapper.fittingSize
    let f = screen.visibleFrame
    let h = bounds
    let above = h.maxY + size.height + 8 < f.maxY
    let p = NSPoint(x: h.maxX - size.width - 2, y: above ? h.maxY + 3 : h.minY - size.height - 6)
    restingOrigin = bounded(p, size: size, in: f)
    if contentView !== wrapper { contentView = wrapper }
    setContentSize(size)
    level = anchor.level
    if before {
      setFrameOrigin(restingOrigin)
      if animate && !reduced {
        let fade = CABasicAnimation(keyPath: "opacity")
        fade.fromValue = 0.58
        fade.toValue = 1
        let rise = CABasicAnimation(keyPath: "transform.translation.y")
        rise.fromValue = above ? -6 : 6
        rise.toValue = 0
        let page = CAAnimationGroup()
        page.duration = 0.22
        page.timingFunction = CAMediaTimingFunction(controlPoints: 0.12, 0.82, 0.27, 1)
        page.animations = [fade, rise]
        wrapper.layer?.add(page, forKey: "page")
      }
    } else {
      reveal.run(
        self, origin: restingOrigin, offset: NSPoint(x: 9, y: above ? -13 : 13), show: true,
        still: reduced, duration: 0.24)
    }
  }
  func tuck(_ animate: Bool = true) {
    guard shown else { return }
    shown = false
    reveal.run(
      self, origin: restingOrigin, offset: NSPoint(x: 6, y: -12), show: false, still: !animate)
  }
}
extension Controller {
  func quick(_ selection: Int = 0, assistant: Bool = false, animate: Bool = true) {
    guard !hidden, !hud.ignoresMouseEvents else { return }
    if enabled(store.prefs["privacy"]) {
      openDesk("mail")
      return
    }
    if deskRequested {
      openDesk("mail")
      return
    }
    hideSlip(false)
    guard let raw = store.js("quickPack", [selection, assistant])?.toString(),
      let pack = object(raw)
    else { return }
    let id = integer(pack["id"])
    quickPanel.rev = integer(store.frame["version"])
    quickPanel.refresh(pack, anchor: hud, bounds: dockBounds, reduced: still, animate: animate)
    if id > 0 && !enabled(pack["read"]) { pulse(["type": "openMail", "id": id]) }
  }
  func quickAction(_ id: String) {
    let target = quickPanel.mailID
    switch id {
    case "close": quickPanel.tuck(!still)
    case "quiet":
      pulse(["type": "quiet", "value": "5"])
      quickPanel.tuck(!still)
    case "defer":
      pulse(["type": "reply", "id": target, "value": "defer"])
      quickPanel.tuck(!still)
    case "joined", "ask", "further", "late":
      pulse(["type": "reply", "id": target, "value": id])
      hudWeb.tell("window.DockView.sent()")
    case "begin":
      guard string(store.frame["state"]) == "idle" else { return }
      quickPanel.tuck(!still)
      pulse(["type": "start"])
      if deskRequested && store.live { closeDesk() }
    case "assistant": quick(assistant: true)
    case "switch": quick()
    case "mail": openDesk(target > 0 ? "letter-\(target)" : "mail")
    case "plan", "report": openDesk("home")
    case "life": openDesk("life")
    case "work": openDesk("work")
    case "visit":
      let next = integer(store.snapshot()["nextMail"])
      pulse(["type": "visit"])
      if integer(store.snapshot()["nextMail"]) > next { quick(next) } else { quick() }
    case "toggle": pulse(["type": "toggle"])
    default:
      if id.hasPrefix("care-"), let n = Int(id.dropFirst(5)) {
        pulse(["type": "care", "id": n])
        hudWeb.tell("window.DockView.motion('wave')")
      }
    }
  }
}
