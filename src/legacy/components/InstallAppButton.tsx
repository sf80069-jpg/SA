'use client';

import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function InstallAppButton({ compact = false }: { compact?: boolean }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showIosTip, setShowIosTip] = useState(false);

  useEffect(() => {
    // Detectar si ya está abierta como app instalada
    if (window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone) {
      setIsInstalled(true);
      return;
    }

    // Detectar iPhone / iPad
    const userAgent = window.navigator.userAgent.toLowerCase();
    setIsIos(/iphone|ipad|ipod/.test(userAgent));

    // Capturar el evento nativo de instalación en Android / Chrome / Edge
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (isInstalled) return null;

  // Mostrar solo si el navegador habilitó la instalación o si es iOS
  if (!deferredPrompt && !isIos) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }

    if (isIos) {
      setShowIosTip((prev) => !prev);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleInstallClick}
        className={
          compact
            ? 'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-700 text-white shadow-sm active:scale-95 transition-transform'
            : 'w-full flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-700 text-white shadow-sm active:scale-95 transition-transform'
        }
        style={{ backgroundColor: 'var(--color-primary)' }}
      >
        <span>📲</span>
        <span>{compact ? 'Instalar' : 'Instalar App en el celular'}</span>
      </button>

      {showIosTip && isIos && (
        <div
          className="absolute right-0 mt-2 w-64 rounded-2xl border p-3 text-xs shadow-xl z-50"
          style={{
            backgroundColor: 'var(--color-card)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-foreground)',
          }}
        >
          <p className="font-700 mb-1">Instalar en iPhone / iPad:</p>
          <p style={{ color: 'var(--color-muted-foreground)' }}>
            1. Tocá el ícono <strong>Compartir</strong> (cuadrado con flecha hacia arriba) en Safari.
          </p>
          <p className="mt-1" style={{ color: 'var(--color-muted-foreground)' }}>
            2. Elegí <strong>&ldquo;Agregar a inicio&rdquo;</strong> para tener el ícono de Search Animal.
          </p>
        </div>
      )}
    </div>
  );
}