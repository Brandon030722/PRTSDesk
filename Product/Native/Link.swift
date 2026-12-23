import AppKit
import Foundation
import Security

private struct ServiceSettings: Codable {
  var host = "", model = "", hasKey = false, used = 0, day = ""
  var capacity: Int?
  var ambient: Int?, interval: Int?, lastAuto: Date?
  var imageModel: String?
  var imageHost: String?
  var hasImageKey: Bool?
}
private struct KeyItem: Codable {
  let host: String
  let value: String
}
private enum Keychain {
  private static func makeQuery(account: String) -> [String: Any] {
    [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: "studio.prtsdesk.local.link",
      kSecAttrAccount as String: account,
    ]
  }
  static var query: [String: Any] { makeQuery(account: "private.user.endpoint") }
  static var imageQuery: [String: Any] { makeQuery(account: "private.user.image.endpoint") }
  private static func read(from qBase: [String: Any], host: String) -> String? {
    var q = qBase
    q[kSecReturnData as String] = true
    var old: CFTypeRef?
    guard SecItemCopyMatching(q as CFDictionary, &old) == errSecSuccess, let data = old as? Data,
      let item = try? JSONDecoder().decode(KeyItem.self, from: data), item.host == host
    else { return nil }
    return item.value
  }
  private static func store(to qBase: [String: Any], key: String, host: String) -> Bool {
    if key.isEmpty { return remove(from: qBase) }
    guard let data = try? JSONEncoder().encode(KeyItem(host: host, value: key)) else {
      return false
    }
    let attrs = [kSecValueData as String: data]
    let rc = SecItemUpdate(qBase as CFDictionary, attrs as CFDictionary)
    if rc == errSecItemNotFound {
      return SecItemAdd(qBase.merging(attrs) { _, v in v } as CFDictionary, nil) == errSecSuccess
    }
    return rc == errSecSuccess
  }
  private static func remove(from qBase: [String: Any]) -> Bool {
    let rc = SecItemDelete(qBase as CFDictionary)
    return rc == errSecSuccess || rc == errSecItemNotFound
  }
  static func read(host: String) -> String? { read(from: query, host: host) }
  static func store(key: String, host: String) -> Bool { store(to: query, key: key, host: host) }
  static func remove() -> Bool { remove(from: query) }
  static func readImage(host: String) -> String? { read(from: imageQuery, host: host) }
  static func storeImage(key: String, host: String) -> Bool { store(to: imageQuery, key: key, host: host) }
  static func removeImage() -> Bool { remove(from: imageQuery) }
}
enum LinkError: Error {
  case unavailable, badJSON, format, empty, reasoningOnly, toolOnly, budget, filtered
  case provider, oversize, sensitive, tooLong(Int)
  case server(Int)
  case invalidKey, visionUnsupported, imageFormat
  case imageError(Int, String)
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
    case .visionUnsupported: return "当前对话模型不支持读图，请换用支持视觉的模型（如 qwen4-max / qwen-vl-max / gpt-4o）。"
    case .imageFormat: return "生图接口没有返回可识别的图片数据，请检查生图模型名或接口兼容性。"
    case .imageError(let code, let detail):
      return detail.isEmpty ? "生图接口返回 HTTP \(code)，请检查生图模型名与额度。" : "生图接口返回 HTTP \(code)：\(detail)"
    }
  }
}
struct StoryRequest {
  let endpoint: URL, model: String, token: String, context: String, system: String
  var maxTokens = 1024
  var imageDataURL: String? = nil
  var payload: [String: Any] {
    let userContent: Any =
      if let img = imageDataURL {
        [
          ["type": "text", "text": context],
          ["type": "image_url", "image_url": ["url": img]],
        ]
      } else {
        context
      }
    var body: [String: Any] = [
      "model": model, "stream": false, "max_tokens": maxTokens,
      "messages": [["role": "system", "content": system], ["role": "user", "content": userContent]],
    ]
    // The short response budget can be exhausted before this model produces a visible answer.
    if model.lowercased() == "qwen4-max" { body["enable_thinking"] = false }
    return body
  }
  func run() async throws -> (String, Int, [Map]?, String?) {
    let timeout: TimeInterval = imageDataURL == nil ? 25 : 55
    var request = URLRequest(url: endpoint)
    request.httpMethod = "POST"
    request.timeoutInterval = timeout
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    if !token.isEmpty { request.setValue("Bearer " + token, forHTTPHeaderField: "Authorization") }
    request.httpBody = try JSONSerialization.data(withJSONObject: payload)
    let (data, http) = try await ChunkedHTTP.run(
      request, maxBytes: Self.maxBodyBytes, timeout: timeout, redirect: .deny)
    if !(200...299).contains(http.statusCode) {
      if http.statusCode == 400 || http.statusCode == 422 {
        let message = String(decoding: data.prefix(4096), as: UTF8.self).lowercased()
        if ["context_length","context length","context window","too many tokens","input too long","上下文长度"].contains(where: message.contains) { throw LinkError.server(413) }
        if imageDataURL != nil,
           ["vision","image_url","multimodal","not support image","content must be a string","does not support image","不支持图片","视觉"].contains(where: message.contains)
        {
          throw LinkError.visionUnsupported
        }
      }
      throw LinkError.server(http.statusCode)
    }
    let (text, used, notes, imagePrompt) = try Self.parse(data)
    guard token.isEmpty || !text.contains(token) else { throw LinkError.sensitive }
    if !token.isEmpty, let img = imagePrompt, img.contains(token) { throw LinkError.sensitive }
    if !token.isEmpty, let notes = notes,
       notes.contains(where: { row in row.values.contains { string($0).contains(token) } }) {
      throw LinkError.sensitive
    }
    return (text, used, notes, imagePrompt)
  }
}
@MainActor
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
  static func normalizedImageHost(_ raw: String) -> URL? {
    let s = raw.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !s.isEmpty, s.count <= 480, !s.contains("\\"), !s.contains(where: { $0.isWhitespace }),
      var c = URLComponents(string: s), let host = c.host, !host.isEmpty,
      c.user == nil, c.password == nil, c.query == nil, c.fragment == nil,
      !c.path.contains(".."), !c.path.contains("//"),
      c.scheme == "https"
        || c.scheme == "http" && ["127.0.0.1", "localhost", "[::1]", "::1"].contains(host),
      c.port.map({ (1...65535).contains($0) }) ?? true
    else { return nil }
    while c.path.hasSuffix("/") { c.path.removeLast() }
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
  private var imageModel: String { stored.imageModel ?? "" }
  private var imageHost: String { stored.imageHost ?? "" }
  private var hasImageKey: Bool { stored.hasImageKey == true }
  var profile: Map {
    [
      "host": stored.host, "model": stored.model, "imageModel": imageModel,
      "imageHost": imageHost, "hasImageKey": hasImageKey,
      "hasKey": stored.hasKey, "used": count,
      "capacity":window, "sorting":sorting, "progress":progress, "busy": busy, "ambient": mode, "interval": interval, "recent": lastResult,
    ]
  }
  private enum ImageTarget {
    case ok(URL, String)
    case err(String)
  }
  private func resolveImageTarget(
    chatEndpoint: URL, chatToken: String, imageHostInput: String? = nil, imageKeyInput: String = ""
  ) -> ImageTarget {
    let rawImgHost = (imageHostInput ?? imageHost).trimmingCharacters(in: .whitespacesAndNewlines)
    let imgURL: URL
    if rawImgHost.isEmpty {
      imgURL = chatEndpoint
    } else {
      guard let parsed = Self.normalizedImageHost(rawImgHost) else {
        return .err("生图接口地址无效，请检查 HTTPS 地址。")
      }
      if simulated && !Self.isLoopback(parsed.host) {
        return .err("测试模式只允许回环地址。")
      }
      imgURL = parsed
    }
    let bindKeyHost = rawImgHost.isEmpty ? chatEndpoint.absoluteString : imgURL.absoluteString
    if !imageKeyInput.isEmpty {
      return .ok(imgURL, imageKeyInput)
    }
    if hasImageKey {
      let savedHost = imageHost.isEmpty ? stored.host : imageHost
      if savedHost == bindKeyHost {
        guard !simulated, let saved = Keychain.readImage(host: bindKeyHost), !saved.isEmpty else {
          return .err("无法读取生图接口密钥，请在设置中重新填写并保存。")
        }
        return .ok(imgURL, saved)
      }
    }
    let sameOrigin =
      imgURL.scheme?.lowercased() == chatEndpoint.scheme?.lowercased()
      && imgURL.host?.lowercased() == chatEndpoint.host?.lowercased()
      && imgURL.port == chatEndpoint.port
    if rawImgHost.isEmpty || sameOrigin {
      return .ok(imgURL, chatToken)
    }
    // Different origin with no dedicated image key: never leak chatToken to another endpoint.
    return .ok(imgURL, "")
  }
  private static func isLoopback(_ host: String?) -> Bool {
    ["127.0.0.1", "localhost", "[::1]", "::1"].contains(host ?? "")
  }
  private static func testChatEndpoint(endpoint: URL, model: String, token: String) async -> (Bool, Int, String) {
    let start = Date()
    var body: Map = [
      "model": model,
      "stream": false,
      "max_tokens": 24,
      "messages": [
        ["role": "system", "content": "只需回复「收到」二字。"],
        ["role": "user", "content": "连通性测试"],
      ],
    ]
    if model.lowercased() == "qwen4-max" { body["enable_thinking"] = false }
    var req = URLRequest(url: endpoint)
    req.httpMethod = "POST"
    req.timeoutInterval = 22
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    if !token.isEmpty { req.setValue("Bearer " + token, forHTTPHeaderField: "Authorization") }
    guard let payload = try? JSONSerialization.data(withJSONObject: body) else {
      return (false, 0, "请求构造失败")
    }
    req.httpBody = payload
    do {
      let (data, http) = try await ChunkedHTTP.run(req, maxBytes: 131_072, timeout: 22, redirect: .deny)
      let ms = max(1, Int(Date().timeIntervalSince(start) * 1000))
      guard (200...299).contains(http.statusCode) else {
        var snippet = ""
        if let obj = try? JSONSerialization.jsonObject(with: data) as? Map {
          if let err = obj["error"] as? Map, let m = err["message"] as? String { snippet = m }
          else if let m = obj["message"] as? String { snippet = m }
        }
        if snippet.isEmpty { snippet = String(decoding: data.prefix(160), as: UTF8.self) }
        snippet = snippet.replacingOccurrences(of: #"[\x00-\x1f\x7f]+"#, with: " ", options: .regularExpression)
          .trimmingCharacters(in: .whitespacesAndNewlines)
        if !token.isEmpty && snippet.contains(token) { snippet = "" }
        if snippet.count > 180 { snippet = String(snippet.prefix(180)) + "…" }
        return (false, ms, snippet.isEmpty ? "HTTP \(http.statusCode)" : "HTTP \(http.statusCode)：\(snippet)")
      }
      _ = try StoryRequest.parse(data)
      return (true, ms, "连接正常（\(ms) ms）")
    } catch let err as LinkError {
      let ms = max(1, Int(Date().timeIntervalSince(start) * 1000))
      return (false, ms, err.message)
    } catch {
      let ms = max(1, Int(Date().timeIntervalSince(start) * 1000))
      return (false, ms, "网络无法到达或超时")
    }
  }
  private static func cleanQuery(_ raw: String) -> String {
    raw.replacingOccurrences(of: #"[\x00-\x09\x0B-\x1F\x7F]"#, with: "", options: .regularExpression)
      .trimmingCharacters(in: .whitespacesAndNewlines)
  }
  private static func replyDeferredImage(_ reply: String) -> Bool {
    let nowSending = #"(?:发您了|发给你了|发你了|发过去了|刚拍的|刚拍了一张|现在就拍一张|喏，|给您拍好了|已经拍好了|画好了|把今天拍的那几张发[您你])"#
    if reply.range(of: nowSending, options: .regularExpression) != nil { return false }
    let deferred = #"(?:没拍|没带相机|拍不了|发不了|看不清|太黑了拍不出|画不出来|改天|下次|过两天|回头|等我到了|还没去拍|还没拍|没去拍|得过去才能拍|拍好了再发|拍好发|以后再拍|之后再拍|明天再拍|忙完再拍|等它再开|再留意拍|手边没有照片|没留照片|照片删了|现在不在.{0,8}呢)"#
    return reply.range(of: deferred, options: .regularExpression) != nil
  }
  private static func shouldAutoImagine(query: String, reply: String) -> Bool {
    if replyDeferredImage(reply) { return false }
    let strongSend = #"(?:发您了|发给你了|发你了|发过去了|现在就拍一张|刚拍的|刚拍了一张|画好了|画了一张|这张.{0,6}给[您你]看|把今天拍的那几张发[您你]|喏，)"#
    if reply.range(of: strongSend, options: .regularExpression) != nil { return true }
    let askNow = #"(?:发我看看|给我看看|发来看看|拍给我|发张图|发张照|发照片|发张自拍|发过来看看|画给我|画一张|把.{1,10}发(?:我|给|过来))"#
    let agreeSend = #"(?:发[您你]|发过去|拍一张|给[您你]看|给你拍|给您拍|现在就拍)"#
    if query.range(of: askNow, options: .regularExpression) != nil,
      reply.range(of: agreeSend, options: .regularExpression) != nil
    {
      return true
    }
    return false
  }
  private static func involvesOperator(
    query: String, reply: String, prompt: String, name: String, eng: String
  ) -> Bool {
    let askSelf = #"(?:自拍|看你|想看你|看看你|你长什么样|拍张你|拍一张你|你的照片|合影|合个影|拍自己|你现在的样子|只看你|只想看你)"#
    if query.range(of: askSelf, options: .regularExpression) != nil { return true }
    if !name.isEmpty && prompt.contains(name) { return true }
    if !eng.isEmpty && prompt.localizedCaseInsensitiveContains(eng) { return true }
    let personWords = #"(?:自拍|出镜|半身像|半身照|少女|少年|女孩|男孩|青年|女子|男子|人像|人物|立绘|看着镜头|对着镜头|微笑着|干员本人)"#
    if prompt.range(of: personWords, options: .regularExpression) != nil { return true }
    let replySelf = #"(?:别指望我笑|刚拍的自拍|我自己拍了一张)"#
    if reply.range(of: replySelf, options: .regularExpression) != nil { return true }
    return false
  }
  private static func anchorCharacterPrompt(
    _ prompt: String, name: String, eng: String, hasRef: Bool
  ) -> String {
    var text = prompt
      .replacingOccurrences(of: "真人摄影", with: "真实世界实景与2D动漫角色融合画面")
      .replacingOccurrences(of: "真人Cosplay", with: "纯正2D二次元动漫角色")
      .replacingOccurrences(of: "真人cosplay", with: "纯正2D二次元动漫角色")
      .replacingOccurrences(of: "真人", with: "2D二次元动漫角色")
      .trimmingCharacters(in: .whitespacesAndNewlines)
    let idTag = eng.isEmpty ? "《明日方舟》(Arknights) 干员 \(name)" : "《明日方舟》(Arknights) 干员 \(name) (\(eng))"
    let needsHeader = !text.localizedCaseInsensitiveContains("Arknights")
      || (!eng.isEmpty && !text.localizedCaseInsensitiveContains(eng))
      || !text.localizedCaseInsensitiveContains("photorealistic real-world")
    if needsHeader {
      let refCue = hasRef
        ? "严格参考所附官方角色头像，人物本体必须保持纯正 2D 二次元赛璐璐动漫立绘画风及完全一致的脸型五官、发色与长短发型（含呆毛/刘海/发卷）、种族耳角光环特征、瞳色与经典官方服饰，绝不可画成三次元真人或 Cosplay；"
        : "人物本体必须严格还原该干员在《明日方舟》中的纯正 2D 二次元官方立绘外貌与画风（发色、长短发型、种族耳角尾光环、瞳色与经典官方服饰），绝不可画成三次元真人或 Cosplay；"
      text = "\(idTag)，破次元实景融合风格（a faithful 2D anime character seamlessly integrated into a photorealistic real-world candid photograph; the character MUST remain pure 2D cel-shaded anime illustration style, NEVER a real human or cosplay, while the surrounding environment, props, textures, depth of field, and ambient lighting are photorealistic real-life photography casting realistic natural light and shadows onto the 2D character），\(refCue)\(text)"
    } else if hasRef && !text.contains("参考") {
      text = "严格参考所附官方角色头像保持 2D 二次元角色外观完全一致，融入真实世界实景环境与自然光影；" + text
    }
    return text.count <= 1200 ? text : String(text.prefix(1200))
  }
  private static func buildRichPromptFallback(
    context: String, query: String, reply: String, seed: String,
    opName: String, opEng: String, isCharacter: Bool, hasRef: Bool
  ) -> String {
    let core = !seed.isEmpty ? seed : (!reply.isEmpty ? reply : query)
    if isCharacter && !opName.isEmpty {
      let raw = "画面呈现干员在真实世界日常环境中的近景自拍/随拍半身照，结合当前语境：\(core)。2D 二次元动漫角色自然微笑望向镜头，神态细腻灵动；身处的室内窗台、桌椅书本、杯盏或户外草木远山均为高度逼真的真实世界实景摄影质感，真实自然阳光或室内暖光在 2D 角色的发丝边缘和衣领上形成柔和的真实环境光与自然投影，手机日常抓拍视角搭配真实浅景深虚化，仿佛角色真正身处现实世界，画面纯净无文字、无水印、无对话框。"
      return anchorCharacterPrompt(raw, name: opName, eng: opEng, hasRef: hasRef)
    }
    let sceneHint = !opName.isEmpty ? "由《明日方舟》罗德岛干员\(opName)在真实世界中随手拍摄的第一人称实景照片，" : "真实世界日常随手抓拍视角，"
    return "\(sceneHint)画面核心呈现：\(core)。高度逼真的真实摄影质感，精细刻画主体形态、自然色彩层次与物理材质细节；前景带有真实镜头浅景深虚化，中景主体清晰立体，背景交代真实自然的环境氛围与远景层次，画面中不出现无关路人。采用自然柔和的真实日光或环境光，光影过渡细腻、色温通透真实，纯净无文字、无水印、无对话框。"
  }
  private static func expandImagePrompt(
    endpoint: URL, model: String, token: String, context: String, query: String, reply: String, seed: String,
    opName: String, opEng: String, opBio: String, isCharacter: Bool, hasRef: Bool
  ) async -> String {
    let fallback = buildRichPromptFallback(
      context: context, query: query, reply: reply, seed: seed,
      opName: opName, opEng: opEng, isCharacter: isCharacter, hasRef: hasRef)
    guard !model.isEmpty else { return fallback }
    let system: String
    if isCharacter {
      let idTag = opEng.isEmpty ? "《明日方舟》(Arknights) 干员 \(opName)" : "《明日方舟》(Arknights) 干员 \(opName) (\(opEng))"
      system = """
        你是精通《明日方舟》(Arknights) 全干员官方立绘设定、并擅长「纯正 2D 二次元角色融入真实世界实景摄影（破次元壁日常抓拍）」混合视觉美学的提示词专家。请根据给定干员身份与聊天语境，直接写出一段 220～360 字的纯中文高质量绘画提示词，用于交给生图模型出图。
        必须严格遵守以下铁律：
        1. 开头必须写明「\(idTag)，纯正 2D 二次元动漫角色自然融入真实世界实景摄影（a faithful 2D anime character seamlessly integrated into a photorealistic real-world candid photograph; character stays pure 2D anime art, NEVER real human or cosplay）」；\(hasRef ? "并明确要求严格参考所附官方角色头像，保持 2D 角色完全一致的脸型五官、发色与长短发型、呆毛/刘海、种族耳角光环特征与瞳色；" : "")
        2. 人物本体必须 100% 保持纯正 2D 二次元赛璐璐动漫立绘风格与精准官方外貌：准确写出 \(opName)\(opEng.isEmpty ? "" : " (\(opEng))") 的官方发色与长短发型、标志性种族特征（羊角垂耳/光环翅膀/兽耳尾巴等）、瞳色与经典官方服装配色领饰，绝对禁止把人物画成三次元真人或 Cosplay，绝对禁止擅自穿成普通黑夹克或画错发长！
        3. 人物所处的环境背景与身边道具（如真实的窗台玻璃、木桌笔记、茶杯、室内暖灯、走廊金属或户外的真实山坡草木花丛、天空云层）必须全部描写为高度逼真的真实世界实景摄影质感（真实纹理、生活气息、自然手持抓拍视角与真实光学浅景深虚化）；
        4. 重点描写「破次元光影融合」：真实世界的自然阳光、逆光发丝轮廓光、环境色反射和自然阴影真实地投射包裹在 2D 动漫角色身上，营造出角色真正生活在真实世界里、此刻刚举起手机拍下照片发给你的强烈沉浸感。
        5. 严禁出现任何文字、水印、字幕、UI、对话气泡、引号或说明性前后缀，只输出纯画面描述正文。
        """
    } else {
      system = """
        你是真实世界日常摄影提示词专家。请根据给定聊天语境与画面意图，直接写出一段 200～320 字的纯中文高质量绘画提示词，用于交给生图模型出图。
        必须具体展开：
        1. 核心主体细节（具体花草/风景/物件的真实物理形态、色彩层次、微距纹理与自然质感）；
        2. 场景环境与前景/中景/背景空间层次（高度逼真的真实世界日常实景质感，贴合对话中提到的地点与自然风貌，画面中不出现无关路人）；
        3. 真实自然光线方向、时间段色温、高光与阴影过渡、空气感；
        4. 手持日常随拍或浅景深特写构图，真实光学镜头质感与自然胶片色彩。
        严禁出现任何文字、水印、字幕、UI、对话气泡、引号或说明性前后缀，只输出纯画面描述正文。
        """
    }
    var brief = ""
    if !opName.isEmpty {
      brief += "角色：《明日方舟》(Arknights) 干员 \(opName)\(opEng.isEmpty ? "" : " (\(opEng))")\n"
    }
    if !opBio.isEmpty { brief += "身份简介：\(opBio)\n" }
    if let obj = object(context) {
      if let o = obj["原话"] as? String, !o.isEmpty { brief += "来信背景：\(String(o.prefix(120)))\n" }
    }
    if !query.isEmpty { brief += "博士刚说：\(query)\n" }
    if !reply.isEmpty { brief += "干员刚说：\(reply)\n" }
    if !seed.isEmpty { brief += "初始画面草稿：\(seed)\n" }
    var body: Map = [
      "model": model,
      "stream": false,
      "max_tokens": 560,
      "messages": [
        ["role": "system", "content": system],
        ["role": "user", "content": brief],
      ],
    ]
    if model.lowercased() == "qwen4-max" { body["enable_thinking"] = false }
    var req = URLRequest(url: endpoint)
    req.httpMethod = "POST"
    req.timeoutInterval = 24
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    if !token.isEmpty { req.setValue("Bearer " + token, forHTTPHeaderField: "Authorization") }
    guard let payload = try? JSONSerialization.data(withJSONObject: body) else { return fallback }
    req.httpBody = payload
    guard let (data, http) = try? await ChunkedHTTP.run(req, maxBytes: 65_536, timeout: 24, redirect: .deny),
      (200...299).contains(http.statusCode),
      let json = try? JSONSerialization.jsonObject(with: data) as? Map,
      let choices = json["choices"] as? [Map],
      let first = choices.first,
      let msg = first["message"] as? Map
    else { return fallback }
    var text = ""
    if let s = msg["content"] as? String { text = s }
    else if let parts = msg["content"] as? [Map] {
      text = parts.compactMap { $0["text"] as? String }.joined()
    }
    text = text.replacingOccurrences(of: #"(?is)<(think|thinking|reasoning)>.*?</\1>"#, with: "", options: .regularExpression)
      .replacingOccurrences(of: #"[\x00-\x1f\x7f]+"#, with: " ", options: .regularExpression)
      .trimmingCharacters(in: .whitespacesAndNewlines)
    guard text.count >= 50, !text.contains("```"), token.isEmpty || !text.contains(token) else {
      return fallback
    }
    if isCharacter && !opName.isEmpty {
      return anchorCharacterPrompt(text, name: opName, eng: opEng, hasRef: hasRef)
    }
    return text.count <= 950 ? text : String(text.prefix(950))
  }
  private func persist(_ conf: ServiceSettings) throws {
    try JSONEncoder().encode(conf).write(to: location, options: .atomic)
    stored = conf
  }
  func overheard(_ event: Map, store: Store, notify: @escaping (Map) -> Void = { _ in }, append: @escaping (Map) -> Void) {
    guard safe, mode > 0, !busy, !stored.model.isEmpty,
      let url = Self.normalized(stored.host),
      !simulated || Self.isLoopback(url.host),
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
      defer {
        self.busy = false
        notify(["kind": "sync", "message": "", "profile": self.profile])
      }
      do {
        let (answer, _, _, _) = try await request.run()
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
    _ cmd: Map, store: Store, media: MediaVault, notify: @escaping (Map) -> Void, append: @escaping (Map) -> Void
  ) {
    let type = string(cmd["type"])
    func feedback(_ msg: String, kind: String = "end", more: Map = [:]) {
      var m: Map = ["kind": kind, "message": msg, "profile": profile]
      if type == "apiSend" || type == "apiImagine" { m["requestID"] = string(cmd["requestID"]) }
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
            !simulated || Self.isLoopback(endpoint.host) else {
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
              let (_, tokens, notes, _) = try await request.run()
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
      let model = string(cmd["model"]).trimmingCharacters(in: .whitespacesAndNewlines)
      let imgModel = string(cmd["imageModel"]).trimmingCharacters(in: .whitespacesAndNewlines)
      let rawImgHost = string(cmd["imageHost"]).trimmingCharacters(in: .whitespacesAndNewlines)
      let imgKey = string(cmd["imageKey"])
      let parsedImgHost: URL? = rawImgHost.isEmpty ? nil : Self.normalizedImageHost(rawImgHost)
      if !rawImgHost.isEmpty && parsedImgHost == nil {
        feedback("请检查生图接口的 HTTPS 地址。回环本机可用 HTTP。")
        return
      }
      guard let u = Self.normalized(string(cmd["host"])), (1...96).contains(model.count),
        model.rangeOfCharacter(from: .newlines) == nil, key.count <= 2048, imgKey.count <= 2048,
        imgModel.count <= 96, imgModel.rangeOfCharacter(from: .newlines) == nil,
        !imgModel.lowercased().hasPrefix("sk-"),
        key.isEmpty
          || (!model.contains(key) && !imgModel.contains(key) && !u.absoluteString.contains(key)
            && !key.contains(where: { $0.isWhitespace })),
        imgKey.isEmpty
          || (!model.contains(imgKey) && !imgModel.contains(imgKey)
            && !(parsedImgHost?.absoluteString ?? "").contains(imgKey)
            && !imgKey.contains(where: { $0.isWhitespace })),
        !model.lowercased().hasPrefix("sk-")
      else {
        feedback("请检查模型与 HTTPS 地址，密钥只放在密钥栏。回环本机可用 HTTP。")
        return
      }
      let host = u.absoluteString
      let imgHostStr = parsedImgHost?.absoluteString ?? ""
      if simulated && (!key.isEmpty || !imgKey.isEmpty) {
        feedback("测试模式不读写钥匙串。")
        return
      }
      if stored.host != host && key.isEmpty && stored.hasKey {
        feedback("更换对话地址请重新输入对话密钥。新接口不需要密钥时，先移除旧连接。")
        return
      }
      let effectiveImgBindHost = imgHostStr.isEmpty ? host : imgHostStr
      let oldImgBindHost = imageHost.isEmpty ? stored.host : imageHost
      if hasImageKey && imgKey.isEmpty && !imgHostStr.isEmpty && oldImgBindHost != effectiveImgBindHost {
        feedback("更换了生图接口地址，请重新填写生图密钥。")
        return
      }
      var next = stored
      if !key.isEmpty {
        guard Keychain.store(key: key, host: host) else {
          feedback("对话密钥未能存入系统钥匙串，连接未更新。")
          return
        }
        next.hasKey = true
      }
      if !imgKey.isEmpty {
        guard Keychain.storeImage(key: imgKey, host: effectiveImgBindHost) else {
          feedback("生图密钥未能存入系统钥匙串，连接未更新。")
          return
        }
        next.hasImageKey = true
      } else if imgHostStr.isEmpty && !imageHost.isEmpty && hasImageKey {
        // Switched back from a separate image host to sharing the main host: drop old separate key.
        if !simulated { _ = Keychain.removeImage() }
        next.hasImageKey = false
      }
      if stored.host != host || stored.model != model || !key.isEmpty { next.ambient = 0; lastResult = "" }
      next.host = host
      next.model = model
      next.imageModel = imgModel.isEmpty ? nil : imgModel
      next.imageHost = imgHostStr.isEmpty ? nil : imgHostStr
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
      if hasImageKey && !simulated { _ = Keychain.removeImage() }
      var next = stored
      next.ambient = 0
      next.capacity = nil
      next.host = ""
      next.model = ""
      next.imageModel = nil
      next.imageHost = nil
      next.hasImageKey = false
      next.hasKey = false
      do {
        try persist(next)
        feedback("已移除连接。", kind: "saved", more: ["remove": true])
      } catch { feedback("未能写入本地设置。") }
    case "apiTest":
      let keyInput = string(cmd["key"])
      let model = string(cmd["model"]).trimmingCharacters(in: .whitespacesAndNewlines)
      let imgModel = string(cmd["imageModel"]).trimmingCharacters(in: .whitespacesAndNewlines)
      let rawImgHost = string(cmd["imageHost"]).trimmingCharacters(in: .whitespacesAndNewlines)
      let imgKeyInput = string(cmd["imageKey"])
      guard let u = Self.normalized(string(cmd["host"])), (1...96).contains(model.count),
        model.rangeOfCharacter(from: .newlines) == nil, keyInput.count <= 2048, imgKeyInput.count <= 2048,
        imgModel.count <= 96, imgModel.rangeOfCharacter(from: .newlines) == nil,
        !model.lowercased().hasPrefix("sk-"), !imgModel.lowercased().hasPrefix("sk-")
      else {
        feedback("请先填写有效的接口地址和对话模型。", kind: "test")
        return
      }
      if simulated && !Self.isLoopback(u.host) {
        feedback("测试模式只允许回环地址。", kind: "test")
        return
      }
      let host = u.absoluteString
      var token = keyInput
      if token.isEmpty {
        if stored.host == host && stored.hasKey {
          guard !simulated, let saved = Keychain.read(host: host), !saved.isEmpty else {
            feedback(LinkError.invalidKey.message, kind: "test")
            return
          }
          token = saved
        } else if stored.host != host && stored.hasKey {
          feedback("更换了对话接口地址，请填写密钥后再测试。", kind: "test")
          return
        }
      }
      var resolvedImg: (URL, String)?
      if !imgModel.isEmpty {
        switch resolveImageTarget(
          chatEndpoint: u, chatToken: token, imageHostInput: rawImgHost, imageKeyInput: imgKeyInput)
        {
        case .ok(let u, let tk): resolvedImg = (u, tk)
        case .err(let msg):
          feedback(msg, kind: "test")
          return
        }
      }
      busy = true
      var initialTest: Map = [
        "testing": true,
        "chat": ["model": model, "status": "wait", "detail": "正在检测连通性…"],
      ]
      if !imgModel.isEmpty {
        initialTest["image"] = ["model": imgModel, "status": "wait", "detail": "等待对话测试完成…"]
      }
      feedback("正在测试对话模型 \(model)…", kind: "testProgress", more: ["test": initialTest])
      Task { @MainActor in
        let (chatOK, _, chatDetail) = await Self.testChatEndpoint(endpoint: u, model: model, token: token)
        var result: Map = [
          "testing": false,
          "chat": ["model": model, "ok": chatOK, "status": chatOK ? "ok" : "fail", "detail": chatDetail],
        ]
        if let (imgURL, imgToken) = resolvedImg, !imgModel.isEmpty {
          result["testing"] = true
          result["image"] = ["model": imgModel, "status": "wait", "detail": "正在测试生图（可能需要数秒）…"]
          feedback("正在测试生图模型 \(imgModel)…", kind: "testProgress", more: ["test": result])
          let imgStart = Date()
          do {
            let genReq = ImageGenRequest(
              chatEndpoint: imgURL, model: imgModel, token: imgToken,
              prompt: "一朵清晨阳光下的白色山茶花特写，叶片沾着细小露珠，柔和自然光，浅景深写实摄影，无文字水印。",
              referenceDataURL: nil, simulated: self.simulated)
            let (rawBytes, _) = try await genReq.run()
            let sec = String(format: "%.1f", Date().timeIntervalSince(imgStart))
            if let img = NSImage(data: rawBytes), let rep = img.representations.first {
              let w = rep.pixelsWide > 0 ? rep.pixelsWide : Int(img.size.width)
              let h = rep.pixelsHigh > 0 ? rep.pixelsHigh : Int(img.size.height)
              result["image"] = ["model": imgModel, "ok": true, "status": "ok", "detail": "生图正常（\(w)×\(h) · \(sec)s）"]
            } else {
              result["image"] = ["model": imgModel, "ok": false, "status": "fail", "detail": "返回数据无法解码为图片"]
            }
          } catch {
            let sec = String(format: "%.1f", Date().timeIntervalSince(imgStart))
            let reason = (error as? LinkError)?.message ?? (error as? MediaError)?.message ?? "生图接口暂不可用"
            result["image"] = ["model": imgModel, "ok": false, "status": "fail", "detail": "\(reason)（\(sec)s）"]
          }
          result["testing"] = false
        }
        self.busy = false
        let imgOK = (result["image"] as? Map)?["ok"] as? Bool ?? true
        let summary = chatOK && imgOK
          ? (imgModel.isEmpty ? "对话接口测试通过。" : "对话与生图接口均测试通过。")
          : (!chatOK ? "对话接口测试未通过，请查看下方详情。" : "对话可用，但生图模型测试未通过，请查看下方详情。")
        feedback(summary, kind: "test", more: ["test": result])
      }
    case "apiSend":
      guard let requestID = cmd["requestID"] as? String, UUID(uuidString:requestID) != nil,
        !sentRequests.contains(requestID), let endpoint = Self.normalized(stored.host),
        string(cmd["host"]) == stored.host, string(cmd["model"]) == stored.model else {
        feedback("连接已变更或消息已发送，请重新打开这封信。")
        return
      }
      let id = integer(cmd["id"])
      let imageToken = string(cmd["imageToken"])
      let hasImage = !imageToken.isEmpty
      let imageDataURL: String? = hasImage ? media.stagedDataURL(imageToken) : nil
      if hasImage && imageDataURL == nil {
        feedback("附图已失效，请重新选择图片后再发送。")
        return
      }
      let rawQ = Self.cleanQuery(string(cmd["value"]))
      let q = rawQ.isEmpty && hasImage ? "（发来一张图片）" : rawQ
      let canImagine = !self.imageModel.isEmpty
      guard (1...160).contains(q.count), !stored.host.isEmpty, !stored.model.isEmpty,
        let raw = store.js("prepareStory", [id, q, string(cmd["state"]), hasImage, canImagine])?.toString(), let data = object(raw),
        data["system"] is String, data["context"] is String
      else {
        feedback("来信已有新进展或内容无效，请查看这封信后再发送。")
        return
      }
      if simulated && !Self.isLoopback(endpoint.host) {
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
      let currentImgModel = self.imageModel
      Task { @MainActor in
        var force = false, retried = false, passes = 0, spent = 0
        @MainActor func plan() -> Map? {
          guard let raw = store.js("budgetStory",[id,q,expected,self.window,force,hasImage,canImagine])?.toString(),
                let result = object(raw), integer(result["epoch"]) == epoch else {return nil}
          return result
        }
        @MainActor func fail(_ message: String) {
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
            context:string(body["context"]),system:string(body["system"]),
            maxTokens:digest == nil ? (canImagine ? 1500 : 1024) : 768,
            imageDataURL: digest == nil ? imageDataURL : nil)
          var next = self.stored
          next.used = self.count + 1
          next.day = self.day
          do {try self.persist(next)} catch {fail("无法保存请求次数，草稿已保留。");return}
          if digest != nil { feedback("",kind:"compressing") }
          do {
            let (answer,tokens,memory,imagePrompt) = try await request.run()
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
            var genCommittedID: String?
            var imgNotice = ""
            let deferred = Self.replyDeferredImage(answer)
            let autoIntent = Self.shouldAutoImagine(query: q, reply: answer)
            let wantsImage = !deferred && (imagePrompt != nil || autoIntent)
            if !currentImgModel.isEmpty, wantsImage {
              feedback("", kind: "imagining")
              let metaRaw = store.js("operatorMeta", [id])?.toString() ?? ""
              let meta = object(metaRaw) ?? [:]
              let opName = string(meta["name"])
              let opEng = string(meta["eng"])
              let opBio = string(meta["bio"])
              let opSlot = (meta["slot"] as? Int) ?? -1
              var finalPrompt = imagePrompt ?? ""
              let isCharacter = Self.involvesOperator(
                query: q, reply: answer, prompt: finalPrompt, name: opName, eng: opEng)
              let portraitPNG: Data? = isCharacter
                ? MediaVault.cropOperatorPortraitPNG(slot: opSlot, pages: store.resources)
                : nil
              let needsCharRefine = isCharacter && (
                finalPrompt.count < 110
                || !finalPrompt.localizedCaseInsensitiveContains("Arknights")
                || (!opEng.isEmpty && !finalPrompt.localizedCaseInsensitiveContains(opEng))
                || !finalPrompt.localizedCaseInsensitiveContains("photorealistic real-world")
                || finalPrompt.contains("真人")
              )
              if finalPrompt.isEmpty || (!self.simulated && (finalPrompt.count < 80 || needsCharRefine)) {
                let expanded = await Self.expandImagePrompt(
                  endpoint: endpoint, model: self.stored.model, token: key,
                  context: request.context, query: q, reply: answer, seed: finalPrompt,
                  opName: opName, opEng: opEng, opBio: opBio,
                  isCharacter: isCharacter, hasRef: portraitPNG != nil)
                if store.js("allowedStory", [id, expanded])?.toBool() == true {
                  finalPrompt = expanded
                }
              }
              if isCharacter && !opName.isEmpty && !finalPrompt.isEmpty {
                let anchored = Self.anchorCharacterPrompt(
                  finalPrompt, name: opName, eng: opEng, hasRef: portraitPNG != nil)
                if store.js("allowedStory", [id, anchored])?.toBool() == true {
                  finalPrompt = anchored
                }
              }
              if !finalPrompt.isEmpty, store.js("allowedStory", [id, finalPrompt])?.toBool() == true {
                switch self.resolveImageTarget(chatEndpoint: endpoint, chatToken: key) {
                case .err(let msg):
                  imgNotice = "文字已送达，配图未能生成：" + msg
                case .ok(let imgEndpoint, let imgToken):
                  var imgNext = self.stored
                  imgNext.used = self.count + 1
                  imgNext.day = self.day
                  try? self.persist(imgNext)
                  do {
                    let genReq = ImageGenRequest(
                      chatEndpoint: imgEndpoint, model: currentImgModel, token: imgToken,
                      prompt: finalPrompt, referenceDataURL: nil,
                      referenceImagePNG: portraitPNG, simulated: self.simulated)
                    let (rawBytes, _) = try await genReq.run()
                    let savedGen = try media.saveGenerated(rawBytes)
                    genCommittedID = savedGen.id
                    value["gen"] = ["id": savedGen.id, "w": savedGen.w, "h": savedGen.h]
                  } catch {
                    imgNotice = "文字已送达，配图未能生成：" + ((error as? LinkError)?.message ?? (error as? MediaError)?.message ?? "接口暂不可用")
                  }
                }
              }
            } else if currentImgModel.isEmpty && autoIntent {
              imgNotice = "提示：在「设置 → 自选接口」填写生图模型并保存后，这类回复会自动附带图片。"
            }
            guard plan() != nil else {
              if let gid = genCommittedID { media.deleteFile(gid) }
              fail(changed)
              return
            }
            var committedID: String?
            if hasImage {
              do {
                let saved = try media.commit(imageToken)
                committedID = saved.id
                value["img"] = ["id": saved.id, "w": saved.w, "h": saved.h]
              } catch {
                if let gid = genCommittedID { media.deleteFile(gid) }
                fail((error as? MediaError)?.message ?? MediaError.ioFailed.message)
                return
              }
            }
            let beforeCount = ((store.snapshot()["letters"] as? [Map])?.first(where: { integer($0["id"]) == id })?["online"] as? [Map])?.count ?? 0
            append(["type":"online","id":id,"value":value])
            let afterCount = ((store.snapshot()["letters"] as? [Map])?.first(where: { integer($0["id"]) == id })?["online"] as? [Map])?.count ?? 0
            if afterCount <= beforeCount {
              if let cid = committedID { media.deleteFile(cid) }
              if let gid = genCommittedID { media.deleteFile(gid) }
              fail("消息未能写入本地记录，草稿已保留。")
              return
            }
            self.busy = false
            let note = !imgNotice.isEmpty ? imgNotice : (passes == 0 ? "" : "已整理较早的聊天，原话保留在本机。")
            feedback(note, more:["ok":true])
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
    case "apiCompress":
      guard let endpoint = Self.normalized(stored.host), !stored.model.isEmpty,
        string(cmd["host"]) == stored.host, string(cmd["model"]) == stored.model
      else {
        feedback("请先保存自选接口后再压缩上下文。", kind: "compress")
        return
      }
      if simulated && !Self.isLoopback(endpoint.host) {
        feedback("测试只允许回环地址。", kind: "compress")
        return
      }
      let id = integer(cmd["id"])
      let expected = string(cmd["state"])
      let limit = max(4096, self.window)
      guard let raw = store.js("budgetStory", [id, "整理上下文", expected, limit, true, false, false])?.toString(),
        let initial = object(raw)
      else {
        feedback("当前对话暂不可压缩。", kind: "compress")
        return
      }
      guard initial["digest"] is Map else {
        feedback("当前对话较短或已压缩到最新，无需重复整理。", kind: "compress")
        return
      }
      var key = ""
      if stored.hasKey {
        guard !simulated, let saved = Keychain.read(host: stored.host), !saved.isEmpty else {
          feedback(LinkError.invalidKey.message, kind: "compress")
          return
        }
        key = saved
      }
      let epoch = integer(initial["epoch"])
      busy = true
      feedback("正在统一压缩较早对话上下文…", kind: "compress")
      Task { @MainActor in
        var passes = 0
        @MainActor func finish(_ msg: String) {
          self.busy = false
          feedback(msg, kind: "compress")
        }
        while passes < 4,
          let raw = store.js("budgetStory", [id, "整理上下文", expected, limit, true, false, false])?.toString(),
          let packet = object(raw), integer(packet["epoch"]) == epoch,
          let work = packet["digest"] as? Map
        {
          let request = StoryRequest(
            endpoint: endpoint, model: self.stored.model, token: key,
            context: string(work["context"]), system: string(work["system"]), maxTokens: 768)
          var next = self.stored
          next.used = self.count + 1
          next.day = self.day
          do { try self.persist(next) } catch { finish("无法保存请求次数。"); return }
          do {
            let (answer, _, _, _) = try await request.run()
            guard store.js("verifyDigest", [answer])?.toBool() == true else {
              finish("纪要格式异常，原对话保留不变。")
              return
            }
            let value: Map = [
              "epoch": epoch, "key": string(work["key"]),
              "ids": work["ids"] ?? [], "text": answer,
            ]
            append(["type": "saveDigest", "id": id, "value": value])
            passes += 1
            if !store.warning.isEmpty { finish("压缩未能写入本地。"); return }
          } catch {
            finish((error as? LinkError ?? .unavailable).message)
            return
          }
        }
        finish(passes > 0 ? "已统一压缩较早对话上下文，原文完整保留在本机。" : "当前对话已压缩到最新。")
      }
    case "apiImagine":
      guard let requestID = cmd["requestID"] as? String, UUID(uuidString: requestID) != nil,
        !sentRequests.contains(requestID), let endpoint = Self.normalized(stored.host),
        string(cmd["host"]) == stored.host, !imageModel.isEmpty,
        string(cmd["imageModel"]) == imageModel
      else {
        feedback("请先在「设置 → 自选接口」里填写生图模型（如 qwen-image / gpt-image-1）。")
        return
      }
      let id = integer(cmd["id"])
      let prompt = Self.cleanQuery(string(cmd["value"]))
      let imageToken = string(cmd["imageToken"])
      let hasRef = !imageToken.isEmpty
      let refDataURL: String? = hasRef ? media.stagedDataURL(imageToken) : nil
      if hasRef && refDataURL == nil {
        feedback("参考图已失效，请重新选择图片后再试。")
        return
      }
      guard (1...160).contains(prompt.count),
        store.js("prepareStory", [id, prompt, string(cmd["state"]), hasRef])?.toString().isEmpty == false,
        store.js("allowedStory", [id, prompt])?.toBool() == true
      else {
        feedback("画面描述无效或超出了当前内容边界，请修改后再试。")
        return
      }
      if simulated && !Self.isLoopback(endpoint.host) {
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
      let imgEndpoint: URL
      let imgToken: String
      switch resolveImageTarget(chatEndpoint: endpoint, chatToken: key) {
      case .ok(let u, let tk):
        imgEndpoint = u
        imgToken = tk
      case .err(let msg):
        feedback(msg)
        return
      }
      sentRequests.append(requestID)
      if sentRequests.count > 64 { sentRequests.removeFirst() }
      busy = true
      let expected = string(cmd["state"])
      let currentImgModel = imageModel
      Task { @MainActor in
        @MainActor func fail(_ message: String) {
          self.busy = false
          feedback(message)
        }
        var next = self.stored
        next.used = self.count + 1
        next.day = self.day
        do { try self.persist(next) } catch {
          fail("无法保存请求次数，草稿已保留。")
          return
        }
        let metaRaw = store.js("operatorMeta", [id])?.toString() ?? ""
        let meta = object(metaRaw) ?? [:]
        let opName = string(meta["name"])
        let opEng = string(meta["eng"])
        let opBio = string(meta["bio"])
        let opSlot = (meta["slot"] as? Int) ?? -1
        let isCharacter = Self.involvesOperator(
          query: prompt, reply: "", prompt: prompt, name: opName, eng: opEng)
        let portraitPNG: Data? = (!hasRef && isCharacter)
          ? MediaVault.cropOperatorPortraitPNG(slot: opSlot, pages: store.resources)
          : nil
        var finalPrompt = prompt
        if !self.simulated && (prompt.count < 95 || isCharacter) && !self.stored.model.isEmpty {
          let ctxRaw = store.js("prepareStory", [id, prompt, expected, hasRef, true])?.toString() ?? ""
          let ctxStr = (object(ctxRaw)?["context"] as? String) ?? ""
          let expanded = await Self.expandImagePrompt(
            endpoint: endpoint, model: self.stored.model, token: key,
            context: ctxStr, query: prompt, reply: "", seed: prompt,
            opName: opName, opEng: opEng, opBio: opBio,
            isCharacter: isCharacter, hasRef: hasRef || portraitPNG != nil)
          if store.js("allowedStory", [id, expanded])?.toBool() == true {
            finalPrompt = expanded
          }
        }
        if isCharacter && !opName.isEmpty {
          let anchored = Self.anchorCharacterPrompt(
            finalPrompt, name: opName, eng: opEng, hasRef: hasRef || portraitPNG != nil)
          if store.js("allowedStory", [id, anchored])?.toBool() == true {
            finalPrompt = anchored
          }
        }
        let genReq = ImageGenRequest(
          chatEndpoint: imgEndpoint, model: currentImgModel, token: imgToken,
          prompt: finalPrompt, referenceDataURL: refDataURL,
          referenceImagePNG: portraitPNG, simulated: self.simulated)
        do {
          let (rawBytes, _) = try await genReq.run()
          guard store.js("prepareStory", [id, prompt, expected, hasRef])?.toString().isEmpty == false
          else {
            fail("对话有变动，本次生成的图片未写入，草稿已保留。")
            return
          }
          let savedGen = try media.saveGenerated(rawBytes)
          var value: Map = [
            "q": prompt,
            "a": "画好了，您看看这张怎么样。",
            "tokens": 0,
            "gen": ["id": savedGen.id, "w": savedGen.w, "h": savedGen.h],
          ]
          var refCommittedID: String?
          if hasRef {
            if let savedRef = try? media.commit(imageToken) {
              refCommittedID = savedRef.id
              value["img"] = ["id": savedRef.id, "w": savedRef.w, "h": savedRef.h]
            }
          }
          let beforeCount = ((store.snapshot()["letters"] as? [Map])?.first(where: { integer($0["id"]) == id })?["online"] as? [Map])?.count ?? 0
          append(["type": "online", "id": id, "value": value])
          let afterCount = ((store.snapshot()["letters"] as? [Map])?.first(where: { integer($0["id"]) == id })?["online"] as? [Map])?.count ?? 0
          if afterCount <= beforeCount {
            media.deleteFile(savedGen.id)
            if let rid = refCommittedID { media.deleteFile(rid) }
            fail("图片未能写入本地记录，草稿已保留。")
            return
          }
          self.busy = false
          feedback("", more: ["ok": true])
        } catch {
          fail((error as? LinkError)?.message ?? (error as? MediaError)?.message ?? LinkError.unavailable.message)
        }
      }

    default: break
    }
  }
}
