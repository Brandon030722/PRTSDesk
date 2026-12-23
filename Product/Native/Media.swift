import AppKit
import Foundation
import ImageIO
import UniformTypeIdentifiers
import WebKit

struct StagedImage {
  let token: String
  let jpeg: Data
  let w: Int
  let h: Int
  let previewURL: String
}

enum MediaError: Error {
  case invalidImage, tooLarge, ioFailed
  var message: String {
    switch self {
    case .invalidImage: return "无法读取这张图片，请换用常见的 PNG / JPG / WebP / HEIC 格式。"
    case .tooLarge: return "图片体积过大，请换一张小一点的图片。"
    case .ioFailed: return "未能保存图片到本地目录，请检查磁盘空间。"
    }
  }
}

@MainActor
final class MediaVault {
  let dir: URL
  private let fm = FileManager.default
  private var staged: [String: StagedImage] = [:]
  private var stagedOrder: [String] = []
  nonisolated static let maxRawBytes = 24 * 1024 * 1024

  init(root: URL) {
    self.dir = root.appendingPathComponent("media", isDirectory: true)
    try? fm.createDirectory(
      at: dir, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
  }

  private static func randomHex(_ bytes: Int = 12) -> String {
    UUID().uuidString.replacingOccurrences(of: "-", with: "").lowercased().prefix(bytes * 2)
      .description
  }

  nonisolated static func normalizeImage(
    _ raw: Data, maxEdge: CGFloat = 1280, quality: CGFloat = 0.84
  ) throws -> (jpeg: Data, w: Int, h: Int) {
    guard !raw.isEmpty, raw.count <= maxRawBytes else { throw MediaError.tooLarge }
    guard let src = CGImageSourceCreateWithData(raw as CFData, nil) else {
      throw MediaError.invalidImage
    }
    let opts: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceShouldCacheImmediately: true,
      kCGImageSourceThumbnailMaxPixelSize: Int(maxEdge),
    ]
    guard let cg = CGImageSourceCreateThumbnailAtIndex(src, 0, opts as CFDictionary),
      cg.width > 0, cg.height > 0
    else { throw MediaError.invalidImage }
    let out = NSMutableData()
    guard let dest = CGImageDestinationCreateWithData(
      out as CFMutableData, UTType.jpeg.identifier as CFString, 1, nil)
    else { throw MediaError.ioFailed }
    CGImageDestinationAddImage(
      dest, cg, [kCGImageDestinationLossyCompressionQuality: quality] as CFDictionary)
    guard CGImageDestinationFinalize(dest), out.length > 0 else { throw MediaError.ioFailed }
    return (out as Data, cg.width, cg.height)
  }

  private static func previewDataURL(from jpeg: Data) -> String {
    if let (thumb, _, _) = try? normalizeImage(jpeg, maxEdge: 320, quality: 0.72) {
      return "data:image/jpeg;base64," + thumb.base64EncodedString()
    }
    return "data:image/jpeg;base64," + jpeg.base64EncodedString()
  }

  func stage(_ raw: Data) throws -> StagedImage {
    let (jpeg, w, h) = try Self.normalizeImage(raw, maxEdge: 1280, quality: 0.82)
    let token = Self.randomHex(12)
    let item = StagedImage(
      token: token, jpeg: jpeg, w: w, h: h, previewURL: Self.previewDataURL(from: jpeg))
    staged[token] = item
    stagedOrder.append(token)
    while stagedOrder.count > 16 {
      let oldest = stagedOrder.removeFirst()
      staged.removeValue(forKey: oldest)
    }
    return item
  }

  func stagedItem(_ token: String) -> StagedImage? { staged[token] }

  func stagedDataURL(_ token: String) -> String? {
    guard let item = staged[token] else { return nil }
    return "data:image/jpeg;base64," + item.jpeg.base64EncodedString()
  }

  func discard(_ token: String) {
    staged.removeValue(forKey: token)
    stagedOrder.removeAll { $0 == token }
  }

  func commit(_ token: String) throws -> (id: String, w: Int, h: Int) {
    guard let item = staged[token] else { throw MediaError.invalidImage }
    try? fm.createDirectory(
      at: dir, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
    let id = "\(item.token).jpg"
    let dest = dir.appendingPathComponent(id)
    do {
      try item.jpeg.write(to: dest, options: .atomic)
    } catch { throw MediaError.ioFailed }
    discard(token)
    return (id, item.w, item.h)
  }

  func saveGenerated(_ raw: Data) throws -> (id: String, w: Int, h: Int) {
    let (jpeg, w, h) = try Self.normalizeImage(raw, maxEdge: 1536, quality: 0.88)
    try? fm.createDirectory(
      at: dir, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
    let id = "\(Self.randomHex(12)).jpg"
    let dest = dir.appendingPathComponent(id)
    do {
      try jpeg.write(to: dest, options: .atomic)
    } catch { throw MediaError.ioFailed }
    return (id, w, h)
  }

  func fileURL(for id: String) -> URL? {
    guard id.range(of: #"^[a-f0-9]{16,36}\.(jpg|png)$"#, options: .regularExpression) != nil else {
      return nil
    }
    let candidate = dir.appendingPathComponent(id).standardizedFileURL
    guard candidate.deletingLastPathComponent() == dir.standardizedFileURL,
      fm.fileExists(atPath: candidate.path)
    else { return nil }
    return candidate
  }

  func deleteFile(_ id: String) {
    if let url = fileURL(for: id) { try? fm.removeItem(at: url) }
  }

  func sweep(keeping liveIDs: Set<String>) {
    guard let files = try? fm.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil) else {
      return
    }
    for file in files {
      if !liveIDs.contains(file.lastPathComponent) {
        try? fm.removeItem(at: file)
      }
    }
  }

  static func liveMediaIDs(from snapshot: Map) -> Set<String> {
    var ids = Set<String>()
    for letter in snapshot["letters"] as? [Map] ?? [] {
      for line in letter["online"] as? [Map] ?? [] {
        if let img = line["img"] as? Map, let id = img["id"] as? String, !id.isEmpty {
          ids.insert(id)
        }
        if let gen = line["gen"] as? Map, let id = gen["id"] as? String, !id.isEmpty {
          ids.insert(id)
        }
      }
    }
    return ids
  }

  static func readPasteboardImage() -> Data? {
    let pb = NSPasteboard.general
    if let urls = pb.readObjects(
      forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL]
    {
      for url in urls {
        let type = (try? url.resourceValues(forKeys: [.contentTypeKey]).contentType)
          ?? UTType(filenameExtension: url.pathExtension)
        if let type = type, type.conforms(to: .image),
          let data = try? Data(contentsOf: url), !data.isEmpty, data.count <= maxRawBytes
        {
          return data
        }
      }
    }
    let text = pb.string(forType: .string)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
    guard text.isEmpty else { return nil }
    for type in [
      NSPasteboard.PasteboardType.png,
      NSPasteboard.PasteboardType("public.jpeg"),
      NSPasteboard.PasteboardType.tiff,
    ] {
      if let data = pb.data(forType: type), !data.isEmpty, data.count <= maxRawBytes {
        return data
      }
    }
    return nil
  }

  func copyToPasteboard(id: String) -> Bool {
    guard let url = fileURL(for: id), let image = NSImage(contentsOf: url) else { return false }
    let pb = NSPasteboard.general
    pb.clearContents()
    return pb.writeObjects([image])
  }

  static func cropOperatorPortraitPNG(slot: Int, pages: URL) -> Data? {
    guard slot >= 0 else { return nil }
    let targetCG: CGImage
    if slot == 0 {
      let url = pages.appendingPathComponent("amiya-portrait.png")
      guard let img = NSImage(contentsOf: url),
        let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil)
      else { return nil }
      targetCG = cg
    } else {
      let n = slot - 1
      let sheet = n / 36
      let cell = n % 36
      let rows = sheet == 5 ? 4 : 6
      guard sheet >= 0 && sheet <= 5 else { return nil }
      let url = pages.appendingPathComponent("contacts\(sheet).png")
      guard let img = NSImage(contentsOf: url),
        let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil)
      else { return nil }
      let col = cell % 6
      let row = cell / 6
      let cellW = CGFloat(cg.width) / 6.0
      let cellH = CGFloat(cg.height) / CGFloat(rows)
      let rect = CGRect(
        x: floor(CGFloat(col) * cellW), y: floor(CGFloat(row) * cellH),
        width: floor(cellW), height: floor(cellH))
      guard let cropped = cg.cropping(to: rect) else { return nil }
      targetCG = cropped
    }
    let outSize = 512
    guard let cs = CGColorSpace(name: CGColorSpace.sRGB),
      let ctx = CGContext(
        data: nil, width: outSize, height: outSize, bitsPerComponent: 8, bytesPerRow: 0,
        space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
    else { return nil }
    ctx.interpolationQuality = .high
    ctx.draw(targetCG, in: CGRect(x: 0, y: 0, width: outSize, height: outSize))
    guard let scaled = ctx.makeImage() else { return nil }
    return NSBitmapImageRep(cgImage: scaled).representation(using: .png, properties: [:])
  }
}

final class MediaSchemeHandler: NSObject, WKURLSchemeHandler {
  let mediaDir: URL
  init(mediaDir: URL) { self.mediaDir = mediaDir }

  func webView(_ webView: WKWebView, start urlSchemeTask: any WKURLSchemeTask) {
    guard let url = urlSchemeTask.request.url, url.scheme == "prts-media" else {
      finishNotFound(urlSchemeTask)
      return
    }
    let name = url.lastPathComponent
    guard name.range(of: #"^[a-f0-9]{16,36}\.(jpg|png)$"#, options: .regularExpression) != nil else {
      finishNotFound(urlSchemeTask)
      return
    }
    let file = mediaDir.appendingPathComponent(name).standardizedFileURL
    guard file.deletingLastPathComponent() == mediaDir.standardizedFileURL,
      let data = try? Data(contentsOf: file)
    else {
      finishNotFound(urlSchemeTask)
      return
    }
    let mime = name.hasSuffix(".png") ? "image/png" : "image/jpeg"
    let response = HTTPURLResponse(
      url: url, statusCode: 200, httpVersion: "HTTP/1.1",
      headerFields: [
        "Content-Type": mime,
        "Content-Length": String(data.count),
        "Cache-Control": "public, max-age=31536000",
      ])!
    urlSchemeTask.didReceive(response)
    urlSchemeTask.didReceive(data)
    urlSchemeTask.didFinish()
  }

  func webView(_ webView: WKWebView, stop urlSchemeTask: any WKURLSchemeTask) {}

  private func finishNotFound(_ task: any WKURLSchemeTask) {
    let url = task.request.url ?? URL(string: "prts-media://img/missing")!
    let response = HTTPURLResponse(
      url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: [:])!
    task.didReceive(response)
    task.didFinish()
  }
}

enum RedirectPolicy {
  case deny
  case safeHTTPS(allowLoopbackHTTP: Bool, maxHops: Int)
}

enum ChunkedHTTP {
  static func isSafeDownloadURL(_ url: URL, allowLoopbackHTTP: Bool) -> Bool {
    guard let scheme = url.scheme?.lowercased(), let host = url.host?.lowercased(), !host.isEmpty
    else { return false }
    let isLoopback = ["127.0.0.1", "localhost", "[::1]", "::1"].contains(host)
    if scheme == "http" { return allowLoopbackHTTP && isLoopback }
    guard scheme == "https" else { return false }
    if !allowLoopbackHTTP {
      if isLoopback || host.hasPrefix("10.") || host.hasPrefix("192.168.")
        || host.hasPrefix("169.254.") || host.hasPrefix("127.") || host.hasSuffix(".local")
      {
        return false
      }
      if host.hasPrefix("172.") {
        let parts = host.split(separator: ".")
        if parts.count >= 2, let second = Int(parts[1]), (16...31).contains(second) { return false }
      }
    }
    return true
  }

  static func run(
    _ request: URLRequest, maxBytes: Int, timeout: TimeInterval, redirect: RedirectPolicy
  ) async throws -> (Data, HTTPURLResponse) {
    final class Delegate: NSObject, URLSessionDataDelegate, @unchecked Sendable {
      let maxBytes: Int
      let redirect: RedirectPolicy
      var hops = 0
      var data = Data()
      var response: HTTPURLResponse?
      var oversize = false
      var continuation: CheckedContinuation<(Data, HTTPURLResponse), Error>?
      init(maxBytes: Int, redirect: RedirectPolicy) {
        self.maxBytes = maxBytes
        self.redirect = redirect
      }
      func finish(_ result: Result<(Data, HTTPURLResponse), Error>) {
        guard let cont = continuation else { return }
        continuation = nil
        cont.resume(with: result)
      }
      func urlSession(
        _ session: URLSession, task: URLSessionTask,
        willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
        completionHandler: @escaping @Sendable (URLRequest?) -> Void
      ) {
        switch redirect {
        case .deny:
          completionHandler(nil)
        case .safeHTTPS(let allowLoopbackHTTP, let maxHops):
          hops += 1
          guard hops <= maxHops, let target = request.url,
            ChunkedHTTP.isSafeDownloadURL(target, allowLoopbackHTTP: allowLoopbackHTTP)
          else {
            completionHandler(nil)
            return
          }
          var clean = request
          clean.setValue(nil, forHTTPHeaderField: "Authorization")
          completionHandler(clean)
        }
      }
      func urlSession(
        _ session: URLSession, dataTask: URLSessionDataTask, didReceive response: URLResponse,
        completionHandler: @escaping @Sendable (URLSession.ResponseDisposition) -> Void
      ) {
        self.response = response as? HTTPURLResponse
        if let expected = self.response?.expectedContentLength, expected > Int64(maxBytes) {
          oversize = true
          completionHandler(.cancel)
          return
        }
        completionHandler(.allow)
      }
      func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive chunk: Data) {
        if data.count + chunk.count > maxBytes {
          oversize = true
          dataTask.cancel()
          return
        }
        data.append(chunk)
      }
      func urlSession(
        _ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?
      ) {
        if oversize {
          finish(.failure(LinkError.oversize))
        } else if let error = error {
          finish(.failure(error))
        } else if let http = response {
          finish(.success((data, http)))
        } else {
          finish(.failure(LinkError.unavailable))
        }
      }
    }

    let cfg = URLSessionConfiguration.ephemeral
    cfg.httpCookieStorage = nil
    cfg.httpShouldSetCookies = false
    cfg.urlCredentialStorage = nil
    cfg.urlCache = nil
    cfg.timeoutIntervalForRequest = timeout
    cfg.timeoutIntervalForResource = timeout
    cfg.waitsForConnectivity = false
    let delegate = Delegate(maxBytes: maxBytes, redirect: redirect)
    let session = URLSession(configuration: cfg, delegate: delegate, delegateQueue: nil)
    defer { session.invalidateAndCancel() }
    return try await withCheckedThrowingContinuation { cont in
      delegate.continuation = cont
      let task = session.dataTask(with: request)
      task.resume()
    }
  }
}

struct ImageGenRequest {
  let chatEndpoint: URL
  let model: String
  let token: String
  let prompt: String
  let referenceDataURL: String?
  var referenceImagePNG: Data? = nil
  let simulated: Bool

  static func imagesEndpoint(from baseEndpoint: URL) -> URL? {
    guard var c = URLComponents(url: baseEndpoint, resolvingAgainstBaseURL: false) else {
      return nil
    }
    while c.path.hasSuffix("/") { c.path.removeLast() }
    if c.path.hasSuffix("/images/generations") || c.path.hasSuffix("/multimodal-generation/generation") {
      return c.url
    }
    if c.path.hasSuffix("/images/edits") {
      c.path = String(c.path.dropLast("/images/edits".count)) + "/images/generations"
      return c.url
    }
    if c.path.hasSuffix("/chat/completions") {
      c.path = String(c.path.dropLast("/chat/completions".count)) + "/images/generations"
    } else {
      c.path += "/images/generations"
    }
    return c.url
  }

  static func editsEndpoint(from baseEndpoint: URL) -> URL? {
    guard var c = URLComponents(url: baseEndpoint, resolvingAgainstBaseURL: false) else {
      return nil
    }
    while c.path.hasSuffix("/") { c.path.removeLast() }
    if c.path.hasSuffix("/multimodal-generation/generation") { return nil }
    if c.path.hasSuffix("/images/edits") { return c.url }
    if c.path.hasSuffix("/images/generations") {
      c.path = String(c.path.dropLast("/images/generations".count)) + "/images/edits"
    } else if c.path.hasSuffix("/chat/completions") {
      c.path = String(c.path.dropLast("/chat/completions".count)) + "/images/edits"
    } else {
      c.path += "/images/edits"
    }
    return c.url
  }

  static func chatFallbackEndpoint(from baseEndpoint: URL) -> URL? {
    guard var c = URLComponents(url: baseEndpoint, resolvingAgainstBaseURL: false) else {
      return nil
    }
    while c.path.hasSuffix("/") { c.path.removeLast() }
    if c.path.hasSuffix("/multimodal-generation/generation") { return nil }
    if c.path.hasSuffix("/images/generations") {
      c.path = String(c.path.dropLast("/images/generations".count)) + "/chat/completions"
    } else if !c.path.hasSuffix("/chat/completions") {
      c.path += "/chat/completions"
    }
    return c.url
  }

  static func dashscopeNativeEndpoint(from chatEndpoint: URL) -> URL? {
    guard var c = URLComponents(url: chatEndpoint, resolvingAgainstBaseURL: false),
      let host = c.host?.lowercased(), host.contains("aliyuncs.com")
    else { return nil }
    c.path = "/api/v1/services/aigc/multimodal-generation/generation"
    return c.url
  }

  private func postJSON(_ url: URL, body: Map) async throws -> (Data, HTTPURLResponse) {
    var req = URLRequest(url: url)
    req.httpMethod = "POST"
    req.timeoutInterval = 110
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    if !token.isEmpty { req.setValue("Bearer " + token, forHTTPHeaderField: "Authorization") }
    req.httpBody = try JSONSerialization.data(withJSONObject: body)
    return try await ChunkedHTTP.run(
      req, maxBytes: 32 * 1024 * 1024, timeout: 110, redirect: .deny)
  }

  private static func decodeBase64Image(_ raw: String) -> Data? {
    var s = raw.trimmingCharacters(in: .whitespacesAndNewlines)
    if let range = s.range(of: ";base64,", options: .caseInsensitive) {
      s = String(s[range.upperBound...])
    }
    s = s.replacingOccurrences(of: #"\s+"#, with: "", options: .regularExpression)
    guard !s.isEmpty else { return nil }
    return Data(base64Encoded: s)
  }

  private static func extractFromChatResponse(_ json: Map) -> (Data?, String?) {
    guard let choices = json["choices"] as? [Map], let first = choices.first,
      let message = first["message"] as? Map
    else { return (nil, nil) }
    if let imgs = message["images"] as? [Any] {
      for item in imgs {
        if let s = item as? String {
          if s.hasPrefix("data:image/"), let d = decodeBase64Image(s) { return (d, nil) }
          if s.hasPrefix("http://") || s.hasPrefix("https://") { return (nil, s) }
        } else if let obj = item as? Map {
          if let b = obj["b64_json"] as? String, let d = decodeBase64Image(b) { return (d, nil) }
          let u = (obj["image_url"] as? Map)?["url"] as? String ?? obj["url"] as? String
          if let u = u {
            if u.hasPrefix("data:image/"), let d = decodeBase64Image(u) { return (d, nil) }
            if u.hasPrefix("http://") || u.hasPrefix("https://") { return (nil, u) }
          }
        }
      }
    }
    if let parts = message["content"] as? [Map] {
      for part in parts {
        let u = (part["image_url"] as? Map)?["url"] as? String ?? part["url"] as? String
        if let u = u {
          if u.hasPrefix("data:image/"), let d = decodeBase64Image(u) { return (d, nil) }
          if u.hasPrefix("http://") || u.hasPrefix("https://") { return (nil, u) }
        }
      }
    }
    if let text = message["content"] as? String {
      if let m = text.range(of: #"data:image/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=\s]+"#, options: .regularExpression),
        let d = decodeBase64Image(String(text[m]))
      {
        return (d, nil)
      }
      if let regex = try? NSRegularExpression(pattern: #"!\[[^\]]*\]\((https?://[^)\s]+)\)"#),
        let hit = regex.firstMatch(in: text, range: NSRange(text.startIndex..., in: text)),
        let r = Range(hit.range(at: 1), in: text)
      {
        return (nil, String(text[r]))
      }
    }
    return (nil, nil)
  }

  private func extractErrorSnippet(_ data: Data) -> String {
    var raw = ""
    if let obj = try? JSONSerialization.jsonObject(with: data) as? Map {
      if let err = obj["error"] as? Map, let msg = err["message"] as? String {
        raw = msg
      } else if let msg = obj["message"] as? String {
        raw = msg
      }
    }
    if raw.isEmpty {
      raw = String(decoding: data.prefix(256), as: UTF8.self)
    }
    raw = raw.replacingOccurrences(of: #"[\x00-\x1f\x7f]+"#, with: " ", options: .regularExpression)
      .trimmingCharacters(in: .whitespacesAndNewlines)
    if !token.isEmpty && raw.contains(token) { return "" }
    return raw.count <= 180 ? raw : String(raw.prefix(180)) + "…"
  }

  private func postMultipartEdit(_ url: URL, imagePNG: Data) async throws -> (Data, HTTPURLResponse) {
    let boundary = "PRTSDesk-\(UUID().uuidString.replacingOccurrences(of: "-", with: ""))"
    var body = Data()
    func addField(_ name: String, _ value: String) {
      body.append(Data("--\(boundary)\r\n".utf8))
      body.append(Data("Content-Disposition: form-data; name=\"\(name)\"\r\n\r\n".utf8))
      body.append(Data("\(value)\r\n".utf8))
    }
    addField("model", model)
    addField("prompt", prompt)
    addField("n", "1")
    addField("size", "1024x1024")
    body.append(Data("--\(boundary)\r\n".utf8))
    body.append(Data("Content-Disposition: form-data; name=\"image\"; filename=\"reference.png\"\r\n".utf8))
    body.append(Data("Content-Type: image/png\r\n\r\n".utf8))
    body.append(imagePNG)
    body.append(Data("\r\n--\(boundary)--\r\n".utf8))

    var req = URLRequest(url: url)
    req.httpMethod = "POST"
    req.timeoutInterval = 110
    req.setValue("multipart/form-data; boundary=\(boundary)", forHTTPHeaderField: "Content-Type")
    if !token.isEmpty { req.setValue("Bearer " + token, forHTTPHeaderField: "Authorization") }
    req.httpBody = body
    return try await ChunkedHTTP.run(
      req, maxBytes: 32 * 1024 * 1024, timeout: 110, redirect: .deny)
  }

  private func effectiveReferenceDataURL() -> String? {
    if let ref = referenceDataURL, !ref.isEmpty { return ref }
    if let png = referenceImagePNG, !png.isEmpty {
      return "data:image/png;base64," + png.base64EncodedString()
    }
    return nil
  }

  private func effectiveReferencePNG() -> Data? {
    if let png = referenceImagePNG, !png.isEmpty { return png }
    if let ref = referenceDataURL, let raw = Self.decodeBase64Image(ref),
      let img = NSImage(data: raw), let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil)
    {
      return NSBitmapImageRep(cgImage: cg).representation(using: .png, properties: [:])
    }
    return nil
  }

  func run() async throws -> (Data, String) {
    guard let endpoint = Self.imagesEndpoint(from: chatEndpoint) else {
      throw LinkError.unavailable
    }
    let refDataURL = effectiveReferenceDataURL()
    let refPNG = effectiveReferencePNG()
    var data = Data()
    var http = HTTPURLResponse(url: endpoint, statusCode: 0, httpVersion: nil, headerFields: nil)!

    // When a reference image (e.g. operator official portrait or user attachment) is provided on OpenAI-compatible hosts,
    // try standard /images/edits (multipart/form-data) first for faithful character consistency; fall back seamlessly if unsupported.
    if let png = refPNG, !endpoint.path.hasSuffix("/multimodal-generation/generation"),
      Self.dashscopeNativeEndpoint(from: chatEndpoint) == nil,
      let editsURL = Self.editsEndpoint(from: chatEndpoint)
    {
      if let editRes = try? await postMultipartEdit(editsURL, imagePNG: png),
        (200...299).contains(editRes.1.statusCode)
      {
        data = editRes.0
        http = editRes.1
      }
    }

    if !(200...299).contains(http.statusCode) {
      if endpoint.path.hasSuffix("/multimodal-generation/generation") {
        var parts: [Map] = []
        if let ref = refDataURL { parts.append(["image": ref]) }
        parts.append(["text": prompt])
        let nativeBody: Map = [
          "model": model,
          "input": ["messages": [["role": "user", "content": parts]]],
          "parameters": ["size": "1024*1024", "watermark": false],
        ]
        (data, http) = try await postJSON(endpoint, body: nativeBody)
      } else {
        let payload: Map = [
          "model": model,
          "prompt": prompt,
          "n": 1,
          "size": "1024x1024",
        ]
        (data, http) = try await postJSON(endpoint, body: payload)
      }
    }

    // Automatic fallback 1: Alibaba Cloud DashScope native multimodal-generation.
    if [400, 404, 405, 501].contains(http.statusCode),
      !endpoint.path.hasSuffix("/multimodal-generation/generation"),
      let nativeURL = Self.dashscopeNativeEndpoint(from: chatEndpoint)
    {
      var parts: [Map] = []
      if let ref = refDataURL { parts.append(["image": ref]) }
      parts.append(["text": prompt])
      let nativeBody: Map = [
        "model": model,
        "input": ["messages": [["role": "user", "content": parts]]],
        "parameters": ["size": "1024*1024", "watermark": false],
      ]
      let fallback = try await postJSON(nativeURL, body: nativeBody)
      if (200...299).contains(fallback.1.statusCode) {
        data = fallback.0
        http = fallback.1
      }
    }

    // Automatic fallback 2: Chat-based image generation proxies (e.g., Gemini image / gpt-4o-image on OpenAI aggregators).
    if [400, 404, 405, 501].contains(http.statusCode),
      Self.dashscopeNativeEndpoint(from: chatEndpoint) == nil,
      let chatFallbackURL = Self.chatFallbackEndpoint(from: chatEndpoint)
    {
      let userContent: Any =
        if let ref = refDataURL {
          [
            ["type": "text", "text": "请严格参考附图人物的外貌特征与画风，根据以下详细画面描述生成一张高质量图片，不要输出多余文字：\n" + prompt],
            ["type": "image_url", "image_url": ["url": ref]],
          ]
        } else {
          "请根据以下详细画面描述生成一张高质量图片，不要输出多余文字：\n" + prompt
        }
      let chatBody: Map = [
        "model": model,
        "stream": false,
        "messages": [["role": "user", "content": userContent]],
      ]
      if let fallback = try? await postJSON(chatFallbackURL, body: chatBody),
        (200...299).contains(fallback.1.statusCode),
        let j = try? JSONSerialization.jsonObject(with: fallback.0) as? Map
      {
        let (chatBytes, chatURL) = Self.extractFromChatResponse(j)
        if chatBytes != nil || chatURL != nil {
          data = fallback.0
          http = fallback.1
        }
      }
    }

    guard (200...299).contains(http.statusCode) else {
      let msg = String(decoding: data.prefix(4096), as: UTF8.self).lowercased()
      if (http.statusCode == 400 || http.statusCode == 422),
        (msg.contains("safety") || msg.contains("content_policy") || msg.contains("inappropriate")
          || msg.contains("敏感"))
      {
        throw LinkError.filtered
      }
      throw LinkError.imageError(http.statusCode, extractErrorSnippet(data))
    }

    guard let json = try? JSONSerialization.jsonObject(with: data) as? Map else {
      throw LinkError.badJSON
    }
    if json["error"] != nil && !(json["error"] is NSNull) {
      throw LinkError.imageError(http.statusCode, extractErrorSnippet(data))
    }

    var decodedData: Data?
    var imageURLString: String?
    var revised = ""

    // Format 1: OpenAI /images/generations -> data[0].b64_json or data[0].url
    if let rows = json["data"] as? [Map], let first = rows.first {
      if let b = first["b64_json"] as? String { decodedData = Self.decodeBase64Image(b) }
      if decodedData == nil, let u = first["url"] as? String {
        if u.hasPrefix("data:image/") { decodedData = Self.decodeBase64Image(u) }
        else { imageURLString = u }
      }
      revised = string(first["revised_prompt"])
    }
    // Format 2: DashScope native multimodal-generation -> output.choices[0].message.content[].image
    if decodedData == nil, imageURLString == nil,
      let output = json["output"] as? Map,
      let choices = output["choices"] as? [Map],
      let first = choices.first,
      let message = first["message"] as? Map,
      let content = message["content"] as? [Map]
    {
      for part in content {
        if let u = part["image"] as? String, !u.isEmpty {
          imageURLString = u
          break
        }
      }
    }
    // Format 3: Chat-based image response (images[] / markdown image / inline base64)
    if decodedData == nil, imageURLString == nil {
      let (chatBytes, chatURL) = Self.extractFromChatResponse(json)
      decodedData = chatBytes
      imageURLString = chatURL
    }

    if let bytes = decodedData, !bytes.isEmpty {
      return (bytes, revised)
    }
    if let rawURL = imageURLString, let target = URL(string: rawURL),
      ChunkedHTTP.isSafeDownloadURL(target, allowLoopbackHTTP: simulated)
    {
      var dl = URLRequest(url: target)
      dl.httpMethod = "GET"
      dl.timeoutInterval = 45
      let (bytes, dlHTTP) = try await ChunkedHTTP.run(
        dl, maxBytes: 24 * 1024 * 1024, timeout: 45,
        redirect: .safeHTTPS(allowLoopbackHTTP: simulated, maxHops: 3))
      guard (200...299).contains(dlHTTP.statusCode), !bytes.isEmpty else {
        throw LinkError.server(dlHTTP.statusCode)
      }
      return (bytes, revised)
    }
    throw LinkError.imageFormat
  }
}
