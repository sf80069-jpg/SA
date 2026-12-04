'use client';

import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type InstallVariant = 'compact' | 'menu' | 'banner';

export default function InstallAppButton({ variant = 'menu' }: { variant?: InstallVariant }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);

  useEffect(() => {
    if (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone
    ) {
      setIsInstalled(true);
      return;
    }

    const userAgent = window.navigator.userAgent.toLowerCase();
    setIsIos(/iphone|ipad|ipod/.test(userAgent));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowHelpModal(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (isInstalled) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    setShowHelpModal((prev) => !prev);
  };

  if (variant === 'banner') {
    return (
      <section className="max-w-4xl mx-auto px-4 mt-8 mb-6">
        <div
          className="relative overflow-hidden rounded-3xl border p-5 md:p-6 shadow-md transition-all duration-300 hover:shadow-lg"
          style={{
            backgroundColor: 'var(--color-card)',
            borderColor: 'var(--color-primary)',
          }}
        >
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4 text-center sm:text-left">
              <div
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border p-1.5 shadow-sm"
                style={{
                  backgroundColor: 'var(--color-secondary)',
                  borderColor: 'var(--color-border)',
                }}
              >
                <img src="/logo.png" alt="Search Animal" className="h-full w-full object-contain" />
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-700 mb-1"
                  style={{
                    backgroundColor: 'var(--color-secondary)',
                    color: 'var(--color-secondary-foreground)',
                  }}
                >
                  <span>📱</span>
                  <span>APP MÓVIL DISPONIBLE</span>
                </div>
                <h3 className="text-base md:text-lg font-700" style={{ fontFamily: 'var(--font-display)' }}>
                  Llevá Search Animal en tu celular
                </h3>
                <p className="text-xs md:text-sm mt-0.5" style={{ color: 'var(--color-muted-foreground)' }}>
                  Instalala con un toque para reportar mascotas perdidas y abrir el mapa al instante.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleInstallClick}
              className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-700 text-white shadow-md transition-all duration-200 hover:scale-[1.03] active:scale-95 cursor-pointer"
              style={{ backgroundColor: 'var(--color-primary)' }}
            >
              <span className="text-base animate-bounce">📲</span>
              <span>Descargar e Instalar App</span>
            </button>
          </div>

          {showHelpModal && (
            <div
              className="mt-4 rounded-2xl border p-4 text-xs md:text-sm transition-all"
              style={{
                backgroundColor: 'var(--color-background)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-foreground)',
              }}
            >
              {isIos ? (
                <div className="flex flex-col gap-1">
                  <p className="font-700">Para instalar en iPhone / iPad (Safari):</p>
                  <p style={{ color: 'var(--color-muted-foreground)' }}>
                    1. Tocá el botón <strong>Compartir</strong> (el cuadrado con la flecha hacia arriba) en la barra inferior.
                  </p>
                  <p style={{ color: 'var(--color-muted-foreground)' }}>
                    2. Deslizá y elegí <strong>“Agregar a inicio”</strong>. El ícono de Search Animal aparecerá junto a tus apps.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  <p className="font-700">Para instalar en Android / Chrome:</p>
                  <p style={{ color: 'var(--color-muted-foreground)' }}>
                    1. Tocá el menú de los tres puntos <strong>(⋮)</strong> arriba a la derecha del navegador.
                  </p>
                  <p style={{ color: 'var(--color-muted-foreground)' }}>
                    2. Seleccioná <strong>“Instalar aplicación”</strong> o <strong>“Agregar a la pantalla principal”</strong>.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleInstallClick}
        className={
          variant === 'compact'
            ? 'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-700 text-white shadow-sm active:scale-95 transition-transform cursor-pointer'
            : 'w-full flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-700 text-white shadow-sm active:scale-95 transition-transform cursor-pointer'
        }
        style={{ backgroundColor: 'var(--color-primary)' }}
      >
        <span>📲</span>
        <span>{variant === 'compact' ? 'Instalar' : 'Instalar App en el celular'}</span>
      </button>

      {showHelpModal && (
        <div
          className="absolute right-0 mt-2 w-64 rounded-2xl border p-3 text-xs shadow-xl z-50"
          style={{
            backgroundColor: 'var(--color-card)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-foreground)',
          }}
        >
          <p className="font-700 mb-1">Cómo instalar Search Animal:</p>
          <p style={{ color: 'var(--color-muted-foreground)' }}>
            {isIos
              ? 'Tocá Compartir (↑) abajo y elegí "Agregar a inicio".'
              : 'Tocá el menú (⋮) arriba a la derecha y elegí "Instalar aplicación".'}
          </p>
        </div>
      )}
    </div>
  );
}