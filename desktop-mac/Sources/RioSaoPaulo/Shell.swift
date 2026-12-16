import SwiftUI
import AppKit
import WebKit

enum ShellTab { case dashboard, drive }

final class ShellModel: ObservableObject {
    /// Endereço do sistema. Para testar outro (ex.: local), abra o app com
    /// `open RioSãoPaulo.app --args -homeURL http://localhost:3000`.
    static let homeURL: URL = {
        if let s = UserDefaults.standard.string(forKey: "homeURL"), let url = URL(string: s) { return url }
        return URL(string: "https://riosp.vercel.app")!
    }()

    @Published var tab: ShellTab = .dashboard {
        didSet { if tab == .drive { driveOpened = true } }
    }
    /// O Drive só é montado na primeira vez que a aba é aberta; depois fica vivo.
    @Published private(set) var driveOpened = false

    /// Recebe as mensagens do sistema (src/lib/nativeBridge.ts).
    private let bridge = NativeBridge()

    /// Um único WKWebView, mantido vivo entre as trocas de aba (não recarrega nem perde a tela).
    let webView: WKWebView

    init() {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()   // mantém o login do sistema entre aberturas
        config.userContentController.add(bridge, name: "rspNative")
        webView = WKWebView(frame: .zero, configuration: config)
        bridge.webView = webView
        bridge.showDrive = { [weak self] in self?.tab = .drive }
        webView.allowsBackForwardNavigationGestures = true
        webView.load(URLRequest(url: ShellModel.homeURL))
    }

    /// Liga o login do RSP Drive ao sistema web: ele pede o token por aqui em vez de abrir o popup do Google.
    func attachDrive(_ store: DriveStore) {
        bridge.driveToken = { @MainActor in
            guard store.auth.isSignedIn else { return nil }
            return try? await store.auth.accessToken(forceRefresh: true)
        }
    }

    /// Ícone do Drive: abre o Drive; clicado de novo, volta para o dashboard.
    func toggleDrive() { tab = (tab == .drive) ? .dashboard : .drive }
}

/// Mensagens que o sistema web manda para o app:
/// - `{type: "badge", count}`: número de notificações não lidas no ícone do Dock
/// - `{type: "newNotification", title, body}`: chegou notificação nova; o ícone pula se o app estiver em segundo plano
final class NativeBridge: NSObject, WKScriptMessageHandler {
    weak var webView: WKWebView?
    /// Devolve um token do Google Drive novo, ou nil se o RSP Drive ainda não está logado.
    var driveToken: (@MainActor () async -> String?)?
    var showDrive: (() -> Void)?

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame,
              message.frameInfo.securityOrigin.host == ShellModel.homeURL.host,
              let body = message.body as? [String: Any],
              let type = body["type"] as? String else { return }

        switch type {
        case "badge":
            let count = (body["count"] as? NSNumber)?.intValue ?? 0
            NSApp.dockTile.badgeLabel = count <= 0 ? nil : (count > 99 ? "99+" : String(count))
        case "newNotification":
            if !NSApp.isActive { NSApp.requestUserAttention(.informationalRequest) }
        case "driveToken":
            Task { @MainActor in
                let token = await self.driveToken?()
                // Sem login no Drive: leva o usuário para a aba Drive, onde ele entra uma vez só.
                if token == nil { self.showDrive?() }
                let arg = token.flatMap { try? String(data: JSONEncoder().encode($0), encoding: .utf8) } ?? "null"
                _ = try? await self.webView?.evaluateJavaScript("window.__rspDriveToken && window.__rspDriveToken(\(arg), 3000)")
            }
        default:
            break
        }
    }
}

struct ShellView: View {
    @EnvironmentObject var shell: ShellModel

    var body: some View {
        VStack(spacing: 0) {
            TopTabBar()
            ZStack {
                DashboardWebView(webView: shell.webView)
                    .opacity(shell.tab == .dashboard ? 1 : 0)
                    .allowsHitTesting(shell.tab == .dashboard)

                if shell.driveOpened {
                    RootView()
                        .preferredColorScheme(.light)
                        .opacity(shell.tab == .drive ? 1 : 0)
                        .allowsHitTesting(shell.tab == .drive)
                }
            }
        }
        .background(Theme.night)
        .ignoresSafeArea()
        .animation(.easeOut(duration: 0.18), value: shell.tab)
    }
}

// MARK: - Barra de abas no topo

struct TopTabBar: View {
    @EnvironmentObject var shell: ShellModel

    var body: some View {
        HStack(spacing: 6) {
            Color.clear.frame(width: 76)   // espaço dos botões de fechar/minimizar/zoom

            TabIcon(active: shell.tab == .dashboard, help: "Dashboard RioSãoPaulo (⌘1)") {
                shell.tab = .dashboard
            } label: {
                BrandImage(name: "icone-branco").frame(width: 22, height: 22)
            }

            TabIcon(active: shell.tab == .drive, help: shell.tab == .drive ? "Voltar ao dashboard" : "RSP Drive (⌘2)") {
                shell.toggleDrive()
            } label: {
                DriveAppIcon().frame(width: 22, height: 22)
            }

            Spacer()

            Text(shell.tab == .drive ? "RSP Drive" : "RioSãoPaulo")
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(.white.opacity(0.55))
                .padding(.trailing, 16)
        }
        .frame(height: 40)
        .background(WindowDragArea())
        .background(Theme.night)
        .overlay(alignment: .bottom) { Rectangle().fill(Theme.nightLine).frame(height: 1) }
    }
}

struct TabIcon<Label: View>: View {
    var active: Bool
    var help: String
    var action: () -> Void
    @ViewBuilder var label: () -> Label
    @ViewState private var hover = false

    var body: some View {
        Button(action: action) {
            label()
                .padding(.horizontal, 10)
                .frame(height: 30)
                .background(
                    RoundedRectangle(cornerRadius: 8, style: .continuous)
                        .fill(active ? Theme.nightRaised : (hover ? Color.white.opacity(0.06) : .clear))
                )
                .overlay(alignment: .bottom) {
                    Capsule().fill(Theme.brandGradient)
                        .frame(width: 18, height: 2.5)
                        .opacity(active ? 1 : 0)
                        .offset(y: 1)
                }
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .onHover { hover = $0 }
        .help(help)
        .accessibilityLabel(help)
        .accessibilityAddTraits(active ? .isSelected : [])
    }
}

/// Ícone do app RSP Drive (Icon/AppIcon.png do projeto do Drive, copiado como DriveIcon.png).
struct DriveAppIcon: View {
    var body: some View {
        if let url = Bundle.main.url(forResource: "DriveIcon", withExtension: "png"),
           let img = NSImage(contentsOf: url) {
            Image(nsImage: img).resizable().interpolation(.high).scaledToFit()
        } else {
            Image(systemName: "externaldrive.fill").foregroundStyle(Theme.accent)
        }
    }
}

/// Deixa arrastar a janela pela barra de abas (a barra de título nativa está escondida).
struct WindowDragArea: NSViewRepresentable {
    final class DragView: NSView {
        override func mouseDown(with event: NSEvent) {
            if event.clickCount == 2 { window?.performZoom(nil) } else { window?.performDrag(with: event) }
        }
    }
    func makeNSView(context: Context) -> NSView { DragView() }
    func updateNSView(_ nsView: NSView, context: Context) {}
}

// MARK: - Dashboard (sistema web)

struct DashboardWebView: NSViewRepresentable {
    let webView: WKWebView

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeNSView(context: Context) -> WKWebView {
        webView.uiDelegate = context.coordinator
        webView.navigationDelegate = context.coordinator
        return webView
    }

    func updateNSView(_ nsView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKUIDelegate, WKNavigationDelegate {
        private static let homeHost = ShellModel.homeURL.host

        /// Links com target="_blank" / window.open: abre no navegador padrão.
        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                     for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let url = navigationAction.request.url { NSWorkspace.shared.open(url) }
            return nil
        }

        /// Cliques em links de outros sites (fora do sistema) vão para o navegador padrão.
        func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            if navigationAction.navigationType == .linkActivated,
               navigationAction.targetFrame?.isMainFrame == true,
               let url = navigationAction.request.url,
               url.host != Self.homeHost, url.scheme == "http" || url.scheme == "https" {
                NSWorkspace.shared.open(url)
                decisionHandler(.cancel)
                return
            }
            decisionHandler(.allow)
        }

        // Diálogos JavaScript (alert / confirm) usados pelo sistema.
        func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
            let alert = NSAlert()
            alert.messageText = message
            alert.runModal()
            completionHandler()
        }

        func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
            let alert = NSAlert()
            alert.messageText = message
            alert.addButton(withTitle: "OK")
            alert.addButton(withTitle: "Cancelar")
            completionHandler(alert.runModal() == .alertFirstButtonReturn)
        }

        // <input type="file"> (upload de anexos no sistema).
        func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
            let panel = NSOpenPanel()
            panel.allowsMultipleSelection = parameters.allowsMultipleSelection
            panel.canChooseDirectories = parameters.allowsDirectories
            panel.canChooseFiles = true
            completionHandler(panel.runModal() == .OK ? panel.urls : nil)
        }
    }
}
