import Foundation

// Read assistant text from known response envelopes. Never stringify a provider object,
// reasoning trace, tool arguments or provider error into a letter.
extension StoryRequest {
  static let maxBodyBytes = 131_072
  static let maxReplyCharacters = 400

  static func parse(_ data: Data) throws -> (String, Int, [Map]?, String?) {
    guard data.count <= maxBodyBytes else { throw LinkError.oversize }
    guard let json = try? JSONSerialization.jsonObject(with: data) as? Map else {
      throw LinkError.badJSON
    }
    if present(json["error"]) { throw LinkError.provider }
    let usage = json["usage"] as? Map
    let tokens = max(0, integer(usage?["total_tokens"]))
    let text: String
    if let choices = json["choices"] as? [Map] {
      guard let first = choices.first else { throw LinkError.empty }
      let message = first["message"] as? Map ?? first
      text = try body(message, finish: string(first["finish_reason"]))
    } else if let items = json["output"] as? [Map] {
      guard let message = items.first(where: { string($0["type"]) == "message" }) else {
        if items.contains(where: { string($0["type"]) == "function_call" }) { throw LinkError.toolOnly }
        throw LinkError.empty
      }
      text = try body(message)
    } else {
      text = try body(json["message"] as? Map ?? json)
    }
    var notes: [Map]?
    var imagePrompt: String?
    let cleaned = try normalize(text, notes: &notes, imagePrompt: &imagePrompt)
    guard cleaned.count <= maxReplyCharacters else { throw LinkError.tooLong(cleaned.count) }
    return (cleaned, tokens, notes, imagePrompt)
  }

  private static func present(_ value: Any?) -> Bool {
    if let s = value as? String { return !s.isEmpty }
    if let parts = value as? [Any] { return !parts.isEmpty }
    return value != nil && !(value is NSNull)
  }

  private static func body(_ message: Map, finish: String = "") throws -> String {
    if let role = message["role"] as? String, role != "assistant" { throw LinkError.format }
    if finish == "content_filter" || present(message["refusal"]) { throw LinkError.filtered }
    let tools = present(message["tool_calls"]) || present(message["function_call"])
      || ["tool_calls", "function_call"].contains(finish)
    let reasoning = present(message["reasoning_content"]) || present(message["reasoning"])
    let content = message["content"] ?? message["output_text"] ?? message["text"] ?? message["reply"]
    var text = ""
    if let s = content as? String {
      text = s
    } else if let parts = content as? [Map] {
      text = parts.compactMap { part -> String? in
        guard ["text","output_text",""].contains(string(part["type"])) else { return nil }
        return part["text"] as? String
      }.joined()
      if text.isEmpty && parts.contains(where: { ["tool_use","tool_call","function_call"].contains(string($0["type"])) }) {
        throw LinkError.toolOnly
      }
    } else if let block = content as? Map {
      text = (block["text"] ?? block["reply"]) as? String ?? ""
    } else if present(content) || (content == nil && !tools && !reasoning && finish != "length") {
      throw LinkError.format
    }
    if text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
      if tools { throw LinkError.toolOnly }
      if finish == "length" { throw LinkError.budget }
      if reasoning { throw LinkError.reasoningOnly }
      throw LinkError.empty
    }
    return text
  }

  private static func normalize(
    _ raw: String, notes: inout [Map]?, imagePrompt: inout String?
  ) throws -> String {
    let trim = CharacterSet.whitespacesAndNewlines.union(.init(charactersIn: "\u{FEFF}\u{200B}"))
    var text = raw.replacingOccurrences(of: "\r\n", with: "\n")
      .replacingOccurrences(of: "\r", with: "\n")
      .replacingOccurrences(of: #"[\x00-\x09\x0B-\x1F\x7F]"#, with: " ", options: .regularExpression)
      .trimmingCharacters(in: trim)
    // Some services inline private reasoning before the final answer.
    text = text.replacingOccurrences(
      of: #"(?is)<(think|thinking|reasoning)>.*?</\1>"#, with: "", options: .regularExpression
    ).trimmingCharacters(in: trim)
    if text.range(of: #"(?i)</?(think|thinking|reasoning)\b"#, options: .regularExpression) != nil {
      throw LinkError.reasoningOnly
    }
    if text.hasPrefix("```"), text.hasSuffix("```"), text.count >= 6 {
      text = String(text.dropFirst(3).dropLast(3))
      if let end = text.firstIndex(of: "\n") {
        let label = text[..<end].trimmingCharacters(in: .whitespaces).lowercased()
        if ["", "text", "plaintext", "txt", "markdown", "md", "json"].contains(label) {
          text = String(text[text.index(after: end)...])
        } else if label.range(of: #"^[a-z0-9_+.-]+$"#, options: .regularExpression) != nil {
          throw LinkError.format
        }
      }
      text = text.trimmingCharacters(in: trim)
    }
    // Unwrap a single unambiguous JSON reply. Do not search arbitrary nested keys.
    if text.hasPrefix("{") || text.hasPrefix("[") {
      guard let obj = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? Map,
        let reply = (obj["reply"] ?? obj["content"] ?? obj["text"] ?? obj["message"]) as? String
      else { throw LinkError.format }
      // Only short, explicitly typed fields can leave the envelope. No arbitrary JSON enters the save.
      if obj["reply"] is String, let items = obj["memory"] as? [Map] {
        notes = items.prefix(2).compactMap { item -> Map? in
          guard let kind = item["kind"] as? String, ["约定","偏好","近况","完成","取消","经历"].contains(kind),
                let summary = item["summary"] as? String, (1...76).contains(summary.count),
                let id = item["id"] as? Int, id >= 0, id < 1_000_000_000 else { return nil }
          let future = string(item["next"])
          let topic = string(item["topic"])
          var result: Map = ["id":id, "kind":kind, "summary":summary, "next":future.count <= 82 ? future : "",
                             "topic":topic.count <= 22 ? topic : ""]
          for field in ["choice","start","end","later"] {
            if let s = item[field] as? String, s.count <= 64 { result[field] = s }
          }
          return result
        }
      }
      if obj["reply"] is String,
        let img = (obj["image"] ?? obj["image_prompt"] ?? obj["imagePrompt"]) as? String
      {
        let p = img.replacingOccurrences(of: #"[\x00-\x1f\x7f]"#, with: " ", options: .regularExpression)
          .trimmingCharacters(in: trim)
        if !p.isEmpty && !p.contains("```") {
          imagePrompt = p.count <= 1200 ? p : String(p.prefix(1200))
        }
      }
      text = reply.trimmingCharacters(in: trim)
    }
    if text.isEmpty { throw LinkError.empty }
    guard !text.contains("```"), !text.hasPrefix("{"), !text.hasPrefix("["),
      text.range(of: #"(?i)</?(think|thinking|reasoning|tool_call|function_call|tool_use)\b"#,
                 options: .regularExpression) == nil else { throw LinkError.format }
    return text
  }
}
