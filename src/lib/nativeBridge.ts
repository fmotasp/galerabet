// Ponte com o app de Mac do RioSãoPaulo (desktop-mac/).
// Dentro do app, o WKWebView expõe window.webkit.messageHandlers.rspNative.
// No navegador comum essas funções não fazem nada (ou usam a Badging API, quando existe).

type NativeMessage =
  | { type: 'badge'; count: number }
  | { type: 'newNotification'; title: string; body: string };

interface WebkitBridge {
  messageHandlers?: { rspNative?: { postMessage: (msg: NativeMessage) => void } };
}

const nativeHandler = () =>
  (window as unknown as { webkit?: WebkitBridge }).webkit?.messageHandlers?.rspNative;

export const isNativeApp = () => !!nativeHandler();

/** Número no ícone do app (Dock). 0 limpa. */
export function setAppBadge(count: number) {
  const handler = nativeHandler();
  if (handler) {
    handler.postMessage({ type: 'badge', count });
    return;
  }
  // PWA / "Adicionar ao Dock" do Safari
  const nav = navigator as Navigator & {
    setAppBadge?: (n?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  if (count > 0) nav.setAppBadge?.(count).catch(() => {});
  else nav.clearAppBadge?.().catch(() => {});
}

/** Avisa o app que chegou uma notificação nova (o ícone pula no Dock se o app estiver em segundo plano). */
export function announceNotification(title: string, body: string) {
  nativeHandler()?.postMessage({ type: 'newNotification', title, body });
}
