import SwiftUI
import AppKit

@main
struct RioSaoPauloApp: App {
    @NSApplicationDelegateAdaptor(ShellAppDelegate.self) var delegate
    @StateObject private var shell = ShellModel()
    @StateObject private var store = DriveStore()

    var body: some Scene {
        WindowGroup("RioSãoPaulo") {
            ShellView()
                .environmentObject(shell)
                .environmentObject(store)
                .frame(minWidth: 1120, minHeight: 720)
                .onAppear { shell.attachDrive(store) }
        }
        .windowStyle(.hiddenTitleBar)
        .defaultSize(width: 1440, height: 900)
        .commands {
            CommandGroup(after: .newItem) {
                Button("Nova pasta no Drive…") { shell.tab = .drive; store.showNewFolder = true }
                    .keyboardShortcut("n", modifiers: [.command, .shift])
                Button("Enviar arquivos para o Drive…") { shell.tab = .drive; store.presentUpload() }
                    .keyboardShortcut("u")
            }
            CommandGroup(after: .toolbar) {
                Button("Dashboard") { shell.tab = .dashboard }
                    .keyboardShortcut("1")
                Button("RSP Drive") { shell.tab = .drive }
                    .keyboardShortcut("2")
                Divider()
                Button("Atualizar") {
                    if shell.tab == .drive { Task { await store.reload() } } else { shell.webView.reload() }
                }
                .keyboardShortcut("r")
            }
        }
    }
}

final class ShellAppDelegate: NSObject, NSApplicationDelegate {
    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.regular)
        NSApp.activate(ignoringOtherApps: true)
        DriveSettingsMigration.run()
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}

/// Na primeira abertura, reaproveita o Client ID do Google já salvo pelo app "RSP DRIVE" separado,
/// para não precisar colar as credenciais de novo.
enum DriveSettingsMigration {
    static func run() {
        let mine = UserDefaults.standard
        guard (mine.string(forKey: "clientID") ?? "").isEmpty,
              let old = UserDefaults(suiteName: "app.rsp.drive")?.string(forKey: "clientID"),
              !old.isEmpty else { return }
        mine.set(old, forKey: "clientID")
    }
}
