import AppKit

let ws = NSWorkspace.shared
func log(_ s: String) { FileHandle.standardOutput.write(Data((s + "\n").utf8)) }
let start = ws.frontmostApplication?.processIdentifier
var activated = false
let token = ws.notificationCenter.addObserver(
  forName: NSWorkspace.didActivateApplicationNotification, object: nil, queue: .main
) { n in
  if let app = n.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication {
    if app.bundleIdentifier == "app.zen-browser.zen" {
      activated = true
      log("Zen activated")
    }
  }
}
let p = Process()
p.executableURL = URL(fileURLWithPath: "/usr/bin/env")
p.arguments = Array(CommandLine.arguments.dropFirst())
try p.run()
while p.isRunning { RunLoop.current.run(until: Date().addingTimeInterval(0.05)) }
log("same frontmost PID: \(start == ws.frontmostApplication?.processIdentifier)")
exit(activated ? 1 : p.terminationStatus)
