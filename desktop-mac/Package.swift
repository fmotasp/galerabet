// swift-tools-version:5.9
import PackageDescription

// App de Mac do RioSãoPaulo: o sistema web (riosp.vercel.app) + o RSP Drive, em abas no topo.
// O código do RSP Drive é copiado para Sources/RioSaoPaulo/Drive pelo build-app.sh.
let package = Package(
    name: "RioSaoPaulo",
    platforms: [.macOS(.v14)],
    targets: [
        .executableTarget(name: "RioSaoPaulo", path: "Sources/RioSaoPaulo", exclude: ["Drive/Resources"])
    ]
)
