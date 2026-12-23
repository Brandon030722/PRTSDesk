import AppKit
import SwiftUI

private struct CornerButton: ButtonStyle {
  let primary: Bool
  let accent: Color
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.system(size: 13, weight: .medium))
      .lineLimit(2)
      .multilineTextAlignment(.leading)
      .padding(.vertical, 9).padding(.horizontal, 12)
      .frame(maxWidth: .infinity, alignment: .leading)
      .foregroundStyle(primary ? accent : Color.white.opacity(0.95))
      .background(
        .white.opacity(configuration.isPressed ? 0.16 : 0.055),
        in: RoundedRectangle(cornerRadius: 12)
      )
      .overlay(
        RoundedRectangle(cornerRadius: 12).stroke(
          primary ? accent.opacity(0.38) : Color.white.opacity(0.15))
      )
      .contentShape(RoundedRectangle(cornerRadius: 12))
      .scaleEffect(configuration.isPressed ? 0.976 : 1)
  }
}

struct CornerReply: View {
  var data: Map
  var run: (String) -> Void
  var body: some View {
    let isToast = enabled(data["toast"])
    let accent = Color(red: 0.57, green: 0.94, blue: 1.0)
    Group {
      if isToast {
        HStack(alignment: .center, spacing: 8) {
          Button {
            run("expand")
          } label: {
            HStack(alignment: .center, spacing: 11) {
              Image(systemName: "envelope.badge.fill")
                .font(.system(size: 16, weight: .medium))
                .foregroundStyle(accent)
                .frame(width: 34, height: 34)
                .background(accent.opacity(0.14), in: Circle())
                .overlay(Circle().stroke(accent.opacity(0.35), lineWidth: 1))
              VStack(alignment: .leading, spacing: 3) {
                HStack(spacing: 6) {
                  Text(string(data["name"])).font(.system(size: 13.5, weight: .semibold))
                  Text("新来信").font(.system(size: 10.5, weight: .medium)).foregroundStyle(accent)
                  Spacer(minLength: 4)
                  Text("点击回复").font(.system(size: 10.5)).foregroundStyle(Color.white.opacity(0.58))
                }
                Text(string(data["text"]))
                  .font(.system(size: 13, weight: .regular))
                  .foregroundStyle(Color.white.opacity(0.92))
                  .lineLimit(2)
                  .multilineTextAlignment(.leading)
                  .fixedSize(horizontal: false, vertical: true)
              }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .contentShape(Rectangle())
          }
          .buttonStyle(.plain)
          .help("展开来信快速回复")
          .accessibilityLabel("展开来信快速回复")
          Button {
            run("close")
          } label: {
            Image(systemName: "xmark").font(.system(size: 10, weight: .semibold))
              .frame(width: 22, height: 22)
              .background(.white.opacity(0.08), in: Circle())
          }.buttonStyle(.plain).help("收起").accessibilityLabel("收起来信提示")
        }
        .padding(.vertical, 11).padding(.horizontal, 12)
        .frame(width: 294)
      } else {
        VStack(alignment: .leading, spacing: 11) {
          HStack(spacing: 7) {
            Image(systemName: "envelope.open")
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
            }.buttonStyle(.plain).help("收回").accessibilityLabel("收回快回卡片")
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
              }.buttonStyle(CornerButton(primary: i == 0, accent: accent))
            }
          }
          HStack(spacing: 10) {
            Button {
              run("mail")
            } label: {
              Label("打开通讯", systemImage: "arrow.up.right.square")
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
        .padding(.init(top: 13, leading: 15, bottom: 14, trailing: 15))
        .frame(width: 294)
      }
    }
    .foregroundStyle(Color.white)
    .background(
      LinearGradient(
        colors: [
          Color(red: 0.105, green: 0.206, blue: 0.296).opacity(0.97),
          Color(red: 0.026, green: 0.082, blue: 0.152).opacity(0.985),
        ], startPoint: .topLeading, endPoint: .bottomTrailing),
      in: RoundedRectangle(cornerRadius: isToast ? 19 : 22, style: .continuous)
    )
    .overlay(
      RoundedRectangle(cornerRadius: isToast ? 19 : 22, style: .continuous).stroke(
        LinearGradient(
          colors: [Color.white.opacity(0.52), Color.white.opacity(0.1), accent.opacity(0.36)],
          startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: 1)
    )
    .padding(1)
    .environment(\.colorScheme, .dark)
  }
}

final class QuickWindow: SimplePanel {
  var action: ((String) -> Void)?
  var onChange: (() -> Void)?
  var restingOrigin = NSZeroPoint
  var mailID = 0
  var isToast = false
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
  func reposition(anchor: NSPanel, bounds: NSRect) {
    guard shown, let screen = (anchor.screen ?? NSScreen.main) else { return }
    let size = frame.size
    let f = screen.visibleFrame
    let h = bounds
    let above = h.maxY + size.height + 8 < f.maxY
    let p = NSPoint(x: h.maxX - size.width, y: above ? h.maxY + 4 : h.minY - size.height - 6)
    restingOrigin = bounded(p, size: size, in: f)
    level = anchor.level
    if frame.origin != restingOrigin { setFrameOrigin(restingOrigin) }
  }
  func refresh(_ pack: Map, anchor: NSPanel, bounds: NSRect, reduced: Bool, animate: Bool) {
    guard let screen = (anchor.screen ?? NSScreen.main) else { return }
    let before = isVisible && shown
    shown = true
    isToast = enabled(pack["toast"])
    mailID = integer(pack["id"])
    let visibleData = pack.filter { $0.key != "read" }
    // Opening an unread letter marks it as read immediately. That store update must not
    // replace the buttons under the pointer, reflow the sheet or cancel its entrance.
    if before && NSDictionary(dictionary: display).isEqual(to: visibleData) {
      reposition(anchor: anchor, bounds: bounds)
      return
    }
    display = visibleData
    wrapper.rootView = content(visibleData)
    let size = wrapper.fittingSize
    let f = screen.visibleFrame
    let h = bounds
    let above = h.maxY + size.height + 8 < f.maxY
    let p = NSPoint(x: h.maxX - size.width, y: above ? h.maxY + 4 : h.minY - size.height - 6)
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
    onChange?()
  }
  func tuck(_ animate: Bool = true) {
    guard shown else { return }
    shown = false
    isToast = false
    reveal.run(
      self, origin: restingOrigin, offset: NSPoint(x: 6, y: -12), show: false, still: !animate)
    onChange?()
  }
}

extension Controller {
  func quick(_ selection: Int = 0, animate: Bool = true) {
    guard !hidden, !hud.ignoresMouseEvents else { return }
    if enabled(store.prefs["privacy"]) || deskRequested {
      openDesk("mail")
      return
    }
    dismissTimer?.invalidate()
    dismissTimer = nil
    guard let raw = store.js("quickPack", [selection, false])?.toString(),
      let pack = object(raw)
    else { return }
    let id = integer(pack["id"])
    guard id > 0 else {
      quickPanel.tuck(false)
      openDesk("mail")
      return
    }
    quickPanel.rev = integer(store.frame["version"])
    quickPanel.refresh(pack, anchor: hud, bounds: dockBounds, reduced: still, animate: animate)
    if !enabled(pack["read"]) { pulse(["type": "openMail", "id": id]) }
  }
  func quickAction(_ id: String) {
    let target = quickPanel.mailID
    switch id {
    case "expand":
      quick(target)
    case "close":
      dismissTimer?.invalidate()
      dismissTimer = nil
      quickPanel.tuck(!still)
    case "quiet":
      quickPanel.tuck(!still)
      pulse(["type": "quiet", "value": "5"])
    case "defer":
      quickPanel.tuck(!still)
      pulse(["type": "reply", "id": target, "value": "defer"])
    case "joined", "ask", "further", "late":
      pulse(["type": "reply", "id": target, "value": id])
      hudWeb.tell("window.DockView.sent()")
    case "begin":
      guard string(store.frame["state"]) == "idle" else { return }
      quickPanel.tuck(!still)
      pulse(["type": "start"])
      if store.live {
        if readyHUD { hudWeb.tell("window.DockView.motion('wave')") }
        if deskRequested { closeDesk() }
      }
    case "mail": openDesk(target > 0 ? "letter-\(target)" : "mail")
    default: break
    }
  }
}
