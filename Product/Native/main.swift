import AppKit

MainActor.assumeIsolated {
  let app = NSApplication.shared
  let controller = Controller()
  app.setActivationPolicy(.accessory)
  app.delegate = controller
  withExtendedLifetime(controller) { app.run() }
}
