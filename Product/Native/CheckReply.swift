#if QA
  import Foundation

  extension Controller {
    func checkReplies() {
      for model in ["qwen4-max", "other-provider"] {
        let r = StoryRequest(endpoint: URL(fileURLWithPath: "/"), model: model, token: "", context: "", system: "")
        let thinking = r.payload["enable_thinking"] as? Bool
        requireQA(model == "qwen4-max" ? thinking == false : thinking == nil, "provider-specific reply budget " + model)
      }
      func envelope(_ message: Map, finish: String = "stop") -> Map {
        ["choices":[["message":message,"finish_reason":finish]],"usage":["total_tokens":72]]
      }
      func expect(_ json: Map, _ expected: String, _ label: String) {
        let value = try? StoryRequest.parse(JSONSerialization.data(withJSONObject: json))
        requireQA(value?.0 == expected, label)
      }
      func reject(_ data: Data, _ fragment: String, _ label: String) {
        do {
          _ = try StoryRequest.parse(data)
          requireQA(false, label)
        } catch {
          requireQA((error as? LinkError)?.message.contains(fragment) == true, label)
        }
      }
      func rejectJSON(_ json: Map, _ fragment: String, _ label: String) {
        reject(try! JSONSerialization.data(withJSONObject: json), fragment, label)
      }
      for n in [1, 180, 181, 399, 400] {
        let text = String(repeating: "话", count: n - 1) + "👩‍🔬"
        expect(envelope(["content":"  \n"+text+"\n"]), text, "\(n) visible characters")
      }
      rejectJSON(envelope(["content":String(repeating:"字", count:401)]), "401", "401 not truncated")
      expect(envelope(["content":"```text\r\n好呀。\r\n等我。\r\n```","tool_calls":[]]),"好呀。\n等我。","text fence, CRLF")
      expect(envelope(["content":"```json\n{\"reply\":\"好啊。\"}\n```"]), "好啊。", "JSON reply fence")
      expect(envelope(["content":"<think>PRIVATE</think>收到。","tool_calls":NSNull()]), "收到。","inline reasoning removed")
      expect(envelope(["content":"我在。","reasoning_content":"PRIVATE","tool_calls":[["arguments":"PRIVATE"]]]), "我在。", "use body only")
      expect(envelope(["content":[["type":"text","text":"你"],["type":"reasoning","text":"PRIVATE"],["type":"output_text","text":"好！"]]]), "你好！","text blocks")
      expect(["choices":[["text":"等我。"]]],"等我。","choice text")
      let parts = [["type":"output_text","text":"马上来。"]]
      let output: [Map] = [
        ["type":"reasoning","text":"PRIVATE"],
        ["type":"message","role":"assistant","content":parts],
      ]
      expect(["output":output], "马上来。", "output message")
      expect(["output_text":"很快。"],"很快。","flat output")
      expect(["content":[["type":"thinking","text":"PRIVATE"],["type":"text","text":"在呢。"]]],"在呢。","top level text parts")
      rejectJSON(envelope(["role":"system","content":"PRIVATE"]),"格式","ignore non-assistant")
      rejectJSON(envelope(["content":"","tool_calls":[["arguments":"PRIVATE"]]]),"工具调用","tools only")
      rejectJSON(envelope(["content":NSNull(),"reasoning_content":"PRIVATE"]),"推理","reasoning only")
      rejectJSON(envelope(["content":"<think>PRIVATE"]),"推理","unclosed reasoning")
      rejectJSON(envelope(["content":""],finish:"length"),"输出额度","spent budget")
      rejectJSON(envelope(["content":""],finish:"content_filter"),"未提供","filtered")
      rejectJSON(envelope(["content":"  \n"]),"空消息","blank")
      rejectJSON(envelope(["content":"```swift\nprint(0)\n```"]),"格式","code block")
      rejectJSON(envelope(["content":"{\"arguments\":\"PRIVATE\"}"]),"格式","tool JSON")
      rejectJSON(["error":["message":"PRIVATE"]],"服务商返回","provider error")
      rejectJSON(["messages":[["role":"user","content":"PRIVATE"]]],"格式","no prompt echo")
      reject(Data("bad data".utf8), "JSON", "malformed JSON")
      reject(Data(repeating:65,count:131073),"128 KB","128 KiB body limit")
    }
  }
#endif
