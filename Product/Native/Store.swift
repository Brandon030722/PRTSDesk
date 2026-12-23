import Foundation
import JavaScriptCore

typealias Map = [String: Any]
func number(_ value: Any?) -> Double { (value as? NSNumber)?.doubleValue ?? 0 }
func integer(_ value: Any?) -> Int { (value as? NSNumber)?.intValue ?? 0 }
func enabled(_ value: Any?) -> Bool { (value as? NSNumber)?.boolValue ?? false }
func string(_ value: Any?) -> String { value as? String ?? "" }
func encode(_ value: Any) -> String? {
  guard JSONSerialization.isValidJSONObject(value),
    let d = try? JSONSerialization.data(withJSONObject: value)
  else { return nil }
  return String(data: d, encoding: .utf8)
}
func object(_ value: String) -> Map? {
  try? JSONSerialization.jsonObject(with: Data(value.utf8)) as? Map
}
func rawMilliseconds() -> Double { Date().timeIntervalSince1970 * 1000 }

let resourceDir = Bundle.main.resourceURL!.appendingPathComponent("Pages", isDirectory: true)
enum DeskProblem: Error { case package, badRuntime, invalidSave }
final class Store {
  let root: URL
  let resources: URL
  let core: JSContext
  private let fm = FileManager.default
  private var lastTime: TimeInterval = 0
  private var lastSaved: Data?
  private(set) var warning = ""
  private(set) var frame = Map()
  var prefs: Map { frame["prefs"] as? Map ?? [:] }
  var live: Bool { enabled(frame["active"]) }
  var isPaused: Bool { string(frame["state"]).lowercased().contains("paused") }
  private var stateURL: URL { root.appendingPathComponent("duty.json") }
  private var fallbackURL: URL { root.appendingPathComponent("previous.json") }
  private var recoveryMessage = ""
  var mockedDate: Double?
  var now: Double { mockedDate ?? rawMilliseconds() }
  init(root: URL, from resources: URL = resourceDir) throws {
    self.root = root
    self.resources = resources
    try fm.createDirectory(
      at: root, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
    guard let context = JSContext() else { throw DeskProblem.badRuntime }
    core = context
    var caught = false
    context.exceptionHandler = { _, _ in caught = true }
    for name in ["catalog", "assistant", "life", "domain"] {
      let path = resources.appendingPathComponent(name + ".js")
      let input = try String(contentsOf: path, encoding: .utf8)
      context.evaluateScript(input, withSourceURL: path)
      if caught { throw DeskProblem.package }
    }
    let exists = fm.fileExists(atPath: stateURL.path)
    let hasFallback = fm.fileExists(atPath: fallbackURL.path)
    let read: (URL) -> Data? = { url in
      guard let data = try? Data(contentsOf: url), !data.isEmpty,
        let text = String(data: data, encoding: .utf8)
      else { return nil }
      caught = false
      let result = context.objectForKeyedSubscript("loadDesk")?.call(withArguments: [text])
      return !caught && result?.toBool() == true ? data : nil
    }
    if let previous = read(stateURL) {
      lastSaved = previous
    } else if let previous = read(fallbackURL) {
      lastSaved = previous
      if exists {
        try fm.copyItem(
          at: stateURL,
          to: root.appendingPathComponent("保留的原始存档-" + String(Int(rawMilliseconds())) + ".json"))
      }
      recoveryMessage = "已从上一份快照恢复。原始存档保留在应用数据目录。"
    } else if exists || hasFallback {
      throw DeskProblem.invalidSave
    } else {
      context.objectForKeyedSubscript("loadDesk")?.call(withArguments: [""])
      if caught { throw DeskProblem.badRuntime }
    }
    lastTime = ProcessInfo.processInfo.systemUptime
    advance()
  }
  func js(_ method: String, _ args: [Any] = []) -> JSValue? {
    core.objectForKeyedSubscript(method)?.call(withArguments: args)
  }
  func raw() -> String { js("snapshotDesk")?.toString() ?? "" }
  func snapshot() -> Map { object(raw()) ?? [:] }
  func persist(stripOld: Bool = false) {
    let text = raw()
    guard !text.isEmpty, text.first == "{" else {
      warning = "未能读取本次记录，请先不要退出。"
      return
    }
    let data = Data(text.utf8)
    do {
      if let previous = lastSaved, !stripOld && previous != data {
        try previous.write(to: fallbackURL, options: .atomic)
      }
      try data.write(to: stateURL, options: .atomic)
      if stripOld { try data.write(to: fallbackURL, options: .atomic) }
      lastSaved = data
      _ = js("didWrite", [now])
      warning = recoveryMessage
    } catch { warning = "记录尚未写入磁盘。请检查磁盘空间或目录权限，暂时不要退出。" }
  }
  @discardableResult
  func advance(_ command: Map = [:], jump: Double? = nil) -> Map {
    let uptime = ProcessInfo.processInfo.systemUptime
    let dt = jump ?? (mockedDate == nil ? max(0, uptime - lastTime) : 0)
    lastTime = uptime
    let instant = now
    let action = command.isEmpty ? "" : encode(command) ?? ""
    if let text = js("operate", [action, dt, instant])?.toString(),
      var f = object(text), f["failed"] == nil, f["state"] != nil
    {
      if enabled(f["save"]) { persist(stripOld: ["eraseOnline","forgetLife","forgetChat"].contains(string(command["type"]))) }
      if !warning.isEmpty { f["error"] = warning }
      frame = f
    } else {
      warning = "终端处理失败。请从菜单栏重新打开。"
      frame["error"] = warning
    }
    return frame
  }
  func exportText() -> String {
    let fmt = DateFormatter()
    fmt.dateFormat = "yyyy-MM-dd HH:mm"
    let db = snapshot()
    let sessions = db["history"] as? [Map] ?? []
    var lines = [
      "# 博士值班室 · 专注记录", "", "已交班 \(sessions.count) 次", "", "| 开始 | 结束 | 实际秒数 | 工作 | 手记 |",
      "|---|---|---:|---|---|",
    ]
    func stamp(_ value: Any?) -> String {
      fmt.string(from: Date(timeIntervalSince1970: number(value) / 1000))
    }
    func protect(_ v: Any?) -> String {
      string(v).replacingOccurrences(of: "|", with: "\\|").replacingOccurrences(
        of: "<", with: "&lt;"
      ).replacingOccurrences(of: "[", with: "\\[").replacingOccurrences(of: "\n", with: " ")
    }
    for item in sessions {
      lines.append(
        "| \(stamp(item["started"])) | \(stamp(item["ended"])) | \(integer(item["elapsed"])) | \(protect(item["label"])) | \(protect(item["note"])) |"
      )
    }
    lines += ["", "## 我的清单", ""]
    for job in db["work"] as? [Map] ?? [] {
      lines.append(
        "- [\(enabled(job["done"]) ? "x":" ")] \(protect(job["text"])) · \(integer(job["seconds"])) 秒"
      )
    }
    return lines.joined(separator: "\n") + "\n"
  }
}

extension Store {
  /// The exported scrapbook is strictly a fictional handover. It excludes notes, work and correspondence.
  func bookText(_ id: Int) -> String? {
    let db = snapshot()
    guard id > 0, number(db["total"]) >= 43200, let shelves = db["booklets"] as? Map,
      let chosen = shelves[String(id)] as? [Int], chosen.count > 0, chosen.count <= 3,
      let history = db["history"] as? [Map]
    else { return nil }
    let all = Array(history.filter { number($0["elapsed"]) >= 60 }.reversed())
    guard let end = all.firstIndex(where: { integer($0["id"]) == id }), end >= 6, (end + 1) % 7 == 0
    else { return nil }
    let group = all[(end - 6)...end]
    let selected = group.filter { chosen.contains(integer($0["id"])) }
    guard selected.count == chosen.count else { return nil }
    var lines = [
      "# 办公室周记 · 第 \((end+1)/7) 页", "",
      "七次交班  ·  累计专注 \(Int(group.reduce(0.0){$0+number($1["elapsed"])}/60)) 分钟", "",
    ]
    let formatter = DateFormatter()
    formatter.dateFormat = "yyyy-MM-dd HH:mm"
    for item in selected {
      let stamp = formatter.string(
        from: Date(timeIntervalSince1970: number(item["started"]) / 1000))
      let safe: (String) -> String = { k in
        string(item[k]).replacingOccurrences(of: "<", with: "&lt;").replacingOccurrences(
          of: "[", with: "\\["
        ).replacingOccurrences(of: "\n", with: " ")
      }
      lines += ["## \(stamp)　\(safe("kept"))", "", safe("result"), ""]
    }
    lines += ["---", "", "博士值班室 · 非官方同人手记", ""]
    return lines.joined(separator: "\n")
  }
}
