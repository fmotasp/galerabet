#!/bin/zsh
# Monta "RioSãoPaulo.app": sistema web (riosp.vercel.app) + RSP Drive em abas no topo.
# O código do RSP Drive é copiado da pasta do Drive a cada build (nada é alterado lá).
set -e
cd "$(dirname "$0")"

DRIVE_DIR="${DRIVE_DIR:-/Users/fmota/Desktop/SISTEMAS TESTE/APLICATIVOS/Drive RSP}"
DEST=Sources/RioSaoPaulo/Drive

# 1. Copia o Drive, sem o App.swift (o ponto de entrada aqui é o do RioSãoPaulo)
rm -rf "$DEST"
mkdir -p "$DEST"
rsync -a --exclude 'App.swift' "$DRIVE_DIR/Sources/RSP/" "$DEST/"

# 2. Compila
pkill -x RioSaoPaulo 2>/dev/null && sleep 1 || true
swift build -c release

# 3. Monta o .app
APP="RioSãoPaulo.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp "$(swift build -c release --show-bin-path)/RioSaoPaulo" "$APP/Contents/MacOS/RioSaoPaulo"
cp "$DEST"/Resources/*.svg "$APP/Contents/Resources/"
cp "$DRIVE_DIR/Icon/AppIcon.png" "$APP/Contents/Resources/DriveIcon.png"
cp Icon/AppIcon.icns "$APP/Contents/Resources/AppIcon.icns"

cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>RioSãoPaulo</string>
  <key>CFBundleDisplayName</key><string>RioSãoPaulo</string>
  <key>CFBundleIdentifier</key><string>br.com.riosaopaulo.app</string>
  <key>CFBundleExecutable</key><string>RioSaoPaulo</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.1</string>
  <key>CFBundleVersion</key><string>2</string>
  <key>LSMinimumSystemVersion</key><string>14.0</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.productivity</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSPrincipalClass</key><string>NSApplication</string>
</dict></plist>
PLIST
# Assina sempre com o mesmo certificado local ("RioSaoPaulo Local Signing", nas Chaves de login),
# para o macOS reconhecer o app entre um build e outro e não pedir a senha das Chaves de novo.
# Sem o certificado, cai na assinatura ad-hoc (funciona, mas o pedido de senha volta a cada build).
SIGN_ID="RioSaoPaulo Local Signing"
if security find-certificate -c "$SIGN_ID" >/dev/null 2>&1; then
  codesign --force --sign "$SIGN_ID" "$APP"
else
  echo "Aviso: certificado \"$SIGN_ID\" não encontrado; assinando ad-hoc."
  codesign --force --sign - "$APP" >/dev/null 2>&1 || true
fi
echo "Pronto: $(pwd)/$APP"
