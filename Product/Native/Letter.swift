import AppKit
import QuartzCore

/// A short note arrives without taking focus or intercepting a click.
final class SlipView: NSView {
  static let lifetime = 8.0
  private let senderLabel = NSTextField(labelWithString: "")
  private let line = NSTextField(labelWithString: "")
  private let paper = CAGradientLayer()
  private let clock = CAShapeLayer()
  private let seal = CAShapeLayer()
  private let cover = CAShapeLayer()
  private let letter = CAShapeLayer()
  private let flap = CAShapeLayer()
  private let light = CAShapeLayer()
  private let back = CAShapeLayer()
  private let slot = NSView()
  private let teal = NSColor(calibratedRed: 0.017, green: 0.52, blue: 0.61, alpha: 1)
  private let rim = NSColor(calibratedRed: 0.18, green: 0.69, blue: 0.75, alpha: 0.77)

  private func polygon(_ vertices: [(CGFloat, CGFloat)]) -> CGPath {
    let p = CGMutablePath()
    for (i, coord) in vertices.enumerated() {
      let point = CGPoint(x: coord.0, y: coord.1)
      if i == 0 { p.move(to: point) } else { p.addLine(to: point) }
    }
    p.closeSubpath()
    return p
  }
  override init(frame frameRect: NSRect) {
    super.init(frame: frameRect)
    wantsLayer = true
    layer?.cornerRadius = 18
    layer?.masksToBounds = true
    layer?.cornerCurve = .continuous
    layer?.backgroundColor =
      NSColor(calibratedRed: 0.92, green: 0.97, blue: 1, alpha: 0.955).cgColor
    layer?.borderColor = NSColor.white.withAlphaComponent(0.91).cgColor
    layer?.borderWidth = 1
    paper.colors = [
      NSColor.white.withAlphaComponent(0.7).cgColor, rim.withAlphaComponent(0.07).cgColor,
      NSColor.white.withAlphaComponent(0.25).cgColor,
    ]
    paper.startPoint = .init(x: 0, y: 1)
    paper.endPoint = .init(x: 1, y: 0)
    layer?.addSublayer(paper)
    senderLabel.font = NSFont.systemFont(ofSize: 11.5, weight: .semibold)
    senderLabel.textColor = NSColor(calibratedRed: 0.04, green: 0.38, blue: 0.48, alpha: 1)
    line.font = NSFont.systemFont(ofSize: 13.5, weight: .medium)
    line.textColor = NSColor(calibratedRed: 0.035, green: 0.13, blue: 0.21, alpha: 1)
    slot.wantsLayer = true
    slot.frame = NSRect(x: 10, y: 10, width: 40, height: 40)
    addSubview(slot)
    for item in [senderLabel, line] {
      item.lineBreakMode = .byTruncatingTail
      item.maximumNumberOfLines = 1
      item.wantsLayer = true
      addSubview(item)
    }
    let colors: [(CAShapeLayer, NSColor, NSColor)] = [
      (seal, rim.withAlphaComponent(0.09), rim.withAlphaComponent(0.33)),
      (flap, teal.withAlphaComponent(0.65), teal),
      (back, teal, teal), (letter, .white, teal),
      (cover, NSColor(calibratedRed: 0.64, green: 0.88, blue: 0.93, alpha: 1), teal),
      (light, .white, teal), (clock, .clear, teal),
    ]
    for (shape, fill, stroke) in colors {
      slot.layer?.addSublayer(shape)
      shape.frame = slot.bounds
      shape.fillColor = fill.cgColor
      shape.strokeColor = stroke.cgColor
      shape.lineWidth = 1
      shape.lineJoin = .round
      shape.lineCap = .round
    }
    seal.path = CGPath(ellipseIn: slot.bounds.insetBy(dx: 2, dy: 2), transform: nil)
    flap.path = polygon([(10, 23), (20, 31), (30, 23)])
    back.path = polygon([(10, 23), (30, 23), (30, 13), (10, 13)])
    letter.path = CGPath(
      roundedRect: .init(x: 13, y: 16, width: 14, height: 12), cornerWidth: 1, cornerHeight: 1,
      transform: nil)
    cover.path = polygon([(10, 23), (20, 17), (30, 23), (30, 13), (10, 13)])
    light.path = polygon([(17.1, 17.5), (20, 20.3), (22.9, 17.5), (20, 14.7)])
    let arc = CGMutablePath()
    arc.addArc(
      center: .init(x: 20, y: 20), radius: 18, startAngle: CGFloat.pi / 2,
      endAngle: CGFloat.pi * 2.5, clockwise: false)
    clock.path = arc
    clock.lineWidth = 1.45
    clock.strokeEnd = 0
    setAccessibilityElement(true)
    setAccessibilityRole(.staticText)
  }
  func set(_ who: String, _ text: String, still: Bool) {
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    paper.frame = bounds
    senderLabel.stringValue = who + "   ·   舰内来信"
    line.stringValue = text
    senderLabel.frame = NSRect(x: 58, y: 32, width: bounds.width - 71, height: 18)
    line.frame = NSRect(x: 58, y: 10, width: bounds.width - 71, height: 21)
    setAccessibilityLabel(who + "，" + text)
    for item in [clock, letter, flap, senderLabel.layer, line.layer] { item?.removeAllAnimations() }
    CATransaction.commit()
    guard !still else { return }
    let tick = CABasicAnimation(keyPath: "strokeEnd")
    tick.fromValue = 1
    tick.toValue = 0
    tick.duration = Self.lifetime
    tick.timingFunction = CAMediaTimingFunction(name: .linear)
    clock.add(tick, forKey: "lifetime")
    let open = CAKeyframeAnimation(keyPath: "path")
    open.values = [
      polygon([(10, 23), (20, 17), (30, 23)]), polygon([(10, 23), (20, 23), (30, 23)]), flap.path!,
    ]
    open.duration = 0.25
    flap.add(open, forKey: "flap")
    let rise = CAKeyframeAnimation(keyPath: "transform.translation.y")
    rise.values = [-4.0, -4.0, 1.75, 0]
    rise.keyTimes = [0, 0.21, 0.68, 1]
    rise.duration = 0.54
    rise.timingFunctions = Array(repeating: CAMediaTimingFunction(name: .easeOut), count: 3)
    letter.add(rise, forKey: "letter")
    for (idx, item) in [senderLabel, line].enumerated() {
      let reveal = CABasicAnimation(keyPath: "opacity")
      reveal.fromValue = 0
      reveal.toValue = 1
      let lift = CABasicAnimation(keyPath: "transform.translation.y")
      lift.fromValue = -4
      lift.toValue = 0
      let bundle = CAAnimationGroup()
      bundle.animations = [reveal, lift]
      bundle.beginTime = CACurrentMediaTime() + Double(idx) * 0.06
      bundle.fillMode = .backwards
      bundle.duration = 0.27
      bundle.timingFunction = CAMediaTimingFunction(name: .easeOut)
      item.layer?.add(bundle, forKey: "appear")
    }
  }
  required init?(coder: NSCoder) { nil }
}
