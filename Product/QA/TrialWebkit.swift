import AppKit
import Foundation
import WebKit

@main struct Offline {
  @MainActor static func main() async throws {
    let app = NSApplication.shared
    app.setActivationPolicy(.prohibited)
    let path = URL(fileURLWithPath: "../博士值班室 · 桌角体验.html").standardizedFileURL
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .nonPersistent()
    let view = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 800), configuration: config)
    view.loadFileURL(path, allowingReadAccessTo: path)
    func test(_ label: String, _ expression: String) async {
      var caught = ""
      for _ in 0..<65 {
        do {
          let answer = try await view.evaluateJavaScript("Boolean(" + expression + ")")
          if answer as? Bool == true {
            print("PASS", label)
            return
          }
        } catch { caught = error.localizedDescription }
        try? await Task.sleep(nanoseconds: 100_000_000)
      }
      print("FAIL", label, caught)
      exit(1)
    }
    func perform(_ s: String) async throws {
      _ = try await view.evaluateJavaScript(s + ";true")
      try await Task.sleep(nanoseconds: 180_000_000)
    }
    await test(
      "local file with three srcdoc frames",
      "typeof readyRadio!=='undefined' && readyRadio && readyDesk && loftReady && !loft.hidden && f.state==='idle'")
    await test("static portrait decoded offline",
      "hud.contentDocument.querySelector('.portrait')?.naturalWidth>0")
    try await perform(
      "hud.contentDocument.getElementById('knock').click();window.note1=hud.contentDocument.getElementById('caption').textContent"
    )
    try await perform("hud.contentDocument.getElementById('knock').click()")
    await test(
      "knock twice on WebKit",
      "window.note1 && hud.contentDocument.getElementById('caption').textContent!==window.note1 && !view"
    )
    try await perform("document.querySelector('[data-action=guest]').click()")
    await test("loft visitor", "f.office.visit==='chief' && loft.contentDocument.images[0].naturalWidth>0")
    try await perform("loft.contentDocument.getElementById('dispatch').click();loft.contentDocument.getElementById('greet').click()")
    await test("visitor response", "f.office.greeted")
    try await perform("document.querySelector('[data-action=letter]').click()")
    await test("first letter", "state().letters[0]?.who===0 && f.state==='active'")
    try await perform("hud.contentDocument.querySelector('#mail').click()")
    await test("two replies offered", "pack?.options?.length===2 && !quick.hidden")
    try await perform("document.querySelector('[data-action=qask]').click()")
    await test("lunch response", "pack?.text.includes('土豆')")
    try await perform("document.querySelector('[data-action=qfurther]').click()")
    try await perform("document.querySelector('[data-action=done]').click()")
    await test(
      "shift ledger and workspace",
      "state().total===1500 && view==='home' && f.state==='report' && desk.contentDocument.body.innerText.includes('椅子')"
    )
    try await perform("desk.contentDocument.querySelector('[data-do=nav][data-v=users]').click()")
    await test(
      "roster in desktop WebKit", "desk.contentDocument.querySelectorAll('.personRow').length===205"
    )
    await test(
      "isolated offline profile",
      "publicProfile.localOnly && !desk.contentDocument.querySelector('#providerKey')")
    print("PASS macOS WebKit desktop rehearsal")
    exit(0)
  }
}
