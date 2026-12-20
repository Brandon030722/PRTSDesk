import Foundation
import Security

private struct ServiceSettings: Codable {
  var host = "", model = "", hasKey = false, used = 0, day = ""
  var capacity: Int?
  var ambient: Int?, interval: Int?, lastAuto: Date?
}
private struct KeyItem: Codable {
  let host: String
  let value: String
}
private enum Keychain {
  static var query: [String: Any] {
    [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: "studio.prtsdesk.local.link",
      kSecAttrAccount as String: "private.user.endpoint",
    ]
  }
  static func read(host: String) -> String? {
    var q = query
    q[kSecReturnData as String] = true
    var old: CFTypeRef?
    guard SecItemCopyMatching(q as CFDictionary, &old) == errSecSuccess, let data = old as? Data,
      let item = try? JSONDecoder().decode(KeyItem.self, from: data), item.host == host
    else { return nil }
    return item.value
  }
  static func store(key: String, host: String) -> Bool {
    if key.isEmpty { return remove() }
    guard let data = try? JSONEncoder().encode(KeyItem(host: host, value: key)) else {
      return false
    }
    let attrs = [kSecValueData as String: data]
    let rc = SecItemUpdate(query as CFDictionary, attrs as CFDictionary)
    if rc == errSecItemNotFound {
      return SecItemAdd(query.merging(attrs) { _, v in v } as CFDictionary, nil) == errSecSuccess
    }
    return rc == errSecSuccess
  }
  static func remove() -> Bool {
    let rc = SecItemDelete(query as CFDictionary)
    return rc == errSecSuccess || rc == errSecItemNotFound
  }
}
private final class DenyRedirect: NSObject, URLSessionTaskDelegate {
  func urlSession(
    _ session: URLSession, task: URLSessionTask,
    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
    completionHandler: @escaping @Sendable (URLRequest?) -> Void
  ) { completionHandler(nil) }
}
enum LinkError: Error {
  case unavailable, badJSON, format, empty, reasoningOnly, toolOnly, budget, filtered
  case provider, oversize, sensitive, tooLong(Int)
  case server(Int)
  case invalidKey
  var message: String {
    switch self {
    case .badJSON: return "接口没有返回有效的 JSON，请检查接口地址。"
    case .format: return "无法识别回复格式，请使用兼容 Chat Completions 的文本模型。"
    case .empty: return "接口返回了空消息，没有可显示的正文。"
    case .reasoningOnly: return "只收到推理内容，没有最终回复。请尝试关闭深度思考。"
    case .toolOnly: return "模型只返回了工具调用，没有正文。请换用纯文本对话模式。"
    case .budget: return "模型用完了输出额度，没写出正文。可尝试关闭深度思考。"
    case .filtered: return "服务商未提供这条回复，可以换个说法再试。"
    case .provider: return "服务商返回了错误，请检查模型名和可用额度。"
    case .oversize: return "接口返回的数据超过 128 KB，未载入。"
    case .sensitive: return "回复可能含有连接密钥，已拦截。"
    case .tooLong(let count): return "回复有 \(count) 字，超过 \(StoryRequest.maxReplyCharacters) 字上限。草稿已保留。"
    case .unavailable: return "接口没有响应。本地信件不变，本次不会重试。"
    case .server(413): return "这次对话超过了接口容量。已保留全部记忆，请换用更长上下文的模型。"
    case .server(let code): return "接口返回 HTTP \(code)，请检查服务地址和模型。未重试。"
    case .invalidKey: return "无法读取这个地址的密钥，请在偏好中重新保存。"
    }
  }
}
struct StoryRequest {
  let endpoint: URL, model: String, token: String, context: String, system: String
  var maxTokens = 1024
  var payload: [String: Any] {
    var body: [String: Any] = [
      "model": model, "stream": false, "max_tokens": maxTokens,
      "messages": [["role": "system", "content": system], ["role": "user", "content": context]],
    ]
    // The short response budget can be exhausted before this model produces a visible answer.
    if model.lowercased() == "qwen4-max" { body["enable_thinking"] = false }
    return body
  }
  func run() async throws -> (String, Int, [Map]?) {
    var request = URLRequest(url: endpoint)
    request.httpMethod = "POST"
    request.timeoutInterval = 25
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    if !token.isEmpty { request.setValue("Bearer " + token, forHTTPHeaderField: "Authorization") }
    request.httpBody = try JSONSerialization.data(withJSONObject: payload)
    let config = URLSessionConfiguration.ephemeral
    config.httpCookieStorage = nil
    config.httpShouldSetCookies = false
    config.urlCredentialStorage = nil
    config.urlCache = nil
    config.timeoutIntervalForRequest = 25
    config.timeoutIntervalForResource = 25
    config.waitsForConnectivity = false
    let noRedirect = DenyRedirect()
    let session = URLSession(configuration: config, delegate: noRedirect, delegateQueue: nil)
    defer { session.invalidateAndCancel() }
    let (bytes, response) = try await session.bytes(for: request)
    guard let http = response as? HTTPURLResponse else { throw LinkError.unavailable }
    if !(200...299).contains(http.statusCode) {
      if http.statusCode == 400 || http.statusCode == 422 {
        var excerpt = Data()
        for try await byte in bytes { if excerpt.count >= 4096 {break}; excerpt.append(byte) }
        let message = String(decoding:excerpt,as:UTF8.self).lowercased()
        if ["context_length","context length","context window","too many tokens","input too long","上下文长度"].contains(where: message.contains) { throw LinkError.server(413) }
      }
      throw LinkError.server(http.statusCode)
    }
    var data = Data()
    for try await byte in bytes {
      if data.count >= Self.maxBodyBytes { throw LinkError.oversize }
      data.append(byte)
    }
    let (text, used, notes) = try Self.parse(data)
    guard token.isEmpty || !text.contains(token) else { throw LinkError.sensitive }
    if !token.isEmpty, let notes = notes,
       notes.contains(where: { row in row.values.contains { string($0).contains(token) } }) {
      throw LinkError.sensitive
    }
    return (text, used, notes)
  }
}
final class Link {
  let location: URL
  let simulated: Bool
  private var stored = ServiceSettings()
  private var sentRequests: [String] = []
  private var safe = true
  private(set) var busy = false
  init(root: URL, simulated: Bool = false) {
    self.location = root.appendingPathComponent("connection.json")
    self.simulated = simulated
    if FileManager.default.fileExists(atPath: location.path) {
      if let data = try? Data(contentsOf: location),
        let persisted = try? JSONDecoder().decode(ServiceSettings.self, from: data)
      {
        stored = persisted
      } else {
        safe = false
      }
    }
  }
  static func normalized(_ raw: String) -> URL? {
    let s = raw.trimmingCharacters(in: .whitespacesAndNewlines)
    guard s.count <= 480, !s.contains("\\"), !s.contains(where: { $0.isWhitespace }),
      var c = URLComponents(string: s), let host = c.host, !host.isEmpty,
      c.user == nil, c.password == nil, c.query == nil, c.fragment == nil,
      !c.path.contains(".."), !c.path.contains("//"),
      c.scheme == "https"
        || c.scheme == "http" && ["127.0.0.1", "localhost", "[::1]", "::1"].contains(host),
      c.port.map({ (1...65535).contains($0) }) ?? true
    else { return nil }
    while c.path.hasSuffix("/") { c.path.removeLast() }
    if !c.path.hasSuffix("/chat/completions") { c.path += "/chat/completions" }
    return c.url
  }
  private var day: String {
    let c = Calendar.current.dateComponents([.year, .month, .day], from: Date())
    return "\(c.year ?? 0)-\(c.month ?? 0)-\(c.day ?? 0)"
  }
  private var count: Int { stored.day == day ? stored.used : 0 }
  private var mode: Int { [1,2].contains(stored.ambient ?? 0) ? stored.ambient! : 0 }
  var autoEnabled: Bool { mode > 0 && safe && !busy }
  private var interval: Int { max(15, stored.interval ?? 30) }
  private var revision = 0
  private var lastResult = ""
  private var sorting = false
  private var stopSorting = false
  private var progress = ""
  private var window: Int {stored.capacity ?? 16384}
  var profile: Map {
    [
      "host": stored.host, "model": stored.model, "hasKey": stored.hasKey, "used": count,
      "capacity":window, "sorting":sorting, "progress":progress, "busy": busy, "ambient": mode, "interval": interval, "recent": lastResult,
    ]
  }
  private func persist(_ conf: ServiceSettings) throws {
    try JSONEncoder().encode(conf).write(to: location, options: .atomic)
    stored = conf
  }
  func overheard(_ event: Map, store: Store, append: @escaping (Map) -> Void) {
    guard safe, mode > 0, !busy, !stored.model.isEmpty,
      let url = Self.normalized(stored.host),
      !simulated || ["127.0.0.1", "localhost", "[::1]"].contains(url.host ?? ""),
      Date().timeIntervalSince(stored.lastAuto ?? .distantPast) >= Double(interval) * 60
    else { return }
    let shift = integer(event["shift"]), at = integer(event["at"])
    guard let raw = store.js("prepareLife", [shift, at, mode])?.toString(), let data = object(raw),
      let system = data["system"] as? String, let context = data["context"] as? String else { return }
    var token = ""
    if stored.hasKey {
      guard !simulated, let saved = Keychain.read(host: stored.host), !saved.isEmpty else { return }
      token = saved
    }
    let request = StoryRequest(endpoint: url, model: stored.model, token: token, context: context, system: system, maxTokens: 260)
    var next = stored
    next.used = count + 1
    next.day = day
    next.lastAuto = Date()
    do { try persist(next) } catch { return }
    let rev = revision
    busy = true
    Task { @MainActor in
      defer { self.busy = false }
      do {
        let (answer, _, _) = try await request.run()
        guard rev == self.revision, self.mode > 0,
          store.js("prepareLife", [shift, at, self.mode])?.toString() == raw else { return }
        self.lastResult = "最近一次收到接口回复，格式不符时保留原对话。"
        append(["type": "lifeExtra", "id": at, "shift": shift, "value": answer])
      } catch {
        if rev == self.revision { self.lastResult = (error as? LinkError ?? .unavailable).message }
      }
    }
  }
  func handle(
    _ cmd: Map, store: Store, notify: @escaping (Map) -> Void, append: @escaping (Map) -> Void
  ) {
    let type = string(cmd["type"])
    func feedback(_ msg: String, kind: String = "end", more: Map = [:]) {
      var m: Map = ["kind": kind, "message": msg, "profile": profile]
      if type == "apiSend" { m["requestID"] = string(cmd["requestID"]) }
      for (k, v) in more { m[k] = v }
      notify(m)
    }
    if type == "stopArchive" { stopSorting = true; return }
    if type == "apiLife" && safe {
      let value = integer(cmd["value"]), minutes = integer(cmd["interval"])
      guard (0...2).contains(value), [15,30,60,90].contains(minutes),
        !stored.host.isEmpty, !stored.model.isEmpty,
        value == 0 || enabled(cmd["confirm"]) else {
        feedback("请先保存连接，开启自动续写需确认发送范围。")
        return
      }
      var next = stored
      next.ambient = value
      next.interval = minutes
      do {
        try persist(next)
        revision += 1
        lastResult = ""
        feedback(value == 0 ? "自动续写已关闭。" : "从下一次符合条件的对话开始。", kind: "saved")
      } catch { feedback("自动续写设置未能保存。") }
      return
    }
    if busy {
      feedback("还在等待上一条请求。", kind: "wait")
      return
    }
    if !safe {
      feedback("接口设置文件不可读。请先备份应用数据，当前保持离线。")
      return
    }
    switch type {
    case "apiArchive":
      let target = integer(cmd["id"])
      guard enabled(cmd["confirm"]), let endpoint = Self.normalized(stored.host),
            !stored.model.isEmpty, string(cmd["host"]) == stored.host, string(cmd["model"]) == stored.model,
            !simulated || ["127.0.0.1","localhost","[::1]"].contains(endpoint.host ?? "") else {
        feedback("请先确认整理范围和接口。", kind:"archive"); return
      }
      var key = ""
      if stored.hasKey {
        guard !simulated, let saved = Keychain.read(host:stored.host), !saved.isEmpty else {
          feedback(LinkError.invalidKey.message,kind:"archive");return
        }
        key = saved
      }
      busy = true; sorting = true; stopSorting = false; progress = "正在整理旧信"
      feedback("",kind:"archive")
      Task { @MainActor in
        var completed = 0, usedTokens = 0, failure = ""
        let initial = store.js("chatEpoch")?.toInt32()
        defer {
          self.busy = false; self.sorting = false
          let result = !failure.isEmpty ? failure : (self.stopSorting ? "已暂停" : "整理完毕")
          self.progress = "\(result) · \(completed) 批 · \(usedTokens) tokens"
          feedback(self.progress,kind:"archive")
        }
        while !self.stopSorting, initial == store.js("chatEpoch")?.toInt32(),
              let raw = store.js("historyJob",[target])?.toString(), let data = object(raw),
              let ticket = data["ticket"] as? String, let system = data["system"] as? String,
              let context = data["context"] as? String {
          var items = [Map]()
          if !enabled(data["skip"]) {
            var conf = self.stored
            conf.used = self.count + 1; conf.day = self.day
            do {
              try self.persist(conf)
              let request = StoryRequest(endpoint:endpoint, model:conf.model, token:key, context:context, system:system, maxTokens:1800)
              let (_, tokens, notes) = try await request.run()
              usedTokens += tokens
              guard let notes = notes else {failure = "没有收到可读的记忆，已暂停";break}
              items = notes
            } catch {failure = (error as? LinkError ?? .unavailable).message;break}
          }
          guard !self.stopSorting, store.js("historyJob",[target])?.toString()==raw else {
            failure = "已暂停，保留之前的结果";break
          }
          append(["type":"historyResult","ticket":ticket,"value":items])
          guard store.warning.isEmpty, store.js("historyJob",[target])?.toString() != raw else {
            failure = "未能保存进度，已暂停";break
          }
          completed += 1
          self.progress = "已整理 \(completed) 批 · \(usedTokens) tokens"
          feedback("",kind:"archive")
        }
      }
    case "apiSave":
      let key = string(cmd["key"])
      let model = string(cmd["model"])
      guard let u = Self.normalized(string(cmd["host"])), (1...96).contains(model.count),
        model.rangeOfCharacter(from: .newlines) == nil, key.count <= 2048,
        key.isEmpty
          || (!model.contains(key) && !u.absoluteString.contains(key)
            && !key.contains(where: { $0.isWhitespace })),
        !model.lowercased().hasPrefix("sk-")
      else {
        feedback("请检查模型与 HTTPS 地址，密钥只放在密钥栏。回环本机可用 HTTP。")
        return
      }
      let host = u.absoluteString
      if simulated && !key.isEmpty {
        feedback("测试模式不读写钥匙串。")
        return
      }
      if stored.host != host && key.isEmpty && stored.hasKey {
        feedback("更换地址请重新输入密钥。新接口不需要密钥时，先移除旧连接。")
        return
      }
      var next = stored
      if !key.isEmpty {
        guard Keychain.store(key: key, host: host) else {
          feedback("密钥未能存入系统钥匙串，连接未更新。")
          return
        }
        next.hasKey = true
      }
      if stored.host != host || stored.model != model || !key.isEmpty { next.ambient = 0; lastResult = "" }
      next.host = host
      next.model = model
      if cmd["capacity"] != nil {
        let limit = integer(cmd["capacity"])
        next.capacity = limit == 0 ? 0 : max(4096,min(2097152,limit))
      } else if host != stored.host || model != stored.model { next.capacity = nil }
      do {
        try persist(next)
        feedback("已保存，没有发出请求。", kind: "saved", more: ["connectionSaved": true])
      } catch { feedback("连接设置保存失败，请检查目录权限。") }
    case "apiForget":
      if stored.hasKey && !simulated && !Keychain.remove() {
        feedback("未能移除本应用的钥匙串条目。")
        return
      }
      var next = stored
      next.ambient = 0
      next.capacity = nil
      next.host = ""
      next.model = ""
      next.hasKey = false
      do {
        try persist(next)
        feedback("已移除连接。", kind: "saved", more: ["remove": true])
      } catch { feedback("未能写入本地设置。") }
    case "apiSend":
      guard let requestID = cmd["requestID"] as? String, UUID(uuidString:requestID) != nil,
        !sentRequests.contains(requestID), let endpoint = Self.normalized(stored.host),
        string(cmd["host"]) == stored.host, string(cmd["model"]) == stored.model else {
        feedback("连接已变更或消息已发送，请重新打开这封信。")
        return
      }
      let id = integer(cmd["id"])
      let q = string(cmd["value"]).trimmingCharacters(in: .whitespacesAndNewlines)
      guard (1...160).contains(q.count), !stored.host.isEmpty, !stored.model.isEmpty,
        let raw = store.js("prepareStory", [id, q, string(cmd["state"])])?.toString(), let data = object(raw),
        data["system"] is String, data["context"] is String
      else {
        feedback("来信已有新进展或内容无效，请查看这封信后再发送。")
        return
      }
      if simulated && !["127.0.0.1", "localhost", "[::1]"].contains(endpoint.host ?? "") {
        feedback("测试只允许回环地址。")
        return
      }
      var key = ""
      if stored.hasKey {
        guard !simulated, let saved = Keychain.read(host: stored.host), !saved.isEmpty else {
          feedback(LinkError.invalidKey.message)
          return
        }
        key = saved
      }
      sentRequests.append(requestID)
      if sentRequests.count > 64 { sentRequests.removeFirst() }
      busy = true
      let expected = string(cmd["state"])
      let epoch = integer(data["epoch"])
      Task { @MainActor in
        var force = false, retried = false, passes = 0, spent = 0
        func plan() -> Map? {
          guard let raw = store.js("budgetStory",[id,q,expected,self.window,force])?.toString(),
                let result = object(raw), integer(result["epoch"]) == epoch else {return nil}
          return result
        }
        func fail(_ message: String) {
          self.busy = false
          feedback(message)
        }
        let changed = "对话或记忆有变动，草稿已保留。请检查后再发。"
        while let packet = plan() {
          let digest = packet["digest"] as? Map
          if digest != nil && passes >= 4 {
            fail("已分批保存四份整理进度。对话仍很长，继续发送可从这里接着整理。")
            return
          }
          if force && digest == nil {
            fail(LinkError.server(413).message)
            return
          }
          let body = digest ?? packet
          let request = StoryRequest(endpoint:endpoint,model:self.stored.model,token:key,
            context:string(body["context"]),system:string(body["system"]),maxTokens:digest == nil ? 1024 : 768)
          var next = self.stored
          next.used = self.count + 1
          next.day = self.day
          do {try self.persist(next)} catch {fail("无法保存请求次数，草稿已保留。");return}
          if digest != nil { feedback("",kind:"compressing") }
          do {
            let (answer,tokens,memory) = try await request.run()
            spent += tokens
            guard let current = plan() else {fail(changed);return}
            if let work = digest {
              guard let fresh = current["digest"] as? Map, string(fresh["context"]) == request.context,
                    string(fresh["key"]) == string(work["key"]) else {fail(changed);return}
              guard store.js("verifyDigest",[answer])?.toBool() == true else {
                fail("纪要格式异常，原对话和草稿已保留。");return
              }
              let value: Map = ["epoch":epoch,"key":string(work["key"]),"ids":work["ids"] ?? [],"text":answer]
              append(["type":"saveDigest","id":id,"value":value])
              passes += 1
              force = false
              guard store.warning.isEmpty, let updated = plan(), string(updated["context"]) != string(packet["context"]) else {
                fail("整理未能保存，请稍后再试。");return
              }
              continue
            }
            guard string(current["system"]) == request.system else {fail(changed);return}
            guard store.js("allowedStory",[id,answer])?.toBool() == true else {
              fail("回复越过了当前关系或内容边界。草稿已保留。");return
            }
            var value: Map = ["q":q,"a":answer,"tokens":spent]
            if let memory = memory {value["memory"] = memory}
            append(["type":"online","id":id,"value":value])
            self.busy = false
            feedback(passes == 0 ? "" : "已整理较早的聊天，原话保留在本机。",more:["ok":true])
            return
          } catch LinkError.server(413) where !retried && self.window > 0 {
            retried = true
            var settings = self.stored
            settings.capacity = max(4096,min(self.window / 2,integer(packet["estimate"]) * 3 / 4))
            try? self.persist(settings)
            force = true
          } catch {
            fail((error as? LinkError ?? .unavailable).message)
            return
          }
        }
        fail(changed)
      }

    default: break
    }
  }
}
