// Ponte com o app de Mac do RioSãoPaulo (desktop-mac/).
// Dentro do app, o WKWebView expõe window.webkit.messageHandlers.rspNative.
// No navegador comum essas funções não fazem nada (ou usam a Badging API, quando existe).

type NativeMessage =
  | { type: 'badge'; count: number }
  | { type: 'newNotification'; title: string; body: string }
  | { type: 'driveToken' };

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

/**
 * Pede ao app de Mac um token do Google Drive (o app já está logado na aba RSP Drive).
 * Evita o popup de login do Google, que não funciona dentro do app (abre no navegador e nunca volta).
 * Devolve null se o app ainda não está logado no Drive: nesse caso ele leva o usuário para a aba Drive.
 */
export function requestNativeDriveToken(): Promise<{ token: string; expiresAt: number } | null> {
  const handler = nativeHandler();
  if (!handler) return Promise.resolve(null);
  return new Promise((resolve) => {
    const w = window as unknown as {
      __rspDriveToken?: (token: string | null, expiresInSec?: number) => void;
    };
    const timer = setTimeout(() => {
      w.__rspDriveToken = undefined;
      resolve(null);
    }, 8000);
    w.__rspDriveToken = (token, expiresInSec) => {
      clearTimeout(timer);
      w.__rspDriveToken = undefined;
      resolve(token ? { token, expiresAt: Date.now() + (expiresInSec ?? 3000) * 1000 } : null);
    };
    handler.postMessage({ type: 'driveToken' });
  });
}
